---
id: hcie-mpls-bgp-vpn-labels
title: MPLS BGP VPN 路由引入与双层标签转发深度解析
track: hcie
type: topic
status: stable
rfc:
  - RFC 4364
  - RFC 3032
  - RFC 5036
tags:
  - hcie
  - mpls
  - bgp-vpn
  - vpnv4
  - ldp
  - php
  - packet-flow
  - vrp
poster: mpls
legacy_sources:
  - HCIE/lessons/vpn-route-import.md
  - HCIE/labs/01-MPLS-BGP-VPN综合实验.md
---

# MPLS BGP VPN 路由引入与双层标签转发深度解析

> 核心结论：MPLS BGP VPN（BGP/MPLS IP VPN）的**控制面路由发布方向（`CE1 → PE1 → PE2`）与数据面业务转发方向（`PE2 → P → PE1 → CE1`）严格相反**。控制面用 `RD` 解决重叠前缀、用 `Export / Import RT` 控制路由导入并分配内层 VPN 标签；数据面压入**外层公网 LDP 标签 + 内层私网 VPN 标签**穿越无私网路由的 P 骨干网，并在倒数第二跳经 **PHP** 弹出外层标签。

## 1. 协议定位与参考拓扑

本架构整合三类机制：PE 上以 **VPN-Instance（VRF）** 隔离多租户路由表；PE 之间以 **MP-IBGP（AFI=1, SAFI=128，TCP 179）** 传递 `VPNv4` 路由及内层私网标签；PE 与 P 之间以 **IGP + LDP** 构建公网隧道 LSP。

| 设备角色 | 关键接口 / Loopback0 | 核心标识与属性 | 转发平面职责 |
| :--- | :--- | :--- | :--- |
| CE1（站点 A） | 客户出口（`192.168.1.0/24`） | 普通 IPv4 路由器，无 MPLS | 向 PE1 通告私网路由，接收纯 IPv4 帧（`0x0800`） |
| PE1 | `Loopback0 10.10.1.1/32` | 实例 `VPN_A` · `RD 65000:1` · `ERT 1:1` · 分配内层标签 `1025` | 控制面加 RD/RT/1025；数据面 **POP 内层 `1025`** 交付 CE1 |
| P（骨干核心） | 仅公网互联接口与 LDP | **无任何私网 BGP / VRF 路由** | 控制面透传 TCP 179；数据面 **PHP 弹出外层 `2048`** |
| PE2 | `Loopback0 10.10.2.2/32` | 实例 `VPN_A` · `IRT 1:1` · 公网隧道 `LSP 2048` | 控制面核验 `ERT ∩ IRT`；数据面 **PUSH `2048 + 1025`** |

## 2. 报文数据流动与封装演变

下方动态海报同步展示**顶部控制面（向右 `CE1 → PE2`）**与**底部数据面（向左 `PE2 → CE1`）**的反向流动；切换 **故障拦截** 可观察当 PE2 入向 `IRT` 错配为 `1:2` 时，VPNv4 路由被拒收导致数据面全线中断的过程。

<PacketFlowPoster protocol="mpls" />

```mermaid
flowchart LR
    CE1["CE1 站点A (192.168.1.0/24)"]
    PE1["PE1 (RD 65000:1 · ERT 1:1)"]
    P["P 骨干核心 (无私网路由)"]
    PE2["PE2 (VPN_A · IRT 1:1)"]

    CE1 -- "控制面1: IPv4路由" --> PE1
    PE1 -- "控制面2: VPNv4 + Lab 1025 + ERT 1:1" --> P
    P -- "控制面3: MP-BGP TCP 179 透传" --> PE2

    PE2 == "数据面4: PUSH 外2048 + 内1025" ==> P
    P == "数据面5: PHP 弹外层 -> 仅剩内1025" ==> PE1
    PE1 == "数据面6: POP 1025 -> 纯IPv4 0x0800" ==> CE1
```

| 阶段 | 平面与方向 | 入站封装 | 节点动作 | 出站封装 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | 控制面 `CE1 → PE1` | IPv4 `192.168.1.0/24` | 经绑定接口写入 `VPN_A` 独立路由表 | 本地 VRF 路由 |
| 2 | 控制面 `PE1 → P` | 32bit 私网 IPv4 | 附加 64bit `RD 65000:1`、内层标签 `1025`、`ERT 1:1` | 96bit `VPNv4 NLRI` |
| 3 | 控制面 `P → PE2` | TCP `179` 公网 IPv4 报文 | P 仅查公网路由透明转发 | 抵达 PE2 MP-IBGP 进程 |
| 4 | 数据面 `PE2 → P` | 目的 `192.168.1.x` 纯 IPv4 | 核验 `ERT ∩ IRT` 通过，迭代 `PE1/32 → LSP 2048`，**PUSH 双标签** | `[0x8847][2048 S=0][1025 S=1][IPv4]` |
| 5 | 数据面 `P → PE1` | `[2048 S=0][1025 S=1][IPv4]` | 查 LFIB 命中隐式空标签 `3`，执行 **PHP 弹出外层 `2048`** | `[0x8847][1025 S=1][IPv4]` |
| 6 | 数据面 `PE1 → CE1` | `[1025 S=1][IPv4]` | 查 ILM 剥离内层 `1025`，映射 `VPN_A` 出接口 | `[0x0800][Private IPv4]` |

## 3. 关键报文逐字段解析

### 3.1 32-bit MPLS Shim Header 位结构（RFC 3032）

> 线速帧摘要：`Eth(0x8847) | MPLS Outer(2048, S=0, TTL=255) | MPLS Inner(1025, S=1, TTL=64) | Private IPv4(→ 192.168.1.x)`

| 字段 | 位宽 | 外层公网标签取值 | 内层私网标签取值 | 工程与排障含义 |
| :--- | :---: | :--- | :--- | :--- |
| `Label` | 20 bit | `2048`（LDP 动态分配） | `1025`（MP-BGP 动态分配） | 取值 `0–15` 为保留标签，`3` 为 **Implicit-Null（触发 PHP）** |
| `EXP / TC` | 3 bit | `0`（默认尽力转发） | `0` | 承载 MPLS QoS 流量优先级（Traffic Class） |
| `S`（Bottom of Stack） | 1 bit | **`0`**（非栈底） | **`1`**（栈底） | 明确指示其后紧跟另一层 MPLS 标签还是三层 IPv4 载荷 |
| `TTL` | 8 bit | `255`（Pipe/Uniform 视策略） | `64` | 防止标签转发环路；Uniform 模式复制内层 IP TTL，Pipe 模式屏蔽骨干跳数 |

### 3.2 控制面 RD / RT 与数据面关键字节对照

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 常见误区与排障意义 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L2 以太网 | `EtherType` | 2B | `0x8847`（单播 MPLS） | `88 47` | PE1 弹出最后一层标签后还原为 `0x0800`（IPv4） |
| BGP NLRI | `AFI / SAFI` | 2B + 1B | `1 / 128`（VPNv4） | `00 01 80` | 仅在 `ipv4-family vpnv4` 视图激活对等体后才会协商 |
| BGP NLRI | `RD`（Route Distinguisher） | 8B | `65000:1` | `00 00 FD E8 00 00 00 01` | **只负责全局去重，不控制互访**；两端站点 RD 可以相同也可以不同 |
| BGP 扩展团体 | `Export / Import RT` | 8B | **`ERT 1:1 ∩ IRT 1:1`** | `00 01 == 00 01` | **高频截断点**：真正控制 VPN 拓扑互访（Full-Mesh / Hub-Spoke / Extranet） |
| MPLS 外层 | `Outer LSP (2048)` | 4B | `Label=2048, S=0, TTL=255` | `00 80 00 FF` | 依赖 `PE1 Loopback0 /32` 路由；非 `/32` 默认不触发 LDP 分配标签 |
| MPLS 内层 | `Inner VPN (1025)` | 4B | `Label=1025, S=1, TTL=64` | `00 40 11 40` | 由出口 PE1 分配并通过 `MP_REACH_NLRI` 随路由通告给 PE2 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（PE1 核心配置 · AR / NE）]
# === 1. 全局配置 MPLS 与 LDP 并激活公网接口 ===
# 进入系统视图
system-view
# 配置全局 MPLS LSR ID（必须与 32 位 Loopback0 地址一致）
mpls lsr-id 10.10.1.1
# 全局使能 MPLS 转发能力并进入 MPLS 视图
mpls
# 退出 MPLS 全局视图
quit
# 全局使能 LDP 标签分发协议并进入 LDP 视图
mpls ldp
# 退出 MPLS LDP 全局视图
quit
# 进入面向骨干 P 设备的公网互联接口视图
interface GigabitEthernet0/0/1
 # 在公网接口使能 MPLS 基本能力
 mpls
 # 在公网接口使能 LDP 会话发现与标签分发
 mpls ldp
# 退出公网接口视图
quit

# === 2. 创建租户 VPN 实例并配置 RD 与 RT ===
# 创建并进入租户 VPN 实例 VPN_A 视图
ip vpn-instance VPN_A
 # 使能 VPN 实例的 IPv4 地址族视图
 ipv4-family
  # 配置路由区分符 RD（仅用于区分重叠私网前缀，不控制互访）
  route-distinguisher 65000:1
  # 配置出向扩展团体属性 ERT 为 1:1，随 VPNv4 路由向外通告
  vpn-target 1:1 export-extcommunity
  # 配置入向扩展团体属性 IRT 为 1:1，仅接收匹配 ERT 的远端路由
  vpn-target 1:1 import-extcommunity
 # 退出 VPN 实例 IPv4 地址族视图
 quit
# 退出 VPN 实例视图
quit

# === 3. 将私网接口绑定至 VPN_A 并配置 IP ===
# 进入面向客户 CE1 的私网接口视图
interface GigabitEthernet0/0/0
 # 将接口绑定至 VPN_A 实例（绑定会清除原三层地址）
 ip binding vpn-instance VPN_A
 # 重新配置与 CE1 互联的私网 IPv4 地址与掩码
 ip address 192.168.12.1 255.255.255.252
# 退出私网接口视图
quit

# === 4. 建立 MP-IBGP VPNv4 对等体并引入私网路由 ===
# 进入 BGP AS 65000 进程视图
bgp 65000
 # 指定远端 PE2 的 Loopback0 作为 IBGP 对等体
 peer 10.10.2.2 as-number 65000
 # 指定使用 LoopBack0 作为 TCP 179 更新源保障会话稳定
 peer 10.10.2.2 connect-interface LoopBack0
 # 进入 MP-BGP VPNv4 单播地址族视图
 ipv4-family vpnv4
  # 开启入向 VPN-Target 策略过滤（默认开启，无匹配 IRT 直接丢弃）
  policy vpn-target
  # 在 VPNv4 地址族下激活对等体 PE2 以协商 AFI=1/SAFI=128 能力
  peer 10.10.2.2 enable
 # 退出 VPNv4 地址族视图
 quit
 # 进入 VPN 实例 VPN_A 专属 BGP IPv4 地址族视图
 ipv4-family vpn-instance VPN_A
  # 引入 VPN_A 实例内的直连私网网段
  import-route direct
  # 引入 VPN_A 实例内指向 CE1 业务网段的静态路由
  import-route static
 # 退出 VPN 实例 BGP 地址族视图
 quit
# 退出 BGP 进程视图
quit
```

```text [VRP 8（PE2 入向 RT 与对等体 · CE / NE）]
# 进入系统视图
system-view
# 创建并进入对端租户 VPN 实例 VPN_A 视图
ip vpn-instance VPN_A
 # 使能 VPN 实例的 IPv4 地址族视图
 ipv4-family
  # 配置 PE2 本地 RD（可与 PE1 不同，建议按设备区分）
  route-distinguisher 65000:2
  # 配置出向 Export RT 为 1:1，供 PE1 接收回程路由
  vpn-target 1:1 export-extcommunity
  # 配置入向 Import RT 为 1:1，确保与 PE1 的 ERT 1:1 存在交集
  vpn-target 1:1 import-extcommunity
 # 退出 VPN 实例 IPv4 地址族视图
 quit
# 退出 VPN 实例视图
quit
# 进入 BGP AS 65000 进程视图
bgp 65000
 # 指定 PE1 的 Loopback0 作为 IBGP 对等体
 peer 10.10.1.1 as-number 65000
 # 指定使用 LoopBack0 作为 BGP 建邻更新源
 peer 10.10.1.1 connect-interface LoopBack0
 # 进入 MP-BGP VPNv4 地址族视图
 ipv4-family vpnv4
  # 启用 VPN-Target 扩展团体入向过滤策略
  policy vpn-target
  # 激活与 PE1 的 VPNv4 路由交换能力
  peer 10.10.1.1 enable
 # 退出 VPNv4 地址族视图
 quit
# 退出 BGP 进程视图
quit
# 提交候选配置使其下发至 VRP 8 控制面与转发面
commit
```

```text [四步分层验证与排障命令]
# 第 1 步：核查 PE 间 MP-IBGP VPNv4 会话是否达到 Established
display bgp vpnv4 all peer
# 第 2 步：核对本端 VPN_A 的 RD 及 Export / Import RT 交集
display ip vpn-instance verbose VPN_A
# 第 3 步：查看 VPNv4 路由详情、私网标签（In/Out Label）与迭代隧道 ID
display bgp vpnv4 all routing-table 192.168.1.0 verbose
# 查看 PE2 实例 VPN_A 实际接收并优选的 BGP 私网路由
display bgp vpnv4 vpn-instance VPN_A routing-table
# 第 4 步：核查去往 PE1 Loopback0 的 /32 公网主机路由
display ip routing-table 10.10.1.1
# 查看公网 LDP LSP 隧道建立与入/出标签详情
display mpls lsp verbose
# 指定 VPN_A 实例发起端到端私网连通性测试
ping -vpn-instance VPN_A 192.168.1.1
```

:::

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中平面 | 根因与报文/路由特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| PE2 `vpnv4 all` 看不到 PE1 前缀 | 控制面 | **`ERT 1:1 ∩ IRT 1:2 = ∅`**，开启 `policy vpn-target` 后入向直接丢弃 | `display ip vpn-instance verbose VPN_A` | 补齐 PE2 `vpn-target 1:1 import-extcommunity` |
| PE2 收到 VPNv4 路由但标记不可用（无 `>`） | 控制面 | 去往 `NextHop (PE1 Lo0)` **缺少公网 LDP LSP**，隧道迭代失败 | `display mpls lsp` | 检查沿途公网接口 `mpls` / `mpls ldp` 与 `mpls lsr-id` |
| `OSPF` 已发布 Loopback0 但 LDP 不建 LSP | 控制面 | 华为 LDP 默认仅对 `/32` 主机路由触发 LSP；Loopback 被错改为 broadcast 类型宣告成了 `/24` | `display ip routing-table 10.10.1.1` | 保持 Loopback 为 `/32` 或在 MPLS LDP 视图调整 `lsp-trigger` |
| 控制面路由与双标签全正常但跨站点 ping 不通 | 数据面 | 中间链路开启 MPLS 后帧长增加 8 字节（双层标签）超 MTU，或单向 RT 缺失导致回程无路由 | `ping -vpn-instance VPN_A -s 1472 -f 192.168.1.1` | 排查双向 `ERT/IRT` 对称性并适当调大骨干接口 MTU |
| 双归属站点发生 PE-CE 路由回灌环路 | 控制面 | PE-CE 运行 BGP 或 OSPF 时从骨干学回的路由再次发布回骨干 | `display bgp vpnv4 vpn-instance VPN_A routing-table` | BGP 场景配置 `peer ... soo`；OSPF 场景依赖 **DN 位** 与 **Domain ID** 防环 |

```mermaid
flowchart TD
    S["跨站点 VPN_A 业务中断"] --> C1{"PE2 的 VPN_A 路由表有 192.168.1.0/24?"}
    C1 -- "否" --> C2{"MP-IBGP vpnv4 对等体是否 Established?"}
    C2 -- "否" --> F1["检查 Loopback0 可达性、connect-interface 与 vpnv4 enable"]
    C2 -- "是" --> C3{"PE1 ERT 与 PE2 IRT 是否有交集?"}
    C3 -- "否" --> F2["修正 PE2 vpn-target import-extcommunity"]
    C3 -- "是" --> F3["查 PE2 vpnv4 routing-table verbose 核对隧道迭代与 NextHop /32"]
    C1 -- "是" --> C4{"PE1 返程到 PE2 站点的路由与 RT 是否对称?"}
    C4 -- "否" --> F4["补齐反向站点路由引入与 RT 互导"]
    C4 -- "是" --> F5["在 PE2/P/PE1 逐跳 display mpls lsp verbose 并做大包 MTU 测试"]
```

### 考证与面试自测

1. **为什么骨干网 P 设备不需要学习任何客户私网路由？**
   报文进入骨干网时已被 PE2 压入外层公网 LDP 标签 `2048`；P 设备仅根据外层标签查 LFIB 转发并完成 PHP 弹出，完全不查看内层标签与私网 IP 头，从而避免 BGP 路由黑洞并大幅降低核心设备表项压力。
2. **PHP（次末跳弹出）中 PE1 给 P 分发的隐式空标签值是多少？有什么收益？**
   标签值为 **`3`**（`Implicit-Null`）。P 收到后直接弹出外层公网标签再转发，使 PE1 只需做一次内层标签 `1025` 查询即可直接送入 `VPN_A` 出接口，避免“先弹外层再查内层”的双重查表。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIE/lessons/vpn-route-import.md` | —（原深度微课保留对照） | 深度微课 | RD/RT 核验与隧道迭代排障已融入本专题 |
| `HCIE/labs/01-MPLS-BGP-VPN综合实验.md` | —（原综合实验保留对照） | 实验手册 | 核心配置片段已对齐 VRP 5 / VRP 8 注释规范 |
| `HCIE/lessons/mpls-*.md`, `vpn-*.md` | `archive/HCIE/lessons/...` | 短卡片集合 | 运行迁移脚本汇总至待融合草案并移入 `archive/` |

---
id: hcie-sr-and-srv6
title: SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN 深度解析
track: hcie
type: topic
status: stable
rfc:
  - RFC 8402
  - RFC 8754
  - RFC 8986
tags:
  - hcie
  - srv6
  - sr-mpls
  - srh
  - sid
  - evpn
  - ti-lfa
  - packet-flow
  - vrp
poster: srv6
legacy_sources:
  - HCIE/01-高级协议与网络架构.md
  - HCIE/lessons/srv6-*.md
  - HCIE/lessons/sr-mpls-*.md
---

# SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN 深度解析

> 核心结论：SRv6 将 128-bit IPv6 地址直接抽象为 **SID**，头节点执行 **`H.Encaps`** 封装外层 IPv6（`NH=43`）与 **SRH（`Routing Type=4`）**；`Segment List` **严格倒序排列（`List[0]` 是最后一跳 `End.DT4`）**，中间节点仅做 `SL--` 并重写 IPv6 DA，彻底淘汰 LDP / RSVP-TE，在纯 IPv6 Underlay 上统一承载 EVPN L3VPN。

::: tip 平台版本说明
**原生 SRv6 仅支持 VRP 8 及以上平台**（主流为 **NetEngine NE40E / NE8000**），修改配置后必须执行 **`commit`** 生效；**VRP 5 不支持原生 SRv6**，第 4 节以 **SR-MPLS** 基础配置作为过渡对照。
:::

## 1. 协议定位与参考拓扑

参考拓扑为 **4 节点 IPv4 over SRv6（EVPN Type-5）**：各节点 `LoopBack0` 独立规划于 `FC00:10::/64`（用于 BGP 建连与封装源，避免与 Locator 重叠），IS-IS IPv6（L2 宽度量）全网泛洪 `/64` Locator。

| 设备角色 | LoopBack0 | SRv6 Locator / Local SID | 核心职责 |
| :--- | :--- | :--- | :--- |
| CE1 | — | 私网 `10.1.1.0/24`（`.10`） | 普通 IPv4 站点，无感知 SRv6 |
| PE1（头节点） | `FC00:10::1/128` | `FC00:0:1::/64` · `IRT 65000:1` | 收 Type-5，执行 `H.Encaps` + 2-SID SRH |
| P1（中间节点） | `FC00:10::2/128` | `FC00:0:2::/64` · `End` `FC00:0:2::1` | 命中 `End` 执行 `SL--`（`1→0`）改写 DA |
| PE2（尾节点） | `FC00:10::3/128` | `FC00:0:3::/64` · `End.DT4` `FC00:0:3::100` | 发 Type-5；剥离 IPv6+SRH 查 `VPN_A` |

### MPLS LDP/RSVP-TE vs SR-MPLS vs SRv6 BE/TE Policy 对比

| 维度 | MPLS LDP / RSVP-TE | SR-MPLS（RFC 8660） | SRv6 BE / TE Policy（RFC 8986） |
| :--- | :--- | :--- | :--- |
| 控制面 | IGP + LDP + RSVP-TE | 仅扩展 IGP + BGP | 仅扩展 IS-IS IPv6 / OSPFv3 + BGP |
| 中间状态 | RSVP-TE 维护每流软状态 | 无（状态在头节点标签栈） | 无（状态在头节点 SRH） |
| 转发标识 | 20-bit 本地动态标签 | 20-bit（**SRGB `16000–23999`** + Prefix/Adj SID） | **128-bit IPv6 地址**（天然可聚合） |
| 跨域能力 | Option A/B/C 运维复杂 | 需对齐 SRGB + BGP-LU | IPv6 Locator 可达即天然一跳跨域 |
| 可编程性 | 弱（仅转发标签） | 受限于 20-bit 空间 | 强（`Locator:Function:Arguments`） |
| 封装开销 | 低（每层 4B） | 低（每层 4B） | 较高（40B IPv6 + `8+16N` B SRH） |

> **TI-LFA 简述**：基于 Segment Routing 的拓扑无关无环备份（TI-LFA）在故障前按**收敛后路径**预计算 P/Q 空间交界 SID（SRv6 `End` / `End.X`），不受物理拓扑限制实现 100% 链路/节点保护与 **< 50 ms** 切换，且避免次优路径与微环。

## 2. 报文数据流动与封装演变

双平面海报同步展示**控制面（`PE2 → P1 → PE1`）**与**数据面（`CE1 → PE1 → P1 → PE2`）**；切换 **故障拦截** 可复现 Step 5 中 P1 缺失 `FC00:0:3::/64` 路由导致 DA 改写后查表丢弃。

<PacketFlowPoster protocol="srv6" />

```mermaid
flowchart LR
    CE1["CE1 私网 10.1.1.0/24"]
    PE1["PE1 头节点 (FC00:0:1::)"]
    P1["P1 显式路径 (End FC00:0:2::1)"]
    PE2["PE2 尾节点 (End.DT4 FC00:0:3::100)"]
    PE2 -- "1: IS-IS TLV 27 泛洪 Locator /64 与 End" --> P1
    PE2 -- "2: EVPN Type-5 (10.1.2.0/24 + End.DT4)" --> PE1
    P1 -- "3: PE1 匹配 IRT 65000:1 递归 Policy" --> PE1
    CE1 == "4: H.Encaps + SRH (SL=1, DA=::2::1)" ==> PE1
    PE1 == "5: P1 End 命中 SL-- (1->0, DA=::3::100)" ==> P1
    P1 == "6: PE2 End.DT4 剥离 80B 查 VPN_A" ==> PE2
```

| 阶段 | 平面 | 入站内容 | 节点动作 | 出站封装 / 结果 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | 控制面 | 本地 Locator / `End` | IS-IS IPv6 TLV 27 泛洪 `::2::/64` 与 `::3::/64` | 纯 IPv6 Underlay（零 LDP） |
| 2 | 控制面 | `VPN_A` `10.1.2.0/24` | EVPN Type-5 携带 `SRv6 L3 Service TLV` 发 `End.DT4` | `AFI=25/SAFI=70` |
| 3 | 控制面 | Type-5（`ERT 65000:1`） | PE1 匹配 `IRT 65000:1`，递归 Policy / `::3::/64` | 下发 `VPN_A` FIB 封装项 |
| 4 | 数据面 | IPv4 `10.1.1.10→.2.10` | `H.Encaps` 封装 IPv6（`NH=43`）+ SRH（`SL=1`） | `DA=::2::1`，`L[0]=::3::100` |
| 5 | 数据面 | `DA=::2::1, SL=1` | P1 命中 `End` 执行 `SL--`（`1→0`），拷贝 `L[0]` 写 DA | `DA=::3::100, SL=0` |
| 6 | 数据面 | `DA=::3::100, SL=0` | PE2 命中 `End.DT4`，剥离 IPv6 + SRH 查 `VPN_A` | 原始 IPv4 交付 CE2 |

## 3. 关键报文逐字段解析

### 3.1 SRv6 128-bit SID 三段结构与 SRH 扩展头（Step 4）

128-bit SID 按 **`Locator`（位置标识，32–64 bit，IGP 可聚合路由）: `Function`（本地指令码 Opcode，16–32 bit）: `Arguments`（可选流/业务参数，0–32 bit）** 划分。本例 `FC00:0:3::100` 中 `FC00:0:3::/64` 为 Locator、`::100` 为 `End.DT4` Opcode、Args 留空。

> 线速摘要：`Outer IPv6(DA=FC00:0:2::1, NH=43) | SRH(NH=4, ExtLen=4, RT=4, SL=1, LE=1, List[0]=FC00:0:3::100, List[1]=FC00:0:2::1) | Inner IPv4`

| 层级 | 字段名 | 长度 | 值 | HEX | 含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| IPv6 | `Next Header` | 1B | **`43`** | `2B` | 指示后续为路由扩展头（SRH） |
| IPv6 | `Dst Address` | 16B | `FC00:0:2::1` → `::3::100` | `FC 00 00 00 00 02 ... 01` | 始终等于 `Segment List[SL]` |
| SRH | `Next Header` | 1B | **`4`**（IPv4） | `04` | 内层载荷：`4`=IPv4、`41`=IPv6、`143`=Eth |
| SRH | `Hdr Ext Len` | 1B | `4`（单位 8B） | `04` | 不含首 8B：2 个 SID 占 `32B = 4×8B` |
| SRH | **`Routing Type`** | 1B | **`4`** | `04` | RFC 8754 定义的 SRH 固定类型 |
| SRH | **`Segments Left`** | 1B | **`1` → `0`** | `01`→`00` | 倒序指针；`SL--` 后取 `List[SL]` 覆写 DA |
| SRH | `Last Entry` | 1B | `1`（`N - 1`） | `01` | `Segment List` 末项 0 基索引 |
| SRH | **`List[0]`** | 16B | **`FC00:0:3::100`** | `FC 00 ... 00 03 ... 01 00` | **倒序编码：`List[0]` 是最后一跳！** |
| SRH | **`List[1]`** | 16B | **`FC00:0:2::1`** | `FC 00 ... 00 02 ... 00 01` | 第一跳 P1 `End` SID（开销总计 **80B**） |

### 3.2 常用 SRv6 SID 指令与 PSP 对照

| 指令 | 行为说明 | 对标 MPLS |
| :--- | :--- | :--- |
| **`End`** | `SL > 0` 时 `SL--`，复制 `List[SL]` 重写 IPv6 DA 并查表转发 | Prefix / Node SID |
| **`End.X`** | 更新 `SL` 与 DA 后直接从指定三层邻接出接口转发 | Adjacency SID |
| **`End.DT4`** | `SL = 0` 时剥离 IPv6 + SRH，查绑定 VPN 的 IPv4 路由表 | VPNv4 私网标签 |
| **`End.DT6`** | `SL = 0` 时剥离 IPv6 + SRH，查绑定 VPN 的 IPv6 路由表 | VPNv6 私网标签 |
| **`End.DT2U`** | 剥离 IPv6 + SRH，查绑定 BD/EVPN 二层 MAC 表转发 | EVPN L2 标签 / L2VNI |
| **`PSP`** | 次末跳弹出：`SL` 从 `1` 减至 `0` 时提前剥离 SRH 减轻尾节点负担 | MPLS PHP |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 8（PE2 尾节点 · NetEngine 主流）]
# 进入系统视图并创建私网 VPN_A
system-view
# 进入 VPN_A 实例视图
ip vpn-instance VPN_A
 # 使能 IPv4 地址族
 ipv4-family
  # 配置路由区分符 RD
  route-distinguisher 65000:1
  # 配置 EVPN 出向扩展团体 ERT
  vpn-target 65000:1 export-extcommunity evpn
  # 配置 EVPN 入向扩展团体 IRT
  vpn-target 65000:1 import-extcommunity evpn
# 返回系统视图配置 SRv6 Locator 与 End.DT4
segment-routing ipv6
 # 指定封装源 IPv6 地址（与 LoopBack0 一致）
 encapsulation source-address FC00:10::3
 # 创建 /64 Locator 并划分 32-bit 静态段
 locator pe2 ipv6-prefix FC00:0:3:: 64 static 32
  # 静态绑定 End.DT4 操作码 ::100 至 VPN_A
  opcode ::100 end-dt4 vpn-instance VPN_A
# 进入 IS-IS 1 泛洪 Locator 并启用 TI-LFA
isis 1
 # 指定纯 Level-2 与宽度量
 is-level level-2
 # 启用宽度量以承载 SRv6 TLV 27
 cost-style wide
 # 配置 IS-IS NET
 network-entity 49.0001.0000.0000.0003.00
 # 开启独立 IPv6 拓扑
 ipv6 enable topology ipv6
 # 宣告 pe2 Locator
 segment-routing ipv6 locator pe2 auto-sid-disable
 # 使能 IPv6 FRR 视图
 ipv6 frr
  # 开启 Level-2 TI-LFA 无环保护
  ti-lfa level-2
# 进入 BGP 65000 发布 EVPN Type-5 + End.DT4
bgp 65000
 # 配置本地 Router ID
 router-id 10.10.0.3
 # 指定 PE1 为 IBGP 对等体
 peer FC00:10::1 as-number 65000
 # 以 LoopBack0 为更新源
 peer FC00:10::1 connect-interface LoopBack0
 # 进入 L2VPN EVPN 地址族
 l2vpn-family evpn
  # 激活与 PE1 的 EVPN 能力
  peer FC00:10::1 enable
  # 使能通告 SRv6 封装属性
  peer FC00:10::1 advertise encap-type srv6
 # 进入 VPN_A IPv4 地址族
 ipv4-family vpn-instance VPN_A
  # 引入直连私网网段 10.1.2.0/24
  import-route direct
  # 将 VPN_A 路由发布为 EVPN Type-5
  advertise l2vpn evpn
  # 关联 SID 分配使用的 Locator
  segment-routing ipv6 locator pe2
  # 开启 SRv6 BE 路径迭代
  segment-routing ipv6 best-effort
# 提交候选配置使其在 VRP 8 生效
commit
```

```text [VRP 8（P1 End 与 PE1 显式 Policy）]
# === P1 节点（不加 psp 保留 SRH 至 PE2） ===
system-view
# 进入 P1 全局 SRv6 视图
segment-routing ipv6
 # 配置 P1 /64 Locator
 locator p1 ipv6-prefix FC00:0:2:: 64 static 32
  # 静态分配 End SID（FC00:0:2::1）
  opcode ::1 end
# 在 IS-IS 1 中宣告 P1 Locator
isis 1
 # 泛洪 FC00:0:2::/64 与 End SID
 segment-routing ipv6 locator p1 auto-sid-disable
# 提交 P1 配置
commit

# === PE1 头节点（经 P1 显式 SRv6 TE Policy） ===
system-view
# 进入 PE1 全局 SRv6 视图
segment-routing ipv6
 # 指定外层 IPv6 封装源地址
 encapsulation source-address FC00:10::1
 # 创建显式段列表（封装 SRH 时自动倒序，DT4 自动压入 List[0]）
 segment-list list-via-p1
  # 首跳指向 P1 End SID（对应 List[1]）
  index 10 sid ipv6 FC00:0:2::1
 # 创建指向 PE2（Color 100）的 SRv6 TE Policy
 srv6-te policy policy-to-pe2 endpoint FC00:10::3 color 100
  # 进入候选路径视图
  candidate-paths
   # 创建优先级 100 的显式候选路径
   preference 100
    # 绑定经 P1 的显式段列表
    path-type explicit segment-list list-via-p1
# 提交 PE1 策略配置
commit
```

```text [VRP 5 / 过渡对照（SR-MPLS 基础）]
# 说明：VRP 5 不支持原生 SRv6，仅展示 SR-MPLS 基础对照（无需 commit）
system-view
# 配置 MPLS LSR ID
mpls lsr-id 10.10.0.1
# 全局使能 MPLS 转发
mpls
# 全局开启 Segment Routing MPLS
segment-routing
# 进入 IS-IS 1 启用 SR-MPLS
isis 1
 # 启用宽度量携带 Prefix/Adj SID
 cost-style wide
 # 使能 IS-IS SR-MPLS 扩展
 segment-routing mpls
 # 配置全局一致标签块 SRGB（16000–23999）
 segment-routing global-block 16000 23999
# 进入 LoopBack0 分配节点索引 SID
interface LoopBack0
 # 绑定 Prefix-SID 索引 10（全局标签 16010）
 isis prefix-sid index 10
```

```text [验证与排障命令]
# 核查本端 SRv6 Locator 与静态段分配
display segment-routing ipv6 locator verbose
# 核查 Local SID 转发表（确认 End 与 End.DT4 绑定）
display segment-routing ipv6 local-sid forwarding
# 核查 IS-IS 泛洪的 SRv6 Locator
display isis srv6 locator
# 核查 EVPN Type-5 路由携带的 End.DT4 SID
display bgp evpn all routing-table prefix-route 10.1.2.0:24
# 核查 SRv6 TE Policy 状态（应为 up）
display srv6-te policy
# 核查 P1 去往 PE2 Locator 的 IPv6 路由
display ipv6 routing-table FC00:0:3:: 64
```

:::

```text [预期正常回显摘要（示例）]
# display segment-routing ipv6 local-sid end-dt4 forwarding：FC00:0:3::100/128  Locator: pe2  VPN: VPN_A
# display srv6-te policy：policy-to-pe2  Color: 100  Endpoint: FC00:10::3  State: up  SID: FC00:0:2::1
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 平面 | 根因 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| P1 丢包并回 ICMPv6 `Type=1 Code=0` | 数据面 | **缺 PE2 `FC00:0:3::/64` 路由**或 `End.DT4` 未绑定 `VPN_A` | `display ipv6 routing-table FC00:0:3:: 64` | PE2 IS-IS 补发 `locator pe2` 并绑定 `end-dt4` |
| Type-5 已收到但未递归 SRv6 隧道 | 控制面 | 漏配 `advertise encap-type srv6` 或 `best-effort` | `display bgp evpn all routing-table prefix-route` | 补齐两端 SRv6 封装通告与迭代开关 |
| SRv6 TE Policy 状态 `down` | 控制面 | 段列表中 `End`/`End.X` 不可达或 `endpoint` 不匹配 | `display srv6-te policy verbose` | 检查 P1 Locator 路由与终点地址 |
| `display isis srv6 locator` 为空 | 控制面 | 漏配 `cost-style wide` 或 `ipv6 enable topology ipv6` | `display isis brief` | 全网统一开启宽度量与 IPv6 拓扑 |
| 小包通但大包业务卡顿丢包 | 数据面 | `H.Encaps` 2-SID 净增 **80B** 超出默认 `1500` MTU | `ping ipv6 -s 1500 -f FC00:10::3` | 沿途扩容 MTU ≥ `1600` 并按需钳位 MSS |

```mermaid
flowchart TD
    S["SRv6 EVPN L3VPN 跨站点不通"] --> C1{"PE1/P1 是否学到 FC00:0:3::/64 路由?"}
    C1 -- "否" --> F1["查 IS-IS cost-style wide、IPv6 拓扑与 locator 宣告"]
    C1 -- "是" --> C2{"EVPN Type-5 是否携带 End.DT4 并匹配 IRT 65000:1?"}
    C2 -- "否" --> F2["补齐 advertise encap-type srv6 与 vpn-target evpn"]
    C2 -- "是" --> C3{"P1 local-sid 与 PE2 End.DT4 VPN_A 绑定是否完整?"}
    C3 -- "否" --> F3["补齐静态 opcode ::1 end / ::100 end-dt4 并 commit"]
    C3 -- "是" --> F4["核查骨干 MTU >= 1600 及 PE-CE 接口路由与策略"]
```

### 考证与面试自测

1. **为什么 SRH 的 `Segment List` 必须倒序排列（`List[0]` 是最后一跳）？**
   硬件仅需递减 `SL` 并检查是否归零：`SL > 0` 时执行 `SL--` 并用 `List[SL]` 覆盖外层 IPv6 DA；`SL == 0` 即到达末跳，无需额外比较 `Last Entry`，显著简化芯片线速转发逻辑。
2. **头节点 `H.Encaps` 与 `PSP` 各自的作用？**
   `H.Encaps` 在头节点封装全新 IPv6 + SRH，不篡改客户原始 IP 头；`PSP` 在倒数第二跳将 `SL` 由 `1` 减至 `0` 时提前弹出 SRH，减轻尾节点解封装压力。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIE/01-高级协议与网络架构.md` | —（原主文档保留对照） | 综合主文档 | SR-MPLS、SRv6 SRH 与 TI-LFA 章节对齐本专题 |
| `HCIE/lessons/srv6-*.md` | `archive/HCIE/lessons/srv6-*.md` | 短卡片集合 | 迁移汇总至 `archive/`，主源统一收口本页 |
| `HCIE/lessons/sr-mpls-*.md` | `archive/HCIE/lessons/sr-mpls-*.md` | 短卡片集合 | SRGB 与 Prefix/Adj SID 对照已吸收并归档 |

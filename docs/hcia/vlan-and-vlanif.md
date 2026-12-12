---
id: hcia-vlan-and-vlanif
title: VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通深度解析
track: hcia
type: topic
status: stable
rfc:
  - IEEE 802.1Q
tags:
  - hcia
  - vlan
  - 802.1q
  - trunk
  - hybrid
  - vlanif
  - packet-flow
  - vrp
poster: vlan
legacy_sources:
  - HCIA/lessons/vlan.md
  - HCIA/lessons/trunk.md
  - HCIA/lessons/vlanif.md
---

# VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通深度解析

> 核心结论：VLAN 通过在以太网帧头中插入 **4 字节 IEEE 802.1Q Tag（TPID `0x8100` + 12-bit VID `1–4094`）** 将单一物理交换机拆分为多个相互隔离的二层广播域；跨交换机透传需借助 **Trunk / Hybrid** 放行对应 VLAN，跨 VLAN 三层互通则由 **VLANIF** 虚接口完成“拆二层头 → 查路由表 → 重写源/目的 MAC 且 TTL 减 1 → 重新贴目标 VLAN Tag”的转发闭环。

## 1. 协议定位与参考拓扑

IEEE 802.1Q 工作在 OSI **数据链路层（L2）**。普通终端网卡默认仅收发不带标签的 **Untagged** 标准以太网帧；交换机内部转发引擎则始终为每个数据帧关联一个内部 VLAN ID（入向若无 Tag，则按接口 **PVID** 打标，华为交换机所有接口默认 `PVID = 1`）。不同 VLAN 对应不同 IP 子网，跨网段通信必须经由三层网关 `Vlanif` 路由转发。

| 设备角色 | 接口与模式 | 关键 IP / MAC 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| PC1（VLAN 10） | 接 SW1 `GE0/0/1`（Untagged） | `10.1.10.20/24` · MAC `5489-98A1-0001` · 网关 `10.1.10.1` | 发起跨网段 ICMP 请求，目的 MAC 封装网关 `Vlanif10` |
| SW1（核心网关） | `GE0/0/1` Access 10；`GE0/0/24` Trunk | `Vlanif10 10.1.10.1/24` (`4C1F-CC10-0001`)；`Vlanif20 10.1.20.1/24` (`4C1F-CC20-0001`) | 承担 VLAN 10/20 三层路由网关并经 Trunk 透传带 Tag 帧 |
| SW2（接入交换机） | `GE0/0/24` Trunk；`GE0/0/2` Access 20 | 纯二层转发，创建 `vlan batch 10 20` | 校验 Trunk 放行列表，在接入口剥离 VLAN 20 Tag 交付终端 |
| PC2（VLAN 20） | 接 SW2 `GE0/0/2`（Untagged） | `10.1.20.20/24` · MAC `5489-98B2-0002` · 网关 `10.1.20.1` | 接收纯以太网帧并返回 ICMP Echo Reply |

## 2. 报文数据流动与封装演变

下方可单步查看 PC1（VLAN 10）经 SW1 `Vlanif10 → Vlanif20` 路由并跨越 Trunk 访问 PC2（VLAN 20）的全过程；点击 **故障拦截** 可模拟 Trunk 漏放行 VLAN 20（仅放行默认 VLAN 1 与 VLAN 10）时 `VID=20` 数据帧被静默丢弃的场景。

<PacketFlowPoster protocol="vlan" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 (VLAN 10 · 10.1.10.20)"
    participant SW1 as "SW1 核心 (Vlanif10/20)"
    participant SW2 as "SW2 接入 (Trunk 10/20)"
    participant PC2 as "PC2 (VLAN 20 · 10.1.20.20)"

    PC1->>SW1: "1. Untagged 帧 (DstMAC=Vlanif10, 10.1.10.20->10.1.20.20, TTL=64)"
    Note over SW1: "Access收帧打VID=10 -> Vlanif10/20查路由重写MAC -> TTL=63"
    SW1->>SW2: "2. 802.1Q Tagged 帧 (TPID=0x8100, VID=20, DstMAC=PC2)"
    Note over SW2: "Trunk校验放行VLAN 20 -> Access出向剥离Tag"
    SW2->>PC2: "3. Untagged 帧 (EtherType=0x0800, 10.1.10.20->10.1.20.20, TTL=63)"
    PC2-->>SW2: "4. Untagged 回包 (ICMP Reply, DstMAC=Vlanif20, TTL=64)"
    SW2-->>PC1: "5. Trunk带VID=20回SW1 -> 路由换VLAN 10 -> 剥Tag交付PC1 (TTL=63)"
```

| 阶段 | 方向 | 入站封装关键头 | 节点处理动作 | 出站封装关键头 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `PC1 → SW1` | `DMAC=Vlanif10` · 无 Tag · `0x0800` · `TTL=64` | Access 口（`PVID=10`）接收 Untagged 帧并打内部标签 `VID=10` | SW1 内部带 `VID=10` 帧送入 `Vlanif10` |
| 2 | `SW1 → SW2` | 剥离二层头后的纯 IPv4（`→ 10.1.20.20`） | 查直连路由命中 `Vlanif20`，重写源/目的 MAC、`TTL=63`，查 Trunk 放行列表 | **`0x8100` · `VID=20`（`0x0014`）** · `DMAC=PC2` · `0x0800` |
| 3 | `SW2 → PC2` | `0x8100` · `VID=20` Tagged 帧 | Trunk 放行 `VLAN 20`，查 MAC 表命中 `GE0/0/2`（Access `PVID=20`），剥离 Tag | 标准 Untagged 帧（`0x0800`）交付 PC2 |
| 4 | `PC2 → SW2` | `DMAC=Vlanif20` · 无 Tag · ICMP Reply | Access 口（`PVID=20`）打内部标签 `VID=20` | 经 SW2 内部发往 Trunk `GE0/0/24` |
| 5 | `SW2 → PC1` | `0x8100` · `VID=20` Tagged 帧 | SW1 经 `Vlanif20 → Vlanif10` 路由转发重写 MAC、`TTL=63`，Access 口剥 Tag | 标准 Untagged 帧交付 PC1，完成互通 |

### 华为三种二层接口标签处理矩阵

| 接口类型 | 入向收到 Untagged 帧 | 入向收到 Tagged 帧 | 出向发送规则（前提：该 VLAN 已在允许列表） | 典型应用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **Access** | 允许，打上本接口 `PVID` | 仅当 `VID == PVID` 时接收，否则丢弃 | **一律剥离 Tag**（Untagged 发出） | 连接 PC、打印机、普通服务器网卡 |
| **Trunk** | 打上本接口 `PVID`；若 `PVID` 在放行列表则接收，否则丢弃 | 若 `VID` 在 `allow-pass` 列表则接收，否则丢弃 | `VID == PVID` 时**剥离 Tag**；`VID ≠ PVID` 时**保留 Tag** | 交换机互联、连接 AP（配合 PVID 管理 VLAN） |
| **Hybrid** | 打上本接口 `PVID`；若 `PVID` 在 `tagged`/`untagged` 列表则接收 | 若 `VID` 在 `tagged`/`untagged` 列表则接收，否则丢弃 | 在 `untagged` 列表则**剥离 Tag**；在 `tagged` 列表则**保留 Tag** | 华为交换机默认模式；IP 电话 + PC 串联、跨 VLAN 二层互通 |

## 3. 关键报文逐字段解析

### 3.1 802.1Q Tagged 跨交换机帧（SW1 → SW2，Step 2）

> 线速帧摘要：`Eth(4C1F-CC20-0001 → 5489-98B2-0002) | 802.1Q(TPID=0x8100, PCP=0, DEI=0, VID=20) | Type(0x0800) | IPv4(10.1.10.20 → 10.1.20.20, TTL=63)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L2 以太网 | `Dst MAC` | 6B | `5489-98B2-0002`（PC2） | `54 89 98 B2 00 02` | 经 `Vlanif20` 路由后已由 `Vlanif10` MAC 替换为 PC2 MAC |
| L2 以太网 | `Src MAC` | 6B | `4C1F-CC20-0001`（Vlanif20） | `4C 1F CC 20 00 01` | 源 MAC 逐跳更换为出向三层接口 MAC；源/目的 IP 保持不变 |
| 802.1Q Tag | `TPID` | 2B | `0x8100`（标准 Dot1Q） | `81 00` | 标识其后为 802.1Q 标签；QinQ 外层默认可用 `0x88A8` |
| 802.1Q Tag | `PCP`（PRI） | 3 bit | `0`（Best Effort） | 位于 TCI 高 3 bit | 二层 802.1p QoS 优先级（`0–7`，数值越大优先级越高） |
| 802.1Q Tag | `DEI`（CFI） | 1 bit | `0`（以太网标准） | 位于 TCI 第 4 bit | 拥塞丢弃合格标志，正常以太网帧固定为 `0` |
| 802.1Q Tag | **`VID`（VLAN ID）** | 12 bit | **`20`**（VLAN 10 为 `10`） | **`00 14`**（VLAN 10 为 `00 0A`） | **高频截断点**：共 `0–4095`，`0` 与 `4095` 保留，可用 `1–4094` |
| L2 以太网 | `EtherType` | 2B | `0x0800`（IPv4） | `08 00` | ARP 为 `0x0806`，IPv6 为 `0x86DD`，MPLS 单播为 `0x8847` |
| L3 IPv4 | `Src / Dst IP` | 8B | `10.1.10.20 → 10.1.20.20` | `0A 01 0A 14 0A 01 14 14` | 无 NAT 时跨三层路由全程保持终端原始 IP 不变 |
| L3 IPv4 | `TTL / Protocol` | 1B + 1B | `63` / `1`（ICMP） | `3F` / `01` | 每经过一次 `Vlanif` 三层路由转发，TTL 严格减 `1`（`64 → 63`） |

> 帧长说明：插入 4 字节 802.1Q Tag 后，标准以太网最大帧长由 **1518 字节** 扩展为 **1522 字节**（含 4B FCS），现代交换机均原生支持 Baby Giant 帧无需调低终端 MTU。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（SW1 核心网关 + SW2 接入 · S5700）]
# === 1. 在核心交换机 SW1 上配置 VLAN、接口与 Vlanif 网关 ===
# 进入系统视图
system-view
# 修改设备主机名为 SW1 便于排障区分
sysname SW1
# 批量创建业务 VLAN 10 与 VLAN 20
vlan batch 10 20
# 进入连接 PC1 的物理接口视图
interface GigabitEthernet0/0/1
 # 将接口二层链路类型配置为 Access
 port link-type access
 # 将该 Access 接口划入默认 VLAN 10（PVID=10）
 port default vlan 10
# 退出 GE0/0/1 接口视图
quit
# 进入连接 SW2 的级联接口视图
interface GigabitEthernet0/0/24
 # 将接口二层链路类型配置为 Trunk
 port link-type trunk
 # 在 Trunk 链路放行 VLAN 10 与 VLAN 20（缺一会导致对应网段静默丢包）
 port trunk allow-pass vlan 10 20
 # 按安全加固建议移除未使用的默认 VLAN 1 放行权限
 undo port trunk allow-pass vlan 1
# 退出 GE0/0/24 接口视图
quit
# 创建并进入 VLAN 10 的三层虚接口 Vlanif10
interface Vlanif10
 # 配置 VLAN 10 终端默认网关 IP 与子网掩码
 ip address 10.1.10.1 255.255.255.0
# 退出 Vlanif10 接口视图
quit
# 创建并进入 VLAN 20 的三层虚接口 Vlanif20
interface Vlanif20
 # 配置 VLAN 20 终端默认网关 IP 与子网掩码
 ip address 10.1.20.1 255.255.255.0
# 退出 Vlanif20 接口视图
quit

# === 2. 在接入交换机 SW2 上创建 VLAN 并配置 Trunk 与接入口 ===
# 进入系统视图
system-view
# 修改设备主机名为 SW2
sysname SW2
# 批量创建 VLAN 10 与 VLAN 20（仅放行 Trunk 而不创建 VLAN 仍会丢包）
vlan batch 10 20
# 进入连接 SW1 的上联级联接口视图
interface GigabitEthernet0/0/24
 # 将上联接口链路类型配置为 Trunk
 port link-type trunk
 # 放行 VLAN 10 与 VLAN 20 保持与 SW1 对称
 port trunk allow-pass vlan 10 20
 # 移除未使用的默认 VLAN 1 放行权限
 undo port trunk allow-pass vlan 1
# 退出 GE0/0/24 接口视图
quit
# 进入连接 PC2 的接入接口视图
interface GigabitEthernet0/0/2
 # 将接入接口链路类型配置为 Access
 port link-type access
 # 将该 Access 接口划入默认 VLAN 20（出向自动剥离 Tag）
 port default vlan 20
# 退出 GE0/0/2 接口视图
quit
```

```text [VRP 8（SW1 核心网关 · CloudEngine CE）]
# 进入系统视图
system-view
# 设置设备主机名为 SW1
sysname SW1
# 批量创建 VLAN 10 与 VLAN 20
vlan batch 10 20
# 进入连接 PC1 的物理接口视图（VRP 8 命名规范）
interface GE1/0/1
 # 确保接口工作在二层交换模式
 portswitch
 # 将接口链路类型配置为 Access
 port link-type access
 # 将该 Access 接口划入 VLAN 10
 port default vlan 10
# 退出 GE1/0/1 接口视图
quit
# 进入连接 SW2 的上联接口视图
interface GE1/0/24
 # 确保接口工作在二层交换模式
 portswitch
 # 将接口链路类型配置为 Trunk
 port link-type trunk
 # 放行 VLAN 10 与 VLAN 20
 port trunk allow-pass vlan 10 20
 # 按最小放行原则移除默认 VLAN 1
 undo port trunk allow-pass vlan 1
# 退出 GE1/0/24 接口视图
quit
# 创建并进入 VLAN 10 三层虚接口视图
interface Vlanif10
 # 配置 VLAN 10 默认网关地址与掩码
 ip address 10.1.10.1 255.255.255.0
# 退出 Vlanif10 接口视图
quit
# 创建并进入 VLAN 20 三层虚接口视图
interface Vlanif20
 # 配置 VLAN 20 默认网关地址与掩码
 ip address 10.1.20.1 255.255.255.0
# 退出 Vlanif20 接口视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [Hybrid 扩展场景（终端二层隔离且共享服务器 VLAN 30）]
# 进入系统视图
system-view
# 批量创建客户端 VLAN 10 与共享服务器 VLAN 30
vlan batch 10 30
# 进入连接 VLAN 10 终端的接口视图
interface GigabitEthernet0/0/5
 # 将接口链路类型配置为 Hybrid（华为盒式交换机默认即 Hybrid）
 port link-type hybrid
 # 设置终端入向 Untagged 帧归属的 PVID 为 10
 port hybrid pvid vlan 10
 # 出向对 VLAN 10 与 VLAN 30 均剥离 Tag，使普通终端可直连接收
 port hybrid untagged vlan 10 30
# 退出 GE0/0/5 接口视图
quit
# 进入连接共享服务器的接口视图
interface GigabitEthernet0/0/10
 # 将服务器接口链路类型配置为 Hybrid
 port link-type hybrid
 # 设置服务器入向 Untagged 帧归属的 PVID 为 30
 port hybrid pvid vlan 30
 # 出向对 VLAN 10 与 VLAN 30 均剥离 Tag 完成二层双向互通
 port hybrid untagged vlan 10 30
# 退出 GE0/0/10 接口视图
quit
```

```text [验证与排障命令]
# 一览所有二层接口的链路类型、PVID 及 Tagged / Untagged 放行列表
display port vlan
# 查看已创建的 VLAN 清单及每个 VLAN 内处于 UP 状态的成员端口
display vlan
# 核查 Vlanif10 与 Vlanif20 的物理状态与协议状态是否均为 up/up
display ip interface brief
# 查看 SW1 核心交换机是否已生成 10.1.10.0/24 与 10.1.20.0/24 直连路由
display ip routing-table
# 核对 VLAN 20 内是否已通过 Trunk 学到 PC2 的 MAC 地址
display mac-address vlan 20
# 核查核心网关是否正确解析出 PC1 与 PC2 的 ARP 表项
display arp all
# 在 SW1 上指定 Vlanif10 源地址测试到 PC2 的连通性
ping -a 10.1.10.1 10.1.20.20
```

:::

```text [预期正常回显摘要（示例）]
# display port vlan 关键列：GE0/0/24  trunk  1  TG: 10 20
# display ip interface brief 关键列：Vlanif10  10.1.10.1/24  up  up  |  Vlanif20  10.1.20.1/24  up  up
# display mac-address vlan 20 关键列：5489-98b2-0002  20  -  GE0/0/24  dynamic
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障报文特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| PC1 能 ping 通 `10.1.10.1` 和 `10.1.20.1`，却 ping 不通 PC2 | Step 2 Trunk | `VID=20` 的 Tagged 帧（ARP Request / ICMP）在 Trunk 被丢弃 | `display port vlan` | 在 SW1 与 SW2 **两端** Trunk 接口补齐 `port trunk allow-pass vlan 20` |
| Trunk 已配 `allow-pass vlan 20`，跨交换机仍不通 | Step 2 Trunk | 某台交换机未创建 VLAN 20，`display port vlan` 中不显示该 VLAN | `display vlan` | 在缺失设备上执行 `vlan 20`（或 `vlan batch 10 20`） |
| `Vlanif20` 物理 UP 但协议持续 `DOWN` | SW1 网关 | VLAN 20 内没有任何处于 UP 状态的 Access 端口或已放行该 VLAN 的 UP Trunk | `display ip interface brief` | 确认至少有一个 VLAN 20 成员端口物理链路为 `UP` 且未被 STP 全部阻塞 |
| 跨 Trunk 出现异常串 VLAN（VLAN 10 收到 VLAN 20 广播） | Step 2 Trunk | 两端 Trunk 的 **Native VLAN（`port trunk pvid vlan`）不一致** | `display port vlan` | 统一链路两端的 Trunk PVID（推荐两端保持一致且移除业务 VLAN 作为 PVID） |
| 同 VLAN 互通正常，跨 VLAN 无法访问且 `display arp` 无网关 | Step 1 终端 | 终端漏配默认网关或子网掩码过大（误判跨网段为同网段直发 ARP） | 终端 `ipconfig` / `display arp` | 修正终端掩码为 `/24` 并指向对应 `Vlanif` 地址 |

```mermaid
flowchart TD
    S["PC1 (VLAN 10) 无法 ping 通 PC2 (VLAN 20)"] --> C1{"PC1 能 ping 通自身网关 10.1.10.1?"}
    C1 -- "否" --> F1["查 SW1 GE0/0/1 是否划入 VLAN 10、Vlanif10 是否 up/up"]
    C1 -- "是" --> C2{"SW1 Vlanif20 状态是否为 up/up?"}
    C2 -- "否" --> F2["确认 SW1 已创建 VLAN 20 且至少一个成员口物理 UP"]
    C2 -- "是" --> C3{"SW1 上 display mac-address vlan 20 有 PC2 MAC?"}
    C3 -- "否" --> F3["查两端 display port vlan 与 display vlan 是否均创建并放行 VLAN 20"]
    C3 -- "是" --> C4{"两端 Trunk PVID 是否一致且 PC2 网关为 10.1.20.1?"}
    C4 -- "否" --> F4["对齐两端 Trunk PVID 并修正 PC2 网关/主机防火墙"]
    C4 -- "是" --> F5["排查中间 ACL 过滤、STP 阻塞端口或终端防火墙拦截 ICMP"]
```

### 考证与面试自测

1. **为什么 `Vlanif20` 刚配置完 IP 地址时 `display ip interface brief` 可能显示 `down/down`？**
   `Vlanif` 属于逻辑三层虚接口，其 UP 条件是：VLAN 20 已创建、接口未被 `shutdown`，且交换机上**至少存在一个**允许 VLAN 20 通过的物理接口（或 Eth-Trunk）处于物理 `UP` 状态。
2. **Trunk 接口与 Hybrid 接口最本质的区别是什么？**
   Trunk 接口在出方向**最多只允许 1 个 VLAN（即与 PVID 相同的 VLAN）不带 Tag 发出**；Hybrid 接口则允许管理员手工指定**多个 VLAN** 在出方向均以 Untagged 方式发出，更适合终端二层精细化隔离场景。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/vlan.md` | —（原深度微课保留对照） | 深度微课 | 802.1Q Tag 结构与广播域隔离已融入本专题 |
| `HCIA/lessons/trunk.md` | —（原深度微课保留对照） | 深度微课 | Trunk 放行规则、PVID 一致性与漏放行排障已融入本专题 |
| `HCIA/lessons/vlanif.md` | —（原深度微课保留对照） | 深度微课 | 跨 VLAN 三层路由重写 MAC/TTL 与 `up/up` 条件已融入本专题 |
| `HCIA/lessons/vlan-*.md`, `trunk-*.md`, `hybrid-*.md`, `access-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 运行迁移脚本汇总至待融合草案并移入 `archive/` |

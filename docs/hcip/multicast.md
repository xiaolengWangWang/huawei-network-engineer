---
id: hcip-multicast
title: IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换深度解析
track: hcip
type: topic
status: stable
rfc:
  - RFC 3376
  - RFC 7761
  - RFC 4541
tags:
  - hcip
  - multicast
  - igmp
  - pim-sm
  - rpf
  - rp
  - igmp-snooping
  - packet-flow
  - vrp
poster: multicast-pim
legacy_sources:
  - HCIP/01-核心路由协议与策略.md
  - HCIP/lessons/igmp-*.md
  - HCIP/lessons/pim-*.md
  - HCIP/lessons/multicast-*.md
---

# IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换深度解析

> 核心结论：IP 组播由源端发送**单份数据流**、网络在三层分叉点按需复制，但转发前必须执行 **RPF（逆向路径转发）校验**防环。工程最高发故障“PIM 邻居与 IGMP 加组正常却黑屏无流”源于 **RPF 校验失败**：组播报文从次优接口 `GE0/0/1` 到达，而单播回溯源 `10.1.1.10` 最优出接口为 `GE0/0/0`，路由器直接**静默丢弃**且不返回 ICMP 差错。

## 1. 协议定位与参考拓扑

IPv4 组播三段协同：主机与最后一跳（LHR）跑 **IGMP**（IP Proto `2`）；二层交换机跑 **IGMP Snooping**（RFC 4541）抑制 VLAN 泛洪；三层路由器间跑 **PIM**（IP Proto `103`，目的 `224.0.0.13`）依托既有单播路由构建 **RPT 共享树** 与 **SPT 最短路径树**。

| 地址范围 | 分类 | 转发范围 | 典型地址与用途 |
| :--- | :--- | :---: | :--- |
| **`224.0.0.0/24`** | 永久局部链接 | 本地（`TTL=1`） | `.1` 全主机、`.2` 全路由、`.5/.6` OSPF、`.13` PIM、`.22` IGMPv3 |
| `224.0.1.0–231.255.255.255` | 全网/临时组播 | 可跨三层 | NTP `224.0.1.1` 及公网 ASM 组播 |
| **`232.0.0.0/8`** | **SSM** 指定源 | 跨三层 `(S, G)` | 配合 IGMPv3 直建 SPT，**无需 RP/RPT** |
| **`239.0.0.0/8`** | **管理范围私网** | 企业/AS 内部 | 类似 RFC 1918 私网段，**IPTV / 行情首选** |

### IPv4 → 组播 MAC 映射规则（`32:1` 重叠陷阱）

IEEE 固定高 **25 bit** 为 `0100-5E` + `0`（`0100-5E00-0000`–`0100-5E7F-FFFF`），仅拷贝 IPv4 组播地址**低 23 bit**。扣除 D 类固定前缀 `1110`（4 bit），中间 **$32 - 4 - 23 = 5\text{ bit}$ 丢失**，造成 **$2^5 = 32$ 个 IP 映射到同一 MAC**：

- **重叠示例（低 23 bit 相同，均映射 `0100-5E01-0101`）**：`224.1.1.1`（`1110` **0000.0**`0000001...`）、`224.129.1.1`（`1110` **0000.1**`0000001...`）、`232.129.1.1`（`1110` **1000.1**`0000001...`）、**`239.1.1.1`**（`1110` **1111.0**`0000001...`）、`239.129.1.1`（`1110` **1111.1**`0000001...`）。
- **规划红线**：**严禁分配 `239.0.0.x` 与 `239.128.0.x`**，其 MAC（`0100-5E00-00xx`）与 `224.0.0.x` 控制协议重叠，即使开启 IGMP Snooping 仍会整 VLAN 泛洪并冲击 CPU。

| 设备角色 | 接口与 IP | 角色定位 | 核心职责 |
| :--- | :--- | :--- | :--- |
| Host（接收者） | `10.1.20.20/24` | IGMPv2 成员 | 发送 `Report (239.1.1.1)` 加入组播组 |
| LHR（最后一跳） | `GE0/0/0`(RPF) · `GE0/0/1`(`10.0.13.2/30`) · `GE0/0/2` | PIM DR / 查询器 | 向 RP 发 `Join (*, G)`；**RPF 校验**；首包切 **SPT** |
| RP（汇聚点） | `Lo0 10.10.0.1/32` | 共享树树根 | 终结 `Register`，桥接 `(*, G)` 与 `(S, G)` |
| Source / FHR | 源 `10.1.1.10/24` · 出口 `10.0.34.2/30` | 源端 DR | 首包单播封装 `PIM Register` 发往 RP |

## 2. 报文数据流动与封装演变

下方双平面海报将 **控制面建树与注册** 与 **数据面 RPF 校验、复制转发及 SPT 切换** 上下拆解；点击 **故障拦截** 可重现组播流自次优口 `GE0/0/1` 抵达 LHR、与单播最优口 `GE0/0/0` 冲突导致 `RPF` 静默丢弃。

<PacketFlowPoster protocol="multicast-pim" />

```mermaid
sequenceDiagram
    participant Host as "Host 接收者 (10.1.20.20)"
    participant LHR as "LHR 最后一跳 (GE0/0/0 RPF)"
    participant RP as "RP 汇聚点 (Lo0 10.10.0.1)"
    participant FHR as "Source / FHR (10.1.1.10)"

    Host->>LHR: "1. [控制面] IGMPv2 Report (Proto=2, TTL=1, 239.1.1.1)"
    LHR->>RP: "2. [控制面] PIM Join (*, 239.1.1.1) -> 224.0.0.13 建 RPT"
    FHR->>RP: "3. [控制面] 单播 PIM Register (Type=1) -> RP 反推 (S,G) SPT"
    RP->>LHR: "4. [数据面] 10.1.1.10->239.1.1.1 (0100-5E01-0101) 核验 RPF"
    LHR->>Host: "5. [数据面] RPF 通过 -> MFIB 复制 + IGMP Snooping 交付"
    LHR->>FHR: "6. [数据面] 首包阈值 0 -> Join (10.1.1.10,239.1.1.1) + Prune (*,G,rpt)"
```

## 3. 关键报文逐字段解析

### 3.1 IGMPv1 / v2 / v3 差异矩阵

| 对比维度 | IGMPv1（RFC 1112） | **IGMPv2**（默认） | **IGMPv3**（RFC 3376） |
| :--- | :--- | :--- | :--- |
| 报文 Type | 查询 `0x11`、报告 `0x12` | 查询 `0x11`、报告 `0x16`、**离组 `0x17`** | 查询 `0x11`、**报告 `0x22`**（带源列表） |
| 查询器选举 | 由 PIM DR 兼任 | 独立选举：**接口 IP 最小者** | 独立选举：**接口 IP 最小者** |
| 离开机制 | 静默超时（`130s`） | 发 `Leave` 至 `224.0.0.2` 触发特定组查询 | 发模式变更报告至 `224.0.0.22` |
| 报告抑制 / SSM | 支持抑制 / 不支持 | 支持抑制 / 不支持 | **取消抑制** / **原生支持 SSM** |

### 3.2 PIM-DM vs PIM-SM 与 RPT/SPT 切换

| 对比维度 | PIM-DM（密集 · 推模式） | **PIM-SM**（稀疏 · 拉模式 · RFC 7761） |
| :--- | :--- | :--- |
| 建树逻辑 | 先全网**扩散**，无成员回**剪枝**（`180s` 周期重扩散） | 默认不发流，通过 **RP** 显式 **Join 按需拉取** |
| 分发树 / RP | 仅 `(S, G)` SPT / 无需 RP | `(*, G)` RPT + `(S, G)` SPT / **需静态 RP 或 BSR/C-RP** |
| 特有报文 | `Graft`（`6`）、`Graft-Ack`（`7`） | `Register`（`1`）、`Register-Stop`（`2`）、`BSR`（`4`）、`C-RP`（`8`） |

- **RPT → SPT 切换**：华为默认 **`spt-switch-threshold 0`**，LHR 沿 RPT 收到源 `10.1.1.10` 的**首包**即获悉源 IP，立刻向源发送 `PIM Join (10.1.1.10, 239.1.1.1)`（标志 `S=1,W=0,R=0` = `0x04`），切通后向 RP 发送 `Prune (*, G, rpt)`（RFC 7761 `(S, G, rpt)` 位 `0x05`）停发 RP 侧重复流量。

### 3.3 RPF 校验选路顺序与核心报文字段

对校验目标（`(S, G)` 查源 `S`，`(*, G)` 查 `RP`）检索**单播路由表、MBGP 路由表、组播静态路由表**，仅当**实际入接口 == RPF 接口**才放行：

1. **最长掩码优先**：掩码更精确者胜出（华为表内默认最长掩码；跨三张表开启 `multicast longest-match` 时先比掩码，未开启时跨表先比优先级）。
2. **路由优先级（Preference）**：数值小优先（`ip rpf-route-static` 默认 **`1`**，OSPF `10`、IS-IS `15`、单播静态 `60`、MBGP `255`）；同优先级按 **`组播静态 > MBGP > 单播`**。
3. **接口 IP 较大者优先**：同表等价路由（ECMP）优选 **RPF 邻居下一跳 IP 较大者**（直连选本端接口 IP 较大者）。

| 报文（阶段） | IPv4 关键头 | Type / HEX | 关键字段含义 |
| :--- | :--- | :---: | :--- |
| IGMPv2 Report（Step 1） | `Proto=2`, `TTL=1`, `239.1.1.1` | `0x16` (`F9 FC`) | 含 Router Alert 选项，MAC `0100-5E01-0101` |
| PIM Join `(*,G)`（Step 2） | `Proto=103`, `TTL=1`, `224.0.0.13` | `Type=3` (`0x23`) | `Holdtime=210s`，`SWR=0x07` 指向 `10.10.0.1/32` |
| PIM Register（Step 3） | `Proto=103`, **单播** `→10.10.0.1` | `Type=1` (`0x21`) | `N=0` 载首包完整报文；`N=1` 为空注册探活 |
| PIM Join `(S,G)`（Step 6） | `Proto=103`, `TTL=1`, `224.0.0.13` | `Type=3` (`0x23`) | `S=1`（`0x04`）连源 `10.1.1.10`；剪枝 RPT 置 `0x05` |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（PIM-SM 静态 RP 基础配置）]
# 进入系统视图（FHR / RP / LHR 均需全局开启组播）
system-view
# 全局使能 IPv4 组播路由功能
multicast routing-enable
# 进入 LHR 上行最优接口 GE0/0/0
interface GigabitEthernet0/0/0
 # 使能 PIM-SM 协议
 pim sm
# 进入 LHR 冗余上行接口 GE0/0/1
interface GigabitEthernet0/0/1
 # 使能 PIM-SM 协议
 pim sm
# 进入面向接收者的网关接口 GE0/0/2
interface GigabitEthernet0/0/2
 # 使能 PIM-SM 参与 DR 选举与建树
 pim sm
 # 使能 IGMP 侦听终端加组/离组报文
 igmp enable
 # 显式指定 IGMPv2（默认值）
 igmp version 2
# 进入 PIM 视图配置全网一致静态 RP
pim
 # 指定 RP 地址为 10.10.0.1（RP 自身 LoopBack0 亦须配 pim sm）
 static-rp 10.10.0.1
 # 确认默认首包阈值 0 触发 SPT 切换（infinity 为禁止切换）
 spt-switch-threshold 0
```

```text [VRP 8（PIM-SM 核心配置 · CE / NE）]
# 进入系统视图
system-view
# 全局开启 IPv4 组播路由能力
multicast routing-enable
# 进入上行互联口 GE0/0/0 开启 PIM-SM
interface GigabitEthernet0/0/0
 # 使能 PIM-SM 建立邻居
 pim sm
# 进入接收者侧接口 GE0/0/2
interface GigabitEthernet0/0/2
 # 使能 PIM-SM
 pim sm
 # 使能 IGMPv2
 igmp enable
# 若本机兼任 RP，激活 LoopBack0 的 PIM-SM
interface LoopBack0
 # 使能 PIM-SM 终结 Register 注册
 pim sm
# 进入 PIM 视图指定静态 RP
pim
 # 配置静态 RP（preferred 可优先于动态 BSR RP）
 static-rp 10.10.0.1 preferred
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [扩展：IGMP Snooping / RPF 静态路由 / BSR]
# === 1. 接入二层交换机开启 IGMP Snooping（VRP 5 S 系列） ===
# 进入系统视图
system-view
# 全局使能 IGMP Snooping（VRP 8 CE 为空格写法 igmp snooping enable）
igmp-snooping enable
# 进入接收者 VLAN 20
vlan 20
 # 在 VLAN 20 启用二层组播侦听抑制泛洪
 igmp-snooping enable
 # 单终端端口可启用快速离开
 igmp-snooping prompt-leave
# === 2. 配置组播静态路由修正 RPF（不影响单播选路） ===
# 将 10.1.1.10/32 的 RPF 下一跳指向 GE0/0/1 对端 10.0.13.1（默认优先级 1）
ip rpf-route-static 10.1.1.10 32 10.0.13.1
# === 3. 可选：动态 BSR / C-RP 选举 ===
# 进入 PIM 视图
pim
 # 指定 LoopBack0 为候选自举路由器 C-BSR
 c-bsr LoopBack0
 # 指定 LoopBack0 为候选汇聚点 C-RP
 c-rp LoopBack0
```

```text [验证与排障命令]
# 核查接口 PIM 状态与 DR 选举结果
display pim interface
# 核查 PIM 邻居表（默认 Hello 30s / 超时 105s）
display pim neighbor
# 核对全网生效 RP 地址是否一致
display pim rp-info
# 核查 LHR 学习到的 IGMP 组成员关系
display igmp group
# 核心命令：查询 10.1.1.10 的 RPF 接口与路由来源
display multicast rpf-info 10.1.1.10
# 查看 PIM (*, G) 与 (S, G) 控制面路由表
display pim routing-table
# 查看 MFIB 组播转发表与 WrongIf 丢弃计数
display multicast forwarding-table
# 在接入交换机查看 VLAN 20 组播成员端口
display igmp-snooping port-info vlan 20
```

:::

```text [预期正常回显摘要（示例）]
# display multicast rpf-info 10.1.1.10
#   RPF interface: GigabitEthernet0/0/0, RPF neighbor: 10.0.12.2, Route type: unicast
# display pim routing-table
#   (*, 239.1.1.1)          RP: 10.10.0.1, Flags: WC, Up: GE0/0/0, Down: GE0/0/2
#   (10.1.1.10, 239.1.1.1)  RP: 10.10.0.1, Flags: SPT ACT, Up: GE0/0/0, Down: GE0/0/2
# 故障态：流量自 GE0/0/1 抵达而 RPF 为 GE0/0/0，WrongIf 计数上涨且静默丢弃
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 转发表 / 报文特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| 邻居与加组正常，主机黑屏无流 | **Step 4 RPF** | 入接口 `GE0/0/1` ≠ RPF 口 `GE0/0/0`，静默丢弃 | `display multicast rpf-info 10.1.1.10` | 调优 IGP 对称或配 `ip rpf-route-static` |
| 有 IGMP 成员但 `(*, G)` 建不起 RPT | Step 2 Join | `static-rp` 不一致或 RP `/32` 单播不可达 | `display pim rp-info` | 统一 `static-rp` 且 RP `Lo0` 开 `pim sm` |
| 源端推流但 RP 无 `(S, G)` 表项 | Step 3 Register | FHR 到 RP 单播不通或拦截 IP `Proto 103` | `display pim routing-table` | 打通单播并双向放行 `Proto 103` |
| 一机点播导致同 VLAN 全员泛洪 | Step 5 二层 | 未开 IGMP Snooping 或误用 `239.0.0.x` | `display igmp-snooping port-info vlan 20` | 启用 Snooping 并避开 `239.0/128.0.x` |
| 收到首包后中断无法切至 SPT | Step 6 SPT | 最短路径某跳漏配 `pim sm` 致 `(S, G)` 断链 | `display pim interface` | 最短路径补齐 `pim sm` 或设 `infinity` |

```mermaid
flowchart TD
    S["Host 收不到 239.1.1.1 组播流"] --> C1{"display igmp group 是否有 239.1.1.1?"}
    C1 -- "否" --> F1["查 LHR igmp enable、主机防火墙与二层 IGMP Snooping"]
    C1 -- "是" --> C2{"display pim rp-info 与 neighbor 是否一致 UP?"}
    C2 -- "否" --> F2["补齐 multicast routing-enable、pim sm 与 static-rp"]
    C2 -- "是" --> C3{"rpf-info 10.1.1.10 是否等于实际入接口?"}
    C3 -- "否" --> F3["RPF 失败静默丢弃: 调 IGP 对称或配 ip rpf-route-static"]
    C3 -- "是" --> F4["查单播 Proto 103、源包 TTL 大于 1 与 SPT 沿途 pim sm"]
```

### 考证与面试自测

1. **为何 IPv4 组播映射 MAC 会 `32:1` 重叠？举两个与 `239.1.1.1` 同 MAC 的 IP。**
   MAC 高 25 bit 固定（`0100-5E`+`0`），仅取 IP 低 23 bit，扣除 D 类 `1110` 后丢失中间 **5 bit**（$2^5=32$）。例如 `224.1.1.1`、`224.129.1.1` 与 `239.129.1.1` 均映射到 **`0100-5E01-0101`**。
2. **华为 VRP 默认何时触发 RPT → SPT 切换？如何强制永久走 RPT？**
   默认 `spt-switch-threshold 0`，收到源端**第 1 个组播包**即切换；在 `pim` 视图配置 **`spt-switch-threshold infinity`**（VRP 8 需 `commit`）可禁止切换。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/01-核心路由协议与策略.md` | —（保留对照） | 综合主文档 | 组播地址分类与 32:1 MAC 映射对齐本专题 |
| `HCIP/lessons/igmp-*.md` | `archive/HCIP/lessons/igmp-*.md` | 短卡片集合 | IGMPv1/v2/v3 矩阵与 Snooping 已融合归档 |
| `HCIP/lessons/pim-*.md` | `archive/HCIP/lessons/pim-*.md` | 短卡片集合 | PIM-DM/SM 与 RPT/SPT 切换已融合归档 |
| `HCIP/lessons/multicast-*.md` | `archive/HCIP/lessons/multicast-*.md` | 短卡片集合 | RPF 选路与静态 RPF 排障已融合归档 |

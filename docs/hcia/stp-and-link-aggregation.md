---
id: hcia-stp-and-link-aggregation
title: STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合深度解析
track: hcia
type: topic
status: stable
rfc:
  - IEEE 802.1D
  - IEEE 802.1w
  - IEEE 802.1AX
tags:
  - hcia
  - stp
  - rstp
  - eth-trunk
  - lacp
  - bpdu
  - packet-flow
  - vrp
poster: stp-lacp
legacy_sources:
  - HCIA/lessons/stp.md
  - HCIA/lessons/stp-*.md
  - HCIA/lessons/rstp-*.md
  - HCIA/lessons/mstp-*.md
  - HCIA/lessons/eth-trunk-*.md
  - HCIA/lessons/lacp-*.md
---

# STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合深度解析

> 核心结论：**Eth-Trunk LACP（IEEE 802.1AX）** 将多条物理链路捆绑为单一逻辑口实现带宽叠加、逐流负载分担与 `M:N` 热备；**RSTP（IEEE 802.1w）** 在环形拓扑中选举唯一根桥并阻塞冗余路径，借 **Proposal / Agreement** 与 **Edge Port** 实现毫秒级收敛，再配合根保护、BPDU 保护与环路保护守住二层边界。

## 1. 协议定位与参考拓扑

LACP 与 RSTP 均工作在 **数据链路层（L2）**，遵循“**先聚合、后破环**”顺序：物理口先经 **LACPDU（`0180-C200-0002`，`0x8809`）** 聚合成 `Eth-Trunk 1`，上层 RSTP 将其视为单条逻辑链路参与选举，避免单根光纤闪断触发全网重算。

| 设备角色 | 接口规划 | 关键 BID / LACP 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| **SW1（根桥）** | `GE0/0/1–3` → `Eth-Trunk 1` | STP `Pri 4096` · `4C1F-CC01-0001` · LACP `Pri 100` | 唯一根桥与 LACP 主动端，`max active-linknumber 2` |
| **SW2（汇聚）** | `Eth-Trunk 1`；`GE0/0/24` | STP `Pri 32768` · `4C1F-CC02-0002` · LACP `32768` | 与 SW1 执行 P/A 快速收敛，汇聚接入流量 |
| **SW3（接入）** | `GE0/0/24`；`GE0/0/10`；`GE0/0/12` | STP `Pri 32768` · `4C1F-CC03-0003` | `GE0/0/10` 边缘口 + BPDU 保护；`GE0/0/12` 根保护 |
| **Rogue / PC** | 接 SW3 `GE0/0/10` 或 `GE0/0/12` | 非法桥 `00E0-FC99-0099` · `Pri 0` | 正常终端直通；故障态注入 `Pri 0` 更优 BPDU |

## 2. 报文数据流动与封装演变

下方视图展示 **LACP 聚合 → RST BPDU 选根 → P/A 握手 → Edge Port 直通 → 根保护校验** 五步；切换 **故障拦截** 可查看私接 `Pri 0` 非法交换机触发 `stp root-protection` 置 `Discarding` 的过程。

<PacketFlowPoster protocol="stp-lacp" />

```mermaid
sequenceDiagram
    participant SW1 as "SW1 根桥 (Pri 4096 · LACP 100)"
    participant SW2 as "SW2 汇聚 (Pri 32768)"
    participant SW3 as "SW3 接入 (Edge / Root-Protect)"
    participant ROGUE as "Rogue/PC (非法 Pri 0)"

    SW1->>SW2: "1. LACPDU (0180-C200-0002, 0x8809, Sub=0x01, Pri=100)"
    Note over SW1,SW2: "3 条 GE 协商为 2 Selected + 1 Unselected 热备"
    SW1->>SW2: "2. RST BPDU (0180-C200-0000, LLC 42 42 03, RootPri=4096)"
    SW2-->>SW1: "3. P/A 应答 Agreement (Flags=0x48, Role=Root, RPC=10000)"
    SW3->>ROGUE: "4. Edge Port 跳过 30s 等待直接 Forwarding"
    ROGUE-->>SW3: "5. 故障态: 非法 BPDU (Pri=0) -> Root-Protect 置 Discarding"
```

| 阶段 | 方向 | 入站状态 / 报文 | 节点处理动作 | 出站结果 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `SW1 → SW2` | 3 条 GE 物理 UP | 互发 LACPDU 选主动端（`100`），按上限 `2` 选活动口 | `Eth-Trunk 1` 逻辑 UP（2 主 1 备） |
| 2 | `SW1 → SW2` | 初始各自宣称根桥 | 每 `2s` 发 RST BPDU，比 `{Root BID, RPC, Sender BID, PID}` | SW1（`Pri 4096`）当选唯一根桥 |
| 3 | `SW2 → SW1` | 收到 `Proposal=1` (`0x0E`) | 点对点链路执行 Sync 阻塞非边缘 DP，回 `Agreement` | `Flags=0x48`，毫秒级进 `Forwarding` |
| 4 | `SW3 → PC` | 终端接入口 UP | 识别 `edged-port`，跳过 30s 延时且翻动不发 TC | 业务直通，MAC 表零抖动 |
| 5 | `Rogue → SW3` | 非法 `RootPri=0` BPDU | 开启根保护的 DP 拒收更优 BPDU，拒绝切换角色 | 置 **`Discarding`**，撤除后 `2×FD` 自愈 |

### 2.1 RSTP 4 种端口角色与 3 种状态矩阵

| 类别 | RSTP 名称 | 对应 STP (802.1D) | 学 MAC | 转数据 | 核心要点 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **角色** | **Root Port (RP)** | Root Port | 视状态 | 视状态 | 非根桥唯一，距根桥累计开销最小 |
| **角色** | **Designated Port (DP)** | Designated Port | 视状态 | 视状态 | 每网段唯一，向下游发最优 BPDU |
| **角色** | **Alternate Port (AP)** | Blocking | 否 | 否 | 收**他桥**更优 BPDU，作 RP 热备 |
| **角色** | **Backup Port (BP)** | Blocking | 否 | 否 | 收**本桥**更优 BPDU，作 DP 热备 |
| **状态** | **Discarding** | Disabled / Blocking / Listening | 否 | 否 | 合并 3 种旧状态，仍正常处理 BPDU |
| **状态** | **Learning** | Learning | **是** | 否 | 构建 MAC 表减少切流初期泛洪 |
| **状态** | **Forwarding** | Forwarding | **是** | **是** | 正常收发业务帧与周期性 BPDU |

- **VRP 5 vs VRP 8 聚合命令**：**VRP 5**（S5700/S6700）静态 LACP 为 **`mode lacp-static`**；**VRP 8**（CloudEngine CE）简化为 **`mode lacp`**。修改 `mode` 前须先清空成员口。开启 **`lacp preempt enable`** 可让恢复的高优先级主口按延迟（默认 **30s**）回切。
- **四大 STP 保护**：**边缘端口**（`stp edged-port enable`，终端口直通不发 TC）、**BPDU 保护**（全局 `stp bpdu-protection`，边缘口收 BPDU 即 `error-down`）、**根保护**（`stp root-protection`，仅 DP 生效，拦截更优 BPDU 置 `Discarding`）、**环路保护**（`stp loop-protection`，仅 RP/AP 生效，防单向光纤失联成环）。

## 3. 关键报文逐字段解析

> 线速帧摘要：`802.3(4C1F-CC01-0001 → 0180-C200-0000, Len=0x0027) | LLC(42 42 03) | RST BPDU(Proto=0x0000, Ver=0x02, Type=0x02, Flags=0x3C, RootBID=4096.4C1F-CC01-0001, RPC=0)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| 802.3 | `Dst MAC` | 6B | `0180-C200-0000` | `01 80 C2 00 00 00` | STP 组播 MAC；LACP 用 `0180-C200-0002`（`0x8809`） |
| 802.3 | `Length / LLC` | 2B+3B | `39` / `42 42 03` | `00 27 42 42 03` | 3B LLC + 36B RST BPDU（传统 STP 为 38B `0x0026`） |
| BPDU | `Proto/Ver/Type` | 4B | `0x0000 / 0x02 / 0x02` | `00 00 02 02` | STP `00/00`、RSTP `02/02`、MSTP `03/02` |
| BPDU | **`Flags`** | 1B | `0x3C` / `0x0E` / `0x48` | `3C` / `0E` / `48` | `Bit7→0`: `TCA\|A\|F\|L\|Role(2b)\|P\|TC`（`10`=RP `11`=DP） |
| BPDU | **`Root ID`** | 8B | `4096.4C1F-CC01-0001` | **`10 00 4C 1F CC 01 00 01`** | **截断点**：步长 4096；非法 `Pri 0` 为 `00 00 ...` |
| BPDU | `Root Path Cost` | 4B | `0` / `10000` / `30000` | `00000000` / `00002710` | 默认 `dot1t`：GE=`20000`、2×GE=`10000`、SW3=`30000` (`7530`) |
| BPDU | `BID / Port ID` | 8B+2B | 桥 ID / `128.#1` | `... / 80 01` | 端口优先级默认 `128`（`0x80`），步长 16 |
| BPDU | `Timers` | 8B | `0 / 20 / 2 / 15 s` | `0000 1400 0200 0F00` | RSTP 邻居超时 **`3 × Hello = 6s`** |

> LACPDU 速查：`Dst MAC = 0180-C200-0002` · `EtherType = 0x8809` · `Subtype = 0x01` · `Version = 0x01` · `Actor SysPri = 0x0064 (100)` · `Actor State = 0x3D`（Active / Long / Agg / Sync / Collecting / Distributing）。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（SW1 根桥 · mode lacp-static · S5700）]
# 进入系统视图
system-view
# 修改设备主机名为 SW1
sysname SW1
# 批量创建业务 VLAN 10 与 20
vlan batch 10 20
# 设全局 LACP 优先级 100 当选主动端（默认 32768）
lacp priority 100
# 进入 Eth-Trunk 1 聚合逻辑口视图
interface Eth-Trunk1
 # 设静态 LACP 模式（VRP 5 关键字为 lacp-static）
 mode lacp-static
 # 批量加入 3 条千兆成员口
 trunkport GigabitEthernet 0/0/1 to 0/0/3
 # 限制最大活动接口数为 2 条（2 主 1 备）
 max active-linknumber 2
 # 开启 LACP 优先级抢占
 lacp preempt enable
 # 配置抢占等待延迟为 20 秒（默认 30 秒）
 lacp preempt delay 20
 # 按源目的 IP 逐流负载分担防乱序
 load-balance src-dst-ip
 # 设为二层 Trunk 接口
 port link-type trunk
 # 放行 VLAN 10 与 VLAN 20
 port trunk allow-pass vlan 10 20
# 退出 Eth-Trunk 1 视图
quit
# 进入主用成员口 GE0/0/1 视图
interface GigabitEthernet0/0/1
 # 调低接口 LACP 优先级优先 Selected
 lacp priority 100
# 退出 GE0/0/1 视图
quit
# 进入主用成员口 GE0/0/2 视图
interface GigabitEthernet0/0/2
 # 调低接口 LACP 优先级优先 Selected
 lacp priority 100
# 退出 GE0/0/2 视图
quit
# 全局启用生成树协议
stp enable
# 切换生成树模式为 RSTP
stp mode rstp
# 指定路径开销为 IEEE 802.1t 标准
stp pathcost-standard dot1t
# 设桥优先级 4096 稳定当选核心根桥
stp priority 4096
```

```text [VRP 8（SW1 根桥 · mode lacp · CloudEngine CE）]
# 进入系统视图
system-view
# 修改设备主机名为 SW1
sysname SW1
# 批量创建业务 VLAN 10 与 20
vlan batch 10 20
# 设全局 LACP 优先级 100 当选主动端
lacp priority 100
# 进入 Eth-Trunk 1 逻辑口视图
interface Eth-Trunk1
 # 设静态 LACP 模式（VRP 8 简化为 mode lacp）
 mode lacp
 # 切换逻辑口为二层交换模式
 portswitch
 # 限制最大活动接口数为 2 条
 max active-linknumber 2
 # 开启 LACP 优先级抢占
 lacp preempt enable
 # 配置抢占延迟为 20 秒
 lacp preempt delay 20
 # 设为 Trunk 链路类型
 port link-type trunk
 # 放行 VLAN 10 与 VLAN 20
 port trunk allow-pass vlan 10 20
# 退出 Eth-Trunk 1 视图
quit
# 进入成员口 GE1/0/1 视图（VRP 8 命名）
interface GE1/0/1
 # 绑定物理成员口至 Eth-Trunk 1
 eth-trunk 1
 # 调低接口 LACP 优先级为 100
 lacp priority 100
# 退出 GE1/0/1 视图
quit
# 将生成树模式设为 RSTP
stp mode rstp
# 设桥优先级 4096 当选根桥
stp priority 4096
# 提交候选配置使其在 VRP 8 生效
commit
```

```text [SW3 接入保护（Edge / BPDU / 根保护 / 环路保护）]
# 进入 SW3 系统视图
system-view
# 统一设为 RSTP 模式
stp mode rstp
# 全局开启 BPDU 保护防边缘口私接交换机
stp bpdu-protection
# 配置 error-down 30 秒后自动恢复
error-down auto-recovery cause bpdu-protection interval 30
# 进入上联根端口视图
interface GigabitEthernet0/0/24
 # 开启环路保护防单向光纤故障成环
 stp loop-protection
# 退出 GE0/0/24 视图
quit
# 进入终端接入口视图
interface GigabitEthernet0/0/10
 # 配为边缘端口秒级进入 Forwarding
 stp edged-port enable
# 退出 GE0/0/10 视图
quit
# 进入下行指定端口视图
interface GigabitEthernet0/0/12
 # 开启根保护拦截非法更优 BPDU
 stp root-protection
# 退出 GE0/0/12 视图
quit
```

```text [验证与排障命令]
# 核查 Eth-Trunk 模式、活动口数与 Selected 状态
display eth-trunk 1
# 查看 LACPDU 收发计数与错包
display lacp statistics eth-trunk 1
# 一览端口角色、状态与保护类型
display stp brief
# 查看全局根桥 ID、开销标准与 TC 计数
display stp
# 排查被根/环路保护阻塞的异常端口
display stp abnormal-port
# 定位泛洪 TC BPDU 的二层震荡接口
display stp tc-bpdu statistics
# 检查 error-down 端口及恢复倒计时
display error-down recovery
```

:::

```text [预期正常回显摘要（示例）]
# display eth-trunk 1：WorkingMode: LACP | Max Active: 2 | GE0/0/1 Selected  GE0/0/2 Selected  GE0/0/3 Unselect
# display stp brief：Eth-Trunk1 DESI FORWARDING NONE | GE0/0/10 DESI FORWARDING BPDU | GE0/0/12 DESI FORWARDING ROOT
# display stp abnormal-port（故障态）：MSTI 0  GigabitEthernet0/0/12  ROOT-PROTECTION
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| 下游接入设备后端口 `DISCARDING` | Step 5 根保护 | 收到 `RootPri < 4096` 更优 BPDU，报 `ROOT-PROTECTION` | `display stp abnormal-port` | 拔除非法交换机或调高其优先级，等 `2×FD` 自愈 |
| 终端口接小交换机后协议 `DOWN` | Step 4 边缘口 | 边缘口收 BPDU 触发 `error-down` | `display error-down recovery` | 拆除违规交换机，手工重启端口或等自动恢复 |
| `Eth-Trunk 1` 成员口长期 `Unselect` | Step 1 LACP | 速率/双工/VLAN 不一致或超 `max active-linknumber` | `display eth-trunk 1` | 对齐两端物理与 Trunk 参数，核对活动口上限 |
| 两端聚合模式不匹配致接口 `DOWN` | Step 1 LACP | 一端手工模式不发 LACPDU，对端协商超时 | `display lacp statistics eth-trunk 1` | 清空成员口后统一两端 LACP 模式 |
| 全网周期性丢包、MAC 频繁刷新 | Step 2–4 RSTP | 终端口未配 `edged-port`，上下线狂发 `TC=1` | `display stp tc-bpdu statistics` | 终端口批量部署 `stp edged-port enable` |

```mermaid
flowchart TD
    S["二层中断、丢包或聚合带宽减半"] --> C1{"eth-trunk 成员口均按预期 Selected?"}
    C1 -- "否" --> F1["核对 LACP 模式、速率双工、VLAN 与活动口上限"]
    C1 -- "是" --> C2{"stp abnormal-port 有阻塞告警?"}
    C2 -- "是" --> F2["处理 ROOT/LOOP 保护: 拔非法桥或查单向光纤"]
    C2 -- "否" --> C3{"error-down 命中 bpdu-protection?"}
    C3 -- "是" --> F3["拆除边缘口违规交换机并等待/手工恢复"]
    C3 -- "否" --> C4{"tc-bpdu statistics 持续飙升?"}
    C4 -- "是" --> F4["溯源震荡口，终端口补配 stp edged-port enable"]
    C4 -- "否" --> F5["核查 Root BID 是否漂移及开销标准一致性"]
```

### 考证与面试自测

1. **为什么汇聚互联优先选静态 LACP 而非手工负载分担？**
   手工模式不发 LACPDU，无法感知链路错连或光纤单向故障，也不支持 `M:N` 抢占备份；LACP 通过校验对端 System ID、Key 与 State 自动隔离异常成员口。
2. **VRP 5 与 VRP 8 的静态 LACP 命令有何差异？**
   VRP 5 为 `mode lacp-static`，VRP 8 为 `mode lacp`；切换模式前均须先移除 `Eth-Trunk` 下所有物理成员口。
3. **同一接口能否同时配置 `stp root-protection` 与 `stp loop-protection`？**
   不能，二者互斥：根保护仅对向下游发包的 **DP** 生效，环路保护仅对接收上游 BPDU 的 **RP / AP** 生效。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/stp.md` | —（原深度微课保留对照） | 深度微课 | 四元组选举、BID 与开销标准已融入本专题 |
| `HCIA/lessons/stp-*.md`, `rstp-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 4 角色/3 状态、Flags、P/A 与四大保护已融合归档 |
| `HCIA/lessons/mstp-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 基础保护要点已吸收，多域实例映射转 HCIP |
| `HCIA/lessons/eth-trunk-*.md`, `lacp-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | VRP 5/8 LACP 差异、主动端与抢占已融入本专题 |

---
id: hcip-campus-high-availability
title: VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用深度解析
track: hcip
type: topic
status: stable
rfc:
  - RFC 3768
  - RFC 5880
tags:
  - hcip
  - vrrp
  - bfd
  - istack
  - m-lag
  - ha
  - packet-flow
  - vrp
poster: vrrp-bfd
legacy_sources:
  - HCIP/02-园区高可用与QoS.md
  - HCIP/lessons/vrrp-*.md
  - HCIP/lessons/bfd-*.md
  - HCIP/lessons/stack-*.md
  - HCIP/lessons/m-lag-*.md
---

# VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用深度解析

> 核心结论：VRRPv2（**IP 协议号 `112`，组播 `224.0.0.18`，强制 `TTL=255`**）通过虚 IP 与虚 MAC（`0000-5E00-01{VRID}`）为终端提供零感知网关冗余，但其默认仅监控直连网关侧状态且 `Master_Down_Interval` 长达 **约 `3.61s`**；工程中必须配合 **BFD 毫秒级保活（`UDP 3784`，`100ms × 3 = 300ms`）与 `track bfd-session ... reduced 30`**，否则一旦主网关上行中断，SW1 仍维持 `Priority 120` 霸占 Master 造成终端业务长期黑洞。

## 1. 协议定位与参考拓扑

园区汇聚层承担全网终端三层网关职责，单机或上行故障将引发整栋楼/整业务区断网。本参考拓扑采用 **双汇聚 VRRP 主备（可扩展双 VRID 负载分担） + 单跳静态 BFD 联动上行核心 R1** 架构，实现终端零改造与 **`~300ms`** 级上行故障自动倒换。

| 设备角色 | 接口与 IP 地址 | 冗余标识与参数 | 核心职责说明 |
| :--- | :--- | :--- | :--- |
| PC1（接入终端） | 接入 `VLAN 10` · `10.1.10.20/24` | 网关 `10.1.10.254` · 虚 MAC `0000-5E00-010A` | 全程仅封装固定虚 MAC，主备倒换时零感知 |
| SW1（汇聚主网关） | `Vlanif10 10.1.10.252/24` · 上行 `10.0.13.1/30` | `VRID 10` · **`Pri 120`** · BFD `Discr 1→2` | 正常为 Master，周期 `1s` 发通告；上行 BFD Down 降权 **`30`** |
| SW2（汇聚备网关） | `Vlanif10 10.1.10.253/24` · 上行 `10.0.23.2/30` | `VRID 10` · **`Pri 100`** · 默认抢占启用 | 监听通告；`Pri 100 > 90` 立即升主并广播免费 ARP |
| R1（上行核心） | `10.0.13.3/30`（接 SW1）· `10.0.23.3/30`（接 SW2） | 静态 BFD 对端 `Discr 2→1`（`UDP 3784`） | 与 SW1 毫秒级双向检测，故障时 `300ms` 内超时触发 `Down` |

### `Master_Down_Interval` 与 BFD 超时计算公式

- **VRRPv2 偏移时间与超时（RFC 3768）**：`Skew_Time = (256 - Priority) / 256`，`Master_Down_Interval = 3 × Adver_Interval + (256 - Priority) / 256`。以 Backup 默认 `Priority=100`、`Adver_Interval=1s` 代入：`3 × 1 + 156 / 256 ≈` **`3.61s`**。
- **VRRP + BFD 主动降权耗时**：`有效检测时间 = max(本地 RMRI, 对端 DMTI) × 对端 Detect_Mult = 100ms × 3 =` **`300ms`**。SW1 感知 BFD `Down` 后立即发送 `Priority=90` 通告，SW2 抢占无需苦等 `3.61s`。

## 2. 报文数据流动与封装演变

下方交互海报展示 SW1 发送 `VRRP Advertisement`、与 R1 执行 `BFD Control` 毫秒保活、上行中断触发 `BFD Down` 联动降权 `120 → 90`、SW2 抢占广播免费 ARP 至业务切走 `SW2 → R1` 的完整闭环；点击 **故障拦截** 可模拟 SW1 漏配 `track bfd-session ... reduced 30` 导致“伪 Master”业务黑洞。

<PacketFlowPoster protocol="vrrp-bfd" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 终端 (10.1.10.20)"
    participant SW1 as "SW1 Master (Pri 120)"
    participant SW2 as "SW2 Backup (Pri 100)"
    participant R1 as "R1 核心 (10.0.13.3)"

    SW1->>SW2: "1. VRRP Adv (224.0.0.18, Proto=112, TTL=255, VRID=10, Pri=120, 1s)"
    SW1->>R1: "2. BFD Control (UDP 3784, TX/RX=100ms, Mult=3, Sta=11 Up)"
    Note over SW1,R1: "SW1 上行光纤或中间传输中断 -> 300ms 未收包"
    R1--xSW1: "3. BFD Down (Sta=01, Diag=01) -> 联动 reduced 30 (Pri 120 -> 90)"
    SW1->>SW2: "3b. 立即通告 VRRP Adv (VRID=10, Pri=90 / 0x5A)"
    Note over SW2: "Pri 100 > 90 -> SW2 立即抢占升级为新 Master"
    SW2->>PC1: "4. Gratuitous ARP (Src 0000-5E00-010A, IP 10.1.10.254 刷新 MAC 表)"
    PC1->>R1: "5. 业务流量零感知切换经 SW2 -> R1 恢复转发 (~300ms)"
```

### 园区三大横向冗余技术对比矩阵

| 对比维度 | **VRRP + MSTP** | **iStack / CSS 堆叠** | **M-LAG 跨设备链路聚合** |
| :--- | :--- | :--- | :--- |
| **逻辑设备与控制面** | 多台独立控制面 | 多虚一，**共享单一控制面** | **两台独立控制面**，数据面模拟单设备 |
| **链路利用率** | MSTP 阻塞备链路（需多实例分担） | 跨框 Eth-Trunk 全双活负载 | 跨设备 M-LAG 全双活负载 |
| **软件版本升级中断** | 按主备逐台割接（秒/亚秒） | **整套堆叠重启**（业务中断分钟级） | **逐台独立平滑升级**（毫秒级中断） |
| **裂脑 / 双主检测（DAD）** | 依赖心跳链路，双主风险局部 | 必配 **DAD**（直连 / 代理 / 业务口） | `peer-link` + 独立三层 **DAD** 心跳检测 |
| **典型适用定位** | 中小园区 / 跨厂商兼容汇聚 | 传统中大型园区接入与汇聚 | **高可用核心网与云数据中心 Leaf** |

## 3. 关键报文逐字段解析

### 3.1 VRRPv2 Advertisement 首部解析（RFC 3768）

> 线速帧摘要：`Eth(0000-5E00-010A → 0100-5E00-0012) | IPv4(10.1.10.252 → 224.0.0.18, Proto=112, TTL=255) | VRRPv2(VRID=10, Pri=120, VIP=10.1.10.254)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L2 以太网 | `Src MAC`（虚 MAC） | 6B | **`0000-5E00-010A`** | `00 00 5E 00 01 0A` | 固定模板 `0000-5E00-01{VRID}`；`0x0A` 即 `VRID 10` |
| L2 以太网 | `Dst MAC` | 6B | `0100-5E00-0012` | `01 00 5E 00 00 12` | 由组播 IP `224.0.0.18` 映射生成，二层互联必须放行对应 VLAN |
| L3 IPv4 | `TTL / Protocol` | 1B + 1B | **`255`** / **`112`** | `FF 70` | 收到 `TTL ≠ 255` 直接丢弃；ACL 需放行 IP 协议号 `112` |
| VRRPv2 | `Ver / Type` | 4b + 4b | `2` / `1`（Advertisement） | `21` | VRRPv2 仅有一种通告报文，且仅由当前 Master 周期发送 |
| VRRPv2 | `VRID` | 1B | `10`（取值 `1–255`） | `0A` | 同广播域可建多组 VRID（如 VRID 10 / 20）实现主备负载分担 |
| **VRRPv2** | **`Priority`** | **1B** | **`120`**（降权后 **`90`**） | **`78`**（`90` 为 `5A`） | **高频截断点**：`0`=主动释放、`100`=默认、`255`=IP 地址拥有者 |
| VRRPv2 | `Adver Int` | 1B | `1` 秒（默认） | `01` | 两端通告间隔必须一致，否则收包被丢弃引发 **双 Master** |
| VRRPv2 | `IPv4 Address` | 4B | `10.1.10.254` | `0A 01 0A FE` | 两端配置的虚拟 IP 数量与地址必须严格一致 |

### 3.2 BFD Control 24 字节报文解析（RFC 5880）

> 线速帧摘要：`IPv4(10.0.13.1 → 10.0.13.3, Proto=17, TTL=255) | UDP(49152 → 3784) | BFD Control(Ver=1, Diag=1, Sta=1 Down, Mult=3, 100ms)`

| 偏移量 | 字段名 | 长度 | 典型值（正常 / 故障） | HEX 片段 | 工程与排障含义 |
| :---: | :--- | :---: | :--- | :--- | :--- |
| L4 UDP | `Sport / Dport` | 2B + 2B | `49152–65535` → **`3784`** | `C0 00 0E C8` | **单跳 `3784`**（`TTL=255`）、**多跳 `4784`**（`0x12B0`）、Echo `3785` |
| `0B` | `Vers (3b) / Diag (5b)` | 1B | `Ver=1`, `Diag=0` / **`1`** | `20` / **`21`** | `Diag=01` 代表控制检测超时（Control Detection Time Expired） |
| `1B` | `Sta (2b) / Flags` | 1B | `11` Up / **`01` Down** | `C0` / **`40`** | 状态码：`00` AdminDown、`01` Down、`10` Init、`11` Up |
| `2–3B` | `Detect Mult / Len` | 1B + 1B | **`3`** 次 / `24` 字节 | `03 18` | 连续丢失 3 个周期报文即宣布会话 `Down` 并通知联动模块 |
| `4–11B` | `My / Your Discr` | 4B + 4B | `1` / `2`（对端须互为镜像） | `00..01 00..02` | 静态 BFD 须保证 SW1 `local=1 remote=2`、R1 `local=2 remote=1` |
| `12–19B` | `Min TX / Min RX` | 4B + 4B | `100,000 µs`（`100ms`） | `00 01 86 A0` | 协议字段以 **微秒** 编码，双方协商取较大值以保护弱性能端 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（SW1 双组负载分担 + 静态 BFD · S5700/S7700）]
# 进入系统视图
system-view
# 全局启用 BFD 毫秒级检测功能
bfd
# 退出全局 BFD 视图
quit
# 创建 SW1 至核心 R1 的单跳静态 BFD 会话
bfd sw1_to_r1 bind peer-ip 10.0.13.3 interface GigabitEthernet0/0/1 source-ip 10.0.13.1
 # 指定本端静态标识符为 1（须与 R1 的 remote 一致）
 discriminator local 1
 # 指定远端静态标识符为 2（须与 R1 的 local 一致）
 discriminator remote 2
 # 配置期望最小发送间隔为 100 毫秒
 min-tx-interval 100
 # 配置要求最小接收间隔为 100 毫秒
 min-rx-interval 100
 # 配置检测倍数为 3（总检测超时 300 毫秒）
 detect-multiplier 3
 # 提交当前静态 BFD 会话使其立即生效（VRP 5 静态 BFD 必需）
 commit
# 退出 BFD 会话视图
quit
# 进入 VLAN 10 三层网关接口（SW1 担任 VRID 10 主网关）
interface Vlanif10
 # 配置本机真实接口 IP 地址与掩码
 ip address 10.1.10.252 255.255.255.0
 # 创建 VRRP 备份组 10 并绑定虚拟网关 IP
 vrrp vrid 10 virtual-ip 10.1.10.254
 # 将 SW1 优先级设为 120 使其成为 VRID 10 Master
 vrrp vrid 10 priority 120
 # 配置回切抢占延时 20 秒，待上行 IGP 路由完全收敛后再切回
 vrrp vrid 10 preempt-mode timer delay 20
 # 联动本地标识符为 1 的 BFD 会话，上行中断时降权 30（120 降至 90）
 vrrp vrid 10 track bfd-session 1 reduced 30
# 退出 Vlanif10 视图
quit
# 进入 VLAN 20 三层网关接口（SW1 担任 VRID 20 备网关分担流量）
interface Vlanif20
 # 配置 VLAN 20 本机真实接口 IP 地址
 ip address 10.1.20.252 255.255.255.0
 # 加入 VRRP 备份组 20（保持默认优先级 100，SW2 设为 120）
 vrrp vrid 20 virtual-ip 10.1.20.254
# 退出 Vlanif20 视图
quit
```

```text [VRP 8（SW1 VRRP + 静态 BFD · CE 系列）]
# 进入系统视图
system-view
# 全局使能 BFD 功能
bfd
# 退出全局 BFD 视图
quit
# 创建 SW1 至 R1 的单跳静态 BFD 会话
bfd sw1_to_r1 bind peer-ip 10.0.13.3 interface GE1/0/1 source-ip 10.0.13.1
 # 指定本地标识符为 1
 discriminator local 1
 # 指定远端标识符为 2
 discriminator remote 2
 # 配置最小发送间隔 100 毫秒
 min-tx-interval 100
 # 配置最小接收间隔 100 毫秒
 min-rx-interval 100
 # 配置本地检测倍数为 3（300 毫秒超时）
 detect-multiplier 3
# 退出 BFD 会话视图
quit
# 进入 VLAN 10 网关接口视图
interface Vlanif10
 # 配置真实接口 IPv4 地址
 ip address 10.1.10.252 255.255.255.0
 # 创建 VRID 10 并设置虚拟网关 10.1.10.254
 vrrp vrid 10 virtual-ip 10.1.10.254
 # 设置本机优先级为 120 担任 Master
 vrrp vrid 10 priority 120
 # 设置回切抢占延时 20 秒防止路由未稳引发二次丢包
 vrrp vrid 10 preempt-mode timer delay 20
 # 按会话名称联动 BFD，故障时自动降权 30（120 降至 90）
 vrrp vrid 10 track bfd-session session-name sw1_to_r1 reduced 30
# 退出 Vlanif10 视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [M-LAG DFS Group 关键思路（VRP 8 CE）]
# 进入系统视图
system-view
# 创建动态交换服务组 DFS Group 1 协调双活控制面
dfs-group 1
 # 配置优先角色（数值越大越优先成为 M-LAG Master）
 priority 150
 # 指定双机协商使用的源 IP 地址（通常经独立管理/DAD 网络）
 source ip 10.255.0.1
 # 指定对端双主检测 DAD 目的 IP 防止 peer-link 断开裂脑
 dual-active detection source ip 10.255.0.1 peer 10.255.0.2
# 退出 DFS Group 视图
quit
# 进入跨机互联聚合口 Eth-Trunk0（至少双万兆链路捆绑）
interface Eth-Trunk0
 # 将该聚合口指定为 M-LAG 专属 peer-link 链路
 peer-link 1
# 退出 Eth-Trunk0 视图
quit
# 进入面向接入交换机的双归属业务聚合口 Eth-Trunk10
interface Eth-Trunk10
 # 配置为 LACP 动态聚合模式确保跨机参数一致
 mode lacp-static
 # 将 Eth-Trunk10 绑定至 DFS Group 1 的 M-LAG 成员口 1
 dfs-group 1 m-lag 1
# 退出 Eth-Trunk10 视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [验证与排障命令]
# 快速查看各 VRID 主备状态、运行优先级、抢占模式与虚拟 IP
display vrrp brief
# 展开 VRID 10 详情核对虚 MAC、计时器与 BFD Track 降权状态
display vrrp interface Vlanif10 vrid 10
# 查看所有 BFD 会话状态（正常为 Up）、标识符与绑定接口
display bfd session all
# 查看指定 BFD 会话协商后的实际 TX/RX 间隔与最近 Down 原因
display bfd session all verbose
# 在接入侧核查虚 MAC 0000-5E00-010A 指向的新 Master 上行口
display mac-address 0000-5e00-010a
# 若部署 M-LAG，核查 DFS Group 与双归属成员口同步状态
display dfs-group 1 m-lag brief
```

:::

```text [预期正常回显摘要（示例）]
# display bfd session all：1  2  10.0.13.3  S_IP_IF  GE0/0/1  Up  sw1_to_r1
# 故障前 SW1：Vlanif10  10  Master  Pri 120 (Config 120)  Track BFD 1: NORMAL
# 故障后 SW1：Vlanif10  10  Backup  Pri 90  (Config 120)  Track BFD 1: DOWN (Reduced 30)
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 报文 / 表项特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| 上行断链后终端无法上网 | `BFD 联动` | SW1 仍为 `Master (Pri 120)`，无 Track 降权 | `display vrrp interface Vlanif10` | 补配 `vrrp vrid 10 track bfd-session ... reduced 30` 且确保降幅大于主备差值 |
| SW1 与 SW2 同时显示 `Master` | `VRRP 通告` | 双主争抢虚 MAC，接入 MAC 频繁漂移 | `display vrrp` / `display port vlan` | 检查双汇聚间是否放行该 VLAN、通告间隔 / 认证 / 虚 IP 是否一致、ACL 是否拦 Proto `112` |
| 静态 BFD 长期停留 `Down` | `BFD 握手` | `Diag=0`，无收包或报标识符错配 | `display bfd session all verbose` | 核对两端 `local / remote` 是否镜像互换、VRP 5 是否忘敲 `commit`、ACL 是否拦 `UDP 3784` |
| 主备切换后仍短暂丢包数分钟 | `免费 ARP` | SW2 已升 Master 但接入交换机 MAC 仍指 SW1 | `display mac-address 0000-5e00-010a` | 核查接入侧是否误开 ARP/MAC 防漂移锁定，确认 `gratuitous-arp` 正常发送 |
| SW1 上行刚恢复就闪断一次 | `抢占回切` | 物理口 UP 立即抢占，但 OSPF/BGP 尚未收敛 | `display vrrp interface Vlanif10` | 配置 **`vrrp vrid 10 preempt-mode timer delay 20`**（或更高）延迟回切 |

```mermaid
flowchart TD
    S["VRRP 网关倒换异常或出现双主"] --> C1{"display vrrp brief 是否双机均为 Master?"}
    C1 -- "是 (双主)" --> F1["检查双汇聚二层互联 VLAN 放行、ACL 协议 112、通告间隔与认证"]
    C1 -- "否" --> C2{"主网关上行断链后优先级是否降至 Backup 以下?"}
    C2 -- "否" --> C3{"display bfd session all 是否已变 Down?"}
    C3 -- "否" --> F2["检查 BFD local/remote 镜像、commit 与 UDP 3784/TTL=255"]
    C3 -- "是" --> F3["补齐 track bfd-session 并确认 reduced 值 > 主备优先级差"]
    C2 -- "是" --> F4["核查 Backup 是否开启抢占模式及接入侧虚 MAC 是否完成刷新"]
```

### 考证与面试自测

1. **既然上行故障切换要快（毫秒级），为什么回切时反而建议配置 `preempt-mode timer delay 20`？**
   故障切换时旧 Master 的上行已彻底不可用，越快切到 Backup 丢包越少；但当旧 Master 光纤重新 UP 时，物理口与 BFD 先恢复而 OSPF/BGP 路由表尚未收敛完成，若立即 `0s` 抢回 Master，会把流量引回“无路由黑洞”，因此需延迟 `20–60s` 待路由稳态再平滑回切。
2. **中大型数据中心为何更偏好 M-LAG 而非传统 CSS / iStack 堆叠？**
   堆叠将两台交换机合并为**单一控制面**，升级软件或遭遇控制面 Bug 时往往导致整组同时重启中断业务；M-LAG 保持**两台独立控制面**，既拥有跨设备 Eth-Trunk 双活无阻塞转发优势，又能逐台升级将业务中断压至毫秒级。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/02-园区高可用与QoS.md` | —（原主文档保留对照） | 综合主文档 | VRRP、BFD 与 iStack / M-LAG 对比章节对齐本专题 |
| `HCIP/lessons/vrrp-*.md` / `bfd-*.md` | `archive/HCIP/lessons/` | 短卡片集合 | 报文 HEX、超时计算与 BFD 联动排障已融入本专题 |
| `HCIP/lessons/stack-*.md` / `m-lag-*.md` | `archive/HCIP/lessons/` | 短卡片集合 | 横向冗余对比矩阵与 M-LAG DFS Group 配置思路已整合 |

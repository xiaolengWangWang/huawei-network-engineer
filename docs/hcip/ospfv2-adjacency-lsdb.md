---
id: hcip-ospfv2-adjacency-lsdb
title: OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析
track: hcip
type: topic
status: stable
rfc:
  - RFC 2328
tags:
  - hcip
  - ospf
  - fsm
  - mtu
  - lsdb
  - packet-flow
  - vrp
poster: ospf
legacy_sources:
  - guides/ospf-neighbor.md
  - HCIP/01-核心路由协议与策略.md
---

# OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析

> 核心结论：OSPFv2 直接封装于 IPv4 之上（**协议号 `89`**），不依赖 TCP/UDP，而是依靠 `DD` 序列号隐式确认与 `LSAck` 显式确认实现可靠同步；华为设备默认在 `DD` 报文中填 `MTU=0` 不校验，一旦启用 `ospf mtu-enable` 且两端 MTU 不一致，邻居将长期停滞在 **`ExStart`**。

## 1. 协议定位与参考拓扑

OSPFv2 是链路状态型内部网关协议（IGP），组播地址 `224.0.0.5`（`AllSPFRouters`，对应组播 MAC `0100-5E00-0005`）用于所有 OSPF 路由器发现与泛洪，`224.0.0.6`（`AllDRouters`）用于广播/NBMA 网络中 DRother 向 DR/BDR 发送更新。

| 设备角色 | 接口与 IP | 关键标识 / 参数 | 协商角色 |
| :--- | :--- | :--- | :--- |
| R1 | `GE0/0/0 · 10.0.12.1/24`（VRP 8 为 `GE1/0/0`） | `Router ID 1.1.1.1` · `Area 0.0.0.0` · `Hello 10s / Dead 40s` | **Slave**（RID 较小，跟随 Master Seq） |
| R2 | `GE0/0/0 · 10.0.12.2/24`（VRP 8 为 `GE1/0/0`） | `Router ID 2.2.2.2` · `Area 0.0.0.0` · `MTU 1500` | **Master**（RID 较大，主导 DD 序列号） |

## 2. 报文数据流动与封装演变

点击下方 **故障拦截** 可直接模拟 `R1 MTU=1400` 与 `R2 MTU=1500` 触发 `ExStart` 丢弃重传的过程；点击任意阶段标签可定格该状态报文。

<PacketFlowPoster protocol="ospf" />

```mermaid
sequenceDiagram
    participant R1 as "R1 (RID 1.1.1.1 · Slave)"
    participant R2 as "R2 (RID 2.2.2.2 · Master)"

    Note over R1,R2: "Down -> 初始尚未收到 Hello"
    R1->>R2: "1. Hello (224.0.0.5, Neighbor=[]) -> R2 置 R1 为 Init"
    R2->>R1: "2. Hello (224.0.0.5, Neighbor=[1.1.1.1]) -> 双方进入 2-Way"
    Note over R1,R2: "MA 网络在 2-Way 阶段选举 DR / BDR"
    R1->>R2: "3a. 空 DD (I=1 M=1 MS=1, Seq=X, MTU=1500)"
    R2->>R1: "3b. 空 DD (I=1 M=1 MS=1, Seq=Y, MTU=1500) -> RID 2.2.2.2 胜出 Master"
    R1->>R2: "4. 摘要 DD (I=0 M=1 MS=0, Seq=Y, LSA Headers 20B×N) -> Exchange"
    R2->>R1: "4b. 摘要 DD (I=0 M=0 MS=1, Seq=Y+1, LSA Headers 20B×N)"
    R1->>R2: "5a. Type=3 LSR (请求缺失 LSA 三元组) -> Loading"
    R2->>R1: "5b. Type=4 LSU (发送完整 LSA 实体)"
    R1->>R2: "5c. Type=5 LSAck (回传 20B LSA Header 确认) -> Full"
```

### 7 状态机跃迁一览

| 序号 | 状态名 | 触发事件 | 是否属于稳态 |
| :---: | :--- | :--- | :--- |
| 1 | `Down` | 初始状态，或在 `DeadInterval`（默认 `40s`）内未收到邻居 Hello | 异常/初始 |
| 2 | `Init` | 收到对方 Hello，但其中 `Active Neighbor` 列表尚无自身 Router ID | 过渡态 |
| 3 | `2-Way` | 在对方 Hello 的邻居列表中看到自身 Router ID；广播网在此选举 DR/BDR | **DRother 间稳态** |
| 4 | `ExStart` | 互发不含 LSA 的空 `DD`，比较 **Router ID** 选举主从并核验 `MTU` | 过渡态（**MTU 易卡死**） |
| 5 | `Exchange` | 互发携带 `20B` LSA Header 目录的 `DD` 报文比对 LSDB 差异 | 过渡态 |
| 6 | `Loading` | 发送 `LSR` 请求缺失/更旧 LSA，接收 `LSU` 并回传 `LSAck` | 过渡态 |
| 7 | `Full` | 双方 Link State Request 列表清空，LSDB 达到完全一致 | **邻接最终稳态** |

## 3. 关键报文逐字段解析

### 3.1 OSPFv2 24 字节公共头与 5 类报文

| Type | 报文名称 | 目的地址（广播网） | 核心作用 |
| :---: | :--- | :--- | :--- |
| `1` | `Hello` | `224.0.0.5` | 发现并维护邻居、检验建邻参数、选举 DR/BDR |
| `2` | `DD`（Database Description） | 单播 | 空 DD 选主从与校验 MTU；摘要 DD 交换 20B LSA 头部目录 |
| `3` | `LSR`（Link State Request） | 单播 | 携带 `LS Type + Link State ID + Advertising Router`（每条 12B）按需请求 |
| `4` | `LSU`（Link State Update） | `224.0.0.5` / `224.0.0.6` / 单播 | 承载完整 LSA 实体，用于同步与拓扑变更泛洪 |
| `5` | `LSAck`（Link State Ack） | `224.0.0.5` / `224.0.0.6` | 回传 20B LSA Header，对 LSU 做显式可靠确认 |

### 3.2 Hello 建邻必检字段（RFC 2328）

> 线速帧摘要：`IPv4(10.0.12.1 → 224.0.0.5, Proto=89, TTL=1) | OSPF Hello(Mask=/24, Hello=10, Dead=40, Opt=E, Neighbor=[])`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 不一致时的后果 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L3 IPv4 | `Protocol / TTL` | 1B + 1B | `89` / `1` | `59` / `01` | 协议号非 89 不交 OSPF 处理；TTL=1 防止组播跨跳（虚连接除外） |
| OSPF 头 | `Area ID` | 4B | `0.0.0.0` | `00 00 00 00` | 直接丢弃 Hello，邻居停留 `Down` |
| OSPF 头 | `Router ID` | 4B | `1.1.1.1` / `2.2.2.2` | `01 01 01 01` | 直连冲突无法建邻；同区域非直连冲突会导致 LSA 震荡 |
| OSPF 头 | `AuType / Auth` | 2B + 8B | `0`（无）/ `1`（明文）/ `2`（MD5） | `00 00` | 认证类型或密钥不匹配直接丢弃 Hello |
| OSPF Hello | `Network Mask` | 4B | `255.255.255.0` | `FF FF FF 00` | Broadcast/NBMA 必须一致；P2P/P2MP 链路不强制检查 |
| OSPF Hello | `Hello / Dead` | 2B + 4B | `10s` / `40s` | `00 0A` / `00 00 00 28` | 任一计时器不一致均无法建邻 |
| OSPF Hello | `Options (E / N)` | 1B | `0x02`（普通区 E=1, N=0） | `02` | Stub（E=0, N=0）/ NSSA（E=0, N=1）区域类型不一致无法建邻 |

### 3.3 空 DD 报文主从与 MTU 字段（ExStart 关键点）

> 线速帧摘要：`IPv4(10.0.12.2 → 10.0.12.1, Proto=89) | OSPF DD(MTU=1500, Flags=I|M|MS, Seq=Init, LSAs=0)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OSPF DD | `Interface MTU` | 2B | **`1500` 字节**（默认发 `0`） | `05 DC`（`1400` 为 `05 78`） | **高频截断点**：开启 `ospf mtu-enable` 后若收到大于本地 MTU 的 DD 直接丢弃 |
| OSPF DD | `Flags (I / M / MS)` | 1B | 空 DD `0x07`；Slave 回复 `0x02` | `07` / `02` | `I`=Init 首个 DD、`M`=More 后续仍有报文、`MS`=Master 声明位 |
| OSPF DD | `DD Sequence` | 4B | 初始随机数 | `00 00 1A 2B` | 仅 Master 可递增序列号，Slave 通过回显相同 Seq 确认收到 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（R1 示例 · AR / S5700）]
# 进入系统视图
system-view
# 进入面向 R2 的互联接口视图
interface GigabitEthernet0/0/0
 # 配置接口 IPv4 地址与子网掩码
 ip address 10.0.12.1 255.255.255.0
 # 显式统一接口 IP MTU 为 1500 字节（跨厂商对接时尤为关键）
 mtu 1500
 # 开启空 DD 报文 MTU 校验（华为默认发送 MTU=0 且不校验）
 ospf mtu-enable
# 退出互联接口视图
quit
# 创建 OSPF 进程 1 并手工指定稳定的 Router ID
ospf 1 router-id 1.1.1.1
 # 进入骨干区域 Area 0.0.0.0 视图
 area 0.0.0.0
  # 使用全零反掩码精确宣告直连互联接口地址 10.0.12.1
  network 10.0.12.1 0.0.0.0
 # 退出区域视图
 quit
# 退出 OSPF 进程视图
quit
```

```text [VRP 8（R1 示例 · CE / NE）]
# 进入系统视图
system-view
# 进入面向 R2 的互联接口视图（VRP 8 命名规范）
interface GE1/0/0
 # 配置接口 IPv4 地址与子网掩码
 ip address 10.0.12.1 255.255.255.0
 # 显式统一接口 IP MTU 为 1500 字节
 mtu 1500
 # 开启空 DD 报文 MTU 校验
 ospf mtu-enable
# 退出互联接口视图
quit
# 创建 OSPF 进程 1 并手工指定 Router ID
ospf 1 router-id 1.1.1.1
 # 进入骨干区域 Area 0.0.0.0 视图
 area 0.0.0.0
  # 使用精确反掩码在 Area 0 宣告接口 10.0.12.1
  network 10.0.12.1 0.0.0.0
 # 退出区域视图
 quit
# 退出 OSPF 进程视图
quit
# 提交候选配置使其生效并触发 OSPF 协商（VRP 8 必需）
commit
```

```text [验证与排障命令]
# 快速确认邻居状态（正常邻接为 Full）、Router ID 与接口
display ospf peer brief
# 查看主从角色、DR/BDR、Dead 倒计时与重传队列详情
display ospf peer
# 核查接口 Area ID、网络类型、Cost、MTU 校验开关及计时器
display ospf interface GigabitEthernet0/0/0
# 统计各类错包（Area / Mask / Auth / MTU mismatch 等）定位卡滞根因
display ospf error
# 查看本地链路状态数据库摘要（LSRefreshTime=1800s, MaxAge=3600s）
display ospf lsdb
# 查看经 SPF 计算优选后的 OSPF 路由表项
display ospf routing
```

:::

## 5. 高频故障拦截与排障闭环

| 卡滞状态 | 常见根因 | `display ospf error` 典型计数 | 修复动作 |
| :--- | :--- | :--- | :--- |
| `Down` | 接口未 UP、配了 `silent-interface`、Area/Mask/计时器/认证/Options 不匹配、直连 RID 冲突 | `Area mismatch` / `Netmask mismatch` / `Bad authentication` | 对齐两端 `display ospf interface` 输出并解除误配静默接口 |
| `Init` | 单向链路故障或单边 ACL 拦截了 `224.0.0.5` / 协议号 `89` | 无明显错包，对端停在 `Down` | 检查双向光功率、物理误码及 ACL 是否放行 `ospf` |
| `2-Way` | 广播网两端 `ospf dr-priority` 均为 `0`（注：DRother 之间停 `2-Way` 属正常） | 无错包 | 若需建立邻接，将至少一端接口优先级改为 `>= 1` 或改网络类型为 `p2p` |
| `ExStart` / `Exchange` | 两端启用 `ospf mtu-enable` 且 **MTU 不一致**（跨厂商对接极高发） | `DD packet` / `MTU option mismatch` 持续增长 | 统一两端接口 `mtu 1500`，或按规范统一关闭 `undo ospf mtu-enable` |
| `Loading` | 链路丢包严重、LSDB 超限（`lsdb-overflow-limit`）或单条大 LSA 分片失败 | `Retransmission` / `Bad checksum` | 检查物理链路丢包、MTU 分片与路由器内存/LSDB 上限 |

```mermaid
flowchart TD
    S["display ospf peer brief 未达 Full"] --> C1{"当前停留在哪个状态?"}
    C1 -- "Down / 无表项" --> F1["查 display ospf error: 核对 Area / 掩码 / 计时器 / 认证 / E位 / RID"]
    C1 -- "Init" --> F2["单向通信故障: 查光路单通与入向 ACL 是否丢弃 Proto 89"]
    C1 -- "2-Way" --> C2{"双方是否均为 DRother?"}
    C2 -- "是" --> OK["正常设计行为 (只需与 DR/BDR 达 Full)"]
    C2 -- "否" --> F3["检查 dr-priority 是否全为 0"]
    C1 -- "ExStart / Exchange" --> F4["优先核查 MTU 与 ospf mtu-enable, 并确认网络类型一致"]
    C1 -- "Loading" --> F5["排查链路丢包、大包分片及 LSDB 过载限制"]
```

### 考证与面试自测

1. **一端华为默认（不配 `ospf mtu-enable`）、另一端对端设备开启 MTU 检查且两端 MTU 分别为 `1400` 和 `1500`，会发生什么？**
   华为发出 `MTU=0` 的空 DD，对端通常忽略 `0` 值检查通过；但对端发出的 `MTU=1500` 若华为未开 `ospf mtu-enable` 也不校验，因此可能正常建邻（但大流量 LSU 仍存在分片风险，工程上应统一接口 MTU 并显式启用 `ospf mtu-enable`）。
2. **ExStart 选主从依据什么参数？与 DR 选举有何区别？**
   主从选举**只比较 Router ID**（越大越优），且不可抢占，所有邻接关系都要选；DR 选举先比接口优先级（`0` 不参选）再比 Router ID，仅在 MA（Broadcast / NBMA）网络进行。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `guides/ospf-neighbor.md` | —（原指南待下阶段归档） | 专题指南 | 7 状态机与排障路径已融入本专题 |
| `HCIP/01-核心路由协议与策略.md` | —（原主文档保留对照） | 综合主文档 | OSPF 邻接与报文核心章节对齐本专题 |
| `HCIP/lessons/ospf-*.md` | `archive/HCIP/lessons/ospf-*.md` | 短卡片集合 | 运行迁移脚本汇总至待融合草案并移入 `archive/` |

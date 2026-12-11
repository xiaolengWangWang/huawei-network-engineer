---
id: hcip-bgp-path-and-policy
title: BGP 状态机、Next-Hop 规则与华为选路策略深度解析
track: hcip
type: topic
status: stable
rfc:
  - RFC 4271
  - RFC 4456
  - RFC 2918
tags:
  - hcip
  - bgp
  - fsm
  - next-hop-local
  - route-reflector
  - path-selection
  - packet-flow
  - vrp
poster: bgp
legacy_sources:
  - HCIP/lessons/bgp-missing-prefix.md
  - HCIP/01-核心路由协议与策略.md
---

# BGP 状态机、Next-Hop 规则与华为选路策略深度解析

> 核心结论：BGP-4 是基于 **TCP 179**（IPv4 协议号 `6`）的路径矢量协议，专注自治系统（AS）间的可控路由传递而非快速拓扑发现；工程中最常见的“路由已收到却不进路由表”故障源于 **IBGP 转发 EBGP 路由时默认不改写 `NEXT_HOP`**——在边界路由器 R2 漏配 `peer ... next-hop-local` 时，内部节点 R3 因无法迭代外部互联下一跳，路由缺少 **`*>`**（有效且优选）标记而被排除在 IP 路由表之外。

## 1. 协议定位与参考拓扑

BGP 在不同 AS 之间建立 **EBGP** 邻居（默认 `TTL = 1`，常使用直连接口建邻），在同一 AS 内部建立 **IBGP** 邻居（默认 `TTL = 255`，工程上统一采用底层 IGP 可达的 **Loopback0 `/32`** 接口建邻以抵御单条物理链路抖动）。默认保活计时器为 **`Keepalive 60s / Hold Time 180s`**（协商取两端较小 Hold Time）。

| 设备角色 | 所在 AS 与接口 / IP | BGP 标识与邻居关系 | 核心职责说明 |
| :--- | :--- | :--- | :--- |
| R1（外部边界） | `AS 65100` · `GE0/0/0 10.0.12.1/30` · `Lo1 10.1.1.1/24` | `Router ID 10.10.1.1` · 与 R2 建 EBGP | 通过 `network` 精确发布业务前缀 `10.1.1.0/24` |
| R2（本端 ASBR） | `AS 65200` · `GE0/0/0 10.0.12.2/30` · `Lo0 10.10.2.2/32` | `Router ID 10.10.2.2` · EBGP 连 R1，IBGP 连 R3 | **关键改写点**：对 IBGP 邻居 R3 执行 `next-hop-local` 并挂载入/出向策略 |
| R3（AS 内核心） | `AS 65200` · `Lo0 10.10.3.3/32`（IGP 仅宣告 AS 65200 内部） | `Router ID 10.10.3.3` · 与 R2 建 IBGP | 校验 `NEXT_HOP` 迭代可达性，按华为选路顺序选出 `*>` 路由写表 |

## 2. 报文数据流动与封装演变

下方交互海报展示 R1 → R2 → R3 从 Open 建邻、EBGP 通告、IBGP 转发改写下一跳到 Route-Refresh 软复位的完整过程；点击 **故障拦截** 可模拟 R2 漏配 `next-hop-local` 导致 R3 收到 `NextHop=10.0.12.1` 不可达、路由丧失 `*>` 标记的场景。

<PacketFlowPoster protocol="bgp" />

```mermaid
sequenceDiagram
    participant R1 as "R1 (AS 65100 · 10.0.12.1)"
    participant R2 as "R2 ASBR (AS 65200 · Lo0 10.10.2.2)"
    participant R3 as "R3 核心 (AS 65200 · Lo0 10.10.3.3)"

    Note over R1,R2: "TCP 三次握手完成 (随机源端口 -> TCP 179)"
    R1->>R2: "1. Open (Ver=4, AS=65100, Hold=180s, ID=10.10.1.1) + Keepalive -> Established"
    R1->>R2: "2. EBGP Update (10.1.1.0/24, ORIGIN=i, AS_PATH=[65100], NH=10.0.12.1)"
    Note over R2: "执行 next-hop-local: NH 10.0.12.1 -> 10.10.2.2, 附加 LP=100"
    R2->>R3: "3. IBGP Update (10.1.1.0/24, AS_PATH=[65100], LP=100, NH=10.10.2.2)"
    Note over R3: "递归查 IGP: 10.10.2.2 可达 -> 标记 *>i 写入全局 IP 路由表"
    R3-->>R2: "4. Keepalive (19B, 每 60s 周期保活维持 Established)"
    R2-->>R1: "5. Route-Refresh (Type=5, 策略变更后不断邻软复位重拉路由)"
```

### BGP 6 状态机与 IBGP 水平分割规则

| 序号 | 状态名 | 含义与触发条件 | 排障重点 |
| :---: | :--- | :--- | :--- |
| 1 | `Idle` | 初始态或会话出错复位后等待 `ConnectRetry` 定时器触发 | 长期停 `Idle`：通常缺少去往对等体 IP 的底层路由 |
| 2 | `Connect` | 已主动发起 TCP 179 连接，等待三次握手完成 | 防火墙拦截或路由异步时容易超时跳入 `Active` |
| 3 | `Active` | TCP 连接失败后持续重试监听对端发起连接 | **高发卡滞态**：多因漏配 `connect-interface LoopBack0`、`ebgp-max-hop` 或 AS 号填错 |
| 4 | `OpenSent` | TCP 已建立，已发出 `Open` 报文等待对端 `Open` | 收到 `Open` 后核对版本号、AS 号、Router ID 与能力集 |
| 5 | `OpenConfirm` | `Open` 参数校验通过，已回发 `Keepalive` 等待对端确认 | 若参数出错直接回复 `Notification` 并退回 `Idle` |
| 6 | `Established` | 收到对端 `Keepalive`，正式进入 **Update 路由交互稳态** | 周期互发 `Keepalive`（60s）刷新 `Hold Time`（180s） |

- **IBGP 水平分割（防环）**：路由器**不会**将从某个 IBGP 对等体学到的路由再转发给另一个 IBGP 对等体。大型 AS 解决 IBGP 全互联（$N(N-1)/2$ 条会话）的两种主流方案为 **路由反射器 RR（RFC 4456）**（借助 `Originator_ID` 与 `Cluster_List` 防环）和 **联盟（Confederation）**。
- **EBGP 防环**：路由器丢弃 `AS_PATH` 属性中已包含**自身 AS 号**的入向 Update 路由。

## 3. 关键报文逐字段解析

### 3.1 BGP 19 字节公共头与 5 类报文

| Type | 报文名称 | 最小长度 | 核心作用 |
| :---: | :--- | :---: | :--- |
| `1` | `Open` | 29B | TCP 建立后的首个报文，协商 Version（4）、My AS、Hold Time、BGP Identifier 与可选能力 |
| `2` | `Update` | 23B | 发布可达前缀（`NLRI` + `Path Attributes`）或撤销不可达前缀（`Withdrawn Routes`） |
| `3` | `Notification` | 21B | 携带 `Error Code` / `Subcode` 报告协议错误并**立即关闭 BGP 会话** |
| `4` | `Keepalive` | 19B | 仅含 19B 公共头（无载荷），周期保活并确认 `Open` 成功 |
| `5` | `Route-Refresh` | 23B | RFC 2918 软复位机制，在策略变更后不断开邻居请求对端重发指定地址族路由 |

### 3.2 IBGP Update 关键路径属性解析（R2 → R3，Step 3）

> 线速帧摘要：`IPv4(10.10.2.2 → 10.10.3.3, Proto=6, TTL=255) | TCP(Sport=51234 → 179) | BGP Update(ORIGIN=i, AS_PATH=[65100], NEXT_HOP=10.10.2.2, LP=100, NLRI=10.1.1.0/24)`

| 层级 | 字段 / 属性码 | 属性分类 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L4 TCP | `Dport` | 传输层 | `179`（BGP 服务端口） | `00 B3` | 源端口随机（`>1023`），ACL 需双向放行 TCP 179 |
| BGP 头 | `Marker / Type` | 16B + 1B | 全 `0xFF` / `Type=2 (Update)` | `FF ... FF 02` | MD5/Keychain 认证依托 TCP Option，Marker 恒为全 `FF` |
| Attr `1` | `ORIGIN` | 公认必遵 | `0`（`IGP`，显示为 `i`） | `40 01 01 00` | 选路优先级：`i (IGP) > e (EGP) > ? (Incomplete)` |
| Attr `2` | `AS_PATH` | 公认必遵 | `AS_SEQUENCE [65100]` | `40 02 04 02 01 FE 4C` | 仅跨 EBGP 追加自身 AS 号；用于防环与选路（越短越优） |
| Attr `3` | **`NEXT_HOP`** | 公认必遵 | **`10.10.2.2`**（未改写为 `10.0.12.1`） | **`0A 0A 02 02`**（故障 `0A 00 0C 01`） | **高频截断点**：IBGP 默认不改下一跳，必须迭代可达否则路由无效 |
| Attr `4` | `MED` | 可选非过渡 | 默认 `0`（仅邻接 AS 间比较） | `80 04 04 00 00 00 00` | 越小越优，常用于本 AS 向对端 AS 暗示流量**入口**偏好 |
| Attr `5` | `LOCAL_PREF` | 公认任意 | 默认 **`100`**（调优可改 `200`） | `40 05 04 00 00 00 64` | 仅在 IBGP 间传递（不传出本 AS），越大越优，控制**出口**偏好 |
| NLRI | `Prefix` | 可达前缀 | `10.1.1.0/24` | `18 0A 01 01` | 首字节 `0x18 = 24` 表示掩码长度，后随有效 3 字节前缀 |

### 3.3 华为 VRP BGP 核心选路顺序（前提：下一跳可达）

1. 优选 **`PrefVal`（协议首选值）最大**：华为私有属性，仅在**本路由器本地有效**，默认 `0`，不随 Update 传递。
2. 优选 **`Local_Pref`（本地优先级）最大**：AS 内部共享，默认 `100`，常用于多出口选路。
3. 优选 **本地始发路由**：手工聚合 > 自动聚合 > `network` > `import-route` > 对等体学到。
4. 优选 **`AS_PATH` 最短**（可通过 `apply as-path ... additive` 人为拉长）。
5. 优选 **`Origin` 最优**：`i > e > ?`。
6. 同相邻 AS 路由优选 **`MED` 最小**（默认 `0`）。
7. 优选 **EBGP 路由优于 IBGP 路由**。
8. 优选 **到达 BGP `NEXT_HOP` 的 IGP 度量（Cost）最小**。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（R1 与 R2 核心配置 · AR / NE）]
# === 1. 在 AS 65100 边界路由器 R1 上建立 EBGP 并宣告网段 ===
# 进入系统视图
system-view
# 创建并进入 BGP AS 65100 进程视图
bgp 65100
 # 手工指定稳定的 BGP Router ID
 router-id 10.10.1.1
 # 指定直连 R2 为 AS 65200 的 EBGP 对等体
 peer 10.0.12.2 as-number 65200
 # 进入 IPv4 单播地址族视图
 ipv4-family unicast
  # 精确宣告本地路由表中已存在的 10.1.1.0/24 网段
  network 10.1.1.0 255.255.255.0
 # 退出 IPv4 单播地址族视图
 quit
# 退出 BGP 进程视图
quit

# === 2. 在 AS 65200 边界路由器 R2 上对接 EBGP / IBGP 并改写下一跳 ===
# 进入系统视图
system-view
# 创建并进入 BGP AS 65200 进程视图
bgp 65200
 # 手工指定稳定的 BGP Router ID
 router-id 10.10.2.2
 # 指定直连 R1 为 AS 65100 的 EBGP 对等体
 peer 10.0.12.1 as-number 65100
 # 指定远端 R3 的 Loopback0 为 AS 65200 的 IBGP 对等体
 peer 10.10.3.3 as-number 65200
 # 强制使用本地 LoopBack0 作为与 R3 建邻的 TCP 更新源
 peer 10.10.3.3 connect-interface LoopBack0
 # 进入 IPv4 单播地址族视图
 ipv4-family unicast
  # 向 IBGP 邻居 R3 转发 EBGP 路由时将 NEXT_HOP 改写为自身更新源 10.10.2.2
  peer 10.10.3.3 next-hop-local
 # 退出 IPv4 单播地址族视图
 quit
# 退出 BGP 进程视图
quit
```

```text [VRP 8（R2 与 R3 核心配置 · CE / NE）]
# === 1. R2 关键 IBGP 下一跳改写配置（VRP 8） ===
# 进入系统视图
system-view
# 进入 BGP AS 65200 进程视图
bgp 65200
 # 手工指定稳定的 BGP Router ID
 router-id 10.10.2.2
 # 指定直连 R1 为 EBGP 对等体
 peer 10.0.12.1 as-number 65100
 # 指定 R3 的 Loopback0 为 IBGP 对等体
 peer 10.10.3.3 as-number 65200
 # 指定使用 LoopBack0 发起 TCP 179 连接
 peer 10.10.3.3 connect-interface LoopBack0
 # 进入 IPv4 单播地址族视图
 ipv4-family unicast
  # 显式激活与 EBGP 对等体 R1 的路由交换
  peer 10.0.12.1 enable
  # 显式激活与 IBGP 对等体 R3 的路由交换
  peer 10.10.3.3 enable
  # 将通告给 R3 的 EBGP 路由下一跳改写为本地 LoopBack0（10.10.2.2）
  peer 10.10.3.3 next-hop-local
 # 退出 IPv4 单播地址族视图
 quit
# 退出 BGP 进程视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [路由策略调优与 RR 反射器示例]
# 进入系统视图
system-view
# 创建前缀列表匹配目标业务网段 10.1.1.0/24
ip ip-prefix PFX_CORE index 10 permit 10.1.1.0 24
# 创建入向路由策略节点 10 并设为允许
route-policy RP_PREFER_R1 permit node 10
 # 匹配前缀列表 PFX_CORE
 if-match ip-prefix PFX_CORE
 # 将匹配路由的本地优先级提升至 200（引导全 AS 优先经 R2 出向）
 apply local-preference 200
# 退出节点 10 视图
quit
# 创建兜底放行节点 20，防止其余未匹配路由被隐式拒绝
route-policy RP_PREFER_R1 permit node 20
# 退出节点 20 视图
quit
# 进入 BGP AS 65200 进程视图
bgp 65200
 # 进入 IPv4 单播地址族视图
 ipv4-family unicast
  # 在 R1 入向挂载策略以抬高 Local_Pref
  peer 10.0.12.1 route-policy RP_PREFER_R1 import
  # 若本设备兼任路由反射器，将 IBGP 邻居 R3 指定为客户端以解除水平分割限制
  peer 10.10.3.3 reflect-client
 # 退出 IPv4 单播地址族视图
 quit
# 退出 BGP 进程视图
quit
```

```text [验证、软复位与排障命令]
# 查看所有 BGP 对等体状态（正常稳态为 Established）及收发前缀数
display bgp peer
# 查看指定邻居的 TCP 连接详情、协商能力与最近一次断邻 Error Code
display bgp peer 10.10.3.3 verbose
# 查看 BGP 路由表（重点检查前缀左侧是否同时具备 * 有效与 > 优选标记）
display bgp routing-table
# 展开目标前缀详情，定位下一跳递归结果与不优选具体原因
display bgp routing-table 10.1.1.0 24
# 核查 R2 实际向 R3 通告了哪些 BGP 路由及 NEXT_HOP 值
display bgp routing-table peer 10.10.3.3 advertised-routes
# 核查 R3 从 R2 原始接收到的 BGP 路由
display bgp routing-table peer 10.10.2.2 received-routes
# 核对全局 IP 路由表中去往 BGP 下一跳的 IGP 可达性
display ip routing-table 10.10.2.2
# 修改入向策略后发送 Route-Refresh 软复位（用户视图执行，不断开会话）
refresh bgp 10.0.12.1 import
```

:::

```text [预期正常回显摘要（示例）]
# display bgp peer 关键列：10.10.3.3  4  65200  ...  Established  1
# display bgp routing-table 关键列：*>i 10.1.1.0/24  10.10.2.2  0  100  0  65100i
# 若缺 next-hop-local：  i 10.1.1.0/24  10.0.12.1 ...（无 *> 标记，详情提示 NextHop 不可达）
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 路由表 / 报文特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| R3 BGP 表能看到 `10.1.1.0/24`，但**无 `*>` 标记**且不进 IP 路由表 | Step 3 IBGP Update | `Original nexthop: 10.0.12.1`，`Relay IP Nexthop` 不可迭代 | `display bgp routing-table 10.1.1.0 24` | 在边界 R2 配置 `peer 10.10.3.3 next-hop-local`（或将互联段静默宣告进 IGP） |
| IBGP 邻居长期停在 `Active` 或 `Connect` | Step 1 Open | TCP 179 源地址与对端配置的 `peer IP` 不匹配 | `display bgp peer <ip> verbose` | 两端同时补齐 `peer <ip> connect-interface LoopBack0` |
| 用 Loopback 建立 EBGP 邻居始终无法建立 | Step 1 Open | EBGP 默认 `TTL = 1`，报文抵达对端直连口即因 TTL 归零丢弃 | `display bgp peer <ip> verbose` | 两端配置 `peer <ip> ebgp-max-hop 2` 及静态/IGP 路由 |
| R3 能学到路由，但 R3 后的 R4（同 AS）收不到该前缀 | Step 3 IBGP 转发 | 触发 **IBGP 水平分割**，R3 不向另一 IBGP 邻居转发 | `display bgp routing-table peer <R4> advertised-routes` | 建立 IBGP 全互联，或在核心 R3 部署 **RR**（`reflect-client`） |
| `network` 命令已配置，但本地 BGP 表中无该前缀 | Step 2 本地始发 | 本地全局 IP 路由表中缺少**前缀与掩码完全一致**的路由条目 | `display ip routing-table 10.1.1.0 24` | 确认精确掩码匹配（必要时对汇总前缀配 `Null0` 黑洞路由） |

```mermaid
flowchart TD
    S["R3 全局 IP 路由表缺少 10.1.1.0/24"] --> C1{"display bgp peer 是否均为 Established?"}
    C1 -- "否" --> F1["停 Idle 查底层路由; 停 Active 查 connect-interface / ebgp-max-hop / AS号 / ACL 179"]
    C1 -- "是" --> C2{"R3 display bgp routing-table 是否有该前缀?"}
    C2 -- "否" --> F2["查 R1 精确 network 掩码、route-policy 隐式拒绝与 IBGP 水平分割 (是否缺 RR)"]
    C2 -- "是" --> C3{"前缀左侧是否有 *> 有效且优选标记?"}
    C3 -- "否" --> F3["查 display bgp routing-table 10.1.1.0 24: 优先补齐 R2 peer next-hop-local"]
    C3 -- "是" --> F4["检查是否存在更高优先级 IGP/静态路由压制 BGP (华为 IBGP/EBGP 默认协议优先级均为 255)"]
```

### 考证与面试自测

1. **华为设备上 EBGP 与 IBGP 路由的默认协议优先级（Preference）分别是多少？**
   华为 VRP 默认将 **EBGP、IBGP 与本地 BGP 路由的外部/内部优先级均设为 `255`**（低于 OSPF 的 `10` 与静态路由的 `60`），防止 BGP 外部路由无意覆盖内部 IGP 拓扑路由引发环路。
2. **`PrefVal` 与 `Local_Pref` 都能控制出口流量，二者的作用域和默认值有什么区别？**
   `PrefVal` 是华为私有属性，**默认 `0`**，仅在**单台本地路由器**生效，不写入 Update 报文；`Local_Pref` 是 RFC 4271 公认任意属性，**默认 `100`**，会在整个本 AS 的 IBGP 邻居之间传递，用于统一全 AS 的首选出口。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/lessons/bgp-missing-prefix.md` | —（原深度微课保留对照） | 深度微课 | `next-hop-local` 缺失、精确 `network` 与 IBGP 水平分割排障已融入本专题 |
| `HCIP/01-核心路由协议与策略.md` | —（原主文档保留对照） | 综合主文档 | BGP 状态机、路径属性与华为选路顺序章节对齐本专题 |
| `HCIP/lessons/bgp-*.md` | `archive/HCIP/lessons/bgp-*.md` | 短卡片集合（16 篇） | 运行迁移脚本汇总至待融合草案并移入 `archive/` |

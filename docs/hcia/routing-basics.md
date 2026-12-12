---
id: hcia-routing-basics
title: IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门深度解析
track: hcia
type: topic
status: stable
rfc:
  - RFC 1812
  - RFC 4632
  - RFC 2328
tags:
  - hcia
  - static-route
  - routing
  - lpm
  - ospf
  - vrp
  - packet-flow
poster: routing-basics
legacy_sources:
  - HCIA/lessons/static-route-*.md
  - HCIA/lessons/routing-*.md
  - HCIA/lessons/ospf-*.md
  - HCIA/lessons/default-route-*.md
---

# IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门深度解析

> 核心结论：路由器转发遵循“**控制面选优入表、数据面逐跳查表**”。**RIB** 中前缀与掩码完全一致的路由依次比**优先级（Preference，越小越优）**与 **Cost**，活跃结果下发 **FIB**；转发查表则首先执行**最长前缀匹配（LPM）**——掩码更长者无条件胜出。此外，IP 路由**严格单向**，去程与回程必须双向可达。

## 1. 协议定位与参考拓扑

IPv4 路由位于 **网络层（L3）**。边缘场景常用静态、缺省与浮动静态路由，辅以 **`NULL0` 黑洞路由**防汇总环路；中大型网络采用 **OSPFv2（RFC 2328，协议号 `89`）** 自动同步 LSDB 并以 SPF 算法动态收敛。

| 设备角色 | 接口规划 | 关键 IP / OSPF 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| **PC1（总部终端）** | 接 R1 `GE0/0/0` | `10.1.10.10/24` · 网关 `10.1.10.1` | 发起去往 `10.1.30.1` 的 ICMP 探测，`TTL=64` |
| **R1（总部边界）** | `GE0/0/0` LAN；`GE0/0/1` → R2；`GE0/0/2` 备 | `10.1.10.1` · `10.0.12.1/30` · 备 `10.0.14.1/30` | 演示 LPM（`/24>/16>/0`）、浮动静态与 `NULL0` |
| **R2（汇聚核心）** | `GE0/0/0` → R1；`GE0/0/1` → R3 | `10.0.12.2/30` · `10.0.23.2/30` · `RID 2.2.2.2` | 共存 Static（`60`）与 OSPF（`10`），演示优先级 |
| **R3（分支网段）** | `GE0/0/0` → R2；`GE0/0/1` 分支 | `10.0.23.1/30` · `10.1.30.1/24` · `RID 3.3.3.3` | 故障态缺 `10.1.10.0/24` 回程触发 `ICMP 3/0` |

## 2. 报文数据流动与封装演变

下方视图演示 PC1 探测 `10.1.30.1` 的逐跳转发（注：华为 VRP 始发 ICMP 默认 `TTL=255`，此处为与终端保持同尺度示意 2 跳递减，Step 4→5 以 `64→63→62` 展示）；点击 **故障拦截** 模拟 **R3 缺回程路由** 回送 **`ICMP Type=3 Code=0`**。

<PacketFlowPoster protocol="routing-basics" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 (10.1.10.10/24)"
    participant R1 as "R1 总部边界 (10.0.12.1)"
    participant R2 as "R2 汇聚核心 (10.0.12.2 / 10.0.23.2)"
    participant R3 as "R3 分支网段 (10.1.30.0/24)"

    PC1->>R1: "1. ICMP Echo Req (10.1.10.10->10.1.30.1, TTL=64)"
    Note over R1: "LPM: /24 > /16 > 0.0.0.0/0 -> 10.0.12.2"
    R1->>R2: "2. 换 MAC (R1->R2), TTL=63"
    Note over R2: "同掩码 /24: OSPF 10 < Static 60 -> 10.0.23.1"
    R2->>R3: "3. 换 MAC (R2->R3), TTL=62"
    R3-->>R2: "4. ICMP Reply 0/0 (故障态: 缺回程回 ICMP 3/0)"
    R2-->>PC1: "5. R1 命中直连查 ARP 还原 PC1 MAC (TTL=62)"
```

| 阶段 | 方向 | 决策依据 | MAC / TTL | 出站关键状态 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `PC1 → R1` | 判异网段，交默认网关 `10.1.10.1` | `PC1→R1` · `64` | `ICMP Echo Req (8/0)` 入 R1 |
| 2 | `R1 → R2` | **LPM**：`/24` > `/16`（NULL0）> `/0` | `R1→R2` · **`63`** | 查 FIB 发往 `10.0.12.2` |
| 3 | `R2 → R3` | **优先级**：Direct `0` < **OSPF `10`** < Static `60` | `R2→R3` · **`62`** | 优选 OSPF 发往 `10.0.23.1` |
| 4 | `R3 → R2` | 重查回程 `10.1.10.0/24`（故障无匹配） | `R3→R2` · `64` | 正常 `0/0`；**故障 `3/0`** |
| 5 | `R2 → PC1` | R1 命中直连 `10.1.10.0/24` 查 ARP | `R1→PC1` · **`62`** | 还原 PC1 MAC 完成闭环 |

### 2.1 华为 VRP 默认路由协议优先级对照表

| 路由协议 / 来源 | 默认优先级 (`Preference`) | 典型度量值 (`Cost`) | 工程备注 |
| :--- | :---: | :--- | :--- |
| **Direct（直连）** | **`0`** | `0` | 接口 `up/up` 自动生成，不可修改 |
| **OSPF（内部）** | **`10`** | 带宽开销（参考 `100 Mbps`） | 区域内与区域间路由 |
| **IS-IS** | **`15`** | 链路开销（默认窄度量 `10`） | 骨干 / DC Underlay 常用 |
| **Static（静态）** | **`60`** | `0` | 调至 `80` 构造**浮动静态备份** |
| **RIP（v1 / v2）** | **`100`** | 跳数（有效 `1–15`） | 距离矢量，考证必记 |
| **OSPF ASE / NSSA** | **`150`** | Type 5 / Type 7 外部开销 | 引入外部路由默认防次优 |
| **IBGP / EBGP** | **`255`** | 13 条 BGP 选路属性 | 华为体系内外部 BGP 均为 `255` |

- **RIB vs FIB**：**RIB**（`display ip routing-table`）属控制面，按“优先级 → Cost”选出 `Active` 路由（全相等则 **ECMP**）；**FIB**（`display fib`）属数据面，仅装载活跃条目供硬件线速转发。
- **迭代查询**：非直连下一跳需递归查表解析出直连出接口与下一跳（FIB 标志 `R`）。以太网口配静态路由应**指定下一跳 IP**，避免仅写出接口引发海量 ARP。

## 3. 关键报文逐字段解析

> 线速帧摘要（Step 3）：`Eth(4C1F-CC02-0001 → 4C1F-CC03-0000, 0x0800) | IPv4(10.1.10.10 → 10.1.30.1, TTL=62, Proto=1) | ICMP(Type=8, Code=0)`

| 层级 | 字段名 | 长度 | 典型值（正常 / 故障） | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L2 | `Dst / Src MAC` | 12B | `R3 ← R2` | `4C1FCC030000 / 4C1FCC020001` | 逐跳重写为当前出接口与下一跳 MAC |
| L3 | `TTL` | 1B | `64 → 63 → 62` | `40 → 3F → 3E` | 每跳减 1 并重算校验和；归零回 `ICMP 11/0` |
| L3 | `Protocol` | 1B | `1`（ICMP）；OSPF `89` | `01`（OSPF `59`） | OSPFv2 直封 IPv4，组播 `224.0.0.5` / `.6` |
| L3 | `Src / Dst IP` | 8B | `10.1.10.10 → 10.1.30.1` | `0A 01 0A 0A 0A 01 1E 01` | 端到端不变，查表仅依据 `Dst IP` |
| ICMP | **`Type / Code`** | 2B | `0 / 0`（故障 **`3 / 0`**） | **`00 00`** / **`03 00`** | **截断点**：`3/0` 网络不可达，`3/1` 主机不可达 |
| 控制面 | `Mask / Pref` | 逻辑 | `/24` · `Pre 10` | `FF FF FF 00` / `0x0A` | 先跨全表比掩码长度，相同再比优先级 |

> LPM 演算（目的 `10.1.30.1`）：`10.1.30.0/24`（Static `60`）**>** `10.1.0.0/16`（OSPF `10` / `NULL0`）**>** `0.0.0.0/0`。最长掩码胜出，转发至 `10.0.12.2`。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（R1 静态 / 浮动 / NULL0 + R2/R3 OSPF Area 0 · AR）]
# === 1. R1：主备浮动静态与 NULL0 黑洞防环 ===
# 进入 R1 系统视图
system-view
# 修改主机名为 R1
sysname R1
# 配主用 /24 明细静态路由指向 R2（默认 Pre=60）
ip route-static 10.1.30.0 255.255.255.0 10.0.12.2 description Primary-Branch
# 配备用浮动静态路由（Pre=80，主链路失效时激活）
ip route-static 10.1.30.0 255.255.255.0 10.0.14.2 preference 80 description Backup-Branch
# 配汇聚网段 NULL0 黑洞路由防汇总环路
ip route-static 10.1.0.0 255.255.0.0 NULL0
# 配缺省路由兜底未知流量
ip route-static 0.0.0.0 0.0.0.0 10.0.12.2 preference 120
# 退出 R1 系统视图
quit

# === 2. R2：Static (60) 与 OSPF Area 0 (10) 共存 ===
# 进入 R2 系统视图
system-view
# 修改主机名为 R2
sysname R2
# 进入连接 R1 的接口视图
interface GigabitEthernet0/0/0
 # 配置互联地址 10.0.12.2/30
 ip address 10.0.12.2 255.255.255.252
# 退出 GE0/0/0 视图
quit
# 进入连接 R3 的接口视图
interface GigabitEthernet0/0/1
 # 配置互联地址 10.0.23.2/30
 ip address 10.0.23.2 255.255.255.252
# 退出 GE0/0/1 视图
quit
# 配去往分支 /24 备份静态路由（让位于 OSPF Pre=10）
ip route-static 10.1.30.0 255.255.255.0 10.0.23.1
# 配去往总部 LAN 的回程静态路由
ip route-static 10.1.10.0 255.255.255.0 10.0.12.1
# 启动 OSPF 进程 1 并指定 Router-ID
ospf 1 router-id 2.2.2.2
 # 引入静态路由供 R3 学习回程（ASE Pre=150）
 import-route static
 # 进入骨干区域 Area 0
 area 0.0.0.0
  # 反掩码宣告与 R3 互联的 /30 网段
  network 10.0.23.0 0.0.0.3
 # 退出区域视图
 quit
# 退出 OSPF 视图
quit

# === 3. R3：单区域 OSPF Area 0 与静默接口 ===
# 进入 R3 系统视图
system-view
# 修改主机名为 R3
sysname R3
# 启动 OSPF 进程 1 并指定 Router-ID
ospf 1 router-id 3.3.3.3
 # 将分支终端口设为静默接口禁止发 Hello
 silent-interface GigabitEthernet0/0/1
 # 进入骨干区域 Area 0
 area 0.0.0.0
  # 宣告与 R2 互联的 /30 网段
  network 10.0.23.0 0.0.0.3
  # 宣告分支网段 10.1.30.0/24
  network 10.1.30.0 0.0.0.255
 # 退出区域视图
 quit
# 退出 OSPF 视图
quit
```

```text [VRP 8（R2 静态路由与 OSPF Area 0 · NE/CE）]
# 进入系统视图
system-view
# 修改主机名为 R2
sysname R2
# 进入面向 R1 的三层接口（VRP 8 命名）
interface GE0/1/0
 # 切换为三层路由模式
 undo portswitch
 # 配置互联地址 10.0.12.2/30
 ip address 10.0.12.2 255.255.255.252
# 退出 GE0/1/0 视图
quit
# 进入面向 R3 的三层接口
interface GE0/1/1
 # 切换为三层路由模式
 undo portswitch
 # 配置互联地址 10.0.23.2/30
 ip address 10.0.23.2 255.255.255.252
# 退出 GE0/1/1 视图
quit
# 配去往总部 LAN 的静态路由
ip route-static 10.1.10.0 255.255.255.0 10.0.12.1
# 配去往分支 /24 的备份静态路由（Pre=60）
ip route-static 10.1.30.0 255.255.255.0 10.0.23.1
# 启动 OSPF 进程 1 并指定 Router-ID
ospf 1 router-id 2.2.2.2
 # 引入静态路由发布回程
 import-route static
 # 进入骨干区域 Area 0
 area 0.0.0.0
  # 宣告与 R3 互联的 /30 网段
  network 10.0.23.0 0.0.0.3
 # 退出区域视图
 quit
# 退出 OSPF 视图
quit
# 提交候选配置使其在 VRP 8 生效
commit
```

```text [验证与排障命令]
# 查看全量活跃 IPv4 路由表
display ip routing-table
# 精确查询 10.1.30.1 活跃与候选路由详情
display ip routing-table 10.1.30.1 verbose
# 过滤静态路由（含 Active 与 Inactive 备路由）
display ip routing-table protocol static
# 过滤 OSPF 学到的路由
display ip routing-table protocol ospf
# 核查数据面 FIB 硬件转发条目
display fib 10.1.30.1
# 核查 OSPF 邻接是否达 Full 状态
display ospf peer brief
# 查看已启用 OSPF 的接口与开销
display ospf interface all
# 逐跳追踪去往分支的真实转发路径
tracert -a 10.1.10.1 10.1.30.1
```

:::

```text [预期正常回显摘要（示例）]
# display ip routing-table 10.1.30.1（R2）：10.1.30.0/24  OSPF  10  1  D  10.0.23.1  GE0/0/1
# display ip routing-table protocol static（R1 备）：10.1.30.0/24  Static  80  0  Inactive  10.0.14.2
# display ospf peer brief（R2）：Area 0.0.0.0  GE0/0/1  3.3.3.3  Full
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| 去包到 R3 但 PC1 不通/报不可达 | Step 4 R3 | 缺 `10.1.10.0/24` 回程，回 `ICMP 3/0` | `display ip routing-table 10.1.10.10 verbose` | R3 补配回程/缺省路由或核查 R2 引入 |
| 静态路由未出现在活跃路由表 | Step 3 R2 | 被同掩码 `OSPF (10)` 覆盖或下一跳不可达 | `display ip routing-table protocol static` | 核对优先级与下一跳可达性 |
| 有 `OSPF (10)` `/16` 却走 `Static (60)` `/24` | Step 2 R1 | **LPM 规则**：`/24` 掩码长于 `/16` | `display ip routing-table 10.1.30.1 verbose` | 对齐前缀掩码或调整明细发布 |
| 访问空闲 IP 时 `TTL` 耗尽打满链路 | Step 2 R1 | 汇总与缺省互相指向形成**路由环路** | `tracert 10.1.99.1` | 汇总设备补配 `10.1.0.0 255.255.0.0 NULL0` |
| 主链路中段中断，浮动静态未切换 | Step 2 R1 | 本地接口仍 `up/up`，`Pre=60` 保持 `Active` | `display ip routing-table protocol static` | 主静态联动 **BFD** 实现快速倒换 |

```mermaid
flowchart TD
    S["PC1 无法 ping 通分支 10.1.30.1"] --> C1{"tracert 定位中断在哪一跳?"}
    C1 --> C2{"该节点存在 10.1.30.0/24 匹配项?"}
    C2 -- "否" --> F1["补配静态/缺省或查 display ospf peer brief"]
    C2 -- "是" --> C3{"tracert 往复跳转直至 TTL=0?"}
    C3 -- "是" --> F2["存在环路; 修正下一跳并补配 NULL0 黑洞路由"]
    C3 -- "否" --> C4{"终点 R3 存在去往 10.1.10.0/24 回程?"}
    C4 -- "否" --> F3["单通故障 (ICMP 3/0); R3 补齐回程路由"]
    C4 -- "是" --> F4["核查 display fib、直连 ARP 或 ACL 拦截"]
```

### 考证与面试自测

1. **`10.1.0.0/16`（OSPF `10`）与 `10.1.30.0/24`（Static `60`）共存时，目的 `10.1.30.1` 走哪条？**
   走 **`10.1.30.0/24`（Static `60`）**。转发时 **LPM 绝对优先**，仅前缀与掩码完全一致时才比较 `Preference`。
2. **汇总静态路由配合缺省路由时为何必须配 `NULL0` 黑洞路由？**
   访问汇总段内不存在的子网（如 `10.1.99.1`）时会回落缺省路由形成上下游乒乓环路；同掩码 `NULL0` 路由可凭 LPM 立即丢弃无效流量。
3. **浮动静态路由仅靠接口 `DOWN` 触发切换有何局限？**
   中间经过传输/交换设备时，中段断纤不会使本端光口 `DOWN`，主路由沦为黑洞；需联动 **BFD** 或 **NQA** 实现端到端故障感知。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/static-route-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 静态、浮动静态（`80`）与 `NULL0` 防环已融入 |
| `HCIA/lessons/routing-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 华为优先级表、LPM、迭代与 RIB/FIB 已融入 |
| `HCIA/lessons/ospf-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | 单区域 OSPF Area 0 入门已融入（进阶转 HCIP） |
| `HCIA/lessons/default-route-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | `0.0.0.0/0` 兜底与回程缺省配置已融入 |

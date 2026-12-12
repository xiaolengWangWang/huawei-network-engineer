---
id: hcip-route-control
title: 路由策略 Route-Policy、前缀列表与双点双向引入防环深度解析
track: hcip
type: topic
status: stable
rfc:
  - RFC 2328
  - RFC 1195
tags:
  - hcip
  - route-policy
  - ip-prefix
  - redistribution
  - tag
  - pbr
  - packet-flow
  - vrp
poster: route-control
legacy_sources:
  - HCIP/01-核心路由协议与策略.md
  - HCIP/lessons/route-policy-*.md
  - HCIP/lessons/ip-prefix-*.md
  - HCIP/lessons/filter-*.md
  - HCIP/lessons/pbr-*.md
---

# 路由策略 Route-Policy、前缀列表与双点双向引入防环深度解析

> 核心结论：双点双向路由引入（OSPF ↔ IS-IS）的经典灾难源于两件事——**跨协议重发布导致原始路径度量丢失（路由回灌成环）**，以及 **华为默认协议优先级差异（`OSPF 域内 10` < `IS-IS 15` < `OSPF 外部 ASE 150`）引发次优路径**；工程落地的黄金双保险是 **“对称 Tag 标记防环（`O2I` 标 `100` 拒 `200`、`I2O` 标 `200` 拒 `100`） + 精确前缀调整 `preference ase` 至 `14`（形成 `10 < 14 < 15 < 150`）”**，且 IS-IS 侧必须启用 `cost-style wide`。

## 1. 协议定位与参考拓扑

路由控制围绕 **“匹配工具挑出目标路由 + 调用工具执行过滤或改属性”** 展开。本拓扑采用企业核心网与汇聚/分支割接时最常见的双边界（ASBR1 + ASBR2）互联结构，同时运行 **OSPF 进程 1** 与 **IS-IS 进程 1（Level-2 + `cost-style wide`）**。

| 设备角色 | 接口与关键网段 | 运行协议与默认优先级 | 防环策略职责说明 |
| :--- | :--- | :--- | :--- |
| R1（OSPF 域内） | `RID 1.1.1.1` · `Lo1 10.1.10.1/24` | `OSPF Area 0`（域内 `10` / 外部 ASE `150`） | 发布业务前缀 `10.1.10.0/24` 至双边界；验证无回灌次优 |
| ASBR1（边界一） | 左侧 `OSPF 1` · 右侧 `IS-IS 1` | `OSPF 1 ↔ IS-IS 1` 双协议边界 | `O2I` 打 `Tag 100` 拒 `200`；`I2O` 打 `Tag 200` 拒 `100`；ASE 调 **`14`** |
| R2（IS-IS 域内） | `49.0001.0100.1000.2002.00` · `Lo1 10.2.20.1/24` | `IS-IS Level-2`（默认 `15`，`wide`） | 透传携带 Sub-TLV `1` Tag 的 LSP；访问 `10.1.10.10` 优选 `ASBR1` |
| ASBR2（边界二） | 左侧 `OSPF 1` · 右侧 `IS-IS 1` | `OSPF 1 ↔ IS-IS 1` 双协议边界 | **关键防环拦截点**：对称部署 `O2I` / `I2O` 与 `preference ase 14` |

### 匹配工具对比矩阵

| 匹配工具 | 匹配能力 | 是否支持掩码范围 | 典型适用场景 |
| :--- | :--- | :---: | :--- |
| **基本 ACL（2000–2999）** | 按通配符掩码（允许非连续 `0/1`）匹配前缀 | **不支持** | 匹配奇偶网段或数据面五元组（高级 ACL 3000–3999） |
| **`ip ip-prefix`** | 严格按网络号 + 掩码长度匹配（`ge / le`） | **支持** | **路由策略首选**：精准区分 `10.1.0.0/16` 与其 `/24` 子网 |
| **`ip as-path-filter`** | 通过正则表达式匹配 BGP `AS_PATH` 属性 | 不适用 | 过滤特定起源 AS、只放行直连 AS 或防过渡传输 |
| **`ip community-filter`** | 匹配 BGP 团体属性（标准 / 扩展正则） | 不适用 | 跨 AS / 大型骨干网批量染色与差异化选路 |

### 调用工具对比（控制面 vs 转发面）

| 调用工具 | 作用平面 | 能否修改路由属性 | 核心特点与局限 |
| :--- | :---: | :---: | :--- |
| **`route-policy`** | 控制面 | **支持**（Cost/Tag/LP 等） | 功能最全面，常挂在 `import-route`、`peer`、`preference` 处 |
| **`filter-policy`** | 控制面 | 不支持（仅放行/拒绝） | 链路状态协议中 `import` 仅拦截**写表**不拦截 LSA 泛洪；`export` 仅限 ASBR |
| **策略路由 PBR（`traffic-policy`）** | **转发面** | 改下一跳/出接口 | **优先于路由表执行**，支持按源 IP、协议、端口做精细分流 |

## 2. 报文数据流动与封装演变

下方双平面交互海报上半区呈现 **控制面路由发布与引入**（`R1 → ASBR1 打 Tag 100 → R2 泛洪 → ASBR2`），下半区呈现 **防环拦截、优先级修正与最优数据转发**；点击 **故障拦截** 可模拟 ASBR2 漏配 `if-match tag 100` 且未修正 ASE 优先级（`150 > 15`）引发 Type-5 LSA 回灌成环的场景。

<PacketFlowPoster protocol="route-control" />

```mermaid
sequenceDiagram
    participant R1 as "R1 OSPF 域 (10.1.10.0/24)"
    participant A1 as "ASBR1 边界一 (O2I/I2O)"
    participant R2 as "R2 IS-IS 域 (10.2.20.0/24)"
    participant A2 as "ASBR2 边界二 (O2I/I2O)"

    Note over R1,A2: "控制面: 路由发布与双向引入打标 (cost-style wide)"
    R1->>A1: "1. OSPF LSU 发布 10.1.10.0/24 (域内 Pri=10 / 外域 ASE=150)"
    A1->>R2: "2. ASBR1 经 O2I 引入 IS-IS 并 apply tag 100 (TLV 135 Sub-TLV 1)"
    R2->>A2: "3. R2 透传携带 Tag=100 的 L2 Wide LSP (IS-IS Pri=15)"
    Note over A2,A1: "防环面: Tag 拒收 + 精确外部优先级修正"
    A2--xR1: "4. I2O node 10 deny 命中 if-match tag 100 -> 拦截 Type-5 回灌"
    Note over A1,A2: "5. 双边界配 preference ase route-policy RP_ASE_PREF 14 (10 < 14 < 15 < 150)"
    R2->>R1: "6. 业务报文 10.2.20.10 -> 10.1.10.10 沿 R2 -> ASBR1 -> R1 最优无环"
```

### `route-policy` 匹配三原则与 `ip-prefix` 写法

1. **节点间“或”关系**：按 `node` 编号从小到大顺序匹配；**一旦命中某个节点即停止向下查找**，不再遍历后续节点。
2. **语句间“与”关系**：同一 `node` 下的多条 `if-match` 子句必须 **全部满足** 才算命中；无任何 `if-match` 表示 **匹配所有路由**。
3. **默认末尾隐式 `deny`**：所有显式节点均未命中时默认拒绝！因此做打标/改属性策略（如 `O2I`、`I2O`）时需写兜底放行 `permit node 20`；但用于 **`preference ase route-policy`** 时 **切勿加空兜底节点**，以免把全网非目标 ASE 路由一并降到 `14` 覆盖真实 IS-IS 路由。

- `ip ip-prefix` 约束恒满足 `mask-length <= greater-equal <= less-equal <= 32`。例如 `permit 10.1.0.0 16 greater-equal 24 less-equal 26` 匹配前 16 位为 `10.1` 且掩码在 `/24`–`/26` 之间的所有子网；匹配默认路由须写成 `permit 0.0.0.0 0`，而匹配任意路由须写成 `permit 0.0.0.0 0 less-equal 32`。

## 3. 关键报文逐字段解析

### 3.1 OSPF Type-5 LSA `External Route Tag` 字段（RFC 2328）

> 线速帧摘要：`IPv4(Proto=89) | OSPF Type-5 AS-External-LSA(Len=36B, Prefix=10.2.20.0/24, Metric-Type=2, Tag=200)`

| 偏移量 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :---: | :--- | :---: | :--- | :--- | :--- |
| `0–19B` | `LSA Header` | 20B | `LS Type=5`, `Link State ID=10.2.20.0` | `... 05 0A 02 14 00 ...` | 泛洪范围覆盖整个普通 OSPF 自治系统（Stub/NSSA 除外） |
| `20–23B` | `Network Mask` | 4B | `255.255.255.0` | `FF FF FF 00` | 与 `Link State ID` 联合确定外部路由前缀与掩码 |
| `24–27B` | `E-bit / Metric` | 1B + 3B | `E=1`（Type-2）/ 默认 `Cost=1` | `80 00 00 01` | Type-2 仅看外部开销，Type-1 累加域内 + 外部开销更利选路 |
| `28–31B` | `Forwarding Addr` | 4B | `0.0.0.0`（发往 ASBR） | `00 00 00 00` | 非 `0` 时可优化多路访问网段外部流量直达最优下一跳 |
| **`32–35B`** | **`External Route Tag`** | **4B** | **`200`**（故障未打标为 `0`） | **`00 00 00 C8`** | **防环承载位**：由 `apply tag 200` 写入，供对端 ASBR `O2I` 拦截 |

### 3.2 IS-IS TLV `135` 与 Sub-TLV `1` 字段（RFC 5305 / 5130）

> 线速帧摘要：`IS-IS L2 LSP(Type=20) | TLV 135 Ext IP Reach(Metric=10, Ctrl=0x58, Prefix=10.1.10.0/24, Sub-TLV 1 Tag=100)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| TLV `135` | `Type / Length` | 1B + 1B | `135` / `15` 字节 | `87 0F` | 仅 `cost-style wide`（或 `compatible`）生成，取代窄度量 TLV `128/130` |
| TLV `135` | `Metric` | 4B | `10`（宽度量开销） | `00 00 00 0A` | 完整承载大带宽精细开销，避免 10G/100G 链路开销均塌缩为 1 |
| TLV `135` | `Control Byte` | 1B | `0x58`（`U/D=0, S=1, Len=24`） | `58` | Bit 6（`S` 位）置 `1` 声明存在 Sub-TLV；低 6 位 `0x18 = 24` 表示 `/24` |
| TLV `135` | `IP Prefix` | 3B | `10.1.10`（省略主机零字节） | `0A 01 0A` | 按掩码长度向上取整压缩封装，节省 LSP 字节空间 |
| **Sub-TLV `1`** | **`Type / Len / Tag`** | **1+1+4B** | **`Type=1, Len=4, Tag=100`** | **`01 04 00 00 00 64`** | **高频截断点**：`0x64 = 100`，ASBR2 凭此精确阻断 OSPF 路由回灌 |

### 3.3 为什么必须将受保护 OSPF ASE 优先级改为 `14`？

在华为 VRP 中，各协议默认优先级为 **`OSPF 域内/域间 10`**、**`IS-IS 15`**、**`OSPF 外部 ASE 150`**（注意：数值越小越优先，且华为 IS-IS 默认为 `15` 而非 `115`）。若 `10.1.10.0/24` 是由 R1 引入 OSPF 的外部路由（ASE `150`），ASBR1 将其引入 IS-IS 后变为 `15` 并泛洪给 ASBR2；ASBR2 在 RIB 中对比 **`IS-IS 15` < `OSPF ASE 150`**，立即抛弃直连 R1 路径转而绕行 `ASBR2 → R2 → ASBR1 → R1`（次优路径）。在双边界配置 `preference ase route-policy RP_ASE_PREF 14` 后，受保护前缀形成 **`10 < 14 < 15 < 150`** 的严格梯度，彻底消除次优，同时不影响 IS-IS 原生路由（仍为 `15` < 其引入 OSPF 后的 ASE `150`）。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（ASBR1 / ASBR2 对称双保险 · AR / NE）]
# === 在 ASBR1 与 ASBR2 上对称执行以下防环与优先级修正配置 ===
# 进入系统视图
system-view
# 定义 OSPF 侧受保护外部前缀列表（用于精确调整 ASE 优先级）
ip ip-prefix PFX_OSPF_EXT index 10 permit 10.1.10.0 24
# 创建 OSPF 引入 IS-IS 策略节点 10：拒收带有 IS-IS 源标记 200 的路由
route-policy O2I deny node 10
 # 匹配 OSPF 外部路由携带的 Tag 200
 if-match tag 200
# 退出节点 10 视图
quit
# 创建 O2I 兜底放行节点 20：透传其余 OSPF 路由并打标记 100
route-policy O2I permit node 20
 # 为引入 IS-IS 的路由写入 32-bit 管理标记 100
 apply tag 100
# 退出节点 20 视图
quit
# 创建 IS-IS 引入 OSPF 策略节点 10：拒收带有 OSPF 源标记 100 的路由
route-policy I2O deny node 10
 # 匹配 IS-IS 宽度量路由携带的 Sub-TLV Tag 100
 if-match tag 100
# 退出节点 10 视图
quit
# 创建 I2O 兜底放行节点 20：透传其余 IS-IS 路由并打标记 200
route-policy I2O permit node 20
 # 为引入 OSPF 的路由写入 Type-5 LSA External Route Tag 200
 apply tag 200
# 退出节点 20 视图
quit
# 创建 ASE 优先级匹配策略（严禁添加空 permit node 20 兜底）
route-policy RP_ASE_PREF permit node 10
 # 仅匹配 OSPF 侧受保护的外部业务网段
 if-match ip-prefix PFX_OSPF_EXT
# 退出策略视图
quit
# 进入 IS-IS 进程 1 视图
isis 1
 # 强制开启宽度量以承载 TLV 135 Sub-TLV 1 管理 Tag
 cost-style wide
 # 将 OSPF 1 路由经 O2I 防环策略引入 IS-IS Level-2
 import-route ospf 1 route-policy O2I level-2
# 退出 IS-IS 进程视图
quit
# 进入 OSPF 进程 1 视图
ospf 1
 # 将 IS-IS 1 路由经 I2O 防环策略引入 OSPF 域
 import-route isis 1 route-policy I2O
 # 精确将匹配前缀的 OSPF ASE 优先级由 150 调优至 14
 preference ase route-policy RP_ASE_PREF 14
# 退出 OSPF 进程视图
quit
```

```text [VRP 8（ASBR2 关键配置 · CE / NE）]
# 进入系统视图
system-view
# 定义受保护外部业务前缀列表
ip ip-prefix PFX_OSPF_EXT index 10 permit 10.1.10.0 24
# 创建 I2O 拒绝节点 10（O2I 对称结构与 VRP 5 一致，此处省略重复）
route-policy I2O deny node 10
 # 匹配来自 OSPF 域的防环标记 100 并阻断回灌
 if-match tag 100
# 退出节点 10 视图
quit
# 创建 I2O 放行与打标节点 20
route-policy I2O permit node 20
 # 为进入 OSPF 的 IS-IS 原生路由写入外部标记 200
 apply tag 200
# 退出节点 20 视图
quit
# 创建仅命中受保护前缀的外部优先级策略
route-policy RP_ASE_PREF permit node 10
 # 引用前缀列表 PFX_OSPF_EXT
 if-match ip-prefix PFX_OSPF_EXT
# 退出策略视图
quit
# 进入 IS-IS 进程 1 并启用宽度量引入
isis 1
 # 启用宽度量确保 Tag 随 TLV 135 透传
 cost-style wide
 # 挂载 O2I 策略引入 OSPF 1 路由
 import-route ospf 1 route-policy O2I level-2
# 退出 IS-IS 进程视图
quit
# 进入 OSPF 进程 1 并挂载防环与优先级策略
ospf 1
 # 挂载 I2O 策略引入 IS-IS 1 路由
 import-route isis 1 route-policy I2O
 # 将匹配前缀的 OSPF 外部优先级设为 14（低于 IS-IS 默认 15）
 preference ase route-policy RP_ASE_PREF 14
# 退出 OSPF 进程视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [验证与排障命令]
# 核对路由策略节点顺序、匹配计数与执行动作
display route-policy O2I
# 核对反向拦截策略 I2O 的命中与拒绝状态
display route-policy I2O
# 核对前缀列表规则序号、掩码范围与命中计数
display ip ip-prefix PFX_OSPF_EXT
# 查看 IS-IS 路由详情确认 Sub-TLV Admin Tag=100 是否生效
display isis route verbose 10.1.10.0 24
# 查看 OSPF Type-5 LSA 详情确认 Adv Router 与 External Route Tag
display ospf lsdb ase 10.1.10.0
# 查看 ASBR2 全局路由表确认协议来源、优先级 14 及下一跳方向
display ip routing-table 10.1.10.0 24 verbose
# 从 IS-IS 域发起带源路由跟踪验证转发无绕行无环路
tracert -a 10.2.20.1 10.1.10.10
```

:::

```text [预期正常回显摘要（示例）]
# ASBR2 display isis route verbose 10.1.10.0 24：Cost: 20  Tag: 100  NextHop: R2
# ASBR2 display ip routing-table 10.1.10.0 24：O_ASE  Pre: 14  NextHop: R1（无次优）
# display ospf lsdb ase 10.1.10.0：Adv rtr 仅为 R1（无 ASBR2 回灌产生的副本）
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 路由表 / LSA 特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| 已配 `apply tag 100` 但对端 Tag 为空 | `IS-IS 引入` | `display isis route verbose` 无 `Tag` 字段 | `display isis lsdb verbose` | 全网 IS-IS 进程统一切换 **`cost-style wide`** |
| 挂策略后无关业务路由全部中断 | `Route-Policy` | 未匹配前缀被末尾隐式 `deny` 丢弃 | `display route-policy` | 在 `O2I` / `I2O` 末尾补齐空兜底放行 `permit node 20` |
| ASBR2 仍绕行 IS-IS 去往 R1 外部网段 | `RIB 优选` | 路由表显示 `ISIS-L2 (Pre 15)` 覆盖 `O_ASE (150)` | `display ip routing-table 10.1.10.0 24` | 双边界同步补配 `preference ase route-policy RP_ASE_PREF 14` |
| IS-IS 原生路由反而在 ASBR1 次优 | `优先级误改` | `RP_ASE_PREF` 误加空 `permit node 20` | `display route-policy RP_ASE_PREF` | 删除兜底节点，确保仅对 OSPF 侧受保护外部前缀改 `14` |
| `filter-policy import` 未减少邻区 LSA | `OSPF / IS-IS` | LSDB 仍有该 LSA，仅本机路由表消失 | `display ospf lsdb` | 链路状态协议须在 ASBR/ABR 用 `export` 或 `abr-summary not-advertise` 截断 |

```mermaid
flowchart TD
    S["双点双向引入出现次优路径或环路"] --> C1{"tracert 是否在两台 ASBR 间往返振荡?"}
    C1 -- "是 (回灌成环)" --> C2{"IS-IS 路由详情是否携带 Tag 100?"}
    C2 -- "否" --> F1["检查全网 isis cost-style wide 及 O2I 是否遗漏 apply tag 100"]
    C2 -- "是" --> F2["检查双边界 I2O 是否均配置 node 10 deny + if-match tag 100"]
    C1 -- "否 (次优绕行)" --> C3{"ASBR2 是否优选了 IS-IS (15) 而非 O_ASE (150)?"}
    C3 -- "是" --> F3["按 ip-prefix 精确配置 preference ase route-policy RP_ASE_PREF 14"]
    C3 -- "否" --> F4["核查 RP_ASE_PREF 是否误配兜底节点或接口开销规划不对称"]
```

### 考证与面试自测

1. **为什么双点双向引入场景下，只配 Tag 过滤而不改 OSPF ASE 优先级仍然不够安全？**
   Tag 过滤只能阻止 ASBR2 把 `10.1.10.0/24` **再次刷回 OSPF**，却无法改变 ASBR2 本地路由表 `IS-IS(15) < O_ASE(150)` 的优选结果，因此 ASBR2 及其下挂流量仍会绕行 IS-IS 域形成次优路径（且 `ASBR1` 故障切换时更容易出现短暂丢包）。
2. **`ip ip-prefix TEST permit 10.1.0.0 16` 与 `acl 2000 rule permit source 10.1.0.0 0.0.255.255` 在匹配 `10.1.10.0/24` 时有何区别？**
   前者未指定 `greater-equal / less-equal`，**严格只匹配掩码为 `/16` 的 `10.1.0.0/16`**，会拒绝 `10.1.10.0/24`；后者作为基本 ACL 仅校验前 16 位比特，**不校验掩码长度**，因此 `10.1.0.0/16` 与 `10.1.10.0/24` 均会被命中。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/01-核心路由协议与策略.md` | —（原主文档保留对照） | 综合主文档 | 路由匹配/调用工具与双点引入防环章节对齐本专题 |
| `HCIP/lessons/route-policy-*.md` | `archive/HCIP/lessons/route-policy-*.md` | 短卡片集合 | 三原则与打标实战命令已融合至本专题待归档 |
| `HCIP/lessons/ip-prefix-*.md` | `archive/HCIP/lessons/ip-prefix-*.md` | 短卡片集合 | 前缀列表 `ge / le` 对比与示例已收口至本专题 |
| `HCIP/lessons/filter-*.md` / `pbr-*.md` | `archive/HCIP/lessons/` | 短卡片集合 | `filter-policy` 局限与 PBR 转发面定位已整合入表 |

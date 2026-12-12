---
id: hcip-isis-routing
title: IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步深度解析
track: hcip
type: topic
status: stable
rfc:
  - ISO/IEC 10589
  - RFC 1195
  - RFC 5305
tags:
  - hcip
  - isis
  - net
  - lsp
  - csnp
  - dis
  - packet-flow
  - vrp
poster: isis
legacy_sources:
  - HCIP/01-核心路由协议与策略.md
  - HCIP/lessons/isis-*.md
  - HCIP/lessons/is-is-*.md
---

# IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步深度解析

> 核心结论：IS-IS（Intermediate System to Intermediate System）与 OSPF 最大的底层差异在于 **直接封装于以太网 `IEEE 802.3 + LLC (FE FE 03)` 之上，完全没有 IP 首部**，凭借天然的 **TLV 可扩展结构** 与极简泛洪模型广泛部署于运营商骨干网与数据中心 Underlay；工程中最常见的建邻失败源于 **Level-1 接口 `Area ID` 不一致**（L1 必须同区，L2 跨区同区均可），而广播网同步依托 **DIS 伪节点每 10 秒周期组播 `CSNP`** 完成。

## 1. 协议定位与参考拓扑

IS-IS 采用两级分层骨干架构：与 OSPF“按接口划区域、Area 0 为骨干”不同，IS-IS **整台路由器归属同一区域**，由所有连续的 **Level-2** 与 **Level-1-2** 路由器共同构成无须独立编号的骨干层。集成 IS-IS（RFC 1195）通过追加 IP TLV 同时承载 IPv4 与 IPv6 路由，不依赖底层 IP 封装，抗 IP 层 DoS 攻击能力更强。

| 设备角色 | 接口与 IP 地址 | NET 实体地址与路由级别 | 核心职责说明 |
| :--- | :--- | :--- | :--- |
| R1（`L1` 区域内） | `GE0/0/0 10.0.12.1/24` · `Lo1 10.1.1.1/24` | `49.0001.0100.1000.1001.00` · **`Level-1`** | 仅维护 L1 LSDB，通过边界 R2 的 **`ATT=1`** 自动生成默认路由出区 |
| R2（`L1/L2` 边界） | `GE0/0/0 10.0.12.2/24` · `GE0/0/1 10.0.23.2/24` | `49.0001.0100.1000.2002.00` · **`Level-1-2`** | 分别维护 L1 与 L2 两张 LSDB；兼任广播网 DIS 并向骨干扩散明细 |
| DIS（广播网伪节点） | 逻辑节点（由 R2 `Pri=80` 映射） | `LSP ID 0100.1000.2002.01-00` | 简化全互联拓扑描述，每 **`10s`** 周期组播 `L1 CSNP` 保持 LSDB 同步 |
| R3（`L2` 骨干区） | `GE0/0/1 10.0.23.3/24` · `Lo1 10.3.3.3/24` | `49.0002.0100.1000.3003.00` · **`Level-2`** | 与 R2 跨区建立 L2 邻接，汇总全网各非骨干区域明细路由 |

### NSAP / NET 地址结构拆解

IS-IS 在 CLNS 网络层使用 **NET**（Network Entity Title，即末字节 `SEL=00` 的特殊 NSAP 地址）唯一标识一台设备，长度 8–20 字节，华为工程标准通常采用 **10 字节** 格式 `49.0001.0100.1000.1001.00`：

| 组成段落 | 示例取值 | 长度 | 编址规则与 Loopback0 转换技巧 |
| :--- | :--- | :---: | :--- |
| **`AFI`** | `49` | 1B | 权限与格式标识；`49` 类似 IPv4 私有地址段（`RFC 1918`），专用于企业/运营商私网 |
| **`Area ID`** | `0001` | 0–12B | 区域编号（常与 AFI 合称区域地址 `49.0001`），华为单进程最多配 3 个用于平滑并区 |
| **`System ID`** | `0100.1000.1001` | **固定 6B** | 域内唯一设备标识；将 `Lo0 10.10.1.1` 补零为 `010.010.001.001` 再 4 位分组即得 |
| **`SEL`（NSEL）** | `00` | **固定 1B** | 服务选择符；IS-IS 中代表网络实体自身，**必须恒为 `00`** |

## 2. 报文数据流动与封装演变

下方交互海报演示广播网从 `L1 LAN IIH` 建邻、DIS 选举生成 `L1 LSP`、`CSNP/PSNP` 同步到 `ATT=1` 触发默认路由及 `L2 LSP` 扩散的完整流程；点击 **故障拦截** 可模拟 R1（`49.0001`）与 R2（`49.0002`）区域号不一致导致 `L1 LAN IIH` 被丢弃的故障。

<PacketFlowPoster protocol="isis" />

```mermaid
sequenceDiagram
    participant R1 as "R1 L1 (49.0001)"
    participant R2 as "R2 L1/L2 边界 (Pri 80)"
    participant DIS as "DIS 伪节点 (.2002.01)"
    participant R3 as "R3 L2 骨干 (49.0002)"

    Note over R1,R2: "无 IP 头！直接封装于 802.3 + LLC (FE FE 03) + NLPID 0x83"
    R1->>R2: "1. L1 LAN IIH (Type=15, Dst 0180-C200-0014, Area=49.0001) -> 3-Way Up"
    R2->>DIS: "2. 选举 DIS (Pri 80 > 64, 支持抢占, 无 BDR) 并生成 L1 LSP (Type=18, Life=1200s)"
    DIS-->>R1: "3. 每 10s 周期组播 L1 CSNP (Type=24, 汇总全量 LSP 摘要)"
    R1->>DIS: "4. L1 PSNP (Type=26, 请求缺失 LSP) -> DIS 组播补发完整 L1 LSP"
    R2-->>R1: "5a. L1 LSP 置位 ATT=1 (0x0B) -> R1 自动生成默认路由 0.0.0.0/0"
    R2->>R3: "5b. L2 LSP (Type=20, Dst 0180-C200-0015, TLV135) -> 扩散 10.1.1.0/24"
```

### L1 / L2 / L1-2 邻接建立条件矩阵

| 本端 \ 对端角色 | `Level-1` | `Level-1-2`（华为默认） | `Level-2` |
| :--- | :--- | :--- | :--- |
| **`Level-1`** | 仅同区域建 **L1** | 仅同区域建 **L1** | **无法建邻** |
| **`Level-1-2`** | 仅同区域建 **L1** | 同区域建 **L1 + L2**；跨区域仅建 **L2** | 同/跨区域均建 **L2** |
| **`Level-2`** | **无法建邻** | 同/跨区域均建 **L2** | 同/跨区域均建 **L2** |

::: tip 广播网与 P2P 链路核心差异
在 `P2P` 链路（或以太网口配 `isis circuit-type p2p`）上 **不选举 DIS**：`P2P IIH`（PDU Type `17`）完成建邻后仅发送一次 `CSNP`，缺失方用 `PSNP` 请求，收到完整 `LSP` 后 **必须回复 `PSNP` 作显式确认**；而在广播网中所有路由器均互相成为 `Up` 邻接，`PSNP` 仅用于请求，可靠性依赖 DIS 每 `10s` 周期组播 `CSNP` 兜底。
:::

## 3. 关键报文逐字段解析

### 3.1 IS-IS 4 大类 9 种 PDU 速查

| 报文类别 | PDU Type 与名称 | 组播 MAC（广播网） | 核心作用（类比 OSPF） |
| :--- | :--- | :--- | :--- |
| **IIH（Hello）** | `15` L1 LAN / `16` L2 LAN / `17` P2P | L1 `0180-C200-0014` / L2 `0180-C200-0015` | 发现邻居、核验区域/MTU/网段、选举 DIS（类比 Hello） |
| **LSP** | `18` L1 LSP / `20` L2 LSP | 同上 | 承载实节点或伪节点链路状态与 IP 前缀 TLV（类比 LSA+LSU） |
| **CSNP** | `24` L1 CSNP / `25` L2 CSNP | 同上 | 承载 LSDB 全量 LSP 摘要目录（类比 DD 目录） |
| **PSNP** | `26` L1 PSNP / `27` L2 PSNP | 同上 | 广播网仅作请求（类比 LSR）；P2P 兼作确认（类比 LSAck） |

### 3.2 L1 LAN IIH 与 LSP 关键字段 HEX 解析

> 线速帧摘要：`802.3(Len ≤ 1500, Dst 0180-C200-0014) | LLC(FE FE 03) | IS-IS(NLPID=0x83, Type=15 L1 LAN IIH, Area=49.0001)`

| 层级 | 字段 / TLV | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L2 802.3 | `Dst MAC / Len` | 6B + 2B | `0180-C200-0014` / `≤1500` | `01 80 C2 00 00 14` | **非 Ethernet II**，无 EtherType `0x0800`，二层透传须放行 `0180-C200-001x` |
| L2 LLC | `DSAP/SSAP/Ctrl` | 3B | `0xFE / 0xFE / 0x03` | `FE FE 03` | 固定标识上层负载为 ISO 无连接网络协议（CLNS） |
| IS-IS 头 | `NLPID / ID Len` | 1B + 1B | `0x83` / `0`（代表 6B） | `83 ... 00` | `0x83` 为 IS-IS 协议辨识符；`ID Len=0` 约定 6 字节 System ID |
| IS-IS 头 | `PDU Type` | 5 bit | `15`（L1 IIH）/ `18`（L1 LSP） | `0F` / `12` | `20`(`0x14`)=L2 LSP，`24`(`0x18`)=L1 CSNP，`26`(`0x1A`)=L1 PSNP |
| **TLV 1** | **`Area Address`** | 变长 | **`49.0001`**（故障 `49.0002`） | **`01 04 03 49 00 01`** | **高频截断点**：L1 邻接强制要求双方至少共享一个 Area ID |
| L1 LSP | `Remaining Lifetime` | 2B | **`1200s`**（每 `900s` 刷新） | `04 B0` | **倒计时至 `0s` 老化**（与 OSPF `0→3600s` 递增完全相反） |
| L1 LSP | `LSP ID` | 8B | `0100.1000.2002.01-00` | `01 00 10 00 20 02 01 00` | `System ID(6B) + Pseudonode ID(1B) + LSP 分片号(1B)` |
| L1 LSP | `Type Block (ATT)` | 1B | `0x0B`（`ATT=1, L1/L2`） | `0B` | `P \| ATT(4b) \| OL \| IS Type(2b)`；OL 置 `1` 可使设备平滑退出转发 |

### 3.3 IS-IS DIS vs OSPF DR & 开销风格对比

| 对比维度 | IS-IS **DIS** | OSPF **DR** |
| :--- | :--- | :--- |
| **默认优先级与 `0` 值含义** | 默认 `64`（0–127），大者胜出；**`0` 仍参与选举** | 默认 `1`（0–255），大者胜出；**`0` 不参与选举** |
| **平局决胜条件** | 比较接口 **MAC 地址**（大者胜出） | 比较 **Router ID**（大者胜出） |
| **是否支持抢占 / 备份** | **支持抢占**，**无 BDR**（独立区分 L1/L2 DIS） | **不支持抢占**，存在 **BDR** 备份 |
| **邻居关系与 Hello 周期** | 所有节点互建 `Up` 邻接；DIS 每 **`3.3s`** 发 Hello | DRother 间停 `2-Way`；DR 仍按 `10s` 发 Hello |

- **开销风格 `narrow` vs `wide`（RFC 5305）**：旧款默认 `narrow` 接口开销仅 `6 bit`（最大 `63`，路径最大 `1023`，使用 TLV `2/128/130`），**无法携带管理 Tag 与 MPLS TE 信息**；现代网络应全网统一配置 **`cost-style wide`**（接口开销 `24 bit` 最大 `16,777,215`，使用 TLV `22/135` 支持 Sub-TLV、路由 Tag、双点引入防环及 SR-MPLS）。
- **路由渗透避免次优路径**：当 `49.0001` 存在双 `L1/L2` 出口时，R1 仅凭默认路由 `0.0.0.0/0` 选最近的边界，容易在骨干层绕远。在边界 R2 上执行 **`import-route isis level-2 into level-1`** 将关键 L2 明细渗透进 L1（自动置位 TLV 135 的 **`Up/Down` 位 = `1`**，防止另一台 L1/L2 边界将其反向回灌 L2 成环）。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（R1 / R2 核心配置 · AR / S5700）]
# === 1. 在区域内路由器 R1 上部署 Level-1 IS-IS ===
# 进入系统视图
system-view
# 创建并进入 IS-IS 进程 1 视图
isis 1
 # 指定 R1 为纯 Level-1 路由器
 is-level level-1
 # 启用 RFC 5305 宽度量风格以支持大带宽开销与 Sub-TLV
 cost-style wide
 # 配置 10 字节 NET 地址（Area 49.0001，末字节 SEL 固定为 00）
 network-entity 49.0001.0100.1000.1001.00
# 退出 IS-IS 进程视图
quit
# 进入 R1 面向广播网的互联接口视图
interface GigabitEthernet0/0/0
 # 配置接口 IPv4 地址与掩码
 ip address 10.0.12.1 255.255.255.0
 # 在接口上使能 IS-IS 进程 1
 isis enable 1
# 退出互联接口视图
quit
# === 2. 在边界路由器 R2 上部署 L1/L2 与 DIS 优选 ===
# 进入 IS-IS 进程 1 视图
isis 1
 # 指定 R2 为 Level-1-2 边界路由器
 is-level level-1-2
 # 全网统一启用宽度量风格（避免 narrow/wide 不互通）
 cost-style wide
 # 配置与 R1 同区域的 NET 地址以建立 L1 邻接
 network-entity 49.0001.0100.1000.2002.00
# 退出 IS-IS 进程视图
quit
# 进入 R2 面向 R1 的接口视图
interface GigabitEthernet0/0/0
 # 在接口上使能 IS-IS 进程 1
 isis enable 1
 # 限定下行接口仅发送 Level-1 IIH 以减少冗余协议报文
 isis circuit-level level-1
 # 调高 Level-1 DIS 优先级至 80 确保抢占成为伪节点宿主
 isis dis-priority 80 level-1
# 退出下行接口视图
quit
# 进入 R2 面向骨干 R3（49.0002）的接口视图
interface GigabitEthernet0/0/1
 # 在接口上使能 IS-IS 进程 1
 isis enable 1
 # 限定上行骨干接口仅建立 Level-2 邻接
 isis circuit-level level-2
# 退出上行接口视图
quit
```

```text [VRP 8（R2 边界与路由渗透 · CE / NE）]
# 进入系统视图
system-view
# 创建前缀列表精确匹配需渗透至 L1 的骨干网段
ip ip-prefix PFX_L2_TO_L1 index 10 permit 10.3.3.0 24
# 创建并进入 IS-IS 进程 1 视图
isis 1
 # 设定设备角色为 Level-1-2 边界路由器
 is-level level-1-2
 # 统一开启宽度量风格承载 TLV 135 扩展路由
 cost-style wide
 # 配置归属区域 49.0001 的 NET 实体地址
 network-entity 49.0001.0100.1000.2002.00
 # 将匹配的 L2 明细路由渗透进 L1（自动置位 Up/Down 防环）
 import-route isis level-2 into level-1 filter-policy ip-prefix PFX_L2_TO_L1
# 退出 IS-IS 进程视图
quit
# 进入 R2 面向 R1 的以太网接口视图
interface GE1/0/0
 # 配置接口 IPv4 地址
 ip address 10.0.12.2 255.255.255.0
 # 在接口上使能 IS-IS 进程 1
 isis enable 1
 # 限定接口级别为 Level-1
 isis circuit-level level-1
 # 提升 Level-1 DIS 优先级至 80
 isis dis-priority 80 level-1
# 退出接口视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [验证与排障命令]
# 查看所有 IS-IS 邻接状态（正常为 Up）、级别与 HoldTime
display isis peer
# 查看接口级别、网络类型、DIS 归属及 CSNP 周期定时器
display isis interface GigabitEthernet0/0/0 verbose
# 查看本地 L1 与 L2 LSDB 摘要（带 * 号为本机始发 LSP）
display isis lsdb
# 展开 R2 实节点 LSP 详情核验 ATT 标记位与 TLV 135
display isis lsdb 0100.1000.2002.00-00 verbose
# 查看各类错包统计（定位 Area mismatch / MTU / System ID 冲突）
display isis error
# 查看 IS-IS 路由表（含渗透路由的 Down 标记与开销值）
display isis route
# 核对全局 IP 路由表中经 IS-IS 优选写入的路由（默认优先级 15）
display ip routing-table protocol isis
```

:::

```text [预期正常回显摘要（示例）]
# display isis peer 关键列：0100.1000.2002  GE0/0/0  0100.1000.2002.01  Up  25s  L1
# display isis lsdb 关键列：0100.1000.2002.00-00  0x00000005  1120  1/0/0  (ATT=1)
# R1 全局路由表：0.0.0.0/0  ISIS-L1  15  10  D  10.0.12.2  GigabitEthernet0/0/0
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 报文 / 表项特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| L1 邻接无法建立 | `L1 LAN IIH` | `display isis peer` 为空，`Area mismatch` 递增 | `display isis error` | 对齐两端 `network-entity` 中的区域地址（如统一为 `49.0001`） |
| 邻接频繁震荡或卡 `Init` | `IIH Padding` | 链路 MTU 不一致，大尺寸填充 Hello 被丢弃 | `display isis interface verbose` | 统一两端接口 `mtu 1500`（排障对比 `isis small-hello` 影响） |
| 邻接 `Up` 但互相无路由 | `LSDB 计算` | 一端 `narrow`（TLV 128）、一端 `wide`（TLV 135） | `display isis lsdb verbose` | 全网统一配置 `cost-style wide`（割接过渡期可设 `compatible`） |
| R1 未生成默认路由 | `L1 LSP` | R2 始发 L1 LSP 中 `ATT=0` | `display isis lsdb verbose` | 核实 R2 是否与**不同区域**设备建立了 `Up` 态 L2 邻接，或检查 `attached-bit` 策略 |
| 中间节点正常却绕行 | `SPF 计算` | 对端 LSP 置位 `LSPDBOL=1`（过载位） | `display isis lsdb` | 核查是否残留 `set-overload` 维护命令，确认业务恢复后 `undo set-overload` |

```mermaid
flowchart TD
    S["IS-IS 邻接或路由异常"] --> C1{"display isis peer 是否为 Up?"}
    C1 -- "否" --> C2{"链路级别是否为 Level-1?"}
    C2 -- "是" --> F1["核对 Area ID 是否一致, 再查 System ID / 认证 / 网段 / 网络类型"]
    C2 -- "否" --> F2["核查 isis circuit-level、MTU Padding 与二层是否放行 0180-C200-0015"]
    C1 -- "是" --> C3{"display isis lsdb 是否有对端 LSP?"}
    C3 -- "否" --> F3["检查认证模式 (Area/Domain) 与 DIS CSNP 周期同步状态"]
    C3 -- "是" --> F4["核对 cost-style 是否均为 wide、LSP 是否置位 OL=1 或 ATT=0"]
```

### 考证与面试自测

1. **为什么两台跨区域（`49.0001` 与 `49.0002`）的 `Level-1-2` 路由器相连后，仅出现一条 `L2` 邻接？**
   IS-IS 规定建立 `Level-1` 邻接必须至少共享一个相同的 `Area ID`，而 `Level-2` 邻接无区域一致性约束，因此跨区域 `L1/L2` 互联时 L1 校验失败丢弃，仅成功协商 `L2` 邻接。
2. **多台 `L1/L2` 边界同时启用 `import-route isis level-2 into level-1` 路由渗透，如何防止路由环路？**
   RFC 5305 在 TLV 135 前缀控制字节的最高位定义了 **`Up/Down` 比特位**；由 L2 渗透进 L1 的路由会被置 `Down (1)`，其他 `L1/L2` 边界看到该标记后绝不会将其再次扩散回 L2 骨干层。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/01-核心路由协议与策略.md` | —（原主文档保留对照） | 综合主文档 | IS-IS 架构、NET 编址、DIS 与路由渗透章节对齐本专题 |
| `HCIP/lessons/isis-*.md` | `archive/HCIP/lessons/isis-*.md` | 短卡片集合 | 核心报文、LSP 同步与 VRP 命令已融入本专题待归档 |
| `HCIP/lessons/is-is-*.md` | `archive/HCIP/lessons/is-is-*.md` | 短卡片集合 | 同义命名卡片统一收口至 `hcip-isis-routing` 专题 |

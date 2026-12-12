---
id: hcip-qos-engineering
title: QoS DiffServ 模型、DSCP 标记与监管整形队列调度深度解析
track: hcip
type: topic
status: stable
rfc: ["RFC 2474", "RFC 2475", "RFC 2697", "RFC 3246"]
tags: ["hcip", "qos", "diffserv", "dscp", "car", "wred", "pq-wfq", "packet-flow", "vrp"]
poster: qos-diffserv
legacy_sources:
  - HCIP/02-园区高可用与QoS.md
  - HCIP/lessons/qos-*.md
  - HCIP/lessons/car-*.md
  - HCIP/lessons/wred-*.md
---

# QoS DiffServ 模型、DSCP 标记与监管整形队列调度深度解析

> 核心结论：**QoS 不增加物理带宽**，仅在链路拥塞时通过「边界分类标记 → 监管（CAR）/整形（GTS）→ 队列调度（PQ+WFQ/CBQ）→ 拥塞避免（WRED）」决定发送顺序与丢弃次序。高频故障“广域轻度拥塞即语音卡顿”源于 **SW1 入口漏配 MQC 重标记且误开 `trust 8021p`**，RTP 保留 **`DSCP 0`（BE / `ToS 0x00`）** 落入默认队列，在 R1 出口遭 `WRED` 丢弃。

## 1. 协议定位与参考拓扑

企业网主流采用 **DiffServ（RFC 2475）** 体系：边缘设备在**信任边界**完成五元组分类与 `DSCP` / `802.1p` 重标记，核心节点无需维护逐流状态，仅依据单字节 `DS Field` 执行逐跳行为（**PHB**）。

| QoS 模型 | 核心机制与协议 | 资源预留 | 可扩展性 | 适用场景 |
| :--- | :--- | :---: | :---: | :--- |
| **Best-Effort** | 单队列 FIFO 先到先服务，无优先级区分 | 无 | 极高 | 普通互联网接入、非关键下载 |
| **IntServ** | 业务前经 **RSVP** 逐跳申请锁定带宽 | 严格硬预留 | 差（存逐流状态） | 封闭专线或 MPLS TE 信令 |
| **DiffServ** | 边缘标记 `DSCP`，域内按 **PHB** 聚合调度 | 软保障 | **极高（主流）** | **企业园区、广域 WAN、骨干网** |

| 设备角色 | 接口与 IP / 速率 | QoS 定位 | 核心职责 |
| :--- | :--- | :--- | :--- |
| Phone（语音终端） | `10.1.20.11/24` · UDP `16384` | 非信任终端 | 发送 RTP 语音包，初始 `DSCP 0 / ToS 0x00`、`802.1p=0` |
| SW1（接入边界） | `GE0/0/1` → `GE0/0/24` | **入口信任边界** | 入向 MQC 匹配 ACL 3001 重标记 `DSCP EF (46)` 与 `802.1p=5` |
| R1（广域出口） | `GE0/0/0` 入 · `GE0/0/1` `10.0.12.1/30`（100M） | WAN 瓶颈点 | 入向双速三色 **CAR** 监管数据；出向 **CBQ（PQ+WFQ）+ WRED** |
| R2（总部汇聚） | `GE0/0/1` `10.0.12.2/30` → `10.2.20.10` | 域内汇聚节点 | 启用 `trust dscp`，按 `EF` 映射稳定交付总部语音网关 |

## 2. 报文数据流动与封装演变

下方交互海报展示 RTP 与办公数据从发包、SW1 重标记、R1 入向 CAR、出向 `PQ + WFQ` 并发 `WRED` 到 R2 稳态交付的全流程；点击 **故障拦截** 可重现 SW1 漏标记且误配 `trust 8021p` 导致语音遭 `WRED` 丢弃。

<PacketFlowPoster protocol="qos-diffserv" />

```mermaid
sequenceDiagram
    participant Phone as "Phone 语音终端 (10.1.20.11)"
    participant SW1 as "SW1 接入信任边界 (GE0/0/1)"
    participant R1 as "R1 广域出口 (100M WAN)"
    participant R2 as "R2 总部汇聚 (10.0.12.2)"

    Phone->>SW1: "1. RTP/UDP 16384 (802.1p=0, DSCP=0 / ToS=0x00)"
    Note over SW1: "MQC 匹配 ACL 3001: remark dscp ef (46/0xB8) + 802.1p=5"
    SW1->>R1: "2. 已标记语音帧 (802.1p=5, DSCP=EF / ToS=0xB8)"
    SW1->>R1: "3. 普通数据 (DSCP=0) -> R1 入向 trTCM CAR (CIR 20M/PIR 40M)"
    Note over R1: "出向 100M: PQ(EF 20%) > AF(AF31 30%) > WFQ+WRED(BE)"
    R1->>R2: "4. 语音零排队上链 (EF 0xB8), AF31 保底, BE 错峰丢包"
    R2-->>R1: "5. R2 trust dscp 交付总部语音网关 (RTCP 丢包 0%)"
```

## 3. 关键报文逐字段解析

### 3.1 IPv4 `DS Field` 与 `ToS` 十六进制换算

RFC 2474 将 IPv4 第 2 字节（原 `ToS`）划分为 **6-bit DSCP**（`0–63`）+ **2-bit ECN**（未启用时为 `00`）。换算公式为 $\text{ToS} = (\text{DSCP} \ll 2) \mid \text{ECN}$，当 `ECN=00` 时即 **`ToS = DSCP << 2 = DSCP × 4`**。确保转发类 `AFxy` 满足 $\text{AF}_{xy} = 8x + 2y$（$x$ 为队列等级 `1–4`，$y$ 为丢弃优先级 `1–3`，数值越大越先丢弃）。

| PHB | DSCP | 6-bit 二进制 | 8-bit (`ECN=00`) | IPv4 `ToS` | `802.1p` | 典型业务 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`BE` / `CS0`** | `0` | `000000` | `00000000` | **`0x00`** | `0` | 默认尽力而为（网页、下载） |
| `AF11`/`12`/`13` | `10`/`12`/`14` | `001010`–`001110` | `00101000`–`00111000` | `0x28`/`0x30`/`0x38` | `1` | 批量备份、非实时数据 |
| `AF21` | `18` | `010010` | `01001000` | `0x48` | `2` | 事务型 OA / 普通 ERP |
| `CS3` | `24` | `011000` | `01100000` | `0x60` | `3` | 语音/视频呼叫信令（SIP） |
| **`AF31`** | **`26`** | `011010` | `01101000` | **`0x68`** | `3` | 核心生产业务、关键数据 |
| **`AF41`** | **`34`** | `100010` | `10001000` | **`0x88`** | `4` | 交互式视频会议媒体流 |
| **`EF`** (RFC 3246) | **`46`** | `101110` | `10111000` | **`0xB8`** | **`5`** | **实时语音 RTP（严格 PQ）** |
| **`CS6`** | **`48`** | `110000` | `11000000` | **`0xC0`** | `6` | 路由控制协议（OSPF/BGP/PIM） |

### 3.2 CAR 监管 vs GTS 整形与令牌桶原理

| 对比项 | 流量监管 **CAR** | 流量整形 **GTS** |
| :--- | :--- | :--- |
| 超限动作 | 直接**丢弃**或重标记降级（无缓存） | 进入缓存**延时平滑发送**（满队才丢） |
| 部署方向 | `inbound` 与 `outbound` 均可 | 通常仅 `outbound` |
| 时延影响 | 无附加缓存时延，易触发 TCP 重传 | 增加排队时延，大幅降低丢包率 |
| 典型场景 | 入口限速、单用户封顶、突发削峰 | 高速口对接运营商低速承诺速率 |

工程常用突发估算 `CBS(B) = CIR(bps) / 8 × 1.5s`（如 `cir 20000` → `cbs 3750000`）。三类令牌桶模型：

- **单速率双色（`CIR`/`CBS`）**：仅 C 桶；包长 $B \le T_c$ 判**绿**，否则判**红**。
- **单速率三色 srTCM（RFC 2697，`CIR`/`CBS`/`EBS`）**：单速率 `CIR` 填 C 桶溢出至 E 桶，评估**突发尺寸**（$B \le T_c$ 绿，$T_c < B \le T_e$ 黄，否则红）。
- **双速率三色 trTCM（RFC 2698，`CIR`/`PIR`/`CBS`/`PBS`）**：双速率独立填 C/P 桶，评估**峰值速率**；**先查 P 桶**（$B > T_p$ 红），再查 C 桶（$B > T_c$ 黄仅扣 P 桶，$B \le T_c$ 绿双桶齐扣）。

### 3.3 队列调度矩阵与 WRED 拥塞避免

| 算法 | 调度机制 | 时延控制 | 饿死风险 | 典型场景 |
| :--- | :--- | :---: | :---: | :--- |
| **FIFO** | 单队列先入先出 | 不可控 | 无 | 无拥塞接入环境 |
| **PQ** | 高优队列清空后才调度低优队列 | **最低** | **高** | 语音 RTP、控制报文（须限速） |
| **WRR** | 按**报文个数**权重轮询 | 一般 | 无 | 定长包多队列调度 |
| **DRR** | 按**字节赤字**轮询，消除变长包偏差 | 较好 | 无 | 变长包精确比例带宽分配 |
| **WFQ** | 按五元组分流并结合权重与**包长**调度 | 较好（小包优） | 无 | 默认类（BE）并发公平共享 |
| **CBQ** | MQC 组合 **`ef`（LLQ+限速）/`af`（保底）/`wfq`** | **最优可控** | **无** | **企业 WAN 出口标准调度** |

- **WRED**：队列平均长度低于 `low-limit` 不丢包，介于高低门限间按 DSCP 线性随机丢包（`AF33` 先于 `AF31`），高于 `high-limit` 全丢；错峰触发 TCP 慢启动，避免队尾丢弃诱发 **TCP 全局同步**。

## 4. 华为 VRP 5 / VRP 8 配置与验证

华为 **MQC 三步曲**：`traffic classifier`（流分类）→ `traffic behavior`（流行为）→ `traffic policy`（流策略绑定）→ 接口调用。

::: code-group

```text [VRP 5（SW1 边界标记 + R1 CAR 与 CBQ）]
# 进入系统视图（以下第 1 段部署于 SW1 接入信任边界）
system-view
# 创建高级 ACL 3001 匹配语音网段 RTP 端口范围
acl number 3001
 # 允许 10.1.20.0/24 的 UDP 16384-32767 媒体流
 rule 5 permit udp source 10.1.20.0 0.0.0.255 destination-port range 16384 32767
# 定义语音流分类并引用 ACL 3001
traffic classifier TC_VOICE operator or
 # 绑定语音 ACL
 if-match acl 3001
# 定义语音流行为执行边界重标记与统计
traffic behavior TB_VOICE_MARK
 # 重标记 DSCP 为 EF（46 / ToS 0xB8）
 remark dscp ef
 # 重标记二层 802.1p 为 5
 remark 8021p 5
 # 开启命中报文统计
 statistic enable
# 绑定生成语音重标记策略 TP_VOICE_MARK
traffic policy TP_VOICE_MARK
 # 关联分类与行为
 classifier TC_VOICE behavior TB_VOICE_MARK
# 在接入口 GE0/0/1 入向应用（切勿误开 trust 8021p）
interface GigabitEthernet0/0/1
 # 入方向执行信任边界重标记
 traffic-policy TP_VOICE_MARK inbound
# 定义普通数据流分类（以下部署于 R1 广域出口路由器）
traffic classifier TC_DATA operator or
 # 匹配未标记的默认尽力而为流量（DSCP 0）
 if-match dscp default
# 定义入向双速三色 CAR 监管行为
traffic behavior TB_DATA_CAR
 # 配置 CIR 20M、PIR 40M（1.5s 突发），红包丢弃
 car cir 20000 pir 40000 cbs 3750000 pbs 7500000 green pass yellow pass red discard
# 组装入向 CAR 流策略并挂至内网入接口 GE0/0/0
traffic policy TP_LAN_IN
 # 关联数据分类与 CAR 行为
 classifier TC_DATA behavior TB_DATA_CAR
# 进入 R1 内网入接口
interface GigabitEthernet0/0/0
 # 入向削平普通数据突发
 traffic-policy TP_LAN_IN inbound
# 创建基于 DSCP 的 WRED 丢弃模板
drop-profile DP_WRED_DATA
 # 指定按 DSCP 区分门限
 wred dscp
 # AF31 低限 50%、高限 80%、最大丢弃概率 10%
 dscp af31 low-limit 50 high-limit 80 discard-percentage 10
 # BE 默认类低限 40%、高限 70%、最大丢弃概率 20%
 dscp default low-limit 40 high-limit 70 discard-percentage 20
# 定义语音 EF 流分类
traffic classifier TC_EF operator or
 # 匹配 DSCP EF（46 / ToS 0xB8）
 if-match dscp ef
# 定义核心业务 AF31 流分类
traffic classifier TC_AF31 operator or
 # 匹配 DSCP AF31（26 / ToS 0x68）
 if-match dscp af31
# 定义 EF 严格优先队列（上限 20% 防饿死）
traffic behavior TB_EF_PQ
 # 分配 20% 广域带宽给 EF 低时延队列
 queue ef bandwidth pct 20
# 定义 AF31 保障队列并绑定 WRED
traffic behavior TB_AF31_WFQ
 # 保障至少 30% 出口带宽
 queue af bandwidth pct 30
 # 应用 WRED 模板
 drop-profile DP_WRED_DATA
# 定义默认 BE 队列启用 WFQ 与 WRED
traffic behavior TB_BE_WRED
 # 启用加权公平队列
 queue wfq
 # 应用 WRED 模板防 TCP 全局同步
 drop-profile DP_WRED_DATA
# 组装广域出向策略 TP_WAN_OUT
traffic policy TP_WAN_OUT
 # 绑定 EF 严格优先队列
 classifier TC_EF behavior TB_EF_PQ
 # 绑定 AF31 保障队列
 classifier TC_AF31 behavior TB_AF31_WFQ
 # 绑定默认类至 WFQ+WRED
 classifier default-class behavior TB_BE_WRED
# 在 R1 100M 广域出口 GE0/0/1 应用出向调度
interface GigabitEthernet0/0/1
 # 出向绑定 CBQ 与 WRED 策略
 traffic-policy TP_WAN_OUT outbound
```

```text [VRP 8（核心语法差异与提交 · CE / NE）]
# 进入系统视图（MQC 三步框架与 VRP 5 一致，以下为关键差异项）
system-view
# 进入 EF 严格优先流行为视图
traffic behavior TB_EF_PQ
 # 分配 20% 严格优先队列上限
 queue ef bandwidth pct 20
 # 开启统计（VRP 8 常用复数关键字 statistics enable）
 statistics enable
# 在 R1 广域出口挂载出向调度策略
interface GigabitEthernet0/0/1
 # 出向绑定流策略 TP_WAN_OUT
 traffic-policy TP_WAN_OUT outbound
# 在 R2 域内互联口开启 DSCP 信任（CE 系列带 qos 前缀）
interface GigabitEthernet0/0/2
 # 信任上游 DSCP 码点映射内部队列
 qos trust dscp
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [扩展：GTS 整形与交换机队列模板]
# 进入备份流行为视图配置 GTS 出向整形（先缓存后平滑发送）
traffic behavior TB_BACKUP_GTS
 # 整形至 CIR 20M、CBS 500000 B
 gts cir 20000 cbs 500000
# 创建交换机硬件队列模板 QP_CAMPUS
qos queue-profile QP_CAMPUS
 # 队列 5 设 PQ 严格优先，其余队列 WFQ
 schedule pq 5 wfq 0 to 4 6 7
# 在交换机上行口 GE0/0/24 调用模板并信任 DSCP
interface GigabitEthernet0/0/24
 # 绑定出向硬件队列模板
 qos queue-profile QP_CAMPUS
 # 信任核心侧 DSCP 优先级
 trust dscp
```

```text [验证与排障命令]
# 核查全设备流策略接口绑定记录
display traffic-policy applied-record
# 查看 R1 出口 MQC 各流分类 Matched / Passed / Dropped
display traffic policy statistics interface GigabitEthernet0/0/1 outbound
# 查看 R1 出口硬件队列出队与 WRED 丢弃计数
display qos queue statistics interface GigabitEthernet0/0/1
# 查看默认 DSCP 到 802.1p 映射表与 WRED 模板
display qos map-table dscp-dot1p
# 核查 ACL 3001 语音规则命中计数
display acl 3001
```

:::

```text [预期正常回显摘要（示例）]
# display traffic policy statistics interface GigabitEthernet0/0/1 outbound
#   TC_EF: Matched 48210, Passed 48210, Dropped 0 (Queue EF pct 20)
#   TC_AF31: Matched 91340, Passed 91340, Dropped 0 (Queue AF pct 30)
#   default-class: Matched 326500, Passed 319820, Dropped 6680 (WRED Discard)
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 抓包 / 统计特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| 拥塞时通话卡顿，R1 `TC_EF` 命中为 `0` | **Step 2 SW1** | RTP `ToS=0x00`（`DSCP 0`），落入默认队列遭 WRED 丢弃 | `display traffic-policy applied-record` | 取消 `undo trust 8021p`，补绑 `TP_VOICE_MARK` |
| 下载未达 40M 峰值却持续丢包 | Step 3 CAR | `cbs`/`pbs` 过小吸不住突发，`CAR red` 飙升 | `display traffic policy statistics interface GE0/0/0 inbound` | 按 `CIR/8×1.5s` 调大突发，出向改 `gts` |
| 语音正常但视频/ERP 拥塞时饿死 | Step 4 调度 | 大流量未限速业务误入纯 `PQ` 占满 100M | `display qos queue statistics interface GE0/0/1` | 严控 `PQ/EF ≤ 20%–30%`，视频入 `AF41` |
| TCP 吞吐周期性锯齿暴跌 | Step 4 WRED | 尾丢弃触发 **TCP 全局同步** | `display drop-profile configuration` | 为 `AF`/`BE` 队列绑定 WRED 模板 |
| 经二层汇聚后 `DSCP EF` 未进高优队 | Step 5 R2 | 汇聚口默认信任已清零的 `802.1p` | `display qos map-table dscp-dot1p` | 域内级联口统一配置 `trust dscp` |

```mermaid
flowchart TD
    S["广域拥塞时语音卡顿或丢包"] --> C1{"R1 出口 TC_EF 命中计数是否增长?"}
    C1 -- "否" --> C2{"SW1 入口是否绑定 MQC 且无 trust 8021p?"}
    C2 -- "否" --> F1["执行 undo trust 8021p 并补绑 TP_VOICE_MARK 重标记 EF"]
    C2 -- "是" --> F2["核查 display acl 3001 网段与 UDP 16384-32767 端口"]
    C1 -- "是" --> C3{"TC_EF Dropped 计数是否大于 0?"}
    C3 -- "是" --> F3["调高 queue ef bandwidth pct 或拦截伪造 DSCP EF 流量"]
    C3 -- "否" --> F4["排查 R1 入向是否误 CAR 语音及 R2 trust dscp 映射"]
```

### 考证与面试自测

1. **IPv4 `ToS` 为 `0xB8` 与 `0x68`（`ECN=00`）分别对应哪个 DSCP？**
   转十进制右移 2 位（除以 4）：`0xB8 = 184 → 46`（**`DSCP EF`**，语音 RTP）；`0x68 = 104 → 26`（**`DSCP AF31`**，核心业务）。
2. **srTCM（RFC 2697）与 trTCM（RFC 2698）核心区别是什么？**
   srTCM 仅 **1 个速率 `CIR`**（C 桶溢出至 E 桶），侧重评估**突发尺寸**；trTCM 具备 **`CIR`/`PIR` 2 个速率**（先判 P 桶再判 C 桶），侧重限制**峰值速率**。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIP/02-园区高可用与QoS.md` | —（保留对照） | 综合主文档 | QoS 模型、DSCP 映射与 MQC 架构对齐本专题 |
| `HCIP/lessons/qos-*.md` | `archive/HCIP/lessons/qos-*.md` | 短卡片集合 | 信任边界标记、`ToS=DSCP<<2` 与调度矩阵已融合归档 |
| `HCIP/lessons/car-*.md` | `archive/HCIP/lessons/car-*.md` | 短卡片集合 | CAR vs GTS 与 srTCM/trTCM 令牌桶已融合归档 |
| `HCIP/lessons/wred-*.md` | `archive/HCIP/lessons/wred-*.md` | 短卡片集合 | WRED 门限与消除 TCP 全局同步已融合归档 |

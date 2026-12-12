---
id: hcie-troubleshooting-and-cutover
title: 复杂网络分层排错方法论与割接工程回退闭环深度解析
track: hcie
type: topic
status: stable
rfc:
  - RFC 4443
  - RFC 1191
  - RFC 5880
tags:
  - hcie
  - troubleshooting
  - cutover
  - pmtud
  - mtu
  - mss
  - rollback
  - packet-flow
  - vrp
poster: cutover-tshoot
legacy_sources:
  - HCIE/03-故障排错与割接.md
  - HCIE/lessons/cutover-*.md
  - HCIE/lessons/tshoot-*.md
  - HCIE/lessons/blackhole-*.md
---

# 复杂网络分层排错方法论与割接工程回退闭环深度解析

> 核心结论：割接后最具迷惑性的“假通”故障是 **PMTUD 黑洞**——默认小包 `ping`（84B）与 TCP 三次握手正常，但满载 TLS/HTTP 大包卡死。根因是隧道将有效 MTU 收缩至 `1460B`，而收紧后的防火墙误拒 **ICMP `Type=3 Code=4`（`Fragmentation Needed`）**（IPv6 为 **ICMPv6 `Type=2 Code=0`**）。工程侧须配合 **MQC 流统定界 + `tcp adjust-mss 1380` + 断联自动回退** 形成闭环。

::: tip 平台版本说明
`tcp adjust-mss`、MQC 流统与 `ping -f -s` 在 **VRP 5 / VRP 8** 语法一致；但**远程防失联回退机制不同**：**VRP 8** 原生支持无重启事务级 **`commit trial <seconds>`** 与 **`rollback configuration to commit-id`**；**VRP 5** 须依靠 **`save` + `startup saved-configuration` + `schedule reboot in 30`** 兜底。
:::

## 1. 协议定位与参考拓扑

| 设备角色 | 地址 / 接口 | 关键 MTU / 策略参数 | 割接后状态 |
| :--- | :--- | :--- | :--- |
| PC1（客户端） | `10.1.0.10/24` | MTU `1500` · `MSS=1460` · `DF=1` | 小包通，1500B TLS 大包重传 |
| R1（隧道起点） | `Tunnel1` | 有效 MTU `1500 → 1460` | 丢弃 1500B 并回发 ICMP `T3C4` |
| FW（防火墙） | 回程 / 旁挂口 | 收紧策略误全拒 ICMP | 静默丢弃 `T3C4` 形成黑洞 |
| SRV（服务器） | `10.2.0.100:443` | HTTPS 监听 `443` | 完成握手后收不到满载帧 |

### 分层排错方法论与割接 5 阶段 SOP

| 排错方法论 | 思路 | 最佳适用场景 |
| :--- | :--- | :--- |
| **自下而上法** | 物理光功率/CRC → L2 → L3 → 策略 → 应用 | 新链路割接、端口闪断 |
| **自上而下法** | 应用/TLS 抓包 → TCP/MSS → L3 → 接口 | 小包通但单业务慢或卡死 |
| **分段二分法** | 选路径中点分段 `ping` / **MQC 流统**砍半定位 | 跨多跳广域网丢包（**HCIE 首选**） |
| **对比法** | 对比同模板正常业务或割接前基线快照 `diff` | 变更后突发异常 |

| 割接阶段 | 核心目标 | 关键华为 VRP 动作 / 红线 |
| :---: | :--- | :--- |
| **1. 调研基线** | 留存现状全量快照 | `display diagnostic-information` + 路由/邻居/BFD/告警 |
| **2. 方案评审** | 评审变更与**反向回退脚本** | 明确回退触发点，无回退预案不放行 |
| **3. 窗口变更** | 执行变更并防远程失联 | VRP 8 `commit trial 300`；VRP 5 `schedule reboot in 30` |
| **4. 验收比对** | 表项 `diff` + 大包/应用拨测 | 核对路由/邻居/BFD 与 **`ping -f -s`**（禁只测 84B） |
| **5. 守局闭环** | 撤回退定时器并归档 | 正式 `commit` / `undo schedule reboot` / `save` |

## 2. 报文数据流动与封装演变

单平面海报还原 PMTUD 黑洞从握手“假通”到恢复的 5 个步骤；切换 **故障拦截** 可直击 Step 4 中 FW 误拒全部 ICMP 导致 `Type=3 Code=4` 被静默丢弃。

<PacketFlowPoster protocol="cutover-tshoot" />

```mermaid
flowchart LR
    PC1["PC1 业务客户端 (MSS 1460)"]
    R1["R1 隧道起点 (MTU 1500->1460)"]
    FW["FW 安全策略防火墙"]
    SRV["SRV 应用服务器 (10.2.0.100:443)"]
    PC1 -- "1: ping 84B 与 TCP SYN (MSS=1460) 正常" --> SRV
    PC1 -- "2: 满载 TLS/HTTP (IP 1500B, DF=1)" --> R1
    R1 -. "3: 超 1460B 丢弃, 生成 ICMP T3C4" .-> FW
    FW -. "4: 策略核查 (故障态误拒全 ICMP)" .-> PC1
    PC1 == "5: 放行 T3C4 + adjust-mss 1380 恢复" ==> SRV
```

| 阶段 | 方向 | 关键报文特征 | 节点动作与结果 |
| :---: | :---: | :--- | :--- |
| 1 | `forward` | ICMP `84B` / SYN `60B`（`MSS=1460`） | 小于 `1460B` 隧道 MTU，握手成功（假通） |
| 2 | `forward` | IPv4 `TotalLen=1500B`, `DF=1`（`0x4000`） | PC1 按 PMTUD 默认 `DF=1` 发送满载大包 |
| 3 | `return` | ICMP `Type=3 Code=4`, `NH-MTU=1460` | R1 隧道口超限丢弃并生成需要分片差错 |
| 4 | `return` | IP `Proto=1`（ICMP `T3C4`） | 正常放行；**故障态 FW 全拒 ICMP 形成黑洞** |
| 5 | `forward` | TCP 钳位 **`MSS=1380`**（IP `1420B`） | 放行 T3C4 + `tcp adjust-mss 1380`，HTTPS 恢复 |

## 3. 关键报文逐字段解析

### 3.1 PMTUD 黑洞核心字段（Step 1–4）

> 线速摘要：`IPv4(TotalLen=1500, Flags=0x4000 DF=1) → DROP @ R1(1460) → ICMPv4(Type=3, Code=4, Next-Hop MTU=1460)`

| 协议 | 字段名 | 长度 | 值 / 修复值 | HEX | 工程含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| IPv4 | `Total Length` | 2B | `1500B` → `1420B` | `05 DC`→`05 8C` | `ping -f -s 1472` = `1472+8+20=1500B` |
| IPv4 | **`Flags/FragOff`** | 2B | **`0x4000`（`DF=1`）** | `40 00` | 禁止沿途分片，超 MTU 必须丢弃并回差错 |
| TCP | **`Opt 2 (MSS)`** | 4B | `1460B` → **`1380B`** | `02 04 05 B4`→`05 64` | 仅 SYN/SYN-ACK 携带；留 40B 给 TCP 选项 |
| ICMPv4 | **`Type / Code`** | 2B | **`3 / 4`**（RFC 1191） | `03 04` | Fragmentation Needed and DF Set |
| ICMPv4 | `Next-Hop MTU` | 2B | **`1460B`** | `05 B4` | 通知源端动态下调路径 MTU 缓存 |
| ICMPv6 | `Type / Code` | 2B | **`2 / 0`**（RFC 4443） | `02 00` | Packet Too Big（IPv6 中间禁分片，最小 `1280B`） |

### 3.2 典型封装开销与推荐 TCP MSS 速查表

> 基准：以太网 `MTU=1500B`、标准 IPv4+TCP 头 `40B`（内层为 IPv6 时 MSS 需再减 `20B`）。

| 封装类型 | 典型开销 | 有效 MTU（B） | 推荐 MSS（B） |
| :--- | :--- | :---: | :---: |
| **纯以太网** | `0B` | `1500` | `1460` |
| **PPPoE** | `+8B` | `1492` | `1452` |
| **GRE（IPv4）** | `+24B`（20 IP + 4 GRE） | `1476` | `1436` |
| **VXLAN（IPv4）** | `+50B`（14 Eth+20 IP+8 UDP+8 VXLAN） | `1450` | `1410` |
| **SRv6 `H.Encaps`（2-SID）** | `+80B`（40 IPv6 + 40 SRH） | `1420` | `1380` |
| **IPsec ESP 隧道模式** | 估算 **`+60–80B`**（含填充/NAT-T 浮动） | 约 `1400–1420` | **`1360`** |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 8（PMTUD 修复 + 流统 + commit trial）]
# 进入系统视图并定义 ICMP Type 3 Code 4 服务集
system-view
# 创建 PMTUD 专用服务对象
ip service-set icmp-frag-needed type object
 # 匹配 ICMP 需要分片差错（Type=3 Code=4）
 service 0 protocol icmp icmp-type 3 4
# 在安全策略中精准放行（请置于全局 deny-icmp 之前）
security-policy
 # 创建放行规则 permit-pmtud-icmp
 rule name permit-pmtud-icmp
  # 引用自定义服务集
  service icmp-frag-needed
  # 动作为允许转发
  action permit
# 在 R1 隧道口钳位 TCP MSS 兜底防黑洞
interface Tunnel1
 # 改写 SYN/SYN-ACK 中 MSS 为 1380 字节
 tcp adjust-mss 1380
# 配置 MQC 流量统计定界丢包设备
acl number 3001
 # 匹配客户端至服务器 443 的正向 TCP 流
 rule 5 permit tcp source 10.1.0.10 0 destination 10.2.0.100 0 destination-port eq 443
 # 匹配反向回包流
 rule 10 permit tcp source 10.2.0.100 0 source-port eq 443 destination 10.1.0.10 0
# 创建流分类并引用 ACL 3001
traffic classifier c-pmtud operator and
 # 匹配规则 3001
 if-match acl 3001
# 创建仅统计不改转发的流行为
traffic behavior b-stat
 # 使能硬件报文统计计数
 statistic enable
# 绑定流分类与流行为
traffic policy p-tshoot
 # 关联 c-pmtud 与 b-stat
 classifier c-pmtud behavior b-stat
# 在接口挂载入向流统（出接口同步挂 outbound 比对差值）
interface GigabitEthernet1/0/1
 # 应用流策略统计真实收包数
 traffic-policy p-tshoot inbound
# 启动 300 秒试运行提交（断联或超时自动无重启回滚）
commit trial 300
# 大包验收通过后执行正式 commit 确认固化
commit
```

```text [VRP 5（MSS 调整 + 定时重启回退）]
# 割接前将健康配置另存为回退基线（用户视图）
save pre-cutover.cfg
# 锁定下次启动加载健康基线文件
startup saved-configuration pre-cutover.cfg
# 设置 30 分钟定时重启作为断联回退兜底
schedule reboot in 30
# 进入系统视图调整隧道口 MSS
system-view
# 进入隧道出接口
interface Tunnel0/0/1
 # 钳位 TCP MSS 至 1380 字节
 tcp adjust-mss 1380
# 退出至用户视图（验收通过后务必撤销定时重启！）
quit
# 取消 30 分钟自动重启任务
undo schedule reboot
# 将新配置永久保存至启动文件
save
```

```text [基线采集、验证与紧急回退]
# 割接前收集全量诊断信息基线
display diagnostic-information
# 核对路由统计、邻居与 RFC 5880 BFD 状态
display ip routing-table statistics
# 检查 BGP 对等体 Established 状态
display bgp peer
# 检查 OSPF 邻居简要状态
display ospf peer brief
# 检查 BFD 毫秒级检测会话
display bfd session all
# 不分片 1500B（1472+28）探测 MTU 收缩
ping -f -s 1472 10.2.0.100
# 不分片 1460B（1432+28）验证修复边界
ping -f -s 1432 10.2.0.100
# 读取 MQC 流统命中计数定界丢包点
display traffic policy statistics interface GigabitEthernet1/0/1 inbound
# VRP 8 查看提交记录并按 commit-id 回退
display configuration commit list
# VRP 8 回滚至割接前健康提交点（示例编号）
rollback configuration to commit-id 1000000042
# VRP 5 核实定时重启是否已撤销
display schedule reboot
```

:::

```text [预期正常回显摘要（示例）]
# ping -f -s 1432 10.2.0.100：bytes=1432 Sequence=1 ttl=61 time=4 ms (0.00% packet loss)
# display traffic policy statistics：Passed Packets: 120, Dropped Packets: 0
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 平面 | 根因 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| `ping` 通、握手通，HTTPS 卡死 | L3/L4 | 隧道 MTU 收缩且 **FW 误拒 ICMP `T3C4`** | `ping -f -s 1472 10.2.0.100` | 放行 T3C4 并配 `tcp adjust-mss 1380` |
| 单向可通、FW 报首包丢弃 | 状态墙 | 割接导致来回**路径非对称**跨不同防火墙 | `display firewall session table` | 调优选路恢复对称或部署 HRP |
| 切换瞬间业务闪断 1–3 秒 | 控制面 | 依赖默认 Hold Timer，未联动 **BFD** | `display bfd session all` | 关键链路部署 BFD 联动路由 |
| 割接 30 分钟后意外回退 | 运维 | VRP 5 遗漏 `undo schedule reboot` | `display schedule reboot` | 将撤重启与 `save` 设为强制签核项 |
| 流统入包正常、出包为 0 | 转发面 | 黑洞路由 `NULL0`、ACL 或严格 uRPF 丢弃 | `display ip routing-table <dst>` | 核查 FIB 下一跳、uRPF 与策略 |

```mermaid
flowchart TD
    S["割接后 ping 通但大包 HTTPS 加载失败"] --> C1{"ping -f -s 1472 (不分片 1500B) 是否超时?"}
    C1 -- "通过" --> F1["排除 PMTUD, 排查 TLS 证书、端口或 DNS"]
    C1 -- "超时" --> C2{"二分下调 -s (1432/1372) 是否出现明确阈值?"}
    C2 -- "否" --> F2["MQC 流统排查 CRC 错包、拥塞或非对称路径"]
    C2 -- "是" --> C3{"FW 策略或抓包是否丢弃 ICMP T3C4 (IPv6 T2C0)?"}
    C3 -- "是" --> F3["精准放行 ICMP T3C4 并置于全局 deny 之前"]
    C3 -- "否" --> F4["核查沿途接口 MTU 与隧道封装开销"]
    F3 --> F5["隧道口同步部署 tcp adjust-mss 1380 并复测 HTTPS"]
    F4 --> F5
```

### 考证与面试自测

1. **已放行 ICMP `Type=3 Code=4`，为何仍建议配 `tcp adjust-mss`？**
   PMTUD 要求**全路径每一跳**均不拦截 ICMP 差错；跨越不可控第三方网络时，`tcp adjust-mss 1380` 可在握手期直接缩小 TCP 分段防黑洞（但对 UDP / QUIC 仍须放行 ICMP T3C4 / T2C0）。
2. **`commit trial 300` 相比 `schedule reboot in 30` 有何优势？**
   前者为纯软件数据库事务回滚，到期未确认仅撤销增量配置，**零重启、不影响存量业务与日志**；后者整机冷重启会造成数分钟业务中断。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIE/03-故障排错与割接.md` | —（原主文档保留对照） | 排错与割接主文档 | 方法论、5 阶段 SOP 与回退闭环对齐本专题 |
| `HCIE/lessons/cutover-*.md` | `archive/HCIE/lessons/cutover-*.md` | 短卡片集合 | `commit trial` 与定时重启已融合归档 |
| `HCIE/lessons/tshoot-*.md` | `archive/HCIE/lessons/tshoot-*.md` | 短卡片集合 | MQC 流统与二分法排错已融合归档 |
| `HCIE/lessons/blackhole-*.md` | `archive/HCIE/lessons/blackhole-*.md` | 短卡片集合 | PMTUD 黑洞与 MSS 速查已融合归档 |

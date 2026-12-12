---
id: hcia-tcpip-fundamentals
title: TCP/IP 基础转发、ARP 解析与 TCP 三次握手深度解析
track: hcia
type: topic
status: stable
rfc:
  - RFC 826
  - RFC 791
  - RFC 9293
tags:
  - hcia
  - tcp
  - udp
  - arp
  - ipv4
  - icmp
  - packet-flow
  - vrp
poster: tcpip-arp
legacy_sources:
  - HCIA/lessons/arp-*.md
  - HCIA/lessons/icmp-*.md
  - HCIA/lessons/ipv4-*.md
  - HCIA/lessons/subnet-*.md
  - HCIA/lessons/tcp-*.md
  - HCIA/lessons/udp-*.md
---

# TCP/IP 基础转发、ARP 解析与 TCP 三次握手深度解析

> 核心结论：跨网段 HTTPS 访问依赖“**分层封装 → ARP 查网关 MAC → IPv4 逐跳路由 → TCP 三次握手**”。终端先经 **ARP（`0x0806`）** 广播获取**默认网关 MAC**（而非服务器 MAC）；**IPv4（`0x0800`）** 保持源/目的 IP 不变、逐跳换 MAC 且 **TTL 减 1**；**TCP（Proto `6`）** 借 **`SYN (0x02)` → `SYN+ACK (0x12)` → `ACK (0x10)`** 同步序列号与 MSS，建立可靠全双工通道。

## 1. 协议定位与参考拓扑

| OSI 七层 | TCP/IP 五层 | 封装单元 (PDU) | 典型协议与标识 | 寻址依据 |
| :--- | :--- | :--- | :--- | :--- |
| 应用 / 表示 / 会话 | **应用层 (L5)** | `Data`（报文） | HTTPS、DNS、DHCP、SSH | 域名 / URI |
| 传输层 | **传输层 (L4)** | `Segment` / `Datagram` | TCP（`6`）、UDP（`17`） | 16-bit 端口 |
| 网络层 | **网络层 (L3)** | `Packet`（数据包） | IPv4（`0x0800`）、ICMP（`1`）、ARP（`0x0806`） | 32-bit IP |
| 数据链路层 | **数据链路层 (L2)** | `Frame`（数据帧） | Ethernet II、802.1Q、PPP | 48-bit MAC |
| 物理层 | **物理层 (L1)** | `Bit`（比特流） | 电信号 / 光脉冲 | 物理接口 |

| 拓扑节点 | 接口连接 | IP / MAC / 端口 | 职责说明 |
| :--- | :--- | :--- | :--- |
| **PC1 客户端** | 接 SW1 `GE0/0/1` | `10.1.10.10/24` · `5489-98A1-0010` · `:54321` | 广播 ARP 查网关并向 `:443` 发起 TCP 握手 |
| **SW1 接入交换机** | `GE0/0/1` ↔ PC1；`GE0/0/24` ↔ R1 | VLAN 10 纯二层 | 泛洪 ARP Request，学习 MAC 后单播转发 |
| **R1 默认网关** | `GE0/0/0` ↔ SW1；`GE0/0/1` ↔ SRV | `10.1.10.1` (`4C1F-CC10-0001`) / `10.1.20.1` | 应答网关 ARP，路由转发、换 MAC、TTL 减 1 |
| **SRV 服务器** | 接 R1 `GE0/0/1` | `10.1.20.100/24` · `5489-98B2-0100` · `:443` | 监听 `443` 建连；故障态回 `RST+ACK (0x14)` |

## 2. 报文数据流动与封装演变

下方视图演示 **ARP Request → ARP Reply → TCP SYN → TCP SYN+ACK → TCP ACK** 五步；切换 **故障拦截** 可模拟服务端 `443` 未监听或防火墙显式拒绝返回 **`RST+ACK (0x14)`**。

<PacketFlowPoster protocol="tcpip-arp" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 客户端 (10.1.10.10:54321)"
    participant SW1 as "SW1 接入交换机 (VLAN 10)"
    participant R1 as "R1 默认网关 (.10.1 / .20.1)"
    participant SRV as "SRV 服务器 (10.1.20.100:443)"

    PC1->>SW1: "1. ARP Request 广播 (0x0806, Op=1, 查 10.1.10.1)"
    SW1->>R1: "VLAN 10 泛洪并学习 PC1 MAC"
    R1-->>PC1: "2. ARP Reply 单播 (Op=2, Is-at 4C1F-CC10-0001)"
    PC1->>R1: "3. TCP SYN (0x02, Seq=1000, :443, MSS=1460, TTL=64)"
    R1->>SRV: "TTL 64->63 (故障态: 回 RST+ACK 0x14)"
    SRV-->>PC1: "4. TCP SYN+ACK (0x12, Seq=3000, Ack=1001)"
    PC1->>SRV: "5. TCP ACK (0x10, Seq=1001, Ack=3001) -> ESTABLISHED"
```

| 阶段 | 方向 | 触发状态 | 节点关键动作 | 出站封装关键字段 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `PC1 → R1` | 无网关 ARP 缓存 | 28B ARP Request（Target MAC 全 0），SW1 泛洪 | `DMAC=全 F` · `0x0806` · `Op=0x0001` |
| 2 | `R1 → PC1` | 命中 `10.1.10.1` | R1 先学 PC1 映射，单播回复 `GE0/0/0` MAC | `DMAC=PC1` · `Op=0x0002` · `4C1F-CC10-0001` |
| 3 | `PC1 → SRV` | `SYN_SENT` | IPv4(20B)+TCP(24B)；R1 换 MAC、`TTL 64→63` | `54321→443` · **`0x02`** · `Seq=1000` · `MSS=1460` |
| 4 | `SRV → PC1` | `SYN_RCVD` | 分配半连接队列，确认 `ISN+1` 并带自身 `ISN` | `443→54321` · **`0x12`** · `Seq=3000` · `Ack=1001` |
| 5 | `PC1 → SRV` | `ESTABLISHED` | 确认服务端 `ISN+1`（纯 ACK 不消耗序号） | `54321→443` · **`0x10`** · `Seq=1001` · `Ack=3001` |

- **免费 ARP**：Sender/Target IP 均为本机的广播请求，用于 **IP 冲突检测** 及 VRRP/双机切换后刷新下游 MAC/ARP 缓存。
- **代理 ARP（`arp-proxy enable`）**：主机漏配网关直接广播查异网段 IP 时，路由可达的路由器用**自身 MAC** 代为应答转发。
- **TCP 四次挥手与 `TIME_WAIT`**：主动方 `FIN` → 被动方 `ACK`（`CLOSE_WAIT`）→ 被动方 `FIN`（`LAST_ACK`）→ 主动方回末次 `ACK` 后等待 **`2MSL`**（`TIME_WAIT`），防末包丢失并消除网络滞留旧报文。

## 3. 关键报文逐字段解析

> 线速帧摘要（Step 3 过 R1 后）：`IPv4(45 00 00 2C, DF=1, TTL=63, Proto=6, 10.1.10.10 → 10.1.20.100) | TCP(54321 → 443, Seq=1000, Ack=0, Len=24B, Flags=0x02, Win=64240, MSS=1460)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| ARP (28B) | `HTYPE / PTYPE` | 4B | `1` / `0x0800` | `00 01 08 00` | 以太网 MAC 与 IPv4 协议类型 |
| ARP (28B) | `HLEN/PLEN/Op` | 4B | `6 / 4 / 1` | `06 04 00 01` | `0x0001` 请求，`0x0002` 单播应答 |
| ARP (28B) | `Sender/Target` | 20B | PC1→全 0 + `.10.1` | `5489... / 0000... 0A010A01` | 末尾补 18B `0x00` 满足 64B 最小帧长 |
| IPv4 (20B) | `Ver/IHL/ToS` | 2B | IPv4 · 20B · `0` | `45 00` | `0x5×4=20B`（含选项最大 60B） |
| IPv4 (20B) | `Total Length` | 2B | `44 B`（ACK 为 `40 B`） | `00 2C` / `00 28` | IPv4 20B + TCP 24B（含 4B MSS） |
| IPv4 (20B) | `ID/Flags/Off` | 4B | `0x1A2B · DF=1 · 0` | `1A 2B 40 00` | `DF=1` 禁止中间分片，配合 PMTUD |
| IPv4 (20B) | `TTL / Proto` | 2B | `63` / `6`（TCP） | `3F 06` | `01`=ICMP、`06`=TCP、`11`=UDP、`59`=OSPF |
| IPv4 (20B) | `Src / Dst IP` | 8B | `.10.10 → .20.100` | `0A 01 0A 0A 0A 01 14 64` | 无 NAT 时跨路由全程不变 |
| TCP (20B) | `Src / Dst Port` | 4B | `54321 → 443` | `D4 31 01 BB` | 与源/目的 IP、协议号构成**五元组** |
| TCP (20B) | `Seq / Ack` | 8B | `1000` / `0` | `00 00 03 E8 00 00 00 00` | 字节流按序重组；`3000 = 0x00000BB8` |
| TCP (20B) | `Off / Flags` | 2B | `0x60` / **`0x02`** | **`60 02`**（故障 **`50 14`**） | `URG(32) ACK(16) PSH(8) RST(4) SYN(2) FIN(1)` |
| TCP (20B) | `Win / Opt MSS` | 2B+4B | `64240` / `1460` | `FA F0` / `02 04 05 B4` | `MSS = MTU(1500) − 20 − 20 = 1460B` |

### 3.1 子网掩码 VLSM 速查表

| CIDR | 点分十进制掩码 | 反掩码 | 总 IP | 可用主机 | 典型场景 |
| :---: | :--- | :--- | :---: | :---: | :--- |
| `/24` | `255.255.255.0` | `0.0.0.255` | 256 | 254 | 标准办公 / 接入 VLAN |
| `/25` | `255.255.255.128` | `0.0.0.127` | 128 | 126 | 中型楼层 / AP 分区 |
| `/26` | `255.255.255.192` | `0.0.0.63` | 64 | 62 | 小部门 / DMZ 分组 |
| `/27` | `255.255.255.224` | `0.0.0.31` | 32 | 30 | 带外管理 / 小分支 |
| `/28` | `255.255.255.240` | `0.0.0.15` | 16 | 14 | 出口公网小段 / HA |
| `/29` | `255.255.255.248` | `0.0.0.7` | 8 | 6 | VRRP 多网关互联 |
| `/30` | `255.255.255.252` | `0.0.0.3` | 4 | 2 | 路由器点对点三层互联 |
| `/32` | `255.255.255.255` | `0.0.0.0` | 1 | 1 | `LoopBack` / Router-ID |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（R1 网关 ARP / 代理 ARP / ICMP 与 TCP 调优 · AR）]
# 进入系统视图
system-view
# 修改设备主机名为 R1
sysname R1
# 绑定服务器静态 ARP 防 ARP 欺骗
arp static 10.1.20.100 5489-98b2-0100
# 关闭接收 ICMP 重定向防路由篡改
undo icmp redirect receive
# 开启 ICMP 回显快速应答
icmp-reply fast
# 启用本机 ICMP 报文速率限制
icmp rate-limit enable
# 设设备 TCP SYN 超时为 75 秒
tcp timer syn-timeout 75
# 进入客户端网关接口视图
interface GigabitEthernet0/0/0
 # 配置接口描述
 description To-SW1-Client-LAN
 # 配置客户端网段网关 IP
 ip address 10.1.10.1 255.255.255.0
 # 将动态 ARP 老化时间设为 600 秒（默认 1200 秒）
 arp expire-time 600
 # 按需开启路由式代理 ARP
 arp-proxy enable
 # 开启周期发送免费 ARP 刷新下游缓存
 arp gratuitous-arp send enable
 # 设置免费 ARP 发送周期为 30 秒
 arp gratuitous-arp send interval 30
# 退出 GE0/0/0 视图
quit
# 进入服务器网关接口视图
interface GigabitEthernet0/0/1
 # 配置接口描述
 description To-SRV-DMZ
 # 配置服务器网段网关 IP
 ip address 10.1.20.1 255.255.255.0
 # 设置标准以太网 MTU 为 1500 字节
 mtu 1500
 # 钳制转发 TCP SYN 的 MSS 为 1460 字节
 tcp adjust-mss 1460
# 退出 GE0/0/1 视图
quit
```

```text [VRP 8（R1 网关 ARP / 代理 ARP / TCP 调优 · NE/CE）]
# 进入系统视图
system-view
# 修改设备主机名为 R1
sysname R1
# 绑定服务器静态 ARP 映射
arp static 10.1.20.100 5489-98b2-0100
# 关闭接收 ICMP 重定向报文
undo icmp redirect receive
# 开启 ICMP 快速回复
icmp-reply fast
# 进入客户端网关三层接口（VRP 8 命名）
interface GE0/1/0
 # 切换为三层路由模式
 undo portswitch
 # 配置客户端网关地址
 ip address 10.1.10.1 255.255.255.0
 # 设动态 ARP 老化时间为 600 秒
 arp expire-time 600
 # 按需开启路由式代理 ARP
 arp-proxy enable
# 退出 GE0/1/0 视图
quit
# 进入服务器网关三层接口
interface GE0/1/1
 # 切换为三层路由模式
 undo portswitch
 # 配置服务器网关地址
 ip address 10.1.20.1 255.255.255.0
 # 钳制转发 TCP SYN 的 MSS
 tcp adjust-mss 1460
# 退出 GE0/1/1 视图
quit
# 提交候选配置使其在 VRP 8 生效
commit
```

```text [验证与排障命令]
# 查看全量动态与静态 ARP 缓存表
display arp all
# 按接口查询 ARP 解析表项
display arp interface GigabitEthernet0/0/0
# 查看 ARP 收发与丢弃统计
display arp statistics all
# 查看接口 IP、MTU 与代理 ARP 状态
display ip interface GigabitEthernet0/0/0
# 查看 ICMP 各类型报文统计
display icmp statistics
# 查看设备活跃 TCP 会话与状态
display tcp status
# 查看 TCP 重传与 RST 复位计数
display tcp statistics
# 实时抓包核对 ARP 与 TCP Flags（用户视图）
capture-packet interface GigabitEthernet0/0/1 destination terminal packet-num 10
# 清除指定异常动态 ARP 表项（谨慎执行）
reset arp dynamic ip 10.1.10.10
```

:::

```text [预期正常回显摘要（示例）]
# display arp all：10.1.10.10  5489-98a1-0010  10  D-0  GE0/0/0  |  10.1.20.100  5489-98b2-0100  --  S--  GE0/0/1
# display tcp status：Local 10.1.10.1:22  Foreign 10.1.10.10:53120  State ESTABLISHED
# capture-packet：TCP 10.1.10.10:54321 > 10.1.20.100:443 [SYN] Seq=1000 | 故障态 [RST, ACK] (0x14)
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| `ping` 通但访问 `443` 报 `Connection refused` | Step 3 SYN | `SYN (0x02)` 后立即收到 `RST+ACK (0x14)` | `capture-packet` | 启动服务端 `443` 监听，放通防火墙 reject 策略 |
| 访问 `443` 超时无响应 | Step 3 SYN | `SYN` 连续重传，无 `SYN+ACK` 也无 `RST` | `capture-packet` / `display acl all` | 排查中间防火墙静默 `drop` 或回程路由缺失 |
| 同网段不通，`display arp` 为 `Incomplete` | Step 1 ARP | 持续发 ARP Request，无 Reply 返回 | `display arp statistics all` | 核查 VLAN 划分、物理链路与对端 IP 配置 |
| 小包通、SSH 正常，大网页/下载卡死 | Step 3 MSS | `DF=1` 大包超路径 MTU 被静默丢弃 | `ping -f -l 1472 10.1.20.100` | 调低出接口 `tcp adjust-mss`（如 `1360`）并放行 `ICMP 3/4` |
| 同网段间歇断连，网关 MAC 跳变 | Step 2 ARP | 存在 ARP 仿冒欺骗或 IP 冲突 | `display arp all` | 服务器配 `arp static`，接入配 DHCP Snooping + DAI |

```mermaid
flowchart TD
    S["PC1 无法访问 SRV (10.1.20.100:443)"] --> C1{"能 ping 通网关 10.1.10.1?"}
    C1 -- "否" --> F1["查 ARP 是否学到 4C1F-CC10-0001 及 SW1 VLAN"]
    C1 -- "是" --> C2{"能 ping 通 10.1.20.100?"}
    C2 -- "否" --> F2["查 R1 路由、SRV ARP 与主机禁 Ping 策略"]
    C2 -- "是" --> C3{"抓包收到 TCP RST+ACK (0x14)?"}
    C3 -- "是" --> F3["三层可达; 启动 443 服务或解除 reject 规则"]
    C3 -- "否" --> C4{"仅见 SYN 重传无任何回复?"}
    C4 -- "是" --> F4["排查 ACL / 防火墙 drop 或回程单通"]
    C4 -- "否" --> F5["用 DF 大包排查 MTU/MSS 黑洞或 TLS 故障"]
```

### 考证与面试自测

1. **TCP 为何必须“三次握手”而非“两次”？**
   实现**双向同步初始序列号（ISN）**并过滤滞留网络的失效旧 `SYN`，防止服务端为过时请求误分配资源造成半连接/内存耗尽。
2. **跨网段访问 `10.1.20.100` 时，PC1 的 ARP 表会出现它的 MAC 吗？**
   正常**不会**，仅记录网关 `10.1.10.1` 的 MAC；仅当主机漏配网关/掩码过大且 R1 开启 Proxy ARP 时才会映射到网关 MAC。
3. **收到 `RST+ACK (0x14)` 与 `SYN` 超时无响应有何区别？**
   `RST+ACK` 表明**往返三层可达**，通常是端口未监听或策略显式拒绝；超时无响应多为防火墙静默 `drop`、主机离线或回程中断。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/arp-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | ARP 28B 解析、免费/代理 ARP 与静态绑定已融入 |
| `HCIA/lessons/icmp-*.md`, `ipv4-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | IPv4 20B HEX 解析、DF/TTL 与 ICMP 加固已融入 |
| `HCIA/lessons/subnet-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | CIDR / 点分掩码 / 反掩码速查表已整合入第 3.1 节 |
| `HCIA/lessons/tcp-*.md`, `udp-*.md` | `archive/HCIA/lessons/...` | 短卡片集合 | TCP 20B 首部、Flags、三次握手/四次挥手已融入 |

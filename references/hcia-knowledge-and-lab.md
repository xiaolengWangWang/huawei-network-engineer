# 华为 HCIA-Datacom 核心知识体系与综合实操实验

> 适用对象：华为数通（Datacom）入门备考、eNSP / EVE-NG 实操演练与企业网基础运维参考
>
## 学习路线

按「同网段交换 → 跨网段路由 → 动态学习路由 → 边界过滤与地址转换」学习。完成综合实验后，应能沿一条报文路径解释 ARP、VLAN 标签、下一跳、ACL 命中和 NAT 会话。

配套图片可从仓库下载。[综合实验拓扑](../assets/diagrams/hcia-topology.png) · [OSPF 邻居状态](../assets/diagrams/hcia-ospf-neighbors.png)

## 一、HCIA-Datacom 核心知识图谱

### 1. 数通基础与 VRP 命令行

* **数据封装与转发**：应用层 -> TCP/UDP（端口号）-> IP（源/目 IP）-> 以太网帧（源/目 MAC + FCS）。

* **逐跳转发**。同网段的 IPv4 主机通过 ARP 解析对端 MAC。访问跨网段目的地时，主机解析默认网关 MAC，路由器查表并在以太网出接口重新封装源和目的 MAC，同时递减 IPv4 TTL。没有地址转换时，原始报文的源和目的 IP 保持不变。

* **子网划分（VLSM）**。例如 `192.168.10.70/26` 的块大小为 64，网络地址是 `192.168.10.64`，广播地址是 `192.168.10.127`，主机地址范围是 `.65–.126`。普通广播子网的可用数为 `2^(32-n) - 2`。支持 RFC 3021 的点到点链路可用 `/31`，而 `/32` 表示单一地址。

* **VRP 视图与核心命令**：

  * 用户视图 `<Huawei>`：查看状态（`display`）、连通测试（`ping`/`tracert`）、保存配置（`save`）。

  * 系统视图 `[Huawei]`：`system-view` 进入，用于全局配置与进入接口/协议视图。

* **保存配置**。完成验证后，再用 `save` 持久化运行配置。候选配置模式还需按设备版本执行相应的提交操作。

### 2. 以太网交换（VLAN、STP、Eth-Trunk）

* **MAC 地址学习**：交换机基于**源 MAC** 学习表项，基于**目的 MAC** 查表转发；未知单播、广播、组播在同 VLAN 内泛洪。

* **VLAN 端口收发规则（必考）**：

  * **Access 端口**：仅属于 1 个 VLAN。收到无标签帧打上端口 PVID；发出帧时剥离标签。

  * **Trunk 端口**：允许多个 VLAN 透传。收到带标签帧检查是否在允许列表内；发出帧时仅当 VLAN ID 等于端口 PVID 且被放行时才剥离标签，其余保持带标签发出。

  * **Hybrid 端口**：华为交换机默认模式，可灵活配置多个 VLAN 以 `tagged` 或 `untagged` 方式发出。

* **STP / RSTP 防环机制**：

  1. 选举根桥（Root Bridge）：比较 **BID = 优先级（默认 32768）+ MAC 地址**，越小越优。

  2. 选举根端口（RP）与指定端口（DP）：依序比较 **根路径开销（RPC）-> 发送者 BID -> 发送者 PID -> 接收者 PID**，越小越优。

  3. 其余端口进入阻塞/丢弃状态（AP），消除二层广播风暴。

* **Eth-Trunk 链路聚合**：分手工负载分担与 **LACP 静态模式（`mode lacp-static`）**，将多条物理链路捆绑为一条逻辑链路以提升带宽与可靠性。

* **高频考坑**：配置 Trunk 后必须使用 `port trunk allow-pass vlan ...` 放行业务 VLAN，否则默认仅放行 VLAN 1。

### 3. 路由基础与单区域 OSPF

* **路由安装与转发**。对同一前缀，不同来源的候选路由通常按 Preference 选择，数值越小越优。常见默认值为直连 `0`、OSPF 内部 `10`、静态 `60`、OSPF 外部 `150`。同一协议先按自身规则选路径，满足平台条件的等价路径可以做 ECMP。转发时对已安装的前缀做最长匹配。例如 `10.1.2.0/24` 的静态路由和 `10.1.0.0/16` 的 OSPF 路由并存时，目的 `10.1.2.8` 命中 `/24`。

* **浮动静态路由**。对同一前缀给备份路由配置更大的 Preference。主路由从路由表撤销后，下一跳可达的备份路由才会接管。若远端故障后主下一跳仍可达，需要按平台选用 BFD、NQA 等探测联动。

* **单区域 OSPF 核心原理**：

  * **5 种报文**：Hello（发现/保活邻居）、DD（LSDB 摘要）、LSR（请求缺失 LSA）、LSU（携带完整 LSA 更新）、LSAck（确认）。

  * 收到对端 Hello 后进入 `Init`，在对端 Hello 中看到自己的 Router ID 后进入 `2-Way`。广播网两个 DROther 之间通常保持 `2-Way`。需要建立邻接的邻居继续同步 LSDB，最终进入 `Full`。NBMA 还存在 `Attempt` 状态。

```mermaid
flowchart TD
    Down -->|"收到对端 Hello"| Init
    Init -->|"对端 Hello 包含本端 Router ID"| TwoWay["2-Way"]
    TwoWay -->|"广播网两个 DROther"| Stay["保持 2-Way"]
    TwoWay -->|"需要建立邻接"| ExStart
    ExStart -->|"协商 DD 主从和序列号"| Exchange
    Exchange -->|"仍需请求 LSA"| Loading
    Exchange -->|"无需请求 LSA"| Full
    Loading -->|"请求列表清空"| Full
    Down -.->|"NBMA 主动轮询邻居"| Attempt
    Attempt -->|"收到对端 Hello"| Init
```

* **高频考坑**：OSPF 的 `network` 语句必须填写反掩码（通配符，例如 `0.0.0.255`）而非子网掩码；两端 Area ID、Hello/Dead 计时器、认证或 MTU 不匹配会导致邻居无法到达 `Full`。

### 4. 网络服务与安全（DHCP、ACL、NAT）

* **DHCP 四步交互**。客户端首次获取租约时经历 Discover、Offer、Request、ACK。服务器在其他网段时，需要网关上的 DHCP Relay。收到地址后核对掩码、默认网关、DNS 和租约。多个 VLAN 同时失败时，检查服务器或中继。只有一个 VLAN 失败时，先核对端口归属、Trunk 放行及对应地址池。

* **ACL 规则**：华为默认步长为 `5`，**自上而下逐条匹配，命中即停止**；基本 ACL（`2000-2999`）仅匹配源 IP，高级 ACL（`3000-3999`）支持匹配协议、源/目 IP 与端口号。

* **NAT 分类**：静态 NAT（一对一）、NAPT（地址池 + 端口复用）、**Easy-IP（复用出接口公网 IP，最常用）**、**NAT Server（端口映射发布内网服务）**。

* **ACL 的结果由调用功能解释**。接口过滤决定是否转发，NAT ACL 决定是否匹配地址转换，路由策略根据自己的节点和匹配条件处理路由。检查引用位置、入出方向、规则顺序和未命中行为。为两类流量分别做验证，并明确记录期望放行或阻断的结果。

### 5. 拓展模块（IPv6、WLAN、自动化）

* **IPv6**。NDP 使用 ICMPv6。NS/NA 用于邻居解析，RS/RA 用于发现路由器和前缀，DAD 用于检测重复地址。SLAAC 依赖 RA 的前缀信息，主机也从 RA 学习默认路由器。排错时依次核对链路本地地址、邻居表、全局地址和默认路由。

* **WLAN**：AC + Fit AP 架构，通过 CAPWAP 隧道（控制口 UDP 5246 / 数据口 UDP 5247）集中管理。

* **网络自动化**：理解 SDN 控制面与转发面分离，掌握使用 Python（Paramiko / Netmiko）批量巡检与下发配置的基本思路。

### 6. VRP 高频排错命令速查

| 排查层级 | 华为 VRP 诊断命令 | 重点观察字段 | 
| ----- | ----- | ----- | 
| 物理层 | `display interface brief` | `PHY` 与 `Protocol` 是否双 `up` | 
| 二层 VLAN | `display port vlan active` | 端口类型（Access/Trunk）与放行 VLAN 列表 | 
| 二层环路 | `display stp brief` | 端口角色（ROOT/DESI/ALTE）与转发状态 | 
| 三层 ARP/路由 | `display arp` / `display ip routing-table` | 网关 MAC 学习情况与目标网段下一跳 | 
| OSPF | `display ospf peer brief` / `display ospf error` | 邻居状态是否为 `Full`、有无错误报文 | 
| ACL / NAT | `display acl 3000` / `display nat session all` | 规则命中计数 `matches`、公私网映射会话 | 


## 二、循序渐进学习路线：从网络基础到进阶应用

本章将知识按学习难度重新组织。建议严格按阶段推进：先理解网络如何传输数据，再学习交换和路由，之后学习网络服务与安全，最后进入广域网、无线、运维自动化和综合排障。每一阶段都要完成“原理理解 → 命令操作 → 结果验证 → 故障复现 → 总结记录”，不要只背命令。

### 阶段 0：计算机网络与通信基础

**学习目标：** 能解释两台主机如何通信，区分 MAC、IP、端口和协议，理解数据从应用到网卡的封装过程。

#### 0.1 OSI 七层与 TCP/IP 模型

| OSI 层 | 主要职责 | 常见协议或技术 | 典型设备/功能 |
| --- | --- | --- | --- |
| 应用层 | 为应用程序提供网络服务 | HTTP、HTTPS、DNS、DHCP、FTP、SSH、SNMP | Web、DNS、DHCP 服务 |
| 表示层 | 数据编码、格式转换、加密 | TLS、ASN.1、JSON 等数据表示 | 加密与数据格式处理 |
| 会话层 | 管理通信会话 | RPC、会话管理机制 | 会话建立与维护 |
| 传输层 | 端到端传输、端口、可靠性 | TCP、UDP | 端口复用、可靠传输 |
| 网络层 | 逻辑寻址和跨网段转发 | IPv4、IPv6、ICMP、OSPF | 路由器、三层交换 |
| 数据链路层 | 成帧、MAC 寻址、链路访问 | Ethernet、VLAN、PPP、STP | 二层交换 |
| 物理层 | 比特传输和物理介质 | 双绞线、光纤、无线射频 | 网卡、光模块、线缆 |

TCP/IP 通常按应用层、传输层、网际层、网络接口层理解。OSI 与 TCP/IP 是帮助分析问题的分层模型，实际协议功能不一定严格一一对应。

#### 0.2 必须分清的四类地址

| 地址 | 所在层次 | 作用 | 示例 |
| --- | --- | --- | --- |
| MAC 地址 | 数据链路层 | 标识本地链路接口 | 00-1A-2B-3C-4D-5E |
| IPv4 / IPv6 地址 | 网络层 | 标识网络接口并支持路由 | 192.168.1.10 / 2001:db8::10 |
| TCP/UDP 端口 | 传输层 | 区分主机上的应用服务 | TCP 22、UDP 53 |
| 域名 | 应用层 | 便于人识别和访问网络服务 | example.com |

记忆重点：MAC 主要解决本地链路帧如何交付；IP 解决跨网络如何寻址；端口解决数据交给主机上的哪个应用；域名需要 DNS 等服务解析成 IP 地址。

#### 0.3 TCP、UDP 与常见服务端口

- TCP 面向连接，提供有序、可靠的字节流传输，具有确认、重传、流量控制和拥塞控制机制。
- UDP 提供无连接的数据报传输，不保证送达、顺序或去重；应用可以按需要自行实现可靠性。
- TCP 三次握手：SYN → SYN+ACK → ACK。连接释放通常由双方分别发送 FIN/ACK 完成；RST 表示复位，不等同于正常关闭。
- 排查应用连接时，必须同时检查目的 IP、传输层协议、目的端口和服务监听状态，不能只依赖 ping。

| 服务 | 常见端口 | 协议 | 用途 |
| --- | ---: | --- | --- |
| FTP | TCP 20/21 | TCP | 文件传输，主动/被动模式的数据连接不同 |
| SSH | TCP 22 | TCP | 加密远程管理 |
| Telnet | TCP 23 | TCP | 明文远程终端，不建议用于生产管理 |
| DNS | 53 | UDP/TCP | 域名解析，部分场景使用 TCP |
| DHCP | UDP 67/68 | UDP | 服务端 67、客户端 68 |
| HTTP / HTTPS | TCP 80/443 | TCP | Web 服务；HTTP/3 使用 QUIC/UDP |
| TFTP | UDP 69 | UDP | 简单文件传输 |
| NTP | UDP 123 | UDP | 网络时间同步 |
| SNMP | UDP 161/162 | UDP | 轮询管理 / Trap 或 Inform 通知 |
| Syslog | UDP 514 | UDP | 常见日志传输端口，实际也可使用 TCP/TLS |
| RADIUS | UDP 1812/1813 | UDP | 常见认证 / 计费端口 |
| CAPWAP | UDP 5246/5247 | UDP | 常见控制 / 数据通道端口 |

端口表是常见默认值，不代表所有部署都使用默认端口；生产环境以设备配置和服务实际监听情况为准。

#### 0.4 以太网帧、ARP、ICMP、MTU

- 以太网帧包含源 MAC、目的 MAC、类型/长度和 FCS 等字段。交换机通常基于源 MAC 学习表项，基于目的 MAC 查表转发。
- IPv4 主机访问同网段目标时，通过 ARP 获取目标 MAC；访问跨网段目标时，通常通过 ARP 获取默认网关 MAC。
- ARP 广播只在本地二层广播域内传播，普通路由不会将 ARP 广播转发到其他网段。
- IPv6 使用 NDP（基于 ICMPv6）完成邻居发现，不使用 IPv4 ARP。
- ICMP 支持差错报告和诊断。ping 使用 Echo Request/Reply；tracert 通过逐步改变 TTL/Hop Limit 探测路径。
- IPv4 报文经过三层转发时 TTL 至少减 1；未发生 NAT 等地址转换时，源/目的 IP 通常不变，但每一跳的二层帧头会重新封装。
- MTU 是链路可承载的最大三层报文大小。隧道、PPPoE 和 VPN 封装可能增加开销；小包正常而大包异常时，应检查 MTU、MSS 和必要 ICMP 差错报文是否被阻断。

**阶段练习：**
1. 画出同网段主机通信和跨网段主机通信的封装路径。
2. 用抓包工具观察 ARP Request/Reply、ICMP Echo 和 TCP 三次握手。
3. 解释为什么 ping 通不代表 TCP 业务端口一定可用。
4. 根据一条连接信息识别源/目的 IP、协议、端口和下一跳。

**阶段达标：** 不看资料，能够解释 MAC、IP、端口、ARP、默认网关、TTL、TCP/UDP 和 MTU 的作用。

### 阶段 1：IPv4 地址规划与二层交换

**学习目标：** 能独立规划小型网络地址，配置 VLAN、Access、Trunk，理解 MAC 学习和二层环路防护。

#### 1.1 IPv4 地址与子网划分

- 私有 IPv4 地址范围：10.0.0.0/8、172.16.0.0/12、192.168.0.0/16。
- 环回地址范围：127.0.0.0/8；链路本地地址范围：169.254.0.0/16。
- 主机位数量为 32 减去前缀长度。普通 IPv4 子网的传统可用主机数为 2 的主机位次方减 2；/31 点到点链路和 /32 主机路由属于特殊情况。
- 子网规划先确定业务规模，再分配网段、网关、DHCP 地址池、静态地址和预留地址。
- 不同 VLAN 的三层网段不能重叠；DHCP 动态范围不能与服务器、网关等静态地址冲突。

示例：192.168.10.70/26 的网络地址是 192.168.10.64，广播地址是 192.168.10.127，普通可用地址范围是 192.168.10.65–192.168.10.126。

#### 1.2 VLAN 与端口类型

- VLAN 将一个物理二层网络划分为多个逻辑广播域。
- Access 端口通常承载一个业务 VLAN；收到无标签帧时归入端口 PVID，发出帧时通常去除 VLAN 标签。
- Trunk 端口承载多个 VLAN；只有被允许通过的 VLAN 才能透传。华为常见配置使用 port trunk allow-pass vlan 放行业务 VLAN。
- Hybrid 端口可以分别指定 VLAN 帧以 tagged 或 untagged 方式发送，适合更灵活的接入场景。
- VLAN 解决二层隔离；不同 VLAN 之间通信需要三层转发，例如 VLANIF 网关或路由器子接口。

常见检查命令：

~~~text
display vlan
display port vlan
display port vlan active
display mac-address
display interface brief
~~~

#### 1.3 MAC 地址学习与二层转发

1. 交换机收到帧后，根据源 MAC 和入端口学习 MAC 表项。
2. 查询目的 MAC：已知单播按表项转发；未知单播通常在所属 VLAN 内泛洪。
3. 广播帧在所属 VLAN 的广播域内泛洪，不跨 VLAN 转发。
4. MAC 表项会动态老化；MAC 地址漂移可能与链路环路、双上联、虚拟化迁移或拓扑变化有关。

#### 1.4 STP / RSTP 与二层防环

- 二层冗余链路可以提高可靠性，但无环路控制时可能形成广播风暴和 MAC 地址漂移。
- STP 通过选举根桥、根端口和指定端口，阻塞冗余路径。
- 根桥比较桥 ID（优先级与 MAC 等组成信息），数值更优者当选；端口选举还会比较路径开销和桥/端口标识。
- RSTP 改进了收敛机制，但仍需正确规划根桥、边缘端口和链路角色。
- 接入终端的边缘端口应按设备和版本支持情况配置相应保护，避免将交换机互联端口误设为边缘端口。

检查命令：

~~~text
display stp brief
display stp
display mac-address
display interface counters errors
~~~

#### 1.5 Eth-Trunk / 链路聚合

- 将多条物理链路捆绑为一个逻辑链路，提供带宽叠加能力和链路冗余。
- 手工负载分担和 LACP 模式的协商机制不同；LACP 可以通过协议协商成员关系。
- 两端成员接口的速率、双工、VLAN、链路类型和聚合模式应满足设备要求。
- 负载分担通常基于流进行哈希，不保证单条 TCP 流获得所有成员链路的总带宽。

检查命令：

~~~text
display eth-trunk
display interface brief
display lacp statistics
~~~

**阶段实验：** 创建 VLAN 10/20，配置 Access 接口和 Trunk 上联；验证同 VLAN 通信、不同 VLAN 隔离；增加冗余链路观察 STP 状态；配置 Eth-Trunk 并验证成员状态。

**阶段达标：** 能说明 VLAN 标签如何经过 Access/Trunk，能定位 VLAN 未放行、MAC 未学习、STP 阻塞和 Eth-Trunk 成员异常。

### 阶段 2：三层转发、静态路由与 OSPF

**学习目标：** 理解主机如何选择网关，理解路由表和最长前缀匹配，能够完成静态路由及单区域 OSPF。

#### 2.1 VLANIF 与跨 VLAN 通信

- VLANIF 是与 VLAN 关联的三层逻辑接口，可作为该 VLAN 主机的默认网关。
- 主机发送跨网段报文时，目的 IP 仍是最终服务器 IP，但二层目的 MAC 是默认网关 MAC。
- 三层交换机查路由表并重新封装二层帧，将报文转发到目标 VLAN。
- VLANIF 状态可能受 VLAN 是否存在、是否有活动成员端口等条件影响，排查时不能只看 IP 配置。

#### 2.2 路由表与最长前缀匹配

- 路由优选与报文转发是两个不同步骤。
- 不同来源的候选路由先按路由 Preference 等规则比较；同一协议内部再按协议自身的度量规则选路。
- 转发时对已安装路由执行最长前缀匹配，前缀越长通常越精确。
- 默认路由用于没有更具体匹配路由时的兜底转发。
- 浮动静态路由可以作为备份，但必须确认主路由撤销条件、备份下一跳可达和远端故障检测机制。

检查命令：

~~~text
display ip routing-table
display ip routing-table 192.0.2.10
display arp
display ip interface brief
~~~

#### 2.3 OSPF 从邻居发现到路由安装

OSPF 是链路状态型 IGP。路由器通过 Hello 发现邻居，交换数据库摘要并同步 LSA，形成 LSDB，再运行 SPF 计算路由。

| 过程 | 主要作用 | 需要关注 |
| --- | --- | --- |
| Hello | 发现和维护邻居 | Area、计时器、认证、网络类型 |
| DD | 交换 LSDB 摘要 | 主从关系、序列号、MTU |
| LSR | 请求缺少的 LSA | 请求列表 |
| LSU | 发送 LSA 更新 | LSA 内容和序列 |
| LSAck | 确认收到的 LSA | 确认是否正常 |

常见邻居状态：Down、Init、2-Way、ExStart、Exchange、Loading、Full。广播网络中两个 DROther 通常保持 2-Way，不应将其直接判断为故障。

关键概念：
- Router ID 应唯一；Area ID 必须匹配。
- Area 0 是骨干区域，多区域设计应符合骨干区域连接要求。
- 广播网络会选举 DR/BDR；DR/BDR 选举与接口优先级和 Router ID 有关。
- OSPF Cost 用于 OSPF 路径计算；Preference 用于比较不同来源的路由，二者不能混淆。
- network 命令使用通配符反掩码，不是普通子网掩码。
- 邻居 Full 不代表业务一定可达，还需检查路由发布、路由安装、下一跳和回程路径。

排错顺序：

~~~text
display ospf peer brief
display ospf interface
display ospf lsdb
display ospf routing
display ip routing-table
display ospf error
~~~

**阶段实验：** 两台路由设备建立 OSPF Area 0；先配置正确参数验证 Full，再分别制造 Area、Hello/Dead、认证、MTU 和网络发布错误，观察状态及路由变化。

**阶段达标：** 能独立解释静态路由、默认路由、最长匹配、OSPF 五种报文、邻居状态和 DR/BDR 的作用。

### 阶段 3：网络服务、ACL 与 NAT

**学习目标：** 能配置或分析 DHCP、DNS、ACL、NAT，并理解服务可达性与路由可达性的区别。

#### 3.1 DHCP 与 DHCP Relay

- DHCP 首次分配地址通常经过 Discover、Offer、Request、ACK（DORA）。
- 客户端需要获取地址、掩码、默认网关、DNS 等参数。
- DHCP 服务器与客户端不在同一广播域时，通常需要三层设备配置 DHCP Relay。
- 多个 VLAN 同时失败，优先检查 DHCP 服务器、服务可用性和中继；单个 VLAN 失败，优先检查 VLAN、Trunk、网关和对应地址池。

检查方向：地址池剩余数量、租约、网关地址、DNS、Relay 目标、服务器回程路由。

#### 3.2 DNS 与 NTP

- DNS 常见记录：A、AAAA、CNAME、MX、PTR。
- DNS 故障可能表现为域名访问失败但直接访问 IP 正常。
- NTP 用于统一网络设备时间；时区、时钟源和同步状态会影响日志关联及证书有效期判断。

#### 3.3 ACL 规则与调用位置

- 基本 ACL 常用于匹配源 IPv4 地址；高级 ACL 可以按协议、源/目的地址和端口等字段匹配。
- 规则通常按顺序匹配，命中后按规则动作处理；要特别关注规则顺序和默认处理行为。
- ACL 被接口流量过滤、NAT 或路由策略引用时，语义不同。NAT ACL 不等同于安全放行策略。
- 生产修改前必须确认引用接口、方向、规则覆盖范围、命中计数和管理流量影响。

检查命令：

~~~text
display acl all
display acl 3000
display traffic-filter applied-record
~~~

#### 3.4 NAT 类型与工作路径

| 类型 | 作用 | 典型用途 |
| --- | --- | --- |
| 静态 NAT | 固定的一对一地址映射 | 固定公网地址映射内部主机 |
| NAPT | 多个内部会话共享公网地址和端口 | 多用户访问公网 |
| Easy-IP | 使用出接口地址进行转换 | 单公网地址出口 |
| NAT Server | 将公网地址/端口映射到内部服务 | 对外发布内网服务 |

验证 NAT 时同时检查：内部源地址是否匹配转换规则、出接口是否正确、会话是否建立、外部是否有回程、ACL 是否阻断，以及应用端口是否监听。

#### 3.5 综合安全边界

- 访问控制应按源、目的、服务和方向定义最小权限。
- 设备管理面应限制管理来源，优先采用 SSH 和 AAA。
- 不应把 NAT 当作完整防火墙；地址转换本身不等于访问授权。
- 对外发布服务时，应同时核对安全策略、NAT Server、路由回程和服务器本机防火墙。

**阶段实验：** 两个业务 VLAN 分别通过 DHCP 获取地址；配置 ACL 限制某个 VLAN 访问指定目标；配置 Easy-IP；使用 ACL 命中计数和 NAT 会话验证结果。

**阶段达标：** 能区分 DHCP 与 DHCP Relay、DNS 与 IP 连通、ACL 与 NAT，能够解释为什么 ping 正常但应用端口不可用。

### 阶段 4：广域网、无线与 IPv6

**学习目标：** 了解园区网之外的接入方式，能够识别 PPPoE、WLAN、IPv6 的关键组件和常见故障。

#### 4.1 PPP 与 PPPoE

PPP 典型过程：物理链路建立 → LCP 协商 → 可选 PAP/CHAP 认证 → NCP 协商网络层参数 → 数据传输。

PPPoE 发现阶段常见报文顺序：

~~~text
PADI：客户端广播寻找接入集中器
PADO：接入集中器回应可用服务
PADR：客户端请求建立会话
PADS：接入集中器确认会话并分配 Session ID
随后进入 PPP 会话阶段
~~~

故障定位：先检查物理链路与 VLAN，再确认 PADO/PADS 是否完成；会话建立后再检查认证、地址协商、默认路由、DNS、NAT 和 MTU。不同 AR 型号和 VRP 版本的配置语法需单独核对。

#### 4.2 WLAN 架构

| 组件 | 作用 |
| --- | --- |
| AC | 集中管理 AP、配置和无线业务 |
| Fit AP | 接受 AC 管理并提供无线接入 |
| Fat AP | 可独立管理，具体能力依产品而定 |
| STA | 无线客户端 |
| SSID | 无线网络名称 |
| BSSID | 标识具体无线基本服务集 |
| CAPWAP | AC 与 AP 之间常用的控制和数据隧道协议 |

Fit AP 上线通常经过：获取管理地址 → 发现 AC → 建立 CAPWAP → 认证和配置下发 → STA 关联与认证 → 获取业务地址。

常见 CAPWAP UDP 端口为控制 5246、数据 5247；应以实际设备配置和版本为准。

无线故障按顺序检查：AP 在线状态 → 射频和 SSID → 认证/关联 → 业务 VLAN → DHCP → 网关和路由 → DNS/业务策略。信号强不代表无线质量一定好，还要观察干扰、空口利用率、重传和有线回程。

#### 4.3 IPv6 基础

- IPv6 地址为 128 bit，支持压缩表示；链路本地地址通常属于 FE80::/10。
- IPv6 不使用广播，使用组播和 NDP 完成邻居发现。
- NS/NA 用于邻居解析和可达性相关交互；RS/RA 用于路由器发现和前缀通告；DAD 用于检测重复地址。
- SLAAC 可根据 RA 中的前缀信息生成地址；默认路由器信息也可通过 RA 学习。
- IPv6 排错要检查链路本地地址、全局地址、邻居表、RA、默认路由和 ICMPv6 安全策略。

常见检查命令需按设备版本核对，例如：

~~~text
display ipv6 interface brief
display ipv6 neighbors
display ipv6 routing-table
ping ipv6
~~~

**阶段实验：** 在支持的模拟器或设备上完成 IPv6 地址配置、邻居发现和静态 IPv6 路由；搭建 AC/AP/STA 基础拓扑，观察 AP 上线和终端获取地址流程。

**阶段达标：** 能说清 PPPoE 发现过程、Fit AP 上线流程、CAPWAP 作用、IPv6 NDP 与 SLAAC 的基本机制。

### 阶段 5：网络管理、运维、安全与 QoS

**学习目标：** 从“网络能通”提升到“网络可监控、可审计、可维护”。

#### 5.1 AAA 与管理面

- Authentication：认证身份。
- Authorization：授权操作或资源范围。
- Accounting：记录登录、操作或资源使用情况。
- 常见方式包括本地认证和 RADIUS；RADIUS 常见认证/计费端口为 UDP 1812/1813。
- 管理入口优先使用 SSH，限制管理源地址，使用最小权限账号，定期备份配置。
- 真实密码、共享密钥和私钥不能提交到公开仓库或日志。

#### 5.2 SNMP、Syslog、NTP 与 LLDP

- SNMP 用于监控设备状态；SNMPv3 支持认证和隐私保护机制，适合优先评估。
- Syslog 用于集中收集日志；常见严重级别 0–7，数字越小通常越严重。
- NTP 用于统一设备时间；排障时必须确认时区和同步状态。
- LLDP 用于发现直连邻居信息，辅助核对物理拓扑，但不能证明端到端业务可达。

#### 5.3 QoS 基础

QoS 不会增加物理链路带宽，而是在拥塞时对流量进行差异化处理：

1. 分类：识别业务流量。
2. 标记：设置 802.1p PCP 或 IP DSCP。
3. 队列调度：决定拥塞时各队列的发送次序和资源分配。
4. 拥塞避免：通过主动丢弃等机制缓解队列持续增长。
5. 监管：限制超出约定速率的流量。
6. 整形：缓存并平滑输出速率，可能增加排队时延。

配置 QoS 前先明确业务分类、带宽、时延、抖动和丢包目标，随后在拥塞点验证队列和计数器。

#### 5.4 日常巡检基线

~~~text
display version
display device
display clock
display current-configuration
display saved-configuration
display interface brief
display interface counters errors
display vlan
display mac-address
display lldp neighbor brief
display stp brief
display eth-trunk
display arp
display ip routing-table
display ospf peer brief
display logbuffer
~~~

不同产品系列和 VRP 版本可能不支持全部命令，先通过设备命令行帮助或官方命令参考确认。

**阶段达标：** 能设计基础管理面安全策略，能解释 AAA/SNMP/Syslog/NTP/LLDP/QoS 的用途，并形成有时间戳的巡检记录。

### 阶段 6：网络自动化与进阶技术预备

**学习目标：** 了解网络可编程的基本方法，为 HCIP/HCIE 的复杂网络学习做好准备。

#### 6.1 自动化基础

| 技术 | 作用 | 学习重点 |
| --- | --- | --- |
| Python | 编写巡检、配置生成和批量任务 | 变量、循环、函数、异常处理 |
| JSON | 结构化数据交换 | 对象、数组、数据类型 |
| REST API | 通过 HTTP 方法访问资源 | GET、POST、PUT/PATCH、DELETE、状态码 |
| NETCONF | 网络配置与状态管理协议 | RPC、能力协商、数据存储 |
| YANG | 描述配置和状态数据模型 | 模块、容器、列表、叶子节点 |
| SSH 自动化 | 远程执行命令 | 认证、超时、输出解析、异常处理 |

自动化建议采用：读取设备状态 → 生成变更计划 → 人工审核 → 小范围试运行 → 验证 → 记录 → 必要时回滚。未经验证的命令不得直接批量推送生产网络。

#### 6.2 从 HCIA 迈向 HCIP/HCIE

HCIA 学完后，可按以下顺序扩展，不要一开始就跳入复杂协议：

| 后续主题 | HCIA 先掌握什么 | 进阶学习方向 |
| --- | --- | --- |
| OSPF | 单区域、邻居状态、LSA 基础 | 多区域、特殊区域、路由汇总、认证与故障收敛 |
| IS-IS | IGP 与链路状态路由概念 | Level-1/Level-2、NET、LSP、路由泄露 |
| BGP | AS、邻居、路由属性概念 | 选路规则、策略控制、路由反射、联盟 |
| MSTP | 二层环路与根桥选举 | 多实例映射、与 VLAN/VRRP 的协同 |
| VRRP | 网关冗余的目的 | 主备切换、跟踪接口和联动策略 |
| MPLS VPN | 标签交换基本概念 | LDP、VPN 实例、MP-BGP、路由区分与转发 |
| VXLAN EVPN | VLAN 与 Overlay 的区别 | VTEP、VNI、EVPN 路由类型和网关设计 |
| IPv6 | 地址、NDP、RA | OSPFv3、双栈、IPv6 安全和过渡技术 |

这些是后续进阶的学习方向，不代表都属于 HCIA 必考范围。学习时要先理解问题场景，再理解控制平面机制，最后追踪数据平面报文如何转发。

### 阶段 7：从单点实验到企业网综合项目

完成前面阶段后，使用一个逐步扩展的项目串联知识：

1. **基础网络**：两台 PC、一个交换机，完成 IP 配置、ARP 和同网段通信。
2. **VLAN 隔离**：增加 VLAN 10/20、Access 和 Trunk，验证广播域隔离。
3. **三层互通**：增加三层交换机 VLANIF，完成跨 VLAN 通信。
4. **动态地址**：加入 DHCP 地址池和 Relay，验证不同 VLAN 的地址分配。
5. **动态路由**：增加出口路由器，建立 OSPF 邻居并发布默认路由。
6. **访问控制**：使用 ACL 实现业务隔离，验证允许和拒绝两类流量。
7. **互联网出口**：增加 NAT，检查转换前后的地址和会话。
8. **高可用**：增加冗余链路、STP、Eth-Trunk；在设备支持时加入 VRRP。
9. **无线接入**：加入 AC/AP/STA，将无线用户映射到指定业务 VLAN。
10. **运维管理**：加入 SSH、AAA、NTP、Syslog、SNMP 和配置备份。
11. **自动化巡检**：使用 Python 读取设备状态并输出结构化报告。
12. **故障演练**：分别制造物理链路、VLAN、路由、DHCP、ACL、NAT、DNS 和 MTU 故障，完成定位、修复与回归。

每个阶段都应交付拓扑图、地址规划表、配置文件、验证结果、故障记录和回滚方案。模拟器镜像不支持的功能应明确标记为未验证，不得将设计示例写成真实设备已验证。

### 阶段 8：分层自测与学习验收

| 层级 | 必须能回答的问题 | 必须完成的操作 |
| --- | --- | --- |
| 基础 | MAC、IP、端口、ARP、TCP/UDP 有何区别？ | 解释同网段与跨网段报文路径 |
| 二层 | VLAN、Trunk、STP、Eth-Trunk 如何工作？ | 配置 VLAN 并定位二层隔离故障 |
| 三层 | 默认路由、最长匹配、OSPF 有何区别？ | 配置静态路由和单区域 OSPF |
| 服务 | DHCP、DNS、NAT 分别解决什么问题？ | 完成地址分配、名称解析和出口转换 |
| 安全 | ACL、AAA、SSH 的边界是什么？ | 配置最小权限访问并验证命中结果 |
| 无线/WAN | PPPoE、CAPWAP、Fit AP 的作用是什么？ | 解释会话建立和 AP 上线流程 |
| 运维 | SNMP、Syslog、NTP 如何协助排障？ | 形成可追踪的设备巡检记录 |
| 自动化 | 如何安全地批量读取和修改设备？ | 完成只读巡检脚本和异常处理 |

**最终验收标准：** 不仅能复述概念，还能在给定拓扑中完成地址规划、配置、验证和故障定位；能解释每条关键命令改变了什么、如何验证、出现问题如何回退。

## 三、HCIA-Datacom 综合实操实验（eNSP / EVE-NG）

本实验在一张小型企业网拓扑中完整串联 **VLAN + Trunk + 三层交换 VLANIF + DHCP + 单区域 OSPF + 基本/高级 ACL + Easy-IP NAT**，默认采用华为 VRP5 经典实验设备（S3700 / S5700 / AR2220）。

> 配置块中的 `#` 行是注释。录入命令时跳过注释，并先核对实验镜像的接口编号和功能。

### 1. 实验网络拓扑图

```mermaid
flowchart LR
    subgraph Access["接入层 (Access Zone)"]
        PC1["PC1<br/>VLAN 10: 192.168.10.0/24"] ---|"E0/0/1 (Access)"| SWACC["SW-ACC (S3700)"]
        PC2["PC2<br/>VLAN 20: 192.168.20.0/24"] ---|"E0/0/2 (Access)"| SWACC
    end
    subgraph Core["核心与出口层 (Core & Routing)"]
        SWACC ---|"G0/0/1 ↔ G0/0/1<br/>Trunk VLAN 10, 20"| SWCORE["SW-CORE (S5700)<br/>DHCP + VLANIF 10/20/100"]
        SWCORE ---|"G0/0/2 ↔ G0/0/0<br/>VLAN 100: 172.16.100.0/30<br/>OSPF Area 0"| REGRESS["R-EGRESS (AR2220)<br/>ACL 3000 + Easy-IP NAT"]
    end
    subgraph WAN["外网模拟 (WAN)"]
        REGRESS ---|"G0/0/1 ↔ G0/0/0<br/>203.0.113.0/30"| RISP["R-ISP (AR2220)<br/>Lo0: 192.0.2.8/32"]
    end

```

### 2. 接口连线与 IP/VLAN 规划表

| 设备 | 接口 | 对端设备与接口 | VLAN / IP 地址 | 角色说明 | 
| ----- | ----- | ----- | ----- | ----- | 
| PC1 | Eth0 | SW-ACC E0/0/1 | DHCP (`192.168.10.0/24`) | 办公区终端（VLAN 10） | 
| PC2 | Eth0 | SW-ACC E0/0/2 | DHCP (`192.168.20.0/24`) | 财务区终端（VLAN 20） | 
| SW-ACC | G0/0/1 | SW-CORE G0/0/1 | Trunk（放行 VLAN 10, 20） | 二层接入交换机 | 
| SW-CORE | Vlanif 10 / 20 | 逻辑网关 | `192.168.10.254/24`、`192.168.20.254/24` | 终端网关与 DHCP 服务器 | 
| SW-CORE | G0/0/2 (Vlanif 100) | R-EGRESS G0/0/0 | `172.16.100.2/30` | 核心至出口互联 | 
| R-EGRESS | G0/0/1 | R-ISP G0/0/0 | `203.0.113.2/30` | 出口公网口（Easy-IP） | 
| R-ISP | G0/0/0 / Lo0 | R-EGRESS G0/0/1 | `203.0.113.1/30` / `192.0.2.8/32` | 模拟运营商与外网目标 |

### 3. 实验需求与转发路径

1. PC1 与 PC2 通过 DHCP 自动获取各自网段地址与网关，且支持跨 VLAN 互通。

2. SW-CORE 与 R-EGRESS 运行单区域 OSPF（Area 0），并由 R-EGRESS 下发默认路由。

3. R-EGRESS 配置 Easy-IP NAT，使办公区 PC1 可访问外网 `192.0.2.8`（R-ISP 不配私网回程路由，用于验证 NAT）。

4. 在 R-EGRESS 入接口下发高级 ACL 3000，禁止财务区 PC2（`192.168.20.0/24`）访问外网 `192.0.2.8`，但不影响 PC2 与 PC1 内网互通。

```mermaid
flowchart LR
    P1["PC1 (192.168.10.x)"] -->|"1. 查网关 Vlanif10"| C["SW-CORE (查默认路由 O_ASE)"]
    C -->|"2. 经 172.16.100.1"| E["R-EGRESS<br/>ACL 3000 放行 -> Easy-IP NAT 转为 203.0.113.2"]
    E -->|"3. 转发至公网"| ISP["R-ISP (192.0.2.8) -> 正常回包"]
    P2["PC2 (192.168.20.x)"] -->|"1. 查网关 Vlanif20"| C2["SW-CORE"]
    C2 -->|"2. 到达 R-EGRESS G0/0/0"| E2["R-EGRESS<br/>命中 ACL 3000 rule 5 (deny) -> 丢弃"]

```

### 4. 逐设备 VRP 配置脚本

#### 设备 1：SW-ACC（接入交换机 S3700）

```
system-view
sysname SW-ACC
vlan batch 10 20

# 终端接入端口划入对应 VLAN
interface Ethernet 0/0/1
 port link-type access
 port default vlan 10
quit

interface Ethernet 0/0/2
 port link-type access
 port default vlan 20
quit

# 上联核心配置为 Trunk 并放行业务 VLAN
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
return
save

```

#### 设备 2：SW-CORE（核心三层交换机 S5700）

```
system-view
sysname SW-CORE
dhcp enable
vlan batch 10 20 100

# 下联接入交换机
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit

# 上联出口路由器（通过 VLAN 100 承载三层互联）
interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 100
quit

# 配置业务网关并开启接口地址池 DHCP
interface Vlanif 10
 ip address 192.168.10.254 255.255.255.0
 dhcp select interface
quit

interface Vlanif 20
 ip address 192.168.20.254 255.255.255.0
 dhcp select interface
quit

interface Vlanif 100
 ip address 172.16.100.2 255.255.255.252
quit

# 单区域 OSPF，业务网段设为静默接口避免向终端发送 Hello 报文
ospf 1 router-id 1.1.1.1
 silent-interface Vlanif 10
 silent-interface Vlanif 20
 area 0.0.0.0
  network 192.168.10.0 0.0.0.255
  network 192.168.20.0 0.0.0.255
  network 172.16.100.0 0.0.0.3
quit
return
save

```

#### 设备 3：R-EGRESS（出口路由器 AR2220）

```
system-view
sysname R-EGRESS

# 基本 ACL 2000：匹配允许做 NAT 转换的内网网段
acl number 2000
 rule 5 permit source 192.168.10.0 0.0.0.255
 rule 10 permit source 192.168.20.0 0.0.0.255
quit

# 高级 ACL 3000：禁止财务区访问 192.0.2.8，放行其他流量
acl number 3000
 rule 5 deny ip source 192.168.20.0 0.0.0.255 destination 192.0.2.8 0
 rule 10 permit ip
quit

interface GigabitEthernet 0/0/0
 ip address 172.16.100.1 255.255.255.252
 traffic-filter inbound acl 3000
quit

interface GigabitEthernet 0/0/1
 ip address 203.0.113.2 255.255.255.252
 nat outbound 2000
quit

# 指向运营商的默认路由，并在 OSPF 中自动下发给核心交换机
ip route-static 0.0.0.0 0.0.0.0 203.0.113.1

ospf 1 router-id 2.2.2.2
 default-route-advertise
 area 0.0.0.0
  network 172.16.100.0 0.0.0.3
quit
return
save

```

#### 设备 4：R-ISP（模拟运营商路由器 AR2220）

```
system-view
sysname R-ISP

interface GigabitEthernet 0/0/0
 ip address 203.0.113.1 255.255.255.252
quit

interface LoopBack 0
 ip address 192.0.2.8 255.255.255.255
quit
return
save

```

### 5. 分步验证清单

1. **二层与 DHCP 验证**：在 PC1、PC2 勾选 DHCP 并执行 `ipconfig`，应分别获取到 `192.168.10.x` 与 `192.168.20.x` 地址；在 SW-ACC 执行 `display port vlan active` 核对端口 VLAN 归属。

2. **OSPF 邻居与路由验证**：

   * SW-CORE 执行 `display ospf peer brief`，邻居 `2.2.2.2` 状态应为 **`Full`**。

   * SW-CORE 执行 `display ip routing-table`，应看到 `0.0.0.0/0` 的 `O_ASE` 默认路由，下一跳 `172.16.100.1`。

3. **跨 VLAN 与 ACL/NAT 验证**：

   * `PC1 -> PC2`：ping **通**（SW-CORE 直连路由转发）。

   * `PC1 -> 192.0.2.8`：ping **通**；在 R-EGRESS 执行 `display nat session all`，可见源 IP 已转换为 `203.0.113.2`。

   * `PC2 -> 192.0.2.8`：ping **不通**；在 R-EGRESS 执行 `display acl 3000`，可见 `rule 5` 命中计数（`matches`）增加。

### 6. 课后排错实战（建议动手制造故障再排查）

| 故障编号 | 模拟破坏操作 | 故障现象 | 定位命令与核心原因 | 
| ----- | ----- | ----- | ----- | 
| 故障 1 | 删除 SW-CORE `G0/0/1` 的 VLAN 20 放行 | PC2 无法获取 DHCP 地址 | `display port vlan active`：Trunk 漏放行 VLAN 20，DHCP Discover 被丢弃 | 
| 故障 2 | 删除 R-EGRESS `default-route-advertise` | PC1 能 ping 通 PC2，但无法 ping 通 `192.0.2.8` | `display ip routing-table`：SW-CORE 缺失 `0.0.0.0/0` 默认路由 |
| 故障 3 | 删除 R-EGRESS `nat outbound 2000` | PC1 ping `192.0.2.8` 超时，但在 R-ISP `G0/0/0` 抓包可见请求 | `display nat outbound` / `display ip routing-table`：私网源 IP 未转换，R-ISP 无回程路由 |

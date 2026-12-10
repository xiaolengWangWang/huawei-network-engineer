# 02 园区高可用与 QoS

这一章解决两个问题：

1. 园区网络有两台核心交换机、多条冗余链路时，怎样既防止二层环路，又让网关和上行链路故障后可以恢复？
2. 网络带宽有限、业务流量突然变大时，怎样让重要业务优先得到转发资源，并找出真正发生拥塞的位置？

先认识本章的技术名称：MSTP（Multiple Spanning Tree Protocol，多生成树协议）负责二层防环和路径选择；VRRP（Virtual Router Redundancy Protocol，虚拟路由器冗余协议）负责默认网关主备；BFD（Bidirectional Forwarding Detection，双向转发检测）负责快速发现转发路径故障；Eth-Trunk 是华为设备上的以太网链路聚合接口；iStack 是华为部分盒式交换机采用的堆叠技术名称，CSS（Cluster Switch System，集群交换系统）用于支持该功能的框式交换机；QoS（Quality of Service，服务质量）负责识别流量、标记优先级、限制速率和安排队列。

先记住：**这些技术解决的是不同问题，不能相互替代。**

---

## 一、先看故障：园区网络为什么需要高可用？

假设园区有接入交换机、两台核心交换机和一台出口路由器。接入交换机同时连接两台核心，核心之间也有互联链路。

如果只有一条上联，链路断开后用户就可能失去出口；如果把所有冗余链路都直接放开，二层网络又可能形成环路。

常见故障与影响：

| 故障 | 用户可能看到什么 | 需要哪类机制 |
|---|---|---|
| 接入到核心的链路断开 | 部分终端失去上行路径 | 冗余链路与生成树收敛 |
| 核心交换机故障 | 连接到该核心的用户或网关中断 | 双核心、网关冗余或设备虚拟化 |
| VRRP Master 故障 | 终端默认网关不可用 | VRRP 选举新的 Master |
| 核心上行链路断开，但核心仍运行 | 网关还在，却可能无法访问出口 | VRRP 跟踪、路由跟踪或 BFD 联动 |
| Eth-Trunk 成员链路断开 | 聚合带宽下降，严重时聚合口中断 | LACP 或手工链路聚合 |
| 出口队列持续拥塞 | 时延上升、抖动、丢包 | QoS 分类、限速、队列调度 |

高可用不是“设备数量多就可靠”。关键是：故障能不能被检测到、备用路径是否存在、协议是否知道该切换，以及切换后业务是否真的恢复。

## 二、双核心园区拓扑：把二层路径和三层网关放在一起看

下面用两个业务 VLAN 举例：

- VLAN 10：正常情况下由 CORE-A 作为 MSTP 实例 1 的根桥，并作为 VRRP 10 的 Master。
- VLAN 20：正常情况下由 CORE-B 作为 MSTP 实例 2 的根桥，并作为 VRRP 20 的 Master。
- CORE-A 和 CORE-B 之间使用 Eth-Trunk 1 互联。
- 两台核心分别连接上行路由设备，形成冗余出口。

~~~mermaid
flowchart TB
    PC10["办公终端<br/>VLAN 10"] --> ACC["接入交换机<br/>SW-ACC"]
    PC20["业务终端<br/>VLAN 20"] --> ACC
    ACC -->|"Trunk：VLAN 10、20"| A["CORE-A<br/>MSTI 1 Root<br/>VRRP 10 Master<br/>VRRP 20 Backup"]
    ACC -->|"Trunk：VLAN 10、20"| B["CORE-B<br/>MSTI 1 Secondary<br/>MSTI 2 Root<br/>VRRP 10 Backup<br/>VRRP 20 Master"]
    A <-->|"Eth-Trunk 1<br/>LACP"| B
    A -->|"三层上行 A"| R["出口路由设备"]
    B -->|"三层上行 B"| R
    A -. "VLAN 10 正常转发优先经过 A" .-> PC10
    B -. "VLAN 20 正常转发优先经过 B" .-> PC20
~~~

> 这是正常状态下的逻辑关系示意图，不是设备端口连线图。实际端口、VLAN 和三层地址以实验文档为准。

**为什么要让 MSTP 根桥和对应 VLAN 的 VRRP Master 对齐？**

以 VLAN 10 为例：

1. 终端把访问外部网络的数据包交给默认网关。
2. 如果 MSTP 实例 1 的根桥是 CORE-A，二层转发路径通常会优先收敛到 CORE-A。
3. 如果 VRRP 10 的 Master 也是 CORE-A，终端到网关不需要再绕过核心间互联链路。
4. VLAN 20 则可以反过来由 CORE-B 承担根桥和网关 Master，实现按 VLAN 分担正常转发路径。

这种对齐是为了减少正常状态下的跨核心绕行，不是说两种协议必须永远由同一台设备担任角色。发生故障切换后，两个角色可能暂时不一致，必须单独验证流量路径。

---

## 三、MSTP：二层有冗余，但不能让环路同时转发

### 1. 先看问题：为什么不能把所有交换机链路都放开？

以太网二层帧没有像 IP 数据包那样的 TTL 字段。若二层链路形成闭环，广播帧和未知单播帧可能不断被重复转发，造成广播风暴、MAC（Media Access Control，介质访问控制）地址表震荡，最终让网络无法正常工作。

STP（Spanning Tree Protocol，生成树协议）通过阻塞部分冗余端口，把二层网络整理成一棵无环路的树。链路故障后，再重新计算并启用备用路径。

MSTP（Multiple Spanning Tree Protocol，多生成树协议）进一步允许把不同 VLAN 映射到不同生成树实例。MSTI（Multiple Spanning Tree Instance，多生成树实例）是其中一个独立计算拓扑的逻辑实例。这样，VLAN 10 和 VLAN 20 可以选择不同的正常转发路径。

### 2. MSTP 的几个角色

| 名称 | 作用 | 人话解释 |
|---|---|---|
| 根桥 Root Bridge | 一个生成树实例的逻辑中心 | 其他交换机计算到它的最优路径 |
| 根端口 Root Port | 非根桥通往根桥的最优端口 | 本交换机朝根桥走的方向 |
| 指定端口 Designated Port | 负责向所在网段转发 BPDU（Bridge Protocol Data Unit，桥接协议数据单元）的端口 | 该网段被选中的转发出口 |
| Alternate / 阻塞端口 | 保留备用路径，但正常状态不转发用户帧 | 防止环路的备用通道 |

根桥通常根据桥 ID 比较结果选举，桥 ID 由桥优先级和 MAC 地址等组成。规划时应主动指定核心交换机承担根桥，而不是依赖设备启动顺序或默认优先级。

### 3. MSTP 区域与实例

MSTP 区域内的交换机必须保持一致的区域参数，重点包括：

- 区域名称 Region Name。
- 修订级别 Revision Level。
- VLAN 到实例的映射关系。

如果这些参数不一致，设备可能无法处于同一个 MST 区域，拓扑和端口角色就可能与预期不同。

本章实验采用以下映射：

| 实例 | VLAN | 规划根桥 | 正常转发目的 |
|---|---|---|---|
| MSTI 1 | VLAN 10 | CORE-A | VLAN 10 优先走 CORE-A |
| MSTI 2 | VLAN 20 | CORE-B | VLAN 20 优先走 CORE-B |

### 4. 华为 VRP 配置结构示例

下面展示区域参数和实例映射。三台交换机的区域参数必须一致；根桥角色则按规划分别配置。

~~~text
system-view
stp mode mstp
stp region-configuration
 region-name CAMPUS
 revision-level 1
 instance 1 vlan 10
 instance 2 vlan 20
 active region-configuration
quit

stp instance 1 root primary
stp instance 2 root secondary
~~~

在 CORE-B 上，根桥角色与 CORE-A 相反：

~~~text
stp instance 1 root secondary
stp instance 2 root primary
~~~

命令说明：

- stp mode mstp：启用 MSTP 模式。
- region-name：设置 MST 区域名称。
- revision-level：设置区域修订级别。
- instance：把指定 VLAN 映射到生成树实例。
- active region-configuration：激活区域配置。
- root primary / root secondary：按实例指定主根桥或备根桥。

这些命令是常见 VRP 配置结构。设备型号和软件版本可能影响命令支持及显示方式，配置前要核对目标设备命令参考。

### 5. 验证 MSTP 是否符合设计

~~~text
display stp region-configuration
display stp brief
display stp instance 1
display stp instance 2
display interface brief
~~~

重点核对：

1. 所有交换机的 MST 区域名称、修订级别和 VLAN 映射是否一致。
2. 实例 1 的根桥是否为 CORE-A。
3. 实例 2 的根桥是否为 CORE-B。
4. 接入交换机上，VLAN 10 和 VLAN 20 的根端口是否分别指向预期核心。
5. 发生链路故障后，端口角色是否按预期重新收敛。

### 6. 常见故障

| 现象 | 常见原因 | 检查方向 |
|---|---|---|
| 根桥不是规划中的核心 | 根优先级未规划或设备配置不一致 | 检查各实例根桥和桥 ID |
| 设备被识别为不同 MST 区域 | Region Name、Revision 或 VLAN 映射不同 | 对比所有交换机的区域配置 |
| VLAN 10 / 20 走了同一条路径 | VLAN 映射到实例错误，或实例根桥配置不正确 | 检查 VLAN 与实例映射、实例根桥 |
| 备用链路一直不转发 | 该端口是正常状态下的 Alternate / 阻塞端口 | 检查端口角色和生成树拓扑，不要直接强制放开 |
| 拓扑变化后业务恢复慢 | 链路、端口状态、保护机制或设备版本影响收敛 | 记录拓扑变化时间和业务恢复时间 |

---

## 四、VRRP：让终端只记住一个虚拟网关

### 1. 先看问题：核心交换机坏了，终端网关怎么办？

如果终端把 CORE-A 的真实接口地址直接配置成默认网关，那么 CORE-A 故障后，终端仍会把数据包发给已经不可用的地址。

VRRP（Virtual Router Redundancy Protocol，虚拟路由器冗余协议）把多台三层设备组织成一个虚拟路由器。终端只配置虚拟 IP 作为默认网关，不必知道当前由哪台设备实际转发。

### 2. VRRP 的工作过程

~~~mermaid
flowchart TD
    A["终端配置虚拟网关 VIP"] --> B["VRRP 设备交换通告报文"]
    B --> C["按优先级和抢占规则选举 Master"]
    C --> D["Master 响应虚拟 IP / 虚拟 MAC 的网关流量"]
    C --> E["Backup 监听 Master 通告"]
    E --> F{"Master 通告是否超时或检测到故障？"}
    F -- "否" --> E
    F -- "是" --> G["Backup 重新选举并成为 Master"]
    G --> H["发送免费 ARP（Address Resolution Protocol，地址解析协议）报文，刷新邻居设备的 MAC 表项"]
    H --> I["终端继续使用同一个虚拟网关"]
~~~

VRRP 的三种状态：

| 状态 | 负责什么 |
|---|---|
| Initialize | 尚未进入可用的 Master / Backup 工作状态 |
| Master | 负责虚拟网关的实际转发，并周期性发送 VRRP 通告 |
| Backup | 监听 Master 的通告，在 Master 故障时参与接管 |

一个 VRRP 备份组在同一时刻只有一个正常工作的 Master。不同 VLAN 可以使用不同 VRID（Virtual Router ID，虚拟路由器标识），从而让两台核心分别承担不同 VLAN 的网关主用角色。

### 3. VRRP 与 MSTP 怎样配合？

本实验的正常状态规划如下：

| VLAN | VRID | 虚拟网关示例 | CORE-A | CORE-B |
|---|---:|---|---|---|
| VLAN 10 | 10 | 10.10.10.254 | Master，优先级 120 | Backup，优先级 100 |
| VLAN 20 | 20 | 10.10.20.254 | Backup，优先级 100 | Master，优先级 120 |

这样，两个 VLAN 可以分别由不同核心承担默认网关，配合 MSTP 的两个实例实现正常状态下的路径分担。

### 4. VRRP 上行跟踪：网关还活着，但出口已经断了

只检测 Master 设备是否存活是不够的。

例如，CORE-A 仍在运行，VLAN 10 的 VRRP 进程也正常，但 CORE-A 到上行路由器的链路已经断开。此时如果 VRRP 仍保持 Master，终端可能继续把流量交给一台没有可用出口的核心。

可以使用接口跟踪降低 Master 的优先级：

~~~text
interface Vlanif 10
 ip address 10.10.10.252 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.254
 vrrp vrid 10 priority 120
 vrrp vrid 10 preempt-mode timer delay 20
 vrrp vrid 10 track interface GigabitEthernet 0/0/2 reduced 30
~~~

在本实验中：

- CORE-A 原优先级为 120。
- 上行接口故障后，优先级减少 30，变为 90。
- CORE-B 的优先级为 100。
- 在支持该跟踪方式且抢占条件满足时，CORE-B 可以接管 VRRP 10。

**特别注意：VRRP 跟踪只改变 VRRP 优先级和网关 Master 角色，不会自动修改 MSTP 根桥。** 上例中 VLAN 10 的 MSTP 实例 1 仍可能以 CORE-A 为根桥，故障切换后流量可能先经过 CORE-A，再经核心间 Eth-Trunk 到 CORE-B。若业务要求故障状态下也保持最短二层路径，需要另行设计生成树角色调整或网络虚拟化方案。

接口跟踪只能检测本地接口状态。若接口物理 Up，但上游设备、远端路由或中间转发路径已经不可达，应结合路由跟踪或 BFD 等机制判断是否需要切换。

### 5. 验证 VRRP

~~~text
display vrrp brief
display vrrp
display interface brief
display ip routing-table
~~~

重点核对：

- VLAN 10 的 Master 是否为 CORE-A，VLAN 20 的 Master 是否为 CORE-B。
- 虚拟 IP 是否与终端默认网关一致。
- Master / Backup 优先级是否符合设计。
- 跟踪接口故障后，优先级是否降低、Backup 是否接管。
- 新 Master 是否发送免费 ARP，终端是否能够继续访问网关和上游。

### 6. 常见故障

| 现象 | 常见原因 | 检查方向 |
|---|---|---|
| 两台核心都不是预期 Master | VRID、虚拟 IP、优先级或接口状态不一致 | 对比两端 VRRP 组配置 |
| Master 故障后没有切换 | Backup 未收到通告超时、接口未加入组或组状态异常 | 检查 VRRP 状态和通告 |
| 上行断开却没有切换 | 没有配置跟踪，或跟踪对象不覆盖真实故障 | 检查 track 对象、优先级减少值 |
| 已切换但部分终端仍不通 | ARP / MAC 表未及时刷新、回程路由异常 | 检查免费 ARP、MAC 表和回程路径 |
| 切换后流量绕行核心互联链路 | VRRP Master 与 MSTP 根桥角色不一致 | 同时检查 VRRP 和 MSTP |

---

## 五、BFD：更快发现“链路看起来还在，实际已经不通”

### 1. BFD 解决什么问题？

BFD（Bidirectional Forwarding Detection，双向转发检测）是一种快速检测双向转发路径故障的机制。

有些故障会让接口状态变成 Down，设备可以通过物理层快速发现；但还有一些故障是接口仍然 Up、报文却已经无法正常到达对端。仅依靠普通路由协议的 Hello 定时器，可能要等待较长时间才能发现。

BFD 在两端建立会话，按协商的间隔发送检测报文。如果在协商的检测时间内没有收到预期报文，BFD 会话转为 Down，并通知已经与它联动的上层协议。

### 2. BFD 与上层协议的关系

~~~mermaid
flowchart TD
    A["OSPF / BGP / VRRP 等上层机制确定需要检测的邻居或路径"] --> B["建立 BFD 会话"]
    B --> C["双方按协商参数周期发送 BFD 报文"]
    C --> D{"检测时间内收到对端报文？"}
    D -- "是" --> C
    D -- "否" --> E["BFD 会话 Down"]
    E --> F["通知已绑定的上层协议"]
    F --> G["上层协议撤销邻接或触发重新选路"]
    G --> H["更新路由表和转发表"]
    H --> I["业务流量切换到可用路径"]
~~~

BFD 本身不负责选路，也不会自动为所有协议建立会话。BFD 本身没有邻居发现机制，通常需要由被服务的上层协议提供对端信息并建立会话。必须有相应的上层协议或应用与 BFD 建立联动关系，BFD Down 才能触发对应的恢复动作。

### 3. BFD 检测时间与业务恢复时间不是一回事

BFD 的检测时间受双方协商的发送间隔、接收间隔和检测倍数等参数影响。实际可用检测时间不能只看本端配置的一个数值。

业务恢复时间还可能包括：

1. BFD 检测到故障并转为 Down。
2. OSPF、BGP 或 VRRP 收到通知。
3. 上层协议撤销邻接或重新计算路径。
4. 路由表和 FIB（Forwarding Information Base，转发信息库）更新。
5. 二层 MAC / ARP 状态更新。
6. 应用自身的重试和连接恢复。

因此，不能把“BFD 检测到 Down”直接等同于“业务已经恢复”。

### 4. 验证与排错

~~~text
display bfd session all
display ospf peer brief
display bgp peer
display ip routing-table
~~~

具体命令和输出格式因设备系列及版本不同而异。验证时至少记录：

- BFD 会话是否建立、绑定的对端是谁。
- 会话状态是否为 Up。
- 故障发生后 BFD 是否转为 Down。
- 上层协议是否收到故障并撤销原路径。
- 路由表和 FIB 是否切换。
- 端到端业务的实际丢包时间和恢复时间。

常见问题包括：BFD 会话没有建立、对端地址或绑定对象错误、检测参数不兼容、会话已 Down 但没有绑定上层协议，以及上层协议已经切换但备用路径本身不可达。

---

## 六、Eth-Trunk / LACP：多条物理链路组成一条逻辑链路

### 1. Eth-Trunk 的作用

Eth-Trunk（以太网链路聚合）把两台相邻设备之间的多条物理以太网链路组合成一个逻辑接口。

它主要解决三件事：

- 多条成员链路共同承载流量，提高聚合链路的总带宽。
- 某条成员链路故障后，让其他可用成员继续转发。
- 通过负载分担，把不同数据流分配到不同成员链路。

Eth-Trunk 的作用范围是相邻设备之间，不是整个园区网。普通 Eth-Trunk 不能自动跨越两台彼此独立的核心交换机；跨设备聚合需要设备支持 iStack、CSS、M-LAG 等相应的多设备技术。

### 2. LACP 做什么？

LACP（Link Aggregation Control Protocol，链路聚合控制协议）通过双方交换 LACPDU（LACP Data Unit，链路聚合控制协议数据单元）报文，协商哪些物理端口可以加入同一个聚合组。

~~~mermaid
flowchart TD
    A["两端创建 Eth-Trunk"] --> B["配置成员物理端口"]
    B --> C["双方交换 LACPDU"]
    C --> D{"系统 ID、端口参数和聚合条件是否匹配？"}
    D -- "否" --> E["成员端口不能正常 Selected"]
    D -- "是" --> F["选出活动成员链路"]
    F --> G["按 HASH 规则分配数据流"]
    G --> H["某条成员链路故障"]
    H --> I["LACP 调整成员状态"]
    I --> J["剩余可用成员继续转发"]
~~~

手工模式与 LACP 模式的区别：

| 项目 | 手工模式 | LACP 模式 |
|---|---|---|
| 成员端口 | 由管理员手工加入 | 手工加入后再通过 LACP 协商 |
| 链路状态维护 | 没有 LACP 协商 | 通过 LACPDU 维护聚合成员状态 |
| 错接链路识别 | 能力有限 | 可通过协商识别不符合聚合条件的链路 |
| 常见使用条件 | 对端不支持 LACP | 两端都支持 LACP，通常优先考虑 |

### 3. HASH 负载分担要理解清楚

Eth-Trunk 通常根据源 / 目的 MAC、IP 地址或其他字段计算 HASH 值，再选择某个成员接口发送数据。

这意味着：

- 多条业务流可以分散到不同成员链路。
- 单条 TCP 流通常会固定落在某个成员上。
- 不能简单认为“两条 1 Gbit/s 成员链路，就能让单条 TCP 流跑到 2 Gbit/s”。
- 实际流量分布还受 HASH 字段、业务流数量和设备实现影响。

### 4. 配置结构示例

~~~text
system-view
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit

interface GigabitEthernet 0/0/23
 eth-trunk 1
quit
interface GigabitEthernet 0/0/24
 eth-trunk 1
quit
~~~

两端设备都需要按各自型号和版本完成相应配置。成员端口的速率、双工、VLAN、链路类型、MTU（Maximum Transmission Unit，最大传输单元）等属性应符合设备对聚合的要求。

### 5. 验证与排错

~~~text
display eth-trunk 1
display interface brief
display lacp statistics
display current-configuration interface Eth-Trunk 1
~~~

重点核对：

- 聚合组是否 Up。
- 成员端口是否处于 Selected / 活动状态。
- 两端的聚合模式和成员配置是否一致。
- 故障后剩余成员是否仍能承载业务。
- HASH 分布是否明显不均衡。

如果成员端口一直不能加入聚合组，先检查对端是否连接正确、两端聚合模式是否一致、成员端口属性是否兼容，而不是直接增加更多成员端口。

---

## 七、iStack / CSS：把多台物理交换机作为一个逻辑设备管理

### 1. 为什么需要设备虚拟化？

双核心方案通常把两台交换机作为独立设备，通过 MSTP、VRRP 和链路冗余配合工作。对于支持虚拟化的设备，可以把多台物理交换机组成一个逻辑设备，统一管理和转发，并通过跨设备链路聚合提高链路利用率。

但 iStack、CSS 和 M-LAG（Multi-chassis Link Aggregation Group，跨设备链路聚合组）不是完全相同的技术，不能把它们当作一个通用命令集。

### 2. 名称和适用设备要区分

| 技术名称 | 典型适用范围 | 逻辑效果 | 注意事项 |
|---|---|---|---|
| iStack（华为部分盒式交换机的堆叠技术名称）/ 堆叠 | 支持堆叠功能的盒式交换机，例如部分 S 系列型号 | 多台成员交换机虚拟成一台逻辑交换设备 | 必须确认型号、软件版本、堆叠线缆和授权支持 |
| CSS（Cluster Switch System，集群交换系统） | 支持 CSS 的框式交换机，例如部分 S 系列框式产品 | 两台设备虚拟成一台逻辑交换设备 | 需要核对 CSS 组建方式、主备角色和版本兼容性 |
| M-LAG（跨设备链路聚合） | 支持 M-LAG 的设备和软件版本 | 两台独立设备协同，让下联设备可使用跨设备聚合 | 控制面、双活检测和一致性机制与堆叠不同 |

### 3. 堆叠或 CSS 带来什么变化？

- 多台成员设备可以作为一个逻辑设备统一管理。
- 支持的产品可以配置跨设备链路聚合。
- 成员设备或链路发生故障时，系统可以利用冗余成员和链路维持业务。
- 在满足产品设计条件时，可以简化原本需要 MSTP / VRRP 的部分网络结构。

**但这不等于“组了堆叠就不会有二层环路”。** 外部接入设备、其他独立交换网络和多条外部链路仍然需要正确的环路控制与拓扑设计。堆叠链路、成员角色、版本兼容和分裂检测也都需要纳入运维。

### 4. 需要特别关注的故障

| 故障 | 风险 | 检查方向 |
|---|---|---|
| 堆叠链路断开 | 成员间通信异常，可能影响堆叠状态 | 检查堆叠端口、线缆和链路拓扑 |
| 主交换机故障 | 需要备交换机接管管理角色 | 检查 Master / Standby 角色和切换记录 |
| 堆叠分裂或双主 | 两侧可能都认为自己是主系统 | 检查产品支持的 MAD（Multi-Active Detection，多主检测）/ 双活检测或等效保护机制 |
| 成员版本不兼容 | 堆叠无法建立或成员反复退出 | 核对产品型号、软件版本和升级路径 |
| 跨设备聚合成员不一致 | 聚合链路异常或部分成员不能转发 | 检查两端聚合组、成员口和对端状态 |

验证命令在不同产品系列中差异较大。可先查看产品支持的 display stack、display css、display mad 等命令；命令是否存在、具体参数和输出含义必须按设备命令参考确认。

---

## 八、QoS：带宽有限时，怎样让重要业务先通过？

### 1. 先看问题：为什么网络会拥塞？

假设出口链路只有 100 Mbit/s：

- 办公终端突然开始大量下载。
- 视频会议和语音业务同时经过出口。
- 备份任务在同一时间占用大量带宽。

如果所有流量都按先到先服务处理，实时业务可能被大量突发流量挤压，表现为时延、抖动和丢包增加。

QoS（Quality of Service，服务质量）不是凭空增加带宽，而是在带宽有限时，按业务重要程度分配转发资源。

### 2. QoS 的处理流程

~~~mermaid
flowchart TD
    A["报文进入设备"] --> B["流量分类<br/>识别源、目的、协议和业务"]
    B --> C["标记 / 优先级映射<br/>DSCP、802.1p 等"]
    C --> D{"是否配置速率控制？"}
    D -- "需要监管" --> E["流量监管 Policing<br/>超额流量丢弃或重标记"]
    D -- "需要整形" --> F["流量整形 Shaping<br/>缓存并平滑发送"]
    D -- "不需要" --> G["进入队列映射"]
    E --> G
    F --> G
    G --> H["映射到出口队列"]
    H --> I["拥塞管理 / 队列调度"]
    I --> J["拥塞避免或丢弃策略"]
    J --> K["按调度结果发送报文"]
~~~

### 3. 六个关键动作

| 动作 | 解决什么问题 | 关键点 |
|---|---|---|
| 分类 Classification | 判断报文属于哪种业务 | 可按源 / 目的地址、协议、端口、ACL（Access Control List，访问控制列表）等条件识别 |
| 标记 Marking | 给报文标注服务等级 | 常见标记包括 IP 的 DSCP 和 VLAN 的 802.1p |
| 监管 Policing | 限制超过目标速率的流量 | 超额报文可被丢弃或重标记，通常不会像整形那样等待发送 |
| 整形 Shaping | 平滑突发流量 | 把超额报文放入缓冲区延后发送，缓冲区满时仍可能丢包 |
| 队列调度 Scheduling | 决定多个队列谁先发送 | 可使用严格优先级、加权轮询等算法 |
| 拥塞避免 / 丢弃 | 队列持续拥塞时控制丢包 | 通过队列阈值或主动丢弃机制降低队列过载 |

### 4. DSCP、802.1p 和信任边界

- DSCP（Differentiated Services Code Point，差分服务代码点）：IP 报文中的差分服务标记，用来表示业务服务等级。
- 802.1p：VLAN 标签中的优先级字段，常用于二层以太网业务区分。
- 信任边界：决定从哪个网络位置开始相信报文已有的优先级标记。

不能简单地把所有终端送来的 DSCP 都当成可信。若普通终端可以随意把自己标记成最高优先级，可能挤占语音、视频等重要业务资源。园区网络通常要在可信的业务设备和普通用户接入边界之间明确标记策略。端到端 QoS 还要求路径上的相关设备按一致的 DSCP / 802.1p 映射和队列策略处理；只在一个设备上标记、但后续设备不信任或重新映射，不能形成预期的端到端服务等级。

### 5. 流量监管和流量整形的区别

假设为某类备份业务设置 20 Mbit/s 的速率目标：

- 如果使用监管，超过目标速率的部分可以立即丢弃或重标记。
- 如果使用整形，超过目标速率的报文先进入缓存，再按允许的速率平滑发送。
- 整形会增加排队时延；若持续输入速率长期高于输出能力，缓存最终也可能耗尽并丢包。

所以，监管更像“超额就处理”，整形更像“排队后慢慢发”。二者的作用方向、部署位置和设备支持要结合业务场景确定。

### 6. 队列调度：拥塞时谁先发？

设备在出口方向通常会为不同优先级的流量建立队列。队列调度算法决定每个队列获得多少发送机会。

| 调度方式 | 工作方式 | 需要注意 |
|---|---|---|
| SP（Strict Priority，严格优先级） | 高优先级队列优先发送 | 若高优先级流量长期过大，低优先级队列可能饥饿 |
| WRR（Weighted Round Robin，加权轮询） | 按权重轮流分配发送机会 | 权重影响各队列获得的服务比例 |
| DRR（Deficit Round Robin，赤字轮询） | 按量子和赤字累计分配发送机会 | 适合不同报文长度下的公平调度需求 |

不同产品支持的算法名称、队列数量和参数不同。不能把某一型号上的队列数或命令直接套用到所有 S 系列、CloudEngine 或 AR 设备。

### 7. QoS 配置结构示例

以下示例演示如何把办公网流量分类并重新标记 DSCP。它用于说明 MQC（Modular QoS CLI，模块化 QoS 命令行）的组成关系，不代表所有产品均支持相同命令或相同标记值。

~~~text
acl number 3000
 rule 5 permit ip source 10.10.10.0 0.0.0.255
quit

traffic classifier OFFICE operator or
 if-match acl 3000
quit

traffic behavior OFFICE-MARK
 remark dscp af31
quit

traffic policy CAMPUS-QOS
 classifier OFFICE behavior OFFICE-MARK
quit

interface GigabitEthernet 0/0/1
 traffic-policy CAMPUS-QOS inbound
quit
~~~

配置关系：

1. ACL 识别需要处理的业务流量。
2. traffic classifier 把 ACL 作为分类条件。
3. traffic behavior 定义匹配报文要执行的动作。
4. traffic policy 把分类和动作绑定。
5. 在对应接口方向应用流策略。

生产环境不能直接复制这个示例。先确定业务分类、信任边界、DSCP / 802.1p 映射、监管或整形目标，以及实际拥塞位置，再决定应用方向和参数。

### 8. QoS 验证：一定要在可控拥塞条件下测试

只在空闲网络中 Ping 通，不能证明 QoS 策略有效。建议在隔离实验环境中做一组可重复测试：

**示例测试目标：** 为测试流量设置 20 Mbit/s 的监管目标。

1. 确认测试流量能够命中预期 ACL 和流分类。
2. 发送低于目标速率的流量（约 10 Mbit/s），持续 60 秒，记录分类计数、监管计数、出口速率和丢包。
3. 发送高于目标速率的流量（约 30 Mbit/s），持续 60 秒，再记录同一组指标。
4. 如果使用监管，超过目标的部分应按策略被丢弃或重标记，相关超限计数应变化。
5. 如果使用整形，观察出口速率是否被平滑限制，以及队列时延和缓存变化。
6. 在出口制造可控拥塞，比较高优先级和普通业务的时延、抖动、丢包和队列统计。
7. 取消测试策略后再跑一次基线，确认变化确实来自 QoS 策略。

测试结果受报文开销、设备粒度、速率统计周期和流量发生器精度影响。不要要求输出速率恰好等于 20.000 Mbit/s；应关注目标范围、计数变化和不同业务之间的相对表现。

### 9. QoS 常见故障

| 现象 | 常见原因 | 检查方向 |
|---|---|---|
| 分类计数始终为 0 | ACL 地址、协议或接口方向写错 | 核对实际报文五元组和分类条件 |
| DSCP 已标记，但转发优先级没有变化 | 下游设备未信任或未映射该标记 | 检查信任边界和优先级映射 |
| 监管没有生效 | 策略没有应用到真正的瓶颈接口，或测试流量没有命中 | 检查策略应用记录和超限计数 |
| 整形后时延变大 | 缓冲区排队导致额外时延 | 检查整形速率、缓存和业务时延要求 |
| 高优先级队列仍丢包 | 高优先级流量本身超出队列或带宽能力 | 检查队列容量、调度权重和出口拥塞 |
| QoS 计数正常但业务仍卡顿 | 真正的瓶颈位于其他链路或对端设备 | 沿端到端路径逐跳检查接口和队列统计 |

---

## 九、园区高可用与 QoS 的统一排障顺序

当用户反馈“网络偶尔中断”“切换后仍不通”或“视频会议卡顿”时，按层次排查，不要先随意修改优先级或队列参数。

~~~mermaid
flowchart TD
    A["用户反馈网络异常"] --> B["物理链路和接口状态正常吗？"]
    B -- "否" --> B1["检查光模块、线缆、接口和成员链路"]
    B -- "是" --> C["二层 VLAN 与 MSTP 路径正确吗？"]
    C -- "否" --> C1["检查 Trunk、VLAN 映射、实例和根桥"]
    C -- "是" --> D["VRRP 网关 Master 正确吗？"]
    D -- "否" --> D1["检查 VRID、优先级、跟踪和免费 ARP"]
    D -- "是" --> E["BFD / 路由协议是否发现上行故障？"]
    E -- "否" --> E1["检查检测会话、联动关系和备用路径"]
    E -- "是" --> F["路由表和转发表是否已切换？"]
    F -- "否" --> F1["检查路由计算、下一跳和 FIB"]
    F -- "是" --> G["是否只有拥塞时出现质量问题？"]
    G -- "是" --> G1["检查分类、标记、监管、队列和丢弃计数"]
    G -- "否" --> H["检查对端、回程路径和应用自身状态"]
~~~

常用检查命令（具体命令因产品系列和 VRP 版本而异）：

| 技术 | 常用检查方向 |
|---|---|
| MSTP | display stp brief、display stp region-configuration、display stp instance |
| VRRP | display vrrp brief、display vrrp |
| BFD | display bfd session all |
| Eth-Trunk / LACP | display eth-trunk、display lacp statistics |
| iStack / CSS | display stack、display css、产品支持的双活检测状态查询 |
| QoS | display traffic policy user-defined、display traffic-policy applied-record、设备支持的队列统计命令 |

---

## 十、课后自测

1. 为什么两台核心之间有冗余链路时，不能简单地把所有二层端口都设置为转发？
2. MSTP 实例 1 和实例 2 分别映射 VLAN 10 和 VLAN 20，可以带来什么好处？
3. 为什么 VLAN 10 的 MSTP 根桥最好与 VRRP 10 的 Master 对齐？
4. CORE-A 的上行接口断开，但设备本身仍然运行，为什么 VRRP 可能需要跟踪上行接口？
5. VRRP 跟踪发生后，MSTP 根桥会自动变化吗？为什么？
6. BFD 会话 Down 后，为什么还要检查 OSPF / BGP、路由表和 FIB？
7. Eth-Trunk 为什么不保证单条 TCP 流获得所有成员链路的总带宽？
8. 普通两台独立核心交换机之间，为什么不能默认使用跨设备 Eth-Trunk？
9. iStack 和 CSS 的适用设备有什么区别？为什么必须核对型号和软件版本？
10. 流量监管和流量整形分别怎样处理超过目标速率的报文？
11. DSCP 标记已经改变，为什么下游设备仍可能没有按预期优先转发？
12. 怎样通过低于和高于目标速率的两组流量测试证明 QoS 生效？

如果能解释“故障现象 → 对应机制 → 检查命令 → 预期状态 → 修复方向”，就可以进入双核心双出口综合实验。

---

## 参考资料

以下资料用于核对协议原理和功能边界。具体命令、参数和特性支持仍需以目标型号和 VRP 版本的配置指南为准。

- [华为：什么是 STP / MSTP？](https://info.support.huawei.com/info-finder/encyclopedia/zh/STP.html)
- [华为：什么是 VRRP？](https://info.support.huawei.com/info-finder/encyclopedia/zh/VRRP.html)
- [华为：什么是 BFD？](https://info.support.huawei.com/info-finder/encyclopedia/zh/BFD.html)
- [华为：什么是 Eth-Trunk？](https://info.support.huawei.com/info-finder/encyclopedia/zh/Eth-trunk.html)
- [华为：什么是堆叠？](https://info.support.huawei.com/info-finder/encyclopedia/zh/%E5%A0%86%E5%8F%A0.html)
- [华为：什么是 CSS？](https://info.support.huawei.com/info-finder/encyclopedia/zh/CSS.html)
- [华为：什么是 QoS？](https://info.support.huawei.com/info-finder/encyclopedia/zh/QoS.html)

**版本和实测提醒：** 本章用于 HCIP 学习和实验规划。不同 S 系列、CloudEngine、AR 型号以及不同 VRP 版本的 MSTP、VRRP、BFD、Eth-Trunk、堆叠、CSS 和 QoS 命令及特性支持可能不同。没有提供 eNSP、EVE-NG 或真实设备的运行记录时，本文配置属于示例，不代表已经实测通过。


---

## 附录 A：园区高可用与 QoS 命令逐条注释版

命令块中只保留 CLI 指令，详细中文注释放在表格中。配置前先确认设备型号、VRP 版本、端口角色和 VLAN 规划；两端设备必须按同一设计核对。

### A.1 MSTP：先统一区域参数，再规划每个实例的根桥

**场景：** VLAN 10 使用 MSTI 1，VLAN 20 使用 MSTI 2。CORE-A 是 MSTI 1 主根，CORE-B 是 MSTI 2 主根。

**在接入交换机和两台核心交换机分别配置相同的 MST 区域参数：**

~~~text
system-view
stp mode mstp
stp region-configuration
 region-name CAMPUS
 revision-level 1
 instance 1 vlan 10
 instance 2 vlan 20
 active region-configuration
quit
return
~~~

逐条解释：

| 命令 | 作用 |
|---|---|
| stp mode mstp | 将生成树模式设置为 MSTP |
| stp region-configuration | 进入 MST 区域配置视图 |
| region-name CAMPUS | 设置区域名称；区域内设备必须一致 |
| revision-level 1 | 设置修订级别；区域内设备必须一致 |
| instance 1 vlan 10 | 将 VLAN 10 映射到 MSTI 1 |
| instance 2 vlan 20 | 将 VLAN 20 映射到 MSTI 2 |
| active region-configuration | 激活当前区域配置；未激活的修改不能按预期生效 |

**在 CORE-A 配置根桥角色：**

~~~text
system-view
stp instance 1 root primary
stp instance 2 root secondary
return
~~~

**在 CORE-B 配置相反角色：**

~~~text
system-view
stp instance 1 root secondary
stp instance 2 root primary
return
~~~

说明：
- primary 表示该实例优先成为根桥，secondary 表示备用根桥规划。
- 这两条命令不能代替区域参数一致性检查。
- 根桥选择还会受到设备优先级、桥 ID 和链路状态影响。
- 终端接入口可按实际设备支持情况配置边缘端口；连接交换机的上联端口不能误设为边缘端口。

**验证命令：**

~~~text
display stp brief
display stp region-configuration
display stp instance 1
display stp instance 2
~~~

重点看：
1. 三台交换机的区域名称、修订级别和 VLAN-to-instance 映射是否一致。
2. CORE-A 是否为 MSTI 1 根桥，CORE-B 是否为 MSTI 2 根桥。
3. 接入交换机到两台核心的端口角色和转发状态是否符合设计。
4. 不要只看整机 STP 状态；必须按实例检查。

### A.2 VRRP：虚拟网关主备与上行跟踪

**场景：** VLAN 10 的虚拟网关为 10.10.10.254，CORE-A 正常承担 Master。以下配置在 CORE-A 的 Vlanif10 上执行。

~~~text
system-view
interface Vlanif 10
 ip address 10.10.10.2 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.254
 vrrp vrid 10 priority 120
 vrrp vrid 10 preempt-mode timer delay 20
 vrrp vrid 10 track interface GigabitEthernet 0/0/2 reduced 30
quit
return
~~~

逐条解释：

| 命令 | 作用 |
|---|---|
| interface Vlanif 10 | 进入 VLAN 10 的三层网关接口 |
| ip address ... | 配置 CORE-A 的真实网关接口地址，不是虚拟 IP |
| vrrp vrid 10 virtual-ip ... | 创建 VRID 10 的虚拟网关地址，终端默认网关使用它 |
| priority 120 | 设置本设备的 VRRP 优先级；常见默认值为 100，数值高的一方通常优先 |
| preempt-mode timer delay 20 | 配置抢占延迟，避免链路刚恢复时过早抢回 Master；具体支持以版本为准 |
| track interface ... reduced 30 | 跟踪指定上行接口；接口故障时将本组优先级降低 30 |

CORE-B 的 Vlanif10 也要加入同一个 VRID，并使用相同虚拟 IP，但真实接口地址必须唯一，优先级按主备设计设置。VLAN 20 应使用独立 VRID 和虚拟 IP。

**验证命令：**

~~~text
display vrrp brief
display vrrp
display interface brief
display ip routing-table
~~~

预期：
- 正常状态下，VLAN 10 的 CORE-A 为 Master，CORE-B 为 Backup。
- 受跟踪的上行接口 Down 后，CORE-A 优先级降低；如果低于 CORE-B，CORE-B 应接管 Master。
- 只有在确认虚拟网关角色切换、ARP/MAC 更新和终端业务恢复后，才能判定切换成功。

注意：VRRP 只负责虚拟网关主备，不会自动改变 MSTP 根桥。故障切换后要重新检查二层路径是否绕行。

### A.3 Eth-Trunk / LACP：把成员口加入同一逻辑链路

**在 CORE-A 和 CORE-B 两端分别配置，Eth-Trunk 编号和成员端口规划要对应。**

~~~text
system-view
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
interface GigabitEthernet 0/0/23
 eth-trunk 1
quit
interface GigabitEthernet 0/0/24
 eth-trunk 1
quit
return
~~~

逐条解释：
- interface Eth-Trunk 1：创建逻辑聚合接口。
- mode lacp-static：使用静态 LACP 协商模式；两端模式和设计必须一致。
- port link-type trunk：将逻辑聚合接口设置为 Trunk。
- port trunk allow-pass vlan 10 20：允许 VLAN 10、20 通过。
- eth-trunk 1：把物理端口加入 Eth-Trunk 1。
- 成员接口速率、双工、介质类型和其他二层属性必须满足聚合要求；不要让同一成员口同时承担冲突的独立配置。

**验证命令：**

~~~text
display eth-trunk 1
display interface Eth-Trunk 1
display lacp statistics
display interface brief
~~~

判断：
- Eth-Trunk 逻辑接口状态正常。
- 预期成员端口处于 Selected / 活动状态。
- 两端成员数量、链路速率和聚合参数一致。
- 断开一条成员链路后，剩余成员仍能承载业务；单条流量不保证获得全部成员带宽。

### A.4 QoS MQC：分类、动作、策略和接口应用四步

**场景：** 把来自 10.10.10.0/24 的办公流量标记为 DSCP AF31。以下是结构示例，不代表该标记一定适合所有业务。

~~~text
system-view
acl number 3000
 rule 5 permit ip source 10.10.10.0 0.0.0.255
quit
traffic classifier OFFICE operator or
 if-match acl 3000
quit
traffic behavior OFFICE-MARK
 remark dscp af31
quit
traffic policy CAMPUS-QOS
 classifier OFFICE behavior OFFICE-MARK
quit
interface GigabitEthernet 0/0/1
 traffic-policy CAMPUS-QOS inbound
quit
return
~~~

逐条解释：

| 命令 | 作用 |
|---|---|
| acl number 3000 | 创建高级 ACL 3000，用于匹配业务流量 |
| rule 5 permit ip source ... | 匹配源地址属于办公网段的 IP 报文 |
| traffic classifier OFFICE operator or | 创建流分类器；operator or 表示多个匹配条件之间按 OR 关系处理 |
| if-match acl 3000 | 将 ACL 3000 作为分类条件 |
| traffic behavior OFFICE-MARK | 创建流行为 |
| remark dscp af31 | 将命中流量的 DSCP 标记为 AF31 |
| traffic policy CAMPUS-QOS | 创建流策略 |
| classifier ... behavior ... | 把分类器与对应行为绑定 |
| traffic-policy ... inbound | 在接口入方向应用流策略 |

方向说明：
- inbound 表示报文进入该接口时执行策略。
- 如果业务实际从另一个方向进入设备，策略可能不会命中。
- ACL 匹配计数、流分类计数和行为计数应一起检查，不能只凭配置存在判断策略生效。
- AF31 是标记示例；实际 DSCP 应由业务等级、信任边界和全网 QoS 映射共同决定。

**验证：**
- 查看 ACL 匹配计数。
- 查看流策略是否应用到目标接口及方向。
- 查看分类、行为和队列统计。
- 在可控流量条件下分别测试低于和高于目标速率的情况。
- 对比策略前后的丢包、时延、抖动和队列变化。

不同设备的 QoS 显示命令和队列能力有差异。先使用设备命令帮助确认 display traffic-policy、display traffic behavior 和队列统计相关命令。

### A.5 配置变更与回滚原则

1. 先保存变更前的完整配置和关键状态输出。
2. 一次只改一个机制，例如只改 VRRP 跟踪，不同时改 MSTP、OSPF 和 QoS。
3. 验证通过后再进行下一项。
4. 回滚时只撤销本次新增或修改的配置，不要对整台设备执行大范围 undo。
5. 对 VRRP、MSTP、Eth-Trunk 和 QoS 的变更，必须验证终端真实业务，不可只看协议状态。

常见的定点撤销形式如下，实际执行前必须确认对象确实由本次变更新增：

~~~text
system-view
interface GigabitEthernet 0/0/1
 undo traffic-policy CAMPUS-QOS inbound
quit
return
~~~

该示例只撤销指定接口入方向的流策略，不会删除 ACL、classifier 或 behavior 对象。若这些对象仍被其他接口或策略引用，不应继续删除。

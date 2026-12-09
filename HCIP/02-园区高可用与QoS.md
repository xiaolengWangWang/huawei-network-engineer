# 02 园区高可用与 QoS

这一章回答两个现场问题：

1. 核心交换机、上联链路或网关坏了，用户为什么会断网？怎样让备用路径接上？
2. 网络带宽不够时，为什么语音和控制流量可能被大文件下载挤掉？QoS 怎样给不同业务安排通行顺序？

先把技术分工记住：

- **MSTP**：防止二层网络形成环路，同时允许不同 VLAN 使用不同的树。
- **VRRP**：给终端提供一个可以切换的虚拟默认网关。
- **BFD**：快速发现两台设备之间的转发路径是否异常，并通知上层协议。
- **Eth-Trunk / LACP**：把相邻设备之间的多条物理链路组成一条逻辑链路。
- **iStack / CSS**：把多台支持该特性的交换机虚拟成一台逻辑设备。
- **QoS**：识别不同业务，在拥塞时控制速率、排队和转发优先级。

这些技术解决的问题不同，不能互相替代。

---

## 一、先看现场：园区网络为什么需要高可用？

想象一个园区网络：

- 办公电脑、摄像头和生产设备接在接入交换机上。
- 接入交换机分别连接两台核心交换机。
- 两台核心交换机之间有互联链路。
- 两台核心交换机分别连接不同的上联出口。
- 终端把核心交换机提供的网关地址配置为默认网关。

如果只有一台核心交换机，核心设备坏了，整片区域可能失去网关。如果只有一条上联链路，链路断了，设备本身还在运行，业务也可能出不去。如果接入交换机到两台核心都有链路，但没有正确的二层防环机制，可能出现广播报文绕圈、MAC 地址漂移和网络拥塞。

因此要分别解决四件事：

1. **二层不能绕圈**：用 MSTP 等机制控制冗余链路的转发状态。
2. **网关不能只有一个**：用 VRRP 提供虚拟网关和主备切换。
3. **故障不能发现得太慢**：必要时用 BFD 加快路径故障检测。
4. **链路和设备要有冗余**：用 Eth-Trunk、iStack 或 CSS 等方式提升链路或设备可靠性。

## 二、双核心园区拓扑：把每项技术放在正确的位置

~~~mermaid
flowchart TB
    ISP1["出口 ISP-A"] --- CORE_A["核心 Core-A"]
    ISP2["出口 ISP-B"] --- CORE_B["核心 Core-B"]
    CORE_A <-->|"核心互联<br/>Eth-Trunk（按设计启用）"| CORE_B
    CORE_A ---|"上联链路 A<br/>MSTP MSTI 1 / VLAN 10<br/>VRRP Master"| ACCESS["接入交换机"]
    CORE_B ---|"上联链路 B<br/>MSTP MSTI 2 / VLAN 20<br/>VRRP Master"| ACCESS
    ACCESS --- USERS["办公终端 / 摄像头 / 生产设备"]
~~~

这是传统双核心、双上联的逻辑示意图，不是要求把所有场景都按同一种方式布线。接入到两台独立核心的两条链路通常由 MSTP 控制转发；如果两台核心已经组成支持跨设备聚合的堆叠或集群，则可以采用跨设备 Eth-Trunk，设计和转发机制会不同。

### 1. VLAN、MSTP 实例和 VRRP 网关怎样配合？

假设：

| 业务 | VLAN | MSTP 实例 | 希望承担主要转发的核心 | VRRP 主网关 |
|---|---:|---:|---|---|
| 办公网络 | 10 | MSTI 1 | Core-A | Core-A |
| 生产网络 | 20 | MSTI 2 | Core-B | Core-B |

这是一种常见的流量分担设计：

- VLAN 10 的 MSTP 实例优先沿 Core-A 方向转发，VRRP Master 也放在 Core-A。
- VLAN 20 的 MSTP 实例优先沿 Core-B 方向转发，VRRP Master 也放在 Core-B。

**MSTP 根桥与 VRRP Master 对齐，是减少流量绕行的设计建议，不是协议强制要求。**

如果 VLAN 10 的二层转发路径先到 Core-B，但 VLAN 10 的 VRRP Master 在 Core-A，报文可能需要经过核心互联链路再到网关。这通常会增加路径长度、占用互联带宽，并使故障定位更复杂。它不等于一定产生环路。

### 2. MSTP：有备用链路，但不能让报文绕圈

MSTP（Multiple Spanning Tree Protocol，多生成树协议）解决二层环路问题。

交换机之间存在冗余链路时，如果所有链路都无条件转发，广播帧可能在环路中反复传播。MSTP 通过 BPDU 选举根桥、根端口和指定端口，让每个生成树实例形成无环的转发拓扑。

MSTP 的特点：

- 一个实例可以对应一个或多个 VLAN。
- 不同实例可以选择不同的根桥和转发路径。
- 不同 VLAN 组可以沿不同路径转发，实现二层流量分担。
- 故障后重新计算端口角色，启用备用路径。

~~~mermaid
flowchart TD
    A["交换机交换 BPDU"] --> B["比较桥 ID，选举根桥"]
    B --> C["非根交换机选择根端口"]
    C --> D["每个网段选择指定端口"]
    D --> E{"端口是否属于当前实例的转发树？"}
    E -- "是" --> F["转发用户数据"]
    E -- "否" --> G["备用 / 阻塞状态，不转发普通用户数据"]
    F --> H["链路或设备发生故障"]
    G --> H
    H --> I["重新计算拓扑和端口角色"]
    I --> J["备用路径具备转发条件"]
~~~

#### MSTP 区域配置要一致

同一个 MSTP 区域内的交换机，需要核对：

- region-name：区域名称。
- revision-level：修订级别。
- VLAN 到 MSTI 的映射关系。
- 配置是否已经激活。

如果这些参数不一致，设备可能不在同一个 MSTP 区域中工作，实际拓扑和预期的实例根桥就可能不同。

配置结构示例：

~~~text
stp mode mstp
stp region-configuration
 region-name CAMPUS
 revision-level 1
 instance 1 vlan 10 20
 instance 2 vlan 30 40
 active region-configuration
quit
~~~

在 Core-A 上，可以让 MSTI 1 优先使用本机作为根桥，让 MSTI 2 由另一台核心承担：

~~~text
stp instance 1 root primary
stp instance 2 root secondary
~~~

Core-B 则按相反方向规划。根桥主备命令要结合设备型号和版本确认，不要在没有核对区域映射的情况下直接复制。

验证命令：

~~~text
display stp brief
display stp region-configuration
display stp instance 1 brief
display stp instance 2 brief
~~~

重点检查：

- 当前根桥是不是规划中的核心。
- 每个实例的端口是 Forwarding 还是 Alternate / Discarding。
- VLAN 是否映射到正确实例。
- 故障切换后，备用链路是否进入预期转发状态。

### 3. VRRP：给终端一个不会轻易变化的默认网关

VRRP（Virtual Router Redundancy Protocol，虚拟路由冗余协议）把多台三层设备组成一个备份组，对终端提供同一个虚拟 IP 地址。

终端只需要配置虚拟 IP 作为默认网关，不需要知道当前是哪台核心在承担网关工作。

- **Master**：当前负责转发发往虚拟网关的流量。
- **Backup**：监听 Master 的通告，在 Master 故障后参与接管。
- **Virtual IP**：终端使用的虚拟网关地址。
- **Priority**：用于决定谁更适合成为 Master。

~~~mermaid
sequenceDiagram
    participant PC as 终端
    participant A as Core-A / Master
    participant B as Core-B / Backup
    PC->>A: 发往虚拟网关的流量
    A-->>PC: 使用虚拟 MAC 响应
    A-->>B: 周期发送 VRRP 通告
    Note over A: 上联或设备发生故障
    A--xB: 通告中断或优先级下降
    B->>B: 根据优先级和抢占规则接管
    B-->>PC: 发送免费 ARP 更新邻居表
    PC->>B: 后续流量发给新的 Master
~~~

#### 为什么要做上行接口跟踪？

如果 Core-A 仍然运行，但它连接 ISP-A 的上行接口已经断开，终端可能还在把流量交给 Core-A。此时只检测核心设备是否在线是不够的。

VRRP 可以跟踪上行接口或路由状态。当被跟踪对象异常时，Master 的优先级降低；如果降低后低于 Backup，Backup 就可以接管。

示例：

~~~text
interface Vlanif10
 ip address 10.10.10.2 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.1
 vrrp vrid 10 priority 120
 vrrp vrid 10 track interface GigabitEthernet 0/0/1 reduced 30
~~~

假设 Core-A 的优先级为 120，Core-B 为 100。Core-A 上联接口故障后降低 30，优先级变为 90，低于 Core-B，便具备触发主备切换的条件。

注意：

- reduced 数值必须结合备用设备的优先级计算。
- 还要检查抢占模式和抢占延迟。
- 只跟踪接口不能覆盖所有非直连路径故障；必要时跟踪路由或使用 BFD 联动。
- 设备、版本和 VRRP 特性不同，跟踪方式及命令参数可能不同。

验证命令：

~~~text
display vrrp brief
display vrrp
display current-configuration interface Vlanif10
~~~

### 4. BFD：更快发现链路或转发路径异常

BFD（Bidirectional Forwarding Detection，双向转发检测）可以理解成两台设备之间持续进行的快速探测。

双方建立 BFD 会话后，会按照协商参数周期性发送 BFD 报文。如果在约定的检测时间内没有收到对端报文，BFD 会话就会进入 Down 状态，并通知关联的上层协议。

BFD 的作用是**发现故障**，不是自己决定业务最终走哪条路。

~~~mermaid
flowchart TD
    A["建立 BFD 会话"] --> B["双方按协商间隔发送 BFD 报文"]
    B --> C{"检测时间内收到对端报文？"}
    C -- "是" --> D["BFD 保持 Up"]
    D --> B
    C -- "否" --> E["BFD 进入 Down"]
    E --> F["通知关联的上层协议或跟踪机制"]
    F --> G["撤销失效路径 / 降低 VRRP 优先级等"]
    G --> H["重新计算路由或进行网关切换"]
    H --> I["更新 FIB，业务走备用路径"]
~~~

#### BFD 检测时间不等于业务恢复时间

业务恢复过程通常包含多个阶段：

1. BFD 检测到报文丢失。
2. BFD 把 Down 状态通知给上层协议或关联机制。
3. 上层协议撤销失效邻居或路由，或者触发网关优先级调整。
4. 设备计算新的路径。
5. 新路径下发到 FIB。
6. 必要时更新 ARP、MAC 表项，业务流量恢复。

因此，**BFD 故障检测时间只是业务恢复过程的一部分**，不是端到端业务恢复时间。

**端到端业务恢复时间 = 故障检测 + 协议处理 + 路径计算 + FIB 更新 + 必要的二层邻居更新。**

不能只看 BFD 配置了 100ms，就认定业务一定在 100ms 内恢复。CPU 负载、设备能力、协议联动和链路状态都会影响实际结果。

OSPF 联动示例：

~~~text
ospf 1
 bfd all-interfaces enable
~~~

也可以按设备支持情况在接口上单独启用：

~~~text
interface GigabitEthernet 0/0/0
 ospf bfd enable
~~~

验证命令：

~~~text
display ospf bfd session all
display ospf peer brief
display ospf routing
display ip routing-table
~~~

测试时分别记录 BFD Down 时间、路由撤销时间、FIB 路径变化时间和端到端丢包恢复时间。

### 5. Eth-Trunk / LACP：多条物理链路组成一条逻辑链路

Eth-Trunk 是链路聚合接口。把相邻两台设备之间的多条物理链路加入同一个聚合组，对上层呈现一条逻辑链路。

它主要解决三个问题：

- 增加多条链路共同承载流量的总带宽。
- 一条成员链路故障时，其他活动成员可以继续转发。
- 多条成员链路可以根据 Hash 结果分担不同数据流。

LACP（Link Aggregation Control Protocol，链路聚合控制协议）负责协商哪些成员接口可以加入聚合组，并在链路状态变化时调整活动成员。

~~~mermaid
flowchart TD
    A["创建 Eth-Trunk 聚合接口"] --> B["把物理接口加入聚合组"]
    B --> C{"是否使用 LACP？"}
    C -- "是" --> D["两端交换 LACPDU 并协商成员"]
    C -- "否" --> E["按手工模式配置成员"]
    D --> F["确认活动 / 非活动成员"]
    E --> G["按手工配置参与转发"]
    F --> H["根据 Hash 选择成员链路"]
    G --> H
    H --> I["成员链路故障"]
    I --> J["移除故障成员或调整活动成员"]
    J --> K["剩余可用成员继续承载流量"]
~~~

一个常见误区：**Eth-Trunk 的总带宽不等于单条业务流的带宽。**

很多设备按源/目的 MAC、IP 或端口等信息做 Hash，同一条流通常固定从一个成员链路转发。多条不同业务流才能更充分地利用多个成员链路。

LACP 与手工模式的区别：

| 对比 | 手工模式 | LACP 模式 |
|---|---|---|
| 成员形成 | 由人工配置 | 两端通过 LACPDU 协商 |
| 链路故障 | 可切换到剩余活动链路 | 可调整活动成员 |
| 错接检测 | 能力有限 | 可根据协商信息识别不符合聚合条件的成员 |
| 使用建议 | 对端不支持 LACP 时考虑 | 两端都支持时通常优先考虑 |

配置结构示例：

~~~text
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20 30
 trunkport GigabitEthernet 0/0/23 to 0/0/24
~~~

这只是常见 S 系列 VRP 配置结构，成员接口数量、端口速率、双工、VLAN 和聚合模式要按设备要求核对。

验证命令：

~~~text
display eth-trunk 1
display interface Eth-Trunk 1
display interface GigabitEthernet 0/0/23
~~~

重点看：

- 聚合接口是否 Up。
- 成员接口是否都处于预期状态。
- 两端聚合模式、成员链路和 VLAN 配置是否一致。
- 流量是否按预期分担。

Eth-Trunk 只解决相邻设备之间的链路聚合，不会自动解决整个园区网络的二层环路。它也不能在两台互不具备跨设备聚合能力的独立核心交换机之间，直接当作一条跨设备聚合链路使用。

### 6. iStack / CSS：多台交换机看起来像一台设备

堆叠或集群技术可以把多台支持该特性的交换机虚拟成一台逻辑设备。

- **iStack / Stack**：常见于支持堆叠的盒式交换机。
- **CSS**：常见于支持 CSS 的框式园区交换机。
- 具体名称、硬件要求、成员数量和配置方式取决于设备系列及软件版本。

它的价值：

- 从一个逻辑设备统一管理多个成员。
- 多成员之间可以做设备级冗余。
- 支持跨成员的链路聚合时，可以让接入设备通过多条物理链路连接到不同成员。
- 在适合的组网中，可以简化原本依赖 MSTP、VRRP 的部分配置。

但不能把堆叠或 CSS 理解成“从此不需要防环和故障保护”：

- 设备外部仍可能存在二层环路，仍要根据拓扑设计生成树或其他防环机制。
- 堆叠链路本身需要冗余设计。
- 要考虑成员故障、主备切换、堆叠分裂和双主检测（DAD）等场景。
- 只有明确支持跨设备聚合的型号和版本，才能按跨设备 Eth-Trunk 设计。

验证时，使用目标型号支持的 Stack / CSS 状态命令，检查成员数量、主备角色、堆叠链路、分裂检测状态和跨设备聚合状态。不同系列命令不完全相同，不要直接套用其他型号的命令。

### 7. 五种高可用技术怎样分工？

| 技术 | 它解决什么问题 | 它不负责什么 | 重点验证 |
|---|---|---|---|
| MSTP | 二层防环、不同实例的转发路径 | 不负责三层默认网关选举 | 根桥、实例、端口角色 |
| VRRP | 虚拟网关主备切换 | 不负责所有链路的故障检测 | Master、Backup、跟踪状态 |
| BFD | 快速发现双向转发路径故障 | 不独立完成路由计算和业务切换 | BFD Up/Down、联动对象 |
| Eth-Trunk / LACP | 相邻设备间链路聚合和成员切换 | 不负责全网二层防环 | 聚合状态、活动成员、流量计数 |
| iStack / CSS | 多设备逻辑虚拟化和成员冗余 | 不代表外部网络所有环路自动消失 | 成员、主备、链路、DAD |

---

### 8. 高可用常见故障：从现象定位到具体技术

| 技术 | 常见现象 | 先检查 | 常见原因 |
|---|---|---|---|
| MSTP | 某个 VLAN 走错核心，或备用链路一直不转发 | display stp brief、display stp region-configuration、对应 MSTI 的端口角色 | 区域名 / 修订级别 / VLAN 映射不一致，根桥规划错误，链路代价不符合预期 |
| VRRP | Master 上联断开，但 Backup 没有接管 | display vrrp brief、接口跟踪配置、优先级和抢占模式 | 没有跟踪上联，reduced 不足以低于 Backup，抢占模式或延迟与预期不同 |
| BFD | 会话频繁 Up / Down，或 Down 后路由没有变化 | display ospf bfd session all、关联的 OSPF / BGP / 静态路由状态 | 检测间隔过于激进、链路丢包、BFD 没有关联到需要响应的上层协议 |
| Eth-Trunk / LACP | 聚合接口 Up，但某个成员没有参与转发 | display eth-trunk 1、成员接口配置和两端 LACP 状态 | 两端聚合模式 / Key / VLAN / 速率配置不一致，成员错接或被选为非活动 |
| iStack / CSS | 成员未加入、主备角色异常或出现双主风险 | 对应产品的 Stack / CSS 状态、堆叠链路和 DAD 状态 | 成员 ID 冲突、版本不兼容、堆叠链路故障、双主检测缺失或不通 |

排查时先确认控制协议状态，再检查实际转发路径和业务丢包。仅看到 VRRP Master、BFD Up 或 Eth-Trunk Up，不能单独证明端到端业务已经恢复。

## 三、QoS：带宽不够时，怎样让重要业务先走？

### 1. 先看问题：为什么网络通了，语音和控制业务还是卡？

假设一条出口带宽为 100 Mbit/s：

- 语音和实时控制需要稳定、低时延。
- 视频会议需要较稳定的吞吐。
- 普通办公和网页访问可以容忍一定排队。
- 大文件下载可以等待更长时间。

如果所有数据包都不区分优先级，拥塞时就只能按队列的默认处理方式转发，实时业务可能被大量普通流量挤压。

QoS（Quality of Service，服务质量）不是凭空增加带宽，而是识别流量，并在资源不足时按策略分配资源。

### 2. QoS 处理流程

~~~mermaid
flowchart TD
    A["报文进入设备"] --> B["流量分类<br/>ACL / VLAN / DSCP / 802.1p"]
    B --> C["优先级信任或重新标记"]
    C --> D["流量监管<br/>超速丢弃或重标记"]
    D --> E["流量整形<br/>缓存突发并平滑发送"]
    E --> F["映射到出口队列"]
    F --> G["队列调度<br/>SP / WRR / DRR 等"]
    G --> H{"出口是否拥塞？"}
    H -- "否" --> I["按队列规则发送"]
    H -- "是" --> J["拥塞管理 / 拥塞避免"]
    J --> K["排队、主动丢弃或尾丢弃"]
    K --> I
    I --> L["报文离开接口"]
~~~

这是帮助理解的概念流程。真实设备的硬件处理顺序、支持的调度算法和统计位置可能不同，要以对应产品的 QoS 配置指南为准。

### 3. 流量分类与标记：先认出这是什么业务

分类就是给数据包分组。常见匹配条件包括：

- ACL：源 IP、目的 IP、协议和端口。
- VLAN ID：根据 VLAN 区分业务。
- 802.1p：以太网帧中的优先级。
- DSCP：IP 报文中的差分服务标记。

标记就是给报文设置优先级，方便后续设备识别。

例如：

| 业务 | 识别方法示例 | 处理思路 |
|---|---|---|
| 语音 | 专用 VLAN 或 DSCP EF | 设置较高优先级，控制最大占用 |
| 视频会议 | 指定 VLAN / DSCP | 保证合理带宽和排队权重 |
| 普通办公 | 用户网段 ACL | 使用普通队列 |
| 大文件传输 | 指定服务器或业务网段 | 限制突发，避免挤占实时业务 |

**信任边界要规划好。** 如果接入终端可以随便把自己的报文标成最高优先级，网络就可能被错误标记的流量占满。应决定在哪个入口信任 DSCP 或 802.1p，在哪些入口重新标记。

### 4. 监管与整形：超过速率时，丢弃还是排队？

两者都可以限制流量，但处理方式不同。

| 对比 | 流量监管 Policing / CAR | 流量整形 Shaping / GTS |
|---|---|---|
| 超过目标速率 | 可以丢弃或重标记超额报文 | 通常先缓存，再按设定速率发送 |
| 是否增加排队时延 | 通常不会为了等待发送而长时间缓存 | 会增加排队时延 |
| 缓冲区满时 | 超额报文按策略处理 | 仍可能丢弃 |
| 常见用途 | 控制用户或业务不能超过约定速率 | 平滑突发流量，匹配下游链路能力 |

简单理解：

- 监管像收费站限流，超出额度的车可能被拦下或改走低优先级通道。
- 整形像在收费站前排队，车辆先等一等，再按设定速度通过。

### 5. 队列调度：谁先走，谁多分一点带宽？

流量进入出口队列后，设备需要决定发送顺序。

常见方式：

- **SP（Strict Priority，严格优先级）**：优先队列有数据时先发送优先队列。优先级设置过多或不设限，可能让低优先级队列长期得不到服务。
- **WRR（Weighted Round Robin，加权轮询）**：按权重轮流分配发送机会。
- **DRR（Deficit Round Robin，赤字轮询）**：通过权重和额度分配不同队列的发送机会。
- **WFQ（Weighted Fair Queuing，加权公平排队）**：按权重提供相对公平的带宽分配，具体实现和支持范围按设备确定。

拥塞避免还可以在队列完全塞满之前，根据设备支持的算法提前丢弃部分报文，减轻队列持续堆积。

### 6. 华为 VRP 流策略配置示例

下面示例把 DSCP EF 的流量识别为一个类别，并配置优先级标记、监管和统计。具体动作是否能同时配置、支持哪些参数，要按设备型号和版本确认。

~~~text
traffic classifier VOICE operator or
 if-match dscp ef
quit

traffic behavior VOICE
 remark dscp ef
 car cir 2000
 statistics enable
quit

traffic policy CAMPUS-QOS
 classifier VOICE behavior VOICE
quit

interface GigabitEthernet 0/0/1
 traffic-policy CAMPUS-QOS inbound
quit
~~~

命令解释：

- traffic classifier：定义哪些报文属于语音流量。
- if-match dscp ef：匹配 DSCP EF 标记。
- traffic behavior：定义匹配报文要执行的动作。
- remark dscp：重新设置报文 DSCP。
- car cir：配置承诺信息速率，单位和参数按设备命令参考确认。
- statistics enable：开启匹配流量的统计。
- traffic policy：把分类和行为绑定。
- traffic-policy inbound：在流量进入接口的方向应用策略。

整形配置通常需要结合出口接口和目标下游带宽规划。例如，某些 VRP 设备使用以下结构：

~~~text
interface GigabitEthernet 0/0/1
 qos gts cir 20000 cbs 375000
~~~

该命令仅用于说明 GTS 整形参数的配置形式。不同产品的单位、参数范围、支持方向和命令格式可能不同。

### 7. QoS 怎样做可重复的验证？

不要只做一次 Ping 就认定 QoS 已经生效。应在隔离测试环境中，使用可控流量测试分类、速率、队列和丢包。

建议测试步骤：

1. 先清零或记录策略和接口统计基线。
2. 发送低于目标速率的流量，例如目标 10 Mbit/s，先发送约 8 Mbit/s。
3. 记录匹配包数、通过包数、丢弃包数、接口吞吐和时延。
4. 再发送高于目标速率的流量，例如约 15 Mbit/s。
5. 观察监管是否产生超额丢弃或重标记，整形是否出现排队和时延增加。
6. 同时发送实时业务和普通业务，检查队列调度是否达到预期。
7. 反向重复测试，检查回程方向是否也存在拥塞或策略不一致。

| 测试负载 | 监管预期 | 整形预期 | 重点观察 |
|---|---|---|---|
| 低于目标速率 | 通常不应因速率超限丢弃 | 通常不会持续排队 | 匹配计数、吞吐、基础时延 |
| 高于目标速率 | 超额流量按配置丢弃或重标记 | 超额流量先排队，缓冲区满时仍可能丢弃 | 丢弃计数、队列时延、实际速率 |
| 多业务同时拥塞 | 按各业务监管规则处理 | 按队列调度规则发送 | 语音时延、队列丢弃、低优先级业务带宽 |

### 8. QoS 验证命令

~~~text
display traffic policy user-defined
display traffic classifier user-defined
display traffic behavior user-defined
display traffic policy statistics interface GigabitEthernet 0/0/1 inbound
display traffic policy statistics interface GigabitEthernet 0/0/1 outbound
display interface GigabitEthernet 0/0/1
~~~

重点检查：

- 策略是否应用在正确接口和方向。
- 分类器是否命中目标业务。
- Matched、Passed、Dropped、CAR 等计数是否符合预期。
- 接口是否出现丢包、错误、拥塞或速率异常。
- 出口队列统计是否出现持续丢弃或排队积压。

队列统计命令和可见计数器随产品系列变化。需要时按设备命令参考查看对应队列的 Enqueued、Discarded、队列长度和调度统计。

### 9. QoS 常见故障

| 现象 | 常见原因 | 先检查什么 | 处理方向 |
|---|---|---|---|
| 配置了 QoS，但业务没有命中 | ACL、DSCP、VLAN 或接口方向不匹配 | classifier、ACL、策略应用记录 | 先验证分类条件，再看统计 |
| 语音被普通下载流量挤压 | 没有正确分类，或队列优先级未配置 | DSCP / 802.1p、队列映射和调度 | 明确信任边界并配置调度 |
| 低优先级业务长期无带宽 | 严格优先队列占用过高 | 各队列发送和丢弃统计 | 限制高优先级流量，合理分配权重 |
| 速率超过目标仍然通过 | 策略未应用、匹配不到或监管方向错误 | applied-record、匹配计数、接口方向 | 确认策略实际生效的位置 |
| 速率没有超限却大量丢包 | 突发参数太小、出口队列拥塞或链路本身异常 | CBS / PBS、队列丢弃、接口统计 | 检查突发和队列容量，确认瓶颈位置 |
| 去程正常、回程卡顿 | 只在单方向配置 QoS，或返回方向存在拥塞 | 两端接口的入出方向统计 | 对去程和回程分别测量 |

---

## 四、把高可用与 QoS 放在一起理解

~~~mermaid
flowchart TD
    A["终端发出业务流量"] --> B["接入层识别 VLAN 和二层路径"]
    B --> C["MSTP / 堆叠等机制保证路径可用"]
    C --> D["VRRP 提供默认网关"]
    D --> E["BFD / 接口跟踪发现故障"]
    E --> F["路由或网关切换到可用路径"]
    F --> G["QoS 分类、标记和速率控制"]
    G --> H["出口队列调度"]
    H --> I["业务流量转发"]
~~~

高可用解决的是“路径或设备坏了，怎样继续通信”；QoS 解决的是“路径可用但资源紧张时，怎样安排业务”。

两者都要在实际链路上验证，不能只看配置是否存在。

## 五、综合验收清单

| 验收项目 | 验收方法 | 通过依据 |
|---|---|---|
| MSTP 根桥和实例 | 查看各实例根桥、端口角色 | 与 VLAN 规划一致，没有意外环路 |
| VRRP 网关 | 查看 Master / Backup，模拟主设备或上联故障 | 备用设备按预期接管，终端仍能访问网关 |
| 上行跟踪 | 断开测试上联或模拟路由失效 | 优先级按规划变化，切换结果正确 |
| BFD | 在隔离环境模拟双向路径异常 | BFD 状态变化，上层协议按设计响应 |
| Eth-Trunk | 断开一条成员链路 | 聚合接口仍可用，剩余成员继续转发 |
| iStack / CSS | 检查成员、主备、链路和分裂检测 | 成员状态符合设计，单成员故障后业务保持 |
| QoS 分类 | 发送已知 DSCP / VLAN 的测试流 | 分类统计准确命中 |
| QoS 监管和整形 | 分别发送低于、超过目标速率的流量 | 丢弃、重标记或排队行为符合配置 |
| QoS 队列 | 制造可控拥塞并同时发送多种业务 | 关键业务获得预期时延和带宽保障 |
| 双向业务 | 同时检查去程和回程 | 没有只验证单方向的问题 |

所有故障模拟都应在隔离实验环境或已批准的维护窗口执行，先记录基线，准备回滚配置，测试后恢复链路和配置。

---

## 六、课后自测

1. 两台核心交换机都在线，为什么终端仍可能无法访问默认网关？
2. MSTP 根桥和 VRRP Master 不一致时，为什么可能造成流量绕行？
3. MSTP 和 Eth-Trunk 分别解决什么问题？为什么 Eth-Trunk 不能替代全网防环？
4. VRRP Master 的上联接口断开，但设备本身还在线，怎样让 Backup 接管？
5. BFD 已经 Down，为什么业务可能还没有恢复？
6. 为什么 Eth-Trunk 的总带宽增加，不代表单条 TCP 流的带宽也增加？
7. iStack / CSS 组建完成后，为什么仍要考虑堆叠链路、分裂检测和外部环路？
8. 流量监管和流量整形的最大区别是什么？
9. 严格优先队列为什么不能无限制地放入所有业务？
10. QoS 配置后，怎样证明目标业务真正命中策略并进入预期队列？

如果能按“故障现象 → 对应技术 → 验证命令 → 实际流量结果”解释，就可以进入双核心双出口综合实验。

---

## 参考资料

- [华为：什么是 STP / MSTP？](https://info.support.huawei.com/info-finder/encyclopedia/zh/STP.html)
- [华为：什么是 VRRP？](https://info.support.huawei.com/info-finder/encyclopedia/zh/VRRP.html)
- [华为：什么是 BFD？](https://info.support.huawei.com/info-finder/encyclopedia/zh/BFD.html)
- [华为：什么是 Eth-Trunk？](https://info.support.huawei.com/info-finder/encyclopedia/zh/Eth-trunk.html)
- [华为：什么是 LACP？](https://info.support.huawei.com/info-finder/encyclopedia/zh/LACP.html)
- [华为：什么是堆叠？](https://info.support.huawei.com/info-finder/encyclopedia/zh/%E5%A0%86%E5%8F%A0.html)
- [华为：什么是 CSS？](https://info.support.huawei.com/info-finder/encyclopedia/zh/CSS.html)
- [华为：什么是 QoS？](https://info.support.huawei.com/info-finder/encyclopedia/zh/QoS.html)
- [华为：什么是流策略？](https://info.support.huawei.com/info-finder/encyclopedia/zh/%E6%B5%81%E7%AD%96%E7%95%A5.html)
- [华为：检查 BFD 会话是否震荡](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_s/cn/content/s/52_edesk_ospf_neighbors/edesk_ospf_neighbors_edesk003.html)
- [华为：检查流量监管配置](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_ar/cn/content/ar/18_edesk_regulating_does_not_effective/edesk_regulating_does_not_effective_edesk001.html)

**版本提醒：** 本章配置是常见华为 VRP 配置结构示例，不代表所有 S 系列、CloudEngine、AR 或框式交换机都支持完全相同的命令和功能。堆叠、CSS、跨设备聚合、BFD 联动和 QoS 队列能力尤其需要核对目标型号、软件版本、板卡和许可证。没有设备或模拟器运行记录的配置，不标记为实测通过。

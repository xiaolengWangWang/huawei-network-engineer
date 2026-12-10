# MPLS BGP VPN 五台设备端到端综合实验

本实验把 CE、PE、P、OSPF、MPLS LDP、MP-iBGP VPNv4 和 PE-CE OSPF 串成一条完整业务链。重点不是背命令，而是能说明路由如何传播、标签如何转发，以及怎样证明业务真正可用。

> **实验边界**：示例按常见 Huawei VRP 命令风格编写。不同产品系列、软件版本和模拟器镜像可能存在命令差异。先核对设备型号、VRP 版本和接口编号。本文没有伪造 eNSP、EVE-NG 或真实设备输出；目标镜像执行前，所有配置均属于待验证实验配置。
>
> **设备角色约束**：本实验五个节点均按 AR2220/AR2220E 路由器设计。S3700/S5700 继续用于园区交换实验，不默认承担本实验的 PE/P 角色。设备型号与版本请先按[实验平台与设备能力矩阵](00-实验平台与设备能力矩阵.md)登记。

## 1. 实验目标与验收标准

完成后应达到：

- PE1、P、PE2 的 OSPF 骨干邻居正常，三台设备的 Loopback 双向可达。
- PE1、P、PE2 的 LDP Session 达到 Operational，PE1 到 PE2 Loopback 的传输 LSP 存在。
- PE1 与 PE2 的 MP-iBGP VPNv4 地址族正常交换 VPN 路由。
- PE1、PE2 的 VPN_A 使用相同 RT 65000:100，但 RD 分别唯一。
- CE1 的 192.168.1.0/24 和 CE2 的 192.168.2.0/24 能进入各自 PE 的 VPN_A，并通过 VPNv4 互相学习。
- CE1 到 CE2、CE2 到 CE1 的业务探测都成功。
- 能通过 RT 不匹配演练，证明路由导入受 RT 控制。该演练不等于完成多租户之间的完整隔离验收。

## 2. 拓扑与地址规划

### 2.1 五台设备拓扑

![MPLS BGP VPN 五台设备拓扑](../../assets/diagrams/hcie-mpls-topology.png)

~~~mermaid
flowchart LR
    CE1["CE1<br/>192.168.1.1/24"] ---|"172.16.1.2/30 ↔ 172.16.1.1/30"| PE1["PE1<br/>Lo0 1.1.1.1<br/>VPN_A"]
    PE1 ---|"10.0.12.1/30 ↔ 10.0.12.2/30"| P["P<br/>Lo0 2.2.2.2"]
    P ---|"10.0.23.1/30 ↔ 10.0.23.2/30"| PE2["PE2<br/>Lo0 3.3.3.3<br/>VPN_A"]
    PE2 ---|"172.16.2.1/30 ↔ 172.16.2.2/30"| CE2["CE2<br/>192.168.2.1/24"]
    PE1 -.->|"MP-iBGP VPNv4<br/>RT 65000:100"| PE2
~~~

### 2.2 地址和协议规划表

| 设备 | 接口 | 对端 | 本端地址 | 协议 / 用途 |
|---|---|---|---|---|
| CE1 | GE0/0/0 | PE1 GE0/0/0 | 172.16.1.2/30 | PE-CE OSPF 100 |
| CE1 | LoopBack0 | — | 192.168.1.1/24 | 客户业务网段 |
| PE1 | GE0/0/0 | CE1 GE0/0/0 | 172.16.1.1/30 | 绑定 VPN_A |
| PE1 | GE0/0/1 | P GE0/0/0 | 10.0.12.1/30 | 骨干 OSPF 1、MPLS、LDP |
| PE1 | LoopBack0 | — | 1.1.1.1/32 | 骨干 Router ID、LDP LSR ID、BGP 源地址 |
| P | GE0/0/0 | PE1 GE0/0/1 | 10.0.12.2/30 | 骨干 OSPF 1、MPLS、LDP |
| P | GE0/0/1 | PE2 GE0/0/0 | 10.0.23.1/30 | 骨干 OSPF 1、MPLS、LDP |
| P | LoopBack0 | — | 2.2.2.2/32 | 骨干 Router ID、LDP LSR ID |
| PE2 | GE0/0/0 | P GE0/0/1 | 10.0.23.2/30 | 骨干 OSPF 1、MPLS、LDP |
| PE2 | GE0/0/1 | CE2 GE0/0/0 | 172.16.2.1/30 | 绑定 VPN_A |
| PE2 | LoopBack0 | — | 3.3.3.3/32 | 骨干 Router ID、LDP LSR ID、BGP 源地址 |
| CE2 | GE0/0/0 | PE2 GE0/0/1 | 172.16.2.2/30 | PE-CE OSPF 100 |
| CE2 | LoopBack0 | — | 192.168.2.1/24 | 客户业务网段 |

### 2.3 VPN 参数

| 参数 | PE1 | PE2 | 说明 |
|---|---|---|---|
| VPN 实例 | VPN_A | VPN_A | 两端业务实例名称一致 |
| RD | 65000:1 | 65000:2 | 必须唯一，用于区分 VPNv4 路由 |
| Export RT | 65000:100 | 65000:100 | 导出路由携带的 RT |
| Import RT | 65000:100 | 65000:100 | 两端互相导入该 RT |
| BGP AS | 65000 | 65000 | PE 间 MP-iBGP |
| 骨干 OSPF | Process 1 / Area 0 | Process 1 / Area 0 | 只承载公网 Loopback 和 PE-P 链路 |
| PE-CE OSPF | Process 100 / Area 0 | Process 100 / Area 0 | 运行在 VPN_A 中 |

### 2.4 开始前核对接口

拓扑图中的 GE0/0/0、GE0/0/1 是逻辑编号示例。不同设备可能显示为 GE、XGE 或其他接口名称。先在每台设备执行只读命令，确认真实接口：

~~~text
display version
display device
display interface brief
display ip interface brief
display current-configuration
~~~

**不要在接口编号未核实前整段粘贴配置。** 若实际接口不同，只替换对应接口名称，不要随意改变地址规划。

## 3. 先理解路由和报文怎么走

### 3.1 控制平面：路由如何到达对端

~~~mermaid
flowchart TD
    A["CE1 发布 192.168.1.0/24<br/>PE-CE OSPF 100"] --> B["PE1 VPN_A 路由表"]
    B --> C["PE1 将 OSPF 路由引入 VPNv4"]
    C --> D["MP-iBGP VPNv4 发送路由<br/>携带 RD / RT / VPN 服务标签"]
    D --> E["PE2 检查 RT 并导入 VPN_A"]
    E --> F["PE2 将 VPN 路由引入 PE-CE OSPF 100"]
    F --> G["CE2 学到 192.168.1.0/24"]
~~~

反方向也要完成同样过程，CE2 的 192.168.2.0/24 必须能够回到 CE1。

### 3.2 数据平面：报文如何穿过 MPLS 骨干

![MPLS 双层标签转发过程](../../assets/diagrams/hcie-mpls-labels.png)

~~~mermaid
flowchart LR
    A["CE1 发出普通 IPv4 报文"] --> B["PE1 查 VPN_A 路由"]
    B --> C["压入 VPN 服务标签"]
    C --> D["再压入 LDP 传输标签"]
    D --> E["P 只看外层标签转发"]
    E --> F["PHP：P 弹出外层标签"]
    F --> G["PE2 根据 VPN 服务标签查 VPN_A"]
    G --> H["弹出 VPN 标签并转发 IPv4"]
    H --> I["CE2 收到报文"]
~~~

记住：

- **内层 VPN 服务标签**：告诉出口 PE 应该进入哪个 VPN 转发上下文。它随 VPNv4 路由通过 MP-iBGP 通告。
- **外层 LDP 传输标签**：负责把报文送到远端 PE。它由骨干 LDP / LSP 建立。
- **P 路由器**：只需要根据外层传输标签转发，不需要知道 VPN_A 的客户路由。
- **PHP**：如果采用隐式空标签，倒数第二跳 P 会弹出外层传输标签，PE2 收到内层 VPN 服务标签后继续处理。

VPN 路由正常不代表 MPLS 转发一定正常：控制面和数据面必须分别验证。

## 4. 分阶段实施

建议严格按阶段操作。每阶段先完成配置，再检查预期状态；没有通过就不要继续下一阶段。

### 阶段 0：设备和实验环境准备

1. 在 eNSP 或 EVE-NG 中启动 CE1、PE1、P、PE2、CE2 五台路由器节点。
2. 第一轮优先使用同一 AR2220/AR2220E 镜像；CE 节点不需要启用 MPLS，但必须支持 IP 和 PE-CE OSPF。
3. 确认每台设备的实际型号、VRP 版本、补丁版本、接口类型和编号；eNSP 与 EVE-NG 分别记录，不能把一个平台的结果套用到另一个平台。
4. 清理或备份旧实验配置，避免残留 OSPF、BGP、MPLS 和 VPN 配置干扰。
5. 确认五台设备之间的连线与地址表一致。

常用只读检查：

~~~text
display version
display device
display interface brief
display ip interface brief
display current-configuration
~~~

在隔离实验节点上，再用命令帮助预检 MPLS/LDP、VPN 实例和 VPNv4 地址族是否存在；只记录帮助输出，不要在未确认版本前粘贴整套配置。

**通过标准：** 五台设备均可登录，设备版本和接口映射已记录，PE1/P/PE2 的镜像具备 MPLS、LDP、BGP VPNv4 与 VPN 实例能力，实验环境没有其他同名 VPN、OSPF 或 BGP 配置。

### 阶段 1：配置 CE 地址和客户业务网段

CE1：

~~~text
system-view
sysname CE1

interface GigabitEthernet 0/0/0
 ip address 172.16.1.2 255.255.255.252
 quit

interface LoopBack 0
 ip address 192.168.1.1 255.255.255.0
 ospf network-type broadcast
 quit

ospf 100
 router-id 11.11.11.11
 area 0.0.0.0
  network 172.16.1.0 0.0.0.3
  network 192.168.1.0 0.0.0.255
 quit
quit

return
~~~

检查 CE1、CE2：

~~~text
display ip interface brief
display current-configuration interface GigabitEthernet 0/0/0
display current-configuration interface LoopBack 0
~~~

**通过标准：** CE1、CE2 的互联接口和 LoopBack 均为 Up，地址与规划一致；客户业务网段按本实验方式加入 OSPF 100。此时 PE 尚未完成配置，暂时没有 OSPF 邻居是正常的。

CE2：

~~~text
system-view
sysname CE2

interface GigabitEthernet 0/0/0
 ip address 172.16.2.2 255.255.255.252
 quit

interface LoopBack 0
 ip address 192.168.2.1 255.255.255.0
 ospf network-type broadcast
 quit

ospf 100
 router-id 22.22.22.22
 area 0.0.0.0
  network 172.16.2.0 0.0.0.3
  network 192.168.2.0 0.0.0.255
 quit
quit

return
~~~

说明：LoopBack 接口默认 OSPF 网络类型和网段发布行为可能与普通以太网接口不同。本实验使用 ospf network-type broadcast，目的是按业务网段发布 /24。如果目标 VRP 版本不支持该命令，先确认该版本 LoopBack 的 OSPF 发布方式，不要假设对端会收到 /24。

### 阶段 2：配置 PE 的 VPN 实例和 PE-CE 接口

PE1：

~~~text
system-view
sysname PE1

ip vpn-instance VPN_A
 ipv4-family
  route-distinguisher 65000:1
  vpn-target 65000:100 export-extcommunity
  vpn-target 65000:100 import-extcommunity
 quit
quit

interface LoopBack 0
 ip address 1.1.1.1 255.255.255.255
 quit

interface GigabitEthernet 0/0/0
 ip binding vpn-instance VPN_A
 ip address 172.16.1.1 255.255.255.252
 quit

interface GigabitEthernet 0/0/1
 ip address 10.0.12.1 255.255.255.252
 quit

return
~~~

PE2：

~~~text
system-view
sysname PE2

ip vpn-instance VPN_A
 ipv4-family
  route-distinguisher 65000:2
  vpn-target 65000:100 export-extcommunity
  vpn-target 65000:100 import-extcommunity
 quit
quit

interface LoopBack 0
 ip address 3.3.3.3 255.255.255.255
 quit

interface GigabitEthernet 0/0/0
 ip address 10.0.23.2 255.255.255.252
 quit

interface GigabitEthernet 0/0/1
 ip binding vpn-instance VPN_A
 ip address 172.16.2.1 255.255.255.252
 quit

return
~~~

检查 PE1、PE2：

~~~text
display ip vpn-instance verbose
display ip interface brief
display current-configuration interface GigabitEthernet 0/0/0
display current-configuration interface GigabitEthernet 0/0/1
~~~

**通过标准：** VPN_A 已创建，PE1 RD 为 65000:1、PE2 RD 为 65000:2；两端 Import/Export RT 均为 65000:100；PE-CE 接口已绑定 VPN_A，骨干接口未绑定 VPN 实例。

**特别注意：**

- ip binding vpn-instance VPN_A 必须在 PE-CE 接口配置 IP 地址之前执行。
- ipv4-family 下的 quit 只退出地址族视图；下一条 quit 才退出 VPN 实例视图。
- 不要在 VPN 实例视图里误执行全局 MPLS、OSPF 或 BGP 命令。

### 阶段 3：配置公网 Underlay——OSPF 1

PE1：

~~~text
system-view
ospf 1
 router-id 1.1.1.1
 area 0.0.0.0
  network 1.1.1.1 0.0.0.0
  network 10.0.12.0 0.0.0.3
 quit
quit
return
~~~

P：

~~~text
system-view
sysname P

interface LoopBack 0
 ip address 2.2.2.2 255.255.255.255
 quit

interface GigabitEthernet 0/0/0
 ip address 10.0.12.2 255.255.255.252
 quit

interface GigabitEthernet 0/0/1
 ip address 10.0.23.1 255.255.255.252
 quit

ospf 1
 router-id 2.2.2.2
 area 0.0.0.0
  network 2.2.2.2 0.0.0.0
  network 10.0.12.0 0.0.0.3
  network 10.0.23.0 0.0.0.3
 quit
quit
return
~~~

PE2：

~~~text
system-view
ospf 1
 router-id 3.3.3.3
 area 0.0.0.0
  network 3.3.3.3 0.0.0.0
  network 10.0.23.0 0.0.0.3
 quit
quit
return
~~~

检查三台骨干设备：

~~~text
display ospf peer
display ip routing-table
ping 1.1.1.1
ping 2.2.2.2
ping 3.3.3.3
~~~

在每台设备上检查到其他两台 PE/P Loopback 的可达性。执行 Ping 时使用实际对端地址，不要只在本机 Ping 自己的 Loopback。

**通过标准：**

- PE1—P、P—PE2 的 OSPF 邻居达到 Full。
- PE1、P、PE2 的公网路由表中均有三台设备的 Loopback 路由。
- PE1 与 PE2 的 Loopback 双向可达。

若不通过：先检查接口 IP/掩码、OSPF Area、network 通配符和接口状态。Underlay 未通过前，不配置 LDP 和 MP-iBGP。

### 阶段 4：配置 MPLS 和 LDP

PE1：

~~~text
system-view
mpls lsr-id 1.1.1.1
mpls
quit
mpls ldp
quit

interface GigabitEthernet 0/0/1
 mpls
 mpls ldp
 quit

return
~~~

P：

~~~text
system-view
mpls lsr-id 2.2.2.2
mpls
quit
mpls ldp
quit

interface GigabitEthernet 0/0/0
 mpls
 mpls ldp
 quit

interface GigabitEthernet 0/0/1
 mpls
 mpls ldp
 quit

return
~~~

PE2：

~~~text
system-view
mpls lsr-id 3.3.3.3
mpls
quit
mpls ldp
quit

interface GigabitEthernet 0/0/0
 mpls
 mpls ldp
 quit

return
~~~

检查：

~~~text
display mpls ldp session
display mpls ldp peer
display mpls lsp
display mpls forwarding-table
~~~

**通过标准：**

- PE1 与 P、P 与 PE2 的 LDP 邻居状态达到 Operational。
- PE1 存在到 PE2 Loopback 3.3.3.3/32 的传输 LSP。
- PE2 也能看到返回 PE1 的传输 LSP。
- 传输标签存在，下一跳与公网 OSPF 路径一致。

若 OSPF 正常但 LDP 不正常，检查 LSR ID、接口是否同时启用 MPLS/LDP、LDP Transport Address 可达性，以及目标 VRP 版本的 LDP 命令要求。

### 阶段 5：配置 PE 间 MP-iBGP VPNv4

PE1：

~~~text
system-view
bgp 65000
 router-id 1.1.1.1
 peer 3.3.3.3 as-number 65000
 peer 3.3.3.3 connect-interface LoopBack 0

 ipv4-family unicast
  undo synchronization
  peer 3.3.3.3 enable
 quit

 ipv4-family vpnv4
  policy vpn-target
  peer 3.3.3.3 enable
 quit
quit
return
~~~

PE2：

~~~text
system-view
bgp 65000
 router-id 3.3.3.3
 peer 1.1.1.1 as-number 65000
 peer 1.1.1.1 connect-interface LoopBack 0

 ipv4-family unicast
  undo synchronization
  peer 1.1.1.1 enable
 quit

 ipv4-family vpnv4
  policy vpn-target
  peer 1.1.1.1 enable
 quit
quit
return
~~~

检查：

~~~text
display bgp peer
display bgp vpnv4 all peer
display bgp vpnv4 all routing-table
display current-configuration configuration bgp
~~~

`ipv4-family unicast` 中显式启用对端 Peer；`ipv4-family vpnv4` 中启用同一 Peer，并配置 `policy vpn-target`，使 VPNv4 路由按 RT 策略处理。不要把普通 IPv4 Unicast 地址族和 VPNv4 地址族混成一个配置视图。

**通过标准：**

- PE1 与 PE2 的 BGP 邻居状态为 Established。
- VPNv4 地址族已启用对应 Peer。
- 当前尚未引入 PE-CE OSPF 路由时，VPNv4 表没有业务前缀是正常现象；不要因为没有业务路由就误判 MP-iBGP 会话失败。

若邻居不建立：检查两端 Loopback 可达性、AS 号、Peer 地址、连接源地址、TCP 179 和路由策略。

### 阶段 6：配置 PE-CE OSPF 与 VPN 路由导入导出

PE1：

~~~text
system-view

ospf 100 vpn-instance VPN_A
 router-id 172.16.1.1
 import-route bgp
 area 0.0.0.0
  network 172.16.1.0 0.0.0.3
 quit
quit

bgp 65000
 ipv4-family vpn-instance VPN_A
  import-route ospf 100
 quit
quit

return
~~~

PE2：

~~~text
system-view

ospf 100 vpn-instance VPN_A
 router-id 172.16.2.1
 import-route bgp
 area 0.0.0.0
  network 172.16.2.0 0.0.0.3
 quit
quit

bgp 65000
 ipv4-family vpn-instance VPN_A
  import-route ospf 100
 quit
quit

return
~~~

检查 PE-CE OSPF：

~~~text
display ospf peer
display ospf routing
display ip routing-table vpn-instance VPN_A
~~~

检查 VPNv4 和 VRF：

~~~text
display bgp vpnv4 all peer
display bgp vpnv4 all routing-table
display ip routing-table vpn-instance VPN_A
~~~

**预期状态：**

- PE1 与 CE1 的 VPN_A OSPF 邻居达到 Full。
- PE2 与 CE2 的 VPN_A OSPF 邻居达到 Full。
- PE1 的 VPN_A 路由表能看到本地 CE1 业务网段和远端 CE2 业务网段。
- PE2 的 VPN_A 路由表能看到本地 CE2 业务网段和远端 CE1 业务网段。
- VPNv4 表能看到两个业务前缀，且路由带有对应 VPN 服务标签。
- 两端 VRF 的路由下一跳可递归到远端 PE Loopback。

如果 PE-CE OSPF 邻居正常，但远端业务路由缺失，按顺序检查：本地 VPN_A 路由 → BGP VPN 实例地址族是否引入 OSPF → VPNv4 是否发布和接收 → RT 是否匹配 → 远端 VPN_A 是否安装路由 → OSPF 是否把远端 VPN 路由发布给 CE。

## 5. 端到端业务验收

### 5.1 路由检查

在 PE1：

~~~text
display ip routing-table vpn-instance VPN_A
display bgp vpnv4 all routing-table
display mpls lsp
display mpls forwarding-table
~~~

在 PE2 执行同样检查。

确认：

- PE1 的 VPN_A 中有 192.168.1.0/24 和 192.168.2.0/24。
- PE2 的 VPN_A 中有 192.168.2.0/24 和 192.168.1.0/24。
- VPNv4 路由的 RD、RT、Next-Hop 和服务标签符合规划。
- 到远端 PE 的 LDP 传输 LSP 存在。

### 5.2 双向业务探测

CE1：

~~~text
ping -a 192.168.1.1 192.168.2.1
~~~

CE2：

~~~text
ping -a 192.168.2.1 192.168.1.1
~~~

**必须双向验证。** 只测 CE1 到 CE2，不能证明 CE2 有正确回程路由。

若 Ping 失败，按以下顺序检查：

1. CE 本地业务接口和 Loopback 是否 Up。
2. CE 是否学到远端业务网段。
3. PE 的 VPN_A 路由表是否存在双向业务路由。
4. VPNv4 路由是否收到并按 RT 导入。
5. 远端 PE Loopback 是否可达，LDP LSP 是否正常。
6. VPN 服务标签和 LFIB 转发动作是否存在。
7. MTU、ACL、安全策略和回程路径是否正常。

### 5.3 控制面和数据面验收矩阵

| 检查对象 | 设备 / 命令 | 通过条件 | 不通过先查 |
|---|---|---|---|
| 骨干 OSPF | PE1/P/PE2：display ospf peer | 相邻骨干邻居 Full | 接口、Area、网段、MTU |
| 公网 Loopback | display ip routing-table、Ping | 三台 Loopback 双向可达 | OSPF 发布和下一跳 |
| LDP Session | display mpls ldp session | 相邻 LDP Session Operational | LSR ID、接口 MPLS/LDP、Transport Address |
| 传输 LSP | display mpls lsp | PE1 到 PE2、PE2 到 PE1 LSP 存在 | FEC 路由、标签映射、LDP |
| MP-iBGP | display bgp vpnv4 all peer | VPNv4 Peer Established | Loopback、AS、Peer、TCP 179 |
| VPNv4 路由 | display bgp vpnv4 all routing-table | 两个客户前缀均可见 | OSPF 引入、发布策略、RT |
| VRF 路由 | display ip routing-table vpn-instance VPN_A | 两端均有本地和远端业务路由 | RT、下一跳递归、路由有效性 |
| VPN 服务标签 | BGP VPNv4 表、display mpls forwarding-table | 服务标签和转发动作存在 | VPN 路由、标签分配和安装 |
| 端到端业务 | CE1/CE2 双向 Ping | 双向成功 | 回程、MTU、ACL、标签转发 |

不同 VRP 版本的命令输出字段可能不同。验收关注状态含义，不要求输出文本与本文逐字一致。

## 6. 故障注入实验：一次只改变一个条件

只在隔离实验环境中操作。每次演练前记录正常状态，演练后立即恢复原配置，再重新执行双向业务验收。

### 故障一：RT 不匹配

**目的：** 证明 VPNv4 路由收到，不代表一定会被导入目标 VRF。

在 PE1 的 VPN_A 中，仅修改 Import RT：

~~~text
system-view
ip vpn-instance VPN_A
 ipv4-family
  undo vpn-target 65000:100 import-extcommunity
  vpn-target 65000:999 import-extcommunity
 quit
quit
~~~

观察：

- VPNv4 表仍可能看到远端 VPN 路由。
- PE1 的 VPN_A 路由表不再导入 RT 不匹配的远端路由。
- CE1 到 CE2 的业务探测失败。
- MP-iBGP 邻居本身应保持 Established。

恢复：

~~~text
system-view
ip vpn-instance VPN_A
 ipv4-family
  undo vpn-target 65000:999 import-extcommunity
  vpn-target 65000:100 import-extcommunity
 quit
quit
~~~

恢复后重新检查 VPN_A 路由表，并执行 CE1、CE2 双向 Ping。

### 故障二：撤销 PE2 Loopback 的 IGP 发布

**目的：** 验证 BGP Peer 和 LDP 传输路径都依赖 Underlay 对远端 PE Loopback 的可达性。

在 PE2 上仅撤销 Loopback 的 OSPF 发布，不删除 Loopback 接口地址：

~~~text
system-view
ospf 1
 area 0.0.0.0
  undo network 3.3.3.3 0.0.0.0
 quit
quit
~~~

观察：PE2 本机仍有 3.3.3.3/32，但 P 和 PE1 不再通过 OSPF 学到该路由；PE1 到 PE2 Loopback 的 Ping 失败，MP-iBGP 邻居和到该 FEC 的传输 LSP 会受到影响。

恢复：

~~~text
system-view
ospf 1
 area 0.0.0.0
  network 3.3.3.3 0.0.0.0
 quit
quit
~~~

确认 PE1、P 重新学到 3.3.3.3/32，Loopback 可达、BGP Peer 恢复 Established、LDP/LSP 正常，再进行双向业务验证。

### 故障三：LDP 邻接中断

**目的：** 观察公网 IP 可达与 MPLS 标签转发之间的区别。

在 PE1 的骨干接口上关闭 LDP。具体命令以目标 VRP 版本帮助为准：

~~~text
system-view
interface GigabitEthernet 0/0/1
 undo mpls ldp
 quit
~~~

观察：

- OSPF 邻居和公网 IP 路由可能仍然正常。
- LDP Session / 对应 LSP 会受到影响。
- VPNv4 路由可能仍在控制面存在，但业务转发可能失败。

恢复：

~~~text
system-view
interface GigabitEthernet 0/0/1
 mpls ldp
 quit
~~~

等待 LDP Session 恢复 Operational，检查 LSP 和双向业务。

### 故障四：MP-iBGP 邻居中断

**目的：** 验证 MP-iBGP Peer 中断后 VPNv4 路由撤销。

在 PE1 上移除对端 Peer 的 AS 关系：

~~~text
system-view
bgp 65000
 undo peer 3.3.3.3 as-number 65000
quit
~~~

观察 BGP 邻居不再 Established，VPNv4 路由交换中断，远端 VPN_A 路由随之撤销。

恢复 Peer：

~~~text
system-view
bgp 65000
 peer 3.3.3.3 as-number 65000
 peer 3.3.3.3 connect-interface LoopBack 0
 ipv4-family vpnv4
  peer 3.3.3.3 enable
 quit
quit
~~~

确认 Peer 恢复 Established、VPNv4 路由重新收到、VRF 路由安装，并执行双向业务探测。

### 故障五：PE-CE OSPF 回程路由缺失

**目的：** 制造单向回程路由缺失，理解为什么某一方向发包成功不代表业务双向正常。

在 CE1 的 OSPF 100 Area 0 中，暂时撤销 CE1 业务网段发布：

~~~text
system-view
ospf 100
 area 0.0.0.0
  undo network 192.168.1.0 0.0.0.255
 quit
quit
~~~

观察：CE1 发往 CE2 的请求可能到达 CE2，但 CE2 缺少返回 192.168.1.0/24 的路由，因此回包失败；CE2 主动发起到 CE1 的探测也会因目的路由缺失而失败。VPNv4 与 PE2 的 VPN_A 路由表中也会反映该前缀撤销。

恢复：

~~~text
system-view
ospf 100
 area 0.0.0.0
  network 192.168.1.0 0.0.0.255
 quit
quit
~~~

确认 CE1 前缀重新进入 PE1 VPN_A、VPNv4、PE2 VPN_A 和 CE2 路由表，再进行双向 Ping。

### 故障演练记录

| 演练 | 预期影响 | 恢复动作 | 恢复验收 |
|---|---|---|---|
| RT 不匹配 | 远端路由不导入目标 VRF | 恢复 Import RT 65000:100 | VRF 路由回来、双向 Ping 成功 |
| LDP 中断 | 传输标签路径异常 | 恢复接口 LDP | Session Operational、LSP 恢复 |
| PE2 Loopback 撤销 | 远端 PE 不可达，BGP/LSP 受影响 | 恢复 OSPF network | Loopback、BGP、LDP/LSP 和业务恢复 |
| MP-iBGP Peer 删除 | VPNv4 路由交换中断 | 恢复 Peer 配置 | VPNv4 路由和 VRF 路由恢复 |
| CE1 OSPF 前缀撤销 | CE2 缺少到 CE1 的回程路由 | 恢复 OSPF network | CE1 前缀恢复、双向 Ping 成功 |

## 7. 租户隔离的进一步验证

本实验只有一个 VPN_A。RT 不匹配演练只能证明“RT 不匹配的路由不会进入该 VRF”，不能单独证明多个租户之间完全隔离。

要完成多租户隔离验收，应扩展第二个 VPN，例如：

| 项目 | VPN_A | VPN_B |
|---|---|---|
| RD | 65000:1 / 65000:2 | 65000:101 / 65000:102 |
| RT | 65000:100 | 65000:200 |
| VRF | VPN_A | VPN_B |
| 测试前缀 | 192.168.1.0/24、192.168.2.0/24 | 使用独立实验前缀 |

验收重点：

- VPN_A 不导入 RT 65000:200 的路由。
- VPN_B 不导入 RT 65000:100 的路由。
- 两个 VRF 可以使用重叠 IPv4 地址空间，但各自路由和转发上下文必须独立。
- 分别从两个租户发起业务探测，确认不存在跨 VRF 非预期通信。

第二个 VPN 的完整配置应根据目标设备系列、VRP 版本和接口资源单独编写，不要把 VPN_A 配置简单复制后直接用于生产。

## 8. 保存配置与回退

### 8.1 实验成功后保存

所有邻居、路由、标签和双向业务验收通过后，分别在五台设备执行：

~~~text
return
save
~~~

按设备提示确认保存。保存后再次检查关键配置和状态，确保不是只在临时运行配置中生效。

### 8.2 回退原则

- 每次故障演练只修改一个条件，恢复时只撤销本次改动。
- 不要为了修复 RT 问题而重启 BGP、LDP 或整台设备。
- 不要在仍有路由引用时先删除 VPN 实例、接口或标签相关配置。
- 如果实验环境需要整体清理，先导出配置，再按依赖顺序撤销：PE-CE 路由 → MP-iBGP VPN 地址族 → VPN 实例 → MPLS/LDP → Underlay。
- 清理前确认设备不是生产设备，也没有其他实验共用这些接口或进程。

### 8.3 最终验收清单

- [ ] 五台设备接口和地址与规划一致。
- [ ] PE1/P/PE2 骨干 OSPF 邻居正常。
- [ ] 三台骨干设备 Loopback 双向可达。
- [ ] 相邻 LDP Session 达到 Operational。
- [ ] PE1 到 PE2、PE2 到 PE1 的传输 LSP 存在。
- [ ] PE1 与 PE2 的 MP-iBGP VPNv4 Peer Established。
- [ ] VPN_A 两端 RD 唯一，Import/Export RT 匹配。
- [ ] PE1、PE2 的 VPN_A 路由表均有本地和远端业务前缀。
- [ ] VPNv4 路由和 VPN 服务标签存在。
- [ ] CE1 到 CE2、CE2 到 CE1 双向业务探测成功。
- [ ] RT 故障演练后已恢复 RT 和路由。
- [ ] 所有故障注入配置均已恢复。
- [ ] 已保存配置和实验记录。

## 9. 实验记录表

| 项目 | 记录 |
|---|---|
| 设备型号 / VRP 版本 | |
| 模拟器 / 实验环境 | |
| 接口编号是否与示例一致 | |
| OSPF 骨干邻居状态 | |
| LDP Session 状态 | |
| MP-iBGP VPNv4 状态 | |
| PE1 VPN_A 路由表 | |
| PE2 VPN_A 路由表 | |
| VPN 服务标签 / 传输标签 | |
| CE1 → CE2 探测 | |
| CE2 → CE1 探测 | |
| RT 故障演练结果 | |
| 配置回退结果 | |
| 配置保存时间 | |
| 结论 | 通过 / 部分通过 / 未通过 |

## 10. 常见问题自测

1. 为什么 RD 必须区分 PE1 和 PE2，而 RT 可以相同？
2. 为什么 MP-iBGP Established 后，VPN_A 里仍可能没有远端业务路由？
3. 为什么 PE-CE 接口必须先绑定 VPN 实例，再配置 IP 地址？
4. OSPF Full、LDP Operational、BGP Established 分别证明什么？
5. VPN 服务标签和 LDP 传输标签分别由哪个控制平面分发？
6. 为什么 P 路由器不需要配置 VPN_A？
7. 为什么 RT 不匹配后 VPNv4 表可能仍有路由，但 VRF 表没有？
8. 为什么只 Ping 一个方向不能作为最终验收？
9. 如果公网 Loopback 可达但 LDP Session 不正常，应该检查什么？
10. 为什么 RT 演练不等于完整的多租户隔离验收？

## 11. 参考资料

- [RFC 4364 — BGP/MPLS IP VPN](https://www.rfc-editor.org/rfc/rfc4364.html)
- [RFC 5036 — LDP Specification](https://www.rfc-editor.org/rfc/rfc5036.html)
- [Huawei MPLS 技术百科](https://info.support.huawei.com/info-finder/encyclopedia/zh/MPLS.html)

标准用于核对协议行为，华为技术资料用于核对设备实现。执行前请以目标产品系列和 VRP 版本的命令参考为准。

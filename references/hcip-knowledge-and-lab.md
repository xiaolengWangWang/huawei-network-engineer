# 华为 HCIP-Datacom 核心知识体系与综合实操实验

> 适用对象：华为 HCIP-Datacom（Core + 高级路由交换）备考、eNSP / EVE-NG 综合实验与中大型企业网运维进阶
>
## 学习路线

先用 LSDB 解释 OSPF 和 IS-IS 的路由来源，再用 BGP 表解释边界选路。综合实验观察同一前缀在主出口断开、备出口接管和主出口恢复时的变化，并分别记录控制面状态和业务丢包。

配套图片可从仓库下载。[双核心与双出口拓扑](../assets/diagrams/hcip-topology.png) · [OSPF 区域与 BGP 选路](../assets/diagrams/hcip-route-control.png)

## 一、HCIP-Datacom 核心知识图谱

### 1. 多区域 OSPF、LSA 与特殊区域

* **六类核心 LSA 作用与泛洪范围**：

  * **Type 1（Router LSA）**：每台路由器产生，描述本区域直连链路状态，仅在**本区域内**泛洪。

  * **Type 2（Network LSA）**：由广播/NBMA 网络的 **DR** 产生，描述该网段接入的路由器列表，仅在**本区域内**泛洪。

  * **Type 3（Summary LSA）**：由 **ABR** 产生，将某区域的路由通告到其他区域（区域间路由），每经一次 ABR 改写 Advertising Router。

  * **Type 4（ASBR-Summary LSA）**：由 **ABR** 产生，通告 **ASBR 的位置**，泛洪至除 ASBR 所在区域外的其他区域。

  * **Type 5（AS-External LSA）**：由 **ASBR** 产生，描述引入的外部路由（`import-route`），泛洪至整个 OSPF 自治系统（特殊区域除外）。

  * **Type 7（NSSA External LSA）**。描述 NSSA 引入的外部路由，在本 NSSA 内泛洪。对符合转换条件的 Type 7，由选出的 NSSA 转换器生成 Type 5。排错时核对 P 位、Forwarding Address、转换器状态和 Type 5 的通告源。

* **四种特殊区域对比（高频必考）**：

| 特殊区域 | 允许的 LSA | 过滤的 LSA | 默认路由下发 | 典型场景 | 
| ----- | ----- | ----- | ----- | ----- | 
| Stub（末梢区域） | 1, 2, 3 | 4, 5 | ABR 自动下发 Type 3 默认路由 | 末端分支，无外部路由引入 | 
| Totally Stub（完全末梢） | 1, 2, 默认 3 | 3（明细）, 4, 5 | ABR 自动下发 Type 3 默认路由 | 极简分支，LSDB 最小 | 
| NSSA（非纯末梢） | 1, 2, 3, 7 | 4, 5 | 按版本与角色配置 Type 7 默认路由，核对实际 LSDB | 末端分支且需引入本地外部路由 |
| Totally NSSA | 1, 2, 默认 3, 7 | 3（明细）, 4, 5 | ABR 自动下发 Type 3 默认路由 | 需引入本地外部路由且不学其他区域明细 | 

* **路由聚合与防环**：区域间聚合在 **ABR** 的原区域下配置 `abr-summary`；外部路由聚合在 **ASBR** 下配置 `asbr-summary`；聚合后自动生成指向 `NULL0` 的黑洞路由防环。

* **高频考坑**：Stub / Totally Stub 区域两端必须配置 `stub`（ABR 额外加 `no-summary`），否则 Hello 报文 `E` 标志位不一致导致邻居无法建立。

**从 LSA 到路由**。收到 Type 5 后，检查 ASBR 是否可达，以及非零 Forwarding Address 能否经 OSPF 内部路由解析。E1 将内部路径开销与外部开销相加。E2 先比较外部开销，相同时再比较内部路径开销。用 `display ospf lsdb`、`display ospf routing` 和全局路由表定位故障所在阶段。[华为 OSPF 原理](https://info.support.huawei.com/info-finder/encyclopedia/en/OSPF.html)

### 2. IS-IS 核心要点（与 OSPF 对比）

* **层次结构**：`Level-1`（区域内，类似 OSPF Stub）、`Level-2`（骨干区）、`Level-1-2`（默认，类似 ABR）。

* **网络类型与选举**：仅支持广播（Broadcast）与点到点（P2P）；广播网选举 **DIS（优先级高者胜，支持抢占，无备份 DIS）**，Hello 周期为普通路由器的 1/3。

* **NET 地址**：格式为 `区域ID.System-ID.00`（如 `49.0001.0000.0000.0001.00`），同区域 Level-1 邻居要求 Area ID 相同，Level-2 邻居不要求 Area ID 相同。

### 3. BGP 原理与华为选路原则

* **协议机制**：基于 **TCP 179** 端口传输；**4 种报文**（Open、Update、Keepalive、Notification，外加 Route-Refresh）；**6 种状态**（Idle -> Connect -> Active -> OpenSent -> OpenConfirm -> **Established**）。

* **防环与水平分割**：

  * **AS 间防环**：通过 `AS_Path` 属性，收到包含自身 AS 号的路由直接丢弃。

  * **AS 内防环（IBGP 水平分割）**：从 IBGP 学到的路由**不再通告给其他 IBGP 邻居**；解决大规模全互联痛点靠 **路由反射器（RR）** 或 **联盟（Confederation）**。

* **华为 BGP 选路核心顺序（前提：Next_Hop 可达）**：

  1. **PrefVal 最大**（华为私有，仅本地有效，默认 `0`，控制本机出站选路最快）。

  2. **Local_Pref 最大**（公认任意，仅在 AS 内传递，默认 `100`，控制**整个 AS 出站选路**）。

  3. **本地始发优先**：手动聚合 > 自动聚合 > `network` > `import-route` > 从邻居学到。

  4. **AS_Path 最短**（可通过 `apply as-path ... additive` 人工拉长控制**入站选路**）。

  5. **Origin 最优**：`IGP (i)` > `EGP (e)` > `Incomplete (?)`。

  6. **MED 最小**（仅默认比较来自同一相邻 AS 的路由，控制相邻 AS **入站选路**）。

  7. **eBGP 优于 iBGP**。

  8. **到 Next_Hop 的 IGP Cost 最小**。

* **下一跳递归**。向 iBGP 邻居发布从 eBGP 学来的路由时，默认保留 Next_Hop。若内部设备没有到 ISP 下一跳的路由，可在边界设备按设计使用 `peer <ibgp-ip> next-hop-local`。检查 BGP 表中的下一跳、递归结果和全局路由表。BGP 会话处于 `Established` 时，仍可能缺少前缀、收到的前缀未通过策略，或下一跳无法解析。

### 4. 路由控制与策略转发（Route-Policy vs. PBR）

* **IP-Prefix（前缀列表）**：可精确匹配网络号与掩码长度范围（如 `ip ip-prefix P1 index 10 permit 10.0.0.0 16 greater-equal 24 less-equal 24`），比 ACL 更适合路由过滤。

* **Route-Policy（路由策略）**。按节点顺序处理控制面的路由。匹配 permit 节点时应用属性，匹配 deny 节点时拒绝，未匹配任何节点时拒绝。没有 `if-match` 的 permit 节点会匹配所有剩余路由，只有明确需要放行剩余路由时才添加。边界策略通常使用前缀白名单。

* **PBR（策略路由）**：作用于**数据平面**（`traffic-policy`），优先级高于普通路由表，常用于双出口分流（如办公走电信、访客走联通）。

### 5. 园区高可用（MSTP + VRRP + BFD + Eth-Trunk / iStack）

* **MSTP + VRRP 黄金法则**：某 VLAN 对应的 **MSTP 实例主根桥**必须与该 VLAN 的 **VRRP Master** 落在**同一台核心交换机**上，否则二层流量绕行核心间互联链路形成次优路径。

* **VRRP 上行链路跟踪**：在 VRRP Master 上配置 `vrrp vrid X track interface <uplink> reduced 30`（或联动 BFD），当上行口故障时自动降低优先级触发主备切换。

* **BFD（双向转发检测）**。检测开销和时间取决于两端协商的间隔、检测倍数与平台。BFD Down 到业务恢复还包括协议撤路、备选路径计算和 FIB 更新。分别记录检测时间和端到端丢包时长。

* **iStack / CSS 堆叠**：将多台核心/汇聚物理交换机虚拟为一台逻辑设备，配合跨框 Eth-Trunk（LACP）天然消除二层环路，替代传统 MSTP+VRRP 成为现代园区网主流方案。

### 6. QoS 与链路拥塞

| 阶段 | 查看什么 | 如何验证 |
| --- | --- | --- |
| 分类与标记 | 入方向信任边界、DSCP/802.1p、分类规则与重标记 | 生成一条已知标记的测试流量，核对入口和出口标记以及分类计数 |
| 监管与整形 | 速率和突发大小、超限丢弃或重标记、整形排队 | 用低于和高于目标速率的负载比较丢包、吞吐和时延 |
| 队列调度 | 队列映射、调度方式、权重及出口丢弃计数 | 在出口制造可控拥塞，对比实时流和普通流的时延及丢包 |

QoS 的效果取决于拥塞发生的位置。单独用一条畅通链路跑通探测，只能证明基础可达。两端存在队列拥塞时，分别检查进入和返回方向的策略、队列计数和实际流量。

### 7. OSPF 区域与 BGP 选路对照

```mermaid
flowchart LR
    subgraph OSPF["OSPF 区域 1"]
        Normal["普通区域<br/>Type 1/2/3/4/5"] --> Stub["Stub<br/>保留 Type 1/2/3"]
        Stub --> Total["Totally Stub<br/>保留 Type 1/2 与 Type 3 默认"]
        Normal --> NSSA["NSSA<br/>保留 Type 1/2/3，引入 Type 7"]
    end
    subgraph BGP["BGP 同一前缀的常用选路条件"]
        Valid["下一跳可达"] --> Local["PrefVal → Local_Pref → 本地始发"]
        Local --> Path["AS_Path → Origin → MED"]
        Path --> Next["eBGP 优先 → 到下一跳的 IGP 开销"]
    end
```

## 二、HCIP-Datacom 综合实操实验（eNSP / EVE-NG）

本实验完整串联 **LACP Eth-Trunk + MSTP 多实例 + VRRP 主备负载分担 + 多区域 OSPF（Area 0 + Area 1 Totally Stub）+ BGP 双出口 Route-Policy（Local_Pref）选路调优**，采用华为 VRP5 经典实验机型（S3700 / S5700 / AR2220）。

> 配置块中的 `#` 行是注释。录入命令时跳过注释，并先核对实验镜像的接口编号和功能。

### 1. 实验拓扑图（精确接口以 Mermaid 图与规划表为准）

```mermaid
flowchart LR
    subgraph Access["接入层"]
        PC1["PC1<br/>10.10.10.10/24 (VLAN 10)"] ---|"E0/0/1"| SWACC["SW-ACC (S3700)"]
        PC2["PC2<br/>10.10.20.10/24 (VLAN 20)"] ---|"E0/0/2"| SWACC
    end
    subgraph Core["双核心层 (MSTP + VRRP + OSPF Area 0)"]
        SWACC ---|"G0/0/1 ↔ G0/0/1<br/>Trunk 10,20"| COREA["SW-CORE-A (S5700)<br/>Inst1 Root / VRRP10 Master"]
        SWACC ---|"G0/0/2 ↔ G0/0/1<br/>Trunk 10,20"| COREB["SW-CORE-B (S5700)<br/>Inst2 Root / VRRP20 Master"]
        COREA ---|"G0/0/23–24<br/>Eth-Trunk 1 (LACP)"| COREB
    end
    subgraph Routing["汇聚边界与分支 (OSPF Area 0 / Area 1 Totally Stub)"]
        COREA ---|"G0/0/2(Vlanif100) ↔ G0/0/0<br/>172.16.10.0/30"| ABR["R-ABR (AR2220)<br/>AS 65100 / Router-ID 3.3.3.3"]
        COREB ---|"G0/0/2(Vlanif200) ↔ G0/0/1<br/>172.16.20.0/30"| ABR
        ABR ---|"G0/0/2 ↔ G0/0/0<br/>172.16.30.0/30 (Area 1 Totally Stub)"| BRANCH["R-BRANCH (AR2220)<br/>Lo0: 10.20.1.1/24"]
    end
    subgraph WAN["双出口 eBGP (Local_Pref 调优)"]
        ABR ---|"G2/0/0 ↔ G0/0/0<br/>203.0.113.0/30 (Local_Pref 200 主)"| ISP1["R-ISP1 (AS 65200)<br/>Lo0: 192.0.2.100/32"]
        ABR ---|"G2/0/1 ↔ G0/0/0<br/>198.51.100.0/30 (默认 100 备)"| ISP2["R-ISP2 (AS 65300)<br/>Lo0: 192.0.2.100/32"]
    end

```

### 2. 接口连线与 IP/协议规划表

| 设备 | 接口 / 逻辑口 | 对端设备与接口 | IP 地址 / VLAN | 协议与角色 | 
| ----- | ----- | ----- | ----- | ----- | 
| PC1 / PC2 | Eth0 | SW-ACC E0/0/1, E0/0/2 | `10.10.10.10/24`, `10.10.20.10/24` | 网关 `10.10.10.254` / `10.10.20.254` | 
| SW-ACC | G0/0/1, G0/0/2 | CORE-A G0/0/1, CORE-B G0/0/1 | Trunk（VLAN 10, 20） | MSTP 域 `CAMPUS` | 
| SW-CORE-A | Eth-Trunk 1 (G0/0/23-24) | SW-CORE-B Eth-Trunk 1 | Trunk（VLAN 10, 20） | LACP 静态聚合 | 
| SW-CORE-A | Vlanif 10 / 20 / 100 | 网关 / R-ABR G0/0/0 | `.10.252` / `.20.252` / `172.16.10.2/30` | Inst1 根桥 + VRRP10 Master + OSPF Area 0 | 
| SW-CORE-B | Vlanif 10 / 20 / 200 | 网关 / R-ABR G0/0/1 | `.10.253` / `.20.253` / `172.16.20.2/30` | Inst2 根桥 + VRRP20 Master + OSPF Area 0 | 
| R-ABR | G0/0/0, G0/0/1 | CORE-A G0/0/2, CORE-B G0/0/2 | `172.16.10.1/30`, `172.16.20.1/30` | OSPF Area 0 | 
| R-ABR | G0/0/2 | R-BRANCH G0/0/0 | `172.16.30.1/30` | OSPF Area 1（`stub no-summary`） | 
| R-BRANCH | G0/0/0 / Lo0 | R-ABR G0/0/2 | `172.16.30.2/30` / `10.20.1.1/24` | OSPF Area 1（`stub`） | 
| R-ABR | G2/0/0, G2/0/1 | R-ISP1 G0/0/0, R-ISP2 G0/0/0 | `203.0.113.2/30`, `198.51.100.2/30` | BGP AS 65100，ISP1 入向 `Local_Pref=200` | 
| R-ISP1 / ISP2 | G0/0/0 / Lo0 | R-ABR G2/0/0, G2/0/1 | `203.0.113.1/30`, `198.51.100.1/30` / `192.0.2.100/32` | AS 65200（主） / AS 65300（备） |

### 3. 逐设备 VRP 配置脚本

#### 设备 1：SW-ACC（接入交换机 S3700）

```
system-view
sysname SW-ACC
vlan batch 10 20

# 配置 MSTP 域（三台交换机域参数必须完全一致）
stp mode mstp
stp region-configuration
 region-name CAMPUS
 revision-level 1
 instance 1 vlan 10
 instance 2 vlan 20
 active region-configuration
quit

interface Ethernet 0/0/1
 port link-type access
 port default vlan 10
 stp edged-port enable
quit

interface Ethernet 0/0/2
 port link-type access
 port default vlan 20
 stp edged-port enable
quit

interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit

interface GigabitEthernet 0/0/2
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
return
save

```

#### 设备 2：SW-CORE-A（核心交换机 A - S5700）

```
system-view
sysname SW-CORE-A
vlan batch 10 20 100

# 1. 核心间 LACP 链路聚合
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
 trunkport GigabitEthernet 0/0/23 to 0/0/24
quit

# 2. MSTP 域与根桥：Instance 1 主根，Instance 2 备根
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

# 3. 下联接入与上联 R-ABR
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit

interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 100
quit

# 4. VRRP 网关（VLAN 10 为 Master 并跟踪上行口，VLAN 20 为 Backup）
interface Vlanif 10
 ip address 10.10.10.252 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.254
 vrrp vrid 10 priority 120
 vrrp vrid 10 preempt-mode timer delay 20
 vrrp vrid 10 track interface GigabitEthernet 0/0/2 reduced 30
quit

interface Vlanif 20
 ip address 10.10.20.252 255.255.255.0
 vrrp vrid 20 virtual-ip 10.10.20.254
 vrrp vrid 20 priority 100
quit

interface Vlanif 100
 ip address 172.16.10.2 255.255.255.252
quit

# 5. OSPF Area 0
ospf 1 router-id 1.1.1.1
 silent-interface Vlanif 10
 silent-interface Vlanif 20
 area 0.0.0.0
  network 10.10.10.0 0.0.0.255
  network 10.10.20.0 0.0.0.255
  network 172.16.10.0 0.0.0.3
quit
return
save

```

#### 设备 3：SW-CORE-B（核心交换机 B - S5700）

```
system-view
sysname SW-CORE-B
vlan batch 10 20 200

interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
 trunkport GigabitEthernet 0/0/23 to 0/0/24
quit

stp mode mstp
stp region-configuration
 region-name CAMPUS
 revision-level 1
 instance 1 vlan 10
 instance 2 vlan 20
 active region-configuration
quit
stp instance 1 root secondary
stp instance 2 root primary

interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit

interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 200
quit

interface Vlanif 10
 ip address 10.10.10.253 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.254
 vrrp vrid 10 priority 100
quit

interface Vlanif 20
 ip address 10.10.20.253 255.255.255.0
 vrrp vrid 20 virtual-ip 10.10.20.254
 vrrp vrid 20 priority 120
 vrrp vrid 20 preempt-mode timer delay 20
 vrrp vrid 20 track interface GigabitEthernet 0/0/2 reduced 30
quit

interface Vlanif 200
 ip address 172.16.20.2 255.255.255.252
quit

ospf 1 router-id 2.2.2.2
 silent-interface Vlanif 10
 silent-interface Vlanif 20
 area 0.0.0.0
  network 10.10.10.0 0.0.0.255
  network 10.10.20.0 0.0.0.255
  network 172.16.20.0 0.0.0.3
quit
return
save

```

#### 设备 4：R-ABR（汇聚/边界路由器 AR2220）

```
system-view
sysname R-ABR

interface GigabitEthernet 0/0/0
 ip address 172.16.10.1 255.255.255.252
quit

interface GigabitEthernet 0/0/1
 ip address 172.16.20.1 255.255.255.252
quit

interface GigabitEthernet 0/0/2
 ip address 172.16.30.1 255.255.255.252
quit

interface GigabitEthernet 2/0/0
 description TO-ISP1-PRIMARY
 ip address 203.0.113.2 255.255.255.252
quit

interface GigabitEthernet 2/0/1
 description TO-ISP2-BACKUP
 ip address 198.51.100.2 255.255.255.252
quit

# 1. 明确双出口接收、发布和重分发的前缀范围
ip ip-prefix ISP_TEST index 10 permit 192.0.2.100 32
ip ip-prefix CAMPUS_EXPORT index 10 permit 10.10.10.0 24
ip ip-prefix CAMPUS_EXPORT index 20 permit 10.10.20.0 24
ip ip-prefix CAMPUS_EXPORT index 30 permit 10.20.1.0 24

route-policy ISP1_PREF permit node 10
 if-match ip-prefix ISP_TEST
 apply local-preference 200
quit
route-policy ISP_TEST_ONLY permit node 10
 if-match ip-prefix ISP_TEST
quit
route-policy CAMPUS_ONLY permit node 10
 if-match ip-prefix CAMPUS_EXPORT
quit

# 2. Area 0 接收实验外网前缀，Area 1 通过 ABR 获得区域间默认路由
ospf 1 router-id 3.3.3.3
 import-route bgp route-policy ISP_TEST_ONLY
 area 0.0.0.0
  network 172.16.10.0 0.0.0.3
  network 172.16.20.0 0.0.0.3
 quit
 area 0.0.0.1
  stub no-summary
  network 172.16.30.0 0.0.0.3
 quit
quit

# 3. BGP 双出口（AS 65100）
bgp 65100
 router-id 3.3.3.3
 peer 203.0.113.1 as-number 65200
 peer 198.51.100.1 as-number 65300
 ipv4-family unicast
  network 10.10.10.0 255.255.255.0
  network 10.10.20.0 255.255.255.0
  network 10.20.1.0 255.255.255.0
  peer 203.0.113.1 enable
  peer 203.0.113.1 route-policy ISP1_PREF import
  peer 203.0.113.1 route-policy CAMPUS_ONLY export
  peer 198.51.100.1 enable
  peer 198.51.100.1 route-policy ISP_TEST_ONLY import
  peer 198.51.100.1 route-policy CAMPUS_ONLY export
 quit
quit
return
save

```

#### 设备 5：R-BRANCH（分支路由器 AR2220）

```
system-view
sysname R-BRANCH

interface GigabitEthernet 0/0/0
 ip address 172.16.30.2 255.255.255.252
quit

interface LoopBack 0
 ip address 10.20.1.1 255.255.255.0
 ospf network-type broadcast
quit

ospf 1 router-id 4.4.4.4
 area 0.0.0.1
  stub
  network 172.16.30.0 0.0.0.3
  network 10.20.1.0 0.0.0.255
quit
return
save

```

#### 设备 6 & 7：R-ISP1（AS 65200 主出口）与 R-ISP2（AS 65300 备出口）

```
# --- R-ISP1 ---
system-view
sysname R-ISP1
interface GigabitEthernet 0/0/0
 ip address 203.0.113.1 255.255.255.252
quit
interface LoopBack 0
 ip address 192.0.2.100 255.255.255.255
quit
bgp 65200
 router-id 203.0.113.1
 peer 203.0.113.2 as-number 65100
 ipv4-family unicast
  network 192.0.2.100 255.255.255.255
  peer 203.0.113.2 enable
quit
return
save

# --- R-ISP2 ---
system-view
sysname R-ISP2
interface GigabitEthernet 0/0/0
 ip address 198.51.100.1 255.255.255.252
quit
interface LoopBack 0
 ip address 192.0.2.100 255.255.255.255
quit
bgp 65300
 router-id 198.51.100.1
 peer 198.51.100.2 as-number 65100
 ipv4-family unicast
  network 192.0.2.100 255.255.255.255
  peer 198.51.100.2 enable
quit
return
save

```

### 4. 分步验证清单

1. **MSTP + Eth-Trunk + VRRP 对齐验证**：

   * 在 SW-ACC 执行 `display stp brief`：Instance 1 的根端口应为 `G0/0/1`（指向 CORE-A），Instance 2 的根端口应为 `G0/0/2`（指向 CORE-B）。

   * 在 SW-CORE-A / B 执行 `display eth-trunk 1`（成员口均为 `Selected`）与 `display vrrp brief`（CORE-A 为 VRID 10 Master / VRID 20 Backup，CORE-B 相反）。

2. **多区域 OSPF Totally Stub 验证**：

   * 在 R-BRANCH 执行 `display ospf lsdb` 与 `display ip routing-table protocol ospf`。Area 1 保留区域内 Type 1/2，并由 R-ABR 通告 Type 3 默认路由。分支借助默认路由访问园区。在 SW-CORE-A 上应看到经 R-ABR 学到的实验外网 `192.0.2.100/32`。

3. **BGP 双出口选路与主备切换验证**：

   * 在 R-ABR 执行 `display bgp routing-table 192.0.2.100 32`：两条路径均有效（`*`），但下一跳 `203.0.113.1`（ISP1）因 `LocPrf = 200` 带 **`>`** 成为最优路径。

   * 在 PC1 执行 `tracert 192.0.2.100`，路径应经过 `SW-CORE-A -> R-ABR -> R-ISP1`。

   * **故障倒换演练**。在隔离实验中对 R-ABR 的 `G2/0/0` 执行 `shutdown`，核对最优下一跳切至 `198.51.100.1`，以及 PC1 到测试地址的探测恢复。用 `undo shutdown` 恢复主链路，确认 ISP1 重新成为最优路径。再断开两条 ISP 链路，确认 Area 0 的外部测试前缀撤销。Area 1 的 Type 3 默认路由是区域边界提供的可达性入口，仍可能存在。

### 5. HCIP 课后排错实战

| 故障编号 | 模拟破坏操作 | 故障现象 | 定位命令与核心原因 | 
| ----- | ----- | ----- | ----- | 
| 故障 1 | 在 R-BRANCH 去掉 Area 1 的 `stub` | R-ABR 与 R-BRANCH 无法建立 OSPF 邻居 | `display ospf error`：Stub 区域属性（Options 字段 E 位）不匹配 | 
| 故障 2 | 将实例 1 的主根角色从 SW-CORE-A 移到 SW-CORE-B，保留 VRRP 角色 | PC1 的二层路径可能经 CORE-B 和 Eth-Trunk 1 到达网关 | 对比 `display stp brief` 和 `display vrrp brief`，恢复实例 1 原主备根后复查 |
| 故障 3 | 把 `ISP1_PREF` 的 Local_Pref 改为 `50` | 两路仍可用，最优路由切到 ISP2 | 对比 BGP 表中的 `LocPrf` 与下一跳，恢复为 `200` 后重验主出口 |

### 6. 选路对照练习

1. 把两侧 Local_Pref 设置为同值，先比较 AS_Path 和 Origin，再判断两个不同邻接 AS 的 MED 是否进入比较。给出预测后用 BGP 表验证。
2. 在 ISP1 额外通告一个本实验白名单之外的前缀。核对邻居保持 `Established`，R-ABR 未接受该前缀。
3. 对比 `display bgp routing-table peer <peer-ip> advertised-routes` 和对端实际安装的路由。记录发布、接收、选优、安装各阶段的证据。[华为 BGP 原理](https://info.support.huawei.com/info-finder/encyclopedia/en/BGP.html)

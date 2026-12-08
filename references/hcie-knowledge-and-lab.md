# 华为 HCIE-Datacom 核心知识体系与综合实操实验

> 适用对象：华为 HCIE-Datacom 备考、大型广域网/园区网架构设计、MPLS BGP VPN / VXLAN EVPN / 双点重分发防环实操与现网割接演练
>
> 配套插图（同目录离线可用，亦支持 Google 云端硬盘在线查看）：
>
> * [HCIE-MPLS-BGP-VPN双层标签转发拓扑图.jpg](https://drive.google.com/file/d/16rho-m3Q1wPGr9iywaJ8PFWBCAvnFvHB/view?usp=drivesdk)
>
> * [HCIE-VXLAN-EVPN架构与双点重分发防环图.jpg](https://drive.google.com/file/d/1F-E_FK7OJFl9c4uCffQVFHRj6J6625L9/view?usp=drivesdk)

## 一、HCIE-Datacom 核心知识图谱

### 1. 多协议双点双向重分发：防环与次优路径治理

* **产生根因**：当两个路由域（例如 OSPF 与 IS-IS）之间存在两台边界路由器（ASBR-1、ASBR-2）同时做双向 `import-route` 时：

  1. **路由回灌成环**：OSPF 路由经 ASBR-1 引入 IS-IS 后，可能被 ASBR-2 再次引入回 OSPF，形成路由环路。

  2. **次优路径（协议优先级差异）**：华为设备中 IS-IS 默认优先级为 `15`，而 OSPF 外部路由（ASE）默认优先级为 `150`；ASBR-2 会优选从 IS-IS 学到的路由而非 OSPF 外部路由，造成流量绕行。

* **标准治理组合拳**：

  1. **Tag 染色防回灌**：在 ASBR-1/2 从 OSPF 引入 IS-IS 时打 `Tag 100`，反向引入时 `deny` 匹配 `Tag 100` 的路由；同理从 IS-IS 引入 OSPF 时打 `Tag 200`，反向 `deny Tag 200`。

  2. **调整外部路由优先级**：在 OSPF 中通过 `preference ase <value>`（或借助 `route-policy` 针对特定前缀调优优先级），使本域路由优先级始终优于跨协议回传的外部路由。

### 2. MPLS LDP 与 MPLS BGP VPN 双平面原理

* **控制平面（路由与标签分发）**：

  * **公网隧道层**：骨干网（PE1 - P - PE2）运行 IGP（OSPF/IS-IS）打通 Loopback `/32` 路由，并运行 **MPLS LDP** 为公网 `/32` 路由分配外层标签（LSP）。

  * **私网路由层**：PE 上创建 VPN 实例（VRF），使用 **RD（Route Distinguisher，如 `65000:1`）** 将 32 位私网 IPv4 前缀扩展为 96 位全局唯一的 **VPNv4** 路由；PE 间通过 **MP-iBGP（`ipv4-family vpnv4`）** 传递私网路由并分配内层 VPN 标签，通过 **RT（Route Target：`export` / `import`）** 控制不同站点间的互通与隔离。

* **数据平面（双层标签转发与 PHP）**：

  * **PE1（Ingress）**：查 VPN 实例路由表，先压入 **内层 VPN 标签**，再根据 BGP Next_Hop 压入 **外层公网 LDP 标签**，发往 P 设备。

  * **P（Transit / PHP 倒数第二跳弹出）**：仅根据外层 LDP 标签查 LFIB 转发；若下一跳为 PE2 且 PE2 分配了隐式空标签（`Label 3`），P 设备执行 **PHP（弹出外层标签）**，将只带内层 VPN 标签的报文发给 PE2。

  * **PE2（Egress）**：收到报文后直接根据内层 VPN 标签定位目标 VPN 实例，弹出内层标签并查私网转发表发往 CE2（省去一次外层查找）。

* **跨域 MPLS VPN 三种方案对比**：

  * **Option A（背靠背 VRF）**：ASBR 间以纯 IP 子接口互联，配置简单但扩展性差（每个 VPN 需独立子接口）。

  * **Option B（ASBR 间 MP-eBGP）**：ASBR 维护所有 VPNv4 路由并通过 MP-eBGP 传递，不建 VRF，但 ASBR 压力大。

  * **Option C（RR 间多跳 MP-eBGP + 三层标签）**：ASBR 仅传递 PE 的公网带标签路由（BGP LSP），扩展性最强，大型运营商骨干网首选。

### 3. 大型园区与数据中心：VXLAN + BGP EVPN

* **架构分层**：**Underlay**（Spine-Leaf 物理全互联，运行 OSPF 或 eBGP 打通 VTEP Loopback 路由）+ **Overlay**（VTEP 之间建立 UDP 4789 的 VXLAN 隧道，通过 24 位 **VNI** 支持高达 1600 万租户隔离）。

* **BGP EVPN 核心路由类型（替代传统泛洪学习）**：

  * **Type 2（MAC/IP Advertisement Route）**：通告主机 MAC 与 IP（ARP 信息），实现跨 Leaf 二层 MAC 同步与 **ARP 广播抑制**。

  * **Type 3（Inclusive Multicast Ethernet Tag Route）**：自动发现同 VNI 下的远端 VTEP，建立头端复制列表处理 BUM（广播/未知单播/组播）流量。

  * **Type 5（IP Prefix Route）**：通告网段级 IP 前缀路由，实现跨子网三层路由及对接外部网络。

* **网关部署模式**：大型园区/数据中心首选 **分布式网关（Symmetric IRB）**——所有 Leaf 均作为三层网关（VBDIF），东西向跨网段流量在入 Leaf 直接完成路由封装，避免集中式网关单点瓶颈。

### 4. SRv6 与广域网演进

* **核心思想**：用 128 位 IPv6 地址直接充当段标识 **SID（`Locator : Function : Args`）**，通过 IPv6 扩展头 **SRH（Segment Routing Header）** 编排显式转发路径。

* **核心优势**：天然兼容现有 IPv6 转发面，**彻底摆脱 LDP 与 RSVP-TE**，极大简化广域网控制面协议栈；常见指令包括 `End`（节点段）、`End.X`（邻接段）、`End.DT4`（解封装查 IPv4 VPN 实例表）。

### 5. HCIE 级故障定界与现网割接红线

* **双平面排错法**：先定界 **控制面**（邻居、LSDB/BGP 表、标签分配、RT 匹配）再定界 **数据面**（LSP/VXLAN 隧道状态、封装 MTU、黑洞/回程路由）。

* **割接四条铁律**：基线全采集（配置 + 路由表条目数 + 光功率）-> 旁挂/灰度切流（优先调大旧路径 Cost/MED 而非直接 `shutdown`）-> 明确止损回退触发条件 -> 逐业务闭环验证。

## 二、HCIE 综合实验 1：MPLS BGP VPN 端到端互联（eNSP / EVE-NG）

本实验在 5 台路由器（`CE1 - PE1 - P - PE2 - CE2`，AR2220 / NE40E）上完整实现 **OSPF 骨干网 + MPLS LDP + MP-iBGP VPNv4 + PE-CE OSPF 双向引入**。若使用 **NE40E（VRP8）**，每台设备配置末尾需额外执行 **`commit`**。

### 1. 实验拓扑与双层标签转发图

```
flowchart LR
    CE1["CE1<br/>Lo0: 192.168.1.1/24"] ---|"G0/0/0 <-> G0/0/0<br/>172.16.1.0/30 (OSPF 100)"| PE1["PE1 (AS 65000)<br/>Lo0: 1.1.1.1/32<br/>VPN_A (RD 65000:1)"]
    PE1 ---|"G0/0/1 <-> G0/0/0<br/>10.0.12.0/30 (OSPF 0 + LDP)"| P["P (骨干核心)<br/>Lo0: 2.2.2.2/32<br/>MPLS LDP (PHP)"]
    P ---|"G0/0/1 <-> G0/0/0<br/>10.0.23.0/30 (OSPF 0 + LDP)"| PE2["PE2 (AS 65000)<br/>Lo0: 3.3.3.3/32<br/>VPN_A (RD 65000:1)"]
    PE2 ---|"G0/0/1 <-> G0/0/0<br/>172.16.2.0/30 (OSPF 100)"| CE2["CE2<br/>Lo0: 192.168.2.1/24"]
    PE1 -.->|"MP-iBGP VPNv4 (RT 65000:100)"| PE2

```

### 2. 接口连线与 IP/MPLS 规划表

| 设备 | 接口 | 对端设备与接口 | IP 地址 | 所属平面与协议 | 
| ----- | ----- | ----- | ----- | ----- | 
| CE1 | G0/0/0 / Lo0 | PE1 G0/0/0 | `172.16.1.2/30` / `192.168.1.1/24` | 客户站点 1（OSPF 100） | 
| PE1 | G0/0/0 | CE1 G0/0/0 | `172.16.1.1/30`（绑定 `VPN_A`） | PE-CE OSPF 100（VPN_A） | 
| PE1 | G0/0/1 / Lo0 | P G0/0/0 | `10.0.12.1/30` / `1.1.1.1/32` | 骨干 OSPF 1 Area 0 + MPLS LDP + MP-iBGP | 
| P | G0/0/0, G0/0/1 / Lo0 | PE1 G0/0/1, PE2 G0/0/0 | `10.0.12.2/30`, `10.0.23.1/30` / `2.2.2.2/32` | 骨干 OSPF 1 Area 0 + MPLS LDP（不跑 BGP） | 
| PE2 | G0/0/0 / Lo0 | P G0/0/1 | `10.0.23.2/30` / `3.3.3.3/32` | 骨干 OSPF 1 Area 0 + MPLS LDP + MP-iBGP | 
| PE2 | G0/0/1 | CE2 G0/0/0 | `172.16.2.1/30`（绑定 `VPN_A`） | PE-CE OSPF 100（VPN_A） | 
| CE2 | G0/0/0 / Lo0 | PE2 G0/0/1 | `172.16.2.2/30` / `192.168.2.1/24` | 客户站点 2（OSPF 100） | 

### 3. 逐设备 VRP 配置脚本

#### 设备 1：CE1（客户边缘路由器 1）

```
system-view
sysname CE1

interface GigabitEthernet 0/0/0
 ip address 172.16.1.2 255.255.255.252
quit

interface LoopBack 0
 ip address 192.168.1.1 255.255.255.0
 ospf network-type broadcast
quit

ospf 100 router-id 11.11.11.11
 area 0.0.0.0
  network 172.16.1.0 0.0.0.3
  network 192.168.1.0 0.0.0.255
quit
return
save

```

#### 设备 2：PE1（运营商边缘路由器 1）

```
system-view
sysname PE1

# 1. 创建 VPN 实例 VPN_A，配置 RD 与 RT
ip vpn-instance VPN_A
 ipv4-family
  route-distinguisher 65000:1
  vpn-target 65000:100 export-extcommunity
  vpn-target 65000:100 import-extcommunity
quit

# 2. 全局开启 MPLS 与 LDP（LSR-ID 必须与 LoopBack 0 一致）
mpls lsr-id 1.1.1.1
mpls
quit
mpls ldp
quit

# 3. 接口配置（注意：先绑定 VPN 实例再配 IP 地址）
interface LoopBack 0
 ip address 1.1.1.1 255.255.255.255
quit

interface GigabitEthernet 0/0/0
 ip binding vpn-instance VPN_A
 ip address 172.16.1.1 255.255.255.252
quit

interface GigabitEthernet 0/0/1
 ip address 10.0.12.1 255.255.255.252
 mpls
 mpls ldp
quit

# 4. 公网骨干 OSPF 1（仅宣告公网互联与 LoopBack 0）
ospf 1 router-id 1.1.1.1
 area 0.0.0.0
  network 1.1.1.1 0.0.0.0
  network 10.0.12.0 0.0.0.3
quit

# 5. 私网 PE-CE OSPF 100（将 BGP VPN 路由引入私网 OSPF）
ospf 100 router-id 172.16.1.1 vpn-instance VPN_A
 import-route bgp
 area 0.0.0.0
  network 172.16.1.0 0.0.0.3
quit

# 6. MP-iBGP：在 vpnv4 地址族建立 PE 间邻居，并在 VPN 实例下引入 OSPF 100
bgp 65000
 router-id 1.1.1.1
 peer 3.3.3.3 as-number 65000
 peer 3.3.3.3 connect-interface LoopBack 0
 ipv4-family vpnv4
  peer 3.3.3.3 enable
 quit
 ipv4-family vpn-instance VPN_A
  import-route ospf 100
 quit
quit
return
save

```

#### 设备 3：P（运营商骨干核心路由器）

```
system-view
sysname P

mpls lsr-id 2.2.2.2
mpls
quit
mpls ldp
quit

interface LoopBack 0
 ip address 2.2.2.2 255.255.255.255
quit

interface GigabitEthernet 0/0/0
 ip address 10.0.12.2 255.255.255.252
 mpls
 mpls ldp
quit

interface GigabitEthernet 0/0/1
 ip address 10.0.23.1 255.255.255.252
 mpls
 mpls ldp
quit

ospf 1 router-id 2.2.2.2
 area 0.0.0.0
  network 2.2.2.2 0.0.0.0
  network 10.0.12.0 0.0.0.3
  network 10.0.23.0 0.0.0.3
quit
return
save

```

#### 设备 4：PE2（运营商边缘路由器 2）

```
system-view
sysname PE2

ip vpn-instance VPN_A
 ipv4-family
  route-distinguisher 65000:1
  vpn-target 65000:100 export-extcommunity
  vpn-target 65000:100 import-extcommunity
quit

mpls lsr-id 3.3.3.3
mpls
quit
mpls ldp
quit

interface LoopBack 0
 ip address 3.3.3.3 255.255.255.255
quit

interface GigabitEthernet 0/0/0
 ip address 10.0.23.2 255.255.255.252
 mpls
 mpls ldp
quit

interface GigabitEthernet 0/0/1
 ip binding vpn-instance VPN_A
 ip address 172.16.2.1 255.255.255.252
quit

ospf 1 router-id 3.3.3.3
 area 0.0.0.0
  network 3.3.3.3 0.0.0.0
  network 10.0.23.0 0.0.0.3
quit

ospf 100 router-id 172.16.2.1 vpn-instance VPN_A
 import-route bgp
 area 0.0.0.0
  network 172.16.2.0 0.0.0.3
quit

bgp 65000
 router-id 3.3.3.3
 peer 1.1.1.1 as-number 65000
 peer 1.1.1.1 connect-interface LoopBack 0
 ipv4-family vpnv4
  peer 1.1.1.1 enable
 quit
 ipv4-family vpn-instance VPN_A
  import-route ospf 100
 quit
quit
return
save

```

#### 设备 5：CE2（客户边缘路由器 2）

```
system-view
sysname CE2

interface GigabitEthernet 0/0/0
 ip address 172.16.2.2 255.255.255.252
quit

interface LoopBack 0
 ip address 192.168.2.1 255.255.255.0
 ospf network-type broadcast
quit

ospf 100 router-id 22.22.22.22
 area 0.0.0.0
  network 172.16.2.0 0.0.0.3
  network 192.168.2.0 0.0.0.255
quit
return
save

```

### 4. 分步验证清单

1. **公网 LDP 隧道验证**：在 PE1、P、PE2 执行 `display mpls ldp session`（状态均为 **`Operational`**）和 `display mpls lsp`（PE1 存在到达 `3.3.3.3/32` 的出标签 LSP）。

2. **MP-iBGP VPNv4 验证**：在 PE1 执行 `display bgp vpnv4 all peer`（`3.3.3.3` 为 **`Established`**）与 `display bgp vpnv4 all routing-table`，可见 `192.168.2.0/24` 且分配了私网内层标签。

3. **私网端到端与标签转发验证**：

   * 在 PE1 执行 `display ip routing-table vpn-instance VPN_A`，可见 `192.168.2.0/24` 下一跳为 `3.3.3.3`（迭代至 LDP LSP）。

   * 在 CE1 执行 `ping -a 192.168.1.1 192.168.2.1` 应**通**；执行 `tracert -a 192.168.1.1 192.168.2.1` 可观察到骨干 P 设备的 MPLS 标签跳数。

## 三、HCIE 专项核心配置模板

### 1. 双点双向重分发 Tag 防环模板（ASBR-1 / ASBR-2 通用）

```
# 1. OSPF 引入 IS-IS：拒绝来自 IS-IS 的回灌路由 (Tag 200)，其余打标 Tag 100
route-policy O2I deny node 10
 if-match tag 200
route-policy O2I permit node 20
 apply tag 100

# 2. IS-IS 引入 OSPF：拒绝来自 OSPF 的回灌路由 (Tag 100)，其余打标 Tag 200
route-policy I2O deny node 10
 if-match tag 100
route-policy I2O permit node 20
 apply tag 200

# 3. 在 OSPF 与 IS-IS 中调用（IS-IS 需开启 cost-style wide 才支持 Tag）
isis 1
 cost-style wide
 import-route ospf 1 route-policy O2I
quit
ospf 1
 preference ase 14
 import-route isis 1 route-policy I2O
quit

```

### 2. CloudEngine（VRP8）VXLAN + BGP EVPN 分布式网关核心片段

```
# 1. 开启 EVPN 作为 VXLAN 控制面并配置租户 VRF（L3 VNI 5010）
evpn-overlay enable
ip vpn-instance TENANT_1
 ipv4-family
  route-distinguisher 65100:10
  vpn-target 65100:10 export-extcommunity evpn
  vpn-target 65100:10 import-extcommunity evpn
 vxlan vni 5010
quit

# 2. 创建二层广播域 BD 10 与 L2 VNI 10010，并绑定 EVPN 实例
bridge-domain 10
 vxlan vni 10010
 evpn
  route-distinguisher 65100:10010
  vpn-target 65100:10010 export-extcommunity
  vpn-target 65100:10010 import-extcommunity
quit

# 3. 分布式三层网关 VBDIF 10（开启 ARP 广播抑制与分布式网关）
interface Vbdif 10
 ip binding vpn-instance TENANT_1
 ip address 10.10.10.254 255.255.255.0
 vxlan anycast-gateway enable
 arp collect host enable
quit

# 4. NVE 隧道接口（指定本地 VTEP 源地址并启用 BGP 头端复制）
interface Nve 1
 source 10.255.0.1
 vni 10010 head-end peer-list protocol bgp
quit
commit

```

## 四、HCIE 级故障排错实战

| 故障编号 | 故障现象 | 定界命令 | 核心根因与修复 | 
| ----- | ----- | ----- | ----- | 
| 故障 1 | PE1 的 `display bgp vpnv4 all routing-table` 有对端路由，但 `VPN_A` 路由表里没有 | `display ip vpn-instance verbose` | **RT 不匹配**：PE1 的 `import-extcommunity` 未包含 PE2 的 `export-extcommunity` | 
| 故障 2 | PE1 与 PE2 的 MP-iBGP 为 `Established`，路由表有路由，但 CE1 ping CE2 不通 | `display mpls lsp` / `display mpls ldp session` | **公网 LSP 断裂**：P 设备漏配 `mpls ldp` 或 `lsr-id` 与 LoopBack 0 `/32` 路由不一致，导致隧道迭代失败 | 
| 故障 3 | 双点重分发后某网段在 OSPF 与 IS-IS 间震荡或绕行 | `display ip routing-table <prefix> verbose` | 未在 IS-IS 开启 `cost-style wide` 导致 Tag 丢失，或 OSPF ASE 优先级 `150` 劣于 IS-IS `15` 引发次优路径 | 

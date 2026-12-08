# 华为 HCIE-Datacom 核心知识体系与综合实操实验

> 适用对象：华为 HCIE-Datacom 备考、大型广域网/园区网架构设计、MPLS BGP VPN / VXLAN EVPN / 双点重分发防环实操与现网割接演练
>
## 学习路线

用同一条业务前缀贯穿排障。先确认业务路由收到并导入正确的实例，再检查下一跳递归、隧道封装、目的端交付和回程。

配套图片可从仓库下载。[MPLS VPN 拓扑](../assets/diagrams/hcie-mpls-topology.png) · [MPLS 标签栈](../assets/diagrams/hcie-mpls-labels.png) · [VXLAN EVPN](../assets/diagrams/hcie-vxlan-evpn.png) · [双点重分发](../assets/diagrams/hcie-redistribution.png)

## 一、HCIE-Datacom 核心知识图谱

### 1. 多协议双点双向重分发：防环与次优路径治理

* **产生根因**：当两个路由域（例如 OSPF 与 IS-IS）之间存在两台边界路由器（ASBR-1、ASBR-2）同时做双向 `import-route` 时：

  1. **路由回灌成环**：OSPF 路由经 ASBR-1 引入 IS-IS 后，可能被 ASBR-2 再次引入回 OSPF，形成路由环路。

  2. **次优路径（协议优先级差异）**：华为设备中 IS-IS 默认优先级为 `15`，而 OSPF 外部路由（ASE）默认优先级为 `150`；ASBR-2 会优选从 IS-IS 学到的路由而非 OSPF 外部路由，造成流量绕行。

```mermaid
flowchart LR
    OSPF["OSPF 域"] -->|"前缀白名单"| O2I["ASBR-1 / ASBR-2<br/>拒绝 Tag 200，发布时打 Tag 100"]
    O2I --> ISIS["IS-IS 域"]
    ISIS -->|"前缀白名单"| I2O["ASBR-1 / ASBR-2<br/>拒绝 Tag 100，发布时打 Tag 200"]
    I2O --> OSPF
```

* **标准治理组合拳**：

  1. **Tag 染色防回灌**：在 ASBR-1/2 从 OSPF 引入 IS-IS 时打 `Tag 100`，反向引入时 `deny` 匹配 `Tag 100` 的路由；同理从 IS-IS 引入 OSPF 时打 `Tag 200`，反向 `deny Tag 200`。

  2. **控制候选路由范围**。在两台 ASBR 上为每个方向维护源前缀白名单，先拒绝从对侧回传的 Tag，再允许本域计划发布的前缀。只有证实同一前缀发生选路竞争后才评估是否调整 Preference，并核对两个出口的影响。Tag 策略和路由选优分别验证。

### 2. MPLS LDP 与 MPLS BGP VPN 双平面原理

* **控制平面（路由与标签分发）**：

  * **公网隧道层**：骨干网（PE1 - P - PE2）运行 IGP（OSPF/IS-IS）打通 Loopback `/32` 路由，并运行 **MPLS LDP** 为公网 `/32` 路由分配外层标签（LSP）。

  * **私网路由层**。RD 与 IPv4 前缀组成 VPNv4 前缀，允许不同 VPN 发布重叠的 IPv4 地址。发布 PE 经 MP-BGP 携带 VPN 标签和导出 RT，接收 PE 根据导入 RT 将路由加入对应 VPN 实例。两个 PE 可以用不同 RD 发布同一租户的前缀，并用匹配的 RT 互通。[RFC 4364](https://www.rfc-editor.org/rfc/rfc4364.html)

* **数据平面（双层标签转发与 PHP）**：

  * **PE1（Ingress）**：查 VPN 实例路由表，先压入 **内层 VPN 标签**，再根据 BGP Next_Hop 压入 **外层公网 LDP 标签**，发往 P 设备。

  * **P（Transit / PHP 倒数第二跳弹出）**：仅根据外层 LDP 标签查 LFIB 转发；若下一跳为 PE2 且 PE2 分配了隐式空标签（`Label 3`），P 设备执行 **PHP（弹出外层标签）**，将只带内层 VPN 标签的报文发给 PE2。

  * **PE2（Egress）**。根据内层 VPN 标签执行对应的转发动作。按实例分配标签时，PE2 可用标签定位 VPN 实例后查私网表。按路由等其他粒度分配标签时，标签可对应更具体的转发动作。

```mermaid
flowchart LR
    CE1["CE1<br/>IPv4 报文"] --> PE1["PE1<br/>查 VRF 并压入标签栈"]
    PE1 -->|"外层 LDP 标签 + 内层 VPN 标签"| P["P<br/>收到隐式空标签时对外层做 PHP"]
    P -->|"内层 VPN 标签"| PE2["PE2<br/>执行 VPN 标签的转发动作"]
    PE2 -->|"IPv4 报文"| CE2["CE2"]
```

* **跨域 MPLS VPN 三种方案对比**：

  * **Option A（背靠背 VRF）**：ASBR 间以纯 IP 子接口互联，配置简单但扩展性差（每个 VPN 需独立子接口）。

  * **Option B（ASBR 间 MP-eBGP）**：ASBR 维护所有 VPNv4 路由并通过 MP-eBGP 传递，不建 VRF，但 ASBR 压力大。

  * **Option C（RR 间多跳 MP-eBGP + 三层标签）**：ASBR 仅传递 PE 的公网带标签路由（BGP LSP），扩展性最强，大型运营商骨干网首选。

### 3. 大型园区与数据中心：VXLAN + BGP EVPN

* **架构分层**。在典型 Spine-Leaf 架构中，每台 Leaf 上联各台 Spine。Underlay 为 VTEP 地址提供 IP 可达性，Overlay 用 VXLAN 承载业务，用 EVPN 分发可达信息。VXLAN 使用 24 位 VNI，设备支持的实例规模需查产品规格。检查 Underlay MTU 能否容纳外层以太网、IP、UDP 和 VXLAN 封装。

* **BGP EVPN 核心路由类型（替代传统泛洪学习）**：

  * **Type 2（MAC/IP Advertisement Route）**。通告主机 MAC，可选带 IP 绑定。MAC/IP 绑定可供 ARP 抑制使用，还需设备启用并支持相应功能。

  * **Type 3（Inclusive Multicast Ethernet Tag Route）**：自动发现同 VNI 下的远端 VTEP，建立头端复制列表处理 BUM（广播/未知单播/组播）流量。

  * **Type 5（IP Prefix Route）**：通告网段级 IP 前缀路由，实现跨子网三层路由及对接外部网络。

* **分布式网关与对称 IRB**。同子网已知单播通常通过二层 VNI 转发。对称 IRB 的跨子网流量在入口 VTEP 从源广播域进入租户 VRF，经三层 VNI 跨 Fabric，在出口 VTEP 进入目的广播域。验收时分别检查同子网、跨子网和 BUM 三类流量。支持的方式随设备和版本变化。[华为 VXLAN 原理](https://info.support.huawei.com/info-finder/encyclopedia/zh/detail?action=queryEntityDetail&keyword=VXLAN)

```mermaid
flowchart LR
    H1["主机 A<br/>源广播域"] --> L1["Leaf 1<br/>入口 VTEP"]
    L1 -->|"外层 IP / UDP 4789"| Spine["Spine<br/>Underlay IP 转发"]
    Spine --> L2["Leaf 2<br/>出口 VTEP"]
    L2 --> H2["主机 B<br/>目的广播域"]
    L1 -.->|"EVPN Type 2、3、5<br/>按业务场景发布"| L2
```

### 4. SRv6 与广域网演进

* **核心思想**：用 128 位 IPv6 地址直接充当段标识 **SID（`Locator : Function : Args`）**，通过 IPv6 扩展头 **SRH（Segment Routing Header）** 编排显式转发路径。

* **SRv6 BE 与 SRv6 TE Policy**。BE 可通过 IGP 到达远端 Locator，业务路由可携带服务 SID。TE Policy 依据候选路径的段列表决定转发路径。排查顺序为 Locator 可达性、服务 SID 与本地 SID 行为、策略状态、封装开销及回程。常见行为包括 `End`、`End.X` 和解封装后在指定 IPv4 表中查找的 `End.DT4`。[华为 SRv6 原理](https://info.support.huawei.com/info-finder/encyclopedia/en/SRv6.html)

### 5. HCIE 级故障定界与现网割接红线

* **双平面排错法**：先定界 **控制面**（邻居、LSDB/BGP 表、标签分配、RT 匹配）再定界 **数据面**（LSP/VXLAN 隧道状态、封装 MTU、黑洞/回程路由）。

* **割接四条铁律**：基线全采集（配置 + 路由表条目数 + 光功率）-> 旁挂/灰度切流（优先调大旧路径 Cost/MED 而非直接 `shutdown`）-> 明确止损回退触发条件 -> 逐业务闭环验证。

## 二、HCIE 综合实验 1：MPLS BGP VPN 端到端互联（eNSP / EVE-NG）

本实验使用五台支持相应功能的路由器，实现 OSPF 骨干、MPLS LDP、MP-iBGP VPNv4 与 PE-CE OSPF。启动实验前，用 `display version` 核对镜像是否支持这些功能，并核对接口编号。候选配置模式需在验证前提交配置。PE1 的 RD 为 `65000:1`，PE2 的 RD 为 `65000:2`，两端 VPN 实例的导入和导出 RT 均为 `65000:100`。

> 配置块中的 `#` 行是注释。录入命令时跳过注释，并先核对实验镜像的接口编号和功能。

### 1. 实验拓扑与双层标签转发图

```mermaid
flowchart LR
    CE1["CE1<br/>Lo0: 192.168.1.1/24"] ---|"G0/0/0 ↔ G0/0/0<br/>172.16.1.0/30 (OSPF 100)"| PE1["PE1 (AS 65000)<br/>Lo0: 1.1.1.1/32<br/>VPN_A (RD 65000:1)"]
    PE1 ---|"G0/0/1 ↔ G0/0/0<br/>10.0.12.0/30 (Area 0 + LDP)"| P["P (骨干核心)<br/>Lo0: 2.2.2.2/32<br/>MPLS LDP (PHP)"]
    P ---|"G0/0/1 ↔ G0/0/0<br/>10.0.23.0/30 (Area 0 + LDP)"| PE2["PE2 (AS 65000)<br/>Lo0: 3.3.3.3/32<br/>VPN_A (RD 65000:2)"]
    PE2 ---|"G0/0/1 ↔ G0/0/0<br/>172.16.2.0/30 (OSPF 100)"| CE2["CE2<br/>Lo0: 192.168.2.1/24"]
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
  route-distinguisher 65000:2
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

   * 在 CE1 执行 `ping -a 192.168.1.1 192.168.2.1`，再从 CE2 以对端 Loopback 为目标发起反向探测。`tracert` 是否显示骨干跳点和标签取决于 TTL 传播、ICMP 扩展和镜像。可对比 PE1–P 和 P–PE2 两段抓包，判断外层标签是否按 PHP 预期弹出。

4. **验证租户隔离**。在隔离实验中，仅更改 PE1 的 VPN 导入 RT 为不匹配的值。记录 PE1 的 VPNv4 表中的路由、`VPN_A` 路由表和端到端探测。还原导入 RT 后确认路由和业务恢复。BGP 邻居在此过程中应保持 `Established`。

## 三、HCIE 专项核心配置模板

### 1. 双点双向重分发 Tag 防环模板（ASBR-1 / ASBR-2 通用）

示例只发布 OSPF 域的 `10.10.0.0/16` 与 IS-IS 域的 `10.20.0.0/16`，均为精确匹配。两台 ASBR 使用相同的 Tag 约定和前缀清单。部署前确认设备能在相应协议的路由通告中携带 Tag。

```
ip ip-prefix OSPF_ORIGIN index 10 permit 10.10.0.0 16
ip ip-prefix ISIS_ORIGIN index 10 permit 10.20.0.0 16

# 1. OSPF 引入 IS-IS：拒绝回灌，只发布 OSPF 白名单
route-policy O2I deny node 10
 if-match tag 200
quit
route-policy O2I permit node 20
 if-match ip-prefix OSPF_ORIGIN
 apply tag 100
quit

# 2. IS-IS 引入 OSPF：拒绝回灌，只发布 IS-IS 白名单
route-policy I2O deny node 10
 if-match tag 100
quit
route-policy I2O permit node 20
 if-match ip-prefix ISIS_ORIGIN
 apply tag 200
quit

# 3. 在 OSPF 与 IS-IS 中调用（IS-IS 需开启 cost-style wide 才支持 Tag）
isis 1
 cost-style wide
 import-route ospf 1 route-policy O2I
quit
ospf 1
 import-route isis 1 route-policy I2O
quit

```

### 2. CloudEngine（VRP8）VXLAN + BGP EVPN 分布式网关核心片段

以下片段展示单台 Leaf 上的租户对象。完整实验还需要两端 VTEP Loopback 可达、BGP EVPN 邻居、业务接入口与 BD 绑定、网关参数一致，以及符合目标版本的命令视图和提交方式。验证顺序为 Underlay 路由 → EVPN 路由及 RT → 本地 BD/VNI 和隧道 → MAC/ARP → 同子网和跨子网探测。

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
| 故障 1 | PE1 的 VPNv4 表有对端路由，`VPN_A` 路由表没有 | `display bgp vpnv4 all routing-table`、`display ip vpn-instance verbose` | 先核对远端导出 RT 和本地导入 RT。RT 匹配时检查该 VPNv4 路由是否有效，以及下一跳能否递归 |
| 故障 2 | PE1 与 PE2 的 MP-iBGP 为 `Established`，CE1 ping CE2 不通 | `display mpls lsp`、`display mpls ldp session` | 核对到远端 PE 的公网 LSP、各段 LDP 邻接及出标签。若隧道正常，再核对 VPN 标签、CE 路由和回程 |
| 故障 3 | 双点重分发后某网段在 OSPF 与 IS-IS 间震荡或绕行 | `display ip routing-table <prefix> verbose`、两域 LSDB | 同时排查 Tag 是否传到另一台 ASBR、白名单是否匹配、路由来源和优先级是否符合预期 |

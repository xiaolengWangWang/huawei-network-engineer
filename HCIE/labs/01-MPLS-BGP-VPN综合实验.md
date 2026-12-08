# MPLS BGP VPN 端到端综合实验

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

# 华为 HCIA-Datacom 核心知识体系与综合实操实验

> 适用对象：华为数通（Datacom）入门备考、eNSP / EVE-NG 实操演练与企业网基础运维参考
>
> 配套插图（同目录离线可用，亦支持 Google 云端硬盘在线查看）：
>
> * [HCIA-综合实验网络拓扑图.jpg](https://drive.google.com/file/d/1D0u8yye9BDc0a-zna_EAu1_bDscRTVfL/view?usp=drivesdk)
>
> * [HCIA-OSPF邻居状态机示意图.jpg](https://drive.google.com/file/d/18vMK4M1inUH26klhEawIizalzW1LPPc9/view?usp=drivesdk)

## 一、HCIA-Datacom 核心知识图谱

### 1. 数通基础与 VRP 命令行

* **数据封装与转发**：应用层 -> TCP/UDP（端口号）-> IP（源/目 IP）-> 以太网帧（源/目 MAC + FCS）。

* **跨网段转发铁律**：无 NAT 时，**源/目 IP 始终不变，源/目 MAC 逐跳更换**。同网段通过 ARP 广播解析目标 MAC；跨网段先 ARP 解析默认网关 MAC，再由网关查路由表逐跳转发。

* **子网划分（VLSM）**：掌握 `/24` 到 `/30` 的块大小与可用主机数（`2^(32-n) - 2`），设备互联链路通常采用 `/30`（2 个可用主机位）。

* **VRP 视图与核心命令**：

  * 用户视图 `<Huawei>`：查看状态（`display`）、连通测试（`ping`/`tracert`）、保存配置（`save`）。

  * 系统视图 `[Huawei]`：`system-view` 进入，用于全局配置与进入接口/协议视图。

* **高频考坑**：华为命令为 `display` / `undo` / `save`，切勿与 Cisco 的 `show` / `no` / `write` 混淆；实验或现网变更后必须在用户视图执行 `save`。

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

* **路由选路三原则**：

  1. **最长掩码匹配**（最优先）。

  2. 掩码相同比 **路由优先级（Preference，越小越优）**：直连 `0` < OSPF 内部 `10` < 静态 `60` < OSPF 外部 `150`。

  3. 优先级相同比 **开销（Cost，越小越优）**，开销相同则形成等价负载均衡（ECMP）。

* **浮动静态路由**：为备份静态路由设置更大优先级（如 `ip route-static 0.0.0.0 0.0.0.0 203.0.113.5 preference 70`），主链路中断时自动生效。

* **单区域 OSPF 核心原理**：

  * **5 种报文**：Hello（发现/保活邻居）、DD（LSDB 摘要）、LSR（请求缺失 LSA）、LSU（携带完整 LSA 更新）、LSAck（确认）。

  * **7 种邻居状态**：`Down -> Init -> 2-Way -> ExStart -> Exchange -> Loading -> Full`。

```
flowchart LR
    S1["1. Down"] -->|"发送 Hello"| S2["2. Init"]
    S2 -->|"收到含己方 Router-ID 的 Hello"| S3["3. 2-Way (选举 DR/BDR)"]
    S3 -->|"发送空 DD 选主从"| S4["4. ExStart"]
    S4 -->|"互发 DD 摘要"| S5["5. Exchange"]
    S5 -->|"LSR / LSU / LSAck 同步"| S6["6. Loading"]
    S6 -->|"LSDB 完全一致"| S7["7. Full (邻接建立)"]

```

* **高频考坑**：OSPF 的 `network` 语句必须填写反掩码（通配符，例如 `0.0.0.255`）而非子网掩码；两端 Area ID、Hello/Dead 计时器、认证或 MTU 不匹配会导致邻居无法到达 `Full`。

### 4. 网络服务与安全（DHCP、ACL、NAT）

* **DHCP 四步交互**：`Discover（广播） -> Offer -> Request（广播） -> ACK`。

* **ACL 规则**：华为默认步长为 `5`，**自上而下逐条匹配，命中即停止**；基本 ACL（`2000-2999`）仅匹配源 IP，高级 ACL（`3000-3999`）支持匹配协议、源/目 IP 与端口号。

* **NAT 分类**：静态 NAT（一对一）、NAPT（地址池 + 端口复用）、**Easy-IP（复用出接口公网 IP，最常用）**、**NAT Server（端口映射发布内网服务）**。

* **高频考坑**：在华为设备中，`traffic-filter` 引用 ACL 时默认放行未命中流量，而 NAT / 路由策略引用 ACL 时默认拒绝未命中流量；建议显式写明最后一条 `permit` 或 `deny` 规则避免误判。

### 5. 拓展模块（IPv6、WLAN、自动化）

* **IPv6**：128 位地址，取消广播改用组播，使用 NDP（NS/NA 报文）替代 ARP，链路本地地址前缀为 `FE80::/10`。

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

## 二、HCIA-Datacom 综合实操实验（eNSP / EVE-NG）

本实验在一张小型企业网拓扑中完整串联 **VLAN + Trunk + 三层交换 VLANIF + DHCP + 单区域 OSPF + 基本/高级 ACL + Easy-IP NAT**，默认采用华为 VRP5 经典实验设备（S3700 / S5700 / AR2220）。

### 1. 实验网络拓扑图

```
flowchart LR
    subgraph Access["接入层 (Access Zone)"]
        PC1["PC1<br/>VLAN 10: 192.168.10.0/24"] ---|"E0/0/1 (Access)"| SWACC["SW-ACC (S3700)"]
        PC2["PC2<br/>VLAN 20: 192.168.20.0/24"] ---|"E0/0/2 (Access)"| SWACC
    end
    subgraph Core["核心与出口层 (Core & Routing)"]
        SWACC ---|"G0/0/1 <-> G0/0/1<br/>Trunk VLAN 10, 20"| SWCORE["SW-CORE (S5700)<br/>DHCP + VLANIF 10/20/100"]
        SWCORE ---|"G0/0/2 <-> G0/0/0<br/>VLAN 100: 172.16.100.0/30<br/>OSPF Area 0"| REGRESS["R-EGRESS (AR2220)<br/>ACL 3000 + Easy-IP NAT"]
    end
    subgraph WAN["外网模拟 (WAN)"]
        REGRESS ---|"G0/0/1 <-> G0/0/0<br/>203.0.113.0/30"| RISP["R-ISP (AR2220)<br/>Lo0: 8.8.8.8/32"]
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
| R-ISP | G0/0/0 / Lo0 | R-EGRESS G0/0/1 | `203.0.113.1/30` / `8.8.8.8/32` | 模拟运营商与外网目标 | 

### 3. 实验需求与转发路径

1. PC1 与 PC2 通过 DHCP 自动获取各自网段地址与网关，且支持跨 VLAN 互通。

2. SW-CORE 与 R-EGRESS 运行单区域 OSPF（Area 0），并由 R-EGRESS 下发默认路由。

3. R-EGRESS 配置 Easy-IP NAT，使办公区 PC1 可访问外网 `8.8.8.8`（R-ISP 不配私网回程路由，用于验证 NAT）。

4. 在 R-EGRESS 入接口下发高级 ACL 3000，禁止财务区 PC2（`192.168.20.0/24`）访问外网 `8.8.8.8`，但不影响 PC2 与 PC1 内网互通。

```
flowchart LR
    P1["PC1 (192.168.10.x)"] -->|"1. 查网关 Vlanif10"| C["SW-CORE (查默认路由 O_ASE)"]
    C -->|"2. 经 172.16.100.1"| E["R-EGRESS<br/>ACL 3000 放行 -> Easy-IP NAT 转为 203.0.113.2"]
    E -->|"3. 转发至公网"| ISP["R-ISP (8.8.8.8) -> 正常回包"]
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

# 高级 ACL 3000：禁止财务区访问 8.8.8.8，放行其他流量
acl number 3000
 rule 5 deny ip source 192.168.20.0 0.0.0.255 destination 8.8.8.8 0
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
 ip address 8.8.8.8 255.255.255.255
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

   * `PC1 -> 8.8.8.8`：ping **通**；在 R-EGRESS 执行 `display nat session all`，可见源 IP 已转换为 `203.0.113.2`。

   * `PC2 -> 8.8.8.8`：ping **不通**；在 R-EGRESS 执行 `display acl 3000`，可见 `rule 5` 命中计数（`matches`）增加。

### 6. 课后排错实战（建议动手制造故障再排查）

| 故障编号 | 模拟破坏操作 | 故障现象 | 定位命令与核心原因 | 
| ----- | ----- | ----- | ----- | 
| 故障 1 | 删除 SW-CORE `G0/0/1` 的 VLAN 20 放行 | PC2 无法获取 DHCP 地址 | `display port vlan active`：Trunk 漏放行 VLAN 20，DHCP Discover 被丢弃 | 
| 故障 2 | 删除 R-EGRESS `default-route-advertise` | PC1 能 ping 通 PC2，但无法 ping 通 `8.8.8.8` | `display ip routing-table`：SW-CORE 缺失 `0.0.0.0/0` 默认路由 | 
| 故障 3 | 删除 R-EGRESS `nat outbound 2000` | PC1 ping `8.8.8.8` 超时，但在 R-ISP `G0/0/0` 抓包可见请求 | `display nat outbound` / `display ip routing-table`：私网源 IP 未转换，R-ISP 无回程路由 | 

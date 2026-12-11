# 故障排查索引

先按**现象**找到入口，再沿着报文或路由的方向逐段检查。不要因为邻居已经建立、接口显示 Up，就直接判断业务正常。

> **使用顺序：** 固定源、目的、协议和实例 → 找到故障第一次出现的位置 → 核对设备状态与计数 → 只修改已确认的问题 → 从正向、回程和业务层复验。
>
> 本索引中的命令和预期状态用于指导检查，不代表已经在真实设备上执行。具体命令以设备型号和 VRP 版本为准。

## HCIA：接入、地址与二三层连通

| 看到的现象 | 先判断什么 | 直达内容 |
|---|---|---|
| 终端拿不到 IP，抓包有 Discover、没有 Offer | Discover 是否到达服务器/中继；地址池是否可分配；Offer 是否从正确路径返回 | [DHCP 故障决策树](../HCIA/lessons/dhcp.md#dhcp-troubleshooting) |
| DHCP 服务器在另一个网段，客户端广播没有到服务器 | 网关是否配置中继、Relay 是否收到客户端请求、服务器是否有对应网段地址池 | [DHCP Relay 短课](../HCIA/lessons/dhcp-relay.md) |
| 终端拿到错误网关，或抓包发现多个 DHCP Offer | 合法 DHCP Server 的应答是否从可信端口进入；是否有非法服务器或错误信任配置 | [DHCP Snooping 排障与绑定表](../HCIA/lessons/dhcp-snooping.md) |
| 同 VLAN 跨交换机不通 | 两端接入口 VLAN、Trunk 放行列表、生成树端口状态 | [Trunk 故障入口](../HCIA/lessons/trunk.md) |
| 同 VLAN 能通，跨 VLAN 不通 | VLANIF 状态、网关 ARP、路由和 ACL 方向 | [VLANIF 故障入口](../HCIA/lessons/vlanif.md) |

## HCIP：路由学习、策略与转发

| 看到的现象 | 先判断什么 | 直达内容 |
|---|---|---|
| OSPF 邻接起不来，或 Full 后没有目标路由 | 邻居状态、LSDB、OSPF 路由表、全局路由表逐层对照 | [OSPF 邻接与路由故障决策树](ospf-neighbor.md#ospf-neighbor-troubleshooting) |
| BGP 邻居 Established，却收不到目标前缀 | 发送端是否有路由、是否向该 Peer 发布、接收端是否允许并安装 | [BGP 前缀缺失故障决策树](../HCIP/lessons/bgp-missing-prefix.md#bgp-missing-prefix-troubleshooting) |
| BGP 表已有前缀，但下一跳不可达 | 下一跳能否通过直连、静态或 IGP 递归解析 | [BGP 下一跳排查](../HCIP/lessons/bgp-next-hop.md) |
| 邻居起来了，业务仍不通 | 协议路由、全局 RIB、FIB、去程和回程是否一致 | [从路由表追到实际转发](../HCIP/lessons/route-to-forwarding.md) |
| 主出口接口 Up，但业务已经中断 | 探测目标、探测源、跟踪对象、备用路径和回切条件 | [双出口故障切换](../HCIP/lessons/dual-egress-failover.md) |

## HCIE：VPN、标签与数据中心转发

| 看到的现象 | 先判断什么 | 直达内容 |
|---|---|---|
| PE 收到 VPNv4 路由，目标 VRF 却没有 | VPNv4 前缀、RD/RT、VRF Import RT、导入策略、下一跳和 VRF 路由 | [VPN 路由导入故障决策树](../HCIE/lessons/vpn-route-import.md#vpn-route-import-troubleshooting) |
| VXLAN 小包能通，大包失败 | 端到端 MTU、封装开销、Underlay 路径和分片/丢弃证据 | [VXLAN MTU 排查](../HCIE/lessons/vxlan-mtu.md) |
| MPLS VPN 路由存在，业务报文不通 | VPN 服务标签、传输标签、LFIB、PE-CE 路由和回程 | [MPLS BGP VPN 综合实验](../HCIE/labs/01-MPLS-BGP-VPN综合实验.md) |

## 排障记录至少写清楚什么

1. **范围：** 设备型号、VRP 版本、接口、VLAN/VRF、源地址和目的地址。
2. **现象：** 从什么时候开始、影响哪些终端/前缀/业务，是否间歇发生。
3. **证据：** 命令原始输出、抓包位置、计数器变化和时间。
4. **边界：** 报文或路由最后一次正常出现的位置，以及第一次缺失的位置。
5. **处理：** 一次只改一个已确认因素，记录变更前后差异。
6. **复验：** 正向、回程、业务端口和故障恢复后都要验证。

[返回首页](../README.md) · [HCIA 短课目录](../HCIA/lessons/README.md) · [HCIP 短课目录](../HCIP/lessons/README.md) · [HCIE 短课目录](../HCIE/lessons/README.md)




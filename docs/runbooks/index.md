---
id: runbooks-index
title: 高频排障速查索引
track: runbook
type: index
status: stable
tags: [runbook, troubleshooting, vrp]
---

# 高频排障速查与故障拦截索引

按「报文截断点 → 核心检查字段 → 首选华为 VRP 命令」汇总全部 19 篇上线专题的高频排障入口，与动态海报中的 **故障拦截** 模式一一对应。

## 全站专题快速索引

<!-- AUTO:INDEX:ALL:START -->
| 级别 | 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| HCIA | [ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维深度解析](/hcia/access-security-and-services) | RFC 3022, RFC 4251, RFC 2865 | `acl-nat` | 已发布 |
| HCIA | [DHCP DORA 跨网段地址获取与中继深度解析](/hcia/dhcp-dora-relay) | RFC 2131, RFC 2132, RFC 3046 | `dhcp` | 已发布 |
| HCIA | [IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道深度解析](/hcia/ipv6-wlan-wan) | RFC 8200, RFC 4861, RFC 4862, RFC 5415 | `ipv6-ndp` | 已发布 |
| HCIA | [IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门深度解析](/hcia/routing-basics) | RFC 1812, RFC 4632, RFC 2328 | `routing-basics` | 已发布 |
| HCIA | [STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合深度解析](/hcia/stp-and-link-aggregation) | IEEE 802.1D, IEEE 802.1w, IEEE 802.1AX | `stp-lacp` | 已发布 |
| HCIA | [TCP/IP 基础转发、ARP 解析与 TCP 三次握手深度解析](/hcia/tcpip-fundamentals) | RFC 826, RFC 791, RFC 9293 | `tcpip-arp` | 已发布 |
| HCIA | [VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通深度解析](/hcia/vlan-and-vlanif) | IEEE 802.1Q | `vlan` | 已发布 |
| HCIE | [OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维深度解析](/hcie/automation-and-nextgen) | RFC 5340, RFC 6241, RFC 7950, RFC 8639 | `netconf-telemetry` | 已发布 |
| HCIE | [MPLS BGP VPN 路由引入与双层标签转发深度解析](/hcie/mpls-bgp-vpn-labels) | RFC 4364, RFC 3032, RFC 5036 | `mpls` | 已发布 |
| HCIE | [SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN 深度解析](/hcie/sr-and-srv6) | RFC 8402, RFC 8754, RFC 8986 | `srv6` | 已发布 |
| HCIE | [复杂网络分层排错方法论与割接工程回退闭环深度解析](/hcie/troubleshooting-and-cutover) | RFC 4443, RFC 1191, RFC 5880 | `cutover-tshoot` | 已发布 |
| HCIE | [VXLAN 封装与 BGP EVPN 控制面深度解析](/hcie/vxlan-evpn-fabric) | RFC 7348, RFC 7432, RFC 8365 | `vxlan` | 已发布 |
| HCIP | [BGP 状态机、Next-Hop 规则与华为选路策略深度解析](/hcip/bgp-path-and-policy) | RFC 4271, RFC 4456, RFC 2918 | `bgp` | 已发布 |
| HCIP | [VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用深度解析](/hcip/campus-high-availability) | RFC 3768, RFC 5880 | `vrrp-bfd` | 已发布 |
| HCIP | [IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步深度解析](/hcip/isis-routing) | ISO/IEC 10589, RFC 1195, RFC 5305 | `isis` | 已发布 |
| HCIP | [IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换深度解析](/hcip/multicast) | RFC 3376, RFC 7761, RFC 4541 | `multicast-pim` | 已发布 |
| HCIP | [OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析](/hcip/ospfv2-adjacency-lsdb) | RFC 2328 | `ospf` | 已发布 |
| HCIP | [QoS DiffServ 模型、DSCP 标记与监管整形队列调度深度解析](/hcip/qos-engineering) | RFC 2474, RFC 2475, RFC 2697, RFC 3246 | `qos-diffserv` | 已发布 |
| HCIP | [路由策略 Route-Policy、前缀列表与双点双向引入防环深度解析](/hcip/route-control) | RFC 2328, RFC 1195 | `route-control` | 已发布 |
<!-- AUTO:INDEX:ALL:END -->

## 十九大核心故障拦截速查

| 级别 | 协议专题 | 典型故障现象 | 命中截断点与字段 | 首选华为 VRP 定位命令 |
| :--- | :--- | :--- | :--- | :--- |
| HCIA | [TCP/IP、ARP 与 TCP 三次握手](/hcia/tcpip-fundamentals) | `ping` 通但访问 `443` 瞬间报 `Connection refused` | `TCP SYN (0x02)` 被服务端回复 `RST+ACK`（`Flags=0x14`） | `capture-packet interface GigabitEthernet0/0/1 destination terminal packet-num 10` |
| HCIA | [VLAN / 802.1Q / VLANIF 跨网段互通](/hcia/vlan-and-vlanif) | 跨 VLAN 不通，能通网关但到不了对端终端 | Trunk 级联口漏放行 `VID=20`（`0x0014`）被丢弃 | `display port vlan` |
| HCIA | [STP / RSTP 与 Eth-Trunk LACP](/hcia/stp-and-link-aggregation) | 下游接入设备后端口强置 `DISCARDING` 阻断业务 | 下行 DP 收到非法 `Root BID Pri=0`（`00 00`）触发根保护拦截 | `display stp abnormal-port` |
| HCIA | [IPv4 静态路由、LPM 与 OSPF 入门](/hcia/routing-basics) | 去包可达分支但回程单通或报目的网络不可达 | R3 缺 `10.1.10.0/24` 回程路由，回复 `ICMP Type=3 Code=0` | `display ip routing-table 10.1.10.10 verbose` |
| HCIA | [DHCP DORA 跨网段中继](/hcia/dhcp-dora-relay) | 终端拿到 `169.254.x.x` 无法上网 | `Discover` 止步 `Vlanif10`（`giaddr` 未改写为 `10.1.10.1`） | `display dhcp relay interface Vlanif10` |
| HCIA | [ACL、NAT 与 SSH / AAA 运维](/hcia/access-security-and-services) | VLAN 20 无法上网，`display nat session` 无表项 | ACL 2000 漏匹配 `10.1.20.0/24`，私网源 `10.1.20.10` 直出被丢弃 | `display acl 2000` |
| HCIA | [IPv6 NDP / SLAAC 与 WLAN CAPWAP](/hcia/ipv6-wlan-wan) | 终端仅有 `fe80::10`，无法获取全球单播地址 | R1 默认 `ipv6 nd ra halt` 抑制 `RA`（Type `134`）发出 | `display ipv6 interface GigabitEthernet0/0/0` |
| HCIP | [OSPFv2 邻接与 LSDB 同步](/hcip/ospfv2-adjacency-lsdb) | 邻居长期卡在 `ExStart` 无法进 `Full` | 空 `DD` 报文 `Interface MTU`（`1500 ≠ 1400`） | `display ospf error` |
| HCIP | [IS-IS 协议架构与 LSP 泛洪同步](/hcip/isis-routing) | Level-1 邻接无法建立，R1 缺失出区默认路由 | `L1 LAN IIH`（Type `15`）TLV 1 `Area Address` 不一致（`49.0001 ≠ 49.0002`） | `display isis error` |
| HCIP | [BGP 状态机与华为选路](/hcip/bgp-path-and-policy) | IBGP 路由表有前缀但无 `*>`，不进 IP 路由表 | 缺 `next-hop-local`，外部 `NEXT_HOP 10.0.12.1` 不可达 | `display bgp routing-table 10.1.1.0 24` |
| HCIP | [路由策略与双点双向引入防环](/hcip/route-control) | 跨域路由出现次优绕行或双边界回灌成环 | ASBR2 `I2O` 漏拦 IS-IS Sub-TLV 1 `Tag 100` 且 `O_ASE 150 > IS-IS 15` | `display ospf lsdb ase 10.1.10.0` |
| HCIP | [VRRP 网关冗余与 BFD 联动](/hcip/campus-high-availability) | 主网关上行断链后终端持续断网形成黑洞 | SW1 漏配 `track bfd-session reduced 30`，BFD `Down` 仍维持 `Pri 120` 霸占 Master | `display vrrp interface Vlanif10 vrid 10` |
| HCIP | [QoS DiffServ 标记与队列调度](/hcip/qos-engineering) | 广域拥塞时通话卡顿断续，R1 `TC_EF` 命中为 `0` | SW1 入口漏标记且误配 `trust 8021p`（保留 `DSCP 0 / ToS 0x00` 遭 `WRED` 丢弃） | `display traffic-policy applied-record` |
| HCIP | [IP 组播 IGMP 与 PIM-SM](/hcip/multicast) | PIM 邻居与 IGMP 加组正常，接收者黑屏无组播流 | LHR 从次优口 `GE0/0/1` 收包 ≠ 单播回溯最优口 `GE0/0/0`（`RPF` 失败静默丢弃） | `display multicast rpf-info 10.1.1.10` |
| HCIE | [MPLS BGP VPN 双层标签](/hcie/mpls-bgp-vpn-labels) | 私网跨站点不通，PE2 路由表缺前缀 | PE2 入向策略 `ERT 1:1 ∩ IRT 1:2 = ∅` | `display ip vpn-instance verbose VPN_A` |
| HCIE | [VXLAN 封装与 BGP EVPN](/hcie/vxlan-evpn-fabric) | 跨 Leaf 虚机不通，远端 MAC 表缺失 | Leaf2 EVPN `ERT 10:10 ∩ IRT 10:20 = ∅` 拒收 Type-2 | `display evpn vpn-instance bd-mode` |
| HCIE | [SR-MPLS 与 SRv6 SRH 源路由](/hcie/sr-and-srv6) | 私网业务中断，P1 回复 ICMPv6 `Type=1 Code=0` | P1 命中 `End` 执行 `SL--`（`1→0`）改写 DA 为 `FC00:0:3::100` 后缺 `FC00:0:3::/64` 路由（或 `End.DT4` 未绑定 `VPN_A`） | `display ipv6 routing-table FC00:0:3:: 64` |
| HCIE | [OSPFv3、NETCONF 与 Telemetry](/hcie/automation-and-nextgen) | 控制器下发配置报错或未生效 | `<edit-config>` 违反 YANG 约束返回 `<rpc-error>` 触发回滚，或客户端漏发 `<commit/>` 致配置滞留 `candidate` | `display configuration candidate changes` |
| HCIE | [复杂网络分层排错与割接回退](/hcie/troubleshooting-and-cutover) | 割接后小包 `ping` 与 TCP 握手通，大包 HTTPS 卡死 | FW 策略误拒全部 ICMP 拦截 `Type=3 Code=4`（`Next-Hop MTU=1460`），PC1 持续重传 `1500B`（`DF=1`）形成 PMTUD 黑洞 | `ping -f -s 1472 10.2.0.100` |

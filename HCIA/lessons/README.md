# HCIA 短课目录

先跟一个包从电脑走到服务器，再用同样的路径检查故障。每篇回答一个问题，配有流程海报和一道自测。

学完后做[企业网综合实操](../labs/01-企业网综合实操实验.md)，画出一条业务路径，再定位一个预设故障。

[HCIA 学习中心](../README.md) · [Datacom 图解课程地图](../../guides/datacom-roadmap.md)

## 01 · 网络设备与链路

- [一台电脑发包时，各种网络设备做什么？](network-devices.md)
- [LAN 和 WAN 在拓扑图上怎么认？](lan-wan.md)
- [端口亮灯了，为什么还要看速率和双工？](link-status.md)
- [1500 字节的 MTU 究竟量的是哪一段？](mtu.md)

## 02 · TCP/IP 与封装

- [网页请求怎样变成网线上的帧？](encapsulation.md)
- [TCP 为什么要先打三个招呼？](tcp-handshake.md)
- [TCP 发现一段数据没到会怎样？](tcp-retransmission.md)
- [UDP 很快，为什么有时应用还要自己重试？](udp-ports.md)

## 03 · IPv4 与子网

- [两台主机算不算在同一子网？](ipv4-subnet.md)
- [不同部门人数差很多，怎样分子网？](vlsm.md)
- [私有地址、网络地址和广播地址有什么区别？](ipv4-address-scope.md)

## 04 · VRP 入门

- [VRP 命令为什么提示不认识？](vrp-views.md)
- [配置生效了，重启后为什么消失？](vrp-save.md)
- [Console 和 SSH 各适合什么时候用？](vrp-access.md)

## 05 · MAC 与 ARP

- [交换机第一次收到帧时学到了什么？](mac-learning.md)
- [已经知道目标 IP，为什么还要发 ARP？](arp.md)

## 06 · VLAN 与 VLANIF

- [同一交换机上的广播为什么能被分开？](vlan.md)
- [跨交换机接线后，为什么只有一个 VLAN 不通？](trunk.md)
- [Hybrid 端口什么时候有用？](hybrid-port.md)
- [每台电脑都能 ping 网关，为什么跨 VLAN 仍不通？](vlanif.md)

## 07 · STP/RSTP 与链路聚合

- [三台交换机接成三角形，为什么有端口不转发？](stp.md)
- [RSTP 靠什么更快切换？](rstp.md)
- [两根网线聚合后，一条流量会立刻变两倍速吗？](lacp.md)

## 08 · 静态与默认路由

- [没手工加路由，路由表为什么已经有一条？](connected-route.md)
- [一条静态路由要告诉路由器什么？](static-route.md)
- [默认路由什么时候才会被用上？](default-route.md)

## 09 · 单区域 OSPF

- [两台路由器怎样建立 OSPF 邻接？](../../guides/ospf-neighbor.md) · 可逐步播放
- [同一个 OSPF 区域里共享的是什么？](ospf-area.md)
- [OSPF 怎样在两条路径里挑一条？](ospf-cost.md)
- [广播网络里为什么有的邻居停在 2-Way？](ospf-dr.md)

## 10 · DHCP、DNS、ACL 与 NAT

- [电脑刚开机，动态地址怎么拿到？](dhcp.md)
- [DHCP 服务器在另一个网段，广播怎么过去？](dhcp-relay.md)
- [可以访问 IP，为什么域名打不开？](dns.md)
- [同一条 ACL，放错方向为什么没效果？](acl.md)
- [多台内网电脑怎样共用一个公网地址？](nat.md)

## 11 · WAN 与 WLAN

- [宽带拨号为什么先发现对方再认证？](pppoe.md)
- [手机看到 Wi-Fi，为什么还是上不了网？](wlan-association.md)
- [AC 管理 AP 时，CAPWAP 做什么？](capwap.md)

## 12 · IPv6

- [为什么同一个接口会有好几个 IPv6 地址？](ipv6-addresses.md)
- [IPv6 在同一链路上怎样找到邻居？](ipv6-nd.md)
- [IPv6 终端怎样自动得到地址和网关？](ipv6-slaac.md)
- [用了 DHCPv6，还要路由器通告吗？](dhcpv6.md)

## 13 · 设备运维与自动化入门

- [能登录设备，就能改所有配置吗？](aaa.md)
- [监控平台怎样知道接口流量变化？](snmp.md)
- [接口刚刚断了一次，从哪里找时间和原因？](syslog.md)
- [为什么不同设备的日志会对不上？](ntp.md)
- [巡检脚本怎样少抄命令，又能查错？](network-automation.md)
- [把控制逻辑集中起来，报文还要经过控制器吗？](sdn.md)



## 10 · DHCP 安全

- [为什么交换机要区分可信和非信任 DHCP 端口？](dhcp-snooping.md)

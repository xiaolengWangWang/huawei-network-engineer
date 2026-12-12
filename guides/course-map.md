# 数通课程与知识点地图

从业务问题进入课程。每章列出配套短课，点击标题可查看原理、流程图和练习。短课标签代表原始课程难度，可跨级选读。

[考点与专题自测](exam-points.md) · [课程中心下载](../huawei-datacom-studio/public/courses.html) · [课程设计与依据](course-design.md) · [按现象排查](troubleshooting-index.md)

## HCIA · [追踪报表的第一个包](../curriculum/hcia/packet-path.md)

画出从电脑到网关的第一帧，算出一个 IP 包的长度。

### 从链路灯读到接口计数

- HCIA · [一台电脑发包时，各种网络设备做什么？](../HCIA/lessons/network-devices.md)
- HCIA · [LAN 和 WAN 在拓扑图上怎么认？](../HCIA/lessons/lan-wan.md)
- HCIA · [端口亮灯了，为什么还要看速率和双工？](../HCIA/lessons/link-status.md)
- HCIA · [VRP 命令为什么提示不认识？](../HCIA/lessons/vrp-views.md)
- HCIA · [Console 和 SSH 各适合什么时候用？](../HCIA/lessons/vrp-access.md)
- HCIA · [配置生效了，重启后为什么消失？](../HCIA/lessons/vrp-save.md)

### 用掩码确定要问谁

- HCIA · [两台主机算不算在同一子网？](../HCIA/lessons/ipv4-subnet.md)
- HCIA · [不同部门人数差很多，怎样分子网？](../HCIA/lessons/vlsm.md)
- HCIA · [私有地址、网络地址和广播地址有什么区别？](../HCIA/lessons/ipv4-address-scope.md)
- HCIA · [交换机第一次收到帧时学到了什么？](../HCIA/lessons/mac-learning.md)
- HCIA · [已经知道目标 IP，为什么还要发 ARP？](../HCIA/lessons/arp.md)

### 从端口号算到报文大小

- HCIA · [网页请求怎样变成网线上的帧？](../HCIA/lessons/encapsulation.md)
- HCIA · [TCP 为什么要先打三个招呼？](../HCIA/lessons/tcp-handshake.md)
- HCIA · [TCP 发现一段数据没到会怎样？](../HCIA/lessons/tcp-retransmission.md)
- HCIA · [UDP 很快，为什么有时应用还要自己重试？](../HCIA/lessons/udp-ports.md)
- HCIA · [1500 字节的 MTU 究竟量的是哪一段？](../HCIA/lessons/mtu.md)

**实验与参考**　[实验 03：基础接入与 VRP 命令](../HCIA/labs/03-基础接入与VRP命令.md) · [分阶段基础实验手册](../HCIA/labs/02-分阶段基础实验手册.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　S01、S02、S03、S06、T01、N01、N02

## HCIA · [跨楼层的报表为何传不回](../curriculum/hcia/office-vlan.md)

跟踪跨楼层请求和应答，验证备用链路能否接管。

### 让两个楼层认出同一个 VLAN

- HCIA · [同一交换机上的广播为什么能被分开？](../HCIA/lessons/vlan.md)
- HCIA · [跨交换机接线后，为什么只有一个 VLAN 不通？](../HCIA/lessons/trunk.md)
- HCIA · [Hybrid 端口什么时候有用？](../HCIA/lessons/hybrid-port.md)

### 沿 VLANIF 追一次往返

- HCIA · [每台电脑都能 ping 网关，为什么跨 VLAN 仍不通？](../HCIA/lessons/vlanif.md)

### 区分备用路径和聚合成员

- HCIA · [三台交换机接成三角形，为什么有端口不转发？](../HCIA/lessons/stp.md)
- HCIA · [RSTP 靠什么更快切换？](../HCIA/lessons/rstp.md)
- HCIA · [两根网线聚合后，一条流量会立刻变两倍速吗？](../HCIA/lessons/lacp.md)
- HCIP · [Eth-Trunk 显示 Up，为什么只有部分连接丢包？](../HCIP/lessons/eth-trunk-member-errors.md)

**实验与参考**　[实验 04：VLAN、Access 与 Trunk](../HCIA/labs/04-VLAN与Trunk.md) · [实验 05：VLANIF、跨 VLAN 转发与静态路由](../HCIA/labs/05-VLANIF与静态路由.md) · [实验 08：STP/RSTP 与 Eth-Trunk](../HCIA/labs/08-STP与Eth-Trunk.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　S04、S05、S07、S08、M02、M10、T03、T07、T08

## HCIA · [从连上无线到打开报表](../curriculum/hcia/client-access.md)

从一份地址租约追到出口会话，定位用户卡在哪一步。

### 从地址租约找到解析器

- HCIA · [电脑刚开机，动态地址怎么拿到？](../HCIA/lessons/dhcp.md)
- HCIA · [DHCP 服务器在另一个网段，广播怎么过去？](../HCIA/lessons/dhcp-relay.md)
- HCIA · [可以访问 IP，为什么域名打不开？](../HCIA/lessons/dns.md)
- HCIA · [为什么交换机要区分可信和非信任 DHCP 端口？](../HCIA/lessons/dhcp-snooping.md)
- HCIP · [DHCP Snooping 怎样防止终端拿到错误网关？](../HCIP/lessons/dhcp-snooping.md)
- HCIP · [IP 能通，用户仍打不开域名，先查 DNS 还是业务？](../HCIP/lessons/service-path-vs-name-resolution.md)

### 分开验证无线和广域出口

- HCIA · [宽带拨号为什么先发现对方再认证？](../HCIA/lessons/pppoe.md)
- HCIA · [手机看到 Wi-Fi，为什么还是上不了网？](../HCIA/lessons/wlan-association.md)
- HCIA · [AC 管理 AP 时，CAPWAP 做什么？](../HCIA/lessons/capwap.md)
- HCIA · [为什么同一个接口会有好几个 IPv6 地址？](../HCIA/lessons/ipv6-addresses.md)
- HCIA · [IPv6 在同一链路上怎样找到邻居？](../HCIA/lessons/ipv6-nd.md)
- HCIA · [IPv6 终端怎样自动得到地址和网关？](../HCIA/lessons/ipv6-slaac.md)
- HCIA · [用了 DHCPv6，还要路由器通告吗？](../HCIA/lessons/dhcpv6.md)

### 判断谁能出去和谁能管理

- HCIA · [同一条 ACL，放错方向为什么没效果？](../HCIA/lessons/acl.md)
- HCIA · [多台内网电脑怎样共用一个公网地址？](../HCIA/lessons/nat.md)
- HCIA · [能登录设备，就能改所有配置吗？](../HCIA/lessons/aaa.md)
- HCIP · [IPv6 策略正常命中，为什么终端连网关也找不到？](../HCIP/lessons/ipv6-acl.md)

**实验与参考**　[实验 07：DHCP、ACL 与 Easy-IP NAT](../HCIA/labs/07-DHCP-ACL-NAT.md) · [实验 09：IPv6 静态路由与 WLAN 接入验证](../HCIA/labs/09-IPv6与WLAN验证.md) · [实验 10：DHCP Snooping 与非法 DHCP Server 防护](../HCIA/labs/10-DHCP-Snooping.md) · [企业网综合实操实验（eNSP / EVE-NG）](../HCIA/labs/01-企业网综合实操实验.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　S15、S16、S17、S18、S19、S20、M03、M04、M06、M07、T04、T05、T06

## HCIP · [OSPF 已经 Full，分支为何不通](../curriculum/hcip/branch-routing.md)

对照邻接、路由与转发表，找出缺失的回程前缀。

### 静态与路由递归转发

- HCIA · [没手工加路由，路由表为什么已经有一条？](../HCIA/lessons/connected-route.md)
- HCIA · [一条静态路由要告诉路由器什么？](../HCIA/lessons/static-route.md)
- HCIA · [默认路由什么时候才会被用上？](../HCIA/lessons/default-route.md)
- HCIP · [同一个网段有两条来源不同的路由，设备选哪条？](../HCIP/lessons/route-preference.md)
- HCIP · [路由里写的是远端地址，设备怎么找到真正的出口？](../HCIP/lessons/next-hop-recursion.md)
- HCIP · [邻居起来了，为什么业务还不通？](../HCIP/lessons/route-to-forwarding.md)
- HCIP · [同一前缀有两条 IGP 路径，为什么只装了一条？](../HCIP/lessons/igp-ecmp-eligibility.md)

### OSPF 邻接、LSDB 与选路

- HCIA · [两台路由器怎样建立 OSPF 邻接？](../guides/ospf-neighbor.md)
- HCIA · [同一个 OSPF 区域里共享的是什么？](../HCIA/lessons/ospf-area.md)
- HCIA · [OSPF 怎样在两条路径里挑一条？](../HCIA/lessons/ospf-cost.md)
- HCIA · [广播网络里为什么有的邻居停在 2-Way？](../HCIA/lessons/ospf-dr.md)
- HCIP · [能抓到 OSPF Hello，为什么还是看不到邻居？](../HCIP/lessons/ospf-hello-dead.md)
- HCIP · [两端只接两台路由器，为什么还有 DR？](../HCIP/lessons/ospf-network-type.md)
- HCIP · [一张 OSPF 网为什么要分区域？](../HCIP/lessons/ospf-areas.md)
- HCIP · [看到一条 LSA，怎么分辨它在说什么？](../HCIP/lessons/ospf-lsa.md)
- HCIP · [ABR 汇总了前缀，为什么还要检查明细断开？](../HCIP/lessons/ospf-summary.md)
- HCIP · [跨区域路径 Cost 更低，为什么还是走区域内？](../HCIP/lessons/ospf-intra-inter.md)
- HCIP · [Stub 和 NSSA 怎样让边缘区域少收路由？](../HCIP/lessons/ospf-stub-nssa.md)
- HCIP · [某条 OSPF 路由消失时，数据库里怎么找撤销证据？](../HCIP/lessons/ospf-lsa-withdrawal.md)
- HCIP · [IPv6 已配置，OSPFv3 为何仍建不起来？](../HCIP/lessons/ospfv3-neighbor.md)
- HCIP · [OSPFv3 邻接是 Full，该去哪里找缺失的 IPv6 前缀？](../HCIP/lessons/ospfv3-prefix-lsa.md)

### IS-IS 的对照与排查

- HCIP · [IS-IS 配置里的 NET 各部分是什么？](../HCIP/lessons/isis-net.md)
- HCIP · [IS-IS 的 Level-1 路由器怎样出区域？](../HCIP/lessons/isis-levels.md)
- HCIP · [IS-IS 广播网为什么要选一台 DIS？](../HCIP/lessons/isis-dis.md)
- HCIP · [IS-IS 怎样发现自己漏收了一条 LSP？](../HCIP/lessons/isis-snp-sync.md)
- HCIP · [有两个 IS-IS 出口时，某个前缀为何应该走另一边？](../HCIP/lessons/isis-route-leaking.md)
- HCIP · [链路速率升级后，为什么 IS-IS 还是绕远？](../HCIP/lessons/isis-wide-metric.md)
- HCIP · [邻居都在，为什么 IS-IS 绕开刚启动的路由器？](../HCIP/lessons/isis-overload.md)
- HCIP · [用户网段要被 IS-IS 通告，为什么接入接口不用发 Hello？](../HCIP/lessons/isis-passive-interface.md)

**实验与参考**　[实验 06：单区域 OSPF 动态路由](../HCIA/labs/06-单区域OSPF.md) · [01 核心路由协议与策略](../HCIP/01-核心路由协议与策略.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　S09、S10、S11、S12、S13、S14、M01、M08、T02、T09、T10

## HCIP · [双出口的流量听谁指挥](../curriculum/hcip/path-policy.md)

对照选路结果与实际流量，解释双出口为何走了不同路径。

### BGP 通告选路

- HCIP · [BGP 邻居怎样从 Idle 走到 Established？](../HCIP/lessons/bgp-session.md)
- HCIP · [为什么邻居已建立，却收不到这条路由？](../HCIP/lessons/bgp-missing-prefix.md)
- HCIP · [BGP 已收到前缀，为什么显示下一跳不可达？](../HCIP/lessons/bgp-next-hop.md)
- HCIP · [两条 BGP 路由都有效，应该看哪个属性？](../HCIP/lessons/bgp-path-selection.md)
- HCIP · [为什么 iBGP 邻居会用路由反射器？](../HCIP/lessons/bgp-route-reflector.md)
- HCIP · [BGP 对端突然没消息了，多久才会判邻居断开？](../HCIP/lessons/bgp-hold-keepalive.md)
- HCIP · [改了 BGP 入口策略，怎样让旧路由按新规则再检查？](../HCIP/lessons/bgp-route-refresh.md)
- HCIP · [收到的前缀突然暴增，BGP 怎样限制影响？](../HCIP/lessons/bgp-prefix-limit.md)
- HCIP · [只想改一台路由器的选路，PrefVal 和 Local_Pref 怎么选？](../HCIP/lessons/bgp-localpref-prefval.md)
- HCIP · [两条路由的 MED 不同，为什么设备没有直接选较小值？](../HCIP/lessons/bgp-med-neighbor-as.md)
- HCIP · [怎样让外部网络有机会优先走另一个入口？](../HCIP/lessons/bgp-as-path-prepend.md)
- HCIP · [BGP 里的 Origin 为 IGP，表示是从 OSPF 学来的吗？](../HCIP/lessons/bgp-origin-attribute.md)

### 路由策略与引入防环

- HCIP · [一条 IP-Prefix 为什么没匹配到想要的明细？](../HCIP/lessons/ip-prefix-length.md)
- HCIP · [Route-Policy 为什么会把没写到的路由也挡住？](../HCIP/lessons/route-policy-order.md)
- HCIP · [一个 Route-Policy 节点写了两种条件，命中一个就够吗？](../HCIP/lessons/route-policy-match-logic.md)
- HCIP · [怎样给一批 BGP 路由贴上同一个处理标签？](../HCIP/lessons/bgp-community.md)
- HCIP · [给 BGP 路由加标签，为什么原来的标签消失了？](../HCIP/lessons/bgp-community-append.md)
- HCIP · [发给分支的 BGP 默认路由，什么时候应该撤回？](../HCIP/lessons/bgp-default-advertisement.md)
- HCIP · [对端说没收到路由，该先看哪一侧的 import 和 export？](../HCIP/lessons/bgp-policy-direction-audit.md)
- HCIE · [跨协议引入路由时，成本为什么要重新定？](../HCIE/lessons/redistribution-seed-metric.md)
- HCIE · [两个路由域互相引入，怎么拦住绕回来的路由？](../HCIE/lessons/redistribution-route-tag.md)
- HCIE · [重分发时怎样只放行约定的网段？](../HCIE/lessons/redistribution-prefix-allowlist.md)
- HCIE · [两个出口都能到外部网段，E1 和 E2 会怎么选？](../HCIE/lessons/ospf-external-e1-e2.md)
- HCIE · [外部 LSA 已收到，为什么 OSPF 还是没有装路由？](../HCIE/lessons/ospf-external-forwarding-address.md)
- HCIE · [两个域都通告同一前缀，边界路由器怎样选入口？](../HCIE/lessons/redistribution-path-preference.md)
- HCIE · [源网段撤销后，怎样确认两个边界都停止通告？](../HCIE/lessons/redistribution-route-withdrawal.md)

### PBR 控流与回程

- HCIP · [两个网段访问同一服务器，怎样让它们走不同出口？](../HCIP/lessons/pbr-traffic-match.md)
- HCIP · [PBR 指定的下一跳坏了，会转到备用路吗？](../HCIP/lessons/pbr-next-hop-failure.md)
- HCIP · [PBR 去程正确，为什么回包还是失败？](../HCIP/lessons/pbr-return-path.md)
- HCIP · [终端流量按 PBR 走，为什么网关自己发出的测试包不走？](../HCIP/lessons/pbr-local-transit.md)
- HCIP · [同一个包能匹配两条引流规则，最后走哪个出口？](../HCIP/lessons/pbr-overlapping-classes.md)

**实验与参考**　[01 核心路由协议与策略](../HCIP/01-核心路由协议与策略.md) · [双核心双出口综合实验（eNSP / EVE-NG）](../HCIP/labs/01-双核心双出口综合实验.md)

## HCIP · [园区切换后为何仍会掉线](../curriculum/hcip/campus-ha.md)

记录网关切换和会话恢复的时间差，定位漫游中断。

### 园区 MSTP 与 VRRP 联动

- HCIP · [两个 VLAN 为什么可以各走一棵生成树？](../HCIP/lessons/mstp-vlan-instance.md)
- HCIP · [两台交换机都开了 MSTP，为什么互联口显示区域边界？](../HCIP/lessons/mstp-boundary-port.md)
- HCIP · [主网关停了，终端为什么不用换网关地址？](../HCIP/lessons/vrrp-gateway.md)
- HCIP · [网关没故障，为什么业务先绕到另一台核心？](../HCIP/lessons/stp-vrrp-alignment.md)
- HCIP · [堆叠后两台交换机怎样一起管理？](../HCIP/lessons/switch-stacking.md)
- HCIP · [VRRP 追踪到上联故障了，为什么备设备还没接管？](../HCIP/lessons/vrrp-track-priority.md)
- HCIP · [主设备恢复了，为什么有时要等一会儿再切回？](../HCIP/lessons/vrrp-preempt-delay.md)

### BFD 和双出口切换

- HCIP · [本地端口明明亮着，为什么 BFD 说路径断了？](../HCIP/lessons/bfd-detection.md)
- HCIP · [BFD 配了 50 毫秒，为什么业务没有在 50 毫秒内切换？](../HCIP/lessons/bfd-detection-time.md)
- HCIP · [静态路由还写在配置里，为什么路由表里看不到？](../HCIP/lessons/tracked-static-route.md)
- HCIP · [主出口的端口还亮着，怎么知道该切到备用？](../HCIP/lessons/dual-egress-failover.md)
- HCIP · [为什么切到备用出口后新连接能用，旧连接断了？](../HCIP/lessons/dual-egress-nat.md)
- HCIP · [两条等价出口为什么不会各分到一半流量？](../HCIP/lessons/dual-egress-load-sharing.md)
- HCIP · [内部能上网了，为什么公网还是访问不到园区服务？](../HCIP/lessons/dual-egress-inbound-announcement.md)
- HCIP · [主出口时好时坏，怎样验证回切不会频繁抖动？](../HCIP/lessons/dual-egress-recovery-stability.md)

### 无线漫游与接入认证

- HCIP · [手机从一个 AP 走到另一个，怎样判断漫游是否成功？](../HCIP/lessons/wlan-roaming.md)
- HCIP · [无线终端连上了，数据是从 AP 还是从 AC 出去？](../HCIP/lessons/wlan-forwarding-modes.md)
- HCIP · [网线已插好，为什么还不能接入业务网络？](../HCIP/lessons/dot1x-admission.md)
- HCIP · [802.1X 失败时，如何区分认证超时和明确拒绝？](../HCIP/lessons/radius-timeout-reject.md)

**实验与参考**　[双核心双出口综合实验（eNSP / EVE-NG）](../HCIP/labs/01-双核心双出口综合实验.md)

## HCIP · [直播黑屏和卡顿从哪查](../curriculum/hcip/live-video.md)

沿组播树找出直播中断点，用队列计数解释卡顿。

### IGMP 组员与二层复制

- HCIP · [一份视频流怎样同时送给多个屏幕？](../HCIP/lessons/multicast-replication.md)
- HCIP · [收端怎样告诉网关自己想收某个组？](../HCIP/lessons/igmp-membership.md)
- HCIP · [接收端都加过组了，为什么还需要查询器？](../HCIP/lessons/igmp-querier.md)
- HCIP · [同 VLAN 只有一个收端，别的端口为什么也有流量？](../HCIP/lessons/igmp-snooping.md)

### PIM 与 RPF 路径

- HCIP · [接收端在远端 VLAN，路由器怎样向上游要流量？](../HCIP/lessons/pim-sm-join.md)
- HCIP · [RP 怎样让还未见面的发送端和接收端接上？](../HCIP/lessons/pim-rp.md)
- HCIP · [开始收流后，为什么组播路径会远离 RP？](../HCIP/lessons/pim-shortest-path.md)
- HCIP · [只想收指定摄像头的流，怎么把源也写清楚？](../HCIP/lessons/multicast-ssm.md)
- HCIP · [组播包已经到了，路由器为什么丢掉？](../HCIP/lessons/multicast-rpf.md)
- HCIP · [排查组播中断，从哪张表开始？](../HCIP/lessons/multicast-route-check.md)
- HCIP · [一段内部组播怎样避免流到别的园区？](../HCIP/lessons/multicast-scope.md)

### QoS 分类与拥塞

- HCIP · [设备如何区分语音和大文件流量？](../HCIP/lessons/qos-classification.md)
- HCIP · [报文标了 DSCP，为什么另一台设备没给它优先级？](../HCIP/lessons/qos-marking.md)
- HCIP · [监管和整形都能限速，报文的遭遇有什么不同？](../HCIP/lessons/qos-policing-shaping.md)
- HCIP · [出口拥塞时，怎样证明语音被优先发送？](../HCIP/lessons/qos-queue-congestion.md)
- HCIP · [平均速率没超标，为什么短时间仍有包被限速？](../HCIP/lessons/qos-token-bucket-burst.md)
- HCIP · [接口平均利用率很低，为什么队列还会丢包？](../HCIP/lessons/qos-buffer-microburst.md)
- HCIP · [组播表项都正常，视频为什么还是卡？](../HCIP/lessons/multicast-qos.md)

**实验与参考**　[02 园区高可用与 QoS](../HCIP/02-园区高可用与QoS.md)

## HCIE · [追踪一条跨站点的租户路由](../curriculum/hcie/tenant-wan.md)

跟踪租户路由和标签，判断报文从哪个出口离开骨干。

### 沿着标签找到出口

- HCIE · [MPLS 为什么能给多股流量用同一个标签？](../HCIE/lessons/mpls-fec.md)
- HCIE · [中转设备怎么知道该换成哪个标签？](../HCIE/lessons/ldp-label-binding.md)
- HCIE · [Push、Swap、Pop 各发生在报文的哪一跳？](../HCIE/lessons/mpls-label-operations.md)
- HCIE · [接口已经发现 LDP 邻居，为什么会话仍没起来？](../HCIE/lessons/ldp-hello-session.md)
- HCIE · [追标签时，怎样确认相邻两跳的记录接得上？](../HCIE/lessons/mpls-lfib-hop-check.md)
- HCIE · [MPLS 标签栈多压一层，为什么只有大包开始丢？](../HCIE/lessons/mpls-label-stack-mtu.md)
- HCIE · [链路故障后，为什么 IP 路由先恢复而 MPLS 业务仍抖动？](../HCIE/lessons/mpls-igp-ldp-convergence.md)
- HCIE · [IGP 还在收敛时，MPLS 怎样先绕开坏链路？](../HCIE/lessons/mpls-fast-reroute.md)

### 判断路由能否进入租户表

- HCIE · [两家客户都有 10.10.0.0/24，骨干怎么区分？](../HCIE/lessons/vpn-route-distinguisher.md)
- HCIE · [两台 PE 的 BGP 邻居已建立，为什么还不能交换 VPNv4 路由？](../HCIE/lessons/mp-bgp-vpnv4-family.md)
- HCIE · [远端收到了 VPNv4 路由，为什么租户路由表里没有？](../HCIE/lessons/vpn-route-import.md)
- HCIE · [客户路由第一次从 CE 到 PE 时，进的是哪张表？](../HCIE/lessons/vpn-pe-ce-routing.md)
- HCIE · [一个客户报文跨骨干时，两层标签分别做什么？](../HCIE/lessons/mpls-vpn-packet.md)
- HCIE · [跨运营商时，Option A、B、C 的分界点在哪？](../HCIE/lessons/mpls-vpn-inter-as.md)
- HCIE · [两个租户都要用同一台 DNS，怎样保持租户路由隔离？](../HCIE/lessons/vpn-shared-service-rt.md)
- HCIE · [一个 CE 通告的路由突然变多，怎样保护 PE？](../HCIE/lessons/vpn-prefix-limit.md)
- HCIE · [骨干只跑 IPv4，怎样承载租户的 IPv6 路由？](../HCIE/lessons/vpnv6-ipv4-transport.md)
- HCIE · [接收端只看到一个远端 PE，怎样判断是 RR 只反射一条路由？](../HCIE/lessons/vpn-rr-path-diversity.md)
- HCIE · [一个客户站点双接入时，怎么阻止路由绕骨干回到原站点？](../HCIE/lessons/vpn-site-of-origin.md)

### 用业务流验证 SRv6 策略

- HCIE · [如何从 SRv6 SID 看出位置与动作？](../HCIE/lessons/srv6-locator-sid.md)
- HCIE · [为什么 SRH 里的 SID 数组和实际经过的顺序看起来相反？](../HCIE/lessons/srv6-srh-order.md)
- HCIE · [到达远端后，End.DT4 怎样把包交给客户网络？](../HCIE/lessons/srv6-end-dt4.md)
- HCIE · [到达一个 SRv6 节点后，End.X 怎样限定下一跳？](../HCIE/lessons/srv6-end-x.md)
- HCIE · [SR Policy 有多个候选路径时，如何判断业务走哪条？](../HCIE/lessons/srv6-policy-selection.md)
- HCIE · [SR Policy 显示有活动候选路径，业务为什么仍未按它封装？](../HCIE/lessons/srv6-policy-fib-install.md)
- HCIE · [SRv6 策略多加了一个 SID，为什么只有大包开始丢？](../HCIE/lessons/srv6-encapsulation-mtu.md)
- HCIE · [终点 SID 能 ping 通，怎样确认某条业务真的走了 SR Policy？](../HCIE/lessons/srv6-policy-oam.md)

**实验与参考**　[HCIE 实验平台与设备能力矩阵](../HCIE/labs/00-实验平台与设备能力矩阵.md) · [MPLS BGP VPN 五台设备端到端综合实验](../HCIE/labs/01-MPLS-BGP-VPN综合实验.md)

## HCIE · [报表迁到异地后为何传不完](../curriculum/hcie/dc-fabric.md)

从一组临界包长算出隧道开销，复验迁移后的应用。

### 选对隧道两端的地址

- HCIE · [为什么不同 Leaf 之间通常只经过一台 Spine？](../HCIE/lessons/spine-leaf-path.md)
- HCIE · [为什么 VTEP 常使用 Loopback 地址？](../HCIE/lessons/underlay-loopback.md)
- HCIE · [有四条等价路径，为什么单条会话只走一条？](../HCIE/lessons/underlay-ecmp.md)
- HCIE · [Leaf 能和 Spine 建邻，为什么收不到另一台 Leaf 的环回路由？](../HCIE/lessons/underlay-ebgp-as-loop.md)
- HCIE · [Leaf 把 BFD 间隔设为 10 毫秒，为什么检测时间还是约 300 毫秒？](../HCIE/lessons/underlay-bfd-timers.md)

### 计算封装后的 IP 包长度

- HCIE · [接入口 VLAN 怎样找到应进入的 VXLAN？](../HCIE/lessons/vxlan-vni-mapping.md)
- HCIE · [跨三层网络时，谁包起原来的以太网帧？](../HCIE/lessons/vxlan-encapsulation.md)
- HCIE · [目的 MAC 暂时未知时，VXLAN 怎么转发？](../HCIE/lessons/vxlan-bum.md)
- HCIE · [为什么小包能过 VXLAN，大包却过不去？](../HCIE/lessons/vxlan-mtu.md)
- HCIE · [源 Leaf 没有目标子网的二层 VNI，跨网段流量怎么送过去？](../HCIE/lessons/vxlan-symmetric-irb.md)
- HCIE · [外层 VXLAN 报文已到达 VTEP，为什么解封装计数仍为零？](../HCIE/lessons/vxlan-udp-demux.md)

### 核对迁移后的主机位置

- HCIE · [远端 VTEP 怎么知道某台主机在哪？](../HCIE/lessons/evpn-type-2.md)
- HCIE · [同一个 VNI 的广播要发给哪些 VTEP？](../HCIE/lessons/evpn-type-3.md)
- HCIE · [EVPN 怎样通告一整个 IP 网段？](../HCIE/lessons/evpn-type-5.md)
- HCIE · [主机搬到新 Leaf 后，为什么流量还可能走向旧 Leaf？](../HCIE/lessons/evpn-mac-mobility.md)
- HCIE · [远端主机的 ARP 请求为什么有时由本地 VTEP 回答？](../HCIE/lessons/evpn-arp-suppression.md)
- HCIE · [同一个默认网关为什么可以出现在多台 Leaf 上？](../HCIE/lessons/evpn-distributed-gateway.md)
- HCIE · [一台下游交换机双归属，怎样避免收到重复广播？](../HCIE/lessons/evpn-multihoming-df.md)
- HCIE · [多归属的接入链路断了，远端怎样一次避开故障 PE？](../HCIE/lessons/evpn-type-1-withdrawal.md)
- HCIE · [多归属的两台 PE 怎么知道彼此接的是同一个以太网段？](../HCIE/lessons/evpn-type-4-discovery.md)
- HCIE · [广播从一个双归属段发出，为什么不能再经另一台 Leaf 发回该段？](../HCIE/lessons/evpn-esi-split-horizon.md)
- HCIE · [EVPN 路由已到达路由反射器，为什么目标 Leaf 仍然收不到？](../HCIE/lessons/evpn-rr-route-distribution.md)

**实验与参考**　[02 专项配置模板](../HCIE/02-专项配置模板.md)

## HCIE · [找出间歇性超时的第一处断点](../curriculum/hcie/fault-evidence.md)

选定一条失败流，在两个观测点之间缩小故障范围。

### 先把一次失败拆成两个方向

- HCIE · [业务不通时，先怎样缩小故障范围？](../HCIE/lessons/fault-scope.md)
- HCIP · [请求发到了，为什么客户端等不到回应？](../HCIP/lessons/one-way-reachability.md)
- HCIP · [TCP 握手成功，为什么一传大数据就卡住？](../HCIP/lessons/mtu-large-packets.md)
- HCIE · [怎样用两份抓包找到报文消失在哪一段？](../HCIE/lessons/capture-boundary.md)
- HCIE · [邻居已经恢复，为什么业务的中断时间更长？](../HCIE/lessons/convergence-timeline.md)

### 核对同一条流选中的出口

- HCIE · [路由表有路由，为什么报文还是走不通？](../HCIE/lessons/rib-fib-gap.md)
- HCIP · [为什么同样访问一个服务，有些连接通、有些不通？](../HCIP/lessons/ecmp-partial-failure.md)
- HCIE · [同一个目的地址，为什么只有部分连接失败？](../HCIE/lessons/ecmp-flow-fault.md)
- HCIE · [端口平均利用率不高，为什么队列还会丢包？](../HCIE/lessons/queue-drop-evidence.md)

### 让主动测量覆盖故障路径

- HCIE · [二层专线没有业务流量时，怎样知道对端还在线？](../HCIE/lessons/assurance-cfm-ccm.md)
- HCIE · [怎样按需验证二层专线的某个维护端点能回应？](../HCIE/lessons/assurance-cfm-loopback.md)
- HCIE · [二层专线不通时，怎样追到最后一个能回应的维护点？](../HCIE/lessons/assurance-cfm-linktrace.md)
- HCIE · [PE 地址能 ping 通，怎样确认指定的 MPLS LSP 也能走通？](../HCIE/lessons/assurance-lsp-ping.md)
- HCIE · [TWAMP 怎样从往返时间里扣掉反射端的等待？](../HCIE/lessons/assurance-twamp-round-trip.md)
- HCIE · [为什么量单向时延之前要先量两端的时钟偏差？](../HCIE/lessons/assurance-one-way-delay.md)
- HCIE · [流量采样只看见几个包，能估出真实有多少吗？](../HCIE/lessons/assurance-flow-sampling.md)
- HCIE · [流量明明发生在两分钟前，为什么现在才看到记录？](../HCIE/lessons/assurance-flow-export-delay.md)
- HCIE · [ECMP 有四条路径，只测一次能证明都正常吗？](../HCIE/lessons/assurance-ecmp-probe-evidence.md)

**实验与参考**　[故障排查索引](../guides/troubleshooting-index.md) · [03 故障排错与割接](../HCIE/03-故障排错与割接.md)

## HCIE · [从巡检数据中识别真实异常](../curriculum/hcie/network-ops.md)

从接口计数推导速率，区分采集缺失与真实告警。

### 从两次计数算出平均速率

- HCIA · [监控平台怎样知道接口流量变化？](../HCIA/lessons/snmp.md)
- HCIA · [接口刚刚断了一次，从哪里找时间和原因？](../HCIA/lessons/syslog.md)
- HCIA · [为什么不同设备的日志会对不上？](../HCIA/lessons/ntp.md)
- HCIE · [多个 VRP 版本怎样共用一套巡检规则？](../HCIE/lessons/inspection-command-matrix.md)

### 给缺失的字段保留原因

- HCIA · [巡检脚本怎样少抄命令，又能查错？](../HCIA/lessons/network-automation.md)
- HCIA · [把控制逻辑集中起来，报文还要经过控制器吗？](../HCIA/lessons/sdn.md)
- HCIE · [用 NETCONF 巡检时，怎样知道该读取设备的哪些字段？](../HCIE/lessons/netconf-yang.md)
- HCIE · [怎样把多台设备的巡检结果变成一张表？](../HCIE/lessons/inspection-schema.md)

### 分开判断业务告警和采集健康

- HCIE · [什么时候用轮询，什么时候用流式遥测？](../HCIE/lessons/telemetry-sampling.md)
- HCIE · [怎样发现巡检里真正需要关注的变化？](../HCIE/lessons/state-diff.md)
- HCIE · [采集失败时，巡检结果应该怎么写？](../HCIE/lessons/inspection-errors.md)
- HCIE · [巡检指标越线一次，就应该告警吗？](../HCIE/lessons/alert-persistence.md)

**实验与参考**　[Huawei VRP Command Cheatsheet](../references/vrp-command-cheatsheet.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　M09

## HCIE · [交付一次可回退的出口迁移](../curriculum/hcie/safe-cutover.md)

用容量、时间和业务结果决定下一批变更或回退。

### 用故障场景核算容量

- HCIE · [怎样划分故障域，避免一处故障拖垮整网？](../HCIE/lessons/failure-domain.md)
- HCIE · [有两条上联，断一条后还够用吗？](../HCIE/lessons/redundancy-capacity.md)
- HCIE · [怎样分配地址，才能把一个站点的路由汇总起来？](../HCIE/lessons/address-summarization.md)
- HCIE · [业务路径中断时，怎样还能登录设备？](../HCIE/lessons/out-of-band-management.md)
- HCIE · [网络扩容时，为什么要单独核对转发表容量？](../HCIE/lessons/forwarding-scale.md)
- HCIE · [怎样把业务需求写成可验收的网络设计？](../HCIE/lessons/design-acceptance.md)

### 记录基线，选出可独立验证的试点

- HCIE · [割接前为什么要先留一份基线？](../HCIE/lessons/cutover-baseline.md)
- HCIE · [怎样通过配置差异发现割接脚本里的意外修改？](../HCIE/lessons/prechange-config-diff.md)
- HCIE · [割接时，怎样决定哪项配置先做？](../HCIE/lessons/cutover-dependency-order.md)
- HCIE · [为什么割接要从小批次开始？](../HCIE/lessons/cutover-batches.md)

### 倒推最晚回退时刻

- HCIE · [割接失败到什么程度就该回退？](../HCIE/lessons/rollback-trigger.md)
- HCIE · [回退命令执行完，怎样确认业务真的恢复？](../HCIE/lessons/rollback-verification.md)

**实验与参考**　[Enterprise/Campus Network Design and Cutover Guide](../references/network-design-and-cutover.md) · [03 故障排错与割接](../HCIE/03-故障排错与割接.md)

[HCIA 模拟题](../HCIA/exams/01-模拟考试-试卷.md)　M05

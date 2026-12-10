# HCIP 短课目录

从看懂一条路由开始，练习控制出口，最后验证故障前后的业务路径。每节课回答一个问题，配一张流程图和一个可以上机观察的练习。

[HCIP 学习中心](../README.md) · [全套课程地图](../../guides/datacom-roadmap.md) · [双核心双出口综合实验](../labs/01-双核心双出口综合实验.md)

## 路由从学习到转发

- [同一个网段有两条来源不同的路由，设备选哪条？](route-preference.md)
- [路由里写的是远端地址，设备怎么找到真正的出口？](next-hop-recursion.md)
- [邻居起来了，为什么业务还不通？](route-to-forwarding.md)
- [静态路由还写在配置里，为什么路由表里看不到？](tracked-static-route.md)
- [同一前缀有两条 IGP 路径，为什么只装了一条？](igp-ecmp-eligibility.md)

## 多区域 OSPF

- [一张 OSPF 网为什么要分区域？](ospf-areas.md)
- [看到一条 LSA，怎么分辨它在说什么？](ospf-lsa.md)
- [Stub 和 NSSA 怎样让边缘区域少收路由？](ospf-stub-nssa.md)
- [ABR 汇总了前缀，为什么还要检查明细断开？](ospf-summary.md)
- [两端只接两台路由器，为什么还有 DR？](ospf-network-type.md)
- [能抓到 OSPF Hello，为什么还是看不到邻居？](ospf-hello-dead.md)
- [跨区域路径 Cost 更低，为什么还是走区域内？](ospf-intra-inter.md)
- [某条 OSPF 路由消失时，数据库里怎么找撤销证据？](ospf-lsa-withdrawal.md)

## IS-IS

- [IS-IS 配置里的 NET 各部分是什么？](isis-net.md)
- [IS-IS 的 Level-1 路由器怎样出区域？](isis-levels.md)
- [IS-IS 广播网为什么要选一台 DIS？](isis-dis.md)
- [有两个 IS-IS 出口时，某个前缀为何应该走另一边？](isis-route-leaking.md)
- [IS-IS 怎样发现自己漏收了一条 LSP？](isis-snp-sync.md)
- [链路速率升级后，为什么 IS-IS 还是绕远？](isis-wide-metric.md)
- [邻居都在，为什么 IS-IS 绕开刚启动的路由器？](isis-overload.md)
- [用户网段要被 IS-IS 通告，为什么接入接口不用发 Hello？](isis-passive-interface.md)

## BGP 邻居与选路

- [BGP 邻居怎样从 Idle 走到 Established？](bgp-session.md)
- [为什么邻居已建立，却收不到这条路由？](bgp-missing-prefix.md)
- [BGP 已收到前缀，为什么显示下一跳不可达？](bgp-next-hop.md)
- [两条 BGP 路由都有效，应该看哪个属性？](bgp-path-selection.md)
- [为什么 iBGP 邻居会用路由反射器？](bgp-route-reflector.md)
- [BGP 对端突然没消息了，多久才会判邻居断开？](bgp-hold-keepalive.md)
- [改了 BGP 入口策略，怎样让旧路由按新规则再检查？](bgp-route-refresh.md)
- [收到的前缀突然暴增，BGP 怎样限制影响？](bgp-prefix-limit.md)
- [只想改一台路由器的选路，PrefVal 和 Local_Pref 怎么选？](bgp-localpref-prefval.md)
- [两条路由的 MED 不同，为什么设备没有直接选较小值？](bgp-med-neighbor-as.md)
- [怎样让外部网络有机会优先走另一个入口？](bgp-as-path-prepend.md)
- [BGP 里的 Origin 为 IGP，表示是从 OSPF 学来的吗？](bgp-origin-attribute.md)

## 路由过滤与属性修改

- [一条 IP-Prefix 为什么没匹配到想要的明细？](ip-prefix-length.md)
- [Route-Policy 为什么会把没写到的路由也挡住？](route-policy-order.md)
- [怎样给一批 BGP 路由贴上同一个处理标签？](bgp-community.md)
- [发给分支的 BGP 默认路由，什么时候应该撤回？](bgp-default-advertisement.md)
- [一个 Route-Policy 节点写了两种条件，命中一个就够吗？](route-policy-match-logic.md)
- [给 BGP 路由加标签，为什么原来的标签消失了？](bgp-community-append.md)
- [对端说没收到路由，该先看哪一侧的 import 和 export？](bgp-policy-direction-audit.md)

- 进阶：[用 Tag 拦住重分发的回灌路由](../../HCIE/lessons/redistribution-route-tag.md)

## PBR

- [两个网段访问同一服务器，怎样让它们走不同出口？](pbr-traffic-match.md)
- [PBR 指定的下一跳坏了，会转到备用路吗？](pbr-next-hop-failure.md)
- [PBR 去程正确，为什么回包还是失败？](pbr-return-path.md)
- [终端流量按 PBR 走，为什么网关自己发出的测试包不走？](pbr-local-transit.md)
- [同一个包能匹配两条引流规则，最后走哪个出口？](pbr-overlapping-classes.md)

## 园区高可用

- [两个 VLAN 为什么可以各走一棵生成树？](mstp-vlan-instance.md)
- [主网关停了，终端为什么不用换网关地址？](vrrp-gateway.md)
- [本地端口明明亮着，为什么 BFD 说路径断了？](bfd-detection.md)
- [网关没故障，为什么业务先绕到另一台核心？](stp-vrrp-alignment.md)
- [堆叠后两台交换机怎样一起管理？](switch-stacking.md)
- [VRRP 追踪到上联故障了，为什么备设备还没接管？](vrrp-track-priority.md)
- [主设备恢复了，为什么有时要等一会儿再切回？](vrrp-preempt-delay.md)
- [BFD 配了 50 毫秒，为什么业务没有在 50 毫秒内切换？](bfd-detection-time.md)
- [两台交换机都开了 MSTP，为什么互联口显示区域边界？](mstp-boundary-port.md)

## 双出口与回程

- [主出口的端口还亮着，怎么知道该切到备用？](dual-egress-failover.md)
- [为什么切到备用出口后新连接能用，旧连接断了？](dual-egress-nat.md)
- [两条等价出口为什么不会各分到一半流量？](dual-egress-load-sharing.md)
- [内部能上网了，为什么公网还是访问不到园区服务？](dual-egress-inbound-announcement.md)
- [主出口时好时坏，怎样验证回切不会频繁抖动？](dual-egress-recovery-stability.md)

## QoS

- [设备如何区分语音和大文件流量？](qos-classification.md)
- [报文标了 DSCP，为什么另一台设备没给它优先级？](qos-marking.md)
- [监管和整形都能限速，报文的遭遇有什么不同？](qos-policing-shaping.md)
- [出口拥塞时，怎样证明语音被优先发送？](qos-queue-congestion.md)
- [平均速率没超标，为什么短时间仍有包被限速？](qos-token-bucket-burst.md)
- [接口平均利用率很低，为什么队列还会丢包？](qos-buffer-microburst.md)

## IPv6、无线与接入安全

- [IPv6 已配置，OSPFv3 为何仍建不起来？](ospfv3-neighbor.md)
- [IPv6 策略正常命中，为什么终端连网关也找不到？](ipv6-acl.md)
- [手机从一个 AP 走到另一个，怎样判断漫游是否成功？](wlan-roaming.md)
- [网线已插好，为什么还不能接入业务网络？](dot1x-admission.md)
- [DHCP Snooping 怎样防止终端拿到错误网关？](dhcp-snooping.md)
- [OSPFv3 邻接是 Full，该去哪里找缺失的 IPv6 前缀？](ospfv3-prefix-lsa.md)
- [无线终端连上了，数据是从 AP 还是从 AC 出去？](wlan-forwarding-modes.md)
- [802.1X 失败时，如何区分认证超时和明确拒绝？](radius-timeout-reject.md)

## 综合排障

- [请求发到了，为什么客户端等不到回应？](one-way-reachability.md)
- [TCP 握手成功，为什么一传大数据就卡住？](mtu-large-packets.md)
- [为什么同样访问一个服务，有些连接通、有些不通？](ecmp-partial-failure.md)
- [IP 能通，用户仍打不开域名，先查 DNS 还是业务？](service-path-vs-name-resolution.md)
- [Eth-Trunk 显示 Up，为什么只有部分连接丢包？](eth-trunk-member-errors.md)

## 组播专项

- [一份视频流怎样同时送给多个屏幕？](multicast-replication.md)
- [收端怎样告诉网关自己想收某个组？](igmp-membership.md)
- [接收端都加过组了，为什么还需要查询器？](igmp-querier.md)
- [同 VLAN 只有一个收端，别的端口为什么也有流量？](igmp-snooping.md)
- [接收端在远端 VLAN，路由器怎样向上游要流量？](pim-sm-join.md)
- [RP 怎样让还未见面的发送端和接收端接上？](pim-rp.md)
- [开始收流后，为什么组播路径会远离 RP？](pim-shortest-path.md)
- [只想收指定摄像头的流，怎么把源也写清楚？](multicast-ssm.md)
- [组播包已经到了，路由器为什么丢掉？](multicast-rpf.md)
- [排查组播中断，从哪张表开始？](multicast-route-check.md)
- [一段内部组播怎样避免流到别的园区？](multicast-scope.md)
- [组播表项都正常，视频为什么还是卡？](multicast-qos.md)

## 结业交付

完成双核心双出口园区网的配置和验收。提交拓扑、路由策略和业务验证记录，写清正常路径、故障后的备用路径以及恢复后的业务表现。

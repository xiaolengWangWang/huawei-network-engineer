# HCIP 短课目录

从看懂一条路由开始，练习控制出口，最后验证故障前后的业务路径。每节课回答一个问题，配一张流程图和一个可以上机观察的练习。

[HCIP 学习中心](../README.md) · [全套课程地图](../../guides/datacom-roadmap.md) · [双核心双出口综合实验](../labs/01-双核心双出口综合实验.md)

## 路由从学习到转发

- [同一个网段有两条来源不同的路由，设备选哪条？](route-preference.md)
- [路由里写的是远端地址，设备怎么找到真正的出口？](next-hop-recursion.md)
- [邻居起来了，为什么业务还不通？](route-to-forwarding.md)

## 多区域 OSPF

- [一张 OSPF 网为什么要分区域？](ospf-areas.md)
- [看到一条 LSA，怎么分辨它在说什么？](ospf-lsa.md)
- [Stub 和 NSSA 怎样让边缘区域少收路由？](ospf-stub-nssa.md)
- [ABR 汇总了前缀，为什么还要检查明细断开？](ospf-summary.md)

## IS-IS

- [IS-IS 配置里的 NET 各部分是什么？](isis-net.md)
- [IS-IS 的 Level-1 路由器怎样出区域？](isis-levels.md)
- [IS-IS 广播网为什么要选一台 DIS？](isis-dis.md)
- [有两个 IS-IS 出口时，某个前缀为何应该走另一边？](isis-route-leaking.md)

## BGP 邻居与选路

- [BGP 邻居怎样从 Idle 走到 Established？](bgp-session.md)
- [为什么邻居已建立，却收不到这条路由？](bgp-missing-prefix.md)
- [BGP 已收到前缀，为什么显示下一跳不可达？](bgp-next-hop.md)
- [两条 BGP 路由都有效，应该看哪个属性？](bgp-path-selection.md)
- [为什么 iBGP 邻居会用路由反射器？](bgp-route-reflector.md)

## 路由过滤与属性修改

- [一条 IP-Prefix 为什么没匹配到想要的明细？](ip-prefix-length.md)
- [Route-Policy 为什么会把没写到的路由也挡住？](route-policy-order.md)
- [怎样给一批 BGP 路由贴上同一个处理标签？](bgp-community.md)
- [发给分支的 BGP 默认路由，什么时候应该撤回？](bgp-default-advertisement.md)
- 进阶：[用 Tag 拦住重分发的回灌路由](../../HCIE/lessons/redistribution-route-tag.md)

## PBR

- [两个网段访问同一服务器，怎样让它们走不同出口？](pbr-traffic-match.md)
- [PBR 指定的下一跳坏了，会转到备用路吗？](pbr-next-hop-failure.md)
- [PBR 去程正确，为什么回包还是失败？](pbr-return-path.md)

## 园区高可用

- [两个 VLAN 为什么可以各走一棵生成树？](mstp-vlan-instance.md)
- [主网关停了，终端为什么不用换网关地址？](vrrp-gateway.md)
- [本地端口明明亮着，为什么 BFD 说路径断了？](bfd-detection.md)
- [网关没故障，为什么业务先绕到另一台核心？](stp-vrrp-alignment.md)
- [堆叠后两台交换机怎样一起管理？](switch-stacking.md)

## 双出口与回程

- [主出口的端口还亮着，怎么知道该切到备用？](dual-egress-failover.md)
- [为什么切到备用出口后新连接能用，旧连接断了？](dual-egress-nat.md)
- [两条等价出口为什么不会各分到一半流量？](dual-egress-load-sharing.md)

## QoS

- [设备如何区分语音和大文件流量？](qos-classification.md)
- [报文标了 DSCP，为什么另一台设备没给它优先级？](qos-marking.md)
- [监管和整形都能限速，报文的遭遇有什么不同？](qos-policing-shaping.md)
- [出口拥塞时，怎样证明语音被优先发送？](qos-queue-congestion.md)

## IPv6、无线与接入安全

- [IPv6 已配置，OSPFv3 为何仍建不起来？](ospfv3-neighbor.md)
- [IPv6 策略正常命中，为什么终端连网关也找不到？](ipv6-acl.md)
- [手机从一个 AP 走到另一个，怎样判断漫游是否成功？](wlan-roaming.md)
- [网线已插好，为什么还不能接入业务网络？](dot1x-admission.md)
- [DHCP Snooping 怎样防止终端拿到错误网关？](dhcp-snooping.md)

## 综合排障

- [请求发到了，为什么客户端等不到回应？](one-way-reachability.md)
- [TCP 握手成功，为什么一传大数据就卡住？](mtu-large-packets.md)
- [为什么同样访问一个服务，有些连接通、有些不通？](ecmp-partial-failure.md)

## 结业交付

完成双核心双出口园区网的配置和验收。提交拓扑、路由策略和业务验证记录，写清正常路径、故障后的备用路径以及恢复后的业务表现。

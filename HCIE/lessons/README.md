# HCIE 图解短课

先追一条路由，再追一个业务报文。每节课只解决一个问题，配一张流程海报和一道自测。可以从第一章顺序读，也可以直接找当前症状。

[返回 HCIE 学习中心](../README.md) · [查看设备能力矩阵](../labs/00-实验平台与设备能力矩阵.md)

## 01 多协议重分发

- [跨协议引入路由时，成本为什么要重新定？](redistribution-seed-metric.md)
- [两个路由域互相引入，怎么拦住绕回来的路由？](redistribution-route-tag.md)
- [重分发时怎样只放行约定的网段？](redistribution-prefix-allowlist.md)
- [两个出口都能到外部网段，E1 和 E2 会怎么选？](ospf-external-e1-e2.md)

## 02 MPLS 与 LDP

- [MPLS 为什么能给多股流量用同一个标签？](mpls-fec.md)
- [中转设备怎么知道该换成哪个标签？](ldp-label-binding.md)
- [Push、Swap、Pop 各发生在报文的哪一跳？](mpls-label-operations.md)
- [链路故障后，为什么 IP 路由先恢复而 MPLS 业务仍抖动？](mpls-igp-ldp-convergence.md)

## 03 MPLS L3VPN

- [两家客户都有 10.10.0.0/24，骨干怎么区分？](vpn-route-distinguisher.md)
- [远端收到了 VPNv4 路由，为什么租户路由表里没有？](vpn-route-import.md)
- [一个客户报文跨骨干时，两层标签分别做什么？](mpls-vpn-packet.md)
- [跨运营商时，Option A、B、C 的分界点在哪？](mpls-vpn-inter-as.md)
- [客户路由第一次从 CE 到 PE 时，进的是哪张表？](vpn-pe-ce-routing.md)
- [两台 PE 的 BGP 邻居已建立，为什么还不能交换 VPNv4 路由？](mp-bgp-vpnv4-family.md)

## 04 数据中心 Underlay

- [为什么不同 Leaf 之间通常只经过一台 Spine？](spine-leaf-path.md)
- [为什么 VTEP 常使用 Loopback 地址？](underlay-loopback.md)
- [有四条等价路径，为什么单条会话只走一条？](underlay-ecmp.md)

## 05 VXLAN

- [接入口 VLAN 怎样找到应进入的 VXLAN？](vxlan-vni-mapping.md)
- [跨三层网络时，谁包起原来的以太网帧？](vxlan-encapsulation.md)
- [目的 MAC 暂时未知时，VXLAN 怎么转发？](vxlan-bum.md)
- [为什么小包能过 VXLAN，大包却过不去？](vxlan-mtu.md)

## 06 EVPN

- [远端 VTEP 怎么知道某台主机在哪？](evpn-type-2.md)
- [同一个 VNI 的广播要发给哪些 VTEP？](evpn-type-3.md)
- [EVPN 怎样通告一整个 IP 网段？](evpn-type-5.md)
- [主机搬到新 Leaf 后，为什么流量还可能走向旧 Leaf？](evpn-mac-mobility.md)
- [远端主机的 ARP 请求为什么有时由本地 VTEP 回答？](evpn-arp-suppression.md)
- [同一个默认网关为什么可以出现在多台 Leaf 上？](evpn-distributed-gateway.md)
- [一台下游交换机双归属，怎样避免收到重复广播？](evpn-multihoming-df.md)

## 07 SRv6

- [如何从 SRv6 SID 看出位置与动作？](srv6-locator-sid.md)
- [为什么 SRH 里的 SID 数组和实际经过的顺序看起来相反？](srv6-srh-order.md)
- [到达远端后，End.DT4 怎样把包交给客户网络？](srv6-end-dt4.md)
- [SR Policy 有多个候选路径时，如何判断业务走哪条？](srv6-policy-selection.md)
- [到达一个 SRv6 节点后，End.X 怎样限定下一跳？](srv6-end-x.md)

## 08 复杂故障定界

- [业务不通时，先怎样缩小故障范围？](fault-scope.md)
- [路由表有路由，为什么报文还是走不通？](rib-fib-gap.md)
- [邻居已经恢复，为什么业务的中断时间更长？](convergence-timeline.md)
- 基础：[沿回程定位响应丢失点](../../HCIP/lessons/one-way-reachability.md)

## 09 网络设计

- [怎样划分故障域，避免一处故障拖垮整网？](failure-domain.md)
- [有两条上联，断一条后还够用吗？](redundancy-capacity.md)
- [怎样把业务需求写成可验收的网络设计？](design-acceptance.md)

## 10 现网割接

- [割接前为什么要先留一份基线？](cutover-baseline.md)
- [为什么割接要从小批次开始？](cutover-batches.md)
- [割接失败到什么程度就该回退？](rollback-trigger.md)

## 11 巡检自动化

- [怎样把多台设备的巡检结果变成一张表？](inspection-schema.md)
- [怎样发现巡检里真正需要关注的变化？](state-diff.md)
- [采集失败时，巡检结果应该怎么写？](inspection-errors.md)
- [用 NETCONF 巡检时，怎样知道该读取设备的哪些字段？](netconf-yang.md)

## 综合练习

完成五设备 MPLS L3VPN 实验后，选一条客户前缀，记录它如何被 PE 学到、变成 VPNv4 路由、被远端实例导入并用于转发。再用一条业务流验证去回程，把标签和转发表与路径对照。最后做一次单变量故障练习，留下故障期间的观察结果和恢复后的复测记录。

[MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md) · [故障排错与割接](../03-故障排错与割接.md)

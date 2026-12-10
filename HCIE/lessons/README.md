# HCIE 图解短课

先追一条路由，再追一个业务报文。每节课只解决一个问题，配一张流程海报和一道自测。可以从第一章顺序读，也可以直接找当前症状。

[返回 HCIE 学习中心](../README.md) · [查看设备能力矩阵](../labs/00-实验平台与设备能力矩阵.md)

## 01 多协议重分发

- [跨协议引入路由时，成本为什么要重新定？](redistribution-seed-metric.md)
- [两个路由域互相引入，怎么拦住绕回来的路由？](redistribution-route-tag.md)
- [重分发时怎样只放行约定的网段？](redistribution-prefix-allowlist.md)
- [两个出口都能到外部网段，E1 和 E2 会怎么选？](ospf-external-e1-e2.md)
- [外部 LSA 已收到，为什么 OSPF 还是没有装路由？](ospf-external-forwarding-address.md)
- [两个域都通告同一前缀，边界路由器怎样选入口？](redistribution-path-preference.md)
- [源网段撤销后，怎样确认两个边界都停止通告？](redistribution-route-withdrawal.md)

## 02 MPLS 与 LDP

- [MPLS 为什么能给多股流量用同一个标签？](mpls-fec.md)
- [中转设备怎么知道该换成哪个标签？](ldp-label-binding.md)
- [Push、Swap、Pop 各发生在报文的哪一跳？](mpls-label-operations.md)
- [链路故障后，为什么 IP 路由先恢复而 MPLS 业务仍抖动？](mpls-igp-ldp-convergence.md)
- [接口已经发现 LDP 邻居，为什么会话仍没起来？](ldp-hello-session.md)
- [追标签时，怎样确认相邻两跳的记录接得上？](mpls-lfib-hop-check.md)
- [MPLS 标签栈多压一层，为什么只有大包开始丢？](mpls-label-stack-mtu.md)
- [IGP 还在收敛时，MPLS 怎样先绕开坏链路？](mpls-fast-reroute.md)

## 03 MPLS L3VPN

- [两家客户都有 10.10.0.0/24，骨干怎么区分？](vpn-route-distinguisher.md)
- [远端收到了 VPNv4 路由，为什么租户路由表里没有？](vpn-route-import.md)
- [一个客户报文跨骨干时，两层标签分别做什么？](mpls-vpn-packet.md)
- [跨运营商时，Option A、B、C 的分界点在哪？](mpls-vpn-inter-as.md)
- [客户路由第一次从 CE 到 PE 时，进的是哪张表？](vpn-pe-ce-routing.md)
- [两台 PE 的 BGP 邻居已建立，为什么还不能交换 VPNv4 路由？](mp-bgp-vpnv4-family.md)
- [两个租户都要用同一台 DNS，怎样保持租户路由隔离？](vpn-shared-service-rt.md)
- [一个 CE 通告的路由突然变多，怎样保护 PE？](vpn-prefix-limit.md)
- [骨干只跑 IPv4，怎样承载租户的 IPv6 路由？](vpnv6-ipv4-transport.md)
- [接收端只看到一个远端 PE，怎样判断是 RR 只反射一条路由？](vpn-rr-path-diversity.md)
- [一个客户站点双接入时，怎么阻止路由绕骨干回到原站点？](vpn-site-of-origin.md)

## 04 数据中心 Underlay

- [为什么不同 Leaf 之间通常只经过一台 Spine？](spine-leaf-path.md)
- [为什么 VTEP 常使用 Loopback 地址？](underlay-loopback.md)
- [有四条等价路径，为什么单条会话只走一条？](underlay-ecmp.md)
- [Leaf 能和 Spine 建邻，为什么收不到另一台 Leaf 的环回路由？](underlay-ebgp-as-loop.md)
- [Leaf 把 BFD 间隔设为 10 毫秒，为什么检测时间还是约 300 毫秒？](underlay-bfd-timers.md)

## 05 VXLAN

- [接入口 VLAN 怎样找到应进入的 VXLAN？](vxlan-vni-mapping.md)
- [跨三层网络时，谁包起原来的以太网帧？](vxlan-encapsulation.md)
- [目的 MAC 暂时未知时，VXLAN 怎么转发？](vxlan-bum.md)
- [为什么小包能过 VXLAN，大包却过不去？](vxlan-mtu.md)
- [源 Leaf 没有目标子网的二层 VNI，跨网段流量怎么送过去？](vxlan-symmetric-irb.md)
- [外层 VXLAN 报文已到达 VTEP，为什么解封装计数仍为零？](vxlan-udp-demux.md)

## 06 EVPN

- [远端 VTEP 怎么知道某台主机在哪？](evpn-type-2.md)
- [同一个 VNI 的广播要发给哪些 VTEP？](evpn-type-3.md)
- [EVPN 怎样通告一整个 IP 网段？](evpn-type-5.md)
- [主机搬到新 Leaf 后，为什么流量还可能走向旧 Leaf？](evpn-mac-mobility.md)
- [远端主机的 ARP 请求为什么有时由本地 VTEP 回答？](evpn-arp-suppression.md)
- [同一个默认网关为什么可以出现在多台 Leaf 上？](evpn-distributed-gateway.md)
- [一台下游交换机双归属，怎样避免收到重复广播？](evpn-multihoming-df.md)
- [多归属的接入链路断了，远端怎样一次避开故障 PE？](evpn-type-1-withdrawal.md)
- [多归属的两台 PE 怎么知道彼此接的是同一个以太网段？](evpn-type-4-discovery.md)
- [广播从一个双归属段发出，为什么不能再经另一台 Leaf 发回该段？](evpn-esi-split-horizon.md)
- [EVPN 路由已到达路由反射器，为什么目标 Leaf 仍然收不到？](evpn-rr-route-distribution.md)

## 07 SRv6

- [如何从 SRv6 SID 看出位置与动作？](srv6-locator-sid.md)
- [为什么 SRH 里的 SID 数组和实际经过的顺序看起来相反？](srv6-srh-order.md)
- [到达远端后，End.DT4 怎样把包交给客户网络？](srv6-end-dt4.md)
- [SR Policy 有多个候选路径时，如何判断业务走哪条？](srv6-policy-selection.md)
- [到达一个 SRv6 节点后，End.X 怎样限定下一跳？](srv6-end-x.md)
- [SR Policy 显示有活动候选路径，业务为什么仍未按它封装？](srv6-policy-fib-install.md)
- [SRv6 策略多加了一个 SID，为什么只有大包开始丢？](srv6-encapsulation-mtu.md)
- [终点 SID 能 ping 通，怎样确认某条业务真的走了 SR Policy？](srv6-policy-oam.md)

## 08 复杂故障定界

- [业务不通时，先怎样缩小故障范围？](fault-scope.md)
- [路由表有路由，为什么报文还是走不通？](rib-fib-gap.md)
- [邻居已经恢复，为什么业务的中断时间更长？](convergence-timeline.md)
- 基础：[沿回程定位响应丢失点](../../HCIP/lessons/one-way-reachability.md)
- [怎样用两份抓包找到报文消失在哪一段？](capture-boundary.md)
- [端口平均利用率不高，为什么队列还会丢包？](queue-drop-evidence.md)
- [同一个目的地址，为什么只有部分连接失败？](ecmp-flow-fault.md)

## 09 网络设计

- [怎样划分故障域，避免一处故障拖垮整网？](failure-domain.md)
- [有两条上联，断一条后还够用吗？](redundancy-capacity.md)
- [怎样把业务需求写成可验收的网络设计？](design-acceptance.md)
- [怎样分配地址，才能把一个站点的路由汇总起来？](address-summarization.md)
- [业务路径中断时，怎样还能登录设备？](out-of-band-management.md)
- [网络扩容时，为什么要单独核对转发表容量？](forwarding-scale.md)

## 10 现网割接

- [割接前为什么要先留一份基线？](cutover-baseline.md)
- [为什么割接要从小批次开始？](cutover-batches.md)
- [割接失败到什么程度就该回退？](rollback-trigger.md)
- [怎样通过配置差异发现割接脚本里的意外修改？](prechange-config-diff.md)
- [割接时，怎样决定哪项配置先做？](cutover-dependency-order.md)
- [回退命令执行完，怎样确认业务真的恢复？](rollback-verification.md)

## 11 巡检自动化

- [怎样把多台设备的巡检结果变成一张表？](inspection-schema.md)
- [怎样发现巡检里真正需要关注的变化？](state-diff.md)
- [采集失败时，巡检结果应该怎么写？](inspection-errors.md)
- [用 NETCONF 巡检时，怎样知道该读取设备的哪些字段？](netconf-yang.md)
- [什么时候用轮询，什么时候用流式遥测？](telemetry-sampling.md)
- [多个 VRP 版本怎样共用一套巡检规则？](inspection-command-matrix.md)
- [巡检指标越线一次，就应该告警吗？](alert-persistence.md)

## OAM 与业务测量

- [二层专线没有业务流量时，怎样知道对端还在线？](assurance-cfm-ccm.md)
- [怎样按需验证二层专线的某个维护端点能回应？](assurance-cfm-loopback.md)
- [二层专线不通时，怎样追到最后一个能回应的维护点？](assurance-cfm-linktrace.md)
- [PE 地址能 ping 通，怎样确认指定的 MPLS LSP 也能走通？](assurance-lsp-ping.md)
- [TWAMP 怎样从往返时间里扣掉反射端的等待？](assurance-twamp-round-trip.md)
- [为什么量单向时延之前要先量两端的时钟偏差？](assurance-one-way-delay.md)
- [流量采样只看见几个包，能估出真实有多少吗？](assurance-flow-sampling.md)
- [流量明明发生在两分钟前，为什么现在才看到记录？](assurance-flow-export-delay.md)
- [ECMP 有四条路径，只测一次能证明都正常吗？](assurance-ecmp-probe-evidence.md)

## 综合练习

完成五设备 MPLS L3VPN 实验后，选一条客户前缀，记录它如何被 PE 学到、变成 VPNv4 路由、被远端实例导入并用于转发。再用一条业务流验证去回程，把标签和转发表与路径对照。最后做一次单变量故障练习，留下故障期间的观察结果和恢复后的复测记录。

[MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md) · [故障排错与割接](../03-故障排错与割接.md)

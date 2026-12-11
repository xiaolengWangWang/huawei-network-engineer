---
id: posters-gallery
title: 动态报文海报画廊
track: meta
type: index
status: stable
tags: [poster, animation, packet-flow]
---

<script setup>
import { withBase } from "vitepress";
const dataflowUrl = withBase("/posters/packet-dataflow-poster.html");
const flowchartUrl = withBase("/posters/datacom-knowledge-poster.html");
</script>

# 动态报文海报画廊

全站内置 **19 套数据驱动的 `<PacketFlowPoster />` 交互式单协议报文流**（模块化存放于 `docs/.vitepress/data/flows/*.json`，由 `packets.js` 自动聚合，支持正常流、故障拦截、逐字段 HEX 与一键去注释复制纯华为 VRP 5/8 命令），同时保留两份**零外部依赖的离线全屏 HTML 海报**（位于 `docs/public/posters/`，可直接投屏或录屏）。

## 全站 19 套交互式报文流索引

| 级别 | 协议键 (`protocol`) | 对应专题 | 泳道模式 |
| :---: | :--- | :--- | :---: |
| HCIA | `dhcp` | [DHCP DORA 跨网段地址获取与中继](/hcia/dhcp-dora-relay) | 单平面往返 |
| HCIA | `vlan` | [VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通](/hcia/vlan-and-vlanif) | 单平面往返 |
| HCIA | `stp-lacp` | [STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合](/hcia/stp-and-link-aggregation) | 单平面往返 |
| HCIA | `tcpip-arp` | [TCP/IP 基础转发、ARP 解析与 TCP 三次握手](/hcia/tcpip-fundamentals) | 单平面往返 |
| HCIA | `routing-basics` | [IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门](/hcia/routing-basics) | 单平面往返 |
| HCIA | `acl-nat` | [ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维](/hcia/access-security-and-services) | 单平面往返 |
| HCIA | `ipv6-ndp` | [IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道](/hcia/ipv6-wlan-wan) | 单平面往返 |
| HCIP | `ospf` | [OSPFv2 邻接建立 7 状态机与 LSDB 同步](/hcip/ospfv2-adjacency-lsdb) | 单平面往返 |
| HCIP | `isis` | [IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步](/hcip/isis-routing) | 单平面往返 |
| HCIP | `bgp` | [BGP 状态机、Next-Hop 规则与华为选路策略](/hcip/bgp-path-and-policy) | 单平面往返 |
| HCIP | `route-control` | [路由策略 Route-Policy、前缀列表与双点双向引入防环](/hcip/route-control) | 双平面 |
| HCIP | `vrrp-bfd` | [VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用](/hcip/campus-high-availability) | 单平面往返 |
| HCIP | `qos-diffserv` | [QoS DiffServ 模型、DSCP 标记与监管整形队列调度](/hcip/qos-engineering) | 单平面往返 |
| HCIP | `multicast-pim` | [IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换](/hcip/multicast) | 双平面 |
| HCIE | `mpls` | [MPLS BGP VPN 路由引入与双层标签转发](/hcie/mpls-bgp-vpn-labels) | 双平面 |
| HCIE | `vxlan` | [VXLAN 封装与 BGP EVPN 控制面](/hcie/vxlan-evpn-fabric) | 双平面 |
| HCIE | `srv6` | [SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN](/hcie/sr-and-srv6) | 双平面 |
| HCIE | `netconf-telemetry` | [OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维](/hcie/automation-and-nextgen) | 双平面 |
| HCIE | `cutover-tshoot` | [复杂网络分层排错方法论与割接工程回退闭环](/hcie/troubleshooting-and-cutover) | 单平面往返 |

## 离线单文件全屏 HTML 海报

<div class="poster-gallery-grid">
  <div class="poster-gallery-card">
    <h3>01 · 网络报文数据流动全景海报</h3>
    <p>三协议同屏流动视图：DHCP DORA 跨网段中继改写 giaddr、OSPFv2 邻接与 MTU 核验、MPLS BGP VPN 控制面与反向数据面双标签弹栈（PUSH / PHP / POP），支持故障拦截与纯净录屏模式。</p>
    <a class="poster-gallery-link" :href="dataflowUrl" target="_blank" rel="noopener">新窗口全屏打开 ↗</a>
  </div>
  <div class="poster-gallery-card">
    <h3>02 · 动态拓扑与排障流程图海报</h3>
    <p>整合动态海报视图与故障排障流程图视图，包含 17 个交互步骤、94 个分层报文点击积木，以及 39 条带中文注释的纯华为 VRP 5 / VRP 8 命令（一键复制自动过滤注释）。</p>
    <a class="poster-gallery-link" :href="flowchartUrl" target="_blank" rel="noopener">新窗口全屏打开 ↗</a>
  </div>
</div>

## 在线嵌入式预览

<iframe class="poster-embed-frame" :src="dataflowUrl" title="网络报文数据流动全景海报"></iframe>

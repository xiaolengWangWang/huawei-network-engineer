---
layout: home
id: home
title: 首页
track: meta
type: index
status: stable

hero:
  name: "小冷数通蓝图"
  text: "用报文流动读懂华为数通"
  tagline: "全量 19 篇 HCIA / HCIP / HCIE 深度专题 + 19 套交互式动态报文流，全部采用「报文数据流 + 逐字段解析 + 逐行 1:1 中文注释华为 VRP 5/8 命令 + 故障拦截闭环」五段式体系。"
  actions:
    - theme: brand
      text: "从 DHCP 标杆专题开始"
      link: /hcia/dhcp-dora-relay
    - theme: alt
      text: "打开 19 协议海报画廊"
      link: /posters/
    - theme: alt
      text: "查看文档与迁移规范"
      link: /_templates/doc-schema

features:
  - title: "01 · HCIA 基础接入与服务（7/7）"
    details: "完整覆盖 DHCP、VLAN/802.1Q/VLANIF、STP/RSTP 与 Eth-Trunk LACP、TCP/IP 与 ARP、静态路由与 OSPF 入门、ACL/NAT/SSH/AAA、IPv6 NDP/SLAAC 与 WLAN CAPWAP。"
    link: /hcia/
    linkText: "进入 HCIA 专题"
  - title: "02 · HCIP 路由协议与园区高可用（7/7）"
    details: "完整覆盖 OSPFv2、IS-IS、BGP 选路与策略、Route-Policy 与双点双向引入防环、VRRP/BFD 与 iStack/M-LAG、QoS DiffServ 调度、IGMP/PIM-SM 组播与 RPF。"
    link: /hcip/
    linkText: "进入 HCIP 专题"
  - title: "03 · HCIE 骨干隧道与高级排错（5/5）"
    details: "完整覆盖 MPLS BGP VPN 双层标签、VXLAN/BGP EVPN 双平面、SR-MPLS/SRv6 SRH、OSPFv3 与 NETCONF/YANG/gRPC Telemetry、分层排错与割接回退闭环。"
    link: /hcie/
    linkText: "进入 HCIE 专题"
  - title: "19 套模块化报文流与旧卡归档"
    details: "报文流拆分为 docs/.vitepress/data/flows/*.json 单协议维护并自动聚合；配套脚本支持全命令 1:1 注释门禁、索引同步与 219 篇旧短卡片无损归档。"
    link: /runbooks/
    linkText: "查看排障与索引"
---

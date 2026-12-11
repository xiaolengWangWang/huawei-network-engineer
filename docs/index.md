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
  tagline: "将 HCIA / HCIP / HCIE 知识文档统一重构为「动态报文流 + 逐字段解析 + 华为 VRP 5/8 注释命令 + 故障拦截闭环」五段式体系。"
  actions:
    - theme: brand
      text: "从 DHCP 标杆专题开始"
      link: /hcia/dhcp-dora-relay
    - theme: alt
      text: "打开全景动态海报"
      link: /posters/
    - theme: alt
      text: "查看文档与迁移规范"
      link: /_templates/doc-schema

features:
  - title: "01 · HCIA 基础接入与服务"
    details: "已上线 DHCP DORA 跨网段中继与 VLAN / 802.1Q / VLANIF 两篇标杆专题，全量命令配逐行 1:1 中文注释。"
    link: /hcia/
    linkText: "进入 HCIA 专题"
  - title: "02 · HCIP 路由协议与园区高可用"
    details: "已上线 OSPFv2 7 状态机与 BGP 状态机 / Next-Hop / 华为选路两篇标杆专题，附带完整 VRP 5/8 注释命令。"
    link: /hcip/
    linkText: "进入 HCIP 专题"
  - title: "03 · HCIE 骨干隧道与高级排错"
    details: "已上线 MPLS BGP VPN 双层标签与 VXLAN / BGP EVPN 双平面两篇标杆专题，覆盖控制面与数据面反向流动。"
    link: /hcie/
    linkText: "进入 HCIE 专题"
  - title: "219 篇旧短卡片无损归档"
    details: "配套 Python 零依赖迁移脚本，自动识别短卡片、跳过 9 篇深度微课、生成专题待融合草案并留存 SHA256 清单至 archive/。"
    link: /runbooks/
    linkText: "查看排障与索引"
---

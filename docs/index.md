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
    details: "首批标杆覆盖 DHCP DORA 跨网段中继改写 giaddr 与 DHCP Snooping 信任机制，后续汇总 VLAN / Trunk / STP 短卡片。"
    link: /hcia/
    linkText: "进入 HCIA 专题"
  - title: "02 · HCIP 路由协议与园区高可用"
    details: "首批标杆拆解 OSPFv2 邻居建立 7 状态机、空 DD 主从协商与 MTU 校验卡 ExStart，附带完整 VRP 5/8 排障命令。"
    link: /hcip/
    linkText: "进入 HCIP 专题"
  - title: "03 · HCIE 骨干隧道与高级排错"
    details: "首批标杆还原 MPLS BGP VPN 控制面发布与数据面反向双层标签弹栈（PUSH / PHP 弹 2048 / POP 1025）全过程。"
    link: /hcie/
    linkText: "进入 HCIE 专题"
  - title: "219 篇旧短卡片无损归档"
    details: "配套 Python 零依赖迁移脚本，自动识别短卡片、跳过 9 篇深度微课、生成专题待融合草案并留存 SHA256 清单至 archive/。"
    link: /runbooks/
    linkText: "查看排障与索引"
---

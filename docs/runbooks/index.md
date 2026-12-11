---
id: runbooks-index
title: 高频排障速查索引
track: runbook
type: index
status: stable
tags: [runbook, troubleshooting, vrp]
---

# 高频排障速查与故障拦截索引

按「报文截断点 → 核心检查字段 → 首选华为 VRP 命令」汇总已上线专题的高频排障入口，与动态海报中的 **故障拦截** 模式一一对应。

## 全站专题快速索引

<!-- AUTO:INDEX:ALL:START -->
| 级别 | 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| HCIA | [DHCP DORA 跨网段地址获取与中继深度解析](/hcia/dhcp-dora-relay) | RFC 2131, RFC 2132, RFC 3046 | `dhcp` | 已发布 |
| HCIE | [MPLS BGP VPN 路由引入与双层标签转发深度解析](/hcie/mpls-bgp-vpn-labels) | RFC 4364, RFC 3032, RFC 5036 | `mpls` | 已发布 |
| HCIP | [OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析](/hcip/ospfv2-adjacency-lsdb) | RFC 2328 | `ospf` | 已发布 |
<!-- AUTO:INDEX:ALL:END -->

## 三大核心故障拦截速查

| 级别 | 协议专题 | 典型故障现象 | 命中截断点与字段 | 首选华为 VRP 定位命令 |
| :--- | :--- | :--- | :--- | :--- |
| HCIA | [DHCP DORA 跨网段中继](/hcia/dhcp-dora-relay) | 终端拿到 `169.254.x.x` 无法上网 | `Discover` 止步 `Vlanif10`（`giaddr` 未改写为 `10.1.10.1`） | `display dhcp relay interface Vlanif10` |
| HCIP | [OSPFv2 邻接与 LSDB 同步](/hcip/ospfv2-adjacency-lsdb) | 邻居长期卡在 `ExStart` 无法进 `Full` | 空 `DD` 报文 `Interface MTU`（`1500 ≠ 1400`） | `display ospf error` |
| HCIE | [MPLS BGP VPN 双层标签](/hcie/mpls-bgp-vpn-labels) | 私网跨站点不通，PE2 路由表缺前缀 | PE2 入向策略 `ERT 1:1 ∩ IRT 1:2 = ∅` | `display ip vpn-instance verbose VPN_A` |

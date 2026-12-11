---
id: hcip-index
title: HCIP 专题总览
track: hcip
type: index
status: stable
tags: [hcip, index]
---

# HCIP · 核心路由协议与园区高可用

本路线整合原仓库 `HCIP/01–02` 主文档与 `HCIP/lessons/`（1 篇深度微课 `bgp-missing-prefix.md` + 89 篇待归档短卡片）。已完成 **OSPFv2 邻接建立 7 状态机与 LSDB 同步** 与 **BGP 状态机、Next-Hop 与华为选路** 2 篇标杆专题（全部命令均带逐行 1:1 `# 中文注释`）。

## 已发布文档

<!-- AUTO:INDEX:HCIP:START -->
| 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- |
| [BGP 状态机、Next-Hop 规则与华为选路策略深度解析](/hcip/bgp-path-and-policy) | RFC 4271, RFC 4456, RFC 2918 | `bgp` | 已发布 |
| [OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析](/hcip/ospfv2-adjacency-lsdb) | RFC 2328 | `ospf` | 已发布 |
<!-- AUTO:INDEX:HCIP:END -->

## 后续合并规划

| 规划专题路径 | 拟融合原深度内容 | 短卡片归档来源前缀 | 状态 |
| :--- | :--- | :--- | :--- |
| `docs/hcip/ospfv2-adjacency-lsdb.md` | `guides/ospf-neighbor.md` + `01-核心路由协议与策略.md`（OSPF 章节） | `ospf*` | 已建标杆 |
| `docs/hcip/isis-routing.md` | `01-核心路由协议与策略.md`（IS-IS 章节） | `isis*`, `is-is*` | 待迁入 |
| `docs/hcip/bgp-path-and-policy.md` | `bgp-missing-prefix.md` + `01-核心路由协议与策略.md`（BGP 章节） | `bgp*`（16 篇） | 已建标杆 |
| `docs/hcip/route-control.md` | `01-核心路由协议与策略.md`（路由策略章节） | `route-policy*`, `ip-prefix*`, `filter*`, `pbr*` | 待迁入 |
| `docs/hcip/campus-high-availability.md` | `02-园区高可用与QoS.md`（高可用章节） | `vrrp*`, `bfd*`, `stack*`, `m-lag*` | 待迁入 |
| `docs/hcip/qos-engineering.md` | `02-园区高可用与QoS.md`（QoS 章节） | `qos*`（6 篇）, `car*`, `wred*` | 待迁入 |
| `docs/hcip/multicast.md` | `01-核心路由协议与策略.md`（组播章节） | `igmp*`, `pim*`, `multicast*` | 待迁入 |

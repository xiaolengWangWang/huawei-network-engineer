---
id: hcip-index
title: HCIP 专题总览
track: hcip
type: index
status: stable
tags: [hcip, index]
---

# HCIP · 核心路由协议与园区高可用

本路线整合原仓库 `HCIP/01–02` 主文档与 `HCIP/lessons/`（1 篇深度微课 `bgp-missing-prefix.md` + 89 篇待归档短卡片）。已完成全部 **7/7 篇五段式深度专题**并配齐 **7 套交互式报文流**（全部命令均带逐行 1:1 `# 中文注释`）。

## 已发布文档

<!-- AUTO:INDEX:HCIP:START -->
| 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- |
| [BGP 状态机、Next-Hop 规则与华为选路策略深度解析](/hcip/bgp-path-and-policy) | RFC 4271, RFC 4456, RFC 2918 | `bgp` | 已发布 |
| [VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用深度解析](/hcip/campus-high-availability) | RFC 3768, RFC 5880 | `vrrp-bfd` | 已发布 |
| [IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步深度解析](/hcip/isis-routing) | ISO/IEC 10589, RFC 1195, RFC 5305 | `isis` | 已发布 |
| [IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换深度解析](/hcip/multicast) | RFC 3376, RFC 7761, RFC 4541 | `multicast-pim` | 已发布 |
| [OSPFv2 邻接建立 7 状态机与 LSDB 同步深度解析](/hcip/ospfv2-adjacency-lsdb) | RFC 2328 | `ospf` | 已发布 |
| [QoS DiffServ 模型、DSCP 标记与监管整形队列调度深度解析](/hcip/qos-engineering) | RFC 2474, RFC 2475, RFC 2697, RFC 3246 | `qos-diffserv` | 已发布 |
| [路由策略 Route-Policy、前缀列表与双点双向引入防环深度解析](/hcip/route-control) | RFC 2328, RFC 1195 | `route-control` | 已发布 |
<!-- AUTO:INDEX:HCIP:END -->

## 后续合并规划

| 规划专题路径 | 拟融合原深度内容 | 短卡片归档来源前缀 | 状态 |
| :--- | :--- | :--- | :--- |
| `docs/hcip/ospfv2-adjacency-lsdb.md` | `guides/ospf-neighbor.md` + `01-核心路由协议与策略.md`（OSPF 章节） | `ospf*` | 已建标杆 |
| `docs/hcip/isis-routing.md` | `01-核心路由协议与策略.md`（IS-IS 章节） | `isis*`, `is-is*` | 已建标杆 |
| `docs/hcip/bgp-path-and-policy.md` | `bgp-missing-prefix.md` + `01-核心路由协议与策略.md`（BGP 章节） | `bgp*`（16 篇） | 已建标杆 |
| `docs/hcip/route-control.md` | `01-核心路由协议与策略.md`（路由策略章节） | `route-policy*`, `ip-prefix*`, `filter*`, `pbr*` | 已建标杆 |
| `docs/hcip/campus-high-availability.md` | `02-园区高可用与QoS.md`（高可用章节） | `vrrp*`, `bfd*`, `stack*`, `m-lag*` | 已建标杆 |
| `docs/hcip/qos-engineering.md` | `02-园区高可用与QoS.md`（QoS 章节） | `qos*`（6 篇）, `car*`, `wred*` | 已建标杆 |
| `docs/hcip/multicast.md` | `01-核心路由协议与策略.md`（组播章节） | `igmp*`, `pim*`, `multicast*` | 已建标杆 |

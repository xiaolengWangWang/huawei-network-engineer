---
id: hcie-index
title: HCIE 专题总览
track: hcie
type: index
status: stable
tags: [hcie, index]
---

# HCIE · 高级协议、骨干隧道与割接排错

本路线整合原仓库 `HCIE/01–03` 主文档与 `HCIE/lessons/`（1 篇深度微课 `vpn-route-import.md` + 89 篇待归档短卡片）。已完成全部 **5/5 篇五段式深度专题**并配齐 **5 套交互式报文流**（全部命令均带逐行 1:1 `# 中文注释`）。

## 已发布文档

<!-- AUTO:INDEX:HCIE:START -->
| 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- |
| [OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维深度解析](/hcie/automation-and-nextgen) | RFC 5340, RFC 6241, RFC 7950, RFC 8639 | `netconf-telemetry` | 已发布 |
| [MPLS BGP VPN 路由引入与双层标签转发深度解析](/hcie/mpls-bgp-vpn-labels) | RFC 4364, RFC 3032, RFC 5036 | `mpls` | 已发布 |
| [SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN 深度解析](/hcie/sr-and-srv6) | RFC 8402, RFC 8754, RFC 8986 | `srv6` | 已发布 |
| [复杂网络分层排错方法论与割接工程回退闭环深度解析](/hcie/troubleshooting-and-cutover) | RFC 4443, RFC 1191, RFC 5880 | `cutover-tshoot` | 已发布 |
| [VXLAN 封装与 BGP EVPN 控制面深度解析](/hcie/vxlan-evpn-fabric) | RFC 7348, RFC 7432, RFC 8365 | `vxlan` | 已发布 |
<!-- AUTO:INDEX:HCIE:END -->

## 后续合并规划

| 规划专题路径 | 拟融合原深度内容 | 短卡片归档来源前缀 | 状态 |
| :--- | :--- | :--- | :--- |
| `docs/hcie/mpls-bgp-vpn-labels.md` | `vpn-route-import.md` + `01-MPLS-BGP-VPN综合实验.md` | `mpls*`, `ldp*`, `vpn*`, `rd-*`, `rt-*` | 已建标杆 |
| `docs/hcie/vxlan-evpn-fabric.md` | `01-高级协议与网络架构.md`（EVPN 章节） | `evpn*`（11 篇）, `vxlan*` | 已建标杆 |
| `docs/hcie/sr-and-srv6.md` | `01-高级协议与网络架构.md`（SRv6 章节） | `srv6*`（8 篇）, `sr-mpls*` | 已建标杆 |
| `docs/hcie/automation-and-nextgen.md` | `02-专项配置模板.md` | `telemetry*`, `netconf*`, `yang*`, `sd-wan*` | 已建标杆 |
| `docs/hcie/troubleshooting-and-cutover.md` | `03-故障排错与割接.md` | `cutover*`, `tshoot*`, `blackhole*` | 已建标杆 |

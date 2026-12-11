---
id: hcia-index
title: HCIA 专题总览
track: hcia
type: index
status: stable
tags: [hcia, index]
---

# HCIA · 基础接入与网络服务

本路线整合原仓库 `HCIA/01–11` 专题与 `HCIA/lessons/`（7 篇深度微课 + 41 篇待归档短卡片）。已完成 **DHCP DORA 跨网段中继** 与 **VLAN / 802.1Q / VLANIF** 2 篇标杆专题（全部命令均带逐行 1:1 `# 中文注释`），其余短卡片运行 `scripts/migrate_stubs_to_archive.py` 后将按主题汇总归档至 `archive/HCIA/lessons/`。

## 已发布文档

<!-- AUTO:INDEX:HCIA:START -->
| 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- |
| [DHCP DORA 跨网段地址获取与中继深度解析](/hcia/dhcp-dora-relay) | RFC 2131, RFC 2132, RFC 3046 | `dhcp` | 已发布 |
| [VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通深度解析](/hcia/vlan-and-vlanif) | IEEE 802.1Q | `vlan` | 已发布 |
<!-- AUTO:INDEX:HCIA:END -->

## 后续合并规划

| 规划专题路径 | 拟融合原深度微课 | 短卡片归档来源前缀 | 状态 |
| :--- | :--- | :--- | :--- |
| `docs/hcia/dhcp-dora-relay.md` | `dhcp.md`, `dhcp-relay.md`, `dhcp-snooping.md` | `dhcp*`（含 `HCIP/lessons/dhcp-snooping.md` 重复卡片） | 已建标杆 |
| `docs/hcia/vlan-and-vlanif.md` | `vlan.md`, `trunk.md`, `vlanif.md` | `vlan*`, `trunk*`, `hybrid*`, `access*` | 已建标杆 |
| `docs/hcia/stp-and-link-aggregation.md` | `stp.md` | `stp*`, `rstp*`, `mstp*`, `eth-trunk*`, `lacp*` | 待迁入 |
| `docs/hcia/tcpip-fundamentals.md` | — | `arp*`, `icmp*`, `ipv4*`, `subnet*`, `tcp*`, `udp*` | 待迁入 |
| `docs/hcia/routing-basics.md` | — | `static-route*`, `routing*`, `ospf*` | 待迁入 |
| `docs/hcia/access-security-and-services.md` | — | `acl*`, `nat*`, `aaa*`, `ssh*`, `snmp*`, `ntp*` | 待迁入 |
| `docs/hcia/ipv6-wlan-wan.md` | — | `ipv6*`, `nd-*`, `wlan*`, `capwap*`, `ppp*` | 待迁入 |

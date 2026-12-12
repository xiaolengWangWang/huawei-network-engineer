---
id: hcia-index
title: HCIA 专题总览
track: hcia
type: index
status: stable
tags: [hcia, index]
---

# HCIA · 基础接入与网络服务

本路线整合原仓库 `HCIA/01–11` 专题与 `HCIA/lessons/`（7 篇深度微课 + 41 篇待归档短卡片）。已完成全部 **7/7 篇五段式深度专题**并配齐 **7 套交互式报文流**（全部命令均带逐行 1:1 `# 中文注释`）。运行 `scripts/migrate_stubs_to_archive.py` 后，41 篇旧短卡片将按主题汇总归档至 `archive/HCIA/lessons/`。

## 已发布文档

<!-- AUTO:INDEX:HCIA:START -->
| 专题名称 | 关联 RFC | 动态海报 | 状态 |
| :--- | :--- | :--- | :--- |
| [ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维深度解析](/hcia/access-security-and-services) | RFC 3022, RFC 4251, RFC 2865 | `acl-nat` | 已发布 |
| [DHCP DORA 跨网段地址获取与中继深度解析](/hcia/dhcp-dora-relay) | RFC 2131, RFC 2132, RFC 3046 | `dhcp` | 已发布 |
| [IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道深度解析](/hcia/ipv6-wlan-wan) | RFC 8200, RFC 4861, RFC 4862, RFC 5415 | `ipv6-ndp` | 已发布 |
| [IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门深度解析](/hcia/routing-basics) | RFC 1812, RFC 4632, RFC 2328 | `routing-basics` | 已发布 |
| [STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合深度解析](/hcia/stp-and-link-aggregation) | IEEE 802.1D, IEEE 802.1w, IEEE 802.1AX | `stp-lacp` | 已发布 |
| [TCP/IP 基础转发、ARP 解析与 TCP 三次握手深度解析](/hcia/tcpip-fundamentals) | RFC 826, RFC 791, RFC 9293 | `tcpip-arp` | 已发布 |
| [VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通深度解析](/hcia/vlan-and-vlanif) | IEEE 802.1Q | `vlan` | 已发布 |
<!-- AUTO:INDEX:HCIA:END -->

## 后续合并规划

| 规划专题路径 | 拟融合原深度微课 | 短卡片归档来源前缀 | 状态 |
| :--- | :--- | :--- | :--- |
| `docs/hcia/dhcp-dora-relay.md` | `dhcp.md`, `dhcp-relay.md`, `dhcp-snooping.md` | `dhcp*`（含 `HCIP/lessons/dhcp-snooping.md` 重复卡片） | 已建标杆 |
| `docs/hcia/vlan-and-vlanif.md` | `vlan.md`, `trunk.md`, `vlanif.md` | `vlan*`, `trunk*`, `hybrid*`, `access*` | 已建标杆 |
| `docs/hcia/stp-and-link-aggregation.md` | `stp.md` | `stp*`, `rstp*`, `mstp*`, `eth-trunk*`, `lacp*` | 已建标杆 |
| `docs/hcia/tcpip-fundamentals.md` | — | `arp*`, `icmp*`, `ipv4*`, `subnet*`, `tcp*`, `udp*` | 已建标杆 |
| `docs/hcia/routing-basics.md` | — | `static-route*`, `routing*`, `ospf*` | 已建标杆 |
| `docs/hcia/access-security-and-services.md` | — | `acl*`, `nat*`, `aaa*`, `ssh*`, `snmp*`, `ntp*` | 已建标杆 |
| `docs/hcia/ipv6-wlan-wan.md` | — | `ipv6*`, `nd-*`, `wlan*`, `capwap*`, `ppp*` | 已建标杆 |

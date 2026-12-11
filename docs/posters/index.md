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

本站点内置两份**零外部依赖的完整离线 HTML 动态海报**（位于 `docs/public/posters/`），既可在本地浏览器双击独立打开或投屏录屏，也可在每篇专题文档正文中通过 `<PacketFlowPoster protocol="dhcp | vlan | ospf | bgp | mpls | vxlan" />` 按需单协议嵌入。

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

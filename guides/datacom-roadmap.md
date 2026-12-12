# 华为数通图解课

按业务场景学习可进入[项目课程与知识点地图](course-map.md)。以下目录按认证顺序排列。

每章是一组短课，每份短课文档只回答一个问题。比如「BGP 邻居与选路」是一章，「为什么邻居已建立，却收不到这条路由？」是其中一节。短课用白话讲机制，配流程图和一个小练习。已有长文、配置和综合实验可从各级学习中心继续查阅。

| 级别 | 主线 | 短课 | 学完交付 |
| --- | --- | --- | --- |
| **[HCIA](../HCIA/lessons/README.md)** | 跟着一个包，从电脑走到服务器 | 49 | 搭通小型企业网，画出业务路径，定位一个故障 |
| **[HCIP](../HCIP/lessons/README.md)** | 控制出口，验证故障切换 | 90 | 交付双核心双出口园区网，记录主路径、备用路径和恢复后的业务表现 |
| **[HCIE](../HCIE/lessons/README.md)** | 跨站点追一条路由，再追一个业务包 | 90 | 完成跨站点 VPN 验证、故障定界和回退演练，留存验收证据 |

## HCIA · 看懂一个包怎么走

网络设备与链路 → TCP/IP 与封装 → IPv4 与子网 → VRP 入门 → MAC 与 ARP → VLAN 与 VLANIF → STP/RSTP 与链路聚合 → 静态与默认路由 → 单区域 OSPF → DHCP、DNS、ACL、NAT 与 DHCP Snooping → WAN 与 WLAN → IPv6 → 设备运维与自动化入门

[打开 HCIA 短课目录](../HCIA/lessons/README.md) · [小型企业网综合实验](../HCIA/labs/01-企业网综合实操实验.md)

## HCIP · 控制路径和切换

路由从学习到转发 → 多区域 OSPF → IS-IS → BGP 邻居与选路 → 路由过滤与属性修改 → PBR → 园区高可用 → 双出口与回程 → QoS → IPv6、无线与接入安全 → 综合排障

[打开 HCIP 短课目录](../HCIP/lessons/README.md) · [组播专项](../HCIP/lessons/README.md#组播专项) · [双核心双出口综合实验](../HCIP/labs/01-双核心双出口综合实验.md)

## HCIE · 设计、取证和交付

多协议重分发 → MPLS 与 LDP → MPLS L3VPN → 数据中心 Underlay → VXLAN → EVPN → SRv6 → 复杂故障定界 → 网络设计 → 现网割接 → 巡检自动化

[打开 HCIE 短课目录](../HCIE/lessons/README.md) · [OAM 与业务测量](../HCIE/lessons/README.md#oam-与业务测量) · [MPLS BGP VPN 综合实验](../HCIE/labs/01-MPLS-BGP-VPN综合实验.md)

## 怎么读短课

1. 先读开头的问题和白话解释，确认当前要看哪个环节。
2. 顺着流程图走一遍，试着说出每一步改变了哪个状态、表项或报文字段。
3. 做课末小练习，再到综合实验把相关知识点串起来。记录设备型号、VRP 版本和实际输出，方便复现。

想把一张流程图逐步播放，可以下载[短课流程播放器](lesson-player.html)，在浏览器打开后选择本地短课 Markdown 文件，或粘贴仓库里那份短课的 GitHub 链接。遇到分支时，选一个条件继续。

[体验 OSPF 报文动画](ospf-neighbor.md) · [回到首页按现象找课](../README.md#按现象排障)

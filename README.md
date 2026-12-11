# Huawei Network Engineer

华为数通网络工程师知识库与技能包，覆盖 VRP 配置、网络故障排查、园区网设计、HCIA/HCIP/HCIE 学习实验和现网割接。

## 从零学习

[华为数通图解课 · 全套课程地图](guides/datacom-roadmap.md)

| 级别 | 学习主线 | 课程入口 |
| --- | --- | --- |
| HCIA | 跟着一个包，从电脑走到服务器 | [短课目录](HCIA/lessons/README.md) · [学习中心](HCIA/README.md) |
| HCIP | 控制出口，验证故障切换 | [短课目录](HCIP/lessons/README.md) · [学习中心](HCIP/README.md) |
| HCIE | 跨站点追一条路由，再追一个业务包 | [短课目录](HCIE/lessons/README.md) · [学习中心](HCIE/README.md) |

## 按现象排障

[打开完整故障排查索引](guides/troubleshooting-index.md)：按 HCIA / HCIP / HCIE 和现象直达判断流程。

| 看到的现象 | 从哪一课查起 |
| --- | --- |
| 同 VLAN 能通，跨 VLAN 不通 | [跨 VLAN 的包怎样过网关？](HCIA/lessons/vlanif.md) |
| 同 VLAN 跨交换机不通 | [Trunk 怎样让一个 VLAN 通过？](HCIA/lessons/trunk.md) |
| 终端拿不到地址 | [DHCP 怎么给终端分配地址？](HCIA/lessons/dhcp.md#dhcp-troubleshooting) |
| OSPF 邻接起不来 | [OSPF 邻接建立与各状态检查](guides/ospf-neighbor.md#ospf-neighbor-troubleshooting) |
| BGP 邻居已建立，却收不到这条路由 | [沿通告和策略方向找前缀](HCIP/lessons/bgp-missing-prefix.md#bgp-missing-prefix-troubleshooting) |
| 邻居起来了，业务仍不通 | [查目标路由、转发表和回程](HCIP/lessons/route-to-forwarding.md) |
| 本端接口正常，上网仍中断 | [验证双出口的故障探测和切换](HCIP/lessons/dual-egress-failover.md) |
| PE 收到 VPNv4 路由，VRF 里却没有 | [检查 VPN 路由的导入条件](HCIE/lessons/vpn-route-import.md#vpn-route-import-troubleshooting) |
| VXLAN 小包能通，大包失败 | [检查整条路径的 MTU](HCIE/lessons/vxlan-mtu.md) |
| 终端拿到错误网关，或网络里出现多个 DHCP Offer | [用 DHCP Snooping 识别可信服务器端口](HCIA/lessons/dhcp-snooping.md) |

## 找实验和命令

- [HCIA 小型企业网综合实验](HCIA/labs/01-企业网综合实操实验.md)
- [HCIP 双核心双出口综合实验](HCIP/labs/01-双核心双出口综合实验.md)
- [HCIE MPLS BGP VPN 综合实验](HCIE/labs/01-MPLS-BGP-VPN综合实验.md)
- [实验平台与设备能力矩阵](HCIE/labs/00-实验平台与设备能力矩阵.md)

- [VRP 命令速查](references/vrp-command-cheatsheet.md)
- [配置模板](references/config-templates.md)
- [Datacom 考试与面试指南](references/datacom-exam-and-interview.md)
- [网络设计与割接指南](references/network-design-and-cutover.md)

## 技能入口

- [SKILL.md](SKILL.md)：技能触发范围、工作流程、配置与排障规范、质量检查要求。

## 图表与素材

- assets/diagrams/：HCIA、HCIP、HCIE 网络拓扑和协议原理图。
- 各认证目录中的 README 提供对应图表入口和学习顺序。

## 使用原则

1. 先确认设备系列、型号、VRP 版本和实际拓扑，再生成可执行配置。
2. 协议解释按控制平面、数据平面和常见误区组织。
3. 实验内容需包含拓扑、地址规划、设备配置、验证命令和故障恢复。
4. 生产变更必须提供影响评估、验证标准和回退方案。
5. 官方考试范围与设备命令以华为当前官方文档为准。

## 原子知识库（自动生成）

<!-- AUTO-INDEX:START -->
_当前处于迁移准备阶段，尚无原子文档迁入。现有 HCIA、HCIP、HCIE 学习入口保持不变。_
<!-- AUTO-INDEX:END -->

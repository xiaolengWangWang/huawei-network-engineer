# HCIE-Datacom 学习中心

本目录面向 HCIE-Datacom 专家级学习、复杂网络设计和现网迁移演练。重点关注跨协议路由治理、MPLS VPN、VXLAN EVPN、SRv6、端到端故障定界和变更风险控制。

## 学习路线

| 顺序 | 主题 | 文档 |
| --- | --- | --- |
| 01 | 双点双向重分发、MPLS VPN、VXLAN EVPN、SRv6 | [高级协议与网络架构](01-高级协议与网络架构.md) |
| 02 | MPLS BGP VPN 端到端互联 | [MPLS VPN 综合实验](labs/01-MPLS-BGP-VPN综合实验.md) |
| 03 | Tag 防环、VXLAN EVPN 专项配置 | [专项配置模板](02-专项配置模板.md) |
| 04 | 复杂网络故障定界与现网割接 | [故障排错与割接](03-故障排错与割接.md) |

## 学习方法

- 每个案例先明确业务前缀和路由实例，再追踪控制平面学习、策略处理和下一跳递归。
- 对 MPLS VPN 逐跳核对 VPN 路由、RT、VPN 标签、LDP 外层标签和 PHP 行为。
- 对 VXLAN EVPN 分别验证 Underlay、VTEP、VNI、EVPN 路由和租户业务转发。
- 对双点重分发分别验证防环 Tag、前缀白名单和路由优选，不把防环与选路问题混为一谈。
- 现网变更必须具备基线、维护窗口、验证标准、回退触发条件和回退步骤。

## 配套拓扑

- [MPLS VPN 拓扑](../assets/diagrams/hcie-mpls-topology.png)
- [MPLS 标签栈](../assets/diagrams/hcie-mpls-labels.png)
- [VXLAN EVPN](../assets/diagrams/hcie-vxlan-evpn.png)
- [双点重分发](../assets/diagrams/hcie-redistribution.png)

设备型号、VRP 版本、许可证和镜像功能可能影响配置语法与特性支持。生产配置必须按目标平台命令参考复核。

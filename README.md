# Huawei Network Engineer

华为数通网络工程师知识库与技能包，覆盖 VRP 配置、网络故障排查、园区网设计、HCIA/HCIP/HCIE 学习实验和现网割接。

## 图解课程

- [Datacom 全套知识点与图解课程地图](guides/datacom-roadmap.md)
- [OSPF 邻接图解样课与流程海报](guides/ospf-neighbor.md)

## 认证学习目录

| 目录 | 定位 | 入口 |
| --- | --- | --- |
| HCIA/ | 数通基础、二层交换、基础路由、网络服务与入门实验 | [HCIA 学习中心](HCIA/README.md) |
| HCIP/ | 多区域路由、BGP 策略、园区高可用与双出口实验 | [HCIP 学习中心](HCIP/README.md) |
| HCIE/ | MPLS VPN、VXLAN EVPN、SRv6、复杂故障与割接 | [HCIE 学习中心](HCIE/README.md) |

## 通用工程参考

- [VRP 命令速查](references/vrp-command-cheatsheet.md)
- [配置模板](references/config-templates.md)
- [Datacom 考试与面试指南](references/datacom-exam-and-interview.md)
- [网络设计与割接指南](references/network-design-and-cutover.md)

## 技能入口

- [SKILL.md](SKILL.md)：技能触发范围、工作流程、配置与排障规范、质量检查要求。

## 图表与素材

- \`assets/diagrams/\`：HCIA、HCIP、HCIE 网络拓扑和协议原理图。
- 各认证目录中的 README 提供对应图表入口和学习顺序。

## 使用原则

1. 先确认设备系列、型号、VRP 版本和实际拓扑，再生成可执行配置。
2. 协议解释按控制平面、数据平面和常见误区组织。
3. 实验内容需包含拓扑、地址规划、设备配置、验证命令和故障恢复。
4. 生产变更必须提供影响评估、验证标准和回退方案。
5. 官方考试范围与设备命令以华为当前官方文档为准。

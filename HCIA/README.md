# HCIA-Datacom 学习中心

[按知识点打开短课目录](lessons/README.md) · [返回全套课程地图](../guides/datacom-roadmap.md)

本目录集中存放 HCIA-Datacom 从网络基础到进阶应用的知识、命令、实验和自测资料。学习顺序遵循“先理解通信原理，再掌握二层交换与三层路由，然后学习网络服务、安全、广域网、无线、运维和自动化，最后完成企业网综合实验”。

## 学习路线

| 顺序 | 学习阶段 | 文档 |
| --- | --- | --- |
| 01 | 计算机网络、TCP/IP、地址、VRP 入门 | [网络基础与 VRP 入门](01-网络基础与VRP.md) |
| 02 | IPv4 子网、VLAN、MAC、STP、Eth-Trunk | [交换技术](02-交换技术.md) |
| 03 | VLANIF、静态路由、默认路由、OSPF | [路由技术](03-路由技术.md) |
| 04 | DHCP、DNS、ACL、NAT | [网络服务与安全](04-网络服务与安全.md) |
| 05 | PPP/PPPoE、WLAN、CAPWAP、IPv6 | [广域网、无线与 IPv6](05-广域网-无线与IPv6.md) |
| 06 | AAA、SSH、SNMP、Syslog、NTP、QoS、巡检 | [网络运维与自动化](06-网络运维与自动化.md) |
| 07 | 企业网项目串联、分层自测与验收 | [综合项目与学习验收](07-综合项目与学习验收.md) |
| 08 | eNSP / EVE-NG 完整组网与逐设备配置 | [企业网综合实操实验](labs/01-企业网综合实操实验.md) |
| 09 | 原创练习题与答案解析 | [练习题库](08-练习题库与答案解析.md) |
| 10 | VRP 配置命令与模板 | [VRP 命令速查](09-VRP命令速查与配置模板.md) |
| 11 | 分层排障方法与案例 | [故障排查手册](10-分层故障排查手册.md) |
| 12 | 六周学习计划 | [学习计划](11-六周学习计划.md) |
| 13 | 分阶段上机实验 | [基础实验手册](labs/02-分阶段基础实验手册.md) |
| 14 | 官方资料和版本边界 | [参考资料与版本说明](参考资料与版本说明.md) |

## 课程目标

完成课程后，应能独立完成小型企业网地址规划、VLAN/Trunk、三层网关、静态路由、单区域 OSPF、DHCP、ACL、NAT 和基础运维，并能按分层方法定位常见故障。课程同时保留 WLAN、WAN、IPv6、SDN 和自动化入门内容。

## 逐设备配置实验

- [实验 03：基础接入与 VRP 命令](labs/03-基础接入与VRP命令.md)
- [实验 04：VLAN 与 Trunk](labs/04-VLAN与Trunk.md)
- [实验 05：VLANIF 与静态路由](labs/05-VLANIF与静态路由.md)
- [实验 06：单区域 OSPF](labs/06-单区域OSPF.md)
- [实验 07：DHCP、ACL 与 Easy-IP NAT](labs/07-DHCP-ACL-NAT.md)
- [实验 08：STP/RSTP 与 Eth-Trunk](labs/08-STP与Eth-Trunk.md)
- [实验 09：IPv6 与 WLAN 验证](labs/09-IPv6与WLAN验证.md)
- [实验 10：DHCP Snooping 与非法 DHCP Server 防护](labs/10-DHCP-Snooping.md)

## 模拟考试与实操验收

- [原创模拟考试 01（100 分/90 分钟）](exams/01-模拟考试-试卷.md)
- [模拟考试答案与解析](exams/01-模拟考试-答案解析.md)
- [企业网综合实操考核](exams/02-企业网综合实操考核.md)
- [评分规则与错题复习](exams/03-评分规则与错题复习.md)
- [题目 JSON 数据](exams/01-模拟考试-questions.json)
- [Python 自动评分工具](tools/grade_exam.py)
- [评分器单元测试](tests/test_grade_exam.py)

从仓库根目录执行评分：

~~~bash
python HCIA/tools/grade_exam.py --exam HCIA/exams/01-模拟考试-questions.json --key HCIA/exams/01-模拟考试-answer-key.json --answers answers.json
~~~

模拟卷为原创训练题，训练建议线和题型比例均非华为官方标准。客观题自动评分不能替代设备配置、验证和故障恢复实操。

## 推荐学习方法

每一阶段按以下顺序完成：

1. 阅读概念和协议工作原理。
2. 画出报文转发路径，标注 MAC、IP、端口和下一跳。
3. 在模拟器或真实实验设备上完成配置。
4. 使用 VRP `display` 命令核对状态和计数器。
5. 主动制造一个可控故障，按层次定位并恢复。
6. 保存拓扑、地址规划、配置、验证结果和排错记录。

## 配套拓扑图

- [HCIA 企业网综合拓扑](../assets/diagrams/hcia-topology.png)
- [OSPF 邻居状态图](../assets/diagrams/hcia-ospf-neighbors.png)

## 使用说明

- 设备型号、接口编号和 VRP 版本会影响命令支持情况；实验前核对镜像能力。
- 配置示例中的地址和账号仅作实验用途，不要直接用于生产网络。
- 本目录是原创学习资料，不等同于某一考试版本的完整官方考纲。当前考试范围和设备命令应以华为官方公布信息及对应设备版本为准。
- [参考资料与版本说明](参考资料与版本说明.md)记录官方入口、资料时效和设备验证边界。
- HCIP/HCIE 的后续学习方向见 [网络运维与自动化](06-网络运维与自动化.md) 中的进阶衔接部分。





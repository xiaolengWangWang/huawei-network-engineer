# 同一交换机上的广播为什么能被分开？

VLAN 给交换机内的二层转发划定范围。一个 VLAN 里的普通广播只在该 VLAN 的转发端口内传播。不同 VLAN 的终端要通信，需要经过三层转发或经明确设计的服务。

## 流程海报

```mermaid
flowchart TD
    S1["接入端口接收帧"]
    S2["根据端口规则归属 VLAN"]
    S3["在对应 VLAN 查表"]
    S4["只沿该 VLAN 可转发的端口发送"]
    S1 --> S2 --> S3 --> S4
```

## 自测

同一台交换机上的 VLAN 10 和 VLAN 20 终端接在不同端口。VLAN 10 的 ARP 广播会进入 VLAN 20 吗？

<details>
<summary>看答案</summary>

按普通 VLAN 隔离规则不会。不同 VLAN 的通信可以经各自网关路由。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/04-VLAN与Trunk.md)



<a id="vlan-troubleshooting"></a>
## 故障排查：同 VLAN 终端为什么互相访问失败？

先确认两台终端是否真的属于同一个 VLAN、同一个 IP 子网。**VLAN ID 相同不代表 IP 地址和掩码一定正确；IP 在同一网段也不代表交换机端口一定归属同一 VLAN。**

~~~mermaid
flowchart TD
    A["同 VLAN 终端互相不通"] --> B{"两端物理接口 Up？"}
    B -- "否" --> B1["查网线、光模块、速率/双工和接口错误计数"]
    B -- "是" --> C{"接入口 VLAN 是否正确？"}
    C -- "否" --> C1["核对 Access / Hybrid 端口和 PVID"]
    C -- "是" --> D{"交换机是否学到两端 MAC？"}
    D -- "否" --> D1["查终端是否发帧、VLAN 成员和端口收发计数"]
    D -- "是" --> E{"两端 IP/掩码是否属于同一子网？"}
    E -- "否" --> E1["修正地址规划或改走三层网关"]
    E -- "是" --> F["查终端防火墙、重复 IP、ARP 和单向丢包"]
~~~

### 一、先做只读检查

在接入交换机执行：

~~~text
display interface brief
display vlan
display port vlan
display mac-address
display current-configuration interface GigabitEthernet 0/0/1
~~~

- display interface brief：确认终端接入口物理和协议状态正常。
- display vlan：确认 VLAN 已创建，并查看相关端口是否在该 VLAN 中。
- display port vlan：逐端口核对链路类型、PVID 和 VLAN 成员关系。
- display mac-address：确认终端源 MAC 是否从预期端口、预期 VLAN 学到；若 MAC 出现在错误端口或频繁漂移，继续检查环路、双上联和终端迁移。

### 二、根据证据往下查

| 观察结果 | 先查什么 | 下一步 |
|---|---|---|
| 接口 Down | 物理链路、光模块、对端端口、速率/双工 | 恢复链路后再检查 VLAN |
| VLAN 不存在或端口不在 VLAN 中 | VLAN 创建、Access 默认 VLAN、Hybrid 成员 | 修正端口归属并复验 |
| 端口 VLAN 正确，但 MAC 未学习 | 终端是否发帧、端口计数、链路方向 | 在接入口抓包，确认帧是否到达交换机 |
| MAC 学到了，但 IP 不通 | IP/掩码、重复地址、终端防火墙、ARP | 对照两端 ARP 与实际源/目的地址 |
| 同 VLAN 正常，跨 VLAN 不通 | VLANIF 状态、网关地址、路由和 ACL | 转到 [VLANIF 排障](vlanif.md) |

同一 VLAN、同一 IP 子网内的两台主机，通常通过二层交换直接通信，不需要经过 VLANIF 网关。不同 VLAN 之间则需要三层转发。

### 官方参考

- [华为 Info-Finder](https://info.support.huawei.com/info-finder/)：按交换机型号和 VRP 版本检索 VLAN、端口和 MAC 表命令。

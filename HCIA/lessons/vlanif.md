# 每台电脑都能 ping 网关，为什么跨 VLAN 仍不通？

VLANIF 是交换机上对应 VLAN 的三层逻辑接口，通常作为这个 VLAN 的网关。跨 VLAN 报文先到源 VLAN 网关，再经三层转发进入目的 VLAN。目标侧必须有可用接口、ARP 和回程，也要核对 ACL 等策略。

## 流程海报

```mermaid
flowchart TD
    S1["核对终端 IP 与掩码"]
    S2["测试源 VLANIF"]
    S3["查目的网段的路由"]
    S4["查目标 VLAN 的 ARP 与策略"]
    S5["验证双向返回"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

VLAN 10 终端可访问自己的 VLANIF，但无法到 VLAN 20 终端。能说明两个 VLANIF 都正常吗？

<details>
<summary>看答案</summary>

只能证明到源网关的路径。还要检查目的 VLANIF 状态、目标终端的网关和双向策略。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/05-VLANIF与静态路由.md)



<a id="vlanif-troubleshooting"></a>
## 故障排查：能 Ping 网关，为什么跨 VLAN 仍然不通？

Ping 通本 VLAN 的网关，只能证明终端到网关这一段基本可达。跨 VLAN 通信还要经过三层转发、目的 VLAN、目的终端和回程路径。

~~~mermaid
flowchart TD
    A["源终端能 Ping 网关，但跨 VLAN 不通"] --> B{"源 IP / 掩码 / 默认网关正确？"}
    B -- "否" --> B1["修正终端地址和网关"]
    B -- "是" --> C{"源 VLANIF 状态 Up？"}
    C -- "否" --> C1["查 VLAN 是否存在、是否有活动成员端口、Trunk 是否放行"]
    C -- "是" --> D{"路由表有目的网段？"}
    D -- "否" --> D1["查 VLANIF 地址/掩码、路由实例和三层路由"]
    D -- "是" --> E{"目的 VLANIF 和目标 ARP 正常？"}
    E -- "否" --> E1["查目的 VLAN、端口、终端在线状态和 ARP"]
    E -- "是" --> F{"ACL / 安全策略是否放行？"}
    F -- "否" --> F1["核对引用位置、方向、规则顺序和命中计数"]
    F -- "是" --> G["查目标主机防火墙、默认网关和回程"]
~~~

### 一、先确认终端把包交给了谁

在源终端检查：

- IP 地址和掩码是否正确。
- 默认网关是否为源 VLANIF 地址。
- 目的地址是否被终端掩码误判为同一网段。

如果终端认为目标 IP 与自己同网段，它会直接 ARP 查询目标主机，而不是把报文交给默认网关。此时即使网关正常，跨网段流量也可能根本没有进入三层转发。

### 二、在三层交换机逐层检查

~~~text
display ip interface brief
display vlan
display port vlan
display current-configuration interface Vlanif 10
display ip routing-table
display arp
display mac-address
~~~

- display ip interface brief：确认源、目的 VLANIF 的 IP 地址和协议状态。
- display vlan / display port vlan：确认 VLAN 存在，接入端口和 Trunk 成员正确。
- display current-configuration interface Vlanif 10：确认 VLANIF 地址、掩码及相关配置。
- display ip routing-table：确认目标网段存在路由。若两个 VLANIF 都在同一台三层交换机上且接口正常，通常应自动出现直连路由，不需要额外添加静态路由。
- display arp：确认网关是否学到目标终端的 IP-MAC 映射。
- display mac-address：从二层侧确认目标 MAC 学习在哪个 VLAN、哪个接口。

把 Vlanif 10 替换成现场接口。不要只看配置文本，必须检查运行状态。

### 三、按目的网段追踪路由和 ARP

在网关上查询目标地址：

~~~text
display ip routing-table 192.168.20.10
ping -a 192.168.10.254 192.168.20.10
~~~

第一条命令检查到目标地址的路由选择；第二条以源 VLANIF 地址发起测试，帮助区分网关自身转发与终端侧问题。Ping 不通仍需结合 ARP、ACL 和抓包判断，不能仅凭 Ping 结果定根因。

| 观察结果 | 优先检查 | 说明 |
|---|---|---|
| 源 VLANIF Down | VLAN 成员端口、Trunk 放行、接口状态 | 三层网关没有正常承载该 VLAN |
| 目的网段没有路由 | VLANIF 掩码、路由实例、静态/动态路由 | 交换机不知道目标网段应从哪里转发 |
| 目的 VLANIF Up，但没有目标 ARP | 目标端口 VLAN、终端在线状态、目标主机地址 | 三层设备尚未解析到目标主机二层地址 |
| 路由和 ARP 正常，仍然不通 | ACL、流量过滤、安全策略、主机防火墙 | 检查策略的应用接口、方向和命中计数 |
| 单向可达 | 目标主机默认网关、回程路由、反向 ACL | 正向成功不代表返回路径正常 |

### 四、ACL 要看“挂在哪里”，不只看规则内容

~~~text
display acl all
display acl 3000
display traffic-filter applied-record
display current-configuration interface Vlanif 10
~~~

确认 ACL 是否应用在实际经过的接口、方向是否正确、规则顺序是否符合预期。接口流量过滤、NAT ACL 和路由策略的含义不同，不要因为 ACL 编号相同就认为动作相同。

### 五、最小修复与复验

定位后只修正一个明确问题，例如补齐目标 VLAN 的 Trunk 放行、恢复 VLANIF 地址、修正一条 ACL 引用或补齐回程路由。变更前保存配置和状态。

复验至少包括：源终端到网关、源终端到目标终端、目标终端返回源终端、实际应用端口。记录路由表、ARP、ACL 命中计数和双向测试结果。

### 官方参考

- [华为 Info-Finder](https://info.support.huawei.com/info-finder/)：按设备型号和 VRP 版本核对 VLANIF、路由、ARP 与 ACL 命令。

# 跨交换机接线后，为什么只有一个 VLAN 不通？

两台交换机共用一条 Trunk 时，802.1Q 标签用来辨认帧属于哪个 VLAN。两端必须允许承载该 VLAN，并对未打标签帧的 PVID 做一致规划。接入终端常由 Access 端口收发未打标签帧。

## 流程海报

```mermaid
flowchart TD
    S1["确认源端口的 VLAN"]
    S2["查两端 Trunk 的允许列表"]
    S3["核对 PVID 和标签处理"]
    S4["查对端 VLAN 与接入端口"]
    S5["验证同 VLAN 连通"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

VLAN 10 能通，VLAN 20 不通。优先查物理端口有没有亮，还是查 VLAN 20 的允许列表？

<details>
<summary>看答案</summary>

共享链路已有 VLAN 10 通过，优先核对 VLAN 20 在两侧的创建状态、Trunk 允许列表和接入关系。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/04-VLAN与Trunk.md)



<a id="trunk-troubleshooting"></a>
## 故障排查：VLAN 10 能通，VLAN 20 为什么不通？

先在链路两端分别检查。Trunk 不是“配置一次就自动放行所有 VLAN”；**业务 VLAN 必须存在，并且通过链路两端的允许列表。**

~~~mermaid
flowchart TD
    A["跨交换机只有部分 VLAN 不通"] --> B{"Trunk 两端物理接口 Up？"}
    B -- "否" --> B1["查接口、光模块、速率/双工和线缆"]
    B -- "是" --> C{"两端链路类型都是 Trunk？"}
    C -- "否" --> C1["核对两端端口模式和对端配置"]
    C -- "是" --> D{"目标 VLAN 在两端都存在？"}
    D -- "否" --> D1["在缺少 VLAN 的交换机创建 VLAN"]
    D -- "是" --> E{"目标 VLAN 在两端允许列表中？"}
    E -- "否" --> E1["只补齐缺失的 VLAN 放行项"]
    E -- "是" --> F{"无标签帧的 PVID 是否符合设计？"}
    F -- "否" --> F1["核对两端 PVID 与无标签流量用途"]
    F -- "是" --> G{"STP 是否允许该链路转发？"}
    G -- "否" --> G1["核对 STP 角色、状态和保护原因"]
    G -- "是" --> H["检查终端 VLAN、MAC 学习和 IP 配置"]
~~~

### 一、两端分别执行只读检查

~~~text
display interface brief
display vlan
display port vlan
display current-configuration interface GigabitEthernet 0/0/1
display stp brief
display mac-address
~~~

- display interface brief：确认互联端口 Up。
- display vlan：确认目标 VLAN 已创建。
- display port vlan：核对端口类型、PVID 和允许通过的 VLAN。
- display current-configuration interface：查看实际 Trunk 配置，不能只看配置模板。
- display stp brief：确认互联端口没有因生成树状态或保护机制而异常停止转发。
- display mac-address：确认目标 VLAN 的源 MAC 是否从预期端口学习。

### 二、重点区分三个概念

| 参数 | 解决什么问题 | 排查重点 |
|---|---|---|
| VLAN 是否存在 | 交换机是否有这个二层广播域 | 两端都要检查 |
| Trunk 允许列表 | 哪些 VLAN 可以经过这条链路 | 两端都要包含业务 VLAN |
| PVID | 收到无标签帧时归入哪个 VLAN | 仅在确实承载无标签帧时重点核对 |

华为常见交换机 Trunk 示例：

~~~text
system-view
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
~~~

这是配置示例，不是现场变更指令。执行前确认接口、现有允许列表和业务影响。**不要为了排查一个 VLAN 就覆盖掉原有允许列表**；应先读取当前配置，再按目标版本支持的方式补齐缺失 VLAN。

PVID 不要求在所有场景下机械地相同：如果链路只承载带标签的业务帧，无标签帧不参与业务，PVID 不匹配未必是故障；如果两端确实传递无标签帧，则必须按设计统一归属。

### 三、典型判断

- VLAN 10、20 都在 SW1，只有 VLAN 20 不能跨到 SW2：优先检查 SW1、SW2 的 Trunk 放行列表和 VLAN 20 成员。
- 两个 VLAN 都不通：先检查物理链路、Trunk 模式、上联端口和 STP。
- 只有无标签业务不通：检查 PVID、对端端口类型和标签处理。
- Trunk 配置正确但端口处于 Discarding：转到 [STP/RSTP 排障](stp.md#stp-troubleshooting)，不要直接关闭 STP。

### 官方参考

- [华为 Info-Finder](https://info.support.huawei.com/info-finder/)：按设备型号和 VRP 版本核对 Trunk、PVID 与 VLAN 命令。

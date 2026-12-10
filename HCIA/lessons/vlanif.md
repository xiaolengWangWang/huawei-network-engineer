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

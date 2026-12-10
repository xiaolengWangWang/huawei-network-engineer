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

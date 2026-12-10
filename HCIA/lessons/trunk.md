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

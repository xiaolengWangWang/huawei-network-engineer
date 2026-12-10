# 广播网络里为什么有的邻居停在 2-Way？

共享以太网可能同时接入多台 OSPF 路由器。DR 和 BDR 负责减少大家彼此建立完整邻接的数量。普通 DROther 会与 DR、BDR 建立完整邻接，两台 DROther 之间正常情况下保持 2-Way。

## 流程海报

```mermaid
flowchart TD
    S1["确认接口是广播类型"]
    S2["查看 DR 与 BDR 角色"]
    S3["识别双方是否为 DROther"]
    S4["核对该角色应达到的邻接状态"]
    S1 --> S2 --> S3 --> S4
```

## 自测

两台 DROther 之间 2-Way，且与 DR 都是 Full。你会把它记成邻接故障吗？

<details>
<summary>看答案</summary>

这是广播网正常的角色行为。若业务不通，继续核对相应路由和数据路径。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/06-单区域OSPF.md)

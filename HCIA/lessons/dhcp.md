# 电脑刚开机，动态地址怎么拿到？

新客户端最初通常没有可用地址，先发送 DHCP Discover。服务器给出 Offer，客户端用 Request 表明选择，服务器用 ACK 确认租约。确认后，终端可获得地址、掩码、网关和 DNS 等参数。

## 流程海报

```mermaid
flowchart TD
    S1["广播 Discover 寻找服务器"]
    S2["服务器发送 Offer"]
    S3["客户端发送 Request"]
    S4["服务器发送 ACK"]
    S5["终端安装租约"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

抓包有 Discover，没有 Offer。应该先查默认网关地址对不对吗？

<details>
<summary>看答案</summary>

先查本地 VLAN、服务器或 DHCP 中继是否收到 Discover，地址池是否有可分配地址，以及应答路径。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/07-DHCP-ACL-NAT.md)

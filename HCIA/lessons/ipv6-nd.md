# IPv6 在同一链路上怎样找到邻居？

IPv6 邻居发现使用 ICMPv6，不使用 IPv4 的 ARP。需要邻居的链路层地址时，设备通常向目标对应的请求节点组播地址发送邻居请求。接收邻居通告后，可以更新邻居缓存。

## 流程海报

```mermaid
flowchart TD
    S1["选择目标或下一跳"]
    S2["查邻居缓存"]
    S3["发 Neighbor Solicitation"]
    S4["收到 Neighbor Advertisement"]
    S5["更新缓存并转发"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

IPv6 静态路由存在，但一直没有邻居表项，应该检查什么？

<details>
<summary>看答案</summary>

检查下一跳和出接口、链路或 VLAN 以及 ND 请求和应答是否通过。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/09-IPv6与WLAN验证.md)

# 骨干只跑 IPv4，怎样承载租户的 IPv6 路由？

在支持 6VPE 的部署中，PE 用 MP-BGP VPNv6 在骨干上传递租户 IPv6 前缀，并携带业务标签。IPv4 MPLS 骨干可以提供两台 PE 间的传输 LSP，中间 P 节点依据标签转发。

例如租户网段为 2001:db8:10::/64，先在两端的 VPNv6 地址族查该前缀、RT 与业务标签，再用对端 PE 的传输地址验证 IPv4 LSP。出口 PE 从剩余标签找到相应的处理上下文，并在租户的 IPv6 路径上交付。

## 流程海报

```mermaid
flowchart TD
    N0["CE 提供租户 IPv6 前缀"]
    N1["PE 通过 VPNv6 传递前缀与标签"]
    N2["IPv4 MPLS 骨干把包送到出口 PE"]
    N3["出口按 VPN 上下文交付 IPv6"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

普通 IPv4 VPNv4 邻居正常，是否已经验证了 6VPE？

<details>
<summary>查看答案</summary>

还要确认 VPNv6 地址族、VRF 的 IPv6 路由和业务标签，以及 IPv6 业务的实际去回程。

</details>

[VPN 地址族检查](mp-bgp-vpnv4-family.md) · [返回 HCIE 短课目录](README.md)

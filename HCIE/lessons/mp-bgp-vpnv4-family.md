# 两台 PE 的 BGP 邻居已建立，为什么还不能交换 VPNv4 路由？

BGP 邻居建立说明双方建立了会话。VPNv4 路由还需要双方启用对应地址族，并有符合发布条件的本地 VPN 路由。仅交换 IPv4 单播路由时，会话也可以处于 Established。

以两台 PE 的 Loopback 建立 MP-iBGP 为例，先确认 VPNv4 地址族的邻居能力和配置，再跟踪指定 VRF 的本地前缀有没有变成可通告的 VPNv4 路由。最后在远端核对接收结果。

## 流程海报

```mermaid
flowchart TD
    N0["核对 PE 之间的 BGP 会话"]
    N1["确认共同启用 VPNv4 地址族"]
    N2["检查本地 VPN 前缀是否可发布"]
    N3["在远端 VPNv4 表查接收结果"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

邻居处于 Established，但 VPNv4 地址族没有这个邻居，应该先查标签交换吗？

<details>
<summary>查看答案</summary>

先核对双方 VPNv4 地址族配置和协商。标签转发是在 VPN 路由可用后继续检查的环节。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

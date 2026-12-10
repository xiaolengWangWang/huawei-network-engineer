# 客户路由第一次从 CE 到 PE 时，进的是哪张表？

在典型 L3VPN 里，PE 的客户侧接口属于一个 VRF，PE 与 CE 可以使用静态路由、OSPF、BGP 等方式交换可达信息。PE 从该接入口学习到的客户前缀，应进入对应的 VPN 实例，随后才可能按策略在骨干的 VPN 地址族发布。

例如 CE1 通过静态路由和 PE1 互通，PE1 需要在 CE1 所属的 VRF 中有到客户网段的路由。还要确认 CE1 能把到远端站点的业务交给 PE1，以及 CE 上的回程正确。

## 流程海报

```mermaid
flowchart TD
    N0["定位客户侧接入口"]
    N1["确认所属 VPN 实例"]
    N2["核对 PE–CE 路由条目"]
    N3["检查客户前缀是否可供 VPN 发布"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

客户前缀只在 PE 的公网路由表中出现，接下来查什么？

<details>
<summary>查看答案</summary>

确认接入口和学习路由的进程或静态路由是否都绑定正确的 VPN 实例。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

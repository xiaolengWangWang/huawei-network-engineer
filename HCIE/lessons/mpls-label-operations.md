# Push、Swap、Pop 各发生在报文的哪一跳？

Push 把标签压到栈顶，Swap 替换最上面一层标签，Pop 移除顶层。发送端常用 Push，骨干中转常用 Swap。倒数第二跳弹出时，支持并使用该机制的上一跳根据出口通告的隐式空标签执行 Pop。

在两层标签的 VPN 包里，若倒数第二跳只弹出外层，栈中的 VPN 标签还在。出口 PE 会用这层标签完成后续的业务处理。

## 流程海报

```mermaid
flowchart TD
    N0["入口 Push 外层标签"]
    N1["中转 Swap 栈顶标签"]
    N2["倒数第二跳按隐式空绑定 Pop 外层"]
    N3["出口处理剩余栈或 IP"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

若骨干最后一段抓到报文只剩一个标签，VPN 标签一定丢了吗？

<details>
<summary>查看答案</summary>

先看弹出发生的位置和剩余标签对应的表项。若是倒数第二跳弹出了外层，剩下的可以正是 VPN 标签。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

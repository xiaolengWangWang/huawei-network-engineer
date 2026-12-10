# 一个客户报文跨骨干时，两层标签分别做什么？

以仓库的 CE1、PE1、P、PE2、CE2 实验为例，PE1 先按接入口所在 VRF 查目标私网路由。它根据 VPN 路由压入业务标签，再用到 PE2 的 LSP 压入外层传输标签。

P 处理栈顶的传输标签。若最后一跳前启用倒数第二跳弹出，PE2 就直接看到业务标签，并按标签表决定对应的 VPN 转发处理，最终把包交给 CE2。回程独立查自己的路由和标签。

![PE1 压入业务和传输标签，P 弹出传输标签，PE2 按业务标签转发。](../../assets/diagrams/hcie-mpls-vpn-stack.png)

## 流程海报

```mermaid
flowchart TD
    N0["CE1 发送客户 IP 包"]
    N1["PE1 查 VRF 并压入业务与传输标签"]
    N2["P 处理外层标签"]
    N3["PE2 查业务标签"]
    N4["CE2 收到 IP 包"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
```

## 自测

P 上需要导入 CE2 的私网路由才能转发吗？

<details>
<summary>查看答案</summary>

在这个五设备实验中，P 根据传输标签转发，客户私网信息由 PE 负责。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

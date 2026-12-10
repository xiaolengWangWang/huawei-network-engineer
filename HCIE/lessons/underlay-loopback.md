# 为什么 VTEP 常使用 Loopback 地址？

VTEP 是 VXLAN 隧道的端点。用 Loopback 作端点地址，可以让设备标识和具体物理链路分开。某条上联断开时，只要其余 Underlay 路径仍能到达这条 Loopback 路由，端点就能通过替代路径通信。

核对远端 Loopback 一般要在正确的源地址下发探测，并关注双向路由。用物理口地址探测成功，只能说明那一对源和目的地址之间有可达路径。

## 流程海报

```mermaid
flowchart TD
    N0["为 VTEP 分配 Loopback"]
    N1["Underlay 发布端点前缀"]
    N2["本地学习可用下一跳"]
    N3["用端点地址做双向验证"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

使用物理上联地址 ping 通了远端，能直接判定 VTEP 之间可达吗？

<details>
<summary>查看答案</summary>

还要使用对应 VTEP 端点地址验证两边的路由和去回程。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

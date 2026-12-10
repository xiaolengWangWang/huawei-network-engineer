# EVPN 路由已到达路由反射器，为什么目标 Leaf 仍然收不到？

路由反射器 RR 负责把 iBGP 路由传给正确的邻居。遇到一条 EVPN 路由停在 RR，应先查 EVPN 地址族里真实生效的客户端关系、候选路径及发向目标邻居的通告。目标 Leaf 收到路由后能否导入业务实例，要再对照 RT 和本地策略。

例如 Leaf A 和 Leaf B 都同 RR 建立了 EVPN 会话，但两台 Leaf 都未成为 RR 的客户端。RR 从非客户端 Leaf A 学到的路由，通常不会反射给另一个非客户端 Leaf B。此时比较 RR 的选中路径与对 Leaf B 实际通告状态，可以划清问题出在反射规则还是 Leaf 接收后的导入。部署了 RT 约束或出方向策略时，也应核对其实际筛选结果。

## 流程海报

```mermaid
flowchart TD
    A["在 RR 定位一条确切的 EVPN 路由"] --> B{"RR 已向目标 Leaf 通告？"}
    B -->|"否"| C["查 EVPN 客户端关系、选路与出方向筛选"]
    B -->|"是"| D["查目标 Leaf 接收记录和 RT 导入条件"]
    C --> E["复核路由是否进入目标业务转发表"]
    D --> E
```

## 自测

RR 上有这条路由，目标 Leaf 的 EVPN 接收记录里却没有。优先查 Leaf 的 RT，还是 RR 对该 Leaf 的实际通告？

<details>
<summary>查看答案</summary>

先沿传播链检查 RR 是否真的向目标 Leaf 发了这条路由。确认已经通告并被 Leaf 接收后，再检查业务实例的导入条件。

</details>

- [Type 5 路由怎样进入三层实例](evpn-type-5.md)
- [返回 HCIE 短课目录](README.md)

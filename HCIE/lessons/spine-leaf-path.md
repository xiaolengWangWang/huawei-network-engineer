# 为什么不同 Leaf 之间通常只经过一台 Spine？

在典型两层 Clos 拓扑里，每台 Leaf 都连接各台 Spine，服务器接在 Leaf 上。两个不同 Leaf 之间的最短通路是源 Leaf、任意可用 Spine、目的 Leaf。多个 Spine 可以提供代价相同的路径。

设计时画出服务器所在 Leaf 以及每台 Spine 的链路。某台 Spine 故障后，容量会减少，仍可用的 Spine 应能承载剩余流量。需要分别检查链路、设备和故障后的容量。

## 流程海报

```mermaid
flowchart TD
    N0["主机把流量交给源 Leaf"]
    N1["源 Leaf 选一条可用 Spine 路径"]
    N2["Spine 到目的 Leaf"]
    N3["目的 Leaf 交付主机"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

一台 Leaf 掉了，其他 Leaf 间的路径一定同时消失吗？

<details>
<summary>查看答案</summary>

典型拓扑中，其他 Leaf 之间仍可借助 Spine 互通。检查故障影响是否只限于挂在故障 Leaf 上的业务及其冗余路径。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

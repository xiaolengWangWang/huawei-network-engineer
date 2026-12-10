# 主机搬到新 Leaf 后，为什么流量还可能走向旧 Leaf？

新 Leaf 学到原 MAC 后，可通过 EVPN MAC Mobility 扩展团体通告更高的移动序号，帮助其他 VTEP 采用更新的位置。旧位置释放、更新通告和远端安装之间可能存在短暂间隔。

实验中记录旧叶节点和新叶节点发出的 Type 2 路由，以及接收 VTEP 的 MAC 远端指向。若同一个 MAC 反复在两端出现，排查重复地址或误接。多归属的同一以太网段需要结合 ESI 判断。

## 流程海报

```mermaid
flowchart TD
    N0["主机从旧站点迁移"]
    N1["新 Leaf 学到同一 MAC"]
    N2["发布更新的 MAC 位置"]
    N3["远端刷新转发项"]
    N4["测量迁移后的业务"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
```

## 自测

远端仍指向旧 VTEP，应该比较哪两个方面？

<details>
<summary>查看答案</summary>

比较两端 Type 2 路由与移动序号，再对照远端是否实际更新了 MAC 转发项。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

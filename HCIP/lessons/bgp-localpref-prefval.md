# 只想改一台路由器的选路，PrefVal 和 Local_Pref 怎么选？

华为的 PrefVal 是设备本地比较用的值，不随路由通告。Local_Pref 用于本 AS 的出口偏好，通常随 iBGP 通告，正常情况下不发给普通 eBGP 邻居。

想让本 AS 多台设备优先走同一出口时，可在边界设置 Local_Pref 并在内部对照。若只调整一台设备的本地选择，可以观察 PrefVal 的效果，再去其他设备验证没有同步变化。

## 流程海报

```mermaid
flowchart TD
    A["确认调整范围是单设备还是本 AS"] --> B["选择对应属性"] --> C["对比本机及内部邻居的选路"]
```

## 自测

在 R1 调高一条路由的 PrefVal，iBGP 邻居 R2 会自动收到这个值吗？

<details>
<summary>参考答案</summary>

不会。PrefVal 留在本机。若多台设备需要共享出口偏好，按设计考虑 Local_Pref 并验证传播。

</details>

[配套资料](../01-核心路由协议与策略.md) · [HCIP 短课目录](README.md)

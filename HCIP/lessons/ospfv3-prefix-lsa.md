# OSPFv3 邻接是 Full，该去哪里找缺失的 IPv6 前缀？

OSPFv3 的邻接告诉你设备已同步所需的数据库内容。寻找区域内业务前缀时，要查看描述前缀的 LSA。Router-LSA 主要描述拓扑，区域内前缀通过 Intra-Area-Prefix-LSA 与相应拓扑条目关联。

先确认目标接口和前缀有按设计参与 OSPFv3。再从发起设备核对 LSA 是否产生，从接收设备核对目标区域的 LSDB 是否有该前缀，最后核对活跃 IPv6 路由。

## 流程海报

```mermaid
flowchart TD
    A["核对源端 IPv6 前缀和协议设置"] --> B["按正确区域找到前缀 LSA"] --> C["查看接收端的 IPv6 活跃路由"]
```

## 自测

目标区域的 Router-LSA 在，是否就能确认对端已收到业务前缀？

<details>
<summary>参考答案</summary>

还要确认相应的前缀 LSA 内容，再查前缀是否已成为活跃 IPv6 路由。

</details>

[配套资料](../01-核心路由协议与策略.md) · [HCIP 短课目录](README.md)

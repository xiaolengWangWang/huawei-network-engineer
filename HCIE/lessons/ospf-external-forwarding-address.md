# 外部 LSA 已收到，为什么 OSPF 还是没有装路由？

外部 LSA 里的 Forwarding Address 告诉接收路由器应该把流量交给谁。以普通区域里的 Type 5 LSA 为例，这个字段为 0 时，OSPF 按到发布 LSA 的 ASBR 的路径计算。字段为非零时，需要用符合条件的 OSPF 域内或区域间路径解析这个地址。

假设 LSA 通告 192.0.2.0/24，Forwarding Address 是 10.20.0.2。即使 ASBR 本身可达，只要 10.20.0.2 缺少符合条件的 OSPF 路径，这条 LSA 仍可能留在 LSDB 里，目标网段却没有形成可用的 OSPF 路由。

## 流程海报

```mermaid
flowchart TD
    N0["在 LSDB 定位目标前缀"]
    N1["读取 Forwarding Address"]
    N2["按字段检查 ASBR 或转发地址的可达性"]
    N3["查看候选路由和路由表"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

接收端的其他设备都由同一 ASBR 学到了这条路由，只有本机没学到。为什么值得对照本机的 Forwarding Address 路径？

<details>
<summary>查看答案</summary>

外部 LSA 可以正常洪泛，但路径计算是本地完成的。对比正常设备与本机的域内或区域间路由，可以验证是不是本机无法解析该地址。

</details>

[高级协议与网络架构](../01-高级协议与网络架构.md) · [返回 HCIE 短课目录](README.md)

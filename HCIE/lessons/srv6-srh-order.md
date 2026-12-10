# 为什么 SRH 里的 SID 数组和实际经过的顺序看起来相反？

在带 SRH 的常见封装示例里，外层 IPv6 目的地址是当前活动 SID。标准 SRH 的 Segment List 用逆序索引存储，Segments Left 指示尚待处理的段数。处理节点执行推进行为时递减该值，再把对应索引的 SID 复制到目的地址。

例如希望依次经过 S1、S2、S3，完整 SRH 的 Segment List 索引 2、1、0 可以分别放 S1、S2、S3。报文当前的目的地址和节点执行的行为，能说明该看哪一步。

![SRH 索引逆序保存 S1、S2、S3，IPv6 目的地址随 Segments Left 依次变为 S1、S2、S3。](../../assets/diagrams/hcie-srv6-srh-order.png)

## 流程海报

```mermaid
flowchart TD
    N0["起点把 S1 放入 IPv6 目的地址"]
    N1["S1 节点执行推进并激活 S2"]
    N2["S2 节点推进到 S3"]
    N3["S3 执行终点行为"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

抓包看到 Segment List 的索引 0 是 S3，能说流量先到了 S3 吗？

<details>
<summary>查看答案</summary>

顺序要结合外层目的地址与 Segments Left 判断。在这个示例里 S3 是最后一段。

</details>

- [SRv6 架构与转发机制](../01-高级协议与网络架构.md)
- [返回 HCIE 短课目录](README.md)

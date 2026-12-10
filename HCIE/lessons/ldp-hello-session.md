# 接口已经发现 LDP 邻居，为什么会话仍没起来？

LDP 的发现和会话分两步。以直连接口的 Basic Discovery 为例，两边先通过链路 Hello 发现对方，再使用公布的传输地址建立 TCP 会话。链路能传 Hello 说明相邻接口之间有发现路径，会话用的传输地址可能是各自的 Loopback。

如果 Hello 正常、TCP 会话却反复失败，读取两端公告的 Transport Address，使用正确的源地址核对双向 IPv4 可达性，再检查 TCP 646 和设备状态。有台设备公布 Loopback，另一端的路由表却缺这条主机路由时，优先补齐这段依赖的证据。

## 流程海报

```mermaid
flowchart TD
    N0["核对链路 Hello"]
    N1["记录两侧 Transport Address"]
    N2["验证传输地址间的双向连通"]
    N3["确认 TCP 和 LDP 会话"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

直连口地址互相能 ping，是否已经验证了属于 Loopback 的传输地址？

<details>
<summary>查看答案</summary>

还要指定会话使用的地址测试，并检查回程和 TCP 状态。

</details>

[LDP 标签绑定](ldp-label-binding.md) · [返回 HCIE 短课目录](README.md)

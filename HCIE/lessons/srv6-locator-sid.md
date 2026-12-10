# 如何从 SRv6 SID 看出位置与动作？

SRv6 SID 是一个 IPv6 地址，供 SRv6 节点识别相应的行为。Locator 对应能由网络路由到相应节点或节点组的地址前缀。报文到达处理节点后，设备根据本地 SID 表识别应该执行的功能。

排查一条业务时可以分两步。先验活动 SID 所属的 Locator 能否经 IPv6 Underlay 到达，再看处理节点是否安装相应 SID 和功能。到达节点只是第一步。

## 流程海报

```mermaid
flowchart TD
    N0["头节点选中活动 SID"]
    N1["Underlay 按 Locator 可达性转发"]
    N2["处理节点查本地 SID"]
    N3["执行对应行为"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

Locator 已经在路由表中，能确认 SID 的 End.DT4 行为已经可用吗？

<details>
<summary>查看答案</summary>

还需检查目标设备的本地 SID 表和绑定的 VPN 实例，并通过真实业务验证。

</details>

- [SRv6 架构与转发机制](../01-高级协议与网络架构.md)
- [返回 HCIE 短课目录](README.md)

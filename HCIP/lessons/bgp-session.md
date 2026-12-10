# BGP 邻居怎样从 Idle 走到 Established？

两端先建立 TCP 连接，再交换 Open 确认 AS 等会话参数，随后通过 Keepalive 维持邻居。邻居停在哪个状态，能帮你决定先查地址可达性、TCP 还是会话参数。

给两端使用 Loopback 做邻居地址时，要确认到对方 Loopback 有路由，本端发起连接时确实用了约定的源地址。跨多跳的 eBGP 还要核对跳数设置。

## 流程海报

```mermaid
flowchart TD
    A["检查双向地址可达"] --> B["建立 TCP 连接"] --> C["交换 Open 和 Keepalive"] --> D["进入 Established"]
```

## 动手验证

用 `display bgp peer` 记录实验邻居状态。对照两端邻居地址和本端源地址，说明哪一端会向谁发起连接。

[配套资料](../01-核心路由协议与策略.md) · [HCIP 短课目录](README.md)

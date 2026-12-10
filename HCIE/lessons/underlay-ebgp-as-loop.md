# Leaf 能和 Spine 建邻，为什么收不到另一台 Leaf 的环回路由？

在 eBGP Underlay 中，Leaf 和 Spine 的会话建立后，还要逐条检查收到的前缀。BGP 设备通常会拒绝 AS_PATH 中包含本地 AS 号的路由，以免路由绕一圈再回到同一个自治系统。

假设 Leaf A 和 Leaf B 都用了 AS 65010，Spine 用 AS 65000。Leaf A 发布 VTEP 环回前缀 `10.255.0.1/32`，Spine 向 Leaf B 发布时，AS_PATH 为 `65000 65010`。Leaf B 在其中看见自己的 AS 号，按默认环路检查拒绝这条前缀。可依次核对 Spine 是否已通告该前缀、通告的 AS_PATH，以及 Leaf B 的 AS 号。设计上使用每台 Leaf 独立 AS 可以避免这个冲突。若必须共享 AS，则要明确采用哪种受支持的 AS 路径处理方案，并验证环路保护。

## 流程海报

```mermaid
flowchart TD
    A["从源 Leaf 追踪 VTEP 环回前缀"] --> B["确认 Spine 对目标 Leaf 的实际通告"]
    B --> C{"AS_PATH 含目标 Leaf 的 AS 号？"}
    C -->|"是"| D["核对 AS 规划及环路检查规则"]
    C -->|"否"| E["继续核对接收策略和下一跳"]
    D --> F["复核环回路由安装和双向可达性"]
    E --> F
```

## 自测

Spine 已向 Leaf B 通告环回前缀，Leaf B 的本地 AS 为 65023，通告里的 AS_PATH 是 `65000 65023`。先查什么？

<details>
<summary>查看答案</summary>

先核对为什么路径带着 Leaf B 的本地 AS。一个常见原因是源 Leaf 也使用了 65023。对照 AS 规划和接收侧的拒绝原因，再决定如何调整设计。

</details>

- [VTEP 为什么使用 Loopback](underlay-loopback.md)
- [返回 HCIE 短课目录](README.md)

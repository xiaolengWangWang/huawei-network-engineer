# 用了 DHCPv6，还要路由器通告吗？

有状态 DHCPv6 可以分配地址，无状态 DHCPv6 可以补充 DNS 等参数。IPv6 默认路由通常根据 RA 获得。是否同时用 SLAAC 或 DHCPv6，取决于 RA 标志、地址分配设计和终端实现。

## 流程海报

```mermaid
flowchart TD
    S1["检查 RA 的前缀和标志"]
    S2["确认终端是否请求 DHCPv6"]
    S3["核对服务器提供的参数"]
    S4["单独验证默认路由来源"]
    S1 --> S2 --> S3 --> S4
```

## 自测

终端能从 DHCPv6 拿到 IPv6 地址和 DNS，但跨网段失败。哪张表仍要核对？

<details>
<summary>看答案</summary>

检查默认路由和其下一跳。再核对 RA 是否到达以及路由器生存期。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/09-IPv6与WLAN验证.md)

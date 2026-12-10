# 链路故障后，为什么 IP 路由先恢复而 MPLS 业务仍抖动？

故障后 IGP 可能已经选出新下一跳，而此时本地还没有为目标 FEC 安装可用的出标签。公网 IP 探测恢复以后，依赖这条 LSP 的业务仍可能中断。

在实验中把链路状态、IGP 下一跳、LDP 邻居、LSP 转发表和业务恢复时间放在一条时间线上。若启用 IGP 与 LDP 同步，还要根据设备能力验证收敛行为与等待条件。

## 流程海报

```mermaid
flowchart TD
    N0["链路变化"]
    N1["IGP 重算下一跳"]
    N2["检查新路径的 LDP 标签可用性"]
    N3["LSP 安装"]
    N4["VPN 业务复测"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
```

## 自测

只有公网探测时间线，能判断标签转发何时恢复吗？

<details>
<summary>查看答案</summary>

还需要 LSP 或标签转发表的证据，以及指定 VPN 实例的端到端结果。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

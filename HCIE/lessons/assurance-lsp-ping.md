# PE 地址能 ping 通，怎样确认指定的 MPLS LSP 也能走通？

普通 IP ping 可以检查到某个 IP 地址的往返。MPLS LSP Ping 从入口发送带有指定转发等价类（FEC）信息的 MPLS Echo Request，借目标标签路径到达远端，并由远端检查报文和 FEC 是否符合预期。入口把返回结果与所测的 FEC 对照。

例如，入口 PE 能通过 IP ping 到远端 PE 的 Loopback，但该 Loopback 对应的 LDP 标签绑定刚刚变化。此时选定这个 FEC 做 LSP Ping，再结合入口标签转发表、标签绑定和应答结果看问题出在哪。若只有超时而无明确应答，继续检查测试报文在去程的标签处理、远端能否处理测试以及所选应答模式的回程。

## 流程海报

```mermaid
flowchart TD
    A["确定入口、目标 FEC 和标签路径"] --> B["沿 LSP 发出 MPLS Echo Request"]
    B --> C{"收到可匹配的 Echo Reply？"}
    C -->|"收到"| D["读取返回结果并与目标 FEC 对照"]
    C -->|"超时"| E["分开查标签去程、远端处理和应答回程"]
```

## 自测

对到 PE 的传输 LSP 做 LSP Ping 已成功。验证一条客户业务还应补哪两部分记录？

<details>
<summary>参考答案</summary>

要核对 VPN 实例内的客户路由和业务标签，也要从客户侧验证真实业务的去程与回程。传输 LSP 只负责把报文送到远端 PE。

</details>

[MPLS 转发等价类](mpls-fec.md) · [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md) · [返回 HCIE 短课目录](README.md)

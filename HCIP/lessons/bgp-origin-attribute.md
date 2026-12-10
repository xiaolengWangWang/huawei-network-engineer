# BGP 里的 Origin 为 IGP，表示是从 OSPF 学来的吗？

Origin 描述路由怎样进入 BGP。IGP、EGP 和 Incomplete 是这个属性的三种值。使用 BGP 的 network 方法产生路由常标为 IGP，引入其他协议的路由常标为 Incomplete。

BGP 写着 Origin IGP 的一条路由，底层活跃前缀仍可能来自直连、静态或动态协议。要找真实的路由来源，回到发起设备核对 IP 路由表和 BGP 宣告方式。

## 流程海报

```mermaid
flowchart TD
    A["查看 BGP Origin 值"] --> B["追到前缀发起设备"] --> C["核对原始路由与引入方式"]
```

## 自测

一条直连网段用 BGP 的 network 宣告后，Origin 显示 IGP 矛盾吗？

<details>
<summary>参考答案</summary>

不矛盾。Origin 描述的是进入 BGP 的方式。底层路由来源可以是直连。

</details>

[配套资料](../01-核心路由协议与策略.md) · [HCIP 短课目录](README.md)

# 接入口 VLAN 怎样找到应进入的 VXLAN？

入口 VTEP 按接入规则把收到的以太网帧归入桥域 BD，再按该 BD 关联的二层 VNI 进行封装。VLAN ID 是接入侧识别信息，VNI 是 VXLAN 报文里的网络标识。不同站点的接入 VLAN 可以不同，只要两边映射到同一个逻辑二层网络。

例如站点 A 用 VLAN 10，站点 B 用 VLAN 20。两端都连接到代表该业务的 VNI 10100 时，应核对各自的本地 VLAN 到 BD 到 VNI 映射。还需核对远端成员和表项才能验证实际互通。

## 流程海报

```mermaid
flowchart TD
    N0["入口按端口与 VLAN 归类"]
    N1["找到本地 BD"]
    N2["使用 BD 关联的 L2 VNI 封装"]
    N3["远端按 VNI 找到自己的 BD"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

两端 VLAN ID 一样，VNI 却不同，能自动形成同一桥域吗？

<details>
<summary>查看答案</summary>

不能。需要核对两端 VNI 和实际业务的对应关系。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

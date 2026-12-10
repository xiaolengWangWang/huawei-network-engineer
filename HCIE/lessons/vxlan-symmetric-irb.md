# 源 Leaf 没有目标子网的二层 VNI，跨网段流量怎么送过去？

在对称 IRB 的常见部署中，源、目的 Leaf 各执行一次三层查找。源 Leaf 收到交给默认网关的帧后，在租户 VRF 内查目的 IP，找到远端 VTEP 和相应的三层 VNI。远端 Leaf 解封装后，用三层 VNI 找到租户 VRF，再查路由交给本地目标子网。

例如，Leaf A 只接入 VLAN 10，Leaf B 只接入 VLAN 20。两个接入网段属于同一租户 VRF。A 按已安装的 EVPN 路由把流量装入租户的三层 VNI 发给 B，B 解封装后通过本地 VLAN 20 交给目标主机。验收时对照入口 VRF 的下一跳与封装信息，再检查出口 VNI 到 VRF 的映射、本地邻居表和回程。

## 流程海报

```mermaid
flowchart TD
    A["源主机把跨网段流量交给本地网关"] --> B["源 Leaf 在租户 VRF 查目标 IP"]
    B --> C["使用远端 VTEP 和三层 VNI 封装"]
    C --> D["目的 Leaf 解封装并定位租户 VRF"]
    D --> E["目的 Leaf 查路由，经本地接入网交付"]
```

## 自测

Leaf B 收到了三层 VXLAN 报文，VNI 50100 却没有关联到正确的 VRF。应该先改入口接入 VLAN 吗？

<details>
<summary>查看答案</summary>

先核对 Leaf B 的三层 VNI 到 VRF 的对应关系，并对照 Leaf A 实际封装使用的 VNI。接入 VLAN 属于本地交付路径，在报文已经进入正确 VRF 后再核对。

</details>

- [分布式默认网关](evpn-distributed-gateway.md)
- [返回 HCIE 短课目录](README.md)

# 远端收到了 VPNv4 路由，为什么租户路由表里没有？

先在接收 PE 的 VPNv4 表检查目标前缀、RD、RT 和下一跳。再看目标 VRF 的导入 RT 是否匹配。如果源 PE 发布 65000:10，而接收 VRF 只导入 65000:20，这条路由通常不会进入那个实例。

RT 有匹配时，还要查导入过滤、路径有效性和该实例的优选结果。记录实际查的是哪个 VRF、哪个前缀，避免在公网路由表里找租户路由。

## 流程海报

```mermaid
flowchart TD
    N0["远端 PE 收到 VPNv4 前缀"]
    N1["核对携带的 RT"]
    N2["对照目标 VRF 的导入条件"]
    N3["检查下一跳与 VRF 选路"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

VPNv4 表里已经有目标前缀，最先对照哪两个字段？

<details>
<summary>查看答案</summary>

对照该路由携带的 RT 与目标 VRF 的导入 RT，再进一步查导入策略和路径状态。

</details>

- [MPLS BGP VPN 综合实验](../labs/01-MPLS-BGP-VPN综合实验.md)
- [返回 HCIE 短课目录](README.md)

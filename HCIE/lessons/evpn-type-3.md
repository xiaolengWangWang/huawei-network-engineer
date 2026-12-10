# 同一个 VNI 的广播要发给哪些 VTEP？

EVPN Type 3 也叫 IMET 路由，用来通告参与该二层业务的端点和隧道信息。在头端复制场景下，VTEP 可以根据有效通告维护 BUM 的远端复制成员。

当 VLAN 网关能互通却收不到另一个站点的广播时，先在正确的服务实例里核对 Type 3 通告，再看 VNI 对应的复制列表和目标 VTEP 可达性。

## 流程海报

```mermaid
flowchart TD
    N0["各 VTEP 宣告二层业务参与信息"]
    N1["接收并导入 Type 3 路由"]
    N2["VNI 形成远端复制列表"]
    N3["BUM 流量按列表发出"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

远端某台主机已有 Type 2 路由，是否足以证明广播复制完整？

<details>
<summary>查看答案</summary>

还应检查 Type 3 通告、设备转发表中的复制列表，以及业务实例的泛洪策略。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

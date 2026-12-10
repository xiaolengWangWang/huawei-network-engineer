# 跨三层网络时，谁包起原来的以太网帧？

源 VTEP 给内层以太网帧加上 VXLAN 头、外层 UDP 与外层 IP。外层目的地址指向远端 VTEP，Underlay 路由设备按该地址把包送过去。远端 VTEP 解封装后，再按照 VNI 和内部表项，把帧交付相应业务。

抓包时可把帧分成两组字段。内层字段描述终端间的数据，外层字段描述本次穿越的隧道。先核对外层目的 VTEP，再对照 VNI 和内层目的 MAC。

## 流程海报

```mermaid
flowchart TD
    N0["入口收到内层以太网帧"]
    N1["加上 VXLAN VNI 和外层头"]
    N2["Underlay 按外层目的地址转发"]
    N3["远端 VTEP 解封装"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

中间 Spine 转发这个封装包，主要查内层还是外层目的 IP？

<details>
<summary>查看答案</summary>

查外层目的 IP，送往对应的远端 VTEP。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

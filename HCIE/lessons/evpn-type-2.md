# 远端 VTEP 怎么知道某台主机在哪？

本地 VTEP 学到主机 MAC 后，可以用 EVPN Type 2 路由把 MAC 位置发布给其他 VTEP。路由还可以携带关联的 IP，使远端能安装相应的 MAC/IP 绑定。

例如 Host A 在 VTEP 1 的某个二层业务里上线，VTEP 2 接受 Type 2 路由后，可把目的 MAC 为 Host A 的报文封装给 VTEP 1。排查时并排核对路由的来源、相关业务标识、目的 MAC 和远端转发表。

![控制面 Type 2 由 VTEP 1 通告到 VTEP 2，发往主机 A 的数据沿相反方向转发。](../../assets/diagrams/hcie-evpn-type2-path.png)

## 流程海报

```mermaid
flowchart TD
    N0["本地 VTEP 学到主机 MAC"]
    N1["EVPN 发送 Type 2 通告"]
    N2["远端按业务策略导入"]
    N3["转发表把主机 MAC 指向本地学习端的 VTEP"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
```

## 自测

看到了一条 Type 2 路由，怎么进一步判断业务是否用到它？

<details>
<summary>查看答案</summary>

在目标业务实例里查对应 MAC 或 MAC/IP 表项，核对指向的远端 VTEP，再做指定源目的的通信验证。

</details>

- [VXLAN EVPN 对象关系与部署依赖](../02-专项配置模板.md)
- [返回 HCIE 短课目录](README.md)

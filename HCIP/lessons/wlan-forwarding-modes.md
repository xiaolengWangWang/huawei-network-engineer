# 无线终端连上了，数据是从 AP 还是从 AC 出去？

直接转发时，用户流量通常从 AP 接入本地有线网络。隧道转发时，AP 会把用户流量封装到 AC，由 AC 按设计转发。AP 与 AC 的控制通道正常，两种模式的数据路径仍不同。

拿 DHCP 请求举例。直接转发应从 AP 的业务 VLAN 向上追查，隧道转发要检查 AP 到 AC 的隧道和 AC 侧的业务出口。先确认目标 SSID 用的模式，再决定观察位置。

## 流程海报

```mermaid
flowchart TD
    A["确认 SSID 的业务转发模式"] --> B["标出第一处有线业务出口"] --> C["沿实际路径追踪 DHCP 与业务"]
```

## 自测

AP 已上线但终端拿不到地址。直接转发时，应该先在哪看业务 VLAN？

<details>
<summary>参考答案</summary>

从 AP 上联及相邻交换机开始确认目标业务 VLAN、方向和允许列表，再按拓扑追查 DHCP 路径。

</details>

[配套资料](../../HCIA/lessons/capwap.md) · [HCIP 短课目录](README.md)

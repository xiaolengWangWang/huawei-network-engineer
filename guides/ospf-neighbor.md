# 两台路由器怎样建立 OSPF 邻接？

两台路由器先用 Hello 找到对方。收到的 Hello 里如果写着自己的 Router ID，就知道对方也听到了自己。在点到点链路上，两边接着对清单，按需补齐缺少或过时的链路状态记录。同步完成后，邻接达到 Full。

[下载逐步动画页面](ospf-neighbor.html)，用浏览器打开。页面可以播放、暂停、逐步查看和重播，也可打印其中的流程海报。

## 一页流程海报

```mermaid
flowchart TD
    A["Init · 收到对方的 Hello"] --> B["2-Way · 对方也收到了我"]
    B --> C["ExStart / Exchange · 协商后交换数据库摘要"]
    C --> D{"还有记录要请求？"}
    D -->|有| E["Loading · 请求并接收所需更新"]
    D -->|无| F["Full · 邻接建立"]
    E --> F
    F --> G["查目标路由，再验证业务"]
```

| 当前状态 | 可以先查什么 |
|---|---|
| 看不到对端或长期 Init | 接口状态、双向 Hello、区域、定时器和认证 |
| 长期 2-Way | 接口网络类型以及 DR/BDR 角色。广播网中，两台 DROther 保持 2-Way 是正常行为 |
| 卡在 ExStart 或 Exchange | DBD 交换、接口 MTU 和 Router ID 是否冲突 |
| 卡在 Loading | 链路状态请求与更新是否正常，接口是否有丢包 |
| 已经 Full | 继续核对目标路由、下一跳、回程及业务连通性 |

用 VRP 的 `display ospf peer` 查看邻居状态，再用 `display ip routing-table` 核对目标路由。最后指定业务测试的源地址和目的地址，确认结果与预期一致。

## 小练习

在 [单区域 OSPF 实验](../HCIA/labs/06-单区域OSPF.md) 中选一对相邻路由器。先用 `display ospf peer` 找到对端的 Router ID 和状态，再挑一个由对端通告的网段，记下本机到该网段的下一跳，并从指定源地址测试连通性。

<details>
<summary>核对思路</summary>

预期建立邻接的设备对达到 `Full`，说明链路状态同步已完成。目标路由、下一跳和业务测试分别回答路由有没有装入、包往哪发、实际有没有到达。这三项都可以记录在验收表里。

</details>

[返回 HCIA 短课目录](../HCIA/lessons/README.md) · [回到课程地图](datacom-roadmap.md)

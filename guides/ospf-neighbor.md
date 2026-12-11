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

<a id="ospf-neighbor-troubleshooting"></a>
## 故障排查：邻接起不来，或 Full 后没有目标路由

先分清两个问题：**邻居有没有按网络类型达到预期状态？目标前缀有没有经过 LSDB、OSPF 路由表和全局路由表？** OSPF Full 只说明需要建立邻接的设备完成了数据库同步，不代表目标路由一定存在，更不代表业务报文一定能到达。

### 一、按状态和路由逐层定位

```mermaid
flowchart TD
    A["业务报告 OSPF 路由/连通异常"] --> B{"接口和 IP 链路正常？"}
    B -- "否" --> B1["检查物理状态、IP/掩码、VLAN、MTU 和 ACL"]
    B -- "是" --> C{"是否发现对端邻居？"}
    C -- "没有" --> C1["检查双向 Hello、区域、认证、定时器和网络类型"]
    C -- "有" --> D{"邻居状态是否符合网络类型？"}
    D -- "否：Init" --> D1["检查对端是否收到本端 Hello，核对双向通信"]
    D -- "否：2-Way" --> D2["广播网先核对 DR/BDR；两台 DROther 的 2-Way 可能正常"]
    D -- "否：ExStart/Exchange" --> D3["检查 MTU、DBD 协商和 Router ID 冲突"]
    D -- "否：Loading" --> D4["检查 LSR/LSU、LSDB 同步和丢包"]
    D -- "是：Full 或正常 2-Way" --> E{"LSDB 有目标所需 LSA？"}
    E -- "没有" --> E1["检查 LSA 产生设备、区域、通告范围和过滤"]
    E -- "有" --> F{"OSPF 路由表有目标前缀？"}
    F -- "没有" --> F1["检查下一跳/Forwarding Address 可达性、路由计算和策略"]
    F -- "有" --> G{"全局 IP 路由表安装该前缀？"}
    G -- "没有" --> G1["检查其他协议竞争、路由优先级和安装条件"]
    G -- "有" --> H{"FIB 和业务路径正常？"}
    H -- "否" --> H1["检查下一跳、出接口、ACL、安全策略和回程"]
    H -- "是" --> I["继续检查应用端口与业务自身状态"]
```

### 二、先确认接口和邻居状态

在两端都执行只读命令：

```text
display ip interface brief
display ospf peer brief
display ospf peer
display ospf interface
display ospf error
```

**命令解释：**

- `display ip interface brief`：确认参与 OSPF 的接口有正确 IP，物理和协议状态正常。
- `display ospf peer brief`：快速查看邻居状态。点到点链路通常应达到 Full；广播网络中，两台 DROther 之间保持 2-Way 是正常情况，不能一律判为故障。
- `display ospf peer`：查看邻居详细状态、Router ID、邻居角色和定时器等信息。
- `display ospf interface`：检查接口所属区域、网络类型、Hello/Dead 间隔、认证和 DR/BDR 相关信息。
- `display ospf error`：若设备版本支持，可辅助查看区域、定时器、MTU 或认证相关错误。无输出不代表所有参数都正确，仍需对照两端配置和报文。

### 三、根据卡住的状态查不同方向

| 观察结果 | 先核对什么 | 下一步 |
|---|---|---|
| 看不到邻居 | 接口是否启用 OSPF、双向 Hello 是否到达、区域是否一致 | 抓取两端 Hello，比较源/目的地址、区域、认证和定时器 |
| Init | 本端收到对端 Hello，但对端尚未在 Hello 邻居列表中确认本端 | 查反向报文、单向 ACL、二层丢包和接口配置 |
| 2-Way | 网络类型和 DR/BDR 角色 | 广播网两台 DROther 互为 2-Way 是正常情况；点到点链路若未到 Full，再查网络类型和邻接条件 |
| ExStart / Exchange | DBD 协商、接口 MTU、Router ID | 比较两端 MTU 和 DBD 交换；不要直接通过关闭 MTU 检查掩盖路径 MTU 问题 |
| Loading | LSR 请求、LSU 更新、LSAck 和链路丢包 | 对照 LSDB 序列号与缺失 LSA，确认更新是否到达 |
| Full | 目标 LSA、OSPF 路由、全局路由和转发 | 不要停在邻居状态，继续按下方三张表检查 |

### 四、邻居 Full，为什么 LSDB 没有目标 LSA？

在相关设备执行：

```text
display ospf lsdb
display ospf lsdb router
display ospf lsdb summary <目标前缀>
```

- `display ospf lsdb`：查看本区域及相关 LSDB 条目，先确认目标前缀对应的 LSA 类型和通告者。
- `display ospf lsdb router`：查看 Router-LSA，重点核对 Link ID、Link Type、Adv Router 和通告区域。
- `display ospf lsdb summary <目标前缀>`：针对区域间路由查看对应的 Summary LSA。若查的是其他 LSA 类型，按目标 VRP 版本命令帮助选择相应的 LSDB 查询参数。

如果目标 LSA 不存在，沿路由来源追查：源接口是否参与 OSPF、源网段是否匹配 network、源路由是否被引入、是否配置了区域边界或路由过滤。跨区域路由还要确认 ABR 和区域间 LSA 是否按设计发布；外部路由则检查 ASBR 是否产生相应外部 LSA。

### 五、LSDB 有 LSA，为什么 OSPF 路由表没有？

```text
display ospf routing
display ip routing-table protocol ospf
display ip routing-table <目标前缀> <掩码长度> verbose
```

- `display ospf routing`：查看 OSPF 计算出的路由，确认目标前缀是否进入 OSPF 路由结果。
- `display ip routing-table protocol ospf`：查看最终全局路由表中由 OSPF 提供的活动路由。
- `display ip routing-table ... verbose`：查看目标前缀的详细路由信息，核对下一跳、出接口和路由优先级。

如果 LSDB 有记录但 OSPF 路由表没有，检查 LSA 类型和区域规则、到通告路由器/ASBR 的可达性、外部 LSA 的 Forwarding Address，以及路由策略和路径有效性。若 OSPF 路由表有而全局路由表没有，继续检查其他协议是否以更优先级安装了同一前缀，不能把“OSPF 学到”与“全局选中”混为一谈。

### 六、路由表有目标前缀，业务仍不通

记录目标路由的下一跳和出接口，再检查 FIB（Forwarding Information Base，转发信息库）及实际报文路径：

```text
display ip routing-table <目标前缀> <掩码长度> verbose
display fib <目标地址>
ping -a <业务源地址> <目标地址>
```

- 第一条核对活动路由、下一跳、出接口和路由优先级。
- 第二条在设备型号/版本支持时核对转发信息库中的实际转发项；命令参数以设备帮助为准。
- 第三条用真实业务源地址验证路径。Ping 失败时结合接口计数、ACL/安全策略和两端抓包定位；Ping 成功后仍需验证应用端口。

最后从目的侧检查回程路由和回程策略。单向路由正确，不代表业务双向可达。

### 七、现场记录和恢复原则

记录设备型号、VRP 版本、接口网络类型、区域、Router ID、邻居状态、目标前缀、LSA 通告者、OSPF 路由和全局路由表输出。每次只调整已确认不一致的参数，变更前备份配置，变更后等待邻居和路由稳定，再复验去程、回程及业务。

没有现场设备输出或抓包时，本文内容只作为排查流程，结论标记为“待验证”，不能写成已在设备上复现或修复。



### 官方参考

- [华为：检查 OSPF 进程 LSDB 是否包含目标路由的 LSA](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_s/cn/content/s/46_edesk_ospf_cannot_learn/edesk_ospf_cannot_learn_edesk005.html)

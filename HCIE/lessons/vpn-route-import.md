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

<a id="vpn-route-import-troubleshooting"></a>
## 故障排查：VPNv4 已收到，但 VRF 没有目标路由

先明确你查的是**哪台 PE、哪个 VPN 实例、哪个客户前缀**。VPNv4 表和 VRF IPv4 路由表不是同一张表：PE 收到 VPNv4 路由，不代表该路由一定满足目标 VRF 的导入条件。

### 一、沿 VPNv4 到 VRF 的导入链路判断

```mermaid
flowchart TD
    A["远端 PE 已通告客户前缀"] --> B{"本端 VPNv4 表能看到目标前缀？"}
    B -- "否" --> B1["检查 MP-BGP VPNv4 邻居、地址族激活、远端发布和骨干可达"]
    B -- "是" --> C{"路由携带的 RT 与目标 VRF Import RT 匹配？"}
    C -- "否" --> C1["核对两端 Export RT 和本端 Import RT，确认租户设计"]
    C -- "是" --> D{"VRF 导入策略是否允许？"}
    D -- "否" --> D1["检查 import route-policy、前缀匹配和策略节点顺序"]
    D -- "是" --> E{"下一跳和路由有效性正常？"}
    E -- "否" --> E1["检查下一跳递归、骨干 IGP 和路由有效性"]
    E -- "是" --> F{"目标 VRF 路由表是否安装？"}
    F -- "否" --> F1["检查同前缀优选、路由优先级和 VRF 安装条件"]
    F -- "是" --> G["检查 PE-CE 发布、VPN 标签、传输 LSP 和回程"]
```

### 二、先确认 VPNv4 路由确实到达本端 PE

在接收 PE 上检查：

```text
display bgp peer
display bgp vpnv4 all routing-table
display bgp vpnv4 all routing-table peer <Peer-IP> received-routes network <目标前缀> <掩码长度>
display ip vpn-instance
display current-configuration configuration bgp
```

- `display bgp peer`：确认 PE 间 BGP 邻居状态。普通 IPv4 单播邻居 Established 不等于 VPNv4 地址族也已正常交换。
- `display bgp vpnv4 all routing-table`：在支持该命令的 VRP 路由器上查看 VPNv4 路由，按客户前缀查找并核对 RD、下一跳、路径属性及可见的扩展团体信息。
- `display bgp vpnv4 all routing-table peer ... received-routes network ...`：按指定 Peer 检查本端实际收到的 VPNv4 路由。将占位符替换为邻居地址、目标前缀和掩码长度；此命令适合判断“对端是否把该 VPN 路由发到本端”，但仍需继续核对本端导入策略和 VRF 路由表。
- `display ip vpn-instance`：查看本机 VPN 实例信息，核对实例名称、RD、IPv4 地址族和 RT 等参数。具体字段随设备系列和版本变化。
- `display current-configuration configuration bgp`：只查看 BGP 配置，核对 VPNv4 地址族、邻居激活状态和相关路由策略绑定。

若 VPNv4 表没有目标前缀，先用 Peer 级 `received-routes` 查询确认本端是否收到该路由。若未收到，检查两端 VPNv4 地址族、邻居、RR/远端 PE 发布和骨干可达；若已收到但没有进入目标 VRF，再检查本端导入策略、RT 匹配、下一跳和路由优选。

### 三、核对 RT：路由带来的 RT 是否被目标 VRF 接受？

RT（Route Target，路由目标）是 VPN 路由导入/导出的扩展团体属性。接收 PE 要把路由导入某个 VRF，路由携带的 RT 必须满足该 VRF 的 Import RT 条件。

在接收 PE 查看配置：

```text
display current-configuration
display ip vpn-instance
```

在输出中定位目标 VPN 实例的 `ip vpn-instance` 配置，并逐项记录：

- VPN 实例名称：是否为业务真正使用的 VRF。
- RD（Route Distinguisher，路由区分符）：用于区分 VPNv4 前缀；两端 RD 通常各自唯一，RD 不负责决定导入哪个 VRF。
- Export RT：本端导出 VPN 路由时附加的 RT。
- Import RT：本端允许导入到该 VRF 的 RT。
- 地址族：目标实例是否启用了 IPv4 地址族。

例如，远端路由携带 RT `65000:100`，目标 VRF 只配置导入 `65000:200`，这条路由就不会因为 VPNv4 表中可见而自动进入该 VRF。不要为了让路由出现而随意扩大 Import RT；先核对租户隔离设计和预期的站点关系。

### 四、RT 匹配了，仍然没有路由：检查导入策略和有效性

RT 匹配只是必要条件之一。继续检查：

1. **VRF 导入策略：** 是否配置了额外的 import route-policy，策略是否匹配目标前缀、掩码长度和所需属性。
2. **策略节点顺序：** 前缀是否命中预期节点；是否被更早的 deny 节点拒绝；未匹配路由的默认处理是否符合设计。
3. **路由有效性：** VPNv4 路由的下一跳能否通过骨干 IGP 递归到达；路径是否因属性或环路检查而无效。
4. **实例是否正确：** 业务接口是否绑定到预期 VPN 实例；不要在公网全局路由表里寻找租户路由。
5. **路由优选和安装：** 同一前缀是否已有其他来源或更优路径，导致目标路由没有成为 VRF 的活动路由。

### 五、确认路由是否真正进入目标 VRF

```text
display ip routing-table vpn-instance <VPN-INSTANCE>
display bgp vpnv4 vpn-instance <VPN-INSTANCE> routing-table <目标地址>
display ip vpn-instance
```

- 第一条查看指定 VPN 实例的 IPv4 路由表，确认客户前缀是否安装，以及下一跳和出接口是否符合预期。
- 第二条从指定 VPN 实例的 BGP VPNv4 路由表核对目标前缀。
- 第三条再次确认实例名称、RD、RT 和地址族，避免把相似名称的 VRF 查错。

如果该版本支持按前缀过滤，可在命令后增加目标地址和掩码长度；参数顺序请先通过设备命令帮助确认。VPNv4 表中存在而 VRF 路由表中没有时，回到 RT、导入策略、下一跳有效性和优选条件，不要直接清空 BGP 或重建 VPN 实例。

### 六、VRF 已有路由，为什么 VPN 业务仍然不通？

此时故障已经从“控制面导入”转到“路由发布或数据面转发”。按顺序检查：

- **PE-CE 方向：** 目标 VRF 是否把客户路由通告给本地 CE；CE 是否收到并安装。
- **VPN 服务标签：** VPNv4 路由是否携带可用的 VPN 标签；出口 PE 是否有对应标签转发表项。
- **传输 LSP：** 接收 PE 的 Loopback 是否通过骨干 IGP 可达，PE 间传输 LSP 是否建立。
- **接口和转发：** PE-CE 接口是否绑定正确 VPN 实例，标签转发和出接口是否符合预期。
- **回程：** 远端 CE、远端 PE 和本端 VRF 是否存在反方向路由；回程也要沿相同方法逐段核对。

在骨干设备上可结合设备能力查看 MPLS 状态：

```text
display mpls lsp
display mpls ldp session
```

这两条用于辅助确认传输 LSP 和 LDP 会话；若设备未启用 LDP、使用其他标签分发方式，或目标系列不支持相同命令，应按实际 MPLS 控制平面替换检查项。**不要因为 VRF 已有路由，就推断 VPN 标签和传输 LSP 已经可用。**

### 七、现场记录模板

| 检查点 | 应记录的证据 | 判断 |
|---|---|---|
| MP-BGP VPNv4 | 邻居、地址族状态 | 是否能交换 VPNv4 路由 |
| VPNv4 路由 | 前缀、RD、RT、下一跳、标签 | 目标路由是否到达本端 PE |
| 目标 VRF | 实例名、Import RT、导入策略 | 是否允许该路由进入实例 |
| VRF 路由表 | 前缀、活动下一跳、出接口 | 是否真正安装 |
| PE-CE | CE 收到的路由及方向 | 客户侧是否学到 |
| MPLS 转发 | VPN 标签、传输 LSP、转发项 | 数据面是否具备完整路径 |
| 双向业务 | 源/目的、去程、回程和端口 | 业务是否真正可用 |

记录设备型号、VRP 版本、VPN 实例、客户前缀和原始命令输出。RT 修改涉及租户路由泄漏风险，生产变更前必须确认导入范围、隔离边界和回退配置。没有现场输出时只记录为“待验证”。



### 官方参考

- [华为：检查 PE 是否存在到故障目的地址的 VPN 路由（含 VPNv4 接收路由检查命令）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_ne/cn/content/ne/16_edesk_ne_vpn_traffic_fails/edesk_ne_vpn_traffic_fails_edesk002.html)
- [华为：检查到远端的路由是否可用（含 VPN 实例路由表命令）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_ne/en/content/ne/12_edesk_vrp_direct_routers_cannot_ping/edesk_vrp_direct_routers_cannot_ping_edesk003.html)

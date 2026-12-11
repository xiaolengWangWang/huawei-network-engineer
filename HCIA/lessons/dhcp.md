# 电脑刚开机，动态地址怎么拿到？

新客户端最初通常没有可用地址，先发送 DHCP Discover。服务器给出 Offer，客户端用 Request 表明选择，服务器用 ACK 确认租约。确认后，终端可获得地址、掩码、网关和 DNS 等参数。

## 流程海报

```mermaid
flowchart TD
    S1["广播 Discover 寻找服务器"]
    S2["服务器发送 Offer"]
    S3["客户端发送 Request"]
    S4["服务器发送 ACK"]
    S5["终端安装租约"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

抓包有 Discover，没有 Offer。应该先查默认网关地址对不对吗？

<details>
<summary>看答案</summary>

先查本地 VLAN、服务器或 DHCP 中继是否收到 Discover，地址池是否有可分配地址，以及应答路径。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/07-DHCP-ACL-NAT.md)

<a id="dhcp-troubleshooting"></a>
## 故障排查：终端拿不到 IP 地址

先不要急着改网关。**Discover 是客户端发出的请求，Offer 是服务器给出的候选租约**。最有效的办法是在客户端接入口、三层网关/中继、DHCP 服务器入口三个位置对照同一轮报文，找到 Discover 或 Offer 第一次消失的位置。

### 一、先按报文判断故障在哪一段

下面流程把 DHCP 服务器与客户端同网段、以及通过 DHCP Relay 跨网段两种情况分开。两种模式的检查位置不同，不要把“服务器没收到广播”和“中继没有转发”混为一谈。

```mermaid
flowchart TD
    A["客户端没有获得有效租约"] --> B["在客户端接入口抓包"]
    B --> C{"客户端是否发出 Discover？"}
    C -- "否" --> C1["检查客户端 DHCP 是否启用、网卡状态和本机安全软件"]
    C -- "是" --> D{"服务器与客户端同网段？"}
    D -- "是：直连服务器" --> E{"服务器入口能看到 Discover？"}
    E -- "否" --> E1["检查接入口 VLAN、Trunk 放行、二层路径"]
    E -- "是" --> F["检查 DHCP 服务、作用域/地址池和可用地址"]
    D -- "否：经 DHCP Relay" --> G{"网关/Relay 接口收到 Discover？"}
    G -- "否" --> G1["检查客户端 VLAN、网关接口和二层转发"]
    G -- "是" --> H{"服务器入口能看到 Relay 转发的请求？"}
    H -- "否" --> H1["检查 Relay 目标服务器、三层路由和 UDP 67/68 ACL"]
    H -- "是" --> I["按 giaddr / Option 82 核对地址池选择"]
    F --> J{"服务器是否生成并发出 Offer？"}
    I --> J
    J -- "否" --> J1["检查地址池耗尽、排除地址、冲突、作用域和服务状态"]
    J -- "是" --> K{"Offer 是否回到客户端？"}
    K -- "否" --> K1["沿服务器到客户端反向检查路由、ACL、Relay 和 VLAN"]
    K -- "是" --> L{"客户端是否继续发送 Request？"}
    L -- "否" --> L1["检查多个 DHCP 服务器、Offer 参数和客户端状态"]
    L -- "是" --> M{"客户端是否收到 ACK？"}
    M -- "否" --> M1["检查 Request 到达服务器、租约确认及 ACK 返回路径"]
    M -- "是" --> N["检查地址、掩码、网关、DNS 和实际业务连通性"]
```

### 二、抓包位置与判断方法

| 抓包位置 | 应观察什么 | 结果说明 |
|---|---|---|
| 客户端接入口 | Discover、Offer、Request、ACK | 没有 Discover，先查客户端；有 Discover 但没有 Offer，继续向网关/服务器方向追 |
| DHCP Relay 所在网关接口 | 客户端 Discover 是否到达；Relay 是否向服务器转发 | 网关收不到，查 VLAN/Trunk；网关收到但服务器收不到，查 Relay 配置、路由和 ACL |
| DHCP 服务器接入侧 | Discover 或 Relay 转发请求是否到达；服务器是否发出 Offer | 请求到达但无 Offer，查服务和地址池；Offer 已发出，继续追返回路径 |
| 客户端接入口（返回方向） | Offer 是否返回、客户端是否 Request、是否收到 ACK | Offer 已到但没有 Request，查客户端选择/报文参数；Request 已发但没有 ACK，继续追服务器确认和返回路径 |

抓包时用同一客户端 MAC、事务 ID（Transaction ID）和时间范围关联四类报文。只在服务器侧看到 Offer，不能证明客户端已经收到；只看到 Discover，也不能证明服务器已收到。

### 三、服务器与客户端同网段：重点查二层路径和地址池

适用情况：DHCP Server 与客户端处于同一个二层广播域，客户端 Discover 应能通过 VLAN 直接到达服务器，不需要三层 Relay 转发。

按顺序检查：

1. **客户端是否发出 Discover。** 没有报文时，先确认网卡链路、DHCP 自动获取设置和客户端 DHCP 服务；不要先改交换机网关。
2. **服务器入口是否收到 Discover。** 客户端有 Discover、服务器没有时，核对接入口 VLAN、上联 Trunk 放行列表、端口状态及中间二层链路。
3. **服务器是否有可用地址。** 核对地址池网段、掩码、网关、排除范围、租约占用和地址冲突；不要只看地址池配置存在。
4. **服务器是否生成并发出 Offer。** 服务器收到了 Discover 但没有 Offer，检查 DHCP 服务状态、作用域匹配、地址池剩余量和服务器日志。
5. **Offer 是否回到客户端。** 服务器已经发出 Offer 而客户端抓不到时，沿二层 VLAN 路径反向检查；同时留意是否有错误 DHCP Server 抢先应答。

### 四、跨网段：重点查 DHCP Relay

适用情况：DHCP Server 不在客户端广播域。三层网关上的 Relay 负责接收客户端广播，并把请求转发给指定服务器。

按顺序检查：

1. 客户端 Discover 是否到达网关的客户端 VLAN 接口。
2. 该 VLAN 接口是否启用了 DHCP Relay，并配置了正确的服务器地址。
3. Relay 到 DHCP Server 的三层路由是否可达，沿途 ACL/安全策略是否允许 DHCP 请求和应答。
4. DHCP Server 是否收到 Relay 转发的请求。检查请求中的 `giaddr`（Gateway IP Address，中继网关地址）；如果网络使用 Option 82，也要确认服务器策略是否接受该信息。
5. 服务器是否按 `giaddr` 对应的客户端网段选择正确地址池，池内是否有可分配地址。
6. Offer 是否返回 Relay，Relay 是否再转交客户端。若服务器发出 Offer 但 Relay 收不到，检查服务器到 `giaddr` 的回程路由和中间 ACL；Relay 收到而客户端收不到，则继续检查 Relay 客户端侧接口、VLAN 和报文转交。

DHCP Relay 专题另见[DHCP 服务器在另一个网段，广播怎么过去？](dhcp-relay.md)。不要把服务器本地地址池模式的 `dhcp select interface` 当成 Relay 配置；具体 Relay 配置命令应按目标设备型号和 VRP 版本的命令参考确认。

### 五、华为设备只读检查命令

先在相关设备执行只读检查。尖括号中的内容是占位符，执行前替换成现场 VLAN、接口或地址。

**接入交换机：检查端口和 VLAN**

```text
display interface brief
display vlan
display port vlan
```

- `display interface brief`：看客户端接入口及上联接口是否 Up，是否有明显错误或异常状态。
- `display vlan`：确认客户端 VLAN 已创建，端口成员关系符合设计。
- `display port vlan`：核对客户端端口的 PVID/端口 VLAN 属性，以及上联口是否按预期承载该 VLAN。不同系列的显示字段可能不同。

**三层网关或 Relay：检查接口、配置和路由**

```text
display ip interface brief
display current-configuration interface Vlanif <VLAN-ID>
display ip routing-table
display arp all
```

- `display ip interface brief`：确认客户端 VLANIF 的 IP 地址和协议状态。
- `display current-configuration interface Vlanif <VLAN-ID>`：查看该 VLANIF 的 DHCP 相关配置，确认使用的是本地地址池还是 Relay；接口类型和命令视图按现场设备确认。
- `display ip routing-table`：确认网关存在到 DHCP Server 的可用路由，以及服务器侧存在返回客户端网段/Relay 地址的路由。
- `display arp all`：辅助确认下一跳邻接是否解析；ARP 存在不代表 DHCP UDP 报文一定通过。

**DHCP Server / Relay：检查地址池与统计**

```text
display ip pool
display dhcp server statistics
display dhcp relay statistics
display dhcp relay configuration
```

- `display ip pool`：查看地址池网段、地址使用情况和剩余地址；重点确认目标客户端网段对应的池。
- `display dhcp server statistics`：若设备角色和 VRP 版本支持，检查服务器收到请求、发送应答及丢弃计数是否增长。
- `display dhcp relay statistics`：检查 Relay 收到客户端请求、发往服务器的请求、收到服务器应答和发往客户端的应答计数；部分交换机版本还支持按 server-group 过滤。
- `display dhcp relay configuration`：在支持该命令的设备上查看已启用 Relay 的接口和服务器地址。若设备不支持该命令，进入对应接口视图用 `display this` 检查 Relay 配置；不要把“不支持该命令”误判为 Relay 故障。

**连通性辅助检查**

```text
ping -a <Relay接口地址> <DHCP服务器地址>
```

在 Relay 设备上以客户端侧/指定 Relay 接口地址为源测试服务器可达性。Ping 成功只证明对应 ICMP 路径可达，不能代替 DHCP UDP 报文抓包，也不能证明 ACL 已允许 DHCP 请求和应答。

### 六、Request 有了，为什么仍然没有 ACK？

Discover/Offer 正常后，继续核对后两步：

- **Offer 到达客户端，但没有 Request：** 检查是否有多个 DHCP Server 同时应答、客户端是否选择了其他 Offer、Offer 中的地址和关键选项是否符合客户端所在网段。
- **服务器收到 Request，但没有 ACK：** 检查请求选择的服务器标识、地址是否仍可租用、租约/冲突记录、地址池状态和服务日志。
- **服务器发出 ACK，但客户端收不到：** 沿服务器到客户端的返回方向检查路由、ACL、Relay 和 VLAN。
- **客户端收到 ACK，仍无法访问业务：** 检查实际获得的 IP、掩码、默认网关、DNS，再分别验证网关、目标地址和应用端口。不要把“拿到租约”等同于“网络业务正常”。

### 七、处理与复验

定位到具体问题后再做最小变更：例如修正一个 VLAN 放行项、补齐一个地址池、纠正一个 Relay 服务器地址或恢复一条必要路由。生产网络变更前先保存配置和关键状态，确认有回退路径。

复验时记录同一客户端的一轮完整 DORA：Discover 到达预期位置、Offer 返回客户端、Request 到达服务器、ACK 返回客户端；再核对租约中的 IP/掩码/网关/DNS，并测试实际业务。没有真实抓包和设备输出时，只能记录为“待现场验证”，不能标记为已通过。



### 官方参考

- [华为：检查 DHCP 报文是否正确收发（含 Server / Relay 统计命令）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_security/en/content/security/56_Firewall_DHCP_allocation_IP_address_error_V5R1/edesk_Firewall_DHCP_allocation_IP_address_error_edesk004.html)
- [华为：检查 DHCP 设备配置（地址池与 Relay 配置）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_security/en/content/security/56_Firewall_DHCP_allocation_IP_address_error_V5R1/edesk_Firewall_DHCP_allocation_IP_address_error_edesk003.html)

# DHCP 服务器在另一个网段，广播怎么过去？

普通三层网关不会把客户端广播原样转发到其他网段。DHCP 中继代为将请求转给指定服务器，并提供客户端所在网段的信息。服务器据此选择对应地址池，结果再由中继转交客户端。

## 流程海报

```mermaid
flowchart TD
    S1["客户端在接入 VLAN 发请求"]
    S2["VLAN 网关的中继收到广播"]
    S3["中继转给服务器"]
    S4["服务器按中继信息选地址池"]
    S5["中继转回应答"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

两个 VLAN 共用一台 DHCP 服务器，为何服务器仍要按各 VLAN 配地址池？

<details>
<summary>看答案</summary>

服务器要给不同网段分配适用的地址、掩码和默认网关。中继提供了选择哪个池的依据。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/07-DHCP-ACL-NAT.md)



<a id="dhcp-relay-troubleshooting"></a>
## 故障排查：Discover 到了网关，为什么没有 Offer？

DHCP Relay 不是把广播原样搬到另一个网段。中继收到客户端 Discover 后，会将请求转发给指定服务器，并携带客户端所在网段信息（常见为 giaddr）。服务器据此选择地址池，再把应答返回给中继。

~~~mermaid
flowchart TD
    A["客户端发出 Discover"] --> B{"接入口能看到 Discover？"}
    B -- "否" --> B1["查终端 DHCP 设置、链路和本地 VLAN"]
    B -- "是" --> C{"VLANIF / Relay 是否收到请求？"}
    C -- "否" --> C1["查 Access VLAN、Trunk 放行和网关接口状态"]
    C -- "是" --> D{"Relay 服务器地址配置正确？"}
    D -- "否" --> D1["修正 dhcp relay server-ip"]
    D -- "是" --> E{"Relay 到服务器路由和 UDP 路径可达？"}
    E -- "否" --> E1["查路由、回程路由和 ACL"]
    E -- "是" --> F{"服务器收到请求并选择正确地址池？"}
    F -- "否" --> F1["查 giaddr、地址池网段、服务状态和地址余量"]
    F -- "是" --> G{"Offer 是否返回 Relay？"}
    G -- "否" --> G1["查服务器到 Relay 地址的回程路由和策略"]
    G -- "是" --> H{"Offer 是否回到客户端？"}
    H -- "否" --> H1["查 Relay 客户端侧接口、VLAN 和应答转交"]
    H -- "是" --> I["继续检查 Request / ACK 和租约参数"]
~~~

### 一、先明确 DHCP Relay 的两段路径

1. 客户端在本 VLAN 广播 Discover。
2. 网关 VLANIF 上的 Relay 接收请求，向配置的 DHCP Server 转发。
3. Relay 提供客户端网段信息，服务器据此匹配地址池。
4. 服务器把 Offer 返回 Relay。
5. Relay 再把 Offer 转交客户端，后续 Request/ACK 完成租约。

抓包时要区分客户端侧广播报文和 Relay 到服务器侧的转发报文。两处报文的源/目的地址和转发方式可能不同，不能只凭客户端侧看到 Discover 就认定服务器已经收到。

### 二、Relay 设备只读检查

~~~text
display ip interface brief
display current-configuration interface Vlanif 20
display ip routing-table 192.168.100.10
display arp
display mac-address
display dhcp relay statistics
display dhcp relay configuration
~~~

最后两条仅在目标设备和 VRP 版本支持时执行。若设备不支持，不要把命令报错误判为 DHCP 故障；改为检查接口配置、抓包、路由和日志。

在 Relay 设备上使用中继接口地址作为源地址测试服务器：

~~~text
ping -a 192.168.20.254 192.168.100.10
~~~

Ping 成功只说明 ICMP 路径可达，不能证明 DHCP UDP 报文和 ACL 一定放行。必要时在 Relay 与服务器之间抓包确认 UDP 67/68 请求和应答。

### 三、华为 Relay 配置示例

假设客户端 VLAN 20 的网关是 192.168.20.254，DHCP Server 是 192.168.100.10：

~~~text
system-view
interface Vlanif 20
 ip address 192.168.20.254 255.255.255.0
 dhcp select relay
 dhcp relay server-ip 192.168.100.10
quit
return
~~~

配置前先确认 DHCP 全局功能、接口 VLAN 和设备型号/VRP 版本要求。服务器地址必须是 DHCP Server 的真实可达地址。

### 四、DHCP Server 侧必须匹配客户端网段

如果使用华为设备作为 DHCP Server，客户端和服务器不在同一网段时，官方示例采用全局地址池，并让服务器按中继提供的客户端网段信息选择对应池。示意：

~~~text
system-view
dhcp enable
ip pool VLAN20
 network 192.168.20.0 mask 255.255.255.0
 gateway-list 192.168.20.254
 dns-list 192.0.2.53
quit
~~~

实际部署还要按服务器设备配置地址池与服务接口。第三方 DHCP Server 则检查作用域、子网掩码、网关、DNS 和地址排除范围。

### 五、按报文在哪一段消失来判断

| 观察结果 | 可能原因 | 下一步 |
|---|---|---|
| 客户端没有 Discover | 客户端未启用 DHCP、网卡或链路问题 | 在终端侧检查 DHCP 设置并抓包 |
| 客户端有 Discover，网关没有 | VLAN、Trunk、接入口或 VLANIF 状态异常 | 查端口 VLAN、MAC 学习和网关接口 |
| Relay 收到 Discover，服务器侧看不到请求 | Relay 目标地址、路由、ACL 或 UDP 转发问题 | 在 Relay 出口和服务器入口对照抓包 |
| 服务器收到请求，但没有 Offer | 地址池网段不匹配、池耗尽、地址冲突或 DHCP 服务异常 | 检查 giaddr、地址池余量和服务器日志 |
| 服务器发出 Offer，Relay 收不到 | 服务器到 Relay 的回程路由或中间策略问题 | 检查 Relay 地址可达性、ACL 和回程抓包 |
| Relay 收到 Offer，客户端收不到 | Relay 客户端侧接口、VLAN 或应答转交异常 | 在客户端 VLAN 侧抓包并检查中继接口状态 |
| Offer 已到客户端，但没有 ACK | Request 未到服务器、租约确认失败或 ACK 返回路径异常 | 继续按同一事务 ID 追踪 Request/ACK |

抓包用同一客户端 MAC、Transaction ID 和时间范围关联 DORA。若使用 Option 82，还要确认 Relay 插入的信息与 DHCP Server 的策略相容。

### 六、不要把 Ping 当作 DHCP 验收

DHCP 依赖 UDP 交互。Relay 到 Server 的 Ping 成功只是辅助证据。最终要看到客户端 Discover、服务器 Offer、客户端 Request、服务器 ACK 完整闭环，并核对客户端最终拿到的 IP、掩码、网关和 DNS。

### 官方参考

- [华为：检查 DHCP 配置与 DHCP Relay 是否正确](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_wlan/cn/content/wlan/24_edesk_sta_ip_failure/edesk_sta_ip_failure_edesk003.html)
- [华为：STA 未获取到 IP 地址（含 Relay 配置与链路检查）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_wlan/cn/content/wlan/02_edesk_sta_assoc_fail/edesk_sta_assoc_fail_edesk012.html)

# 实验 10：DHCP Snooping 与非法 DHCP Server 防护

## 1. 实验目标

- 识别 DHCP Discover、Offer、Request、ACK 的方向。
- 区分 Trusted 与 Untrusted 端口。
- 让合法 DHCP Server 正常分配地址。
- 验证从普通接入口进入的非法 DHCP Offer 被阻断。
- 使用 DHCP Snooping 绑定表和抓包结果提供验收证据。

## 2. 拓扑

~~~text
                         合法 DHCP Server
                         192.168.10.10/24
                                |
                         GE0/0/24 Trusted
                                |
PC1 ---------------------- SW-ACC ---------------------- Rogue DHCP Server
GE0/0/1 Untrusted            VLAN 10                     GE0/0/2 Untrusted
192.168.10.0/24                                           测试用非法服务器
~~~

本实验在一台支持 DHCP Snooping 的华为交换机上完成。合法 DHCP Server 和测试用 Rogue DHCP Server 都接入 VLAN 10；只有合法服务器方向设为 Trusted。Rogue 服务器只用于隔离实验环境，不得连接生产网络。

## 3. 地址与接口规划

| 节点 | 接口 | 地址/角色 |
|---|---|---|
| PC1 | Eth0 | DHCP 自动获取，目标网段 192.168.10.0/24 |
| 合法 DHCP Server | Eth0 | 192.168.10.10/24 |
| Rogue DHCP Server | Eth0 | 使用与合法服务器不同的测试地址，开启测试 DHCP 服务 |
| SW-ACC | GE0/0/1 | VLAN 10，Untrusted，连接 PC1 |
| SW-ACC | GE0/0/2 | VLAN 10，Untrusted，连接 Rogue Server |
| SW-ACC | GE0/0/24 | VLAN 10，Trusted，连接合法 DHCP Server |

合法 DHCP Server 的地址池应只分配 192.168.10.100–192.168.10.200，网关和 DNS 使用实验环境中的可达地址。Rogue Server 使用明显不同的网关/DNS 选项，便于从抓包识别其 Offer。实验地址不得与现网冲突。

## 4. SW-ACC 配置

先确认设备型号和 VRP 版本支持 DHCP Snooping，再执行示例配置：

~~~text
system-view
sysname SW-ACC
vlan batch 10
dhcp enable
dhcp snooping enable
interface GigabitEthernet 0/0/1
 port link-type access
 port default vlan 10
 dhcp snooping enable
quit
interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 10
 dhcp snooping enable
quit
interface GigabitEthernet 0/0/24
 port link-type access
 port default vlan 10
 dhcp snooping enable
 dhcp snooping trusted
quit
return
save
~~~

注意：

- GE0/0/1、GE0/0/2 是终端/非授权服务器接入口，保持 Untrusted。
- GE0/0/24 是合法 DHCP Server 应答进入本交换机的方向，设置 Trusted。
- 某些平台要求按 VLAN、全局或接口等不同层级配置；以目标设备命令参考为准。
- 如果合法 DHCP Server 位于更远端，Trusted 应按真实应答进入方向设置在合适的上行端口，而不是机械照抄 GE0/0/24。

## 5. 抓包与验证

在 PC1 或交换机镜像口抓包，Wireshark 可使用过滤器：

~~~text
bootp
~~~

也可按 UDP 67/68 过滤。依次执行：

1. PC1 释放旧租约并重新请求地址。
2. 观察 Discover 是否发出。
3. 观察合法 DHCP Server 的 Offer 是否返回。
4. 检查 Offer 中的 Server Identifier、Router、DNS 等选项。
5. 确认 PC1 收到合法 Offer，并完成 Request/ACK。
6. 在 Rogue Server 开启服务后重复请求，观察它的 Offer 是否从 GE0/0/2 进入交换机并被 Snooping 阻断。

设备侧检查：

~~~text
display dhcp snooping
display dhcp snooping user-bind all
display current-configuration interface GigabitEthernet 0/0/24
display current-configuration interface GigabitEthernet 0/0/2
~~~

## 6. 故障注入

| 注入方式 | 预期现象 | 检查方向 |
|---|---|---|
| 把合法服务器端口错误地保持为 Untrusted | PC1 无法收到合法 Offer | 检查合法 Offer 进入交换机的端口和 Trusted 状态 |
| 把 Rogue Server 端口错误设为 Trusted | 非法 Offer 可能通过，保护边界失效 | 恢复为 Untrusted，重新抓包验证 |
| 关闭 PC1 接入口的 Snooping | 设备可能不再按预期检查该入口流量 | 对比端口配置和报文路径 |
| 合法 DHCP Server 地址池耗尽 | Discover 到达服务器但没有可用 Offer | 检查服务器地址池、租约和服务日志 |

每次只注入一个故障，记录变更前配置；实验完成后恢复正确配置。

## 7. 验收标准

| 验收项 | 通过条件 | 证据 |
|---|---|---|
| 合法服务器路径 | 合法 Offer/ACK 可以到达 PC1 | 抓包中的 DORA |
| 非法服务器阻断 | Rogue Offer 不会被转发给 PC1 | 交换机端口信任配置及抓包 |
| 绑定表 | PC1 租约与 IP、MAC、VLAN、接口对应 | display dhcp snooping user-bind all |
| 故障恢复 | 取消错误注入后，PC1 可重新获取合法租约 | 完整 DORA 与终端地址信息 |

**不要把“配置命令执行成功”当作实验通过。** 必须提供抓包和绑定表等现场证据。实验环境、设备版本不支持某项命令时，应记录限制和替代验证方式，不得标记为已实测通过。

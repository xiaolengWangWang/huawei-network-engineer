# 实验 05：VLANIF、跨 VLAN 转发与静态路由

## 1. 实验目标

- 在三层交换机上配置 VLANIF 网关。
- 验证 VLAN 10 与 VLAN 20 的跨 VLAN 通信。
- 通过两台路由器连接远端业务网段。
- 配置双向静态路由并理解回程路由的重要性。

## 2. 拓扑与连线

~~~text
PC1 -- SW-CORE VLAN10
PC2 -- SW-CORE VLAN20
             |
       VLAN100 /30
             |
            R1
             |
       10.0.12.0/30
             |
            R2 -- PC3 (192.168.30.0/24)
~~~

接口映射：

| 链路 | 本端 | 对端 |
| --- | --- | --- |
| PC1 接入 | SW-CORE GE0/0/1 | PC1 Eth0 |
| PC2 接入 | SW-CORE GE0/0/2 | PC2 Eth0 |
| 核心至 R1 | SW-CORE GE0/0/3（Access VLAN 100） | R1 GE0/0/0 |
| R1 至 R2 | R1 GE0/0/1 | R2 GE0/0/0 |
| R2 至 PC3 | R2 GE0/0/1 | PC3 Eth0 |

## 3. 地址规划

| 节点 | 接口/VLAN | 地址 | 掩码/前缀 |
| --- | --- | --- | --- |
| PC1 | VLAN 10 | 192.168.10.10 | /24 |
| PC2 | VLAN 20 | 192.168.20.10 | /24 |
| SW-CORE | VLANIF 10 | 192.168.10.254 | /24 |
| SW-CORE | VLANIF 20 | 192.168.20.254 | /24 |
| SW-CORE | VLANIF 100 | 172.16.100.2 | /30 |
| R1 | GE0/0/0 | 172.16.100.1 | /30 |
| R1 | GE0/0/1 | 10.0.12.1 | /30 |
| R2 | GE0/0/0 | 10.0.12.2 | /30 |
| R2 | GE0/0/1 | 192.168.30.254 | /24 |
| PC3 | Eth0 | 192.168.30.10 | /24 |

PC1 网关为 192.168.10.254；PC2 网关为 192.168.20.254；PC3 网关为 192.168.30.254。

## 4. SW-CORE 配置

~~~text
system-view
sysname SW-CORE
vlan batch 10 20 100
interface GigabitEthernet 0/0/1
 port link-type access
 port default vlan 10
quit
interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 20
quit
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 100
quit
interface Vlanif 10
 ip address 192.168.10.254 255.255.255.0
quit
interface Vlanif 20
 ip address 192.168.20.254 255.255.255.0
quit
interface Vlanif 100
 ip address 172.16.100.2 255.255.255.252
quit
ip route-static 192.168.30.0 255.255.255.0 172.16.100.1
return
save
~~~

## 5. R1 配置

~~~text
system-view
sysname R1
interface GigabitEthernet 0/0/0
 ip address 172.16.100.1 255.255.255.252
 undo shutdown
quit
interface GigabitEthernet 0/0/1
 ip address 10.0.12.1 255.255.255.252
 undo shutdown
quit
ip route-static 192.168.10.0 255.255.255.0 172.16.100.2
ip route-static 192.168.20.0 255.255.255.0 172.16.100.2
ip route-static 192.168.30.0 255.255.255.0 10.0.12.2
return
save
~~~

## 6. R2 配置

~~~text
system-view
sysname R2
interface GigabitEthernet 0/0/0
 ip address 10.0.12.2 255.255.255.252
 undo shutdown
quit
interface GigabitEthernet 0/0/1
 ip address 192.168.30.254 255.255.255.0
 undo shutdown
quit
ip route-static 192.168.10.0 255.255.255.0 10.0.12.1
ip route-static 192.168.20.0 255.255.255.0 10.0.12.1
return
save
~~~

## 7. 验证与预期结果

各设备执行：

~~~text
display ip interface brief
display ip routing-table
display arp
~~~

预期：

- SW-CORE 的 VLANIF 10、20、100 在对应 VLAN/链路活跃时为 Up。
- SW-CORE 路由表有 192.168.30.0/24 的静态路由，下一跳 172.16.100.1。
- R1 有到 192.168.10.0/24、192.168.20.0/24 和 192.168.30.0/24 的路由。
- R2 有到两个业务 VLAN 的静态路由。
- PC1 与 PC2 跨 VLAN Ping 成功；PC1、PC2 与 PC3 双向 Ping 成功。

## 8. 故障注入与恢复

**故障：删除 R2 到 PC1 所在网段的回程路由。**

~~~text
system-view
undo ip route-static 192.168.10.0 255.255.255.0 10.0.12.1
~~~

预期：PC1 发往 PC3 的请求可能到达 PC3，但 PC3 的回包无法正确返回 PC1；PC1 到 PC3 的 Ping 失败。

定位：在 R2 执行 display ip routing-table，确认缺少 192.168.10.0/24 路由。

恢复：

~~~text
system-view
ip route-static 192.168.10.0 255.255.255.0 10.0.12.1
return
display ip routing-table
~~~

再次执行 PC1 到 PC3 的双向 Ping。

## 9. 完成标准

能解释 VLANIF 的网关作用；能根据路由表判断下一跳；能说明为什么单向路由不等于双向通信；能独立补齐缺失的回程路由。

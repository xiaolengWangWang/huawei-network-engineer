# 实验 07：DHCP、ACL 与 Easy-IP NAT

## 1. 实验目标

- 为两个业务 VLAN 配置自动地址分配。
- 使用高级 ACL 限制指定源网段访问指定外部目标。
- 使用 Easy-IP 实现出口地址转换。
- 通过租约、ACL 命中和 NAT 会话分别验证功能。

## 2. 拓扑

本实验沿用企业网综合实验的 S3700/S5700/AR2220 风格设备：

~~~text
PC1 VLAN10 ---- SW-ACC ---- SW-CORE ---- R-EGRESS ---- R-ISP
PC2 VLAN20 ----/            DHCP/OSPF     ACL/NAT       Loopback
~~~

## 3. 接口映射与地址规划

| 链路 | 本端 | 对端 |
| --- | --- | --- |
| PC1 接入 | SW-ACC Ethernet 0/0/1 | PC1 Eth0 |
| PC2 接入 | SW-ACC Ethernet 0/0/2 | PC2 Eth0 |
| 接入上联 | SW-ACC GE0/0/1 | SW-CORE GE0/0/1 |
| 核心至出口 | SW-CORE GE0/0/2（Access VLAN 100） | R-EGRESS GE0/0/0 |
| 出口至 ISP | R-EGRESS GE0/0/1 | R-ISP GE0/0/0 |

| 节点 | 地址 |
| --- | --- |
| PC1 | DHCP，192.168.10.0/24 |
| PC2 | DHCP，192.168.20.0/24 |
| SW-CORE VLANIF 10 | 192.168.10.254/24 |
| SW-CORE VLANIF 20 | 192.168.20.254/24 |
| SW-CORE VLANIF 100 | 172.16.100.2/30 |
| R-EGRESS GE0/0/0 | 172.16.100.1/30 |
| R-EGRESS GE0/0/1 | 203.0.113.2/30 |
| R-ISP GE0/0/0 | 203.0.113.1/30 |
| R-ISP LoopBack0 | 192.0.2.8/32 |

## 4. SW-ACC 配置

~~~text
system-view
sysname SW-ACC
vlan batch 10 20
interface Ethernet 0/0/1
 port link-type access
 port default vlan 10
quit
interface Ethernet 0/0/2
 port link-type access
 port default vlan 20
quit
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
return
save
~~~

## 5. SW-CORE 配置

~~~text
system-view
sysname SW-CORE
dhcp enable
vlan batch 10 20 100
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
interface GigabitEthernet 0/0/2
 port link-type access
 port default vlan 100
quit
interface Vlanif 10
 ip address 192.168.10.254 255.255.255.0
 dhcp select interface
quit
interface Vlanif 20
 ip address 192.168.20.254 255.255.255.0
 dhcp select interface
quit
interface Vlanif 100
 ip address 172.16.100.2 255.255.255.252
quit
ospf 1 router-id 1.1.1.1
 silent-interface Vlanif 10
 silent-interface Vlanif 20
 area 0.0.0.0
  network 192.168.10.0 0.0.0.255
  network 192.168.20.0 0.0.0.255
  network 172.16.100.0 0.0.0.3
quit
return
save
~~~

## 6. R-EGRESS 配置

~~~text
system-view
sysname R-EGRESS
acl number 2000
 rule 5 permit source 192.168.10.0 0.0.0.255
 rule 10 permit source 192.168.20.0 0.0.0.255
quit
acl number 3000
 rule 5 deny ip source 192.168.20.0 0.0.0.255 destination 192.0.2.8 0.0.0.0
 rule 10 permit ip
quit
interface GigabitEthernet 0/0/0
 ip address 172.16.100.1 255.255.255.252
 undo shutdown
 traffic-filter inbound acl 3000
quit
interface GigabitEthernet 0/0/1
 ip address 203.0.113.2 255.255.255.252
 undo shutdown
 nat outbound 2000
quit
ip route-static 0.0.0.0 0.0.0.0 203.0.113.1
ospf 1 router-id 2.2.2.2
 default-route-advertise
 area 0.0.0.0
  network 172.16.100.0 0.0.0.3
quit
return
save
~~~

## 7. R-ISP 配置

~~~text
system-view
sysname R-ISP
interface GigabitEthernet 0/0/0
 ip address 203.0.113.1 255.255.255.252
 undo shutdown
quit
interface LoopBack 0
 ip address 192.0.2.8 255.255.255.255
quit
return
save
~~~

R-ISP 不配置到 192.168.10.0/24 和 192.168.20.0/24 的私网回程路由，用于验证源地址转换是否生效。

## 8. 验证与预期结果

SW-CORE：

~~~text
display ip pool
display ip interface brief
display ospf peer brief
display ip routing-table
~~~

R-EGRESS：

~~~text
display acl 3000
display traffic-filter applied-record
display nat outbound
display nat session all
display ip routing-table
~~~

预期：

1. PC1 获得 192.168.10.0/24 地址，网关为 192.168.10.254。
2. PC2 获得 192.168.20.0/24 地址，网关为 192.168.20.254。
3. SW-CORE 与 R-EGRESS 的 OSPF 邻居正常，SW-CORE 获得默认路由。
4. PC1 Ping PC2 成功，因为跨 VLAN 转发由 SW-CORE 完成，不经过 R-EGRESS 的入方向 ACL。
5. PC1 Ping 192.0.2.8 成功，R-EGRESS 的 NAT 会话显示转换后的公网源地址 203.0.113.2。
6. PC2 Ping 192.0.2.8 失败，ACL 3000 的 rule 5 命中计数增加。

## 9. 故障注入与恢复

| 故障 | 现象 | 定位 | 恢复 |
| --- | --- | --- | --- |
| SW-ACC 上联未放行 VLAN 20 | PC2 无法获取地址 | display port vlan、display vlan | 恢复 Trunk VLAN 10 20 |
| VLANIF 20 未启用 DHCP | PC2 无法获取地址 | display current-configuration interface Vlanif 20、display ip pool | 恢复 dhcp select interface |
| 删除 R-EGRESS 的 nat outbound 2000 | PC1 外网 Ping 失败，外部无私网回程 | display nat outbound、display nat session all | 恢复 nat outbound 2000 |
| ACL 规则顺序把 permit 放在 deny 前 | PC2 访问外网可能被提前放行 | display acl 3000、核对规则顺序和命中计数 | 将 deny 规则置于 permit 之前 |

示例恢复命令：

~~~text
system-view
interface GigabitEthernet 0/0/1
port trunk allow-pass vlan 10 20
quit
interface Vlanif 20
dhcp select interface
quit
interface GigabitEthernet 0/0/1
nat outbound 2000
quit
return
~~~

具体 ACL 规则编辑方式需按目标 VRP 版本核对；若顺序已被错误配置，先备份并按设备支持的 rule 编号删除/重建，再验证命中计数。

## 10. 安全边界与完成标准

本实验 ACL 的 permit ip 仅用于简化验证，不能作为生产网络安全基线。生产设计必须按源、目的、协议、端口和方向定义最小权限，并检查默认处理行为。

完成标准：DHCP 地址正确、OSPF 默认路由存在、PC1/PC2 内网互通、PC1 外网转换成功、PC2 被指定 ACL 拒绝，且能够通过命中计数和 NAT 会话提供证据。

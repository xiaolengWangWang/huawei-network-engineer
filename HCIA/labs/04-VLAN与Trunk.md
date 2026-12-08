# 实验 04：VLAN、Access 与 Trunk

## 1. 实验目标

- 创建 VLAN 10 和 VLAN 20。
- 将终端接入口划入对应 VLAN。
- 配置交换机互联 Trunk，放行指定 VLAN。
- 验证同 VLAN 跨交换机通信和不同 VLAN 二层隔离。

## 2. 拓扑与接口

使用两台二层交换机 SW1、SW2，接入口示例按 S3700 的 Ethernet 0/0/x 命名；若使用 S5700，应替换为实际 GE 接口名。

~~~text
PC1 -- SW1 Ethernet0/0/1      SW2 Ethernet0/0/1 -- PC3
PC2 -- SW1 Ethernet0/0/2      SW2 Ethernet0/0/2 -- PC4
          SW1 GE0/0/1 ===== GE0/0/1 SW2
                       Trunk
~~~

## 3. 地址与 VLAN 规划

| 终端 | 接入交换机/端口 | VLAN | IPv4 地址 | 掩码 |
| --- | --- | ---: | --- | --- |
| PC1 | SW1 E0/0/1 | 10 | 192.168.10.10 | /24 |
| PC2 | SW1 E0/0/2 | 20 | 192.168.20.10 | /24 |
| PC3 | SW2 E0/0/1 | 10 | 192.168.10.11 | /24 |
| PC4 | SW2 E0/0/2 | 20 | 192.168.20.11 | /24 |

本实验不配置 VLANIF，因此 VLAN 10 与 VLAN 20 之间不能进行三层通信。

## 4. SW1 配置

~~~text
system-view
sysname SW1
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

## 5. SW2 配置

~~~text
system-view
sysname SW2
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

## 6. 验证与预期结果

两台交换机分别执行：

~~~text
display vlan
display port vlan
display interface brief
display mac-address
~~~

终端测试：

| 测试 | 预期 |
| --- | --- |
| PC1 Ping PC3 | 成功，同 VLAN 10 |
| PC2 Ping PC4 | 成功，同 VLAN 20 |
| PC1 Ping PC2 | 失败，不同 VLAN 且没有三层网关 |
| PC3 Ping PC4 | 失败，不同 VLAN 且没有三层网关 |

跨交换机同 VLAN 通信时，Trunk 应允许对应 VLAN 标签通过。终端接入口的 PVID/默认 VLAN 应与规划一致。

## 7. 故障注入与恢复

**故障：SW2 的 Trunk 漏放行 VLAN 20。**

~~~text
system-view
interface GigabitEthernet 0/0/1
undo port trunk allow-pass vlan 20
quit
~~~

预期：PC1 与 PC3 的 VLAN 10 通信仍正常；PC2 与 PC4 的 VLAN 20 通信失败。

定位：

~~~text
display vlan
display port vlan
display interface GigabitEthernet 0/0/1
~~~

恢复：

~~~text
system-view
interface GigabitEthernet 0/0/1
port trunk allow-pass vlan 10 20
quit
return
~~~

再次验证 PC2 Ping PC4 成功。

## 8. 常见误区

- VLAN 已创建不代表 Trunk 一定允许该 VLAN。
- Trunk 两端的允许列表应一致核对。
- PVID 不是 Trunk 允许列表。
- VLAN 隔离不是 IP 层访问控制；需要跨 VLAN 通信时应增加三层网关，并单独设计 ACL。

## 9. 完成标准

两台交换机配置一致；两组同 VLAN 终端互通；不同 VLAN 终端隔离；能通过端口 VLAN 和 Trunk 允许列表定位故障。

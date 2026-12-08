# 实验 08：STP/RSTP 与 Eth-Trunk

本文件包含两个独立子实验。先完成 STP 环路保护，再完成链路聚合；不要把 STP 阻塞端口与 Eth-Trunk 成员状态混为一谈。

## 子实验 A：STP/RSTP 根桥与冗余链路

### 1. 目标与拓扑

目标：建立三交换机冗余环路，观察根桥、根端口、指定端口和冗余链路阻塞状态。

~~~text
          SW1 (计划根桥)
         /              \
      SW2 -------------- SW3
~~~

接口连线：

| 链路 | 本端 | 对端 |
| --- | --- | --- |
| SW1-SW2 | SW1 GE0/0/1 | SW2 GE0/0/1 |
| SW2-SW3 | SW2 GE0/0/2 | SW3 GE0/0/1 |
| SW3-SW1 | SW3 GE0/0/2 | SW1 GE0/0/2 |

所有互联链路承载 VLAN 10。每台交换机的 GigabitEthernet 0/0/3 可连接一台测试 PC。

| 终端 | 交换机端口 | VLAN | IPv4 地址 | 掩码 |
| --- | --- | ---: | --- | --- |
| PC1 | SW1 GE0/0/3 | 10 | 192.168.10.10 | /24 |
| PC2 | SW2 GE0/0/3 | 10 | 192.168.10.20 | /24 |
| PC3 | SW3 GE0/0/3 | 10 | 192.168.10.30 | /24 |

本实验为同一 VLAN 的二层连通测试，不需要默认网关。

### 2. 配置

SW1：

~~~text
system-view
sysname SW1
vlan batch 10
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 10
quit
stp mode rstp
stp priority 4096
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10
quit
interface GigabitEthernet 0/0/2
 port link-type trunk
 port trunk allow-pass vlan 10
quit
return
save
~~~

SW2：

~~~text
system-view
sysname SW2
vlan batch 10
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 10
quit
stp mode rstp
stp priority 8192
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10
quit
interface GigabitEthernet 0/0/2
 port link-type trunk
 port trunk allow-pass vlan 10
quit
return
save
~~~

SW3：

~~~text
system-view
sysname SW3
vlan batch 10
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 10
quit
stp mode rstp
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10
quit
interface GigabitEthernet 0/0/2
 port link-type trunk
 port trunk allow-pass vlan 10
quit
return
save
~~~

### 3. 验证与预期

~~~text
display stp brief
display stp
display vlan
display mac-address
~~~

预期：

- SW1 的桥优先级优于 SW2、SW3，成为根桥。
- 每台非根交换机选出到根桥的根端口。
- 环形拓扑中至少一条冗余路径不承担普通转发，以防止二层环路。
- 具体哪个接口处于 Alternate/Discarding，取决于接口成本、端口 ID 和设备选举结果，不应在未核对前硬编码。

### 4. 故障注入与恢复

断开 SW1-SW2 链路，观察 STP 是否重新计算路径；恢复链路后观察拓扑收敛。使用 display stp brief 对照端口角色和状态。

不要通过关闭 STP 来“修复”环路。生产接入端口可按设计配置边缘端口和 BPDU 保护，但互联链路不能误配置为边缘端口。

## 子实验 B：LACP Eth-Trunk

### 1. 目标与拓扑

两台交换机之间建立两条物理成员链路，并聚合为 Eth-Trunk 1。

~~~text
PC1 -- SW1 GE0/0/3 (VLAN10)     SW2 GE0/0/3 -- PC3
PC2 -- SW1 GE0/0/4 (VLAN20)     SW2 GE0/0/4 -- PC4
SW1 GE0/0/1 ===== GE0/0/1 SW2
SW1 GE0/0/2 ===== GE0/0/2 SW2
          Eth-Trunk 1
~~~

### 1.1 VLAN 与终端地址规划

| 终端 | 接入端口 | VLAN | IPv4 地址 | 掩码 |
| --- | --- | ---: | --- | --- |
| PC1 | SW1 GE0/0/3 | 10 | 192.168.10.10 | /24 |
| PC2 | SW1 GE0/0/4 | 20 | 192.168.20.10 | /24 |
| PC3 | SW2 GE0/0/3 | 10 | 192.168.10.11 | /24 |
| PC4 | SW2 GE0/0/4 | 20 | 192.168.20.11 | /24 |

本子实验不配置 VLANIF，因此 VLAN 10 和 VLAN 20 之间不进行三层转发。

### 2. SW1 配置

~~~text
system-view
sysname SW1
vlan batch 10 20
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 10
quit
interface GigabitEthernet 0/0/4
 port link-type access
 port default vlan 20
quit
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
interface GigabitEthernet 0/0/1
 eth-trunk 1
quit
interface GigabitEthernet 0/0/2
 eth-trunk 1
quit
return
save
~~~

### 3. SW2 配置

~~~text
system-view
sysname SW2
vlan batch 10 20
interface GigabitEthernet 0/0/3
 port link-type access
 port default vlan 10
quit
interface GigabitEthernet 0/0/4
 port link-type access
 port default vlan 20
quit
interface Eth-Trunk 1
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
interface GigabitEthernet 0/0/1
 eth-trunk 1
quit
interface GigabitEthernet 0/0/2
 eth-trunk 1
quit
return
save
~~~

两端成员端口、聚合模式、速率/双工和 VLAN 承载必须一致。若目标镜像不支持 lacp-static 或接口成员加入语法不同，先按该设备版本命令参考调整。

### 4. 验证与预期

~~~text
display eth-trunk 1
display lacp statistics
display interface brief
display vlan
~~~

预期：Eth-Trunk 1 为 Up，成员端口处于 Selected/正常参与聚合状态；实际字段名称依 VRP 版本而异。通过不同源/目的流量观察负载分担，不要求单条 TCP 流同时使用所有物理成员的总带宽。

### 5. 终端验证与预期结果

- PC1 Ping PC3 成功，验证 VLAN 10 经 Eth-Trunk 跨交换机转发。
- PC2 Ping PC4 成功，验证 VLAN 20 经 Eth-Trunk 跨交换机转发。
- PC1 Ping PC2 失败，因为两个终端位于不同 VLAN，且本实验没有配置三层网关。
- display eth-trunk 1 显示聚合逻辑接口 Up，成员状态正常。

### 6. 故障注入与恢复

断开一条成员链路，检查 Eth-Trunk 是否仍保持 Up、剩余成员是否继续转发。恢复物理链路后检查成员是否重新加入。

若成员未加入，逐项比较两端成员端口速率、双工、链路类型、VLAN、聚合模式和 LACP 状态，不要直接清空整个聚合配置。

## 完成标准

- 能从 STP 输出识别根桥、根端口、指定端口和备用路径。
- 能说明 STP 为什么需要阻塞冗余路径。
- 能从 Eth-Trunk 输出识别聚合状态和成员状态。
- 能分别注入并恢复 STP 链路故障与 Eth-Trunk 成员故障。

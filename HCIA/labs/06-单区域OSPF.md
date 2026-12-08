# 实验 06：单区域 OSPF 动态路由

## 1. 实验目标

- 使用 OSPF Area 0 替代上一实验的静态路由。
- 配置唯一 Router ID 和接口网络匹配。
- 验证邻居状态、LSDB、OSPF 路由及全局路由表。
- 区分邻接建立成功与业务端到端可达。

## 2. 拓扑与地址

沿用实验 05 的 SW-CORE、R1、R2 和 PC1/PC2/PC3 地址规划。

| 链路/网段 | 地址 |
| --- | --- |
| SW-CORE VLANIF 100 | 172.16.100.2/30 |
| R1 GE0/0/0 | 172.16.100.1/30 |
| R1 GE0/0/1 | 10.0.12.1/30 |
| R2 GE0/0/0 | 10.0.12.2/30 |
| VLAN 10 | 192.168.10.0/24 |
| VLAN 20 | 192.168.20.0/24 |
| PC3 网段 | 192.168.30.0/24 |

先完成实验 05 的接口 IP、VLANIF 和 PC 网关配置。本实验移除实验 05 中的静态路由，再启用 OSPF。

## 3. SW-CORE 配置

~~~text
system-view
undo ip route-static 192.168.30.0 255.255.255.0 172.16.100.1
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

如果目标交换机版本不支持该静默接口写法，使用对应版本支持的 OSPF silent-interface 语法；不要让面向终端的 VLANIF 意外发送邻居 Hello。

## 4. R1 配置

~~~text
system-view
undo ip route-static 192.168.10.0 255.255.255.0 172.16.100.2
undo ip route-static 192.168.20.0 255.255.255.0 172.16.100.2
undo ip route-static 192.168.30.0 255.255.255.0 10.0.12.2
ospf 1 router-id 2.2.2.2
 area 0.0.0.0
  network 172.16.100.0 0.0.0.3
  network 10.0.12.0 0.0.0.3
quit
return
save
~~~

## 5. R2 配置

~~~text
system-view
undo ip route-static 192.168.10.0 255.255.255.0 10.0.12.1
undo ip route-static 192.168.20.0 255.255.255.0 10.0.12.1
ospf 1 router-id 3.3.3.3
 area 0.0.0.0
  network 10.0.12.0 0.0.0.3
  network 192.168.30.0 0.0.0.255
quit
return
save
~~~

## 6. 验证与预期结果

~~~text
display ospf brief
display ospf peer brief
display ospf interface
display ospf lsdb
display ospf routing
display ip routing-table
~~~

预期：

- SW-CORE 与 R1 在 172.16.100.0/30 上形成 OSPF 邻居，正常点到点/以太网邻接应达到 Full。
- R1 与 R2 在 10.0.12.0/30 上形成邻居。
- SW-CORE 路由表学习到 192.168.30.0/24 的 OSPF 路由。
- R2 路由表学习到 192.168.10.0/24 和 192.168.20.0/24。
- PC1、PC2 与 PC3 双向 Ping 成功。

广播网络中两个 DROther 设备彼此保持 2-Way 可能是正常状态；不要将所有 2-Way 都判定为故障。

## 7. 故障注入与恢复

**故障 A：R1 的 Area 与 R2 不一致。**

将 R1 的互联接口匹配到 Area 1，或在 R1 对应 OSPF 配置中错误设置区域。预期 R1/R2 邻居不能正常建立。

定位：检查 display ospf peer brief、display ospf interface 和两端 OSPF 区域配置。

恢复：将两端互联接口恢复到 Area 0.0.0.0，再确认邻居 Full。

**故障 B：R2 的 network 反掩码错误。**

将 10.0.12.0 的反掩码写错，导致互联接口未被 OSPF 匹配。预期 R1/R2 邻居无法建立。

恢复：将 network 语句恢复为 10.0.12.0 0.0.0.3。

## 8. 完成标准

能够从邻居状态、接口匹配、LSDB、OSPF 路由和全局路由表逐层判断问题；能解释 Full 不代表目标业务必然可达。

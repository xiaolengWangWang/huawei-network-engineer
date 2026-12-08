# 09 VRP 命令速查与配置模板

本文件用于实验时快速查阅。命令以常见华为 VRP 设备为参考，不保证适用于所有产品系列和版本。先确认设备型号、接口命名、功能授权和软件版本，再执行配置。

## 一、基础查看命令

~~~text
display version
display device
display clock
display current-configuration
display saved-configuration
display interface brief
display interface GigabitEthernet 0/0/1
display ip interface brief
display logbuffer
ping 192.0.2.1
tracert 192.0.2.1
~~~

## 二、接口与 VLAN

~~~text
system-view
vlan batch 10 20
interface Ethernet 0/0/1
 port link-type access
 port default vlan 10
quit
interface GigabitEthernet 0/0/1
 port link-type trunk
 port trunk allow-pass vlan 10 20
quit
display vlan
display port vlan
display mac-address
~~~

## 三、三层 VLANIF

~~~text
system-view
interface Vlanif 10
 ip address 192.168.10.254 255.255.255.0
quit
display ip interface brief
display arp
~~~

## 四、静态路由

~~~text
system-view
ip route-static 192.168.20.0 255.255.255.0 10.0.12.2
ip route-static 0.0.0.0 0.0.0.0 10.0.12.2
display ip routing-table
display ip routing-table 192.168.20.10
~~~

## 五、单区域 OSPF

~~~text
system-view
ospf 1 router-id 1.1.1.1
 area 0.0.0.0
  network 10.0.12.0 0.0.0.3
  network 192.168.10.0 0.0.0.255
quit
display ospf peer brief
display ospf interface
display ospf lsdb
display ospf routing
~~~

## 六、DHCP 全局地址池示例

~~~text
system-view
dhcp enable
ip pool OFFICE
 network 192.168.10.0 mask 255.255.255.0
 gateway-list 192.168.10.254
 dns-list 192.0.2.53
quit
interface Vlanif 10
 dhcp select global
quit
display ip pool
~~~

若设备使用接口地址池或 DHCP Relay，需按该设备系列和版本使用相应配置，不要混用不同模式的命令。

## 七、ACL 与接口过滤

~~~text
system-view
acl number 3000
 rule 5 deny ip source 192.168.20.0 0.0.0.255 destination 192.0.2.8 0.0.0.0
 rule 10 permit ip
quit
interface GigabitEthernet 0/0/0
 traffic-filter inbound acl 3000
quit
display acl 3000
display traffic-filter applied-record
~~~

修改前确认 ACL 被哪个功能引用、应用在哪个接口和方向。规则顺序和未命中时的默认行为必须核对。

## 八、Easy-IP NAT 示例

~~~text
system-view
acl number 2000
 rule 5 permit source 192.168.10.0 0.0.0.255
quit
interface GigabitEthernet 0/0/1
 nat outbound 2000
quit
display nat outbound
display nat session all
~~~

NAT ACL 与安全过滤 ACL 的语义不同。不要因为 NAT ACL 允许转换就认为业务访问已经获得安全授权。

## 九、STP 与 Eth-Trunk 检查

~~~text
display stp brief
display stp
display eth-trunk
display lacp statistics
display mac-address
~~~

## 十、IPv6 检查

~~~text
display ipv6 interface brief
display ipv6 neighbors
display ipv6 routing-table
ping ipv6 2001:db8::1
~~~

命令参数形式可能随版本变化，先通过命令行帮助确认。

## 十一、配置保存与变更基线

~~~text
display current-configuration
display saved-configuration
save
~~~

建议将配置备份到受控位置，并在文件名中标注设备名、日期、变更单号和版本。备份文件应脱敏，不能把账号密码、密钥或 SNMP Community 上传到公开仓库。

## 十二、配置模板使用规则

1. 先确认设备型号、VRP 版本和接口清单。
2. 将示例地址、接口和 VLAN 替换成实际规划。
3. 检查命令是否受当前平台支持。
4. 先在实验环境执行并验证。
5. 生产变更必须有维护窗口、带外管理、变更审批和回退方案。

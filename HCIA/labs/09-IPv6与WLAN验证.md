# 实验 09：IPv6 静态路由与 WLAN 接入验证

本实验分为 IPv6 可执行路由实验和 WLAN 业务流程验证。IPv6 示例使用常见 AR 路由器风格 CLI；WLAN 具体配置依赖 AC/AP 型号、VRP 版本、转发模式和认证方式，因此不提供未经型号确认的通用配置脚本。

## 子实验 A：IPv6 地址与静态路由

### 1. 拓扑

~~~text
PC-A ---- R1 GE0/0/1
          R1 GE0/0/0 ===== R2 GE0/0/0
                            R2 GE0/0/1 ---- PC-B
~~~

### 2. IPv6 地址规划

| 链路 | 本端 | 对端 |
| --- | --- | --- |
| PC-A 接入 | R1 GE0/0/1 | PC-A Eth0 |
| 路由器互联 | R1 GE0/0/0 | R2 GE0/0/0 |
| PC-B 接入 | R2 GE0/0/1 | PC-B Eth0 |

| 节点 | 接口 | IPv6 地址/前缀 |
| --- | --- | --- |
| PC-A | Eth0 | 2001:db8:10::10/64 |
| R1 | GE0/0/1 | 2001:db8:10::1/64 |
| R1 | GE0/0/0 | 2001:db8:12::1/64 |
| R2 | GE0/0/0 | 2001:db8:12::2/64 |
| R2 | GE0/0/1 | 2001:db8:20::1/64 |
| PC-B | Eth0 | 2001:db8:20::10/64 |

PC-A 默认路由指向 R1 的 2001:db8:10::1；PC-B 默认路由指向 R2 的 2001:db8:20::1。若终端操作系统要求使用链路本地地址作为默认路由器，请先从路由器接口查看实际 FE80::/10 地址，再按终端平台配置。

### 3. R1 配置

~~~text
system-view
sysname R1
ipv6
interface GigabitEthernet 0/0/0
 ipv6 enable
 ipv6 address 2001:db8:12::1 64
 undo shutdown
quit
interface GigabitEthernet 0/0/1
 ipv6 enable
 ipv6 address 2001:db8:10::1 64
 undo shutdown
quit
ipv6 route-static 2001:db8:20:: 64 2001:db8:12::2
return
save
~~~

### 4. R2 配置

~~~text
system-view
sysname R2
ipv6
interface GigabitEthernet 0/0/0
 ipv6 enable
 ipv6 address 2001:db8:12::2 64
 undo shutdown
quit
interface GigabitEthernet 0/0/1
 ipv6 enable
 ipv6 address 2001:db8:20::1 64
 undo shutdown
quit
ipv6 route-static 2001:db8:10:: 64 2001:db8:12::1
return
save
~~~

### 5. 验证与预期

~~~text
display ipv6 interface brief
display ipv6 routing-table
display ipv6 neighbors
ping ipv6 2001:db8:12::2
ping ipv6 2001:db8:20::10
~~~

预期：R1/R2 互联地址可达；两端均有到远端 /64 的静态路由；PC-A 与 PC-B 可双向通信。若目标 VRP 版本的 ping ipv6 参数不同，使用命令行帮助确认。

### 6. 故障注入与恢复

删除 R1 到 2001:db8:20::/64 的静态路由，PC-A 无法到达 PC-B。通过 display ipv6 routing-table 检查缺失路由，再恢复：

~~~text
system-view
ipv6 route-static 2001:db8:20:: 64 2001:db8:12::2
return
~~~

同时检查 IPv6 邻居发现和回程路由。IPv6 使用 NDP，不使用 IPv4 ARP。

## 子实验 B：WLAN 接入路径验证

### 1. 逻辑拓扑

~~~text
STA ))) AP ---- 有线接入交换机 ---- AC ---- 核心网络/DHCP/业务网关
~~~

实际物理和控制连接可能不同。部分部署中 AP 通过管理 VLAN 与 AC 建立 CAPWAP，用户数据采用本地转发或集中转发，必须先确认网络架构。

### 2. 上线与业务检查顺序

1. AP 上电并获得管理地址，确认管理 VLAN、网关和 DNS/AC 发现方式。
2. 检查 AP 到 AC 的路由可达性及 CAPWAP 控制通道。
3. 在 AC 上完成 AP 认证、授权、区域/国家码和射频参数配置。
4. 创建 SSID 和安全策略，明确 WPA2/WPA3、用户认证方式及密钥管理。
5. 明确用户流量采用本地转发还是集中转发。
6. 将业务 VLAN 映射到正确的有线 VLAN/隧道。
7. STA 关联 SSID，验证认证、DHCP、网关、DNS 和业务端口。
8. 验证漫游、射频覆盖和用户隔离等扩展功能。

### 3. 故障定位矩阵

| 现象 | 检查重点 |
| --- | --- |
| AP 未上线 | AP 管理地址、管理 VLAN、AC 发现、路由、CAPWAP 和 AP 认证 |
| SSID 不可见 | AP 射频状态、国家码、射频资源、SSID 下发和信道 |
| 能关联但认证失败 | 安全策略、密钥、用户认证服务器、证书和时间 |
| 认证成功但无 IP | 用户 VLAN、转发模式、DHCP 路径和地址池 |
| 有 IP 但不能访问业务 | 默认网关、DNS、路由、ACL/安全策略和应用端口 |
| 漫游中断 | AC/AP 组网、漫游域、认证缓存和射频覆盖 |

### 4. 型号专属配置前置条件

要生成可复制的 AC/AP 配置，必须先明确 AC 型号、AP 型号、双方软件版本、Fit/Fat 模式、CAPWAP 管理地址、管理 VLAN、用户 VLAN、转发模式和认证方式。未明确这些条件前，不应直接套用其他型号命令。

## 完成标准

- 能配置并验证 IPv6 双路由器静态路由。
- 能解释 IPv6 NDP 与 IPv4 ARP 的区别。
- 能画出 WLAN 从 AP 上线到 STA 获得地址并访问业务的完整路径。
- 能根据现象区分 AP 上线、无线关联、用户认证、DHCP 和业务转发问题。

# 实验 03：基础接入与 VRP 命令

## 1. 实验目标

- 熟悉 VRP 用户视图、系统视图和接口视图。
- 配置交换机名称，识别物理接口状态。
- 通过静态 IPv4 地址完成同网段终端通信。
- 学会查看 MAC 地址表、接口状态和配置。

## 2. 设备与拓扑

设备：1 台二层交换机 SW1、2 台 PC。本配置的 Ethernet 0/0/1 接入口按 S3700 命名举例；若使用 S5700，应将接口名替换为该型号实际的 GE 接口。

~~~text
PC1 Eth0 ---- SW1 Ethernet0/0/1
PC2 Eth0 ---- SW1 Ethernet0/0/2
~~~

## 3. 地址规划

| 节点 | 接口 | IPv4 地址 | 掩码 | 网关 |
| --- | --- | --- | --- | --- |
| PC1 | Eth0 | 192.168.1.10 | 255.255.255.0 | 本实验不需要 |
| PC2 | Eth0 | 192.168.1.20 | 255.255.255.0 | 本实验不需要 |

两台 PC 位于同一网段，交换机只负责二层转发，不需要配置 VLANIF 或默认路由。

## 4. SW1 配置

~~~text
system-view
sysname SW1
interface Ethernet 0/0/1
 port link-type access
quit
interface Ethernet 0/0/2
 port link-type access
quit
return
save
~~~

Access 端口默认通常属于 VLAN 1。若实验镜像的接口名称不同，先执行 display interface brief 并替换为实际接口。

## 5. 终端配置

- PC1：IP 192.168.1.10，掩码 255.255.255.0。
- PC2：IP 192.168.1.20，掩码 255.255.255.0。
- 两台 PC 不配置网关也可以完成同网段通信。

## 6. 验证命令与预期结果

SW1 执行：

~~~text
display version
display interface brief
display current-configuration
display mac-address
~~~

预期结果：

1. 两个接入接口均为物理 Up、协议 Up（终端网卡启用且链路正常时）。
2. PC1 Ping 192.168.1.20 成功。
3. PC1 发起 Ping 后，SW1 的 MAC 地址表能学习到 PC1/PC2 的源 MAC，并关联到对应接口。
4. display current-configuration 能看到设备名 SW1 和两个接口配置。

## 7. 故障注入与恢复

| 注入故障 | 预期现象 | 定位方法 | 恢复 |
| --- | --- | --- | --- |
| 将 PC2 掩码改为 255.255.0.0 | 本实验中可能仍可通信，但地址规划错误，后续跨网段判断会异常 | 核对 PC1/PC2 地址、掩码 | 将 PC2 掩码恢复为 255.255.255.0 |
| 关闭 SW1 Ethernet0/0/1 | PC1 链路断开，Ping 失败 | display interface brief | 进入接口视图执行 undo shutdown |
| 将 PC2 地址改为 192.168.2.20/24 | PC1 与 PC2 不再处于同一子网，Ping 失败 | 核对两端地址和掩码 | 将 PC2 恢复为 192.168.1.20/24 |

恢复接口命令：

~~~text
system-view
interface Ethernet 0/0/1
undo shutdown
quit
return
display interface brief
~~~

## 8. 完成标准

- 能进入和退出 VRP 各级视图。
- 能解释为什么同网段通信不需要默认网关。
- 能通过 MAC 表说明交换机如何学习源 MAC 并转发目的 MAC。
- 至少完成一次故障注入和恢复记录。

## 9. 平台说明

接口名称、显示字段和可用命令会因 S 系列型号及 VRP 版本不同而变化。本实验为基础二层示例，不代表已在所有镜像上实测。

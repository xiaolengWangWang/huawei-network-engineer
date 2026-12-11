# 为什么交换机要区分可信和非信任 DHCP 端口？

DHCP 不会自动判断“谁才是公司批准的 DHCP Server”。如果有人把一台私接路由器或电脑 DHCP 服务接入办公网，它也可能向客户端发送 Offer，让终端拿到错误的 IP、网关或 DNS。

DHCP Snooping 在交换机上建立端口信任边界：合法服务器应答从 Trusted 端口进入；普通用户端口保持 Untrusted。交换机据此检查 DHCP 服务器方向的报文，并可建立动态绑定表。

## 一、先看报文从哪里进入交换机

~~~mermaid
flowchart TD
    A["客户端发送 Discover"] --> B["从普通接入口进入交换机"]
    B --> C["交换机转发请求到合法 DHCP Server"]
    C --> D["Offer / ACK 从服务器方向返回"]
    D --> E{"应答从 Trusted 端口进入？"}
    E -- "是" --> F["允许合法应答继续转发"]
    E -- "否" --> G["按 Snooping 规则丢弃服务器应答"]
    F --> H["客户端完成租约"]
    H --> I["交换机记录 IP / MAC / VLAN / 接口 / 租约"]
~~~

记住：**可信端口不是“可信用户端口”，而是合法 DHCP 服务器应答进入交换机的方向。**

## 二、Trusted 与 Untrusted 怎么划分？

| 端口连接对象 | 建议角色 | 原因 |
|---|---|---|
| 普通 PC、打印机、摄像头等终端 | Untrusted | 不应允许终端冒充 DHCP Server |
| 合法 DHCP Server 直连接口 | Trusted | 合法 Offer/ACK 从此端口进入 |
| 通往合法 DHCP Server 所在汇聚/核心的上行口 | 按拓扑设为 Trusted | 合法应答从上行方向进入 |
| 连接未知交换机、临时设备或不受控网络的端口 | 不要直接设为 Trusted | 先确认下游是否可能出现非法 DHCP Server |

多交换机网络要逐台画出 DHCP 应答方向。某台接入交换机的上行口可以是 Trusted，并不代表整条网络的所有上行口都应无条件信任。

## 三、华为设备配置示例

以下命令采用华为官方排障资料中的配置形式。示例假设设备支持全局和接口视图下的对应命令；不同 S 系列和 VRP 版本可能存在差异，执行前先通过设备命令帮助和对应版本命令参考确认。

~~~text
system-view
dhcp enable
dhcp snooping enable
interface GigabitEthernet 0/0/1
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

示例角色：

- GE0/0/1：连接普通终端，保持非信任。
- GE0/0/24：连接合法 DHCP Server，或连接合法服务器所在的上行方向，设为信任。
- 若设备采用 VLAN 级或其他形式的 Snooping 配置，应按该型号命令参考调整；不要把接口型示例直接套到所有平台。
- 不要把上述接口号直接复制到生产设备；先确认服务器应答实际从哪个端口进入本交换机。

## 四、怎样确认配置真的生效？

~~~text
display dhcp snooping
display dhcp snooping user-bind all
display current-configuration interface GigabitEthernet 0/0/24
~~~

逐项核对：

1. 全局 DHCP Snooping 是否启用。
2. 终端接入口和服务器方向端口是否在正确范围内启用。
3. 合法 DHCP Server 应答进入的端口是否标记为 Trusted。
4. 终端完成 DORA 后，绑定表里的 IP、MAC、VLAN、接口和租约是否与实际终端一致。

绑定表为空不一定表示配置失败：客户端可能还没有完成租约，DHCP 报文可能没有经过这台设备，或当前平台采用不同的绑定记录方式。应结合抓包和设备版本判断。

## 五、故障怎么分支？

~~~mermaid
flowchart TD
    A["客户端获取地址异常或地址错误"] --> B{"抓包是否看到多个 Offer？"}
    B -- "是" --> C["按 Server Identifier 区分合法与可疑服务器"]
    C --> D["查 Offer 从交换机哪个端口进入"]
    D --> E{"可疑 Offer 是否从 Untrusted 端口进入？"}
    E -- "是" --> F["检查 Snooping 是否在该 VLAN/端口生效及丢弃计数"]
    E -- "否" --> G["检查是否误把非法服务器方向设为 Trusted"]
    B -- "否" --> H{"合法 Offer 是否到达客户端？"}
    H -- "否" --> I["核对合法服务器路径、Trusted 端口和地址池"]
    H -- "是" --> J["继续检查 Request、ACK 和客户端参数"]
~~~

| 现象 | 可能原因 | 证据与下一步 |
|---|---|---|
| 所有终端都拿不到地址 | 合法 DHCP Server 应答方向被设为非信任，或 Snooping 配置范围不正确 | 核对 Offer 实际进入的接口、信任状态和 DORA 报文 |
| 只有一个接入口拿不到地址 | 该端口的 VLAN、Snooping 或端口配置与正常端口不同 | 对比正常端口和故障端口配置 |
| 客户端偶尔拿到错误网关 | 存在未受控 DHCP Server，或其入口被误设为 Trusted | 抓包识别 Server Identifier，再反查报文进入交换机的端口 |
| DHCP 正常但绑定表没有记录 | Snooping 未在正确范围启用、报文未经过该设备，或平台记录方式不同 | 检查启用范围、设备路径和版本支持 |
| 新终端无法获得租约 | 绑定表达到设备容量，或无线接入架构重复生成绑定记录 | 检查设备用户数/表项容量；无线 AP 场景按 AC/AP 架构单独核对 |

## 六、上生产前要注意

- 先画清合法 DHCP Server 的应答路径，再设置 Trusted。
- 终端接入口默认保持 Untrusted；不要为了“先让 DHCP 通”而把所有端口设为 Trusted。
- 先在测试 VLAN 验证合法 Offer/ACK 能通过、非法 Offer 被阻断，再逐步扩大范围。
- DHCP Snooping 是二层接入防护的一部分，不替代 ACL、防火墙或完整终端准入。
- 生产变更前保存配置和端口状态，安排回退方法；变更后验证新终端获取租约和已有终端续租。

## 官方参考

- [华为：检查 DHCP Snooping 绑定表是否正确（配置与查询示例）](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_s/cn/content/s/08_edesk_ipsg_cannot_take_effect/edesk_ipsg_cannot_take_effect_edesk003.html)
- [华为 Info-Finder](https://info.support.huawei.com/info-finder/)：按设备系列和 VRP 版本核对完整命令。

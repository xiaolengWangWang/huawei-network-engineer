# 数通考点与专题自测

先判断每条陈述，再展开解析。判断题为课程原创，专题问答提取自仓库原文。设备行为与命令需结合具体型号及版本核对。

[知识点地图](course-map.md) · [大纲对照](course-design.md)

| 级别 | 主课 | 按考点跳转 |
| --- | --- | --- |
| HCIA | 追踪报表的第一个包 | [接口错误增量](#packet-path-1) · [子网边界与 ARP](#packet-path-2) · [IP MTU 与有效载荷](#packet-path-3) |
| HCIA | 跨楼层的报表为何传不回 | [Trunk 的 PVID 与放行列表](#office-vlan-1) · [跨 VLAN 回程](#office-vlan-2) · [聚合带宽与单流](#office-vlan-3) |
| HCIA | 从连上无线到打开报表 | [DHCP 中继与地址池](#client-access-1) · [IPv6 地址与默认路由](#client-access-2) · [ACL 的调用位置](#client-access-3) |
| HCIP | OSPF 已经 Full，分支为何不通 | [最长前缀匹配](#branch-routing-1) · [OSPF 选举范围](#branch-routing-2) · [IS-IS 层级](#branch-routing-3) |
| HCIP | 双出口的流量听谁指挥 | [BGP 属性作用域](#path-policy-1) · [前缀过滤长度](#path-policy-2) · [本机流量与转发流量](#path-policy-3) |
| HCIP | 园区切换后为何仍会掉线 | [MSTP 与 VRRP](#campus-ha-1) · [BFD 检测与业务恢复](#campus-ha-2) · [无线认证证据](#campus-ha-3) |
| HCIP | 直播黑屏和卡顿从哪查 | [IPv4 组播 MAC 映射](#live-video-1) · [PIM 共享树与源树](#live-video-2) · [DSCP 与 ECN](#live-video-3) |
| HCIE | 追踪一条跨站点的租户路由 | [MPLS 倒数第二跳弹出](#tenant-wan-1) · [RD 与 RT](#tenant-wan-2) · [SRH 段列表顺序](#tenant-wan-3) |
| HCIE | 报表迁到异地后为何传不完 | [Underlay 可达性](#dc-fabric-1) · [VXLAN 封装预算](#dc-fabric-2) · [EVPN 路由类型](#dc-fabric-3) |
| HCIE | 找出间歇性超时的第一处断点 | [单向故障边界](#fault-evidence-1) · [ECMP 与复现条件](#fault-evidence-2) · [双向测量](#fault-evidence-3) |
| HCIE | 从巡检数据中识别真实异常 | [累积字节换算](#network-ops-1) · [NETCONF 与 YANG](#network-ops-2) · [Telemetry 采样](#network-ops-3) |
| HCIE | 交付一次可回退的出口迁移 | [单故障容量](#safe-cutover-1) · [试点影响范围](#safe-cutover-2) · [回退时间窗](#safe-cutover-3) |

[跳到专题口述练习](#oral)

## HCIA · [追踪报表的第一个包](../curriculum/hcia/packet-path.md)

<a name="packet-path-1"></a>

### 从链路灯读到接口计数

**接口错误增量**　端口一直 Up，上传时 CRC 从 36 增至 83，因此可以认定网线损坏。

<details><summary>查看解析</summary>

错误。这段时间新增 47 次错误。先核对端口和流量时间窗，再用替换线缆或端口的对照实验区分原因。

[回看原理与验证任务](course-map.md#packet-path-1)

</details>

<a name="packet-path-2"></a>

### 用掩码确定要问谁

**子网边界与 ARP**　主机 192.0.2.62/26 访问 192.0.2.65，只有直连和默认路由，首次发送时应解析网关 MAC。

<details><summary>查看解析</summary>

正确。/26 每段 64 个地址。两端分属 .0 和 .64 两段，在以太网上应解析默认下一跳，目的 IP 仍为 .65。

[回看原理与验证任务](course-map.md#packet-path-2)

</details>

<a name="packet-path-3"></a>

### 从端口号算到报文大小

**IP MTU 与有效载荷**　IPv4 无选项时，1472 字节 ICMP Echo 数据加上协议头恰好占满 1500 字节 IP MTU。

<details><summary>查看解析</summary>

正确。IPv4 头 20 字节，ICMP Echo 头 8 字节。先看工具参数指数据长度还是 IP 总长，以太网头另算。

[回看原理与验证任务](course-map.md#packet-path-3)

</details>

## HCIA · [跨楼层的报表为何传不回](../curriculum/hcia/office-vlan.md)

<a name="office-vlan-1"></a>

### 让两个楼层认出同一个 VLAN

**Trunk 的 PVID 与放行列表**　两端 Trunk 都放行 VLAN 10，即可证明双向无标签帧都被归入 VLAN 10。

<details><summary>查看解析</summary>

错误。放行列表决定可通过的 VLAN。无标签帧入站时还要看接收端 PVID，两端应分别检查。

[回看原理与验证任务](course-map.md#office-vlan-1)

</details>

<a name="office-vlan-2"></a>

### 沿 VLANIF 追一次往返

**跨 VLAN 回程**　服务器能访问同网段的 .254 网关，仍可能因默认路由指向错误的 .1 而无法回复远端。

<details><summary>查看解析</summary>

正确。同网段访问使用直连路由。检查回复目的地址选中的下一跳及对应 ARP 请求。

[回看原理与验证任务](course-map.md#office-vlan-2)

</details>

<a name="office-vlan-3"></a>

### 区分备用路径和聚合成员

**聚合带宽与单流**　两条千兆成员都入选，按流分担时一个 TCP 连接就能稳定获得 2 Gbit/s。

<details><summary>查看解析</summary>

错误。同一流通常固定映射到一个成员。用多组不同五元组的流量比较各成员字节增量。

[回看原理与验证任务](course-map.md#office-vlan-3)

</details>

## HCIA · [从连上无线到打开报表](../curriculum/hcia/client-access.md)

<a name="client-access-1"></a>

### 从地址租约找到解析器

**DHCP 中继与地址池**　常规 DHCPv4 中继填写 giaddr 后，服务器可据此选择客户端所在网段的地址池。

<details><summary>查看解析</summary>

正确。客户端广播经中继转发，服务器可根据中继地址判断来源子网。还应核对地址池余量和返回路径。

[回看原理与验证任务](course-map.md#client-access-1)

</details>

<a name="client-access-2"></a>

### 分开验证无线和广域出口

**IPv6 地址与默认路由**　终端通过 SLAAC 获得全局单播地址，就一定已经从该路由器学到默认路由。

<details><summary>查看解析</summary>

错误。前缀信息中的自主配置标志和 RA 的路由器生存期分别起作用。生存期为零时仍可能配置地址。

[回看原理与验证任务](course-map.md#client-access-2)

</details>

<a name="client-access-3"></a>

### 判断谁能出去和谁能管理

**ACL 的调用位置**　只用于源 NAT 选流的 ACL 中，deny 一定会在入口丢弃报文。

<details><summary>查看解析</summary>

错误。此处 deny 表示不按这条 NAT 策略转换。最终转发结果还要查路由、接口过滤和返回路径。

[回看原理与验证任务](course-map.md#client-access-3)

</details>

## HCIP · [OSPF 已经 Full，分支为何不通](../curriculum/hcip/branch-routing.md)

<a name="branch-routing-1"></a>

### 静态与路由递归转发

**最长前缀匹配**　已安装的 /24 静态路由和 /16 OSPF 路由同时匹配目的地址，普通逐目的转发会采用 /24。

<details><summary>查看解析</summary>

正确。先确认两条均已生效。转发时选择更具体的前缀，不能跨掩码直接比较协议优先级。

[回看原理与验证任务](course-map.md#branch-routing-1)

</details>

<a name="branch-routing-2"></a>

### OSPF 邻接、LSDB 与选路

**OSPF 选举范围**　广播网中两台 DROther 长期处于 2-Way 就说明数据库同步失败。

<details><summary>查看解析</summary>

错误。先核对接口类型与 DR 和 BDR 角色。两个 DROther 通常无需建立 Full 邻接，DD 主从协商与 DR 选举也要分开。

[回看原理与验证任务](course-map.md#branch-routing-2)

</details>

<a name="branch-routing-3"></a>

### IS-IS 的对照与排查

**IS-IS 层级**　两端只有 Level-1 能力且没有共同区域地址，即便链路互通也无法建立 L1 邻接。

<details><summary>查看解析</summary>

正确。L1 邻接需要共同的区域地址。L2 的建邻条件不同，判断前先核对接口和进程的层级。

[回看原理与验证任务](course-map.md#branch-routing-3)

</details>

## HCIP · [双出口的流量听谁指挥](../curriculum/hcip/path-policy.md)

<a name="path-policy-1"></a>

### BGP 通告选路

**BGP 属性作用域**　在一台华为边界路由器上调高 PrefVal，其他 iBGP 邻居会在更新中收到该值。

<details><summary>查看解析</summary>

错误。PrefVal 只在本机起作用。需要影响同一 AS 内其他路由器的选路时，可检查 Local_Pref 的设置与传播。

[回看原理与验证任务](course-map.md#path-policy-1)

</details>

<a name="path-policy-2"></a>

### 路由策略与引入防环

**前缀过滤长度**　一条覆盖 10.0.0.0/8 且允许长度 16 到 24 的前缀规则，可以匹配 10.4.7.0/24，不能匹配 10.4.7.128/25。

<details><summary>查看解析</summary>

正确。先检查高 8 位是否一致，再看长度是否落在闭区间。/25 超过上限。

[回看原理与验证任务](course-map.md#path-policy-2)

</details>

<a name="path-policy-3"></a>

### PBR 控流与回程

**本机流量与转发流量**　在边界路由器上指定源地址探测成功，足以验证用户入口接口的 PBR 命中。

<details><summary>查看解析</summary>

错误。本机产生的流量没有经过用户入接口。应从真实终端发包并对照分类命中数、实际出口和回程。

[回看原理与验证任务](course-map.md#path-policy-3)

</details>

## HCIP · [园区切换后为何仍会掉线](../curriculum/hcip/campus-ha.md)

<a name="campus-ha-1"></a>

### 园区 MSTP 与 VRRP 联动

**MSTP 与 VRRP**　一个 VLAN 的 VRRP 主网关位于 B，对应实例的根桥仍可以位于 A。

<details><summary>查看解析</summary>

正确。网关主备与生成树选举各自运行。查实例映射、端口状态和互联流量才能判断是否绕行。

[回看原理与验证任务](course-map.md#campus-ha-1)

</details>

<a name="campus-ha-2"></a>

### BFD 和双出口切换

**BFD 检测与业务恢复**　异步 BFD 本端协商接收间隔为 50 ms，对端检测倍数为 3，可保证应用在 150 ms 内恢复。

<details><summary>查看解析</summary>

错误。150 ms 是此方向的检测时间。路由收敛、转发表更新、回程和应用重试还需要时间。

[回看原理与验证任务](course-map.md#campus-ha-2)

</details>

<a name="campus-ha-3"></a>

### 无线漫游与接入认证

**无线认证证据**　RADIUS 返回 Access-Reject 和认证请求一直超时，应当按同一类链路故障处理。

<details><summary>查看解析</summary>

错误。明确拒绝说明本次请求已经得到应答，应查身份和授权条件。超时要先确定请求与响应分别到达何处。

[回看原理与验证任务](course-map.md#campus-ha-3)

</details>

## HCIP · [直播黑屏和卡顿从哪查](../curriculum/hcip/live-video.md)

<a name="live-video-1"></a>

### IGMP 组员与二层复制

**IPv4 组播 MAC 映射**　224.1.1.1 与 239.1.1.1 可以映射到同一个以太网组播 MAC。

<details><summary>查看解析</summary>

正确。以太网映射只取组地址低 23 位。这两个地址低 23 位相同，应再核对 IP 组地址与成员端口。

[回看原理与验证任务](course-map.md#live-video-1)

</details>

<a name="live-video-2"></a>

### PIM 与 RPF 路径

**PIM 共享树与源树**　共享树与源树对同一组流量的 RPF 预期接口一定相同。

<details><summary>查看解析</summary>

错误。共享树通常朝 RP 查找，源树朝源地址查找。两条反向路径可能走不同接口，先确认当前转发状态。

[回看原理与验证任务](course-map.md#live-video-2)

</details>

<a name="live-video-3"></a>

### QoS 分类与拥塞

**DSCP 与 ECN**　IPv4 的 DS 字段是 0xBB，其 DSCP 仍是十进制 46。

<details><summary>查看解析</summary>

正确。0xBB 为 187，去掉最低两位 ECN 后得到 46。比较 0xB8 与 0xBB 时二者低两位不同。

[回看原理与验证任务](course-map.md#live-video-3)

</details>

## HCIE · [追踪一条跨站点的租户路由](../curriculum/hcie/tenant-wan.md)

<a name="tenant-wan-1"></a>

### 沿着标签找到出口

**MPLS 倒数第二跳弹出**　在标准双标签 L3VPN 中，P 弹出外层传输标签后，出口 PE 仍可依据内层业务标签处理流量。

<details><summary>查看解析</summary>

正确。传输标签把流量送到出口，业务标签对应 VPN 转发处理。用同一方向相邻接口的标签栈作证。

[回看原理与验证任务](course-map.md#tenant-wan-1)

</details>

<a name="tenant-wan-2"></a>

### 判断路由能否进入租户表

**RD 与 RT**　两个 VRF 只要 RD 相同，就会自动互相导入路由。

<details><summary>查看解析</summary>

错误。RD 用于区分 VPN 前缀。应比较路由携带的 RT 与 VRF 导入策略，再核对下一跳及选路。

[回看原理与验证任务](course-map.md#tenant-wan-2)

</details>

<a name="tenant-wan-3"></a>

### 用业务流验证 SRv6 策略

**SRH 段列表顺序**　完整 SRH 按 A、B、C 的访问顺序编码时，Segment List 的下标 0 存放 C。

<details><summary>查看解析</summary>

正确。完整段列表按访问顺序逆序存放。结合当前目的地址和 Segments Left 判断下一次处理，不能直接按数组下标升序追踪。

[回看原理与验证任务](course-map.md#tenant-wan-3)

</details>

## HCIE · [报表迁到异地后为何传不完](../curriculum/hcie/dc-fabric.md)

<a name="dc-fabric-1"></a>

### 选对隧道两端的地址

**Underlay 可达性**　两台 Leaf 的物理接口互通，足以证明 VTEP 环回地址双向可达。

<details><summary>查看解析</summary>

错误。隧道外层的源和目的可能都是环回地址。用这对地址分别验证两向选路和实际出口。

[回看原理与验证任务](course-map.md#dc-fabric-1)

</details>

<a name="dc-fabric-2"></a>

### 计算封装后的 IP 包长度

**VXLAN 封装预算**　外层 IPv4 无选项、内层以太网无标签且不带 FCS，内层 IP 总长 1451 字节时外层 IP 总长为 1501 字节。

<details><summary>查看解析</summary>

正确。依次加内层以太网头 14、VXLAN 8、UDP 8 和外层 IPv4 20。比较 IP MTU 时不计外层以太网头。

[回看原理与验证任务](course-map.md#dc-fabric-2)

</details>

<a name="dc-fabric-3"></a>

### 核对迁移后的主机位置

**EVPN 路由类型**　看到远端 VTEP 的 Type 3 路由，就能确认目标虚拟机的单播 MAC 已通过 Type 2 被正确学习。

<details><summary>查看解析</summary>

错误。Type 3 用于建立相应广播域的多目的流量分发信息。单播定位仍需核对 Type 2、VNI 和实际转发表。

[回看原理与验证任务](course-map.md#dc-fabric-3)

</details>

## HCIE · [找出间歇性超时的第一处断点](../curriculum/hcie/fault-evidence.md)

<a name="fault-evidence-1"></a>

### 先把一次失败拆成两个方向

**单向故障边界**　服务端已抓到某次连接的 SYN，应优先确认它是否产生了对应 SYN-ACK 或 RST。

<details><summary>查看解析</summary>

正确。已知请求到达，下一步应查看服务器响应及回程。对齐五元组与时间，避免把不同重试当作同一个包。

[回看原理与验证任务](course-map.md#fault-evidence-1)

</details>

<a name="fault-evidence-2"></a>

### 核对同一条流选中的出口

**ECMP 与复现条件**　同源同目的的一次 Ping 成功，足以排除所有等价路径中的故障。

<details><summary>查看解析</summary>

错误。散列选路可能只覆盖一条路径。用不同测试流确认各流的出口，再对照正常与失败样本。

[回看原理与验证任务](course-map.md#fault-evidence-2)

</details>

<a name="fault-evidence-3"></a>

### 让主动测量覆盖故障路径

**双向测量**　一次 TWAMP 往返 32 ms，反射端停留 4 ms，可据此认定去程固定为 14 ms。

<details><summary>查看解析</summary>

错误。扣除停留时间得到双向合计约 28 ms。缺少方向对称的证据，单向测量还需考虑时钟误差。

[回看原理与验证任务](course-map.md#fault-evidence-3)

</details>

## HCIE · [从巡检数据中识别真实异常](../curriculum/hcie/network-ops.md)

<a name="network-ops-1"></a>

### 从两次计数算出平均速率

**累积字节换算**　计数连续时，20 秒内发送字节增加 7500 万，平均发送速率为 30 Mbit/s。

<details><summary>查看解析</summary>

正确。字节增量乘 8 再除以 20 得每秒 3000 万比特。先排除重启和回绕，再比较不同时间窗。

[回看原理与验证任务](course-map.md#network-ops-1)

</details>

<a name="network-ops-2"></a>

### 给缺失的字段保留原因

**NETCONF 与 YANG**　设备返回的模型缺少指定速率字段，采集程序应把速率直接记成 0。

<details><summary>查看解析</summary>

错误。模型未提供字段与有效观测值为零含义不同。保留采样时间、模型版本、缺失原因，避免误判停流。

[回看原理与验证任务](course-map.md#network-ops-2)

</details>

<a name="network-ops-3"></a>

### 分开判断业务告警和采集健康

**Telemetry 采样**　每分钟取一次瞬时队列深度，可能漏掉两次采样之间持续 100 ms 的拥塞。

<details><summary>查看解析</summary>

正确。瞬时值只能反映采样点。结合丢弃累计计数的增量和更细的时间窗交叉验证。

[回看原理与验证任务](course-map.md#network-ops-3)

</details>

## HCIE · [交付一次可回退的出口迁移](../curriculum/hcie/safe-cutover.md)

<a name="safe-cutover-1"></a>

### 用故障场景核算容量

**单故障容量**　两条各 10 Gbit/s 的同向出口承载 14 Gbit/s 峰值，单条失效后至少缺 4 Gbit/s。

<details><summary>查看解析</summary>

正确。只计剩余可用容量。若链路共用管道，还需把两条同时失效单列为故障场景。

[回看原理与验证任务](course-map.md#safe-cutover-1)

</details>

<a name="safe-cutover-2"></a>

### 记录基线，选出可独立验证的试点

**试点影响范围**　六个分支共用一个策略对象，只修改这个对象一次，就能保证只影响首个试点分支。

<details><summary>查看解析</summary>

错误。影响范围取决于引用关系和匹配范围。先验证独立匹配条件，再用其余分支的基线作对照。

[回看原理与验证任务](course-map.md#safe-cutover-2)

</details>

<a name="safe-cutover-3"></a>

### 倒推最晚回退时刻

**回退时间窗**　窗口在 03:00 结束，恢复需 15 分钟、复验需 10 分钟、保留 5 分钟余量，最晚应在 02:30 启动回退。

<details><summary>查看解析</summary>

正确。三段时间共 30 分钟，按窗口结束时间倒推。若先触发约定的业务失败条件，应提前执行回退。

[回看原理与验证任务](course-map.md#safe-cutover-3)

</details>

<a name="oral"></a>

## 专题口述练习

### [TCP/IP 与 ARP/TCP](../docs/hcia/tcpip-fundamentals.md#考证与面试自测)

TCP 为何必须“三次握手”而非“两次”？

<details><summary>专题参考答案</summary>

实现**双向同步初始序列号（ISN）**并过滤滞留网络的失效旧 `SYN`，防止服务端为过时请求误分配资源造成半连接/内存耗尽。

</details>

跨网段访问 `10.1.20.100` 时，PC1 的 ARP 表会出现它的 MAC 吗？

<details><summary>专题参考答案</summary>

正常**不会**，仅记录网关 `10.1.10.1` 的 MAC；仅当主机漏配网关/掩码过大且 R1 开启 Proxy ARP 时才会映射到网关 MAC。

</details>

收到 `RST+ACK (0x14)` 与 `SYN` 超时无响应有何区别？

<details><summary>专题参考答案</summary>

`RST+ACK` 表明**往返三层可达**，通常是端口未监听或策略显式拒绝；超时无响应多为防火墙静默 `drop`、主机离线或回程中断。

</details>

### [VLAN / 802.1Q / VLANIF](../docs/hcia/vlan-and-vlanif.md#考证与面试自测)

为什么 `Vlanif20` 刚配置完 IP 地址时 `display ip interface brief` 可能显示 `down/down`？

<details><summary>专题参考答案</summary>

`Vlanif` 属于逻辑三层虚接口，其 UP 条件是：VLAN 20 已创建、接口未被 `shutdown`，且交换机上**至少存在一个**允许 VLAN 20 通过的物理接口（或 Eth-Trunk）处于物理 `UP` 状态。

</details>

Trunk 接口与 Hybrid 接口最本质的区别是什么？

<details><summary>专题参考答案</summary>

Trunk 接口在出方向**最多只允许 1 个 VLAN（即与 PVID 相同的 VLAN）不带 Tag 发出**；Hybrid 接口则允许管理员手工指定**多个 VLAN** 在出方向均以 Untagged 方式发出，更适合终端二层精细化隔离场景。

</details>

### [STP / RSTP 与 LACP](../docs/hcia/stp-and-link-aggregation.md#考证与面试自测)

为什么汇聚互联优先选静态 LACP 而非手工负载分担？

<details><summary>专题参考答案</summary>

手工模式不发 LACPDU，无法感知链路错连或光纤单向故障，也不支持 `M:N` 抢占备份；LACP 通过校验对端 System ID、Key 与 State 自动隔离异常成员口。

</details>

VRP 5 与 VRP 8 的静态 LACP 命令有何差异？

<details><summary>专题参考答案</summary>

VRP 5 为 `mode lacp-static`，VRP 8 为 `mode lacp`；切换模式前均须先移除 `Eth-Trunk` 下所有物理成员口。

</details>

同一接口能否同时配置 `stp root-protection` 与 `stp loop-protection`？

<details><summary>专题参考答案</summary>

不能，二者互斥：根保护仅对向下游发包的 **DP** 生效，环路保护仅对接收上游 BPDU 的 **RP / AP** 生效。

</details>

### [静态路由、LPM 与 OSPF](../docs/hcia/routing-basics.md#考证与面试自测)

`10.1.0.0/16`（OSPF `10`）与 `10.1.30.0/24`（Static `60`）共存时，目的 `10.1.30.1` 走哪条？

<details><summary>专题参考答案</summary>

走 **`10.1.30.0/24`（Static `60`）**。转发时 **LPM 绝对优先**，仅前缀与掩码完全一致时才比较 `Preference`。

</details>

汇总静态路由配合缺省路由时为何必须配 `NULL0` 黑洞路由？

<details><summary>专题参考答案</summary>

访问汇总段内不存在的子网（如 `10.1.99.1`）时会回落缺省路由形成上下游乒乓环路；同掩码 `NULL0` 路由可凭 LPM 立即丢弃无效流量。

</details>

浮动静态路由仅靠接口 `DOWN` 触发切换有何局限？

<details><summary>专题参考答案</summary>

中间经过传输/交换设备时，中段断纤不会使本端光口 `DOWN`，主路由沦为黑洞；需联动 **BFD** 或 **NQA** 实现端到端故障感知。

</details>

### [DHCP DORA 与中继](../docs/hcia/dhcp-dora-relay.md#考证与面试自测)

经过 DHCP 中继转发后，`chaddr` 和以太网源 MAC 分别怎么变化？

<details><summary>专题参考答案</summary>

以太网源 MAC 逐跳替换为当前转发三层接口的 MAC；`chaddr` 始终保持终端原始 MAC（`5489-98A1-0001`）不变。

</details>

多台 DHCP 服务器同时回复 Offer 时，客户端为何仍用广播发送 Request？

<details><summary>专题参考答案</summary>

通过 `Option 54` 指明选中的服务器，同时借助广播让其他落选服务器及时回收预分配的 IP 地址。

</details>

### [ACL、NAT 与 SSH/AAA](../docs/hcia/access-security-and-services.md#考证与面试自测)

`nat outbound 2000` 中 `rule 5 deny source 10.1.20.10 0` 会让 R1 直接丢弃该主机报文吗？

<details><summary>专题参考答案</summary>

不会。NAT 调用 ACL 仅筛选需转换的流量；`deny` 或未命中表示**跳过 NAT** 并继续按路由表原样转发，通常最终因私网源地址不可路由而被运营商丢弃。本地丢包需用 `traffic-filter` 或防火墙安全策略。

</details>

Easy IP 与传统 NAPT 的核心区别是什么？

<details><summary>专题参考答案</summary>

NAPT 需手工定义 `nat address-group` 公网地址池，适合多固定公网 IP 出口；Easy IP 直接复用出接口当前 IP（兼容 PPPoE/DHCP 动态 IP），配置最简，适合单公网 IP 分支或中小企业。

</details>

华为设备 SSH 登不上时优先查哪四项？

<details><summary>专题参考答案</summary>

① 本地 RSA 密钥对与 `stelnet server enable`；② VTY 是否配齐 `authentication-mode aaa` 与 `protocol inbound ssh`；③ `aaa` 用户与 `ssh user` 的认证方式及 `service-type`（`ssh` / `stelnet`）；④ 新版 VRP 的 `ssh server-source -i <接口>`。

</details>

### [IPv6 NDP 与 WLAN/WAN](../docs/hcia/ipv6-wlan-wan.md#考证与面试自测)

为何 RFC 4861 强制所有 NDP 报文 `Hop Limit = 255`？

<details><summary>专题参考答案</summary>

每经一跳路由转发 `Hop Limit` 减 `1`；接收端若收到 `Hop Limit ≠ 255` 即可判定报文来自链路外部伪造源，直接丢弃。

</details>

纯有状态 DHCPv6（`M=1, A=0`）时，为何仍不能保留 `ipv6 nd ra halt`？

<details><summary>专题参考答案</summary>

因为 DHCPv6 **不下发默认网关**，终端仍需依靠网关 RA 报文的源链路本地地址（如 `fe80::1`）生成默认路由 `::/0`。

</details>

隧道转发模式下防火墙只放行 UDP `5246` 而阻断 UDP `5247` 会怎样？

<details><summary>专题参考答案</summary>

控制隧道正常，AP 显示 **`nor`（在线）** 且可广播 SSID；但数据隧道中断，终端连上 Wi-Fi 后无法取地址或访问业务网。

</details>

### [OSPFv2 邻接与 LSDB](../docs/hcip/ospfv2-adjacency-lsdb.md#考证与面试自测)

一端华为默认（不配 `ospf mtu-enable`）、另一端对端设备开启 MTU 检查且两端 MTU 分别为 `1400` 和 `1500`，会发生什么？

<details><summary>专题参考答案</summary>

华为发出 `MTU=0` 的空 DD，对端通常忽略 `0` 值检查通过；但对端发出的 `MTU=1500` 若华为未开 `ospf mtu-enable` 也不校验，因此可能正常建邻（但大流量 LSU 仍存在分片风险，工程上应统一接口 MTU 并显式启用 `ospf mtu-enable`）。

</details>

ExStart 选主从依据什么参数？与 DR 选举有何区别？

<details><summary>专题参考答案</summary>

主从选举**只比较 Router ID**（越大越优），且不可抢占，所有邻接关系都要选；DR 选举先比接口优先级（`0` 不参选）再比 Router ID，仅在 MA（Broadcast / NBMA）网络进行。

</details>

### [IS-IS 架构与 LSP 同步](../docs/hcip/isis-routing.md#考证与面试自测)

为什么两台跨区域（`49.0001` 与 `49.0002`）的 `Level-1-2` 路由器相连后，仅出现一条 `L2` 邻接？

<details><summary>专题参考答案</summary>

IS-IS 规定建立 `Level-1` 邻接必须至少共享一个相同的 `Area ID`，而 `Level-2` 邻接无区域一致性约束，因此跨区域 `L1/L2` 互联时 L1 校验失败丢弃，仅成功协商 `L2` 邻接。

</details>

多台 `L1/L2` 边界同时启用 `import-route isis level-2 into level-1` 路由渗透，如何防止路由环路？

<details><summary>专题参考答案</summary>

RFC 5305 在 TLV 135 前缀控制字节的最高位定义了 **`Up/Down` 比特位**；由 L2 渗透进 L1 的路由会被置 `Down (1)`，其他 `L1/L2` 边界看到该标记后绝不会将其再次扩散回 L2 骨干层。

</details>

### [BGP 状态机与选路](../docs/hcip/bgp-path-and-policy.md#考证与面试自测)

华为设备上 EBGP 与 IBGP 路由的默认协议优先级（Preference）分别是多少？

<details><summary>专题参考答案</summary>

华为 VRP 默认将 **EBGP、IBGP 与本地 BGP 路由的外部/内部优先级均设为 `255`**（低于 OSPF 的 `10` 与静态路由的 `60`），防止 BGP 外部路由无意覆盖内部 IGP 拓扑路由引发环路。

</details>

`PrefVal` 与 `Local_Pref` 都能控制出口流量，二者的作用域和默认值有什么区别？

<details><summary>专题参考答案</summary>

`PrefVal` 是华为私有属性，**默认 `0`**，仅在**单台本地路由器**生效，不写入 Update 报文；`Local_Pref` 是 RFC 4271 公认任意属性，**默认 `100`**，会在整个本 AS 的 IBGP 邻居之间传递，用于统一全 AS 的首选出口。

</details>

### [路由策略与双点防环](../docs/hcip/route-control.md#考证与面试自测)

为什么双点双向引入场景下，只配 Tag 过滤而不改 OSPF ASE 优先级仍然不够安全？

<details><summary>专题参考答案</summary>

Tag 过滤只能阻止 ASBR2 把 `10.1.10.0/24` **再次刷回 OSPF**，却无法改变 ASBR2 本地路由表 `IS-IS(15) < O_ASE(150)` 的优选结果，因此 ASBR2 及其下挂流量仍会绕行 IS-IS 域形成次优路径（且 `ASBR1` 故障切换时更容易出现短暂丢包）。

</details>

`ip ip-prefix TEST permit 10.1.0.0 16` 与 `acl 2000 rule permit source 10.1.0.0 0.0.255.255` 在匹配 `10.1.10.0/24` 时有何区别？

<details><summary>专题参考答案</summary>

前者未指定 `greater-equal / less-equal`，**严格只匹配掩码为 `/16` 的 `10.1.0.0/16`**，会拒绝 `10.1.10.0/24`；后者作为基本 ACL 仅校验前 16 位比特，**不校验掩码长度**，因此 `10.1.0.0/16` 与 `10.1.10.0/24` 均会被命中。

</details>

### [VRRP、BFD 与 M-LAG](../docs/hcip/campus-high-availability.md#考证与面试自测)

既然上行故障切换要快（毫秒级），为什么回切时反而建议配置 `preempt-mode timer delay 20`？

<details><summary>专题参考答案</summary>

故障切换时旧 Master 的上行已彻底不可用，越快切到 Backup 丢包越少；但当旧 Master 光纤重新 UP 时，物理口与 BFD 先恢复而 OSPF/BGP 路由表尚未收敛完成，若立即 `0s` 抢回 Master，会把流量引回“无路由黑洞”，因此需延迟 `20–60s` 待路由稳态再平滑回切。

</details>

中大型数据中心为何更偏好 M-LAG 而非传统 CSS / iStack 堆叠？

<details><summary>专题参考答案</summary>

堆叠将两台交换机合并为**单一控制面**，升级软件或遭遇控制面 Bug 时往往导致整组同时重启中断业务；M-LAG 保持**两台独立控制面**，既拥有跨设备 Eth-Trunk 双活无阻塞转发优势，又能逐台升级将业务中断压至毫秒级。

</details>

### [QoS DiffServ 与调度](../docs/hcip/qos-engineering.md#考证与面试自测)

IPv4 `ToS` 为 `0xB8` 与 `0x68`（`ECN=00`）分别对应哪个 DSCP？

<details><summary>专题参考答案</summary>

转十进制右移 2 位（除以 4）：`0xB8 = 184 → 46`（**`DSCP EF`**，语音 RTP）；`0x68 = 104 → 26`（**`DSCP AF31`**，核心业务）。

</details>

srTCM（RFC 2697）与 trTCM（RFC 2698）核心区别是什么？

<details><summary>专题参考答案</summary>

srTCM 仅 **1 个速率 `CIR`**（C 桶溢出至 E 桶），侧重评估**突发尺寸**；trTCM 具备 **`CIR`/`PIR` 2 个速率**（先判 P 桶再判 C 桶），侧重限制**峰值速率**。

</details>

### [IGMP、RPF 与 PIM-SM](../docs/hcip/multicast.md#考证与面试自测)

为何 IPv4 组播映射 MAC 会 `32:1` 重叠？举两个与 `239.1.1.1` 同 MAC 的 IP。

<details><summary>专题参考答案</summary>

MAC 高 25 bit 固定（`0100-5E`+`0`），仅取 IP 低 23 bit，扣除 D 类 `1110` 后丢失中间 **5 bit**（$2^5=32$）。例如 `224.1.1.1`、`224.129.1.1` 与 `239.129.1.1` 均映射到 **`0100-5E01-0101`**。

</details>

华为 VRP 默认何时触发 RPT → SPT 切换？如何强制永久走 RPT？

<details><summary>专题参考答案</summary>

默认 `spt-switch-threshold 0`，收到源端**第 1 个组播包**即切换；在 `pim` 视图配置 **`spt-switch-threshold infinity`**（VRP 8 需 `commit`）可禁止切换。

</details>

### [MPLS BGP VPN 双标签](../docs/hcie/mpls-bgp-vpn-labels.md#考证与面试自测)

为什么骨干网 P 设备不需要学习任何客户私网路由？

<details><summary>专题参考答案</summary>

报文进入骨干网时已被 PE2 压入外层公网 LDP 标签 `2048`；P 设备仅根据外层标签查 LFIB 转发并完成 PHP 弹出，完全不查看内层标签与私网 IP 头，从而避免 BGP 路由黑洞并大幅降低核心设备表项压力。

</details>

PHP（次末跳弹出）中 PE1 给 P 分发的隐式空标签值是多少？有什么收益？

<details><summary>专题参考答案</summary>

标签值为 **`3`**（`Implicit-Null`）。P 收到后直接弹出外层公网标签再转发，使 PE1 只需做一次内层标签 `1025` 查询即可直接送入 `VPN_A` 出接口，避免“先弹外层再查内层”的双重查表。

</details>

### [VXLAN 与 BGP EVPN](../docs/hcie/vxlan-evpn-fabric.md#考证与面试自测)

为什么 Spine 作为 EVPN 路由反射器时必须配置 `undo policy vpn-target`？

<details><summary>专题参考答案</summary>

Spine 仅负责 Underlay IP 转发与控制面路由反射，本地通常不创建任何租户 `bridge-domain` 或 `vpn-target`；若保留默认开启的 `policy vpn-target`，Spine 会将所有 Leaf 发来的 EVPN 路由判定为“无匹配本地 IRT”而直接丢弃，导致反射失效。

</details>

VXLAN 头部固定目的 UDP 端口为 `4789`，为什么源端口却要设为随机哈希值？

<details><summary>专题参考答案</summary>

中间 Spine / 核心交换机通常依据**外层五元组**（源/目的 IP、协议号、源/目的端口）计算 ECMP 哈希；同一对 VTEP 之间的外层源/目的 IP 与目的端口 `4789` 全部相同，若源端口固定则所有租户流量都会哈希到同一条物理链路，用内层流五元组生成变化的外层 UDP 源端口才能充分打散负载。

</details>

### [SR-MPLS 与 SRv6 SRH](../docs/hcie/sr-and-srv6.md#考证与面试自测)

为什么 SRH 的 `Segment List` 必须倒序排列（`List[0]` 是最后一跳）？

<details><summary>专题参考答案</summary>

硬件仅需递减 `SL` 并检查是否归零：`SL > 0` 时执行 `SL--` 并用 `List[SL]` 覆盖外层 IPv6 DA；`SL == 0` 即到达末跳，无需额外比较 `Last Entry`，显著简化芯片线速转发逻辑。

</details>

头节点 `H.Encaps` 与 `PSP` 各自的作用？

<details><summary>专题参考答案</summary>

`H.Encaps` 在头节点封装全新 IPv6 + SRH，不篡改客户原始 IP 头；`PSP` 在倒数第二跳将 `SL` 由 `1` 减至 `0` 时提前弹出 SRH，减轻尾节点解封装压力。

</details>

### [OSPFv3 / NETCONF / Telemetry](../docs/hcie/automation-and-nextgen.md#考证与面试自测)

为什么 OSPFv3 要把 IPv6 前缀从 Type 1 / 2 剥离到 Type 8 / 9 LSA？

<details><summary>专题参考答案</summary>

实现拓扑与前缀解耦：接口 IPv6 地址增删仅泛洪 Type 9 LSA 并触发 **PRC（部分路由计算）**，避免全区域 SPF 重算，提升大型 IPv6 网络稳定性。

</details>

为什么 gRPC Dial-Out Telemetry 能支撑秒级监控而 SNMP 难以胜任？

<details><summary>专题参考答案</summary>

SNMP 采用 Pull 轮询与低效 BER 编码，高频拉取易打满设备 CPU；Dial-Out 复用单条 HTTP/2 over TLS 持久连接主动推送紧凑 **GPB 二进制流**，且设备端自带精确采样时间戳。

</details>

### [分层排错与割接回退](../docs/hcie/troubleshooting-and-cutover.md#考证与面试自测)

已放行 ICMP `Type=3 Code=4`，为何仍建议配 `tcp adjust-mss`？

<details><summary>专题参考答案</summary>

PMTUD 要求**全路径每一跳**均不拦截 ICMP 差错；跨越不可控第三方网络时，`tcp adjust-mss 1380` 可在握手期直接缩小 TCP 分段防黑洞（但对 UDP / QUIC 仍须放行 ICMP T3C4 / T2C0）。

</details>

`commit trial 300` 相比 `schedule reboot in 30` 有何优势？

<details><summary>专题参考答案</summary>

前者为纯软件数据库事务回滚，到期未确认仅撤销增量配置，**零重启、不影响存量业务与日志**；后者整机冷重启会造成数分钟业务中断。

</details>

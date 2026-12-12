# 校企桥课程目录与章节自测

2026-12-12 核对[校企桥课程中心](https://www.xiaoqiqiao.com/new_yun/index.html#/Course)的四门课。小节按原目录排列，作业数按返回的标题条目统计，含仅标为简答题的条目。未返回作业的章节仅参考目录。自测与解析为本地编写，未核对课件正文或官方答案。

本地章节提供相关练习，可能跨级。先口述判断依据，再展开解析。

| 课程 | 章 | 小节 | 作业标题 |
| --- | ---: | ---: | ---: |
| [HCIA 27945](#xqq-27945) | 11 | 22 | 64 |
| [HCIA 79675](#xqq-79675) | 9 | 20 | 56 |
| [HCIP 81568](#xqq-81568) | 12 | 25 | 73 |
| [HCIE 85910](#xqq-85910) | 10 | 20 | 7 |

[知识点地图](course-map.md) · [考点辨析](exam-points.md)

<a name="xqq-27945"></a>

## HCIA 27945

<a name="xqq-27945-1"></a>

### 第1章 · 数据通信与网络基础

数据通信网络基础、网络参考模型、以太网交换基础、华为VRP系统、IP编址、网络层协议

作业标题 18 条 · [关联学习 · 用掩码确定要问谁](course-map.md#packet-path-2)

**192.0.2.13/30 的对端可用哪个地址？**

<details><summary>查看解析</summary>

每段有四个地址。网络地址为 .12，广播为 .15，扣除本机后只剩 .14。

</details>

<a name="xqq-27945-2"></a>

### 第2章 · 构建互联互通的IP网络

IP路由基础、OSPF基础

作业标题 6 条 · [关联学习 · OSPF 邻接、LSDB 与选路](course-map.md#branch-routing-2)

**同一广播网段的两台 DROther 长期为 2-Way，要重建邻接吗？**

<details><summary>查看解析</summary>

先查 DR 和 BDR。两台 DROther 之间通常停在 2-Way，各自应与 DR、BDR 建立完整邻接。

</details>

<a name="xqq-27945-3"></a>

### 第3章 · 构建以太交换网络

生成树协议、以太网链路聚合与交换机堆叠、集群、VLAN原理与配置、实现VLAN间通信

作业标题 12 条 · [关联学习 · 区分备用路径和聚合成员](course-map.md#office-vlan-3)

**两条链路组成 LACP 聚合，拔掉一条后如何验收？**

<details><summary>查看解析</summary>

记录活动成员、最小活动链路数和业务丢包。剩余成员达到门限才可能继续转发，还要验证剩余带宽。

</details>

<a name="xqq-27945-4"></a>

### 第4章 · 网络安全基础与网络接入

ACL原理与配置

作业标题 3 条 · [关联学习 · 判断谁能出去和谁能管理](course-map.md#client-access-3)

**通配符 0.0.0.63 配合 10.1.2.64 能匹配 .128 吗？**

<details><summary>查看解析</summary>

不能。末六位可变，范围是 .64 至 .127。判断实际放行结果还要看调用 ACL 的功能。

</details>

<a name="xqq-27945-5"></a>

### 第5章 · 网络服务与应用

网络服务与应用

作业标题 3 条 · [关联学习 · 从地址租约找到解析器](course-map.md#client-access-1)

**客户端发出 DHCP Discover，跨网段服务器收不到，先查哪里？**

<details><summary>查看解析</summary>

在网关两侧对照请求。核实客户端 VLAN、网关中继目标和到服务器的路由，再沿回程查 Offer。

</details>

<a name="xqq-27945-6"></a>

### 第6章 · WLAN基础

WLAN原理与配置

作业标题 3 条 · [关联学习 · 分开验证无线和广域出口](course-map.md#client-access-2)

**FIT AP 已取得地址，为什么还要检查 AC 发现？**

<details><summary>查看解析</summary>

地址租约只说明 DHCP 成功。核对发现方式及返回的 AC 地址，再查管理网到 AC 的可达性和 CAPWAP 建链状态。

</details>

<a name="xqq-27945-7"></a>

### 第7章 · 广域网基础

广域网技术

作业标题 3 条 · [关联学习 · 分开验证无线和广域出口](course-map.md#client-access-2)

**PPP 的 LCP 已打开就能传 IPv4 吗？**

<details><summary>查看解析</summary>

如果协商了认证，先完成 PAP 或 CHAP。再看 IPCP 是否打开，最后验证 IP 连通性。

</details>

<a name="xqq-27945-8"></a>

### 第8章 · 网络管理与运维

网络管理与运维、AAA原理与配置

作业标题 6 条 · [关联学习 · 从两次计数算出平均速率](course-map.md#network-ops-1)

**SNMP 两次采样的入方向字节数相差 750 万，间隔 60 秒，平均速率多少？**

<details><summary>查看解析</summary>

先确认接口未重置、计数未回绕。差值乘 8 再除以 60，得到 1 Mbit/s。

</details>

<a name="xqq-27945-9"></a>

### 第9章 · IPv6基础

IPv6基础

作业标题 3 条 · [关联学习 · OSPF 邻接、LSDB 与选路](course-map.md#branch-routing-2)

**OSPFv3 邻接已建立，仍缺远端网段，下一步查什么？**

<details><summary>查看解析</summary>

分开查链路本地地址和业务前缀。核对对端前缀通告、相关 LSA 和本地 IPv6 路由表。

</details>

<a name="xqq-27945-10"></a>

### 第10章 · SDN与自动化基础

SDN与NFV概述、网络编程与自动化

作业标题 6 条 · [关联学习 · 给缺失的字段保留原因](course-map.md#network-ops-2)

**Python 巡检读取不到接口计数，可以补零吗？**

<details><summary>查看解析</summary>

补零会制造流量突降。保留缺失状态、采集时间和失败原因，只有两次有效采样才能计算差值。

</details>

<a name="xqq-27945-11"></a>

### 第11章 · 综合实验及考试

综合实验

作业标题 1 条 · [关联学习 · 先把一次失败拆成两个方向](course-map.md#fault-evidence-1)

**跨 VLAN 访问失败，如何提交最小复现实验？**

<details><summary>查看解析</summary>

写明源和目的地址、掩码及网关。依次记录本机到网关、网关到目标和反向测试，标出首次失败的位置。

</details>

<a name="xqq-79675"></a>

## HCIA 79675

<a name="xqq-79675-1"></a>

### 第1章 · 数据通信与网络基础

数据通信网络基础、网络参考模型、以太网交换基础、VLAN原理与配置、生成树协议、实现VLAN间通信、以太网链路聚合与交换机堆叠、集群

作业标题 21 条 · [关联学习 · 让两个楼层认出同一个 VLAN](course-map.md#office-vlan-1)

**同一 VLAN 中，交换机收到目的 MAC 未知的单播帧会做什么？**

<details><summary>查看解析</summary>

学习合法源 MAC，通常向该 VLAN 内除入端口外的其他可转发端口泛洪。收到回复后再查表验证。

</details>

<a name="xqq-79675-2"></a>

### 第2章 · 构建互联互通的IP网络

IP编址、IP路由基础、网络层协议、OSPF基础、华为VRP系统

作业标题 16 条 · [关联学习 · 静态与路由递归转发](course-map.md#branch-routing-1)

**目的 10.2.3.8 同时匹配已安装的 /16 和 /24，如何选？**

<details><summary>查看解析</summary>

转发查表取最长匹配，命中 /24。不同掩码的已安装路由无需先比较协议优先级。

</details>

<a name="xqq-79675-3"></a>

### 第3章 · 网络安全基础与网络接入

ACL原理与配置

作业标题 3 条 · [关联学习 · 判断谁能出去和谁能管理](course-map.md#client-access-3)

**按配置顺序匹配的 ACL 先允许整个子网，再拒绝其中一台主机，例外会生效吗？**

<details><summary>查看解析</summary>

不会。首次命中后停止匹配。把主机例外排在宽泛规则之前，并检查命中统计。

</details>

<a name="xqq-79675-4"></a>

### 第4章 · 网络服务与应用

网络服务与应用

作业标题 3 条 · [关联学习 · 从地址租约找到解析器](course-map.md#client-access-1)

**FTP 可以登录却无法列出目录，哪条连接值得检查？**

<details><summary>查看解析</summary>

控制连接可用。目录列表还要建立数据连接，核对主动或被动模式及协商出的地址和端口。

</details>

<a name="xqq-79675-5"></a>

### 第5章 · WLAN基础

WLAN原理与配置

作业标题 3 条 · [关联学习 · 分开验证无线和广域出口](course-map.md#client-access-2)

**AP 在线，终端关联成功却拿不到地址，检查哪个 VLAN？**

<details><summary>查看解析</summary>

先识别直接转发还是隧道转发，再沿实际出口查业务 VLAN 和 DHCP。管理 VLAN 正常只说明 AP 管理路径可用。

</details>

<a name="xqq-79675-6"></a>

### 第6章 · 应用层协议和网络管理

应用层协议、AAA原理与配置

作业标题 3 条 · [关联学习 · 判断谁能出去和谁能管理](course-map.md#client-access-3)

**用户登录成功但不能执行某条管理命令，AAA 哪一步最相关？**

<details><summary>查看解析</summary>

认证确认身份，授权决定允许的操作，计费记录活动。对照角色权限与授权结果。

</details>

<a name="xqq-79675-7"></a>

### 第7章 · IPv6基础

IPv6基础

作业标题 3 条 · [关联学习 · 用掩码确定要问谁](course-map.md#packet-path-2)

**2001:0db8:0000:0000:0001:0000:0000:000a 如何规范缩写？**

<details><summary>查看解析</summary>

写为 2001:db8::1:0:0:a。两段连续零等长时压缩靠前的一段，双冒号只能使用一次。

</details>

<a name="xqq-79675-8"></a>

### 第8章 · 广域网基础

广域网技术

作业标题 3 条 · [关联学习 · 分开验证无线和广域出口](course-map.md#client-access-2)

**CHAP 与 PAP 在链路上传输的认证内容有何差异？**

<details><summary>查看解析</summary>

PAP 传送口令，CHAP 用挑战值和共享秘密计算应答。链路认证本身不提供业务数据加密。

</details>

<a name="xqq-79675-9"></a>

### 第9章 · 综合实验及考试

综合实验

作业标题 1 条 · [关联学习 · 沿 VLANIF 追一次往返](course-map.md#office-vlan-2)

**单臂路由实验中，同 VLAN 通而跨 VLAN 不通，怎样缩小范围？**

<details><summary>查看解析</summary>

分别测试两个网关，核对交换机上行放行列表和子接口标签，再检查主机默认路由及回程。

</details>

<a name="xqq-81568"></a>

## HCIP 81568

<a name="xqq-81568-1"></a>

### 第1章 · 以太网高级交换技术

以太网交换安全、VLAN高级技术、RSTP原理与配置、MSTP原理与配置、交换机堆叠与集群

作业标题 15 条 · [关联学习 · 园区 MSTP 与 VRRP 联动](course-map.md#campus-ha-1)

**MSTP 中两台交换机域名相同，为何仍出现域边界？**

<details><summary>查看解析</summary>

核对修订级别和 VLAN 到实例的映射。比较配置摘要，再确定每个实例的根桥和转发端口。

</details>

<a name="xqq-81568-2"></a>

### 第2章 · OSPF协议原理与配置

OSPF路由基础、OSPF路由计算、OSPF特殊区域及其他特性

作业标题 9 条 · [关联学习 · OSPF 邻接、LSDB 与选路](course-map.md#branch-routing-2)

**OSPF 外部路由的 E1 与 E2 怎样计量？**

<details><summary>查看解析</summary>

E1 累加到转发目标的内部开销与外部度量。E2 先比较外部度量，相同时再比较内部开销，需满足其他选路条件。

</details>

<a name="xqq-81568-3"></a>

### 第3章 · ISIS协议原理与配置

IS-IS协议原理与配置

作业标题 3 条 · [关联学习 · IS-IS 的对照与排查](course-map.md#branch-routing-3)

**IS-IS 两台路由器区域地址不同，只启用 Level-1，能成为邻居吗？**

<details><summary>查看解析</summary>

不能。Level-1 需要共同的区域地址。跨区域可在双方支持 Level-2 的链路上检查二级邻接。

</details>

<a name="xqq-81568-4"></a>

### 第4章 · BGP协议原理与配置

BGP基础、BGP路径属性与路由反射器、BGP路由优选

作业标题 9 条 · [关联学习 · BGP 通告选路](course-map.md#path-policy-1)

**RR 反射了前缀，客户端为何仍不能使用该路由？**

<details><summary>查看解析</summary>

反射通常保留原下一跳。先查客户端到下一跳的递归路由，再核对策略和最优路径。

</details>

<a name="xqq-81568-5"></a>

### 第5章 · MPLS协议原理与配置

MPLS协议基础、LDP协议基础

作业标题 6 条 · [关联学习 · 沿着标签找到出口](course-map.md#tenant-wan-1)

**LDP 会话正常，能证明到远端 PE 的标签路径完整吗？**

<details><summary>查看解析</summary>

逐跳核对远端环回地址的 IGP 下一跳、下游标签绑定和实际转发表。会话状态只覆盖邻居关系。

</details>

<a name="xqq-81568-6"></a>

### 第6章 · MPLS VPN技术原理与配置

MPLS VPN技术原理

作业标题 3 条 · [关联学习 · 判断路由能否进入租户表](course-map.md#tenant-wan-2)

**两个租户使用相同前缀，RD 和 RT 各解决什么问题？**

<details><summary>查看解析</summary>

RD 让重叠前缀形成不同的 VPN 路由。RT 配合导入导出策略决定哪些租户表接收路由。

</details>

<a name="xqq-81568-7"></a>

### 第7章 · IPv6协议基础

IPv6概述与IPv6地址配置、ICMPv6和NDP

作业标题 6 条 · [关联学习 · 用掩码确定要问谁](course-map.md#packet-path-2)

**IPv6 主机知道同链路目标地址，如何获得对端 MAC？**

<details><summary>查看解析</summary>

正常以太网地址解析时，发送 NS 到目标的请求节点组播地址，检查返回的 NA 和邻居缓存。

</details>

<a name="xqq-81568-8"></a>

### 第8章 · 华为防火墙技术

华为防火墙技术

作业标题 3 条 · [关联学习 · 先把一次失败拆成两个方向](course-map.md#fault-evidence-1)

**有状态防火墙允许了首包，回程走另一台独立设备会怎样？**

<details><summary>查看解析</summary>

另一台可能缺少会话。对照两侧路由、会话表和丢弃记录，先确认实际回程。

</details>

<a name="xqq-81568-9"></a>

### 第9章 · 网络可靠性技术

VRRP协议、BFD协议

作业标题 6 条 · [关联学习 · 园区 MSTP 与 VRRP 联动](course-map.md#campus-ha-1)

**VRRP 主网关与 MSTP 根桥分居两台设备，业务一定中断吗？**

<details><summary>查看解析</summary>

可能仍能通信，但流量可能绕经互联链路。按 VLAN 画出到主网关的路径，核对切换前后负载。

</details>

<a name="xqq-81568-10"></a>

### 第10章 · IP组播协议

IP组播基础、IGMP原理、PIM协议原理与配置

作业标题 9 条 · [关联学习 · PIM 与 RPF 路径](course-map.md#live-video-2)

**已看到接收端 IGMP 报告，为什么还要查 PIM？**

<details><summary>查看解析</summary>

报告描述末跳成员关系。继续检查组播路由、朝向源或 RP 的 RPF 接口和出接口列表。

</details>

<a name="xqq-81568-11"></a>

### 第11章 · 大型WLAN组网部署

大型WLAN组网概述

作业标题 3 条 · [关联学习 · 无线漫游与接入认证](course-map.md#campus-ha-3)

**WLAN 冗余实验只记录备用 AC 接管时间够吗？**

<details><summary>查看解析</summary>

同时记录 AP 恢复、终端重关联或重认证、地址保持和业务中断时长，区分控制恢复与业务恢复。

</details>

<a name="xqq-81568-12"></a>

### 第12章 · 综合实验及考试

综合实验

作业标题 1 条 · [关联学习 · 核对同一条流选中的出口](course-map.md#fault-evidence-2)

**综合实验有双出口，如何证明指定业务实际走了预期出口？**

<details><summary>查看解析</summary>

固定源、目的及端口，记录策略命中与出口计数变化。切换后重复同一条流并单独检查返回路径。

</details>

<a name="xqq-85910"></a>

## HCIE 85910

<a name="xqq-85910-1"></a>

### 第1章 · 三大路由协议高级特性

IGP高级特性、BGP高级特性

作业标题 4 条 · [关联学习 · OSPF 邻接、LSDB 与选路](course-map.md#branch-routing-2)

**OSPF 外部 LSA 携带非零 FA，只有到 ASBR 的路由够吗？**

<details><summary>查看解析</summary>

还需通过区域内或区域间路径解析转发地址 FA。查到 ASBR 并不能替代这一步。

</details>

<a name="xqq-85910-2"></a>

### 第2章 · 网络安全技术

防火墙高级特性

作业标题 1 条 · [关联学习 · 先把一次失败拆成两个方向](course-map.md#fault-evidence-1)

**路由表命中目标，防火墙仍丢包，怎样证明原因？**

<details><summary>查看解析</summary>

用同一五元组和时间窗关联入出接口、安全区域、策略命中与会话记录。再核对地址转换前后的返回路径。

</details>

<a name="xqq-85910-3"></a>

### 第3章 · MPLS技术

MPLS和LDP基础-IP视频点回顾、MPLS VPN PE-CE之间的路由协议、MPLS VPN部署与应用、MPLS L3VPN跨域

作业标题 1 条 · [关联学习 · 沿着标签找到出口](course-map.md#tenant-wan-1)

**MPLS 的 Uniform 与 Pipe 模式对客户看到的 TTL 有何影响？**

<details><summary>查看解析</summary>

Uniform 将核心经过的跳数反映到内层 TTL。Pipe 将隧道 TTL 与内层分开，核心跳数通常对客户隐藏。

</details>

<a name="xqq-85910-4"></a>

### 第4章 · IPv6技术

IPv6路由协议、IPv6过渡技术

作业标题 1 条 · [关联学习 · OSPF 邻接、LSDB 与选路](course-map.md#branch-routing-2)

**双栈站点的 IPv4 访问正常，怎样单独验收 IPv6？**

<details><summary>查看解析</summary>

核对 AAAA 结果，指定 IPv6 源地址测试网关和远端，再检查前缀路由、邻居解析和回程。

</details>

<a name="xqq-85910-5"></a>

### 第5章 · QoS基本原理

QoS基本原理和实现

作业标题 0 条 · [关联学习 · QoS 分类与拥塞](course-map.md#live-video-3)

**出口未拥塞时语音很流畅，能证明 QoS 调度有效吗？**

<details><summary>查看解析</summary>

需要在可控实验中制造竞争流量，比较分类命中、队列丢弃和语音时延抖动，保留无策略基线。

</details>

<a name="xqq-85910-6"></a>

### 第6章 · 园区网技术

VXLAN与园区网络虚拟化

作业标题 0 条 · [关联学习 · 选对隧道两端的地址](course-map.md#dc-fabric-1)

**两个 VTEP 的环回地址互通，同一二层业务仍不通，查什么？**

<details><summary>查看解析</summary>

核对两端业务到 VNI 的映射、远端 MAC 学习和隧道转发。再用不同长度的报文验证封装后的 MTU。

</details>

<a name="xqq-85910-7"></a>

### 第7章 · 广域互联技术

广域互联关键VPN技术详解、SDWAN解决方案、LAN-WAN融合往期录播

作业标题 0 条 · [关联学习 · 记录基线，选出可独立验证的试点](course-map.md#safe-cutover-2)

**SD-WAN 迁移时如何判断试点可以扩容？**

<details><summary>查看解析</summary>

对照迁移前的丢包、时延和应用成功率，在主链路正常及故障两种状态下测试。达到预设回退阈值就暂停扩容。

</details>

<a name="xqq-85910-8"></a>

### 第8章 · 广域技术

Segment Routing、SRv6

作业标题 0 条 · [关联学习 · 用业务流验证 SRv6 策略](course-map.md#tenant-wan-3)

**SRv6 策略已创建，如何证明目标流真的进入策略？**

<details><summary>查看解析</summary>

先查业务匹配与引流计数，再对照活动段列表、当前目的 SID 和端点行为，最后验证出口业务。

</details>

<a name="xqq-85910-9"></a>

### 第9章 · NAC-网络准入控制

网络准入控制、业务随行

作业标题 0 条 · [关联学习 · 无线漫游与接入认证](course-map.md#campus-ha-3)

**NAC 认证成功后换接入点，如何验证业务随行？**

<details><summary>查看解析</summary>

对照迁移前后的身份、授权组与策略结果，分别测试应允许和应禁止的业务，并保留命中记录。

</details>

<a name="xqq-85910-10"></a>

### 第10章 · 自动化编程

python基础部分、自动化高级部分

作业标题 0 条 · [关联学习 · 分开判断业务告警和采集健康](course-map.md#network-ops-3)

**批量采集有三台超时，能直接宣布其接口故障吗？**

<details><summary>查看解析</summary>

超时只说明采集未完成。分别报告采集成功率与有效样本中的业务异常，复查管理通道并保留失败设备清单。

</details>

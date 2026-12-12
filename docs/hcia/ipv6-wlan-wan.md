---
id: hcia-ipv6-wlan-wan
title: IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道深度解析
track: hcia
type: topic
status: stable
rfc: ["RFC 8200", "RFC 4861", "RFC 4862", "RFC 5415"]
tags: ["hcia", "ipv6", "ndp", "slaac", "wlan", "capwap", "pppoe", "packet-flow", "vrp"]
poster: ipv6-ndp
legacy_sources: ["HCIA/lessons/ipv6-*.md", "HCIA/lessons/nd-*.md", "HCIA/lessons/slaac-*.md", "HCIA/lessons/wlan-*.md", "HCIA/lessons/capwap-*.md", "HCIA/lessons/ppp-*.md"]
---

# IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道深度解析

> 核心结论：IPv6（RFC 8200）将基本报头精简为 **固定 40 字节** 并取消广播，以 **ICMPv6 NDP（Next Header `58`、Hop Limit 强制 `255`）** 统一实现 DAD 查重、**RS/RA 无状态配置（SLAAC）** 与地址解析。华为设备默认启用 `ipv6 nd ra halt` 抑制 RA，部署 SLAAC 必须显式执行 **`undo ipv6 nd ra halt`**。文末同步汇总 **WLAN CAPWAP 双隧道** 与 **PPPoE 4 步发现** 速查。

## 1. 协议定位与参考拓扑

**NDP（RFC 4861）** 封装于 ICMPv6 内，替代 IPv4 ARP、ICMP 路由发现与重定向。终端先生成链路本地地址（`fe80::/10`）并通过 DAD，再依 RA 中的 `/64` 前缀与 **`M / O / A / L`** 位决定 SLAAC 或 DHCPv6（RFC 4862）。下文图示用 `fe80::10` / `2001:db8:10::10` 简化接口 ID（EUI-64 计算见第 2 节末尾）。

| 设备角色 | 接口与二层特性 | 关键 IPv6 / MAC 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| PC1 IPv6 终端 | 接 SW1 `GE0/0/1`（VLAN 10） | `5489-9810-0010` · `fe80::10` · SLAAC 后 `2001:db8:10::10/64` | DAD、发 RS 请求前缀并经 NS/NA 解析 MAC |
| SW1 接入交换机 | VLAN 10（可选 MLD Snooping） | 纯二层转发，识别 `33-33-xx-xx-xx-xx` 组播 MAC | 透传或按 MLD 表精准转发 NDP 组播 |
| R1 IPv6 网关 | `GE0/0/0` 连 VLAN 10 | `4C1F-CC10-0001` · `fe80::1` · `2001:db8:10::1/64` | `undo ipv6 nd ra halt` 回复 RA 宣告 `/64` |
| Host2 对端主机 | 同 VLAN 10 网段 | `5489-9820-0020` · `2001:db8:10::20/64` | 监听 `ff02::1:ff00:20`，单播应答 NA |

## 2. 报文数据流动与封装演变

下方交互视图逐步展示 PC1 完成 DAD、SLAAC 获取全球单播地址并解析 Host2 MAC 的 5 步闭环；点击 **故障拦截** 可复现漏配 `undo ipv6 nd ra halt` 时 R1 静默不回 RA 的经典故障。

<PacketFlowPoster protocol="ipv6-ndp" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 IPv6 终端 (fe80::10)"
    participant SW1 as "SW1 接入交换机 (MLD)"
    participant R1 as "R1 IPv6 网关 (2001:db8:10::1/64)"
    participant Host2 as "Host2 对端主机 (2001:db8:10::20)"

    PC1->>SW1: "1. DAD NS (Type=135, Src=::, Dst=ff02::1:ff00:10)"
    PC1->>R1: "2. RS (Type=133, Src=fe80::10, Dst=ff02::2, HL=255)"
    Note over R1: "已配 undo ipv6 nd ra halt -> 封装 2001:db8:10::/64"
    R1-->>PC1: "3. RA (Type=134, Dst=ff02::1, M=0 O=0 A=1 L=1)"
    PC1->>Host2: "4. 地址解析 NS (Type=135, Dst=ff02::1:ff00:20, 含 SLLAO)"
    Host2-->>PC1: "5. 单播 NA (Type=136, S=1 O=1, TLLAO 5489-9820-0020)"
```

| 阶段 | 方向 | 源 / 目的 IPv6（组播 MAC） | ICMPv6 类型与关键参数 | 结果 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `PC1 → SW1` | `:: → ff02::1:ff00:10`（`3333-FF00-0010`） | `NS` (`135`) · `Target=fe80::10` · 无 SLLAO | 无冲突，`fe80::10` 转 `Preferred` |
| 2 | `PC1 → R1` | `fe80::10 → ff02::2`（`3333-0000-0002`） | `RS` (`133`) + SLLAO · `HL=255` | 触发链路内路由器立即回 RA |
| 3 | `R1 → PC1` | `fe80::1 → ff02::1`（`3333-0000-0001`） | **`RA` (`134`) · `2001:db8:10::/64` · `M=0 O=0 A=1 L=1`** | 生成 GUA，默认路由指向 `fe80::1` |
| 4 | `PC1 → Host2` | `::10 → ff02::1:ff00:20`（`3333-FF00-0020`） | `NS` (`135`) · `Target=::20` + SLLAO | PC1 建 `INCOMPLETE` 项 |
| 5 | `Host2 → PC1` | `2001:db8:10::20 → ::10`（单播） | `NA` (`136`) · `R=0 S=1 O=1` + TLLAO | 邻居项迁入 **`REACHABLE`** 互通 |

### ICMPv6 NDP 五报文与 M / O / A 标志位决策

| 报文 | Type（HEX） | 替代 IPv4 机制 | 核心用途 |
| :--- | :---: | :--- | :--- |
| **RS** | `133`（`0x85`） | ICMP Router Solicitation | 上线向 `ff02::2` 主动催发 RA |
| **RA** | `134`（`0x86`） | ICMP Router Advertisement | 向 `ff02::1` 通告前缀、MTU、网关与 `M/O` 位 |
| **NS** | `135`（`0x87`） | ARP Request / 免费 ARP | **地址解析**、**DAD 查重**与 **NUD 不可达检测** |
| **NA** | `136`（`0x88`） | ARP Reply / 免费 ARP | 应答 NS 返回链路层 MAC，或宣告 MAC 变更 |
| **Redirect** | `137`（`0x89`） | ICMPv4 Redirect | 通告同链路更优下一跳 |

| `M` 位 | `O` 位 | `A` 位 | 获取方式 | 典型场景 |
| :---: | :---: | :---: | :--- | :--- |
| `0` | `0` | `1` | **纯 SLAAC**（前缀来自 RA，可选 RDNSS 发 DNS） | IoT、Android（不支持有状态 DHCPv6） |
| `0` | `1` | `1` | **无状态 DHCPv6**（SLAAC 配地址，DHCPv6 发 DNS） | 自动编址且下发内网 DNS 的园区网 |
| `1` | `0`/`1` | `0` | **有状态 DHCPv6**（地址与 DNS 均由服务器分配） | 强审计办公网（默认网关仍来自 RA） |

> EUI-64 计算示例：PC1 MAC `5489-9810-0010` → 中间插入 `FF:FE` 得 `54:89:98:FF:FE:10:00:10` → 首字节 `0x54`（`0101 0100`）第 **7** 位（U/L 位）取反得 `0x56`（`0101 0110`）→ 接口 ID **`5689:98ff:fe10:10`**，拼接 `/64` 即 `2001:db8:10::5689:98ff:fe10:10`。

## 3. 关键报文逐字段解析

> 线速帧摘要（Step 3 IPv6 固定 40B 首部 + RA）：`Eth(4C1F-CC10-0001 → 3333-0000-0001, 0x86DD) | IPv6(Ver=6, TC=0, FL=0, Len=56B, Next=58, HL=255, fe80::1 → ff02::1) | RA(134, M=0 O=0) | PIO(2001:db8:10::/64, L=1 A=1)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L2 以太网 | `EtherType` | 2B | `0x86DD` | `86 DD` | 标识 IPv6（IPv4 为 `0x0800`） |
| L3 IPv6 | `Version` | 4 bit | `6` | `6`（首字节高 4 位） | 与 TC、FL 共占前 4B `60 00 00 00` |
| L3 IPv6 | `Traffic Class` | 8 bit | `0` | `00` | 等效 IPv4 DSCP/ECN，承载 QoS |
| L3 IPv6 | `Flow Label` | 20 bit | `0x00000` | `0 00 00` | 标识同业务流辅助 ECMP 负载分担 |
| L3 IPv6 | `Payload Length` | 2B | `56` B | `00 38` | **不含 40B 基本头**，仅计扩展头与载荷 |
| L3 IPv6 | `Next Header` | 1B | `58`（ICMPv6） | `3A` | 指向扩展头或上层协议（TCP=`6`、UDP=`17`） |
| L3 IPv6 | **`Hop Limit`** | 1B | **`255`**（强制） | **`FF`** | 替代 TTL；NDP 非 `255` 直接丢弃防伪造 |
| L3 IPv6 | `Source Address` | 16B | `fe80::1` | `FE 80 ... 00 01` | RA 必用接口 LLA 作源供主机写默认路由 |
| L3 IPv6 | `Dst Address` | 16B | `ff02::1` | `FF 02 ... 00 01` | IPv6 基本头**无校验和**且途中**不分片** |
| ICMPv6 RA | **`Type / Flags`** | 3B | **`134` / `M=0 O=0`** | **`86 00` / `00`** | **截断点**：默认 `ipv6 nd ra halt` 抑制发送 |
| Opt 3 PIO | `Prefix / L,A` | 32B | `2001:db8:10::/64` | `03 04 40 C0 20 01 0D B8 00 10 ...` | `0x40`=`/64`，`0xC0` 表示 `L=1` 且 `A=1` |

### WLAN CAPWAP 双隧道（RFC 5415）与 PPPoE 发现速览

Fit AP 与 AC 通过 **CAPWAP** 建立 **控制隧道（UDP `5246`）** 与 **数据隧道（UDP `5247`）**；跨三层上线时 DHCP 需下发 **Option 43**（`sub-option 3 ascii <AC-IP>`）通告 AC 地址。

| WLAN 转发模式 | 业务数据流向 | 核心特点 |
| :--- | :--- | :--- |
| **直接转发（本地）** | AP 本地剥离 802.11 转 802.3 直送交换机业务 VLAN | 效率高、省 AC 带宽；沿途需放行业务 VLAN |
| **隧道转发（集中）** | AP 封装 802.11 进 **UDP `5247`** 送 AC 统一转发 | 便于集中审计隔离；大流量易成 AC 瓶颈 |

| PPPoE 阶段 | 方式 | EtherType / Code | 作用 |
| :---: | :---: | :---: | :--- |
| **1. PADI** | 广播 | `0x8863` / `0x09` | 客户端发现宽带接入服务器（BRAS） |
| **2. PADO** | 单播 | `0x8863` / `0x07` | BRAS 返回服务名与 MAC |
| **3. PADR** | 单播 | `0x8863` / `0x19` | 客户端选定 BRAS 请求会话 |
| **4. PADS** | 单播 | `0x8863` / `0x65` | 分配 **Session ID**，切入 `0x8864` PPP 协商 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（IPv6 网关与 SLAAC · AR / S5700）]
# 进入系统视图
system-view
# 全局使能 IPv6 单播转发
ipv6
# 进入 VLAN 10 网关接口视图
interface GigabitEthernet0/0/0
 # 接口视图下启用 IPv6 协议栈
 ipv6 enable
 # 配置固定链路本地地址作终端默认网关
 ipv6 address fe80::1 link-local
 # 配置全球单播地址与 /64 前缀（SLAAC 强制要求）
 ipv6 address 2001:db8:10::1 64
 # 取消华为默认 RA 抑制（M/O 位默认 0，即纯 SLAAC；需 DHCPv6 发 DNS 再开 other-flag）
 undo ipv6 nd ra halt
# 退出接口视图
quit
# 配置指向出口下一跳的 IPv6 默认路由
ipv6 route-static :: 0 2001:db8:ffff::1
```

```text [VRP 8（IPv6 网关与 SLAAC · 含 commit）]
# 进入系统视图
system-view
# 进入终端网关接口（CE 物理口先配 undo portswitch）
interface GigabitEthernet0/0/0
 # 接口下使能 IPv6 协议栈
 ipv6 enable
 # 配置链路本地地址 fe80::1
 ipv6 address fe80::1 link-local
 # 配置全球单播地址与 /64 前缀
 ipv6 address 2001:db8:10::1 64
 # 取消默认 RA 发送抑制以启用 SLAAC
 undo ipv6 nd ra halt
# 退出接口视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [扩展（Fit AP / CAPWAP 与 PPPoE · 含 commit）]
# 在管理网段 DHCP 地址池（ip pool ap-mgmt）下发 Option 43 通告 AC 源 IP
option 43 sub-option 3 ascii 10.1.100.1
# 指定 AC 建立 CAPWAP 双隧道（UDP 5246/5247）的源接口
capwap source interface Vlanif100
# 进入 WLAN 视图配置安全、SSID 与 VAP 模板
wlan
 # 创建 WPA-WPA2 AES 安全模板
 security-profile name sec-corp
  # 设置预共享密钥与 AES 加密
  security wpa-wpa2 psk pass-phrase Wlan@2026! aes
 # 退出安全模板
 quit
 # 创建 SSID 模板
 ssid-profile name ssid-corp
  # 指定广播无线名称
  ssid Corp-WiFi
 # 退出 SSID 模板
 quit
 # 创建 VAP 虚拟接入点模板
 vap-profile name vap-corp
  # 隧道转发走 UDP 5247（本地转发改 direct-forward）
  forward-mode tunnel
  # 绑定无线业务 VLAN 101
  service-vlan vlan-id 101
  # 引用安全模板 sec-corp
  security-profile sec-corp
  # 引用 SSID 模板 ssid-corp
  ssid-profile ssid-corp
 # 退出 VAP 模板
 quit
 # 在 AP 组下发 VAP（上线后用 ap-id 1 ap-mac <mac> 划入 ap-floor1）
 ap-group name ap-floor1
  # 在 WLAN 1 全部射频应用 vap-corp
  vap-profile vap-corp wlan 1 radio all
 # 退出 AP 组
 quit
# 退出 WLAN 视图
quit
# 在 dialer-rule 视图允许 IPv4 流量触发 PPPoE 拨号
dialer-rule 1 ip permit
# 创建逻辑拨号口 Dialer1
interface Dialer1
 # 链路层封装为 PPP 协议
 link-protocol ppp
 # 配置运营商 CHAP 用户名
 ppp chap user isp-user@huawei
 # 配置运营商 CHAP 加密口令
 ppp chap password cipher Isp@2026!
 # 通过 IPCP 动态协商公网 IP
 ip address ppp-negotiate
 # 设置触发拨号用户名
 dialer user isp-user
 # 绑定拨号捆绑组 1
 dialer bundle 1
 # 关联 dialer-rule 1
 dialer-group 1
 # 扣除 8B PPPoE+PPP 头将 MTU 调为 1492
 mtu 1492
# 退出 Dialer1 视图
quit
# 在广域网物理口绑定 PPPoE 拨号组
interface GigabitEthernet0/0/1
 # 关联 Dialer bundle 1 发起 PADI/PADO/PADR/PADS
 pppoe-client dial-bundle-number 1
# 退出物理口视图
quit
# 默认路由指向 Dialer1 接口
ip route-static 0.0.0.0 0.0.0.0 Dialer1
# VRP 8 平台提交候选配置生效（VRP 5 立即生效）
commit
```

```text [验证与排障命令]
# 检查接口 IPv6 地址及是否显示 ND RAs are halted
display ipv6 interface GigabitEthernet0/0/0
# 查看 NDP 动态邻居表（REACHABLE / STALE）
display ipv6 neighbors
# 验证到 Host2 的 IPv6 连通性
ping ipv6 2001:db8:10::20
# 查看 Fit AP 在线状态（nor 表示正常，隧道用 display capwap configuration）
display ap all
# 查看 PPPoE 会话状态与分配的 Session ID
display pppoe-client session summary
```

:::

```text [预期正常回显摘要（示例）]
# display ipv6 interface GE0/0/0：2001:DB8:10::1  |  FE80::1  |  ND RAs are sent
# display ipv6 neighbors：2001:DB8:10::20  5489-9820-0020  120  D  GE0/0/0  REACHABLE
# display ap all：1  00e0-fc10-0001  ap-floor1  10.1.100.11  nor
# display pppoe-client session summary：Bundle 1  Dialer1  GE0/0/1  0x1A2B  UP
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障报文特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| PC1 仅有 `fe80::10`，无全球单播地址 | Step 3 RA | 显示 `ND RAs are halted`，R1 静默不回 RA | `display ipv6 interface GE0/0/0` | 执行 `undo ipv6 nd ra halt`（VRP 8 加 `commit`） |
| R1 已发 RA，终端仍不生成 GUA | Step 3 PIO | 前缀非 `/64`（如 `/96`）或 PIO 中 `A=0` | `display ipv6 interface GE0/0/0` | 改为 `/64` 前缀并保持 `A=1` |
| 接口地址标记 `DUPLICATE` 无法通信 | Step 1 DAD | 同链路节点占用同地址并回 DAD `NA` (`136`) | `display ipv6 interface brief` | 修正重复地址后重启接口重做 DAD |
| 跨三层 Fit AP 无法上线或卡 `idle` | CAPWAP | 缺 Option 43、`capwap source` 或拦 UDP `5246/5247` | `display capwap configuration` | 补配 Option 43 并放行 UDP `5246/5247` |
| PPPoE `UP` 能通小包，大网页打不开 | WAN MTU | 未扣 8B PPPoE 开销，1500B 分片黑洞丢包 | `display interface Dialer1` | 配 `mtu 1492` 并加 `tcp adjust-mss 1452` |

```mermaid
flowchart TD
    S["PC1 无法 SLAAC 获取 IPv6 或不通 Host2"] --> C1{"display ipv6 interface brief 网关双 up?"}
    C1 -- "否" --> F1["查全局 ipv6、接口 ipv6 enable 与物理链路"]
    C1 -- "是" --> C2{"display ipv6 interface 显示 ND RAs are halted?"}
    C2 -- "是" --> F2["补配 undo ipv6 nd ra halt 并提交 commit"]
    C2 -- "否" --> C3{"RA 前缀为 /64 且标志位 A=1?"}
    C3 -- "否" --> F3["调整为 /64 前缀，确认未误关 A 位"]
    C3 -- "是" --> C4{"display ipv6 neighbors 为 REACHABLE?"}
    C4 -- "否" --> F4["查 MLD / ND Snooping 或防火墙拦 ICMPv6"]
    C4 -- "是" --> F5["排查默认路由 ::/0 与 IPv6 ACL 策略"]
```

### 考证与面试自测

1. **为何 RFC 4861 强制所有 NDP 报文 `Hop Limit = 255`？**
   每经一跳路由转发 `Hop Limit` 减 `1`；接收端若收到 `Hop Limit ≠ 255` 即可判定报文来自链路外部伪造源，直接丢弃。
2. **纯有状态 DHCPv6（`M=1, A=0`）时，为何仍不能保留 `ipv6 nd ra halt`？**
   因为 DHCPv6 **不下发默认网关**，终端仍需依靠网关 RA 报文的源链路本地地址（如 `fe80::1`）生成默认路由 `::/0`。
3. **隧道转发模式下防火墙只放行 UDP `5246` 而阻断 UDP `5247` 会怎样？**
   控制隧道正常，AP 显示 **`nor`（在线）** 且可广播 SSID；但数据隧道中断，终端连上 Wi-Fi 后无法取地址或访问业务网。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/ipv6-*.md` | `archive/HCIA/lessons/ipv6-*.md` | IPv6 报头与编址 | 40B 首部 HEX 与 EUI-64 计算已融入第 2–3 节 |
| `HCIA/lessons/nd-*.md`, `slaac-*.md` | `archive/HCIA/lessons/...` | NDP 与 SLAAC | 5 报文矩阵、M/O/A 表与 `ra halt` 闭环已融入第 2–5 节 |
| `HCIA/lessons/wlan-*.md`, `capwap-*.md` | `archive/HCIA/lessons/...` | WLAN CAPWAP | 双隧道端口、转发模式与 AC 配置已融入第 3–4 节 |
| `HCIA/lessons/ppp-*.md` | `archive/HCIA/lessons/ppp-*.md` | PPP / PPPoE | 4 步发现表与 CHAP / MTU 1492 已融入第 3–5 节 |

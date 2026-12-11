---
id: hcie-vxlan-evpn-fabric
title: VXLAN 封装与 BGP EVPN 控制面深度解析
track: hcie
type: topic
status: stable
rfc:
  - RFC 7348
  - RFC 7432
  - RFC 8365
tags:
  - hcie
  - vxlan
  - evpn
  - spine-leaf
  - type-2
  - anycast-gateway
  - packet-flow
  - vrp
poster: vxlan
legacy_sources:
  - HCIE/01-高级协议与网络架构.md
---

# VXLAN 封装与 BGP EVPN 控制面深度解析

> 核心结论：VXLAN（MAC-in-UDP）在原始以太网帧外追加 **50 字节** 外层封装（14B Eth + 20B IPv4 + 8B UDP 目的端口 **`4789`** + 8B VXLAN 头含 **24-bit VNI**，突破传统 VLAN `4094` 上限）；引入 **MP-BGP EVPN（`AFI=25, SAFI=70`）** 后，**控制面路由通告方向（`VM1 → Leaf1 → Spine RR → Leaf2`）与数据面 VXLAN 封装方向（`Leaf2 → Spine → Leaf1 → VM1`）严格相反**，消除数据面未知单播泛洪依赖。

::: tip 平台版本说明
VXLAN + BGP EVPN 在华为体系中以 **CloudEngine 数据中心交换机（VRP 8）** 为主流与 HCIE-Datacom 官方实验平台；在 **VRP 5 园区交换机** 上仅高端型号（如 S5731-H / S6730-H 等支持款）提供同类 EVPN VXLAN 特性，命令整体基于 `bridge-domain` 与 `interface Nve1`，但无需执行 `commit`。
:::

## 1. 协议定位与参考拓扑

Underlay 层采用 **Spine-Leaf 全三层 IP 架构**（OSPF / IS-IS / EBGP 打通所有 VTEP `LoopBack0 /32` 路由并启用 ECMP）；Overlay 层以 Leaf 作为 **NVE / VTEP**（隧道端点），在 **Bridge-Domain（BD）** 内以 `1:1` 映射 `L2VNI`，Spine 兼任 `l2vpn-family evpn` **路由反射器（RR）** 且无需感知任何租户 BD 或 MAC 表。

| 设备角色 | 关键接口 / Loopback0 | 核心 Overlay 参数 | 双平面职责说明 |
| :--- | :--- | :--- | :--- |
| VM1（租户主机） | 接入 Leaf1 `GE1/0/1.10` | `10.1.10.11/24` · MAC `5489-98C1-0011` · VLAN 10 | 普通以太网终端，无感知 VXLAN 封装 |
| Leaf1（VTEP 1） | `Nve1` 源 `10.10.1.1/32` | `BD 10 ⇄ VNI 10010` · `RD 10.10.1.1:10` · `ERT 10:10` | 控制面发 Type-2/Type-3 路由；数据面**解封装 VXLAN** 交付 VM1 |
| Spine（骨干 + RR） | `LoopBack0 10.10.0.1/32` | `l2vpn-family evpn` 反射器（`undo policy vpn-target`） | 控制面反射 EVPN 路由；数据面仅按外层 IP + UDP 源端口哈希做 ECMP 转发 |
| Leaf2（VTEP 2） | `Nve1` 源 `10.10.2.2/32` | `BD 10 ⇄ VNI 10010` · `RD 10.10.2.2:10` · `IRT 10:10` | 控制面核验 `ERT ∩ IRT` 写入远端 MAC；数据面**封装 VXLAN（VNI 10010）** |

## 2. 报文数据流动与封装演变

下方双平面海报同步呈现**顶部控制面（向右 `VM1 → Leaf1 → Spine RR → Leaf2`）**与**底部数据面（向左 `Leaf2 → Spine → Leaf1 → VM1`）**的反向流动；切换 **故障拦截** 可模拟 Leaf2 入向 EVPN `vpn-target` 错配为 `10:20` 导致 Type-2 路由被拒收的场景。

<PacketFlowPoster protocol="vxlan" />

```mermaid
flowchart LR
    VM1["VM1 租户主机 (5489-98C1-0011)"]
    L1["Leaf1 VTEP (10.10.1.1 · VNI 10010)"]
    SP["Spine 脊节点 (Underlay + EVPN RR)"]
    L2["Leaf2 VTEP (10.10.2.2 · IRT 10:10)"]

    VM1 -- "控制面1: 本地 ARP/MAC (VLAN 10)" --> L1
    L1 -- "控制面2: EVPN Type-2 + VNI 10010 + ERT 10:10" --> SP
    SP -- "控制面3: RR 反射 (保留 NH=10.10.1.1)" --> L2

    L2 == "数据面4: RT通过 -> 封装 UDP 4789 + VNI 10010" ==> SP
    SP == "数据面5: Underlay 外层 IP + ECMP 转发" ==> L1
    L1 == "数据面6: 解封装 50B -> BD 10 交付 VM1" ==> VM1
```

| 阶段 | 平面与方向 | 入站封装 | 节点动作 | 出站封装 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | 控制面 `VM1 → Leaf1` | 标准以太网 / ARP 帧（VLAN 10） | 二层子接口 `GE1/0/1.10` 剥 VLAN 送入 `BD 10`，学习本地 MAC/ARP | 本地 BD MAC/ARP 表项 |
| 2 | 控制面 `Leaf1 → Spine` | 本地 MAC `5489-98C1-0011` + IP | 封装 **BGP EVPN Type-2** 路由（携带 `L2VNI=10010`、`ERT 10:10`） | `MP_REACH_NLRI (AFI=25, SAFI=70)` |
| 3 | 控制面 `Spine → Leaf2` | TCP 179 EVPN Update | Spine RR 关闭 RT 过滤并反射，**保持 `NextHop=10.10.1.1` 不变** | 抵达 Leaf2 EVPN 进程 |
| 4 | 数据面 `Leaf2 → Spine` | VM2 发往 VM1 的原始以太网帧 | 核验 `ERT ∩ IRT` 通过，查远端 MAC 表追加 **50B VXLAN/UDP/IP/Eth 外层头** | `[Outer Eth][IP 2.2→1.1][UDP 49152→4789][VNI 10010][Inner Eth]` |
| 5 | 数据面 `Spine → Leaf1` | VXLAN-in-UDP 封装帧 | 仅查外层 `10.10.1.1/32` 路由表，按外层 **UDP 源端口哈希** 做 ECMP | 转发至 Leaf1 互联口 |
| 6 | 数据面 `Leaf1 → VM1` | VXLAN 封装帧（`Dport=4789`） | 剥离 50B 外层头，据 `VNI 10010` 映射到 `BD 10`，查 MAC 表还原 VLAN 10 发出 | 原始以太网帧交付 VM1 |

### 高频 BGP EVPN 路由类型速查（RFC 7432 / 8365）

| 路由类型 | 名称 | 核心携带字段 | 工程作用 |
| :---: | :--- | :--- | :--- |
| **Type-2** | MAC/IP Advertisement Route | MAC、可选 IP、L2VNI（跨网段对称 IRB 含 L3VNI）、ESI | 通告主机 MAC（替代泛洪学习）、通告 ARP（ARP 广播抑制）及 **IRB 32 位主机路由** |
| **Type-3** | Inclusive Multicast Ethernet Tag（IMET） | 源 VTEP IP（Originating Router IP）、L2VNI、PMSI Tunnel | **自动发现远端 VTEP 并构建 BUM 头端复制列表**（替代手工 `peer`） |
| **Type-5** | IP Prefix Route | IP 网段前缀 + 掩码、L3VNI、GW IP | 在对称 IRB 架构中通告外部网段路由（等价于传统 VPNv4 前缀） |

## 3. 关键报文逐字段解析

### 3.1 VXLAN 外层封装逐字段结构（Leaf2 → Spine，Step 4）

> 线速帧摘要：`Outer Eth(14B) | Outer IPv4(10.10.2.2 → 10.10.1.1, Proto=17) | Outer UDP(49152 → 4789) | VXLAN(Flags=0x08, VNI=10010) | Inner Eth(VM2 → VM1)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| 外层 L3 | `Src / Dst IP` | 8B | `10.10.2.2 → 10.10.1.1` | `0A 0A 02 02 0A 0A 01 01` | 源/目的为两端 **NVE1 `source` 地址**（须 Underlay 可达） |
| 外层 L3 | `Protocol` | 1B | `17`（UDP） | `11` | 表明外层传输层载荷为 UDP |
| 外层 L4 | `UDP Src Port` | 2B | `49152`（动态流哈希 `49152–65535`） | `C0 00` | 由内层五元组哈希生成，解决多条 Spine 链路 **ECMP 负载不均** |
| 外层 L4 | `UDP Dst Port` | 2B | **`4789`**（RFC 7348 标准） | `12 B5` | 接收端 Leaf 据此识别 VXLAN 封装并交隧道解封装引擎 |
| VXLAN 头 | `Flags` | 1B | `0x08`（二进制 `00001000`，`I=1`） | `08` | `I` 位（第 5 位）必须置 `1` 表示 VNI 有效，其余保留位置 `0` |
| VXLAN 头 | `Reserved (前 / 后)` | 3B + 1B | 全 `0` | `00 00 00` / `00` | RFC 7348 规定发送置零、接收忽略 |
| VXLAN 头 | **`VNI`** | 3B（24 bit） | **`10010`**（最多约 1677 万） | **`00 27 1A`** | 标识租户二层广播域（L2VNI）或三层 VPN（L3VNI），完整 8B 头为 `08 00 00 00 00 27 1A 00` |
| 控制面 RT | **`EVPN RT`** | 8B | **`ERT 10:10 ∩ IRT 10:10`** | `00 0A == 00 0A` | **高频截断点**：扩展团体无交集时 Type-2 与 Type-3 路由均被入向丢弃 |
| 控制面头 | `AFI / SAFI / Encap` | 2B+1B+2B | `25 / 70` · `VXLAN (8)` | `00 19 46` / `00 08` | 标识 BGP EVPN 地址族及数据面隧道封装类型为 VXLAN |

> MTU 规划提示：外层新增 `14 + 20 + 8 + 8 = 50` 字节（若 Underlay 互联带单层 802.1Q Tag 则为 `54` 字节），现网部署 VXLAN 时务必将所有 Leaf / Spine Underlay 接口 MTU 调大至 **`1600` 字节以上**（数据中心常用 `9216` Jumbo Frame），并避免外层 IP 分片。

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 8（Leaf1 标准配置 · CloudEngine CE 主流平台）]
# === 1. 全局开启 EVPN Overlay 特性 ===
# 进入系统视图
system-view
# 全局使能基于 BGP EVPN 的 VXLAN 控制面能力
evpn-overlay enable

# === 2. 创建广播域 BD 10、映射 VNI 10010 并绑定 EVPN 实例 ===
# 创建并进入二层广播域 bridge-domain 10
bridge-domain 10
 # 将广播域 BD 10 一对一映射至二层 VXLAN VNI 10010
 vxlan vni 10010
 # 在 BD 10 内创建并进入关联的 EVPN 实例视图
 evpn
  # 配置本地唯一路由区分符 RD（推荐 VTEP-IP:BD-ID）
  route-distinguisher 10.10.1.1:10
  # 配置出向扩展团体属性 ERT 为 10:10，随 Type-2/Type-3 发布
  vpn-target 10:10 export-extcommunity
  # 配置入向扩展团体属性 IRT 为 10:10，需与远端 Leaf ERT 有交集
  vpn-target 10:10 import-extcommunity
 # 退出 BD EVPN 实例视图
 quit
# 退出 BD 10 视图
quit

# === 3. 创建业务接入二层子接口并关联网桥域 ===
# 创建面向 VM1 的二层流封装子接口 GE1/0/1.10
interface GE1/0/1.10 mode l2
 # 匹配终端发来的外层 IEEE 802.1Q VLAN 10 数据帧
 encapsulation dot1q vid 10
 # 入向剥离单层 VLAN 10 标签以纯以太网帧进入 VXLAN 隧道（出向自动还原）
 rewrite pop single
 # 将该二层子接口绑定至广播域 BD 10
 bridge-domain 10
# 退出二层子接口视图
quit

# === 4. 创建 NVE 隧道端点并启用 BGP EVPN 自动发现 ===
# 创建并进入逻辑网络虚拟化边缘接口 Nve1
interface Nve1
 # 指定本地 LoopBack0 地址 10.10.1.1 作为源 VTEP IP
 source 10.10.1.1
 # 声明 VNI 10010 通过 BGP EVPN Type-3 路由自动生成头端复制列表
 vni 10010 head-end peer-list protocol bgp
# 退出 Nve1 接口视图
quit

# === 5. 与 Spine 路由反射器建立 BGP EVPN 邻居 ===
# 进入 BGP AS 65000 进程视图
bgp 65000
 # 手工指定稳定的 BGP Router ID
 router-id 10.10.1.1
 # 指定 Spine 反射器 LoopBack0 作为 IBGP 对等体
 peer 10.10.0.1 as-number 65000
 # 使用 LoopBack0 作为 TCP 179 更新源保障 Underlay ECMP 下会话稳定
 peer 10.10.0.1 connect-interface LoopBack0
 # 进入 MP-BGP L2VPN EVPN 地址族视图
 l2vpn-family evpn
  # 开启入向 VPN-Target 扩展团体过滤策略（默认开启）
  policy vpn-target
  # 激活与 Spine 反射器的 EVPN（AFI=25, SAFI=70）路由交换能力
  peer 10.10.0.1 enable
 # 退出 EVPN 地址族视图
 quit
# 退出 BGP 进程视图
quit
# 提交候选配置使其在 CloudEngine VRP 8 运行态生效
commit
```

```text [VRP 5（园区支持款 · S5731-H / S6730-H 示例）]
# 进入系统视图
system-view
# 全局配置 EVPN 源地址与本地 LoopBack0 保持一致
evpn source-address 10.10.1.1
# 创建并进入广播域 BD 10
bridge-domain 10
 # 将 BD 10 映射至二层 VNI 10010
 vxlan vni 10010
 # 进入 BD 关联的 EVPN 实例视图
 evpn
  # 配置本地 EVPN 路由区分符 RD
  route-distinguisher 10.10.1.1:10
  # 配置出向与入向 VPN-Target 均为 10:10
  vpn-target 10:10 both
 # 退出 BD EVPN 实例视图
 quit
# 退出 BD 10 视图
quit
# 创建接入侧二层子接口（园区款接口命名，无需额外 commit）
interface GigabitEthernet0/0/1.10 mode l2
 # 匹配来自终端的 VLAN 10 标签帧
 encapsulation dot1q vid 10
 # 剥离单层 VLAN Tag 后送入 VXLAN 封装
 rewrite pop single
 # 将该二层子接口加入 BD 10
 bridge-domain 10
# 退出二层子接口视图
quit
# 创建并进入 NVE1 隧道端点接口视图
interface Nve1
 # 指定源 VTEP IP 地址
 source 10.10.1.1
 # 启用基于 BGP EVPN 的 VNI 10010 头端复制列表自动学习
 vni 10010 head-end peer-list protocol bgp
# 退出 Nve1 接口视图
quit
# 进入 BGP AS 65000 进程视图
bgp 65000
 # 指定本地 BGP Router ID
 router-id 10.10.1.1
 # 配置 Spine RR 为 IBGP 对等体
 peer 10.10.0.1 as-number 65000
 # 指定以 LoopBack0 作为 BGP 更新源
 peer 10.10.0.1 connect-interface LoopBack0
 # 进入 L2VPN EVPN 地址族视图
 l2vpn-family evpn
  # 启用入向 VPN-Target 策略过滤
  policy vpn-target
  # 激活与 Spine RR 的 EVPN 对等体能力
  peer 10.10.0.1 enable
 # 退出 EVPN 地址族视图
 quit
# 退出 BGP 进程视图
quit
```

```text [VRP 8 扩展（Spine RR 与分布式 Anycast 网关）]
# === 1. Spine 节点配置 EVPN 路由反射器 ===
# 进入系统视图
system-view
# 全局开启 EVPN Overlay 能力
evpn-overlay enable
# 进入 BGP AS 65000 进程视图
bgp 65000
 # 指定 Spine 本地 Router ID
 router-id 10.10.0.1
 # 进入 L2VPN EVPN 地址族视图
 l2vpn-family evpn
  # 关闭 RR 上的 VPN-Target 过滤，避免因无本地 BD 而丢弃所有租户路由
  undo policy vpn-target
  # 激活与 Leaf1 的 EVPN 会话
  peer 10.10.1.1 enable
  # 将 Leaf1 设为路由反射器客户端
  peer 10.10.1.1 reflect-client
  # 激活与 Leaf2 的 EVPN 会话
  peer 10.10.2.2 enable
  # 将 Leaf2 设为路由反射器客户端
  peer 10.10.2.2 reflect-client
 # 退出 EVPN 地址族视图
 quit
# 退出 BGP 进程视图
quit
# 提交 Spine 反射器配置使其生效
commit

# === 2. Leaf 节点配置分布式 Anycast 网关（可选跨网段三层互通） ===
# 进入系统视图
system-view
# 创建并进入 BD 10 对应的三层虚接口 Vbdif10
interface Vbdif10
 # 将网关虚接口绑定至租户 L3VPN 实例 VPN_TENANT
 ip binding vpn-instance VPN_TENANT
 # 配置全网 Leaf 一致的 Anycast 网关 IP（虚机迁移无需改网关）
 ip address 10.1.10.1 255.255.255.0
 # 开启分布式 Anycast 网关功能（多 Leaf 共享虚拟网关 MAC）
 vxlan anycast-gateway enable
 # 开启主机 ARP 信息收集以触发 EVPN Type-2 主机 IP 路由发布
 arp collect host enable
# 退出 Vbdif10 接口视图
quit
# 提交分布式网关配置使其生效
commit
```

```text [验证与排障命令]
# 第 1 步：核查 Leaf 与 Spine 间 BGP EVPN 对等体是否 Established
display bgp evpn peer
# 第 2 步：核对所有 BD 模式 EVPN 实例的 RD 与 Export / Import RT
display evpn vpn-instance bd-mode
# 第 3 步：查看 BGP EVPN Type-2（MAC/IP）路由表及携带的 VNI / NextHop
display bgp evpn all routing-table mac-route
# 第 4 步：查看 BGP EVPN Type-3（IMET）路由表确认头端复制发现
display bgp evpn all routing-table inclusive-route
# 第 5 步：核查动态生成的 VXLAN 隧道状态（源/目的 VTEP 应为 up）
display vxlan tunnel
# 第 6 步：查看 VNI 10010 关联的 BD、状态及头端复制对端列表
display vxlan vni 10010 verbose
# 第 7 步：查看 BD 10 内本地与通过 EVPN 学到的远端 MAC 地址表
display mac-address bridge-domain 10
```

:::

```text [预期正常回显摘要（示例）]
# display bgp evpn peer 关键列：10.10.0.1  4  65000  ...  Established  2
# display vxlan tunnel 关键列：Tunnel ID  Source: 10.10.2.2  Destination: 10.10.1.1  State: up  Type: dynamic
# display mac-address bridge-domain 10 关键列：5489-98c1-0011  -  10  10.10.1.1  evn（远端 EVPN 学习）
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中平面 | 根因与表项特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| Leaf2 无远端 VM1 MAC，`mac-route` 为空 | 控制面 | **`ERT 10:10 ∩ IRT 10:20 = ∅`**，开启 `policy vpn-target` 后直接拒收 | `display evpn vpn-instance bd-mode` | 对齐 Leaf2 BD EVPN 的 `vpn-target 10:10 import-extcommunity` |
| 所有 Leaf 互相收不到任何 Type-2 / Type-3 路由 | 控制面 | **Spine RR 漏配 `undo policy vpn-target`**，将无本地实例的 EVPN 路由全部丢弃 | `display bgp evpn all routing-table` | 在 Spine `l2vpn-family evpn` 下执行 `undo policy vpn-target` |
| Type-2 路由正常但 `display vxlan tunnel` 为空 | 控制面 | 漏配 `vni 10010 head-end peer-list protocol bgp`，或两端 VNI 编号不一致 | `display vxlan vni 10010 verbose` | 统一 `vxlan vni 10010` 并补齐 BGP 头端复制发现 |
| 控制面 MAC/隧道均 `up`，但小包通大包不通 | 数据面 | VXLAN 封装增加 **50B**（带 Tag 为 54B），超过 Underlay 默认 `1500` MTU | `ping -a 10.10.2.2 -s 1500 -f 10.10.1.1` | 调大沿途 Leaf / Spine Underlay 接口 MTU（建议 `>= 1600` 或 `9216`） |
| 跨 Leaf 虚机迁移后网关 ARP 延迟收敛 | 控制面/数据面 | `Vbdif` 未开启 `vxlan anycast-gateway enable` 或 `arp collect host enable` | `display interface Vbdif10` | 在全网 Leaf 统一启用分布式 Anycast 网关与主机 ARP 收集 |

```mermaid
flowchart TD
    S["跨 Leaf 同子网 VM2 无法访问 VM1"] --> C1{"Leaf 与 Spine 的 display bgp evpn peer 是否 Established?"}
    C1 -- "否" --> F1["检查 evpn-overlay enable、LoopBack0 IGP 可达性与 l2vpn-family evpn enable"]
    C1 -- "是" --> C2{"Leaf2 display bgp evpn all routing-table mac-route 有 VM1?"}
    C2 -- "否" --> F2["查 Spine 是否漏 undo policy vpn-target, 以及 Leaf1 ERT 与 Leaf2 IRT 交集"]
    C2 -- "是" --> C3{"display vxlan tunnel 是否存在到 Leaf1 (10.10.1.1) 且为 up?"}
    C3 -- "否" --> F3["核查 Nve1 source、VNI 一致性与 head-end peer-list protocol bgp"]
    C3 -- "是" --> C4{"Underlay 不分片大包 ping (-s 1500 -f) 是否通过?"}
    C4 -- "否" --> F4["沿途 Underlay 链路扩容 MTU 至 1600+ 容纳 50B VXLAN 开销"]
    C4 -- "是" --> F5["核查二层子接口 dot1q vid / rewrite pop single 与租户安全策略"]
```

### 考证与面试自测

1. **为什么 Spine 作为 EVPN 路由反射器时必须配置 `undo policy vpn-target`？**
   Spine 仅负责 Underlay IP 转发与控制面路由反射，本地通常不创建任何租户 `bridge-domain` 或 `vpn-target`；若保留默认开启的 `policy vpn-target`，Spine 会将所有 Leaf 发来的 EVPN 路由判定为“无匹配本地 IRT”而直接丢弃，导致反射失效。
2. **VXLAN 头部固定目的 UDP 端口为 `4789`，为什么源端口却要设为随机哈希值？**
   中间 Spine / 核心交换机通常依据**外层五元组**（源/目的 IP、协议号、源/目的端口）计算 ECMP 哈希；同一对 VTEP 之间的外层源/目的 IP 与目的端口 `4789` 全部相同，若源端口固定则所有租户流量都会哈希到同一条物理链路，用内层流五元组生成变化的外层 UDP 源端口才能充分打散负载。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIE/01-高级协议与网络架构.md` | —（原主文档保留对照） | 综合主文档 | VXLAN 封装、BGP EVPN Type-2/3/5 与分布式网关章节对齐本专题 |
| `HCIE/lessons/evpn-*.md` | `archive/HCIE/lessons/evpn-*.md` | 短卡片集合（11 篇） | 运行迁移脚本汇总至待融合草案并移入 `archive/` |
| `HCIE/lessons/vxlan-*.md` | `archive/HCIE/lessons/vxlan-*.md` | 短卡片集合 | 运行迁移脚本汇总至待融合草案并移入 `archive/` |

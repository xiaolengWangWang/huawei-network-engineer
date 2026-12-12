---
id: hcia-dhcp-dora-relay
title: DHCP DORA 跨网段地址获取与中继深度解析
track: hcia
type: topic
status: stable
rfc:
  - RFC 2131
  - RFC 2132
  - RFC 3046
tags:
  - hcia
  - dhcp
  - dhcp-relay
  - dhcp-snooping
  - packet-flow
  - vrp
poster: dhcp
legacy_sources:
  - HCIA/lessons/dhcp.md
  - HCIA/lessons/dhcp-relay.md
  - HCIA/lessons/dhcp-snooping.md
  - HCIP/lessons/dhcp-snooping.md
---

# DHCP DORA 跨网段地址获取与中继深度解析

> 核心结论：终端接入园区网后经 **Discover → Offer → Request → ACK** 四步动态获取 IP 参数；默认受限广播 `255.255.255.255` 无法跨越三层网关，跨网段部署的关键在于首跳网关启用 **DHCP Relay** 并改写 `giaddr` 字段，同时确保 DHCP 服务器拥有去往客户端网段的回程路由。

## 1. 协议定位与参考拓扑

DHCP（Dynamic Host Configuration Protocol）位于应用层，基于 **UDP** 传输（IPv4 协议号 `17`）：客户端固定使用 **UDP 68**，中继代理与服务器固定监听 **UDP 67**。在集中式园区网中，DHCP 服务器通常部署在独立运维网段，由接入或汇聚层的三层网关 `Vlanif` 承担中继转发。

| 设备角色 | 接口与 IP | 关键标识 / 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| PC 客户端 | 接入端口（VLAN 10） | MAC `5489-98A1-0001`，初始 IP `0.0.0.0` | 发起 DORA 广播并最终绑定 `10.1.10.20/24` |
| SW / 网关（Relay） | `Vlanif10 · 10.1.10.1/24` | `dhcp select relay`，指向 `10.1.100.10` | 截获广播、写入 `giaddr=10.1.10.1` 并单播中继 |
| DHCP 服务器 | `GE0/0/1 · 10.1.100.10/24` | 地址池 `pool-vlan10`（`10.1.10.0/24`，租期 `86400s`） | 依据 `giaddr` 匹配地址池并单播回包 |

## 2. 报文数据流动与封装演变

下方可直接交互观察正常 DORA 中继流；点击顶部 **故障拦截** 可模拟网关漏配中继时 `Discover` 在 `Vlanif10` 被丢弃的场景。

<PacketFlowPoster protocol="dhcp" />

```mermaid
sequenceDiagram
    participant PC as "PC 客户端 (5489-98A1-0001)"
    participant GW as "SW / 网关 (Vlanif10 · 10.1.10.1)"
    participant SRV as "DHCP 服务器 (10.1.100.10)"

    PC->>GW: "1. Discover 广播 (0.0.0.0 -> 255.255.255.255, UDP 68->67, giaddr=0.0.0.0)"
    Note over GW: "改写单播 + hops=1 + giaddr=10.1.10.1"
    GW->>SRV: "2. Discover 单播中继 (10.1.10.1 -> 10.1.100.10, UDP 67->67)"
    SRV-->>GW: "3. Offer 单播回 giaddr (yiaddr=10.1.10.20, Opt53=2)"
    GW-->>PC: "3b. Offer 交付终端 (UDP 67->68)"
    PC->>GW: "4. Request 广播确认 (Opt50=10.1.10.20, Opt54=10.1.100.10)"
    GW->>SRV: "4b. Request 单播中继 (giaddr=10.1.10.1)"
    SRV-->>GW: "5. ACK 确认租约 (yiaddr=10.1.10.20, Opt51=86400s)"
    GW-->>PC: "5b. ACK 交付终端 -> 免费 ARP 冲突检测 -> BOUND"
```

| 阶段 | 方向 | 入站封装关键头 | 节点改写动作 | 出站封装关键头 |
| :--- | :--- | :--- | :--- | :--- |
| 1. Discover（广播） | `PC → 网关` | `0.0.0.0 → 255.255.255.255` · `hops=0` · `giaddr=0.0.0.0` | 网关识别 UDP 67 广播并命中中继规则 | 进入中继处理流程（未配中继则直接丢弃） |
| 2. Discover（中继） | `网关 → 服务器` | 原始 DHCP 固定头与 Options | `Src/Dst` 改为单播，`hops` 加 `1`，填入 `giaddr=10.1.10.1` | `10.1.10.1 → 10.1.100.10` · `UDP 67→67` · 保留原 `chaddr` |
| 3. Offer | `服务器 → 网关 → PC` | `giaddr=10.1.10.1` | 匹配 `10.1.10.0/24` 地址池，写入 `yiaddr=10.1.10.20` | 服务器单播回 `10.1.10.1`，网关按 `Flags` 标志位广播或单播给 PC |
| 4. Request | `PC → 网关 → 服务器` | `0.0.0.0 → 255.255.255.255` · `Opt50` + `Opt54` | 广播告知选中服务器并让其余服务器回收预分配地址 | 经网关单播转发至 `10.1.100.10` |
| 5. ACK | `服务器 → 网关 → PC` | 租约锁定 `10.1.10.20 ⇄ 5489-98A1-0001` | 写入 `Opt53=5`、`Opt51=86400s`、掩码与网关 | PC 发免费 ARP 确认无冲突后启用地址（进入 `BOUND`） |

### 租约续租时间轴（T1 与 T2）

- **T1 = 50% 租期（默认 12 小时）**：终端以**单播**直接向 `Opt54` 记录的服务器发送 `DHCP Request`（Renewing 状态）。
- **T2 = 87.5% 租期（默认 21 小时）**：若 T1 续租未获应答，终端改为**广播** `DHCP Request` 尝试向任意服务器续租（Rebinding 状态）。
- **100% 租期到期**：未收到 `ACK` 时必须立即释放 IP 并回到 `Discover` 流程（若仍无法获取，操作系统通常回退至 `169.254.0.0/16` APIPA 地址）。

## 3. 关键报文逐字段解析

### 3.1 Discover 广播帧（PC → 网关）

> 线速帧摘要：`IPv4(0.0.0.0 → 255.255.255.255, Proto=17) | UDP(68 → 67) | DHCP(op=1, hops=0, giaddr=0.0.0.0, Opt53=1)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L2 以太网 | `Dst MAC` | 6B | `FFFF-FFFF-FFFF` | `FF FF FF FF FF FF` | 二层全网段广播，受 VLAN 广播域限制 |
| L3 IPv4 | `Src / Dst IP` | 8B | **`0.0.0.0 → 255.255.255.255`** | `00 00 00 00 FF FF FF FF` | **高频截断点**：未配中继时受限广播止步三层接口 |
| L4 UDP | `Sport / Dport` | 4B | `68 → 67` | `00 44 00 43` | 抓包过滤条件常用 `udp.port == 67 || udp.port == 68` |
| DHCP 头 | `op / xid` | 1B + 4B | `op=1` · `0x3903F326` | `01 ... 39 03 F3 26` | `op=1` 请求、`op=2` 应答；`xid` 关联同一次 DORA 会话 |
| DHCP 头 | `hops / giaddr` | 1B + 4B | `hops=0` · `0.0.0.0` | `00` / `00 00 00 00` | 客户端首次发包固定置零，由首跳中继填写 |
| DHCP 头 | `chaddr` | 16B | `5489-98A1-0001` | `54 89 98 A1 00 01` | 跨三层中继后仍保持终端原始 MAC，不被网关 MAC 覆盖 |
| DHCP Opt | `Option 53` | 3B | `Type=1 (Discover)` | `35 01 01` | 常用取值：`1` Discover、`2` Offer、`3` Request、`5` ACK、`6` NAK、`7` Release |

### 3.2 单播中继与应答关键字段对照

| 层级 | 字段名 | 长度 | 中继 Discover | Offer / ACK 应答 | 排障重点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L3 IPv4 | `Src / Dst IP` | 8B | `10.1.10.1 → 10.1.100.10` | `10.1.100.10 → 10.1.10.1` | 若中继收到 Discover 却无 Offer，优先查服务器回程路由 |
| L4 UDP | `Sport / Dport` | 4B | `67 → 67` | `67 → 67`（回终端转为 `67 → 68`） | 中间防火墙放行策略需同时允许双端 UDP 67 |
| DHCP 头 | `giaddr` | 4B | **`10.1.10.1`** | `10.1.10.1` | 决定地址池匹配；若地址池掩码或网段不含该 IP 则无响应 |
| DHCP 头 | `yiaddr` | 4B | `0.0.0.0` | `10.1.10.20` | 服务器分配给客户端的 IPv4 地址 |
| DHCP Opt | `Option 50 / 51 / 54` | 各 6B | — | `Opt51=86400s` (`00 01 51 80`) | `Opt50` 请求 IP（Request）、`Opt51` 租期、`Opt54` 服务器标识 |
| DHCP Opt | `Option 82` | 可变 | 接入交换机可选插入 | 服务器回显后由接入剥离 | RFC 3046 携带 Circuit-ID / Remote-ID 用于精准定位终端端口 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（中继网关与服务器 · AR / S5700）]
# === 1. 在三层网关 SW 上配置 DHCP Relay ===
# 进入系统视图
system-view
# 全局使能 DHCP 服务
dhcp enable
# 创建并进入 VLAN 10 三层网关接口视图
interface Vlanif10
 # 配置终端默认网关 IP 与掩码（同时作为中继报文的 giaddr）
 ip address 10.1.10.1 255.255.255.0
 # 将接口 DHCP 工作模式切换为中继代理
 dhcp select relay
 # 指定远端 DHCP 服务器单播 IP 地址
 dhcp relay server-ip 10.1.100.10
# 退出 Vlanif10 接口视图
quit

# === 2. 在远端 DHCP 服务器上配置全局地址池 ===
# 进入系统视图
system-view
# 全局使能 DHCP 服务
dhcp enable
# 创建名为 pool-vlan10 的全局 IPv4 地址池
ip pool pool-vlan10
 # 宣告与网关 giaddr（10.1.10.1）匹配的客户端网段
 network 10.1.10.0 mask 255.255.255.0
 # 指定下发给客户端的默认网关地址
 gateway-list 10.1.10.1
 # 指定下发给客户端的主备 DNS 服务器地址
 dns-list 223.5.5.5 114.114.114.114
 # 配置地址租期为 1 天（86400 秒）
 lease day 1 hour 0 minute 0
# 退出全局地址池视图
quit
# 进入服务器面向核心网的互联接口视图
interface GigabitEthernet0/0/1
 # 配置 DHCP 服务器接口 IP 地址与掩码
 ip address 10.1.100.10 255.255.255.0
 # 接口启用全局地址池分配模式以响应中继报文
 dhcp select global
# 退出互联接口视图
quit
# 添加去往客户端网段 10.1.10.0/24 的回程静态路由（示例下一跳按现网替换）
ip route-static 10.1.10.0 255.255.255.0 10.1.100.1
```

```text [VRP 8（中继网关 · CE / NE）]
# 进入系统视图
system-view
# 全局使能 DHCP 服务
dhcp enable
# 进入 VLAN 10 三层网关接口视图
interface Vlanif10
 # 配置终端默认网关 IP 与掩码（将写入中继报文 giaddr 字段）
 ip address 10.1.10.1 255.255.255.0
 # 将接口 DHCP 工作模式切换为中继代理
 dhcp select relay
 # 指定远端 DHCP 服务器单播 IP 地址
 dhcp relay server-ip 10.1.100.10
# 退出 Vlanif10 接口视图
quit
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [接入侧安全 · DHCP Snooping]
# 进入系统视图
system-view
# 全局使能 DHCP 基础服务（Snooping 依赖项）
dhcp enable
# 全局使能 DHCP Snooping 监听功能，防止私接伪造服务器
dhcp snooping enable
# 进入用户接入所在的 VLAN 10 视图
vlan 10
 # 在 VLAN 10 内启用 DHCP Snooping 报文监听
 dhcp snooping enable
# 退出 VLAN 10 视图
quit
# 进入上联合法网关/服务器方向的物理接口视图
interface GigabitEthernet0/0/24
 # 将该上联口设为信任口以放行合法 Offer/ACK（默认所有端口为非信任口）
 dhcp snooping trusted
# 退出上联接口视图
quit
```

```text [验证与排障命令]
# 查看 Vlanif10 的 DHCP 中继模式与服务器指向
display dhcp relay interface Vlanif10
# 核查中继收发各类型报文与错包丢弃计数
display dhcp relay statistics
# 查看服务器端地址池已分配地址与剩余租约
display ip pool name pool-vlan10 used
# 验证服务器是否具备去往 10.1.10.0/24 的回程路由
display ip routing-table 10.1.10.0
# 查看接入交换机动态生成的 IP-MAC-VLAN-端口绑定表
display dhcp snooping user-bind all
```

:::

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障报文特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| 跨网段获取 `169.254.x.x`，服务器无收包 | Step 1 Discover | `255.255.255.255` 在网关被丢弃，`giaddr` 未改写 | `display dhcp relay interface Vlanif10` | 在网关全局执行 `dhcp enable`，接口配置 `dhcp select relay` 与 `server-ip` |
| 服务器收到 Discover 并发出 Offer，终端仍无 IP | Step 3 Offer | Offer 发往 `giaddr=10.1.10.1` 但无路由或被防火墙拦截 | `display ip routing-table 10.1.10.0` | 在服务器补齐回程路由，并在中间安全设备放行 UDP `67` |
| 终端获取到非法私网网关导致断网 | Step 3 Offer | 接入侧私接小路由下发伪造 `Offer` | `display dhcp snooping configuration` | 开启 VLAN 级 `dhcp snooping enable`，仅上联口配 `dhcp snooping trusted` |
| 统计显示 Request/Discover 正常但服务器不分配 | Step 2–3 | 地址池耗尽或 `giaddr` 不属于任何全局地址池网段 | `display ip pool name pool-vlan10` | 核对 `network` 掩码与 `giaddr` 一致性，扩大池范围或缩短 `lease` |

```mermaid
flowchart TD
    S["终端无法获取 IP (169.254.x.x)"] --> C1{"同网段还是跨网段?"}
    C1 -- "跨网段" --> C2{"网关是否启用 dhcp select relay?"}
    C2 -- "否" --> F1["开启 dhcp enable + relay + server-ip"]
    C2 -- "是" --> C3{"display dhcp relay statistics 有发送计数?"}
    C3 -- "否" --> F2["核查 VLAN 透传与 ACL / DHCP Snooping"]
    C3 -- "是" --> C4{"服务器有回包且路由可达 giaddr?"}
    C4 -- "否" --> F3["补齐回程路由并检查地址池网段匹配"]
    C4 -- "是" --> F4["抓包排查接入口 Offer 丢弃或 Snooping 信任口"]
    C1 -- "同网段" --> C5{"地址池是否耗尽或接口未配 select global?"}
    C5 -- "是" --> F5["启用 dhcp select global / 扩容地址池"]
    C5 -- "否" --> F2
```

### 考证与面试自测

1. **经过 DHCP 中继转发后，`chaddr` 和以太网源 MAC 分别怎么变化？**
   以太网源 MAC 逐跳替换为当前转发三层接口的 MAC；`chaddr` 始终保持终端原始 MAC（`5489-98A1-0001`）不变。
2. **多台 DHCP 服务器同时回复 Offer 时，客户端为何仍用广播发送 Request？**
   通过 `Option 54` 指明选中的服务器，同时借助广播让其他落选服务器及时回收预分配的 IP 地址。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/dhcp.md` | —（原深度微课保留对照） | 深度微课 | 核心流程与字段已融入本专题 |
| `HCIA/lessons/dhcp-relay.md` | —（原深度微课保留对照） | 深度微课 | `giaddr` 改写与回程路由排障已融入本专题 |
| `HCIA/lessons/dhcp-snooping.md` | —（原深度微课保留对照） | 深度微课 | 信任口配置与绑定表命令已融入本专题 |
| `HCIP/lessons/dhcp-snooping.md` | `archive/HCIP/lessons/dhcp-snooping.md` | 重复短卡片 | 由迁移脚本移入 `archive/` 并在 `MANIFEST.md` 标记重复 |

---
id: hcia-access-security-and-services
title: ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维深度解析
track: hcia
type: topic
status: stable
rfc: ["RFC 3022", "RFC 4251", "RFC 2865"]
tags: ["hcia", "acl", "nat", "easy-ip", "ssh", "aaa", "packet-flow", "vrp"]
poster: acl-nat
legacy_sources: ["HCIA/lessons/acl-*.md", "HCIA/lessons/nat-*.md", "HCIA/lessons/aaa-*.md", "HCIA/lessons/ssh-*.md", "HCIA/lessons/snmp-*.md", "HCIA/lessons/ntp-*.md"]
---

# ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维深度解析

> 核心结论：园区出口用 **ACL** 按编号区间与 `config` 步长 `5` 识别流量，配合 **Easy IP（NAT / RFC 3022）** 将私网源 IP 与端口映射为出口公网 IP 及临时端口并写入 Session 表；管理平面以 **STelnet（SSHv2）+ AAA 本地认证** 替代 Telnet，叠加 **NTP** 与 **SNMPv3** 形成最小安全基线。

## 1. 协议定位与参考拓扑

ACL 跨越 **L2–L4**，本身仅做流量匹配，须由 `nat outbound`、`traffic-filter` 等业务调用生效。NAT 工作在边界路由器的三/四层转发路径，用于缓解 IPv4 地址枯竭并隐藏内网结构；SSHv2（RFC 4251）与 AAA（RADIUS 参见 RFC 2865）保障远程运维加密与“认证、授权、计费”。

| 设备角色 | 接口与安全特性 | 关键 IP / MAC 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| PC1 内网终端 | 接 SW1 `GE0/0/1`（VLAN 20） | `10.1.20.10/24` · `5489-9820-0010` · 网关 `10.1.20.1` | 发出公网 TCP SYN（源端口 `51234`） |
| SW1 接入交换机 | `GE0/0/1` Port-Security / DAI | 纯二层 VLAN 20；上联 `GE0/0/24` 为 Snooping Trust | 限 MAC 与核验 ARP 绑定后二层透传 |
| R1 出口 NAT 网关 | `GE0/0/0` 内网；`GE0/0/1` 公网 | `10.1.20.1/24` (`4C1F-CC20-0001`)；`203.0.113.1/24` (`4C1F-CC99-0001`) | 匹配 ACL 2000 执行 Easy IP 与 SSH 运维 |
| Web 公网服务器 | 运营商公网侧 | `198.51.100.80:80`（ISP 下一跳 `00E0-FC88-0001`） | 仅见 `203.0.113.1:10240`，回 SYN-ACK |

## 2. 报文数据流动与封装演变

下方交互视图演示 PC1 访问 `198.51.100.80:80` 的 Easy IP 源转换与回包还原；点击 **故障拦截** 可模拟 ACL 2000 仅放行 `10.1.10.0/24` 而漏配 `10.1.20.0/24`，导致私网源报文直出被运营商丢弃。

<PacketFlowPoster protocol="acl-nat" />

```mermaid
sequenceDiagram
    participant PC1 as "PC1 内网终端 (10.1.20.10)"
    participant SW1 as "SW1 接入交换机 (VLAN 20)"
    participant R1 as "R1 出口 NAT 网关 (203.0.113.1)"
    participant Web as "Web 公网服务器 (198.51.100.80:80)"

    PC1->>SW1: "1. TCP SYN (10.1.20.10:51234 -> 198.51.100.80:80, TTL=64)"
    Note over SW1: "Port-Security / DAI 校验通过后二层透传"
    SW1->>R1: "2. 透传原始 TCP SYN (DstMAC=R1 GE0/0/0)"
    Note over R1: "命中 ACL 2000 rule 10 -> Easy IP 写 Session 表"
    R1->>Web: "3. TCP SYN (203.0.113.1:10240 -> 198.51.100.80:80, TTL=63)"
    Web-->>R1: "4. TCP SYN-ACK (198.51.100.80:80 -> 203.0.113.1:10240)"
    R1-->>PC1: "5. 查 Session 还原目的 -> 10.1.20.10:51234 (TTL=53)"
```

| 阶段 | 方向 | 入站五元组 / 封装 | 节点处理动作 | 出站五元组 / 封装 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `PC1 → SW1` | `DMAC=R1` · `10.1.20.10:51234 → .100.80:80` | 判跨网段封装网关 MAC，`TTL=64` | Untagged TCP SYN 帧 |
| 2 | `SW1 → R1` | `SMAC=5489-9820-0010`（VLAN 20） | Port-Security 限 MAC、DAI 验 ARP 绑定 | 原样透传至 R1 `GE0/0/0` |
| 3 | `R1 → Web` | `10.1.20.10:51234 → 198.51.100.80:80` | 命中 ACL 2000 `rule 10`，**Easy IP 改源写 Session** | **`203.0.113.1:10240 → .100.80:80`** |
| 4 | `Web → R1` | 公网 SYN（源 `203.0.113.1:10240`） | 互换源/目的 IP 与端口返 `SYN-ACK` | `.100.80:80 → 203.0.113.1:10240` |
| 5 | `R1 → PC1` | `.100.80:80 → 203.0.113.1:10240` | 查 Session 自动反向还原并重算校验和 | **`.100.80:80 → 10.1.20.10:51234`** |

### 华为 ACL 编号区间与 NAT 类型对比

| ACL 分类 | 编号区间 | 可匹配核心字段 | 典型部署原则 |
| :--- | :---: | :--- | :--- |
| **基本 ACL** | `2000–2999` | 源 IPv4 地址、分片标志、时间段 | `nat outbound` / VTY 登录；过滤时**靠近目的端** |
| **高级 ACL** | `3000–3999` | 源/目的 IP、协议号、端口、ICMP、TCP Flag | `traffic-filter` / 流策略；过滤时**靠近源端** |
| **二层 ACL** | `4000–4999` | 源/目的 MAC、EtherType、VLAN ID、802.1p | 交换机二层口过滤非授权协议帧或 MAC |
| **用户 ACL** | `5000–5999` | 报文偏移量 + 掩码 + 特征值 | 自定义二进制载荷精细化匹配 |

> 匹配规则：华为默认 **`config` 顺序匹配**（步长 **`5`**，命中即止；另有 `auto` 深度优先）。`traffic-filter` 未命中默认 **`permit`**；`nat outbound` 中 `deny` 或未命中仅**跳过 NAT 转换**而不丢包；USG 防火墙安全策略默认 **`deny`**。

| NAT 类型 | 转换内容 | 映射比例 | 发起方向 | 典型场景 |
| :--- | :--- | :---: | :---: | :--- |
| **静态 NAT** | 仅 IP | `1 : 1` 固定 | 双向 | 独占公网 IP 全端口暴露主机 |
| **动态 No-PAT** | 仅 IP（地址池） | `1 : 1` 临时 | 仅内→外 | 禁止改端口号的旧协议业务 |
| **NAPT** | IP + 端口（地址池） | `多 : 多` | 仅内→外 | 多固定公网 IP 的中大型出口 |
| **Easy IP** | IP + 端口（出接口 IP） | `多 : 1` | 仅内→外 | 单公网 IP / PPPoE 拨号出口（最常用） |
| **NAT Server** | 目的公网 IP:端口 → 私网 | `1 : 1` 映射 | 外→内 | 发布内网 Web / SSH 业务（DNAT） |

## 3. 关键报文逐字段解析

> 线速帧摘要（Step 3 转换后）：`Eth(4C1F-CC99-0001 → 00E0-FC88-0001, 0x0800) | IPv4(203.0.113.1 → 198.51.100.80, TTL=63, Proto=6) | TCP(10240 → 80, SYN 0x02)`

| 层级 | 字段名 | 长度 | 转换前 | 转换后 | 转换后 HEX 片段 | 排障含义 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| L2 以太网 | `Dst MAC` | 6B | `4C1F-CC20-0001` | `00E0-FC88-0001` | `00 E0 FC 88 00 01` | 路由转发逐跳重写二层目的 MAC |
| L3 IPv4 | `Ver / IHL / Proto` | 3B | `4` / `20B` / `6` | 不变 | `45` / `06` | NAT 不改变 IP 版本与传输层协议号 |
| L3 IPv4 | `TTL` | 1B | `64` (`40`) | **`63`** | `3F` | 经 R1 三层转发严格减 `1` |
| L3 IPv4 | **`Src IP`** | 4B | `10.1.20.10` | **`203.0.113.1`** | **`CB 00 71 01`** | **截断点**：ACL 漏匹配则保留 `0A 01 14 0A` 直出 |
| L3 IPv4 | `Dst IP` | 4B | `198.51.100.80` | 不变 | `C6 33 64 50` | 出向 SNAT 仅改源；回包反向还原目的 |
| L3 IPv4 | `Header Checksum` | 2B | 原校验和 | **重算新值** | 动态更新 | TTL 与源 IP 变动，必须重算防丢弃 |
| L4 TCP | **`Src Port`** | 2B | `51234` (`C8 22`) | **`10240`** | **`28 00`** | NAPT 借助公网端口区分并发私网会话 |
| L4 TCP | `Dst Port / Flags` | 3B | `80` / `SYN` | `80` / `SYN` | `00 50` / `02` | 首包 `0x02` 触发创建动态 Session |
| L4 TCP | `TCP Checksum` | 2B | 私网伪首部 | **增量重算** | 动态更新 | 覆盖 IP 伪首部，源 IP/端口变更同步重算 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（Easy IP + STelnet/AAA + NTP/SNMPv3 · AR）]
# 进入系统视图
system-view
# 进入内网网关接口配置 VLAN 20 网关 IP
interface GigabitEthernet0/0/0
 # 指定 VLAN 20 默认网关地址与掩码
 ip address 10.1.20.1 255.255.255.0
# 退出内网接口视图
quit
# 创建基本 ACL 2000 筛选需 NAT 转换的私网源网段
acl 2000
 # 放行 10.1.20.0/24（反掩码 0.0.0.255）参与 Easy IP
 rule 10 permit source 10.1.20.0 0.0.0.255
# 退出 ACL 2000 视图
quit
# 进入公网出口接口绑定 IP 与 Easy IP
interface GigabitEthernet0/0/1
 # 配置公网接口地址
 ip address 203.0.113.1 255.255.255.0
 # 出方向调用 ACL 2000 开启 Easy IP 端口复用
 nat outbound 2000
# 退出公网接口视图
quit
# 配置指向运营商下一跳的静态默认路由
ip route-static 0.0.0.0 0.0.0.0 203.0.113.254
# 生成本地 RSA 密钥对（交互建议选 2048 位以上）
rsa local-key-pair create
# 进入 AAA 视图创建本地管理员
aaa
 # 创建不可逆加密口令账号 netadmin
 local-user netadmin password irreversible-cipher Huawei@2026!
 # 授予最高运维权限级别 15
 local-user netadmin privilege level 15
 # 仅允许 SSH 服务登录，禁用 Telnet
 local-user netadmin service-type ssh
# 退出 AAA 视图
quit
# 进入 VTY 0–4 线路视图加固远程接入
user-interface vty 0 4
 # 启用 AAA 认证模式
 authentication-mode aaa
 # 仅允许 SSH 入站连接
 protocol inbound ssh
# 退出 VTY 线路视图
quit
# 指定 SSH 用户采用密码认证
ssh user netadmin authentication-type password
# 授权 SSH 用户使用 STelnet 服务
ssh user netadmin service-type stelnet
# 全局启用 STelnet（SSHv2）服务端
stelnet server enable
# 仅允许内网管理口 GE0/0/0 监听 SSH（V200R020+ 强制项）
ssh server-source -i GigabitEthernet0/0/0
# 指定 NTP 单播时钟服务器同步日志时间
ntp-service unicast-server 203.0.113.123
# 限定仅启用 SNMPv3（自动开启 SNMP Agent，生产建议加 MIB 视图与 ACL）
snmp-agent sys-info version v3
# 创建需认证且加密（privacy）的 SNMPv3 安全组
snmp-agent group v3 netops-grp privacy
# 创建 SNMPv3 用户并加入安全组
snmp-agent usm-user v3 nms-user group netops-grp
# 配置 SHA2-256 认证密码（早期 VRP 5 可用 sha）
snmp-agent usm-user v3 nms-user authentication-mode sha2-256 cipher Auth@2026!
# 配置 AES256 加密密码保护网管报文
snmp-agent usm-user v3 nms-user privacy-mode aes256 cipher Priv@2026!
```

```text [VRP 8（统一出口与 SSH/AAA 语法 · 含 commit）]
# 进入系统视图
system-view
# 创建基本 ACL 2000 匹配私网网段
acl number 2000
 # 放行 10.1.20.0/24 参与 NAT 转换
 rule 10 permit source 10.1.20.0 0.0.0.255
# 退出 ACL 视图
quit
# 进入公网出口接口（NE 运营商级大规模场景改用独立 nat instance）
interface GigabitEthernet0/0/1
 # 出方向绑定 ACL 2000 启用 Easy IP
 nat outbound 2000
# 退出接口视图
quit
# 进入 AAA 视图配置本地分级账号
aaa
 # 创建不可逆加密口令管理员
 local-user netadmin password irreversible-cipher Huawei@2026!
 # 加入管理员用户组授权（VRP 8 推荐方式）
 local-user netadmin user-group manage-ug
 # 限定仅允许 SSH 登录
 local-user netadmin service-type ssh
# 退出 AAA 视图
quit
# 进入 VTY 0–4 线路视图
user-interface vty 0 4
 # 启用 AAA 认证
 authentication-mode aaa
 # 仅放行 SSH 协议入站
 protocol inbound ssh
# 退出线路视图
quit
# 设置 SSH 用户密码认证
ssh user netadmin authentication-type password
# 授权该 SSH 用户登录 STelnet 终端
ssh user netadmin service-type stelnet
# 指定 SSH 默认授权由 AAA 处理
ssh authorization-type default aaa
# 全局启用 STelnet 服务端
stelnet server enable
# 显式指定 SSH 监听源接口（VRP 8 未配默认拒绝所有入站）
ssh server-source -i GigabitEthernet0/0/0
# 提交候选配置使其在 VRP 8 运行态生效
commit
```

```text [扩展（NAPT 地址池 / NAT Server / SW1 接入安全）]
# 创建公网地址池 1（末尾加 no-pat 退化为动态 1:1）
nat address-group 1 203.0.113.10 203.0.113.14
# 进入 R1 公网口配置 NAPT 与对外端口发布
interface GigabitEthernet0/0/1
 # 将 ACL 2000 流量按 NAPT 映射到地址池 1
 nat outbound 2000 address-group 1
 # 将公网 203.0.113.20:80 映射至内网 10.1.20.80:8080
 nat server protocol tcp global 203.0.113.20 www inside 10.1.20.80 8080
# 退出公网口视图
quit
# 在 SW1 接入口加固安全（需先全局 dhcp snooping enable 且上联设 trusted）
interface GigabitEthernet0/0/1
 # 开启端口安全防 MAC 泛洪（配合 port-security max-mac-num 2 限容）
 port-security enable
 # 开启基于绑定表的动态 ARP 检测（DAI）防网关欺骗
 arp anti-attack check user-bind enable
```

```text [验证与排障命令]
# 查看 ACL 2000 规则序号、反掩码与实时命中数
display acl 2000
# 查看公网接口 NAT Outbound 绑定关系
display nat outbound
# 查看动态 NAT 五元组会话映射与老化倒计时
display nat session all
# 检查 STelnet 开关、端口 22 与监听源接口
display ssh server status
# 检查 NTP 时钟是否处于 synchronized 状态（SNMPv3 用 display snmp-agent sys-info）
display ntp-service status
```

:::

```text [预期正常回显摘要（示例）]
# display acl 2000：rule 10 permit source 10.1.20.0 0.0.0.255 (12 matches)
# display nat outbound：GE0/0/1  2000  -  easyip
# display nat session all：tcp  10.1.20.10:51234 --> 203.0.113.1:10240 [198.51.100.80:80]
# display ssh server status：SSH Version: 2.0  |  STelnet server: Enable  |  Port: 22
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障报文特征 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| VLAN 20 无法上网，`display nat session` 无表项 | Step 3 R1 | ACL 2000 漏配 `10.1.20.0/24`，私网源直出被运营商丢弃 | `display acl 2000` | 补配 `rule 10 permit source 10.1.20.0 0.0.0.255` |
| ACL 新增 `deny` 规则不生效 | R1 策略 | `deny` 序号大于宽泛 `permit`，已被前者命中即止 | `display acl 3000` | 利用步长 `5` 插入更小序号（如 `rule 2 deny ...`） |
| 新版 VRP 5 / VRP 8 上 SSH `Connection refused` | 管理平面 | 漏配 `ssh server-source`，接口未监听 TCP 22 | `display ssh server status` | 补配 `ssh server-source -i <管理口>`（VRP 8 加 `commit`） |
| 外网无法访问 `NAT Server` 发布的 `203.0.113.20` | R1 入向 | 服务器网关未指 R1 致回包绕行，或上游策略拦截 | `display nat server` | 修正服务器默认网关并核查入向策略/端口放行 |
| 外网能访发布域名，内网同网段却不通 | R1 回流 | 触发 NAT Hairpin 环回，服务器回包直连 PC1 被丢 | `display nat session all` | 部署内网 Split-DNS 或在内网口配置双向 NAT |

```mermaid
flowchart TD
    S["PC1 (10.1.20.10) 无法访问 198.51.100.80:80"] --> C1{"R1 能 ping 通公网下一跳与目标?"}
    C1 -- "否" --> F1["查 GE0/0/1 状态与默认路由 ip route-static"]
    C1 -- "是" --> C2{"display nat outbound 已绑定 ACL 2000?"}
    C2 -- "否" --> F2["在 GE0/0/1 出向补配 nat outbound 2000"]
    C2 -- "是" --> C3{"display acl 2000 中 10.1.20.0/24 命中递增?"}
    C3 -- "否" --> F3["补齐 rule 10 permit source 10.1.20.0 0.0.0.255"]
    C3 -- "是" --> C4{"display nat session all 有转换表项?"}
    C4 -- "否" --> F4["查地址池耗尽、端口冲突或先命中更小 deny"]
    C4 -- "是" --> F5["抓包核对回包及 traffic-filter / 主机防火墙"]
```

### 考证与面试自测

1. **`nat outbound 2000` 中 `rule 5 deny source 10.1.20.10 0` 会让 R1 直接丢弃该主机报文吗？**
   不会。NAT 调用 ACL 仅筛选需转换的流量；`deny` 或未命中表示**跳过 NAT** 并继续按路由表原样转发，通常最终因私网源地址不可路由而被运营商丢弃。本地丢包需用 `traffic-filter` 或防火墙安全策略。
2. **Easy IP 与传统 NAPT 的核心区别是什么？**
   NAPT 需手工定义 `nat address-group` 公网地址池，适合多固定公网 IP 出口；Easy IP 直接复用出接口当前 IP（兼容 PPPoE/DHCP 动态 IP），配置最简，适合单公网 IP 分支或中小企业。
3. **华为设备 SSH 登不上时优先查哪四项？**
   ① 本地 RSA 密钥对与 `stelnet server enable`；② VTY 是否配齐 `authentication-mode aaa` 与 `protocol inbound ssh`；③ `aaa` 用户与 `ssh user` 的认证方式及 `service-type`（`ssh` / `stelnet`）；④ 新版 VRP 的 `ssh server-source -i <接口>`。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/acl-*.md` | `archive/HCIA/lessons/acl-*.md` | ACL 基础与高级 | 编号区间、步长 `5` 与隐含动作差异已融入第 2 节 |
| `HCIA/lessons/nat-*.md` | `archive/HCIA/lessons/nat-*.md` | NAT 与地址转换 | 五类对比、HEX 演变与排障闭环已融入第 2–5 节 |
| `HCIA/lessons/ssh-*.md`, `aaa-*.md` | `archive/HCIA/lessons/...` | SSHv2 与 AAA | VRP 5 / VRP 8 加固基线已融入第 4 节 |
| `HCIA/lessons/ntp-*.md`, `snmp-*.md` | `archive/HCIA/lessons/...` | NTP 与 SNMPv3 | 基础运维配置与验证命令已整合至第 4 节 |

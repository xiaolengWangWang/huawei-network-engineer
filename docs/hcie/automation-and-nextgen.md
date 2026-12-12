---
id: hcie-automation-and-nextgen
title: OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维深度解析
track: hcie
type: topic
status: stable
rfc:
  - RFC 5340
  - RFC 6241
  - RFC 7950
  - RFC 8639
tags:
  - hcie
  - ospfv3
  - netconf
  - yang
  - telemetry
  - grpc
  - sd-wan
  - packet-flow
  - vrp
poster: netconf-telemetry
legacy_sources:
  - HCIE/02-专项配置模板.md
  - HCIE/lessons/telemetry-*.md
  - HCIE/lessons/netconf-*.md
  - HCIE/lessons/yang-*.md
  - HCIE/lessons/sd-wan-*.md
---

# OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维深度解析

> 核心结论：在 **iMaster NCE** 与 **SD-WAN** 自动化架构中，配置与采集彻底解耦——配置面基于 **NETCONF over SSH（TCP `830`）** 承载 **YANG（RFC 7950）** 模型，经 `candidate` 配置库、`rollback-on-error` 与 **`<commit/>`** 实现原子事务；采集面由设备主动发起 **gRPC Dial-Out Telemetry（HTTP/2 + GPB）**，替代 SNMP 分钟级轮询实现**秒级 / 亚秒级**闭环监控。

::: tip 平台版本说明
**完整 NETCONF / YANG（含独立 `candidate` 库与 `commit`）及 gRPC Dial-Out Telemetry 为华为 VRP 8 及以上平台核心能力**；**VRP 5** 原生支持 **OSPFv3（RFC 5340）** 与 SNMPv3，仅部分高版本款型提供受限 NETCONF（无两阶段提交）。
:::

## 1. 协议定位与参考拓扑

| 节点角色 | 地址 / 端口 | 协议栈与编码 | 核心职责 |
| :--- | :--- | :--- | :--- |
| Controller（iMaster NCE） | `10.20.0.10` | NETCONF Client · SSHv2 · XML | 下发 `<edit-config>` 与 `<commit/>`，纳管 SD-WAN/园区 |
| SSH / TLS 加密通道 | `TCP 830` / `57400` | SSHv2 / TLS · HTTP/2 | 加密南向管理配置与遥测二进制流 |
| CE/NE 被管设备（VRP 8） | `10.10.0.1` | NETCONF Server · YANG · gRPC Client | 执行 YANG 校验与提交，主动推送 `1000ms` GPB |
| Collector（遥测采集器） | `10.20.0.100:57400` | gRPC Server · `.proto` · TSDB | 解码指标入库，驱动告警与路径调优 |

### SNMP vs NETCONF vs RESTCONF vs gRPC Telemetry 对比

| 维度 | SNMP（v2c/v3） | NETCONF / YANG | RESTCONF / YANG | gRPC Telemetry |
| :--- | :--- | :--- | :--- | :--- |
| 通信模式 | 轮询 Pull + 少量 Trap | 控制器 RPC 下发 | HTTP CRUD 读写 | **Dial-Out 主动 Push** / Dial-In 订阅 |
| 数据模型 | SMI / MIB（OID 树） | **YANG（RFC 7950）** | YANG 映射 URI | YANG + **`.proto`（Protobuf）** |
| 传输与编码 | UDP `161/162` · BER | **TCP `830` SSHv2** · XML | HTTPS `443` · JSON/XML | **HTTP/2 TLS** · **GPB 二进制** |
| 事务回滚 | 不支持 | **原生支持**（`candidate`/`commit`） | 弱（单请求粒度） | 专注高速采集 |
| 采集粒度 | 分钟级（CPU 开销高） | 低频配置变更 | 轻量 Web 集成 | **秒级 / 亚秒级（`100ms–1s`）** |

> **Dial-In vs Dial-Out**：Dial-In 由采集器连设备，适合临时诊断；**Dial-Out** 由设备主动连采集器集群，易于扩容与穿透防火墙，是现网生产首选。

## 2. 报文数据流动与封装演变

双平面海报展示**配置下发面（NETCONF over SSH）**与**状态采集面（gRPC Dial-Out）**；切换 **故障拦截** 可复现 Step 3 中 YANG 约束违规返回 `<rpc-error>` 或漏发 `<commit/>` 滞留 `candidate`。

<PacketFlowPoster protocol="netconf-telemetry" />

```mermaid
flowchart LR
    NCE["Controller iMaster NCE (10.20.0.10)"]
    CH["SSH/TLS 加密通道 (830 / 57400)"]
    DEV["CE/NE 被管设备 VRP 8 (10.10.0.1)"]
    COL["Collector 遥测采集器 (10.20.0.100)"]
    NCE -- "1: TCP 830 SSHv2 + <hello> 协商" --> CH
    CH -- "2: <edit-config> 写入 candidate" --> DEV
    NCE -- "3: YANG 校验 <ok/> + <commit/> 生效" --> DEV
    CH -- "4: 注册 sensor-path (1000ms)" --> DEV
    DEV == "5: gRPC Dial-Out POST dataPublish" ==> COL
    CH == "6: .proto 解码写入 TSDB 闭环" ==> COL
```

| 阶段 | 平面 | 入站内容 | 节点动作 | 出站结果 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | 控制面 | SSHv2 建连请求 | `TCP 830` 互发 `<hello>` 协商 `:candidate` / `:rollback-on-error` | 分配 `session-id` |
| 2 | 控制面 | `huawei-ifm` XML | 下发 `<rpc><edit-config>` 写入 `candidate` | 暂存不扰动现网 |
| 3 | 控制面 | `candidate` 增量 | YANG 语义校验回 `<ok/>`，`<commit/>` 刷入 `running` | 生成 `commit-id` |
| 4 | 控制面 | 订阅策略 | 注册 `sensor-path huawei-ifm:.../dynamic`（`1000ms`） | 激活采样定时器 |
| 5 | 数据面 | 芯片计数快照 | 主动发起 **gRPC Dial-Out**（`POST .../dataPublish`） | 推送 GPB 字节流 |
| 6 | 数据面 | GPB 二进制流 | 按 `.proto` 解码速率/丢包/CPU/光功率入 TSDB | 秒级闭环监控 |

## 3. 关键报文逐字段解析

### 3.1 NETCONF 四层架构与只读 XML RPC 示例

NETCONF（RFC 6241）自上而下分为四层：**Content（YANG 模型载荷）** → **Operations（`<get>` / `<get-config>` / `<edit-config>` / `<lock>` / `<commit>`）** → **Messages（`<rpc>` / `<rpc-reply>` / `<rpc-error>` / `<notification>`）** → **Secure Transport（SSHv2 TCP `830` / TLS `6513`）**。

```xml
<!-- 步骤 2：写入 candidate 库，校验失败触发 rollback-on-error -->
<rpc message-id="101" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
  <edit-config>
    <target><candidate/></target>
    <error-option>rollback-on-error</error-option>
    <config>
      <ifm xmlns="urn:huawei:yang:huawei-ifm">
        <interfaces><interface><name>GigabitEthernet1/0/0</name><description>Uplink</description></interface></interfaces>
      </ifm>
    </config>
  </edit-config>
</rpc>
<!-- 步骤 3：收到 <ok/> 后补发 <commit/> 切入 running 库 -->
<rpc message-id="102" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0"><commit/></rpc>
```

### 3.2 YANG 节点类型（RFC 7950）与 OSPFv3 核心差异（RFC 5340）

| YANG 节点 | 存值 / 数量 | 示例与说明 |
| :--- | :---: | :--- |
| **`container`** | 否 / 单个 | `container interfaces`：仅用于层次分组，不存标量值 |
| **`list`** | 否 / 0..N | `list interface { key "name"; }`：表记录集合，配置态必填 `key` |
| **`leaf`** | 是 / 0..1 | `leaf mtu { type uint32; }`：最小标量字段，支持 `range`/`must` 校验 |
| **`leaf-list`** | 是 / 0..N | `leaf-list dns-server { type inet:ip-address; }`：同类型标量数组 |

| 对比项 | OSPFv2（RFC 2328 · IPv4） | OSPFv3（RFC 5340 · IPv6） |
| :--- | :--- | :--- |
| 通信源 / 组播 | 接口 IPv4；`224.0.0.5` / `.6` | **链路本地地址 `fe80::`**；`FF02::5` / `FF02::6` |
| 运行粒度 | 按网段（`network` 宣告） | 按链路（接口下 `ospfv3 1 area 0.0.0.0`） |
| Type 1 / 2 LSA | 混杂拓扑与 IPv4 子网 | **去 IP 语义**，仅描述纯拓扑结构 |
| 新增核心 LSA | 无 | **Type 8 Link-LSA**（链路 `fe80::` 与前缀）与 **Type 9 Intra-Area-Prefix-LSA** |
| 多实例与认证 | 无 Instance ID；报文头内置 MD5/SHA | 内置 **Instance ID（1B）**；**依赖 IPv6 IPsec 认证加密** |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 8（NETCONF + gRPC Dial-Out Telemetry）]
# 进入系统视图并生成 RSA 主机密钥
system-view
# 生成本地密钥对
rsa local-key-pair create
# 开启 NETCONF over SSH 服务（默认监听 TCP 830）
snetconf server enable
# 指定 LoopBack0 作为管理面监听源接口
ssh server-source -i LoopBack0
# 进入 AAA 创建纳管用户
aaa
 # 配置用户 nce-admin 与密文密码（现网请替换强密码）
 local-user nce-admin password irreversible-cipher Huawei@123456
 # 授权 SSH 接入类型
 local-user nce-admin service-type ssh
 # 分配 3 级管理权限
 local-user nce-admin level 3
# 声明 SSH 用户认证方式（现网推荐公钥）
ssh user nce-admin authentication-type password
# 授权调用 snetconf 子系统
ssh user nce-admin service-type snetconf
# 进入全局 Telemetry 视图配置 Dial-Out 推送
telemetry
 # 创建传感器组 ifm-stats
 sensor-group ifm-stats
  # 订阅接口动态统计 YANG XPath
  sensor-path huawei-ifm:ifm/interfaces/interface/dynamic
 # 创建采集器目标组
 destination-group nce-collector
  # 指定采集器 IP、端口 57400 与 gRPC（实验可按需追加 no-tls）
  ipv4-address 10.20.0.100 port 57400 protocol grpc
 # 创建静态推送订阅 sub-ifm
 subscription sub-ifm
  # 绑定传感器组并设 1000ms 采样周期
  sensor-group ifm-stats sample-interval 1000
  # 绑定目标采集器组
  destination-group nce-collector
  # 指定 GPB（Protobuf）二进制编码
  encoding gpb
# 提交候选配置使其在 VRP 8 生效
commit
```

```text [VRP 8（OSPFv3 基础配置）]
# 进入系统视图并创建 OSPFv3 进程 1
system-view
# 进入 OSPFv3 进程视图
ospfv3 1
 # 纯 IPv6 场景必须手工指定 32-bit Router ID
 router-id 10.10.0.1
# 进入互联接口开启 IPv6 与 OSPFv3
interface GigabitEthernet1/0/0
 # 使能接口 IPv6 转发
 ipv6 enable
 # 自动生成链路本地地址 fe80::
 ipv6 address auto link-local
 # 配置全局单播 IPv6 地址
 ipv6 address 2001:DB8:12::1 64
 # 将接口划入区域 0（多实例可追加 instance <id>）
 ospfv3 1 area 0.0.0.0
# 提交 OSPFv3 配置
commit
```

```text [VRP 5（OSPFv3 与 SNMPv3 / NETCONF 兼容）]
# 说明：VRP 5 支持 OSPFv3 与 SNMPv3；仅部分款型支持受限 NETCONF（无需 commit）
system-view
# VRP 5 路由器需全局开启 IPv6
ipv6
# 创建 OSPFv3 进程 1 并指定 Router ID
ospfv3 1
 # 手工配置 32-bit Router ID
 router-id 10.10.0.1
# 进入接口启用 IPv6 与 OSPFv3
interface GigabitEthernet0/0/0
 # 开启接口 IPv6 协议栈
 ipv6 enable
 # 自动生成 fe80:: 链路本地地址
 ipv6 address auto link-local
 # 配置全局单播 IPv6 地址
 ipv6 address 2001:DB8:12::1 64
 # 绑定接口到骨干区域 0
 ospfv3 1 area 0.0.0.0
# 开启 SNMPv3 兼容监控
snmp-agent sys-info version v3
# 开启受限款 NETCONF over SSH
snetconf server enable
```

```text [验证与排障命令]
# 核查活跃 NETCONF 管理会话（VRP 8）
display netconf session
# 检查是否存在漏发 commit 的 candidate 残留
display configuration candidate changes
# 核查 Telemetry 传感器路径解析状态（RESOLVED）
display telemetry sensor-path
# 核查 Dial-Out 订阅状态（ACTIVE）与丢包计数
display telemetry subscription sub-ifm
# 核查 OSPFv3 邻居（Full）及 fe80:: 链路本地地址
display ospfv3 peer
# 核查 OSPFv3 LSDB 中 Type 8 与 Type 9 LSA
display ospfv3 lsdb
```

:::

```text [预期正常回显摘要（示例）]
# display telemetry subscription sub-ifm：State: ACTIVE  Encoding: GPB  Dest: 10.20.0.100:57400 (RESOLVED)
# display ospfv3 peer：Area 0.0.0.0  Neighbor ID: 10.10.0.2  State: Full/DR  Interface: GE1/0/0 (FE80::2)
```

## 5. 高频故障拦截与排障闭环

| 故障现象 | 平面 | 根因 | 首选定位命令 | 修复动作 |
| :--- | :---: | :--- | :--- | :--- |
| `<edit-config>` 报错或配置未生效 | 控制面 | **YANG 约束校验失败回 `<rpc-error>`**，或漏发 `<commit/>` | `display configuration candidate changes` | 按 `<error-path>` 修正并补发 `<commit/>` |
| 控制器无法连接 `TCP 830` | 控制面 | 漏配 `snetconf server enable` / `ssh server-source` 或 ACL 拦截 | `display ssh server status` | 开启服务并放行 `TCP 830` |
| Telemetry 状态 `INACTIVE` | 数据面 | `sensor-path` 版本不匹配或 TLS 证书/NTP 异常 | `display telemetry sensor-path` | 对齐 YANG 路径、证书与时钟 |
| Collector 收到流但解码失败 | 数据面 | 编码格式或 `.proto` 版本与设备 VRP 不一致 | `display telemetry subscription` | 统一 `encoding gpb` 与 `.proto` |
| OSPFv3 邻居无法到 `Full` | 控制面 | 缺 32-bit `router-id` 或 **`Instance ID`** 不一致 | `display ospfv3 error` | 手工配唯一 ID 并对齐 `instance` |

```mermaid
flowchart TD
    S["配置未生效或 Collector 无 Telemetry 数据"] --> C1{"display netconf session 是否有 TCP 830 会话?"}
    C1 -- "否" --> F1["查 snetconf server enable、ssh server-source 与端口 830"]
    C1 -- "是" --> C2{"rpc-reply 是否为 ok 且已 commit 入 running?"}
    C2 -- "否" --> F2["按 rpc-error 修正 YANG 字段, 或补发 commit 清理 candidate"]
    C2 -- "是" --> C3{"sensor-path 为 RESOLVED 且 subscription 为 ACTIVE?"}
    C3 -- "否" --> F3["修正 YANG 路径、排查 57400 路由与 TLS/NTP 时钟"]
    C3 -- "是" --> F4["核对采集端 .proto 文件版本与 encoding gpb"]
```

### 考证与面试自测

1. **为什么 OSPFv3 要把 IPv6 前缀从 Type 1 / 2 剥离到 Type 8 / 9 LSA？**
   实现拓扑与前缀解耦：接口 IPv6 地址增删仅泛洪 Type 9 LSA 并触发 **PRC（部分路由计算）**，避免全区域 SPF 重算，提升大型 IPv6 网络稳定性。
2. **为什么 gRPC Dial-Out Telemetry 能支撑秒级监控而 SNMP 难以胜任？**
   SNMP 采用 Pull 轮询与低效 BER 编码，高频拉取易打满设备 CPU；Dial-Out 复用单条 HTTP/2 over TLS 持久连接主动推送紧凑 **GPB 二进制流**，且设备端自带精确采样时间戳。

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 原文件角色 | 处置方式 |
| :--- | :--- | :--- | :--- |
| `HCIE/02-专项配置模板.md` | —（原主文档保留对照） | 配置模板主文档 | NETCONF、Telemetry 与 OSPFv3 模板统一收口 |
| `HCIE/lessons/telemetry-*.md` | `archive/HCIE/lessons/telemetry-*.md` | 短卡片集合 | gRPC Dial-Out/Dial-In 与 GPB 已融合归档 |
| `HCIE/lessons/netconf-*.md` | `archive/HCIE/lessons/netconf-*.md` | 短卡片集合 | 四层架构、TCP 830 与 RPC 事务已融合归档 |
| `HCIE/lessons/yang-*.md` | `archive/HCIE/lessons/yang-*.md` | 短卡片集合 | YANG 节点类型与约束校验已融合归档 |
| `HCIE/lessons/sd-wan-*.md` | `archive/HCIE/lessons/sd-wan-*.md` | 短卡片集合 | 控制器南向闭环上下文已对齐归档 |

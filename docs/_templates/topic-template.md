---
id: hcia-your-topic-slug
title: 协议或专题名称（示例模板）
track: hcia
type: topic
status: draft
rfc:
  - RFC XXXX
tags:
  - hcia
  - packet-flow
  - vrp
poster: dhcp
legacy_sources:
  - HCIA/lessons/example.md
---

# 协议或专题名称

> 一句话结论：概括该协议解决的核心网络问题、最关键的报文改写点以及最高频的排障截断位置。

## 1. 协议定位与参考拓扑

简述所属 OSI 层级、传输封装（协议号 / 端口号 / 组播或广播地址）以及默认计时器。

| 设备角色 | 接口与 IP | 关键标识 / 参数 | 职责说明 |
| :--- | :--- | :--- | :--- |
| 设备 A | `GE0/0/0 · 10.0.12.1/24` | `[填入关键参数]` | 发起端 / 客户端 |
| 设备 B | `GE0/0/0 · 10.0.12.2/24` | `[填入关键参数]` | 转发点 / 服务端 |

## 2. 报文数据流动与封装演变

<!-- 若已在 docs/.vitepress/data/flows/<id>.json 注册协议键，替换下方的 protocol 值 -->
<PacketFlowPoster protocol="dhcp" />

```mermaid
sequenceDiagram
    participant A as "设备 A (10.0.12.1)"
    participant B as "设备 B (10.0.12.2)"
    A->>B: "Step 1: 请求报文 (关键字段)"
    B-->>A: "Step 2: 应答报文 (关键字段)"
```

| 阶段 | 方向 | 入站封装 | 节点动作 | 出站封装 |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `A → B` | `[入站关键头]` | `[核验 / 改写 / 压栈]` | `[出站关键头]` |

## 3. 关键报文逐字段解析

### 3.1 核心阶段报文结构

> 线速帧摘要：`IPv4(...) | L4(...) | Proto(...)`

| 层级 | 字段名 | 长度 | 典型值 | HEX 片段 | 工程与排障含义 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L3 IPv4 | `Src / Dst IP` | 20B | `10.0.12.1 → 10.0.12.2` | `0A 00 0C 01 ...` | 决定单播、组播还是广播转发边界 |
| 协议载荷 | `[关键字段]` | 4B | `[典型值]` | `[XX XX]` | 标注是否属于高频故障拦截字段 |

## 4. 华为 VRP 5 / VRP 8 配置与验证

::: code-group

```text [VRP 5（AR / S5700）]
# 进入系统视图
system-view
# 进入目标互联物理接口视图
interface GigabitEthernet0/0/0
 # 配置接口 IPv4 地址与子网掩码
 ip address 10.0.12.1 255.255.255.0
# 退出互联接口视图
quit
```

```text [VRP 8（CE / NE）]
# 进入系统视图
system-view
# 进入目标互联物理接口视图（VRP 8 命名规范）
interface GE1/0/0
 # 配置接口 IPv4 地址与子网掩码
 ip address 10.0.12.1 255.255.255.0
# 退出互联接口视图
quit
# 提交候选配置使其在运行态生效（VRP 8 必需）
commit
```

```text [通用验证与抓包核查]
# 查看设备软件版本与运行平台摘要（替换为协议专属 display 命令）
display version
```

:::

## 5. 高频故障拦截与排障闭环

| 故障现象 | 命中阶段 | 故障报文特征 | 首选定位命令 | 修复动作 |
| :--- | :--- | :--- | :--- | :--- |
| `[现象描述]` | Step 1 | `[错包/丢弃字段]` | `display ...` | `[配置修正要点]` |

```mermaid
flowchart TD
    S["故障现象入口"] --> C1{"关键字段是否一致?"}
    C1 -- "否" --> F1["修正两端不匹配参数"]
    C1 -- "是" --> C2["核查下层路由或 ACL 过滤"]
```

## 6. 旧文档合并与归档追踪

| 原始仓库路径 | 归档路径 | 处置方式 | 说明 |
| :--- | :--- | :--- | :--- |
| `HCIA/lessons/example.md` | `archive/HCIA/lessons/example.md` | 待融合归档 | 替换为真实迁移条目 |

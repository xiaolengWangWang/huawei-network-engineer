---
id: doc-schema-v3
title: 知识文档规范与五段式写作契约
track: meta
type: reference
status: stable
tags: [schema, frontmatter, vrp, mermaid]
---

# 知识文档规范与五段式写作契约（v3）

本规范由动态报文数据流海报反推沉淀，用于统一 `xiaolengWangWang/huawei-network-engineer` 重构后 `docs/` 目录下所有知识文档的结构、元数据和华为 VRP 语法质量，由 `scripts/validate_docs.py` 自动门禁执行。

## 一、极简 Frontmatter 字段（5 必填 + 4 可选）

相比旧版 Schema v2 的 10 个必填字段，v3 收敛为 **5 个必填字段 + 4 个可选字段**，降低人工维护成本并保留自动化索引能力：

| 字段 | 必填 | 类型 / 枚举值 | 说明 |
| :--- | :---: | :--- | :--- |
| `id` | 是 | `kebab-case` 字符串 | 全站唯一标识，如 `hcia-dhcp-dora-relay` |
| `title` | 是 | 字符串 | 文档主标题（兼作侧边栏与 `catalog.json` 显示名） |
| `track` | 是 | `hcia` \| `hcip` \| `hcie` \| `lab` \| `runbook` \| `meta` | 所属知识路线或功能区 |
| `type` | 是 | `topic` \| `runbook` \| `lab` \| `index` \| `reference` | 决定是否触发五段式章节硬性校验 |
| `status` | 是 | `draft` \| `review` \| `stable` \| `archived` | 发布生命周期状态 |
| `rfc` | 否 | 字符串数组 | 关联协议标准，如 `["RFC 2131", "RFC 2132"]` |
| `tags` | 否 | 字符串数组 | 检索与聚合标签，建议 3–6 个 |
| `poster` | 否 | 字符串 | 对应 `docs/.vitepress/data/flows/<id>.json`（经 `packets.js` 自动聚合）中的协议键（如 `dhcp`） |
| `legacy_sources` | 否 | 字符串数组 | 已融合或归档的旧仓库相对路径清单 |

## 二、五段式深度专题结构（强制契约）

所有 `type: topic` 文档必须包含以下 **5 个二级标题**（前缀关键词须匹配校验脚本正则，便于跨文档横向检索）：

1. `## 1. 协议定位与参考拓扑` — 用 2–4 句话交代协议解决的工程问题、OSI 层级、核心协议号/端口号与标准实验拓扑参数表。
2. `## 2. 报文数据流动与封装演变` — 嵌入 `<PacketFlowPoster protocol="<id>" />`（若尚未建 JSON 数据流则保留 Mermaid 时序/流向降级图），并总结每一跳的封装、改写或标签弹栈动作。
3. `## 3. 关键报文逐字段解析` — 按阶段列出分层（L2 / L3 / L4 / MPLS / 协议载荷）、字段名、长度、典型值、十六进制片段与排障意义；高频故障字段使用高亮标注。
4. `## 4. 华为 VRP 5 / VRP 8 配置与验证` — 使用 VitePress `::: code-group` 区分 **VRP 5（AR / S5700）** 与 **VRP 8（CE / NE，显式包含 `commit`）**；**每条非空命令行**正上方紧跟一行 `# 中文注释`（由 `scripts/validate_docs.py` 强制门禁校验）。
5. `## 5. 高频故障拦截与排障闭环` — 汇总现象、命中阶段、故障报文特征、定位命令与修复动作，并附 Mermaid 排障决策树与自测题。

建议在文末补充可选的 `## 6. 旧文档合并与归档追踪`，列出由 `archive/` 合并进来的原始路径，保持版本脉络清晰。

## 三、华为 VRP 与 Mermaid 编写红线

- **零 Cisco IOS 泄露**：禁止出现 `show ip route`、`show ip ospf`、`show running-config`、`conf t`、`router ospf`、`no shutdown` 等思科 IOS 命令（对比说明段落除外，但建议统一使用华为 `display` / `system-view` / `undo shutdown`）。
- **命令注释规范**：采用**逐行 1:1 `# 中文注释` 强制门禁**：`docs/` 专题 CLI 块、`topic-template.md` 与 `docs/.vitepress/data/flows/*.json` 中每条非空命令行（含 `system-view`、`interface`、`quit`、`commit`、`display` 等）正上方必须紧跟一行非空 `# 中文注释`，禁止在命令末尾追加行尾 `#`，确保复制工具按行过滤 `#` 后直接产出可执行纯华为 VRP 命令。
- **Mermaid 节点安全引号**：凡节点文本包含圆括号 `()`、方括号 `[]` 或冒号 `:` 时，必须使用双引号包裹，例如 `R1["SW / 网关 (Vlanif10)"]`，禁止裸写 `R1[SW / 网关 (Vlanif10)]`。
- **封装层级语义色（与动态海报统一）**：L2 帧头 `#94a3b8`、L3 IPv4 `#38bdf8`、L4 UDP/TCP `#818cf8`、MPLS 标签 `#f59e0b`、协议载荷 `#10b981`、故障/拦截 `#fb7185`。

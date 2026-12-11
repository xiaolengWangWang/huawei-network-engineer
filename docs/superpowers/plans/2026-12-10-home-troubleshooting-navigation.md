# P0 首页导航与故障排障入口 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 让首页故障入口直接打开有条件分支、检查命令和判断标准的故障章节，同时保留三个主入口。

**Architecture:** 在现有短课正文中增加稳定的故障排查锚点；新增统一排障索引；根 README 只负责三个入口和常见现象跳转，不复制课程正文。

**Tech Stack:** Markdown、GitHub Contents API、临时 Markdown 链接/锚点检查脚本。

**Spec:** `docs/superpowers/specs/2026-12-10-home-troubleshooting-navigation-design.md`

## Global Constraints

- 首页严格保留三个主入口：从零学习、按现象排障、找实验和命令。
- 不删除、不移动、不重命名现有课程和实验。
- 命令块只放 CLI；详细中文解释放在命令块外。
- 未有设备原始输出时，不得标注为实测通过。
- 不直接修改 main；通过独立分支和 PR 交付。

## Review Focus

- 相对链接包含中文、空格或 URL 编码时仍应正确解析。
- Markdown 锚点需按 GitHub 标题规则生成，不能只检查目标文件存在。
- 故障图的“有/没有”分支不能遗漏中间设备或回程方向。
- DHCP 服务器模式和 Relay 模式必须分开说明，不能把只适用于某一种模式的命令写成通用步骤。
- BGP Established、OSPF Full、VPNv4 收到路由都不能被误写成业务可达。

---

### Task 1: 建立统一排障索引并修正首页导航

**Files:**
- Create: `guides/troubleshooting-index.md`
- Modify: `README.md`

**Interfaces:**
- 直接引用 Task 2/3/4 创建的章节锚点。
- 首页“按现象排障”列表只保留摘要和链接；完整清单放在新索引。

- [x] **Step 1: 写出导航验收检查**
  - 检查根 README 恰好包含三个一级学习入口标题。
  - 检查 DHCP、BGP、OSPF、VPN 的首页链接都包含明确锚点。
  - 检查索引列出四类症状并引用对应短课。
- [x] **Step 2: 在基线验证中确认目标锚点缺失**
  - 当前 DHCP 短课没有故障章节锚点；新建锚点检查应报告失败。
- [x] **Step 3: 创建 `guides/troubleshooting-index.md`**
  - 按 HCIA、HCIP、HCIE 分组；每条包含现象、先看什么、目标章节。
- [x] **Step 4: 更新 `README.md`**
  - 保持三个入口名称和顺序；将常见故障链接改为精确锚点，并增加完整排障索引链接。
- [x] **Step 5: 验证索引和首页**
  - 运行 Markdown 相对链接与锚点检查；首页三个入口数量必须仍为 3。
- [x] **Step 6: Commit**
  - `docs(nav): add troubleshooting index and direct home links`

### Task 2: 把 DHCP 正常流程与 DHCP 故障决策分开

**Files:**
- Modify: `HCIA/lessons/dhcp.md`

**Interfaces:**
- 提供稳定锚点（使用正文中的显式 ASCII HTML id）：`#dhcp-troubleshooting`。
- 使用现有 DHCP 实验的设备和命令，不虚构设备实测结果。

- [x] **Step 1: 写出 DHCP 故障章节验收检查**
  - 检查图中分别出现 Discover 是否发出、服务器/Relay 是否收到、Offer 是否生成、终端是否收到、Request/ACK 是否完成。
  - 检查服务器模式与 Relay 模式有独立检查说明。
- [x] **Step 2: 验证当前短课不满足分支要求**
  - 当前 DORA 流程是单一路径；故障分支检查应失败。
- [x] **Step 3: 新增故障排查章节**
  - 用 Mermaid 决策图描述分支。
  - 提供终端抓包点、交换机/VLAN 检查、地址池检查、Relay/回程检查。
  - 对命令逐条说明执行设备、视图、字段与预期结果。
- [x] **Step 4: 验证章节**
  - 确认每个失败分支都指向下一检查点；链接回实验和短课目录有效。
- [x] **Step 5: Commit**
  - `docs(hcia): add branch-based DHCP troubleshooting`

### Task 3: 完善 BGP 前缀缺失的发送端到接收端排障

**Files:**
- Modify: `HCIP/lessons/bgp-missing-prefix.md`

**Interfaces:**
- 提供稳定锚点（使用正文中的显式 ASCII HTML id）：`#bgp-missing-prefix-troubleshooting`。
- 示例目标前缀固定为 `192.0.2.0/24`；邻居状态与业务可达性分开判断。

- [x] **Step 1: 写出 BGP 分支验收检查**
  - 分支覆盖发送端 BGP 表、向指定 Peer 的发布记录、接收端地址族/入口策略、接收端 BGP 表、RIB/FIB 和回程。
- [x] **Step 2: 验证现有线性流程缺少必要分支**
  - 当前图只有单一路径，检查应报告缺少分支。
- [x] **Step 3: 扩展故障章节**
  - 将发送端、发布端、接收端、路由安装、数据转发拆成判断节点。
  - 命令标注设备与视图，解释核对字段；平台差异以提示说明。
- [x] **Step 4: 验证章节**
  - 确认目标前缀在每个检查点都有明确“存在/不存在”下一步。
- [x] **Step 5: Commit**
  - `docs(hcip): expand BGP missing-prefix decision tree`

### Task 4: 核对并补齐 OSPF 与 MPLS VPN 故障锚点

**Files:**
- Modify: `guides/ospf-neighbor.md`
- Modify: `HCIE/lessons/vpn-route-import.md`

**Interfaces:**
- OSPF 提供锚点：`#ospf-neighbor-troubleshooting`。
- VPN 提供锚点：`#vpn-route-import-troubleshooting`。

- [x] **Step 1: 写出 OSPF / VPN 锚点验收检查**
  - OSPF 覆盖邻接状态、LSDB、OSPF 路由、全局 RIB 和业务。
  - VPN 覆盖 VPNv4 前缀、RT 匹配、VRF 导入策略、下一跳/标签、VRF 路由和双向业务。
- [x] **Step 2: 验证当前章节锚点缺失或不完整**
- [x] **Step 3: 增加排障章节**
  - 保留原有正常原理内容；新增分支流程和命令解释。
- [x] **Step 4: 验证锚点、命令和返回链接**
- [x] **Step 5: Commit**
  - `docs(nav): add OSPF and VPN troubleshooting anchors`

### Task 5: 全仓库相关链接与内容验收

**Files:**
- Verify: `README.md`
- Verify: `guides/troubleshooting-index.md`
- Verify: 四份故障短课

- [x] **Step 1: 检查根 README 和索引所有相对链接**
- [x] **Step 2: 检查所有锚点存在，排除大小写和 URL 编码错误**
- [x] **Step 3: 检查三个首页入口仍然唯一、顺序不变**
- [x] **Step 4: 检查 Mermaid 代码围栏配对、命令块与中文说明分离**
- [x] **Step 5: 检查内容变更仅涉及上述六个文件（README、排障索引和四份短课）；另允许新增本设计文档与实施计划**
- [x] **Step 6: 创建 PR 到 main，不在本轮自动合并**


## Execution record

- Implemented on branch: `docs/p0-troubleshooting-navigation-v1`.
- Task 1 verification: three home entry headings and their order retained; index and four direct anchors present.
- Task 2 verification: DHCP Discover / Offer / Request / ACK branches, server-vs-Relay distinction, `giaddr` / Option 82 notes, and command caveats checked.
- Task 3 verification: sender route, per-peer advertised-routes, receiver received/accepted distinction, import/export direction, BGP table, global RIB, FIB, next-hop and return path checked.
- Task 4 verification: OSPF peer / LSDB / OSPF route / global RIB / FIB path checked; VPNv4 / RT / import policy / next-hop / VRF route / label / LSP / return path checked.
- Task 5 verification: 54 relative Markdown links resolved; all 8 fragment links matched explicit anchors; all code fences paired; four decision graphs present with branch edges.
- No real device output or packet capture was supplied. All CLI examples are diagnostic guidance and are not reported as live-tested results.
- Final review: self-review (no subagent tool available); no Critical/Important issues remain after checking the plan, all changed files, links, anchors, and command references.
- Pull request created: [#6](https://github.com/xiaolengWangWang/huawei-network-engineer/pull/6), base `main`; the PR remains open and unmerged.
- No main-branch merge performed.

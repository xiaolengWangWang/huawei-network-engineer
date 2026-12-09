# HCIA 实验课程深化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 将 HCIA 学习目录补齐为包含逐设备配置、验证结果和故障恢复的分阶段实操课程。

**Architecture:** 每个实验使用独立 Markdown 文件，统一采用“目标—拓扑—地址—配置—验证—预期—故障—恢复—边界”结构；README 和总实验手册负责导航。

**Tech Stack:** Markdown、Mermaid、Huawei VRP CLI 示例；无新增运行时依赖。

**Spec:** ../specs/2026-12-09-hcia-lab-course-design.md

## Global Constraints

- 仅在 feature/hcia-datacom-knowledge-expansion 分支工作。
- 不合并 main、不发布版本。
- 不把未实测的配置描述为已通过。
- 设备型号/VRP 版本差异必须显式标注。
- WLAN 型号未知时不编造型号专属命令。

## Review Focus

- /30 点到点地址、/24 业务网段和 OSPF 反掩码是否一致。
- 静态路由是否包含回程路由。
- ACL 是否绑定正确接口和方向，规则是否误伤内网流量。
- NAT 示例是否区分地址转换与安全授权。
- STP/Eth-Trunk 与 WLAN 实验是否明确标注平台差异。

---

### Task 1: 基础接入、VLAN 与三层静态路由实验

**Files:**
- Create: HCIA/labs/03-基础接入与VRP命令.md
- Create: HCIA/labs/04-VLAN与Trunk.md
- Create: HCIA/labs/05-VLANIF与静态路由.md

**Interfaces:**
- Consumes: HCIA/labs/02-分阶段基础实验手册.md 中实验 1～3 的主题。
- Produces: 三份可独立执行的基础实验，供 HCIA README 和总实验索引引用。

- [x] 每份文档包含拓扑、地址、逐设备配置、验证、预期、故障和恢复。
- [x] 核对所有地址、掩码、网关与静态路由下一跳。

### Task 2: OSPF、DHCP/ACL/NAT、STP/Eth-Trunk 实验

**Files:**
- Create: HCIA/labs/06-单区域OSPF.md
- Create: HCIA/labs/07-DHCP-ACL-NAT.md
- Create: HCIA/labs/08-STP与Eth-Trunk.md

**Interfaces:**
- Consumes: Task 1 的 VLANIF 和三层互联拓扑。
- Produces: 动态路由、网络服务、安全与二层可靠性实验。

- [x] OSPF 覆盖邻居、LSDB、路由安装和回程验证。
- [x] DHCP、ACL、NAT 分别验证，不混淆功能语义。
- [x] STP 与 Eth-Trunk 分成独立子实验，给出成员状态与故障恢复。

### Task 3: IPv6/WLAN 与综合实验验收

**Files:**
- Create: HCIA/labs/09-IPv6与WLAN验证.md
- Modify: HCIA/labs/01-企业网综合实操实验.md

**Interfaces:**
- Consumes: 前述地址规划、路由、安全和验证方法。
- Produces: IPv6 静态路由实验、平台相关 WLAN 验证清单、完整综合实验验收步骤。

- [x] IPv6 地址、下一跳和回程路由一致。
- [x] WLAN 标明 AC/AP 型号和版本依赖，不提供未经核实的通用 CLI。
- [x] 综合实验补齐预期结果、故障恢复和生产使用警告。

### Task 4: 导航与版本说明

**Files:**
- Modify: HCIA/README.md
- Modify: HCIA/labs/02-分阶段基础实验手册.md
- Modify: HCIA/参考资料与版本说明.md

- [x] 新增实验全部进入学习导航。
- [x] 课程文档说明实验平台和官方考纲版本边界。

### Task 5: 文档质量验证

- [x] 读取所有新增/修改文档。
- [x] 检查仓库内相对链接无断链。
- [x] 检查代码围栏成对。
- [x] 检查每个可执行实验的必需章节齐全。
- [x] 复核地址、反掩码、静态路由和 ACL 方向。
- [x] 明确记录未进行真实设备/模拟器验证的项目。

**Expected:** 所有结构化文档检查通过；没有证据时不声称设备实测或 CI 通过。


**Execution note:** 文档已写入独立实验文件；结构检查结果记录在本轮验收中。物理设备/模拟器验证仍需在具备相应镜像的环境完成。

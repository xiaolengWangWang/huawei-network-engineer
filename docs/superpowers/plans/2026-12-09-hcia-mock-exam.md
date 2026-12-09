# HCIA 模拟考试与实操评分 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 建立原创 HCIA 模拟卷、答案解析、自动评分工具、错题分析和综合实操评分体系。

**Architecture:** JSON 作为考试与答案键的数据源；Markdown 供学习者阅读；Python 标准库 CLI 负责客观题评分和领域分析；实操题采用人工量表。

**Tech Stack:** Markdown、JSON、Python 3 标准库、unittest。

**Spec:** ../specs/2026-12-09-hcia-mock-exam-design.md

## Global Constraints

- 仅在 feature/hcia-datacom-knowledge-expansion 分支工作。
- 不合并 main、不发布版本。
- 题目全部原创，不复制真实考试题。
- 不把训练分数说成官方考试成绩或官方通过线。
- 不把自然语言配置题伪装成自动评分。
- Python 工具仅使用标准库。

## Review Focus

- 题型计分总和必须精确为 100。
- 答案键与题目 JSON 的 ID 必须一一对应。
- 多选必须按集合匹配，不能受选项输入顺序影响。
- 缺答为 0 分；未知题号应报告；考试 ID 不匹配应拒绝评分。
- 数值题不能把 bool 当作整数。
- 域统计必须将缺答计为该领域的失分。

---

### Task 1: 先建立自动评分器测试

**Files:**
- Create: HCIA/tests/test_grade_exam.py

- [x] 测试单选、多选（顺序无关）、判断、数值正确得分。
- [x] 测试错误答案和漏答得分为 0。
- [x] 测试未知题号报告。
- [x] 测试领域统计和训练建议。
- [x] 测试考试 ID/答案键不匹配和非法数据拒绝。
- [x] 在实现评分器前运行测试，确认因模块缺失而失败。

### Task 2: 实现标准库评分 CLI

**Files:**
- Create: HCIA/tools/grade_exam.py

- [x] 实现输入校验、逐题评分、领域统计和错题解析。
- [x] 支持 --format text|json，默认 text。
- [x] 支持 --output 写入报告文件。
- [x] 对无效 JSON、未知题号、缺失答案键返回明确错误。
- [x] 运行单元测试，确认 RED 转 GREEN。

### Task 3: 创建 42 题模拟卷和答案键

**Files:**
- Create: HCIA/exams/01-模拟考试-questions.json
- Create: HCIA/exams/01-模拟考试-answer-key.json
- Create: HCIA/exams/01-模拟考试-试卷.md
- Create: HCIA/exams/01-模拟考试-答案解析.md

- [x] 20 单选、10 多选、10 判断、2 数值，合计 100 分。
- [x] 覆盖网络基础、二层、路由、服务、安全、WLAN/IPv6、运维。
- [x] 每题含领域标签；答案键每题含简明解析。
- [x] Markdown 试卷与 JSON 问题内容一致，答案不出现在试卷。
- [x] 使用脚本对样例答题 JSON 进行端到端评分。

### Task 4: 企业网综合实操评分体系

**Files:**
- Create: HCIA/exams/02-企业网综合实操考核.md
- Create: HCIA/exams/03-评分规则与错题复习.md

- [x] 提供拓扑、需求、地址规划任务、设备配置任务和验收命令。
- [x] 评分量表合计 100 分，明确部分得分和关键错误。
- [x] 给出按知识领域的错题复习路径和复测条件。

### Task 5: 导航与课程计划更新

**Files:**
- Modify: HCIA/README.md
- Modify: HCIA/08-练习题库与答案解析.md
- Modify: HCIA/11-六周学习计划.md
- Modify: SKILL.md

- [x] 增加模拟考试、答案解析、实操考核和评分工具入口。
- [x] 六周学习计划纳入阶段测验与综合实操。
- [x] 技能说明引导使用原创题库，并声明官方考纲需另行核验。

### Task 6: 最终质量验证

- [x] 运行全部 Python 单元测试。
- [x] 使用完整正确答案样例评分，确认 100/100。
- [x] 使用错误/漏答样例评分，确认领域分析与错题清单正确。
- [x] 校验 42 个题目 ID 唯一且答案键覆盖完整。
- [x] 校验总分和题型分值分布。
- [x] 检查相对链接、Markdown 围栏和试卷答案泄漏。
- [x] 明确记录本轮没有在真实 VRP 设备上执行实验。

**Expected:** 自动评分与文档静态检查通过；不声称模拟器/物理设备实测或 CI 通过。


## Execution Record

- 自动评分器按测试先行实施；初始缺少模块时确认 RED，补齐实现后转为 GREEN。
- 额外覆盖重复多选项：先观察到重复选项被错误判为正确，再修复为拒绝重复选项并通过测试。
- 42 道题、100 分、20 单选/10 多选/10 判断/2 数值，题目与答案键 ID 一一对应。
- 试卷题干和选项与 JSON 数据一致；答案键完整且每题都有解析。
- GitHub Actions：运行 48194667413，Python 3.11、3.12、3.13 均成功；每个版本 13 项单元测试通过，完整试卷 JSON/CLI smoke test 成功。
- Markdown 相对链接检查无断链，代码围栏检查通过；实操评分项合计 100 分。
- 未在真实设备或模拟器上执行 VLAN/OSPF/DHCP/ACL/NAT 实验；实操设备验证仍需按目标型号和 VRP 版本完成。
- 本阶段仅在开发分支提交，未合并 main，未发布版本。

# Knowledge Schema v2：单点事实源与文档元数据规范

## 1. 目标

知识正文只在原子文档中人工维护。课程导航、排障索引、AI 检索目录、合集讲义和技能包均从原子文档派生，避免同一知识点在多个合集、索引和技能参考中重复维护。

第一阶段只建立目录、元数据规范、模板、索引生成器和质量门禁。旧目录中的 HCIA、HCIP、HCIE 文档暂时不移动、不删除；迁移完成前，未迁移内容仍以旧文件为现行来源。

## 2. 权威源目录

| 目录 | type | 职责 |
| --- | --- | --- |
| curriculum/hcia/ | concept | HCIA 概念、协议机制和考试知识 |
| curriculum/hcip/ | concept | HCIP 概念、协议机制和考试知识 |
| curriculum/hcie/ | concept | HCIE 概念、协议机制和考试知识 |
| labs/hcia/、labs/hcip/、labs/hcie/ | lab | 对应认证等级的可复现实验卡 |
| labs/capstone/ | lab | 跨等级综合实验 |
| runbooks/ | runbook | 跨等级、按故障现象组织的排障 SOP |
| reference/ | reference | VRP 命令速查、配置模板、割接和工程参考 |
| assets/diagrams/ | — | 与原子文档 slug 对应的图表素材 |

每份原子文档只归属一个权威目录。禁止把同一份正文复制到合集章、Skill 参考或多个等级目录中。

## 3. Frontmatter：10 个必填字段 + 条件字段 order

每份原子文档必须在正文最前面写 YAML Frontmatter。以下 10 个字段始终必填：

- id
- title
- type
- level
- domain
- protocols
- platform
- symptoms
- related
- status

order 是条件字段：concept 和 lab 必须提供正整数 order；runbook 和 reference 不需要 order，可省略。

### 3.1 字段定义

| 字段 | 类型 | 规则 |
| --- | --- | --- |
| id | string | 全仓库唯一，使用小写 kebab-case |
| title | string | 面向读者的中文或中英文标题 |
| type | enum | concept / lab / runbook / reference |
| level | enum | hcia / hcip / hcie / cross |
| domain | slug | switching、routing、bgp、mpls、vxlan、security、l2-security、ha、automation、wireless、qos、ipv6、services、design、operations |
| order | integer | concept/lab 必填；同 type、同 level 内唯一，从 1 开始 |
| protocols | string[] | 小写协议或技术标签；没有时使用空数组 |
| platform | enum | vrp5 / vrp8 / usg / all |
| symptoms | string[] | 可用于现象检索的短语；没有时使用空数组 |
| related | object | 必须含 labs 和 runbooks 两个数组，数组成员填写目标文档 id |
| status | enum | draft / review / stable / deprecated |

### 3.2 目录与元数据一致性

- curriculum/{level}/ 下的文档必须是 type: concept，level 必须与目录名一致。
- labs/{level}/ 下的文档必须是 type: lab，level 必须与目录名一致。
- labs/capstone/ 下的文档必须是 type: lab，level: cross。
- runbooks/ 下必须是 type: runbook；level 可为 hcia、hcip、hcie 或 cross。
- reference/ 下必须是 type: reference；level 可为 hcia、hcip、hcie 或 cross。
- 正文文件名使用稳定 slug：全小写英文、数字和短横线，不使用章节数字前缀。

## 4. 自动生成文件

以下文件由 scripts/build_indexes.py 管理，禁止手工修改生成区：

- README.md 中 AUTO-INDEX 标记之间的区域
- curriculum/{hcia,hcip,hcie}/INDEX.md
- labs/{hcia,hcip,hcie,capstone}/INDEX.md
- labs/INDEX.md
- runbooks/INDEX.md
- reference/INDEX.md
- catalog.json

新增原子文档后执行：

~~~bash
python scripts/build_indexes.py
python scripts/validate_repo.py
~~~

CI 使用 --check 模式，确保提交的索引和 catalog 与原子文档一致。

## 5. 质量门禁

scripts/validate_repo.py 检查：

1. Frontmatter 必填字段、类型、枚举、目录归属、id 唯一性和 order 唯一性。
2. 相对 Markdown 链接和本地图片路径是否存在。
3. related.labs / related.runbooks 是否指向存在且类型正确的文档 id。
4. Mermaid 节点标签含冒号或括号时是否使用双引号或单引号包裹。
5. VRP 命令代码块是否误混 Cisco IOS 命令。
6. assets/diagrams/ 中没有被文档引用的图片只报告 warning，不阻断构建。

当前校验范围仅覆盖新架构的四个权威源目录。旧目录在后续迁移阶段逐步纳入，不因历史文档差异阻断第一阶段。

## 6. 迁移纪律

- 新知识点进入新架构后，只能编辑其原子源文件。
- 旧合集章不得继续保留第二份可编辑正文；迁移时应把独有内容并入原子文档，再把合集改成自动生成产物或纯链接导览。
- README、INDEX、catalog 和 dist 不是正文事实源。
- dist/ 是构建产物，不提交到 Git。
- 每次迁移按小批次进行：先迁移、再生成索引、再校验链接和内容，确认无遗漏后才下线旧副本。
- HCIA Exam Grader 的题库、答案、评分脚本和现有 workflow 路径在本阶段保持不变。

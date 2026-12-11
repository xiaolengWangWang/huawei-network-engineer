# Huawei Datacom 知识文档重构套件（VitePress 1.6.4）

本套件面向 `xiaolengWangWang/huawei-network-engineer` 仓库，按**「动态报文数据流 + 逐字段封装解析 + 带中文注释的纯华为 VRP 5/8 命令 + 高频故障拦截闭环」**五段式标准打造，开箱包含 3 篇标杆深度文档、数据驱动 Vue 3 报文流组件、2 份离线全屏动态海报，以及短卡片归档合并与质量校验脚本。

## 目录结构

| 路径 | 用途 |
| :--- | :--- |
| `docs/hcia/dhcp-dora-relay.md` | 标杆专题 1：DHCP DORA 跨网段地址获取与中继（RFC 2131 / 2132） |
| `docs/hcip/ospfv2-adjacency-lsdb.md` | 标杆专题 2：OSPFv2 邻接建立 7 状态机与 LSDB 同步（RFC 2328） |
| `docs/hcie/mpls-bgp-vpn-labels.md` | 标杆专题 3：MPLS BGP VPN 路由引入与双层标签转发（RFC 4364 / 3032） |
| `docs/.vitepress/data/packets.json` | 报文数据流单一数据源，新增协议无需修改 Vue 组件 |
| `docs/.vitepress/theme/components/PacketFlowPoster.vue` | Markdown 可直接嵌入的动态报文流海报组件（`<PacketFlowPoster protocol="..." />`） |
| `docs/public/posters/` | 两份零依赖离线 HTML 全屏海报（实时数据流全景版 + 排障流程图版） |
| `docs/_templates/` | 极简 Frontmatter 规范、专题写作模板、短卡片映射表与报文流 JSON Schema |
| `archive/` | 219 篇旧短卡片只读归档目录与自动生成的 `MANIFEST.md` 追溯清单 |
| `scripts/migrate_stubs_to_archive.py` | 识别 `< 2 KB` 短卡片、排除 9 篇深度微课、生成专题待融合草案并移入 `archive/` |
| `scripts/validate_docs.py` | 校验 Frontmatter、五段式结构、Cisco IOS 命令泄露、Mermaid 节点引号与海报引用 |
| `scripts/build_indexes_v3.py` | 自动生成 `docs/public/catalog.json`、侧边栏 JSON 与索引页 `AUTO:INDEX` 区块 |
| `.github/workflows/` | PR 自动文档校验与 `main` 分支 GitHub Pages 部署工作流 |

## 快速启动（本地预览与构建）

要求 Node.js `>= 18` 与 Python `>= 3.9`（脚本仅使用 Python 标准库，无需安装额外 pip 依赖）。

```bash
# 1. 解压并覆盖/合入仓库根目录后安装 VitePress
npm install

# 2. 同步索引、侧边栏与 catalog.json，并执行文档门禁校验
npm run docs:check

# 3. 启动本地热更新预览
npm run docs:dev

# 4. 打包静态站点（产物位于 docs/.vitepress/dist）
npm run docs:build
```

> 说明：3 篇标杆文档中的 Mermaid 流程图在 GitHub 原生即可渲染，所有包含括号、方括号或冒号的节点标签均已加双引号。若需在 VitePress 站点内直接渲染 Mermaid 代码块，可按需安装社区插件并在 `docs/.vitepress/config.mjs` 中包装配置；页面顶部的 `<PacketFlowPoster />` 交互式 SVG 数据流动画零额外插件即可运行。

## 合入现有仓库并迁移 219 篇短卡片

建议在新分支执行，先以默认 `--dry-run` 预演核对，确认无误再加 `--apply`：

```bash
# 1. 保留现有 SKILL.md、HCIA/exams/ 与 hcia-exam-grader.yml 不动，新建迁移分支
git checkout -b feat/docs-vitepress-v3

# 2. 将本套件文件复制到仓库根目录（不删除原有 HCIA/HCIP/HCIE 目录）

# 3. 预演短卡片识别、专题分组与重复 slug 冲突报告
python3 scripts/migrate_stubs_to_archive.py --repo . --dry-run

# 4. 确认映射后正式执行（Git 仓库内自动调用 git mv 保留历史）
python3 scripts/migrate_stubs_to_archive.py --repo . --apply

# 5. 重建索引、同步根目录 catalog.json 并运行全量校验
python3 scripts/build_indexes_v3.py --root . --sync-root
python3 scripts/validate_docs.py --root .
```

迁移脚本会自动跳过仓库中 9 篇既有深度微课（`HCIA/lessons/` 7 篇、`HCIP/lessons/bgp-missing-prefix.md`、`HCIE/lessons/vpn-route-import.md`），其余字节数低于阈值的短卡片会按 `docs/_templates/stub-consolidation-map.json` 汇总为待融合草案，原文无损移入 `archive/<原相对路径>` 并在 `archive/MANIFEST.md` 中记录 SHA256 与目标专题路径。

## 新增一篇标准专题只需 3 步

1. 复制 `docs/_templates/topic-template.md` 到对应目录（`docs/hcia/`、`docs/hcip/` 或 `docs/hcie/`）。
2. 如需配套动态报文流，参照 `docs/_templates/packet-flow.schema.json` 在 `docs/.vitepress/data/packets.json` 中追加一个协议对象，并在正文插入 `<PacketFlowPoster protocol="你的协议id" />`。
3. 运行 `npm run docs:check`，确认全部门禁通过后提交小批量 PR。

## 待后续分批补充内容

- 将仓库现有 16 篇主文档与 9 篇既有深度微课按 `HCIA → HCIP → HCIE` 顺序拆迁融合进 `docs/`。
- 将 `assets/diagrams/` 中的 14 张架构图复制至 `docs/public/diagrams/` 并在对应专题中按 `/diagrams/<文件名>` 引用。
- 将 `archive/` 中已生成待融合草案的短卡片要点逐步吸收进对应深度专题，保留 `archive/` 只读留档。

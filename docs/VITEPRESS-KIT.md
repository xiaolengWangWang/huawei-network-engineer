# Huawei Datacom 知识文档重构套件（VitePress 1.6.4 · v3.1）

本套件面向 `xiaolengWangWang/huawei-network-engineer` 仓库，采用**零覆盖（zero-clobber）**目录布局（不覆盖根目录 `README.md`、`.gitignore`、`SKILL.md` 及现有 `scripts/build_indexes.py`）。全站按**「动态报文数据流 + 逐字段封装解析 + 逐行 1:1 `# 中文注释` 纯华为 VRP 5/8 命令 + 高频故障拦截闭环」**五段式标准构建，内置 **6 篇标杆深度专题**（HCIA / HCIP / HCIE 各 2 篇）、数据驱动 Vue 3 报文流组件、2 份离线全屏动态海报，以及短卡片归档合并与自动校验脚本。

## 目录结构

| 路径 | 用途 |
| :--- | :--- |
| `docs/hcia/dhcp-dora-relay.md` | HCIA 标杆 1：DHCP DORA 跨网段地址获取与中继（RFC 2131 / 2132 / 3046） |
| `docs/hcia/vlan-and-vlanif.md` | HCIA 标杆 2：VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通（IEEE 802.1Q） |
| `docs/hcip/ospfv2-adjacency-lsdb.md` | HCIP 标杆 1：OSPFv2 邻接建立 7 状态机与 LSDB 同步（RFC 2328） |
| `docs/hcip/bgp-path-and-policy.md` | HCIP 标杆 2：BGP 状态机、Next-Hop 规则与华为选路策略（RFC 4271 / 4456 / 2918） |
| `docs/hcie/mpls-bgp-vpn-labels.md` | HCIE 标杆 1：MPLS BGP VPN 路由引入与双层标签转发（RFC 4364 / 3032 / 5036） |
| `docs/hcie/vxlan-evpn-fabric.md` | HCIE 标杆 2：VXLAN 封装与 BGP EVPN 控制面双平面（RFC 7348 / 7432 / 8365） |
| `docs/.vitepress/data/packets.json` | 6 协议报文数据流单一数据源（`dhcp` / `vlan` / `ospf` / `bgp` / `mpls` / `vxlan`） |
| `docs/.vitepress/theme/components/PacketFlowPoster.vue` | 可嵌入动态报文流组件（`<PacketFlowPoster protocol="..." />`，支持一键去注释复制） |
| `docs/public/posters/` | 两份零依赖离线 HTML 全屏海报（3 协议实时数据流全景版 + 排障流程图版） |
| `docs/_templates/` | 极简 Frontmatter 规范、专题写作模板、短卡片映射表、工作流模板与报文流 JSON Schema |
| `archive/` | 旧短卡片只读归档目录与自动生成的 `MANIFEST.md` 追溯清单 |
| `scripts/migrate_stubs_to_archive.py` | 识别 `< 2 KB` 短卡片、排除 9 篇深度微课、生成待融合草案并无损移入 `archive/` |
| `scripts/validate_docs.py` | 校验 Frontmatter、五段式结构、**逐行 1:1 `# 中文注释` 门禁**、Cisco IOS 泄露、Mermaid 引号与海报引用 |
| `scripts/build_indexes_v3.py` | 自动生成 `docs/public/catalog.json`、侧边栏 JSON 与索引页 `AUTO:INDEX` 区块 |
| `.github/workflows/` | PR 自动文档校验与 `main` 分支 GitHub Pages 部署工作流（镜像留存于 `docs/_templates/workflows/`） |

## 建议追加至仓库根目录 `.gitignore`

为避免覆盖仓库既有 `.gitignore`，解压本套件时请手动将以下条目追加到根目录 `.gitignore`：

```text
node_modules/
docs/.vitepress/cache/
docs/.vitepress/dist/
__pycache__/
*.pyc
.DS_Store
Thumbs.db
```

## 快速启动（本地预览与构建）

要求 Node.js `>= 18` 与 Python `>= 3.9`（校验与索引脚本仅使用 Python 标准库）。

```bash
# 安装 VitePress 依赖
npm install
# 同步索引、侧边栏与 catalog.json，并执行全量文档与逐行注释门禁校验
npm run docs:check
# 启动本地热更新预览
npm run docs:dev
# 打包静态站点（产物输出至 docs/.vitepress/dist）
npm run docs:build
```

## 新增一篇标准专题只需 3 步

1. 复制 `docs/_templates/topic-template.md` 到 `docs/hcia/`、`docs/hcip/` 或 `docs/hcie/`。
2. 编写纯华为 VRP 5 / VRP 8 配置块时，**每一条非空命令行正上方均须紧跟一行 `# 中文注释`**（不要写在行尾，否则 `validate_docs.py` 会拦截）；如需动态报文流，在 `docs/.vitepress/data/packets.json` 追加协议对象并在正文插入 `<PacketFlowPoster protocol="你的协议id" />`。
3. 运行 `npm run docs:check`，确认全部门禁通过后提交 PR。

## 后续工作流启用与短卡片归档

- 若通过缺少 `workflow` 权限的通道推送至远程分支，请从 `docs/_templates/workflows/` 手动复制两个 YAML 至 `.github/workflows/`（本地解压本 ZIP 已直接包含）。
- 归档旧短卡片前先执行 `python3 scripts/migrate_stubs_to_archive.py --repo . --dry-run` 预演，核对无误后再追加 `--apply`。

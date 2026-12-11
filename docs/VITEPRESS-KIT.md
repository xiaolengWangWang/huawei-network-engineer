# Huawei Datacom 知识文档重构套件（VitePress 1.6.4 · v3.2 全量版）

本套件面向 `xiaolengWangWang/huawei-network-engineer` 仓库，采用**零覆盖（zero-clobber）**目录布局（不覆盖根目录 `README.md`、`.gitignore`、`SKILL.md` 及现有 `scripts/build_indexes.py`）。全站按**「动态报文数据流 + 逐字段封装解析 + 逐行 1:1 `# 中文注释` 纯华为 VRP 5/8 命令 + 高频故障拦截闭环」**五段式标准构建，内置 **全量 19 篇深度专题**（HCIA 7 篇 / HCIP 7 篇 / HCIE 5 篇）、**19 套模块化交互式报文流**（`docs/.vitepress/data/flows/*.json` + `packets.js` 自动聚合）、2 份离线全屏动态海报，以及短卡片归档合并与自动校验脚本。

## 目录结构

| 路径 | 用途 |
| :--- | :--- |
| `docs/hcia/dhcp-dora-relay.md` | HCIA 1：DHCP DORA 跨网段地址获取与中继（`dhcp`，RFC 2131 / 2132 / 3046） |
| `docs/hcia/vlan-and-vlanif.md` | HCIA 2：VLAN、IEEE 802.1Q 与 VLANIF 跨网段互通（`vlan`，IEEE 802.1Q） |
| `docs/hcia/stp-and-link-aggregation.md` | HCIA 3：STP / RSTP 破环机制与 Eth-Trunk LACP 链路聚合（`stp-lacp`，IEEE 802.1D / 802.1w / 802.1AX） |
| `docs/hcia/tcpip-fundamentals.md` | HCIA 4：TCP/IP 基础转发、ARP 解析与 TCP 三次握手（`tcpip-arp`，RFC 826 / 791 / 9293） |
| `docs/hcia/routing-basics.md` | HCIA 5：IPv4 静态路由、最长前缀匹配与单区域 OSPF 入门（`routing-basics`，RFC 1812 / 4632 / 2328） |
| `docs/hcia/access-security-and-services.md` | HCIA 6：ACL 包过滤、NAT 地址转换与 SSH / AAA 基础运维（`acl-nat`，RFC 3022 / 4251 / 2865） |
| `docs/hcia/ipv6-wlan-wan.md` | HCIA 7：IPv6 NDP / SLAAC 无状态配置与 WLAN CAPWAP 隧道（`ipv6-ndp`，RFC 8200 / 4861 / 4862 / 5415） |
| `docs/hcip/ospfv2-adjacency-lsdb.md` | HCIP 1：OSPFv2 邻接建立 7 状态机与 LSDB 同步（`ospf`，RFC 2328） |
| `docs/hcip/isis-routing.md` | HCIP 2：IS-IS 协议架构、NSAP / NET 编址与 LSP 泛洪同步（`isis`，ISO/IEC 10589 / RFC 1195 / 5305） |
| `docs/hcip/bgp-path-and-policy.md` | HCIP 3：BGP 状态机、Next-Hop 规则与华为选路策略（`bgp`，RFC 4271 / 4456 / 2918） |
| `docs/hcip/route-control.md` | HCIP 4：路由策略 Route-Policy、前缀列表与双点双向引入防环（`route-control`，RFC 2328 / 1195） |
| `docs/hcip/campus-high-availability.md` | HCIP 5：VRRP 网关冗余、BFD 快速检测与 iStack / M-LAG 高可用（`vrrp-bfd`，RFC 3768 / 5880） |
| `docs/hcip/qos-engineering.md` | HCIP 6：QoS DiffServ 模型、DSCP 标记与监管整形队列调度（`qos-diffserv`，RFC 2474 / 2475 / 2697 / 3246） |
| `docs/hcip/multicast.md` | HCIP 7：IP 组播 IGMP、RPF 逆向路径校验与 PIM-SM RPT/SPT 切换（`multicast-pim`，RFC 3376 / 7761 / 4541） |
| `docs/hcie/mpls-bgp-vpn-labels.md` | HCIE 1：MPLS BGP VPN 路由引入与双层标签转发（`mpls`，RFC 4364 / 3032 / 5036） |
| `docs/hcie/vxlan-evpn-fabric.md` | HCIE 2：VXLAN 封装与 BGP EVPN 控制面双平面（`vxlan`，RFC 7348 / 7432 / 8365） |
| `docs/hcie/sr-and-srv6.md` | HCIE 3：SR-MPLS 与 SRv6 SRH 源路由封装及 EVPN L3VPN（`srv6`，RFC 8402 / 8754 / 8986） |
| `docs/hcie/automation-and-nextgen.md` | HCIE 4：OSPFv3、NETCONF / YANG 与 gRPC Telemetry 自动化运维（`netconf-telemetry`，RFC 5340 / 6241 / 7950 / 8639） |
| `docs/hcie/troubleshooting-and-cutover.md` | HCIE 5：复杂网络分层排错方法论与割接工程回退闭环（`cutover-tshoot`，RFC 4443 / 1191 / 5880） |
| `docs/.vitepress/data/flows/*.json` | 19 套模块化单协议报文流定义（每协议独立 JSON，便于 PR 审阅与增量扩展） |
| `docs/.vitepress/data/packets.js` | 基于 Vite `import.meta.glob` 的报文流自动聚合入口 |
| `docs/.vitepress/theme/components/PacketFlowPoster.vue` | 可嵌入动态报文流组件（`<PacketFlowPoster protocol="..." />`，支持一键去注释复制） |
| `docs/public/posters/` | 两份零依赖离线 HTML 全屏海报（3 协议实时数据流全景版 + 排障流程图版） |
| `docs/_templates/` | 极简 Frontmatter 规范、专题写作模板、短卡片映射表、工作流模板与报文流 JSON Schema |
| `archive/` | 旧短卡片只读归档目录与自动生成的 `MANIFEST.md` 追溯清单 |
| `scripts/migrate_stubs_to_archive.py` | 识别 `< 2 KB` 短卡片、排除 9 篇深度微课、生成待融合草案并无损移入 `archive/` |
| `scripts/validate_docs.py` | 校验 Frontmatter、五段式结构、**逐行 1:1 `# 中文注释` 门禁**、报文流 Schema、Cisco IOS 泄露、Mermaid 引号与海报引用 |
| `scripts/build_indexes_v3.py` | 自动生成 `docs/public/catalog.json`（`schema_version: 3.2.0`）、侧边栏 JSON 与索引页 `AUTO:INDEX` 区块 |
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
2. 编写纯华为 VRP 5 / VRP 8 配置块时，**每一条非空命令行正上方均须紧跟一行 `# 中文注释`**（不要写在行尾，否则 `validate_docs.py` 会拦截）；如需动态报文流，新增 `docs/.vitepress/data/flows/<id>.json`（`packets.js` 会自动聚合）并在正文插入 `<PacketFlowPoster protocol="<id>" />`。
3. 运行 `npm run docs:check`，确认全部门禁通过后提交 PR。

## 后续工作流启用与短卡片归档

- 若通过缺少 `workflow` 权限的通道推送至远程分支，请从 `docs/_templates/workflows/` 手动复制两个 YAML 至 `.github/workflows/`（本地解压本 ZIP 已直接包含）。
- 归档旧短卡片前先执行 `python3 scripts/migrate_stubs_to_archive.py --repo . --dry-run` 预演，核对无误后再追加 `--apply`。

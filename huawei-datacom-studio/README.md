# 华为数通交互式协议实验室（v4.0 · 一文档一页面）

将 `xiaolengWangWang/huawei-network-engineer`（Docs v3.2.0）全部 **26 篇索引文档**映射为 **26 个独立 HTML 页面**（`7` 篇功能与认证路线专页 + `19` 篇深度协议交互实验室），每篇专题均包含**核心理论、动态 SVG 拓扑流程图、逐跳报文封装演变、全步骤封装对比矩阵、HEX 字节联动高亮、VRP 5/8 1:1 注释配置、交互式排障决策树、考证面试自测、旧文档归档追踪与本地学习笔记**。

在仓库根目录执行 `cd huawei-datacom-studio` 后运行下列命令。若从源码首次使用离线版，先执行 `python3 scripts/build_mpa_dist.py --studio-root .` 生成离线页面。

## 课程中心

在首页选择“进入课程中心”，或直接打开 `offline-pages/courses.html`。主课按章学习，实验考核按题反馈，对应的短课、互动专题和复习题可从课程内访问。知识点与章节的关系见[课程地图](../guides/course-map.md)，更新与构建步骤见[课程设计](../guides/course-design.md)。

## 两种使用方式

### 方式一：免安装零服务器直接双击打开（推荐快速查阅）
直接进入 `offline-pages/` 目录，双击任意 `.html` 文件（例如 `offline-pages/index.html` 或 `offline-pages/hcia/vlan-and-vlanif.html`）即可在浏览器离线运行。
- 每个页面仅内嵌**本页数据**与共享样式/脚本，不依赖本地 HTTP 服务或网络资源。
- 26 个页面之间以及 `?mode=fault&step=N` 故障跳转链接均使用真实相对路径 `<a href>` 互通。
- 两份独立全屏投屏海报位于 `offline-pages/posters/`。

### 方式二：Vite 6 多页工程开发与构建（推荐二次开发与部署）
```bash
npm install
npm run dev      # 启动本地多页开发服务
npm run build    # 通过 vite.config.js 构建全部 26 个 HTML 入口至 dist/
npm run preview  # 预览构建产物
```

## 目录结构

```text
huawei-datacom-studio/
├── index.html                      # 首页知识总览门户（Vite 入口）
├── hcia/                           # HCIA 路线页 + 7 篇独立专题页
├── hcip/                           # HCIP 路线页 + 7 篇独立专题页
├── hcie/                           # HCIE 路线页 + 5 篇独立专题页
├── runbooks/index.html             # 高频排障速查中心（筛选 / 复制 / 故障直达）
├── posters/index.html              # 动态流程图画廊（微缩 SVG 拓扑预览）
├── guides/doc-schema.html          # v3.2 知识文档规范与写作契约
├── public/posters/                 # 2 份独立全屏离线 HTML 海报
├── offline-pages/                  # 26 个免构建双击直开的离线独立 HTML + posters/
├── src/
│   ├── app/controller.js           # 统一页面运行时（同时兼容多页跳转与单文件 hash 预览）
│   ├── components/
│   │   ├── flowDiagram.js          # 动态 SVG 拓扑流程图 + 画廊微缩预览图
│   │   ├── packetInspector.js      # 报文逐跳演变、全步骤对比矩阵、HEX 联动与 VRP 高亮
│   │   ├── theoryPanel.js          # Markdown 块渲染、交互式排障决策树、归档追踪与笔记
│   │   ├── shell.js                # 侧边栏导航、Ctrl+K 命令面板、JSON 进度备份弹窗
│   │   └── hubViews.js             # 首页 / 路线 / 排障中心 / 海报画廊 / 规范专页视图
│   ├── data/
│   │   ├── manifest.js             # 全站 26 页面索引、统计与 19 条排障速查矩阵
│   │   ├── pages/*.js              # 6 篇路线与参考页独立 ES 数据模块
│   │   └── topics/*.js             # 19 篇协议专题独立 ES 数据模块（按页按需加载）
│   ├── lib/
│   │   ├── dom.js                  # 转义、Toast、剪贴板回退、相对/hash 路由链接生成
│   │   └── storage.js              # localStorage 掌握进度、主题、注释开关、笔记与 JSON 导入导出
│   └── styles/main.css             # NOC 深色 / 手册浅色主题与 @media print 打印样式
├── vite.config.js                  # 26 个 Rollup 多页 HTML 入口配置（base: "./"）
└── package.json
```

## 全部 26 个文档页面清单

### 功能与路线专页（7 页）
| 页面路径 | 对应源文档 | 说明 |
| --- | --- | --- |
| `index.html` | `docs/index.md` | 全站知识总览门户 |
| `hcia/index.html` | `docs/hcia/index.md` | HCIA 路线总览（7 专题） |
| `hcip/index.html` | `docs/hcip/index.md` | HCIP 路线总览（7 专题） |
| `hcie/index.html` | `docs/hcie/index.md` | HCIE 路线总览（5 专题） |
| `runbooks/index.html` | `docs/runbooks/index.md` | 高频排障速查中心（19 场景） |
| `posters/index.html` | `docs/posters/index.md` | 动态流程图画廊（19 预览 + 2 全屏海报） |
| `guides/doc-schema.html` | `docs/_templates/doc-schema.md` | 知识文档规范与写作契约 |

### 协议专题实验室（19 页）
- **HCIA（7）**：`hcia/tcpip-fundamentals.html`、`hcia/vlan-and-vlanif.html`、`hcia/stp-and-link-aggregation.html`、`hcia/routing-basics.html`、`hcia/dhcp-dora-relay.html`、`hcia/access-security-and-services.html`、`hcia/ipv6-wlan-wan.html`
- **HCIP（7）**：`hcip/ospfv2-adjacency-lsdb.html`、`hcip/isis-routing.html`、`hcip/bgp-path-and-policy.html`、`hcip/route-control.html`（双平面）、`hcip/campus-high-availability.html`、`hcip/qos-engineering.html`、`hcip/multicast.html`（双平面）
- **HCIE（5）**：`hcie/mpls-bgp-vpn-labels.html`（双平面）、`hcie/vxlan-evpn-fabric.html`（双平面）、`hcie/sr-and-srv6.html`（双平面）、`hcie/automation-and-nextgen.html`（双平面）、`hcie/troubleshooting-and-cutover.html`

## 常用快捷键与 URL 参数

- `Ctrl + K` / `⌘ + K`：打开全站快速跳转面板（支持搜索全部 26 页与 19 个故障演练入口）
- `←` / `→`：切换上一步 / 下一步报文流
- `Space`：自动播放 / 暂停动画
- `F`：在正常流程与故障拦截模式之间切换
- `Esc`：关闭弹窗或移动端侧边栏
- URL 参数：`?mode=fault&step=N`（例如 `hcip/route-control.html?mode=fault&step=2` 可直达故障拦截步骤）

## 自动同步 GitHub 上游仓库（默认 `main` 分支）

当 main 缺少协议流程数据时，脚本会尝试使用 `feat/docs-vitepress-v3`。每次同步都会重新检查 main。

项目内置 `scripts/sync-and-build.sh`，默认拉取 `xiaolengWangWang/huawei-network-engineer` 的 **`main`** 分支（仅在检测到新提交时重新编译 `src/data/`、各独立 HTML 页面、`offline-pages/` 与 `dist/`，并自动发现 `docs/{hcia,hcip,hcie}/` 下新增的符合规范的专题）：

```bash
# 手动检查并同步 main 分支最新内容
./scripts/sync-and-build.sh

# 强制重建 / 临时指定其他分支 / 指向本机已有仓库目录
./scripts/sync-and-build.sh --force
./scripts/sync-and-build.sh --branch feat/docs-vitepress-v3
./scripts/sync-and-build.sh --repo ~/path/to/huawei-network-engineer
```

### macOS 一键后台常驻 + 每 10 分钟自动同步（`launchd`）

```bash
# 安装开机后台服务（默认 8080 端口，每 600 秒同步一次 main 分支）
./scripts/install-mac-launchd.sh

# 如需调整端口或同步周期（例如每 5 分钟）
./scripts/install-mac-launchd.sh --port 8080 --interval 300

# 停止并卸载
./scripts/install-mac-launchd.sh --uninstall
```

同步完成后直接刷新 `http://127.0.0.1:8080/index.html` 即可看到最新内容（首页顶部标签会显示当前同步的 `分支@短哈希`）。

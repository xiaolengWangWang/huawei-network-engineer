# 离线单文件动态海报放置目录

本目录用于存放两份零外部依赖的完整离线 HTML 动态海报（为避免远程 API 单次提交截断，暂未随本 PR 自动提交）：

- `packet-dataflow-poster.html`（约 140 KB，三协议实时报文数据流动全景海报）
- `datacom-knowledge-poster.html`（约 127 KB，动态拓扑与故障排障流程图海报）

请从 `huawei-datacom-vitepress-kit-v3.2.zip` 中解压并复制上述两份文件到本目录，然后提交推送即可在 `/posters/` 画廊页与专题页「全屏海报 ↗」链接中直接打开。全站 19 套专题内嵌的 `<PacketFlowPoster />` 交互式 Vue 3 组件及 `docs/.vitepress/data/flows/*.json` 已随本 PR 完整提交，无需等待上述两份 HTML 文件即可运行。

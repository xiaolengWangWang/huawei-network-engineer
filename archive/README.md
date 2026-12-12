# 历史短卡片只读归档目录（archive/）

本目录用于无损留存仓库重构前从 `HCIA/lessons/`、`HCIP/lessons/` 与 `HCIE/lessons/` 迁出的短卡片原文（0.7–1.7 KB，共 219 篇）。

## 归档原则

1. **只读留档，不再新增或直接修改**：所有知识更新统一落在 `docs/hcia/`、`docs/hcip/`、`docs/hcie/` 对应深度专题文档中。
2. **不参与 VitePress 构建与质量门禁**：站点仅以 `docs/` 为单一发布源，`scripts/validate_docs.py` 与 `scripts/build_indexes_v3.py` 默认跳过本目录。
3. **保留原相对路径**：例如 `HCIA/lessons/arp.md` 归档至 `archive/HCIA/lessons/arp.md`，同名跨级别短卡片（如 `HCIP/lessons/dhcp-snooping.md`）不会发生覆盖。
4. **全程可追溯**：运行 `python3 scripts/migrate_stubs_to_archive.py --repo . --apply` 后，脚本会自动更新 `archive/MANIFEST.md`，记录原路径、归档路径、字节数、SHA256 校验值与合并目标专题。

#!/usr/bin/env python3
"""Build docs/public/catalog.json, VitePress generated-sidebar.json, and AUTO:INDEX tables."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from validate_docs import parse_frontmatter

TRACK_TITLES = {
    "hcia": "HCIA · 基础接入与服务",
    "hcip": "HCIP · 核心路由与高可用",
    "hcie": "HCIE · 骨干隧道与高级排错",
}

STATUS_LABELS = {
    "stable": "已发布",
    "review": "评审中",
    "draft": "草稿",
    "archived": "已归档",
}


def collect_docs(root: Path) -> list[dict[str, object]]:
    docs_dir = root / "docs"
    records: list[dict[str, object]] = []
    for md in sorted(docs_dir.rglob("*.md")):
        rel_doc = md.relative_to(docs_dir)
        parts = rel_doc.parts
        if any(p.startswith(".vitepress") or p in {"public", "superpowers"} for p in parts):
            continue
        if len(parts) == 1 and md.name == "VITEPRESS-KIT.md":
            continue
        if parts[0] == "_templates" and md.name == "topic-template.md":
            continue
        text = md.read_text(encoding="utf-8")
        meta, _, err = parse_frontmatter(text)
        if err or not meta.get("id"):
            continue
        if rel_doc.name == "index.md":
            route = "/" if len(parts) == 1 else "/" + "/".join(parts[:-1]) + "/"
        else:
            route = "/" + rel_doc.with_suffix("").as_posix()
        records.append(
            {
                "id": meta.get("id"),
                "title": meta.get("title"),
                "track": meta.get("track"),
                "type": meta.get("type"),
                "status": meta.get("status"),
                "rfc": meta.get("rfc", []) if isinstance(meta.get("rfc"), list) else [],
                "tags": meta.get("tags", []) if isinstance(meta.get("tags"), list) else [],
                "poster": meta.get("poster") or None,
                "legacy_sources": (
                    meta.get("legacy_sources", [])
                    if isinstance(meta.get("legacy_sources"), list)
                    else []
                ),
                "path": md.relative_to(root).as_posix(),
                "route": route,
                "bytes": md.stat().st_size,
            }
        )
    return records


def build_sidebar(records: list[dict[str, object]]) -> list[dict[str, object]]:
    sidebar: list[dict[str, object]] = []
    for track_key, heading in TRACK_TITLES.items():
        items = [{"text": "专题总览与合并规划", "link": f"/{track_key}/"}]
        topics = [
            r
            for r in records
            if r["track"] == track_key and r["type"] in {"topic", "runbook", "lab"}
        ]
        for topic in topics:
            items.append({"text": str(topic["title"]), "link": str(topic["route"])})
        sidebar.append({"text": heading, "collapsed": False, "items": items})

    sidebar.append(
        {
            "text": "可视化与规范",
            "collapsed": False,
            "items": [
                {"text": "动态报文海报画廊", "link": "/posters/"},
                {"text": "高频排障速查索引", "link": "/runbooks/"},
                {"text": "文档规范（v3）", "link": "/_templates/doc-schema"},
            ],
        }
    )
    return sidebar


def render_table(rows: list[dict[str, object]], include_track: bool = False) -> str:
    if not rows:
        return "_暂无已发布专题，可复制 `docs/_templates/topic-template.md` 新增。_"
    headers = ["级别", "专题名称", "关联 RFC", "动态海报", "状态"] if include_track else ["专题名称", "关联 RFC", "动态海报", "状态"]
    align = [":---", ":---", ":---", ":---", ":---"] if include_track else [":---", ":---", ":---", ":---"]
    lines = ["| " + " | ".join(headers) + " |", "| " + " | ".join(align) + " |"]
    for r in rows:
        rfcs = ", ".join(r["rfc"]) if r["rfc"] else "—"  # type: ignore[arg-type]
        poster = f"`{r['poster']}`" if r["poster"] else "—"
        status = STATUS_LABELS.get(str(r["status"]), str(r["status"]))
        link = f"[{r['title']}]({r['route']})"
        cols = [str(r["track"]).upper(), link, rfcs, poster, status] if include_track else [link, rfcs, poster, status]
        lines.append("| " + " | ".join(cols) + " |")
    return "\n".join(lines)


def replace_marker(text: str, tag: str, content: str) -> str:
    start = f"<!-- AUTO:INDEX:{tag}:START -->"
    end = f"<!-- AUTO:INDEX:{tag}:END -->"
    pattern = re.compile(re.escape(start) + r"[\s\S]*?" + re.escape(end))
    if not pattern.search(text):
        return text
    return pattern.sub(f"{start}\n{content}\n{end}", text, count=1)


def sync_file(path: Path, expected: str, check_only: bool, drifted: list[str], root: Path) -> None:
    current = path.read_text(encoding="utf-8") if path.exists() else None
    if current == expected:
        return
    if check_only:
        drifted.append(path.relative_to(root).as_posix())
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(expected, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="生成 catalog.json、侧边栏 JSON 与索引页区块")
    parser.add_argument("--root", default=".", help="仓库根目录路径")
    parser.add_argument("--sync-root", action="store_true", help="同步写入根目录 catalog.json")
    parser.add_argument("--check", action="store_true", help="仅检查索引是否最新，过期则返回非零")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    records = collect_docs(root)
    topics = [r for r in records if r["type"] in {"topic", "runbook", "lab"}]
    archive_dir = root / "archive"
    archived_count = sum(
        1
        for p in archive_dir.rglob("*.md")
        if p.name not in {"README.md", "MANIFEST.md"}
    ) if archive_dir.exists() else 0

    packets_path = root / "docs" / ".vitepress" / "data" / "packets.json"
    poster_ids = sorted(json.loads(packets_path.read_text(encoding="utf-8")).keys()) if packets_path.exists() else []

    catalog = {
        "schema_version": "3.0.0",
        "repository": "xiaolengWangWang/huawei-network-engineer",
        "stats": {
            "total_indexed_docs": len(records),
            "published_topics": len(topics),
            "interactive_packet_posters": len(poster_ids),
            "archived_legacy_stubs": archived_count,
        },
        "posters": poster_ids,
        "docs": records,
    }

    drifted: list[str] = []
    expected_sizes: dict[str, int] = {}

    for track_key in ("hcia", "hcip", "hcie"):
        idx_path = root / "docs" / track_key / "index.md"
        if idx_path.exists():
            subset = [r for r in topics if r["track"] == track_key]
            updated = replace_marker(idx_path.read_text(encoding="utf-8"), track_key.upper(), render_table(subset))
            expected_sizes[idx_path.relative_to(root).as_posix()] = len(updated.encode("utf-8"))
            sync_file(idx_path, updated, args.check, drifted, root)

    runbook_idx = root / "docs" / "runbooks" / "index.md"
    if runbook_idx.exists():
        updated = replace_marker(runbook_idx.read_text(encoding="utf-8"), "ALL", render_table(topics, include_track=True))
        expected_sizes[runbook_idx.relative_to(root).as_posix()] = len(updated.encode("utf-8"))
        sync_file(runbook_idx, updated, args.check, drifted, root)

    for r in records:
        rel_p = str(r["path"])
        if rel_p in expected_sizes:
            r["bytes"] = expected_sizes[rel_p]

    catalog_json = json.dumps(catalog, ensure_ascii=False, indent=2) + "\n"
    sync_file(root / "docs" / "public" / "catalog.json", catalog_json, args.check, drifted, root)
    if args.sync_root:
        sync_file(root / "catalog.json", catalog_json, args.check, drifted, root)

    sidebar_json = json.dumps(build_sidebar(records), ensure_ascii=False, indent=2) + "\n"
    sync_file(root / "docs" / ".vitepress" / "generated-sidebar.json", sidebar_json, args.check, drifted, root)

    if args.check and drifted:
        print("[ERROR] 以下自动生成索引已过期，请运行 `python3 scripts/build_indexes_v3.py --root .`：")
        for d in drifted:
            print(f"  - {d}")
        return 1

    mode = "检查通过（均为最新）" if args.check else "索引更新完成"
    print(f"{mode}：共索引 {len(records)} 篇文档（{len(topics)} 篇专题），归档短卡片 {archived_count} 篇。")
    return 0


if __name__ == "__main__":
    sys.exit(main())

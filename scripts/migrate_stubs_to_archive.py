#!/usr/bin/env python3
"""Safely consolidate thin legacy lesson stubs (<2KB) into topic inbox drafts and move originals to archive/."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from collections import defaultdict
from pathlib import Path


def sha256_short(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def is_git_repo(repo: Path) -> bool:
    return (repo / ".git").exists()


def move_preserving_history(repo: Path, src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if is_git_repo(repo):
        proc = subprocess.run(
            ["git", "mv", src.relative_to(repo).as_posix(), dst.relative_to(repo).as_posix()],
            cwd=repo,
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0:
            return
    shutil.move(str(src), str(dst))


def resolve_target(track: str, filename: str, cfg: dict) -> tuple[str, str]:
    stem = filename.lower()
    for rule in cfg["routes"].get(track, []):
        if any(stem.startswith(prefix) for prefix in rule["prefixes"]):
            return rule["target"], rule["group"]
    return cfg["fallback_targets"][track], "待人工分类"


def extract_title(text: str, fallback: str) -> str:
    for line in text.splitlines():
        m = re.match(r"^#\s+(.+)$", line.strip())
        if m:
            return m.group(1).strip()
    return fallback


def update_manifest(manifest_path: Path, entries: list[dict[str, object]]) -> None:
    start = "<!-- AUTO:MANIFEST:START -->"
    end = "<!-- AUTO:MANIFEST:END -->"
    header = [
        "| 级别 | 原始路径 | 归档路径 | 字节数 | 目标深度专题 | 冲突/备注 | SHA256 (前12位) |",
        "| :--- | :--- | :--- | ---: | :--- | :--- | :--- |",
    ]
    rows = [
        f"| {e['track']} | `{e['src']}` | `{e['dst']}` | {e['bytes']} | `{e['target']}` | {e['note']} | `{e['sha']}` |"
        for e in entries
    ]
    table = "\n".join(header + (rows or ["| — | 未匹配到待归档短卡片 | — | 0 | — | — | — |"]))

    if manifest_path.exists():
        text = manifest_path.read_text(encoding="utf-8")
        pat = re.compile(re.escape(start) + r"[\s\S]*?" + re.escape(end))
        if pat.search(text):
            manifest_path.write_text(pat.sub(f"{start}\n{table}\n{end}", text, count=1), encoding="utf-8")
            return
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(f"# 短卡片归档追溯清单（MANIFEST）\n\n{start}\n{table}\n{end}\n", encoding="utf-8")


def write_merged_inboxes(repo: Path, grouped: dict[str, dict[str, list[dict[str, object]]]]) -> list[str]:
    written: list[str] = []
    for track, by_target in sorted(grouped.items()):
        inbox_path = repo / "docs" / track.lower() / "_merged-inbox.md"
        lines = [
            "---",
            f"id: {track.lower()}-merged-stubs-inbox",
            f"title: {track} 短卡片待融合要点草案",
            f"track: {track.lower()}",
            "type: reference",
            "status: draft",
            f"tags: [{track.lower()}, migration, archive]",
            "---",
            "",
            f"# {track} 短卡片待融合要点草案",
            "",
            "> 本文件由 `scripts/migrate_stubs_to_archive.py` 自动汇总，原始文件已无损移入 `archive/`。逐步将要点吸收至目标深度专题后，可清理对应小节。",
            "",
        ]
        for target, items in sorted(by_target.items()):
            lines.append(f"## 目标专题：`{target}`（{len(items)} 篇）")
            lines.append("")
            for item in items:
                lines.append(f"### {item['title']}（来源：`{item['dst']}`）")
                if item["note"] != "—":
                    lines.append(f"> 备注：{item['note']}")
                lines.append("")
                snippet = str(item["snippet"]).strip()
                lines.append(snippet if snippet else "_原文件正文为空。_")
                lines.append("")
        inbox_path.parent.mkdir(parents=True, exist_ok=True)
        inbox_path.write_text("\n".join(lines), encoding="utf-8")
        written.append(inbox_path.relative_to(repo).as_posix())
    return written


def main() -> int:
    parser = argparse.ArgumentParser(description="将 HCIA/HCIP/HCIE 短卡片汇总至待融合草案并归档至 archive/")
    parser.add_argument("--repo", default=".", help="目标 Git 仓库根目录")
    parser.add_argument(
        "--map",
        dest="map_path",
        default="docs/_templates/stub-consolidation-map.json",
        help="短卡片路由映射 JSON 路径（相对 --repo）",
    )
    parser.add_argument("--max-bytes", type=int, default=None, help="覆盖短卡片最大字节数阈值（默认读取映射表 2048）")
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument("--dry-run", action="store_true", help="仅预演输出统计与冲突，不改动文件（默认）")
    mode_group.add_argument("--apply", action="store_true", help="执行迁移：生成待融合草案、写 MANIFEST 并移动原文至 archive/")
    args = parser.parse_args()

    repo = Path(args.repo).resolve()
    cfg_file = Path(args.map_path)
    if not cfg_file.is_absolute():
        cfg_file = repo / cfg_file
    if not cfg_file.exists():
        print(f"[ERROR] 未找到映射配置文件: {cfg_file}", file=sys.stderr)
        return 1

    cfg = json.loads(cfg_file.read_text(encoding="utf-8"))
    max_bytes = args.max_bytes if args.max_bytes is not None else int(cfg.get("max_stub_bytes", 2048))
    keep_deep = set(cfg.get("keep_deep_lessons", []))
    known_dups = cfg.get("known_duplicate_slugs", {})
    archive_root = cfg.get("archive_root", "archive")

    entries: list[dict[str, object]] = []
    grouped: dict[str, dict[str, list[dict[str, object]]]] = defaultdict(lambda: defaultdict(list))
    skipped_deep: list[str] = []
    skipped_large: list[str] = []
    slug_seen: dict[str, list[str]] = defaultdict(list)

    for track in ("HCIA", "HCIP", "HCIE"):
        lessons_dir = repo / track / "lessons"
        if not lessons_dir.exists():
            continue
        for md in sorted(lessons_dir.glob("*.md")):
            slug_seen[md.name].append(md.relative_to(repo).as_posix())

    for track in ("HCIA", "HCIP", "HCIE"):
        lessons_dir = repo / track / "lessons"
        if not lessons_dir.exists():
            continue
        for md in sorted(lessons_dir.glob("*.md")):
            rel = md.relative_to(repo).as_posix()
            size = md.stat().st_size
            if rel in keep_deep:
                skipped_deep.append(f"{rel} ({size} B)")
                continue
            if size > max_bytes:
                skipped_large.append(f"{rel} ({size} B)")
                continue

            target, group = resolve_target(track, md.name, cfg)
            dst_rel = f"{archive_root}/{rel}"
            text = md.read_text(encoding="utf-8", errors="replace")
            title = extract_title(text, md.stem)
            notes: list[str] = []
            if md.name in known_dups:
                notes.append("已知重复 slug")
            elif len(slug_seen[md.name]) > 1:
                notes.append("跨级同名 slug")
            if group == "待人工分类":
                notes.append("待人工复核目标专题")
            note = "；".join(notes) if notes else "—"

            # Strip YAML frontmatter when embedding snippet into inbox draft.
            body = re.sub(r"\A---\n[\s\S]*?\n---\n?", "", text).strip()
            entry = {
                "track": track,
                "src": rel,
                "dst": dst_rel,
                "bytes": size,
                "target": target,
                "group": group,
                "note": note,
                "sha": sha256_short(md),
                "title": title,
                "snippet": body,
            }
            entries.append(entry)
            grouped[track][target].append(entry)

    print(f"扫描仓库: {repo}")
    print(f"命中短卡片 (<= {max_bytes} B): {len(entries)} 篇")
    print(f"跳过深度微课白名单: {len(skipped_deep)} 篇 | 跳过超阈值文件: {len(skipped_large)} 篇")
    for track in ("HCIA", "HCIP", "HCIE"):
        if track in grouped:
            summary = ", ".join(f"{Path(t).stem}:{len(v)}" for t, v in sorted(grouped[track].items()))
            print(f"  - {track}: {summary}")

    conflicts = [e for e in entries if "slug" in str(e["note"])]
    if conflicts:
        print("跨级重复 slug 提示:")
        for c in conflicts:
            print(f"  * {c['src']} -> {c['dst']} ({c['note']})")

    if not args.apply:
        print("\n[DRY-RUN] 未改动任何文件。核对无误后请追加 `--apply` 执行实际归档。")
        return 0

    written_inboxes = write_merged_inboxes(repo, grouped)
    for e in entries:
        move_preserving_history(repo, repo / str(e["src"]), repo / str(e["dst"]))
    manifest_path = repo / archive_root / "MANIFEST.md"
    update_manifest(manifest_path, entries)

    print(f"\n[APPLIED] 已归档 {len(entries)} 篇短卡片至 `{archive_root}/`。")
    print(f"已更新清单: {manifest_path.relative_to(repo).as_posix()}")
    for w in written_inboxes:
        print(f"已生成待融合草案: {w}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

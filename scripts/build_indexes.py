#!/usr/bin/env python3
"""Generate human-readable indexes and catalog.json from atomic Markdown sources."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError as exc:
    raise SystemExit(
        "缺少 PyYAML。请先执行：python -m pip install -r scripts/requirements.txt"
    ) from exc

ROOT = Path(__file__).resolve().parents[1]
LEVELS = ("hcia", "hcip", "hcie")
LEVEL_ORDER = {name: index for index, name in enumerate((*LEVELS, "cross"))}
TYPE_ORDER = {"concept": 0, "lab": 1, "runbook": 2, "reference": 3}
SOURCE_DIRS = ("curriculum", "labs", "runbooks", "reference")
START_MARKER = "<!-- AUTO-INDEX:START -->"
END_MARKER = "<!-- AUTO-INDEX:END -->"


def parse_frontmatter(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    match = re.match(r"\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", text, re.S)
    if not match:
        raise ValueError(f"{path.relative_to(ROOT)} 缺少 YAML Frontmatter")
    data = yaml.safe_load(match.group(1))
    if not isinstance(data, dict):
        raise ValueError(f"{path.relative_to(ROOT)} Frontmatter 必须是 YAML mapping")
    return data


def collect_documents() -> list[dict]:
    documents = []
    for source_dir in SOURCE_DIRS:
        folder = ROOT / source_dir
        if not folder.exists():
            continue
        for path in sorted(folder.rglob("*.md")):
            if path.name == "INDEX.md":
                continue
            meta = parse_frontmatter(path)
            relative = path.relative_to(ROOT).as_posix()
            documents.append(
                {
                    "id": meta.get("id", ""),
                    "title": meta.get("title", path.stem),
                    "path": relative,
                    "type": meta.get("type", ""),
                    "level": meta.get("level", ""),
                    "protocols": meta.get("protocols", []),
                    "symptoms": meta.get("symptoms", []),
                    "related": meta.get("related", {"labs": [], "runbooks": []}),
                    "_order": meta.get("order", 999999),
                }
            )
    documents.sort(
        key=lambda item: (
            TYPE_ORDER.get(item["type"], 99),
            LEVEL_ORDER.get(item["level"], 99),
            item["_order"] if isinstance(item["_order"], int) else 999999,
            item["title"],
            item["id"],
        )
    )
    return documents


def public_record(document: dict) -> dict:
    return {
        key: document[key]
        for key in ("id", "title", "path", "type", "level", "protocols", "symptoms", "related")
    }


def link_from(index_path: Path, document_path: str) -> str:
    target = ROOT / document_path
    return Path(os.path.relpath(target, index_path.parent)).as_posix()


def clean_cell(value: object) -> str:
    if isinstance(value, list):
        value = ", ".join(str(item) for item in value)
    return str(value).replace("|", r"\|").replace("\n", " ")


def render_table(index_path: Path, documents: list[dict], show_order: bool) -> list[str]:
    if not documents:
        return ["_当前阶段尚无迁入的原子文档；旧版课程入口仍可从仓库首页访问。_"]
    if show_order:
        lines = ["| 顺序 | 标题 | 协议 / 技术 |", "| ---: | --- | --- |"]
        for item in documents:
            order = item.get("_order", "—")
            lines.append(
                f"| {order} | [{clean_cell(item['title'])}]({link_from(index_path, item['path'])}) "
                f"| {clean_cell(item['protocols'])} |"
            )
        return lines
    lines = ["| 标题 | 协议 / 技术 | 适用现象 |", "| --- | --- | --- |"]
    for item in documents:
        lines.append(
            f"| [{clean_cell(item['title'])}]({link_from(index_path, item['path'])}) "
            f"| {clean_cell(item['protocols'])} | {clean_cell(item['symptoms'])} |"
        )
    return lines


def render_index(index_path: Path, title: str, documents: list[dict], show_order: bool) -> str:
    lines = [
        f"# {title}",
        "",
        "本页由 scripts/build_indexes.py 自动生成，请勿手工修改生成区。",
        "",
        START_MARKER,
        *render_table(index_path, documents, show_order),
        END_MARKER,
        "",
    ]
    return "\n".join(lines)


def replace_readme_region(readme: str, generated: str) -> str:
    start = readme.find(START_MARKER)
    end = readme.find(END_MARKER)
    if start < 0 or end < 0 or end < start:
        raise ValueError("README.md 缺少正确的 AUTO-INDEX 标记")
    before = readme[: start + len(START_MARKER)]
    after = readme[end:]
    body = generated.strip("\n")
    return before + "\n" + body + "\n" + after


def build_outputs() -> dict[Path, str]:
    documents = collect_documents()
    outputs: dict[Path, str] = {}

    catalog = [public_record(item) for item in documents]
    outputs[ROOT / "catalog.json"] = json.dumps(
        catalog, ensure_ascii=False, indent=2
    ) + "\n"

    readme_path = ROOT / "README.md"
    readme = readme_path.read_text(encoding="utf-8")
    root_lines: list[str] = []
    labels = {
        "concept": "学习课程",
        "lab": "实验卡",
        "runbook": "故障排查 SOP",
        "reference": "工程参考",
    }
    for doc_type in ("concept", "lab", "runbook", "reference"):
        group = [item for item in documents if item["type"] == doc_type]
        if not group:
            continue
        root_lines.extend([f"### {labels[doc_type]}", ""])
        if doc_type == "concept":
            for level in LEVELS:
                courses = [item for item in group if item["level"] == level]
                if courses:
                    root_lines.extend([f"#### {level.upper()}", ""])
                    root_lines.extend(render_table(readme_path, courses, True))
                    root_lines.append("")
        else:
            root_lines.extend(render_table(readme_path, group, doc_type == "lab"))
            root_lines.append("")
    if not root_lines:
        root_lines = [
            "_当前处于迁移准备阶段，尚无原子文档迁入。现有 HCIA、HCIP、HCIE 学习入口保持不变。_"
        ]
    outputs[readme_path] = replace_readme_region(readme, "\n".join(root_lines))

    for level in LEVELS:
        curriculum_path = ROOT / "curriculum" / level / "INDEX.md"
        items = [
            item for item in documents
            if item["type"] == "concept" and item["level"] == level
        ]
        outputs[curriculum_path] = render_index(
            curriculum_path, f"{level.upper()} 概念课程索引", items, True
        )

        lab_path = ROOT / "labs" / level / "INDEX.md"
        items = [
            item for item in documents
            if item["type"] == "lab" and item["level"] == level
        ]
        outputs[lab_path] = render_index(
            lab_path, f"{level.upper()} 实验索引", items, True
        )

    capstone_path = ROOT / "labs" / "capstone" / "INDEX.md"
    capstones = [
        item for item in documents
        if item["type"] == "lab" and item["level"] == "cross"
    ]
    outputs[capstone_path] = render_index(
        capstone_path, "跨等级综合实验索引", capstones, True
    )

    all_labs_path = ROOT / "labs" / "INDEX.md"
    outputs[all_labs_path] = render_index(
        all_labs_path,
        "实验总索引",
        [item for item in documents if item["type"] == "lab"],
        True,
    )

    runbooks_path = ROOT / "runbooks" / "INDEX.md"
    outputs[runbooks_path] = render_index(
        runbooks_path,
        "故障排查 SOP 索引",
        [item for item in documents if item["type"] == "runbook"],
        False,
    )

    reference_path = ROOT / "reference" / "INDEX.md"
    outputs[reference_path] = render_index(
        reference_path,
        "工程参考索引",
        [item for item in documents if item["type"] == "reference"],
        False,
    )

    return outputs


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="只检查生成结果是否最新，不写入文件",
    )
    args = parser.parse_args()

    try:
        outputs = build_outputs()
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    stale = []
    for path, content in outputs.items():
        relative = path.relative_to(ROOT)
        if args.check:
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                stale.append(relative.as_posix())
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")

    if args.check and stale:
        for path in stale:
            print(f"[STALE] {path}")
        print("[ERROR] 自动生成文件未更新。请运行 python scripts/build_indexes.py")
        return 1

    if args.check:
        print(f"[OK] {len(outputs)} 个生成文件与原子文档一致")
    else:
        print(f"[OK] 已生成 {len(outputs)} 个索引/catalog 文件")
    print(f"[INFO] 原子文档数量：{len(collect_documents())}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

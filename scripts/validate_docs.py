#!/usr/bin/env python3
"""Zero-dependency quality gate validator for Huawei Datacom VitePress docs."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REQUIRED_FM = ("id", "title", "track", "type", "status")
ALLOWED_TRACKS = {"hcia", "hcip", "hcie", "lab", "runbook", "meta"}
ALLOWED_TYPES = {"topic", "runbook", "lab", "index", "reference"}
ALLOWED_STATUSES = {"draft", "review", "stable", "archived"}

TOPIC_SECTIONS = (
    (r"^##\s+1\.\s+.*定位.*拓扑", "缺少「## 1. 协议定位与参考拓扑」"),
    (r"^##\s+2\.\s+.*报文.*流", "缺少「## 2. 报文数据流动与封装演变」"),
    (r"^##\s+3\.\s+.*报文.*字段", "缺少「## 3. 关键报文逐字段解析」"),
    (r"^##\s+4\.\s+.*VRP", "缺少「## 4. 华为 VRP 5 / VRP 8 配置与验证」"),
    (r"^##\s+5\.\s+.*故障.*排障", "缺少「## 5. 高频故障拦截与排障闭环」"),
)

# Guard against accidental Cisco IOS syntax inside Huawei VRP knowledge docs.
CISCO_PATTERNS = (
    r"\bshow\s+ip\s+(?:route|ospf|bgp|interface|dhcp|cef)\b",
    r"\bshow\s+running-config\b",
    r"\bshow\s+mpls\s+forwarding-table\b",
    r"\bconfigure\s+terminal\b",
    r"^\s*conf\s+t\s*$",
    r"^\s*no\s+shutdown\s*$",
    r"^\s*router\s+(?:ospf|bgp|isis|eigrp)\s+\d+",
)


def parse_frontmatter(text: str) -> tuple[dict[str, object], str, str | None]:
    """Minimal YAML frontmatter parser using Python stdlib only."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, text, "文档顶部缺少 YAML Frontmatter 分隔符 ---"

    end_idx = None
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            end_idx = i
            break
    if end_idx is None:
        return {}, text, "YAML Frontmatter 未闭合（缺少结束 ---）"

    meta: dict[str, object] = {}
    current_list_key: str | None = None
    for raw in lines[1:end_idx]:
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        # Ignore nested YAML mappings such as VitePress home hero/features blocks.
        if raw.startswith("  ") and not raw.lstrip().startswith("- "):
            current_list_key = None
            continue
        list_match = re.match(r"^\s+-\s+(.*)$", raw)
        if list_match and current_list_key:
            val = list_match.group(1).strip().strip("\"'")
            meta[current_list_key].append(val)  # type: ignore[union-attr]
            continue
        kv = re.match(r"^([A-Za-z0-9_]+):\s*(.*)$", raw)
        if not kv:
            continue
        key, val_raw = kv.group(1), kv.group(2).strip()
        if val_raw == "":
            meta[key] = []
            current_list_key = key
        elif val_raw.startswith("[") and val_raw.endswith("]"):
            inner = val_raw[1:-1].strip()
            items = [x.strip().strip("\"'") for x in inner.split(",") if x.strip()]
            meta[key] = items
            current_list_key = None
        else:
            meta[key] = val_raw.strip("\"'")
            current_list_key = None

    body = "\n".join(lines[end_idx + 1 :])
    return meta, body, None


def check_mermaid_blocks(body: str, rel: str, errors: list[str]) -> None:
    """Flag unquoted Mermaid node labels containing (), [] or :."""
    for m in re.finditer(r"```mermaid\s*\n([\s\S]*?)```", body):
        block = m.group(1)
        for line_no, raw_line in enumerate(block.splitlines(), start=1):
            line = raw_line.strip()
            if not line or line.startswith(("%%", "participant ", "Note ", "sequenceDiagram", "flowchart", "graph")):
                continue
            for nm in re.finditer(r"\b[A-Za-z_][A-Za-z0-9_]*(\[|\{)([^\"\]\}][^\]\}]*?)(\]|\})", line):
                opener, label, closer = nm.group(1), nm.group(2), nm.group(3)
                if (opener == "[" and closer != "]") or (opener == "{" and closer != "}"):
                    continue
                if re.search(r"[():\[\]]", label):
                    errors.append(
                        f"{rel}: Mermaid 第 {line_no} 行节点标签含特殊字符未加双引号 -> {nm.group(0)}"
                    )


def check_cisco_leakage(body: str, rel: str, errors: list[str]) -> None:
    """Check fenced CLI blocks for accidental Cisco IOS syntax."""
    for m in re.finditer(r"```(?:text|bash|cli|vrp|cisco|shell)?[^\n]*\n([\s\S]*?)```", body):
        block = m.group(1)
        for line in block.splitlines():
            if line.strip().startswith("#"):
                continue
            for pat in CISCO_PATTERNS:
                if re.search(pat, line, re.IGNORECASE):
                    errors.append(f"{rel}: 检测到疑似 Cisco IOS 命令，请改用华为 VRP 语法 -> {line.strip()}")


def validate_repo(root: Path) -> tuple[list[str], list[str], int]:
    docs_dir = root / "docs"
    packets_path = docs_dir / ".vitepress" / "data" / "packets.json"
    poster_keys: set[str] = set()
    errors: list[str] = []
    warnings: list[str] = []

    if packets_path.exists():
        try:
            packets = json.loads(packets_path.read_text(encoding="utf-8"))
            poster_keys = set(packets.keys())
        except json.JSONDecodeError as exc:
            errors.append(f"docs/.vitepress/data/packets.json JSON 解析失败: {exc}")
    else:
        warnings.append("未找到 docs/.vitepress/data/packets.json，跳过 poster 键校验")

    seen_ids: dict[str, str] = {}
    checked = 0

    for md in sorted(docs_dir.rglob("*.md")):
        rel_parts = md.relative_to(docs_dir).parts
        if any(p.startswith(".vitepress") or p in {"public", "superpowers"} for p in rel_parts):
            continue
        if len(rel_parts) == 1 and md.name == "VITEPRESS-KIT.md":
            continue
        if rel_parts[0] == "_templates" and md.name == "topic-template.md":
            continue
        checked += 1
        rel = md.relative_to(root).as_posix()
        text = md.read_text(encoding="utf-8")
        meta, body, fm_err = parse_frontmatter(text)
        if fm_err:
            errors.append(f"{rel}: {fm_err}")
            continue

        for req in REQUIRED_FM:
            val = meta.get(req)
            if not val or (isinstance(val, list) and len(val) == 0):
                errors.append(f"{rel}: 缺少必填 Frontmatter 字段 `{req}`")

        doc_id = str(meta.get("id", ""))
        if doc_id:
            if not re.match(r"^[a-z0-9-]+$", doc_id):
                errors.append(f"{rel}: `id` 必须使用 kebab-case -> `{doc_id}`")
            elif doc_id in seen_ids:
                errors.append(f"{rel}: `id` 与 {seen_ids[doc_id]} 重复 -> `{doc_id}`")
            else:
                seen_ids[doc_id] = rel

        track = str(meta.get("track", ""))
        if track and track not in ALLOWED_TRACKS:
            errors.append(f"{rel}: 非法 `track` 值 `{track}`（允许: {sorted(ALLOWED_TRACKS)}）")

        doc_type = str(meta.get("type", ""))
        if doc_type and doc_type not in ALLOWED_TYPES:
            errors.append(f"{rel}: 非法 `type` 值 `{doc_type}`（允许: {sorted(ALLOWED_TYPES)}）")

        status = str(meta.get("status", ""))
        if status and status not in ALLOWED_STATUSES:
            errors.append(f"{rel}: 非法 `status` 值 `{status}`（允许: {sorted(ALLOWED_STATUSES)}）")

        poster = meta.get("poster")
        if isinstance(poster, str) and poster and poster_keys and poster not in poster_keys:
            errors.append(f"{rel}: `poster: {poster}` 未在 packets.json 中注册（可用: {sorted(poster_keys)}）")

        body_no_code = re.sub(r"```[\s\S]*?```|`[^`]+`", "", body)
        for pm in re.finditer(r'<PacketFlowPoster\s+[^>]*protocol=["\']([^"\']+)["\']', body_no_code):
            proto = pm.group(1)
            if poster_keys and proto not in poster_keys:
                errors.append(f"{rel}: <PacketFlowPoster protocol=\"{proto}\"> 未在 packets.json 中注册")

        if doc_type == "topic":
            for pat, msg in TOPIC_SECTIONS:
                if not re.search(pat, body, re.MULTILINE):
                    errors.append(f"{rel}: {msg}")
            if "commit" not in body:
                warnings.append(f"{rel}: 专题正文未提及 VRP 8 的 `commit` 提交说明")
            if "# " not in body:
                warnings.append(f"{rel}: 专题正文命令块建议补充 `# 中文注释`")

        check_mermaid_blocks(body, rel, errors)
        check_cisco_leakage(body, rel, errors)

    return errors, warnings, checked


def main() -> int:
    parser = argparse.ArgumentParser(description="校验 Huawei Datacom VitePress 知识文档")
    parser.add_argument("--root", default=".", help="仓库根目录路径（默认当前目录）")
    args = parser.parse_args()

    errors, warnings, checked = validate_repo(Path(args.root).resolve())
    for w in warnings:
        print(f"[WARN]  {w}")
    for e in errors:
        print(f"[ERROR] {e}")

    if errors:
        print(f"\n校验失败：检查 {checked} 篇文档，发现 {len(errors)} 个错误，{len(warnings)} 条警告。")
        return 1
    print(f"校验通过：检查 {checked} 篇文档，0 个错误，{len(warnings)} 条警告。")
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Zero-dependency quality gate validator for Huawei Datacom VitePress docs (v3.2)."""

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

IGNORED_DIRS = {".vitepress", "public", "superpowers"}
IGNORED_ROOT_DOCS = {"VITEPRESS-KIT.md"}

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
    r"^\s*switchport\b",
    r"^\s*write\s+memory\b",
    r"^\s*wr\s+mem\s*$",
)

NON_CLI_LANGS = {
    "mermaid", "json", "yaml", "yml", "js", "mjs", "ts", "tsx",
    "jsx", "vue", "html", "css", "scss", "python", "py", "xml",
    "sql", "diff", "markdown", "md", "bash", "sh", "shell",
}
OUTPUT_BLOCK_HINTS = ("回显", "输出", "output", "stdout")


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
        if raw.startswith("  ") and not raw.lstrip().startswith("- "):
            current_list_key = None
            continue
        list_match = re.match(r"^\s+-\s+(.*)$", raw)
        if list_match and current_list_key:
            val = list_match.group(1).strip().strip("\"\'")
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
            items = [x.strip().strip("\"\'") for x in inner.split(",") if x.strip()]
            meta[key] = items
            current_list_key = None
        else:
            meta[key] = val_raw.strip("\"\'")
            current_list_key = None

    body = "\n".join(lines[end_idx + 1 :])
    return meta, body, None


def should_skip_doc(rel_parts: tuple[str, ...]) -> bool:
    if any(p in IGNORED_DIRS or p.startswith(".vitepress") for p in rel_parts):
        return True
    if len(rel_parts) == 1 and rel_parts[0] in IGNORED_ROOT_DOCS:
        return True
    if rel_parts[0] == "_templates" and rel_parts[-1] == "topic-template.md":
        return True
    return False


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


def check_cisco_lines(lines: list[str], source_label: str, errors: list[str]) -> None:
    """Check CLI lines for accidental Cisco IOS syntax."""
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        for pat in CISCO_PATTERNS:
            if re.search(pat, stripped, re.IGNORECASE):
                errors.append(f"{source_label}: 检测到疑似 Cisco IOS 命令，请改用华为 VRP 语法 -> {stripped}")


def check_cisco_leakage(body: str, rel: str, errors: list[str]) -> None:
    """Check fenced CLI blocks for accidental Cisco IOS syntax."""
    for m in re.finditer(r"```(?:text|bash|cli|vrp|cisco|shell)?[^\n]*\n([\s\S]*?)```", body):
        check_cisco_lines(m.group(1).splitlines(), rel, errors)


def check_line_comments(lines: list[str], source_label: str, errors: list[str]) -> int:
    """Enforce that every non-empty command line is immediately preceded by a non-empty `#` comment."""
    checked_cmds = 0
    for idx, raw in enumerate(lines):
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        checked_cmds += 1
        prev = lines[idx - 1].strip() if idx > 0 else ""
        if not (prev.startswith("#") and prev.lstrip("#").strip()):
            errors.append(f"{source_label}: 命令行正上方缺少紧邻的 `# 中文注释` -> {stripped}")
        if re.search(r"\s#\s", stripped):
            errors.append(f"{source_label}: 禁止行尾追加注释（请移至命令正上方独立行） -> {stripped}")
    return checked_cmds


def check_doc_command_comments(body: str, rel: str, errors: list[str]) -> int:
    """Enforce 1-to-1 per-command `# 中文注释` on every fenced VRP CLI block."""
    total = 0
    for block_idx, m in enumerate(re.finditer(r"```([A-Za-z0-9_-]*)([^\n]*)\n([\s\S]*?)```", body), start=1):
        lang = m.group(1).strip().lower()
        info = m.group(2).strip().lower()
        if lang in NON_CLI_LANGS:
            continue
        if any(hint in info for hint in OUTPUT_BLOCK_HINTS):
            continue
        label = f"{rel} [命令块 #{block_idx}]"
        total += check_line_comments(m.group(3).splitlines(), label, errors)
    return total



REQUIRED_FLOW_KEYS = ("id", "level", "title", "rfc", "faultSummary", "faultStep", "nodes", "steps")
REQUIRED_NODE_KEYS = ("id", "role", "label", "sub", "color")
REQUIRED_STEP_KEYS = (
    "short", "title", "status", "dirLabel", "fromIdx", "toIdx", "plane",
    "hex", "wire", "tfIn", "tfOp", "tfOut", "segments", "fields", "vrp5", "vrp8",
)
ALLOWED_PLANES = {"forward", "return", "ctrl", "data"}
ALLOWED_SEG_LAYERS = {"l2", "l3", "l4", "mpls", "proto", "rose"}
ALLOWED_FIELD_CLS = {"l2", "l3", "l4", "mpls", "proto"}


def load_packets(docs_dir: Path, errors: list[str] | None = None) -> tuple[dict[str, dict[str, object]], dict[str, str]]:
    """Load protocol packet flows from docs/.vitepress/data/flows/*.json (falling back to legacy packets.json)."""
    flows_dir = docs_dir / ".vitepress" / "data" / "flows"
    packets: dict[str, dict[str, object]] = {}
    sources: dict[str, str] = {}
    if flows_dir.is_dir():
        flow_files = sorted(flows_dir.glob("*.json"))
        if flow_files:
            for fp in flow_files:
                rel = f"docs/.vitepress/data/flows/{fp.name}"
                try:
                    spec = json.loads(fp.read_text(encoding="utf-8"))
                except json.JSONDecodeError as exc:
                    if errors is not None:
                        errors.append(f"{rel}: JSON 解析失败: {exc}")
                    continue
                if not isinstance(spec, dict):
                    if errors is not None:
                        errors.append(f"{rel}: 顶层必须是 JSON 对象")
                    continue
                proto_id = str(spec.get("id") or fp.stem)
                if spec.get("id") and spec["id"] != fp.stem and errors is not None:
                    errors.append(f"{rel}: 文件名 `{fp.stem}` 与 `id: {spec['id']}` 不一致")
                packets[proto_id] = spec
                sources[proto_id] = rel
            return packets, sources

    legacy_path = docs_dir / ".vitepress" / "data" / "packets.json"
    if legacy_path.exists():
        try:
            raw = json.loads(legacy_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                for proto_id, spec in raw.items():
                    if isinstance(spec, dict):
                        packets[proto_id] = spec
                        sources[proto_id] = "docs/.vitepress/data/packets.json"
        except json.JSONDecodeError as exc:
            if errors is not None:
                errors.append(f"docs/.vitepress/data/packets.json JSON 解析失败: {exc}")
    return packets, sources


def validate_flow_schema(proto_id: str, spec: dict[str, object], src_file: str, errors: list[str]) -> None:
    """Validate packet flow object structure against packet-flow.schema.json essentials."""
    for key in REQUIRED_FLOW_KEYS:
        if key not in spec:
            errors.append(f"{src_file} [{proto_id}]: 缺少必填字段 `{key}`")
    level = spec.get("level")
    if level is not None and level not in {"HCIA", "HCIP", "HCIE"}:
        errors.append(f"{src_file} [{proto_id}]: 非法 `level` `{level}`")
    nodes = spec.get("nodes")
    node_count = len(nodes) if isinstance(nodes, list) else 0
    if not isinstance(nodes, list) or not (2 <= node_count <= 4):
        errors.append(f"{src_file} [{proto_id}]: `nodes` 必须为 2–4 个节点数组")
    else:
        for ni, node in enumerate(nodes):
            for nk in REQUIRED_NODE_KEYS:
                if not isinstance(node, dict) or nk not in node:
                    errors.append(f"{src_file} [{proto_id}.nodes[{ni}]]: 缺少字段 `{nk}`")
    steps = spec.get("steps")
    if not isinstance(steps, list) or len(steps) < 2:
        errors.append(f"{src_file} [{proto_id}]: `steps` 必须至少包含 2 个步骤")
        return
    fault_step = spec.get("faultStep")
    if not isinstance(fault_step, int) or not (0 <= fault_step < len(steps)):
        errors.append(f"{src_file} [{proto_id}]: `faultStep` 越界 -> `{fault_step}`")
    for si, step in enumerate(steps):
        if not isinstance(step, dict):
            errors.append(f"{src_file} [{proto_id}.steps[{si}]]: 步骤必须是对象")
            continue
        for sk in REQUIRED_STEP_KEYS:
            if sk not in step:
                errors.append(f"{src_file} [{proto_id}.steps[{si}]]: 缺少字段 `{sk}`")
        if step.get("plane") not in ALLOWED_PLANES:
            errors.append(f"{src_file} [{proto_id}.steps[{si}]]: 非法 `plane` `{step.get('plane')}`")
        for idx_key in ("fromIdx", "toIdx"):
            iv = step.get(idx_key)
            if node_count and (not isinstance(iv, int) or not (0 <= iv < node_count)):
                errors.append(f"{src_file} [{proto_id}.steps[{si}]]: `{idx_key}` 越界 -> `{iv}`")
        for seg_i, seg in enumerate(step.get("segments", [])):
            if not isinstance(seg, dict) or "label" not in seg or seg.get("layer") not in ALLOWED_SEG_LAYERS:
                errors.append(f"{src_file} [{proto_id}.steps[{si}].segments[{seg_i}]]: 字段或 layer 非法")
        for fld_i, fld in enumerate(step.get("fields", [])):
            if not isinstance(fld, dict) or fld.get("cls") not in ALLOWED_FIELD_CLS:
                errors.append(f"{src_file} [{proto_id}.steps[{si}].fields[{fld_i}]]: cls 非法 -> `{fld.get('cls') if isinstance(fld, dict) else fld}`")
            else:
                for fk in ("layer", "cls", "len", "name", "val", "hex", "desc"):
                    if fk not in fld:
                        errors.append(f"{src_file} [{proto_id}.steps[{si}].fields[{fld_i}]]: 缺少字段 `{fk}`")


def validate_repo(root: Path) -> tuple[list[str], list[str], int, int]:
    docs_dir = root / "docs"
    poster_keys: set[str] = set()
    errors: list[str] = []
    warnings: list[str] = []
    total_cmds = 0

    packets, packet_sources = load_packets(docs_dir, errors)
    if packets:
        poster_keys = set(packets.keys())
        for proto_id, spec in packets.items():
            src_file = packet_sources[proto_id]
            validate_flow_schema(proto_id, spec, src_file, errors)
            steps = spec.get("steps", [])
            if not isinstance(steps, list):
                continue
            for s_idx, step in enumerate(steps):
                if not isinstance(step, dict):
                    continue
                for field in ("vrp5", "vrp8", "faultVrp"):
                    if field not in step:
                        continue
                    lines = step[field]
                    src = f"{src_file} [{proto_id}.steps[{s_idx}].{field}]"
                    total_cmds += check_line_comments(lines, src, errors)
                    check_cisco_lines(lines, src, errors)
    elif not errors:
        warnings.append("未找到 docs/.vitepress/data/flows/*.json 或 packets.json，跳过 poster 键校验")

    template_path = docs_dir / "_templates" / "topic-template.md"
    if template_path.exists():
        _, tpl_body, tpl_err = parse_frontmatter(template_path.read_text(encoding="utf-8"))
        if not tpl_err:
            total_cmds += check_doc_command_comments(tpl_body, "docs/_templates/topic-template.md", errors)

    seen_ids: dict[str, str] = {}
    checked = 0

    for md in sorted(docs_dir.rglob("*.md")):
        rel_parts = md.relative_to(docs_dir).parts
        if should_skip_doc(rel_parts):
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
            errors.append(f"{rel}: `poster: {poster}` 未在报文流数据中注册（可用: {sorted(poster_keys)}）")

        body_no_code = re.sub(r"```[\s\S]*?```|`[^`]+`", "", body)
        for pm in re.finditer(r'<PacketFlowPoster\s+[^>]*protocol=["\']([^"\']+)["\']', body_no_code):
            proto = pm.group(1)
            if poster_keys and proto not in poster_keys:
                errors.append(f"{rel}: <PacketFlowPoster protocol=\"{proto}\"> 未在报文流数据中注册")

        if doc_type == "topic":
            for pat, msg in TOPIC_SECTIONS:
                if not re.search(pat, body, re.MULTILINE):
                    errors.append(f"{rel}: {msg}")
            if "commit" not in body:
                warnings.append(f"{rel}: 专题正文未提及 VRP 8 的 `commit` 提交说明")
            total_cmds += check_doc_command_comments(body, rel, errors)

        check_mermaid_blocks(body, rel, errors)
        check_cisco_leakage(body, rel, errors)

    return errors, warnings, checked, total_cmds


def main() -> int:
    parser = argparse.ArgumentParser(description="校验 Huawei Datacom VitePress 知识文档")
    parser.add_argument("--root", default=".", help="仓库根目录路径（默认当前目录）")
    args = parser.parse_args()

    errors, warnings, checked, total_cmds = validate_repo(Path(args.root).resolve())
    for w in warnings:
        print(f"[WARN]  {w}")
    for e in errors:
        print(f"[ERROR] {e}")

    if errors:
        print(f"\n校验失败：检查 {checked} 篇文档、{total_cmds} 条命令，发现 {len(errors)} 个错误，{len(warnings)} 条警告。")
        return 1
    print(f"校验通过：检查 {checked} 篇文档，校验 {total_cmds} 条命令均为逐行 1:1 注释（0 个错误，{len(warnings)} 条警告）。")
    return 0


if __name__ == "__main__":
    sys.exit(main())

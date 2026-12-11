#!/usr/bin/env python3
"""Validate metadata, links, related IDs, Mermaid labels and Huawei CLI snippets."""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

try:
    import yaml
except ImportError as exc:
    raise SystemExit(
        "缺少 PyYAML。请先执行：python -m pip install -r scripts/requirements.txt"
    ) from exc

ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOTS = ("curriculum", "labs", "runbooks", "reference")
REQUIRED_FIELDS = {
    "id", "title", "type", "level", "domain", "protocols",
    "platform", "symptoms", "related", "status",
}
ALLOWED_TYPES = {"concept", "lab", "runbook", "reference"}
ALLOWED_LEVELS = {"hcia", "hcip", "hcie", "cross"}
ALLOWED_DOMAINS = {
    "switching", "routing", "bgp", "mpls", "vxlan", "security",
    "l2-security", "ha", "automation", "wireless", "qos", "ipv6",
    "services", "design", "operations",
}
ALLOWED_PLATFORMS = {"vrp5", "vrp8", "usg", "all"}
ALLOWED_STATUSES = {"draft", "review", "stable", "deprecated"}
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FILENAME_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.md$")
FRONTMATTER_RE = re.compile(
    r"\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", re.S
)
FENCE_RE = re.compile(
    r"(?P<fence>\x60{3,}|~{3,})(?P<lang>[A-Za-z0-9_+.-]*)[^\n]*\n"
    r"(?P<body>.*?)(?P=fence)[ \t]*",
    re.S,
)
LINK_RE = re.compile(r"!?\[[^\]]*\]\((?:<([^>]+)>|([^)]+))\)")
HTML_PATH_RE = re.compile(r"""(?:src|href)\s*=\s*["']([^"']+)["']""", re.I)
MERMAID_QUOTED_NODE_RE = re.compile(
    r"""\b[A-Za-z][A-Za-z0-9_-]*\s*[\[\(\{]\s*([\"'])(.*?)\1\s*[\]\)\}]"""
)
MERMAID_NODE_RE = re.compile(
    r"""\b[A-Za-z][A-Za-z0-9_-]*\s*[\[\(\{]\s*([^\"'\]\)\}\n][^\]\}\n]*)[\]\}\)]"""
)
CISCO_COMMANDS = (
    (re.compile(r"^\s*(?:[\w./()-]+[>#]\s*)?show\s+ip\s+route\b", re.I), "show ip route"),
    (re.compile(r"^\s*(?:[\w./()-]+[>#]\s*)?switchport\s+mode\b", re.I), "switchport mode"),
    (re.compile(r"^\s*(?:[\w./()-]+[>#]\s*)?no\s+shutdown\b", re.I), "no shutdown"),
    (re.compile(r"^\s*(?:[\w./()-]+[>#]\s*)?write\s+memory\b", re.I), "write memory"),
)
VRP_LANGUAGES = {"vrp", "huawei", "text", "console", "cli"}


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, path: Path, message: str) -> None:
        self.errors.append(f"{path.relative_to(ROOT).as_posix()}: {message}")

    def warning(self, path: Path, message: str) -> None:
        self.warnings.append(f"{path.relative_to(ROOT).as_posix()}: {message}")


def source_documents() -> list[Path]:
    result = []
    for name in SOURCE_ROOTS:
        folder = ROOT / name
        if folder.exists():
            result.extend(
                path for path in folder.rglob("*.md")
                if path.name != "INDEX.md"
            )
    return sorted(result)


def read_metadata(path: Path, report: Report) -> dict | None:
    text = path.read_text(encoding="utf-8")
    match = FRONTMATTER_RE.match(text)
    if not match:
        report.error(path, "缺少位于文档开头的 YAML Frontmatter")
        return None
    try:
        data = yaml.safe_load(match.group(1))
    except yaml.YAMLError as exc:
        report.error(path, f"YAML 解析失败：{exc}")
        return None
    if not isinstance(data, dict):
        report.error(path, "Frontmatter 必须是 YAML mapping")
        return None
    return data


def validate_metadata(path: Path, data: dict, report: Report) -> None:
    relative = path.relative_to(ROOT)
    parts = relative.parts
    missing = REQUIRED_FIELDS - set(data)
    extra = set(data) - REQUIRED_FIELDS - {"order"}
    if missing:
        report.error(path, "缺少字段：" + ", ".join(sorted(missing)))
    if extra:
        report.error(path, "存在未定义字段：" + ", ".join(sorted(extra)))

    if not FILENAME_RE.fullmatch(path.name):
        report.error(path, "文件名必须使用全小写 kebab-case，不含章节数字前缀")

    doc_id = data.get("id")
    if not isinstance(doc_id, str) or not SLUG_RE.fullmatch(doc_id):
        report.error(path, "id 必须是全小写 kebab-case 字符串")

    title = data.get("title")
    if not isinstance(title, str) or not title.strip():
        report.error(path, "title 必须是非空字符串")

    doc_type = data.get("type")
    if not isinstance(doc_type, str) or doc_type not in ALLOWED_TYPES:
        report.error(path, f"type 必须是 {sorted(ALLOWED_TYPES)}")

    level = data.get("level")
    if not isinstance(level, str) or level not in ALLOWED_LEVELS:
        report.error(path, f"level 必须是 {sorted(ALLOWED_LEVELS)}")

    domain = data.get("domain")
    if not isinstance(domain, str) or domain not in ALLOWED_DOMAINS:
        report.error(path, f"domain 必须是 {sorted(ALLOWED_DOMAINS)}")

    platform = data.get("platform")
    if not isinstance(platform, str) or platform not in ALLOWED_PLATFORMS:
        report.error(path, f"platform 必须是 {sorted(ALLOWED_PLATFORMS)}")

    status = data.get("status")
    if not isinstance(status, str) or status not in ALLOWED_STATUSES:
        report.error(path, f"status 必须是 {sorted(ALLOWED_STATUSES)}")

    for field in ("protocols", "symptoms"):
        value = data.get(field)
        if not isinstance(value, list):
            report.error(path, f"{field} 必须是 YAML 列表")
        elif any(not isinstance(item, str) or not item.strip() for item in value):
            report.error(path, f"{field} 中的每一项都必须是非空字符串")

    related = data.get("related")
    if not isinstance(related, dict):
        report.error(path, "related 必须是 mapping，且包含 labs 和 runbooks")
    else:
        if set(related) != {"labs", "runbooks"}:
            report.error(path, "related 只能包含 labs 和 runbooks 两个键")
        for key in ("labs", "runbooks"):
            value = related.get(key)
            if not isinstance(value, list):
                report.error(path, f"related.{key} 必须是列表")
            elif any(not isinstance(item, str) or not SLUG_RE.fullmatch(item) for item in value):
                report.error(path, f"related.{key} 中的每个值都必须是文档 id slug")

    order = data.get("order")
    if doc_type in {"concept", "lab"}:
        if isinstance(order, bool) or not isinstance(order, int) or order < 1:
            report.error(path, "concept 和 lab 必须提供正整数 order")
    elif order is not None and (
        isinstance(order, bool) or not isinstance(order, int) or order < 1
    ):
        report.error(path, "order 如提供，必须是正整数")

    if len(parts) >= 2:
        top = parts[0]
        folder_level = parts[1]
        expected_type = {
            "curriculum": "concept",
            "labs": "lab",
            "runbooks": "runbook",
            "reference": "reference",
        }.get(top)
        if expected_type and doc_type != expected_type:
            report.error(path, f"{top}/ 下的文档 type 必须为 {expected_type}")
        if top in {"curriculum", "labs"}:
            if folder_level == "capstone" and not (
                top == "labs" and level == "cross"
            ):
                report.error(path, "labs/capstone/ 下的文档 level 必须为 cross")
            elif folder_level in {"hcia", "hcip", "hcie"} and level != folder_level:
                report.error(path, f"目录等级为 {folder_level}，Frontmatter level 也必须为 {folder_level}")
            elif folder_level not in {"hcia", "hcip", "hcie", "capstone"}:
                report.error(path, f"不支持的等级目录：{folder_level}")


def collect_metadata(paths: list[Path], report: Report) -> tuple[dict[str, dict], dict[Path, dict]]:
    by_id: dict[str, dict] = {}
    by_path: dict[Path, dict] = {}
    order_seen: dict[tuple[str, str, int], Path] = {}

    for path in paths:
        data = read_metadata(path, report)
        if data is None:
            continue
        validate_metadata(path, data, report)
        by_path[path] = data
        doc_id = data.get("id")
        if isinstance(doc_id, str):
            if doc_id in by_id:
                report.error(path, f"id 重复：{doc_id}，首次出现于 {by_id[doc_id]['path'].relative_to(ROOT)}")
            else:
                by_id[doc_id] = {"path": path, "meta": data}

        order = data.get("order")
        if data.get("type") in {"concept", "lab"} and isinstance(order, int) and not isinstance(order, bool):
            key = (str(data.get("type")), str(data.get("level")), order)
            if key in order_seen:
                report.error(path, f"同 type/level 的 order 重复：{key}")
            else:
                order_seen[key] = path

    return by_id, by_path


def check_related(by_id: dict[str, dict], by_path: dict[Path, dict], report: Report) -> None:
    for path, data in by_path.items():
        related = data.get("related")
        if not isinstance(related, dict):
            continue
        for key, expected_type in (("labs", "lab"), ("runbooks", "runbook")):
            refs = related.get(key, [])
            if not isinstance(refs, list):
                continue
            for target_id in refs:
                target = by_id.get(target_id)
                if target is None:
                    report.error(path, f"related.{key} 引用不存在的 id：{target_id}")
                elif target["meta"].get("type") != expected_type:
                    report.error(path, f"related.{key} 的 {target_id} 类型应为 {expected_type}")


def check_local_path(source: Path, raw_url: str, report: Report) -> None:
    url = raw_url.strip().strip("<>")
    if not url or url.startswith("#"):
        return
    parsed = urlsplit(url)
    if parsed.scheme or parsed.netloc:
        return
    target_text = unquote(parsed.path)
    if not target_text:
        return

    target = (source.parent / target_text).resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        report.error(source, f"相对链接越出仓库目录：{raw_url}")
        return

    if target.is_dir():
        candidates = (target / "README.md", target / "INDEX.md")
        if not any(candidate.exists() for candidate in candidates):
            report.error(source, f"目录链接没有 README.md 或 INDEX.md：{raw_url}")
        return
    if not target.exists():
        report.error(source, f"相对链接目标不存在：{raw_url}")


def check_links(paths: list[Path], report: Report) -> None:
    for path in paths:
        text = path.read_text(encoding="utf-8")
        for match in LINK_RE.finditer(text):
            raw = match.group(1) or match.group(2) or ""
            raw = raw.split('"', 1)[0].split("'", 1)[0].strip()
            check_local_path(path, raw, report)
        for match in HTML_PATH_RE.finditer(text):
            check_local_path(path, match.group(1), report)


def check_mermaid_and_cli(paths: list[Path], report: Report) -> None:
    for path in paths:
        text = path.read_text(encoding="utf-8")
        for block in FENCE_RE.finditer(text):
            language = block.group("lang").lower()
            body = block.group("body")
            if language == "mermaid":
                for line_number, line in enumerate(body.splitlines(), start=1):
                    # Remove correctly quoted node labels first. This also handles
                    # round nodes such as A("label (with parentheses)").
                    line_without_quoted_nodes = MERMAID_QUOTED_NODE_RE.sub("", line)
                    for node in MERMAID_NODE_RE.finditer(line_without_quoted_nodes):
                        label = node.group(1).strip()
                        if (":" in label or "(" in label or ")" in label) and not (
                            len(label) >= 2 and label[0] in {'"', "'"} and label[-1] == label[0]
                        ):
                            report.error(
                                path,
                                f"Mermaid 第 {line_number} 行节点标签含冒号/括号但未加引号：{label}",
                            )
            if language in VRP_LANGUAGES:
                for line_number, line in enumerate(body.splitlines(), start=1):
                    stripped = line.strip()
                    if not stripped or stripped.startswith(("#", "//", "!")):
                        continue
                    for pattern, command in CISCO_COMMANDS:
                        if pattern.search(line):
                            report.error(
                                path,
                                f"第 {line_number} 行疑似混入 Cisco 命令 {command}；请改为华为 VRP 语法",
                            )


def warn_orphan_diagrams(report: Report) -> None:
    asset_root = ROOT / "assets" / "diagrams"
    if not asset_root.exists():
        return
    searchable = []
    for path in ROOT.rglob("*"):
        if path.is_file() and path.suffix.lower() in {".md", ".html"}:
            try:
                searchable.append(path.read_text(encoding="utf-8"))
            except (UnicodeDecodeError, OSError):
                continue
    joined = "\n".join(searchable)
    for image in sorted(asset_root.rglob("*")):
        if image.is_file() and image.suffix.lower() in {".png", ".jpg", ".jpeg", ".svg", ".webp"}:
            relative = image.relative_to(ROOT).as_posix()
            if relative not in joined and image.name not in joined:
                report.warning(image, "图片未在 Markdown/HTML 中发现引用（请确认是否为孤立素材）")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--strict-orphan-images",
        action="store_true",
        help="把未引用图片 warning 升级为 error",
    )
    args = parser.parse_args()

    report = Report()
    paths = source_documents()
    by_id, by_path = collect_metadata(paths, report)
    check_related(by_id, by_path, report)
    check_links(paths, report)
    check_mermaid_and_cli(paths, report)
    warn_orphan_diagrams(report)

    for warning in report.warnings:
        print(f"[WARN] {warning}")
        if args.strict_orphan_images:
            report.errors.append(warning)

    for error in report.errors:
        print(f"[ERROR] {error}")

    if report.errors:
        print(f"[FAIL] {len(report.errors)} 个错误，{len(paths)} 份原子文档已扫描")
        return 1

    print(f"[OK] {len(paths)} 份原子文档通过校验；{len(by_id)} 个唯一 id")
    print(f"[INFO] {len(report.warnings)} 个图片引用 warning")
    if not paths:
        print("[INFO] 当前为迁移准备阶段，尚无原子文档；旧目录未纳入新架构门禁")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

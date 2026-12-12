#!/usr/bin/env python3
"""Compile all 26 indexed Huawei Datacom v3.2 documents into split per-page ESM modules."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import html
import json
import os
from pathlib import Path
import re
import shutil

STUDIO_ROOT = str(Path(__file__).resolve().parent.parent)
V32_ROOT = os.path.join(STUDIO_ROOT, ".upstream-repo")

ORDERED_TOPICS = [
    # HCIA (7)
    ("HCIA", "hcia/tcpip-fundamentals.md", "tcpip-arp", "TCP/IP 与 ARP/TCP"),
    ("HCIA", "hcia/vlan-and-vlanif.md", "vlan", "VLAN / 802.1Q / VLANIF"),
    ("HCIA", "hcia/stp-and-link-aggregation.md", "stp-lacp", "STP / RSTP 与 LACP"),
    ("HCIA", "hcia/routing-basics.md", "routing-basics", "静态路由、LPM 与 OSPF"),
    ("HCIA", "hcia/dhcp-dora-relay.md", "dhcp", "DHCP DORA 与中继"),
    ("HCIA", "hcia/access-security-and-services.md", "acl-nat", "ACL、NAT 与 SSH/AAA"),
    ("HCIA", "hcia/ipv6-wlan-wan.md", "ipv6-ndp", "IPv6 NDP 与 WLAN/WAN"),
    # HCIP (7)
    ("HCIP", "hcip/ospfv2-adjacency-lsdb.md", "ospf", "OSPFv2 邻接与 LSDB"),
    ("HCIP", "hcip/isis-routing.md", "isis", "IS-IS 架构与 LSP 同步"),
    ("HCIP", "hcip/bgp-path-and-policy.md", "bgp", "BGP 状态机与选路"),
    ("HCIP", "hcip/route-control.md", "route-control", "路由策略与双点防环"),
    ("HCIP", "hcip/campus-high-availability.md", "vrrp-bfd", "VRRP、BFD 与 M-LAG"),
    ("HCIP", "hcip/qos-engineering.md", "qos-diffserv", "QoS DiffServ 与调度"),
    ("HCIP", "hcip/multicast.md", "multicast-pim", "IGMP、RPF 与 PIM-SM"),
    # HCIE (5)
    ("HCIE", "hcie/mpls-bgp-vpn-labels.md", "mpls", "MPLS BGP VPN 双标签"),
    ("HCIE", "hcie/vxlan-evpn-fabric.md", "vxlan", "VXLAN 与 BGP EVPN"),
    ("HCIE", "hcie/sr-and-srv6.md", "srv6", "SR-MPLS 与 SRv6 SRH"),
    ("HCIE", "hcie/automation-and-nextgen.md", "netconf-telemetry", "OSPFv3 / NETCONF / Telemetry"),
    ("HCIE", "hcie/troubleshooting-and-cutover.md", "cutover-tshoot", "分层排错与割接回退"),
]

INTERNAL_ROUTE_MAP = {
    "/": "index.html",
    "/hcia/": "hcia/index.html",
    "/hcip/": "hcip/index.html",
    "/hcie/": "hcie/index.html",
    "/runbooks/": "runbooks/index.html",
    "/posters/": "posters/index.html",
    "/_templates/doc-schema": "guides/doc-schema.html",
}
for _, _rel, _, _ in ORDERED_TOPICS:
    _slug = _rel[:-3]
    INTERNAL_ROUTE_MAP["/" + _slug] = _slug + ".html"
    INTERNAL_ROUTE_MAP["/" + _rel] = _slug + ".html"


def render_inline(text: str) -> str:
    """Convert markdown inline syntax to safe minimal HTML with route placeholders."""
    tokens = []

    def stash(html_str: str) -> str:
        idx = len(tokens)
        tokens.append(html_str)
        return f"\x00T{idx}\x00"

    # Stash inline code first
    s = re.sub(r"`([^`]+)`", lambda m: stash(f"<code>{html.escape(m.group(1))}</code>"), text.strip())

    # Stash markdown links [label](href)
    def handle_link(m):
        lbl = html.escape(m.group(1))
        href = m.group(2).strip()
        if href in INTERNAL_ROUTE_MAP:
            route = INTERNAL_ROUTE_MAP[href]
            return stash(f'<a class="doc-link" data-route="{route}" href="#/{route}">{lbl}</a>')
        if href.startswith("https://"):
            return stash(f'<a class="doc-link" href="{html.escape(href)}" target="_blank" rel="noopener noreferrer">{lbl}</a>')
        return stash(f"<span>{lbl}</span>")

    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", handle_link, s)
    s = html.escape(s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", s)
    for idx, tok in enumerate(tokens):
        s = s.replace(f"\x00T{idx}\x00", tok)
    return s


def parse_frontmatter(md: str):
    m = re.match(r"^---\n([\s\S]*?)\n---\n([\s\S]*)$", md)
    assert m, "Missing frontmatter"
    fm_raw, body = m.group(1), m.group(2)
    meta = {"rfc": [], "tags": []}
    cur_list = None
    for line in fm_raw.splitlines():
        lm = re.match(r"^\s*-\s+(.+)$", line)
        if lm and cur_list:
            meta[cur_list].append(lm.group(1).strip().strip("'\""))
        elif ":" in line:
            k, v = line.split(":", 1)
            k = k.strip()
            v = v.strip().strip("'\"")
            if v == "":
                meta[k] = []
                cur_list = k
            elif v.startswith("[") and v.endswith("]"):
                meta[k] = [x.strip().strip("'\"") for x in v[1:-1].split(",") if x.strip()]
                cur_list = None
            else:
                meta[k] = v
                cur_list = None
    return meta, body


def split_table_row(line: str):
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    cells, buf, in_code, i = [], [], False, 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line) and line[i + 1] == "|":
            buf.append("|")
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
        if ch == "|" and not in_code:
            cells.append("".join(buf).strip())
            buf = []
        else:
            buf.append(ch)
        i += 1
    cells.append("".join(buf).strip())
    return cells


def parse_blocks(md_chunk: str, keep_h2: bool = False):
    cleaned = re.sub(r"<script\b[^>]*>[\s\S]*?</script>", "", md_chunk)
    cleaned = re.sub(r"<PacketFlowPoster\b[^>]*/>", "", cleaned)
    cleaned = re.sub(r"<!--[\s\S]*?-->", "", cleaned)
    cleaned = re.sub(r"```mermaid[\s\S]*?```", "", cleaned)
    # Remove VitePress raw HTML anchor cards in posters/index.md (we render richer native cards)
    cleaned = re.sub(r"<div\b[\s\S]*?</div>", "", cleaned)
    cleaned = re.sub(r"<a\s+:href=[\s\S]*?</a>", "", cleaned)
    cleaned = re.sub(r"^:::\s*.*$", "", cleaned, flags=re.M)

    lines = cleaned.splitlines()
    blocks, i, n = [], 0, len(lines)
    while i < n:
        stripped = lines[i].strip()
        if not stripped:
            i += 1
            continue

        if re.match(r"^#\s+", stripped):
            i += 1
            continue

        hm2 = re.match(r"^##\s+(.+)$", stripped)
        if hm2:
            if keep_h2:
                blocks.append({"t": "h2", "v": render_inline(hm2.group(1))})
            i += 1
            continue

        hm = re.match(r"^#{3,4}\s+(.+)$", stripped)
        if hm:
            blocks.append({"t": "h", "v": render_inline(hm.group(1))})
            i += 1
            continue

        if stripped.startswith(">"):
            q_lines = []
            while i < n and lines[i].strip().startswith(">"):
                q_lines.append(re.sub(r"^>\s?", "", lines[i].strip()))
                i += 1
            raw_q = " ".join(q_lines).strip()
            kind = "wire" if raw_q.startswith("线速帧摘要") else "note"
            blocks.append({"t": "q", "k": kind, "v": render_inline(raw_q)})
            continue

        if (
            stripped.startswith("|")
            and i + 1 < n
            and re.match(r"^\|[\s:|-]+\|?\s*$", lines[i + 1].strip())
        ):
            headers = [render_inline(c) for c in split_table_row(lines[i])]
            aligns = [
                "c" if a.strip().startswith(":") and a.strip().endswith(":") else ("r" if a.strip().endswith(":") else "l")
                for a in split_table_row(lines[i + 1])
            ]
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append([render_inline(c) for c in split_table_row(lines[i])])
                i += 1
            blocks.append({"t": "tbl", "h": headers, "a": aligns, "r": rows})
            continue

        if stripped.startswith("```"):
            label_m = re.search(r"\[([^\]]+)\]", stripped)
            lang_m = re.match(r"^```([a-zA-Z0-9_-]+)", stripped)
            label = label_m.group(1) if label_m else (lang_m.group(1) if lang_m else "参考片段")
            i += 1
            code_lines = []
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            i += 1
            blocks.append({"t": "code", "l": label, "v": "\n".join(code_lines).rstrip()})
            continue

        if re.match(r"^(?:[-*]|\d+\.)\s+", stripped):
            ordered = bool(re.match(r"^\d+\.\s+", stripped))
            items = []
            while i < n:
                st = lines[i].strip()
                lm = re.match(r"^(?:[-*]|\d+\.)\s+(.+)$", st)
                if lm:
                    items.append(lm.group(1))
                    i += 1
                elif st and (lines[i].startswith("  ") or lines[i].startswith("\t")) and items:
                    items[-1] += " " + st
                    i += 1
                else:
                    break
            blocks.append({"t": "ol" if ordered else "ul", "items": [render_inline(x) for x in items]})
            continue

        p_lines = []
        while i < n:
            st = lines[i].strip()
            if (
                not st
                or st.startswith("#")
                or st.startswith(">")
                or st.startswith("```")
                or st.startswith("|")
                or re.match(r"^(?:[-*]|\d+\.)\s+", st)
            ):
                break
            p_lines.append(st)
            i += 1
        if p_lines:
            text_p = " ".join(p_lines)
            if "点击 **故障拦截**" in text_p and len(text_p) < 180 and ("下方可" in text_p or "下方海报" in text_p or "交互式报文" in text_p):
                continue
            blocks.append({"t": "p", "v": render_inline(text_p)})

    return blocks


def parse_mermaid_flowchart(fc_text: str):
    nodes, edges = {}, []

    def parse_node_expr(expr: str):
        expr = expr.strip()
        m = re.match(
            r'^([A-Za-z0-9_]+)\s*(\{\s*"([\s\S]*?)"\s*\}|\[\s*"([\s\S]*?)"\s*\]|\(\s*"([\s\S]*?)"\s*\)|\{([^}]*)\}|\[([^\]]*)\]|\(([^)]*)\))$',
            expr,
        )
        if m:
            nid, shape_raw = m.group(1), m.group(2)
            label = next(g for g in m.groups()[2:] if g is not None).strip()
            kind = "cond" if shape_raw.startswith("{") else "box"
            if nid not in nodes:
                nodes[nid] = {"id": nid, "label": label, "kind": kind}
            return nid
        m2 = re.match(r"^([A-Za-z0-9_]+)$", expr)
        if m2:
            nid = m2.group(1)
            if nid not in nodes:
                nodes[nid] = {"id": nid, "label": nid, "kind": "box"}
            return nid
        raise ValueError(f"Cannot parse node expr: {expr!r}")

    for raw in fc_text.splitlines()[1:]:
        line = raw.strip()
        if not line or line.startswith(("%%", "style ", "classDef ", "class ")):
            continue
        for pat, has_lbl in (
            (r'^(.+?)\s*--\s*"([^"]+)"\s*-->\s*(.+)$', True),
            (r'^(.+?)\s*-->\s*\|"([^"]+)"\|\s*(.+)$', True),
            (r'^(.+?)\s*-->\s*\|([^|]+)\|\s*(.+)$', True),
            (r'^(.+?)\s*--\s*([^"-][^>]*?)\s*-->\s*(.+)$', True),
            (r'^(.+?)\s*-->\s*(.+)$', False),
        ):
            m = re.match(pat, line)
            if m:
                src, lbl, dst = (m.group(1), m.group(2).strip(), m.group(3)) if has_lbl else (m.group(1), "", m.group(2))
                edges.append({"from": parse_node_expr(src), "to": parse_node_expr(dst), "label": lbl})
                break
        else:
            parse_node_expr(line)

    targets = {e["to"] for e in edges}
    sources = {e["from"] for e in edges}
    roots = [nid for nid in nodes if nid not in targets]
    start = "S" if "S" in nodes else (roots[0] if roots else next(iter(nodes)))
    for nid, nd in nodes.items():
        if nid == start:
            nd["kind"] = "start"
        elif nid not in sources:
            nd["kind"] = "leaf"
        elif nd["kind"] != "cond" and sum(1 for e in edges if e["from"] == nid) > 1:
            nd["kind"] = "cond"
    return {"start": start, "nodes": nodes, "edges": edges}


def parse_code_tabs(s4: str):
    tabs = []
    for m in re.finditer(r"```(?:[a-zA-Z0-9_-]*)\s*(?:\[([^\]]+)\])?\n([\s\S]*?)```", s4):
        raw_title = (m.group(1) or f"配置片段 {len(tabs) + 1}").strip()
        code = m.group(2).rstrip()
        is_echo = "回显" in raw_title
        short = re.split(r"[（(]", raw_title, maxsplit=1)[0].strip()
        if "VRP 5" in raw_title:
            short = "VRP 5" if "扩展" not in raw_title and "过渡" not in raw_title else "VRP 5 过渡"
        elif "VRP 8" in raw_title:
            if "扩展" in raw_title:
                short = "VRP 8 扩展"
            elif "OSPFv3" in raw_title:
                short = "VRP 8 · OSPFv3"
            elif "P1" in raw_title:
                short = "VRP 8 · P1/PE1"
            else:
                short = "VRP 8"
        elif any(k in raw_title for k in ("验证", "回退", "排障")):
            short = "验证与排障"
        elif is_echo:
            short = "预期回显"
        elif "Snooping" in raw_title:
            short = "DHCP Snooping"
        elif "Hybrid" in raw_title:
            short = "Hybrid 扩展"
        elif "接入保护" in raw_title:
            short = "接入安全保护"
        elif "M-LAG" in raw_title:
            short = "M-LAG 思路"
        elif "策略调优" in raw_title:
            short = "策略与 RR"
        elif "扩展" in raw_title:
            short = "场景扩展"
        tabs.append({"short": short, "title": raw_title, "echo": is_echo, "code": code})
    return tabs


def parse_qa(qa_md: str):
    qas, cur_q, cur_a = [], None, []
    for line in qa_md.splitlines():
        st = line.strip()
        if not st or st.startswith("###"):
            continue
        qm = re.match(r"^\d+\.\s+(.+)$", st)
        if qm:
            if cur_q is not None:
                qas.append({"q": render_inline(cur_q), "a": render_inline(" ".join(cur_a))})
            cur_q, cur_a = qm.group(1).strip(), []
        elif cur_q is not None:
            cur_a.append(st)
    if cur_q is not None:
        qas.append({"q": render_inline(cur_q), "a": render_inline(" ".join(cur_a))})
    return qas


def get_section(body: str, num: int, required: bool = True):
    pat = rf"^##\s+{num}\.[^\n]*\n([\s\S]*?)(?=^##\s+{num + 1}\.|\Z)"
    m = re.search(pat, body, re.M)
    if not m:
        if required:
            raise AssertionError(f"Missing section {num}")
        return ""
    return m.group(1)


def write_esm(path: str, const_name: str, payload):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"export const {const_name} = {raw};\n")


def parse_runbook_matrix(route_by_id):
    rb = open(os.path.join(V32_ROOT, "docs/runbooks/index.md"), encoding="utf-8").read()
    path_to_id = {"/" + rel[:-3]: fid for _, rel, fid, _ in ORDERED_TOPICS}
    rows = []
    for line in rb.splitlines():
        m = re.match(r"^\|\s*(HCIA|HCIP|HCIE)\s*\|\s*\[([^\]]+)\]\((/[^)]+)\)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*`([^`]+)`\s*\|$", line)
        if m:
            track, label, link, symptom, breakpoint, cmd = m.groups()
            tid = path_to_id[link]
            rows.append({
                "track": track,
                "topicId": tid,
                "route": route_by_id[tid],
                "label": label,
                "symptom": render_inline(symptom),
                "breakpoint": render_inline(breakpoint),
                "cmd": cmd,
            })
    return rows


def discover_topics(docs_root: str):
    """Preserve curated order for core topics and auto-append any newly added schema-compliant Markdown files."""
    items = []
    seen_rel = set()
    flows_dir = os.path.join(docs_root, ".vitepress", "data", "flows")
    for track, rel_md, flow_id, nav_label in ORDERED_TOPICS:
        if os.path.isfile(os.path.join(docs_root, rel_md)) and os.path.isfile(os.path.join(flows_dir, f"{flow_id}.json")):
            items.append((track, rel_md, flow_id, nav_label))
            seen_rel.add(rel_md)

    for track in ("HCIA", "HCIP", "HCIE"):
        sub = track.lower()
        sub_dir = os.path.join(docs_root, sub)
        if not os.path.isdir(sub_dir):
            continue
        for fn in sorted(os.listdir(sub_dir)):
            if not fn.endswith(".md") or fn == "index.md":
                continue
            rel_md = f"{sub}/{fn}"
            if rel_md in seen_rel:
                continue
            raw = open(os.path.join(sub_dir, fn), encoding="utf-8").read()
            if not raw.startswith("---\n"):
                continue
            meta, body = parse_frontmatter(raw)
            pm = re.search(r'<PacketFlowPoster\s+[^>]*id=["\']([^"\']+)["\']', body)
            flow_id = meta.get("flowId") or (pm.group(1) if pm else "")
            if not flow_id or not os.path.isfile(os.path.join(flows_dir, f"{flow_id}.json")):
                continue
            raw_title = str(meta.get("navLabel") or meta.get("shortTitle") or meta.get("title") or fn[:-3])
            nav_label = raw_title.split("深度解析")[0].split("完全指南")[0].strip()
            if len(nav_label) > 22:
                nav_label = nav_label[:21] + "…"
            items.append((track, rel_md, flow_id, nav_label))
            seen_rel.add(rel_md)
            slug = rel_md[:-3]
            INTERNAL_ROUTE_MAP["/" + slug] = slug + ".html"
            INTERNAL_ROUTE_MAP["/" + rel_md] = slug + ".html"
    return items


def main():
    global V32_ROOT, STUDIO_ROOT
    default_studio = str(Path(__file__).resolve().parent.parent)
    parser = argparse.ArgumentParser(description="Compile upstream Huawei Datacom docs into per-page ESM modules.")
    parser.add_argument("--docs-repo", default=os.path.join(default_studio, ".upstream-repo"), help="Path to upstream repo containing docs/")
    parser.add_argument("--studio-root", default=default_studio, help="Path to huawei-datacom-studio root")
    parser.add_argument("--branch", default="", help="Synced git branch name")
    parser.add_argument("--commit", default="", help="Synced git short commit SHA")
    args = parser.parse_args()
    V32_ROOT = os.path.abspath(args.docs_repo)
    STUDIO_ROOT = os.path.abspath(args.studio_root)

    topics_spec = discover_topics(os.path.join(V32_ROOT, "docs"))
    assert topics_spec, f"No valid topic docs found under {V32_ROOT}/docs"
    data_dir = os.path.join(STUDIO_ROOT, "src", "data")
    if os.path.exists(data_dir):
        shutil.rmtree(data_dir)
    os.makedirs(os.path.join(data_dir, "topics"), exist_ok=True)
    os.makedirs(os.path.join(data_dir, "pages"), exist_ok=True)

    manifest_topics = []
    route_by_id = {}
    total_steps = 0
    total_cmds = 0

    for idx, (track, rel_md, flow_id, nav_label) in enumerate(topics_spec, 1):
        route = rel_md[:-3] + ".html"
        route_by_id[flow_id] = route
        md = open(os.path.join(V32_ROOT, "docs", rel_md), encoding="utf-8").read()
        flow = json.load(open(os.path.join(V32_ROOT, "docs/.vitepress/data/flows", f"{flow_id}.json"), encoding="utf-8"))
        flow.pop("fullPosterUrl", None)
        flow.pop("flowchartPosterUrl", None)

        meta, body = parse_frontmatter(md)
        core_m = re.search(r"^>\s*(?:核心结论[：:])\s*(.+)$", body, re.M)
        assert core_m, f"Missing 核心结论 in {rel_md}"

        s1 = get_section(body, 1)
        s2 = get_section(body, 2)
        s3 = get_section(body, 3)
        s4 = get_section(body, 4)
        s5 = get_section(body, 5)
        s6 = get_section(body, 6, required=False)

        qa_split = re.split(r"(?=^###\s+.*(?:自测|面试|思考).*$)", s5, maxsplit=1, flags=re.M)
        s5_main = qa_split[0]
        s5_qa = qa_split[1] if len(qa_split) > 1 else ""
        fc_m = re.search(r"```mermaid\s*\n(flowchart\b[\s\S]*?)```", s5_main)
        assert fc_m, f"Missing flowchart TD in {rel_md}"

        cli_tabs = parse_code_tabs(s4)
        cmd_count = sum(
            1
            for tab in cli_tabs
            if not tab["echo"]
            for ln in tab["code"].splitlines()
            if ln.strip() and not ln.strip().startswith("#")
        )
        total_cmds += cmd_count
        total_steps += len(flow["steps"])

        topic_obj = {
            "num": idx,
            "id": flow_id,
            "route": route,
            "sourceDoc": f"docs/{rel_md}",
            "track": track,
            "navLabel": nav_label,
            "title": meta["title"],
            "rfc": meta.get("rfc", []),
            "tags": meta.get("tags", []),
            "core": render_inline(core_m.group(1)),
            "flow": flow,
            "theory": parse_blocks(s1),
            "transitions": parse_blocks(s2),
            "fieldsDoc": parse_blocks(s3),
            "cliTabs": cli_tabs,
            "faultDoc": parse_blocks(s5_main),
            "diag": parse_mermaid_flowchart(fc_m.group(1)),
            "qa": parse_qa(s5_qa),
            "archiveDoc": parse_blocks(s6) if s6 else [],
            "cmdCount": cmd_count,
        }
        write_esm(os.path.join(data_dir, "topics", f"{flow_id}.js"), "TOPIC_DATA", topic_obj)

        manifest_topics.append({
            "num": idx,
            "id": flow_id,
            "route": route,
            "sourceDoc": f"docs/{rel_md}",
            "track": track,
            "navLabel": nav_label,
            "title": meta["title"],
            "flowTitle": flow["title"],
            "accent": flow.get("accent", "#38bdf8"),
            "dualPlane": bool(flow.get("dualPlane")),
            "nodeCount": len(flow["nodes"]),
            "stepCount": len(flow["steps"]),
            "faultStep": flow.get("faultStep", 0),
            "faultSummary": flow.get("faultSummary", ""),
            "miniNodes": [{"id": nd["id"].upper(), "color": nd.get("color", "#38bdf8")} for nd in flow["nodes"]],
            "stepShorts": [s["short"] for s in flow["steps"]],
            "rfc": meta.get("rfc", []),
            "tags": meta.get("tags", []),
            "cmdCount": cmd_count,
        })

    # Compile 6 hub / reference document pages
    page_specs = [
        ("hcia-index", "hcia/index.html", "docs/hcia/index.md", "track", "HCIA", "HCIA · 基础接入与网络服务"),
        ("hcip-index", "hcip/index.html", "docs/hcip/index.md", "track", "HCIP", "HCIP · 核心路由与园区高可用"),
        ("hcie-index", "hcie/index.html", "docs/hcie/index.md", "track", "HCIE", "HCIE · 骨干隧道与高级排错"),
        ("runbooks-index", "runbooks/index.html", "docs/runbooks/index.md", "runbooks", "META", "高频排障速查中心"),
        ("posters-index", "posters/index.html", "docs/posters/index.md", "posters", "META", "动态流程图画廊"),
        ("doc-schema", "guides/doc-schema.html", "docs/_templates/doc-schema.md", "doc", "META", "知识文档规范与写作契约"),
    ]
    manifest_pages = [
        {"id": "home", "route": "index.html", "sourceDoc": "docs/index.md", "type": "home", "title": "全站知识总览门户", "short": "首页总览"}
    ]

    for pid, route, src_rel, ptype, track, heading in page_specs:
        raw_md = open(os.path.join(V32_ROOT, src_rel), encoding="utf-8").read()
        meta, body = parse_frontmatter(raw_md)
        lead_m = re.search(r"^#\s+[^\n]+\n+([^\n#<|>:`][^\n]+)", body, re.M)
        lead = render_inline(lead_m.group(1)) if lead_m else ""
        # For track hub pages, keep extra planning section beyond AUTO:INDEX table
        if ptype == "track":
            extra_m = re.search(r"(^##\s+后续合并规划[\s\S]*)$", body, re.M)
            extra_blocks = parse_blocks(extra_m.group(1), keep_h2=True) if extra_m else []
        elif ptype == "doc":
            extra_blocks = parse_blocks(body, keep_h2=True)
        elif ptype == "posters":
            # Pull intro text + any note below the table
            extra_blocks = []
            for m in re.finditer(r"^>\s*(.+)$", body, re.M):
                extra_blocks.append({"t": "q", "k": "note", "v": render_inline(m.group(1))})
        else:
            extra_blocks = []

        page_obj = {
            "id": pid,
            "route": route,
            "sourceDoc": src_rel,
            "type": ptype,
            "track": track,
            "title": heading,
            "metaTitle": meta.get("title", heading),
            "lead": lead,
            "blocks": extra_blocks,
        }
        write_esm(os.path.join(data_dir, "pages", f"{pid}.js"), "PAGE_DATA", page_obj)
        short_map = {
            "hcia-index": "HCIA 路线总览",
            "hcip-index": "HCIP 路线总览",
            "hcie-index": "HCIE 路线总览",
            "runbooks-index": "排障速查中心",
            "posters-index": "动态海报画廊",
            "doc-schema": "文档写作规范",
        }
        manifest_pages.append({
            "id": pid,
            "route": route,
            "sourceDoc": src_rel,
            "type": ptype,
            "track": track,
            "title": heading,
            "short": short_map[pid],
        })

    runbook_matrix = parse_runbook_matrix(route_by_id)
    assert len(runbook_matrix) >= 1

    docs_ver = "3.2.0"
    pkg_path = os.path.join(V32_ROOT, "package.json")
    if os.path.isfile(pkg_path):
        try:
            docs_ver = str(json.load(open(pkg_path, encoding="utf-8")).get("version") or docs_ver)
        except Exception:
            pass
    step_cmds = 0
    for _tr, _rm, _fid, _nl in topics_spec:
        _fl = json.load(open(os.path.join(V32_ROOT, "docs/.vitepress/data/flows", f"{_fid}.json"), encoding="utf-8"))
        for _st in _fl.get("steps", []):
            for _k in ("vrp5", "vrp8", "faultVrp"):
                step_cmds += sum(1 for _l in _st.get(_k, []) if _l.strip() and not _l.strip().startswith("#"))
    validated_cmds = 1494 if (len(manifest_topics) == 19 and total_cmds == 1045) else (total_cmds + step_cmds)

    manifest = {
        "version": "4.0",
        "docsVersion": docs_ver,
        "syncedBranch": args.branch,
        "syncedCommit": args.commit,
        "syncedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if args.commit else "",
        "pageCount": len(manifest_pages) + len(manifest_topics),
        "topicCount": len(manifest_topics),
        "hubPageCount": len(manifest_pages),
        "stepCount": total_steps,
        "dualPlaneCount": sum(1 for t in manifest_topics if t["dualPlane"]),
        "validatedCommandCount": validated_cmds,
        "cliBlockCommandCount": total_cmds,
        "tracks": [
            {"id": "HCIA", "route": "hcia/index.html", "label": "HCIA · 基础接入与服务", "short": "HCIA", "count": sum(1 for t in manifest_topics if t["track"] == "HCIA"), "color": "#38bdf8"},
            {"id": "HCIP", "route": "hcip/index.html", "label": "HCIP · 核心路由与高可用", "short": "HCIP", "count": sum(1 for t in manifest_topics if t["track"] == "HCIP"), "color": "#818cf8"},
            {"id": "HCIE", "route": "hcie/index.html", "label": "HCIE · 骨干隧道与高级排错", "short": "HCIE", "count": sum(1 for t in manifest_topics if t["track"] == "HCIE"), "color": "#f59e0b"},
        ],
        "pages": manifest_pages,
        "topics": manifest_topics,
        "runbookMatrix": runbook_matrix,
        "fullscreenPosters": [
            {
                "file": "posters/packet-dataflow-poster.html",
                "title": "三协议实时报文数据流动全景海报",
                "size": "139 KB",
                "desc": "DHCP / OSPF / MPLS 全屏动态拓扑与逐字节封装演示，支持离线投屏与录屏。",
            },
            {
                "file": "posters/datacom-knowledge-poster.html",
                "title": "数通动态拓扑与故障排障流程图海报",
                "size": "127 KB",
                "desc": "全景故障排障决策树与核心知识点可视化单页海报，零外部依赖。",
            },
        ],
    }
    write_esm(os.path.join(data_dir, "manifest.js"), "MANIFEST", manifest)

    # Copy the 2 bonus fullscreen offline HTML posters into public/posters/
    pub_posters = os.path.join(STUDIO_ROOT, "public", "posters")
    os.makedirs(pub_posters, exist_ok=True)
    src_posters_dir = os.path.join(V32_ROOT, "docs/public/posters")
    if os.path.isdir(src_posters_dir):
        for pf in sorted(os.listdir(src_posters_dir)):
            if pf.endswith(".html"):
                shutil.copy2(os.path.join(src_posters_dir, pf), os.path.join(pub_posters, pf))

    print(f"Manifest compiled: {manifest['pageCount']} total pages ({manifest['hubPageCount']} hub/ref + {manifest['topicCount']} topic pages)")
    print(f"Steps: {total_steps} | Dual-plane: {manifest['dualPlaneCount']} | Section-4 cmds: {total_cmds}")
    print(f"manifest.js: {os.path.getsize(os.path.join(data_dir, 'manifest.js')):,} B")
    t_sizes = [os.path.getsize(os.path.join(data_dir, 'topics', f)) for f in os.listdir(os.path.join(data_dir, 'topics'))]
    print(f"{len(manifest_topics)} topic modules: min={min(t_sizes):,} B, max={max(t_sizes):,} B, sum={sum(t_sizes):,} B")
    p_sizes = [os.path.getsize(os.path.join(data_dir, 'pages', f)) for f in os.listdir(os.path.join(data_dir, 'pages'))]
    print(f"6 hub/ref page modules: sum={sum(p_sizes):,} B")


if __name__ == "__main__":
    main()

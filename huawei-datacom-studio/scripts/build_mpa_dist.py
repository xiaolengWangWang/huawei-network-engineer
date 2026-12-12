#!/usr/bin/env python3
"""Portable builder: emit vite.config.js, per-document Vite MPA HTML entries,
standalone double-clickable offline HTML files under offline-pages/, and optional
single-file hash-routed HTML / ZIP archive."""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
import zipfile
from pathlib import Path

JS_ORDER = [
    "src/lib/storage.js",
    "src/lib/dom.js",
    "src/lib/plainGuides.js",
    "src/lib/plainTopicDetails.js",
    "src/lib/plainCourseGuides.js",
    "src/lib/plainCourseLessons.js",
    "src/components/plainAnalogyAnim.js",
    "src/components/flowDiagram.js",
    "src/components/packetInspector.js",
    "src/components/theoryPanel.js",
    "src/components/shell.js",
    "src/components/courseCenter.js",
    "src/components/hubViews.js",
    "src/app/controller.js",
]

EXPORT_DECL_RE = re.compile(
    r"^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)",
    re.MULTILINE,
)
CLOSING_SCRIPT_RE = re.compile(r"</script", re.IGNORECASE)
COURSE_DATA_RE = re.compile(
    r'<script\s+id="course-data"\s+type="application/json">(.*?)</script>',
    re.DOTALL | re.IGNORECASE,
)


def extract_course_data(studio: Path) -> dict:
    pub_courses = studio / "public" / "courses.html"
    fallback_js = studio / "src" / "data" / "courses.js"
    if pub_courses.is_file():
        raw_html = pub_courses.read_text(encoding="utf-8")
        m = COURSE_DATA_RE.search(raw_html)
        if m:
            parsed = json.loads(m.group(1))
            if isinstance(parsed, dict) and isinstance(parsed.get("courses"), list):
                return parsed
    if fallback_js.is_file():
        try:
            return load_export_json(fallback_js, "COURSE_DATA")
        except Exception:
            pass
    return {"courses": [], "faults": []}


def build_course_backlinks(course_data: dict) -> dict:
    backlinks: dict[str, list[dict]] = {}
    for c in course_data.get("courses", []):
        ref = {"id": c["id"], "title": c["title"], "level": c["level"]}
        for t in c.get("topics", []):
            route = t.get("route")
            if not route:
                continue
            arr = backlinks.setdefault(route, [])
            if not any(x["id"] == ref["id"] for x in arr):
                arr.append(ref)
    return backlinks


def build_courses_redirect_html() -> str:
    return (
        '<!doctype html>\n'
        '<html lang="zh-CN">\n'
        '<head>\n'
        '  <meta charset="utf-8">\n'
        '  <meta name="viewport" content="width=device-width,initial-scale=1">\n'
        '  <title>正在跳转到课程中心 · 华为数通一站式学习中心</title>\n'
        '  <script>location.replace("index.html" + (location.hash || "#catalog"));</script>\n'
        '  <style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#070c17;color:#e6edf7;font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}a{color:#38bdf8;text-decoration:none}a:hover{text-decoration:underline}</style>\n'
        '</head>\n'
        '<body>\n'
        '  <p>课程中心已与首页知识总览合并，正在跳转… <a href="index.html#catalog">立即打开首页课程中心 →</a></p>\n'
        '</body>\n'
        '</html>\n'
    )


def escape_inline_script(code: str) -> str:
    return CLOSING_SCRIPT_RE.sub(r"<\\/script", code)


def strip_esm(code: str) -> str:
    lines = code.splitlines(keepends=True)
    out: list[str] = []
    in_import = False
    for ln in lines:
        if not in_import and re.match(r"^\s*import\b", ln):
            in_import = not bool(re.search(r"['\"][^'\"]+['\"]\s*;?\s*$", ln))
            continue
        if in_import:
            if re.search(r"['\"][^'\"]+['\"]\s*;?\s*$", ln):
                in_import = False
            continue
        out.append(ln)
    return EXPORT_DECL_RE.sub("", "".join(out))


def load_export_json(path: Path, const_name: str) -> dict:
    raw = path.read_text(encoding="utf-8").strip()
    prefix = f"export const {const_name} ="
    if not raw.startswith(prefix):
        raise ValueError(f"{path} does not start with {prefix!r}")
    payload = raw[len(prefix) :].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def render_shell_html(page_title: str, head_style: str, body_script: str, topic_count: int, page_count: int, docs_ver_short: str) -> str:
    t_esc = html.escape(page_title, quote=True)
    return f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark" data-theme-tone="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{t_esc}</title>
  <script>(function(){{try{{var t=localStorage.getItem("huawei_datacom_studio_theme_v1");var d={{dark:"dark",nord:"dark",graphite:"dark",forest:"dark",light:"light",soft:"light",sage:"light",mist:"light"}};if(t&&d[t]){{document.documentElement.setAttribute("data-theme",t);document.documentElement.setAttribute("data-theme-tone",d[t]);}}}}catch(e){{}}}})();</script>
  {head_style}
</head>
<body>
  <div id="app" class="app-shell">
    <div id="sidebar-backdrop" class="sidebar-backdrop" aria-hidden="true"></div>

    <aside id="sidebar" class="sidebar" aria-label="知识点导航">
      <div class="brand-bar">
        <button id="btn-home-brand" type="button" class="brand-btn" title="返回全站 {page_count} 文档总览门户">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="22" height="22" fill="none">
              <rect x="2" y="2" width="24" height="24" rx="7" stroke="currentColor" stroke-width="2" opacity="0.35"/>
              <circle cx="8.5" cy="9.5" r="2.6" fill="var(--accent, #38bdf8)"/>
              <circle cx="19.5" cy="9.5" r="2.6" fill="var(--proto, #a78bfa)"/>
              <circle cx="14" cy="19" r="2.8" fill="var(--ok, #34d399)"/>
              <path d="M11 9.5h6M9.8 11.7l3 5.2M18.2 11.7l-3 5.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </span>
          <span class="brand-copy">
            <span class="brand-title">华为数通实验室</span>
            <span class="brand-sub">HCIA · HCIP · HCIE · v{html.escape(docs_ver_short)}</span>
          </span>
        </button>
        <button id="btn-close-sidebar" type="button" class="icon-btn mobile-only" aria-label="关闭目录">✕</button>
      </div>

      <div class="sidebar-tools">
        <label class="search-box" for="topic-search">
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="9" cy="9" r="6"/>
            <path d="M13.6 13.6L17.5 17.5" stroke-linecap="round"/>
          </svg>
          <input id="topic-search" type="search" placeholder="搜索 {page_count} 页文档、RFC 或故障..." autocomplete="off" />
          <button id="btn-clear-search" type="button" class="clear-btn hidden" aria-label="清空搜索">✕</button>
        </label>

        <div id="track-pills" class="track-pills" role="tablist" aria-label="认证级别筛选">
          <button type="button" class="pill active" data-track="ALL">全部 {topic_count}</button>
          <button type="button" class="pill" data-track="HCIA">HCIA</button>
          <button type="button" class="pill" data-track="HCIP">HCIP</button>
          <button type="button" class="pill" data-track="HCIE">HCIE</button>
        </div>
      </div>

      <nav id="topic-nav" class="topic-nav"></nav>

      <div class="sidebar-footer">
        <div class="progress-head">
          <span>掌握进度</span>
          <strong id="progress-label">0 / {topic_count}</strong>
        </div>
        <div class="progress-track" aria-hidden="true">
          <div id="progress-fill" class="progress-fill" style="width:0%"></div>
        </div>
        <div class="sidebar-footer-row">
          <button id="btn-open-backup" type="button" class="footer-mini-btn">备份 / 导入进度 (JSON)</button>
        </div>
      </div>
    </aside>

    <div class="main-wrap">
      <header class="topbar">
        <div class="topbar-left">
          <button id="btn-open-sidebar" type="button" class="icon-btn mobile-only" aria-label="打开知识点目录">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
              <path d="M3 5.5h14M3 10h14M3 14.5h14"/>
            </svg>
          </button>
          <button id="btn-view-overview" type="button" class="top-chip" title="全站 {page_count} 文档总览与故障速查矩阵">
            <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
              <rect x="2" y="2" width="5.5" height="5.5" rx="1.2"/>
              <rect x="10.5" y="2" width="5.5" height="5.5" rx="1.2"/>
              <rect x="2" y="10.5" width="5.5" height="5.5" rx="1.2"/>
              <rect x="10.5" y="10.5" width="5.5" height="5.5" rx="1.2"/>
            </svg>
            <span>知识总览</span>
          </button>
          <div id="topbar-crumb" class="topbar-crumb"></div>
        </div>

        <div class="topbar-right">
          <span id="route-chip" class="route-chip desktop-only"></span>
          <button id="btn-open-sync" type="button" class="top-chip sync-trigger" title="从 GitHub 拉取最新内容并重新生成页面">
            <svg class="sync-ico" viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15.2 9a6.2 6.2 0 1 1-1.5-4.05"/>
              <path d="M15.4 2.8v2.9h-2.9"/>
            </svg>
            <span class="sync-btn-label">更新内容</span>
          </button>
          <button id="btn-open-palette" type="button" class="pal-trigger" title="快速跳转任意 {page_count} 页或故障拦截点 (Ctrl+K)">
            <span>快速跳转</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div id="theme-picker" class="theme-picker">
            <button id="btn-theme" type="button" class="icon-btn theme-toggle-btn" data-theme-mode="dark" aria-haspopup="menu" aria-expanded="false" aria-controls="theme-menu" aria-label="当前：深色主题（点击选择主题，Shift+点击快速切换）" title="当前：深色主题（点击选择主题，Shift+点击快速切换）">
              <span class="theme-trigger-swatch" aria-hidden="true"></span>
              <span id="theme-btn-label" class="theme-btn-label">深色</span>
              <svg class="theme-btn-caret" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2.6 4.5 6 7.8l3.4-3.3"/>
              </svg>
            </button>
            <div id="theme-menu" class="theme-menu hidden" role="menu" aria-label="选择界面主题"></div>
          </div>
        </div>
      </header>

      <main id="main-content" class="main-content" tabindex="-1"></main>
    </div>
  </div>

  <div id="modal-host"></div>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  {body_script}
</body>
</html>
"""


def build_fallback_script(offline_prefix: str, route: str) -> str:
    return (
        "<script>\n"
        "  (function () {\n"
        f'    var __HDS_OFFLINE_PREFIX__="{offline_prefix}";\n'
        f'    var target = __HDS_OFFLINE_PREFIX__ + "{route}" + (location.search || "") + (location.hash || "");\n'
        "    function showHint(title, desc) {\n"
        '      var m = document.getElementById("main-content");\n'
        "      if (!m || m.children.length > 0) return;\n"
        "      m.innerHTML =\n"
        '        \'<div class="ov-hero" style="max-width:700px;margin:36px auto">\' +\n'
        "        '<h1>' + title + '</h1>' +\n"
        "        '<p>' + desc + '</p>' +\n"
        '        \'<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px">\' +\n'
        '        \'<a class="ctrl-btn primary" style="display:inline-flex;align-items:center;height:36px;padding:0 16px;text-decoration:none" href="\' + target + \'">打开免服务离线独立版 →</a>\' +\n'
        "        '</div>' +\n"
        '        \'<pre class="cli-pre" style="margin-top:14px;padding:12px 14px;border-radius:10px"># 方式 1：直接双击 offline-pages/index.html（免服务离线）\\n# 方式 2：在项目根目录运行内置脚本\\npython3 serve.py\\n# 方式 3：使用 Vite 启动\\nnpm install &amp;&amp; npm run preview</pre>\' +\n'
        "        '</div>';\n"
        "    }\n"
        '    if (location.protocol === "file:") {\n'
        '      var s = document.createElement("script");\n'
        '      s.src = __HDS_OFFLINE_PREFIX__ + "_probe.js";\n'
        "      s.onload = function () { location.replace(target); };\n"
        "      s.onerror = function () {\n"
        "        showHint(\n"
        '          "请打开 offline-pages 离线版或启动本地服务",\n'
        '          "当前通过本地文件直接打开了 ES 模块版页面，浏览器安全策略会阻止模块脚本加载。请先完整解压压缩包，再双击 <code>offline-pages/index.html</code>，或在项目根目录运行 <code>python3 serve.py</code>。"\n'
        "        );\n"
        "      };\n"
        "      document.body.appendChild(s);\n"
        "      setTimeout(function () {\n"
        "        showHint(\n"
        '          "正在打开免服务离线独立版…",\n'
        '          "如浏览器未自动跳转，请点击下方按钮打开对应离线页面，或完整解压后运行 <code>python3 serve.py</code>。"\n'
        "        );\n"
        "      }, 400);\n"
        "    } else {\n"
        "      setTimeout(function () {\n"
        "        showHint(\n"
        '          "页面脚本未能加载",\n'
        '          "检测到浏览器未执行 ES 模块脚本（常见于 Windows 下 <code>python -m http.server</code> 将 <code>.js</code> 返回为 <code>text/plain</code>）。请改用项目根目录的 <code>python3 serve.py</code>、<code>npm run preview</code>，或直接双击 <code>offline-pages/index.html</code>。"\n'
        "        );\n"
        "      }, 2500);\n"
        "    }\n"
        "  })();\n"
        "  </script>"
    )


def main() -> None:
    default_studio = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Build Vite MPA entries and offline standalone pages.")
    parser.add_argument("--studio-root", default=str(default_studio), help="Path to huawei-datacom-studio root")
    parser.add_argument("--single-file", default="", help="Optional output path for bundled single-file HTML")
    parser.add_argument("--zip", dest="zip_out", default="", help="Optional output path for project ZIP archive")
    args = parser.parse_args()

    studio = Path(args.studio_root).resolve()
    offline = studio / "offline-pages"
    offline_tmp = studio / ".offline-pages-staging"

    manifest_raw = (studio / "src" / "data" / "manifest.js").read_text(encoding="utf-8")
    manifest = load_export_json(studio / "src" / "data" / "manifest.js", "MANIFEST")
    course_data = extract_course_data(studio)
    course_json = json.dumps(course_data, ensure_ascii=False, separators=(",", ":"))
    backlinks_json = json.dumps(build_course_backlinks(course_data), ensure_ascii=False, separators=(",", ":"))
    (studio / "src" / "data" / "courses.js").write_text(
        f"export const COURSE_DATA = {course_json};\n", encoding="utf-8"
    )
    (studio / "src" / "data" / "courseBacklinks.js").write_text(
        f"export const COURSE_BACKLINKS = {backlinks_json};\n", encoding="utf-8"
    )
    courses_redirect_html = build_courses_redirect_html()
    css_raw = (
        (studio / "src" / "styles" / "main.css").read_text(encoding="utf-8")
        + "\n"
        + (studio / "src" / "styles" / "plainGuides.css").read_text(encoding="utf-8")
    )
    css_safe = re.sub(r"</style", r"<\\/style", css_raw, flags=re.IGNORECASE)

    topic_count = len(manifest["topics"])
    page_count = len(manifest["pages"]) + topic_count
    docs_ver = str(manifest.get("docsVersion", "3.2.0"))
    ver_parts = docs_ver.split(".")
    docs_ver_short = ".".join(ver_parts[:2]) if len(ver_parts) >= 2 else docs_ver

    runtime_bundle = "\n\n".join(
        f"// === {rel} ===\n{strip_esm((studio / rel).read_text(encoding='utf-8'))}"
        for rel in JS_ORDER
    )
    manifest_js = strip_esm(manifest_raw).strip()

    entries: list[dict] = []
    for p in manifest["pages"]:
        safe_key = re.sub(r"[^a-zA-Z0-9_]", "_", p["id"])
        entries.append(
            {
                "key": safe_key,
                "id": p["id"],
                "route": p["route"],
                "type": p["type"],
                "title": (
                    f"{p['title']} · 华为数通交互式协议实验室"
                    if p["type"] != "home"
                    else f"华为数通一站式学习中心 · {len(course_data.get('courses', []))} 门主课 × {page_count} 页协议实验室"
                ),
                "data_rel": None if p["type"] == "home" else f"src/data/pages/{p['id']}.js",
                "export_name": None if p["type"] == "home" else "PAGE_DATA",
            }
        )

    for t in manifest["topics"]:
        safe_key = "topic_" + re.sub(r"[^a-zA-Z0-9_]", "_", t["id"])
        entries.append(
            {
                "key": safe_key,
                "id": t["id"],
                "route": t["route"],
                "type": "topic",
                "title": f"{t['navLabel']} · {t['track']} · 华为数通实验室",
                "data_rel": f"src/data/topics/{t['id']}.js",
                "export_name": "TOPIC_DATA",
            }
        )

    assert len(entries) >= 7, f"Expected at least 7 entries, got {len(entries)}"

    for folder in ("hcia", "hcip", "hcie", "runbooks", "posters", "guides"):
        target = studio / folder
        if target.exists():
            shutil.rmtree(target)
    if offline_tmp.exists():
        shutil.rmtree(offline_tmp)
    offline_tmp.mkdir(parents=True, exist_ok=True)

    rollup_lines = "\n".join(
        f'        {e["key"]}: resolve(__dirname, "{e["route"]}"),'
        for e in entries
    )
    redirect_js_lit = json.dumps(courses_redirect_html, ensure_ascii=False)
    vite_cfg = """import { defineConfig } from "vite";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";

const COURSES_REDIRECT_HTML = __REDIRECT_HTML__;

function adjustFileFallbackForDist() {
  return {
    name: "adjust-file-fallback-for-dist",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      return html
        .replace('__HDS_OFFLINE_PREFIX__="../offline-pages/"', '__HDS_OFFLINE_PREFIX__="../../offline-pages/"')
        .replace('__HDS_OFFLINE_PREFIX__="./offline-pages/"', '__HDS_OFFLINE_PREFIX__="../offline-pages/"');
    },
    closeBundle() {
      writeFileSync(resolve(__dirname, "dist/courses.html"), COURSES_REDIRECT_HTML, "utf-8");
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [adjustFileFallbackForDist()],
  build: {
    rollupOptions: {
      input: {
__INPUTS__
      },
    },
  },
});
""".replace("__INPUTS__", rollup_lines).replace("__REDIRECT_HTML__", redirect_js_lit)
    (studio / "vite.config.js").write_text(vite_cfg, encoding="utf-8")

    topics_by_route: dict[str, dict] = {}
    pages_by_route: dict[str, dict] = {}
    offline_sizes: list[int] = []

    for e in entries:
        route = e["route"]
        depth = route.count("/")
        base_path = "./" if depth == 0 else "../" * depth
        data_rel = e["data_rel"]
        exp_name = e["export_name"]

        imports = [
            f'import {{ MANIFEST }} from "{base_path}src/data/manifest.js";',
            f'import {{ mountStudioApp }} from "{base_path}src/app/controller.js";',
        ]
        page_arg = "null"
        topic_arg = "null"
        course_arg = "COURSE_DATA" if e["type"] == "home" else "null"
        imports.insert(1, f'import {{ COURSE_BACKLINKS }} from "{base_path}src/data/courseBacklinks.js";')
        if e["type"] == "home":
            imports.insert(1, f'import {{ COURSE_DATA }} from "{base_path}src/data/courses.js";')
        if data_rel:
            imports.insert(1, f'import {{ {exp_name} }} from "{base_path}{data_rel}";')
            if e["type"] == "topic":
                topic_arg = "TOPIC_DATA"
            else:
                page_arg = "PAGE_DATA"

        vite_script = (
            '<script type="module">\n    '
            + "\n    ".join(imports)
            + "\n    mountStudioApp({\n"
            '      mode: "mpa",\n'
            f'      basePath: "{base_path}",\n'
            f'      route: "{route}",\n'
            f'      pageType: "{e["type"]}",\n'
            "      manifest: MANIFEST,\n"
            f"      page: {page_arg},\n"
            f"      topic: {topic_arg},\n"
            f"      courseData: {course_arg},\n"
            "      courseBacklinks: COURSE_BACKLINKS,\n"
            "    });\n  </script>\n  "
            + build_fallback_script(f"{base_path}offline-pages/", route)
        )
        vite_html = render_shell_html(
            e["title"],
            f'<link rel="stylesheet" href="{base_path}src/styles/main.css" />\n  <link rel="stylesheet" href="{base_path}src/styles/plainGuides.css" />',
            vite_script,
            topic_count,
            page_count,
            docs_ver_short,
        )
        vp = studio / route
        vp.parent.mkdir(parents=True, exist_ok=True)
        vp.write_text(vite_html, encoding="utf-8")

        data_inline = ""
        if data_rel:
            raw_mod = (studio / data_rel).read_text(encoding="utf-8")
            data_inline = strip_esm(raw_mod).strip()
            if args.single_file:
                parsed = load_export_json(studio / data_rel, exp_name)
                if e["type"] == "topic":
                    topics_by_route[route] = parsed
                else:
                    pages_by_route[route] = parsed

        course_inline = f"const COURSE_DATA = {course_json};\n" if e["type"] == "home" else ""
        backlinks_inline = f"const COURSE_BACKLINKS = {backlinks_json};"
        offline_iife = (
            "(function () {\n'use strict';\n"
            + manifest_js
            + "\n"
            + course_inline
            + backlinks_inline
            + "\n"
            + data_inline
            + "\n"
            + runtime_bundle
            + "\nmountStudioApp({\n"
            '  mode: "mpa",\n'
            f'  basePath: "{base_path}",\n'
            f'  route: "{route}",\n'
            f'  pageType: "{e["type"]}",\n'
            "  manifest: MANIFEST,\n"
            f"  page: {page_arg},\n"
            f"  topic: {topic_arg},\n"
            f"  courseData: {course_arg},\n"
            "  courseBacklinks: COURSE_BACKLINKS,\n"
            "});\n})();"
        )
        off_html = render_shell_html(
            e["title"],
            f"<style>\n{css_safe}\n  </style>",
            f"<script>\n{escape_inline_script(offline_iife)}\n  </script>",
            topic_count,
            page_count,
            docs_ver_short,
        )
        op = offline_tmp / route
        op.parent.mkdir(parents=True, exist_ok=True)
        op.write_text(off_html, encoding="utf-8")
        offline_sizes.append(op.stat().st_size)

    (offline_tmp / "_probe.js").write_text("window.__HDS_OFFLINE_OK__ = true;\n", encoding="utf-8")

    (offline_tmp / "courses.html").write_text(courses_redirect_html, encoding="utf-8")
    pub_posters = studio / "public" / "posters"
    if pub_posters.exists():
        off_posters = offline_tmp / "posters"
        off_posters.mkdir(parents=True, exist_ok=True)
        for pf in sorted(pub_posters.glob("*.html")):
            shutil.copy2(pf, off_posters / pf.name)

    if offline.exists():
        shutil.rmtree(offline)
    offline_tmp.rename(offline)

    print(f"Vite MPA HTML entries : {len(entries)}")
    print(f"Course Center data    : {len(course_data.get('courses', []))} courses, {len(course_data.get('faults', []))} faults")
    print(f"Offline HTML pages    : {len(offline_sizes)} (min {min(offline_sizes):,} B, max {max(offline_sizes):,} B)")

    if args.single_file:
        out_html = Path(args.single_file).resolve()
        topics_json = json.dumps(topics_by_route, ensure_ascii=False, separators=(",", ":"))
        pages_json = json.dumps(pages_by_route, ensure_ascii=False, separators=(",", ":"))
        default_route = "index.html"
        single_iife = (
            "(function () {\n'use strict';\n"
            + manifest_js
            + "\nconst COURSE_DATA = "
            + course_json
            + ";\nconst COURSE_BACKLINKS = "
            + backlinks_json
            + ";\nconst TOPICS_BY_ROUTE = "
            + topics_json
            + ";\nconst PAGES_BY_ROUTE = "
            + pages_json
            + ";\n"
            + runtime_bundle
            + "\nmountStudioApp({\n"
            '  mode: "single",\n'
            '  basePath: "",\n'
            f'  defaultRoute: "{default_route}",\n'
            "  defaultStep: 1,\n"
            "  manifest: MANIFEST,\n"
            "  courseData: COURSE_DATA,\n"
            "  courseBacklinks: COURSE_BACKLINKS,\n"
            "  topicsByRoute: TOPICS_BY_ROUTE,\n"
            "  pagesByRoute: PAGES_BY_ROUTE,\n"
            "});\n})();"
        )
        single_html = render_shell_html(
            f"华为数通一站式学习中心 · {len(course_data.get('courses', []))} 门主课 × {page_count} 页协议实验室",
            f"<style>\n{css_safe}\n  </style>",
            f"<script>\n{escape_inline_script(single_iife)}\n  </script>",
            topic_count,
            page_count,
            docs_ver_short,
        )
        out_html.parent.mkdir(parents=True, exist_ok=True)
        out_html.write_text(single_html, encoding="utf-8")
        print(f"Single preview HTML   : {out_html.stat().st_size:,} B")

    if args.zip_out:
        out_zip = Path(args.zip_out).resolve()
        out_zip.parent.mkdir(parents=True, exist_ok=True)
        if out_zip.exists():
            out_zip.unlink()
        skip_dirs = {"node_modules", ".upstream-repo", ".offline-pages-staging", "__pycache__", ".git"}
        skip_files = {".last-synced-commit", ".DS_Store"}
        file_count = 0
        with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for root, dirs, files in os.walk(studio):
                dirs[:] = sorted(d for d in dirs if d not in skip_dirs)
                files[:] = sorted(f for f in files if f not in skip_files)
                for fn in files:
                    full = Path(root) / fn
                    arc = Path("huawei-datacom-studio") / full.relative_to(studio)
                    zf.write(full, arc.as_posix())
                    file_count += 1
        print(f"Project ZIP archive   : {out_zip.stat().st_size:,} B ({file_count} files)")


if __name__ == "__main__":
    main()

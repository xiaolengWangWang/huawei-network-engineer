#!/usr/bin/env python3
"""Zero-dependency local HTTP preview server with explicit UTF-8 JS/CSS MIME types
and a localhost-only /__api/sync endpoint that triggers scripts/sync-and-build.sh."""
from __future__ import annotations
import datetime
from typing import Optional
import http.server
import json
import mimetypes
import os
import re
import socketserver
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

mimetypes.add_type("application/javascript; charset=utf-8", ".js")
mimetypes.add_type("application/javascript; charset=utf-8", ".mjs")
mimetypes.add_type("text/css; charset=utf-8", ".css")
mimetypes.add_type("image/svg+xml", ".svg")

ROOT = Path(__file__).resolve().parent
SYNC_SCRIPT = ROOT / "scripts" / "sync-and-build.sh"
STAMP_FILE = ROOT / ".last-synced-commit"
BRANCH_RE = re.compile(r"^[A-Za-z0-9._/-]{1,80}$")
MAX_LOG_LINES = 200


def is_valid_branch(name: str) -> bool:
    if not isinstance(name, str) or not BRANCH_RE.match(name):
        return False
    if name.startswith(("-", "/")) or name.endswith("/"):
        return False
    if ".." in name or "//" in name or "@{" in name:
        return False
    return True


def now_str() -> str:
    return datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def read_stamp() -> str:
    try:
        return STAMP_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def parse_args(argv: list[str]) -> tuple[int, bool, str]:
    port = 8080
    no_browser = False
    default_branch = "main"
    i = 0
    while i < len(argv):
        tok = argv[i]
        if tok == "--no-browser":
            no_browser = True
        elif tok == "--branch" and i + 1 < len(argv):
            cand = argv[i + 1].strip()
            if is_valid_branch(cand):
                default_branch = cand
            i += 1
        elif tok.startswith("--branch="):
            cand = tok.split("=", 1)[1].strip()
            if is_valid_branch(cand):
                default_branch = cand
        elif not tok.startswith("--"):
            try:
                port = int(tok)
            except ValueError:
                pass
        i += 1
    return port, no_browser, default_branch


PORT, NO_BROWSER, DEFAULT_BRANCH = parse_args(sys.argv[1:])
ALLOWED_ORIGINS = {
    f"http://127.0.0.1:{PORT}",
    f"http://localhost:{PORT}",
}

_sync_lock = threading.Lock()
_sync_state = {
    "running": False,
    "status": "idle",
    "branch": DEFAULT_BRANCH,
    "defaultBranch": DEFAULT_BRANCH,
    "force": False,
    "exitCode": None,
    "startedAt": "",
    "finishedAt": "",
    "logs": [],
}


def get_sync_snapshot(extra: Optional[dict] = None) -> dict:
    with _sync_lock:
        snap = {
            "ok": True,
            "running": _sync_state["running"],
            "status": _sync_state["status"],
            "branch": _sync_state["branch"],
            "defaultBranch": _sync_state["defaultBranch"],
            "force": _sync_state["force"],
            "exitCode": _sync_state["exitCode"],
            "startedAt": _sync_state["startedAt"],
            "finishedAt": _sync_state["finishedAt"],
            "lastCommit": read_stamp(),
            "scriptExists": SYNC_SCRIPT.is_file(),
            "logs": list(_sync_state["logs"]),
        }
    if extra:
        snap.update(extra)
    return snap


def _append_log(line: str) -> None:
    with _sync_lock:
        logs = _sync_state["logs"]
        logs.append(line)
        if len(logs) > MAX_LOG_LINES:
            del logs[: len(logs) - MAX_LOG_LINES]


def _run_sync_worker(branch: str, force: bool) -> None:
    env = os.environ.copy()
    env["PATH"] = (
        "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:"
        + env.get("PATH", "")
    )
    env["PYTHONUNBUFFERED"] = "1"
    cmd = ["/bin/bash", str(SYNC_SCRIPT), "--branch", branch]
    if force:
        cmd.append("--force")

    rc = -1
    try:
        proc = subprocess.Popen(
            cmd,
            cwd=str(ROOT),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            env=env,
        )
        assert proc.stdout is not None
        for raw_line in proc.stdout:
            _append_log(raw_line.rstrip("\r\n"))
        rc = proc.wait()
    except Exception as exc:
        _append_log(f"[{now_str()}] 启动同步脚本失败: {exc}")
        rc = -1

    with _sync_lock:
        joined = "\n".join(_sync_state["logs"])
        if rc == 0:
            if "已是最新版本" in joined:
                status = "up_to_date"
            else:
                status = "updated"
        else:
            status = "error"
        _sync_state["running"] = False
        _sync_state["exitCode"] = rc
        _sync_state["finishedAt"] = now_str()
        _sync_state["status"] = status


def start_sync_job(branch: str, force: bool) -> tuple[int, dict]:
    if not is_valid_branch(branch):
        return 400, {"ok": False, "error": "分支名称格式无效，仅允许字母、数字及 . _ / -"}
    if not SYNC_SCRIPT.is_file():
        return 500, {"ok": False, "error": "未找到 scripts/sync-and-build.sh，请确认已完整解压项目。"}

    with _sync_lock:
        if _sync_state["running"]:
            already = True
        else:
            already = False
            _sync_state["running"] = True
            _sync_state["status"] = "running"
            _sync_state["branch"] = branch
            _sync_state["force"] = force
            _sync_state["exitCode"] = None
            _sync_state["startedAt"] = now_str()
            _sync_state["finishedAt"] = ""
            _sync_state["logs"] = [f"[{now_str()}] 收到更新请求：分支 {branch}" + ("（强制重建）" if force else "")]

    if not already:
        t = threading.Thread(target=_run_sync_worker, args=(branch, force), daemon=True)
        t.start()
    return 202 if not already else 200, get_sync_snapshot({"alreadyRunning": already})


def current_web_root() -> Path:
    dist_dir = ROOT / "dist"
    return dist_dir if (dist_dir / "index.html").is_file() else ROOT


class SafeHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".json": "application/json; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        kwargs["directory"] = str(current_web_root())
        super().__init__(*args, **kwargs)

    def _send_json(self, code: int, payload: dict) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def end_headers(self):
        parsed = urllib.parse.urlsplit(self.path)
        if not parsed.path.startswith("/__api/"):
            if re.fullmatch(r"/assets/[\w-]+-[\w-]{8}\.(js|css)", parsed.path) and self.command in ("GET", "HEAD") and Path(self.translate_path(self.path)).is_file():
                self.send_header("Cache-Control", "public, max-age=31536000, immutable")
            elif parsed.path.endswith(".html") or parsed.path == "/" or bool(parsed.query):
                self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/__api/sync/status":
            self._send_json(200, get_sync_snapshot())
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path != "/__api/sync":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        origin = (self.headers.get("Origin") or "").strip()
        if origin and origin not in ALLOWED_ORIGINS:
            self._send_json(403, {"ok": False, "error": "Forbidden origin"})
            return

        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            length = 0
        if length < 0 or length > 4096:
            self._send_json(400, {"ok": False, "error": "Invalid request body size"})
            return

        body = {}
        if length > 0:
            raw = self.rfile.read(length)
            try:
                parsed_body = json.loads(raw.decode("utf-8"))
                if isinstance(parsed_body, dict):
                    body = parsed_body
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json(400, {"ok": False, "error": "Invalid JSON body"})
                return

        branch = str(body.get("branch") or DEFAULT_BRANCH).strip() or DEFAULT_BRANCH
        force = bool(body.get("force", False))
        code, payload = start_sync_job(branch, force)
        self._send_json(code, payload)


class ThreadingHTTPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


def main() -> None:
    with ThreadingHTTPServer(("127.0.0.1", PORT), SafeHandler) as httpd:
        url = f"http://127.0.0.1:{PORT}/index.html"
        print(f"Serving {current_web_root()} at {url} (default branch: {DEFAULT_BRANCH}, Ctrl+C to stop)", flush=True)
        if not NO_BROWSER:
            try:
                webbrowser.open(url)
            except Exception:
                pass
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()

#!/usr/bin/env bash
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "该安装脚本仅适用于 macOS（launchd）。Linux 请改用 cron 定时执行 scripts/sync-and-build.sh。" >&2
  exit 1
fi

STUDIO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENTS_DIR="${HOME}/Library/LaunchAgents"
WEB_LABEL="com.xiaoleng.huawei-datacom-studio.web"
SYNC_LABEL="com.xiaoleng.huawei-datacom-studio.sync"
WEB_PLIST="${AGENTS_DIR}/${WEB_LABEL}.plist"
SYNC_PLIST="${AGENTS_DIR}/${SYNC_LABEL}.plist"
PORT=8080
INTERVAL=86400
BRANCH="main"
REPO_URL="https://github.com/xiaolengWangWang/huawei-network-engineer.git"
UNINSTALL=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) PORT="$2"; shift 2 ;;
    --interval) INTERVAL="$2"; shift 2 ;;
    --branch) BRANCH="$2"; shift 2 ;;
    --repo) REPO_URL="$2"; shift 2 ;;
    --uninstall) UNINSTALL=1; shift ;;
    -h|--help)
      cat <<'USAGE'
用法: ./scripts/install-mac-launchd.sh [选项]
  --port <端口>       本地常驻服务端口（默认 8080）
  --interval <秒>     自动检查 GitHub 仓库更新的间隔秒数（默认 86400，即每 24 小时）
  --branch <分支名>   同步分支（默认 main）
  --repo <地址>       上游仓库 URL 或本地路径
  --uninstall         停止并卸载后台服务与自动同步任务
USAGE
      exit 0
      ;;
    *) echo "未知参数: $1" >&2; exit 1 ;;
  esac
done

UID_NUM="$(id -u)"

unload_agent() {
  local plist="$1"
  local label="$2"
  launchctl bootout "gui/${UID_NUM}/${label}" >/dev/null 2>&1 || true
  launchctl unload "$plist" >/dev/null 2>&1 || true
}

if [[ "$UNINSTALL" -eq 1 ]]; then
  unload_agent "$WEB_PLIST" "$WEB_LABEL"
  unload_agent "$SYNC_PLIST" "$SYNC_LABEL"
  rm -f "$WEB_PLIST" "$SYNC_PLIST"
  echo "已停止并移除 macOS 后台服务与自动同步任务。"
  exit 0
fi

PYTHON_BIN="$(command -v python3)"
mkdir -p "$AGENTS_DIR"

# Stop any ad-hoc manual server already occupying the port
if lsof -tiTCP:"${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
  lsof -tiTCP:"${PORT}" -sTCP:LISTEN | xargs kill >/dev/null 2>&1 || true
  sleep 1
fi

unload_agent "$WEB_PLIST" "$WEB_LABEL"
unload_agent "$SYNC_PLIST" "$SYNC_LABEL"

cat > "$WEB_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${WEB_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${PYTHON_BIN}</string>
    <string>${STUDIO_ROOT}/serve.py</string>
    <string>${PORT}</string>
    <string>--no-browser</string>
    <string>--branch</string>
    <string>${BRANCH}</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${STUDIO_ROOT}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>/tmp/huawei-studio-web.log</string>
  <key>StandardErrorPath</key>
  <string>/tmp/huawei-studio-web.log</string>
</dict>
</plist>
EOF

cat > "$SYNC_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${SYNC_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>${STUDIO_ROOT}/scripts/sync-and-build.sh</string>
    <string>--repo</string>
    <string>${REPO_URL}</string>
    <string>--branch</string>
    <string>${BRANCH}</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${STUDIO_ROOT}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>StartInterval</key>
  <integer>${INTERVAL}</integer>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>StandardOutPath</key>
  <string>/tmp/huawei-studio-sync.log</string>
  <key>StandardErrorPath</key>
  <string>/tmp/huawei-studio-sync.log</string>
</dict>
</plist>
EOF

launchctl bootstrap "gui/${UID_NUM}" "$WEB_PLIST" 2>/dev/null || launchctl load "$WEB_PLIST"
launchctl bootstrap "gui/${UID_NUM}" "$SYNC_PLIST" 2>/dev/null || launchctl load "$SYNC_PLIST"

echo "已安装并启动两项 macOS 后台服务："
echo "  1. 本地站点: http://127.0.0.1:${PORT}/index.html （日志: /tmp/huawei-studio-web.log）"
echo "  2. 自动同步: 每 ${INTERVAL} 秒检查一次上游仓库并按需重建 （日志: /tmp/huawei-studio-sync.log）"
echo "如需卸载，请运行: ./scripts/install-mac-launchd.sh --uninstall"
sleep 1
open "http://127.0.0.1:${PORT}/index.html"

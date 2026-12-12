#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"

STUDIO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_SOURCE="${HDS_REPO_URL:-https://github.com/xiaolengWangWang/huawei-network-engineer.git}"
BRANCH="${HDS_BRANCH:-main}"
UPSTREAM_DIR="${STUDIO_ROOT}/.upstream-repo"
STAMP_FILE="${STUDIO_ROOT}/.last-synced-commit"
LOCK_DIR="/tmp/huawei-datacom-studio-sync.lock"
FORCE=0
SKIP_VITE=0
SINGLE_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo)
      REPO_SOURCE="$2"
      shift 2
      ;;
    --branch)
      BRANCH="$2"
      shift 2
      ;;
    --force)
      FORCE=1
      shift
      ;;
    --no-vite)
      SKIP_VITE=1
      shift
      ;;
    --single-file)
      SINGLE_FILE="$2"
      shift 2
      ;;
    -h|--help)
      cat <<'USAGE'
用法: ./scripts/sync-and-build.sh [选项]
  --repo <URL或本地目录>   上游仓库地址（默认 xiaolengWangWang/huawei-network-engineer）
  --branch <分支名>        指定上游分支（默认 main）
  --force                  即使提交哈希未变化也强制重新编译
  --no-vite                仅重新生成 src/data 与 offline-pages，跳过 npm run build
  --single-file <路径>     额外导出单文件离线 HTML 预览版
USAGE
      exit 0
      ;;
    *)
      echo "[sync] 未知参数: $1" >&2
      exit 1
      ;;
  esac
done

log() {
  printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  LOCK_PID="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
  if [[ -n "$LOCK_PID" ]] && kill -0 "$LOCK_PID" 2>/dev/null; then
    log "已有同步任务正在运行 (PID ${LOCK_PID})，本次跳过。"
    exit 0
  fi
  rm -rf "$LOCK_DIR" 2>/dev/null || true
  if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    log "已有同步任务正在运行，本次跳过。"
    exit 0
  fi
fi
printf '%s\n' "$$" > "$LOCK_DIR/pid" 2>/dev/null || true
trap 'rm -rf "$LOCK_DIR" 2>/dev/null || true' EXIT

resolve_branch() {
  local flows="docs/.vitepress/data/flows"
  local fallback="feat/docs-vitepress-v3"
  if [[ "$BRANCH" == main ]] &&
     ! git -C "$1" cat-file -e "origin/main:$flows" 2>/dev/null &&
     git -C "$1" cat-file -e "origin/$fallback:$flows" 2>/dev/null; then
    log "main 缺少协议数据，本次使用 $fallback" >&2
    echo "$fallback"
  else
    echo "$BRANCH"
  fi
}

WORK_REPO=""
ACTIVE_BRANCH=""
ACTIVE_SHA=""

if [[ -d "$REPO_SOURCE/docs" ]]; then
  WORK_REPO="$(cd "$REPO_SOURCE" && pwd)"
  if git -C "$WORK_REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    ACTIVE_BRANCH="$(git -C "$WORK_REPO" rev-parse --abbrev-ref HEAD 2>/dev/null || echo local)"
    ACTIVE_SHA="$(git -C "$WORK_REPO" rev-parse HEAD 2>/dev/null || echo local)"
  else
    ACTIVE_BRANCH="local"
    ACTIVE_SHA="local-$(date +%s)"
  fi
  log "使用本地文档目录: ${WORK_REPO} (${ACTIVE_BRANCH}@${ACTIVE_SHA:0:7})"
else
  command -v git >/dev/null 2>&1 || { log "错误: 未检测到 git，请先安装 git。"; exit 1; }
  if [[ ! -d "$UPSTREAM_DIR/.git" ]]; then
    if [[ -e "$UPSTREAM_DIR" ]]; then
      log "上游目录已存在且缺少 Git 元数据，已保留目录并停止同步。"
      exit 1
    fi
    log "首次克隆上游仓库: ${REPO_SOURCE}"
    git clone --filter=blob:none "$REPO_SOURCE" "$UPSTREAM_DIR" 2>/dev/null \
      || git clone "$REPO_SOURCE" "$UPSTREAM_DIR"
  else
    log "拉取上游最新提交..."
    git -C "$UPSTREAM_DIR" remote set-url origin "$REPO_SOURCE"
    git -C "$UPSTREAM_DIR" fetch origin --prune --quiet
  fi
  ACTIVE_BRANCH="$(resolve_branch "$UPSTREAM_DIR")"
  ACTIVE_SHA="$(git -C "$UPSTREAM_DIR" rev-parse "origin/${ACTIVE_BRANCH}")"
  WORK_REPO="$UPSTREAM_DIR"
fi

COURSES_BLOB=""
if [[ "$WORK_REPO" == "$UPSTREAM_DIR" && "$BRANCH" == "main" ]]; then
  COURSES_BLOB="$(git -C "$UPSTREAM_DIR" rev-parse "origin/main:huawei-datacom-studio/public/courses.html" 2>/dev/null || true)"
fi
STAMP_KEY="${ACTIVE_BRANCH}:${ACTIVE_SHA}${COURSES_BLOB:+:courses=${COURSES_BLOB}}"
PREV_STAMP=""
if [[ -f "$STAMP_FILE" ]]; then
  PREV_STAMP="$(cat "$STAMP_FILE" 2>/dev/null || true)"
fi

if [[ "$FORCE" -eq 0 && "$PREV_STAMP" == "$STAMP_KEY" &&
      -f "$STUDIO_ROOT/offline-pages/index.html" && -f "$STUDIO_ROOT/dist/index.html" &&
      -z "$SINGLE_FILE" ]]; then
  log "已是最新版本 (${ACTIVE_BRANCH}@${ACTIVE_SHA:0:7})，无需重建。"
  exit 0
fi

if [[ "$WORK_REPO" == "$UPSTREAM_DIR" ]]; then
  log "检出分支 ${ACTIVE_BRANCH} @ ${ACTIVE_SHA:0:7}..."
  if [[ -n "$(git -C "$UPSTREAM_DIR" status --porcelain)" ]] &&
     git -C "$UPSTREAM_DIR" rev-parse --verify HEAD >/dev/null 2>&1; then
    log "上游工作区存在本地修改，暂停检出。"
    exit 1
  fi
  git -C "$UPSTREAM_DIR" checkout --detach "$ACTIVE_SHA" --quiet
fi

if [[ ! -d "$WORK_REPO/docs/.vitepress/data/flows" ]]; then
  log "错误: 分支 ${ACTIVE_BRANCH} (${ACTIVE_SHA:0:7}) 中尚未包含 docs/.vitepress/data/flows。"
  log "请先将 PR #9 合并到 main 分支；如需临时同步特性分支，可执行: ./scripts/sync-and-build.sh --branch feat/docs-vitepress-v3"
  exit 2
fi

UPSTREAM_STUDIO="${WORK_REPO}/huawei-datacom-studio"
if [[ -d "$UPSTREAM_STUDIO/src" && -f "$UPSTREAM_STUDIO/src/components/courseCenter.js" && "$UPSTREAM_STUDIO" != "$STUDIO_ROOT" ]]; then
  log "0/3 同步上游 huawei-datacom-studio 前端源码与脚本..."
  python3 - "$UPSTREAM_STUDIO" "$STUDIO_ROOT" <<'PYEOF'
from __future__ import annotations
import fnmatch, os, shutil, sys, tempfile

src_root, dst_root = sys.argv[1], sys.argv[2]
SKIP_DIRS = {"node_modules", "dist", "offline-pages", ".upstream-repo", ".offline-pages-staging", ".git", ".vite", "__pycache__"}
SKIP_PATS = {".DS_Store", "*.pyc", ".last-sync*"}
EXEC_REL = {
    "serve.py",
    "scripts/build_mpa_data.py",
    "scripts/build_mpa_dist.py",
    "scripts/sync-and-build.sh",
    "scripts/install-mac-launchd.sh",
}

updated = 0
for dirpath, dirnames, filenames in os.walk(src_root):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
    rel_dir = os.path.relpath(dirpath, src_root)
    target_dir = dst_root if rel_dir == "." else os.path.join(dst_root, rel_dir)
    os.makedirs(target_dir, exist_ok=True)
    for fname in filenames:
        if any(fnmatch.fnmatch(fname, p) for p in SKIP_PATS):
            continue
        sfile = os.path.join(dirpath, fname)
        dfile = os.path.join(target_dir, fname)
        rel = os.path.relpath(sfile, src_root).replace(os.sep, "/")
        with open(sfile, "rb") as fh:
            data = fh.read()
        same = False
        if os.path.isfile(dfile):
            with open(dfile, "rb") as fh:
                same = fh.read() == data
        if not same:
            fd, tmp_name = tempfile.mkstemp(dir=target_dir, prefix=".sync-")
            try:
                with os.fdopen(fd, "wb") as out:
                    out.write(data)
                os.chmod(tmp_name, 0o755 if rel in EXEC_REL else (os.stat(sfile).st_mode & 0o777))
                os.replace(tmp_name, dfile)
            except Exception:
                try:
                    os.unlink(tmp_name)
                except OSError:
                    pass
                raise
            updated += 1
        elif rel in EXEC_REL:
            os.chmod(dfile, 0o755)

print(f"[sync] 已原子更新 {updated} 个前端/脚本文件")
PYEOF
elif [[ -n "$COURSES_BLOB" ]]; then
  log "0/3 同步 main 分支最新课程中心 public/courses.html (${COURSES_BLOB:0:7})..."
  mkdir -p "$STUDIO_ROOT/public"
  git -C "$UPSTREAM_DIR" show "$COURSES_BLOB" > "$STUDIO_ROOT/public/courses.html"
fi

log "1/3 编译上游 Markdown 与报文流数据..."
python3 "$STUDIO_ROOT/scripts/build_mpa_data.py" \
  --docs-repo "$WORK_REPO" \
  --studio-root "$STUDIO_ROOT" \
  --branch "$ACTIVE_BRANCH" \
  --commit "${ACTIVE_SHA:0:7}"

log "2/3 重新生成多页 HTML 入口与 offline-pages 离线独立版..."
DIST_ARGS=(--studio-root "$STUDIO_ROOT")
if [[ -n "$SINGLE_FILE" ]]; then
  DIST_ARGS+=(--single-file "$SINGLE_FILE")
fi
python3 "$STUDIO_ROOT/scripts/build_mpa_dist.py" "${DIST_ARGS[@]}"

if [[ "$SKIP_VITE" -eq 0 ]]; then
  if command -v npm >/dev/null 2>&1; then
    cd "$STUDIO_ROOT"
    if [[ ! -d "$STUDIO_ROOT/node_modules/vite" ]]; then
      log "首次安装 Vite 构建依赖..."
      npm install --no-audit --no-fund
    fi
    log "3/3 执行 Vite 多页构建更新 dist/..."
    npm run build
  else
    log "缺少 npm，本地网站尚未更新。"
    exit 1
  fi
else
  log "3/3 已按 --no-vite 参数跳过 dist/ 构建。"
  exit 0
fi

printf '%s\n' "$STAMP_KEY" > "$STAMP_FILE"
log "同步完成: ${ACTIVE_BRANCH}@${ACTIVE_SHA:0:7}（刷新浏览器即可看到最新内容）。"

import { escHtml, makeRouteHref } from "../lib/dom.js";
import { exportProgressJson } from "../lib/storage.js";

const HUB_ICONS = {
  home: "⌂",
  track: "◈",
  runbooks: "⚠",
  posters: "⚡",
  doc: "§",
};

const topicSearchText = new WeakMap();

export function matchesSearch(text, tokens) {
  const normalized = text.toLowerCase();
  return tokens.every((token) => normalized.includes(token));
}

export function filterManifestTopics(manifest, state) {
  const tokens = state.searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  return manifest.topics.filter((t) => {
    if (state.trackFilter !== "ALL" && t.track !== state.trackFilter) return false;
    if (!tokens.length) return true;
    if (!topicSearchText.has(t)) {
      const fields = [
        t.navLabel, t.title, t.id, t.route, t.track, t.flowTitle, t.faultSummary,
        ...(t.rfc || []), ...(t.tags || []), ...(t.stepShorts || []),
      ];
      topicSearchText.set(t, fields.join(" ").toLowerCase());
    }
    const text = topicSearchText.get(t);
    return tokens.every((token) => text.includes(token));
  });
}

export function renderSidebarNav(ctx, state) {
  const nav = document.getElementById("topic-nav");
  if (!nav) return;
  const manifest = ctx.manifest;
  const q = state.searchQuery.trim().toLowerCase();
  const list = filterManifestTopics(manifest, state);

  document.querySelectorAll("#track-pills .pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.track === state.trackFilter);
    if (btn.dataset.track === "ALL") btn.textContent = `全部 ${manifest.topics.length}`;
  });

  const clearBtn = document.getElementById("btn-clear-search");
  if (clearBtn) clearBtn.classList.toggle("hidden", !state.searchQuery);

  const matchedPages = manifest.pages.filter((p) => {
    if (!q) return true;
    const ph = `${p.short} ${p.title} ${p.route} ${p.sourceDoc}`.toLowerCase();
    return q.split(/\s+/).every((tok) => ph.includes(tok));
  });

  const hubHtml = matchedPages.length
    ? `
      <div class="hub-section">
        <div class="nav-group-head">
          <span>功能与路线页</span>
          <span>${matchedPages.length}</span>
        </div>
        <div class="hub-links">
          ${matchedPages
            .map((p) => {
              const isAct = state.currentRoute === p.route;
              const href = makeRouteHref(ctx, p.route);
              const icon = HUB_ICONS[p.type] || "·";
              return `
                <a class="hub-link ${isAct ? "active" : ""}" href="${escHtml(href)}" data-route-link="${escHtml(p.route)}">
                  <span class="hub-ico" aria-hidden="true">${icon}</span>
                  <span class="hub-lbl">${escHtml(p.short)}</span>
                </a>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  const topicsHtml = list.length
    ? manifest.tracks
        .map((tr) => {
          const items = list.filter((t) => t.track === tr.id);
          if (!items.length) return "";
          const trHref = makeRouteHref(ctx, tr.route);
          return `
            <div class="nav-group">
              <div class="nav-group-head">
                <a class="nav-group-link" href="${escHtml(trHref)}" data-route-link="${escHtml(tr.route)}" title="打开 ${escHtml(tr.short)} 路线总览页">
                  <span class="nav-dot" style="background:${tr.color}"></span>${escHtml(tr.label)}
                </a>
                <span>${items.length}</span>
              </div>
              ${items
                .map((t) => {
                  const isAct = state.currentRoute === t.route;
                  const done = state.masteredIds.has(t.id);
                  const hasNote = Boolean(state.notes && state.notes[t.id] && state.notes[t.id].trim());
                  const href = makeRouteHref(ctx, t.route);
                  return `
                    <a class="nav-item ${isAct ? "active" : ""}" href="${escHtml(href)}"
                      data-route-link="${escHtml(t.route)}" data-nav-topic="${escHtml(t.id)}">
                      <span class="nav-num">${String(t.num).padStart(2, "0")}</span>
                      <span class="nav-label">${escHtml(t.navLabel)}</span>
                      <span class="nav-badges">
                        ${hasNote ? '<span class="nav-note-dot" title="已有学习笔记">✎</span>' : ""}
                        ${t.dualPlane ? '<span class="nav-dual" title="控制面 + 数据面双平面动效">双面</span>' : ""}
                        ${done ? '<span class="nav-check" title="已掌握">✓</span>' : ""}
                      </span>
                    </a>
                  `;
                })
                .join("")}
            </div>
          `;
        })
        .join("")
    : `<div class="nav-empty">未匹配到“${escHtml(state.searchQuery)}”<br/>试试搜索 VLAN、BGP、SRv6 或 RFC</div>`;

  nav.innerHTML = hubHtml + topicsHtml;

  const count = state.masteredIds.size;
  const total = manifest.topics.length;
  const pct = total ? Math.round((count / total) * 100) : 0;
  const lbl = document.getElementById("progress-label");
  const fill = document.getElementById("progress-fill");
  if (lbl) lbl.textContent = `${count} / ${total}`;
  if (fill) fill.style.width = `${pct}%`;

  const ovBtn = document.getElementById("btn-view-overview");
  if (ovBtn) ovBtn.classList.toggle("active", state.currentRoute === "index.html");
}

export function buildPaletteEntries(ctx, query) {
  const manifest = ctx.manifest;
  const q = String(query || "").trim().toLowerCase();
  const entries = [];

  for (const p of manifest.pages) {
    entries.push({
      kind: "page",
      badge: "页面",
      title: p.title,
      sub: p.route,
      route: p.route,
      query: "",
      hay: `${p.short} ${p.title} ${p.route} ${p.sourceDoc}`.toLowerCase(),
    });
  }

  for (const t of manifest.topics) {
    entries.push({
      kind: "topic",
      badge: `${t.track} #${String(t.num).padStart(2, "0")}`,
      title: `${t.navLabel} · ${t.flowTitle}`,
      sub: `${t.route} · ${t.stepCount} 步${t.dualPlane ? " · 双平面" : ""}`,
      route: t.route,
      query: "",
      hay: `${t.navLabel} ${t.title} ${t.flowTitle} ${t.id} ${t.route} ${t.track} ${(t.rfc || []).join(" ")} ${(t.tags || []).join(" ")}`.toLowerCase(),
    });
  }

  for (const t of manifest.topics) {
    entries.push({
      kind: "fault",
      badge: "故障模拟",
      title: `拦截演练：${t.navLabel}（Step ${t.faultStep + 1}）`,
      sub: t.faultSummary || `${t.route}?mode=fault&step=${t.faultStep}`,
      route: t.route,
      query: `mode=fault&step=${t.faultStep}`,
      hay: `故障 拦截 fault 排障 ${t.navLabel} ${t.id} ${t.track} ${t.faultSummary || ""}`.toLowerCase(),
    });
  }

  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const matched = tokens.length ? entries.filter((e) => tokens.every((tok) => e.hay.includes(tok))) : entries.slice(0, 14);
  return matched.slice(0, 24);
}

export function renderPaletteModal(ctx, state) {
  const host = document.getElementById("modal-host");
  if (!host) return;
  if (!state.paletteOpen && !state.backupOpen && !state.syncOpen) {
    host.innerHTML = "";
    return;
  }

  if (state.paletteOpen) {
    const items = buildPaletteEntries(ctx, state.paletteQuery);
    const activeIdx = Math.min(Math.max(0, state.paletteIdx), Math.max(0, items.length - 1));
    state.paletteIdx = activeIdx;
    const rowsHtml = items.length
      ? items
          .map((it, idx) => {
            const href = makeRouteHref(ctx, it.route, it.query);
            return `
              <a class="pal-item ${idx === activeIdx ? "active" : ""}" href="${escHtml(href)}"
                data-route-link="${escHtml(it.route)}" data-route-query="${escHtml(it.query)}" data-pal-idx="${idx}">
                <span class="pal-badge pal-${it.kind}">${escHtml(it.badge)}</span>
                <span class="pal-copy">
                  <span class="pal-title">${escHtml(it.title)}</span>
                  <span class="pal-sub">${escHtml(it.sub)}</span>
                </span>
                <span class="pal-enter" aria-hidden="true">↵</span>
              </a>
            `;
          })
          .join("")
      : `<div class="nav-empty">未找到与“${escHtml(state.paletteQuery)}”匹配的文档或故障场景</div>`;

    host.innerHTML = `
      <div id="palette-backdrop" class="modal-backdrop" data-action="close-modal">
        <div class="palette-box" role="dialog" aria-modal="true" aria-label="全站快速跳转">
          <div class="palette-head">
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="9" cy="9" r="6"/>
              <path d="M13.6 13.6L17.5 17.5" stroke-linecap="round"/>
            </svg>
            <input id="palette-input" type="search" value="${escHtml(state.paletteQuery)}"
              placeholder="跳转任意 26 个文档页面，或输入「故障 + 协议名」直达拦截点..." autocomplete="off" />
            <button type="button" class="cli-act-btn" data-action="close-modal">Esc</button>
          </div>
          <div id="palette-results" class="palette-results">${rowsHtml}</div>
          <div class="palette-foot">
            <span><kbd>↑</kbd><kbd>↓</kbd> 选择 · <kbd>Enter</kbd> 打开 · <kbd>Esc</kbd> 关闭</span>
            <span>共 ${ctx.manifest.pageCount} 页面 + ${ctx.manifest.topicCount} 故障入口</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.backupOpen) {
    const jsonText = exportProgressJson(state.masteredIds, state.notes, state.theme);
    const noteCount = Object.keys(state.notes || {}).length;
    host.innerHTML = `
      <div id="backup-backdrop" class="modal-backdrop" data-action="close-modal">
        <div class="modal-box" role="dialog" aria-modal="true" aria-label="学习进度备份与导入">
          <div class="card-head">
            <div class="card-title-group">
              <span class="card-step-num">⇅</span>
              <div>
                <h2 class="card-title">学习进度与笔记备份（JSON）</h2>
                <div class="card-sub">已掌握 ${state.masteredIds.size} / ${ctx.manifest.topicCount} 专题 · 已记录 ${noteCount} 篇笔记</div>
              </div>
            </div>
            <button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭弹窗">✕</button>
          </div>
          <div class="card-body modal-body-stack">
            <div class="ctrl-group" style="flex-wrap:wrap">
              <button type="button" class="ctrl-btn primary" data-action="backup-download">下载 JSON 备份</button>
              <button type="button" class="ctrl-btn" data-action="backup-copy">复制 JSON</button>
              <label class="ctrl-btn" style="cursor:pointer">
                选择 JSON 文件导入
                <input id="backup-file-input" type="file" accept=".json,application/json" class="hidden" />
              </label>
              <button type="button" class="ctrl-btn" data-action="backup-import-text">应用下方 JSON</button>
              <button type="button" class="ctrl-btn ${state.confirmReset ? "btn-danger" : ""}" data-action="backup-reset">
                ${state.confirmReset ? "再次点击确认清空" : "清空全部进度"}
              </button>
            </div>
            <textarea id="backup-textarea" class="notes-area mono-sm" rows="11" spellcheck="false">${escHtml(jsonText)}</textarea>
            <div id="backup-status" class="card-sub">提示：多页面站点与单文件版本共享同源浏览器 <code>localStorage</code>；跨设备迁移时请导入导出的 JSON。</div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.syncOpen) {
    const sync = state.sync || {};
    const m = ctx.manifest || {};
    const currentVer = m.syncedCommit
      ? `${m.syncedBranch || "main"}@${m.syncedCommit}`
      : `v${m.docsVersion || "3.2.0"}`;
    const branchVal = (sync.branch || sync.defaultBranch || "main").trim() || "main";
    const isRunning = Boolean(sync.running);
    const available = sync.available;
    const statusMap = {
      checking: { label: "检测本地服务…", cls: "is-idle" },
      idle: { label: "就绪", cls: "is-idle" },
      running: { label: "同步中…", cls: "is-running" },
      updated: { label: "已更新完成", cls: "is-ok" },
      up_to_date: { label: "已是最新版本", cls: "is-ok" },
      error: { label: "同步未完成", cls: "is-err" },
      offline: { label: "离线模式", cls: "is-warn" },
    };
    const badge = statusMap[sync.status || "idle"] || statusMap.idle;
    const manualCmd =
      branchVal === "main"
        ? `./scripts/sync-and-build.sh${sync.force ? " --force" : ""}`
        : `./scripts/sync-and-build.sh --branch ${branchVal}${sync.force ? " --force" : ""}`;
    const logsText =
      sync.logs && sync.logs.length
        ? sync.logs.join("\n")
        : available === false
          ? "当前页面未通过内置本地服务打开，无法直接从浏览器触发 Git 拉取。"
          : "点击「立即拉取更新」将执行 scripts/sync-and-build.sh 检查 GitHub 最新提交并按需重建页面。";
    const metaParts = [`当前页面：${currentVer}`];
    if (sync.lastCommit) metaParts.push(`最近同步：${sync.lastCommit.replace(/:([0-9a-f]{7})[0-9a-f]+$/, "@$1")}`);
    if (sync.finishedAt && !isRunning) metaParts.push(`完成于 ${sync.finishedAt}`);

    host.innerHTML = `
      <div id="sync-backdrop" class="modal-backdrop">
        <div class="modal-box sync-modal-box" role="dialog" aria-modal="true" aria-label="从 GitHub 更新内容">
          <div class="card-head">
            <div class="card-title-group">
              <span class="card-step-num">↻</span>
              <div>
                <div class="sync-title-row">
                  <h2 class="card-title">更新仓库内容</h2>
                  <span class="sync-status-pill ${badge.cls}">${escHtml(badge.label)}</span>
                </div>
                <div class="card-sub">${escHtml(metaParts.join(" · "))}</div>
              </div>
            </div>
            <button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭弹窗">✕</button>
          </div>
          <div class="card-body modal-body-stack">
            <div class="sync-form-row">
              <label class="sync-field-label" for="sync-branch-input">同步分支</label>
              <input id="sync-branch-input" class="sync-branch-input" type="text" value="${escHtml(branchVal)}"
                placeholder="main" spellcheck="false" autocomplete="off" ${isRunning ? "disabled" : ""} />
              <div class="sync-branch-presets">
                <button type="button" class="pill ${branchVal === "main" ? "active" : ""}" data-action="sync-pick-branch" data-branch="main" ${isRunning ? "disabled" : ""}>main（默认）</button>
                <button type="button" class="pill ${branchVal === "feat/docs-vitepress-v3" ? "active" : ""}" data-action="sync-pick-branch" data-branch="feat/docs-vitepress-v3" ${isRunning ? "disabled" : ""}>feat/docs-vitepress-v3</button>
              </div>
            </div>

            <label class="sync-check-row">
              <input id="sync-force-check" type="checkbox" ${sync.force ? "checked" : ""} ${isRunning ? "disabled" : ""} />
              <span>强制重新编译（即使提交哈希未变化也重建全部页面）</span>
            </label>

            ${
              available === false
                ? `<div class="sync-notice is-warn">
                    <strong>当前为离线文件或静态预览模式</strong>：请通过内置本地服务访问 <code>http://127.0.0.1:8080/index.html</code> 使用一键更新，或在终端进入项目目录执行下方命令：
                    <div class="sync-cmd-row">
                      <code class="mono-sm">${escHtml(manualCmd)}</code>
                      <button type="button" class="cli-act-btn" data-action="sync-copy-cmd">复制命令</button>
                    </div>
                  </div>`
                : ""
            }

            ${
              sync.status === "updated"
                ? `<div class="sync-notice is-ok">
                    <strong>新内容已构建完成</strong>，点击「立即刷新页面」即可加载最新版本（学习进度与笔记会自动保留）。
                  </div>`
                : ""
            }

            ${
              sync.status === "up_to_date"
                ? `<div class="sync-notice is-ok">
                    当前本地页面已与 <code>${escHtml(branchVal)}</code> 分支保持一致，无需重新构建。
                  </div>`
                : ""
            }

            ${
              sync.errorMsg
                ? `<div class="sync-notice is-err">${escHtml(sync.errorMsg)}</div>`
                : ""
            }

            <div class="ctrl-group" style="flex-wrap:wrap">
              ${
                sync.status === "updated"
                  ? `<button type="button" class="ctrl-btn primary" data-action="sync-reload">立即刷新页面</button>`
                  : ""
              }
              <button type="button" class="ctrl-btn ${sync.status === "updated" ? "" : "primary"}" data-action="sync-start" ${isRunning || available === false ? "disabled" : ""}>
                ${isRunning ? "正在拉取并重建…" : "立即拉取更新"}
              </button>
              <button type="button" class="ctrl-btn" data-action="sync-refresh" ${available === false && !isRunning ? "" : ""}>检查状态</button>
              <button type="button" class="ctrl-btn" data-action="sync-copy-cmd">复制终端命令</button>
            </div>

            <pre id="sync-log-pre" class="cli-pre sync-log">${escHtml(logsText)}</pre>
            <div class="card-sub">上游仓库：<code>xiaolengWangWang/huawei-network-engineer</code>（默认 <code>main</code> 分支）。关闭弹窗不会中断后台同步。</div>
          </div>
        </div>
      </div>
    `;
  }
}

export function renderTopbarMeta(ctx, { crumbHtml, route, sourceDoc }) {
  const crumb = document.getElementById("topbar-crumb");
  if (crumb) crumb.innerHTML = crumbHtml;
  const chip = document.getElementById("route-chip");
  if (chip) {
    chip.textContent = route || "index.html";
    chip.title = sourceDoc ? `对应源文档：${sourceDoc}` : route;
  }
}

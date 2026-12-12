import { escHtml, makeRouteHref } from "../lib/dom.js";
import { getPlainGuide, stripPlainMarkup } from "../lib/plainGuides.js";
import { renderMiniFlowSvg } from "./flowDiagram.js";
import { renderBlocks } from "./theoryPanel.js";
import { filterManifestTopics, matchesSearch } from "./shell.js";
import {
  ccCountGlobalMatches,
  ccGetCourses,
  ccGetFaults,
  ccGetSummaryStats,
  ccHasData,
  ccRenderCard,
  ccRenderStoryBanner,
  ccRenderUnifiedNav,
} from "./courseCenter.js";

const HDS_AUTO_REFRESH_MS = 24 * 60 * 60 * 1000;

function hdsPad2(n) {
  return String(n).padStart(2, "0");
}

function hdsFmtClock(ts) {
  const d = new Date(ts);
  return `${hdsPad2(d.getMonth() + 1)}-${hdsPad2(d.getDate())} ${hdsPad2(d.getHours())}:${hdsPad2(d.getMinutes())}`;
}

export function buildHomeRefreshCopy(state) {
  const sync = state.sync || {};
  const enabled = state.autoRefresh24h !== false;
  const lastTs = Number(state.lastRefreshAt) || Date.now();
  const nextTs = lastTs + HDS_AUTO_REFRESH_MS;
  const remMs = Math.max(0, nextTs - Date.now());
  const totalMin = Math.ceil(remMs / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  const remLabel = remMs <= 0 ? "即将刷新" : hrs > 0 ? `${hrs} 小时 ${mins} 分` : `${Math.max(1, mins)} 分钟`;

  let dotCls = enabled ? "is-on" : "is-off";
  let title = enabled ? "24 小时自动刷新已开启" : "24 小时自动刷新已暂停";
  if (sync.running) {
    dotCls = "is-running";
    title = "正在检查并刷新内容…";
  } else if (sync.status === "updated") {
    dotCls = "is-on";
    title = "已获取最新内容，点击刷新加载";
  } else if (sync.status === "error") {
    dotCls = "is-err";
    title = "最近一次同步未完成（点击「分支与日志」查看原因）";
  }

  const branchTag = (sync.branch || sync.defaultBranch || "main").trim() || "main";
  const meta = enabled
    ? `分支：${branchTag} · 上次刷新：${hdsFmtClock(lastTs)} · 下次自动刷新：${hdsFmtClock(nextTs)}（剩余 ${remLabel}）`
    : `分支：${branchTag} · 上次刷新：${hdsFmtClock(lastTs)} · 仅在点击「手动刷新」时更新`;

  return { dotCls, title, meta, enabled, running: Boolean(sync.running) };
}

function renderTopicCard(ctx, state, t, { withThumb = false } = {}) {
  const done = state.masteredIds.has(t.id);
  const hasNote = Boolean(state.notes && state.notes[t.id] && state.notes[t.id].trim());
  const href = makeRouteHref(ctx, t.route);
  return `
    <a class="ov-card ${withThumb ? "ov-card-rich" : ""}" href="${escHtml(href)}"
      data-route-link="${escHtml(t.route)}" data-topic="${escHtml(t.id)}">
      <div class="ov-card-top">
        <span class="track-badge track-${t.track}">${t.track} · #${String(t.num).padStart(2, "0")}</span>
        <span class="ov-card-flags">
          ${hasNote ? '<span class="nav-note-dot" title="已有学习笔记">✎</span>' : ""}
          ${t.dualPlane ? '<span class="nav-dual">双平面</span>' : ""}
          ${done ? '<span class="nav-check">✓ 已掌握</span>' : ""}
        </span>
      </div>
      ${withThumb ? `<div class="poster-thumb">${renderMiniFlowSvg(t)}</div>` : ""}
      <div class="ov-card-title">${escHtml(t.navLabel)}</div>
      <div class="ov-card-flow">${escHtml(t.flowTitle)}</div>
      ${(() => {
        const pg = getPlainGuide(t.id);
        return pg && pg.tldr ? `<div class="ov-card-plain">${escHtml(stripPlainMarkup(pg.tldr))}</div>` : "";
      })()}
      <div class="ov-card-foot">
        <span class="mono-sm ov-route">${escHtml(t.route)}</span>
        <span>${t.nodeCount} 节点 · ${t.stepCount} 步 →</span>
      </div>
    </a>
  `;
}

export function renderHomeLabsSection(ctx, state) {
  const m = ctx.manifest;
  const list = filterManifestTopics(m, state);
  const tokens = state.searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const matrixRows = m.runbookMatrix.filter((r) => {
    if (state.trackFilter !== "ALL" && r.track !== state.trackFilter) return false;
    return matchesSearch(`${r.track} ${r.label} ${r.symptom} ${r.breakpoint} ${r.cmd}`, tokens);
  });
  const subHubs = m.pages.filter(
    (p) => p.type !== "home" && matchesSearch(`${p.short} ${p.title} ${p.route} ${p.sourceDoc}`, tokens)
  );
  const hubDescs = {
    "hcia-index": "7 篇基础接入与服务专题 · 全部带交互式 5 步报文流",
    "hcip-index": "7 篇路由协议与高可用专题 · 含双点引入防环与组播双面图",
    "hcie-index": "5 篇骨干隧道与高级排错专题 · MPLS / VXLAN / SRv6 / Telemetry",
    "runbooks-index": "19 条现象→截断点→首选 VRP 命令速查矩阵与一键故障跳转",
    "posters-index": "19 套微缩拓扑交互海报卡片 · 支持单/双平面与级别筛选",
    "doc-schema": "v3.2 五段式知识文档元数据、报文流 Schema 与质量契约",
  };
  const hubsGridHtml = subHubs.length
    ? `
      <div class="ov-section-title">
        <span>文档导航与功能专页</span>
        <span class="card-sub">${subHubs.length} 个入口</span>
      </div>
      <div class="hub-card-grid">
        ${subHubs
          .map((p) => {
            const href = makeRouteHref(ctx, p.route);
            const accent =
              p.track === "HCIA"
                ? "var(--hcia)"
                : p.track === "HCIP"
                  ? "var(--hcip)"
                  : p.track === "HCIE"
                    ? "var(--hcie)"
                    : "var(--accent)";
            return `
              <a class="hub-card" href="${escHtml(href)}" data-route-link="${escHtml(p.route)}" style="--hub-accent:${accent}">
                <div class="hub-card-top">
                  <strong>${escHtml(p.short)}</strong>
                  <span class="mono-sm" style="color:var(--text-3)">${escHtml(p.route)}</span>
                </div>
                <div class="hub-card-desc">${escHtml(hubDescs[p.id] || p.title)}</div>
              </a>
            `;
          })
          .join("")}
      </div>
    `
    : "";

  const sectionsHtml = m.tracks
    .map((tr) => {
      const items = list.filter((t) => t.track === tr.id);
      if (!items.length) return "";
      const trHref = makeRouteHref(ctx, tr.route);
      return `
        <div class="ov-section-title">
          <span><span class="nav-dot" style="background:${tr.color}"></span>${escHtml(tr.label)}</span>
          <a class="section-more-link" href="${escHtml(trHref)}" data-route-link="${escHtml(tr.route)}">打开路线页（${items.length} 专题）→</a>
        </div>
        <div class="ov-grid">
          ${items.map((t) => renderTopicCard(ctx, state, t)).join("")}
        </div>
      `;
    })
    .join("");

  const runbooksHref = makeRouteHref(ctx, "runbooks/index.html");
  const topicFaultStep = new Map(m.topics.map((t) => [t.id, t.faultStep]));
  return `
    ${hubsGridHtml}
    ${sectionsHtml || '<div class="nav-empty">当前筛选条件下无匹配专题。</div>'}
    <div class="card" style="margin-top:24px">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num" style="background:var(--fault-soft);color:var(--fault)">⚠</span>
          <h2 class="card-title">协议故障速查矩阵（${matrixRows.length}）</h2>
        </div>
        <div style="display:flex;gap:14px;flex-wrap:wrap">
          ${ccHasData(ctx) ? '<a class="section-more-link" href="#faults">统一排障中心（含课程现象引导） →</a>' : ""}
          <a class="section-more-link" href="${escHtml(runbooksHref)}" data-route-link="runbooks/index.html">排障速查专页 →</a>
        </div>
      </div>
      <div class="card-body">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>级别</th>
                <th>协议专题</th>
                <th>典型故障现象</th>
                <th>命中截断点与字段</th>
                <th>首选华为 VRP 命令</th>
                <th>演练</th>
              </tr>
            </thead>
            <tbody>
              ${matrixRows
                .map((r) => {
                  const fStep = topicFaultStep.get(r.topicId) ?? 0;
                  const fQuery = `mode=fault&step=${fStep}`;
                  const fHref = makeRouteHref(ctx, r.route, fQuery);
                  const tHref = makeRouteHref(ctx, r.route);
                  return `
                    <tr>
                      <td><span class="track-badge track-${r.track}">${r.track}</span></td>
                      <td><a class="doc-link" href="${escHtml(tHref)}" data-route-link="${escHtml(r.route)}"><strong>${escHtml(r.label)}</strong></a></td>
                      <td>${r.symptom}</td>
                      <td>${r.breakpoint}</td>
                      <td><code>${escHtml(r.cmd)}</code></td>
                      <td><a class="jump-fault-btn" href="${escHtml(fHref)}" data-route-link="${escHtml(r.route)}" data-route-query="${escHtml(fQuery)}">模拟故障</a></td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function renderHomeView(ctx, state) {
  const m = ctx.manifest;
  const list = filterManifestTopics(m, state);
  const tokens = state.searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const hasCourses = ccHasData(ctx);
  const ccStats = hasCourses ? ccGetSummaryStats(ctx) : null;
  const courses = hasCourses ? ccGetCourses(ctx) : [];
  const ccFaults = hasCourses ? ccGetFaults(ctx) : [];

  if (tokens.length) {
    const ccSearchHits = hasCourses
      ? ccCountGlobalMatches(ctx, state, state.searchQuery, state.trackFilter)
      : { count: 0, html: "", truncated: false };
    const matchedFaults = ccFaults.filter((f) =>
      matchesSearch(`${f.symptom} ${f.check} ${f.target} ${f.path}`, tokens)
    );
    const matrixRows = m.runbookMatrix.filter((r) => {
      if (state.trackFilter !== "ALL" && r.track !== state.trackFilter) return false;
      return matchesSearch(`${r.track} ${r.label} ${r.symptom} ${r.breakpoint} ${r.cmd}`, tokens);
    });
    const subHubs = m.pages.filter(
      (p) => p.type !== "home" && matchesSearch(`${p.short} ${p.title} ${p.route} ${p.sourceDoc}`, tokens)
    );
    return `
      ${hasCourses ? ccRenderUnifiedNav(ctx, state, "overview") : ""}
      <div class="ov-section-title" role="status">
        <span>匹配 ${ccSearchHits.count} 条课程/短课 · ${list.length} 个协议专题 · ${subHubs.length} 个导航页 · ${matchedFaults.length + matrixRows.length} 条排障记录</span>
      </div>
      ${
        ccSearchHits.count
          ? `<div class="ov-section-title" style="margin-top:10px">
              <span>课程、章节与延伸短课</span>
              <a class="section-more-link" href="#catalog">在课程目录中筛选（${ccSearchHits.count} 条${ccSearchHits.truncated ? "，显示前 14 条" : ""}）→</a>
            </div>
            <div class="cc-global-hits">${ccSearchHits.html}</div>`
          : ""
      }
      ${
        matchedFaults.length
          ? `<div class="ov-section-title" style="margin-top:10px">
              <span>匹配现象排障引导</span>
              <a class="section-more-link" href="#faults">全部 ${ccFaults.length} 条 →</a>
            </div>
            <div class="cc-tiles cc-global-hits">
              ${matchedFaults
                .map(
                  (f) => `<a class="cc-hit" href="#${escHtml(f.target)}"><strong>${escHtml(f.symptom)}</strong><span>${escHtml(f.check)}</span></a>`
                )
                .join("")}
            </div>`
          : ""
      }
      ${renderHomeLabsSection(ctx, state)}
    `;
  }

  const hr = buildHomeRefreshCopy(state);
  const heroHtml = `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="track-badge track-HCIA">MPA v${escHtml(m.version)}</span>
        <span class="rfc-tag">Docs v${escHtml(m.docsVersion)}</span>
        ${ccStats ? `<span class="rfc-tag">${ccStats.courseCount} 门主课 · ${ccStats.totalChapters} 章 · ${ccStats.totalLessons} 短课</span>` : ""}
        <span class="rfc-tag">一文档一页面</span>
        ${m.syncedCommit ? `<span class="rfc-tag mono-sm" title="同步时间：${escHtml(m.syncedAt || "")}">${escHtml(m.syncedBranch || "main")}@${escHtml(m.syncedCommit)}</span>` : ""}
      </div>
      <h1>华为数通一站式学习中心</h1>
      <p>将 <strong>${ccStats ? ccStats.courseCount : 12} 门场景主课</strong>（分章阅读、${ccStats ? ccStats.totalLessons : 229} 个延伸短课与实验考核）与 <strong>${m.topicCount} 个交互式协议实验室</strong>（动态报文流、十六进制字段高亮与 VRP 排障）按 HCIA / HCIP / HCIE 融为一体，从读懂概念到抓包验证无缝切换。</p>
      <p class="hero-quick-links">
        ${hasCourses ? `<a class="section-more-link" href="#packet-path/1">开始第一课：追踪报表的第一个包 →</a>` : ""}
        <a class="section-more-link" href="https://github.com/xiaolengWangWang/huawei-network-engineer" target="_blank" rel="noopener noreferrer">上游文档仓库（GitHub） ↗</a>
      </p>
      <div class="kpi-row">
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--hcia)">${ccStats ? ccStats.courseCount : m.pageCount}</div>
          <div class="kpi-lbl">${ccStats ? `场景主课 · ${ccStats.totalLessons} 短课` : "独立 HTML 文档页面"}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--ok)">${m.topicCount}</div>
          <div class="kpi-lbl">交互式协议实验室（共 ${m.pageCount} 页）</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--proto)">${m.stepCount}</div>
          <div class="kpi-lbl">报文演变步骤 · ${m.dualPlaneCount} 双平面</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--hcie)">${m.validatedCommandCount.toLocaleString("en-US")}</div>
          <div class="kpi-lbl">校验 VRP 命令总数</div>
        </div>
      </div>
      <div id="home-refresh-bar" class="home-refresh-bar">
        <div class="home-refresh-info">
          <div class="home-refresh-head">
            <span id="home-refresh-dot" class="hr-dot ${hr.dotCls}" aria-hidden="true"></span>
            <strong id="home-refresh-title">${escHtml(hr.title)}</strong>
          </div>
          <div id="home-refresh-meta" class="home-refresh-meta">${escHtml(hr.meta)}</div>
        </div>
        <div class="home-refresh-actions">
          <button id="btn-toggle-auto-refresh" type="button" class="ctrl-btn hr-toggle ${hr.enabled ? "active" : ""}" data-action="toggle-auto-refresh" aria-pressed="${hr.enabled ? "true" : "false"}">
            ${hr.enabled ? "24h 自动刷新：开" : "24h 自动刷新：关"}
          </button>
          <button type="button" class="ctrl-btn" data-action="open-sync-modal">分支与日志</button>
          <button id="btn-home-refresh" type="button" class="ctrl-btn primary hr-refresh-btn ${hr.running ? "is-syncing" : ""}" data-action="home-manual-refresh" ${hr.running ? "disabled" : ""}>
            <svg class="sync-ico" viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15.2 9a6.2 6.2 0 1 1-1.5-4.05"/>
              <path d="M15.4 2.8v2.9h-2.9"/>
            </svg>
            <span class="hr-refresh-lbl">${hr.running ? "刷新中…" : "手动刷新"}</span>
          </button>
        </div>
      </div>
    </div>
  `;

  if (!hasCourses) {
    return heroHtml + renderHomeLabsSection(ctx, state);
  }

  const filterBarHtml = `
    <div class="cc-bar">
      <div class="cc-filters" role="group" aria-label="按认证级别筛选融合知识">
        ${["ALL", "HCIA", "HCIP", "HCIE"]
          .map(
            (tr) =>
              `<button type="button" data-action="cc-home-track" data-track="${tr}" aria-pressed="${state.trackFilter === tr}">${tr === "ALL" ? "全部级别" : tr}</button>`
          )
          .join("")}
      </div>
      <label class="cc-search-wrap">
        <input id="cc-home-search" class="cc-search" type="search" value="${escHtml(state.searchQuery)}"
          aria-label="统一搜索课程、短课、协议专题、RFC 与故障" placeholder="搜课程、短课、协议、VRP 或故障..." autocomplete="off" />
      </label>
    </div>
  `;

  const unifiedTracksHtml = m.tracks
    .filter((tr) => state.trackFilter === "ALL" || state.trackFilter === tr.id)
    .map((tr) => {
      const trCourses = courses.filter((c) => c.level === tr.id);
      const trTopics = m.topics.filter((t) => t.track === tr.id);
      const trHref = makeRouteHref(ctx, tr.route);
      const masteredInTrack = trTopics.filter((t) => state.masteredIds.has(t.id)).length;
      const trLessonSum = trCourses.reduce(
        (sum, c) => sum + (c.chapters || []).reduce((s2, ch) => s2 + (ch.lessons || []).length, 0),
        0
      );
      return `
        <section class="ut-track-section" style="--ut-accent:${tr.color}" aria-label="${escHtml(tr.label)}">
          <div class="ut-track-head">
            <div class="ut-track-title-row">
              <span class="nav-dot" style="background:${tr.color};width:10px;height:10px"></span>
              <h2>${escHtml(tr.label)}</h2>
              <span class="rfc-tag">${trCourses.length} 门主课 · ${trLessonSum} 短课</span>
              <span class="rfc-tag">${trTopics.length} 个协议实验室${masteredInTrack ? `（已掌握 ${masteredInTrack}）` : ""}</span>
            </div>
            <a class="section-more-link" href="${escHtml(trHref)}" data-route-link="${escHtml(tr.route)}">打开 ${escHtml(tr.short)} 路线页 →</a>
          </div>
          <div class="cc-grid ut-course-grid">
            ${trCourses.map((c) => ccRenderCard(ctx, state, c, { showChapters: true })).join("")}
          </div>
          <div class="ut-lab-subhead">
            <span>${escHtml(tr.short)} 全部交互式协议实验室（点击直接演练动态报文与抓包）</span>
            <small>${trTopics.length} 专题</small>
          </div>
          <div class="cc-lab-mini-grid">
            ${trTopics
              .map((t) => {
                const done = state.masteredIds.has(t.id);
                const hasNote = Boolean(state.notes && state.notes[t.id] && state.notes[t.id].trim());
                const href = makeRouteHref(ctx, t.route);
                const fQuery = `mode=fault&step=${t.faultStep}`;
                const fHref = makeRouteHref(ctx, t.route, fQuery);
                return `<div class="cc-lab-mini-card">
                  <a class="cc-lab-mini-body" href="${escHtml(href)}" data-route-link="${escHtml(t.route)}">
                    <div class="ov-card-top">
                      <span class="track-badge track-${t.track}">${t.track} · #${String(t.num).padStart(2, "0")}</span>
                      <span class="ov-card-flags">
                        ${hasNote ? '<span class="nav-note-dot" title="已有学习笔记">✎</span>' : ""}
                        ${t.dualPlane ? '<span class="nav-dual">双平面</span>' : ""}
                        ${done ? '<span class="nav-check">✓</span>' : ""}
                      </span>
                    </div>
                    <div class="cc-lab-mini-title">${escHtml(t.navLabel)}</div>
                    <div class="cc-lab-mini-sub">${escHtml(t.flowTitle)}</div>
                  </a>
                  <div class="cc-lab-mini-foot">
                    <span>${t.nodeCount} 节点 · ${t.stepCount} 步</span>
                    <a class="cc-lab-fault-link" href="${escHtml(fHref)}" data-route-link="${escHtml(t.route)}" data-route-query="${escHtml(fQuery)}">⚠ 模拟故障</a>
                  </div>
                </div>`;
              })
              .join("")}
          </div>
        </section>
      `;
    })
    .join("");

  const subHubs = m.pages.filter((p) => p.type !== "home");
  const hubDescs = {
    "hcia-index": "7 篇基础接入与服务专题 · 全部带交互式 5 步报文流",
    "hcip-index": "7 篇路由协议与高可用专题 · 含双点引入防环与组播双面图",
    "hcie-index": "5 篇骨干隧道与高级排错专题 · MPLS / VXLAN / SRv6 / Telemetry",
    "runbooks-index": "19 条现象→截断点→首选 VRP 命令速查矩阵与一键故障跳转",
    "posters-index": "19 套微缩拓扑交互海报卡片 · 支持单/双平面与级别筛选",
    "doc-schema": "v3.2 五段式知识文档元数据、报文流 Schema 与质量契约",
  };
  const compactHubsHtml = `
    <div class="ov-section-title" style="margin-top:26px">
      <span>功能专页与独立路线</span>
      <span class="card-sub">${subHubs.length} 个入口</span>
    </div>
    <div class="hub-card-grid">
      ${subHubs
        .map((p) => {
          const href = makeRouteHref(ctx, p.route);
          const accent =
            p.track === "HCIA"
              ? "var(--hcia)"
              : p.track === "HCIP"
                ? "var(--hcip)"
                : p.track === "HCIE"
                  ? "var(--hcie)"
                  : "var(--accent)";
          return `
            <a class="hub-card" href="${escHtml(href)}" data-route-link="${escHtml(p.route)}" style="--hub-accent:${accent}">
              <div class="hub-card-top">
                <strong>${escHtml(p.short)}</strong>
                <span class="mono-sm" style="color:var(--text-3)">${escHtml(p.route)}</span>
              </div>
              <div class="hub-card-desc">${escHtml(hubDescs[p.id] || p.title)}</div>
            </a>
          `;
        })
        .join("")}
    </div>
  `;

  const faultBridgeHtml = `
    <div class="cc-lab-banner">
      <div>
        <strong>统一排障中心（${ccFaults.length} 条场景现象核对 + ${m.runbookMatrix.length} 条 VRP 故障拦截矩阵）</strong>
        <span>遇到「拿不到 IP」「OSPF 已 Full 但不通」「小包通大包失败」？按现象先查证据，再直达课程章节或一键模拟故障。</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="cc-btn" href="#faults">打开统一排障 →</a>
        <a class="cc-btn cc-btn-secondary" href="#mine">查看我的学习</a>
      </div>
    </div>
  `;

  return `
    ${heroHtml}
    <div id="course-center-section" class="cc-wrap cc-embedded">
      ${ccRenderUnifiedNav(ctx, state, "overview")}
      ${ccRenderStoryBanner(ctx, { compact: true })}
      ${filterBarHtml}
    </div>
    ${unifiedTracksHtml}
    ${faultBridgeHtml}
    ${compactHubsHtml}
  `;
}

export function renderTrackView(ctx, state, page) {
  const m = ctx.manifest;
  const track = m.tracks.find((tr) => tr.id === page.track) || m.tracks[0];
  const topics = m.topics.filter((t) => t.track === track.id);
  const doneCount = topics.filter((t) => state.masteredIds.has(t.id)).length;
  const dualCount = topics.filter((t) => t.dualPlane).length;
  const stepSum = topics.reduce((acc, t) => acc + t.stepCount, 0);
  const cmdSum = topics.reduce((acc, t) => acc + t.cmdCount, 0);

  const trackIdx = m.tracks.findIndex((tr) => tr.id === track.id);
  const prevTr = trackIdx > 0 ? m.tracks[trackIdx - 1] : null;
  const nextTr = trackIdx < m.tracks.length - 1 ? m.tracks[trackIdx + 1] : null;

  return `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="track-badge track-${track.id}">${escHtml(track.short)} 认证路线</span>
        <span class="rfc-tag mono-sm">${escHtml(page.sourceDoc)}</span>
        <span class="rfc-tag">已掌握 ${doneCount} / ${topics.length}</span>
      </div>
      <h1>${escHtml(page.title)}</h1>
      <p>${page.lead || ""}</p>
      <div class="kpi-row">
        <div class="kpi-box">
          <div class="kpi-val" style="color:${track.color}">${topics.length}</div>
          <div class="kpi-lbl">本级独立专题页面</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--ok)">${stepSum}</div>
          <div class="kpi-lbl">逐跳报文演变步骤</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--proto)">${dualCount}</div>
          <div class="kpi-lbl">双平面控制/数据图</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--accent)">${cmdSum}</div>
          <div class="kpi-lbl">主配置 VRP 命令</div>
        </div>
      </div>
    </div>

    <div class="ov-section-title">
      <span><span class="nav-dot" style="background:${track.color}"></span>本级全部 ${topics.length} 篇专题（含拓扑预览）</span>
      <span class="card-sub">点击卡片进入独立交互实验室</span>
    </div>
    <div class="ov-grid">
      ${topics.map((t) => renderTopicCard(ctx, state, t, { withThumb: true })).join("")}
    </div>

    ${
      page.blocks && page.blocks.length
        ? `<section class="card" style="margin-top:22px">
            <div class="card-head">
              <div class="card-title-group">
                <span class="card-step-num">≡</span>
                <h2 class="card-title">路线规划、学习顺序与原始文档说明</h2>
              </div>
              <span class="card-sub mono-sm">${escHtml(page.sourceDoc)}</span>
            </div>
            <div class="card-body">${renderBlocks(page.blocks)}</div>
          </section>`
        : ""
    }

    <div class="topic-pager">
      ${
        prevTr
          ? `<a class="pager-btn" href="${escHtml(makeRouteHref(ctx, prevTr.route))}" data-route-link="${escHtml(prevTr.route)}">
              <span class="pager-dir">← 上一级路线</span>
              <span class="pager-name">${escHtml(prevTr.label)}</span>
            </a>`
          : `<a class="pager-btn" href="${escHtml(makeRouteHref(ctx, "index.html"))}" data-route-link="index.html">
              <span class="pager-dir">← 返回</span>
              <span class="pager-name">全站知识总览门户</span>
            </a>`
      }
      ${
        nextTr
          ? `<a class="pager-btn next" href="${escHtml(makeRouteHref(ctx, nextTr.route))}" data-route-link="${escHtml(nextTr.route)}">
              <span class="pager-dir">下一级路线 →</span>
              <span class="pager-name">${escHtml(nextTr.label)}</span>
            </a>`
          : `<a class="pager-btn next" href="${escHtml(makeRouteHref(ctx, "runbooks/index.html"))}" data-route-link="runbooks/index.html">
              <span class="pager-dir">继续排障实战 →</span>
              <span class="pager-name">高频排障速查中心</span>
            </a>`
      }
    </div>
  `;
}

export function renderRunbooksView(ctx, state, page) {
  const m = ctx.manifest;
  const tokens = state.runbookQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const trFilter = state.runbookTrack;
  const topicFaultStep = new Map(m.topics.map((t) => [t.id, t.faultStep]));

  const rows = m.runbookMatrix.filter((r) => {
    if (trFilter !== "ALL" && r.track !== trFilter) return false;
    return matchesSearch(`${r.track} ${r.label} ${r.topicId} ${r.symptom} ${r.breakpoint} ${r.cmd}`, tokens);
  });

  return `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="track-badge" style="background:var(--fault-soft);color:var(--fault)">排障速查 · RUNBOOKS</span>
        <span class="rfc-tag mono-sm">${escHtml(page.sourceDoc)}</span>
      </div>
      <h1>${escHtml(page.title)}</h1>
      <p>${page.lead || ""}</p>
    </div>

    <section class="card">
      <div class="card-head">
        <div class="filter-bar">
          <input id="runbook-search" class="inline-search" type="search" value="${escHtml(state.runbookQuery)}"
            placeholder="按故障现象、协议字段、状态机或 display 命令过滤..." autocomplete="off" />
          <div class="speed-group" role="group" aria-label="级别筛选">
            ${["ALL", "HCIA", "HCIP", "HCIE"]
              .map(
                (k) =>
                  `<button type="button" class="speed-btn ${trFilter === k ? "active" : ""}" data-action="rb-track" data-track="${k}">${k === "ALL" ? "全部" : k}</button>`
              )
              .join("")}
          </div>
        </div>
        <span class="card-sub mono-sm">显示 ${rows.length} / ${m.runbookMatrix.length} 条</span>
      </div>
      <div class="card-body">
        ${
          rows.length
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width:68px">级别</th>
                      <th style="width:170px">协议专题</th>
                      <th>典型故障现象</th>
                      <th>命中截断点与关键字段</th>
                      <th>首选华为 VRP 命令</th>
                      <th style="width:142px">快捷操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map((r) => {
                        const fStep = topicFaultStep.get(r.topicId) ?? 0;
                        const fQuery = `mode=fault&step=${fStep}`;
                        const fHref = makeRouteHref(ctx, r.route, fQuery);
                        const tHref = makeRouteHref(ctx, r.route);
                        return `
                          <tr>
                            <td><span class="track-badge track-${r.track}">${r.track}</span></td>
                            <td><a class="doc-link" href="${escHtml(tHref)}" data-route-link="${escHtml(r.route)}"><strong>${escHtml(r.label)}</strong></a></td>
                            <td>${r.symptom}</td>
                            <td>${r.breakpoint}</td>
                            <td><code>${escHtml(r.cmd)}</code></td>
                            <td>
                              <div class="rb-actions">
                                <button type="button" class="cli-act-btn" data-action="copy-cmd" data-cmd="${escHtml(r.cmd)}">复制</button>
                                <a class="jump-fault-btn" href="${escHtml(fHref)}" data-route-link="${escHtml(r.route)}" data-route-query="${escHtml(fQuery)}">模拟故障</a>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="nav-empty">没有匹配“${escHtml(state.runbookQuery)}”的故障条目</div>`
        }
      </div>
    </section>

    ${page.blocks && page.blocks.length ? `<section class="card" style="margin-top:18px"><div class="card-body">${renderBlocks(page.blocks)}</div></section>` : ""}
  `;
}

export function renderPostersView(ctx, state, page) {
  const m = ctx.manifest;
  const plane = state.posterPlane;
  const trFilter = state.posterTrack;
  const singleCount = m.topics.filter((t) => !t.dualPlane).length;
  const dualCount = m.topics.filter((t) => t.dualPlane).length;

  const list = m.topics.filter((t) => {
    if (plane === "single" && t.dualPlane) return false;
    if (plane === "dual" && !t.dualPlane) return false;
    if (trFilter !== "ALL" && t.track !== trFilter) return false;
    return true;
  });

  const bonusHtml =
    ctx.mode === "mpa" && Array.isArray(m.fullscreenPosters) && m.fullscreenPosters.length
      ? `
        <div class="ov-section-title" style="margin-top:24px">
          <span>独立全屏离线海报（适合投屏与录屏）</span>
          <span class="card-sub">新标签页打开完整静态 HTML 海报</span>
        </div>
        <div class="hub-card-grid">
          ${m.fullscreenPosters
            .map(
              (fp) => `
              <a class="hub-card" href="${escHtml(ctx.basePath + fp.file)}" target="_blank" rel="noopener" style="--hub-accent:var(--ok)">
                <div class="hub-card-top">
                  <strong>${escHtml(fp.title)}</strong>
                  <span class="rfc-tag mono-sm">${escHtml(fp.size)} · ↗</span>
                </div>
                <div class="hub-card-desc">${escHtml(fp.desc)}</div>
              </a>
            `
            )
            .join("")}
        </div>
      `
      : `
        <div class="prose-quote" style="margin-top:20px">
          另外附带 2 份零依赖独立全屏投屏海报（三协议实时报文数据流动全景海报 139 KB、数通动态拓扑与故障排障流程图海报 127 KB），已随完整项目压缩包一并提供（位于 <code>public/posters/</code> 与 <code>offline-pages/posters/</code>）。
        </div>
      `;

  return `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="plane-tag">动态拓扑画廊 · POSTERS</span>
        <span class="rfc-tag mono-sm">${escHtml(page.sourceDoc)}</span>
      </div>
      <h1>${escHtml(page.title)}</h1>
      <p>${page.lead || ""}</p>
    </div>

    <div class="poster-toolbar">
      <div class="speed-group" role="group" aria-label="平面类型筛选">
        <button type="button" class="speed-btn ${plane === "all" ? "active" : ""}" data-action="poster-plane" data-plane="all">全部 (${m.topics.length})</button>
        <button type="button" class="speed-btn ${plane === "single" ? "active" : ""}" data-action="poster-plane" data-plane="single">单平面 (${singleCount})</button>
        <button type="button" class="speed-btn ${plane === "dual" ? "active" : ""}" data-action="poster-plane" data-plane="dual">双平面 (${dualCount})</button>
      </div>
      <div class="speed-group" role="group" aria-label="级别筛选">
        ${["ALL", "HCIA", "HCIP", "HCIE"]
          .map(
            (k) =>
              `<button type="button" class="speed-btn ${trFilter === k ? "active" : ""}" data-action="poster-track" data-track="${k}">${k === "ALL" ? "全部级别" : k}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="poster-grid">
      ${list
        .map((t) => {
          const tHref = makeRouteHref(ctx, t.route);
          const fQuery = `mode=fault&step=${t.faultStep}`;
          const fHref = makeRouteHref(ctx, t.route, fQuery);
          return `
            <article class="poster-card">
              <div class="ov-card-top">
                <span class="track-badge track-${t.track}">${t.track} · #${String(t.num).padStart(2, "0")}</span>
                <span class="ov-card-flags">
                  ${t.dualPlane ? '<span class="nav-dual">双平面 · 6 步</span>' : `<span class="rfc-tag">单平面 · ${t.stepCount} 步</span>`}
                </span>
              </div>
              <a class="poster-thumb-link" href="${escHtml(tHref)}" data-route-link="${escHtml(t.route)}" aria-label="打开 ${escHtml(t.navLabel)} 交互流程图">
                <div class="poster-thumb">${renderMiniFlowSvg(t)}</div>
              </a>
              <div class="ov-card-title">${escHtml(t.flowTitle)}</div>
              <div class="poster-steps">
                ${(t.stepShorts || [])
                  .map((s, idx) => `<span class="poster-step-chip ${idx === t.faultStep ? "is-f" : ""}">${escHtml(s)}</span>`)
                  .join("")}
              </div>
              <div class="poster-card-actions">
                <a class="ctrl-btn primary poster-open-btn" href="${escHtml(tHref)}" data-route-link="${escHtml(t.route)}">打开交互流程图 →</a>
                <a class="jump-fault-btn" href="${escHtml(fHref)}" data-route-link="${escHtml(t.route)}" data-route-query="${escHtml(fQuery)}">⚠ 故障点</a>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>

    ${bonusHtml}
  `;
}

export function renderDocView(ctx, _state, page) {
  return `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="track-badge track-HCIP">规范文档 · SCHEMA</span>
        <span class="rfc-tag mono-sm">${escHtml(page.sourceDoc)}</span>
        <span class="rfc-tag mono-sm">${escHtml(page.route)}</span>
      </div>
      <h1>${escHtml(page.title)}</h1>
      <p>${page.lead || ""}</p>
    </div>

    <section class="card">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num">§</span>
          <h2 class="card-title">${escHtml(page.metaTitle || page.title)}</h2>
        </div>
        <a class="section-more-link" href="${escHtml(makeRouteHref(ctx, "index.html"))}" data-route-link="index.html">返回首页门户 →</a>
      </div>
      <div class="card-body">
        ${renderBlocks(page.blocks)}
      </div>
    </section>
  `;
}

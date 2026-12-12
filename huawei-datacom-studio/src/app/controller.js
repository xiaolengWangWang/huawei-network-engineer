import {
  applyThemeToDom,
  copyText,
  escHtml,
  isThemeMenuOpen,
  makeRouteHref,
  rewriteDocLinks,
  setThemeMenuOpen,
  showToast,
} from "../lib/dom.js";
import { formatPlainInline, getPlainGuide } from "../lib/plainGuides.js";
import {
  exportProgressJson,
  getThemeMeta,
  loadAutoRefresh24h,
  loadLastRefreshAt,
  loadMastered,
  loadNotes,
  loadShowComments,
  loadTheme,
  parseImportedProgress,
  saveAutoRefresh24h,
  saveLastRefreshAt,
  saveMastered,
  saveNote,
  saveShowComments,
  saveTheme,
  THEME_ORDER,
} from "../lib/storage.js";
import { renderFlowCard, startPacketFlight } from "../components/flowDiagram.js";
import { getStepCliTabs, renderPacketInspector } from "../components/packetInspector.js";
import { destroyPlainAnalogyAnims, initPlainAnalogyAnims } from "../components/plainAnalogyAnim.js";
import { renderTheorySections } from "../components/theoryPanel.js";
import {
  buildPaletteEntries,
  renderPaletteModal,
  renderSidebarNav,
  renderTopbarMeta,
} from "../components/shell.js";
import {
  buildHomeRefreshCopy,
  renderDocView,
  renderHomeLabsSection,
  renderHomeView,
  renderPostersView,
  renderRunbooksView,
  renderTrackView,
} from "../components/hubViews.js";
import {
  ccCompleteChapter,
  ccExportLabNotes,
  ccGetTopbarInfo,
  ccParseHash,
  ccRecordQuizAnswer,
  ccSetLevel,
  ccSetQuery,
  ccSubmitQuiz,
  ccUpdateLabNotes,
  renderFocusedCourseView,
} from "../components/courseCenter.js";

function parseQueryString(raw) {
  const out = {};
  const clean = String(raw || "").replace(/^\?/, "");
  if (!clean) return out;
  for (const part of clean.split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const k = decodeURIComponent(eq >= 0 ? part.slice(0, eq) : part);
    const v = decodeURIComponent(eq >= 0 ? part.slice(eq + 1) : "");
    out[k] = v;
  }
  return out;
}

function parseHashRoute(ctx, hashStr) {
  const raw = String(hashStr || "").replace(/^#/, "");
  if (!raw) {
    return { route: ctx.defaultRoute, query: {} };
  }
  if (raw === "overview") {
    return { route: "index.html", query: {} };
  }
  if (ccParseHash(ctx, hashStr)) {
    return { route: "index.html", query: {} };
  }
  if (raw.startsWith("topic/")) {
    const tid = raw.slice(6).split("?")[0];
    const found = ctx.manifest.topics.find((t) => t.id === tid);
    if (found) return { route: found.route, query: {} };
  }
  const qIdx = raw.indexOf("?");
  const routePart = (qIdx >= 0 ? raw.slice(0, qIdx) : raw).replace(/^\/+/, "");
  const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : "";
  const valid =
    routePart === "index.html" ||
    Boolean(ctx.topicsByRoute && ctx.topicsByRoute[routePart]) ||
    Boolean(ctx.pagesByRoute && ctx.pagesByRoute[routePart]);
  return {
    route: valid ? routePart : ctx.defaultRoute,
    query: parseQueryString(queryPart),
  };
}

function findShortestDiagPath(diag, targetId) {
  if (targetId === diag.start) return [diag.start];
  const queue = [[diag.start]];
  const seen = new Set([diag.start]);
  while (queue.length) {
    const p = queue.shift();
    const u = p[p.length - 1];
    for (const e of diag.edges) {
      if (e.from !== u || seen.has(e.to)) continue;
      const next = [...p, e.to];
      if (e.to === targetId) return next;
      seen.add(e.to);
      queue.push(next);
    }
  }
  return [diag.start, targetId];
}

export function renderTopicPage(ctx, topic, state) {
  const list = ctx.manifest.topics;
  const idx = list.findIndex((t) => t.id === topic.id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx < list.length - 1 ? list[idx + 1] : null;
  const done = state.masteredIds.has(topic.id);
  const noteLen = ((state.notes && state.notes[topic.id]) || "").trim().length;

  const tabs = [
    { id: "all", label: "综合学习视图" },
    { id: "lab", label: "仅动态流程图与报文" },
    { id: "theory", label: "核心理论与拓扑" },
    { id: "fields", label: "逐字段解析表" },
    { id: "cli", label: `VRP 配置 (${topic.cliTabs.length})` },
    { id: "tshoot", label: "排障决策树与自测" },
    { id: "notes", label: noteLen ? "归档与笔记 ●" : "归档与笔记" },
  ];

  const showLab = state.sectionFilter === "all" || state.sectionFilter === "lab";
  const trackMeta = ctx.manifest.tracks.find((tr) => tr.id === topic.track);
  const trackHref = makeRouteHref(ctx, trackMeta ? trackMeta.route : "index.html");

  return `
    <div class="topic-hero">
      <div class="hero-top">
        <div style="min-width:0;flex:1">
          <div class="hero-meta">
            <a class="track-badge track-${topic.track} badge-link" href="${escHtml(trackHref)}" data-route-link="${escHtml(trackMeta ? trackMeta.route : "index.html")}">${topic.track} · #${String(topic.num).padStart(2, "0")}</a>
            ${topic.flow.dualPlane ? '<span class="plane-tag">双平面动画 · 控制面 + 数据面</span>' : ""}
            ${(topic.rfc || []).map((r) => `<span class="rfc-tag">${escHtml(r)}</span>`).join("")}
            <span class="rfc-tag mono-sm desktop-only" title="对应 Markdown 源文件">${escHtml(topic.sourceDoc)}</span>
          </div>
          <h1 class="topic-title">${escHtml(topic.title)}</h1>
        </div>
        <div class="hero-actions">
          <button type="button" class="ctrl-btn print-btn desktop-only" data-action="print-page" title="打印或另存为 PDF">打印</button>
          <button type="button" class="master-btn ${done ? "done" : ""}" data-action="toggle-master">
            <span>${done ? "✓" : "○"}</span>
            <span>${done ? "已掌握" : "标记已掌握"}</span>
          </button>
        </div>
      </div>
      <div class="core-callout"><span class="core-kicker">核心结论</span>${topic.core}</div>
      ${(() => {
        const pg = getPlainGuide(topic.id);
        if (!pg || !pg.tldr) return "";
        return `<div class="plain-hero-callout"><span class="plain-hero-kicker">说人话</span><span>${formatPlainInline(pg.tldr)}</span></div>`;
      })()}
      ${(() => {
        const links = (ctx.courseBacklinks && ctx.courseBacklinks[topic.route]) || [];
        if (!links.length) return "";
        return `<div class="topic-course-links">
          <span class="topic-course-lbl">关联场景主课：</span>
          ${links
            .map((c) => {
              const chref = ctx.mode === "mpa" ? `${ctx.basePath}index.html#${c.id}/1` : `#${c.id}/1`;
              return `<a class="topic-course-pill" href="${escHtml(chref)}" data-course-hash="${escHtml(c.id)}/1">${escHtml(c.level)} · ${escHtml(c.title)} →</a>`;
            })
            .join("")}
        </div>`;
      })()}
    </div>

    <div class="section-tabs" role="tablist" aria-label="视图切换">
      ${tabs
        .map(
          (tb) =>
            `<button type="button" class="sec-tab ${state.sectionFilter === tb.id ? "active" : ""}" data-action="section-tab" data-section="${tb.id}">${escHtml(tb.label)}</button>`
        )
        .join("")}
    </div>

    ${showLab ? `<div id="flow-card-slot">${renderFlowCard(topic, state)}</div>` : ""}
    <div id="theory-sections-slot">${renderTheorySections(topic, state)}</div>

    <div class="topic-pager">
      ${
        prev
          ? `<a class="pager-btn" href="${escHtml(makeRouteHref(ctx, prev.route))}" data-route-link="${escHtml(prev.route)}">
              <span class="pager-dir">← 上一个知识点（${prev.track}）</span>
              <span class="pager-name">${escHtml(prev.navLabel)}</span>
            </a>`
          : `<a class="pager-btn" href="${escHtml(makeRouteHref(ctx, "index.html"))}" data-route-link="index.html">
              <span class="pager-dir">← 返回门户</span>
              <span class="pager-name">全站 26 文档总览</span>
            </a>`
      }
      ${
        next
          ? `<a class="pager-btn next" href="${escHtml(makeRouteHref(ctx, next.route))}" data-route-link="${escHtml(next.route)}">
              <span class="pager-dir">下一个知识点（${next.track}） →</span>
              <span class="pager-name">${escHtml(next.navLabel)}</span>
            </a>`
          : `<a class="pager-btn next" href="${escHtml(makeRouteHref(ctx, "runbooks/index.html"))}" data-route-link="runbooks/index.html">
              <span class="pager-dir">进入排障实战 →</span>
              <span class="pager-name">高频排障速查中心</span>
            </a>`
      }
    </div>
  `;
}

export function mountStudioApp(ctx) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => _bootStudioApp(ctx), { once: true });
    return;
  }
  _bootStudioApp(ctx);
}

function _bootStudioApp(ctx) {
  const initialQuery =
    ctx.mode === "mpa"
      ? parseQueryString(window.location.search)
      : parseHashRoute(ctx, window.location.hash).query;

  const initialRoute =
    ctx.mode === "mpa"
      ? ctx.route
      : parseHashRoute(ctx, window.location.hash).route;

  const state = {
    currentRoute: initialRoute,
    courseViewName: "",
    sectionFilter: "all",
    trackFilter: "ALL",
    searchQuery: "",
    runbookQuery: "",
    runbookTrack: "ALL",
    posterPlane: "all",
    posterTrack: "ALL",
    stepIdx: 0,
    isFault: false,
    isPlaying: false,
    speed: 1,
    flowView: "topo",
    flowShowAll: false,
    flowShowPacket: true,
    flowExpanded: false,
    activeSegmentIdx: null,
    activeFieldIdx: null,
    showStepMatrix: false,
    stepCliTab: "vrp5",
    fullCliTabByTopic: {},
    showComments: loadShowComments(),
    diagPathByTopic: {},
    openQaByTopic: {},
    masteredIds: loadMastered(),
    notes: loadNotes(),
    theme: loadTheme(),
    sidebarOpen: false,
    paletteOpen: false,
    paletteQuery: "",
    paletteIdx: 0,
    autoRefresh24h: loadAutoRefresh24h(),
    lastRefreshAt: loadLastRefreshAt(),
    reloadOnSyncDone: false,
    lastTriggerWasAuto: false,
    backupOpen: false,
    syncOpen: false,
    sync: {
      available: null,
      running: false,
      status: "idle",
      branch: "main",
      defaultBranch: "main",
      branchTouched: false,
      force: false,
      lastCommit: "",
      finishedAt: "",
      logs: [],
      errorMsg: "",
    },
    confirmReset: false,
  };

  let stopFlight = null;
  let playTimer = null;
  let noteTimer = null;
  let syncPollTimer = null;
  let isComposing = false;

  const validTopicIds = new Set(ctx.manifest.topics.map((t) => t.id));

  function getActiveDescriptor() {
    if (ctx.mode === "mpa") {
      return {
        route: ctx.route,
        type: ctx.pageType,
        topic: ctx.topic || null,
        page: ctx.page || null,
      };
    }
    const r = state.currentRoute;
    if (r === "index.html") {
      return { route: "index.html", type: "home", topic: null, page: null };
    }
    if (ctx.topicsByRoute && ctx.topicsByRoute[r]) {
      return { route: r, type: "topic", topic: ctx.topicsByRoute[r], page: null };
    }
    const pg = ctx.pagesByRoute && ctx.pagesByRoute[r];
    if (pg) {
      return { route: r, type: pg.type, topic: null, page: pg };
    }
    return { route: "index.html", type: "home", topic: null, page: null };
  }

  function applyQueryToTopic(topic, queryObj) {
    if (!topic) return;
    const len = topic.flow.steps.length;
    const hasStep = queryObj && queryObj.step !== undefined && queryObj.step !== "";
    const faultMode = queryObj && (queryObj.mode === "fault" || queryObj.fault === "1");
    state.isFault = Boolean(faultMode);
    if (hasStep) {
      const n = parseInt(queryObj.step, 10);
      state.stepIdx = Number.isNaN(n) ? 0 : Math.max(0, Math.min(len - 1, n));
    } else if (faultMode) {
      state.stepIdx = topic.flow.faultStep;
    } else if (topic.id === "vlan" && ctx.defaultStep !== undefined && !queryObj.reset) {
      state.stepIdx = Math.min(ctx.defaultStep, len - 1);
    } else if (topic.id === "vlan" && ctx.mode === "mpa") {
      state.stepIdx = Math.min(1, len - 1);
    } else {
      state.stepIdx = 0;
    }
    state.isPlaying = false;
    state.activeSegmentIdx = null;
    state.activeFieldIdx = null;
    if (faultMode && state.sectionFilter !== "all" && state.sectionFilter !== "lab") {
      state.sectionFilter = "all";
    }
  }

  function stopAnimations() {
    if (stopFlight) {
      stopFlight();
      stopFlight = null;
    }
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    destroyPlainAnalogyAnims();
  }

  function setSidebarOpen(open) {
    state.sidebarOpen = open;
    document.getElementById("sidebar")?.classList.toggle("open", open);
    document.getElementById("sidebar-backdrop")?.classList.toggle("open", open);
  }

  function autoSyncStepCliTab(topic) {
    const step = topic.flow.steps[state.stepIdx];
    if (!step) return;
    const faultActive = state.isFault && state.stepIdx === topic.flow.faultStep;
    const tabs = getStepCliTabs(step, faultActive);
    if (faultActive && tabs.some((t) => t.key === "fault")) {
      state.stepCliTab = "fault";
    } else if (!tabs.some((t) => t.key === state.stepCliTab)) {
      state.stepCliTab = tabs[0]?.key || "vrp5";
    }
  }

  function clearHexHover() {
    const box = document.getElementById("hex-box");
    if (!box) return;
    box.querySelectorAll(".hex-hover, .hex-hover-fault").forEach((el) => {
      el.classList.remove("hex-hover", "hex-hover-fault");
    });
  }

  function applyHexHover(idxCsv, isFault) {
    clearHexHover();
    if (!idxCsv) return;
    const box = document.getElementById("hex-box");
    if (!box) return;
    const cls = isFault ? "hex-hover-fault" : "hex-hover";
    for (const part of idxCsv.split(",")) {
      if (!part) continue;
      const tok = box.querySelector(`.hex-tok[data-tok-idx="${part}"]`);
      if (tok) tok.classList.add(cls);
    }
  }

  function mountInspector(topic) {
    const slot = document.getElementById("packet-inspector-slot");
    if (slot) {
      slot.innerHTML = renderPacketInspector(topic, state);
    }
  }

  function syncPlayTimer() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    const desc = getActiveDescriptor();
    if (!state.isPlaying || desc.type !== "topic" || !desc.topic) return;
    const topic = desc.topic;
    const intervalMs = Math.max(1850, Math.round(2900 / state.speed));
    playTimer = setInterval(() => {
      const len = topic.flow.steps.length;
      state.stepIdx = (state.stepIdx + 1) % len;
      state.activeSegmentIdx = null;
      state.activeFieldIdx = null;
      autoSyncStepCliTab(topic);
      rerenderFlowOnly();
    }, intervalMs);
  }

  function rerenderTheoryOnly() {
    const desc = getActiveDescriptor();
    if (desc.type !== "topic" || !desc.topic) return;
    const slot = document.getElementById("theory-sections-slot");
    if (!slot) {
      renderMain();
      return;
    }
    slot.innerHTML = renderTheorySections(desc.topic, state);
    initPlainAnalogyAnims(slot);
    rewriteDocLinks(slot, ctx);
  }

  function rerenderFlowOnly() {
    const desc = getActiveDescriptor();
    if (desc.type !== "topic" || !desc.topic) return;
    const slot = document.getElementById("flow-card-slot");
    if (!slot) {
      renderMain();
      return;
    }
    if (stopFlight) {
      stopFlight();
      stopFlight = null;
    }
    slot.innerHTML = renderFlowCard(desc.topic, state);
    mountInspector(desc.topic);
    stopFlight = startPacketFlight();
    syncPlayTimer();
  }

  function renderMain() {
    stopAnimations();
    const main = document.getElementById("main-content");
    if (!main) return;
    const desc = getActiveDescriptor();
    const homeHref = makeRouteHref(ctx, "index.html");

    state.courseViewName = "";
    let scrollOpenLesson = false;
    if (desc.type === "home") {
      const ccParsed = !state.searchQuery.trim() ? ccParseHash(ctx, window.location.hash) : null;
      if (ccParsed) {
        state.courseViewName = ccParsed.view;
        const info = ccGetTopbarInfo(ctx, ccParsed);
        renderTopbarMeta(ctx, {
          crumbHtml: info.crumbHtml,
          route: info.route,
          sourceDoc: info.sourceDoc,
        });
        document.title = info.title;
        const labsMarkup = ccParsed.view === "labs" ? renderHomeLabsSection(ctx, state) : "";
        main.innerHTML = renderFocusedCourseView(ctx, state, ccParsed, labsMarkup);
        scrollOpenLesson = ccParsed.view === "study" && ccParsed.lesson !== undefined;
      } else {
        const pc = ctx.manifest.pageCount;
        renderTopbarMeta(ctx, {
          crumbHtml: "<span>/</span> <strong>一站式学习中心 · 融合总览</strong>",
          route: "index.html",
          sourceDoc: "docs/index.md",
        });
        document.title = `华为数通一站式学习中心 · 12 门主课 × ${pc} 页协议实验室`;
        main.innerHTML = renderHomeView(ctx, state);
      }
    } else if (desc.type === "track" && desc.page) {
      renderTopbarMeta(ctx, {
        crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-route-link="index.html">首页</a> <span>/</span> <strong>${escHtml(desc.page.track)} 路线</strong>`,
        route: desc.route,
        sourceDoc: desc.page.sourceDoc,
      });
      if (ctx.mode === "single") {
        document.title = `${desc.page.title} · 华为数通实验室`;
      }
      main.innerHTML = renderTrackView(ctx, state, desc.page);
    } else if (desc.type === "runbooks" && desc.page) {
      renderTopbarMeta(ctx, {
        crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-route-link="index.html">首页</a> <span>/</span> <strong>高频排障速查中心</strong>`,
        route: desc.route,
        sourceDoc: desc.page.sourceDoc,
      });
      if (ctx.mode === "single") {
        document.title = `${desc.page.title} · 华为数通实验室`;
      }
      main.innerHTML = renderRunbooksView(ctx, state, desc.page);
    } else if (desc.type === "posters" && desc.page) {
      renderTopbarMeta(ctx, {
        crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-route-link="index.html">首页</a> <span>/</span> <strong>动态流程图画廊</strong>`,
        route: desc.route,
        sourceDoc: desc.page.sourceDoc,
      });
      if (ctx.mode === "single") {
        document.title = `${desc.page.title} · 华为数通实验室`;
      }
      main.innerHTML = renderPostersView(ctx, state, desc.page);
    } else if (desc.type === "doc" && desc.page) {
      renderTopbarMeta(ctx, {
        crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-route-link="index.html">首页</a> <span>/</span> <strong>文档写作规范</strong>`,
        route: desc.route,
        sourceDoc: desc.page.sourceDoc,
      });
      if (ctx.mode === "single") {
        document.title = `${desc.page.title} · 华为数通实验室`;
      }
      main.innerHTML = renderDocView(ctx, state, desc.page);
    } else if (desc.type === "topic" && desc.topic) {
      const topic = desc.topic;
      const trackMeta = ctx.manifest.tracks.find((tr) => tr.id === topic.track);
      const trackHref = makeRouteHref(ctx, trackMeta ? trackMeta.route : "index.html");
      autoSyncStepCliTab(topic);
      renderTopbarMeta(ctx, {
        crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(trackHref)}" data-route-link="${escHtml(trackMeta ? trackMeta.route : "index.html")}">${escHtml(topic.track)}</a> <span>/</span> <strong>${escHtml(topic.navLabel)}</strong>`,
        route: desc.route,
        sourceDoc: topic.sourceDoc,
      });
      if (ctx.mode === "single") {
        document.title = `${topic.navLabel} · ${topic.track} · 华为数通实验室`;
      }
      main.innerHTML = renderTopicPage(ctx, topic, state);
      if (state.sectionFilter === "all" || state.sectionFilter === "lab") {
        mountInspector(topic);
        stopFlight = startPacketFlight();
        syncPlayTimer();
      }
      initPlainAnalogyAnims(main);
    }

    rewriteDocLinks(main, ctx);
    renderSidebarNav(ctx, state);
    if (scrollOpenLesson) {
      const opened = main.querySelector(".cc-article details[open]");
      if (opened && typeof opened.scrollIntoView === "function") {
        opened.scrollIntoView({ block: "center" });
      }
    }
  }

  function openCourseHash(courseHash) {
    const cleanHash = String(courseHash || "catalog").replace(/^#/, "");
    state.paletteOpen = false;
    state.backupOpen = false;
    state.confirmReset = false;
    state.flowExpanded = false;
    if (state.searchQuery) {
      state.searchQuery = "";
      const si = document.getElementById("topic-search");
      if (si) si.value = "";
    }
    renderPaletteModal(ctx, state);
    setSidebarOpen(false);
    if (ctx.mode === "mpa" && ctx.pageType !== "home") {
      window.location.href = `${ctx.basePath}index.html#${cleanHash}`;
      return;
    }
    state.currentRoute = "index.html";
    const target = `#${cleanHash}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      renderMain();
      window.scrollTo({ top: 0 });
    }
  }

  function goHomeOverview() {
    state.paletteOpen = false;
    state.backupOpen = false;
    state.confirmReset = false;
    state.flowExpanded = false;
    renderPaletteModal(ctx, state);
    setSidebarOpen(false);
    if (ctx.mode === "mpa" && ctx.pageType === "home") {
      if (window.location.hash) {
        try {
          history.pushState(null, "", window.location.pathname + window.location.search);
        } catch {
          window.location.hash = "";
        }
      }
      renderMain();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigateTo("index.html", "");
  }

  function navigateTo(route, queryStr = "") {
    const clean = String(route || "index.html").replace(/^\/+/, "");
    const q = String(queryStr || "").replace(/^\?/, "");
    state.paletteOpen = false;
    state.backupOpen = false;
    state.confirmReset = false;
    state.flowExpanded = false;
    renderPaletteModal(ctx, state);
    setSidebarOpen(false);

    if (ctx.mode === "mpa") {
      window.location.href = makeRouteHref(ctx, clean, q);
      return;
    }

    state.currentRoute = clean;
    state.sectionFilter = "all";
    const desc = getActiveDescriptor();
    if (desc.type === "topic" && desc.topic) {
      applyQueryToTopic(desc.topic, parseQueryString(q));
    }
    try {
      const nextHash = `#/${clean}${q ? `?${q}` : ""}`;
      if (window.location.hash !== nextHash) {
        history.pushState(null, "", nextHash);
      }
    } catch {
      // Ignore restricted history state
    }
    renderMain();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updatePaletteListOnly() {
    const box = document.getElementById("palette-results");
    if (!box) return;
    const items = buildPaletteEntries(ctx, state.paletteQuery);
    state.paletteIdx = Math.min(Math.max(0, state.paletteIdx), Math.max(0, items.length - 1));
    box.innerHTML = items.length
      ? items
          .map((it, idx) => {
            const href = it.courseHash
              ? (ctx.mode === "mpa" ? `${ctx.basePath}index.html#${it.courseHash}` : `#${it.courseHash}`)
              : makeRouteHref(ctx, it.route, it.query);
            const extraAttr = it.courseHash
              ? `data-course-hash="${escHtml(it.courseHash)}"`
              : `data-route-link="${escHtml(it.route)}" data-route-query="${escHtml(it.query)}"`;
            return `
              <a class="pal-item ${idx === state.paletteIdx ? "active" : ""}" href="${escHtml(href)}"
                ${extraAttr} data-pal-idx="${idx}">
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
    const activeEl = box.querySelector(".pal-item.active");
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }

  function updateSyncTopButton() {
    const btn = document.getElementById("btn-open-sync");
    if (!btn) return;
    const running = Boolean(state.sync.running);
    const updated = state.sync.status === "updated";
    btn.classList.toggle("is-syncing", running);
    btn.classList.toggle("is-updated", updated && !running);
    const lbl = btn.querySelector(".sync-btn-label");
    if (lbl) {
      lbl.textContent = running ? "更新中…" : updated ? "点击刷新" : "更新内容";
    }
    updateHomeRefreshUi();
  }

  function updateHomeRefreshUi() {
    if (!document.getElementById("home-refresh-bar")) return;
    const hr = buildHomeRefreshCopy(state);
    const dot = document.getElementById("home-refresh-dot");
    if (dot) dot.className = `hr-dot ${hr.dotCls}`;
    const titleEl = document.getElementById("home-refresh-title");
    if (titleEl) titleEl.textContent = hr.title;
    const metaEl = document.getElementById("home-refresh-meta");
    if (metaEl) metaEl.textContent = hr.meta;
    const tog = document.getElementById("btn-toggle-auto-refresh");
    if (tog) {
      tog.classList.toggle("active", hr.enabled);
      tog.setAttribute("aria-pressed", hr.enabled ? "true" : "false");
      tog.textContent = hr.enabled ? "24h 自动刷新：开" : "24h 自动刷新：关";
    }
    const rbtn = document.getElementById("btn-home-refresh");
    if (rbtn) {
      rbtn.disabled = hr.running;
      rbtn.classList.toggle("is-syncing", hr.running);
      const rl = rbtn.querySelector(".hr-refresh-lbl");
      if (rl) rl.textContent = hr.running ? "刷新中…" : "手动刷新";
    }
  }

  function isUserEditingText() {
    const el = document.activeElement;
    return Boolean(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable));
  }

  async function runRefreshCycle(isAuto) {
    if (state.sync.running) return;
    const now = Date.now();
    state.lastRefreshAt = now;
    saveLastRefreshAt(now);
    state.lastTriggerWasAuto = Boolean(isAuto);
    state.reloadOnSyncDone = true;
    updateHomeRefreshUi();

    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
      if (!isAuto) {
        showToast("当前为离线预览页，请在本机 http://127.0.0.1:8080 页面点击更新");
        openSyncModal();
      }
      return;
    }

    if (state.sync.available === null && !state.sync.branchTouched) {
      await fetchSyncStatus(false);
      if (state.sync.running) return;
      if (state.sync.available === false) {
        state.reloadOnSyncDone = false;
        if (!isAuto) {
          showToast("未连接到内置更新接口，请打开「分支与日志」查看");
          openSyncModal();
        }
        return;
      }
    }

    const branch = (state.sync.branch || state.sync.defaultBranch || "main").trim() || "main";
    state.sync.branch = branch;
    state.sync.errorMsg = "";
    state.sync.running = true;
    state.sync.status = "running";
    updateSyncTopButton();
    if (!isAuto) showToast(`正在检查 ${branch} 分支更新…`);

    try {
      const resp = await fetch("/__api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ branch, force: false }),
      });
      const ctype = resp.headers.get("content-type") || "";
      if (!ctype.includes("application/json")) {
        state.sync.running = false;
        state.sync.available = false;
        state.sync.status = "offline";
        state.reloadOnSyncDone = false;
        updateSyncTopButton();
        if (!isAuto || !isUserEditingText()) {
          window.location.reload();
        }
        return;
      }
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        state.sync.running = false;
        state.sync.status = "error";
        state.sync.errorMsg = (data && data.error) || `请求失败 (HTTP ${resp.status})`;
        state.reloadOnSyncDone = false;
        updateSyncTopButton();
        if (!isAuto) openSyncModal();
        return;
      }
      applySyncSnapshot(data, true);
    } catch {
      state.sync.running = false;
      state.sync.available = false;
      state.sync.status = "offline";
      state.reloadOnSyncDone = false;
      updateSyncTopButton();
      if (!isAuto || !isUserEditingText()) {
        window.location.reload();
      }
    }
  }

  function checkAutoRefreshDue() {
    updateHomeRefreshUi();
    if (!state.autoRefresh24h || state.sync.running) return;
    if (Date.now() - state.lastRefreshAt >= 24 * 60 * 60 * 1000) {
      if (isUserEditingText()) return;
      runRefreshCycle(true);
    }
  }

  function stopSyncPolling() {
    if (syncPollTimer) {
      clearTimeout(syncPollTimer);
      syncPollTimer = null;
    }
  }

  function applySyncSnapshot(data, announceFinish) {
    const wasRunning = Boolean(state.sync.running);
    state.sync.available = true;
    state.sync.running = Boolean(data.running);
    state.sync.status = data.status || (data.running ? "running" : "idle");
    if (data.defaultBranch) {
      state.sync.defaultBranch = data.defaultBranch;
    }
    if (!state.sync.branchTouched) {
      state.sync.branch = data.branch || data.defaultBranch || "main";
    }
    state.sync.lastCommit = data.lastCommit || "";
    state.sync.finishedAt = data.finishedAt || "";
    state.sync.logs = Array.isArray(data.logs) ? data.logs : [];
    state.sync.errorMsg = data.error || "";
    updateSyncTopButton();
    if (state.syncOpen) {
      renderPaletteModal(ctx, state);
      const pre = document.getElementById("sync-log-pre");
      if (pre) pre.scrollTop = pre.scrollHeight;
    }
    if (state.sync.running) {
      stopSyncPolling();
      syncPollTimer = setTimeout(() => fetchSyncStatus(true), 800);
    } else {
      stopSyncPolling();
      if (announceFinish && wasRunning) {
        const shouldReload = Boolean(state.reloadOnSyncDone);
        const wasAuto = Boolean(state.lastTriggerWasAuto);
        state.reloadOnSyncDone = false;
        state.lastTriggerWasAuto = false;
        state.lastRefreshAt = Date.now();
        saveLastRefreshAt(state.lastRefreshAt);
        updateHomeRefreshUi();
        if (state.sync.status === "updated") {
          if (shouldReload && (!wasAuto || !isUserEditingText())) {
            showToast("已拉取最新内容，正在刷新页面…");
            setTimeout(() => window.location.reload(), 550);
          } else {
            showToast("仓库内容已更新，点击「点击刷新」加载最新版");
          }
        } else if (state.sync.status === "up_to_date") {
          if (!wasAuto) showToast("已是最新版本，已重置 24 小时自动刷新计时");
        } else if (state.sync.status === "error") {
          if (shouldReload && !wasAuto && !state.syncOpen) {
            openSyncModal();
          } else if (!wasAuto) {
            showToast("同步未完成，请打开「分支与日志」查看原因");
          }
        }
      }
    }
  }

  async function fetchSyncStatus(announceFinish = false) {
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
      state.sync.available = false;
      state.sync.running = false;
      state.sync.status = "offline";
      state.sync.errorMsg = "";
      updateSyncTopButton();
      if (state.syncOpen) renderPaletteModal(ctx, state);
      return;
    }
    try {
      const resp = await fetch("/__api/sync/status", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const ctype = resp.headers.get("content-type") || "";
      if (!ctype.includes("application/json")) throw new Error("NOT_JSON");
      const data = await resp.json();
      if (!data || !data.ok) throw new Error((data && data.error) || "INVALID_STATUS");
      applySyncSnapshot(data, announceFinish);
    } catch {
      stopSyncPolling();
      state.sync.available = false;
      state.sync.running = false;
      state.sync.status = "offline";
      state.sync.errorMsg = "";
      updateSyncTopButton();
      if (state.syncOpen) renderPaletteModal(ctx, state);
    }
  }

  async function triggerSyncUpdate() {
    if (state.sync.running) return;
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
      state.sync.available = false;
      state.sync.status = "offline";
      renderPaletteModal(ctx, state);
      showToast("离线模式无法直接拉取，请复制命令到终端运行");
      return;
    }
    const branch = (state.sync.branch || state.sync.defaultBranch || "main").trim() || "main";
    state.sync.branch = branch;
    state.sync.branchTouched = true;
    state.sync.errorMsg = "";
    state.sync.running = true;
    state.sync.status = "running";
    updateSyncTopButton();
    if (state.syncOpen) renderPaletteModal(ctx, state);
    try {
      const resp = await fetch("/__api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ branch, force: Boolean(state.sync.force) }),
      });
      const ctype = resp.headers.get("content-type") || "";
      if (!ctype.includes("application/json")) {
        throw new Error("UNSUPPORTED_SERVER");
      }
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        state.sync.running = false;
        state.sync.status = "error";
        state.sync.errorMsg = (data && data.error) || `请求失败 (HTTP ${resp.status})`;
        updateSyncTopButton();
        if (state.syncOpen) renderPaletteModal(ctx, state);
        return;
      }
      applySyncSnapshot(data, true);
    } catch (err) {
      state.sync.running = false;
      if (err && err.message === "UNSUPPORTED_SERVER") {
        state.sync.available = false;
        state.sync.status = "offline";
        state.sync.errorMsg = "";
      } else {
        state.sync.status = "error";
        state.sync.errorMsg = "无法连接内置同步接口，请确认已使用 python3 serve.py 启动本地服务。";
      }
      updateSyncTopButton();
      if (state.syncOpen) renderPaletteModal(ctx, state);
    }
  }

  function openSyncModal() {
    state.paletteOpen = false;
    state.backupOpen = false;
    state.syncOpen = true;
    if (state.sync.available === null) {
      state.sync.status = "checking";
    }
    renderPaletteModal(ctx, state);
    fetchSyncStatus(false);
  }

  function openPalette() {
    state.backupOpen = false;
    state.syncOpen = false;
    state.paletteOpen = true;
    state.paletteQuery = "";
    state.paletteIdx = 0;
    renderPaletteModal(ctx, state);
    document.getElementById("palette-input")?.focus();
  }

  function openBackup() {
    state.paletteOpen = false;
    state.syncOpen = false;
    state.backupOpen = true;
    state.confirmReset = false;
    renderPaletteModal(ctx, state);
  }

  function closeModals() {
    if (!state.paletteOpen && !state.backupOpen && !state.syncOpen) return false;
    state.paletteOpen = false;
    state.backupOpen = false;
    state.syncOpen = false;
    state.confirmReset = false;
    renderPaletteModal(ctx, state);
    return true;
  }

  function getCliCopyPayload(group, key) {
    const desc = getActiveDescriptor();
    const topic = desc.topic;
    let code = "";
    let isEcho = false;
    if (topic && group === "step-cli") {
      const step = topic.flow.steps[state.stepIdx];
      const faultActive = state.isFault && state.stepIdx === topic.flow.faultStep;
      const found = getStepCliTabs(step, faultActive).find((t) => t.key === key);
      if (found) code = found.code;
    } else if (topic && group === "full-cli") {
      const tab = topic.cliTabs[Number(key)];
      if (tab) {
        code = tab.code;
        isEcho = tab.echo;
      }
    }
    if (!code) return "";
    if (!state.showComments && !isEcho) {
      return code
        .split("\n")
        .filter((ln) => !ln.trim().startsWith("#"))
        .join("\n");
    }
    return code;
  }

  function selectStep(stepNum) {
    const desc = getActiveDescriptor();
    if (desc.type !== "topic" || !desc.topic) return;
    const len = desc.topic.flow.steps.length;
    if (Number.isNaN(stepNum) || stepNum < 0 || stepNum >= len) return;
    state.stepIdx = stepNum;
    state.isPlaying = false;
    state.activeSegmentIdx = null;
    state.activeFieldIdx = null;
    autoSyncStepCliTab(desc.topic);
    rerenderFlowOnly();
  }

  // Initial state & paint
  applyThemeToDom(state.theme);
  const startDesc = getActiveDescriptor();
  if (startDesc.type === "topic" && startDesc.topic) {
    applyQueryToTopic(startDesc.topic, initialQuery);
  }
  try {
    renderMain();
  } catch (err) {
    const m = document.getElementById("main-content");
    if (m) {
      m.innerHTML = `<div class="ov-hero"><h1>页面渲染异常</h1><p>${escHtml(err && err.message ? err.message : String(err))}</p></div>`;
    }
  }

  // Global navigation delegate for course hashes and single-file hash mode
  document.addEventListener("click", (e) => {
    const ccLink = e.target.closest("a[data-course-hash]");
    if (ccLink) {
      if (ccLink.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      if (ctx.mode === "single" || ctx.pageType === "home") {
        e.preventDefault();
        openCourseHash(ccLink.dataset.courseHash);
      } else {
        setSidebarOpen(false);
      }
      return;
    }
    const link = e.target.closest("a[data-route-link], a[data-route]");
    if (!link) return;
    if (link.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    const route = link.dataset.routeLink || link.dataset.route || "index.html";
    const query = link.dataset.routeQuery || "";
    if (ctx.mode === "single") {
      e.preventDefault();
      navigateTo(route, query);
    } else if (ctx.pageType === "home" && route === "index.html" && !query) {
      e.preventDefault();
      goHomeOverview();
    } else {
      setSidebarOpen(false);
    }
  });

  // Shell controls
  const closeThemeMenu = (opts) => setThemeMenuOpen(false, opts);
  const selectTheme = (nextTheme) => {
    const meta = getThemeMeta(nextTheme);
    state.theme = meta.id;
    saveTheme(meta.id);
    applyThemeToDom(meta.id);
    closeThemeMenu();
    showToast(`已切换为${meta.label}主题`);
  };

  document.getElementById("btn-open-sidebar")?.addEventListener("click", () => {
    closeThemeMenu();
    setSidebarOpen(true);
  });
  document.getElementById("btn-close-sidebar")?.addEventListener("click", () => setSidebarOpen(false));
  document.getElementById("sidebar-backdrop")?.addEventListener("click", () => setSidebarOpen(false));
  document.getElementById("btn-open-sync")?.addEventListener("click", () => {
    closeThemeMenu();
    openSyncModal();
  });
  document.getElementById("btn-open-palette")?.addEventListener("click", () => {
    closeThemeMenu();
    openPalette();
  });
  document.getElementById("btn-open-backup")?.addEventListener("click", () => {
    closeThemeMenu();
    openBackup();
  });

  const goHome = () => goHomeOverview();
  document.getElementById("btn-view-overview")?.addEventListener("click", goHome);
  document.getElementById("btn-home-brand")?.addEventListener("click", goHome);

  document.getElementById("btn-theme")?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (e.shiftKey) {
      const idx = THEME_ORDER.indexOf(state.theme);
      selectTheme(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
      return;
    }
    setThemeMenuOpen(!isThemeMenuOpen(), { focusActive: e.detail === 0 });
  });

  document.getElementById("theme-menu")?.addEventListener("click", (e) => {
    const opt = e.target.closest("[data-theme-choice]");
    if (!opt) return;
    e.stopPropagation();
    selectTheme(opt.dataset.themeChoice);
  });

  document.getElementById("theme-menu")?.addEventListener("keydown", (e) => {
    const menu = document.getElementById("theme-menu");
    if (!menu) return;
    const opts = [...menu.querySelectorAll("[data-theme-choice]")];
    if (!opts.length) return;
    const cur = opts.indexOf(document.activeElement);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      opts[(cur + 1) % opts.length].focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      opts[(cur - 1 + opts.length) % opts.length].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      opts[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      opts[opts.length - 1].focus();
    } else if (e.key === "Tab") {
      closeThemeMenu();
    }
  });

  document.addEventListener("click", (e) => {
    if (isThemeMenuOpen() && !e.target.closest("#theme-picker")) {
      closeThemeMenu();
    }
  });

  const searchInput = document.getElementById("topic-search");
  let searchTimer;
  function applySearch() {
    clearTimeout(searchTimer);
    if (state.searchQuery === searchInput.value) return;
    state.searchQuery = searchInput.value;
    if (getActiveDescriptor().type === "home") {
      renderMain();
      window.scrollTo(0, 0);
    } else {
      renderSidebarNav(ctx, state);
    }
  }

  function clearSearch() {
    searchInput.value = "";
    applySearch();
    searchInput.focus();
  }

  searchInput?.addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    if (!event.isComposing) searchTimer = setTimeout(applySearch, 120);
  });
  searchInput?.addEventListener("compositionend", applySearch);
  searchInput?.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && searchInput.value) {
      event.preventDefault();
      event.stopPropagation();
      clearSearch();
    } else if (event.key === "Enter" && searchInput.value.trim()) {
      event.preventDefault();
      applySearch();
      const first = document.querySelector("#topic-nav [data-nav-topic]") ||
        document.querySelector("#topic-nav .hub-link");
      first?.click();
    }
  });
  document.getElementById("btn-clear-search")?.addEventListener("click", clearSearch);

  document.getElementById("track-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-track]");
    if (!btn) return;
    state.trackFilter = btn.dataset.track;
    if (getActiveDescriptor().type === "home") {
      ccSetLevel(ctx, state, state.trackFilter === "ALL" ? "全部" : state.trackFilter);
      renderMain();
    } else {
      renderSidebarNav(ctx, state);
    }
  });

  // Main interactive delegates
  const main = document.getElementById("main-content");
  main?.addEventListener("mouseover", (e) => {
    const row = e.target.closest("tr.field-row[data-hex-target]");
    if (!row) return;
    applyHexHover(row.dataset.hexTarget, row.dataset.hexFault === "1");
  });

  main?.addEventListener("mouseout", (e) => {
    const row = e.target.closest("tr.field-row[data-hex-target]");
    if (!row) return;
    if (e.relatedTarget && row.contains(e.relatedTarget)) return;
    clearHexHover();
  });

  main?.addEventListener("compositionstart", () => {
    isComposing = true;
  });
  main?.addEventListener("compositionend", (e) => {
    isComposing = false;
    if (e.target && e.target.id === "cc-search") {
      ccSetQuery(ctx, state, e.target.value);
      return;
    }
    if (e.target && e.target.id === "cc-home-search") {
      state.searchQuery = e.target.value;
      if (searchInput) searchInput.value = e.target.value;
      renderMain();
      window.scrollTo(0, 0);
      searchInput?.focus();
      return;
    }
    if (e.target && e.target.id === "runbook-search") {
      const pos = e.target.selectionStart;
      state.runbookQuery = e.target.value;
      renderMain();
      const el = document.getElementById("runbook-search");
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(pos, pos);
        } catch {
          // Ignore
        }
      }
    }
  });

  main?.addEventListener("input", (e) => {
    const target = e.target;
    if (!target) return;
    if (target.id === "cc-search") {
      if (!isComposing) ccSetQuery(ctx, state, target.value);
      return;
    }
    if (target.id === "cc-home-search") {
      const val = target.value;
      if (searchInput) searchInput.value = val;
      if (!isComposing && val.trim()) {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.searchQuery = val;
          renderMain();
          window.scrollTo(0, 0);
          if (searchInput) {
            searchInput.focus();
            try {
              searchInput.setSelectionRange(val.length, val.length);
            } catch {
              // Ignore
            }
          }
        }, 160);
      }
      return;
    }
    if (target.id === "cc-lab-notes") {
      ccUpdateLabNotes(ctx, target.dataset.courseId, target.value);
      return;
    }
    if (target.id === "runbook-search") {
      state.runbookQuery = target.value;
      if (isComposing) return;
      const pos = target.selectionStart;
      renderMain();
      const el = document.getElementById("runbook-search");
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(pos, pos);
        } catch {
          // Ignore
        }
      }
      return;
    }
    if (target.id === "topic-note-input") {
      const tid = target.dataset.topicNote;
      const val = target.value;
      const counter = document.getElementById("note-char-count");
      if (counter) counter.textContent = `${val.length} 字 · 保存中...`;
      if (noteTimer) clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        state.notes = saveNote(tid, val);
        const c2 = document.getElementById("note-char-count");
        if (c2) c2.textContent = `${val.length} 字 · 已本地保存`;
        renderSidebarNav(ctx, state);
      }, 260);
    }
  });

  main?.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    const desc = getActiveDescriptor();
    const topic = desc.topic;

    switch (action) {
      case "cc-go-overview":
        e.preventDefault();
        goHomeOverview();
        break;
      case "cc-home-track":
        state.trackFilter = el.dataset.track || "ALL";
        ccSetLevel(ctx, state, state.trackFilter === "ALL" ? "全部" : state.trackFilter);
        renderMain();
        break;
      case "cc-filter-level":
        ccSetLevel(ctx, state, el.dataset.level || "全部");
        break;
      case "cc-complete-chapter":
        ccCompleteChapter(ctx, el.dataset.courseId, Number(el.dataset.chapterIdx), el.dataset.nextStep);
        break;
      case "cc-export-notes":
        ccExportLabNotes(ctx, el.dataset.courseId);
        break;
      case "home-manual-refresh":
        runRefreshCycle(false);
        break;
      case "toggle-auto-refresh":
        state.autoRefresh24h = !state.autoRefresh24h;
        saveAutoRefresh24h(state.autoRefresh24h);
        if (state.autoRefresh24h) {
          state.lastRefreshAt = Date.now();
          saveLastRefreshAt(state.lastRefreshAt);
        }
        updateHomeRefreshUi();
        showToast(state.autoRefresh24h ? "已开启 24 小时自动刷新" : "已暂停 24 小时自动刷新");
        break;
      case "open-sync-modal":
        openSyncModal();
        break;
      case "print-page":
        window.print();
        break;
      case "copy-cmd":
        if (el.dataset.cmd) copyText(el.dataset.cmd);
        break;
      case "rb-track":
        state.runbookTrack = el.dataset.track || "ALL";
        renderMain();
        break;
      case "poster-plane":
        state.posterPlane = el.dataset.plane || "all";
        renderMain();
        break;
      case "poster-track":
        state.posterTrack = el.dataset.track || "ALL";
        renderMain();
        break;
      case "toggle-master":
        if (!topic) break;
        if (state.masteredIds.has(topic.id)) {
          state.masteredIds.delete(topic.id);
          showToast(`已取消「${topic.navLabel}」掌握标记`);
        } else {
          state.masteredIds.add(topic.id);
          showToast(`已掌握「${topic.navLabel}」 (${state.masteredIds.size}/${ctx.manifest.topics.length})`);
        }
        saveMastered(state.masteredIds);
        renderMain();
        break;
      case "section-tab":
        state.sectionFilter = el.dataset.section || "all";
        if (state.sectionFilter !== "all" && state.sectionFilter !== "lab") {
          state.isPlaying = false;
        }
        renderMain();
        break;
      case "set-mode": {
        if (!topic) break;
        const nextFault = el.dataset.mode === "fault";
        state.isFault = nextFault;
        if (nextFault) {
          state.stepIdx = topic.flow.faultStep;
          state.isPlaying = false;
        }
        state.activeSegmentIdx = null;
        state.activeFieldIdx = null;
        autoSyncStepCliTab(topic);
        rerenderFlowOnly();
        break;
      }
      case "select-step":
      case "focus-node":
        selectStep(Number(el.dataset.step));
        break;
      case "prev-step":
        selectStep(state.stepIdx - 1);
        break;
      case "next-step":
        selectStep(state.stepIdx + 1);
        break;
      case "reset-flow":
        if (!topic) break;
        state.stepIdx = 0;
        state.isFault = false;
        state.isPlaying = false;
        state.activeSegmentIdx = null;
        state.activeFieldIdx = null;
        autoSyncStepCliTab(topic);
        rerenderFlowOnly();
        break;
      case "toggle-play":
        if (!topic) break;
        state.isPlaying = !state.isPlaying;
        rerenderFlowOnly();
        break;
      case "set-speed":
        if (!topic) break;
        state.speed = parseFloat(el.dataset.speed) || 1;
        rerenderFlowOnly();
        break;
      case "set-flow-view":
        if (!topic) break;
        state.flowView = el.dataset.view === "seq" ? "seq" : "topo";
        rerenderFlowOnly();
        break;
      case "toggle-flow-all":
        if (!topic) break;
        if (state.flowView !== "topo") {
          state.flowView = "topo";
          state.flowShowAll = true;
        } else {
          state.flowShowAll = !state.flowShowAll;
        }
        rerenderFlowOnly();
        break;
      case "toggle-flow-packet":
        if (!topic) break;
        state.flowShowPacket = state.flowShowPacket === false;
        rerenderFlowOnly();
        break;
      case "toggle-flow-expand":
        if (!topic) break;
        state.flowExpanded = !state.flowExpanded;
        rerenderFlowOnly();
        break;
      case "select-seg": {
        if (!topic) break;
        const idx = Number(el.dataset.seg);
        state.activeSegmentIdx = state.activeSegmentIdx === idx ? null : idx;
        state.activeFieldIdx = null;
        document.querySelectorAll("#flow-card-slot [data-flow-seg]").forEach((node) => {
          const active = Number(node.dataset.flowSeg) === state.activeSegmentIdx;
          node.classList.toggle("is-selected", active);
          if (node.tagName === "BUTTON") {
            node.setAttribute("aria-pressed", active ? "true" : "false");
          }
        });
        mountInspector(topic);
        break;
      }
      case "select-field": {
        if (!topic) break;
        const idx = Number(el.dataset.field);
        state.activeFieldIdx = state.activeFieldIdx === idx ? null : idx;
        document.querySelectorAll("#flow-card-slot [data-flow-seg]").forEach((node) => {
          node.classList.remove("is-selected");
          if (node.tagName === "BUTTON") node.setAttribute("aria-pressed", "false");
        });
        state.activeSegmentIdx = null;
        mountInspector(topic);
        break;
      }
      case "toggle-step-matrix":
        if (!topic) break;
        state.showStepMatrix = !state.showStepMatrix;
        mountInspector(topic);
        break;
      case "cli-tab":
        if (!topic) break;
        if (el.dataset.group === "step-cli") {
          state.stepCliTab = el.dataset.key;
          mountInspector(topic);
        } else if (el.dataset.group === "full-cli") {
          state.fullCliTabByTopic[topic.id] = Number(el.dataset.key);
          rerenderTheoryOnly();
        }
        break;
      case "toggle-comments":
        state.showComments = !state.showComments;
        saveShowComments(state.showComments);
        if (topic) {
          mountInspector(topic);
          rerenderTheoryOnly();
        }
        break;
      case "copy-cli": {
        let txt = getCliCopyPayload(el.dataset.group, el.dataset.key);
        if (!txt) {
          const panel = el.closest(".cli-panel");
          if (panel) {
            txt = [...panel.querySelectorAll(".cli-txt")].map((n) => n.textContent).join("\n");
          }
        }
        if (txt) copyText(txt);
        break;
      }
      case "diag-next": {
        if (!topic) break;
        const cur = state.diagPathByTopic[topic.id] || [topic.diag.start];
        state.diagPathByTopic[topic.id] = [...cur, el.dataset.node];
        rerenderTheoryOnly();
        break;
      }
      case "diag-rewind": {
        if (!topic) break;
        const cur = state.diagPathByTopic[topic.id] || [topic.diag.start];
        const idx = Number(el.dataset.index);
        state.diagPathByTopic[topic.id] = cur.slice(0, idx + 1);
        rerenderTheoryOnly();
        break;
      }
      case "diag-jump":
        if (!topic) break;
        state.diagPathByTopic[topic.id] = findShortestDiagPath(topic.diag, el.dataset.node);
        rerenderTheoryOnly();
        break;
      case "diag-reset":
        if (!topic) break;
        state.diagPathByTopic[topic.id] = [topic.diag.start];
        rerenderTheoryOnly();
        break;
      case "jump-topic-fault":
        if (!topic) break;
        state.isFault = true;
        state.stepIdx = topic.flow.faultStep;
        state.isPlaying = false;
        if (state.sectionFilter !== "all" && state.sectionFilter !== "lab") {
          state.sectionFilter = "all";
        }
        autoSyncStepCliTab(topic);
        renderMain();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "toggle-qa": {
        if (!topic) break;
        const idx = Number(el.dataset.qa);
        if (!state.openQaByTopic[topic.id]) state.openQaByTopic[topic.id] = new Set();
        const set = state.openQaByTopic[topic.id];
        if (set.has(idx)) set.delete(idx);
        else set.add(idx);
        rerenderTheoryOnly();
        break;
      }
      case "toggle-all-qa": {
        if (!topic) break;
        const cur = state.openQaByTopic[topic.id] || new Set();
        state.openQaByTopic[topic.id] =
          cur.size === topic.qa.length ? new Set() : new Set(topic.qa.map((_, i) => i));
        rerenderTheoryOnly();
        break;
      }
      case "clear-note":
        if (!topic) break;
        state.notes = saveNote(topic.id, "");
        rerenderTheoryOnly();
        renderSidebarNav(ctx, state);
        showToast("已清空本专题笔记");
        break;
    }
  });

  main?.addEventListener("change", (e) => {
    const form = e.target && e.target.closest && e.target.closest("#cc-quiz-form");
    if (form && e.target.name) {
      ccRecordQuizAnswer(ctx, form.dataset.courseId, e.target.name, e.target.value);
    }
  });

  main?.addEventListener("submit", (e) => {
    const form = e.target && e.target.id === "cc-quiz-form" ? e.target : null;
    if (!form) return;
    e.preventDefault();
    ccSubmitQuiz(ctx, form.dataset.courseId, form);
  });

  // Modal host delegates (command palette + progress JSON backup)
  const modalHost = document.getElementById("modal-host");
  modalHost?.addEventListener("click", (e) => {
    if (
      e.target.id === "palette-backdrop" ||
      e.target.id === "backup-backdrop" ||
      e.target.id === "sync-backdrop"
    ) {
      closeModals();
      return;
    }
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;
    if (act === "close-modal") {
      closeModals();
    } else if (act === "sync-start") {
      triggerSyncUpdate();
    } else if (act === "sync-refresh") {
      state.sync.errorMsg = "";
      fetchSyncStatus(false);
    } else if (act === "sync-reload") {
      window.location.reload();
    } else if (act === "sync-pick-branch") {
      const b = (el.dataset.branch || "main").trim();
      state.sync.branch = b;
      state.sync.branchTouched = true;
      state.sync.errorMsg = "";
      updateHomeRefreshUi();
      renderPaletteModal(ctx, state);
    } else if (act === "sync-copy-cmd") {
      const b = (state.sync.branch || state.sync.defaultBranch || "main").trim() || "main";
      const cmd =
        b === "main"
          ? `./scripts/sync-and-build.sh${state.sync.force ? " --force" : ""}`
          : `./scripts/sync-and-build.sh --branch ${b}${state.sync.force ? " --force" : ""}`;
      copyText(cmd);
    } else if (act === "backup-copy") {
      const ta = document.getElementById("backup-textarea");
      if (ta) copyText(ta.value);
    } else if (act === "backup-download") {
      const json = exportProgressJson(state.masteredIds, state.notes, state.theme);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "huawei-datacom-studio-progress.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出 JSON 备份文件");
    } else if (act === "backup-import-text") {
      const ta = document.getElementById("backup-textarea");
      const status = document.getElementById("backup-status");
      if (!ta) return;
      try {
        const res = parseImportedProgress(ta.value, validTopicIds);
        state.masteredIds = res.mastered;
        state.notes = res.notes;
        renderMain();
        renderPaletteModal(ctx, state);
        showToast(`导入成功：已掌握 ${res.mastered.size} 专题`);
      } catch (err) {
        if (status) status.textContent = `导入失败：${err.message || "请检查 JSON 格式"}`;
      }
    } else if (act === "backup-reset") {
      if (!state.confirmReset) {
        state.confirmReset = true;
        renderPaletteModal(ctx, state);
        return;
      }
      state.masteredIds = new Set();
      state.notes = {};
      state.confirmReset = false;
      saveMastered(state.masteredIds);
      for (const id of validTopicIds) saveNote(id, "");
      renderMain();
      renderPaletteModal(ctx, state);
      showToast("已清空全部掌握进度与笔记");
    }
  });

  modalHost?.addEventListener("input", (e) => {
    if (e.target && e.target.id === "palette-input") {
      state.paletteQuery = e.target.value;
      state.paletteIdx = 0;
      updatePaletteListOnly();
    } else if (e.target && e.target.id === "sync-branch-input") {
      state.sync.branch = e.target.value;
      state.sync.branchTouched = true;
      const val = e.target.value.trim();
      modalHost.querySelectorAll("[data-action='sync-pick-branch']").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.branch === val);
      });
    }
  });

  modalHost?.addEventListener("change", (e) => {
    if (e.target && e.target.id === "sync-force-check") {
      state.sync.force = Boolean(e.target.checked);
      if (state.syncOpen) renderPaletteModal(ctx, state);
      return;
    }
    if (e.target && e.target.id === "backup-file-input") {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const text = String(reader.result || "");
          const res = parseImportedProgress(text, validTopicIds);
          state.masteredIds = res.mastered;
          state.notes = res.notes;
          renderMain();
          renderPaletteModal(ctx, state);
          showToast(`已从文件导入：${res.mastered.size} 个已掌握专题`);
        } catch (err) {
          const status = document.getElementById("backup-status");
          if (status) status.textContent = `文件解析失败：${err.message || "无效 JSON"}`;
        }
      };
      reader.readAsText(file, "utf-8");
    }
  });

  // Hash navigation (single-file routes + homepage unified Course Center routes)
  if (ctx.mode === "single") {
    window.addEventListener("hashchange", () => {
      const ccActive = ccParseHash(ctx, window.location.hash);
      if (ccActive && state.searchQuery) {
        state.searchQuery = "";
        const si = document.getElementById("topic-search");
        if (si) si.value = "";
      }
      const parsed = parseHashRoute(ctx, window.location.hash);
      state.currentRoute = parsed.route;
      state.sectionFilter = "all";
      const desc = getActiveDescriptor();
      if (desc.type === "topic" && desc.topic) {
        applyQueryToTopic(desc.topic, parsed.query);
      }
      renderMain();
      if (!(ccActive && ccActive.view === "study" && ccActive.lesson !== undefined)) {
        window.scrollTo({ top: 0 });
      }
    });
  } else if (ctx.pageType === "home") {
    const onHomeHashChange = () => {
      const ccActive = ccParseHash(ctx, window.location.hash);
      if (ccActive && state.searchQuery) {
        state.searchQuery = "";
        const si = document.getElementById("topic-search");
        if (si) si.value = "";
      }
      renderMain();
      if (!(ccActive && ccActive.view === "study" && ccActive.lesson !== undefined)) {
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("hashchange", onHomeHashChange);
    window.addEventListener("popstate", onHomeHashChange);
  }

  // 24-hour automatic refresh scheduler (checks every minute and on laptop wake / tab return)
  window.setInterval(checkAutoRefreshDue, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkAutoRefreshDue();
  });

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      closeThemeMenu();
      if (state.paletteOpen) closeModals();
      else openPalette();
      return;
    }

    if (e.key === "Escape") {
      if (isThemeMenuOpen()) {
        e.preventDefault();
        closeThemeMenu({ returnFocus: true });
        return;
      }
      if (state.flowExpanded) {
        state.flowExpanded = false;
        rerenderFlowOnly();
        return;
      }
      if (closeModals()) return;
      if (state.sidebarOpen) setSidebarOpen(false);
      return;
    }

    if (state.paletteOpen) {
      const items = buildPaletteEntries(ctx, state.paletteQuery);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (items.length) {
          state.paletteIdx = (state.paletteIdx + 1) % items.length;
          updatePaletteListOnly();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (items.length) {
          state.paletteIdx = (state.paletteIdx - 1 + items.length) % items.length;
          updatePaletteListOnly();
        }
      } else if (e.key === "Enter" && items[state.paletteIdx]) {
        e.preventDefault();
        const picked = items[state.paletteIdx];
        if (picked.courseHash) openCourseHash(picked.courseHash);
        else navigateTo(picked.route, picked.query);
      }
      return;
    }

    const activeEl = document.activeElement;
    if (
      activeEl &&
      activeEl.tagName !== "BUTTON" &&
      (activeEl.dataset?.action === "focus-node" ||
        activeEl.dataset?.action === "select-step" ||
        activeEl.classList?.contains("matrix-row")) &&
      (e.key === "Enter" || e.key === " ")
    ) {
      e.preventDefault();
      selectStep(Number(activeEl.dataset.step));
      return;
    }

    if (
      activeEl &&
      (/^(INPUT|TEXTAREA|SELECT)$/.test(activeEl.tagName) || activeEl.isContentEditable)
    ) {
      return;
    }

    const desc = getActiveDescriptor();
    if (desc.type !== "topic" || !desc.topic) return;
    if (state.sectionFilter !== "all" && state.sectionFilter !== "lab") return;

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectStep(state.stepIdx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      selectStep(state.stepIdx + 1);
    } else if (e.key === " ") {
      e.preventDefault();
      state.isPlaying = !state.isPlaying;
      rerenderFlowOnly();
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      state.isFault = !state.isFault;
      if (state.isFault) {
        state.stepIdx = desc.topic.flow.faultStep;
        state.isPlaying = false;
      }
      state.activeSegmentIdx = null;
      state.activeFieldIdx = null;
      autoSyncStepCliTab(desc.topic);
      rerenderFlowOnly();
    } else if (e.key === "v" || e.key === "V") {
      e.preventDefault();
      state.flowView = state.flowView === "seq" ? "topo" : "seq";
      rerenderFlowOnly();
    } else if (e.key === "p" || e.key === "P") {
      e.preventDefault();
      state.flowShowPacket = state.flowShowPacket === false;
      rerenderFlowOnly();
    } else if (e.key === "t" || e.key === "T") {
      e.preventDefault();
      state.flowShowAll = !state.flowShowAll;
      if (state.flowShowAll) state.flowView = "topo";
      rerenderFlowOnly();
    }
  });
}

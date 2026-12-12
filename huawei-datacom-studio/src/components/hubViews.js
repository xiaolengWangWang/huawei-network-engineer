import { escHtml, makeRouteHref } from "../lib/dom.js";
import { renderMiniFlowSvg } from "./flowDiagram.js";
import { renderBlocks } from "./theoryPanel.js";
import { filterManifestTopics, matchesSearch } from "./shell.js";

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
      <div class="ov-card-foot">
        <span class="mono-sm ov-route">${escHtml(t.route)}</span>
        <span>${t.nodeCount} 节点 · ${t.stepCount} 步 →</span>
      </div>
    </a>
  `;
}

export function renderHomeView(ctx, state) {
  const m = ctx.manifest;
  const list = filterManifestTopics(m, state);
  const tokens = state.searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const matrixRows = m.runbookMatrix.filter((r) => {
    if (state.trackFilter !== "ALL" && r.track !== state.trackFilter) return false;
    return matchesSearch(`${r.track} ${r.label} ${r.symptom} ${r.breakpoint} ${r.cmd}`, tokens);
  });

  const subHubs = m.pages.filter((p) =>
    p.type !== "home" && matchesSearch(`${p.short} ${p.title} ${p.route} ${p.sourceDoc}`, tokens)
  );
  const hubDescs = {
    "hcia-index": "7 篇基础接入与服务专题 · 全部带交互式 5 步报文流",
    "hcip-index": "7 篇路由协议与高可用专题 · 含双点引入防环与组播双面图",
    "hcie-index": "5 篇骨干隧道与高级排错专题 · MPLS / VXLAN / SRv6 / Telemetry",
    "runbooks-index": "19 条现象→截断点→首选 VRP 命令速查矩阵与一键故障跳转",
    "posters-index": "19 套微缩拓扑交互海报卡片 · 支持单/双平面与级别筛选",
    "doc-schema": "v3.2 五段式知识文档元数据、报文流 Schema 与质量契约",
  };

  const hubsGridHtml = `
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
  `;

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

  const intro = tokens.length ? `
    <div class="ov-section-title" role="status">匹配 ${list.length} 个专题 · ${subHubs.length} 个导航页 · ${matrixRows.length} 条排障记录</div>
  ` : `
    <div class="ov-hero">
      <div class="hero-meta" style="margin-bottom:8px">
        <span class="track-badge track-HCIA">MPA v${escHtml(m.version)}</span>
        <span class="rfc-tag">Docs v${escHtml(m.docsVersion)}</span>
        <span class="rfc-tag">一文档一页面</span>
        ${m.syncedCommit ? `<span class="rfc-tag mono-sm" title="同步时间：${escHtml(m.syncedAt || "")}">${escHtml(m.syncedBranch || "main")}@${escHtml(m.syncedCommit)}</span>` : ""}
      </div>
      <h1>华为数通交互式协议实验室</h1>
      <p>初学者可以从 HCIA 的 TCP/IP 与 ARP 开始，逐跳观察报文，点击字段查看对应的十六进制字节。熟悉基础后，在 HCIP 练习 OSPF 路由分析，或进入 HCIE 学习 VXLAN。排障时，先预测故障位置，再对照 VRP 配置验证判断。</p>
      <p>${ctx.mode === "mpa" ? `<a class="section-more-link" href="${escHtml(ctx.basePath)}courses.html">进入课程中心 · 分章学习与实验考核 →</a>　` : ""}<a class="section-more-link" href="https://github.com/xiaolengWangWang/huawei-network-engineer" target="_blank" rel="noopener noreferrer">查看上游文档仓库（GitHub）</a></p>
      <div class="kpi-row">
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--hcia)">${m.pageCount}</div>
          <div class="kpi-lbl">独立 HTML 文档页面</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--ok)">${m.stepCount}</div>
          <div class="kpi-lbl">交互式报文演变步骤</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--proto)">${m.dualPlaneCount}</div>
          <div class="kpi-lbl">控制面 / 数据面双平面图</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-val" style="color:var(--hcie)">${m.validatedCommandCount.toLocaleString("en-US")}</div>
          <div class="kpi-lbl">校验 VRP 命令总数</div>
        </div>
      </div>
    </div>

  `;
  return `
    ${intro}
    ${subHubs.length ? hubsGridHtml : ""}
    ${sectionsHtml || '<div class="nav-empty">当前筛选条件下无匹配专题。</div>'}

    <div class="card" style="margin-top:24px">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num" style="background:var(--fault-soft);color:var(--fault)">⚠</span>
          <h2 class="card-title">故障速查（${matrixRows.length}）</h2>
        </div>
        <a class="section-more-link" href="${escHtml(runbooksHref)}" data-route-link="runbooks/index.html">进入排障速查专页 →</a>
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

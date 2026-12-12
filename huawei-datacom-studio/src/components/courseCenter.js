import { escHtml, makeRouteHref, showToast } from "../lib/dom.js";
import { formatPlainRich } from "../lib/plainTopicDetails.js";
import { getPlainCourseGuide, getPlainUnifiedFault } from "../lib/plainCourseGuides.js";
import { getPlainCourseLesson } from "../lib/plainCourseLessons.js";

const CC_REPO_BASE = "https://github.com/xiaolengWangWang/huawei-network-engineer/blob/main/";
const CC_STORE_KEY = "netlab.courses.v1.";
const CC_CHOICE_KEYS = "ABCDEFGH";
const CC_LEVELS = ["全部", "HCIA", "HCIP", "HCIE"];
const CC_MEMORY = new Map();

let ccLevel = "全部";
let ccQuery = "";
let ccStorageNotice = "";

export function ccGetCourses(ctx) {
  return Array.isArray(ctx?.courseData?.courses) ? ctx.courseData.courses : [];
}

export function ccGetFaults(ctx) {
  return Array.isArray(ctx?.courseData?.faults) ? ctx.courseData.faults : [];
}

export function ccHasData(ctx) {
  return ccGetCourses(ctx).length > 0;
}

export function ccGetLevel() {
  return ccLevel;
}

export function ccGetQuery() {
  return ccQuery;
}

function ccFindTopicByRoute(ctx, route) {
  const topics = ctx?.manifest?.topics || [];
  return topics.find((t) => t.route === route) || null;
}

export function ccReadProgress(course) {
  try {
    const raw = localStorage.getItem(CC_STORE_KEY + course.id);
    const data = raw ? JSON.parse(raw) : null;
    if (Array.isArray(data?.done) && data.answers && typeof data.answers === "object") {
      const mem = CC_MEMORY.get(course.id);
      if (mem && mem.time > (data.time || 0)) return mem;
      return data;
    }
  } catch {
    ccStorageNotice = "浏览器限制了存储，本次学习记录仅在当前页面保留。";
  }
  return CC_MEMORY.get(course.id) || { done: [], notes: "", answers: {} };
}

function ccSaveProgress(course, progress) {
  progress.time = Date.now();
  CC_MEMORY.set(course.id, progress);
  try {
    localStorage.setItem(CC_STORE_KEY + course.id, JSON.stringify(progress));
  } catch {
    ccStorageNotice = "暂时无法保存到浏览器，请在离开前导出实验记录。";
    const notice = document.getElementById("cc-notice");
    if (notice) {
      notice.textContent = ccStorageNotice;
      notice.hidden = false;
    }
  }
}

function ccRich(value) {
  return escHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

function ccParagraphs(value) {
  return String(value || "")
    .split(/\n\n+/)
    .map((text) => `<p>${ccRich(text)}</p>`)
    .join("");
}

function ccOriginalLink(ref, title) {
  const label = title || ref.title || "查看原文";
  return `<a class="cc-ext-link" target="_blank" rel="noopener noreferrer" href="${CC_REPO_BASE}${encodeURI(ref.path)}">${escHtml(label)} ↗</a>`;
}

function ccDestination(course, progress) {
  if (progress.result) return "result";
  if (progress.last === "lab" || course.chapters[Number(progress.last) - 1]) return progress.last;
  const next = course.chapters.findIndex((_, index) => !progress.done.includes(index));
  return next < 0 ? "lab" : next + 1;
}

export function ccGetSummaryStats(ctx) {
  const courses = ccGetCourses(ctx);
  let totalChapters = 0;
  let totalLessons = 0;
  let doneChapters = 0;
  let submittedCourses = 0;
  let startedCourses = 0;
  for (const c of courses) {
    const chapters = Array.isArray(c.chapters) ? c.chapters : [];
    totalChapters += chapters.length;
    for (const ch of chapters) {
      totalLessons += Array.isArray(ch.lessons) ? ch.lessons.length : 0;
    }
    const p = ccReadProgress(c);
    if (p.time) startedCourses += 1;
    doneChapters += p.done.length;
    if (p.result) submittedCourses += 1;
  }
  return {
    courseCount: courses.length,
    faultCount: ccGetFaults(ctx).length,
    totalChapters,
    totalLessons,
    doneChapters,
    submittedCourses,
    startedCourses,
  };
}

export function ccParseHash(ctx, hashStr) {
  const courses = ccGetCourses(ctx);
  if (!courses.length) return null;
  const raw = String(hashStr || "").replace(/^#/, "");
  if (!raw || raw.startsWith("/") || raw === "overview" || raw === "index.html") {
    return null;
  }
  const clean = raw.split("?")[0];
  if (clean === "catalog") return { view: "catalog" };
  if (clean === "labs") return { view: "labs" };
  if (clean === "mine") return { view: "mine" };
  if (clean === "faults") return { view: "faults" };
  const parts = clean.split("/");
  const page = parts[0];
  const course = courses.find((c) => c.id === page);
  if (!course) return null;
  const rawStep = parts[1] || "1";
  const lesson = parts[2];
  return { view: "study", course, step: rawStep, lesson, raw: clean };
}

export function ccRenderCard(ctx, state, course, { showChapters = true } = {}) {
  const progress = ccReadProgress(course);
  const count = progress.done.length;
  const chapters = course.chapters || [];
  const total = chapters.length;
  const score = progress.result?.score;
  const label = progress.result
    ? `复盘 · ${score} / ${course.checks.length}`
    : progress.time
      ? "继续学习"
      : "开始学习";
  const pct = progress.result ? 100 : total ? Math.round((count / total) * 100) : 0;
  const destHref = `#${course.id}/${ccDestination(course, progress)}`;
  const linkedTopics = (course.topics || []).map((t) => ({
    raw: t,
    meta: ccFindTopicByRoute(ctx, t.route),
  }));

  const chaptersHtml = showChapters
    ? `<div class="cc-card-chapters" aria-label="课程章节快捷入口">
        ${chapters
          .map((ch, idx) => {
            const done = progress.done.includes(idx);
            return `<a class="cc-ch-pill ${done ? "is-done" : ""}" href="#${escHtml(course.id)}/${idx + 1}" title="${escHtml(ch.title)}">${done ? "✓ " : ""}${idx + 1}·${escHtml(ch.title)}</a>`;
          })
          .join("")}
        <a class="cc-ch-pill cc-ch-lab ${progress.result ? "is-done" : ""}" href="#${escHtml(course.id)}/${progress.result ? "result" : "lab"}">${progress.result ? `✓ 评 ${score}/${course.checks.length}` : "实验考核"}</a>
      </div>`
    : "";

  const labsHtml = linkedTopics.length
    ? `<div class="cc-linked-labs">
        <span class="cc-linked-lbl">配套交互实验室</span>
        <div class="cc-linked-list">
          ${linkedTopics
            .map(({ raw, meta }) => {
              const href = makeRouteHref(ctx, raw.route);
              const mastered = meta && state?.masteredIds?.has(meta.id);
              const subMeta = meta ? `${meta.stepCount}步${meta.dualPlane ? "·双面" : ""}` : "";
              return `<a class="cc-lab-chip ${mastered ? "is-done" : ""}" href="${escHtml(href)}" data-route-link="${escHtml(raw.route)}" title="进入「${escHtml(raw.title)}」交互式动态报文实验室">
                <span aria-hidden="true">${mastered ? "✓" : "⚡"}</span>
                <span>${escHtml(raw.title)}</span>
                ${subMeta ? `<small>${escHtml(subMeta)}</small>` : ""}
              </a>`;
            })
            .join("")}
        </div>
      </div>`
    : "";

  return `<article class="cc-card">
    <a class="cc-card-main" href="${escHtml(destHref)}">
      <div class="cc-row">
        <span class="cc-track cc-track-${escHtml(course.level)}">${escHtml(course.level)}</span>
        <small class="cc-tags">${escHtml((course.tags || []).slice(0, 3).join(" · ").toUpperCase())}</small>
      </div>
      <h3 class="cc-card-title">${escHtml(course.title)}</h3>
      <p class="cc-card-goal">${escHtml(course.goal)}</p>
      ${getPlainCourseGuide(course.id)?.card ? `<p class="plain-course-line"><span class="plain-mini-kicker">说人话</span><span>${formatPlainRich(getPlainCourseGuide(course.id).card)}</span></p>` : ""}
      ${pct > 0 ? `<div class="cc-mini-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>` : ""}
    </a>
    ${chaptersHtml}
    ${labsHtml}
    <div class="cc-foot">
      <small>${count ? `已读 ${count} / ` : ""}${total} 章 · 1 个实验</small>
      <a class="cc-foot-cta" href="${escHtml(destHref)}">${escHtml(label)} →</a>
    </div>
  </article>`;
}

export function ccRenderSearchResults(ctx, state, queryOverride, levelOverride) {
  const courses = ccGetCourses(ctx);
  const activeQuery = queryOverride !== undefined ? queryOverride : ccQuery;
  const activeLevel = levelOverride !== undefined ? levelOverride : ccLevel;
  const terms = String(activeQuery || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text) => terms.every((term) => text.toLowerCase().includes(term));
  const list = courses.filter((c) => activeLevel === "全部" || activeLevel === "ALL" || c.level === activeLevel);
  const hits = [];

  for (const c of list) {
    if (!terms.length) {
      hits.push(ccRenderCard(ctx, state, c, { showChapters: false }));
      continue;
    }
    const heading = [
      c.title,
      c.level,
      ...(c.tags || []),
      ...(c.symptoms || []),
      ...(c.topics || []).map((t) => t.title),
      c.goal,
    ].join(" ");
    if (matches(heading)) hits.push(ccRenderCard(ctx, state, c, { showChapters: false }));
    (c.chapters || []).forEach((ch, i) => {
      const link = `#${c.id}/${i + 1}`;
      if (matches([c.level, ch.title, ch.text].join(" "))) {
        hits.push(
          `<a class="cc-hit" href="${escHtml(link)}"><strong>${ccRich(ch.title)}</strong><span>课程章节 · ${escHtml(c.level)} · ${ccRich(c.title)} / 第 ${i + 1} 章</span></a>`
        );
      }
      (ch.lessons || []).forEach((item, index) => {
        if (matches([item.title, item.text, item.path].join(" "))) {
          hits.push(
            `<a class="cc-hit" href="${escHtml(link)}/${index}"><strong>${ccRich(item.title)}</strong><span>延伸短课 · ${ccRich(ch.title)}</span></a>`
          );
        }
      });
    });
    for (const item of c.review || []) {
      if (matches(`${item.id} ${item.prompt}`)) {
        hits.push(
          `<a class="cc-hit" href="#${escHtml(c.id)}/lab"><strong>${escHtml(item.id)} · ${ccRich(item.prompt)}</strong><span>关联复习题 · ${ccRich(c.title)}</span></a>`
        );
      }
    }
  }

  if (!hits.length) {
    return '<p class="cc-empty-box">没有匹配结果。试试其他关键词，或将主课等级切换到「全部」。</p>';
  }
  return `<div class="${terms.length ? "cc-tiles" : "cc-grid"}">${hits.join("")}</div>`;
}

export function ccCountGlobalMatches(ctx, state, queryText, trackFilter) {
  const courses = ccGetCourses(ctx);
  const terms = String(queryText || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length || !courses.length) return { count: 0, html: "", truncated: false };
  const matches = (text) => terms.every((term) => text.toLowerCase().includes(term));
  const list = courses.filter((c) => !trackFilter || trackFilter === "ALL" || trackFilter === "全部" || c.level === trackFilter);
  const hits = [];
  for (const c of list) {
    const heading = [
      c.title,
      c.level,
      ...(c.tags || []),
      ...(c.symptoms || []),
      ...(c.topics || []).map((t) => t.title),
      c.goal,
    ].join(" ");
    if (matches(heading)) hits.push(ccRenderCard(ctx, state, c, { showChapters: false }));
    (c.chapters || []).forEach((ch, i) => {
      const link = `#${c.id}/${i + 1}`;
      if (matches([c.level, ch.title, ch.text].join(" "))) {
        hits.push(
          `<a class="cc-hit" href="${escHtml(link)}"><strong>${ccRich(ch.title)}</strong><span>课程章节 · ${escHtml(c.level)} · ${ccRich(c.title)} / 第 ${i + 1} 章</span></a>`
        );
      }
      (ch.lessons || []).forEach((item, index) => {
        if (matches([item.title, item.text, item.path].join(" "))) {
          hits.push(
            `<a class="cc-hit" href="${escHtml(link)}/${index}"><strong>${ccRich(item.title)}</strong><span>延伸短课 · ${ccRich(ch.title)}</span></a>`
          );
        }
      });
    });
    for (const item of c.review || []) {
      if (matches(`${item.id} ${item.prompt}`)) {
        hits.push(
          `<a class="cc-hit" href="#${escHtml(c.id)}/lab"><strong>${escHtml(item.id)} · ${ccRich(item.prompt)}</strong><span>关联复习题 · ${ccRich(c.title)}</span></a>`
        );
      }
    }
  }
  return {
    count: hits.length,
    html: hits.length ? `<div class="cc-tiles">${hits.slice(0, 14).join("")}</div>` : "",
    truncated: hits.length > 14,
  };
}

export function ccRenderUnifiedNav(ctx, state, activeTab) {
  const stats = ccGetSummaryStats(ctx);
  const masteredCount = state?.masteredIds?.size || 0;
  const mineTotal = stats.startedCourses + masteredCount;
  const faultTotal = stats.faultCount + (ctx.manifest.runbookMatrix?.length || 0);
  const homeHref = makeRouteHref(ctx, "index.html");
  return `
    <div class="cc-subnav" role="navigation" aria-label="知识视图切换">
      <div class="cc-subnav-left">
        <span class="cc-brand-pill"><i class="cc-brand-mark" aria-hidden="true"></i>知识学习中心</span>
        <div class="cc-tabs">
          <a class="cc-tab ${activeTab === "overview" ? "active" : ""}" href="${escHtml(homeHref)}" data-action="cc-go-overview" ${activeTab === "overview" ? 'aria-current="page"' : ""}>融合总览</a>
          <a class="cc-tab ${activeTab === "catalog" ? "active" : ""}" href="#catalog" ${activeTab === "catalog" ? 'aria-current="page"' : ""}>课程目录 (${stats.courseCount})</a>
          <a class="cc-tab ${activeTab === "labs" ? "active" : ""}" href="#labs" ${activeTab === "labs" ? 'aria-current="page"' : ""}>协议实验室 (${ctx.manifest.pageCount})</a>
          <a class="cc-tab ${activeTab === "faults" ? "active" : ""}" href="#faults" ${activeTab === "faults" ? 'aria-current="page"' : ""}>统一排障 (${faultTotal})</a>
          <a class="cc-tab ${activeTab === "mine" ? "active" : ""}" href="#mine" ${activeTab === "mine" ? 'aria-current="page"' : ""}>我的学习${mineTotal ? ` (${mineTotal})` : ""}</a>
        </div>
      </div>
      <div class="cc-subnav-right">
        <a class="cc-jump-lab" href="#packet-path/1">从第一课开始 →</a>
      </div>
    </div>
    <div id="cc-notice" class="cc-notice" role="status" ${ccStorageNotice ? "" : "hidden"}>${escHtml(ccStorageNotice)}</div>
  `;
}

export function ccRenderStoryBanner(ctx, { compact = false } = {}) {
  const stats = ccGetSummaryStats(ctx);
  return `
    <div class="cc-hero ${compact ? "cc-hero-compact" : ""}">
      <div class="cc-hero-copy">
        <div class="cc-hero-kicker">主线学习路径 · ${stats.courseCount} 门主课 · ${stats.totalChapters} 章 · ${stats.totalLessons} 短课 · ${ctx.manifest.topicCount} 个报文实验室</div>
        <h2>跟着一份报表，打通理论与报文</h2>
        <p>从电脑发出第一帧，到分支选路，再到异地机房故障。每门主课已直接关联对应的动态流程图、十六进制抓包与 VRP 命令实验室。</p>
        <div class="cc-hero-actions">
          <a class="cc-btn" href="#packet-path/1">从第一课开始 →</a>
          ${
            stats.startedCourses
              ? `<a class="cc-btn cc-btn-secondary" href="#mine">继续学习（${stats.doneChapters}/${stats.totalChapters} 章）</a>`
              : `<a class="cc-btn cc-btn-secondary" href="#faults">按现象排障 →</a>`
          }
        </div>
      </div>
      <div class="cc-route" aria-label="跨级案例选课">
        <a class="cc-node" href="#office-vlan/2"><b><i class="cc-ico-pc"></i></b><span>办公接入</span></a>
        <a class="cc-node" href="#branch-routing/2"><b><i class="cc-ico-router" aria-hidden="true">⇄</i></b><span>分支路由</span></a>
        <a class="cc-node" href="#dc-fabric/2"><b><i class="cc-ico-rack"></i></b><span>异地机房</span></a>
      </div>
    </div>
  `;
}

function ccRenderFaultMatrixTable(ctx, state) {
  const m = ctx.manifest;
  const rows = m.runbookMatrix.filter((r) => {
    if (state.trackFilter !== "ALL" && r.track !== state.trackFilter) return false;
    return true;
  });
  const topicFaultStep = new Map(m.topics.map((t) => [t.id, t.faultStep]));
  const runbooksHref = makeRouteHref(ctx, "runbooks/index.html");
  return `
    <div class="card" style="margin-top:20px">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num" style="background:var(--fault-soft);color:var(--fault)">⚡</span>
          <h2 class="card-title">协议实验室故障拦截矩阵（${rows.length} 条 · 含一键模拟故障）</h2>
        </div>
        <a class="section-more-link" href="${escHtml(runbooksHref)}" data-route-link="runbooks/index.html">打开高级筛选专页 →</a>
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
        </div>
      </div>
    </div>
  `;
}

function ccRenderMine(ctx, state) {
  const courses = ccGetCourses(ctx);
  const stats = ccGetSummaryStats(ctx);
  const opened = courses
    .filter((c) => ccReadProgress(c).time)
    .sort((a, b) => (ccReadProgress(b).time || 0) - (ccReadProgress(a).time || 0));
  const topics = ctx.manifest.topics || [];
  const activeTopics = topics.filter(
    (t) => state.masteredIds.has(t.id) || (state.notes && state.notes[t.id] && state.notes[t.id].trim())
  );

  return `
    <section class="cc-wrap cc-focused">
      ${ccRenderUnifiedNav(ctx, state, "mine")}
      <div class="cc-page-head">
        <h1>我的学习</h1>
        <p class="cc-headline">
          课程进度：已读 <strong>${stats.doneChapters} / ${stats.totalChapters}</strong> 章 · 已交卷 <strong>${stats.submittedCourses} / ${stats.courseCount}</strong> 门
          　|　协议实验室：已掌握 <strong>${state.masteredIds.size} / ${topics.length}</strong> 专题
        </p>
      </div>

      <div class="ov-section-title" style="margin-top:8px">
        <span>场景主课记录</span>
        <a class="section-more-link" href="#catalog">浏览全部 ${stats.courseCount} 门课程 →</a>
      </div>
      ${
        opened.length
          ? `<div class="cc-grid">${opened.map((c) => ccRenderCard(ctx, state, c, { showChapters: true })).join("")}</div>`
          : `<div class="cc-empty-box"><p>还没有开始学习场景主课，先从第一课或课程目录挑选一门吧。</p><a class="cc-btn" href="#packet-path/1">开始第一课 →</a></div>`
      }

      <div class="ov-section-title" style="margin-top:24px">
        <span>已掌握 / 有笔记的协议实验室专题</span>
        <a class="section-more-link" href="#labs">浏览全部 ${topics.length} 个实验室 →</a>
      </div>
      ${
        activeTopics.length
          ? `<div class="cc-lab-mini-grid">
              ${activeTopics
                .map((t) => {
                  const done = state.masteredIds.has(t.id);
                  const hasNote = Boolean(state.notes && state.notes[t.id] && state.notes[t.id].trim());
                  const href = makeRouteHref(ctx, t.route);
                  return `<a class="cc-lab-mini-card" href="${escHtml(href)}" data-route-link="${escHtml(t.route)}">
                    <div class="ov-card-top">
                      <span class="track-badge track-${t.track}">${t.track} · #${String(t.num).padStart(2, "0")}</span>
                      <span class="ov-card-flags">
                        ${hasNote ? '<span class="nav-note-dot" title="已有学习笔记">✎ 笔记</span>' : ""}
                        ${done ? '<span class="nav-check">✓ 已掌握</span>' : ""}
                      </span>
                    </div>
                    <div class="cc-lab-mini-title">${escHtml(t.navLabel)}</div>
                    <div class="cc-lab-mini-sub">${escHtml(t.flowTitle)} · ${t.stepCount} 步 →</div>
                  </a>`;
                })
                .join("")}
            </div>`
          : `<div class="cc-empty-box"><p>尚未标记任何交互式协议专题为「已掌握」。打开任意协议专题后可标记掌握并记录排障笔记。</p></div>`
      }

      <footer class="cc-footer">课程记录（与原独立课程页共享同一存储键）和实验室掌握进度均保存在当前浏览器，实验笔记可在考核页导出，实验室笔记可在左下角备份 JSON。</footer>
    </section>
  `;
}

function ccRenderFaults(ctx, state) {
  const faults = ccGetFaults(ctx);
  return `
    <section class="cc-wrap cc-focused">
      ${ccRenderUnifiedNav(ctx, state, "faults")}
      <div class="cc-page-head">
        <h1>统一排障中心</h1>
        <p class="cc-headline">先按现场现象核对第一条证据并直达对应课程章节，再结合下方 19 条协议拦截矩阵复制 VRP 命令或一键模拟故障。</p>
      </div>
      <div class="ov-section-title" style="margin-top:8px">
        <span>按现象排障 · 场景证据核对</span>
        <span class="card-sub">${faults.length} 条典型现象</span>
      </div>
      <div class="cc-box">
        ${faults
          .map(
            (f, fIdx) => `<details class="cc-details">
              <summary>${ccRich(f.symptom)}</summary>
              ${getPlainUnifiedFault(fIdx) ? `<div class="plain-lesson-note"><span class="plain-mini-kicker">说人话</span><span>${formatPlainRich(getPlainUnifiedFault(fIdx))}</span></div>` : ""}
              <p>${ccRich(f.check)}</p>
              <div class="cc-row cc-row-wrap">
                <a class="cc-btn" href="#${escHtml(f.target)}">回到相关课程章节</a>
                ${ccOriginalLink(f, "查看排障原文")}
              </div>
            </details>`
          )
          .join("")}
      </div>
      ${ccRenderFaultMatrixTable(ctx, state)}
    </section>
  `;
}

function ccRenderChapterLabBridge(ctx, state, course) {
  const items = (course.topics || [])
    .map((t) => ({ raw: t, meta: ccFindTopicByRoute(ctx, t.route) }))
    .filter((x) => x.raw && x.raw.route);
  if (!items.length) return "";
  return `
    <div class="cc-bridge">
      <div class="cc-bridge-head">
        <strong>配套交互式协议实验室</strong>
        <span>边学边动手：查看动态拓扑报文流、十六进制字段高亮与 VRP 校验命令</span>
      </div>
      <div class="cc-bridge-grid">
        ${items
          .map(({ raw, meta }) => {
            const href = makeRouteHref(ctx, raw.route);
            const fQuery = meta ? `mode=fault&step=${meta.faultStep}` : "";
            const fHref = meta ? makeRouteHref(ctx, raw.route, fQuery) : "";
            const done = meta && state?.masteredIds?.has(meta.id);
            return `<div class="cc-bridge-card">
              <div class="cc-bridge-info">
                <div class="cc-bridge-title">
                  ${meta ? `<span class="track-badge track-${meta.track}">${meta.track}</span>` : ""}
                  <strong>${ccRich(raw.title)}</strong>
                  ${done ? '<span class="nav-check">✓ 已掌握</span>' : ""}
                </div>
                <div class="cc-sub">${meta ? `${escHtml(meta.flowTitle)} · ${meta.stepCount} 步${meta.dualPlane ? " · 控制/数据双平面" : ""}` : "进入对应协议实验室"}</div>
              </div>
              <div class="cc-bridge-actions">
                <a class="cc-btn cc-btn-sm" href="${escHtml(href)}" data-route-link="${escHtml(raw.route)}">打开报文动画 →</a>
                ${meta ? `<a class="jump-fault-btn" href="${escHtml(fHref)}" data-route-link="${escHtml(raw.route)}" data-route-query="${escHtml(fQuery)}">⚠ 模拟故障</a>` : ""}
              </div>
            </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

function ccRenderAssessment(course, progress) {
  return `
    <div class="cc-sub">${ccRich(course.title)}</div>
    <h1>实验考核</h1>
    <div class="cc-intro">情境推演 · 根据课程中的模拟记录作答。每题 1 分，实操记录供自己复核。</div>
    ${ccParagraphs(course.case)}
    <details class="cc-details">
      <summary>回看章节数据与案例条件</summary>
      ${course.chapters.map((ch) => `<h3>${ccRich(ch.title)}</h3>${ccParagraphs(ch.text)}`).join("")}
    </details>
    <details class="cc-details">
      <summary>实验与配套资料</summary>
      ${(course.practice || []).map((ref) => `<p>${ccOriginalLink(ref)}</p>`).join("")}
    </details>
    <h2>实验记录</h2>
    <textarea id="cc-lab-notes" class="cc-textarea" rows="4" maxlength="8000" data-course-id="${escHtml(course.id)}"
      aria-label="实验记录" placeholder="可选。记下观测点、关键数据、判断和复验结果。">${escHtml(progress.notes || "")}</textarea>
    <button type="button" class="cc-text-btn" data-action="cc-export-notes" data-course-id="${escHtml(course.id)}">导出实验记录 ↓</button>
    <form id="cc-quiz-form" class="cc-quiz-form" data-course-id="${escHtml(course.id)}">
      ${course.checks
        .map(
          (item, i) => `<fieldset class="cc-fieldset">
            <legend>${i + 1}. ${ccRich(item.prompt)}</legend>
            ${item.choices
              .map((choice, j) => {
                const key = CC_CHOICE_KEYS[j] || String(j + 1);
                const checked = progress.answers[i] === key || progress.answers[String(i)] === key ? "checked" : "";
                return `<label class="cc-choice"><input required type="radio" name="q${i}" value="${escHtml(key)}" ${checked}><span><b>${escHtml(key)}</b>　${ccRich(choice)}</span></label>`;
              })
              .join("")}
          </fieldset>`
        )
        .join("")}
      <button class="cc-btn" type="submit">提交并查看解析 →</button>
    </form>
  `;
}

function ccRenderResult(course, progress) {
  const { score, answers } = progress.result;
  return `
    <div class="cc-sub">${ccRich(course.title)} · 最近一次情境考核</div>
    <h1>答对 ${score} / ${course.checks.length} 题</h1>
    ${course.checks
      .map((q, i) => {
        const userAns = answers[i] || "";
        const ok = userAns === q.answer;
        const ansIdx = CC_CHOICE_KEYS.indexOf(q.answer);
        const ansText = ansIdx >= 0 && q.choices[ansIdx] != null ? q.choices[ansIdx] : "";
        const ch = course.chapters[i];
        return `<section class="cc-review">
          <strong class="${ok ? "cc-good" : "cc-bad"}">${ok ? "✓ 答对" : "✕ 待复习"} · ${ccRich(q.prompt)}</strong>
          <p>你的选择 <b>${escHtml(userAns)}</b>　正确选项 <b>${escHtml(q.answer)}</b>${ansText ? ` · ${ccRich(ansText)}` : ""}</p>
          <p>${ccRich(q.why)}</p>
          ${ch ? `<a class="cc-back-chapter" href="#${escHtml(course.id)}/${i + 1}">回看第 ${i + 1} 章 · ${ccRich(ch.title)} →</a>` : ""}
        </section>`;
      })
      .join("")}
    ${
      course.review && course.review.length
        ? `<details class="cc-details">
            <summary>配套 HCIA 模拟题 · ${course.review.length}</summary>
            ${course.review.map((q) => `<p>${escHtml(q.id)} · ${ccRich(q.prompt)}</p>`).join("")}
            ${ccOriginalLink({ path: "HCIA/exams/01-模拟考试-试卷.md" }, "打开原试卷")}
          </details>`
        : ""
    }
    <div class="cc-actions">
      <a class="cc-btn cc-btn-secondary" href="#${escHtml(course.id)}/lab">重新练习</a>
      <a class="cc-btn" href="#mine">我的学习 →</a>
    </div>
  `;
}

function ccRenderStudy(ctx, state, course, rawStep, lesson) {
  const progress = ccReadProgress(course);
  let step = rawStep;
  const num = Number(step);
  let chapter = course.chapters[num - 1];
  if (!chapter && step !== "lab" && !(step === "result" && progress.result)) {
    step = "1";
    chapter = course.chapters[0];
    try {
      history.replaceState(null, "", `#${course.id}/1`);
    } catch {
      // Ignore restricted history state
    }
  }
  if (chapter || step === "lab") {
    if (progress.last !== step || !progress.time) {
      progress.last = step;
      ccSaveProgress(course, progress);
    }
  }

  const number = Number(step);
  const link = (id) => `#${course.id}/${id}`;
  const current = (id) => (String(id) === String(step) ? 'aria-current="page"' : "");

  let articleHtml = "";
  if (chapter) {
    const isDone = progress.done.includes(number - 1);
    const isLast = number === course.chapters.length;
    const chPlain = getPlainCourseGuide(course.id)?.chapters?.[number - 1] || null;
    const chPlainHtml = chPlain
      ? `<div class="plain-chapter-box" aria-label="本章大白话导读">
          <div class="plain-chapter-head">
            <span class="plain-chapter-title">这一章先说人话</span>
            <span class="plain-mini-kicker">零黑话速览</span>
          </div>
          <div class="plain-chapter-grid">
            <div class="plain-chapter-cell"><small>核心意思</small><p>${formatPlainRich(chPlain.tldr)}</p></div>
            <div class="plain-chapter-cell"><small>生活比方</small><p>${formatPlainRich(chPlain.analogy)}</p></div>
          </div>
        </div>`
      : "";
    articleHtml = `
      <div class="cc-sub">${ccRich(course.title)} / 第 ${number} 章</div>
      <h1>${ccRich(chapter.title)}</h1>
      ${number === 1 ? `<div class="cc-intro">${ccRich(course.intro)}</div>` : ""}
      ${chPlainHtml}
      ${ccParagraphs(chapter.text)}
      <div class="cc-actions">
        ${number > 1 ? `<a class="cc-prev-link" href="${escHtml(link(number - 1))}">← 上一章</a>` : "<span></span>"}
        <button type="button" class="cc-btn" id="cc-complete-btn" data-action="cc-complete-chapter"
          data-course-id="${escHtml(course.id)}" data-chapter-idx="${number - 1}"
          data-next-step="${isLast ? "lab" : number + 1}">
          ${isDone ? "" : "标为已读，"}${isLast ? "进入实验" : "下一章"} →
        </button>
      </div>
      ${ccRenderChapterLabBridge(ctx, state, course)}
      <h2>延伸短课 · ${(chapter.lessons || []).length}</h2>
      ${(chapter.lessons || [])
        .map((item, i) => {
          const lsPlain = getPlainCourseLesson(course.id, number - 1, i);
          const lsPlainHtml = lsPlain
            ? `<div class="plain-lesson-note"><span class="plain-mini-kicker">说人话</span><span>${formatPlainRich(lsPlain)}</span></div>`
            : "";
          return `<details class="cc-details" ${String(i) === String(lesson) ? "open" : ""}>
            <summary>${ccRich(item.title)}</summary>
            ${lsPlainHtml}
            <p>${ccRich(item.text)}</p>
            ${ccOriginalLink(item, "阅读原文与练习")}
          </details>`;
        })
        .join("")}
    `;
  } else if (step === "lab") {
    articleHtml = ccRenderAssessment(course, progress) + ccRenderChapterLabBridge(ctx, state, course);
  } else {
    articleHtml = ccRenderResult(course, progress);
  }

  return `
    <section class="cc-wrap cc-focused">
      ${ccRenderUnifiedNav(ctx, state, "catalog")}
      <div class="cc-lesson">
        <aside class="cc-aside" aria-label="课程章节目录">
          <div class="cc-aside-head">
            <span class="cc-track cc-track-${escHtml(course.level)}">${escHtml(course.level)}</span>
            <h3>${ccRich(course.title)}</h3>
            <div class="cc-sub">已读 ${progress.done.length} / ${course.chapters.length} 章</div>
          </div>
          <div class="cc-aside-list">
            ${course.chapters
              .map(
                (ch, i) =>
                  `<a class="cc-aside-link" ${current(i + 1)} href="${escHtml(link(i + 1))}"><span class="cc-step-idx ${progress.done.includes(i) ? "is-done" : ""}">${progress.done.includes(i) ? "✓" : i + 1}</span><span>${ccRich(ch.title)}</span></a>`
              )
              .join("")}
            <a class="cc-aside-link" ${current("lab")} href="${escHtml(link("lab"))}"><span class="cc-step-idx">实</span><span>实验考核</span></a>
            ${
              progress.result
                ? `<a class="cc-aside-link" ${current("result")} href="${escHtml(link("result"))}"><span class="cc-step-idx is-done">评</span><span>成绩与补学 (${progress.result.score}/${course.checks.length})</span></a>`
                : ""
            }
          </div>
          ${
            course.topics && course.topics.length
              ? `<div class="cc-aside-topics">
                  <span class="cc-sub">配套交互实验室</span>
                  ${course.topics
                    .map((t) => {
                      const href = makeRouteHref(ctx, t.route);
                      return `<a class="cc-topic-link" href="${escHtml(href)}" data-route-link="${escHtml(t.route)}">⚡ ${ccRich(t.title)} →</a>`;
                    })
                    .join("")}
                </div>`
              : ""
          }
        </aside>
        <article class="cc-article">${articleHtml}</article>
      </div>
    </section>
  `;
}

export function renderFocusedCourseView(ctx, state, parsed, labsMarkup = "") {
  if (parsed.view === "catalog") {
    return `
      <section class="cc-wrap cc-focused">
        ${ccRenderUnifiedNav(ctx, state, "catalog")}
        ${ccRenderStoryBanner(ctx)}
        <div class="cc-bar">
          <div class="cc-filters" id="cc-filters" role="group" aria-label="按主课等级筛选">
            ${CC_LEVELS.map(
              (item) =>
                `<button type="button" data-action="cc-filter-level" data-level="${escHtml(item)}" aria-pressed="${item === ccLevel}">${escHtml(item)}</button>`
            ).join("")}
          </div>
          <label class="cc-search-wrap">
            <input id="cc-search" class="cc-search" type="search" value="${escHtml(ccQuery)}"
              aria-label="搜索课程、短课、协议和题号" placeholder="搜知识点、协议或题号，例如 OSPF" autocomplete="off" />
          </label>
        </div>
        <div id="cc-results" aria-live="polite">${ccRenderSearchResults(ctx, state)}</div>
      </section>
    `;
  }
  if (parsed.view === "labs") {
    return `
      <section class="cc-wrap cc-focused">
        ${ccRenderUnifiedNav(ctx, state, "labs")}
        ${labsMarkup}
      </section>
    `;
  }
  if (parsed.view === "mine") return ccRenderMine(ctx, state);
  if (parsed.view === "faults") return ccRenderFaults(ctx, state);
  return ccRenderStudy(ctx, state, parsed.course, parsed.step, parsed.lesson);
}

export function ccGetTopbarInfo(ctx, parsed) {
  const homeHref = makeRouteHref(ctx, "index.html");
  if (parsed.view === "catalog") {
    return {
      title: "课程目录 · 华为数通一站式学习中心",
      route: "index.html#catalog",
      sourceDoc: "public/courses.html",
      crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-action="cc-go-overview">首页</a> <span>/</span> <strong>课程目录 (12)</strong>`,
    };
  }
  if (parsed.view === "labs") {
    return {
      title: "协议实验室 · 华为数通一站式学习中心",
      route: "index.html#labs",
      sourceDoc: "docs/index.md",
      crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-action="cc-go-overview">首页</a> <span>/</span> <strong>协议实验室 (${ctx.manifest.pageCount})</strong>`,
    };
  }
  if (parsed.view === "mine") {
    return {
      title: "我的学习 · 华为数通一站式学习中心",
      route: "index.html#mine",
      sourceDoc: "public/courses.html",
      crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-action="cc-go-overview">首页</a> <span>/</span> <strong>我的学习</strong>`,
    };
  }
  if (parsed.view === "faults") {
    return {
      title: "统一排障中心 · 华为数通一站式学习中心",
      route: "index.html#faults",
      sourceDoc: "public/courses.html",
      crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-action="cc-go-overview">首页</a> <span>/</span> <strong>统一排障中心</strong>`,
    };
  }
  const c = parsed.course;
  const stepLabel =
    parsed.step === "lab"
      ? "实验考核"
      : parsed.step === "result"
        ? "成绩与补学"
        : `第 ${c.chapters[Number(parsed.step) - 1] ? Number(parsed.step) : 1} 章`;
  return {
    title: `${c.title} · ${stepLabel} · 华为数通学习中心`,
    route: `index.html#${parsed.raw || `${c.id}/${parsed.step}`}`,
    sourceDoc: c.path || "public/courses.html",
    crumbHtml: `<span>/</span> <a class="crumb-link" href="${escHtml(homeHref)}" data-action="cc-go-overview">首页</a> <span>/</span> <a class="crumb-link" href="#catalog">课程目录</a> <span>/</span> <strong>${escHtml(c.title)} · ${escHtml(stepLabel)}</strong>`,
  };
}

export function ccSetLevel(ctx, state, nextLevel) {
  ccLevel = CC_LEVELS.includes(nextLevel) ? nextLevel : "全部";
  const bar = document.getElementById("cc-filters");
  if (bar) {
    bar.querySelectorAll("button[data-level]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.level === ccLevel));
    });
  }
  const box = document.getElementById("cc-results");
  if (box) box.innerHTML = ccRenderSearchResults(ctx, state);
}

export function ccSetQuery(ctx, state, nextQuery) {
  ccQuery = String(nextQuery || "");
  const box = document.getElementById("cc-results");
  if (box) box.innerHTML = ccRenderSearchResults(ctx, state);
}

export function ccCompleteChapter(ctx, courseId, chapterIdx, nextStep) {
  const course = ccGetCourses(ctx).find((c) => c.id === courseId);
  if (!course) return;
  const progress = ccReadProgress(course);
  if (!progress.done.includes(chapterIdx)) {
    progress.done.push(chapterIdx);
    progress.done.sort((a, b) => a - b);
  }
  ccSaveProgress(course, progress);
  window.location.hash = `#${course.id}/${nextStep}`;
}

export function ccUpdateLabNotes(ctx, courseId, text) {
  const course = ccGetCourses(ctx).find((c) => c.id === courseId);
  if (!course) return;
  const progress = ccReadProgress(course);
  progress.notes = text;
  ccSaveProgress(course, progress);
}

export function ccExportLabNotes(ctx, courseId) {
  const course = ccGetCourses(ctx).find((c) => c.id === courseId);
  if (!course) return;
  const progress = ccReadProgress(course);
  const report = [course.title, course.case, "实验记录", progress.notes || ""].join("\n\n");
  const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${course.id}-实验记录.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("已导出实验记录");
}

export function ccRecordQuizAnswer(ctx, courseId, name, value) {
  const course = ccGetCourses(ctx).find((c) => c.id === courseId);
  if (!course || !name) return;
  const progress = ccReadProgress(course);
  progress.answers[name.slice(1)] = value;
  ccSaveProgress(course, progress);
}

export function ccSubmitQuiz(ctx, courseId, form) {
  const course = ccGetCourses(ctx).find((c) => c.id === courseId);
  if (!course || !form) return;
  const progress = ccReadProgress(course);
  const formData = new FormData(form);
  const answers = course.checks.map((_, i) => formData.get(`q${i}`));
  const score = course.checks.filter((q, i) => answers[i] === q.answer).length;
  progress.result = { answers, score };
  progress.answers = {};
  ccSaveProgress(course, progress);
  showToast(`已交卷：答对 ${score} / ${course.checks.length} 题`);
  window.location.hash = `#${course.id}/result`;
}

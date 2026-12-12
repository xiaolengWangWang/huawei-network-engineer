import { escHtml } from "../lib/dom.js";
import { formatPlainInline, getPlainGuide } from "../lib/plainGuides.js";
import { formatPlainRich, getPlainTopicDetail } from "../lib/plainTopicDetails.js";
import { renderPlainAnalogyAnim } from "./plainAnalogyAnim.js";
import { renderCliViewer } from "./packetInspector.js";

function renderPlainLead(kicker, text, extraCls = "") {
  if (!text) return "";
  return `<div class="plain-sec-lead ${extraCls}"><span class="plain-mini-kicker">${escHtml(kicker)}</span><span>${formatPlainRich(text)}</span></div>`;
}

export function renderBlocks(blocks, opts = {}) {
  if (!Array.isArray(blocks) || !blocks.length) return "";
  const headingNotes = opts.headingNotes || null;
  const rowNotes = Array.isArray(opts.rowNotes) ? opts.rowNotes : null;
  let rowNotesUsed = false;
  return `<div class="prose-blocks">${blocks
    .map((b, bIdx) => {
      const hNote = headingNotes ? headingNotes[String(bIdx)] : "";
      const hNoteHtml = hNote
        ? `<div class="plain-mini-note"><span class="plain-mini-kicker">说人话</span><span>${formatPlainRich(hNote)}</span></div>`
        : "";
      if (b.t === "p") return `<p>${b.v}</p>`;
      if (b.t === "h2") return `<h2 class="prose-h2">${b.v}</h2>${hNoteHtml}`;
      if (b.t === "h") return `<h3 class="prose-h">${b.v}</h3>${hNoteHtml}`;
      if (b.t === "q") {
        return `<div class="prose-quote ${b.k === "wire" ? "is-wire" : ""}">${b.v}</div>`;
      }
      if (b.t === "ul" || b.t === "ol") {
        return `<${b.t} class="prose-list">${b.items.map((it) => `<li>${it}</li>`).join("")}</${b.t}>`;
      }
      if (b.t === "tbl") {
        const useNotes = rowNotes && !rowNotesUsed;
        if (useNotes) rowNotesUsed = true;
        const alignStyle = (idx) => {
          const a = (b.a || [])[idx];
          return a === "c" ? ' style="text-align:center"' : a === "r" ? ' style="text-align:right"' : "";
        };
        const thead = b.h.map((h, i) => `<th${alignStyle(i)}>${h}</th>`).join("");
        const tbody = b.r
          .map((row, rIdx) => {
            const rn = useNotes ? rowNotes[rIdx] : "";
            return `<tr>${row
              .map((cell, i) => {
                const sub = i === 0 && rn ? `<div class="plain-cell-note">白话：${formatPlainRich(rn)}</div>` : "";
                return `<td${alignStyle(i)}>${cell}${sub}</td>`;
              })
              .join("")}</tr>`;
          })
          .join("");
        return `<div class="table-scroll"><table class="data-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
      }
      if (b.t === "code") {
        return renderCliViewer({
          groupId: "inline-ref",
          tabs: [{ key: "ref", label: b.l || "参考", code: b.v, echo: true }],
          activeKey: "ref",
          showComments: true,
          compact: true,
        });
      }
      return "";
    })
    .join("")}</div>`;
}

function wrapDiagLabel(text, maxChars) {
  const s = String(text || "");
  const lines = [];
  let cur = "";
  let weight = 0;
  for (const ch of s) {
    const w = ch.charCodeAt(0) > 127 ? 1 : 0.56;
    if (weight + w > maxChars && cur) {
      lines.push(cur);
      cur = ch;
      weight = w;
      if (lines.length === 2) {
        break;
      }
    } else {
      cur += ch;
      weight += w;
    }
  }
  if (cur) {
    if (lines.length === 2 && s.length > lines[0].length + lines[1].length + cur.length - 1) {
      lines.push(cur.slice(0, Math.max(2, cur.length - 1)) + "…");
    } else {
      lines.push(cur);
    }
  }
  return lines;
}

function renderDiagSvg(diag, path) {
  const visitedNodes = new Set(path);
  const visitedEdges = new Set();
  for (let i = 0; i < path.length - 1; i++) {
    visitedEdges.add(`${path[i]}->${path[i + 1]}`);
  }
  const curId = path[path.length - 1];

  const depth = {};
  const queue = [diag.start];
  depth[diag.start] = 0;
  while (queue.length) {
    const u = queue.shift();
    for (const e of diag.edges) {
      if (e.from === u && depth[e.to] === undefined) {
        depth[e.to] = depth[u] + 1;
        queue.push(e.to);
      }
    }
  }
  for (const id of Object.keys(diag.nodes)) {
    if (depth[id] === undefined) depth[id] = 0;
  }

  const levels = {};
  for (const [id, d] of Object.entries(depth)) {
    if (!levels[d]) levels[d] = [];
    levels[d].push(id);
  }
  Object.values(levels).forEach((arr) => {
    arr.sort((a, b) => {
      const ka = diag.nodes[a].kind === "leaf" ? 0 : 1;
      const kb = diag.nodes[b].kind === "leaf" ? 0 : 1;
      return ka - kb;
    });
  });

  const maxRowCount = Math.max(...Object.values(levels).map((a) => a.length), 1);
  const nodeW = maxRowCount >= 3 ? 154 : 206;
  const nodeH = 48;
  const gapX = 24;
  const gapY = 34;
  const padX = 18;
  const padY = 16;
  const maxDepth = Math.max(...Object.keys(levels).map(Number), 0);

  const svgW = Math.max(430, maxRowCount * nodeW + (maxRowCount - 1) * gapX + padX * 2);
  const svgH = (maxDepth + 1) * nodeH + maxDepth * gapY + padY * 2;

  const pos = {};
  for (const [dStr, arr] of Object.entries(levels)) {
    const d = Number(dStr);
    const totalW = arr.length * nodeW + (arr.length - 1) * gapX;
    const startX = (svgW - totalW) / 2;
    const y = padY + d * (nodeH + gapY);
    arr.forEach((id, idx) => {
      pos[id] = { x: startX + idx * (nodeW + gapX) + nodeW / 2, y: y + nodeH / 2 };
    });
  }

  const edgesSvg = diag.edges
    .map((e) => {
      const p1 = pos[e.from];
      const p2 = pos[e.to];
      if (!p1 || !p2) return "";
      const active = visitedEdges.has(`${e.from}->${e.to}`);
      const sy = p1.y + nodeH / 2;
      const ey = p2.y - nodeH / 2;
      const my = (sy + ey) / 2;
      const d = `M ${p1.x} ${sy} C ${p1.x} ${my}, ${p2.x} ${my}, ${p2.x} ${ey}`;
      const col = active ? "var(--accent)" : "var(--border-strong)";
      const lx = (p1.x + p2.x) / 2;
      const ly = my;
      const shortLbl = e.label.length > 9 ? e.label.slice(0, 8) + "…" : e.label;
      const lw = shortLbl ? Math.max(26, shortLbl.length * 9 + 10) : 0;
      return `
        <path d="${d}" fill="none" stroke="${col}" stroke-width="${active ? 2.4 : 1.2}"
          opacity="${active ? 1 : 0.72}" ${active ? 'class="flow-link-animated"' : ""}/>
        ${
          shortLbl
            ? `<rect x="${lx - lw / 2}" y="${ly - 8.5}" width="${lw}" height="17" rx="5"
                fill="${active ? "var(--bg-card)" : "var(--bg-stage)"}" stroke="${col}" stroke-width="1"/>
               <text x="${lx}" y="${ly + 3.2}" text-anchor="middle" fill="${active ? "var(--accent)" : "var(--text-3)"}"
                font-size="9.2" font-weight="700" font-family="var(--font-sans)">${escHtml(shortLbl)}</text>`
            : ""
        }
      `;
    })
    .join("");

  const nodesSvg = Object.values(diag.nodes)
    .map((nd) => {
      const p = pos[nd.id];
      const isCur = nd.id === curId;
      const isVis = visitedNodes.has(nd.id);
      const isLeaf = nd.kind === "leaf";
      const stroke = isCur
        ? isLeaf
          ? "var(--ok)"
          : "var(--accent)"
        : isVis
          ? "var(--accent)"
          : "var(--border-strong)";
      const fill = isCur
        ? isLeaf
          ? "var(--ok-soft)"
          : "var(--accent-soft)"
        : isVis
          ? "var(--bg-card-2)"
          : "var(--bg-card)";
      const lines = wrapDiagLabel(nd.label, maxRowCount >= 3 ? 11 : 15);
      const lineH = 12.2;
      const startTy = p.y - ((lines.length - 1) * lineH) / 2 + 3.4;
      const texts = lines
        .map(
          (ln, i) =>
            `<text x="${p.x}" y="${(startTy + i * lineH).toFixed(1)}" text-anchor="middle"
              fill="${isCur || isVis ? "var(--text)" : "var(--text-2)"}" font-size="9.7"
              font-weight="${isCur ? 700 : 500}" font-family="var(--font-sans)">${escHtml(ln)}</text>`
        )
        .join("");

      return `
        <g class="svg-node" data-action="diag-jump" data-node="${escHtml(nd.id)}">
          <rect x="${p.x - nodeW / 2}" y="${p.y - nodeH / 2}" width="${nodeW}" height="${nodeH}"
            rx="${nd.kind === "cond" ? 14 : 7}" fill="${fill}" stroke="${stroke}"
            stroke-width="${isCur ? 2.2 : isVis ? 1.5 : 1}"/>
          ${texts}
        </g>
      `;
    })
    .join("");

  return `
    <div class="diag-svg-box">
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;min-width:340px;height:auto;display:block">
        ${edgesSvg}
        ${nodesSvg}
      </svg>
    </div>
  `;
}

export function renderDiagnosticTree(topic, state) {
  const diag = topic.diag;
  const path = state.diagPathByTopic[topic.id] || [diag.start];
  const curId = path[path.length - 1];
  const outEdges = diag.edges.filter((e) => e.from === curId);

  const trailHtml = path
    .map((nid, idx) => {
      const nd = diag.nodes[nid];
      const isLast = idx === path.length - 1;
      const isLeaf = nd.kind === "leaf";
      let edgeHtml = "";
      if (idx > 0) {
        const edge = diag.edges.find((e) => e.from === path[idx - 1] && e.to === nid);
        if (edge && edge.label) {
          edgeHtml = `<span class="trail-edge-pill">↳ ${escHtml(edge.label)}</span>`;
        }
      }
      return `
        ${edgeHtml}
        <button type="button" class="trail-node ${isLast ? (isLeaf ? "is-leaf" : "is-current") : ""}"
          data-action="diag-rewind" data-index="${idx}">
          <span class="mono-sm" style="color:var(--accent);flex-shrink:0">${isLeaf ? "✓" : `0${idx + 1}`.slice(-2)}</span>
          <span>${escHtml(nd.label)}</span>
        </button>
      `;
    })
    .join("");

  const actionArea = outEdges.length
    ? `
      <div class="card-sub">选择当前现网排查结果，推进定位路径：</div>
      <div class="diag-choices">
        ${outEdges
          .map(
            (e) =>
              `<button type="button" class="choice-btn" data-action="diag-next" data-node="${escHtml(e.to)}">${escHtml(e.label || "继续下一步 →")}</button>`
          )
          .join("")}
      </div>
    `
    : `<div class="diag-leaf-banner">✓ 已定位至处置结论（点击上方任意历史节点可回退重选分支）</div>`;

  return `
    <div class="diag-wrap">
      <div class="diag-head">
        <div class="diag-head-title">交互式排障决策流程图</div>
        <div class="ctrl-group">
          <button type="button" class="cli-act-btn" data-action="jump-topic-fault">在顶部流程图模拟故障</button>
          <button type="button" class="cli-act-btn" data-action="diag-reset">重置诊断</button>
        </div>
      </div>
      ${renderPlainLead("排障思路", getPlainTopicDetail(topic.id)?.sec?.diag, "is-diag")}
      <div class="diag-grid">
        <div class="diag-stepper">
          <div class="diag-trail">${trailHtml}</div>
          ${actionArea}
        </div>
        ${renderDiagSvg(diag, path)}
      </div>
    </div>
  `;
}

function renderPlainGuideBox(topic) {
  const g = getPlainGuide(topic.id);
  if (!g) return "";
  const jargonHtml = Array.isArray(g.jargon) && g.jargon.length
    ? `
      <div class="plain-jargon-wrap">
        <div class="plain-guide-label">常见黑话翻译</div>
        <div class="plain-jargon-grid">
          ${g.jargon
            .map(
              ([term, def]) => `
                <div class="plain-jargon-item">
                  <span class="plain-jargon-term">${escHtml(term)}</span>
                  <span class="plain-jargon-arrow" aria-hidden="true">→</span>
                  <span class="plain-jargon-def">${formatPlainInline(def)}</span>
                </div>
              `
            )
            .join("")}
        </div>
      </div>
    `
    : "";
  return `
    <div class="plain-guide-box" aria-label="大白话导读">
      <div class="plain-guide-head">
        <div class="plain-guide-title">
          <span class="plain-guide-dot" aria-hidden="true"></span>
          <span>先说人话，再看协议</span>
        </div>
        <span class="plain-guide-badge">零黑话导读</span>
      </div>
      <div class="plain-guide-grid">
        <div class="plain-guide-panel">
          <div class="plain-guide-label">它是干嘛的</div>
          <p>${formatPlainInline(g.why)}</p>
        </div>
        <div class="plain-guide-panel">
          <div class="plain-guide-label">打个比方</div>
          <p>${formatPlainInline(g.analogy)}</p>
        </div>
      </div>
      ${renderPlainAnalogyAnim(topic.id)}
      ${jargonHtml}
      ${
        g.pitfall
          ? `<div class="plain-pitfall"><span class="plain-pitfall-kicker">最容易踩的坑</span><span>${formatPlainInline(g.pitfall)}</span></div>`
          : ""
      }
    </div>
  `;
}

export function renderTheorySections(topic, state) {
  const f = state.sectionFilter;
  const detail = getPlainTopicDetail(topic.id);
  const parts = [];

  if (f === "all" || f === "theory") {
    parts.push(`
      <section class="card">
        <div class="card-head">
          <div class="card-title-group">
            <span class="card-step-num">1</span>
            <h2 class="card-title">核心理论、参考拓扑与封装演变总览</h2>
          </div>
          <span class="card-sub">协议定位 · 设备角色 · 逐跳变化表</span>
        </div>
        <div class="card-body">
          ${renderPlainGuideBox(topic)}
          ${renderPlainLead("理论速懂", detail?.sec?.theory)}
          ${renderBlocks(topic.theory, { headingNotes: detail?.th })}
          ${
            topic.transitions.length
              ? `${renderPlainLead("演变速懂", detail?.sec?.transitions, "is-sub")}${renderBlocks(topic.transitions, { headingNotes: detail?.tr })}`
              : ""
          }
        </div>
      </section>
    `);
  }

  if (f === "all" || f === "fields") {
    parts.push(`
      <section class="card">
        <div class="card-head">
          <div class="card-title-group">
            <span class="card-step-num">2</span>
            <h2 class="card-title">关键报文完整逐字段解析</h2>
          </div>
          <span class="card-sub">字段长度 · 典型值 · HEX 片段 · 排障含义</span>
        </div>
        <div class="card-body">
          ${renderPlainLead("报文速懂", detail?.sec?.fields)}
          ${renderBlocks(topic.fieldsDoc, { headingNotes: detail?.fi })}
        </div>
      </section>
    `);
  }

  if (f === "all" || f === "cli") {
    const cliTabs = topic.cliTabs.map((t, i) => ({
      key: String(i),
      label: t.short,
      caption: t.title,
      code: t.code,
      echo: t.echo,
    }));
    const activeIdx = Number(state.fullCliTabByTopic[topic.id] ?? 0);
    const activeKey = String(activeIdx);
    const activeCliPlain = detail?.cli?.[activeIdx] || "";
    parts.push(`
      <section class="card">
        <div class="card-head">
          <div class="card-title-group">
            <span class="card-step-num">3</span>
            <h2 class="card-title">华为 VRP 5 / VRP 8 配置与验证命令</h2>
          </div>
          <span class="card-sub">${topic.cmdCount} 条主配置命令 · 逐行 1:1 # 中文注释</span>
        </div>
        <div class="card-body">
          ${renderPlainLead("命令总览", detail?.sec?.cli)}
          ${renderPlainLead("本页干嘛用", activeCliPlain, "is-cli")}
          ${renderCliViewer({
            groupId: "full-cli",
            tabs: cliTabs,
            activeKey,
            showComments: state.showComments,
            compact: false,
          })}
        </div>
      </section>
    `);
  }

  if (f === "all" || f === "tshoot") {
    const openSet = state.openQaByTopic[topic.id] || new Set();
    const allOpen = openSet.size === topic.qa.length;
    const qaHtml = topic.qa
      .map((item, idx) => {
        const isOpen = openSet.has(idx);
        const qaPlain = detail?.qa?.[idx] || "";
        const qaPlainHtml = qaPlain
          ? `<div class="plain-qa-tldr"><span class="plain-mini-kicker">先记大白话</span><span>${formatPlainRich(qaPlain)}</span></div>`
          : "";
        return `
          <div class="qa-item ${isOpen ? "open" : ""}">
            <button type="button" class="qa-q" data-action="toggle-qa" data-qa="${idx}" aria-expanded="${isOpen}">
              <span>${idx + 1}. ${item.q}</span>
              <span class="qa-chev" aria-hidden="true">▾</span>
            </button>
            ${isOpen ? `<div class="qa-a">${qaPlainHtml}${item.a}</div>` : ""}
          </div>
        `;
      })
      .join("");

    parts.push(`
      <section class="card">
        <div class="card-head">
          <div class="card-title-group">
            <span class="card-step-num">4</span>
            <h2 class="card-title">高频故障拦截、排障决策树与面试自测</h2>
          </div>
          <span class="card-sub">点击分支节点交互定位根因</span>
        </div>
        <div class="card-body">
          ${renderPlainLead("故障速懂", detail?.sec?.fault)}
          ${renderBlocks(topic.faultDoc, { rowNotes: detail?.faults })}
          ${renderDiagnosticTree(topic, state)}
          <div class="qa-head">
            <h3 class="prose-h" style="margin:0">考证与面试自测（${topic.qa.length} 题）<span class="plain-qa-badge">含大白话结论</span></h3>
            <button type="button" class="ctrl-btn" style="height:27px;font-size:11.5px" data-action="toggle-all-qa">
              ${allOpen ? "收起全部" : "展开全部答案"}
            </button>
          </div>
          <div class="qa-list">${qaHtml}</div>
        </div>
      </section>
    `);
  }

  if ((f === "all" || f === "notes") && topic.archiveDoc && topic.archiveDoc.length) {
    parts.push(`
      <details class="card archive-details" ${f === "notes" ? "open" : ""}>
        <summary class="archive-summary">
          <div class="card-title-group">
            <span class="card-step-num">5</span>
            <h2 class="card-title">旧文档合并与归档追踪（源文件对照）</h2>
          </div>
          <span class="card-sub mono-sm">${escHtml(topic.sourceDoc)} · 展开 ▾</span>
        </summary>
        <div class="card-body">
          ${renderBlocks(topic.archiveDoc)}
        </div>
      </details>
    `);
  }

  if (f === "all" || f === "notes") {
    const noteText = (state.notes && state.notes[topic.id]) || "";
    parts.push(`
      <section class="card notes-card" aria-label="本专题学习笔记">
        <div class="card-head">
          <div class="card-title-group">
            <span class="card-step-num">✎</span>
            <h2 class="card-title">本专题学习笔记</h2>
          </div>
          <div class="sub-label-tools">
            <span id="note-char-count" class="card-sub mono-sm">${noteText.length} 字 · 自动本地保存</span>
            ${
              noteText.length
                ? `<button type="button" class="cli-act-btn" data-action="clear-note">清空笔记</button>`
                : ""
            }
          </div>
        </div>
        <div class="card-body">
          <textarea id="topic-note-input" class="notes-area" rows="4" data-topic-note="${escHtml(topic.id)}"
            placeholder="记录「${escHtml(topic.navLabel)}」的现网踩坑、VRP 版本差异或复习要点（可通过左下角「备份 / 导入」导出 JSON）...">${escHtml(noteText)}</textarea>
        </div>
      </section>
    `);
  }

  return parts.join("");
}

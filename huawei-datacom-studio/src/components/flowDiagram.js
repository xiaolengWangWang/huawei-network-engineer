import { escHtml } from "../lib/dom.js";

function truncText(str, max) {
  const s = String(str || "");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function inferDeviceKind(node) {
  const hay = `${node.id} ${node.role} ${node.label}`.toLowerCase();
  if (/(fw|firewall|usg|security|防火墙)/.test(hay)) return "firewall";
  if (/(ctrl|controller|nc|collector|nms|控制器|采集)/.test(hay)) return "controller";
  if (/(srv|server|web|dhcp|服务器|应用)/.test(hay)) return "server";
  if (/(pc|host|client|vm|src|rcv|receiver|终端|主机|客户端|源|接收)/.test(hay)) return "host";
  if (/(sw|leaf|spine|switch|access|agg|l2|交换机|relay)/.test(hay)) return "switch";
  return "router";
}

function deviceIconSvg(kind, color) {
  switch (kind) {
    case "host":
      return `
        <rect x="-13" y="-10" width="26" height="16" rx="2.5" fill="none" stroke="${color}" stroke-width="1.9"/>
        <path d="M-5 6l-2 4h14l-2-4M-9 10h18" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case "server":
      return `
        <rect x="-12" y="-11" width="24" height="9" rx="2" fill="none" stroke="${color}" stroke-width="1.8"/>
        <rect x="-12" y="1" width="24" height="9" rx="2" fill="none" stroke="${color}" stroke-width="1.8"/>
        <circle cx="-7" cy="-6.5" r="1.4" fill="${color}"/>
        <circle cx="-7" cy="5.5" r="1.4" fill="${color}"/>
        <path d="M0 -6.5h7M0 5.5h7" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>
      `;
    case "controller":
      return `
        <polygon points="0,-12 12,-5.5 12,5.5 0,12 -12,5.5 -12,-5.5" fill="none" stroke="${color}" stroke-width="1.8"/>
        <circle cx="0" cy="0" r="3.6" fill="${color}" opacity="0.88"/>
        <path d="M0 -8v4M0 4v4M-7.5 -3.8l3.5 2M4 1.8l3.5 2M7.5 -3.8l-3.5 2M-4 1.8l-3.5 2" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
      `;
    case "firewall":
      return `
        <rect x="-12" y="-10" width="24" height="20" rx="2.5" fill="none" stroke="${color}" stroke-width="1.9"/>
        <path d="M-12 -3.3h24M-12 3.3h24M-4 -10v6.7M4 -10v6.7M0 -3.3v6.6M-6 3.3V10M6 3.3V10" stroke="${color}" stroke-width="1.5"/>
      `;
    case "switch":
      return `
        <rect x="-14" y="-8.5" width="28" height="17" rx="3" fill="none" stroke="${color}" stroke-width="1.9"/>
        <path d="M-8 -3h12m0 0l-2.8-2.6M4 -3l-2.8 2.6M8 3H-4m0 0l2.8-2.6M-4 3l2.8 2.6" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    default:
      return `
        <circle cx="0" cy="0" r="11.5" fill="none" stroke="${color}" stroke-width="1.9"/>
        <path d="M-6.5 0h13M0 -6.5v13M-6.5 0l2.4-2.3M-6.5 0l2.4 2.3M6.5 0L4.1-2.3M6.5 0L4.1 2.3M0 -6.5l-2.3 2.4M0 -6.5l2.3 2.4M0 6.5l-2.3-2.4M0 6.5l2.3-2.4" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      `;
  }
}

function getNodeCenters(count, width) {
  if (count === 3) {
    return [165, width / 2, width - 165];
  }
  const margin = 122;
  const span = width - margin * 2;
  return Array.from({ length: count }, (_, i) => margin + (span * i) / (count - 1));
}

function buildHopPath(x1, x2, plane, dualPlane, nodeY, boxH) {
  const dir = x2 >= x1 ? 1 : -1;
  const dist = Math.abs(x2 - x1);
  const topY = nodeY - boxH / 2;
  const botY = nodeY + boxH / 2;

  const isUpper = dualPlane ? plane === "ctrl" : plane !== "return" && dir > 0;
  const lift = Math.min(64, 34 + dist * 0.068);

  if (isUpper) {
    const sx = x1 + dir * 24;
    const ex = x2 - dir * 24;
    const sy = topY - 4;
    const cy = topY - lift;
    return {
      d: `M ${sx} ${sy} C ${sx} ${cy}, ${ex} ${cy}, ${ex} ${sy}`,
      isUpper: true,
    };
  }
  const sx = x1 + dir * 24;
  const ex = x2 - dir * 24;
  const sy = botY + 4;
  const cy = botY + lift;
  return {
    d: `M ${sx} ${sy} C ${sx} ${cy}, ${ex} ${cy}, ${ex} ${sy}`,
    isUpper: false,
  };
}

export function renderMiniFlowSvg(topicMeta) {
  const nodes = Array.isArray(topicMeta.miniNodes) && topicMeta.miniNodes.length
    ? topicMeta.miniNodes
    : [
        { id: "N1", color: "#38bdf8" },
        { id: "N2", color: "#818cf8" },
        { id: "N3", color: "#34d399" },
      ];
  const dual = Boolean(topicMeta.dualPlane);
  const W = 320;
  const H = 98;
  const midY = 49;
  const count = nodes.length;
  const boxW = count === 3 ? 66 : 54;
  const boxH = 30;
  const margin = count === 3 ? 52 : 38;
  const span = W - margin * 2;
  const xs = nodes.map((_, i) => (count === 1 ? W / 2 : margin + (span * i) / (count - 1)));
  const topCol = dual ? "#a78bfa" : topicMeta.accent || "#38bdf8";
  const botCol = "#34d399";

  const links = xs
    .slice(0, -1)
    .map(
      (x, i) =>
        `<line x1="${(x + boxW / 2).toFixed(1)}" y1="${midY}" x2="${(xs[i + 1] - boxW / 2).toFixed(1)}" y2="${midY}" stroke="var(--border-strong)" stroke-width="1.5" stroke-dasharray="3 3"/>`
    )
    .join("");

  const topArc = `<path d="M ${xs[0].toFixed(1)} ${midY - boxH / 2 - 2} C ${xs[0].toFixed(1)} 10, ${xs[count - 1].toFixed(1)} 10, ${xs[count - 1].toFixed(1)} ${midY - boxH / 2 - 2}" fill="none" stroke="${topCol}" stroke-width="1.8" stroke-dasharray="${dual ? "4 3" : "6 3"}" opacity="0.88"/>`;
  const midArc = count >= 4
    ? `<path d="M ${xs[0].toFixed(1)} ${midY - boxH / 2 - 2} C ${xs[0].toFixed(1)} 21, ${xs[1].toFixed(1)} 21, ${xs[1].toFixed(1)} ${midY - boxH / 2 - 2}" fill="none" stroke="${topCol}" stroke-width="1.2" opacity="0.45"/>`
    : "";
  const botArc = `<path d="M ${xs[count - 1].toFixed(1)} ${midY + boxH / 2 + 2} C ${xs[count - 1].toFixed(1)} ${H - 10}, ${xs[0].toFixed(1)} ${H - 10}, ${xs[0].toFixed(1)} ${midY + boxH / 2 + 2}" fill="none" stroke="${botCol}" stroke-width="1.8" opacity="0.78"/>`;

  const faultIdx = Math.min(count - 2, Math.max(0, Number(topicMeta.faultStep || 0) % Math.max(1, count - 1)));
  const fx = (xs[faultIdx] + xs[faultIdx + 1]) / 2;
  const fy = 18;

  const nodeBoxes = nodes
    .map((nd, i) => {
      const cx = xs[i];
      const x = cx - boxW / 2;
      const y = midY - boxH / 2;
      const col = nd.color || "#38bdf8";
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${boxW}" height="${boxH}" rx="7"
          fill="var(--bg-card)" stroke="${col}" stroke-width="1.35"/>
        <rect x="${(x + 6).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${boxW - 12}" height="3" rx="1.5" fill="${col}" opacity="0.85"/>
        <text x="${cx.toFixed(1)}" y="${(midY + 4).toFixed(1)}" text-anchor="middle"
          fill="var(--text)" font-size="9.5" font-weight="700" font-family="var(--font-mono)">${escHtml(truncText(nd.id, 7))}</text>
      `;
    })
    .join("");

  return `
    <svg class="mini-flow-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <text x="8" y="13" fill="${topCol}" font-size="7.6" font-weight="700" font-family="var(--font-sans)" opacity="0.9">${dual ? "▲ 控制面" : "→ 请求"}</text>
      <text x="8" y="${H - 5}" fill="${botCol}" font-size="7.6" font-weight="700" font-family="var(--font-sans)" opacity="0.9">${dual ? "▼ 数据面" : "← 响应"}</text>
      ${links}
      ${midArc}
      ${topArc}
      ${botArc}
      <circle cx="${fx.toFixed(1)}" cy="${fy}" r="4.8" fill="#1f0a12" stroke="#fb7185" stroke-width="1.3"/>
      <path d="M${(fx - 1.9).toFixed(1)} ${fy - 1.9}L${(fx + 1.9).toFixed(1)} ${fy + 1.9}M${(fx + 1.9).toFixed(1)} ${fy - 1.9}L${(fx - 1.9).toFixed(1)} ${fy + 1.9}" stroke="#fb7185" stroke-width="1.2" stroke-linecap="round"/>
      ${nodeBoxes}
    </svg>
  `;
}

export function renderFlowCard(topic, state) {
  const flow = topic.flow;
  const steps = flow.steps;
  const step = steps[state.stepIdx] || steps[0];
  const isFaultStep = state.stepIdx === flow.faultStep;
  const faultActive = state.isFault && isFaultStep;
  const dual = Boolean(flow.dualPlane);

  const W = 940;
  const H = dual ? 284 : 258;
  const nodeY = dual ? 142 : 129;
  const boxW = flow.nodes.length === 3 ? 186 : 168;
  const boxH = 112;
  const centers = getNodeCenters(flow.nodes.length, W);

  const activeColor = faultActive
    ? "#fb7185"
    : dual
      ? step.plane === "ctrl"
        ? "#a78bfa"
        : "#34d399"
      : step.plane === "return" || step.toIdx < step.fromIdx
        ? "#34d399"
        : "#38bdf8";

  const backboneLines = centers
    .slice(0, -1)
    .map(
      (cx, i) => `
      <line x1="${cx + boxW / 2}" y1="${nodeY}" x2="${centers[i + 1] - boxW / 2}" y2="${nodeY}"
        stroke="var(--border-strong)" stroke-width="2.2" stroke-dasharray="4 4" opacity="0.72"/>
    `
    )
    .join("");

  const historyArcs = steps
    .map((s, idx) => {
      if (idx >= state.stepIdx) return "";
      const p = buildHopPath(centers[s.fromIdx], centers[s.toIdx], s.plane, dual, nodeY, boxH);
      const col = dual ? (s.plane === "ctrl" ? "#a78bfa" : "#34d399") : s.toIdx < s.fromIdx ? "#34d399" : "#38bdf8";
      return `<path d="${p.d}" fill="none" stroke="${col}" stroke-width="1.6" opacity="0.24" stroke-dasharray="3 4"/>`;
    })
    .join("");

  const activePath = buildHopPath(
    centers[step.fromIdx],
    centers[step.toIdx],
    step.plane,
    dual,
    nodeY,
    boxH
  );

  const midX = (centers[step.fromIdx] + centers[step.toIdx]) / 2;
  const dist = Math.abs(centers[step.toIdx] - centers[step.fromIdx]);
  const lift = Math.min(64, 34 + dist * 0.068);
  const peakY = activePath.isUpper
    ? nodeY - boxH / 2 - 4 - lift * 0.75
    : nodeY + boxH / 2 + 4 + lift * 0.75;

  const railGuides = dual
    ? `
      <rect x="20" y="12" width="${W - 40}" height="24" rx="6" fill="var(--proto-soft)" opacity="${step.plane === "ctrl" ? "0.9" : "0.35"}"/>
      <text x="32" y="28" fill="var(--proto)" font-size="11" font-weight="700" font-family="var(--font-sans)">${escHtml(flow.ctrlPlaneLabel || "▲ 控制面")}</text>
      <rect x="20" y="${H - 36}" width="${W - 40}" height="24" rx="6" fill="var(--ok-soft)" opacity="${step.plane === "data" ? "0.9" : "0.35"}"/>
      <text x="32" y="${H - 20}" fill="var(--ok)" font-size="11" font-weight="700" font-family="var(--font-sans)">${escHtml(flow.dataPlaneLabel || "▼ 数据面")}</text>
    `
    : `
      <text x="26" y="20" fill="var(--text-3)" font-size="10.5" font-weight="600" font-family="var(--font-sans)">→ 正向请求 / 控制建链路径</text>
      <text x="26" y="${H - 10}" fill="var(--text-3)" font-size="10.5" font-weight="600" font-family="var(--font-sans)">← 反向响应 / 回程转发路径</text>
    `;

  const faultMarkerSvg = faultActive
    ? `
      <g class="fault-barrier" transform="translate(${midX}, ${peakY})">
        <circle r="17" fill="none" stroke="#fb7185" stroke-width="2.4" class="fault-x-ring"/>
        <circle r="13.5" fill="#1f0a12" stroke="#fb7185" stroke-width="2.5"/>
        <path d="M-5 -5L5 5M5 -5L-5 5" stroke="#fb7185" stroke-width="2.6" stroke-linecap="round"/>
      </g>
    `
    : "";

  const nodesSvg = flow.nodes
    .map((nd, idx) => {
      const cx = centers[idx];
      const x = cx - boxW / 2;
      const y = nodeY - boxH / 2;
      const isSrc = idx === step.fromIdx;
      const isDst = idx === step.toIdx;
      const isActive = isSrc || isDst;
      const nodeColor = faultActive && isActive ? "#fb7185" : nd.color || "#38bdf8";
      const badgeText = faultActive && nd.faultBadge ? nd.faultBadge : nd.badge;
      const kind = inferDeviceKind(nd);
      const roleTag = isSrc ? "SRC" : isDst ? (faultActive ? "BLOCK" : "DST") : "";

      return `
        <g class="svg-node" data-action="focus-node" data-step="${nd.focusStep ?? 0}" role="button" tabindex="0" aria-label="${escHtml(nd.label)}">
          ${
            isActive
              ? `<rect x="${x - 4}" y="${y - 4}" width="${boxW + 8}" height="${boxH + 8}" rx="15" fill="none" stroke="${nodeColor}" stroke-width="2" class="pulse-ring"/>`
              : ""
          }
          <rect class="svg-node-box" x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="12"
            fill="var(--bg-card)"
            stroke="${isActive ? nodeColor : "var(--border-strong)"}"
            stroke-width="${isActive ? 2.2 : 1.2}"
            stroke-opacity="${isActive ? 1 : 0.85}"/>
          <path d="M ${x + 12} ${y + 1} H ${x + boxW - 12} Q ${x + boxW - 1} ${y + 1} ${x + boxW - 1} ${y + 10} H ${x + 1} Q ${x + 1} ${y + 1} ${x + 12} ${y + 1} Z"
            fill="${nodeColor}" opacity="${isActive ? 0.92 : 0.42}"/>
          ${
            roleTag
              ? `
                <rect x="${x + boxW - 50}" y="${y - 9}" width="40" height="17" rx="8.5" fill="var(--bg-stage)" stroke="${nodeColor}" stroke-width="1.3"/>
                <text x="${x + boxW - 30}" y="${y + 2.8}" text-anchor="middle" fill="${nodeColor}" font-size="8.8" font-weight="800" font-family="var(--font-mono)">${roleTag}</text>
              `
              : ""
          }
          <g transform="translate(${x + 28}, ${y + 34})">
            <rect x="-19" y="-16" width="38" height="32" rx="8" fill="${nodeColor}" opacity="0.12"/>
            ${deviceIconSvg(kind, nodeColor)}
          </g>
          <text x="${x + 54}" y="${y + 30}" fill="var(--text-3)" font-size="9.2" font-weight="700" font-family="var(--font-mono)">${escHtml(truncText(nd.role, 15))}</text>
          <text x="${x + 54}" y="${y + 46}" fill="var(--text)" font-size="11.6" font-weight="700" font-family="var(--font-sans)">${escHtml(truncText(nd.label, 12))}</text>
          <text x="${cx}" y="${y + 72}" text-anchor="middle" fill="var(--text-2)" font-size="10.2" font-family="var(--font-mono)">${escHtml(truncText(nd.sub, 25))}</text>
          <rect x="${x + 12}" y="${y + 82}" width="${boxW - 24}" height="21" rx="6"
            fill="${faultActive && nd.faultBadge ? "rgba(251,113,133,0.18)" : "var(--bg-card-2)"}"
            stroke="${faultActive && nd.faultBadge ? "rgba(251,113,133,0.5)" : "var(--border)"}" stroke-width="1"/>
          <text x="${cx}" y="${y + 96}" text-anchor="middle"
            fill="${faultActive && nd.faultBadge ? "#fb7185" : nodeColor}"
            font-size="10" font-weight="700" font-family="var(--font-mono)">${escHtml(truncText(badgeText, 21))}</text>
        </g>
      `;
    })
    .join("");

  const popText = truncText(faultActive ? `拦截 · ${step.actionPop}` : step.actionPop, 22);
  const popW = Math.max(88, Math.min(182, popText.length * 8.6 + 24));
  const statusText = faultActive && step.faultStatus ? step.faultStatus : step.status;
  const dashDuration = (0.9 / state.speed).toFixed(2);

  const stepButtons = steps
    .map((s, idx) => {
      const isCur = idx === state.stepIdx;
      const isF = idx === flow.faultStep;
      const planeBadge = dual
        ? `<span class="step-pill-tag ${s.plane === "ctrl" ? "tag-ctrl" : "tag-data"}">${s.plane === "ctrl" ? "控制面" : "数据面"}</span>`
        : isF
          ? `<span class="tag-fault-dot" title="故障注入点">● 故障点</span>`
          : "";
      return `
        <button type="button" class="step-pill ${isCur ? "active" : ""} ${isF && state.isFault ? "is-fault-step" : ""}"
          data-action="select-step" data-step="${idx}">
          <span class="step-pill-top">
            <span>STEP ${idx + 1}</span>
            ${planeBadge}
          </span>
          <span class="step-pill-name">${escHtml(s.short.replace(/^\d+\s*/, ""))}</span>
        </button>
      `;
    })
    .join("");

  return `
    <section class="card" aria-label="动态拓扑流程图与报文演变">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num">⚡</span>
          <div>
            <h2 class="card-title">${escHtml(flow.title)}</h2>
            <div class="card-sub">当前步骤：${escHtml(step.title)} · 点击任意设备节点可跳至其关键交互步骤</div>
          </div>
        </div>
        <div class="mode-switch" role="group" aria-label="演示模式">
          <button type="button" class="mode-btn ${!state.isFault ? "active-normal" : ""}" data-action="set-mode" data-mode="normal">
            <span>●</span> 正常流程
          </button>
          <button type="button" class="mode-btn ${state.isFault ? "active-fault" : ""}" data-action="set-mode" data-mode="fault">
            <span>⚠</span> 故障拦截
          </button>
        </div>
      </div>

      <div class="flow-stage-wrap ${faultActive ? "fault-active" : ""}">
        <div class="flow-svg-scroll">
          <svg id="flow-svg" class="flow-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"
            data-fault="${faultActive ? "1" : "0"}" data-upper="${activePath.isUpper ? "1" : "0"}" data-speed="${state.speed}">
            <defs>
              <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="${activeColor}"/>
              </marker>
              <filter id="pkt-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>

            ${railGuides}
            ${backboneLines}
            ${historyArcs}

            <path d="${activePath.d}" fill="none" stroke="${activeColor}" stroke-width="6" opacity="0.16" stroke-linecap="round"/>
            <path id="active-hop-path" d="${activePath.d}" fill="none" stroke="${activeColor}" stroke-width="2.8"
              class="${dual && step.plane === "ctrl" ? "flow-link-ctrl" : "flow-link-animated"}"
              style="animation-duration:${dashDuration}s"
              stroke-linecap="round" marker-end="url(#arrow-active)"/>

            ${faultMarkerSvg}
            ${nodesSvg}

            <g id="flying-packet" transform="translate(${centers[step.fromIdx]}, ${activePath.isUpper ? nodeY - boxH / 2 - 20 : nodeY + boxH / 2 + 20})">
              <g transform="translate(0, ${activePath.isUpper ? -22 : 24})">
                <rect x="${-popW / 2}" y="-11" width="${popW}" height="22" rx="11"
                  fill="${faultActive ? "#3f0c1d" : "#0b192f"}"
                  stroke="${activeColor}" stroke-width="1.5"/>
                <text x="0" y="3.8" text-anchor="middle" fill="${faultActive ? "#fecdd3" : "#f0f9ff"}"
                  font-size="10.2" font-weight="700" font-family="var(--font-mono)">${escHtml(popText)}</text>
              </g>
              <circle r="10.5" fill="${activeColor}" opacity="0.28" filter="url(#pkt-glow)"/>
              <rect x="-8.5" y="-6" width="17" height="12" rx="3" fill="${activeColor}" stroke="#06111f" stroke-width="1.3"/>
              <path d="M-6.8 -4.2L0 1.2L6.8 -4.2" fill="none" stroke="#06111f" stroke-width="1.3" stroke-linecap="round"/>
            </g>
          </svg>
        </div>

        <div class="step-status-bar ${faultActive ? "is-fault" : ""}">
          <div class="step-status-main">
            <span class="dir-chip">${escHtml(step.dirLabel)}</span>
            <span class="step-status-text">${escHtml(statusText)}</span>
          </div>
          <span class="step-counter">第 ${state.stepIdx + 1} / ${steps.length} 步${state.isFault && !isFaultStep ? ` · 故障发生在第 ${flow.faultStep + 1} 步` : ""}</span>
        </div>

        ${
          state.isFault && flow.faultSummary
            ? `<div class="fault-summary-tip"><strong>故障场景说明：</strong>${escHtml(flow.faultSummary)}${!isFaultStep ? ` <button type="button" class="cli-act-btn" data-action="select-step" data-step="${flow.faultStep}" style="margin-left:6px">跳至第 ${flow.faultStep + 1} 步拦截点</button>` : ""}</div>`
            : ""
        }
      </div>

      <div class="flow-controls">
        <div class="ctrl-group">
          <button type="button" class="ctrl-btn" data-action="prev-step" ${state.stepIdx === 0 ? "disabled" : ""}>◀ 上一步</button>
          <button type="button" class="ctrl-btn primary" data-action="toggle-play">
            ${state.isPlaying ? "⏸ 暂停" : "▶ 自动播放"}
          </button>
          <button type="button" class="ctrl-btn" data-action="next-step" ${state.stepIdx === steps.length - 1 ? "disabled" : ""}>下一步 ▶</button>
          <button type="button" class="ctrl-btn" data-action="reset-flow">↺ 重置</button>
        </div>

        <div class="ctrl-group">
          <span class="card-sub">速率</span>
          <div class="speed-group" role="group" aria-label="播放速度">
            ${[0.6, 1, 1.6]
              .map(
                (sp) =>
                  `<button type="button" class="speed-btn ${state.speed === sp ? "active" : ""}" data-action="set-speed" data-speed="${sp}">${sp}x</button>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <div class="step-rail" role="tablist" aria-label="报文流步骤导航">
        ${stepButtons}
      </div>
      <div id="packet-inspector-slot"></div>
    </section>
  `;
}

export function startPacketFlight() {
  const svg = document.getElementById("flow-svg");
  const pathEl = document.getElementById("active-hop-path");
  const pktEl = document.getElementById("flying-packet");
  if (!svg || !pathEl || !pktEl || typeof pathEl.getTotalLength !== "function") {
    return () => {};
  }
  const totalLen = pathEl.getTotalLength();
  if (!totalLen) return () => {};

  const isFault = svg.dataset.fault === "1";
  const speed = parseFloat(svg.dataset.speed) || 1;
  const cycleMs = (isFault ? 1750 : 1950) / speed;
  let rafId = 0;
  let startTs = 0;

  function placeAt(ratio, opacity) {
    const pt = pathEl.getPointAtLength(totalLen * Math.max(0.02, Math.min(0.98, ratio)));
    pktEl.setAttribute("transform", `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
    pktEl.setAttribute("opacity", opacity.toFixed(2));
  }

  placeAt(isFault ? 0.36 : 0.48, 1);

  function tick(ts) {
    if (!startTs) startTs = ts - cycleMs * 0.34;
    const u = ((ts - startTs) % cycleMs) / cycleMs;

    if (isFault) {
      if (u < 0.56) {
        const p = u / 0.56;
        const eased = 1 - Math.pow(1 - p, 2);
        placeAt(0.04 + eased * 0.43, 1);
      } else if (u < 0.78) {
        const b = (u - 0.56) / 0.22;
        placeAt(0.47 - Math.sin(b * Math.PI) * 0.055, 1 - b * 0.35);
      } else {
        const f = (u - 0.78) / 0.22;
        placeAt(0.44, Math.max(0, 0.65 * (1 - f)));
      }
    } else if (u < 0.82) {
      const p = u / 0.82;
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      placeAt(0.04 + eased * 0.91, 1);
    } else {
      const f = (u - 0.82) / 0.18;
      placeAt(0.95, Math.max(0, 1 - f));
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
  return () => {
    if (rafId) cancelAnimationFrame(rafId);
  };
}

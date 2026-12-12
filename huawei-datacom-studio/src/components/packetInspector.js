import { escHtml } from "../lib/dom.js";
import { formatPlainInline, getPlainGuide } from "../lib/plainGuides.js";

const LAYER_LABELS = {
  l2: "L2",
  l3: "L3",
  l4: "L4",
  mpls: "TAG / TUNNEL",
  proto: "PROTO / CTRL",
  rose: "INTERCEPT",
};

export function highlightVrpLine(rawLine) {
  const trimmed = rawLine.trimStart();
  const lead = rawLine.slice(0, rawLine.length - trimmed.length);
  if (!trimmed) return " ";
  if (trimmed.startsWith("#")) {
    return `${escHtml(lead)}<span class="tok-cmt">${escHtml(trimmed)}</span>`;
  }
  let s = escHtml(trimmed);
  s = s.replace(
    /^(display|ping|tracert|capture-packet|refresh|reset|debugging)\b/,
    '<span class="tok-disp">$1</span>'
  );
  s = s.replace(/^(undo)\b/, '<span class="tok-undo">$1</span>');
  s = s.replace(
    /^(system-view|sysname|interface|quit|return|commit|vlan|ip|ipv6|ospf|ospfv3|isis|bgp|evpn|mpls|vxlan|bridge-domain|segment-routing|route-policy|acl|nat|dhcp|stp|eth-trunk|vrrp|bfd|traffic|qos|igmp|pim|multicast|netconf|telemetry|port|peer|area|network|import-route|preference|if-match|apply|rule|trust|mode|cost-style|undo)\b/,
    '<span class="tok-kw">$1</span>'
  );
  s = s.replace(/\b(\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?)\b/g, '<span class="tok-ip">$1</span>');
  return escHtml(lead) + s;
}

export function renderCliViewer({ groupId, tabs, activeKey, showComments, compact }) {
  const current = tabs.find((t) => t.key === activeKey) || tabs[0];
  if (!current) return "";

  const allLines = current.code.split("\n");
  const visibleLines =
    showComments || current.echo
      ? allLines
      : allLines.filter((ln) => !ln.trim().startsWith("#"));
  const displayLines = visibleLines.length ? visibleLines : allLines;

  const linesHtml = displayLines
    .map(
      (ln, i) =>
        `<div class="cli-line"><span class="cli-ln">${i + 1}</span><span class="cli-txt">${highlightVrpLine(ln)}</span></div>`
    )
    .join("");

  const tabsHtml = tabs
    .map((t) => {
      const isAct = t.key === current.key;
      const cls = isAct ? (t.fault ? "cli-tab active-fault" : "cli-tab active") : "cli-tab";
      return `<button type="button" class="${cls}" data-action="cli-tab" data-group="${escHtml(groupId)}" data-key="${escHtml(t.key)}">${escHtml(t.label)}</button>`;
    })
    .join("");

  return `
    <div class="cli-panel" data-cli-group="${escHtml(groupId)}">
      <div class="cli-head">
        <div class="cli-tabs" role="tablist">${tabsHtml}</div>
        <div class="cli-actions">
          ${
            !current.echo
              ? `<button type="button" class="cli-act-btn" data-action="toggle-comments">${showComments ? "隐藏注释" : "显示 1:1 注释"}</button>`
              : ""
          }
          <button type="button" class="cli-act-btn" data-action="copy-cli" data-group="${escHtml(groupId)}" data-key="${escHtml(current.key)}">复制</button>
        </div>
      </div>
      ${current.caption ? `<div class="cli-caption">${escHtml(current.caption)}</div>` : ""}
      <pre class="cli-pre" ${compact ? 'style="max-height:290px"' : ""}>${linesHtml}</pre>
    </div>
  `;
}

function computeSegmentDiff(prevSegs, curSegs) {
  if (!prevSegs || !prevSegs.length) {
    return {
      items: curSegs.map((s) => ({ ...s, diff: "init" })),
      removed: [],
    };
  }
  const prevLabels = new Set(prevSegs.map((s) => s.label));
  const prevLayers = new Set(prevSegs.map((s) => s.layer));
  const curLabels = new Set(curSegs.map((s) => s.label));

  const items = curSegs.map((s) => {
    if (prevLabels.has(s.label)) return { ...s, diff: "keep" };
    if (prevLayers.has(s.layer)) return { ...s, diff: "chg" };
    return { ...s, diff: "add" };
  });

  const removed = prevSegs
    .filter((s) => !curLabels.has(s.label) && !curSegs.some((c) => c.layer === s.layer && c.label !== s.label))
    .map((s) => s.label);

  return { items, removed };
}

function tokenizeHex(hexStr) {
  return String(hexStr || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function extractBytePairs(str) {
  return String(str || "").toUpperCase().match(/\b[0-9A-F]{2}\b/g) || [];
}

function computeHighlightedTokenIndexes(tokens, activeField, faultActive) {
  const hits = new Set();
  if (!activeField) return hits;
  const fHex = faultActive && activeField.faultHex ? activeField.faultHex : activeField.hex;
  const target = extractBytePairs(fHex);
  if (!target.length) return hits;

  const norm = tokens.map((t) => t.toUpperCase().replace(/[^0-9A-F]/g, ""));
  if (target.length >= 2) {
    for (let i = 0; i <= norm.length - target.length; i++) {
      let ok = true;
      for (let j = 0; j < target.length; j++) {
        if (norm[i + j] !== target[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (let j = 0; j < target.length; j++) hits.add(i + j);
      }
    }
  }
  if (!hits.size) {
    const tSet = new Set(target);
    norm.forEach((b, i) => {
      if (b.length === 2 && tSet.has(b)) hits.add(i);
    });
  }
  return hits;
}

export function getStepCliTabs(step, faultActive) {
  const tabs = [];
  if (step.vrp5 && step.vrp5.length) {
    tabs.push({ key: "vrp5", label: "VRP 5", code: step.vrp5.join("\n"), echo: false });
  }
  if (step.vrp8 && step.vrp8.length) {
    tabs.push({ key: "vrp8", label: "VRP 8", code: step.vrp8.join("\n"), echo: false });
  }
  if (step.faultVrp && step.faultVrp.length) {
    tabs.push({
      key: "fault",
      label: faultActive ? "⚠ 故障定位命令" : "故障定位",
      code: step.faultVrp.join("\n"),
      echo: false,
      fault: true,
    });
  }
  return tabs;
}

function renderStepEvolutionMatrix(topic, state) {
  const steps = topic.flow.steps || [];
  const dual = Boolean(topic.flow.dualPlane);
  const rowsHtml = steps
    .map((s, idx) => {
      const prev = idx > 0 ? steps[idx - 1] : null;
      const d = computeSegmentDiff(prev ? prev.segments : null, s.segments || []);
      const isCur = idx === state.stepIdx;
      const isFaultPt = idx === topic.flow.faultStep;
      const pills = d.items
        .map((seg) => {
          const mark = seg.diff === "add" ? "+" : seg.diff === "chg" ? "~" : "";
          const diffCls = seg.diff === "add" ? "mp-add" : seg.diff === "chg" ? "mp-chg" : "";
          return `<span class="matrix-pill seg-${escHtml(seg.layer || "l2")} ${diffCls}">${mark ? `<b>${mark}</b>` : ""}${escHtml(seg.label)}</span>`;
        })
        .join("");
      const removedTag = d.removed.length
        ? `<span class="matrix-rem">−${escHtml(d.removed.join(" / "))}</span>`
        : "";
      const planeTag = dual
        ? `<span class="step-pill-tag ${s.plane === "ctrl" ? "tag-ctrl" : "tag-data"}">${s.plane === "ctrl" ? "控制面" : "数据面"}</span>`
        : "";
      return `
        <tr class="matrix-row ${isCur ? "is-current" : ""} ${isFaultPt && state.isFault ? "is-fault" : ""}"
          data-action="select-step" data-step="${idx}" tabindex="0" role="button" aria-label="切换至第 ${idx + 1} 步">
          <td class="matrix-step-cell">
            <div class="matrix-step-top">
              <strong>S${idx + 1}</strong>
              ${planeTag}
              ${isFaultPt ? '<span class="tag-fault-dot">⚠</span>' : ""}
            </div>
            <div class="mono-sm" style="color:var(--text-3)">${escHtml(s.dirLabel)}</div>
          </td>
          <td>
            <div class="matrix-pills">${pills}${removedTag}</div>
          </td>
          <td class="matrix-op-cell">${escHtml(isFaultPt && state.isFault && s.tfFaultOp ? s.tfFaultOp : s.actionPop)}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="matrix-wrap">
      <div class="table-scroll">
        <table class="data-table matrix-table">
          <thead>
            <tr>
              <th style="width:165px">步骤 / 方向</th>
              <th>协议头封装叠层对比（<code>+</code>新增 · <code>~</code>变更 · <code>−</code>剥离）</th>
              <th style="width:200px">关键节点动作</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

export function renderPacketInspector(topic, state) {
  const steps = topic.flow.steps;
  const step = steps[state.stepIdx] || steps[0];
  const prevStep = state.stepIdx > 0 ? steps[state.stepIdx - 1] : null;
  const faultActive = state.isFault && state.stepIdx === topic.flow.faultStep;

  const wireText = faultActive && step.faultWire ? step.faultWire : step.wire;
  const tfOp = faultActive && step.tfFaultOp ? step.tfFaultOp : step.tfOp;
  const tfOut = faultActive && step.tfFaultOut ? step.tfFaultOut : step.tfOut;

  const diff = computeSegmentDiff(prevStep ? prevStep.segments : null, step.segments || []);
  const fields = step.fields || [];
  const selectedSeg =
    state.activeSegmentIdx != null ? diff.items[state.activeSegmentIdx] || null : null;
  const activeField =
    state.activeFieldIdx != null
      ? fields[state.activeFieldIdx] || null
      : selectedSeg
        ? fields.find((f) => f.cls === selectedSeg.layer) || null
        : null;

  const tokens = tokenizeHex(step.hex);
  const hitSet = computeHighlightedTokenIndexes(tokens, activeField, faultActive);
  const hitCls = faultActive && activeField && activeField.fault ? "hex-hit-fault" : "hex-hit";

  const segHtml = diff.items
    .map((seg, i) => {
      const layer = seg.layer || "l2";
      const diffBadge =
        seg.diff === "add"
          ? '<span class="seg-diff diff-add">+新增</span>'
          : seg.diff === "chg"
            ? '<span class="seg-diff diff-chg">~变更</span>'
            : seg.diff === "keep"
              ? '<span class="seg-diff diff-keep">沿用</span>'
              : "";
      return `
        <button type="button" class="seg-chip seg-${escHtml(layer)} ${state.activeSegmentIdx === i ? "selected" : ""}"
          data-action="select-seg" data-seg="${i}">
          <span class="seg-top">
            <span class="seg-layer">${escHtml(LAYER_LABELS[layer] || layer)}</span>
            ${diffBadge}
          </span>
          <span class="seg-name">${escHtml(seg.label)}</span>
        </button>
      `;
    })
    .join("");

  const hexHtml = tokens
    .map((tok, i) => {
      if (/^[0-9A-Fa-f]{2}$/.test(tok)) {
        return `<span class="hex-tok ${hitSet.has(i) ? hitCls : ""}" data-tok-idx="${i}">${escHtml(tok.toUpperCase())}</span>`;
      }
      return `<span class="hex-sep">${escHtml(tok)}</span>`;
    })
    .join("");

  const fieldsHtml = fields
    .map((f, i) => {
      const isFaultField = faultActive && (f.fault || f.faultVal || f.faultDesc);
      const isHi =
        state.activeFieldIdx === i || (selectedSeg && f.cls === selectedSeg.layer);
      const rowHits = [...computeHighlightedTokenIndexes(tokens, f, faultActive)].join(",");
      const valHtml =
        faultActive && f.faultVal
          ? `<span class="val-old">${escHtml(f.val)}</span><span class="val-fault">${escHtml(f.faultVal)}</span>`
          : escHtml(f.val);
      const hexCell =
        faultActive && f.faultHex
          ? `<span class="val-old mono-sm">${escHtml(f.hex)}</span><span class="val-fault mono-sm">${escHtml(f.faultHex)}</span>`
          : `<span class="mono-sm">${escHtml(f.hex)}</span>`;
      const descText = faultActive && f.faultDesc ? f.faultDesc : f.desc;
      return `
        <tr class="field-row ${isHi ? "highlighted" : ""} ${isFaultField ? "row-fault" : ""}"
          data-action="select-field" data-field="${i}" data-hex-target="${rowHits}" data-hex-fault="${isFaultField ? "1" : "0"}">
          <td><span class="layer-dot ld-${escHtml(f.cls || "l2")}">${escHtml(f.layer)}</span></td>
          <td><strong>${escHtml(f.name)}</strong><div class="card-sub mono-sm">${escHtml(f.len)}</div></td>
          <td>${valHtml}</td>
          <td>${hexCell}</td>
          <td style="color:var(--text-2)">${escHtml(descText)}</td>
        </tr>
      `;
    })
    .join("");

  const cliTabs = getStepCliTabs(step, faultActive);
  const cliHtml = renderCliViewer({
    groupId: "step-cli",
    tabs: cliTabs,
    activeKey: state.stepCliTab,
    showComments: state.showComments,
    compact: true,
  });

  const plainGuide = getPlainGuide(topic.id);
  const stepPlainText = plainGuide
    ? faultActive && plainGuide.faultStep
      ? plainGuide.faultStep
      : (plainGuide.steps && plainGuide.steps[state.stepIdx]) || ""
    : "";
  const plainStepHtml = stepPlainText
    ? `<div class="plain-step-banner ${faultActive ? "is-fault" : ""}"><span class="plain-step-kicker">${faultActive ? "⚠ 故障说人话" : "这一步说人话"}</span><span class="plain-step-text">${formatPlainInline(stepPlainText)}</span></div>`
    : "";

  return `
    <div class="inspector-body">
      ${plainStepHtml}
      <div class="wire-banner ${faultActive ? "is-fault" : ""}">
        <span class="wire-label">${faultActive ? "⚠ 异常线速帧" : "线速帧摘要"}</span>
        <span>${escHtml(wireText)}</span>
      </div>

      <div class="tf-pipeline">
        <div class="tf-box">
          <div class="tf-kicker">① 入站报文（IN）</div>
          <div class="tf-text">${escHtml(step.tfIn)}</div>
        </div>
        <div class="tf-arrow" aria-hidden="true">→</div>
        <div class="tf-box ${faultActive ? "tf-fault" : "tf-op"}">
          <div class="tf-kicker">${faultActive ? "② 故障触发 / 拦截动作" : "② 节点封装与决策（PROCESS）"}</div>
          <div class="tf-text">${escHtml(tfOp)}</div>
        </div>
        <div class="tf-arrow" aria-hidden="true">→</div>
        <div class="tf-box ${faultActive ? "tf-fault" : "tf-out"}">
          <div class="tf-kicker">${faultActive ? "③ 异常结果（FAULT）" : "③ 出站演变结果（OUT）"}</div>
          <div class="tf-text">${escHtml(tfOut)}</div>
        </div>
      </div>

      <div>
        <div class="sub-label-row">
          <span class="sub-label">协议头封装叠层演变${prevStep ? `（对比 Step ${state.stepIdx}）` : "（初始封装）"}</span>
          <div class="sub-label-tools">
            <span class="diff-legend">点击封装块联动高亮字段与字节</span>
            <button type="button" class="cli-act-btn ${state.showStepMatrix ? "is-on" : ""}" data-action="toggle-step-matrix" aria-pressed="${state.showStepMatrix ? "true" : "false"}">
              ${state.showStepMatrix ? "收起全景矩阵" : `全步骤封装矩阵 (${steps.length})`}
            </button>
          </div>
        </div>
        <div class="seg-strip">${segHtml}</div>
        ${
          diff.removed.length
            ? `<div class="stripped-row"><span>本跳剥离：</span>${diff.removed.map((r) => `<span class="stripped-chip">${escHtml(r)}</span>`).join("")}</div>`
            : ""
        }
        ${state.showStepMatrix ? renderStepEvolutionMatrix(topic, state) : ""}
      </div>

      <div>
        <div class="sub-label-row">
          <span class="sub-label">关键 HEX 字节流</span>
          <span class="diff-legend">${activeField ? `已锁定字段：${escHtml(activeField.name)}（再点取消）` : "悬停字段行实时预览 · 点击锁定对应字节"}</span>
        </div>
        <div class="hex-box" id="hex-box">${hexHtml}</div>
      </div>

      <div class="inspector-split">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>层级</th>
                <th>字段</th>
                <th>取值变化</th>
                <th>HEX</th>
                <th>工程含义</th>
              </tr>
            </thead>
            <tbody>${fieldsHtml}</tbody>
          </table>
        </div>
        <div>${cliHtml}</div>
      </div>
    </div>
  `;
}

import { escHtml } from "../lib/dom.js";

const FD_LAYER_META = {
  l2: { short: "L2", cssVar: "var(--hcia)" },
  l3: { short: "L3", cssVar: "var(--ok)" },
  l4: { short: "L4", cssVar: "var(--l4)" },
  mpls: { short: "TAG", cssVar: "var(--warn)" },
  proto: { short: "PROTO", cssVar: "var(--proto)" },
  rose: { short: "RULE", cssVar: "var(--fault)" },
};

function fdVisualLen(str) {
  let w = 0;
  for (const ch of String(str || "")) {
    const code = ch.codePointAt(0) || 0;
    if (
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xffef) ||
      code >= 0x1f000
    ) {
      w += 1.82;
    } else if ("ilI1.,:;|!'`·()[] ".includes(ch)) {
      w += 0.56;
    } else if ("MWQ@#%&→←↔−✓✗⚠".includes(ch)) {
      w += 1.15;
    } else if (code >= 65 && code <= 90) {
      w += 1.04;
    } else {
      w += 0.88;
    }
  }
  return w;
}

function fdTruncVisual(str, maxW) {
  const s = String(str || "");
  if (fdVisualLen(s) <= maxW) return s;
  let out = "";
  let w = 0;
  const limit = Math.max(2, maxW - 1.2);
  for (const ch of s) {
    const cw = fdVisualLen(ch);
    if (w + cw > limit) break;
    out += ch;
    w += cw;
  }
  return out.trimEnd() + "…";
}

function fdWrapLabel(str, maxW) {
  const s = String(str || "").trim();
  if (!s) return [""];
  if (fdVisualLen(s) <= maxW) return [s];

  let breakIdx = -1;
  let softIdx = -1;
  let w = 0;
  const chars = Array.from(s);
  for (let i = 0; i < chars.length; i++) {
    const cw = fdVisualLen(chars[i]);
    if (w + cw > maxW) {
      softIdx = Math.max(1, i);
      break;
    }
    w += cw;
    if (" ·/(".includes(chars[i]) && w >= maxW * 0.42) {
      breakIdx = chars[i] === "(" ? i : i + 1;
    }
  }
  const splitAt = breakIdx > 0 ? breakIdx : softIdx > 0 ? softIdx : chars.length;
  const line1 = chars.slice(0, splitAt).join("").trim();
  const rest = chars.slice(splitAt).join("").trim();
  if (!rest) return [fdTruncVisual(line1, maxW)];
  return [fdTruncVisual(line1, maxW), fdTruncVisual(rest, maxW)];
}

function fdMonoLen(str) {
  let w = 0;
  for (const ch of String(str || "")) {
    const code = ch.codePointAt(0) || 0;
    if (
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xffef) ||
      code >= 0x1f000
    ) {
      w += 1.88;
    } else {
      w += 1.02;
    }
  }
  return w;
}

function fdTruncMono(str, maxW) {
  const s = String(str || "");
  if (fdMonoLen(s) <= maxW) return s;
  let out = "";
  let w = 0;
  const limit = Math.max(2, maxW - 1.1);
  for (const ch of s) {
    const cw = fdMonoLen(ch);
    if (w + cw > limit) break;
    out += ch;
    w += cw;
  }
  return out.trimEnd() + "…";
}

function fdNormSegLabel(str) {
  return String(str || "").replace(/[*✓✗·\s]+/g, "").toLowerCase();
}

function fdEscPretty(str) {
  return escHtml(str).replace(/→/g, '<span class="fd-arr">→</span>').replace(/←/g, '<span class="fd-arr">←</span>');
}

function fdFaultBadgeTone(text) {
  const s = String(text || "");
  if (
    /(拒收|丢弃|丢语音|失败|错配|漏|缺|未达|未配|未收|无业务|无组播|无变更|无标签|无收包|无法|无\s*\*|无\s*L1|超时|中断|不可达|卡死|卡顿|黑洞|回灌|成环|误信|伪\s*Master|冲突|拦截|阻断|非法|错误|error|drop|stuck|halt|down|refused|169\.254|3\/0|仅\s*LLA|DSCP\s*0|Pri\s*0|RST\s*0x|≠|✗|!)/i.test(
      s
    )
  ) {
    return "fault";
  }
  if (/(正常|受保护|稳定|L2\s*透传|已通告|持续发流)/.test(s)) {
    return "ok";
  }
  return "neutral";
}

function fdCalcPillWidth(text, minW = 96, maxW = 276) {
  return Math.round(Math.max(minW, Math.min(maxW, fdMonoLen(text) * 6.5 + 38)));
}

function fdComputeSegDiff(prevSegs, curSegs, planeSwitch = false) {
  const safeCur = Array.isArray(curSegs) ? curSegs : [];
  const safePrev = planeSwitch ? [] : Array.isArray(prevSegs) ? prevSegs : [];
  if (!safePrev.length) {
    return {
      hasPrev: false,
      planeSwitch: Boolean(planeSwitch),
      prevItems: [],
      items: safeCur.map((seg, idx) => ({ ...seg, idx, diff: "init", fromLabel: "" })),
      removed: [],
      folded: [],
      addedCount: safeCur.length,
      changedCount: 0,
      removedCount: 0,
      foldedCount: 0,
    };
  }

  const prevUsed = new Array(safePrev.length).fill(false);
  const items = safeCur.map((seg, idx) => ({ ...seg, idx, diff: "", fromLabel: "" }));
  const prevItems = safePrev.map((seg, idx) => ({ ...seg, idx, status: "rem" }));

  // Pass 1: exact layer + label match (handles duplicate layers like MPLS Outer/Inner)
  items.forEach((item) => {
    const pIdx = safePrev.findIndex(
      (p, i) => !prevUsed[i] && p.label === item.label && p.layer === item.layer
    );
    if (pIdx !== -1) {
      prevUsed[pIdx] = true;
      prevItems[pIdx].status = "keep";
      item.diff = "keep";
    }
  });

  // Pass 1.5: normalized label match (e.g. MPLS "1025*" matches "1025" so popped "2048" is reported)
  items.forEach((item) => {
    if (item.diff) return;
    const norm = fdNormSegLabel(item.label);
    if (!norm) return;
    const pIdx = safePrev.findIndex(
      (p, i) => !prevUsed[i] && fdNormSegLabel(p.label) === norm
    );
    if (pIdx !== -1) {
      prevUsed[pIdx] = true;
      prevItems[pIdx].status = "keep";
      item.diff = "keep";
    }
  });

  // Pass 3: pair remaining items sharing the same layer as rewritten headers
  items.forEach((item) => {
    if (item.diff) return;
    const pIdx = safePrev.findIndex((p, i) => !prevUsed[i] && p.layer === item.layer);
    if (pIdx !== -1) {
      prevUsed[pIdx] = true;
      prevItems[pIdx].status = "chg";
      item.diff = "chg";
      item.fromLabel = safePrev[pIdx].label;
    } else {
      item.diff = "add";
    }
  });

  const hasOpaque = items.some((it) => /\bopaque\b|透传载荷|封装载荷/i.test(it.label));
  if (hasOpaque) {
    prevItems.forEach((p) => {
      if (p.status === "rem") p.status = "fold";
    });
  }
  const removed = prevItems.filter((p) => p.status === "rem").map((p) => p.label);
  const folded = prevItems.filter((p) => p.status === "fold").map((p) => p.label);
  return {
    hasPrev: true,
    prevItems,
    items,
    removed,
    folded,
    addedCount: items.filter((i) => i.diff === "add").length,
    changedCount: items.filter((i) => i.diff === "chg").length,
    removedCount: removed.length,
    foldedCount: folded.length,
  };
}

function fdClassifyEncapOp(segDiff, faultActive) {
  if (faultActive) return { label: "⚠ 拦截丢弃", cls: "op-fault" };
  if (!segDiff.hasPrev) return { label: segDiff.planeSwitch ? "数据面封装" : "初始封装", cls: "op-add" };
  const { addedCount: a, removedCount: r, changedCount: c, foldedCount: f } = segDiff;
  if (a > 0 && r === 0) return { label: `压入封装 +${a}`, cls: "op-add" };
  if (r > 0 && a === 0) return { label: `弹出解封装 −${r}`, cls: "op-rem" };
  if (a > 0 && r > 0) return { label: `重封装 +${a}/−${r}`, cls: "op-chg" };
  if (f > 0 && r === 0) return { label: "外层透传转发", cls: "op-keep" };
  if (c > 0) return { label: `头字段改写 ~${c}`, cls: "op-chg" };
  return { label: "原帧转发", cls: "op-keep" };
}

function fdBuildCalloutText(segDiff, faultActive) {
  if (faultActive) return { text: "⚠ 触发发包检测", tone: "fault" };
  if (!segDiff.hasPrev) {
    if (segDiff.planeSwitch) {
      const first = segDiff.items[0] ? fdTruncVisual(segDiff.items[0].label, 12) : "业务帧";
      return { text: `⚡ 封装 ${first}`, tone: "add" };
    }
    return { text: "✦ 组装原始帧", tone: "add" };
  }
  const added = segDiff.items.filter((i) => i.diff === "add");
  const changed = segDiff.items.filter((i) => i.diff === "chg");
  const removed = segDiff.removed || [];
  if (added.length && removed.length) {
    return {
      text: `↻ +${fdTruncVisual(added[0].label, 9)} / −${fdTruncVisual(removed[0], 8)}`,
      tone: "chg",
    };
  }
  if (added.length) {
    return { text: `＋ 压入 ${fdTruncVisual(added[0].label, 13)}`, tone: "add" };
  }
  if (removed.length) {
    return { text: `↑ 弹出 ${fdTruncVisual(removed[0], 13)}`, tone: "rem" };
  }
  if (segDiff.foldedCount > 0) {
    return { text: "➜ 外层查表 · 内层透传", tone: "keep" };
  }
  if (changed.length) {
    return { text: `↻ 改写 ${fdTruncVisual(changed[0].label, 13)}`, tone: "chg" };
  }
  return { text: "➜ 原帧直通转发", tone: "keep" };
}

function fdBuildSvgPacketTrain({
  actionText,
  segments,
  removed,
  activeColor,
  faultActive,
  activeSegIdx,
  interactive,
  compact,
  maxTotalW = 540,
  sheenClipId = "",
}) {
  const segList = Array.isArray(segments) ? segments.slice(0, 4) : [];
  const remList = Array.isArray(removed) ? removed.slice(0, 2) : [];
  const h = compact ? 20 : 25;
  const padX = compact ? 5 : 6;
  const gap = compact ? 3 : 4;
  const fontSize = compact ? 8.0 : 8.6;
  const charPx = compact ? 5.15 : 5.55;
  const blockPad = compact ? 12 : 14;

  let segCap = compact ? 15 : 17;
  let actCap = compact ? 15 : 18;

  function measure() {
    const act = actionText ? fdTruncMono(actionText, actCap) : "";
    const actW = act ? Math.round(Math.max(compact ? 48 : 58, fdMonoLen(act) * charPx + (compact ? 18 : 23))) : 0;
    const blocks = segList.map((seg, idx) => {
      const layer = FD_LAYER_META[seg.layer] ? seg.layer : "l2";
      const mark = seg.diff === "add" ? "+" : seg.diff === "chg" ? "~" : "";
      const txt = fdTruncMono(`${mark}${seg.label}`, segCap);
      const bw = Math.round(Math.max(compact ? 38 : 44, fdMonoLen(txt) * charPx + blockPad));
      return { idx, layer, txt, fullLabel: seg.label, diff: seg.diff, w: bw };
    });
    const remBlocks = remList.map((lbl) => {
      const txt = fdTruncMono(`−${lbl}`, Math.max(8, segCap - 2));
      const bw = Math.round(Math.max(36, fdMonoLen(txt) * charPx + 11));
      return { txt, fullLabel: lbl, w: bw };
    });
    const partsCount = (actW ? 1 : 0) + blocks.length + remBlocks.length;
    const innerW =
      actW +
      blocks.reduce((a, b) => a + b.w, 0) +
      remBlocks.reduce((a, b) => a + b.w, 0) +
      Math.max(0, partsCount - 1) * gap;
    return { act, actW, blocks, remBlocks, totalW: innerW + padX * 2 };
  }

  let layout = measure();
  while (layout.totalW > maxTotalW && segCap > 7.5) {
    segCap -= 1.5;
    actCap = Math.max(9, actCap - 1.2);
    layout = measure();
  }

  const { act, actW, blocks, remBlocks, totalW } = layout;
  const startX = -totalW / 2 + padX;
  const blockH = h - (compact ? 5 : 6);
  const blockY = -blockH / 2;
  const textY = compact ? 2.85 : 3.05;
  let cursor = startX;
  const parts = [];

  if (act && actW) {
    const pillR = blockH / 2;
    parts.push(`
      <rect x="${cursor.toFixed(1)}" y="${blockY.toFixed(1)}" width="${actW}" height="${blockH}" rx="${pillR.toFixed(1)}"
        fill="${activeColor}" fill-opacity="${faultActive ? "0.24" : "0.18"}"
        stroke="${activeColor}" stroke-opacity="0.55" stroke-width="0.9"/>
      <circle cx="${(cursor + (compact ? 6.5 : 7.5)).toFixed(1)}" cy="0" r="${compact ? 2.1 : 2.4}" fill="${activeColor}"/>
      <text x="${(cursor + actW / 2 + (compact ? 3.2 : 3.8)).toFixed(1)}" y="${textY}" text-anchor="middle"
        class="pkt-pill-text ${faultActive ? "is-fault" : ""}"
        font-size="${(fontSize - 0.1).toFixed(1)}" font-weight="800" font-family="var(--font-mono)">${escHtml(act)}</text>
    `);
    cursor += actW + gap;
  }

  blocks.forEach((b, bOrder) => {
    const meta = FD_LAYER_META[b.layer] || FD_LAYER_META.l2;
    const isSel = interactive && activeSegIdx === b.idx;
    const cx = cursor + b.w / 2;
    const diffLabel =
      b.diff === "add" || b.diff === "init"
        ? "（本步压入封装）"
        : b.diff === "chg"
          ? "（本步改写字段）"
          : "";
    const diffBarCol =
      b.diff === "add" || b.diff === "init" ? "var(--ok)" : b.diff === "chg" ? "var(--warn)" : "";
    const tip = `${meta.short} · ${b.fullLabel}${diffLabel}${interactive ? " · 点击联动高亮下方 HEX 字节" : ""}`;
    const attrs = interactive
      ? `class="fd-seg-block fd-seg-${b.layer} ${isSel ? "is-selected" : ""}" data-action="select-seg" data-seg="${b.idx}" data-flow-seg="${b.idx}" data-fd-diff="${b.diff || "keep"}" data-fd-order="${bOrder}" data-fd-cx="${cx.toFixed(1)}" role="button" tabindex="0"`
      : `class="fd-seg-block fd-seg-${b.layer} is-passive"`;
    parts.push(`
      <g ${attrs}>
        <title>${escHtml(tip)}</title>
        <g class="fd-seg-inner">
          <rect class="fd-seg-rect" x="${cursor.toFixed(1)}" y="${blockY.toFixed(1)}" width="${b.w}" height="${blockH}" rx="4.5"
            stroke="${isSel ? "var(--accent)" : meta.cssVar}" stroke-width="${isSel ? "1.8" : "1.05"}"/>
          ${
            diffBarCol
              ? `<rect class="fd-seg-bar" x="${(cursor + 3).toFixed(1)}" y="${(blockY + blockH - 2.1).toFixed(1)}" width="${Math.max(6, b.w - 6)}" height="2" rx="1" fill="${diffBarCol}" opacity="0.95"/>`
              : ""
          }
          <text x="${cx.toFixed(1)}" y="${textY}" text-anchor="middle"
            class="fd-seg-txt" font-size="${fontSize}" font-weight="700" font-family="var(--font-mono)">${escHtml(b.txt)}</text>
        </g>
      </g>
    `);
    cursor += b.w + gap;
  });

  remBlocks.forEach((rb, rOrder) => {
    const cx = cursor + rb.w / 2;
    parts.push(`
      <g class="fd-seg-rem" data-fd-rem="${rOrder}" data-fd-cx="${cx.toFixed(1)}">
        <title>${escHtml(`本步剥离：${rb.fullLabel}`)}</title>
        <g class="fd-seg-rem-inner">
          <rect x="${cursor.toFixed(1)}" y="${blockY.toFixed(1)}" width="${rb.w}" height="${blockH}" rx="4.5"
            fill="rgba(251,113,133,0.12)" stroke="var(--fault)" stroke-opacity="0.7" stroke-width="0.95" stroke-dasharray="2.5 2"/>
          <text x="${cx.toFixed(1)}" y="${textY}" text-anchor="middle"
            fill="var(--fault)" font-size="${(fontSize - 0.35).toFixed(1)}" font-weight="700" font-family="var(--font-mono)"
            text-decoration="line-through" opacity="0.94">${escHtml(rb.txt)}</text>
        </g>
      </g>
    `);
    cursor += rb.w + gap;
  });

  const sheenMarkup = sheenClipId
    ? `
      <defs>
        <clipPath id="${sheenClipId}">
          <rect x="${(-totalW / 2).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${totalW}" height="${h}" rx="${compact ? 7 : 8.5}"/>
        </clipPath>
      </defs>
      <g clip-path="url(#${sheenClipId})" pointer-events="none">
        <polygon id="fd-train-sheen" points="-18,${(-h / 2 - 2).toFixed(1)} 4,${(-h / 2 - 2).toFixed(1)} -6,${(h / 2 + 2).toFixed(1)} -28,${(h / 2 + 2).toFixed(1)}"
          fill="#ffffff" opacity="0" transform="translate(${(-totalW / 2 - 30).toFixed(1)}, 0)"/>
      </g>
    `
    : "";

  const markup = `
    <rect x="${(-totalW / 2).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${totalW}" height="${h}" rx="${compact ? 7 : 8.5}"
      class="pkt-pill-bg pkt-train-shell ${faultActive ? "is-fault" : ""}"
      stroke="${activeColor}" stroke-width="${compact ? 1.15 : 1.4}"/>
    ${parts.join("")}
    ${sheenMarkup}
  `;

  return { width: totalW, height: h, markup };
}

function fdInferDeviceKind(node) {
  const id = String(node.id || "").toLowerCase();
  const hay = `${node.id} ${node.role} ${node.label}`.toLowerCase();
  if (/(rogue|非法|攻击|spoof)/.test(hay)) return "rogue";
  if (id === "gate" || /(核验门|policy gate|check)/.test(hay)) return "gate";
  if (
    id === "chan" ||
    (/(ssh\/tls|加密通道|tunnel|channel)/.test(hay) && !/(pe|router|r1|r2)/.test(id))
  ) {
    return "tunnel";
  }
  if (/(phone|voice|sip|rtp|语音终端)/.test(hay)) return "phone";
  if (id === "dis" || /(pseudonode|伪节点)/.test(hay)) return "pseudonode";
  if (/(fw|firewall|usg|security|防火墙)/.test(hay)) return "firewall";
  if (/(ctrl|controller|nce|collector|nms|tsdb|控制器|采集)/.test(hay)) return "controller";
  if (/(srv|server|web|dhcp|服务器|应用)/.test(hay)) return "server";
  if (/(pc|host|client|vm|rcv|receiver|终端|主机|客户端|接收)/.test(hay)) return "host";
  if (/(sw|leaf|spine|switch|access|agg|l2|交换机|relay)/.test(hay)) return "switch";
  return "router";
}

function fdDeviceIconSvg(kind, color) {
  switch (kind) {
    case "host":
      return `
        <rect x="-12.5" y="-9.5" width="25" height="15.5" rx="2.5" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="1.75"/>
        <path d="M-8.5 -5.5h6M-4.5 6l-1.8 3.8h12.6L4.5 6M-8.5 9.8h17" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case "phone":
      return `
        <rect x="-11" y="-9.5" width="22" height="19" rx="3" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="1.7"/>
        <rect x="-7.2" y="-6.2" width="14.4" height="6.4" rx="1.4" fill="none" stroke="${color}" stroke-width="1.35"/>
        <circle cx="-4.5" cy="4.2" r="1.2" fill="${color}"/>
        <circle cx="0" cy="4.2" r="1.2" fill="${color}"/>
        <circle cx="4.5" cy="4.2" r="1.2" fill="${color}"/>
      `;
    case "rogue":
      return `
        <path d="M0 -11.5L12 9.5H-12Z" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="1.75" stroke-linejoin="round"/>
        <path d="M0 -4.2v6" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>
        <circle cx="0" cy="5.5" r="1.3" fill="${color}"/>
      `;
    case "gate":
      return `
        <path d="M0 -11.5L10.5 -7v6.2c0 6.2-4.4 10.6-10.5 12.3C-6.1 9.8-10.5 5.4-10.5-.8V-7Z" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.75" stroke-linejoin="round"/>
        <path d="M-4.3 0.3L-1.2 3.4L4.8 -3" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case "tunnel":
      return `
        <rect x="-9.5" y="-1.5" width="19" height="11.5" rx="2.6" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.75"/>
        <path d="M-5.5 -1.5v-3.8a5.5 5.5 0 0 1 11 0v3.8" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round"/>
        <circle cx="0" cy="3.8" r="1.6" fill="${color}"/>
        <path d="M0 5.3v2" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>
      `;
    case "pseudonode":
      return `
        <circle cx="0" cy="0" r="10.8" fill="${color}" fill-opacity="0.1" stroke="${color}" stroke-width="1.6" stroke-dasharray="3.2 2.4"/>
        <circle cx="0" cy="0" r="3.4" fill="${color}"/>
        <circle cx="-7" cy="-5.2" r="1.6" fill="${color}"/>
        <circle cx="7" cy="-5.2" r="1.6" fill="${color}"/>
        <circle cx="0" cy="7.8" r="1.6" fill="${color}"/>
        <path d="M-5.5 -4.1L-2.5 -1.8M5.5 -4.1L2.5 -1.8M0 6.2V3.4" stroke="${color}" stroke-width="1.25"/>
      `;
    case "server":
      return `
        <rect x="-11.5" y="-10.5" width="23" height="8.6" rx="2" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="1.7"/>
        <rect x="-11.5" y="1.4" width="23" height="8.6" rx="2" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="1.7"/>
        <circle cx="-6.8" cy="-6.2" r="1.4" fill="${color}"/>
        <circle cx="-6.8" cy="5.7" r="1.4" fill="${color}"/>
        <path d="M-1 -6.2h7.8M-1 5.7h7.8" stroke="${color}" stroke-width="1.55" stroke-linecap="round"/>
      `;
    case "controller":
      return `
        <polygon points="0,-11.5 11.2,-5.5 11.2,5.5 0,11.5 -11.2,5.5 -11.2,-5.5" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.7"/>
        <circle cx="0" cy="0" r="3.4" fill="${color}"/>
        <path d="M0 -7.8v4.2M0 3.6v4.2M-7.2 -3.6l3.7 1.9M3.5 1.7l3.7 1.9M7.2 -3.6l-3.7 1.9M-3.5 1.7l-3.7 1.9" stroke="${color}" stroke-width="1.35" stroke-linecap="round"/>
      `;
    case "firewall":
      return `
        <rect x="-11.5" y="-9.5" width="23" height="19" rx="2.5" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.75"/>
        <path d="M-11.5 -3.1h23M-11.5 3.1h23M-3.8 -9.5v6.4M3.8 -9.5v6.4M0 -3.1v6.2M-5.5 3.1V9.5M5.5 3.1V9.5" stroke="${color}" stroke-width="1.35"/>
      `;
    case "switch":
      return `
        <rect x="-13.2" y="-8.2" width="26.4" height="16.4" rx="3" fill="${color}" fill-opacity="0.13" stroke="${color}" stroke-width="1.75"/>
        <path d="M-7.8 -2.9h11.6m0 0l-2.6-2.4M3.8 -2.9L1.2 -0.5M7.8 2.9H-3.8m0 0l2.6-2.4M-3.8 2.9l2.6 2.4" stroke="${color}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    default:
      return `
        <circle cx="0" cy="0" r="11" fill="${color}" fill-opacity="0.13" stroke="${color}" stroke-width="1.75"/>
        <path d="M-6.2 0h12.4M0 -6.2v12.4M-6.2 0l2.3-2.2M-6.2 0l2.3 2.2M6.2 0L3.9-2.2M6.2 0L3.9 2.2M0 -6.2l-2.2 2.3M0 -6.2l2.2 2.3M0 6.2l-2.2-2.3M0 6.2l2.2-2.3" stroke="${color}" stroke-width="1.42" stroke-linecap="round" stroke-linejoin="round"/>
      `;
  }
}

const FD_THEME_COLOR_MAP = {
  "#38bdf8": "var(--accent)",
  "#818cf8": "var(--hcip)",
  "#10b981": "var(--ok)",
  "#34d399": "var(--ok)",
  "#f59e0b": "var(--hcie)",
  "#fbbf24": "var(--warn)",
  "#a78bfa": "var(--proto)",
  "#fb7185": "var(--fault)",
  "#22d3ee": "var(--l4)",
  "#94a3b8": "var(--text-3)",
};

function fdThemeColor(raw, fallback = "var(--accent)") {
  if (!raw) return fallback;
  const key = String(raw).trim().toLowerCase();
  return FD_THEME_COLOR_MAP[key] || raw;
}

function fdStepColor(step, dual, faultActive) {
  if (faultActive) return "var(--fault)";
  if (dual) return step.plane === "ctrl" ? "var(--proto)" : "var(--ok)";
  return step.plane === "return" || step.toIdx < step.fromIdx ? "var(--ok)" : "var(--accent)";
}

function fdStepKindClass(step, dual, faultActive) {
  if (faultActive) return "is-fault";
  if (dual) return step.plane === "ctrl" ? "is-ctrl" : "is-data";
  return step.plane === "return" || step.toIdx < step.fromIdx ? "is-return" : "is-forward";
}

function fdStepIsUpper(step, dual) {
  return dual ? step.plane === "ctrl" : step.plane !== "return" && step.toIdx >= step.fromIdx;
}

function fdGetNodeLayout(count, width) {
  if (count === 3) {
    return {
      boxW: 228,
      boxH: 120,
      centers: [168, width / 2, width - 168],
    };
  }
  const boxW = count === 4 ? 202 : Math.max(146, Math.floor((width - 80 - (count - 1) * 28) / count));
  const margin = Math.round(boxW / 2 + 26);
  const span = width - margin * 2;
  return {
    boxW,
    boxH: 120,
    centers: Array.from({ length: count }, (_, i) =>
      count === 1 ? width / 2 : Math.round(margin + (span * i) / (count - 1))
    ),
  };
}

function fdComputeLanes(steps, dual, activeIdx) {
  const groups = { upper: [], lower: [] };
  steps.forEach((s, idx) => {
    const isUpper = fdStepIsUpper(s, dual);
    const lo = Math.min(s.fromIdx, s.toIdx);
    const hi = Math.max(s.fromIdx, s.toIdx);
    groups[isUpper ? "upper" : "lower"].push({ idx, lo, hi, span: hi - lo });
  });

  const result = new Array(steps.length);
  for (const side of ["upper", "lower"]) {
    const list = groups[side].sort((a, b) => a.span - b.span || a.lo - b.lo || a.idx - b.idx);
    const laneSlots = [];
    for (const item of list) {
      let chosen = -1;
      for (let l = 0; l < laneSlots.length; l++) {
        const collides = laneSlots[l].some(
          (other) => Math.max(other.lo, item.lo) < Math.min(other.hi, item.hi)
        );
        if (!collides) {
          chosen = l;
          break;
        }
      }
      if (chosen === -1) {
        chosen = laneSlots.length;
        laneSlots.push([]);
      }
      laneSlots[chosen].push(item);
      result[item.idx] = {
        isUpper: side === "upper",
        lane: chosen,
        span: item.span,
        isActive: item.idx === activeIdx,
      };
    }
    const maxLane = Math.max(0, laneSlots.length - 1);
    for (const item of list) {
      result[item.idx].maxLane = maxLane;
    }
  }
  return result;
}

function fdLerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function fdSplitCubic(p0, p1, p2, p3, t) {
  const q0 = fdLerpPt(p0, p1, t);
  const q1 = fdLerpPt(p1, p2, t);
  const q2 = fdLerpPt(p2, p3, t);
  const r0 = fdLerpPt(q0, q1, t);
  const r1 = fdLerpPt(q1, q2, t);
  const s = fdLerpPt(r0, r1, t);
  return {
    left: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${q0.x.toFixed(1)} ${q0.y.toFixed(1)}, ${r0.x.toFixed(1)} ${r0.y.toFixed(1)}, ${s.x.toFixed(1)} ${s.y.toFixed(1)}`,
    right: `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} C ${r1.x.toFixed(1)} ${r1.y.toFixed(1)}, ${q2.x.toFixed(1)} ${q2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    point: s,
  };
}

function fdBuildHopPath(x1, x2, laneInfo, nodeY, boxH, boxW) {
  const dir = x2 >= x1 ? 1 : -1;
  const dist = Math.abs(x2 - x1);
  const topY = nodeY - boxH / 2;
  const botY = nodeY + boxH / 2;
  const isUpper = laneInfo.isUpper;
  const lane = laneInfo.lane || 0;
  const maxAnchor = Math.min(boxW * 0.34, 62);
  const anchorOffset = Math.min(maxAnchor, 22 + lane * 14);
  const sx = x1 + dir * anchorOffset;
  const ex = x2 - dir * anchorOffset;
  const sy = isUpper ? topY - 4 : botY + 4;

  const baseCtrl = 52 + Math.min(20, Math.max(0, laneInfo.span - 1) * 10);
  const laneStep = laneInfo.maxLane >= 3 ? 10 : 14;
  const ctrlH = Math.min(88, baseCtrl + lane * laneStep);
  const cy = isUpper ? sy - ctrlH : sy + ctrlH;

  const p0 = { x: sx, y: sy };
  const p1 = { x: sx, y: cy };
  const p2 = { x: ex, y: cy };
  const p3 = { x: ex, y: sy };
  const mid = fdSplitCubic(p0, p1, p2, p3, 0.5);
  const approxLen = Math.max(120, dist + ctrlH * 0.9);
  const tGap = Math.min(0.11, 18 / approxLen);
  const leftShort = fdSplitCubic(p0, p1, p2, p3, 0.5 - tGap);
  const rightShort = fdSplitCubic(p0, p1, p2, p3, 0.5 + tGap);

  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${cy.toFixed(1)}, ${ex.toFixed(1)} ${cy.toFixed(1)}, ${ex.toFixed(1)} ${sy.toFixed(1)}`,
    leftD: leftShort.left,
    rightD: rightShort.right,
    isUpper,
    dir,
    sx,
    ex,
    sy,
    midX: mid.point.x,
    midY: mid.point.y,
    endX: ex,
    endY: sy,
  };
}

function fdTinyArrow(cx, cy, dir, color, opacity = 0.9) {
  const s = dir >= 0 ? 1 : -1;
  const pts = `${(cx + s * 4).toFixed(1)},${cy.toFixed(1)} ${(cx - s * 2.5).toFixed(1)},${(cy - 3).toFixed(1)} ${(cx - s * 1.1).toFixed(1)},${cy.toFixed(1)} ${(cx - s * 2.5).toFixed(1)},${(cy + 3).toFixed(1)}`;
  return `<polygon points="${pts}" fill="${color}" opacity="${opacity}"/>`;
}

export function renderMiniFlowSvg(topicMeta) {
  const nodes =
    Array.isArray(topicMeta.miniNodes) && topicMeta.miniNodes.length
      ? topicMeta.miniNodes
      : [
          { id: "N1", color: "#38bdf8" },
          { id: "N2", color: "#818cf8" },
          { id: "N3", color: "#34d399" },
        ];
  const dual = Boolean(topicMeta.dualPlane);
  const W = 320;
  const H = 104;
  const midY = 52;
  const count = nodes.length;
  const boxW = count === 3 ? 68 : 56;
  const boxH = 30;
  const margin = count === 3 ? 52 : 39;
  const span = W - margin * 2;
  const xs = nodes.map((_, i) => (count === 1 ? W / 2 : margin + (span * i) / (count - 1)));
  const topCol = dual ? "var(--proto)" : fdThemeColor(topicMeta.accent, "var(--accent)");
  const botCol = "var(--ok)";

  const xFirst = xs[0];
  const xLast = xs[count - 1];
  const topSy = midY - boxH / 2 - 2;
  const botSy = midY + boxH / 2 + 2;
  const topCy = 12;
  const botCy = H - 12;
  const topPeakY = (topSy + 3 * topCy) / 4;
  const botPeakY = (botSy + 3 * botCy) / 4;
  const midX = (xFirst + xLast) / 2;

  const links = xs
    .slice(0, -1)
    .map((x, i) => {
      const lx1 = x + boxW / 2;
      const lx2 = xs[i + 1] - boxW / 2;
      return `
        <line x1="${lx1.toFixed(1)}" y1="${midY}" x2="${lx2.toFixed(1)}" y2="${midY}" stroke="var(--border-strong)" stroke-width="2" opacity="0.55"/>
        <circle cx="${lx1.toFixed(1)}" cy="${midY}" r="2" fill="${nodes[i].color || topCol}" opacity="0.85"/>
        <circle cx="${lx2.toFixed(1)}" cy="${midY}" r="2" fill="${nodes[i + 1].color || botCol}" opacity="0.85"/>
      `;
    })
    .join("");

  const planeStrips = dual
    ? `
      <rect x="6" y="4" width="${W - 12}" height="24" rx="5" fill="var(--proto)" opacity="0.08"/>
      <rect x="6" y="${H - 28}" width="${W - 12}" height="24" rx="5" fill="var(--ok)" opacity="0.08"/>
    `
    : "";

  const topSubArc =
    count >= 4
      ? `<path d="M ${(xs[0] + 6).toFixed(1)} ${topSy} C ${(xs[0] + 6).toFixed(1)} 23, ${(xs[2] - 6).toFixed(1)} 23, ${(xs[2] - 6).toFixed(1)} ${topSy}" fill="none" stroke="${topCol}" stroke-width="1.25" stroke-dasharray="2.5 3" opacity="0.42"/>`
      : "";
  const topArcGlow = `<path d="M ${xFirst.toFixed(1)} ${topSy} C ${xFirst.toFixed(1)} ${topCy}, ${xLast.toFixed(1)} ${topCy}, ${xLast.toFixed(1)} ${topSy}" fill="none" stroke="${topCol}" stroke-width="4.2" opacity="0.14"/>`;
  const topArc = `<path class="mini-arc-top" d="M ${xFirst.toFixed(1)} ${topSy} C ${xFirst.toFixed(1)} ${topCy}, ${xLast.toFixed(1)} ${topCy}, ${xLast.toFixed(1)} ${topSy}" fill="none" stroke="${topCol}" stroke-width="1.75" stroke-dasharray="${dual ? "4 3" : "5 3"}" opacity="0.9"/>`;
  const botArcGlow = `<path d="M ${xLast.toFixed(1)} ${botSy} C ${xLast.toFixed(1)} ${botCy}, ${xFirst.toFixed(1)} ${botCy}, ${xFirst.toFixed(1)} ${botSy}" fill="none" stroke="${botCol}" stroke-width="4" opacity="0.12"/>`;
  const botArc = `<path class="mini-arc-bot" d="M ${xLast.toFixed(1)} ${botSy} C ${xLast.toFixed(1)} ${botCy}, ${xFirst.toFixed(1)} ${botCy}, ${xFirst.toFixed(1)} ${botSy}" fill="none" stroke="${botCol}" stroke-width="1.7" stroke-dasharray="5 3" opacity="0.82"/>`;

  const faultOnBot =
    dual && Number(topicMeta.faultStep || 0) >= Math.ceil(Number(topicMeta.stepCount || 6) / 2);
  const fx = faultOnBot ? midX : Math.round(xFirst + (xLast - xFirst) * 0.62);
  const fy = faultOnBot ? botPeakY : topPeakY;
  const stepLabel = topicMeta.stepCount ? `${topicMeta.stepCount} 步` : "";

  const nodeBoxes = nodes
    .map((nd, i) => {
      const cx = xs[i];
      const x = cx - boxW / 2;
      const y = midY - boxH / 2;
      const col = fdThemeColor(nd.color, "var(--accent)");
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${boxW}" height="${boxH}" rx="7"
          fill="var(--bg-card)" stroke="${col}" stroke-width="1.3"/>
        <rect x="${(x + 1).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${boxW - 2}" height="5.2" rx="2.6" fill="${col}" opacity="0.72"/>
        <text x="${cx.toFixed(1)}" y="${(midY + 6).toFixed(1)}" text-anchor="middle"
          fill="var(--text)" font-size="9.2" font-weight="700" font-family="var(--font-mono)">${escHtml(fdTruncVisual(nd.id, 7.6))}</text>
      `;
    })
    .join("");

  return `
    <svg class="mini-flow-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${planeStrips}
      <text x="11" y="14" fill="${topCol}" font-size="7.5" font-weight="700" font-family="var(--font-sans)" opacity="0.92">${dual ? "▲ 控制面" : "→ 请求"}</text>
      <text x="11" y="${H - 6}" fill="${botCol}" font-size="7.5" font-weight="700" font-family="var(--font-sans)" opacity="0.92">${dual ? "▼ 数据面" : "← 响应"}</text>
      ${stepLabel ? `<text x="${W - 11}" y="14" text-anchor="end" fill="var(--text-3)" font-size="7.4" font-weight="700" font-family="var(--font-mono)">${escHtml(stepLabel)}</text>` : ""}
      ${links}
      ${topSubArc}
      ${topArcGlow}
      ${topArc}
      ${fdTinyArrow(faultOnBot ? midX : midX - 18, topPeakY, 1, topCol, 0.95)}
      ${botArcGlow}
      ${botArc}
      ${fdTinyArrow(faultOnBot ? midX + 26 : midX, botPeakY, -1, botCol, 0.92)}
      <circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="5.2" class="fault-barrier-core" stroke="var(--fault)" stroke-width="1.35"/>
      <path d="M${(fx - 2).toFixed(1)} ${(fy - 2).toFixed(1)}L${(fx + 2).toFixed(1)} ${(fy + 2).toFixed(1)}M${(fx + 2).toFixed(1)} ${(fy - 2).toFixed(1)}L${(fx - 2).toFixed(1)} ${(fy + 2).toFixed(1)}" stroke="var(--fault)" stroke-width="1.25" stroke-linecap="round"/>
      ${nodeBoxes}
    </svg>
  `;
}

function fdRenderTopologySvg(flow, state, segDiff, planeSwitch = false) {
  const steps = flow.steps;
  const step = steps[state.stepIdx] || steps[0];
  const prevStep = state.stepIdx > 0 ? steps[state.stepIdx - 1] : null;
  const isFaultStep = state.stepIdx === flow.faultStep;
  const faultActive = state.isFault && isFaultStep;
  const dual = Boolean(flow.dualPlane);
  const showAll = Boolean(state.flowShowAll);
  const showPacket = state.flowShowPacket !== false;

  const W = 980;
  const H = dual ? 426 : 398;
  const nodeY = Math.round(H / 2);
  const { boxW, boxH, centers } = fdGetNodeLayout(flow.nodes.length, W);
  const topY = nodeY - boxH / 2;
  const botY = nodeY + boxH / 2;

  const activeColor = fdStepColor(step, dual, faultActive);
  const lanes = fdComputeLanes(steps, dual, state.stepIdx);
  const paths = steps.map((s, idx) =>
    fdBuildHopPath(centers[s.fromIdx], centers[s.toIdx], lanes[idx], nodeY, boxH, boxW)
  );
  const activePath = paths[state.stepIdx];
  const loHop = Math.min(step.fromIdx, step.toIdx);
  const hiHop = Math.max(step.fromIdx, step.toIdx);

  const laneGuides = dual
    ? `
      <rect x="18" y="8" width="${W - 36}" height="24" rx="7" fill="var(--proto-soft)" stroke="var(--proto)" stroke-opacity="${step.plane === "ctrl" ? "0.42" : "0.14"}" stroke-width="1"/>
      <rect x="18" y="36" width="${W - 36}" height="${topY - 42}" rx="10" fill="var(--proto)" opacity="${step.plane === "ctrl" ? "0.045" : "0.015"}"/>
      <circle cx="31" cy="20" r="3.2" fill="var(--proto)" opacity="${step.plane === "ctrl" ? "1" : "0.4"}"/>
      <text x="41" y="24" fill="var(--proto)" font-size="10.8" font-weight="700" font-family="var(--font-sans)" opacity="${step.plane === "ctrl" ? "1" : "0.62"}">${escHtml(flow.ctrlPlaneLabel || "控制面 · 路由与信令协商")}</text>
      <text x="${W - 30}" y="23.5" text-anchor="end" fill="var(--proto)" font-size="9.2" font-weight="800" font-family="var(--font-mono)" opacity="${step.plane === "ctrl" ? "0.96" : "0.38"}">${step.plane === "ctrl" ? "ACTIVE" : "STANDBY"}</text>

      <rect x="18" y="${botY + 6}" width="${W - 36}" height="${H - botY - 42}" rx="10" fill="var(--ok)" opacity="${step.plane === "data" ? "0.045" : "0.015"}"/>
      <rect x="18" y="${H - 32}" width="${W - 36}" height="24" rx="7" fill="var(--ok-soft)" stroke="var(--ok)" stroke-opacity="${step.plane === "data" ? "0.42" : "0.14"}" stroke-width="1"/>
      <circle cx="31" cy="${H - 20}" r="3.2" fill="var(--ok)" opacity="${step.plane === "data" ? "1" : "0.4"}"/>
      <text x="41" y="${H - 16}" fill="var(--ok)" font-size="10.8" font-weight="700" font-family="var(--font-sans)" opacity="${step.plane === "data" ? "1" : "0.62"}">${escHtml(flow.dataPlaneLabel || "数据面 · 封装与高速转发")}</text>
      <text x="${W - 30}" y="${H - 16.5}" text-anchor="end" fill="var(--ok)" font-size="9.2" font-weight="800" font-family="var(--font-mono)" opacity="${step.plane === "data" ? "0.96" : "0.38"}">${step.plane === "data" ? "ACTIVE" : "STANDBY"}</text>
    `
    : `
      <rect x="18" y="8" width="${W - 36}" height="22" rx="6" fill="var(--accent)" opacity="${activePath.isUpper ? "0.075" : "0.025"}"/>
      <text x="29" y="22.5" fill="${activePath.isUpper ? (faultActive ? "var(--fault)" : "var(--accent)") : "var(--text-3)"}" font-size="10.2" font-weight="700" font-family="var(--font-sans)">→ 正向请求 / 控制建链通道</text>
      <text x="${W - 29}" y="22.2" text-anchor="end" fill="var(--text-3)" font-size="9.2" font-family="var(--font-mono)">${showAll ? "全景模式 · 点击序号跳步" : showPacket ? "点击协议头块可联动高亮 HEX" : "点击节点或历史序号快速跳步"}</text>

      <rect x="18" y="${H - 30}" width="${W - 36}" height="22" rx="6" fill="var(--ok)" opacity="${!activePath.isUpper ? "0.075" : "0.025"}"/>
      <text x="29" y="${H - 15.5}" fill="${!activePath.isUpper ? (faultActive ? "var(--fault)" : "var(--ok)") : "var(--text-3)"}" font-size="10.2" font-weight="700" font-family="var(--font-sans)">← 反向响应 / 回程转发通道</text>
    `;

  const backboneLines = centers
    .slice(0, -1)
    .map((cx, i) => {
      const lx1 = cx + boxW / 2;
      const lx2 = centers[i + 1] - boxW / 2;
      const lmid = (lx1 + lx2) / 2;
      const inSpan = i >= loHop && i < hiHop;
      const segReached =
        inSpan &&
        (!faultActive ||
          (activePath.dir > 0 ? lmid <= activePath.midX + 6 : lmid >= activePath.midX - 6));
      const wireCol = inSpan ? activeColor : "var(--border-strong)";
      const leftLit = segReached || (inSpan && activePath.dir > 0 && i === loHop);
      const rightLit = segReached && (!faultActive || (activePath.dir > 0 ? i + 1 < hiHop : true));
      return `
        <g class="topo-backbone">
          <line x1="${lx1}" y1="${nodeY}" x2="${lx2}" y2="${nodeY}"
            stroke="var(--border)" stroke-width="6" stroke-linecap="round"/>
          ${
            segReached
              ? `<line x1="${lx1}" y1="${nodeY}" x2="${lx2}" y2="${nodeY}"
                  stroke="${wireCol}" stroke-width="5.5" opacity="0.22" stroke-linecap="round"/>`
              : ""
          }
          <line x1="${lx1}" y1="${nodeY}" x2="${lx2}" y2="${nodeY}"
            stroke="${wireCol}" stroke-width="${segReached ? "2.4" : "1.6"}"
            stroke-dasharray="${inSpan ? (segReached ? "none" : "3 4") : "4 4"}"
            opacity="${segReached ? "0.88" : inSpan ? "0.38" : "0.62"}"/>
          <circle cx="${lx1}" cy="${nodeY}" r="3.6" fill="var(--bg-stage)" stroke="${leftLit ? wireCol : "var(--border-strong)"}" stroke-width="1.8"/>
          ${leftLit ? `<circle cx="${lx1}" cy="${nodeY}" r="1.6" fill="${wireCol}"/>` : ""}
          <circle cx="${lx2}" cy="${nodeY}" r="3.6" fill="var(--bg-stage)" stroke="${rightLit ? wireCol : "var(--border-strong)"}" stroke-width="1.8"/>
          ${rightLit ? `<circle cx="${lx2}" cy="${nodeY}" r="1.6" fill="${wireCol}"/>` : ""}
        </g>
      `;
    })
    .join("");

  const secondaryArcs = steps
    .map((s, idx) => {
      if (idx === state.stepIdx) return "";
      const isDone = idx < state.stepIdx;
      const isFaultPreview = state.isFault && idx === flow.faultStep;
      if (!showAll && !isDone && !isFaultPreview) return "";
      const p = paths[idx];
      const col = fdStepColor(s, dual, isFaultPreview);
      const opacity = showAll ? (isDone ? 0.52 : 0.42) : isFaultPreview ? 0.46 : 0.34;
      const segPreview = (s.segments || []).map((g) => g.label).join(" | ");
      const tip = `第 ${idx + 1} 步：${s.short.replace(/^\d+\s*/, "")}（${s.actionPop}）${segPreview ? "\n报文：" + segPreview : ""}\n点击跳转`;
      return `
        <g class="history-hop-group" data-action="select-step" data-step="${idx}" role="button" tabindex="0" aria-label="${escHtml(tip)}">
          <title>${escHtml(tip)}</title>
          <path d="${p.d}" fill="none" stroke="transparent" stroke-width="12"/>
          <path class="history-hop-line" d="${p.d}" fill="none" stroke="${col}"
            stroke-width="${showAll ? "1.75" : "1.5"}"
            opacity="${opacity}"
            stroke-dasharray="${isFaultPreview ? "5 4" : dual && s.plane === "ctrl" ? "4 3.5" : "3.5 4"}"/>
          ${fdTinyArrow(p.midX + p.dir * 13, p.midY, p.dir, col, Math.min(0.85, opacity + 0.28))}
          <g class="hop-index-badge" transform="translate(${p.midX.toFixed(1)}, ${p.midY.toFixed(1)})">
            <circle r="8.8" class="hop-badge-bg" stroke="${col}" stroke-width="1.35"/>
            <text y="3.1" text-anchor="middle" fill="${col}" font-size="8.6" font-weight="800" font-family="var(--font-mono)">${isFaultPreview ? "!" : idx + 1}</text>
          </g>
        </g>
      `;
    })
    .join("");

  const dashDuration = (0.88 / state.speed).toFixed(2);
  const activeStrokeClass = dual && step.plane === "ctrl" ? "flow-link-ctrl" : "flow-link-animated";
  const activeMainD = faultActive ? activePath.leftD : activePath.d;
  const impactX = faultActive ? activePath.midX : activePath.endX;
  const impactY = faultActive ? activePath.midY : activePath.endY;
  const wireStartX = activePath.dir > 0 ? centers[step.fromIdx] + boxW / 2 + 4 : centers[step.fromIdx] - boxW / 2 - 4;
  const wireEndX = faultActive
    ? activePath.midX - activePath.dir * 8
    : activePath.dir > 0
      ? centers[step.toIdx] - boxW / 2 - 4
      : centers[step.toIdx] + boxW / 2 + 4;
  const wireBitsSvg =
    Math.abs(wireEndX - wireStartX) >= 18
      ? [
          { n: 1, w: 16, h: 3.4 },
          { n: 2, w: 12, h: 2.8 },
          { n: 3, w: 8, h: 2.2 },
        ]
          .map(
            (b) =>
              `<rect id="wire-bit-${b.n}" data-bw="${b.w}" x="${wireStartX.toFixed(1)}" y="${(nodeY - b.h / 2).toFixed(1)}" width="${b.w}" height="${b.h}" rx="${(b.h / 2).toFixed(1)}" fill="${activeColor}" opacity="0" pointer-events="none"/>`
          )
          .join("")
      : "";

  let fibBridgeSvg = "";
  if (dual && planeSwitch && !faultActive) {
    const goDown = step.plane === "data";
    const side = prevStep && prevStep.fromIdx < step.fromIdx ? 1 : prevStep && prevStep.fromIdx > step.fromIdx ? -1 : step.fromIdx >= flow.nodes.length - 1 ? 1 : -1;
    const rawFx = centers[step.fromIdx] + side * Math.min(boxW * 0.28, 46);
    const fx = Math.max(70, Math.min(W - 70, rawFx));
    const yStart = goDown ? topY - 40 : botY + 40;
    const yEnd = goDown ? topY - 4 : botY + 4;
    const badgeY = goDown ? topY - 49 : botY + 49;
    const tipTxt = goDown ? "▼ 表项下发 FIB" : "▲ 上送控制面";
    fibBridgeSvg = `
      <g class="fd-fib-bridge" pointer-events="none">
        <line x1="${fx.toFixed(1)}" y1="${yStart.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${yEnd.toFixed(1)}"
          stroke="url(#fd-fib-grad)" stroke-width="2.3" stroke-dasharray="4 3" opacity="0.95" class="fd-fib-stem"/>
        <circle cx="${fx.toFixed(1)}" cy="${yEnd.toFixed(1)}" r="2.8" fill="${activeColor}"/>
        <rect x="${(fx - 46).toFixed(1)}" y="${(badgeY - 9).toFixed(1)}" width="92" height="18" rx="9"
          class="fd-callout-bg" stroke="${goDown ? "var(--ok)" : "var(--proto)"}" stroke-opacity="0.72" stroke-width="1"/>
        <text x="${fx.toFixed(1)}" y="${(badgeY + 3).toFixed(1)}" text-anchor="middle"
          fill="${goDown ? "var(--ok)" : "var(--proto)"}" font-size="8.4" font-weight="800" font-family="var(--font-sans)">${tipTxt}</text>
      </g>
    `;
  }

  const sparkLinesSvg = faultActive
    ? Array.from({ length: 6 }, (_, i) => {
        return `<line id="drop-spark-${i}" x1="${impactX.toFixed(1)}" y1="${impactY.toFixed(1)}" x2="${impactX.toFixed(1)}" y2="${impactY.toFixed(1)}" stroke="${i % 2 === 0 ? "#fb7185" : "#fde68a"}" stroke-width="${i % 2 === 0 ? 2.2 : 1.6}" stroke-linecap="round" opacity="0" pointer-events="none"/>`;
      }).join("")
    : "";

  const activeArcMarkup = `
    ${wireBitsSvg}
    <circle id="src-emit-ring" cx="${activePath.sx.toFixed(1)}" cy="${activePath.sy.toFixed(1)}" r="4" fill="none" stroke="${activeColor}" stroke-width="2.2" opacity="0" pointer-events="none"/>
    <circle id="src-port-dot" cx="${activePath.sx.toFixed(1)}" cy="${activePath.sy.toFixed(1)}" r="4.2" fill="${activeColor}" opacity="0.95"/>
    ${
      faultActive
        ? `<path d="${activePath.rightD}" fill="none" stroke="var(--fault)" stroke-width="2" stroke-dasharray="4 6" opacity="0.28" stroke-linecap="round"/>`
        : ""
    }
    <path d="${activeMainD}" fill="none" stroke="${activeColor}" stroke-width="9" opacity="0.14" stroke-linecap="round"/>
    <path d="${activeMainD}" fill="none" stroke="${activeColor}" stroke-width="3.6" opacity="0.28" stroke-linecap="round"/>
    <path id="active-hop-path" d="${activeMainD}" fill="none" stroke="${activeColor}" stroke-width="2.7"
      class="${activeStrokeClass}"
      style="animation-duration:${dashDuration}s"
      stroke-linecap="round" marker-end="url(#fd-arrow-active)"/>
    <circle id="impact-ripple" cx="${impactX.toFixed(1)}" cy="${impactY.toFixed(1)}"
      r="6" fill="none" stroke="${activeColor}" stroke-width="2.4" opacity="0" pointer-events="none"/>
    <circle id="impact-ripple-2" cx="${impactX.toFixed(1)}" cy="${impactY.toFixed(1)}"
      r="6" fill="none" stroke="${activeColor}" stroke-width="1.4" opacity="0" pointer-events="none"/>
    ${sparkLinesSvg}
  `;

  const faultMarkerSvg = faultActive
    ? `
      <g id="fault-barrier-group" class="fault-barrier" data-bx="${activePath.midX.toFixed(1)}" data-by="${activePath.midY.toFixed(1)}" transform="translate(${activePath.midX.toFixed(1)}, ${activePath.midY.toFixed(1)})">
        <circle r="19" fill="none" stroke="var(--fault)" stroke-width="2.2" class="fault-x-ring"/>
        <circle r="14.2" class="fault-barrier-core" stroke="var(--fault)" stroke-width="2.4"/>
        <path d="M-5 -5L5 5M5 -5L-5 5" stroke="var(--fault)" stroke-width="2.6" stroke-linecap="round"/>
      </g>
    `
    : "";

  const textColX = 56;
  const labelMaxVisual = Math.max(11, (boxW - textColX - 14) / 7.55);
  const roleMaxVisual = Math.max(9.5, (boxW - 78) / 5.9);
  const subMaxVisual = Math.max(15, (boxW - 26) / 6.1);
  const badgeMaxVisual = Math.max(13, (boxW - 34) / 6.15);

  const nodesSvg = flow.nodes
    .map((nd, idx) => {
      const cx = centers[idx];
      const x = cx - boxW / 2;
      const y = topY;
      const isSrc = idx === step.fromIdx;
      const isDst = idx === step.toIdx;
      const isEndpoint = isSrc || isDst;
      const isTransit =
        idx > loHop &&
        idx < hiHop &&
        (!faultActive || (activePath.dir > 0 ? cx <= activePath.midX : cx >= activePath.midX));
      const isBlockedDst = faultActive && isDst;
      const baseColor = fdThemeColor(nd.color, "var(--accent)");
      const nodeColor = faultActive && isEndpoint ? "var(--fault)" : isTransit ? activeColor : baseColor;
      const badgeText = faultActive && nd.faultBadge ? nd.faultBadge : nd.badge;
      const kind = fdInferDeviceKind(nd);
      const roleTag = isSrc ? "SRC" : isBlockedDst ? "DROP" : isDst ? "DST" : isTransit ? "PASS" : "";
      const labelLines = fdWrapLabel(nd.label, labelMaxVisual);
      const fullTip = `${nd.label}\n${nd.role}${nd.sub ? " · " + nd.sub : ""}${badgeText ? "\n状态：" + badgeText : ""}\n点击跳转至第 ${(nd.focusStep ?? 0) + 1} 步`;
      const cardOpacity = isEndpoint ? 1 : isTransit ? 0.96 : 0.86;
      const badgeTone = faultActive && nd.faultBadge ? fdFaultBadgeTone(nd.faultBadge) : "default";
      const badgeFill =
        badgeTone === "fault"
          ? "rgba(251,113,133,0.18)"
          : badgeTone === "ok"
            ? "rgba(52,211,153,0.1)"
            : badgeTone === "neutral"
              ? "var(--bg-card-2)"
              : "var(--bg-card-2)";
      const badgeStroke =
        badgeTone === "fault"
          ? "rgba(251,113,133,0.58)"
          : badgeTone === "ok"
            ? "rgba(52,211,153,0.42)"
            : badgeTone === "neutral"
              ? "var(--border-strong)"
              : isEndpoint
                ? nodeColor
                : "var(--border)";
      const badgeTextCol =
        badgeTone === "fault"
          ? "var(--fault)"
          : badgeTone === "ok"
            ? "var(--ok)"
            : badgeTone === "neutral"
              ? "var(--text-2)"
              : isEndpoint
                ? nodeColor
                : "var(--text-2)";

      const labelSvg =
        labelLines.length === 2
          ? `
            <text x="${x + textColX}" y="${y + 44.5}" fill="var(--text)" font-size="11.2" font-weight="700" font-family="var(--font-sans)">${escHtml(labelLines[0])}</text>
            <text x="${x + textColX}" y="${y + 59.5}" fill="var(--text-2)" font-size="10.2" font-weight="600" font-family="var(--font-sans)">${escHtml(labelLines[1])}</text>
          `
          : `
            <text x="${x + textColX}" y="${y + 52}" fill="var(--text)" font-size="11.6" font-weight="700" font-family="var(--font-sans)">${escHtml(labelLines[0])}</text>
          `;

      const ledClass = isSrc ? "node-led is-tx" : isBlockedDst ? "node-led is-drop" : isDst ? "node-led is-rx" : isTransit ? "node-led is-pass" : "";
      return `
        <g id="fd-node-${idx}" class="svg-node ${isSrc ? "is-src" : ""} ${isDst ? "is-dst" : ""} ${isEndpoint ? "is-endpoint" : isTransit ? "is-transit" : "is-idle"}"
          data-action="focus-node" data-step="${nd.focusStep ?? 0}" role="button" tabindex="0"
          aria-label="${escHtml(nd.label)}" opacity="${cardOpacity}">
          <title>${escHtml(fullTip)}</title>
          ${
            isEndpoint || isTransit
              ? `<rect id="fd-node-flash-${idx}" x="${x - 3.5}" y="${y - 3.5}" width="${boxW + 7}" height="${boxH + 7}" rx="14.5" fill="${nodeColor}" fill-opacity="0.16" stroke="${nodeColor}" stroke-width="2.6" opacity="0" pointer-events="none"/>`
              : ""
          }
          ${
            isEndpoint
              ? `<rect x="${x - 4.5}" y="${y - 4.5}" width="${boxW + 9}" height="${boxH + 9}" rx="15" fill="none" stroke="${nodeColor}" stroke-width="1.9" class="pulse-ring"/>`
              : isTransit
                ? `<rect x="${x - 2.5}" y="${y - 2.5}" width="${boxW + 5}" height="${boxH + 5}" rx="13.5" fill="none" stroke="${nodeColor}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.55"/>`
                : ""
          }
          <rect class="svg-node-box" x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="12"
            fill="url(#fd-card-grad)"
            stroke="${isEndpoint ? nodeColor : isTransit ? nodeColor : "var(--border-strong)"}"
            stroke-width="${isEndpoint ? 2.1 : isTransit ? 1.4 : 1.15}"
            stroke-opacity="${isEndpoint ? 1 : isTransit ? 0.72 : 0.78}"
            ${isEndpoint ? 'filter="url(#fd-node-shadow)"' : ""}/>

          <path d="M ${x + 11.5} ${y + 0.8} H ${x + boxW - 11.5} Q ${x + boxW - 0.8} ${y + 0.8} ${x + boxW - 0.8} ${y + 11.5} V ${y + 22} H ${x + 0.8} V ${y + 11.5} Q ${x + 0.8} ${y + 0.8} ${x + 11.5} ${y + 0.8} Z"
            fill="${nodeColor}" fill-opacity="${isEndpoint ? 0.2 : isTransit ? 0.12 : 0.08}"/>
          <line x1="${x + 1}" y1="${y + 22}" x2="${x + boxW - 1}" y2="${y + 22}" stroke="${nodeColor}" stroke-opacity="${isEndpoint ? 0.38 : 0.16}" stroke-width="1"/>
          <circle class="${ledClass}" cx="${x + 11.5}" cy="${y + 11.4}" r="2.9" fill="${nodeColor}" opacity="${isEndpoint ? 1 : isTransit ? 0.85 : 0.55}"/>
          <text x="${x + 19}" y="${y + 14.6}" fill="${isEndpoint ? nodeColor : "var(--text-3)"}" font-size="8.6" font-weight="700" font-family="var(--font-mono)">${escHtml(fdTruncVisual(nd.role, roleTag ? roleMaxVisual : roleMaxVisual + 6.5))}</text>
          ${
            roleTag
              ? `
                <rect x="${x + boxW - 44}" y="${y + 4.4}" width="36" height="14" rx="7"
                  fill="${isEndpoint ? nodeColor : "transparent"}"
                  fill-opacity="${isEndpoint ? 0.92 : 0}"
                  stroke="${nodeColor}" stroke-width="${isEndpoint ? 0 : 1}"/>
                <text x="${x + boxW - 26}" y="${y + 14.2}" text-anchor="middle"
                  class="${isEndpoint ? "node-role-text-solid" : ""}"
                  fill="${isEndpoint ? "var(--on-accent, #06111f)" : nodeColor}"
                  font-size="7.9" font-weight="800" font-family="var(--font-mono)">${roleTag}</text>
              `
              : ""
          }

          <g transform="translate(${x + 29}, ${y + 49})">
            <rect x="-18.5" y="-16.5" width="37" height="33" rx="9"
              fill="${baseColor}" fill-opacity="${isEndpoint ? 0.16 : 0.1}"
              stroke="${baseColor}" stroke-opacity="${isEndpoint ? 0.42 : 0.2}" stroke-width="1"/>
            ${fdDeviceIconSvg(kind, isBlockedDst ? "var(--fault)" : baseColor)}
            ${
              isSrc
                ? `<rect id="fd-src-scan" x="-16" y="-14" width="32" height="4.5" rx="2.2" fill="${activeColor}" opacity="0" pointer-events="none"/>`
                : ""
            }
          </g>
          ${labelSvg}
          <text x="${cx}" y="${y + 81}" text-anchor="middle" fill="var(--text-3)" font-size="9.6" font-family="var(--font-mono)">${escHtml(fdTruncVisual(nd.sub, subMaxVisual))}</text>
          <rect x="${x + 10}" y="${y + 90}" width="${boxW - 20}" height="21" rx="6.5"
            fill="${badgeFill}"
            stroke="${badgeStroke}"
            stroke-opacity="${badgeTone !== "default" ? 1 : isEndpoint ? 0.42 : 1}" stroke-width="1"/>
          <text x="${cx}" y="${y + 103.8}" text-anchor="middle"
            fill="${badgeTextCol}"
            font-size="9.6" font-weight="700" font-family="var(--font-mono)">${escHtml(fdTruncVisual(badgeText, badgeMaxVisual))}</text>
          ${
            isTransit
              ? `<g id="fd-transit-tag-${idx}" transform="translate(${cx}, ${(activePath.isUpper ? topY - 12 : botY + 12).toFixed(1)})" opacity="0" pointer-events="none">
                  <rect x="-25" y="-8.5" width="50" height="17" rx="8.5" class="fd-callout-bg" stroke="${activeColor}" stroke-width="1.15"/>
                  <text y="2.9" text-anchor="middle" fill="${activeColor}" font-size="8.2" font-weight="800" font-family="var(--font-sans)">↳ 透传</text>
                </g>`
              : ""
          }
        </g>
      `;
    })
    .join("");

  const rawPop = faultActive ? `拦截 · ${step.actionPop}` : step.actionPop;
  let popW = 0;
  let flyingLabelInner = "";
  if (showPacket && segDiff.items.length) {
    const train = fdBuildSvgPacketTrain({
      actionText: rawPop,
      segments: segDiff.items,
      removed: segDiff.removed,
      activeColor,
      faultActive,
      activeSegIdx: state.activeSegmentIdx,
      interactive: true,
      compact: false,
      maxTotalW: 610,
      sheenClipId: "fd-topo-train-clip",
    });
    popW = train.width;
    flyingLabelInner = train.markup;
  } else {
    const popText = fdTruncVisual(rawPop, 28);
    popW = fdCalcPillWidth(popText);
    flyingLabelInner = `
      <rect x="${(-popW / 2).toFixed(1)}" y="-11.5" width="${popW}" height="23" rx="11.5"
        class="pkt-pill-bg ${faultActive ? "is-fault" : ""}"
        stroke="${activeColor}" stroke-width="1.45"/>
      <circle cx="${(-popW / 2 + 12).toFixed(1)}" cy="0" r="3" fill="${activeColor}"/>
      <text x="6.5" y="3.7" text-anchor="middle"
        class="pkt-pill-text ${faultActive ? "is-fault" : ""}"
        font-size="10.1" font-weight="700" font-family="var(--font-mono)">${escHtml(popText)}</text>
    `;
  }

  const labelDy = activePath.isUpper
    ? faultActive
      ? -33
      : showPacket
        ? -27
        : -22
    : faultActive
      ? 33
      : showPacket
        ? 27
        : 22;
  const labelMinY = dual ? 50 : 45;
  const labelMaxY = dual ? H - 50 : H - 45;
  const initX = Math.max(popW / 2 + 16, Math.min(W - popW / 2 - 16, activePath.midX));
  const initY = Math.max(labelMinY, Math.min(labelMaxY, activePath.midY + labelDy));

  const transitList = flow.nodes
    .map((nd, idx) => {
      const cx = centers[idx];
      const ok =
        idx > loHop &&
        idx < hiHop &&
        (!faultActive || (activePath.dir > 0 ? cx <= activePath.midX : cx >= activePath.midX));
      return ok ? `${idx}:${cx}` : "";
    })
    .filter(Boolean)
    .join(",");

  const srcCall = fdBuildCalloutText(segDiff, faultActive);
  const srcCallCol =
    srcCall.tone === "add"
      ? "var(--ok)"
      : srcCall.tone === "rem"
        ? "var(--warn)"
        : srcCall.tone === "fault"
          ? "var(--fault)"
          : activeColor;
  const srcCallW = Math.round(Math.max(76, Math.min(182, fdVisualLen(srcCall.text) * 6.4 + 20)));
  const srcCallX = Math.max(srcCallW / 2 + 20, Math.min(W - srcCallW / 2 - 20, centers[step.fromIdx]));
  const srcCallY = activePath.isUpper ? botY + 18 : topY - 18;

  const dstNodeObj = flow.nodes[step.toIdx];
  const dstShort = dstNodeObj && dstNodeObj.id ? dstNodeObj.id.toUpperCase() : "DST";
  const dstCallText = faultActive ? "✕ 丢弃 DROP" : `✓ ${fdTruncVisual(dstShort, 8)} 签收`;
  const dstCallCol = faultActive ? "var(--fault)" : activeColor;
  const dstCallW = Math.round(Math.max(74, Math.min(138, fdVisualLen(dstCallText) * 6.4 + 18)));
  const dstCallX = Math.max(
    dstCallW / 2 + 20,
    Math.min(W - dstCallW / 2 - 20, faultActive ? activePath.midX : centers[step.toIdx])
  );
  const dstCallY = faultActive
    ? activePath.isUpper
      ? Math.min(topY - 14.5, activePath.midY + 26.5)
      : Math.max(botY + 14.5, activePath.midY - 26.5)
    : activePath.isUpper
      ? botY + 19
      : topY - 19;

  return `
    <svg id="flow-svg" class="flow-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"
      data-view="topo" data-w="${W}" data-h="${H}" data-pop-w="${popW}"
      data-label-dy="${labelDy}" data-min-y="${labelMinY}" data-max-y="${labelMaxY}"
      data-fault="${faultActive ? "1" : "0"}" data-upper="${activePath.isUpper ? "1" : "0"}"
      data-dir="${activePath.dir}" data-speed="${state.speed}"
      data-src-idx="${step.fromIdx}" data-dst-idx="${step.toIdx}" data-transits="${transitList}"
      data-wire-x1="${wireStartX.toFixed(1)}" data-wire-x2="${wireEndX.toFixed(1)}"
      data-impact-x="${impactX.toFixed(1)}" data-impact-y="${impactY.toFixed(1)}"
      data-src-call-x="${srcCallX.toFixed(1)}" data-src-call-y="${srcCallY.toFixed(1)}"
      data-dst-call-x="${dstCallX.toFixed(1)}" data-dst-call-y="${dstCallY.toFixed(1)}">
      <defs>
        <linearGradient id="fd-card-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--bg-card-2)"/>
          <stop offset="100%" stop-color="var(--bg-card)"/>
        </linearGradient>
        <linearGradient id="fd-comet-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0">
          <stop offset="0%" stop-color="${activeColor}" stop-opacity="0"/>
          <stop offset="52%" stop-color="${activeColor}" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="${activeColor}" stop-opacity="0.98"/>
        </linearGradient>
        <linearGradient id="fd-fib-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--proto)"/>
          <stop offset="100%" stop-color="var(--ok)"/>
        </linearGradient>
        <marker id="fd-arrow-active" viewBox="0 0 10 10" refX="7.6" refY="5" markerWidth="6.2" markerHeight="6.2" orient="auto">
          <path d="M 0 1.2 L 9.4 5 L 0 8.8 L 2.2 5 Z" fill="${activeColor}"/>
        </marker>
        <filter id="fd-pkt-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.4" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
        <filter id="fd-node-shadow" x="-16%" y="-18%" width="132%" height="142%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="${activeColor}" flood-opacity="0.18"/>
        </filter>
      </defs>

      ${laneGuides}
      ${backboneLines}
      ${secondaryArcs}
      ${activeArcMarkup}
      ${fibBridgeSvg}
      ${faultMarkerSvg}
      ${nodesSvg}

      <line id="flying-packet-tether" x1="${activePath.midX.toFixed(1)}" y1="${activePath.midY.toFixed(1)}"
        x2="${initX.toFixed(1)}" y2="${(initY - (activePath.isUpper ? -12 : 12)).toFixed(1)}"
        stroke="${activeColor}" stroke-width="1.15" stroke-dasharray="2.5 2.5" opacity="0.52"/>

      <path id="pkt-comet-outer" d="" fill="none" stroke="url(#fd-comet-grad)" stroke-width="11" stroke-linecap="round" opacity="0" pointer-events="none"/>
      <path id="pkt-comet-core" d="" fill="none" stroke="url(#fd-comet-grad)" stroke-width="4.4" stroke-linecap="round" opacity="0" pointer-events="none"/>

      <g id="flying-packet-core" transform="translate(${activePath.midX.toFixed(1)}, ${activePath.midY.toFixed(1)})" pointer-events="none">
        <circle r="14.5" fill="${activeColor}" opacity="0.28" filter="url(#fd-pkt-glow)"/>
        <rect x="-11" y="-7" width="22" height="14" rx="7" fill="${activeColor}" stroke="var(--bg-stage)" stroke-width="1.5"/>
        <rect x="-8.5" y="-5" width="17" height="3.2" rx="1.6" fill="#ffffff" opacity="0.34"/>
        <path d="M-3.8 -3L1.5 0L-3.8 3M1.1 -3L5.6 0L1.1 3" fill="none" stroke="var(--on-accent, #06111f)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
      </g>

      <g id="flying-packet-label" transform="translate(${initX.toFixed(1)}, ${initY.toFixed(1)})">
        ${flyingLabelInner}
      </g>

      <g id="src-op-callout" class="fd-callout" transform="translate(${srcCallX.toFixed(1)}, ${srcCallY.toFixed(1)})" opacity="0" pointer-events="none">
        <rect x="${(-srcCallW / 2).toFixed(1)}" y="-10.5" width="${srcCallW}" height="21" rx="10.5"
          class="fd-callout-bg" stroke="${srcCallCol}" stroke-width="1.35"/>
        <text y="3.4" text-anchor="middle" fill="${srcCallCol}" font-size="9.2" font-weight="800" font-family="var(--font-sans)">${escHtml(srcCall.text)}</text>
      </g>

      <g id="dst-ack-callout" class="fd-callout" transform="translate(${dstCallX.toFixed(1)}, ${dstCallY.toFixed(1)})" opacity="0" pointer-events="none">
        <rect x="${(-dstCallW / 2).toFixed(1)}" y="-10.5" width="${dstCallW}" height="21" rx="10.5"
          class="fd-callout-bg" stroke="${dstCallCol}" stroke-width="1.35"/>
        <text y="3.4" text-anchor="middle" fill="${dstCallCol}" font-size="9.1" font-weight="800" font-family="var(--font-sans)">${escHtml(dstCallText)}</text>
      </g>
    </svg>
  `;
}

function fdRenderSequenceSvg(flow, state) {
  const steps = flow.steps;
  const dual = Boolean(flow.dualPlane);
  const showPacket = state.flowShowPacket !== false;
  const count = flow.nodes.length;
  const W = 980;
  const leftPad = 152;
  const rightPad = 48;
  const usableW = W - leftPad - rightPad;
  const headW = count === 3 ? 176 : 158;
  const centers = flow.nodes.map((_, i) =>
    count === 1
      ? leftPad + usableW / 2
      : Math.round(leftPad + headW / 2 + ((usableW - headW) * i) / (count - 1))
  );

  const headerH = 68;
  const rowH = showPacket ? 66 : 56;
  const splitIdx = dual
    ? steps.findIndex((s, i) => i > 0 && steps[i - 1].plane !== s.plane)
    : -1;
  const dividerH = splitIdx > 0 ? 28 : 0;
  const rowTopAt = (i) => headerH + i * rowH + (dividerH && i >= splitIdx ? dividerH : 0);
  const footPad = 18;
  const H = headerH + steps.length * rowH + dividerH + footPad;
  const step = steps[state.stepIdx] || steps[0];
  const faultActive = state.isFault && state.stepIdx === flow.faultStep;
  const activeColor = fdStepColor(step, dual, faultActive);

  const headers = flow.nodes
    .map((nd, i) => {
      const cx = centers[i];
      const x = cx - headW / 2;
      const col = fdThemeColor(nd.color, "var(--accent)");
      const isActive = i === step.fromIdx || i === step.toIdx;
      const lineCol = faultActive && isActive ? "var(--fault)" : col;
      return `
        <g class="seq-lifeline">
          <line x1="${cx}" y1="${headerH - 8}" x2="${cx}" y2="${H - footPad + 4}"
            stroke="${isActive ? lineCol : "var(--border-strong)"}"
            stroke-width="${isActive ? 1.8 : 1.15}"
            stroke-dasharray="${isActive ? "5 4" : "3 4"}"
            opacity="${isActive ? 0.65 : 0.42}"/>
        </g>
        <g id="fd-node-${i}" class="svg-node" data-action="focus-node" data-step="${nd.focusStep ?? 0}" role="button" tabindex="0" aria-label="${escHtml(nd.label)}">
          <title>${escHtml(`${nd.label} · ${nd.sub || ""}`)}</title>
          ${isActive ? `<rect id="fd-node-flash-${i}" x="${x - 3}" y="9" width="${headW + 6}" height="50" rx="12" fill="${lineCol}" fill-opacity="0.16" stroke="${lineCol}" stroke-width="2.2" opacity="0" pointer-events="none"/>` : ""}
          <rect class="svg-node-box" x="${x}" y="12" width="${headW}" height="44" rx="10"
            fill="url(#fd-card-grad)"
            stroke="${isActive ? lineCol : "var(--border-strong)"}"
            stroke-width="${isActive ? 1.9 : 1.15}"/>
          <rect x="${x + 1}" y="12.8" width="${headW - 2}" height="4.5" rx="2.2" fill="${lineCol}" opacity="${isActive ? 0.95 : 0.48}"/>
          <g transform="translate(${x + 21}, 36.5) scale(0.66)">
            <rect x="-17" y="-15" width="34" height="30" rx="8" fill="${col}" fill-opacity="${isActive ? 0.16 : 0.09}" stroke="${col}" stroke-opacity="${isActive ? 0.42 : 0.2}" stroke-width="1.2"/>
            ${fdDeviceIconSvg(fdInferDeviceKind(nd), col)}
          </g>
          <text x="${x + 40}" y="34" fill="var(--text)" font-size="10.8" font-weight="700" font-family="var(--font-sans)">${escHtml(fdTruncVisual(nd.label, (headW - 48) / 7.3))}</text>
          <text x="${x + 40}" y="47.5" fill="var(--text-3)" font-size="8.2" font-family="var(--font-mono)">${escHtml(fdTruncVisual(nd.role, (headW - 46) / 5.25))}</text>
        </g>
      `;
    })
    .join("");

  const planeDividerSvg =
    dividerH > 0
      ? (() => {
          const dy = headerH + splitIdx * rowH + dividerH / 2;
          return `
            <g class="seq-plane-divider" pointer-events="none">
              <line x1="20" y1="${dy.toFixed(1)}" x2="${W - 20}" y2="${dy.toFixed(1)}"
                stroke="url(#fd-fib-grad)" stroke-width="1.25" stroke-dasharray="5 4" opacity="0.62"/>
              <rect x="${(W / 2 - 124).toFixed(1)}" y="${(dy - 9.5).toFixed(1)}" width="248" height="19" rx="9.5"
                class="fd-callout-bg" stroke="var(--ok)" stroke-opacity="0.45" stroke-width="1"/>
              <text x="${W / 2}" y="${(dy + 3.2).toFixed(1)}" text-anchor="middle"
                fill="var(--ok)" font-size="8.8" font-weight="800" font-family="var(--font-sans)">▼ 控制面收敛完成 · 表项下发数据面转发</text>
            </g>
          `;
        })()
      : "";

  const rows = steps
    .map((s, idx) => {
      const yTop = rowTopAt(idx);
      const y = yTop + rowH * (showPacket ? 0.68 : 0.62);
      const isCur = idx === state.stepIdx;
      const isDone = idx < state.stepIdx;
      const isF = idx === flow.faultStep;
      const rowFault = state.isFault && isF;
      const col = fdStepColor(s, dual, rowFault);
      const x1 = centers[s.fromIdx];
      const x2 = centers[s.toIdx];
      const dir = x2 >= x1 ? 1 : -1;
      const midX = (x1 + x2) / 2;
      const sx = x1 + dir * 6;
      const ex = rowFault ? midX - dir * 16 : x2 - dir * 8;
      const shortName = fdTruncVisual(s.short.replace(/^\d+\s*/, ""), 13.5);
      const dashDuration = (0.85 / state.speed).toFixed(2);
      const tagLabel = dual ? (s.plane === "ctrl" ? "控制" : "数据") : dir > 0 ? "正向" : "回程";

      const prevS = idx > 0 ? steps[idx - 1] : null;
      const rowPlaneSwitch = Boolean(dual && prevS && prevS.plane !== s.plane);
      const rowDiff = fdComputeSegDiff(prevS ? prevS.segments : null, s.segments, rowPlaneSwitch);
      let labelMarkup = "";
      if (showPacket && rowDiff.items.length) {
        const train = fdBuildSvgPacketTrain({
          actionText: isCur ? (rowFault ? `拦截 · ${s.actionPop}` : s.actionPop) : rowFault ? "拦截" : "",
          segments: rowDiff.items,
          removed: rowDiff.removed,
          activeColor: col,
          faultActive: rowFault,
          activeSegIdx: isCur ? state.activeSegmentIdx : null,
          interactive: isCur,
          compact: true,
          maxTotalW: isCur ? 580 : 480,
          sheenClipId: isCur ? "fd-seq-train-clip" : "",
        });
        const half = train.width / 2;
        const tx = Math.max(leftPad + half + 2, Math.min(W - 24 - half, midX));
        const ty = y - (rowFault ? 25 : 19.5);
        labelMarkup = `<g ${isCur ? 'id="seq-active-train"' : ""} data-pop-w="${train.width}" transform="translate(${tx.toFixed(1)}, ${ty.toFixed(1)})" opacity="${isCur ? "1" : "0.86"}">${train.markup}</g>`;
      } else {
        const popText = fdTruncVisual(rowFault ? `拦截 · ${s.actionPop}` : s.actionPop, 24);
        const popW = fdCalcPillWidth(popText, 78, Math.max(96, Math.abs(x2 - x1) + 46));
        const pillX = Math.max(leftPad + popW / 2 - 4, Math.min(W - rightPad - popW / 2 + 8, midX));
        labelMarkup = `
          <rect x="${(pillX - popW / 2).toFixed(1)}" y="${(y - (rowFault ? 30.5 : 24)).toFixed(1)}" width="${popW}" height="17.5" rx="8.75"
            class="pkt-pill-bg ${rowFault ? "is-fault" : ""}"
            opacity="${isCur ? 1 : 0.84}"
            stroke="${col}" stroke-opacity="${isCur ? 0.95 : 0.45}" stroke-width="${isCur ? 1.25 : 1}"/>
          <text x="${pillX.toFixed(1)}" y="${(y - (rowFault ? 18.7 : 12.2)).toFixed(1)}" text-anchor="middle"
            class="pkt-pill-text ${rowFault ? "is-fault" : ""}"
            font-size="9.1" font-weight="700" font-family="var(--font-mono)">${escHtml(popText)}</text>
        `;
      }

      const rowCenterY = yTop + rowH / 2;
      return `
        <g class="seq-row ${isCur ? "is-active" : ""}" data-action="select-step" data-step="${idx}" role="button" tabindex="0" aria-label="步骤 ${idx + 1} ${escHtml(shortName)}">
          <rect x="14" y="${yTop + 3}" width="${W - 28}" height="${rowH - 6}" rx="9"
            fill="${isCur ? col : "var(--bg-card)"}"
            fill-opacity="${isCur ? 0.11 : idx % 2 === 0 ? 0.34 : 0.16}"
            stroke="${isCur ? col : "transparent"}"
            stroke-opacity="${isCur ? 0.45 : 0}" stroke-width="1.2"/>

          <circle cx="31" cy="${rowCenterY}" r="10" fill="${isCur ? col : "var(--bg-card-2)"}" stroke="${isCur || isDone || rowFault ? col : "var(--border-strong)"}" stroke-width="1.25"/>
          <text x="31" y="${rowCenterY + 3.4}" text-anchor="middle" fill="${isCur ? "var(--on-accent, #06111f)" : isDone || rowFault ? col : "var(--text-2)"}" font-size="9.2" font-weight="800" font-family="var(--font-mono)">${isDone && !isCur ? "✓" : idx + 1}</text>
          <text x="48" y="${rowCenterY - 2.8}" fill="${isCur ? "var(--text)" : "var(--text-2)"}" font-size="10.2" font-weight="${isCur ? 700 : 600}" font-family="var(--font-sans)">${escHtml(shortName)}</text>
          <text x="48" y="${rowCenterY + 11.2}" fill="${isF && state.isFault ? "var(--fault)" : col}" font-size="8.4" font-weight="700" font-family="var(--font-mono)" opacity="0.9">${tagLabel}${isF ? " · ⚠ 故障点" : ""}</text>

          ${
            isCur
              ? `<rect x="${x1 - 4}" y="${(yTop + 12).toFixed(1)}" width="8" height="${rowH - 24}" rx="4" fill="${col}" fill-opacity="0.28" stroke="${col}" stroke-width="1.15" pointer-events="none"/>
                 <rect x="${x2 - 4}" y="${(yTop + 12).toFixed(1)}" width="8" height="${rowH - 24}" rx="4" fill="${col}" fill-opacity="${rowFault ? 0.08 : 0.2}" stroke="${col}" stroke-dasharray="${rowFault ? "2.5 2" : "none"}" stroke-width="1.1" pointer-events="none"/>`
              : ""
          }
          <circle cx="${x1}" cy="${y}" r="${isCur ? 4.4 : 3.2}" fill="${col}" opacity="${isCur ? 1 : 0.72}"/>
          ${
            rowFault
              ? `<line x1="${(midX + dir * 14).toFixed(1)}" y1="${y}" x2="${(x2 - dir * 6).toFixed(1)}" y2="${y}" stroke="var(--fault)" stroke-width="1.8" stroke-dasharray="4 5" opacity="0.32"/>`
              : ""
          }
          ${
            isCur
              ? `
                <line x1="${sx}" y1="${y}" x2="${ex.toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="6.5" opacity="0.16" stroke-linecap="round"/>
                <path id="active-hop-path" d="M ${sx} ${y} L ${ex.toFixed(1)} ${y}" fill="none" stroke="${col}" stroke-width="2.5"
                  class="${dual && s.plane === "ctrl" ? "flow-link-ctrl" : "flow-link-animated"}"
                  style="animation-duration:${dashDuration}s" marker-end="url(#fd-arrow-active)"/>
              `
              : `
                <line x1="${sx}" y1="${y}" x2="${ex.toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="1.7"
                  stroke-dasharray="${dual && s.plane === "ctrl" ? "4 3" : isDone ? "none" : "3 3"}"
                  opacity="${isDone ? 0.68 : 0.45}"/>
                ${fdTinyArrow(ex, y, dir, col, isDone ? 0.78 : 0.56)}
              `
          }

          ${
            rowFault
              ? `
                <g ${isCur ? `id="fault-barrier-group" data-bx="${midX.toFixed(1)}" data-by="${y.toFixed(1)}"` : ""} transform="translate(${midX.toFixed(1)}, ${y.toFixed(1)})">
                  ${isCur ? `<circle r="13.5" fill="none" stroke="var(--fault)" stroke-width="1.9" class="fault-x-ring"/>` : ""}
                  <circle r="9.6" class="fault-barrier-core" stroke="var(--fault)" stroke-width="2"/>
                  <path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5" stroke="var(--fault)" stroke-width="2" stroke-linecap="round"/>
                </g>
              `
              : ""
          }

          ${labelMarkup}
        </g>
      `;
    })
    .join("");

  const curY = rowTopAt(state.stepIdx) + rowH * (showPacket ? 0.68 : 0.62);
  const curSrcX = centers[step.fromIdx];
  const curDir = centers[step.toIdx] >= curSrcX ? 1 : -1;
  const curMidX = (curSrcX + centers[step.toIdx]) / 2;
  const curEndX = faultActive ? curMidX : centers[step.toIdx];
  const seqSparks = faultActive
    ? Array.from({ length: 6 }, (_, i) =>
        `<line id="drop-spark-${i}" x1="${curEndX.toFixed(1)}" y1="${curY.toFixed(1)}" x2="${curEndX.toFixed(1)}" y2="${curY.toFixed(1)}" stroke="${i % 2 === 0 ? "#fb7185" : "#fde68a"}" stroke-width="1.9" stroke-linecap="round" opacity="0" pointer-events="none"/>`
      ).join("")
    : "";
  const seqDstObj = flow.nodes[step.toIdx];
  const seqDstTxt = faultActive ? "✕ DROP" : `✓ ${fdTruncVisual((seqDstObj && seqDstObj.id || "DST").toUpperCase(), 6)}`;
  const seqDstW = Math.round(Math.max(58, fdVisualLen(seqDstTxt) * 6.0 + 14));
  const seqDstCallX = Math.max(leftPad + seqDstW / 2, Math.min(W - seqDstW / 2 - 16, curEndX + (faultActive ? 0 : curDir * 6)));
  const seqDstCallY = curY + 13;

  return `
    <svg id="flow-svg" class="flow-svg flow-svg-seq" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"
      data-view="seq" data-w="${W}" data-h="${H}"
      data-fault="${faultActive ? "1" : "0"}" data-upper="1" data-dir="${curDir}" data-speed="${state.speed}"
      data-src-idx="${step.fromIdx}" data-dst-idx="${step.toIdx}"
      data-impact-x="${curEndX.toFixed(1)}" data-impact-y="${curY.toFixed(1)}"
      data-dst-call-x="${seqDstCallX.toFixed(1)}" data-dst-call-y="${seqDstCallY.toFixed(1)}">
      <defs>
        <linearGradient id="fd-card-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--bg-card-2)"/>
          <stop offset="100%" stop-color="var(--bg-card)"/>
        </linearGradient>
        <linearGradient id="fd-comet-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0">
          <stop offset="0%" stop-color="${activeColor}" stop-opacity="0"/>
          <stop offset="52%" stop-color="${activeColor}" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="${activeColor}" stop-opacity="0.98"/>
        </linearGradient>
        <linearGradient id="fd-fib-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="var(--proto)"/>
          <stop offset="100%" stop-color="var(--ok)"/>
        </linearGradient>
        <marker id="fd-arrow-active" viewBox="0 0 10 10" refX="7.6" refY="5" markerWidth="6.2" markerHeight="6.2" orient="auto">
          <path d="M 0 1.2 L 9.4 5 L 0 8.8 L 2.2 5 Z" fill="${activeColor}"/>
        </marker>
      </defs>
      ${headers}
      ${planeDividerSvg}
      ${rows}
      <circle id="src-emit-ring" cx="${curSrcX.toFixed(1)}" cy="${curY.toFixed(1)}" r="4" fill="none" stroke="${activeColor}" stroke-width="2" opacity="0" pointer-events="none"/>
      <circle id="impact-ripple" cx="${curEndX.toFixed(1)}" cy="${curY.toFixed(1)}" r="5" fill="none" stroke="${activeColor}" stroke-width="2.2" opacity="0" pointer-events="none"/>
      <circle id="impact-ripple-2" cx="${curEndX.toFixed(1)}" cy="${curY.toFixed(1)}" r="5" fill="none" stroke="${activeColor}" stroke-width="1.3" opacity="0" pointer-events="none"/>
      ${seqSparks}
      <g id="dst-ack-callout" class="fd-callout" transform="translate(${seqDstCallX.toFixed(1)}, ${seqDstCallY.toFixed(1)})" opacity="0" pointer-events="none">
        <rect x="${(-seqDstW / 2).toFixed(1)}" y="-8.5" width="${seqDstW}" height="17" rx="8.5"
          class="fd-callout-bg" stroke="${activeColor}" stroke-width="1.15"/>
        <text y="2.9" text-anchor="middle" fill="${activeColor}" font-size="8.2" font-weight="800" font-family="var(--font-mono)">${escHtml(seqDstTxt)}</text>
      </g>
      <path id="pkt-comet-outer" d="" fill="none" stroke="url(#fd-comet-grad)" stroke-width="8.5" stroke-linecap="round" opacity="0" pointer-events="none"/>
      <path id="pkt-comet-core" d="" fill="none" stroke="url(#fd-comet-grad)" stroke-width="3.4" stroke-linecap="round" opacity="0" pointer-events="none"/>
      <g id="flying-packet-core" transform="translate(${curMidX.toFixed(1)}, ${curY.toFixed(1)})" pointer-events="none">
        <circle r="7.8" fill="${activeColor}" stroke="var(--bg-stage)" stroke-width="1.5"/>
        <path d="M-2.3 -2.5L2.3 0L-2.3 2.5" fill="none" stroke="var(--on-accent, #06111f)" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>
  `;
}

function fdRenderDockedPacketBar(step, segDiff, dual, faultActive, kindClass, activeSegIdx, srcNode, dstNode) {
  const wireText = faultActive && step.faultWire ? step.faultWire : step.wire || "";
  const hexText = step.hex || "";
  const encapOp = fdClassifyEncapOp(segDiff, faultActive);
  const badgeText = faultActive
    ? "拦截报文"
    : dual
      ? step.plane === "ctrl"
        ? "控制面 PDU"
        : "数据面帧"
      : step.plane === "return" || step.toIdx < step.fromIdx
        ? "响应报文"
        : "发送报文";

  const prevHtml = segDiff.hasPrev
    ? segDiff.prevItems
        .map((p) => {
          const layer = FD_LAYER_META[p.layer] ? p.layer : "l2";
          const stCls =
            p.status === "rem" ? "is-rem" : p.status === "fold" ? "is-fold" : p.status === "chg" ? "is-chg" : "is-keep";
          const prefix = p.status === "rem" ? "−" : p.status === "fold" ? "⊂ " : "";
          const tip =
            p.status === "rem"
              ? `本步已剥离：${p.label}`
              : p.status === "fold"
                ? `本步作为不透明内层载荷透传（未解封装）：${p.label}`
                : p.status === "chg"
                  ? `本步已改写：${p.label}`
                  : `本步保留：${p.label}`;
          return `<span class="fpb-prev-chip seg-${layer} ${stCls}" title="${escHtml(tip)}">${prefix}${fdEscPretty(p.label)}</span>`;
        })
        .join("")
    : `<span class="fpb-prev-origin">${escHtml((srcNode && srcNode.id ? srcNode.id.toUpperCase() : "SRC") + (segDiff.planeSwitch ? " 依据控制面表项封装业务帧" : " 生成原始载荷"))}</span>`;

  const blocksHtml = segDiff.items
    .map((seg, i) => {
      const layer = FD_LAYER_META[seg.layer] ? seg.layer : "l2";
      const meta = FD_LAYER_META[layer];
      const isSel = activeSegIdx === seg.idx;
      const diffHtml =
        seg.diff === "init"
          ? `<span class="fpb-diff is-add">+压入</span>`
          : seg.diff === "add"
            ? `<span class="fpb-diff is-add">+封装</span>`
            : seg.diff === "chg"
              ? `<span class="fpb-diff is-chg">~改写</span>`
              : `<span class="fpb-diff is-keep">保留</span>`;
      const edgeTag =
        segDiff.items.length >= 2
          ? i === 0
            ? " · 外层"
            : i === segDiff.items.length - 1
              ? " · 内层"
              : ""
          : "";
      const tip = seg.fromLabel
        ? `由「${seg.fromLabel}」改写为「${seg.label}」· 点击与下方 HEX 联动`
        : `${meta.short} · ${seg.label} · 点击与下方 HEX 联动`;
      const sep = i > 0 ? `<span class="fpb-chevron" aria-hidden="true">›</span>` : "";
      return `${sep}
        <button type="button" class="flow-pkt-seg seg-${layer} ${seg.diff === "add" || seg.diff === "init" ? "is-diff-add" : seg.diff === "chg" ? "is-diff-chg" : "is-diff-keep"} ${isSel ? "is-selected" : ""}"
          style="--seg-i:${i}"
          data-action="select-seg" data-seg="${seg.idx}" data-flow-seg="${seg.idx}"
          aria-pressed="${isSel ? "true" : "false"}"
          title="${escHtml(tip)}">
          <span class="fpb-top">
            <span class="seg-layer">${meta.short}${edgeTag}</span>
            ${diffHtml}
          </span>
          <span class="fpb-val">${fdEscPretty(seg.label)}</span>
        </button>
      `;
    })
    .join("");

  const opDetail = faultActive
    ? `${(dstNode && dstNode.id ? dstNode.id.toUpperCase() : "DST")} 未收包`
    : step.actionPop;

  const phaseEndKey = faultActive ? "drop" : "arrive";
  const phaseEndLabel = faultActive ? "3 拦截" : "3 签收";
  const procStripHtml =
    step.tfIn || step.tfOp || step.tfOut
      ? `
        <div class="flow-proc-strip ${faultActive ? "is-fault" : ""}" aria-label="设备处理三步管线">
          <div class="flow-proc-cell" data-proc="in">
            <span class="flow-proc-k">入站状态</span>
            <span class="flow-proc-v">${fdEscPretty(step.tfIn || "—")}</span>
          </div>
          <span class="flow-proc-sep" aria-hidden="true">→</span>
          <div class="flow-proc-cell" data-proc="op">
            <span class="flow-proc-k">${faultActive ? "故障触发" : "设备处理"}</span>
            <span class="flow-proc-v">${fdEscPretty((faultActive && step.tfFaultOp) || step.tfOp || "—")}</span>
          </div>
          <span class="flow-proc-sep" aria-hidden="true">→</span>
          <div class="flow-proc-cell" data-proc="out">
            <span class="flow-proc-k">${faultActive ? "阻断结果" : "出站结果"}</span>
            <span class="flow-proc-v">${fdEscPretty((faultActive && step.tfFaultOut) || step.tfOut || "—")}</span>
          </div>
        </div>
      `
      : "";
  return `
    <div id="flow-pkt-dock" class="flow-pkt-dock ${kindClass} ${faultActive ? "is-fault" : ""}" data-phase="fly" aria-label="当前跳报文封装与解封装过程">
      <div class="flow-encap-row">
        <div class="flow-encap-before">
          <span class="flow-encap-cap">
            <span class="fpb-kind ${kindClass}">${badgeText}</span>
            <span>${segDiff.hasPrev ? "封装前（上一步）" : segDiff.planeSwitch ? "数据面封装起点" : "封装起点"}</span>
          </span>
          <div class="flow-encap-prev-list">${prevHtml}</div>
        </div>

        <div class="flow-encap-op ${encapOp.cls}" aria-label="封装动作">
          <div class="flow-phase-group" role="group" aria-label="点击定格或恢复动画阶段">
            <div class="flow-phase-pills">
              <button type="button" class="fp-dot" data-fp="prep" data-fd-phase="prep" aria-pressed="false" title="点击定格查看「封装」阶段">1 封装</button>
              <button type="button" class="fp-dot" data-fp="fly" data-fd-phase="fly" aria-pressed="false" title="点击定格查看「传输」阶段">2 传输</button>
              <button type="button" class="fp-dot" data-fp="${phaseEndKey}" data-fd-phase="${phaseEndKey}" aria-pressed="false" title="点击定格查看「${faultActive ? "拦截" : "签收"}」阶段">${phaseEndLabel}</button>
            </div>
            <div class="flow-phase-track" aria-hidden="true"><span id="fd-phase-fill" class="flow-phase-fill"></span></div>
          </div>
          <span class="flow-encap-op-badge">${encapOp.label}</span>
          <span class="flow-encap-op-sub">
            <span>${escHtml(opDetail)}</span>
            <span class="encap-chevrons" aria-hidden="true"><i>▸</i><i>▸</i><i>▸</i></span>
          </span>
        </div>

        <div class="flow-encap-after">
          <span class="flow-encap-cap">
            <span>${faultActive ? "拦截时刻帧头" : "封装后在线帧"}</span>
            <span class="flow-encap-axis">外层 HEADER ──▶ 内层 PAYLOAD</span>
          </span>
          <div class="flow-pkt-blocks flow-pkt-frame-box ${faultActive ? "is-fault" : ""}">
            ${blocksHtml}
          </div>
        </div>
      </div>
      ${
        wireText || hexText
          ? `
            <div class="flow-pkt-meta">
              ${wireText ? `<span class="flow-pkt-wire" title="${escHtml(wireText)}">${fdEscPretty(wireText)}</span>` : ""}
              ${
                hexText
                  ? `<span class="flow-pkt-hex-wrap"><code class="flow-pkt-hex" title="关键字节十六进制">${escHtml(hexText)}</code><button type="button" class="fpb-copy-btn" data-fd-copy-hex="${escHtml(hexText)}" title="复制当前跳关键十六进制字节">复制</button></span>`
                  : ""
              }
            </div>
          `
          : ""
      }
      ${procStripHtml}
    </div>
  `;
}

export function renderFlowCard(topic, state) {
  const flow = topic.flow;
  const steps = flow.steps;
  const step = steps[state.stepIdx] || steps[0];
  const prevStep = state.stepIdx > 0 ? steps[state.stepIdx - 1] : null;
  const planeSwitch = Boolean(flow.dualPlane && prevStep && prevStep.plane !== step.plane);
  const segDiff = fdComputeSegDiff(prevStep ? prevStep.segments : null, step.segments, planeSwitch);
  const isFaultStep = state.stepIdx === flow.faultStep;
  const faultActive = state.isFault && isFaultStep;
  const dual = Boolean(flow.dualPlane);
  const viewMode = state.flowView === "seq" ? "seq" : "topo";
  const showAll = Boolean(state.flowShowAll);
  const showPacket = state.flowShowPacket !== false;
  const expanded = Boolean(state.flowExpanded);
  const kindClass = fdStepKindClass(step, dual, faultActive);
  const statusText = faultActive && step.faultStatus ? step.faultStatus : step.status;
  const stepDurationMs = Math.max(1850, Math.round(2900 / state.speed));
  const stageSvg =
    viewMode === "seq"
      ? fdRenderSequenceSvg(flow, state)
      : fdRenderTopologySvg(flow, state, segDiff, planeSwitch);

  const stepButtons = steps
    .map((s, idx) => {
      const isCur = idx === state.stepIdx;
      const isDone = idx < state.stepIdx;
      const isF = idx === flow.faultStep;
      const sKind = fdStepKindClass(s, dual, state.isFault && isF);
      const planeBadge = dual
        ? `<span class="step-pill-tag ${s.plane === "ctrl" ? "tag-ctrl" : "tag-data"}">${s.plane === "ctrl" ? "控制面" : "数据面"}</span>`
        : "";
      const faultBadge = isF
        ? `<span class="tag-fault-dot" title="故障注入点">${dual ? "⚠" : "● 故障点"}</span>`
        : "";
      return `
        <button type="button" role="tab" aria-selected="${isCur ? "true" : "false"}"
          class="step-pill ${sKind} ${isCur ? "active" : ""} ${isDone ? "is-done" : ""} ${isF && state.isFault ? "is-fault-step" : ""}"
          data-action="select-step" data-step="${idx}">
          <span class="step-pill-top">
            <span class="step-pill-idx">${isDone ? "✓ " : ""}STEP ${idx + 1}</span>
            <span class="step-pill-badges">${planeBadge}${faultBadge}</span>
          </span>
          <span class="step-pill-name">${escHtml(s.short.replace(/^\d+\s*/, ""))}</span>
          ${isCur && state.isPlaying ? `<span class="step-pill-progress" style="animation-duration:${stepDurationMs}ms"></span>` : ""}
        </button>
      `;
    })
    .join("");

  const dockedPacketBar =
    showPacket && (segDiff.items.length || step.wire || step.hex)
      ? fdRenderDockedPacketBar(step, segDiff, dual, faultActive, kindClass, state.activeSegmentIdx, flow.nodes[step.fromIdx], flow.nodes[step.toIdx])
      : "";

  const expandedTransform =
    expanded && !dockedPacketBar && (step.tfIn || step.tfOp || step.tfOut)
      ? `
        <div class="flow-theater-tf ${faultActive ? "is-fault" : ""}">
          <div class="flow-theater-tf-item"><span>入站状态</span><p>${escHtml(step.tfIn || "—")}</p></div>
          <div class="flow-theater-tf-arrow" aria-hidden="true">→</div>
          <div class="flow-theater-tf-item"><span>${faultActive ? "故障触发" : "设备处理"}</span><p>${escHtml((faultActive && step.tfFaultOp) || step.tfOp || "—")}</p></div>
          <div class="flow-theater-tf-arrow" aria-hidden="true">→</div>
          <div class="flow-theater-tf-item"><span>${faultActive ? "阻断结果" : "出站结果"}</span><p>${escHtml((faultActive && step.tfFaultOut) || step.tfOut || "—")}</p></div>
        </div>
      `
      : "";

  return `
    ${expanded ? `<div class="flow-theater-backdrop" data-action="toggle-flow-expand" aria-hidden="true"></div>` : ""}
    <section class="card flow-card ${expanded ? "is-expanded" : ""}" aria-label="动态拓扑流程图与报文演变">
      <div class="card-head">
        <div class="card-title-group">
          <span class="card-step-num">⚡</span>
          <div>
            <h2 class="card-title">${escHtml(flow.title)}</h2>
            <div class="card-sub">当前步骤：${escHtml(step.title)} · 点击任意设备节点、步骤序号或报文头块联动查看</div>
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

      <div class="flow-stage-wrap ${kindClass} ${faultActive ? "fault-active" : ""} ${state.isPlaying ? "is-playing" : ""}">
        <div id="fd-stage-pill" class="fd-stage-pill" aria-live="polite"></div>
        <div class="flow-mobile-hint" aria-hidden="true">← 左右滑动查看完整${viewMode === "seq" ? "时序图" : "拓扑图"} →</div>
        <div class="flow-svg-scroll">
          ${stageSvg}
        </div>

        ${dockedPacketBar}

        <div class="step-status-bar ${kindClass} ${faultActive ? "is-fault" : ""}">
          <div class="step-status-main">
            <span class="dir-chip ${kindClass}">${fdEscPretty(step.dirLabel)}</span>
            <span class="step-status-text">${escHtml(statusText)}</span>
          </div>
          <span class="step-counter">第 ${state.stepIdx + 1} / ${steps.length} 步${state.isFault && !isFaultStep ? ` · 故障在第 ${flow.faultStep + 1} 步` : ""}</span>
        </div>

        ${expandedTransform}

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

        <div class="ctrl-group ctrl-group-tools">
          <div class="speed-group flow-view-group" role="group" aria-label="流程图视图">
            <button type="button" class="speed-btn ${viewMode === "topo" ? "active" : ""}" data-action="set-flow-view" data-view="topo">拓扑流</button>
            <button type="button" class="speed-btn ${viewMode === "seq" ? "active" : ""}" data-action="set-flow-view" data-view="seq">时序图</button>
          </div>
          <button type="button" class="ctrl-btn ctrl-toggle ${showPacket ? "is-on" : ""}" data-action="toggle-flow-packet" aria-pressed="${showPacket ? "true" : "false"}" title="在流程图中显示/隐藏分层报文头与 HEX（快捷键 P）">图内报文</button>
          <button type="button" class="ctrl-btn ctrl-toggle ${viewMode === "topo" && showAll ? "is-on" : ""}" data-action="toggle-flow-all" aria-pressed="${viewMode === "topo" && showAll ? "true" : "false"}" title="在拓扑视图中叠加全部步骤弧线与编号（快捷键 T）">全景轨迹</button>
          <div class="speed-group" role="group" aria-label="播放速度">
            ${[0.6, 1, 1.6]
              .map(
                (sp) =>
                  `<button type="button" class="speed-btn ${state.speed === sp ? "active" : ""}" data-action="set-speed" data-speed="${sp}">${sp}x</button>`
              )
              .join("")}
          </div>
          <button type="button" class="ctrl-btn ctrl-toggle ${expanded ? "is-on" : ""}" data-action="toggle-flow-expand" aria-pressed="${expanded ? "true" : "false"}" title="${expanded ? "退出宽屏（Esc）" : "宽屏聚焦演示"}">
            ${expanded ? "✕ 退出" : "⤢ 放大"}
          </button>
        </div>
      </div>

      <div class="step-rail" role="tablist" aria-label="报文流步骤导航">
        ${stepButtons}
      </div>
      <div class="flow-kbd-hint" aria-hidden="true">
        快捷键：<code class="kbd-arrow">←</code>/<code class="kbd-arrow">→</code> 切步 · <code>Space</code> 播放 · <code>F</code> 故障 · <code>P</code> 图内报文 · <code>V</code> 拓扑/时序 · <code>T</code> 全景轨迹${expanded ? " · <code>Esc</code> 退出放大" : ""}
      </div>
      <div id="packet-inspector-slot"></div>
    </section>
  `;
}

export function startPacketFlight() {
  const svg = document.getElementById("flow-svg");
  const pathEl = document.getElementById("active-hop-path");
  const coreEl = document.getElementById("flying-packet-core");
  if (!svg || !pathEl || !coreEl || typeof pathEl.getTotalLength !== "function") {
    return () => {};
  }
  const totalLen = pathEl.getTotalLength();
  if (!totalLen) return () => {};

  const labelEl = document.getElementById("flying-packet-label");
  const trainScope = labelEl || document.getElementById("seq-active-train");
  const tetherEl = document.getElementById("flying-packet-tether");
  const emitRingEl = document.getElementById("src-emit-ring");
  const rippleEl = document.getElementById("impact-ripple");
  const ripple2El = document.getElementById("impact-ripple-2");
  const srcScanEl = document.getElementById("fd-src-scan");
  const srcCallEl = document.getElementById("src-op-callout");
  const dstCallEl = document.getElementById("dst-ack-callout");
  const barrierEl = document.getElementById("fault-barrier-group");
  const sheenEl = document.getElementById("fd-train-sheen");
  const dockEl = document.getElementById("flow-pkt-dock");

  const cometOuterEl = document.getElementById("pkt-comet-outer");
  const cometCoreEl = document.getElementById("pkt-comet-core");
  const cometGradEl = svg.querySelector("#fd-comet-grad");
  const phaseFillEl = document.getElementById("fd-phase-fill");
  const stagePillEl = document.getElementById("fd-stage-pill");
  const wireBits = [1, 2, 3].map((n) => document.getElementById(`wire-bit-${n}`));
  const sparks = [0, 1, 2, 3, 4, 5].map((n) => document.getElementById(`drop-spark-${n}`));
  const sparkAngles = [-2.58, -1.82, -0.96, 0.84, 1.88, 2.68];

  const isFault = svg.dataset.fault === "1";
  const isUpper = svg.dataset.upper === "1";
  const isSeq = svg.dataset.view === "seq";
  const travelDir = parseFloat(svg.dataset.dir) || 1;
  const speed = parseFloat(svg.dataset.speed) || 1;
  const svgW = parseFloat(svg.dataset.w) || 980;
  const popW =
    parseFloat(svg.dataset.popW) ||
    (trainScope ? parseFloat(trainScope.dataset.popW) : 0) ||
    120;
  const labelDy = parseFloat(svg.dataset.labelDy) || -24;
  const minY = parseFloat(svg.dataset.minY) || 46;
  const maxY = parseFloat(svg.dataset.maxY) || 336;
  const minX = popW / 2 + 14;
  const maxX = svgW - popW / 2 - 14;

  const srcIdx = svg.dataset.srcIdx;
  const dstIdx = svg.dataset.dstIdx;
  const srcFlashEl = srcIdx != null ? document.getElementById(`fd-node-flash-${srcIdx}`) : null;
  const dstFlashEl = dstIdx != null ? document.getElementById(`fd-node-flash-${dstIdx}`) : null;
  const dstNodeEl = !isSeq && dstIdx != null ? document.getElementById(`fd-node-${dstIdx}`) : null;
  const transits = (svg.dataset.transits || "")
    .split(",")
    .filter(Boolean)
    .map((pair) => {
      const [idStr, cxStr] = pair.split(":");
      return {
        el: document.getElementById(`fd-node-flash-${idStr}`),
        tag: document.getElementById(`fd-transit-tag-${idStr}`),
        cx: parseFloat(cxStr) || 0,
      };
    })
    .filter((t) => t.el);

  const wireX1 = parseFloat(svg.dataset.wireX1);
  const wireX2 = parseFloat(svg.dataset.wireX2);
  const hasWire = Number.isFinite(wireX1) && Number.isFinite(wireX2) && Math.abs(wireX2 - wireX1) >= 18;
  const impactX = parseFloat(svg.dataset.impactX) || 0;
  const impactY = parseFloat(svg.dataset.impactY) || 0;
  const srcCallX = parseFloat(svg.dataset.srcCallX) || 0;
  const srcCallY = parseFloat(svg.dataset.srcCallY) || 0;
  const dstCallX = parseFloat(svg.dataset.dstCallX) || 0;
  const dstCallY = parseFloat(svg.dataset.dstCallY) || 0;
  const barrierX = barrierEl ? parseFloat(barrierEl.dataset.bx) || impactX : 0;
  const barrierY = barrierEl ? parseFloat(barrierEl.dataset.by) || impactY : 0;

  const animSegs = trainScope
    ? Array.from(trainScope.querySelectorAll(".fd-seg-block[data-fd-diff]"))
        .map((g) => ({
          inner: g.querySelector(".fd-seg-inner"),
          diff: g.dataset.fdDiff || "keep",
          order: parseInt(g.dataset.fdOrder || "0", 10),
          cx: parseFloat(g.dataset.fdCx || "0"),
        }))
        .filter((s) => s.inner && s.diff !== "keep")
    : [];

  const animRems = trainScope
    ? Array.from(trainScope.querySelectorAll(".fd-seg-rem"))
        .map((g) => ({
          inner: g.querySelector(".fd-seg-rem-inner"),
          order: parseInt(g.dataset.fdRem || "0", 10),
          cx: parseFloat(g.dataset.fdCx || "0"),
        }))
        .filter((r) => r.inner)
    : [];

  const cycleMs = Math.max(1850, Math.round(2900 / speed));
  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let curPhase = "";
  let smoothedLx = null;
  let hoverPaused = false;
  let pinnedPhase = "";
  let copyTimer = 0;
  const phaseTargets = isFault
    ? { prep: 0.16, fly: 0.42, drop: 0.69 }
    : { prep: 0.16, fly: 0.52, arrive: 0.85 };
  const phaseNames = { prep: "1 封装", fly: "2 传输", arrive: "3 签收", drop: "3 拦截" };

  function updateStagePill() {
    if (!stagePillEl) return;
    if (pinnedPhase) {
      stagePillEl.textContent = `⏸ 已定格：${phaseNames[pinnedPhase] || pinnedPhase} · 再点阶段按钮恢复`;
      stagePillEl.classList.add("is-visible");
    } else if (hoverPaused) {
      stagePillEl.textContent = "⏸ 悬停定格 · 点击协议头块联动 HEX";
      stagePillEl.classList.add("is-visible");
    } else {
      stagePillEl.classList.remove("is-visible");
    }
  }

  function syncPinnedButtons() {
    if (!dockEl) return;
    dockEl.querySelectorAll("[data-fd-phase]").forEach((btn) => {
      const on = btn.dataset.fdPhase === pinnedPhase;
      btn.classList.toggle("is-pinned", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  const onDockClick = (ev) => {
    const target = ev.target && ev.target.closest ? ev.target.closest("[data-fd-phase], [data-fd-copy-hex]") : null;
    if (!target) return;
    if (target.dataset.fdPhase) {
      const req = target.dataset.fdPhase;
      pinnedPhase = pinnedPhase === req ? "" : req;
      syncPinnedButtons();
      updateStagePill();
      if (pinnedPhase && phaseTargets[pinnedPhase] != null) {
        elapsed = phaseTargets[pinnedPhase] * cycleMs;
        renderFrame(phaseTargets[pinnedPhase], true);
      }
      return;
    }
    const hex = target.dataset.fdCopyHex;
    if (hex) {
      const done = () => {
        target.textContent = "已复制 ✓";
        target.classList.add("is-copied");
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          target.textContent = "复制";
          target.classList.remove("is-copied");
        }, 1600);
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(hex).then(done, () => {
          const ta = document.createElement("textarea");
          ta.value = hex;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); } catch (_) {}
          ta.remove();
          done();
        });
      } else {
        const ta = document.createElement("textarea");
        ta.value = hex;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) {}
        ta.remove();
        done();
      }
    }
  };

  const onEnter = () => {
    hoverPaused = true;
    resetSegTransforms();
    updateStagePill();
  };
  const onLeave = () => {
    hoverPaused = false;
    updateStagePill();
  };
  if (trainScope) {
    trainScope.addEventListener("pointerenter", onEnter);
    trainScope.addEventListener("pointerleave", onLeave);
  }
  if (dockEl) {
    dockEl.addEventListener("click", onDockClick);
  }

  function setPhase(next) {
    if (!dockEl || curPhase === next) return;
    curPhase = next;
    dockEl.dataset.phase = next;
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = Math.max(0, Math.min(1, t));
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function pointAndAngle(ratio) {
    const r = Math.max(0.01, Math.min(0.99, ratio));
    const dist = totalLen * r;
    const pt = pathEl.getPointAtLength(dist);
    const pPrev = pathEl.getPointAtLength(Math.max(0, dist - 2.5));
    const pNext = pathEl.getPointAtLength(Math.min(totalLen, dist + 2.5));
    const angle = (Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x) * 180) / Math.PI;
    return { x: pt.x, y: pt.y, angle };
  }

  function resetSegTransforms() {
    for (const s of animSegs) {
      s.inner.setAttribute("transform", "");
      s.inner.setAttribute("opacity", "1");
    }
    for (const r of animRems) {
      r.inner.setAttribute("transform", "");
      r.inner.setAttribute("opacity", "1");
    }
  }

  function updateTrainModules(u) {
    if (!animSegs.length && !animRems.length) return;
    const dropDir = isUpper ? 1 : -1;
    for (const s of animSegs) {
      if (s.diff === "add" || s.diff === "init") {
        const delay = s.order * 0.032;
        const p = Math.max(0, Math.min(1, (u - delay) / 0.22));
        if (p < 1) {
          const eb = easeOutBack(p);
          const dy = (1 - eb) * -9.5 * dropDir;
          const sc = 0.86 + 0.14 * eb;
          s.inner.setAttribute(
            "transform",
            `translate(${s.cx.toFixed(1)}, ${dy.toFixed(1)}) scale(${sc.toFixed(3)}) translate(${(-s.cx).toFixed(1)}, 0)`
          );
          s.inner.setAttribute("opacity", Math.min(1, p * 2.2).toFixed(2));
        } else {
          s.inner.setAttribute("transform", "");
          s.inner.setAttribute("opacity", "1");
        }
      } else if (s.diff === "chg") {
        const delay = 0.04 + s.order * 0.025;
        const p = Math.max(0, Math.min(1, (u - delay) / 0.22));
        if (p > 0 && p < 1) {
          const bump = 1 + Math.sin(p * Math.PI) * 0.11;
          s.inner.setAttribute(
            "transform",
            `translate(${s.cx.toFixed(1)}, 0) scale(${bump.toFixed(3)}) translate(${(-s.cx).toFixed(1)}, 0)`
          );
        } else {
          s.inner.setAttribute("transform", "");
        }
        s.inner.setAttribute("opacity", "1");
      }
    }

    for (const r of animRems) {
      const delay = 0.1 + r.order * 0.04;
      if (u < delay) {
        const pulse = 1 + Math.sin((u / Math.max(0.01, delay)) * Math.PI) * 0.07;
        r.inner.setAttribute(
          "transform",
          `translate(${r.cx.toFixed(1)}, 0) scale(${pulse.toFixed(3)}) translate(${(-r.cx).toFixed(1)}, 0)`
        );
        r.inner.setAttribute("opacity", "1");
      } else {
        const p = Math.max(0, Math.min(1, (u - delay) / 0.34));
        const ease = 1 - Math.pow(1 - p, 2.2);
        const dy = ease * (isUpper ? -2.2 : 2.2);
        const dx = ease * 1.4;
        const rot = ease * -3.0 * dropDir;
        r.inner.setAttribute(
          "transform",
          `translate(${(r.cx + dx).toFixed(1)}, ${dy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${(1 - ease * 0.08).toFixed(3)}) translate(${(-r.cx).toFixed(1)}, 0)`
        );
        r.inner.setAttribute("opacity", (1 - ease * 0.45).toFixed(2));
      }
    }
  }

  function updateSheen(u) {
    if (!sheenEl) return;
    if (u >= 0.22 && u <= 0.54) {
      const p = (u - 0.22) / 0.32;
      const sx = -popW / 2 - 26 + p * (popW + 64);
      const op = Math.sin(p * Math.PI) * 0.28;
      sheenEl.setAttribute("transform", `translate(${sx.toFixed(1)}, 0)`);
      sheenEl.setAttribute("opacity", op.toFixed(2));
    } else {
      sheenEl.setAttribute("opacity", "0");
    }
  }

  function updateWireBits(flyP, active) {
    if (!hasWire) return;
    wireBits.forEach((bit, idx) => {
      if (!bit) return;
      if (!active) {
        bit.setAttribute("opacity", "0");
        return;
      }
      const p = (flyP * 1.45 - idx * 0.26);
      if (p <= 0 || p >= 1) {
        bit.setAttribute("opacity", "0");
        return;
      }
      const bw = parseFloat(bit.dataset.bw) || 12;
      const loX = Math.min(wireX1, wireX2);
      const hiX = Math.max(wireX1, wireX2) - bw;
      const rawX = wireX1 + (wireX2 - wireX1) * p - bw / 2;
      const x = Math.max(loX, Math.min(hiX, rawX));
      const op = Math.sin(p * Math.PI) * (0.92 - idx * 0.22);
      bit.setAttribute("x", x.toFixed(1));
      bit.setAttribute("opacity", op.toFixed(2));
    });
  }

  function updateTransits(pktX, active) {
    for (const tr of transits) {
      if (!active) {
        tr.el.setAttribute("opacity", "0");
        if (tr.tag) tr.tag.setAttribute("opacity", "0");
        continue;
      }
      const d = pktX - tr.cx;
      const glow = Math.exp(-(d * d) / 2400) * 0.86;
      tr.el.setAttribute("opacity", glow > 0.03 ? glow.toFixed(2) : "0");
      if (tr.tag) {
        tr.tag.setAttribute("opacity", glow > 0.12 ? Math.min(1, glow * 1.25).toFixed(2) : "0");
      }
    }
  }

  function setRing(el, progress, baseR, spread, maxOp) {
    if (!el) return;
    if (progress <= 0 || progress >= 1) {
      el.setAttribute("opacity", "0");
      return;
    }
    const ease = 1 - Math.pow(1 - progress, 2);
    el.setAttribute("r", (baseR + ease * spread).toFixed(1));
    el.setAttribute("opacity", ((1 - progress) * maxOp).toFixed(2));
  }

  function updateSparks(progress) {
    if (!isFault) return;
    sparks.forEach((line, idx) => {
      if (!line) return;
      if (progress <= 0 || progress >= 1) {
        line.setAttribute("opacity", "0");
        return;
      }
      const ang = sparkAngles[idx];
      const ease = 1 - Math.pow(1 - progress, 2.4);
      const r1 = 12 + ease * 15;
      const r2 = 17 + ease * 24 * (1 - progress * 0.22);
      const grav = progress * progress * 8.5;
      const x1 = impactX + Math.cos(ang) * r1;
      const y1 = impactY + Math.sin(ang) * r1 + grav;
      const x2 = impactX + Math.cos(ang) * r2;
      const y2 = impactY + Math.sin(ang) * r2 + grav;
      line.setAttribute("x1", x1.toFixed(1));
      line.setAttribute("y1", y1.toFixed(1));
      line.setAttribute("x2", x2.toFixed(1));
      line.setAttribute("y2", y2.toFixed(1));
      line.setAttribute("opacity", Math.max(0, 1 - progress * 1.12).toFixed(2));
    });
  }

  function setCallout(el, baseX, baseY, progress, driftY) {
    if (!el) return;
    if (progress <= 0 || progress >= 1) {
      el.setAttribute("opacity", "0");
      return;
    }
    const pop = progress < 0.28 ? easeOutBack(progress / 0.28) : 1;
    const fade = progress < 0.16 ? progress / 0.16 : progress > 0.72 ? (1 - progress) / 0.28 : 1;
    const y = baseY + driftY * (1 - Math.pow(1 - progress, 1.8));
    el.setAttribute("transform", `translate(${baseX.toFixed(1)}, ${y.toFixed(1)}) scale(${(0.82 + 0.18 * pop).toFixed(3)})`);
    el.setAttribute("opacity", Math.max(0, Math.min(1, fade)).toFixed(2));
  }

  function placeAt(ratio, opacity, opts = {}) {
    const { jitterX = 0, extraRot = 0, sx = 1, sy = 1, showTrail = true, bobY = 0, snapLabel = false } = opts;
    const cur = pointAndAngle(ratio);
    const tx = cur.x + jitterX;
    const ty = cur.y;
    coreEl.setAttribute(
      "transform",
      `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) rotate(${(cur.angle + extraRot).toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`
    );
    coreEl.setAttribute("opacity", opacity.toFixed(2));

    if (labelEl) {
      const targetLx = Math.max(minX, Math.min(maxX, tx));
      smoothedLx = snapLabel || smoothedLx === null ? targetLx : smoothedLx + (targetLx - smoothedLx) * 0.14;
      const lx = Math.max(minX, Math.min(maxX, smoothedLx));
      const ly = Math.max(minY, Math.min(maxY, ty + labelDy + bobY));
      const minLblOp = isFault ? 0.64 : 0.88;
      const lblOpacity = minLblOp + (1 - minLblOp) * Math.max(0, Math.min(1, opacity));
      labelEl.setAttribute("transform", `translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`);
      labelEl.setAttribute("opacity", lblOpacity.toFixed(2));
      if (tetherEl) {
        const anchorX = Math.max(lx - popW / 2 + 18, Math.min(lx + popW / 2 - 18, tx));
        const anchorY = isUpper ? ly + 12.5 : ly - 12.5;
        tetherEl.setAttribute("x1", tx.toFixed(1));
        tetherEl.setAttribute("y1", ty.toFixed(1));
        tetherEl.setAttribute("x2", anchorX.toFixed(1));
        tetherEl.setAttribute("y2", anchorY.toFixed(1));
        tetherEl.setAttribute("opacity", (opacity * 0.58).toFixed(2));
      }
    }

    if (cometOuterEl && cometCoreEl) {
      const tailSpan = isSeq ? 0.2 : 0.24;
      const rStart = Math.max(0.01, ratio - tailSpan);
      const rEnd = Math.max(0.01, Math.min(0.985, ratio));
      if (!showTrail || rEnd - rStart < 0.025 || opacity <= 0.05) {
        cometOuterEl.setAttribute("opacity", "0");
        cometCoreEl.setAttribute("opacity", "0");
      } else {
        const samples = 9;
        let dStr = "";
        let p0 = null;
        let pLast = null;
        for (let i = 0; i <= samples; i++) {
          const sr = rStart + ((rEnd - rStart) * i) / samples;
          const sp = pathEl.getPointAtLength(totalLen * sr);
          if (i === 0) {
            p0 = sp;
            dStr = `M ${sp.x.toFixed(1)} ${sp.y.toFixed(1)}`;
          } else {
            pLast = sp;
            dStr += ` L ${sp.x.toFixed(1)} ${sp.y.toFixed(1)}`;
          }
        }
        if (cometGradEl && p0 && pLast) {
          cometGradEl.setAttribute("x1", p0.x.toFixed(1));
          cometGradEl.setAttribute("y1", p0.y.toFixed(1));
          cometGradEl.setAttribute("x2", pLast.x.toFixed(1));
          cometGradEl.setAttribute("y2", pLast.y.toFixed(1));
        }
        cometOuterEl.setAttribute("d", dStr);
        cometCoreEl.setAttribute("d", dStr);
        cometOuterEl.setAttribute("opacity", (opacity * 0.36).toFixed(2));
        cometCoreEl.setAttribute("opacity", (opacity * 0.88).toFixed(2));
      }
    }

    return tx;
  }

  function renderFrame(u, snap = false) {
    if (phaseFillEl) {
      phaseFillEl.style.transform = `scaleX(${Math.max(0.02, Math.min(1, u)).toFixed(3)})`;
    }

    updateTrainModules(u);
    updateSheen(u);

    // Beat 1: Source encapsulation / lookup prep (0 -> 0.24)
    if (u < 0.24) {
      const p = u / 0.24;
      setPhase("prep");
      const sc = 0.65 + 0.42 * easeOutBack(p);
      placeAt(0.025, Math.min(1, p / 0.25), { sx: sc, sy: sc, showTrail: false, snapLabel: snap || p < 0.08 });
      if (srcFlashEl) srcFlashEl.setAttribute("opacity", (Math.sin(p * Math.PI) * 0.85).toFixed(2));
      if (srcScanEl) {
        srcScanEl.setAttribute("y", (-14 + p * 23.5).toFixed(1));
        srcScanEl.setAttribute("opacity", (Math.sin(p * Math.PI) * 0.78).toFixed(2));
      }
      if (dstFlashEl) dstFlashEl.setAttribute("opacity", "0");
      if (dstNodeEl) dstNodeEl.setAttribute("transform", "");
      if (barrierEl) barrierEl.setAttribute("transform", `translate(${barrierX.toFixed(1)}, ${barrierY.toFixed(1)})`);
      setRing(emitRingEl, Math.max(0, (p - 0.55) / 0.45) * 0.45, 4, 22, 0.85);
      setRing(rippleEl, 0, 6, 18, 0.8);
      setRing(ripple2El, 0, 6, 26, 0.6);
      updateSparks(0);
      updateWireBits(0, false);
      updateTransits(0, false);
      setCallout(srcCallEl, srcCallX, srcCallY, p * 0.72, isUpper ? 6 : -6);
      setCallout(dstCallEl, dstCallX, dstCallY, 0, 0);
    } else if (isFault) {
      if (srcFlashEl) srcFlashEl.setAttribute("opacity", "0");
      if (srcScanEl) srcScanEl.setAttribute("opacity", "0");
      if (u < 0.58) {
        const p = (u - 0.24) / 0.34;
        setPhase("fly");
        const eased = 1 - Math.pow(1 - p, 2.05);
        const stretch = 1 + Math.sin(p * Math.PI) * 0.16;
        const bob = Math.sin(p * Math.PI * 2) * 1.4;
        const pktX = placeAt(0.025 + eased * 0.905, 1, {
          sx: stretch,
          sy: 1 / Math.sqrt(stretch),
          showTrail: true,
          bobY: bob,
          snapLabel: snap,
        });
        setRing(emitRingEl, Math.min(1, 0.45 + p * 1.6), 4, 24, 0.85);
        setRing(rippleEl, 0, 14, 22, 0.9);
        setRing(ripple2El, 0, 14, 32, 0.6);
        updateSparks(0);
        updateWireBits(p, true);
        updateTransits(pktX, true);
        setCallout(srcCallEl, srcCallX, srcCallY, 0.72 + p * 1.1, isUpper ? 8 : -8);
        setCallout(dstCallEl, dstCallX, dstCallY, 0, 0);
      } else {
        const b = (u - 0.58) / 0.42;
        setPhase("drop");
        const recoil = b < 0.55 ? Math.sin((b / 0.55) * Math.PI) * 0.15 : 0.08 * (b - 0.55);
        const jitter = b < 0.55 ? Math.sin(b * Math.PI * 11) * (1 - b / 0.55) * 4.2 : 0;
        const wobble = b < 0.6 ? Math.sin(b * Math.PI * 7) * (1 - b / 0.6) * 22 * travelDir : 0;
        const squashX = b < 0.18 ? 0.76 + (b / 0.18) * 0.24 : 1;
        const op = b < 0.56 ? 1 - b * 0.28 : Math.max(0, 0.84 * (1 - (b - 0.56) / 0.44));
        placeAt(0.93 - recoil, op, {
          jitterX: jitter,
          extraRot: wobble,
          sx: squashX,
          sy: 1 / Math.sqrt(squashX),
          showTrail: false,
          snapLabel: snap,
        });
        if (barrierEl) {
          const bxOff = b < 0.42 ? Math.sin(b * Math.PI * 14) * (1 - b / 0.42) * 3.2 : 0;
          const bScale = b < 0.24 ? 1 + Math.sin((b / 0.24) * Math.PI) * 0.14 : 1;
          barrierEl.setAttribute(
            "transform",
            `translate(${(barrierX + bxOff).toFixed(1)}, ${barrierY.toFixed(1)}) scale(${bScale.toFixed(3)})`
          );
        }
        setRing(emitRingEl, 1, 4, 24, 0);
        setRing(rippleEl, Math.min(1, b * 1.45), 14, 24, 0.92);
        setRing(ripple2El, Math.max(0, Math.min(1, (b - 0.12) * 1.4)), 14, 36, 0.65);
        updateSparks(Math.min(1, b * 1.32));
        updateWireBits(0, false);
        updateTransits(0, false);
        setCallout(srcCallEl, srcCallX, srcCallY, 1, 0);
        setCallout(dstCallEl, dstCallX, dstCallY, Math.min(1, b * 1.08), isUpper ? 3.5 : -3.5);
      }
    } else if (u < 0.78) {
      // Beat 2: Cruise along link with launch stretch + comet trail + wire bits + transit relay glow
      const p = (u - 0.24) / 0.54;
      setPhase("fly");
      if (srcFlashEl) srcFlashEl.setAttribute("opacity", Math.max(0, (1 - p * 4.5) * 0.5).toFixed(2));
      if (srcScanEl) srcScanEl.setAttribute("opacity", "0");
      if (dstFlashEl) dstFlashEl.setAttribute("opacity", "0");
      if (dstNodeEl) dstNodeEl.setAttribute("transform", "");
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const stretch = 1 + Math.sin(p * Math.PI) * 0.15;
      const bob = Math.sin(p * Math.PI * 2) * 1.5;
      const pktX = placeAt(0.025 + eased * 0.94, 1, {
        sx: stretch,
        sy: 1 / Math.sqrt(stretch),
        showTrail: true,
        bobY: bob,
        snapLabel: snap,
      });
      setRing(emitRingEl, Math.min(1, 0.45 + p * 1.5), 4, 24, 0.85);
      setRing(rippleEl, 0, 5, 20, 0.85);
      setRing(ripple2El, 0, 5, 30, 0.58);
      updateWireBits(p, true);
      updateTransits(pktX, true);
      setCallout(srcCallEl, srcCallX, srcCallY, 0.72 + p * 1.15, isUpper ? 8 : -8);
      setCallout(dstCallEl, dstCallX, dstCallY, 0, 0);
    } else {
      // Beat 3: Arrival double ripple + DST cushion bounce + check callout
      const f = (u - 0.78) / 0.22;
      setPhase("arrive");
      if (srcFlashEl) srcFlashEl.setAttribute("opacity", "0");
      if (srcScanEl) srcScanEl.setAttribute("opacity", "0");
      const absorb = 1 - f * 0.35;
      placeAt(0.965, Math.max(0, 1 - f * 1.35), { sx: absorb, sy: absorb, showTrail: false, snapLabel: snap });
      setRing(emitRingEl, 1, 4, 24, 0);
      setRing(rippleEl, f, 5, 22, 0.9);
      setRing(ripple2El, Math.max(0, (f - 0.18) / 0.82), 5, 33, 0.62);
      if (dstFlashEl) dstFlashEl.setAttribute("opacity", (Math.sin(f * Math.PI) * 0.9).toFixed(2));
      if (dstNodeEl) {
        const bumpY = Math.sin(f * Math.PI) * (isUpper ? 2.6 : -2.6);
        dstNodeEl.setAttribute("transform", `translate(0, ${bumpY.toFixed(2)})`);
      }
      updateWireBits(0, false);
      updateTransits(0, false);
      setCallout(srcCallEl, srcCallX, srcCallY, 1, 0);
      setCallout(dstCallEl, dstCallX, dstCallY, f, isUpper ? 7 : -7);
    }

  }

  // Crisp static pose for initial paint and prefers-reduced-motion
  renderFrame(isFault ? 0.42 : 0.52, true);
  if (reducedMotion) {
    return () => {
      if (copyTimer) clearTimeout(copyTimer);
      if (trainScope) {
        trainScope.removeEventListener("pointerenter", onEnter);
        trainScope.removeEventListener("pointerleave", onLeave);
      }
      if (dockEl) dockEl.removeEventListener("click", onDockClick);
    };
  }

  let rafId = 0;
  let elapsed = 0;
  let lastTs = 0;

  function tick(ts) {
    if (document.hidden || hoverPaused || pinnedPhase) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
      return;
    }
    if (lastTs) {
      elapsed = (elapsed + Math.min(80, ts - lastTs)) % cycleMs;
    }
    lastTs = ts;
    renderFrame(elapsed / cycleMs, false);
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (copyTimer) clearTimeout(copyTimer);
    if (trainScope) {
      trainScope.removeEventListener("pointerenter", onEnter);
      trainScope.removeEventListener("pointerleave", onLeave);
    }
    if (dockEl) dockEl.removeEventListener("click", onDockClick);
  };
}

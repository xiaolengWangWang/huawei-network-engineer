<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { withBase } from "vitepress";
import packetsData from "../../data/packets.json";

const props = defineProps({
  protocol: {
    type: String,
    required: true
  }
});

const LAYER_COLORS = {
  l2: "#94a3b8",
  l3: "#38bdf8",
  l4: "#818cf8",
  mpls: "#f59e0b",
  proto: "#10b981",
  rose: "#fb7185"
};

const spec = computed(() => packetsData[props.protocol] || null);
const faultMode = ref(false);
const playing = ref(true);
const pinnedStep = ref(null);
const liveStep = ref(0);
const progress = ref(0.45);
const fieldIdx = ref(0);
const vrpMode = ref("vrp5");
const copied = ref(false);

const activeStepIdx = computed(() => {
  if (!spec.value) return 0;
  if (faultMode.value) return spec.value.faultStep;
  return pinnedStep.value !== null ? pinnedStep.value : liveStep.value;
});

const activeStep = computed(() => {
  if (!spec.value) return null;
  return spec.value.steps[activeStepIdx.value] || spec.value.steps[0];
});

const isFaultStep = computed(() => {
  return Boolean(spec.value && faultMode.value && activeStepIdx.value === spec.value.faultStep);
});

const activeField = computed(() => {
  if (!activeStep.value) return null;
  return activeStep.value.fields[fieldIdx.value] || activeStep.value.fields[0];
});

const nodeLayouts = computed(() => {
  if (!spec.value) return [];
  const count = spec.value.nodes.length;
  const w = count === 4 ? 132 : 156;
  const margin = 26;
  const totalW = 860;
  const gap = count > 1 ? (totalW - margin * 2 - w * count) / (count - 1) : 0;
  return spec.value.nodes.map((node, i) => ({
    ...node,
    x: Math.round(margin + i * (w + gap)),
    y: 48,
    w,
    h: 112,
    cx: Math.round(margin + i * (w + gap) + w / 2)
  }));
});

const capsuleMetrics = computed(() => {
  if (!activeStep.value || nodeLayouts.value.length === 0) return null;
  const from = nodeLayouts.value[activeStep.value.fromIdx];
  const to = nodeLayouts.value[activeStep.value.toIdx];
  if (!from || !to) return null;
  const dir = to.cx >= from.cx ? 1 : -1;
  const y = activeStep.value.plane === "forward" || activeStep.value.plane === "ctrl" ? 80 : 128;
  const startX = dir > 0 ? from.x + from.w + 14 : from.x - 14;
  const endX = dir > 0 ? to.x - 14 : to.x + to.w + 14;
  const eased = progress.value < 0.5
    ? 2 * progress.value * progress.value
    : 1 - Math.pow(-2 * progress.value + 2, 2) / 2;

  let cx;
  let hit = false;
  if (isFaultStep.value) {
    const hitPoint = 0.72;
    const stopX = endX - dir * 48;
    if (progress.value < hitPoint) {
      cx = startX + (stopX - startX) * (progress.value / hitPoint);
    } else {
      hit = true;
      const bounce = Math.sin(((progress.value - hitPoint) / (1 - hitPoint)) * Math.PI) * 14;
      cx = stopX - dir * bounce;
    }
  } else {
    cx = startX + (endX - startX) * eased;
  }

  const segs = activeStep.value.segments.map((seg) => ({
    ...seg,
    w: Math.max(30, seg.label.length * 6.2 + 12),
    color: LAYER_COLORS[seg.layer] || LAYER_COLORS.proto
  }));
  const totalW = segs.reduce((sum, s) => sum + s.w, 0) + (segs.length - 1) * 2 + 8;
  return { cx, y, dir, hit, segs, totalW, barrierX: endX - dir * 4 };
});

const cliLines = computed(() => {
  if (!activeStep.value) return [];
  if (isFaultStep.value && activeStep.value.faultVrp) {
    return activeStep.value.faultVrp;
  }
  return vrpMode.value === "vrp8" ? activeStep.value.vrp8 : activeStep.value.vrp5;
});

watch(activeStepIdx, () => {
  if (!activeStep.value) return;
  if (isFaultStep.value) {
    const idx = activeStep.value.fields.findIndex((f) => f.fault);
    fieldIdx.value = idx >= 0 ? idx : 0;
  } else {
    fieldIdx.value = 0;
  }
});

watch(faultMode, (val) => {
  if (val && activeStep.value) {
    const idx = activeStep.value.fields.findIndex((f) => f.fault);
    fieldIdx.value = idx >= 0 ? idx : 0;
  }
  progress.value = 0.12;
});

function selectStep(idx) {
  if (faultMode.value && spec.value && idx !== spec.value.faultStep) {
    faultMode.value = false;
  }
  pinnedStep.value = idx;
  progress.value = 0.25;
}

function toggleLock() {
  pinnedStep.value = pinnedStep.value !== null ? null : activeStepIdx.value;
}

function copyCommands() {
  const pure = cliLines.value.filter((line) => line.trim() !== "" && !line.trim().startsWith("#")).join("\n");
  if (!pure) return;
  const markCopied = () => {
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1600);
  };
  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(pure).then(markCopied).catch(() => {});
  }
}

let rafId = 0;
let lastTs = 0;

function tick(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min((ts - lastTs) / 1000, 0.08);
  lastTs = ts;
  if (playing.value && spec.value) {
    const stepDuration = faultMode.value ? 2.1 : 2.5;
    progress.value += dt / stepDuration;
    if (progress.value >= 1) {
      progress.value -= 1;
      if (!faultMode.value && pinnedStep.value === null) {
        liveStep.value = (liveStep.value + 1) % spec.value.steps.length;
      }
    }
  }
  rafId = window.requestAnimationFrame(tick);
}

onMounted(() => {
  rafId = window.requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  if (rafId) window.cancelAnimationFrame(rafId);
});
</script>

<template>
  <div v-if="spec && activeStep" class="pfp-card" :class="{ 'pfp-fault': faultMode }">
    <div class="pfp-head">
      <div class="pfp-title-row">
        <span class="pfp-level">{{ spec.level }}</span>
        <strong class="pfp-title">{{ spec.title }}</strong>
        <span class="pfp-rfc">{{ spec.rfc }}</span>
      </div>
      <div class="pfp-controls">
        <button type="button" class="pfp-btn" :class="{ active: !faultMode }" @click="faultMode = false">正常流</button>
        <button type="button" class="pfp-btn danger" :class="{ active: faultMode }" @click="faultMode = true">故障拦截</button>
        <button type="button" class="pfp-btn" @click="playing = !playing">{{ playing ? "暂停" : "播放" }}</button>
        <button type="button" class="pfp-btn" :class="{ warn: pinnedStep !== null }" @click="toggleLock">
          {{ pinnedStep !== null ? "恢复轮播" : "定格当前" }}
        </button>
        <a v-if="spec.fullPosterUrl" class="pfp-btn link" :href="withBase(spec.fullPosterUrl)" target="_blank" rel="noopener">
          全屏海报 ↗
        </a>
      </div>
    </div>

    <div class="pfp-stage">
      <svg viewBox="0 0 860 198" class="pfp-svg" role="img" :aria-label="spec.title">
        <text x="430" y="25" text-anchor="middle" class="pfp-status-text" :fill="isFaultStep ? '#fecdd3' : '#bae6fd'">
          {{ isFaultStep && activeStep.faultStatus ? activeStep.faultStatus : activeStep.status }}
        </text>
        <text v-if="spec.dualPlane" x="430" y="66" text-anchor="middle" fill="#a5b4fc" font-size="9.5" font-family="monospace">
          {{ spec.ctrlPlaneLabel || '▲ 控制面路由发布 (CE1 → PE2)' }}
        </text>
        <text v-if="spec.dualPlane" x="430" y="148" text-anchor="middle" fill="#fcd34d" font-size="9.5" font-family="monospace">
          {{ spec.dataPlaneLabel || '▼ 数据面双标签转发 (PE2 → CE1)' }}
        </text>

        <template v-for="(node, idx) in nodeLayouts.slice(0, -1)" :key="node.id + '-link'">
          <line :x1="node.x + node.w" y1="80" :x2="nodeLayouts[idx + 1].x" y2="80" stroke="#38bdf8" stroke-opacity="0.32" stroke-width="2.5" stroke-dasharray="6 6" />
          <line
            :x1="node.x + node.w"
            y1="128"
            :x2="nodeLayouts[idx + 1].x"
            y2="128"
            :stroke="spec.dualPlane ? '#f59e0b' : '#10b981'"
            :stroke-opacity="faultMode ? '0.16' : '0.35'"
            stroke-width="2.5"
            stroke-dasharray="6 6"
          />
        </template>

        <g v-for="node in nodeLayouts" :key="node.id" class="pfp-node" @click="selectStep(node.focusStep || 0)">
          <rect :x="node.x" :y="node.y" :width="node.w" :height="node.h" rx="12" fill="#0d1b34" :stroke="faultMode && node.focusStep === spec.faultStep ? '#fb7185' : node.color" stroke-width="1.5" />
          <text :x="node.cx" :y="node.y + 22" text-anchor="middle" :fill="node.color" font-size="9.5" font-family="monospace" font-weight="700">{{ node.role }}</text>
          <text :x="node.cx" :y="node.y + 52" text-anchor="middle" fill="#f8fafc" font-size="13.5" font-weight="700">{{ node.label }}</text>
          <text :x="node.cx" :y="node.y + 72" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">{{ node.sub }}</text>
          <rect :x="node.x + 12" :y="node.y + 83" :width="node.w - 24" height="19" rx="5" fill="#060d1b" stroke="rgba(148,163,184,0.28)" />
          <text :x="node.cx" :y="node.y + 96" text-anchor="middle" :fill="faultMode ? '#fda4af' : '#e2e8f0'" font-size="9" font-family="monospace">
            {{ faultMode && node.faultBadge ? node.faultBadge : node.badge }}
          </text>
        </g>

        <g v-if="capsuleMetrics && isFaultStep">
          <line :x1="capsuleMetrics.barrierX" :y1="capsuleMetrics.y - 20" :x2="capsuleMetrics.barrierX" :y2="capsuleMetrics.y + 20" stroke="#fb7185" stroke-width="3.5" stroke-linecap="round" />
        </g>

        <g v-if="capsuleMetrics" :transform="`translate(${capsuleMetrics.cx - capsuleMetrics.totalW / 2}, ${capsuleMetrics.y - 14})`">
          <rect :width="capsuleMetrics.totalW" height="28" rx="7" fill="#071021" :stroke="capsuleMetrics.hit ? '#fb7185' : '#e0f2fe'" stroke-width="1.4" />
          <template v-for="(seg, sIdx) in capsuleMetrics.segs" :key="sIdx">
            <rect
              :x="4 + capsuleMetrics.segs.slice(0, sIdx).reduce((a, b) => a + b.w + 2, 0)"
              y="4"
              :width="seg.w"
              height="20"
              rx="4"
              :fill="capsuleMetrics.hit && sIdx === capsuleMetrics.segs.length - 1 ? '#fb7185' : seg.color"
              fill-opacity="0.26"
              :stroke="capsuleMetrics.hit && sIdx === capsuleMetrics.segs.length - 1 ? '#fb7185' : seg.color"
              stroke-width="1"
            />
            <text
              :x="4 + capsuleMetrics.segs.slice(0, sIdx).reduce((a, b) => a + b.w + 2, 0) + seg.w / 2"
              y="17.2"
              text-anchor="middle"
              fill="#f8fafc"
              font-size="8.6"
              font-family="monospace"
              font-weight="700"
            >{{ seg.label }}</text>
          </template>
        </g>

        <text x="430" y="182" text-anchor="middle" fill="#7dd3fc" font-size="10" font-family="monospace">
          {{ activeStep.dirLabel }} · HEX: {{ activeStep.hex }}
        </text>
      </svg>
    </div>

    <div class="pfp-stages">
      <button
        v-for="(st, idx) in spec.steps"
        :key="st.short"
        type="button"
        class="pfp-stage-btn"
        :class="{
          active: activeStepIdx === idx && !isFaultStep,
          fault: faultMode && spec.faultStep === idx
        }"
        @click="selectStep(idx)"
      >{{ st.short }}</button>
    </div>

    <div class="pfp-transform">
      <div>
        <span class="pfp-label">入站封装</span>
        <code>{{ activeStep.tfIn }}</code>
      </div>
      <span class="pfp-op">{{ isFaultStep && activeStep.tfFaultOp ? activeStep.tfFaultOp : activeStep.tfOp }}</span>
      <div>
        <span class="pfp-label">出站结果</span>
        <code>{{ isFaultStep && activeStep.tfFaultOut ? activeStep.tfFaultOut : activeStep.tfOut }}</code>
      </div>
    </div>

    <div class="pfp-wire">{{ isFaultStep && activeStep.faultWire ? activeStep.faultWire : activeStep.wire }}</div>

    <div class="pfp-fields">
      <button
        v-for="(f, idx) in activeStep.fields"
        :key="f.name + idx"
        type="button"
        class="pfp-field"
        :class="['layer-' + f.cls, { active: fieldIdx === idx, 'is-fault': isFaultStep && f.fault }]"
        @click="fieldIdx = idx"
      >
        <span class="pfp-field-meta">{{ f.layer }} · {{ f.len }}</span>
        <strong>{{ f.name }}</strong>
        <code>{{ isFaultStep && f.fault && f.faultVal ? f.faultVal : f.val }}</code>
      </button>
    </div>

    <div class="pfp-bottom">
      <div v-if="activeField" class="pfp-detail">
        <div class="pfp-detail-top">
          <strong>{{ activeField.layer }} · {{ activeField.name }}</strong>
          <code>HEX: {{ isFaultStep && activeField.fault && activeField.faultHex ? activeField.faultHex : activeField.hex }}</code>
        </div>
        <p>{{ isFaultStep && activeField.fault && activeField.faultDesc ? activeField.faultDesc : activeField.desc }}</p>
      </div>
      <div class="pfp-cli">
        <div class="pfp-cli-top">
          <div v-if="!isFaultStep" class="pfp-vrp-tabs">
            <button type="button" class="pfp-mini" :class="{ active: vrpMode === 'vrp5' }" @click="vrpMode = 'vrp5'">VRP 5</button>
            <button type="button" class="pfp-mini" :class="{ active: vrpMode === 'vrp8' }" @click="vrpMode = 'vrp8'">VRP 8</button>
          </div>
          <span v-else class="pfp-fault-tag">故障修复命令</span>
          <button type="button" class="pfp-mini copy" @click="copyCommands">{{ copied ? "已复制纯命令 ✓" : "复制纯命令" }}</button>
        </div>
        <pre><span v-for="(line, lIdx) in cliLines" :key="lIdx" :class="line.trim().startsWith('#') ? 'pfp-c' : 'pfp-l'">{{ line + "\n" }}</span></pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pfp-card {
  margin: 18px 0 22px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, #091326, #060d1b);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pfp-card.pfp-fault {
  border-color: rgba(251, 113, 133, 0.55);
}
.pfp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.pfp-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.pfp-level {
  font: 700 11px/1 monospace;
  padding: 4px 7px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.42);
  color: #7dd3fc;
}
.pfp-title {
  font-size: 15px;
}
.pfp-rfc {
  font: 11px monospace;
  color: #94a3b8;
}
.pfp-controls {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.pfp-btn {
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 27, 49, 0.72);
  color: #cbd5e1;
  font-size: 11.5px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
  text-decoration: none !important;
}
.pfp-btn.active {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(16, 185, 129, 0.58);
  color: #d1fae5;
}
.pfp-btn.danger.active {
  background: rgba(251, 113, 133, 0.2);
  border-color: rgba(251, 113, 133, 0.65);
  color: #ffe4e6;
}
.pfp-btn.warn {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.6);
  color: #fde68a;
}
.pfp-btn.link {
  color: #7dd3fc !important;
  border-color: rgba(56, 189, 248, 0.42);
}
.pfp-stage {
  border-radius: 12px;
  background: radial-gradient(ellipse at center, #0f2040, #050b17);
  border: 1px solid rgba(148, 163, 184, 0.16);
  overflow: hidden;
}
.pfp-svg {
  width: 100%;
  height: auto;
  display: block;
}
.pfp-status-text {
  font: 600 11.5px monospace;
}
.pfp-node {
  cursor: pointer;
}
.pfp-stages {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.pfp-stage-btn {
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(6, 13, 27, 0.8);
  color: #94a3b8;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 7px;
  cursor: pointer;
}
.pfp-stage-btn.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: #38bdf8;
  color: #e0f2fe;
}
.pfp-stage-btn.fault {
  background: rgba(251, 113, 133, 0.2);
  border-color: #fb7185;
  color: #ffe4e6;
}
.pfp-transform {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: rgba(4, 9, 20, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.16);
  font-size: 11.5px;
}
.pfp-label {
  display: block;
  font-size: 10px;
  color: #94a3b8;
  margin-bottom: 2px;
}
.pfp-transform code {
  background: transparent;
  padding: 0;
  color: #e2e8f0;
  font-size: 11px;
}
.pfp-op {
  padding: 4px 10px;
  border-radius: 999px;
  font: 700 11px monospace;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.4);
  white-space: nowrap;
}
.pfp-wire {
  font: 11px monospace;
  color: #e2e8f0;
  background: #040914;
  border-left: 3px solid #38bdf8;
  border-radius: 7px;
  padding: 6px 10px;
  overflow-x: auto;
  white-space: nowrap;
}
.pfp-fault .pfp-wire {
  border-left-color: #fb7185;
  color: #ffe4e6;
}
.pfp-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  gap: 6px;
}
.pfp-field {
  text-align: left;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-top-width: 3px;
  background: #060d1b;
  color: #f8fafc;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pfp-field.layer-l2 { border-top-color: #94a3b8; }
.pfp-field.layer-l3 { border-top-color: #38bdf8; }
.pfp-field.layer-l4 { border-top-color: #818cf8; }
.pfp-field.layer-mpls { border-top-color: #f59e0b; }
.pfp-field.layer-proto { border-top-color: #10b981; }
.pfp-field.is-fault { border-top-color: #fb7185; background: rgba(68, 16, 30, 0.55); }
.pfp-field.active { border-color: #38bdf8; background: rgba(24, 48, 86, 0.85); }
.pfp-field-meta { font: 9.5px monospace; color: #94a3b8; }
.pfp-field strong { font-size: 11.5px; }
.pfp-field code { background: transparent; padding: 0; font-size: 10.5px; color: #bae6fd; }
.pfp-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 8px;
}
.pfp-detail, .pfp-cli {
  padding: 9px 11px;
  border-radius: 9px;
  background: #040914;
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.pfp-detail-top, .pfp-cli-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 5px;
  font-size: 11.5px;
}
.pfp-detail-top code {
  background: transparent;
  padding: 0;
  color: #fcd34d;
  font-size: 10px;
}
.pfp-detail p {
  margin: 0 !important;
  font-size: 12px;
  line-height: 1.55;
  color: #cbd5e1;
}
.pfp-vrp-tabs {
  display: flex;
  gap: 4px;
}
.pfp-mini {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}
.pfp-mini.active {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #e0f2fe;
}
.pfp-mini.copy {
  border-color: rgba(16, 185, 129, 0.5);
  color: #a7f3d0;
}
.pfp-fault-tag {
  font: 700 11px monospace;
  color: #fda4af;
}
.pfp-cli pre {
  margin: 0;
  font: 11px/1.5 monospace;
  overflow-x: auto;
}
.pfp-c { color: #64748b; }
.pfp-l { color: #e2e8f0; }
@media (max-width: 720px) {
  .pfp-transform, .pfp-bottom {
    grid-template-columns: 1fr;
  }
}
</style>

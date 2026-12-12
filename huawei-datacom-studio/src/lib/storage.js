const KEY_MASTERED = "huawei_datacom_studio_mastered_v1";
const KEY_THEME = "huawei_datacom_studio_theme_v1";
const KEY_NOTES = "huawei_datacom_studio_notes_v1";
const KEY_COMMENTS = "huawei_datacom_studio_comments_v1";
const KEY_AUTO_REFRESH = "huawei_datacom_studio_auto_refresh_24h_v1";
const KEY_LAST_REFRESH = "huawei_datacom_studio_last_refresh_ts_v1";

export function loadMastered() {
  try {
    const raw = localStorage.getItem(KEY_MASTERED);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

export function saveMastered(set) {
  try {
    localStorage.setItem(KEY_MASTERED, JSON.stringify([...set]));
  } catch {
    // Ignore storage restriction
  }
}

export const THEME_CATALOG = [
  { id: "dark", label: "深色", desc: "深蓝实验室", tone: "dark", swatches: ["#070c17", "#101a2f", "#38bdf8"] },
  { id: "nord", label: "极光", desc: "北欧雾蓝", tone: "dark", swatches: ["#1e2430", "#293140", "#88c0d0"] },
  { id: "graphite", label: "暮砂", desc: "暖炭低蓝光", tone: "dark", swatches: ["#171614", "#25221e", "#e5a955"] },
  { id: "forest", label: "松夜", desc: "深林运维", tone: "dark", swatches: ["#0c1512", "#152620", "#3fd0a1"] },
  { id: "light", label: "浅色", desc: "清爽亮白", tone: "light", swatches: ["#f2f5fa", "#ffffff", "#0284c7"] },
  { id: "soft", label: "柔色", desc: "燕麦暖纸", tone: "light", swatches: ["#f2eee6", "#faf7f2", "#3b7a8c"] },
  { id: "sage", label: "竹韵", desc: "豆沙护眼绿", tone: "light", swatches: ["#e7efe9", "#f4f8f5", "#27735d"] },
  { id: "mist", label: "雾岚", desc: "清冷雾灰蓝", tone: "light", swatches: ["#e9edf4", "#f6f8fb", "#4c5fa8"] },
];

export const THEME_ORDER = THEME_CATALOG.map((item) => item.id);

export function normalizeTheme(theme) {
  return THEME_ORDER.includes(theme) ? theme : "dark";
}

export function getThemeMeta(theme) {
  const mode = normalizeTheme(theme);
  return THEME_CATALOG.find((item) => item.id === mode) || THEME_CATALOG[0];
}

export function loadTheme() {
  try {
    return normalizeTheme(localStorage.getItem(KEY_THEME));
  } catch {
    return "dark";
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(KEY_THEME, normalizeTheme(theme));
  } catch {
    // Ignore
  }
}

export function loadShowComments() {
  try {
    const v = localStorage.getItem(KEY_COMMENTS);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
}

export function saveShowComments(flag) {
  try {
    localStorage.setItem(KEY_COMMENTS, flag ? "1" : "0");
  } catch {
    // Ignore
  }
}

export function loadAutoRefresh24h() {
  try {
    const v = localStorage.getItem(KEY_AUTO_REFRESH);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
}

export function saveAutoRefresh24h(flag) {
  try {
    localStorage.setItem(KEY_AUTO_REFRESH, flag ? "1" : "0");
  } catch {
    // Ignore
  }
}

export function loadLastRefreshAt() {
  const now = Date.now();
  try {
    const raw = Number(localStorage.getItem(KEY_LAST_REFRESH));
    if (Number.isFinite(raw) && raw > 0 && raw <= now + 60_000) {
      return raw;
    }
    localStorage.setItem(KEY_LAST_REFRESH, String(now));
  } catch {
    // Ignore
  }
  return now;
}

export function saveLastRefreshAt(ts) {
  try {
    localStorage.setItem(KEY_LAST_REFRESH, String(Math.floor(ts)));
  } catch {
    // Ignore
  }
}

export function loadNotes() {
  try {
    const raw = localStorage.getItem(KEY_NOTES);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

export function saveNote(topicId, text) {
  const notes = loadNotes();
  const clean = String(text || "");
  if (clean.trim()) {
    notes[topicId] = clean;
  } else {
    delete notes[topicId];
  }
  try {
    localStorage.setItem(KEY_NOTES, JSON.stringify(notes));
  } catch {
    // Ignore
  }
  return notes;
}

export function exportProgressJson(masteredIds, notes, theme) {
  return JSON.stringify(
    {
      app: "huawei-datacom-studio",
      exportedAt: new Date().toISOString(),
      theme,
      mastered: [...masteredIds],
      notes,
    },
    null,
    2
  );
}

export function parseImportedProgress(rawText, validIds) {
  const obj = JSON.parse(rawText);
  if (!obj || typeof obj !== "object") throw new Error("无效的 JSON 结构");
  const mastered = new Set(
    (Array.isArray(obj.mastered) ? obj.mastered : []).filter((id) => validIds.has(id))
  );
  const notes = {};
  if (obj.notes && typeof obj.notes === "object" && !Array.isArray(obj.notes)) {
    for (const [k, v] of Object.entries(obj.notes)) {
      if (validIds.has(k) && typeof v === "string" && v.trim()) {
        notes[k] = v;
      }
    }
  }
  saveMastered(mastered);
  try {
    localStorage.setItem(KEY_NOTES, JSON.stringify(notes));
  } catch {
    // Ignore
  }
  return { mastered, notes };
}

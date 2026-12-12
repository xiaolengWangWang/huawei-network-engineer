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

export const THEME_ORDER = ["dark", "light", "soft"];

export function normalizeTheme(theme) {
  return theme === "light" || theme === "soft" ? theme : "dark";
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

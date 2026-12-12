import { getThemeMeta, THEME_CATALOG } from "./storage.js";

export function escHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let toastTimer = null;

export function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("已复制到剪贴板");
  } catch {
    showToast("当前环境不支持自动复制，请手动选中");
  }
  document.body.removeChild(ta);
}

export function copyText(text) {
  if (!text) return;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast("已复制到剪贴板"))
      .catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

export function makeRouteHref(ctx, route, query = "") {
  const clean = String(route || "index.html").replace(/^\/+/, "");
  const q = query ? (query.startsWith("?") ? query : `?${query}`) : "";
  if (ctx.mode === "mpa") {
    return `${ctx.basePath}${clean}${q}`;
  }
  return `#/${clean}${q}`;
}

export function rewriteDocLinks(container, ctx) {
  if (!container) return;
  container.querySelectorAll("a[data-route]").forEach((a) => {
    const route = a.dataset.route;
    if (route) a.setAttribute("href", makeRouteHref(ctx, route));
  });
}

const THEME_GROUPS = [
  { tone: "dark", title: "深色系" },
  { tone: "light", title: "浅色与护眼" },
];

function ensureThemePickerDom(btn) {
  let picker = document.getElementById("theme-picker");
  if (!picker && btn.parentElement) {
    picker = document.createElement("div");
    picker.id = "theme-picker";
    picker.className = "theme-picker";
    btn.parentElement.insertBefore(picker, btn);
    picker.appendChild(btn);
  }

  let swatch = btn.querySelector(".theme-trigger-swatch");
  if (!swatch) {
    btn.innerHTML =
      '<span class="theme-trigger-swatch" aria-hidden="true"></span>' +
      '<span id="theme-btn-label" class="theme-btn-label"></span>' +
      '<svg class="theme-btn-caret" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M2.6 4.5 6 7.8l3.4-3.3"/>' +
      "</svg>";
    swatch = btn.querySelector(".theme-trigger-swatch");
  }

  let menu = document.getElementById("theme-menu");
  if (!menu && picker) {
    menu = document.createElement("div");
    menu.id = "theme-menu";
    menu.className = "theme-menu hidden";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "选择界面主题");
    picker.appendChild(menu);
  }

  if (menu && !menu.dataset.rendered) {
    menu.innerHTML = THEME_GROUPS.map((group) => {
      const items = THEME_CATALOG.filter((item) => item.tone === group.tone);
      const cards = items
        .map(
          (item) =>
            `<button type="button" class="theme-option" role="menuitemradio" aria-checked="false" data-theme-choice="${escHtml(item.id)}">` +
            `<span class="theme-option-top">` +
            `<span class="theme-option-swatches" aria-hidden="true">` +
            `<span class="theme-swatch-dot" style="background:${item.swatches[0]}"></span>` +
            `<span class="theme-swatch-dot" style="background:${item.swatches[1]}"></span>` +
            `<span class="theme-swatch-dot is-accent" style="background:${item.swatches[2]}"></span>` +
            `</span>` +
            `<svg class="theme-option-check" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.4 8.4 6.5 11.4 12.6 5"/></svg>` +
            `</span>` +
            `<span class="theme-option-name">${escHtml(item.label)}</span>` +
            `<span class="theme-option-desc">${escHtml(item.desc)}</span>` +
            `</button>`
        )
        .join("");
      return (
        `<div class="theme-menu-group">` +
        `<div class="theme-menu-title">${escHtml(group.title)}</div>` +
        `<div class="theme-menu-grid">${cards}</div>` +
        `</div>`
      );
    }).join("");
    menu.dataset.rendered = "1";
  }

  return { swatch, menu };
}

export function isThemeMenuOpen() {
  const menu = document.getElementById("theme-menu");
  return Boolean(menu && !menu.classList.contains("hidden"));
}

export function setThemeMenuOpen(open, opts = {}) {
  const btn = document.getElementById("btn-theme");
  const menu = document.getElementById("theme-menu");
  if (!btn || !menu) return false;
  const wasOpen = !menu.classList.contains("hidden");
  const next = Boolean(open);
  menu.classList.toggle("hidden", !next);
  btn.setAttribute("aria-expanded", next ? "true" : "false");
  btn.classList.toggle("is-open", next);
  if (next && opts.focusActive) {
    const active =
      menu.querySelector('.theme-option[aria-checked="true"]') ||
      menu.querySelector(".theme-option");
    active?.focus();
  } else if (!next && wasOpen && opts.returnFocus) {
    btn.focus();
  }
  return wasOpen !== next;
}

export function applyThemeToDom(theme) {
  const meta = getThemeMeta(theme);
  document.documentElement.setAttribute("data-theme", meta.id);
  document.documentElement.setAttribute("data-theme-tone", meta.tone);

  const btn = document.getElementById("btn-theme");
  if (!btn) return;

  btn.classList.add("theme-toggle-btn");
  btn.setAttribute("aria-haspopup", "menu");
  btn.setAttribute("aria-controls", "theme-menu");
  if (!btn.hasAttribute("aria-expanded")) {
    btn.setAttribute("aria-expanded", "false");
  }
  const tip = `当前：${meta.label}主题（点击选择主题，Shift+点击快速切换）`;
  btn.setAttribute("title", tip);
  btn.setAttribute("aria-label", tip);
  btn.dataset.themeMode = meta.id;

  const { swatch, menu } = ensureThemePickerDom(btn);
  if (swatch) {
    swatch.style.setProperty("--swatch-bg", meta.swatches[0]);
    swatch.style.setProperty("--swatch-accent", meta.swatches[2]);
  }
  const labelEl = document.getElementById("theme-btn-label");
  if (labelEl) labelEl.textContent = meta.label;

  if (menu) {
    menu.querySelectorAll("[data-theme-choice]").forEach((opt) => {
      const selected = opt.dataset.themeChoice === meta.id;
      opt.classList.toggle("is-active", selected);
      opt.setAttribute("aria-checked", selected ? "true" : "false");
    });
  }
}

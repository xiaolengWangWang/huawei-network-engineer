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

const THEME_META = {
  dark: { label: "深色", nextLabel: "浅色" },
  light: { label: "浅色", nextLabel: "柔色" },
  soft: { label: "柔色", nextLabel: "深色" },
};

export function applyThemeToDom(theme) {
  const mode = theme === "light" || theme === "soft" ? theme : "dark";
  document.documentElement.setAttribute("data-theme", mode);
  const btn = document.getElementById("btn-theme");
  if (btn) {
    btn.classList.add("theme-toggle-btn");
    const meta = THEME_META[mode];
    const tip = `当前：${meta.label}主题（点击切换为${meta.nextLabel}）`;
    btn.setAttribute("title", tip);
    btn.setAttribute("aria-label", tip);
    btn.dataset.themeMode = mode;

    if (!document.getElementById("icon-soft")) {
      const tpl = document.createElement("template");
      tpl.innerHTML =
        '<svg id="icon-soft" class="hidden" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M16.4 4.2c-5.4.1-9.8 2.8-11.2 8.2-.4 1.4-.3 2.5-.1 3.2 1 .2 2.2.2 3.5-.1 5.1-1.3 7.7-5.6 7.8-11.3Z"/>' +
        '<path d="M5.1 15.6c2.1-2.5 4.7-4.9 7.8-6.8"/>' +
        "</svg>";
      const svg = tpl.content.firstElementChild;
      if (svg) btn.appendChild(svg);
    }

    let labelEl = document.getElementById("theme-btn-label");
    if (!labelEl) {
      labelEl = document.createElement("span");
      labelEl.id = "theme-btn-label";
      labelEl.className = "theme-btn-label";
      btn.appendChild(labelEl);
    }
    labelEl.textContent = meta.label;
  }

  const sun = document.getElementById("icon-sun");
  const moon = document.getElementById("icon-moon");
  const soft = document.getElementById("icon-soft");
  if (sun) sun.classList.toggle("hidden", mode !== "light");
  if (moon) moon.classList.toggle("hidden", mode !== "dark");
  if (soft) soft.classList.toggle("hidden", mode !== "soft");
}

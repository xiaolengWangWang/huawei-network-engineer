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

export function applyThemeToDom(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const sun = document.getElementById("icon-sun");
  const moon = document.getElementById("icon-moon");
  if (sun && moon) {
    sun.classList.toggle("hidden", theme === "light");
    moon.classList.toggle("hidden", theme === "dark");
  }
}

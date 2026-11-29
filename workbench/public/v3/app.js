/* Shared helpers for V3 design candidates. Preview-only: no network, no persistence. */
(function () {
  const params = new URLSearchParams(location.search);
  const state = params.get("state") || "normal";
  const theme = params.get("theme") === "dark" ? "dark" : "light";

  function applyTheme(root) {
    root.classList.add("mf3");
    root.dataset.theme = theme;
    root.dataset.state = state;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function el(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function toast(root, message) {
    let node = root.querySelector(".mf3-toast");
    if (!node) {
      node = el('<div class="mf3-toast" role="status" aria-live="polite"></div>');
      root.appendChild(node);
    }
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(node._timer);
    node._timer = setTimeout(() => node.classList.remove("show"), 2200);
  }

  function dialog(root, opts) {
    const existing = root.querySelector("dialog.mf3-dialog");
    if (existing) existing.remove();
    const node = el(`
      <dialog class="mf3-dialog" aria-labelledby="dlg-title">
        <div class="mf3-dialog-head">
          <h2 class="mf3-h2" id="dlg-title">${esc(opts.title)}</h2>
          ${opts.meta ? `<p class="mf3-meta">${esc(opts.meta)}</p>` : ""}
        </div>
        <div class="mf3-dialog-body">${opts.body || ""}</div>
        <div class="mf3-dialog-actions">
          <button class="mf3-btn mf3-btn-quiet" data-dialog-cancel>${esc(opts.cancelLabel || "取消")}</button>
          <button class="mf3-btn ${opts.danger ? "mf3-btn-danger" : "mf3-btn-primary"}" data-dialog-confirm>${esc(opts.confirmLabel || "确认")}</button>
        </div>
      </dialog>`);
    root.appendChild(node);
    const close = () => node.close();
    node.querySelector("[data-dialog-cancel]").addEventListener("click", close);
    node.querySelector("[data-dialog-confirm]").addEventListener("click", () => {
      const input = node.querySelector("[data-confirm-input]");
      if (input && input.value.trim() !== (opts.expected || "")) {
        input.setAttribute("aria-invalid", "true");
        const hint = node.querySelector("[data-confirm-hint]");
        if (hint) hint.textContent = "短语不匹配，请按原样输入。";
        input.focus();
        return;
      }
      close();
      if (opts.onConfirm) opts.onConfirm(node);
    });
    node.addEventListener("click", (event) => {
      if (event.target === node) close();
    });
    node.showModal();
    const focusTarget = node.querySelector("[data-confirm-input]") || node.querySelector("[data-dialog-confirm]");
    focusTarget.focus();
    return node;
  }

  function provider(name) {
    return name === "ChatGPT" ? "ChatGPT" : name === "Gemini" ? "Gemini" : name;
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => {});
    }
    return Promise.resolve();
  }

  window.V3 = { params, state, theme, applyTheme, esc, el, toast, dialog, provider, copy };
})();

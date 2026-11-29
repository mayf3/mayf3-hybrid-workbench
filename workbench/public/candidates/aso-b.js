(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.ASO.scenario(V3.state);
  const { esc, toast, dialog } = V3;
  const shell = document.getElementById("app");
  const listGroups = document.getElementById("listGroups");
  const listSummary = document.getElementById("listSummary");
  const reading = document.getElementById("reading");
  const readingInner = document.getElementById("readingInner");
  const readingEmpty = document.getElementById("readingEmpty");
  let decisions = data.decisions.slice();
  let selected = null;
  let filter = "all";
  let query = "";

  const priority = { failed: 0, needs_decision: 1, needs_association: 2, unknown: 3 };
  const groupsDef = [
    { key: "risk", label: "失败与高风险", test: (d) => d.state === "failed" },
    { key: "decide", label: "需要你决定", test: (d) => d.state === "needs_decision" },
    { key: "assoc", label: "关联待确认", test: (d) => d.state === "needs_association" },
    { key: "wait", label: "等待与未知", test: (d) => d.state === "unknown" }
  ];

  if (data.banner) {
    document.getElementById("bannerSlot").appendChild(
      V3.el(`<div class="mf3-callout danger" role="alert" style="margin:0"><strong>${esc(data.banner.title)}</strong><p>${esc(data.banner.body)}</p></div>`)
    );
  }

  const bridgeLabel = document.querySelector("[data-bridge-label]");
  const bridgeDot = document.querySelector("[data-bridge-dot]");
  if (bridgeLabel) bridgeLabel.textContent = `Bridge ${data.summary.bridge}`;
  if (bridgeDot) bridgeDot.className = `mf3-dot ${data.summary.bridgeTone || "unknown"}`;

  const pauseBtn = document.getElementById("pauseBtn");
  if (data.summary.paused) pauseBtn.setAttribute("aria-pressed", "true");
  pauseBtn.addEventListener("click", () => {
    const next = pauseBtn.getAttribute("aria-pressed") !== "true";
    pauseBtn.setAttribute("aria-pressed", String(next));
    pauseBtn.textContent = next ? "▶" : "Ⅱ";
    pauseBtn.setAttribute("aria-label", next ? "恢复调度" : "暂停调度");
    toast(root, next ? "调度已暂停" : "调度已恢复");
  });

  document.getElementById("themeBtn").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("theme", V3.theme === "dark" ? "light" : "dark");
    location.href = url.toString();
  });

  document.querySelectorAll(".inbox-views button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".inbox-views button").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      const view = b.dataset.view;
      if (view === "audit") {
        listGroups.innerHTML = data.audit
          .map((a) => `<div class="inbox-item" style="cursor:default"><div class="inbox-item-top"><span class="inbox-item-title" style="font-family:var(--mf-font-mono);font-size:11px">${esc(a.event)}</span><span class="inbox-item-status">${esc(a.time)}</span></div><div class="inbox-item-meta">${esc(a.detail)}</div></div>`)
          .join("");
        listSummary.innerHTML = `<strong>${data.audit.length}</strong> 条近期审计事件`;
        readingEmpty.hidden = false;
        readingInner.hidden = true;
        return;
      }
      if (view === "associations") {
        filter = "needs";
        decisions = decisions.slice().sort((a, b) => (a.state === "needs_association" ? -1 : 1) - (b.state === "needs_association" ? -1 : 1));
      }
      render();
    })
  );

  document.querySelectorAll(".mf3-seg button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".mf3-seg button").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      filter = b.dataset.filter;
      render();
    })
  );

  document.getElementById("search").addEventListener("input", (e) => {
    query = e.target.value.trim().toLowerCase();
    render();
  });

  function matches(d) {
    if (filter === "needs" && !["failed", "needs_decision", "needs_association"].includes(d.state)) return false;
    if (filter === "waiting" && d.state !== "unknown") return false;
    if (!query) return true;
    return [d.title, d.source.label, d.remote.label, d.stateLabel].join(" ").toLowerCase().includes(query);
  }

  function render() {
    const visible = decisions.filter(matches).sort((a, b) => (priority[a.state] ?? 9) - (priority[b.state] ?? 9));
    const needs = decisions.filter((d) => ["failed", "needs_decision", "needs_association"].includes(d.state)).length;

    if (data.state === "zero" || decisions.length === 0) {
      shell.classList.add("is-zero");
      const zeroReading = document.getElementById("readingEmpty");
      zeroReading.hidden = false;
      readingInner.hidden = true;
      zeroReading.innerHTML = `<p class="mf3-h2">今天没有需要你处理的事</p><p class="mf3-meta">最近一次回传：${esc(data.lastDelivered || "H-1031 · 播客封面方向审查 · 今天 14:20")}。收件箱保留为左栏，详情面不切走空间。</p><div class="mf3-row-flex" style="margin-top:10px"><button class="mf3-btn mf3-btn-secondary mf3-btn-sm">查看最近完成</button><button class="mf3-btn mf3-btn-quiet mf3-btn-sm">新建交接</button></div>`;
      listSummary.innerHTML = `<strong>0</strong> 条待处理 · 最近回传 14:20`;
      listGroups.innerHTML = `
        <div class="zero-block">
          <div class="mf3-label">收件箱</div>
          <div class="zt">今天没有需要你处理的事</div>
          <p class="mf3-meta" style="margin:0">最近一次回传：${esc(data.lastDelivered || "H-1031 · 播客封面方向审查 · 今天 14:20")}</p>
          <div class="mf3-row-flex" style="margin-top:12px">
            <button class="mf3-btn mf3-btn-secondary mf3-btn-sm">查看最近完成</button>
            <button class="mf3-btn mf3-btn-quiet mf3-btn-sm">新建交接</button>
          </div>
          <div class="zero-recent">
            ${[["播客封面方向审查", "已回传", "今天 14:20"], ["微信视频号登录检查", "已完成", "今天 13:02"], ["本地会话配对", "已确认", "今天 11:48"], ["发布脚本审查", "已回传", "昨天 18:22"]]
              .map(([t, s, w]) => `<div class="row"><span class="mf3-dot success"></span><span>${t} · ${s}</span><span class="t">${w}</span></div>`)
              .join("")}
          </div>
        </div>`;
      return;
    }

    shell.classList.remove("is-zero");
    listSummary.innerHTML = `<strong>${needs}</strong> 条需要你 · <strong>${decisions.length}</strong> 条全部 · ${esc(data.summary.bridge === "已连接" ? "Bridge 已连接" : "Bridge " + data.summary.bridge)}`;

    let html = "";
    for (const g of groupsDef) {
      const rows = visible.filter(g.test);
      if (!rows.length) continue;
      html += `<div class="group-label"><span>${g.label}</span><span class="n">${rows.length}</span></div>`;
      for (const d of rows) {
        html += `
          <button class="inbox-item${selected === d.id ? " is-selected" : ""}" data-id="${esc(d.id)}">
            <span class="inbox-item-top">
              <span class="mf3-dot ${esc(d.tone)}"></span>
              <span class="inbox-item-title">${esc(d.title)}</span>
              <span class="inbox-item-status tone-${esc(d.tone)}">${esc(d.stateLabel)}</span>
            </span>
            <span class="inbox-item-meta">
              <span class="txt">${esc(d.source.label)}</span>
              <span aria-hidden="true">→</span>
              <span class="txt">${esc(d.remote.label)}</span>
              <span>· ${esc(d.age)}</span>
            </span>
          </button>`;
      }
    }
    listGroups.innerHTML = html || `<div class="mf3-empty" style="padding:24px 16px"><strong>没有符合筛选的事项。</strong></div>`;
    listGroups.querySelectorAll(".inbox-item").forEach((el) =>
      el.addEventListener("click", () => openItem(el.dataset.id, true))
    );

    if (!selected && visible.length) openItem(visible[0].id, false);
  }

  function openItem(id, userAction) {
    const d = decisions.find((x) => x.id === id);
    if (!d) return;
    selected = id;
    readingEmpty.hidden = true;
    readingInner.hidden = false;
    document.getElementById("readingKicker").textContent = `${d.stateLabel} · ${d.id}`;
    document.getElementById("readingTitle").textContent = d.title;
    document.getElementById("readingMeta").innerHTML = `<span class="mf3-tag ${esc(d.tone)}">${esc(d.stateLabel)}</span><span>${esc(d.source.label)} → ${esc(d.remote.label)}</span>${data.state === "blocked" || data.state === "error" ? "<span>· 现在 16:30 · 快照 15:58</span>" : ""}`;
    document.getElementById("readingWhy").textContent = d.why;
    document.getElementById("readingEvidence").innerHTML = d.evidence.map((e) => `<li>${esc(e)}</li>`).join("");
    document.getElementById("readingConsequence").textContent = d.consequence;
    document.getElementById("readingTimeline").innerHTML = d.timeline.map((t) => `<li><span class="t">${esc(t.time)}</span><span>${esc(t.text)}</span></li>`).join("");
    document.getElementById("readingPayload").textContent = d.payload;
    document.getElementById("readingSource").textContent = d.source.label;
    document.getElementById("readingSourceDetail").textContent = d.source.detail;
    document.getElementById("readingRemote").textContent = d.remote.label;
    document.getElementById("readingRemoteDetail").textContent = d.remote.detail;
    document.getElementById("readingOwner").textContent = d.owner;
    document.getElementById("readingAge").textContent = d.age;
    document.getElementById("readingRisk").textContent = d.risk;
    document.getElementById("readingId").textContent = d.id;
    const frozen = data.state === "blocked" || data.state === "error";
    const remoteDependent = d.state === "unknown" || /核对|回传/.test(d.primary);
    const disabled = frozen && remoteDependent;
    document.getElementById("readingActions").innerHTML = `
      <button class="mf3-btn mf3-btn-primary" data-primary ${disabled ? "disabled" : ""}>${esc(d.primary)}</button>
      ${d.secondary.map((s) => `<button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-secondary="${esc(s)}">${esc(s)}</button>`).join("")}
      ${disabled ? '<span class="action-hint" style="margin-left:0">Bridge 断开：快照 15:58，恢复后才能核对</span>' : ""}
    `;
    document.getElementById("readingActions").querySelector("[data-primary]").addEventListener("click", () => primary(d));
    document.getElementById("readingActions").querySelectorAll("[data-secondary]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.secondary.includes("不相关")) resolve(d, "已标记为不相关");
        else toast(root, "预览模式：未执行外部动作");
      })
    );
    if (window.innerWidth < 900) shell.classList.add("is-reading");
    render();
  }

  function primary(d) {
    dialog(root, {
      title: d.primary + "？",
      meta: `${d.id} · ${d.source.label} → ${d.remote.label}`,
      body: `<p class="mf3-body">${esc(d.consequence)}</p>`,
      confirmLabel: d.primary,
      onConfirm: () => resolve(d, d.primary + " · 已完成（预览）")
    });
  }

  function resolve(d, message) {
    decisions = decisions.filter((x) => x.id !== d.id);
    selected = null;
    shell.classList.remove("is-reading");
    readingInner.hidden = true;
    readingEmpty.hidden = false;
    render();
    toast(root, message);
  }

  document.getElementById("readingBack").addEventListener("click", () => {
    shell.classList.remove("is-reading");
  });

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    const visible = decisions.filter(matches).sort((a, b) => (priority[a.state] ?? 9) - (priority[b.state] ?? 9));
    if (!visible.length) return;
    const idx = visible.findIndex((d) => d.id === selected);
    if (e.key === "j" || e.key === "ArrowDown") {
      e.preventDefault();
      openItem(visible[Math.min(idx + 1, visible.length - 1)].id, true);
    } else if (e.key === "k" || e.key === "ArrowUp") {
      e.preventDefault();
      openItem(visible[Math.max(idx - 1, 0)].id, true);
    } else if (e.key === "Enter" || e.key === "a") {
      e.preventDefault();
      const d = decisions.find((x) => x.id === selected);
      if (d) primary(d);
    } else if (e.key === "Escape") {
      shell.classList.remove("is-reading");
      const dlg = root.querySelector("dialog.mf3-dialog");
      if (dlg) dlg.close();
    }
  });

  render();
  if (data.state !== "zero" && window.innerWidth >= 900) shell.classList.remove("is-reading");
})();

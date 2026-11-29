(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.ASO.scenario(V3.state);
  const { esc, el, toast, dialog } = V3;

  const needsList = document.getElementById("needsList");
  const progressList = document.getElementById("progressList");
  const doneList = document.getElementById("doneList");
  const auditList = document.getElementById("auditList");
  const stateBand = document.getElementById("stateBand");
  const inspector = document.getElementById("inspector");
  const inspectorContent = document.getElementById("inspectorContent");
  const inspectorEmpty = document.getElementById("inspectorEmpty");
  const inspectorTitle = document.getElementById("inspectorTitle");
  const inspectorMeta = document.getElementById("inspectorMeta");
  const inspectorTags = document.getElementById("inspectorTags");
  const inspectorWhy = document.getElementById("inspectorWhy");
  const sourceLabel = document.getElementById("sourceLabel");
  const sourceDetail = document.getElementById("sourceDetail");
  const remoteLabel = document.getElementById("remoteLabel");
  const remoteDetail = document.getElementById("remoteDetail");
  const evidenceList = document.getElementById("evidenceList");
  const consequence = document.getElementById("consequence");
  const timelineList = document.getElementById("timelineList");
  const payloadPreview = document.getElementById("payloadPreview");
  const inspectorActions = document.getElementById("inspectorActions");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const needsSection = document.getElementById("needsTitle").closest("section");
  const progressSection = document.getElementById("progressTitle").closest("section");
  const auditSection = document.getElementById("auditSection");

  let selectedId = null;
  let currentFilter = "needs";
  let decisions = data.decisions.slice();
  let initialSelect = true;

  const leadByState = {
    normal: "先处理需要你判断的事；其余由 Agent 继续。",
    zero: "今天没有需要你处理的事。",
    busy: "8 项待判断，其中 2 项高风险。建议从 Bilibili 登录失败开始。",
    blocked: "两项高风险阻塞需要你处理。Bridge 断开期间不要重复提交。",
    error: "远端状态暂时不可读。页面保留最后一次成功快照，请勿重复提交。"
  };

  document.getElementById("pageLead").textContent = data.lead || leadByState[data.state] || leadByState.normal;
  document.getElementById("pageDate").textContent = "2026-11-29 · 16:30";

  // Bridge state reflects the scenario, not a static label.
  const bridgeLabel = document.querySelector("[data-bridge-label]");
  const bridgeDot = document.querySelector("[data-bridge-dot]");
  if (bridgeLabel) bridgeLabel.textContent = `Chrome Bridge ${data.summary.bridge}`;
  if (bridgeDot) bridgeDot.className = `mf3-dot ${data.summary.bridgeTone || "unknown"}`;

  // Zero state collapses the inspector: nothing to inspect, so the work surface gets the space.
  if (data.state === "zero") {
    document.getElementById("app").classList.add("no-inspector");
    document.getElementById("needsTitle").textContent = "今天";
  }

  // Banner
  if (data.banner) {
    document.getElementById("bannerSlot").appendChild(
      el(`<div class="mf3-callout danger" role="alert">
        <strong>${esc(data.banner.title)}</strong>
        <p>${esc(data.banner.body)}</p>
      </div>`)
    );
    if (data.state === "blocked") {
      document.getElementById("bannerSlot").appendChild(
        el(`<p class="blocked-scope">列表聚焦 2 项高风险（Bilibili 扫码失败、Pilot 回读未知）。H-1042 登录页回传、H-1041 关联候选暂挂；语义 Token 整理、发布脚本修复继续在后台运行。恢复 Bridge 后全部回到列表。</p>`)
      );
    }
  }

  function counts() {
    const needs = decisions.filter((d) => ["needs_decision", "needs_association", "failed", "unknown"].includes(d.state)).length;
    const assoc = (data.matches || []).filter((m) => m.state === "proposed" || m.state === "ambiguous").length;
    const progress = data.state === "zero" ? 0 : data.state === "blocked" ? 1 : data.state === "busy" ? 12 : 3;
    return { needs, assoc, progress };
  }

  function renderBand() {
    const c = counts();
    const items = [];
    if (c.needs > 0) items.push(`<strong>${c.needs}</strong> 项需要你`);
    else items.push(`<strong>0</strong> 项需要你`);
    items.push(`<strong>${c.progress}</strong> 项进行中`);
    const matchList = data.matches || [];
    const confirmed = matchList.filter((m) => m.state === "confirmed").length;
    const proposed = matchList.filter((m) => m.state === "proposed" || m.state === "ambiguous").length;
    if (matchList.length) items.push(`关联 <strong>${confirmed}</strong> 已确认 · <strong>${proposed}</strong> 待确认`);
    if (data.state === "busy") items.push(`<strong>2</strong> 项高风险`);
    if (!data.banner) items.push(`<span class="mf3-dot ${data.summary.bridgeTone}" style="display:inline-block;margin-right:6px"></span>Chrome Bridge ${data.summary.bridge}`);
    if (data.state === "error") items.push(`快照 16:04`);
    items.push(`最近回传 ${data.state === "zero" ? "14:20" : "16:04"}`);
    items.push(`本周额度 ${data.summary.tokens}`);
    if (data.summary.paused) items.push(`调度已暂停`);
    stateBand.innerHTML = items
      .map((t, i) => (i === 0 ? `<span>${t}</span>` : `<span class="sep">·</span><span>${t}</span>`))
      .join("");
    document.querySelectorAll('[data-count="needs"]').forEach((n) => (n.textContent = String(c.needs)));
    document.querySelectorAll('[data-count="assoc"]').forEach((n) => (n.textContent = String(c.assoc)));
    document.querySelectorAll('[data-count="progress"]').forEach((n) => (n.textContent = String(c.progress)));
    document.querySelectorAll('[data-count="today"]').forEach((n) => (n.textContent = String(c.needs)));
  }

  function visibleDecisions() {
    if (currentFilter === "active") return decisions.filter((d) => ["in_progress", "waiting"].includes(d.state));
    if (currentFilter === "done") return [];
    return decisions.filter((d) => ["needs_decision", "needs_association", "failed", "unknown"].includes(d.state));
  }

  function renderNeeds() {
    const list = visibleDecisions();
    if (data.state === "zero" || (decisions.length === 0 && currentFilter === "needs")) {
      needsList.innerHTML = `
        <div class="zero-line">
          <p class="zero-title">今天没有需要你处理的事</p>
          <p class="mf3-meta">最近一次回传：${esc(data.lastDelivered || "H-1031 · 播客封面方向审查 · 今天 14:20")}</p>
          <div class="mf3-row-flex" style="margin-top:10px">
            <button class="mf3-btn mf3-btn-secondary mf3-btn-sm">查看最近完成</button>
            <button class="mf3-btn mf3-btn-primary mf3-btn-sm">新建交接</button>
          </div>
        </div>`;
      return;
    }
    if (list.length === 0) {
      needsList.innerHTML = `<div class="mf3-empty"><strong>没有符合筛选的事项。</strong><span>切换到“需要你处理”查看全部。</span></div>`;
      return;
    }
    needsList.innerHTML = list
      .map(
        (d) => `
      <button class="mf3-row${d.id === selectedId ? " is-selected" : ""}" data-id="${esc(d.id)}" data-tone="${esc(d.tone)}" data-state="${esc(d.state)}">
        <span class="row-mark" aria-hidden="true"></span>
        <span class="mf3-row-main">
          <span class="mf3-row-title">${esc(d.title)}</span>
          <span class="row-subline">
            <span class="src">${esc(d.source.label)}</span>
            <span class="arrow" aria-hidden="true">→</span>
            <span class="dst">${esc(d.remote.label)}</span>
            ${d.confidence ? `<span class="dot"></span><span class="confidence">匹配 ${Math.round(d.confidence * 100)}%</span>` : ""}
          </span>
        </span>
        <span class="row-aside">
          <span class="mf3-tag ${esc(d.tone)}">${esc(d.stateLabel)}</span>
          <span class="age">${esc(d.age)} · ${esc(d.owner)}</span>
        </span>
      </button>`
      )
      .join("");
    needsList.querySelectorAll(".mf3-row").forEach((row) => {
      row.addEventListener("click", () => select(row.dataset.id));
    });
  }

  function renderProgress() {
    const items =
      data.state === "zero"
        ? []
        : [
            { title: "视觉回归检查", who: "Agent A", pct: 72, eta: "约 8 分钟" },
            { title: "语义 Token 整理", who: "Agent B", pct: 45, eta: "约 20 分钟" },
            { title: "发布脚本修复", who: "Codex", pct: 88, eta: "约 3 分钟" },
            { title: "Pilot 交付回读", who: "ZCode", pct: 60, eta: "等待远端" }
          ].slice(0, data.state === "blocked" ? 1 : 4);
    progressList.innerHTML = items
      .map(
        (p) => `
      <div class="progress-item">
        <div class="progress-title">${p.title}<span>${p.who}</span></div>
        <div class="progress-track" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></div>
        <div class="progress-time">${p.pct}% · ${p.eta}</div>
      </div>`
      )
      .join("");
    progressSection.hidden = items.length === 0;
  }

  function renderDone() {
    const items = [
      ["H-1031", "播客封面方向审查", "已回传", "今天 14:20"],
      ["H-1028", "微信视频号登录检查", "已完成", "今天 13:02"],
      ["H-1024", "本地会话配对", "已确认", "今天 11:48"],
      ["H-1019", "发布脚本审查", "已回传", "昨天 18:22"]
    ];
    doneList.innerHTML = items
      .map(
        ([id, title, state, when]) => `
      <div class="done-item">
        <span class="done-check" aria-hidden="true">✓</span>
        <span>${esc(title)}</span>
        <span class="mf3-meta" style="font-size:11px">${esc(id)} · ${esc(state)}</span>
        <span class="when">${esc(when)}</span>
      </div>`
      )
      .join("");
  }

  function renderAudit() {
    auditList.innerHTML = data.audit
      .map(
        (a) => `<div class="audit-row"><span class="t">${esc(a.time)}</span><span class="e">${esc(a.event)}</span><span class="d">${esc(a.detail)}</span></div>`
      )
      .join("");
  }

  function select(id) {
    selectedId = id;
    const d = decisions.find((x) => x.id === id);
    if (!d) return;
    inspectorEmpty.hidden = true;
    inspectorContent.hidden = false;
    inspectorTags.innerHTML = `<span class="mf3-tag ${esc(d.tone)}">${esc(d.stateLabel)}</span><span class="mf3-tag mf3-tag-plain">风险 ${esc(d.risk)}</span>${d.confidence ? `<span class="mf3-tag mf3-tag-plain">置信 ${Math.round(d.confidence * 100)}%</span>` : ""}`;
    inspectorTitle.textContent = d.title;
    inspectorMeta.textContent = `${d.id} · ${d.owner} · 已等待 ${d.age}`;
    inspectorWhy.textContent = d.why;
    sourceLabel.textContent = d.source.label;
    sourceDetail.textContent = d.source.detail;
    remoteLabel.textContent = d.remote.label;
    remoteDetail.textContent = d.remote.detail;
    evidenceList.innerHTML = d.evidence.map((e) => `<li>${esc(e)}</li>`).join("");
    consequence.textContent = d.consequence;
    timelineList.innerHTML = d.timeline.map((t) => `<li><span class="t">${esc(t.time)}</span><span>${esc(t.text)}</span></li>`).join("");
    payloadPreview.textContent = d.payload;
    const frozen = data.state === "blocked" || data.state === "error";
    const remoteDependent = d.state === "unknown" || /核对|回传/.test(d.primary);
    const disabled = frozen && remoteDependent;
    const reason = disabled
      ? "Chrome Bridge 断开：恢复后才能核对远端或回传；本地记录未丢失。"
      : frozen && d.state === "failed"
      ? "独立扫码窗口，不受 Bridge 断开影响。"
      : "";
    inspectorActions.innerHTML = `
      <button class="mf3-btn mf3-btn-primary" data-primary ${disabled ? "disabled" : ""}>${esc(d.primary)}</button>
      ${d.secondary.map((s, i) => `<button class="mf3-btn mf3-btn-${i === 0 ? "secondary" : "quiet"} mf3-btn-sm" data-secondary="${esc(s)}">${esc(s)}</button>`).join("")}
      ${reason ? `<p class="action-reason">${esc(reason)}</p>` : ""}
    `;
    inspectorActions.querySelector("[data-primary]").addEventListener("click", () => primaryAction(d));
    inspectorActions.querySelectorAll("[data-secondary]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.secondary.includes("打开远端")) {
          toast(root, "预览模式：不会打开外部对话");
        } else if (b.dataset.secondary.includes("不相关")) {
          resolve(d, "已标记为不相关，候选已移除");
        } else if (b.dataset.secondary.includes("标记未发送")) {
          resolve(d, "已标记未发送；可重新提交（预览不执行）");
        } else if (b.dataset.secondary.includes("跳过")) {
          resolve(d, "已跳过该平台，其他平台不受影响");
        } else {
          toast(root, "已移至稍后处理（预览）");
        }
      })
    );
    if (!initialSelect && window.innerWidth < 1200) {
      inspector.classList.add("is-open");
      drawerBackdrop.hidden = false;
    }
    initialSelect = false;
    renderNeeds();
  }

  function primaryAction(d) {
    const copy = {
      deliver: { title: "确认回传审查结论？", meta: `${d.id} · ${d.remote.label}`, body: `<p class="mf3-body">回传后结论会写入本地会话 <span class="mf3-mono">${esc(d.source.id)}</span>，并生成交付记录。此操作不会触发远端执行。</p>`, confirm: "确认回传" },
      bind: { title: "确认这段关联？", meta: `匹配置信度 ${Math.round((d.confidence || 0) * 100)}%`, body: `<p class="mf3-body">确认后只建立关联；发送任务仍需单独授权。</p>`, confirm: "确认关联" },
      relogin: { title: "重新扫码登录 Bilibili？", meta: "将打开独立浏览器窗口", body: `<p class="mf3-body">扫码由你本人完成；预览模式不会真正打开浏览器。已有发布包与审批记录不受影响。</p>`, confirm: "打开扫码窗口" },
      reconcile: { title: "核对远端状态？", meta: "只读检查，不会重复投递", body: `<p class="mf3-body">系统会重新读取远端页面。若确认未发送，可再选择“标记未发送”。</p>`, confirm: "开始核对" }
    }[d.actions[0].id] || { title: d.primary, body: "", confirm: d.primary };
    dialog(root, {
      title: copy.title,
      meta: copy.meta,
      body: copy.body,
      confirmLabel: copy.confirm,
      onConfirm: () => resolve(d, copy.confirm + " · 已完成（预览）")
    });
  }

  function resolve(d, message) {
    decisions = decisions.filter((x) => x.id !== d.id);
    selectedId = null;
    inspectorContent.hidden = true;
    inspectorEmpty.hidden = false;
    inspector.classList.remove("is-open");
    drawerBackdrop.hidden = true;
    renderAll();
    toast(root, message);
  }

  function renderAll() {
    renderBand();
    renderNeeds();
    renderProgress();
    renderDone();
    renderAudit();
  }

  // Nav and filters
  document.querySelectorAll(".rail-item").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".rail-item").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      const view = b.dataset.view;
      auditSection.hidden = view !== "audit";
      needsSection.hidden = view === "audit";
      progressSection.hidden = view === "audit" || data.state === "zero";
      document.getElementById("pageTitle").textContent = view === "audit" ? "审计" : view === "association" ? "关联" : "今天";
      if (view === "association") {
        currentFilter = "needs";
        decisions = decisions.filter((d) => d.state === "needs_association").concat(decisions.filter((d) => d.state !== "needs_association"));
      }
      renderAll();
    })
  );

  document.querySelectorAll(".rail-filter").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".rail-filter").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      currentFilter = b.dataset.filter;
      auditSection.hidden = true;
      needsSection.hidden = false;
      document.getElementById("needsTitle").textContent =
        currentFilter === "active" ? "进行中" : currentFilter === "done" ? "最近完成" : "需要你处理";
      renderAll();
    })
  );

  // Inspector close
  function closeInspector() {
    inspector.classList.remove("is-open");
    drawerBackdrop.hidden = true;
  }
  document.getElementById("inspectorClose").addEventListener("click", closeInspector);
  drawerBackdrop.addEventListener("click", closeInspector);

  // Pause
  const pauseBtn = document.getElementById("pauseBtn");
  if (data.summary.paused) pauseBtn.setAttribute("aria-pressed", "true");
  pauseBtn.addEventListener("click", () => {
    const next = pauseBtn.getAttribute("aria-pressed") !== "true";
    pauseBtn.setAttribute("aria-pressed", String(next));
    pauseBtn.querySelector("[data-pause-label]").textContent = next ? "恢复调度" : "暂停调度";
    toast(root, next ? "调度已暂停：不会发送新任务" : "调度已恢复");
  });

  // Theme
  document.getElementById("themeBtn").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("theme", V3.theme === "dark" ? "light" : "dark");
    location.href = url.toString();
  });

  document.getElementById("newHandoff").addEventListener("click", () => {
    dialog(root, {
      title: "新建交接",
      meta: "预览模式：不会真正创建",
      body: `<div class="mf3-field"><label for="nh-session">源会话</label><select class="mf3-select" id="nh-session">${window.ASO.sessions.map((s) => `<option>${esc(s.title)}</option>`).join("")}</select></div>
        <div class="mf3-field"><label for="nh-goal">审查要求</label><textarea class="mf3-textarea" id="nh-goal" placeholder="例如：检查错误处理与边界条件"></textarea></div>`,
      confirmLabel: "创建交接",
      onConfirm: () => toast(root, "已创建交接草稿（预览）")
    });
  });

  document.getElementById("copyPayload").addEventListener("click", () => {
    V3.copy(payloadPreview.textContent || "");
    toast(root, "任务包已复制");
  });

  renderAll();
  // First render: select nothing, but open first item if normal so the inspector is meaningful.
  if (data.state !== "zero" && decisions.length) {
    select(decisions[0].id);
  }
})();

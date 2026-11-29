(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.CDW.scenario(V3.state);
  const { esc, toast, dialog } = V3;
  const shell = document.getElementById("app");
  let episodes = data.episodes.slice();
  let current = data.current;
  let selected = null; // {platform, stage}
  let currentStage = "QA";

  if (data.state === "zero" || !episodes.length) {
    shell.classList.add("is-zero");
    document.getElementById("pipelineView").hidden = true;
    document.getElementById("zeroView").hidden = false;
    document.getElementById("zeroView").innerHTML = `
      <div class="build-form">
        <div class="mf3-label">流水线为空</div>
        <h1>先建一个发布包</h1>
        <p>流水线从内容包开始。建包后依次经过 QA、审批、排队、发布与回读；没有回读证据不会显示已发布。</p>
        <div class="form-row">
          <div class="mf3-field"><label for="ep-no">期数</label><input class="mf3-input" id="ep-no" type="number" placeholder="59"></div>
          <div class="mf3-field"><label for="ep-video">视频（可选）</label><input class="mf3-input" id="ep-video" placeholder="留空自动发现 1080p"></div>
        </div>
        <div class="mf3-field"><label for="ep-author">内容授权人（可选）</label><input class="mf3-input" id="ep-author" placeholder="审批人姓名"><span class="hint">审批时会单独记录审批人。</span></div>
        <div class="form-actions"><button class="mf3-btn mf3-btn-primary" id="buildBtn">建发布包</button><span class="mf3-micro">预览数据，不会写入真实发布目录。</span></div>
      </div>`;
    document.getElementById("buildBtn").addEventListener("click", () => {
      const v = document.getElementById("ep-no").value.trim();
      if (!v) { document.getElementById("ep-no").setAttribute("aria-invalid", "true"); return; }
      toast(root, `预览：EP${v} 草稿已生成`);
    });
  }

  if (data.banner) {
    document.getElementById("bannerSlot").appendChild(
      V3.el(`<div class="mf3-callout ${data.banner.tone === "danger" ? "danger" : "info"}" role="alert" style="margin:0"><strong>${esc(data.banner.title)}</strong><p>${esc(data.banner.body)}</p></div>`)
    );
  }

  document.getElementById("themeBtn").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("theme", V3.theme === "dark" ? "light" : "dark");
    location.href = url.toString();
  });
  document.getElementById("refreshBtn").addEventListener("click", () => toast(root, "已刷新（预览快照 10:04）"));
  document.getElementById("newRelease").addEventListener("click", () => toast(root, "预览：零态页面展示完整建包表单"));

  function stageData(ep) {
    const tasks = ep.tasks || [];
    const drafts = episodes.filter((e) => e.stage === "DRAFT").length;
    return [
      { id: "MAKE", name: "制作", count: drafts, note: drafts ? "草稿" : "无草稿" },
      { id: "QA", name: "QA", count: episodes.filter((e) => e.qa === "blocked").length, note: ep.qa === "blocked" ? "1 项缺失" : "通过" },
      { id: "APPROVE", name: "审批", count: episodes.filter((e) => e.approval.state === "pending" && e.qa === "passed").length, note: "人工确认" },
      { id: "QUEUE", name: "排队", count: tasks.filter((t) => t.state === "READY").length, note: "待运行" },
      { id: "PUBLISH", name: "发布", count: tasks.filter((t) => ["PUBLISHED", "SUBMITTED", "FAILED"].includes(t.state)).length, note: "逐平台" },
      { id: "READBACK", name: "回读", count: tasks.filter((t) => ["SUBMITTED", "UNKNOWN"].includes(t.state)).length, note: "未验证" }
    ];
  }

  function cellFor(p, stage, ep) {
    const task = (ep.tasks || []).find((t) => t.platform === p.name || (p.name.startsWith("RSS") && t.platform === "RSS"));
    if (stage === "QA") {
      return ep.qa === "blocked"
        ? { cls: "bad", label: "4/5", title: "QA 未通过：封面缺失" }
        : { cls: "ok", label: "通过", title: "QA 通过" };
    }
    if (stage === "APPROVE") {
      if (ep.approval.state === "approved") return { cls: "ok", label: "已批准", title: `${ep.approval.human}` };
      if (ep.qa === "blocked") return { cls: "none", label: "未到达", title: "QA 未通过，审批未到达" };
      return { cls: "warn", label: "未审批", title: "需要审批人与确认短语" };
    }
    if (stage === "QUEUE") {
      if (!task) return { cls: "none", label: "未排队", title: "没有排队任务" };
      if (task.state === "READY") return { cls: "warn", label: "待运行", title: task.label };
      if (task.state === "FAILED") return { cls: "bad", label: "失败", title: task.label };
      if (task.state === "PUBLISHED") return { cls: "ok", label: "已完成", title: task.label };
      return { cls: "unknown", label: "已入队", title: task.label };
    }
    if (stage === "PUBLISH") {
      if (p.state === "published") return { cls: "ok", label: "已发布", title: p.evidence };
      if (p.state === "submitted") return { cls: "unknown", label: "已提交", title: p.evidence };
      if (p.state === "failed") return { cls: "bad", label: "失败", title: p.evidence };
      if (p.state === "manual") return { cls: "warn", label: "人工", title: p.evidence };
      if (p.state === "auth" || p.state === "scan") return { cls: "warn", label: "待授权", title: p.evidence };
      if (p.state === "config") return { cls: "warn", label: "待配置", title: p.evidence };
      if (p.state === "ready") return { cls: "none", label: "待发布", title: p.evidence };
      if (p.state === "blocked") return { cls: "none", label: "不适用", title: p.evidence };
      if (p.state === "manual_unverified") return { cls: "unknown", label: "待核实", title: p.evidence };
      return { cls: "none", label: "未到达", title: p.evidence };
    }
    // READBACK
    if (p.state === "published") return { cls: "ok", label: "已回读", title: p.evidence };
    if (p.state === "submitted" || p.state === "unknown") return { cls: "unknown", label: "缺证据", title: "没有回读证据，不视为已发布" };
    if (p.state === "manual_unverified") return { cls: "unknown", label: "未核实", title: p.evidence };
    if (p.state === "blocked" || p.state === "config") return { cls: "none", label: "不适用", title: p.evidence };
    if (task && task.state === "PUBLISHED") return { cls: "ok", label: "人工确认", title: task.evidence };
    return { cls: "none", label: "未到达", title: "尚未发布，回读未到达" };
  }

  function renderStages() {
    const stages = stageData(current);
    document.getElementById("stageRail").innerHTML = stages
      .map((s) => {
        const blocked = s.id === "QA" && current.qa === "blocked";
        return `<button class="stage${s.id === currentStage ? " is-current" : ""}${blocked ? " is-blocked" : ""}" data-stage="${s.id}" role="listitem">
          <div class="stage-name">${s.name}</div>
          <div class="stage-count">${s.count}</div>
          <div class="stage-note">${esc(s.note)}</div>
        </button>`;
      })
      .join("");
    document.querySelectorAll("[data-stage]").forEach((b) =>
      b.addEventListener("click", () => {
        currentStage = b.dataset.stage;
        selected = null;
        renderAll();
      })
    );
  }

  function renderLanes() {
    document.getElementById("laneTitle").textContent = `${current.id} · 平台泳道`;
    document.getElementById("laneCover").textContent = current.id.replace("EP", "");
    const okAssets = (current.assets || []).filter((a) => a.ok).length;
    document.getElementById("laneMeta").textContent = `${current.short} · ${current.duration} · 资产 ${okAssets}/${(current.assets || []).length} · ${current.qaLabel}`;
    document.getElementById("qaBand").innerHTML = current.qa === "blocked"
      ? `<span class="mf3-dot danger"></span><strong>QA 4/5</strong><span>封面 3000×3000 缺失</span><span class="sep">·</span><span>审批锁定</span><button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="bandFix">补传封面</button>`
      : `<span class="mf3-dot success"></span><strong>QA 通过</strong><span>${current.qaChecks.length}/${current.qaChecks.length} 项</span><span class="sep">·</span><span>审批 ${current.approval.state === "approved" ? "已记录" : "未记录"}</span>`;
    const bandFix = document.getElementById("bandFix");
    if (bandFix) bandFix.addEventListener("click", simulateCover);
    const legend = document.getElementById("laneLegend");
    if (legend) {
      legend.innerHTML = `<span><i class="lg ok"></i>已回读/完成</span><span><i class="lg warn"></i>待处理</span><span><i class="lg bad"></i>失败</span><span><i class="lg unknown"></i>未知/缺证据</span><span><i class="lg none"></i>不适用/未到达</span>`;
    }
    document.getElementById("laneBody").innerHTML = current.platforms
      .map((p) => {
        const labels = { APPROVE: "审批", QUEUE: "排队", PUBLISH: "发布", READBACK: "回读" };
        const cells = ["APPROVE", "QUEUE", "PUBLISH", "READBACK"]
          .map((stage) => {
            const c = cellFor(p, stage, current);
            const sel = selected && selected.platform === p.id && selected.stage === stage;
            return `<td data-label="${labels[stage]}"><button class="cell ${c.cls}${sel ? " is-selected" : ""}" data-p="${esc(p.id)}" data-stage="${stage}" title="${esc(c.title)}"><span class="mf3-dot ${c.cls === "none" ? "unknown" : c.cls}"></span>${esc(c.label)}</button></td>`;
          })
          .join("");
        const needs = ["APPROVE", "QUEUE", "PUBLISH", "READBACK"].some((stage) => ["bad", "warn", "unknown"].includes(cellFor(p, stage, current).cls));
        return `<tr class="${needs ? "needs-action" : ""}">
          <td class="lane-platform">${esc(p.name)}<span class="lane-account">${esc(p.account)}</span></td>
          ${cells}
        </tr>`;
      })
      .join("");
    document.querySelectorAll("[data-p][data-stage]").forEach((b) =>
      b.addEventListener("click", () => {
        selected = { platform: b.dataset.p, stage: b.dataset.stage };
        renderAll();
      })
    );
  }

  function renderTasks() {
    const tasks = current.tasks || [];
    document.getElementById("taskMeta").textContent = `${tasks.length} 个任务 · 逐平台独立`;
    document.getElementById("taskBody").innerHTML = tasks
      .map((t) => {
        const tone = t.state === "FAILED" ? "bad" : t.state === "PUBLISHED" ? "ok" : "unknown";
        const act = t.state === "READY" ? "运行" : t.state === "FAILED" ? "查看失败" : t.state === "UNKNOWN" || t.state === "SUBMITTED" ? "核对" : "证据";
        return `<tr>
          <td>${esc(t.action)}<span class="lane-account">${esc(t.id)}</span></td>
          <td>${esc(t.platform)}</td>
          <td class="task-state ${tone}">${esc(t.label)}</td>
          <td class="mf3-mono" style="font-size:11px">${esc(t.time)}</td>
          <td><button class="task-act" data-task="${esc(t.id)}" data-act="${act}">${act}</button></td>
        </tr>`;
      })
      .join("");
    document.querySelectorAll("[data-task]").forEach((b) =>
      b.addEventListener("click", () => taskAction(b.dataset.task, b.dataset.act))
    );
  }

  function renderDetail() {
    const detail = document.getElementById("detail");
    if (selected) {
      const p = current.platforms.find((x) => x.id === selected.platform);
      const c = cellFor(p, selected.stage, current);
      detail.innerHTML = `
        <div class="cell-detail-head">
          <div class="s">${selected.stage} · ${esc(p.route)}</div>
          <div class="p">${esc(p.name)}</div>
          <div class="s">${esc(c.title)}</div>
        </div>
        <div class="detail-section" style="margin-top:14px">
          <div class="mf3-label">状态语义</div>
          <p class="detail-p">${esc(c.label)} · ${c.cls === "ok" ? "有证据" : c.cls === "unknown" ? "未验证，不视为完成" : c.cls === "bad" ? "失败，不自动重试" : "需要你处理"}。</p>
        </div>
        <div class="detail-section">
          <div class="mf3-label">平台信息</div>
          <div class="mf3-kv"><dt>账号</dt><dd>${esc(p.account)}</dd><dt>通道</dt><dd>${esc(p.route)}</dd><dt>证据</dt><dd>${esc(p.evidence)}</dd></div>
        </div>
        <div class="detail-actions">${detailAction(p, selected.stage)}</div>`;
      bindDetailActions(p);
      return;
    }
    const blocked = current.qa === "blocked";
    detail.innerHTML = `
      <div class="detail-empty">
        <div class="detail-title">本期门禁</div>
        <div class="gate-row"><span class="${blocked ? "tone-danger" : "tone-ok"}">●</span><span class="gname">QA</span><span class="gstate">${esc(current.qaLabel)}</span><span class="gdetail">${blocked ? "封面 3000×3000 缺失；审批被锁定。" : "5 项检查全部通过。"}</span></div>
        <div class="gate-row"><span class="${current.approval.state === "approved" ? "tone-ok" : "tone-unknown"}">●</span><span class="gname">审批</span><span class="gstate">${current.approval.state === "approved" ? "已批准" : "未记录"}</span><span class="gdetail">${current.approval.state === "approved" ? esc(current.approval.human) : "需要审批人与确认短语。"}</span></div>
        <div class="gate-row"><span class="tone-unknown">●</span><span class="gname">队列</span><span class="gstate">${(current.tasks || []).filter((t) => t.state === "READY").length} 待运行</span><span class="gdetail">每个平台独立执行。</span></div>
        <div class="gate-row"><span class="tone-unknown">●</span><span class="gname">回读</span><span class="gstate">${(current.tasks || []).filter((t) => t.state === "SUBMITTED" || t.state === "UNKNOWN").length} 未验证</span><span class="gdetail">没有证据不显示已发布。</span></div>
        <div class="detail-section">
          <div class="mf3-label">平台阻塞</div>
          ${current.platforms.filter((p) => ["auth", "scan", "config", "manual_unverified"].includes(p.state)).map((p) => `<div class="gate-row"><span class="mf3-dot ${p.tone}"></span><span class="gname">${esc(p.name)}</span><span class="gstate">${esc(p.stateLabel)}</span><span class="gdetail">${esc(p.evidence)}</span></div>`).join("") || '<p class="detail-p">没有平台级阻塞。</p>'}
        </div>
        <div class="detail-actions">
          ${blocked ? '<button class="mf3-btn mf3-btn-primary mf3-btn-sm" id="fixQa">补传封面</button>' : current.approval.state === "pending" ? '<button class="mf3-btn mf3-btn-primary mf3-btn-sm" id="approveBtn">审批本期</button>' : '<button class="mf3-btn mf3-btn-primary mf3-btn-sm" id="scheduleBtn">排期发布</button>'}
          <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="openPackage2">查看内容包</button>
        </div>
      </div>`;
    const fix = document.getElementById("fixQa");
    if (fix) fix.addEventListener("click", simulateCover);
    const appr = document.getElementById("approveBtn");
    if (appr) appr.addEventListener("click", openApproval);
    const sched = document.getElementById("scheduleBtn");
    if (sched) sched.addEventListener("click", () => toast(root, "已排期（预览）；不会触发真实发布"));
    document.getElementById("openPackage2").addEventListener("click", () => toast(root, "预览：内容包视图在方向 A 中展示"));
  }

  function detailAction(p, stage) {
    if (["auth", "scan", "config", "manual", "manual_unverified", "unknown", "submitted", "failed"].includes(p.state)) {
      const label = p.state === "auth" ? "重新授权" : p.state === "scan" ? "打开扫码" : p.state === "config" ? "查看配置" : p.state === "manual" || p.state === "manual_unverified" ? "辅助发布" : "核对远端";
      return `<button class="mf3-btn mf3-btn-secondary mf3-btn-sm" data-da="do">${label}</button>`;
    }
    return `<button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-da="evidence">查看证据</button>`;
  }

  function bindDetailActions(p) {
    document.querySelectorAll("[data-da]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.da === "evidence") {
          dialog(root, { title: `${p.name} · 证据`, meta: p.stateLabel, body: `<p class="mf3-body">${esc(p.evidence)}</p>`, confirmLabel: "关闭", cancelLabel: "关闭" });
        } else {
          dialog(root, {
            title: `${p.name} · ${p.stateLabel}`,
            meta: "预览模拟",
            body: `<p class="mf3-body">${p.state === "auth" || p.state === "scan" ? "需要你本人完成授权；不影响其他平台。" : p.state === "config" ? "配置不会改变已有发布包。" : "只影响本平台的下一动作。"}</p>`,
            confirmLabel: "继续",
            onConfirm: () => toast(root, "预览模式：未执行外部动作")
          });
        }
      })
    );
  }

  function simulateCover() {
    dialog(root, {
      title: "补传封面",
      meta: "预览模拟：不写入真实文件",
      body: '<div class="mf3-field"><label for="cf">文件</label><input class="mf3-input" id="cf" value="cover-ep59-3000.png"></div>',
      confirmLabel: "补传并重检",
      onConfirm: () => {
        const c = current.assets.find((a) => a.name.includes("封面"));
        if (c) { c.ok = true; c.detail = "cover-ep59-3000.png · 3000×3000"; }
        const q = current.qaChecks.find((x) => !x.ok);
        if (q) q.ok = true;
        current.qa = "passed";
        current.qaLabel = "QA 通过";
        renderAll();
        toast(root, "封面已补传，QA 通过（预览）");
      }
    });
  }

  function openApproval() {
    if (current.qa !== "passed") return toast(root, "QA 未通过，不能审批");
    dialog(root, {
      title: "审批本期",
      meta: `${current.id} · ${current.releaseId}`,
      body: `<div class="mf3-field"><label for="rev">审批人</label><input class="mf3-input" id="rev" placeholder="审批人姓名"></div>
        <div class="mf3-field"><label for="ph">确认短语</label><input class="mf3-input" id="ph" data-confirm-input placeholder="${esc(current.approval.phrase)}"><span class="hint" data-confirm-hint>按原样输入 ${esc(current.approval.phrase)}</span></div>`,
      confirmLabel: "记录批准",
      expected: current.approval.phrase,
      onConfirm: () => {
        const who = document.getElementById("rev")?.value || "你";
        current.approval.state = "approved";
        current.approval.human = `${who} · 今天 16:32`;
        renderAll();
        toast(root, "已记录批准；摘要锁定（预览）");
      }
    });
  }

  function taskAction(id, act) {
    const t = (current.tasks || []).find((x) => x.id === id);
    if (!t) return;
    if (act === "运行") {
      t.state = "SUBMITTED";
      t.label = "已提交 · 未验证";
      t.time = "刚刚";
      t.evidence = "等待回读";
      renderAll();
      toast(root, "任务已运行（预览）；提交不等于发布");
      return;
    }
    if (act === "核对") {
      t.state = "PUBLISHED";
      t.label = "已发布 · 回读通过";
      t.evidence = "刚刚回读通过";
      renderAll();
      toast(root, "回读成功，已记录证据（预览）");
      return;
    }
    dialog(root, { title: `${t.platform} · ${t.label}`, meta: `${t.id} · ${t.time}`, body: `<p class="mf3-body">${esc(t.evidence)}</p>`, confirmLabel: "关闭", cancelLabel: "关闭" });
  }

  function renderRail() {
    document.getElementById("epList").innerHTML = episodes
      .map((ep) => {
        const tone = ep.qa === "blocked" ? "danger" : ep.stage === "FAILED" ? "danger" : "success";
        return `<button class="ep-item${current && ep.id === current.id ? " is-selected" : ""}" data-ep="${esc(ep.id)}">
          <span class="ep-no">${esc(ep.id.replace("EP", ""))}</span>
          <span><span class="ep-title">${esc(ep.short)}</span><span class="ep-stage"><span class="mf3-dot ${tone}"></span>${esc(ep.qaLabel)}</span></span>
        </button>`;
      })
      .join("");
    document.querySelectorAll("[data-ep]").forEach((b) =>
      b.addEventListener("click", () => {
        current = episodes.find((e) => e.id === b.dataset.ep);
        selected = null;
        currentStage = current.stage === "PUBLISH" ? "PUBLISH" : current.stage;
        renderAll();
      })
    );
    document.getElementById("railNote").textContent = data.catalogNote;
    document.getElementById("lineSub").textContent = `${episodes.length} 期在流水线 · ${episodes.filter((e) => e.qa === "blocked").length} 期 QA 阻塞 · 最近扫描 ${data.lastScan}`;
    const stat = (n, label) => `<span><strong>${n}</strong>${label}</span>`;
    document.getElementById("lineStats").innerHTML = [stat(episodes.filter((e) => e.qa === "blocked").length, "阻塞"), stat((current.tasks || []).filter((t) => t.state === "SUBMITTED" || t.state === "UNKNOWN").length, "未验证"), stat((current.tasks || []).filter((t) => t.state === "READY").length, "待运行")].join('<span class="sep">·</span>');
  }

  function renderAll() {
    renderRail();
    renderStages();
    renderLanes();
    renderTasks();
    renderDetail();
  }

  document.getElementById("openPackage").addEventListener("click", () => toast(root, "预览：内容包视图在方向 A 中展示"));
  document.getElementById("packageNav").addEventListener("click", () => toast(root, "预览：内容包视图在方向 A 中展示"));

  if (current) renderAll();

  if (current && new URLSearchParams(location.search).get("approval") === "1") {
    current.qaChecks.forEach((q) => (q.ok = true));
    current.qa = "passed";
    current.qaLabel = "QA 通过";
    const cover = (current.assets || []).find((a) => a.name.includes("封面"));
    if (cover) { cover.ok = true; cover.detail = "cover-ep59-3000.png · 3000×3000"; }
    renderAll();
    setTimeout(openApproval, 250);
  }
})();

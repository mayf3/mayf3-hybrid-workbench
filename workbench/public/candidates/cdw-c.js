(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.CDW.scenario(V3.state);
  const { esc, toast, dialog } = V3;
  const shell = document.getElementById("app");
  const current = data.current;
  const scopeOf = (a) => (a.id === "A-3" ? "跨期" : a.id === "A-4" ? "全局" : "本期");
  let decisions = current
    ? current.attention.map((a) => ({ ...a, meta: `EP${current.id.replace("EP", "")} · ${a.risk}风险`, scope: scopeOf(a) }))
    : [];
  decisions.sort((a, b) => (a.scope === "本期" ? -1 : 1) - (b.scope === "本期" ? -1 : 1));
  let resolved = new Set();
  let openId = decisions.length ? decisions[0].id : null;

  if (data.state === "zero" || !current) {
    shell.classList.add("is-zero");
    document.getElementById("gateTitle").textContent = "今天没有需要你决定的事";
    document.getElementById("gateSub").textContent = "最近一次发布回读在 11-22 18:40。可以先建下一期，或查看已发布证据。";
    document.getElementById("gateCount").innerHTML = `<strong>0</strong>件待决定`;
    document.getElementById("decisionList").innerHTML = `<div class="mf3-empty" style="padding:26px 4px"><strong>门禁全部通过。</strong><span>没有阻塞、未知或待授权项。</span></div>
      <div class="zero-actions"><button class="mf3-btn mf3-btn-primary" id="zeroNew">新建内容包</button><button class="mf3-btn mf3-btn-secondary" id="zeroPackage">查看已发布包</button></div>`;
    document.getElementById("zeroNew").addEventListener("click", () => toast(root, "预览：新建内容包入口"));
    document.getElementById("zeroPackage").addEventListener("click", () => toast(root, "预览：打开已发布包列表"));
    document.getElementById("recentBlock").hidden = false;
    document.querySelector(".recent-head h2").textContent = "历史记录（含失败与未知）";
    renderRecent();
    document.getElementById("context").innerHTML = "";
    return;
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
  document.getElementById("packageNav").addEventListener("click", openPackage);
  document.getElementById("reportNav").addEventListener("click", () => {
    dialog(root, {
      title: "发布报告",
      meta: `${current.id} · ${current.releaseId}`,
      body: `<div class="mf3-kv"><dt>发布包</dt><dd>${esc(current.releaseId)}</dd><dt>QA</dt><dd>${esc(current.qaLabel)}</dd><dt>审批</dt><dd>${esc(current.approval.state === "approved" ? "已批准" : "未记录")}</dd><dt>摘要</dt><dd class="mf3-mono">${esc(current.approval.digest)}</dd><dt>平台</dt><dd>${current.platforms.length} 个 · ${current.platforms.filter((p) => p.state === "published").length} 个有回读</dd></div>`,
      confirmLabel: "关闭", cancelLabel: "关闭"
    });
  });

  function toneFor(risk) {
    return risk === "高" ? "danger" : risk === "中" ? "warning" : "info";
  }

  function renderHead() {
    const high = decisions.filter((d) => d.risk === "高").length;
    document.getElementById("gateTitle").textContent = "现在需要你决定";
    document.getElementById("gateSub").textContent = high
      ? `${decisions.length} 件事需要你处理，其中 ${high} 件高风险。处理后门禁才会继续推进；系统不会自动跳过。`
      : `${decisions.length} 件事需要你处理。处理完后，审批与发布才会继续。`;
    document.getElementById("gateCount").innerHTML = `<strong>${decisions.length}</strong>件待决定${high ? `<span class="high-note">${high} 件高风险</span>` : ""}`;
    const ctxLine = document.getElementById("gateContextLine");
    if (ctxLine) ctxLine.textContent = `${current.id} · ${current.short} · ${current.qaLabel}`;
  }

  function renderDecisions() {
    let lastScope = null;
    document.getElementById("decisionList").innerHTML = decisions
      .map((d) => {
        const open = openId === d.id;
        const scopeGroup = d.scope === "本期" ? "本期" : "other";
        const scopeHead = scopeGroup !== lastScope ? `<div class="scope-head">${scopeGroup === "本期" ? `本期 · ${esc(current.id)}` : "跨期与全局"}</div>` : "";
        lastScope = scopeGroup;
        return `${scopeHead}<article class="decision${open ? " is-open" : ""}" data-id="${esc(d.id)}" data-risk="${esc(d.risk)}">
          <button class="decision-head" aria-expanded="${open}" data-toggle="${esc(d.id)}">
            <span class="risk-dot ${d.tone || toneFor(d.risk)}" aria-hidden="true"></span>
            <span class="d-main">
              <span class="d-title">${esc(d.title)}</span>
              <span class="d-why">${esc(d.why)}</span>
            </span>
            <span class="d-scope">${esc(d.scope)}</span>
            <span class="d-impact ${d.risk === "高" ? "high" : ""}">${esc(d.impactLabel || d.impact)}</span>
            <span class="d-chev" aria-hidden="true">›</span>
          </button>
          <div class="decision-body" ${open ? "" : "hidden"}>
            <div class="d-grid">
              <div class="d-block"><h2>为什么现在</h2><p>${esc(d.why)}</p></div>
              <div class="d-block"><h3>影响</h3><p>${esc(d.impact)}</p></div>
              <div class="d-block"><h3>证据</h3><ul>${d.evidence.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>
              <div class="d-block"><h3>处理后</h3><p>${esc(d.after || "该门禁解除；审计记录保留，不会自动发布。")}</p></div>
            </div>
            <div class="d-actions">
              ${d.kind === "resolved" ? '<span class="mf3-tag unknown">已记录 · 等待外部条件</span>' : `<button class="mf3-btn mf3-btn-primary" data-act="${esc(d.kind)}" data-id="${esc(d.id)}">${esc(d.action)}</button>`}
              <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-evidence="${esc(d.id)}">查看证据</button>
              <span class="d-meta">${esc(d.meta || "")}</span>
            </div>
          </div>
        </article>`;
      })
      .join("");
    document.querySelectorAll("[data-toggle]").forEach((b) =>
      b.addEventListener("click", () => {
        openId = openId === b.dataset.toggle ? null : b.dataset.toggle;
        renderDecisions();
      })
    );
    document.querySelectorAll("[data-act]").forEach((b) =>
      b.addEventListener("click", () => act(b.dataset.id, b.dataset.act))
    );
    const bar = document.getElementById("mobileActionBar");
    if (bar) {
      const openDec = decisions.find((d) => d.id === openId);
      bar.innerHTML = openDec
        ? `<button class="mf3-btn mf3-btn-primary" id="barAct">${esc(openDec.action)}</button><span class="reason">${esc(openDec.title)}</span>`
        : `<span class="reason">没有待处理的决定</span>`;
      const barAct = document.getElementById("barAct");
      if (barAct) barAct.addEventListener("click", () => act(openDec.id, openDec.kind));
    }

    document.querySelectorAll("[data-evidence]").forEach((b) =>
      b.addEventListener("click", () => {
        const d = decisions.find((x) => x.id === b.dataset.evidence);
        dialog(root, {
          title: d.title,
          meta: "证据",
          body: `<ul class="mf3-stack-sm" style="font-size:12px">${d.evidence.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>`,
          confirmLabel: "关闭", cancelLabel: "关闭"
        });
      })
    );
  }

  function renderContext() {
    const blocked = current.qa === "blocked";
    document.getElementById("context").innerHTML = `
      <div class="ctx-label">本期内容</div>
      <div class="ctx-object">
        <div class="mini-cover"><div class="n">${esc(current.id)}</div><div class="t">${esc(current.short)}</div></div>
        <div>
          <div class="ctx-title">${esc(current.title)}</div>
          <div class="ctx-meta">${esc(current.duration)} · 授权人 ${esc(current.authorizer)}<br>${esc(current.releaseId)}</div>
        </div>
      </div>
      <div class="ctx-kv">
        <dt>QA</dt><dd>${esc(current.qaLabel)}</dd>
        <dt>审批</dt><dd>${current.approval.state === "approved" ? "已批准 · " + esc(current.approval.human) : "未记录"}</dd>
        <dt>阻塞</dt><dd>${decisions.filter((d) => d.risk === "高").length} 项高风险</dd>
      </div>
      <div class="ctx-platforms">
        ${current.platforms.slice(0, 4).map((p) => `<div class="ctx-prow"><span class="mf3-dot ${p.tone}"></span>${esc(p.name)}<span class="st ${p.tone}">${esc(p.stateLabel)}</span></div>`).join("")}
      </div>
      <div class="ctx-actions">
        <button class="mf3-btn mf3-btn-secondary mf3-btn-sm" id="allPlatforms">查看全部 ${current.platforms.length} 个平台</button>
        <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="openPackage2">查看内容包与资产</button>
      </div>
      <div class="ctx-note">${blocked ? "QA 未通过：审批被锁定。平台配置不会绕过 QA。" : "QA 已通过：审批需要审批人与确认短语。"}</div>`;
    document.getElementById("allPlatforms").addEventListener("click", openMatrix);
    document.getElementById("openPackage2").addEventListener("click", openPackage);
  }

  function renderRecent() {
    const rows = [
      { ep: "EP58", text: "YouTube · research 第 58 期", state: "已发布 · 回读通过", cls: "ok" },
      { ep: "EP58", text: "小宇宙 · 用AI搞学术", state: "已发布 · 人工确认", cls: "ok" },
      { ep: "EP58", text: "Bilibili · 已提交", state: "未知 · 未验证", cls: "unknown" },
      { ep: "EP57", text: "YouTube · 配额超限", state: "失败", cls: "bad" }
    ];
    document.getElementById("recentList").innerHTML = rows
      .map((r) => `<div class="recent-row"><span class="ep">${r.ep}</span><span>${esc(r.text)}</span><span class="state ${r.cls}">${esc(r.state)}</span></div>`)
      .join("");
  }

  function act(id, kind) {
    const d = decisions.find((x) => x.id === id);
    if (!d) return;
    if (data.state === "error") {
      toast(root, "发布服务不可用；请先重试连接");
      return;
    }
    if (kind === "cover") {
      dialog(root, {
        title: "补传 3000×3000 封面",
        meta: "预览模拟：不写入真实文件",
        body: '<div class="mf3-field"><label for="cf">封面文件</label><input class="mf3-input" id="cf" value="cover-ep59-3000.png"></div><p class="mf3-micro">补传后会重新检查 QA；审批按钮随后解锁。</p>',
        confirmLabel: "补传并重检",
        onConfirm: () => {
          const c = current.assets.find((a) => a.name.includes("封面"));
          if (c) { c.ok = true; c.detail = "cover-ep59-3000.png · 3000×3000"; }
          current.qaChecks.forEach((q) => (q.ok = true));
          current.qa = "passed";
          current.qaLabel = "QA 通过";
          removeDecision(id, "封面已补传，QA 通过（预览）");
          addDecision({
            id: "A-approve",
            title: "EP59 已通过 QA，等待审批",
            why: "封面已补齐；其余 4 项检查通过。可以记录人审批准并排期。",
            impact: "批准后摘要锁定，发布逐平台执行并回读。",
            impactLabel: "可审批",
            risk: "中",
            tone: "info",
            action: "审批本期",
            kind: "approve",
            evidence: ["QA 5/5 通过", `摘要 ${current.approval.digest}`, "五平台可进入排期；Bilibili 仍需授权"],
            after: "记录人审批准；不会立即发布。",
            meta: "EP59 · 新门禁"
          });
        }
      });
    } else if (kind === "bilibili") {
      dialog(root, {
        title: "重新扫码登录 Bilibili",
        meta: "预览模拟",
        body: '<p class="mf3-body">扫码由你本人完成；只影响 Bilibili，其他平台与已批准内容不受影响。</p>',
        confirmLabel: "打开扫码窗口",
        onConfirm: () => {
          const p = current.platforms.find((x) => x.id === "bilibili");
          if (p) { p.state = "ready"; p.stateLabel = "可发布"; p.tone = "success"; p.evidence = "刚刚授权"; }
          removeDecision(id, "Bilibili 已重新授权（预览）");
        }
      });
    } else if (kind === "reconcile") {
      dialog(root, {
        title: "核对远端回读",
        meta: "只读检查",
        body: '<p class="mf3-body">重新读取远端页面。若仍无证据，状态保持 UNKNOWN；不会自动标记为已发布。</p>',
        confirmLabel: "开始核对",
        onConfirm: () => removeDecision(id, "回读成功，已记录证据（预览）")
      });
    } else if (kind === "rss") {
      dialog(root, {
        title: "RSS 托管配置",
        meta: "需要外部 DNS",
        body: '<p class="mf3-body">media.mayf3.com 当前无 DNS 记录。配置托管后才能接入 Apple / Spotify；不影响本地发布包。</p>',
        confirmLabel: "记录待办",
        onConfirm: () => {
          d.action = "已记录";
          d.kind = "resolved";
          renderAll();
          toast(root, "已记录：等待 DNS 配置；不会自行重试");
        }
      });
    } else if (kind === "approve") {
      dialog(root, {
        title: "记录人审批准",
        meta: `${current.id} · ${current.releaseId}`,
        body: `<div class="mf3-field"><label for="rev">审批人</label><input class="mf3-input" id="rev" placeholder="审批人姓名"></div>
          <div class="mf3-field"><label for="ph">确认短语</label><input class="mf3-input" id="ph" data-confirm-input placeholder="${esc(current.approval.phrase)}"><span class="hint" data-confirm-hint>按原样输入 ${esc(current.approval.phrase)}</span></div>`,
        confirmLabel: "记录批准",
        expected: current.approval.phrase,
        onConfirm: () => {
          const who = document.getElementById("rev")?.value || "你";
          current.approval.state = "approved";
          current.approval.human = `${who} · 今天 16:32`;
          removeDecision(id, "已记录人审批准；摘要锁定（预览）");
          addDecision({
            id: "A-schedule",
            title: "EP59 已批准，等待排期",
            why: "发布内容摘要已锁定；选择一个时间入队即可。",
            impact: "入队后逐平台发布并回读；提交不等于发布。",
            impactLabel: "可排期",
            risk: "低",
            tone: "info",
            action: "排期发布",
            kind: "schedule",
            evidence: [`审批人 ${current.approval.human}`, `摘要 ${current.approval.digest}`, "QA 5/5 通过"],
            after: "加入发布队列；每个平台独立执行。",
            meta: "EP59 · 新门禁"
          });
        }
      });
    } else if (kind === "schedule") {
      dialog(root, {
        title: "排期发布",
        meta: `${current.id} · 摘要已锁定`,
        body: '<div class="mf3-field"><label for="when">发布时间</label><input class="mf3-input" id="when" type="datetime-local" value="2026-11-29T20:00"></div><p class="mf3-micro">预览模式：只入队，不触发真实发布。</p>',
        confirmLabel: "加入队列",
        onConfirm: () => removeDecision(id, "已加入发布队列（预览）")
      });
    }
  }

  function addDecision(d) {
    decisions = [d, ...decisions];
    openId = d.id;
    renderAll();
  }

  function removeDecision(id, message) {
    decisions = decisions.filter((d) => d.id !== id);
    openId = decisions.length ? decisions[0].id : null;
    renderAll();
    toast(root, message);
  }

  function openMatrix() {
    dialog(root, {
      title: `${current.id} · 发布矩阵`,
      meta: "提交不等于发布；只有回读证据才算已发布",
      body: `<div style="overflow:auto"><table class="mf3-table" style="font-size:11px"><thead><tr><th>平台</th><th>状态</th><th>证据</th></tr></thead><tbody>${current.platforms.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.stateLabel)}</td><td class="muted">${esc(p.evidence)}</td></tr>`).join("")}</tbody></table></div>`,
      confirmLabel: "关闭", cancelLabel: "关闭"
    });
  }

  function openPackage() {
    dialog(root, {
      title: `${current.id} · 内容包`,
      meta: `${current.title} · ${current.duration}`,
      body: `<div class="mf3-kv"><dt>Release ID</dt><dd class="mf3-mono">${esc(current.releaseId)}</dd><dt>QA</dt><dd>${esc(current.qaLabel)}</dd><dt>审批</dt><dd>${esc(current.approval.state === "approved" ? "已批准" : "未记录")}</dd><dt>摘要</dt><dd class="mf3-mono">${esc(current.approval.digest)}</dd></div><h3 class="mf3-label" style="margin-top:14px">资产</h3><ul class="mf3-stack-sm" style="font-size:12px">${current.assets.map((a) => `<li>${esc(a.name)} · ${esc(a.detail)} · ${a.ok ? "就绪" : "缺失"}</li>`).join("")}</ul>`,
      confirmLabel: "关闭", cancelLabel: "关闭"
    });
  }

  function renderAll() {
    renderHead();
    renderDecisions();
    renderContext();
    renderRecent();
  }

  renderAll();

  if (new URLSearchParams(location.search).get("approval") === "1") {
    current.qaChecks.forEach((q) => (q.ok = true));
    current.qa = "passed";
    current.qaLabel = "QA 通过";
    const cover = current.assets.find((a) => a.name.includes("封面"));
    if (cover) { cover.ok = true; cover.detail = "cover-ep59-3000.png · 3000×3000"; }
    if (!decisions.some((d) => d.id === "A-approve")) {
      decisions = [{
        id: "A-approve", title: "EP59 已通过 QA，等待审批",
        why: "封面已补齐；其余检查通过。可以记录人审批准并排期。",
        impact: "批准后摘要锁定，发布逐平台执行并回读。", impactLabel: "可审批",
        risk: "中", tone: "info", action: "审批本期", kind: "approve",
        evidence: ["QA 5/5 通过", `摘要 ${current.approval.digest}`, "五平台可进入排期；Bilibili 仍需授权"],
        after: "记录人审批准；不会立即发布。", meta: "EP59 · 新门禁", scope: "本期"
      }, ...decisions];
    }
    openId = "A-approve";
    renderAll();
    setTimeout(() => act("A-approve", "approve"), 250);
  }
})();

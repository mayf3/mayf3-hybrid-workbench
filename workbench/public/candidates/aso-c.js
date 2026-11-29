(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.ASO.scenario(V3.state);
  const { esc, toast, dialog } = V3;
  const shell = document.getElementById("app");
  let matches = (data.matches || []).slice();
  let selectedMatch = matches.find((m) => m.state === "proposed") || matches[0] || null;
  let selectedLocal = selectedMatch ? selectedMatch.local : null;
  let selectedRemote = selectedMatch ? selectedMatch.remote : null;
  let localQuery = "";
  let remoteQuery = "";

  const sessionById = (id) => data.sessions.find((s) => s.id === id);
  const remoteById = (id) => data.remoteThreads.find((r) => r.id === id);

  if (data.state === "zero") root.classList.add("is-zero");

  if (data.banner) {
    document.getElementById("bannerSlot").appendChild(
      V3.el(`<div class="mf3-callout danger" role="alert" style="margin:0"><strong>${esc(data.banner.title)}</strong><p>${esc(data.banner.body)}</p></div>`)
    );
  }

  const bridgeLabel = document.querySelector("[data-bridge-label]");
  const bridgeDot = document.querySelector("[data-bridge-dot]");
  if (bridgeLabel) bridgeLabel.textContent = `Bridge ${data.summary.bridge}`;
  if (bridgeDot) bridgeDot.className = `mf3-dot ${data.summary.bridgeTone || "unknown"}`;
  const frozen = data.state === "blocked" || data.state === "error";
  const batchBtn = document.getElementById("batchBtn");
  const eligibleCount = matches.filter((m) => m.state === "proposed" && (m.confidence || 0) >= 0.85).length;
  batchBtn.textContent = `批量确认 ≥85%（${eligibleCount}）`;
  batchBtn.title = `作用范围：当前 ${eligibleCount} 条置信度 ≥85% 的待确认候选；确认只建立关联，不发送任务`;
  if (frozen || eligibleCount === 0) {
    batchBtn.setAttribute("aria-disabled", "true");
    batchBtn.style.opacity = "0.5";
    batchBtn.title = frozen ? "Bridge 断开：暂不能确认新关联" : "没有达到 85% 门槛的待确认候选";
  }

  const pauseBtn = document.getElementById("pauseBtn");
  if (data.summary.paused) pauseBtn.setAttribute("aria-pressed", "true");
  pauseBtn.addEventListener("click", () => {
    const next = pauseBtn.getAttribute("aria-pressed") !== "true";
    pauseBtn.setAttribute("aria-pressed", String(next));
    pauseBtn.textContent = next ? "▶" : "Ⅱ";
    toast(root, next ? "调度已暂停" : "调度已恢复");
  });

  document.getElementById("themeBtn").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("theme", V3.theme === "dark" ? "light" : "dark");
    location.href = url.toString();
  });

  document.querySelectorAll(".pair-mobile-tabs button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".pair-mobile-tabs button").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      shell.dataset.mobilePane = b.dataset.pane;
    })
  );
  shell.dataset.mobilePane = "center";

  function stateTag(m) {
    if (m.state === "confirmed") return `<span class="mf3-tag success">已确认</span>`;
    if (m.state === "ambiguous") return `<span class="mf3-tag warning">歧义</span>`;
    if (m.state === "archived") return `<span class="mf3-tag unknown">已归档</span>`;
    return `<span class="mf3-tag info">待确认</span>`;
  }

  function initials(provider) {
    return provider === "ChatGPT" ? "GPT" : provider === "Gemini" ? "GEM" : provider === "ZCode" ? "ZC" : "CDX";
  }

  function renderLists() {
    const localItems = data.sessions.filter((s) => {
      if (!localQuery) return true;
      return (s.title + " " + s.project).toLowerCase().includes(localQuery);
    });
    document.getElementById("localCount").textContent = `${data.sessions.length} 个`;
    document.getElementById("localList").innerHTML = localItems
      .map((s) => {
        const hasMatch = matches.some((m) => m.local === s.id && m.state !== "archived");
        return `<button class="pane-item${selectedLocal === s.id ? " is-selected" : ""}${hasMatch ? " has-match" : ""}" data-local="${esc(s.id)}">
          <span class="badge ${esc(s.provider.toLowerCase())}">${initials(s.provider)}</span>
          <span>
            <span class="pane-item-title">${esc(s.title)}</span>
            <span class="pane-item-meta"><span>${esc(s.project)}</span><span>· ${esc(s.last)}</span><span class="state">${esc(s.status)}</span></span>
          </span>
        </button>`;
      })
      .join("");

    const remoteItems = data.remoteThreads.filter((r) => {
      if (!remoteQuery) return true;
      return r.title.toLowerCase().includes(remoteQuery);
    });
    document.getElementById("remoteCount").textContent = `${data.remoteThreads.length} 个`;
    document.getElementById("remoteList").innerHTML = remoteItems
      .map((r) => {
        const m = matches.find((x) => x.remote === r.id && x.state !== "archived");
        return `<button class="pane-item${selectedRemote === r.id ? " is-selected" : ""}${m ? " has-match" : ""}" data-remote="${esc(r.id)}">
          <span class="badge ${esc(r.provider.toLowerCase())}">${initials(r.provider)}</span>
          <span>
            <span class="pane-item-title">${esc(r.title)}</span>
            <span class="pane-item-meta"><span>${esc(r.provider)}</span><span>· ${r.messages} 条</span><span class="state">${esc(r.state)}</span></span>
          </span>
        </button>`;
      })
      .join("");

    document.querySelectorAll("[data-local]").forEach((b) =>
      b.addEventListener("click", () => {
        selectedLocal = b.dataset.local;
        const m = matches.find((x) => x.local === selectedLocal && x.state === "proposed") || matches.find((x) => x.local === selectedLocal);
        if (m) {
          selectedMatch = m;
          selectedRemote = m.remote;
        }
        renderAll();
      })
    );
    document.querySelectorAll("[data-remote]").forEach((b) =>
      b.addEventListener("click", () => {
        selectedRemote = b.dataset.remote;
        const m = matches.find((x) => x.remote === selectedRemote && x.state === "proposed") || matches.find((x) => x.remote === selectedRemote);
        if (m) {
          selectedMatch = m;
          selectedLocal = m.local;
        }
        renderAll();
      })
    );
  }

  function renderStage() {
    const stage = document.getElementById("pairStage");
    if (data.state === "zero" || !matches.length) {
      stage.innerHTML = `
        <div class="stage-empty">
          <div class="mf3-label">配对台</div>
          <div class="zt">没有待确认的关联</div>
          <p class="mf3-meta" style="margin:0">已有 1 条绑定；最近一次人工确认在 11:48。没有待确认的新候选。</p>
          <div class="mf3-row-flex" style="margin-top:10px">
            <button class="mf3-btn mf3-btn-secondary mf3-btn-sm">查看已确认关联</button>
            <button class="mf3-btn mf3-btn-quiet mf3-btn-sm">刷新标签页</button>
          </div>
        </div>`;
      stage.hidden = false;
      return;
    }
    if (!selectedMatch) {
      stage.innerHTML = `
        <div class="stage-empty">
          <div class="zt">选择两端，开始配对</div>
          <p class="mf3-meta" style="margin:0">从左侧选择本地会话、右侧选择远端对话，或直接从下方队列打开一条匹配。</p>
        </div>`;
      return;
    }
    const m = selectedMatch;
    const s = sessionById(m.local);
    const r = remoteById(m.remote);
    const pct = m.confidence ? Math.round(m.confidence * 100) : null;
    const confirmed = m.state === "confirmed" || m.state === "archived";
    const confirmDisabled = frozen || confirmed;
    const reason = frozen
      ? "Bridge 断开：不能确认新关联；仍可暂不关联或归档。"
      : confirmed
      ? "已完成人工确认"
      : "";
    stage.innerHTML = `
      <div class="pair-card">
        <div class="pair-head">
          <div class="pair-side">
            <div class="role">本地会话</div>
            <div class="name">${esc(s ? s.title : m.local)}</div>
            <div class="detail">${esc(s ? `${s.provider} · ${s.project} · 最后活动 ${s.last}` : m.local)}</div>
          </div>
          <div class="pair-join">
            ${pct != null ? `<div class="conf-ring" style="--pct:${pct}"><span>${pct}%</span></div><div>${pct >= 85 ? "高置信" : pct >= 70 ? "中置信" : "低置信"}</div>` : `<div>人工确认</div>`}
          </div>
          <div class="pair-side">
            <div class="role">远端对话</div>
            <div class="name">${esc(r ? r.title : m.remote)}</div>
            <div class="detail">${esc(r ? `${r.provider} · ${r.messages} 条消息 · 最后活动 ${r.last}` : m.remote)}</div>
          </div>
        </div>
        <div class="pair-body">
          <div class="pair-evidence">
            <div class="evidence-title">匹配依据</div>
            <div class="signal-list">${m.signals.map((sig) => `<span class="signal">${esc(sig)}</span>`).join("")}</div>
            <p class="match-note">${esc(m.note)}</p>
            <div class="evidence-title">核对项</div>
            <ul class="evidence-checks">
              <li><span class="ok">✓</span><span>时间方向一致，远端活动晚于本地最后消息</span></li>
              <li><span class="ok">✓</span><span>无其他本地会话达到同等置信度</span></li>
              <li><span class="ok">✓</span><span>确认只建立关联，不发送任务、不读取对话正文</span></li>
            </ul>
          </div>
          <div class="pair-meta">
            <div class="mf3-kv">
              <dt>匹配编号</dt><dd class="mf3-mono">${esc(m.id)}</dd>
              <dt>状态</dt><dd>${stateTag(m)}</dd>
              <dt>风险</dt><dd>${esc(m.risk)}</dd>
              <dt>本地会话</dt><dd class="mf3-mono">${esc(m.local)}</dd>
              <dt>远端对话</dt><dd class="mf3-mono">${esc(m.remote)}</dd>
            </div>
            <div class="action-reason">${esc(reason || "确认后自动交接仅在此绑定内生效。")}</div>
          </div>
        </div>
        <div class="pair-notice"><span class="mf3-dot info"></span>确认只建立关联；发送任务需要另行授权。</div>
        <div class="pair-actions">
          ${
            m.state === "confirmed"
              ? `<span class="mf3-tag success">已确认</span><button class="mf3-btn mf3-btn-secondary mf3-btn-sm" data-act="summary">读取任务摘要（只读）</button><div class="grow"></div><button class="mf3-btn mf3-btn-danger mf3-btn-sm" data-act="unbind">解除绑定</button>`
              : `<button class="mf3-btn mf3-btn-primary" data-act="confirm" ${confirmDisabled ? "disabled" : ""}>确认关联</button>
                 <span class="mobile-notice">确认仅建立关联</span>
                 <button class="mf3-btn mf3-btn-secondary mf3-btn-sm" data-act="reject">暂不关联</button>
                 <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-act="archive">标记历史归档</button>
                 <div class="grow"></div>
                 <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-act="summary">读取任务摘要</button>`
          }
        </div>
      </div>`;
    stage.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => act(m, b.dataset.act)));
  }

  function act(m, action) {
    if (action === "confirm") {
      dialog(root, {
        title: "确认这条关联？",
        meta: `${m.id} · 置信度 ${m.confidence ? Math.round(m.confidence * 100) + "%" : "人工"}`,
        body: `<p class="mf3-body">确认后只建立本地会话与远端对话的绑定；发送任务仍需单独授权。${m.state === "ambiguous" ? " 当前存在歧义，请先确认选择的是正确会话。" : ""}</p>`,
        confirmLabel: "确认关联",
        onConfirm: () => {
          m.state = "confirmed";
          m.confidence = m.confidence || 1;
          toast(root, "已确认关联；自动交接仅在此绑定内生效");
          renderAll();
        }
      });
    } else if (action === "reject") {
      matches = matches.filter((x) => x.id !== m.id);
      selectedMatch = matches.find((x) => x.state === "proposed") || matches[0] || null;
      toast(root, "已暂不关联，候选已移出队列");
      renderAll();
    } else if (action === "archive") {
      m.state = "archived";
      toast(root, "已标记为历史归档");
      renderAll();
    } else if (action === "summary") {
      toast(root, "预览模式：不会读取远端对话正文");
    } else if (action === "unbind") {
      dialog(root, {
        title: "解除这条绑定？",
        meta: `${m.local} ↔ ${m.remote}`,
        body: `<p class="mf3-body">解除后自动交接停止；已有交接记录与审计事件保留。</p>`,
        confirmLabel: "解除绑定",
        danger: true,
        onConfirm: () => {
          m.state = "proposed";
          m.confidence = 0.9;
          toast(root, "已解除绑定，匹配回到待确认");
          renderAll();
        }
      });
    }
  }

  function renderQueue() {
    const visible = matches.filter((m) => m.state !== "archived" && (!selectedMatch || m.id !== selectedMatch.id));
    document.getElementById("queueCount").textContent = `${visible.length} 条其他候选 · 高置信 ${visible.filter((m) => (m.confidence || 0) >= 0.85).length}`;
    document.getElementById("queueBody").innerHTML =
      visible
        .map((m) => {
          const s = sessionById(m.local);
          const r = remoteById(m.remote);
          const pct = m.confidence ? Math.round(m.confidence * 100) : null;
          const cls = pct == null ? "mid" : pct >= 85 ? "high" : pct >= 70 ? "mid" : "low";
          const action = frozen ? "只读" : m.state === "confirmed" ? "查看" : m.state === "ambiguous" ? "处理歧义" : "确认";
          return `<tr data-match="${esc(m.id)}" class="${selectedMatch && selectedMatch.id === m.id ? "is-selected" : ""}">
            <td class="mtitle">${esc(m.id)}</td>
            <td>${esc(s ? s.title : m.local)}</td>
            <td>${esc(r ? r.title : m.remote)}</td>
            <td class="num conf ${cls}">${pct != null ? pct + "%" : "—"}</td>
            <td>${stateTag(m)}</td>
            <td class="rowact">${action}</td>
          </tr>`;
        })
        .join("") || `<tr><td colspan="6" class="muted">没有待处理的匹配。</td></tr>`;
    document.querySelectorAll("[data-match]").forEach((tr) =>
      tr.addEventListener("click", () => {
        selectedMatch = matches.find((m) => m.id === tr.dataset.match);
        if (selectedMatch) {
          selectedLocal = selectedMatch.local;
          selectedRemote = selectedMatch.remote;
        }
        renderAll();
      })
    );
  }

  function renderStats() {
    const proposed = matches.filter((m) => m.state === "proposed").length;
    const confirmed = matches.filter((m) => m.state === "confirmed").length;
    const ambiguous = matches.filter((m) => m.state === "ambiguous").length;
    document.getElementById("centerStats").innerHTML = `
      <span><strong>${proposed}</strong>待确认</span>
      <span><strong>${confirmed}</strong>已绑定</span>
      <span><strong>${ambiguous}</strong>歧义</span>`;
    document.getElementById("centerSub").textContent = frozen
      ? "Bridge 断开：以下为最后一次同步的快照，恢复前不能确认新关联。"
      : "选择本地会话与远端对话，核对证据后确认；确认不等于授权发送。";
  }

  document.getElementById("localSearch").addEventListener("input", (e) => {
    localQuery = e.target.value.trim().toLowerCase();
    renderLists();
  });
  document.getElementById("remoteSearch").addEventListener("input", (e) => {
    remoteQuery = e.target.value.trim().toLowerCase();
    renderLists();
  });

  document.getElementById("batchBtn").addEventListener("click", () => {
    if (frozen) {
      toast(root, "Bridge 断开：不能确认新关联；可先暂不关联或归档");
      return;
    }
    const eligible = matches.filter((m) => m.state === "proposed" && (m.confidence || 0) >= 0.85 && data.state !== "blocked" && data.state !== "error");
    if (!eligible.length) {
      toast(root, "没有可批量确认的高置信候选");
      return;
    }
    dialog(root, {
      title: `批量确认 ${eligible.length} 条置信度 ≥85% 的候选？`,
      meta: "作用范围：当前列出的候选；阈值 85%；确认只建立关联，不发送任务",
      body: `<ul class="mf3-stack-sm" style="font-size:12px">${eligible.map((m) => `<li>${esc(m.id)} · ${Math.round(m.confidence * 100)}% · ${esc(m.note)}</li>`).join("")}</ul>`,
      confirmLabel: `确认 ${eligible.length} 条`,
      onConfirm: () => {
        eligible.forEach((m) => (m.state = "confirmed"));
        toast(root, `已确认 ${eligible.length} 条关联`);
        renderAll();
      }
    });
  });

  document.querySelectorAll(".pair-views button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".pair-views button").forEach((x) => x.classList.remove("is-active"));
      b.classList.add("is-active");
      const view = b.dataset.view;
      document.getElementById("pairStage").hidden = view !== "pair";
      document.getElementById("queueBlock").hidden = view !== "pair";
      document.getElementById("workView").hidden = view !== "work";
      document.getElementById("auditView").hidden = view !== "audit";
      if (view === "work") {
        document.getElementById("workView").innerHTML = `<h2 class="mf3-h3">全部工作项</h2>` +
          data.decisions.map((d) => `<div class="work-row"><span class="id">${esc(d.id)}</span><span>${esc(d.title)}</span><span class="state">${esc(d.stateLabel)}</span></div>`).join("");
      }
      if (view === "audit") {
        document.getElementById("auditView").innerHTML = `<h2 class="mf3-h3">审计事件</h2>` +
          data.audit.map((a) => `<div class="audit-row"><span class="t">${esc(a.time)}</span><span>${esc(a.detail)}</span><span>${esc(a.event)}</span></div>`).join("");
      }
    })
  );

  function renderAll() {
    renderLists();
    renderStage();
    renderQueue();
    renderStats();
  }

  renderAll();
})();

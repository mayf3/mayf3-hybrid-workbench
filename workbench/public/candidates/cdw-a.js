(function () {
  const root = document.body;
  V3.applyTheme(root);
  const data = window.CDW.scenario(V3.state);
  const { esc, toast, dialog } = V3;
  const shell = document.getElementById("app");
  let episodes = data.episodes.slice();
  let current = data.current;

  if (data.state === "zero" || !episodes.length) {
    shell.classList.add("is-zero");
    document.getElementById("packageView").hidden = true;
    document.getElementById("zeroView").hidden = false;
    document.getElementById("zeroView").innerHTML = `
      <div class="build-form">
        <div class="mf3-label">新建发布包</div>
        <h1>今天要发哪一期？</h1>
        <p class="lead">先建包，再检查 QA，最后审批。没有回读证据，系统不会显示“已发布”。</p>
        <div class="form-row">
          <div class="mf3-field"><label for="ep-no">期数 <span aria-hidden="true">*</span></label><input class="mf3-input" id="ep-no" type="number" min="1" placeholder="59"></div>
          <div class="mf3-field"><label for="ep-video">视频（可选）</label><input class="mf3-input" id="ep-video" placeholder="留空自动发现 1080p"></div>
        </div>
        <div class="mf3-field"><label for="ep-author">内容授权人（可选）</label><input class="mf3-input" id="ep-author" placeholder="审批人姓名"><span class="hint">审批时会单独记录审批人；两者可以不同。</span></div>
        <div class="form-actions">
          <button class="mf3-btn mf3-btn-primary" id="buildBtn">建发布包</button>
          <span class="mf3-micro">预览模式：不会写入真实发布目录。</span>
        </div>
      </div>`;
    document.getElementById("buildBtn").addEventListener("click", () => {
      const no = document.getElementById("ep-no").value.trim();
      if (!no) {
        document.getElementById("ep-no").setAttribute("aria-invalid", "true");
        document.getElementById("ep-no").focus();
        return;
      }
      toast(root, `预览模式：已生成 EP${no} 草稿（不落盘）`);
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
  document.getElementById("newRelease").addEventListener("click", () => {
    if (episodes.length) {
      toast(root, "预览模式：新建入口在零态页面完整展示");
      return;
    }
  });

  function evidenceFor(p) {
    return (current.evidence && current.evidence[p.id]) || {
      link: null, contentId: null, readbackAt: null,
      status: "未取得证据", hash: null, source: "—", integrity: "none"
    };
  }

  function integrityLabel(v) {
    return ({ complete: "完整", partial: "部分", manual: "人工确认", none: "未取得" })[v] || "未知";
  }

  function renderRail() {
    document.getElementById("epList").innerHTML = episodes
      .map((ep) => {
        const tone = ep.qa === "blocked" ? "danger" : ep.stage === "FAILED" ? "danger" : ep.platforms.some((p) => p.state === "unknown" || p.state === "submitted") ? "unknown" : "success";
        return `<button class="ep-item${current && ep.id === current.id ? " is-selected" : ""}" data-ep="${esc(ep.id)}">
          <span class="ep-no">${esc(ep.id.replace("EP", ""))}</span>
          <span>
            <span class="ep-title">${esc(ep.short)}</span>
            <span class="ep-stage"><span class="mf3-dot ${tone}"></span>${esc(ep.qaLabel)}</span>
          </span>
        </button>`;
      })
      .join("");
    document.querySelectorAll("[data-ep]").forEach((b) =>
      b.addEventListener("click", () => {
        current = episodes.find((e) => e.id === b.dataset.ep);
        renderAll();
      })
    );
    document.getElementById("railNote").textContent = data.catalogNote;
  }

  function renderCenter() {
    if (!current) return;
    document.getElementById("objNumber").textContent = current.id.replace("EP", "");
    document.getElementById("objKicker").textContent = `${current.releaseId} · 创建于 ${current.createdAt}`;
    document.getElementById("objTitle").textContent = current.short;
    document.getElementById("objMeta").innerHTML = `${current.duration} <span class="sep">/</span> 授权人：${esc(current.authorizer)} <span class="sep">/</span> ${esc(current.qaLabel)} <span class="sep">/</span> 审批 ${current.approval.state === "approved" ? "已记录" : "未记录"}`;
    document.getElementById("objStage").innerHTML = `<span class="mf3-tag ${current.qa === "blocked" ? "danger" : current.stage === "FAILED" ? "danger" : "success"}">${esc(current.stage === "FAILED" ? "失败" : current.qaLabel)}</span>`;

    document.getElementById("coverEp").textContent = current.id;
    document.getElementById("coverTitle").textContent = current.short;
    const cover = current.assets.find((a) => a.name.includes("封面"));
    document.getElementById("coverCaption").textContent = cover && cover.ok ? "封面 3000×3000 · 已就绪" : "封面 3000×3000 缺失 · 排版占位";

    const passed = current.qaChecks.filter((q) => q.ok).length;
    document.getElementById("qaSummary").textContent = `${passed} / ${current.qaChecks.length} 通过`;
    document.getElementById("qaList").innerHTML = current.qaChecks
      .map((q) => `<li class="qa-item ${q.ok ? "ok" : "bad"}"><span class="mark">${q.ok ? "✓" : "!"}</span><span>${esc(q.name)}</span><span class="detail">${q.ok ? "通过" : "缺失"}</span></li>`)
      .join("");

    const callout = document.getElementById("qaCallout");
    if (current.qa === "blocked") {
      callout.innerHTML = `<div class="mf3-callout danger">
        <strong>QA 未通过：审批被锁定</strong>
        <p>缺少方形封面。补传后会重新检查；在此之前“审批并排期”不可用，其他平台授权操作不受影响。</p>
        <div class="mf3-row-flex" style="margin-top:8px">
          <button class="mf3-btn mf3-btn-secondary mf3-btn-sm" id="simulateCover">补传封面</button>
          <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="qaRules">查看 QA 规则</button>
        </div>
      </div>`;
      document.getElementById("simulateCover").addEventListener("click", () => {
        dialog(root, {
          title: "补传封面",
          meta: "预览模拟：不会写入真实文件",
          body: `<div class="mf3-field"><label for="cover-file">封面文件</label><input class="mf3-input" id="cover-file" value="cover-ep59-3000.png"></div><p class="mf3-micro">要求：3000×3000 PNG/JPG，≤ 5 MB。</p>`,
          confirmLabel: "补传并重新检查",
          onConfirm: () => {
            const c = current.assets.find((a) => a.name.includes("封面"));
            if (c) { c.ok = true; c.detail = "cover-ep59-3000.png · 3000×3000"; }
            const q = current.qaChecks.find((x) => !x.ok);
            if (q) q.ok = true;
            current.qa = "passed";
            current.qaLabel = "QA 通过";
            renderAll();
            toast(root, "封面已补传，QA 重新检查通过（预览）");
          }
        });
      });
      document.getElementById("qaRules").addEventListener("click", () =>
        dialog(root, {
          title: "QA 规则",
          meta: "硬门禁",
          body: `<p class="mf3-body">响度 -16 LUFS、单声道兼容、封面 3000×3000、章节时间点、文字稿与简介。任一项未通过，审批按钮保持锁定；不会自动降级。</p>`,
          confirmLabel: "知道了",
          cancelLabel: "关闭"
        })
      );
    } else {
      callout.innerHTML = current.approval.state === "approved"
        ? `<div class="mf3-callout info"><strong>QA 通过 · 已记录人审批准</strong><p>${esc(current.approval.human)}。可以排期；各平台发布仍以独立回读为准。</p></div>`
        : `<div class="mf3-callout info"><strong>QA 通过</strong><p>可以审批；审批后会锁定发布内容摘要（${esc(current.approval.digest)}）。</p></div>`;
    }

    const strip = document.getElementById("platformStrip");
    if (strip) {
      const ready = current.platforms.filter((p) => ["ready", "manual", "published"].includes(p.state)).length;
      const needAuth = current.platforms.filter((p) => ["auth", "scan"].includes(p.state)).length;
      const needConfig = current.platforms.filter((p) => ["config", "blocked", "manual_unverified"].includes(p.state)).length;
      const lastEvidence = episodes
        .filter((e) => e.id !== current.id)
        .flatMap((e) => e.platforms.filter((p) => p.state === "published").map((p) => `${e.id} ${p.name} · ${p.evidence}`))[0];
      strip.innerHTML = `<span class="psum"><strong>${current.platforms.length}</strong> 个平台</span>
        <span class="mf3-dot success"></span><span>${ready} 就绪</span>
        <span class="mf3-dot warning"></span><span>${needAuth} 待授权</span>
        <span class="mf3-dot unknown"></span><span>${needConfig} 待配置/核实</span>
        <span class="grow"></span>
        <span class="last-evidence">${lastEvidence ? `最近回读：${esc(lastEvidence)}` : "本期尚无回读"}</span>
        <span class="mf3-tag ${current.approval.state === "approved" ? "success" : "unknown"}">审批${current.approval.state === "approved" ? "已记录" : "未记录"}</span>
        <button class="mf3-btn mf3-btn-secondary mf3-btn-sm strip-approve" id="stripApprove">${current.qa === "blocked" ? "审批被锁定" : "审批并排期"}</button>
        <button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="stripToMatrix">查看发布矩阵</button>`;
      document.getElementById("stripToMatrix").addEventListener("click", () => {
        document.getElementById("matrix").scrollIntoView({ block: "start", behavior: "smooth" });
      });
      document.getElementById("stripApprove").addEventListener("click", () => {
        if (current.qa !== "passed") {
          document.getElementById("qaCallout").scrollIntoView({ block: "center", behavior: "smooth" });
          toast(root, "QA 未通过：先补传封面");
        } else {
          openApproval();
        }
      });
    }

    const media = document.getElementById("mediaMeta");
    if (media) {
      const audio = current.assets.find((a) => a.name.includes("音频"));
      const video = current.assets.find((a) => a.name.includes("视频"));
      media.innerHTML = `
        <div class="row"><span>音频</span><strong>${esc(audio ? audio.detail : "未取得")}</strong></div>
        <div class="row"><span>视频</span><strong>${esc(video ? video.detail : "未取得")}</strong></div>
        <div class="row"><span>可播放预览</span><strong>预览不提供媒体文件</strong></div>`;
    }

    const okAssets = current.assets.filter((a) => a.ok).length;
    document.getElementById("assetSummary").textContent = `${okAssets} / ${current.assets.length} 就绪`;
    document.getElementById("assetList").innerHTML = current.assets
      .map((a) => `<div class="asset-row"><span class="name">${esc(a.name)}</span><span class="detail">${esc(a.detail)}</span><span class="asset-state ${a.ok ? "" : "missing"}">${a.ok ? "就绪" : "缺失"}</span></div>`)
      .join("");

    document.getElementById("objTimeline").innerHTML = current.timeline
      .map((t) => `<li><span class="t">${esc(t.time)}</span><span>${esc(t.text)}</span></li>`)
      .join("");
  }

  function renderMatrix() {
    if (!current) return;
    const ready = current.platforms.filter((p) => ["ready", "manual", "published"].includes(p.state)).length;
    document.getElementById("matrixSummary").textContent = `${current.platforms.length} 个 · ${ready} 就绪`;
    document.getElementById("matrixRows").innerHTML = current.platforms
      .map((p) => {
        const action = actionFor(p);
        return `<div class="mrow" data-platform="${esc(p.id)}">
          <span class="mrow-name">${esc(p.name)}</span>
          <span class="mrow-state tone-${esc(p.tone)}">${esc(p.stateLabel)}</span>
          <span class="mrow-meta">${esc(p.account)} · ${esc(p.route)}<br>${esc(p.evidence)}</span>
          <span class="mrow-action">${action ? `<button class="mf3-btn mf3-btn-quiet mf3-btn-sm" data-act="${esc(action.kind)}" data-pid="${esc(p.id)}">${esc(action.label)}</button>` : ""}</span>
        </div>`;
      })
      .join("");
    document.querySelectorAll("[data-act]").forEach((b) =>
      b.addEventListener("click", () => platformAction(b.dataset.pid, b.dataset.act))
    );

    const approveBtn = document.getElementById("approveBtn");
    const reason = document.getElementById("approveReason");
    const blocked = current.qa !== "passed";
    approveBtn.disabled = blocked;
    if (blocked) {
      approveBtn.textContent = "审批并排期";
      reason.textContent = "先修复 QA 未通过项；审批不会绕过 QA。";
    } else if (current.approval.state === "approved") {
      approveBtn.textContent = "排期发布";
      reason.textContent = `已由 ${current.approval.human} 批准；摘要 ${current.approval.digest}`;
    } else {
      approveBtn.textContent = "审批并排期";
      reason.textContent = "需要人工确认；批准后摘要锁定，发布逐平台回读。";
    }

    const bar = document.getElementById("mobileActionBar");
    if (bar) {
      const blocked = current.qa !== "passed";
      const approved = current.approval.state === "approved";
      bar.innerHTML = blocked
        ? `<button class="mf3-btn mf3-btn-primary" id="mFix">补传封面</button><button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="mMatrix">矩阵</button><span class="reason">QA 未通过，审批锁定</span>`
        : approved
        ? `<button class="mf3-btn mf3-btn-primary" id="mSchedule">排期发布</button><button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="mMatrix">矩阵</button><span class="reason">已批准，等待排期</span>`
        : `<button class="mf3-btn mf3-btn-primary" id="mApprove">审批并排期</button><button class="mf3-btn mf3-btn-quiet mf3-btn-sm" id="mMatrix">矩阵</button><span class="reason">QA 已通过</span>`;
      document.getElementById("mFix")?.addEventListener("click", simulateCover);
      document.getElementById("mApprove")?.addEventListener("click", openApproval);
      document.getElementById("mSchedule")?.addEventListener("click", () => toast(root, "已排期（预览）"));
      document.getElementById("mMatrix")?.addEventListener("click", () => document.getElementById("matrix").scrollIntoView({ block: "start", behavior: "smooth" }));
    }
  }

  function actionFor(p) {
    if (p.state === "auth" || p.state === "scan") return { label: p.state === "scan" ? "打开扫码" : "重新授权", kind: "auth" };
    if (p.state === "config") return { label: "查看配置", kind: "config" };
    if (p.state === "manual" || p.state === "manual_unverified") return { label: "辅助发布", kind: "manual" };
    if (p.state === "unknown" || p.state === "submitted") return { label: "核对", kind: "reconcile" };
    if (p.state === "published" || p.state === "ready" || p.state === "failed") return { label: "证据", kind: "evidence" };
    return null;
  }

  function platformAction(pid, kind) {
    const p = current.platforms.find((x) => x.id === pid);
    if (!p) return;
    if (kind === "evidence") {
      const ev = evidenceFor(p);
      dialog(root, {
        title: `${p.name} · 发布证据`,
        meta: `${p.stateLabel} · ${p.route}`,
        body: `<div class="mf3-kv">
          <dt>发布链接</dt><dd>${ev.link ? `<a href="${esc(ev.link)}" target="_blank" rel="noopener">${esc(ev.link)}</a>` : "未取得"}</dd>
          <dt>内容 ID</dt><dd class="mf3-mono">${ev.contentId ? esc(ev.contentId) : "未取得"}</dd>
          <dt>回读时间</dt><dd>${ev.readbackAt ? esc(ev.readbackAt) : "未取得"}</dd>
          <dt>回读状态</dt><dd>${esc(ev.status)}</dd>
          <dt>内容指纹</dt><dd class="mf3-mono">${ev.hash ? esc(ev.hash) : "未取得"}</dd>
          <dt>证据来源</dt><dd>${esc(ev.source)}</dd>
          <dt>证据完整性</dt><dd>${esc(integrityLabel(ev.integrity))}</dd>
        </div>
        <p class="mf3-micro" style="margin-top:10px">预览证据使用 example.com 链接与 PREVIEW 标识；真实接入时替换为平台回读值。未取得即显示未取得，不推测。</p>`,
        confirmLabel: "关闭",
        cancelLabel: "关闭"
      });
      return;
    }
    dialog(root, {
      title: `${p.name} · ${p.stateLabel}`,
      meta: "预览模拟：不会调用真实平台",
      body: `<p class="mf3-body">${kind === "auth" ? "需要你本人完成扫码或 OAuth；完成后只影响本平台。" : kind === "config" ? "配置托管域名或账号凭据；不会改变已有发布包。" : kind === "manual" ? "打开辅助页面并填入标题、简介与音频路径；发表仍需你本人确认。" : "重新读取远端状态；不会重复提交。"}</p>`,
      confirmLabel: kind === "auth" ? "打开窗口" : kind === "config" ? "打开配置" : kind === "manual" ? "打开辅助页" : "开始核对",
      onConfirm: () => {
        if (kind === "reconcile") {
          p.state = "published";
          p.stateLabel = "已发布 · 有回读";
          p.tone = "success";
          p.evidence = "刚刚回读通过";
          renderAll();
          toast(root, "回读成功，已记录证据（预览）");
        } else {
          toast(root, "预览模式：未执行外部动作");
        }
      }
    });
  }

  function openApproval() {
    if (!current || current.qa !== "passed") return;
    if (current.approval.state === "approved") {
      dialog(root, {
        title: "排期发布？",
        meta: `摘要 ${current.approval.digest} 已锁定`,
        body: `<div class="mf3-field"><label for="sched-time">发布时间</label><input class="mf3-input" id="sched-time" type="datetime-local" value="2026-11-29T20:00"></div><p class="mf3-micro">排期只入队；发布仍逐平台执行并回读。</p>`,
        confirmLabel: "加入队列",
        onConfirm: () => toast(root, "已排期（预览）；不会触发真实发布")
      });
      return;
    }
    const eligible = current.platforms.filter((p) => ["ready", "manual"].includes(p.state));
    dialog(root, {
      title: "审批这一期",
      meta: `${current.id} · ${current.releaseId} · 摘要 ${current.approval.digest}`,
      body: `
        <div class="mf3-field"><label>发布平台（仅显示可操作项）</label>
          <div class="mf3-stack-sm">${eligible.map((p) => `<label class="mf3-check"><input type="checkbox" checked> ${esc(p.name)} · ${esc(p.stateLabel)}</label>`).join("") || '<span class="mf3-meta">没有可发布平台</span>'}</div>
        </div>
        <div class="mf3-field"><label for="vis">可见性</label><select class="mf3-select" id="vis"><option value="private">私密（默认）</option><option value="unlisted">不公开</option><option value="public">公开</option></select></div>
        <div class="mf3-field"><label for="reviewer">审批人 <span aria-hidden="true">*</span></label><input class="mf3-input" id="reviewer" placeholder="审批人姓名"></div>
        <div class="mf3-field"><label for="phrase">确认短语</label><input class="mf3-input" id="phrase" data-confirm-input placeholder="${esc(current.approval.phrase)}" autocomplete="off"><span class="hint" data-confirm-hint>按原样输入：${esc(current.approval.phrase)}</span></div>`,
      confirmLabel: "记录人审批准",
      expected: current.approval.phrase,
      onConfirm: () => {
        const reviewer = document.getElementById("reviewer")?.value || "你";
        current.approval.state = "approved";
        current.approval.human = `${reviewer} · 今天 16:32`;
        renderAll();
        toast(root, "已记录人审批准；摘要已锁定（预览）");
      }
    });
  }

  document.getElementById("approveBtn").addEventListener("click", openApproval);

  function renderAll() {
    renderRail();
    renderCenter();
    renderMatrix();
  }

  renderAll();

  if (new URLSearchParams(location.search).get("approval") === "1") {
    current.qaChecks.forEach((q) => (q.ok = true));
    current.qa = "passed";
    current.qaLabel = "QA 通过";
    const cover = current.assets.find((a) => a.name.includes("封面"));
    if (cover) { cover.ok = true; cover.detail = "cover-ep59-3000.png · 3000×3000"; }
    renderAll();
    setTimeout(openApproval, 250);
  }
})();

(function () {
  const params = new URLSearchParams(location.search);
  const PRODUCTS = {
    aso: {
      name: "Agent Session Orchestrator",
      archetype: "A · Decision & Orchestration",
      fact: "待决策事项、会话配对、回传与异常恢复。基线：4 个零值 KPI、空置三列、3 个主按钮。",
      original: { "1440": "/design-review/originals/aso-1440.png", "390": "/design-review/originals/aso-390.png" },
      candidates: [
        {
          id: "aso-a",
          name: "A · 调度台",
          tag: "Task-first",
          mode: "工作台账 + 检查器",
          concept: "以工作项为中心的编辑式台账：首屏是一条按状态组织的工作清单，右侧只显示当前事项的判断依据与动作。",
          moves: [
            "删掉四张零值 KPI 卡，状态压缩为一条 42px 状态带",
            "唯一主对象 + 唯一主动作落在检查器底部",
            "关联从常驻三列变成工作项的一种动作",
            "零态折叠为一行事实 + 最近完成，并收起检查器"
          ],
          tradeoffs: "三区并存需要 ≥1200px；窄屏检查器改为抽屉，主列表承担导航。",
          best: "日常处理、跨任务调度、需要阅读证据再决定"
        },
        {
          id: "aso-b",
          name: "B · 决策收件箱",
          tag: "Inbox-first",
          mode: "双栏单焦点 + 键盘",
          concept: "把页面变成收件箱：左侧按紧急度分组，右侧是单焦点阅读面；J/K 移动，A 执行主操作。",
          moves: [
            "没有仪表盘，首屏就是待处理列表",
            "阅读面只放为什么/依据/后果，动作固定在底部",
            "失败与高风险置顶，UNKNOWN 单独分组",
            "零态收敛为居中的空收件箱与最近完成"
          ],
          tradeoffs: "不展示全局工作负载；关联只作为一类事项，批量配对不如方向 C。",
          best: "高强度 triage、快速连续决策、键盘用户"
        },
        {
          id: "aso-c",
          name: "C · 配对工作站",
          tag: "Association-first",
          mode: "三栏工具 + 证据中心",
          concept: "把会话关联升级为一等的配对工具：左侧本地会话、中间匹配证据、右侧远端对话，确认只建立绑定。",
          moves: [
            "置信度环 + 共享信号 + 三项核对，证据先于按钮",
            "确认关联与授权发送明确分离",
            "匹配队列用表格，支持批量高置信确认",
            "工作项与审计仍在顶部导航可达"
          ],
          tradeoffs: "关联之外的日常处理不是主路径；窄屏需要分面板切换。",
          best: "批量配对、跨系统审计、需要解释匹配依据"
        }
      ],
      reco: { pick: "A", text: "日常主工作台推荐 A；处理积压时切到 B；配对会话时进入 C 的工作区。" }
    },
    cdw: {
      name: "Creator Distribution",
      archetype: "B · Content Production & Distribution",
      fact: "一期内容从 QA、审批到多平台发布与回读。基线：6 个零值 KPI、平台授权抢占首屏、5 个同色主按钮。",
      original: { "1440": "/design-review/originals/cdw-1440.png", "390": "/design-review/originals/cdw-390.png" },
      candidates: [
        {
          id: "cdw-a",
          name: "A · 发布台",
          tag: "Asset-first",
          mode: "内容包 + 发布矩阵",
          concept: "内容对象成为首屏主体：期号、标题、封面、QA 与资产；平台授权与配置退到右侧矩阵行内。",
          moves: [
            "大号期号 + 衬线标题建立编辑式对象头",
            "QA 硬门禁与资产完整性直接可见，审批按钮锁定并解释",
            "发布矩阵按平台行组织，配置动作附着在行上",
            "审批需要人审人与确认短语，摘要锁定"
          ],
          tradeoffs: "平台配置入口不在首屏；需要一次点击进入行内动作。",
          best: "每期发布的主工作台、内容负责人"
        },
        {
          id: "cdw-b",
          name: "B · 流水线",
          tag: "Pipeline-first",
          mode: "阶段轨 + 平台泳道",
          concept: "用六阶段轨道和平台泳道表达发布过程：制作、QA、审批、排队、发布、回读。",
          moves: [
            "首屏是阶段计数与当前阻塞，不是内容封面",
            "每个平台在每个阶段有独立单元格，点击查看证据",
            "门禁摘要常驻右侧，任务与回读独立成表",
            "失败、未知、待授权在泳道中一眼可辨"
          ],
          tradeoffs: "信息密度高，需要理解阶段模型；内容资产需二次点击。",
          best: "多期并行、流程审计、运营值班"
        },
        {
          id: "cdw-c",
          name: "C · 门禁",
          tag: "Decision-first",
          mode: "决策队列 + 内容上下文",
          concept: "首屏只回答“现在需要你决定什么”：每条门禁展开为什么、影响、证据与处理后；内容包作为右侧上下文。",
          moves: [
            "决策按风险排序，高风险置顶并给出阻断范围",
            "处理一条后动态生成下一条门禁（审批 → 排期）",
            "平台全貌收进上下文卡的二次入口",
            "不把 OAuth/扫码/DNS 无条件提升为首屏主视觉"
          ],
          tradeoffs: "内容资产与平台全貌需要二次点击；不适合作为唯一发布视图。",
          best: "阻塞处理、值班响应、审批人"
        }
      ],
      reco: { pick: "A", text: "默认发布台推荐 A；多期并行与流程审计用 B；阻塞处置用 C。" }
    }
  };

  const state = {
    product: params.get("product") === "cdw" ? "cdw" : "aso",
    candidate: params.get("candidate") || "aso-a",
    mode: ["single", "compare", "grid"].includes(params.get("mode")) ? params.get("mode") : "single",
    vp: ["1440", "1024", "768", "390"].includes(params.get("vp")) ? params.get("vp") : "1440",
    state: ["normal", "zero", "busy", "blocked", "error"].includes(params.get("state")) ? params.get("state") : "normal",
    theme: params.get("theme") === "dark" ? "dark" : "light"
  };

  let checks = null;
  let reviews = null;

  const els = {
    topContext: document.getElementById("topContext"),
    productFact: document.getElementById("productFact"),
    candidateList: document.getElementById("candidateList"),
    recoText: document.getElementById("recoText"),
    stageCanvas: document.getElementById("stageCanvas"),
    frameSingle: document.getElementById("frameSingle"),
    frameCompare: document.getElementById("frameCompare"),
    frameGrid: document.getElementById("frameGrid"),
    frameName: document.getElementById("frameName"),
    frameViewport: document.getElementById("frameViewport"),
    candidateFrame: document.getElementById("candidateFrame"),
    compareName: document.getElementById("compareName"),
    compareViewport: document.getElementById("compareViewport"),
    compareFrame: document.getElementById("compareFrame"),
    originalImg: document.getElementById("originalImg"),
    originalNote: document.getElementById("originalNote"),
    sizeLabel: document.getElementById("sizeLabel"),
    panelTitle: document.getElementById("panelTitle"),
    panelMode: document.getElementById("panelMode"),
    panelBody: document.getElementById("panelBody")
  };

  function product() { return PRODUCTS[state.product]; }
  function candidate() { return product().candidates.find((c) => c.id === state.candidate) || null; }
  function size() { return state.vp === "1440" ? [1440, 900] : state.vp === "1024" ? [1024, 768] : state.vp === "768" ? [768, 1024] : [390, 844]; }

  function syncUrl() {
    const p = new URLSearchParams();
    p.set("product", state.product);
    p.set("candidate", state.candidate);
    p.set("mode", state.mode);
    p.set("vp", state.vp);
    p.set("state", state.state);
    p.set("theme", state.theme);
    history.replaceState(null, "", `?${p.toString()}`);
  }

  function candidateUrl(id, withTheme = true) {
    return `/candidates/${id}.html?state=${state.state}${withTheme ? `&theme=${state.theme}` : ""}`;
  }

  function renderRail() {
    document.querySelectorAll("[data-product]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.product === state.product);
      b.onclick = () => {
        state.product = b.dataset.product;
        state.candidate = PRODUCTS[state.product].candidates[0].id;
        state.mode = "single";
        renderAll();
      };
    });
    els.productFact.textContent = product().fact;
    const items = [{ id: "original", name: "原版 · 基线", tag: "Baseline", mode: "截图与问题清单" }, ...product().candidates];
    els.candidateList.innerHTML = items
      .map((c) => {
        const active = c.id === state.candidate;
        return `<button class="cand${active ? " is-active" : ""}" data-cand="${c.id}">
          <span class="cand-top"><span class="cand-name">${c.name}</span><span class="cand-tag">${c.tag}</span>${active ? '<span class="cand-badge">当前</span>' : ""}</span>
          <span class="cand-mode">${c.mode}</span>
        </button>`;
      })
      .join("");
    els.candidateList.querySelectorAll("[data-cand]").forEach((b) => {
      b.onclick = () => {
        state.candidate = b.dataset.cand;
        renderAll();
      };
    });
    const r = product().reco;
    els.recoText.innerHTML = `<p class="reco">推荐 <strong>${r.pick}</strong>。${r.text}</p>`;
  }

  function renderTop() {
    const c = candidate();
    els.topContext.innerHTML = `<strong>${product().name}</strong> · ${product().archetype} · ${c ? c.name + " / " + c.tag : "原版基线"}`;
  }

  function renderStage() {
    els.frameSingle.hidden = true;
    els.frameCompare.hidden = true;
    els.frameGrid.hidden = true;
    els.stageCanvas.querySelectorAll(".original-only").forEach((n) => n.remove());

    if (state.candidate === "original") {
      const [vw, vh] = size();
      const src = product().original[vw <= 390 ? "390" : "1440"];
      const wrap = document.createElement("div");
      wrap.className = "original-only";
      wrap.innerHTML = `<div class="frame-label"><span>原版 · ${vw <= 390 ? "390" : "1440"} 基线截图</span><span class="frame-note">来自真实运行页面</span></div><img src="${src}" alt="原版截图">`;
      els.stageCanvas.appendChild(wrap);
      els.sizeLabel.textContent = `${vw} × ${vh}`;
      return;
    }

    const [vw, vh] = size();
    els.sizeLabel.textContent = `${vw} × ${vh}`;
    const c = candidate();

    if (state.mode === "single") {
      els.frameSingle.hidden = false;
      els.frameName.textContent = `${c.name} · ${c.tag}`;
      els.candidateFrame.src = candidateUrl(c.id);
      els.candidateFrame.style.width = `${vw}px`;
      els.candidateFrame.style.height = `${vh}px`;
      requestAnimationFrame(fitSingle);
    } else if (state.mode === "compare") {
      els.frameCompare.hidden = false;
      els.compareName.textContent = `${c.name} · ${c.tag}`;
      els.originalImg.src = product().original[vw <= 390 ? "390" : "1440"];
      els.originalNote.textContent = `${vw <= 390 ? "390 × 844" : "1440 × 900"} 基线`;
      els.compareFrame.src = candidateUrl(c.id);
      els.compareFrame.style.width = `${vw}px`;
      els.compareFrame.style.height = `${vh}px`;
      requestAnimationFrame(fitCompare);
    } else {
      els.frameGrid.hidden = false;
      els.frameGrid.innerHTML = product().candidates
        .map((cand) => `<div class="grid-col">
          <div class="grid-label"><span>${cand.name}</span><span>${cand.tag}</span></div>
          <div class="frame-viewport" data-vw="${vw}" data-vh="${vh}">
            <iframe src="${candidateUrl(cand.id)}" title="${cand.name}" style="width:${vw}px;height:${vh}px"></iframe>
          </div>
        </div>`)
        .join("");
      requestAnimationFrame(fitGrid);
    }
  }

  function fitBox(container, vw, vh, maxH) {
    const iframe = container.querySelector("iframe");
    if (!iframe) return;
    const cw = container.clientWidth;
    const ch = maxH || container.clientHeight;
    const scale = Math.min(cw / vw, ch / vh, 1);
    container.style.width = `${Math.round(vw * scale)}px`;
    container.style.height = `${Math.round(vh * scale)}px`;
    iframe.style.transform = `scale(${scale})`;
    iframe.style.transformOrigin = "top left";
    iframe.style.width = `${vw}px`;
    iframe.style.height = `${vh}px`;
  }

  function fitSingle() {
    const [vw, vh] = size();
    const avail = els.stageCanvas.clientHeight - 54;
    fitBox(els.frameViewport, vw, vh, avail);
    els.frameViewport.style.margin = "0 auto";
  }

  function fitCompare() {
    const [vw, vh] = size();
    const avail = els.stageCanvas.clientHeight - 54;
    fitBox(els.compareViewport, vw, vh, avail);
  }

  function fitGrid() {
    const [vw, vh] = size();
    const avail = els.stageCanvas.clientHeight - 70;
    els.frameGrid.querySelectorAll(".frame-viewport").forEach((box) => fitBox(box, vw, vh, avail));
  }

  function renderPanel() {
    const c = candidate();
    if (!c) {
      els.panelTitle.textContent = "原版 · 基线";
      els.panelMode.textContent = "真实运行页面截图";
      els.panelBody.innerHTML = `
        <section class="panel-section"><div class="p-label">已确认的问题</div><ul>
          <li>零值 KPI 占据首屏：${state.product === "aso" ? "4 张 159px 零卡" : "6 张 114px 零卡"}。</li>
          <li>${state.product === "aso" ? "空置三列关联区 576px 高，收件箱永久加载中。" : "平台 OAuth/扫码/DNS 配置压过内容对象。"}</li>
          <li>${state.product === "aso" ? "同屏 3 个 primary；裸显 profile_label。" : "5 个同色 primary；白字蓝底对比度 3.0:1。"}</li>
          <li>样式来自手工复制，未锁定发布版本。</li>
        </ul></section>
        <section class="panel-section"><div class="p-label">截图证据</div>
          <div class="evidence-strip">
            <a href="${product().original["1440"]}" target="_blank" rel="noopener"><img loading="lazy" src="${product().original["1440"]}" alt="原版 1440"><span>原版 · 1440</span></a>
            <a href="${product().original["390"]}" target="_blank" rel="noopener"><img loading="lazy" src="${product().original["390"]}" alt="原版 390"><span>原版 · 390</span></a>
          </div>
        </section>
        <section class="panel-section"><div class="p-label">说明</div><p>原版不是候选，只作为对照基线。三张新方向均使用同一份业务夹具与 V3 Foundation。</p></section>`;
      return;
    }
    els.panelTitle.textContent = `${c.name} · ${c.tag}`;
    els.panelMode.textContent = `${c.mode} · ${product().archetype}`;

    const key = c.id;
    const chk = checks && checks[key];
    const rev = reviews && reviews[key];
    els.panelBody.innerHTML = `
      <section class="panel-section"><div class="p-label">设计概念</div><p>${c.concept}</p></section>
      <section class="panel-section"><div class="p-label">关键动作</div><ul>${c.moves.map((m) => `<li>${m}</li>`).join("")}</ul></section>
      <section class="panel-section"><div class="p-label">取舍</div><p>${c.tradeoffs}</p></section>
      <section class="panel-section"><div class="p-label">自动检测</div>
        <div class="check-line"><span>真实浏览器渲染</span><span class="val ${chk ? "ok" : ""}">${chk ? "已采集" : "待运行"}</span></div>
        <div class="check-line"><span>控制台错误 / 横向溢出</span><span class="val ${chk ? (chk.issues === 0 ? "ok" : "bad") : ""}">${chk ? chk.issues + " 项" : "待运行"}</span></div>
        <div class="check-line"><span>功能文字 &lt; 11px</span><span class="val ${chk ? (chk.smallText === 0 ? "ok" : "bad") : ""}">${chk ? chk.smallText + " 处" : "待运行"}</span></div>
        <div class="check-line"><span>对比度不足</span><span class="val ${chk ? (chk.contrast === 0 ? "ok" : "bad") : ""}">${chk ? chk.contrast + " 处" : "待运行"}</span></div>
        <div class="check-line"><span>Impeccable 反模式</span><span class="val ${rev ? "" : ""}">${(rev && rev.detector) || (chk && chk.detector) || "待运行"}</span></div>
      </section>
      <section class="panel-section"><div class="p-label">截图证据</div>
        <div class="evidence-strip">
          <a href="/design-review/evidence/${key}-1440.png" target="_blank" rel="noopener"><img loading="lazy" src="/design-review/evidence/${key}-1440.png" alt="${c.name} 1440"><span>1440 · normal</span></a>
          <a href="/design-review/evidence/${key}-390.png" target="_blank" rel="noopener"><img loading="lazy" src="/design-review/evidence/${key}-390.png" alt="${c.name} 390"><span>390 · normal</span></a>
          ${key.startsWith("cdw-") ? `<a href="/design-review/evidence/cdw-a-approval.png" target="_blank" rel="noopener"><img loading="lazy" src="/design-review/evidence/cdw-a-approval.png" alt="审批对话框"><span>审批流程 · 1440</span></a>` : ""}
        </div>
      </section>
      <section class="panel-section"><div class="p-label">独立评审</div>
        <div class="score-row"><span>首屏主对象清晰</span><strong>${rev ? rev.scores.object : "待评审"}</strong></div>
        <div class="score-row"><span>主动作清晰</span><strong>${rev ? rev.scores.action : "待评审"}</strong></div>
        <div class="score-row"><span>信息密度</span><strong>${rev ? rev.scores.density : "待评审"}</strong></div>
        <div class="score-row"><span>品牌与视觉品质</span><strong>${rev ? rev.scores.brand : "待评审"}</strong></div>
        <div class="score-row"><span>中文排版</span><strong>${rev ? rev.scores.typography : "待评审"}</strong></div>
        <div class="score-row"><span>总分（10）</span><strong>${rev ? rev.scores.total : "—"}</strong></div>
        ${rev ? `<p style="margin-top:6px">${rev.summary}</p>` : `<p style="margin-top:6px">独立评审尚未运行。不把自检当审美结论。</p>`}
      </section>
      <section class="panel-section"><div class="p-label">适用</div><p>${c.best}</p></section>
      <div class="reco-box"><strong>推荐</strong><p>${product().reco.text}</p></div>`;
  }

  function renderControls() {
    document.querySelectorAll("[data-mode]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.mode === state.mode);
      b.onclick = () => { state.mode = b.dataset.mode; renderAll(); };
    });
    document.querySelectorAll("[data-vp]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.vp === state.vp);
      b.onclick = () => { state.vp = b.dataset.vp; renderAll(); };
    });
    document.querySelectorAll("[data-theme]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.theme === state.theme);
      b.onclick = () => { state.theme = b.dataset.theme; renderAll(); };
    });
    document.getElementById("stateSel").value = state.state;
    document.getElementById("stateSel").onchange = (e) => { state.state = e.target.value; renderAll(); };
    document.getElementById("openFull").onclick = () => {
      if (state.candidate === "original") return;
      window.open(candidateUrl(state.candidate), "_blank", "noopener");
    };
    const approval = document.getElementById("approvalLink");
    const isCdwCandidate = state.product === "cdw" && state.candidate.startsWith("cdw-");
    approval.hidden = !isCdwCandidate;
    if (isCdwCandidate) {
      approval.href = `/candidates/${state.candidate}.html?state=normal&approval=1&theme=${state.theme}`;
    }
  }

  function renderAll() {
    if (!PRODUCTS[state.product].candidates.some((c) => c.id === state.candidate) && state.candidate !== "original") {
      state.candidate = PRODUCTS[state.product].candidates[0].id;
    }
    syncUrl();
    renderRail();
    renderTop();
    renderControls();
    renderStage();
    renderPanel();
  }

  document.getElementById("copyBtn").onclick = async () => {
    const c = candidate();
    const text = c
      ? `Mayf3 Design Intelligence V3\n产品：${product().name}\n方向：${c.name} / ${c.tag}\n模式：${c.mode}\n状态：${state.state} · ${state.vp} · ${state.theme}\n概念：${c.concept}`
      : `Mayf3 Design Intelligence V3\n产品：${product().name}\n对照：原版基线`;
    try {
      await navigator.clipboard.writeText(text);
      document.getElementById("copyBtn").textContent = "已复制";
      setTimeout(() => (document.getElementById("copyBtn").textContent = "复制摘要"), 1400);
    } catch (e) {}
  };

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,select,textarea")) return;
    const list = product().candidates;
    const idx = list.findIndex((c) => c.id === state.candidate);
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      const i = Number(e.key) - 1;
      if (list[i]) { state.candidate = list[i].id; renderAll(); }
    } else if (e.key.toLowerCase() === "s") { state.mode = "single"; renderAll(); }
    else if (e.key.toLowerCase() === "c") { state.mode = "compare"; renderAll(); }
    else if (e.key.toLowerCase() === "g") { state.mode = "grid"; renderAll(); }
    else if (e.key.toLowerCase() === "j" && idx < list.length - 1) { state.candidate = list[idx + 1].id; renderAll(); }
    else if (e.key.toLowerCase() === "k" && idx > 0) { state.candidate = list[idx - 1].id; renderAll(); }
  });

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.mode === "single") fitSingle();
      else if (state.mode === "compare") fitCompare();
      else if (state.mode === "grid") fitGrid();
    }, 120);
  });

  Promise.all([
    fetch("/design-review/checks.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("/design-review/reviews.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)
  ]).then(([c, r]) => {
    checks = c;
    reviews = r;
    renderPanel();
  });

  renderAll();
})();

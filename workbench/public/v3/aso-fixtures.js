/* ASO design-preview fixtures. Synthetic, consistent across the three directions.
   No external calls; no production data. */
(function () {
  const baseDecisions = [
    {
      id: "H-1042",
      title: "把「登录页错误处理」的审查结论回传 ZCode",
      why: "远端审查已完成 2 小时，本地会话正在等待结论继续下一轮。",
      state: "needs_decision",
      stateLabel: "等待你回传",
      tone: "attention",
      risk: "中",
      age: "2 小时",
      owner: "你",
      source: { kind: "session", label: "ZCode · agent-console", id: "S-8821", detail: "本地会话 · 3 轮 · 最后活动 16:04" },
      remote: { label: "ChatGPT · 登录页错误处理审查", id: "C-7731", provider: "ChatGPT", detail: "4 条结论 · 2 个阻断项" },
      confidence: null,
      evidence: [
        "审查结论：2 个阻断项（token 过期未提示、错误文案丢失上下文）",
        "建议：先修阻断项，再进入视觉回归",
        "原始回复 4,812 字 · 已结构化解析"
      ],
      consequence: "回传后结论会写入本地会话，并生成一条交付记录；不会触发远端执行。",
      primary: "确认回传",
      secondary: ["查看完整结论", "暂不处理"],
      actions: [
        { id: "deliver", label: "确认回传", kind: "primary" },
        { id: "open-remote", label: "打开远端对话", kind: "quiet" }
      ],
      timeline: [
        { time: "14:02", text: "从本地会话创建交接" },
        { time: "14:06", text: "你授权发送任务包" },
        { time: "15:58", text: "远端返回审查结论" },
        { time: "16:04", text: "结构化解析完成，等待回传" }
      ],
      payload: "{\n  \"task\": \"review\",\n  \"session\": \"S-8821\",\n  \"requirements\": \"检查登录页错误处理与 token 过期提示\"\n}"
    },
    {
      id: "H-1041",
      title: "确认「发布脚本失败」本地会话与远端对话的关联",
      why: "匹配置信度 0.92，尚未人工确认；确认前不会启用自动交接。",
      state: "needs_association",
      stateLabel: "待确认关联",
      tone: "info",
      risk: "低",
      age: "18 分钟",
      owner: "你",
      source: { kind: "session", label: "Codex · release-scripts", id: "S-8790", detail: "本地会话 · 最后活动 16:12" },
      remote: { label: "ChatGPT · 发布脚本 exit 1", id: "C-7719", provider: "ChatGPT", detail: "远端对话 · 6 条消息" },
      confidence: 0.92,
      evidence: [
        "本地最后一条消息与远端首条消息共享错误码 E_PIPE 与文件名 publish.sh",
        "两边时间相差 4 分钟，方向一致",
        "无其他候选会话达到 0.8 以上"
      ],
      consequence: "确认后只建立关联；发送任务仍需单独授权。",
      primary: "确认关联",
      secondary: ["查看匹配证据", "标记为不相关"],
      actions: [
        { id: "bind", label: "确认关联", kind: "primary" },
        { id: "reject", label: "不相关", kind: "quiet" }
      ],
      timeline: [
        { time: "16:12", text: "Chrome Bridge 同步到新标签页" },
        { time: "16:12", text: "自动匹配置信度 0.92" }
      ],
      payload: "{\n  \"local_session\": \"S-8790\",\n  \"remote_thread\": \"C-7719\",\n  \"signals\": [\"E_PIPE\", \"publish.sh\", \"4m\"]\n}"
    },
    {
      id: "H-1039",
      title: "Bilibili 适配器连续失败，是否重试",
      why: "两次尝试均在扫码后返回授权令牌过期（token expired）；继续自动重试只会重复失败。",
      state: "failed",
      stateLabel: "失败 · 待决定",
      tone: "danger",
      risk: "高",
      age: "46 分钟",
      owner: "你",
      source: { kind: "adapter", label: "Bilibili · biliup 1.3.5", id: "A-204", detail: "第三方客户端 · SHA256 固定" },
      remote: { label: "B 站创作者后台", id: "—", provider: "Bilibili", detail: "需要本人重新扫码" },
      confidence: null,
      evidence: [
        "尝试 1：16:02 失败 · 授权令牌过期",
        "尝试 2：16:21 失败 · 授权令牌过期",
        "未产生任何发布动作，远端无内容"
      ],
      consequence: "重试前需要重新扫码；已有发布包与审批记录不受影响。",
      primary: "重新扫码",
      secondary: ["查看失败日志", "跳过 B 站"],
      actions: [
        { id: "relogin", label: "重新扫码", kind: "primary" },
        { id: "skip", label: "跳过该平台", kind: "quiet" }
      ],
      timeline: [
        { time: "15:58", text: "任务进入队列" },
        { time: "16:02", text: "第一次尝试失败" },
        { time: "16:21", text: "第二次尝试失败，自动重试已停止" }
      ],
      payload: "{\n  \"adapter\": \"bilibili_biliup\",\n  \"attempts\": 2,\n  \"last_error\": \"token expired\"\n}"
    },
    {
      id: "H-1036",
      title: "Pilot 交付状态仍为 UNKNOWN，需要核对远端",
      why: "远端已接受请求，但没有回读证据；系统不会把 UNKNOWN 当作成功。",
      state: "unknown",
      stateLabel: "未知 · 待核对",
      tone: "unknown",
      risk: "中",
      age: "1 小时",
      owner: "你",
      source: { kind: "session", label: "ZCode · pilot-delivery", id: "S-8755", detail: "本地会话 · 已暂停等待" },
      remote: { label: "Gemini · Pilot 交付", id: "C-7702", provider: "Gemini", detail: "远端页面不可读" },
      confidence: null,
      evidence: [
        "提交时间 15:31，未收到完成信号",
        "远端页面元素结构与适配器预期不一致",
        "本地没有回读记录"
      ],
      consequence: "核对只读取远端状态；确认未发送后可重新提交，不会重复投递。",
      primary: "核对远端",
      secondary: ["标记未发送", "查看适配器日志"],
      actions: [
        { id: "reconcile", label: "核对远端", kind: "primary" },
        { id: "not-sent", label: "标记未发送", kind: "quiet" }
      ],
      timeline: [
        { time: "15:31", text: "任务包提交到远端" },
        { time: "15:46", text: "等待回读超时" },
        { time: "15:46", text: "状态置为 UNKNOWN" }
      ],
      payload: "{\n  \"delivery\": \"D-5521\",\n  \"state\": \"UNKNOWN\",\n  \"evidence\": null\n}"
    }
  ];

  const sessions = [
    { id: "S-8821", title: "agent-console · 登录页错误处理", provider: "ZCode", project: "agent-session-orchestrator", last: "16:04", policy: "ON_EXPLICIT_HANDOFF", autoDeliver: false, status: "waiting" },
    { id: "S-8790", title: "release-scripts · publish.sh exit 1", provider: "Codex", project: "creator-distribution", last: "16:12", policy: "MANUAL", autoDeliver: false, status: "active" },
    { id: "S-8775", title: "pilot-delivery · 交付回读", provider: "ZCode", project: "agent-session-orchestrator", last: "15:46", policy: "ON_TASK_COMPLETION", autoDeliver: true, status: "paused" },
    { id: "S-8760", title: "visual-audit · 截图基线", provider: "Codex", project: "mayf3-hybrid-workbench", last: "14:20", policy: "OFF", autoDeliver: false, status: "idle" }
  ];

  const remoteThreads = [
    { id: "C-7731", title: "登录页错误处理审查", provider: "ChatGPT", last: "15:58", messages: 6, matched: "S-8821", confidence: null, state: "已绑定" },
    { id: "C-7719", title: "发布脚本 exit 1", provider: "ChatGPT", last: "16:16", messages: 6, matched: "S-8790", confidence: 0.92, state: "待确认" },
    { id: "C-7702", title: "Pilot 交付", provider: "Gemini", last: "15:41", messages: 3, matched: "S-8775", confidence: 0.87, state: "待确认" },
    { id: "C-7698", title: "视觉审查：卡片层级", provider: "Gemini", last: "13:02", messages: 9, matched: null, confidence: null, state: "未关联" }
  ];

  const audit = [
    { time: "16:21", event: "bilibili.attempt.failed", detail: "token expired" },
    { time: "16:12", event: "association.proposed", detail: "S-8790 ↔ C-7719 · 0.92" },
    { time: "16:04", event: "handoff.response.captured", detail: "H-1042" },
    { time: "15:58", event: "handoff.response.received", detail: "H-1042" },
    { time: "15:46", event: "delivery.unknown", detail: "D-5521" },
    { time: "15:31", event: "handoff.sent", detail: "H-1036" }
  ];

  const matches = [
    { id: "M-01", local: "S-8790", remote: "C-7719", confidence: 0.92, signals: ["E_PIPE", "publish.sh", "时间差 4 分钟"], state: "proposed", risk: "低", note: "共享错误码与文件名；时间方向一致。" },
    { id: "M-02", local: "S-8775", remote: "C-7702", confidence: 0.87, signals: ["Pilot 交付", "任务包哈希", "同一截止时间"], state: "proposed", risk: "中", note: "任务包哈希一致，但远端页面结构变化，回读失败。" },
    { id: "M-03", local: "S-8821", remote: "C-7731", confidence: null, signals: ["人工确认", "审查结论"], state: "confirmed", risk: "低", note: "已由你确认；自动交接仅在此绑定内生效。" },
    { id: "M-04", local: "S-8760", remote: "C-7698", confidence: 0.61, signals: ["视觉审查", "卡片层级"], state: "ambiguous", risk: "中", note: "两个本地会话都提到卡片层级，无法唯一确定。" }
  ];

  function scenario(state) {
    const normal = {
      state: "normal",
      summary: { needsYou: 4, inProgress: 3, recent: 7, tokens: "62%", paused: false, bridge: "已连接", bridgeTone: "success" },
      decisions: baseDecisions,
      sessions,
      remoteThreads,
      matches,
      audit,
      banner: null
    };
    if (state === "zero") {
      return {
        state: "zero",
        summary: { needsYou: 0, inProgress: 0, recent: 7, tokens: "12%", paused: false, bridge: "已连接", bridgeTone: "success" },
        decisions: [],
        sessions: sessions.slice(0, 1),
        remoteThreads: remoteThreads.slice(0, 1),
        matches: matches.filter((m) => m.state === "confirmed"),
        audit: audit.slice(2, 4),
        banner: null,
        zeroLine: "今天没有需要你处理的事。最近一次回传在 2 小时前。",
        lastDelivered: "H-1031 · 播客封面方向审查 · 今天 14:20"
      };
    }
    if (state === "busy") {
      const extra = [
        {
          id: "H-1045",
          title: "对比两份 Gemini 审查结论，决定采用哪份",
          why: "两份结论在 token 过期处理上冲突：一份要求阻断发送，一份允许降级继续。",
          state: "needs_decision",
          stateLabel: "待你选择",
          tone: "attention",
          risk: "中",
          age: "6 分钟",
          owner: "你",
          source: { kind: "session", label: "ZCode · agent-console", id: "S-8821", detail: "本地会话 · 等待结论" },
          remote: { label: "Gemini · 登录页审查", id: "C-7728", provider: "Gemini", detail: "3 条结论 · 与 ChatGPT 冲突" },
          confidence: null,
          evidence: [
            "Gemini：token 过期时应阻断发送并要求重新授权",
            "ChatGPT：可降级为人工确认后继续",
            "两份结论都引用了同一段错误处理代码"
          ],
          consequence: "选定后会作为唯一结论写回本地会话，另一份标记为参考。",
          primary: "采用 Gemini 结论",
          secondary: ["并排查看两份结论", "暂不处理"],
          actions: [{ id: "deliver", label: "采用 Gemini 结论", kind: "primary" }],
          timeline: [
            { time: "16:18", text: "Gemini 返回审查结论" },
            { time: "16:22", text: "检测到与 ChatGPT 结论冲突" }
          ],
          payload: "{\n  \"session\": \"S-8821\",\n  \"verdicts\": [\"C-7728\", \"C-7731\"],\n  \"conflict\": \"token-expiry-policy\"\n}"
        },
        {
          id: "H-1044",
          title: "确认 3 个高置信关联候选",
          why: "Chrome Bridge 本轮同步到 3 个新标签页，置信度均高于 0.85，等待人工确认。",
          state: "needs_association",
          stateLabel: "待确认关联",
          tone: "info",
          risk: "低",
          age: "12 分钟",
          owner: "你",
          source: { kind: "session", label: "Chrome Bridge · 本轮同步", id: "B-221", detail: "3 个标签页" },
          remote: { label: "ChatGPT / Gemini · 3 段对话", id: "C-7719…", provider: "混合", detail: "置信度 0.85–0.94" },
          confidence: 0.9,
          evidence: [
            "3 个候选均有共享错误码或文件名",
            "无候选与其他本地会话冲突",
            "批量确认只建立关联，不发送任务"
          ],
          consequence: "确认后建立 3 条关联；发送仍需单独授权。",
          primary: "开始批量确认",
          secondary: ["查看匹配证据", "逐条处理"],
          actions: [{ id: "bind", label: "开始批量确认", kind: "primary" }],
          timeline: [
            { time: "16:16", text: "Chrome Bridge 同步 3 个标签页" },
            { time: "16:17", text: "自动匹配完成" }
          ],
          payload: "{\n  \"bridge\": \"B-221\",\n  \"candidates\": 3,\n  \"min_confidence\": 0.85\n}"
        },
        {
          id: "H-1043",
          title: "微信视频号扫码超时，是否重新打开浏览器",
          why: "独立 Chromium 窗口在 5 分钟内未完成扫码，已自动关闭；发布包本身已通过 QA。",
          state: "failed",
          stateLabel: "失败 · 待决定",
          tone: "danger",
          risk: "中",
          age: "24 分钟",
          owner: "你",
          source: { kind: "adapter", label: "微信视频号 · 独立 Chromium", id: "A-118", detail: "浏览器辅助 · 你本人扫码" },
          remote: { label: "视频号创作者页面", id: "—", provider: "微信视频号", detail: "未登录" },
          confidence: null,
          evidence: [
            "扫码窗口 16:01 打开，16:06 超时关闭",
            "未读取其他浏览器数据",
            "无发布动作发生"
          ],
          consequence: "重新打开窗口不会影响其他平台；扫码仍需你本人完成。",
          primary: "重新打开扫码",
          secondary: ["查看日志", "跳过视频号"],
          actions: [{ id: "relogin", label: "重新打开扫码", kind: "primary" }],
          timeline: [
            { time: "16:01", text: "打开独立浏览器窗口" },
            { time: "16:06", text: "扫码超时，窗口关闭" }
          ],
          payload: "{\n  \"adapter\": \"wechat_channels\",\n  \"mode\": \"browser_assisted\",\n  \"timeout\": 300\n}"
        },
        {
          id: "H-1040",
          title: "远端审查仍在运行，预计还需 12 分钟",
          why: "远端已确认接收任务，正在生成结论；当前无需操作，但你可以查看进度。",
          state: "unknown",
          stateLabel: "等待中",
          tone: "unknown",
          risk: "低",
          age: "32 分钟",
          owner: "你",
          source: { kind: "session", label: "Codex · release-scripts", id: "S-8790", detail: "本地会话 · 等待回复" },
          remote: { label: "ChatGPT · 发布脚本审查", id: "C-7722", provider: "ChatGPT", detail: "运行中 · 已 32 分钟" },
          confidence: null,
          evidence: [
            "远端已接收任务包",
            "最近一次心跳 16:28",
            "没有可回读的结论"
          ],
          consequence: "查看进度只读取状态；不会重复发送。",
          primary: "查看进度",
          secondary: ["打开远端对话"],
          actions: [{ id: "reconcile", label: "查看进度", kind: "primary" }],
          timeline: [
            { time: "15:58", text: "任务包发送成功" },
            { time: "16:28", text: "最近心跳" }
          ],
          payload: "{\n  \"handoff\": \"H-1040\",\n  \"remote_state\": \"RUNNING\"\n}"
        }
      ];
      return {
        ...normal,
        state: "busy",
        summary: { needsYou: 8, inProgress: 12, recent: 19, tokens: "87%", paused: true, bridge: "已连接", bridgeTone: "success" },
        decisions: [...extra, ...normal.decisions],
        matches: [
          ...matches,
          { id: "M-05", local: "S-8821", remote: "C-7728", confidence: 0.89, signals: ["登录页", "token 过期", "Gemini 审查"], state: "proposed", risk: "低", note: "共享 token 过期与登录页关键词。" },
          { id: "M-06", local: "S-8790", remote: "C-7722", confidence: 0.84, signals: ["publish.sh", "exit 1", "第二次审查"], state: "proposed", risk: "中", note: "同一会话的第二次远端审查，需决定是否合并。" }
        ],
        lead: "8 项待判断，其中 1 项高风险。建议先处理微信视频号扫码失败，再批量确认关联。"
      };
    }
    if (state === "blocked") {
      return {
        ...normal,
        state: "blocked",
        summary: { needsYou: 2, inProgress: 1, recent: 5, tokens: "73%", paused: false, bridge: "已断开", bridgeTone: "danger" },
        decisions: [
          { ...baseDecisions[2], risk: "高", age: "2 小时 14 分", why: "Bilibili 授权令牌已过期且扫码窗口已关闭；所有 B 站发布被阻塞，其他平台未受影响。" },
          { ...baseDecisions[3], risk: "高", age: "3 小时", why: "远端回读连续 3 次失败，适配器无法解析页面；UNKNOWN 不会自动变为成功。" }
        ],
        banner: { tone: "danger", title: "Chrome Bridge 已断开", body: "远端标签页同步暂停；本地会话与已有绑定不受影响。恢复桥接后可继续核对。" }
      };
    }
    if (state === "error") {
      return {
        ...normal,
        state: "error",
        summary: { needsYou: 4, inProgress: 3, recent: 7, tokens: "62%", paused: false, bridge: "连接失败", bridgeTone: "danger" },
        banner: { tone: "danger", title: "无法读取远端状态", body: "Chrome Bridge 返回 502。页面保留最后一次成功的快照（16:04），在此期间不要重复提交。" },
        stale: "16:04"
      };
    }
    return normal;
  }

  window.ASO = { scenario, sessions, remoteThreads, audit, now: "2026-11-29 16:30" };
})();

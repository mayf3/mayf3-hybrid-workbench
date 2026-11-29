/* CDW design-preview fixtures. Synthetic, consistent across the three directions.
   Clearly preview data: no production publication is claimed. */
(function () {
  const baseEpisodes = [
    {
      id: "EP59",
      releaseId: "ep59-7f3a",
      title: "第 59 期 · 当 AI 开始做实验",
      short: "当 AI 开始做实验",
      duration: "47:12",
      authorizer: "你",
      createdAt: "今天 09:20",
      stage: "QA",
      qa: "blocked",
      qaLabel: "QA 未通过",
      platforms: [
        { id: "youtube", name: "YouTube", account: "mayf3 studio", route: "API · Postiz", state: "ready", stateLabel: "可发布", evidence: "上次回读 11-22 18:40", tone: "success" },
        { id: "bilibili", name: "Bilibili", account: "未连接", route: "biliup 1.3.5 · 第三方", state: "auth", stateLabel: "需要重新扫码", evidence: "授权令牌过期（token expired）· 2 次失败", tone: "danger" },
        { id: "xiaoyuzhou", name: "小宇宙", account: "用AI搞学术", route: "人工辅助", state: "manual", stateLabel: "辅助发布就绪", evidence: "标题/简介/音频已准备", tone: "info" },
        { id: "wechat_channels", name: "微信视频号", account: "未连接", route: "独立浏览器", state: "scan", stateLabel: "等待扫码", evidence: "需你本人扫码", tone: "warning" },
        { id: "rss", name: "RSS / Apple / Spotify", account: "未配置", route: "RSS 托管", state: "config", stateLabel: "DNS 未配置", evidence: "media.mayf3.com 无记录", tone: "unknown" },
        { id: "xiaohongshu", name: "小红书", account: "人工", route: "人工辅助", state: "manual_unverified", stateLabel: "选择器未核实", evidence: "先人工，适配器待验证", tone: "unknown" },
        { id: "douyin", name: "抖音", account: "—", route: "开放平台", state: "blocked", stateLabel: "需企业资质", evidence: "个人账号不可发布", tone: "unknown" }
      ],
      assets: [
        { name: "音频母带", detail: "WAV · 48kHz · -16 LUFS", ok: true },
        { name: "视频 1080p", detail: "MP4 · H.264 · 47:12", ok: true },
        { name: "封面 3000×3000", detail: "未找到 · 需要补传", ok: false },
        { name: "节目简介", detail: "1,284 字 · 已校对", ok: true },
        { name: "章节", detail: "12 个章节 · 时间点已校验", ok: true },
        { name: "文字稿", detail: "已生成 · 待授权人确认", ok: true }
      ],
      qaChecks: [
        { name: "响度 -16 LUFS", ok: true },
        { name: "音频单声道兼容", ok: true },
        { name: "封面 3000×3000", ok: false },
        { name: "章节与时间点", ok: true },
        { name: "文字稿与简介", ok: true }
      ],
      approval: { state: "pending", phrase: "APPROVE ep59-7f3a", digest: "sha256:9f2c41d7…a8e0", human: "未记录" },
      attention: [
        {
          id: "A-1",
          title: "缺少 3000×3000 封面",
          why: "小宇宙与 Apple 要求方形封面；当前文件不存在。",
          impact: "阻断 QA 与审批，不影响其他已就绪平台单独测试。",
          impactLabel: "阻断 QA",
          tone: "danger",
          risk: "高",
          action: "补传封面",
          kind: "cover",
          evidence: ["资产清单中没有封面文件", "QA 5 项中 4 项通过", "小宇宙与 Apple 要求 3000×3000 方形封面"],
          after: "补传后重新检查 QA；通过后审批解锁。"
        },
        {
          id: "A-2",
          title: "Bilibili 授权已过期",
          why: "最近两次扫码均返回授权令牌过期（token expired）。",
          impact: "B 站无法发布；其他平台不受影响。",
          impactLabel: "阻断 Bilibili",
          tone: "danger",
          risk: "高",
          action: "重新扫码",
          kind: "bilibili",
          evidence: ["16:02 第一次尝试：授权令牌过期", "16:21 第二次尝试：授权令牌过期", "未发生任何发布动作"],
          after: "Bilibili 重新可发布；已有审批与内容包不受影响。"
        },
        {
          id: "A-3",
          title: "EP58 的 YouTube 回读未知",
          why: "EP58 已提交，但未取得可播放证据。",
          impact: "按规则显示为未知，不视为已发布。",
          impactLabel: "未验证",
          tone: "unknown",
          risk: "中",
          action: "核对远端",
          kind: "reconcile",
          evidence: ["EP58 于 11-22 18:52 提交", "没有回读记录", "状态保持 UNKNOWN"],
          after: "回读成功则标记已发布；否则保持未知。"
        },
        {
          id: "A-4",
          title: "RSS 托管域名无记录",
          why: "media.mayf3.com 当前 DNS 不解析。",
          impact: "Apple / Spotify 无法接入；不影响本地发布包。",
          impactLabel: "需配置",
          tone: "warning",
          risk: "中",
          action: "查看配置",
          kind: "rss",
          evidence: ["media.mayf3.com 无 A 记录", "Apple / Spotify 依赖 RSS", "本地发布包不受影响"],
          after: "记录配置待办；不会自动重试。"
        }
      ],
      tasks: [
        { id: "T-902", platform: "Bilibili", action: "发布 EP59", state: "FAILED", label: "失败 · 授权令牌过期", time: "今天 09:58", evidence: "2 次尝试" },
        { id: "T-903", platform: "小宇宙", action: "辅助发布 EP59", state: "READY", label: "等待人工", time: "今天 09:40", evidence: "素材已准备" }
      ],
      timeline: [
        { time: "09:20", text: "创建 Release Package ep59-7f3a" },
        { time: "09:34", text: "QA 检查：封面缺失，其余 4 项通过" },
        { time: "09:40", text: "小宇宙素材准备完成" },
        { time: "09:58", text: "Bilibili 尝试失败：token expired" },
        { time: "10:02", text: "YouTube 提交，等待回读" }
      ]
    },
    {
      id: "EP58",
      releaseId: "ep58-2b7c",
      title: "第 58 期 · 研究者的判断力",
      short: "研究者的判断力",
      duration: "52:08",
      authorizer: "你",
      createdAt: "11-22 14:10",
      stage: "PUBLISH",
      qa: "passed",
      qaLabel: "QA 通过",
      platforms: [
        { id: "youtube", name: "YouTube", account: "mayf3 studio", route: "API · Postiz", state: "published", stateLabel: "已发布 · 有回读", evidence: "11-22 18:40 回读通过", tone: "success" },
        { id: "bilibili", name: "Bilibili", account: "mayf3", route: "biliup 1.3.5", state: "submitted", stateLabel: "已提交 · 未验证", evidence: "无回读证据", tone: "unknown" },
        { id: "xiaoyuzhou", name: "小宇宙", account: "用AI搞学术", route: "人工辅助", state: "published", stateLabel: "已发布 · 人工确认", evidence: "11-23 10:12 人工确认", tone: "success" },
        { id: "wechat_channels", name: "微信视频号", account: "未连接", route: "独立浏览器", state: "not_started", stateLabel: "未开始", evidence: "—", tone: "unknown" }
      ],
      assets: [
        { name: "音频母带", detail: "WAV · 48kHz", ok: true },
        { name: "视频 1080p", detail: "MP4 · 52:08", ok: true },
        { name: "封面 3000×3000", detail: "cover-ep58.png", ok: true },
        { name: "节目简介", detail: "1,102 字", ok: true }
      ],
      qaChecks: [
        { name: "响度", ok: true },
        { name: "封面", ok: true },
        { name: "章节", ok: true },
        { name: "文字稿", ok: true }
      ],
      approval: { state: "approved", phrase: "APPROVE ep58-2b7c", digest: "sha256:1e77c0aa…91b2", human: "你 · 11-22 17:05" },
      attention: [],
      tasks: [
        { id: "T-880", platform: "YouTube", action: "发布 EP58", state: "PUBLISHED", label: "已发布 · 回读通过", time: "11-22 18:40", evidence: "视频可播放" },
        { id: "T-881", platform: "Bilibili", action: "发布 EP58", state: "SUBMITTED", label: "已提交 · 未验证", time: "11-22 18:52", evidence: "无回读" },
        { id: "T-882", platform: "小宇宙", action: "辅助发布 EP58", state: "PUBLISHED", label: "已发布 · 人工确认", time: "11-23 10:12", evidence: "人工确认" }
      ],
      timeline: [
        { time: "11-22 14:10", text: "创建 Release Package" },
        { time: "11-22 17:05", text: "人审批准" },
        { time: "11-22 18:40", text: "YouTube 回读通过" },
        { time: "11-23 10:12", text: "小宇宙人工确认发布" }
      ]
    },
    {
      id: "EP57",
      releaseId: "ep57-8d1e",
      title: "第 57 期 · 播客的第二次生命",
      short: "播客的第二次生命",
      duration: "44:31",
      authorizer: "你",
      createdAt: "11-15 11:00",
      stage: "FAILED",
      qa: "passed",
      qaLabel: "QA 通过",
      platforms: [
        { id: "youtube", name: "YouTube", account: "mayf3 studio", route: "API · Postiz", state: "failed", stateLabel: "失败 · 配额", evidence: "API quota exceeded", tone: "danger" }
      ],
      assets: [{ name: "音频母带", detail: "WAV", ok: true }],
      qaChecks: [{ name: "响度", ok: true }, { name: "封面", ok: true }],
      approval: { state: "approved", phrase: "APPROVE ep57-8d1e", digest: "sha256:7a41…", human: "你 · 11-15 12:20" },
      attention: [{ id: "A-5", title: "YouTube 发布失败：配额超限", why: "API quota exceeded，重试仍会失败。", impact: "该期未发布；可改用人工上传。", tone: "danger", risk: "中", action: "查看失败", kind: "reconcile" }],
      tasks: [{ id: "T-850", platform: "YouTube", action: "发布 EP57", state: "FAILED", label: "失败 · 配额", time: "11-15 13:02", evidence: "API quota" }],
      timeline: [{ time: "11-15 13:02", text: "YouTube 返回 quota exceeded" }]
    }
  ];

  const evidenceByEpisode = {
    EP59: {
      youtube: { link: null, contentId: null, readbackAt: null, status: "未提交", hash: null, source: "Postiz API（预览）", integrity: "none" },
      bilibili: { link: null, contentId: null, readbackAt: null, status: "失败 · 授权过期", hash: null, source: "biliup（预览）", integrity: "none" },
      xiaoyuzhou: { link: "https://example.com/preview/xiaoyuzhou-ep59", contentId: "PREVIEW-XZ-EP59", readbackAt: null, status: "人工确认待发布", hash: null, source: "人工辅助（预览）", integrity: "partial" },
      wechat_channels: { link: null, contentId: null, readbackAt: null, status: "未开始", hash: null, source: "独立浏览器（预览）", integrity: "none" },
      rss: { link: null, contentId: null, readbackAt: null, status: "未配置", hash: null, source: "RSS 托管（预览）", integrity: "none" }
    },
    EP58: {
      youtube: { link: "https://example.com/preview/youtube-ep58", contentId: "PREVIEW-YT-EP58", readbackAt: "2026-11-22 18:40", status: "已发布 · 回读通过", hash: "sha256:PREVIEW-EP58-YT", source: "Postiz API（预览）", integrity: "complete" },
      bilibili: { link: null, contentId: "PREVIEW-BILI-EP58", readbackAt: null, status: "已提交 · 未验证", hash: null, source: "biliup（预览）", integrity: "partial" },
      xiaoyuzhou: { link: "https://example.com/preview/xiaoyuzhou-ep58", contentId: "PREVIEW-XZ-EP58", readbackAt: "2026-11-23 10:12", status: "已发布 · 人工确认", hash: null, source: "人工确认（预览）", integrity: "manual" },
      wechat_channels: { link: null, contentId: null, readbackAt: null, status: "未开始", hash: null, source: "独立浏览器（预览）", integrity: "none" }
    },
    EP57: {
      youtube: { link: null, contentId: null, readbackAt: null, status: "失败 · 配额", hash: null, source: "Postiz API（预览）", integrity: "none" }
    }
  };
  baseEpisodes.forEach((ep) => { ep.evidence = evidenceByEpisode[ep.id] || {}; });

  function clone(ep) {
    return JSON.parse(JSON.stringify(ep));
  }

  function scenario(state) {
    const episodes = baseEpisodes.map(clone);
    const normal = {
      state: "normal",
      episodes,
      current: episodes[0],
      banner: null,
      summary: { releases: 3, pending: 1, published: 1, unknown: 1, blocked: 1 },
      catalogNote: "EP01–55 已归档；EP56 之后进入发布工作台。",
      lastScan: "今天 10:04"
    };
    if (state === "zero") {
      return {
        state: "zero",
        episodes: [],
        current: null,
        banner: null,
        summary: { releases: 0, pending: 0, published: 0, unknown: 0, blocked: 0 },
        catalogNote: "还没有 Release Package。输入期数开始。",
        lastScan: "今天 10:04"
      };
    }
    if (state === "busy") {
      const extra = ["EP56", "EP55", "EP54"].map((id, i) => {
        const ep = clone(baseEpisodes[1]);
        ep.id = id;
        ep.releaseId = `${id.toLowerCase()}-x${i}`;
        ep.title = `第 ${id.slice(2)} 期 · 归档节选 ${i + 1}`;
        ep.short = `归档节选 ${i + 1}`;
        ep.stage = i === 0 ? "APPROVE" : "PUBLISH";
        ep.qa = "passed";
        ep.qaLabel = "QA 通过";
        return ep;
      });
      return {
        ...normal,
        state: "busy",
        episodes: [...episodes, ...extra],
        summary: { releases: 6, pending: 3, published: 2, unknown: 2, blocked: 1 },
        banner: { tone: "info", title: "5 期内容在流水线中", body: "2 期待审批，1 期回读未知。批量操作只对已通过 QA 的包生效。" }
      };
    }
    if (state === "blocked") {
      return {
        ...normal,
        state: "blocked",
        banner: { tone: "danger", title: "EP59 被两个硬门禁阻塞", body: "封面缺失与 Bilibili 授权过期；QA 未通过前不能审批。RSS 域名未配置，不影响本地包。" },
        summary: { releases: 3, pending: 1, published: 1, unknown: 2, blocked: 2 }
      };
    }
    if (state === "error") {
      return {
        ...normal,
        state: "error",
        banner: { tone: "danger", title: "无法连接发布服务", body: "API 返回 502。页面显示最后一次成功快照（10:04），不要重复提交审批。" },
        stale: "10:04"
      };
    }
    return normal;
  }

  window.CDW = { scenario, now: "2026-11-29 16:30" };
})();

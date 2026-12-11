import { StatusBadge } from "@mayf3/ui-react";
import "./workflow-ops.css";

const lanes = [
  { id: "queued", label: "待处理", note: "已声明，等待执行窗口", intent: "info" as const, items: [["wf-204", "同步 workflow-ops 视图", "platform", "排队"], ["wf-201", "校验 provisioner 规格", "workbench", "排队"]] },
  { id: "running", label: "执行中", note: "当前有可观察的运行证据", intent: "warning" as const, items: [["wf-198", "生成声明式工作区包", "provisioner", "运行中"], ["wf-193", "检查路线登记一致性", "it-ops", "运行中"]] },
  { id: "attention", label: "需人工", note: "不自动改变状态或重启服务", intent: "danger" as const, items: [["wf-187", "确认 deployment_manifest", "owner", "待确认"]] },
  { id: "complete", label: "已完成", note: "保留回执与更新时间", intent: "success" as const, items: [["wf-180", "四泳道读视图验收", "canary", "已完成"], ["wf-176", "零新进程/端口检查", "it-ops", "已完成"]] },
];

const provisionerSpec = `workbench-provisioner:
  mode: declarative
  target: mayf3-hybrid-workbench
  route: /w/workflow-ops
  mutation: read-only
  process_policy: reuse-existing
  deployment_manifest: projects/workflow-ops/workbench.manifest.json
  updated_at: 2026-12-11T05:30:00.000Z`;

export function WorkflowOpsRoute() {
  return <main className="workflow-ops" aria-labelledby="workflow-ops-title">
    <header className="workflow-ops__header">
      <div><p className="workflow-ops__eyebrow">MAYF3 / WORKFLOW CONTROL</p><h1 id="workflow-ops-title">Workflow Ops</h1><p className="workflow-ops__lede">只读总控视图：看清执行位置、责任人和下一步，不在此页面改变运行状态。</p></div>
      <div className="workflow-ops__meta" aria-label="运行约束"><StatusBadge intent="success">只读</StatusBadge><StatusBadge intent="neutral">零新进程</StatusBadge><StatusBadge intent="neutral">零新端口</StatusBadge></div>
    </header>
    <section className="workflow-ops__summary" aria-label="总控摘要"><div><span>活跃工作流</span><strong>06</strong></div><div><span>当前告警</span><strong>01</strong></div><div><span>最近回执</span><strong>2m</strong></div><div><span>更新时间</span><strong>05:30 UTC</strong></div></section>
    <section className="workflow-ops__lanes" aria-label="四泳道工作流状态">{lanes.map((lane) => <section className="workflow-ops__lane" key={lane.id} aria-labelledby={`lane-${lane.id}`}><header className="workflow-ops__lane-header"><div><div className="workflow-ops__lane-title"><h2 id={`lane-${lane.id}`}>{lane.label}</h2><span>{lane.items.length}</span></div><p>{lane.note}</p></div><StatusBadge intent={lane.intent}>{lane.id === "attention" ? "人工" : lane.id === "running" ? "观察" : "稳定"}</StatusBadge></header><div className="workflow-ops__cards">{lane.items.map(([id, title, owner, state]) => <article className="workflow-ops__item" key={id}><div className="workflow-ops__item-top"><span className="workflow-ops__item-id">{id}</span><time>只读</time></div><h3>{title}</h3><dl><div><dt>责任</dt><dd>{owner}</dd></div><div><dt>状态</dt><dd>{state}</dd></div></dl></article>)}</div></section>)}</section>
    <section className="workflow-ops__details" aria-label="声明式部署规格"><div><p className="workflow-ops__eyebrow">DECLARATIVE SPEC</p><h2>workbench-provisioner</h2><p>规格只描述目标与回执，不创建新的进程、端口或权限边界。</p></div><pre aria-label="workbench-provisioner 声明式规格"><code>{provisionerSpec}</code></pre></section>
  </main>;
}

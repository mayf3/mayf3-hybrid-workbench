import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";

/**
 * Documentation-only sample for the V3.1.1 content presentation rules.
 * It shows the required three layers; it is not a production component.
 */
const meta: Meta = {
  title: "Design Review/V3.1.1 Content Presentation",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Human business label first; consequence and next action second; raw enum/error/hash in a folded, copyable evidence layer. UNKNOWN is never rendered as success.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const surface: CSSProperties = {
  minHeight: "100vh",
  padding: 32,
  background: "var(--mf-surface-canvas, #f2f2ed)",
  color: "var(--mf-text-primary, #1d211e)",
  fontFamily: "var(--mf-font-sans, 'Noto Sans SC', system-ui, sans-serif)",
};

const card: CSSProperties = {
  maxWidth: 720,
  padding: "18px 20px",
  borderTop: "1px solid var(--mf-line-strong, #b9b6ac)",
  borderBottom: "1px solid var(--mf-line, #d9d5ca)",
  display: "grid",
  gap: 8,
};

const tag = (tone: string): CSSProperties => ({
  display: "inline-flex",
  width: "fit-content",
  padding: "2px 7px",
  border: `1px solid ${tone}`,
  borderRadius: 2,
  fontSize: 11,
  lineHeight: 1.4,
});

const raw: CSSProperties = {
  marginTop: 4,
  fontFamily: "var(--mf-font-mono, ui-monospace, monospace)",
  fontSize: 11,
  color: "var(--mf-text-muted, #6d736d)",
  overflowWrap: "anywhere",
};

export const Layers: Story = {
  render: () => (
    <div style={surface}>
      <p style={{ margin: "0 0 20px", fontSize: 12, color: "var(--mf-text-muted, #6d736d)" }}>
        三层呈现 · 业务含义优先，原始证据保留
      </p>
      <section style={card}>
        <strong style={{ fontSize: 15 }}>真人补录待完成</strong>
        <span style={{ fontSize: 13, lineHeight: 1.65, color: "var(--mf-text-secondary, #4b514b)" }}>
          QA 未放行；审批不可用。先完成真人补录并重新签收 QA，不能把缺失当作通过。
        </span>
        <details>
          <summary style={{ fontSize: 11.5, color: "var(--mf-text-muted, #6d736d)", cursor: "pointer" }}>
            原始状态
          </summary>
          <code style={raw}>PENDING_REAL_VOICE_RERECORD · release_eligible=false</code>
        </details>
      </section>
      <section style={card}>
        <strong style={{ fontSize: 15 }}>平台就绪 ≠ 内容可以发布</strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 12 }}>
          <span style={tag("#6d736d")}>平台就绪 1/10</span>
          <span style={tag("#9a5a4b")}>内容资格 QA 未通过</span>
        </div>
        <span style={{ fontSize: 13, lineHeight: 1.65, color: "var(--mf-text-secondary, #4b514b)" }}>
          平台账号或适配器就绪，只说明管道可用；本期能否审批仍由 QA 和授权决定。
        </span>
      </section>
      <section style={card}>
        <strong style={{ fontSize: 15 }}>UNKNOWN 保持未知</strong>
        <span style={{ fontSize: 13, lineHeight: 1.65, color: "var(--mf-text-secondary, #4b514b)" }}>
          未取得 QA 签收记录；审批与排期保持不可用。核对只读，不会把 UNKNOWN 变成成功。
        </span>
        <code style={raw}>release_eligible = 未取得</code>
      </section>
      <section style={card}>
        <strong style={{ fontSize: 15 }}>资产字段分离</strong>
        <span style={{ fontSize: 13, color: "var(--mf-text-secondary, #4b514b)" }}>
          时长 46:30 · 192 kbps · 63.9 MB
        </span>
        <code style={raw}>SHA e0a87338ecb4536252633594c245aa758…（可复制完整值）</code>
      </section>
    </div>
  ),
};

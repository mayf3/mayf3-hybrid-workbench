import type { Meta, StoryObj } from "@storybook/react-vite";
import { WorkflowOpsRoute } from "./WorkflowOps";

const meta = {
  title: "Embedded/Workflow Ops",
  component: WorkflowOpsRoute,
  parameters: { layout: "fullscreen", docs: { description: { component: "只读四泳道总控视图；嵌入入口为 /w/workflow-ops。" } } },
} satisfies Meta<typeof WorkflowOpsRoute>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Overview: Story = {};

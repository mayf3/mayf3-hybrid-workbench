import type { Meta, StoryObj } from "@storybook/react-vite";

/**
 * The V3 design review console. It is served as a static page from
 * `workbench/public/design-review/` so candidates and the console share one
 * origin (iframes, viewport switching, state/theme query params).
 */
const meta: Meta = {
  title: "Design Review/V3 Console",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Product/candidate/viewport/state/theme switcher with side-by-side originals. Served from public/design-review; the story is a full-viewport iframe so the console keeps its own layout.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Console: Story = {
  render: () => (
    <iframe
      title="Mayf3 Design Review V3"
      src="/design-review/"
      style={{ border: 0, width: "100vw", height: "100vh", display: "block" }}
    />
  ),
};

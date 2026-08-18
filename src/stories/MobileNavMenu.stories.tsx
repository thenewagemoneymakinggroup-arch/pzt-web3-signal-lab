import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent, within } from "storybook/test";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { withRouter } from "./router-decorator";

const meta = {
  title: "Layout/Navigation/MobileNavMenu",
  component: MobileNavMenu,
  parameters: {
    // Scope axe to the whole body so the portalled sheet panel is audited too.
    a11y: { test: "error", context: "body" },
    docs: {
      description: {
        component:
          "Hamburger menu panel for mobile. Traps focus, closes on Escape, and returns focus to the toggle button. The toggle is hidden at `lg` and up. The Accessibility panel runs axe-core on every story, including the open panel.",
      },
    },
  },

} satisfies Meta<typeof MobileNavMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const render = (path: string) => () =>
  withRouter(
    <div className="flex h-14 items-center gap-3 border-b border-border px-3">
      <MobileNavMenu />
      <span className="text-sm text-muted-foreground">Header slot</span>
    </div>,
    path,
  );

export const ClosedSmallPhone320: Story = {
  name: "Closed — 320px",
  parameters: { viewport: { value: "smallPhone320" } },
  render: render("/"),
};

export const ClosedPhone375: Story = {
  name: "Closed — 375px",
  parameters: { viewport: { value: "phone375" } },
  render: render("/"),
};

export const ClosedTablet768: Story = {
  name: "Closed — 768px",
  parameters: { viewport: { value: "tablet768" } },
  render: render("/"),
};

export const HiddenOnDesktop: Story = {
  name: "Toggle hidden at lg and up (1440px)",
  parameters: { viewport: { value: "desktop1440" } },
  render: render("/"),
};

export const OpenPanelPhone375: Story = {
  name: "Open panel — 375px",
  parameters: { viewport: { value: "phone375" } },
  render: render("/"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /open navigation menu/i }));
  },
};

export const OpenPanelSmallPhone320: Story = {
  name: "Open panel — 320px",
  parameters: { viewport: { value: "smallPhone320" } },
  render: render("/positions"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /open navigation menu/i }));
  },
};

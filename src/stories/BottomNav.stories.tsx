import type { Meta, StoryObj } from "@storybook/react-vite";
import { BottomNav } from "@/components/layout/BottomNav";
import { withRouter } from "./router-decorator";

const meta = {
  title: "Layout/Navigation/BottomNav (mobile)",
  component: BottomNav,
  parameters: {
    a11y: { test: "error", element: "nav[aria-label='Primary (mobile)']" },
    docs: {
      description: {
        component:
          "Fixed mobile bottom navigation with safe-area padding. Hidden at or above the `lg` (1024px) breakpoint. The Accessibility panel runs axe-core on every story.",
      },
    },
  },

} satisfies Meta<typeof BottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

const render = (path: string) => () => withRouter(<BottomNav />, path);

export const SmallPhone320: Story = {
  name: "Small phone 320px",
  parameters: { viewport: { value: "smallPhone320" } },
  render: render("/"),
};

export const Phone375: Story = {
  name: "Phone 375px",
  parameters: { viewport: { value: "phone375" } },
  render: render("/"),
};

export const Phone414: Story = {
  name: "Phone 414px",
  parameters: { viewport: { value: "phone414" } },
  render: render("/"),
};

export const Tablet768: Story = {
  name: "Tablet 768px",
  parameters: { viewport: { value: "tablet768" } },
  render: render("/"),
};

export const ActiveDiscoverRoute: Story = {
  name: "Active route: /discover (375px)",
  parameters: { viewport: { value: "phone375" } },
  render: render("/discover"),
};

export const HiddenOnDesktop: Story = {
  name: "Hidden at lg and up (1440px)",
  parameters: { viewport: { value: "desktop1440" } },
  render: render("/"),
};

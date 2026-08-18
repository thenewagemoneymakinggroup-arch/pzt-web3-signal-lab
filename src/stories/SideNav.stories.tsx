import type { Meta, StoryObj } from "@storybook/react-vite";
import { SideNav } from "@/components/layout/SideNav";
import { withRouter } from "./router-decorator";

const meta = {
  title: "Layout/Navigation/SideNav (desktop)",
  component: SideNav,
  parameters: {
    a11y: { test: "error", element: "nav[aria-label='Primary (desktop)']" },
    docs: {
      description: {
        component:
          "Desktop sidebar navigation. Hidden below the `lg` (1024px) breakpoint — the bottom nav takes over there. The Accessibility panel runs axe-core on every story.",
      },
    },
  },

} satisfies Meta<typeof SideNav>;

export default meta;
type Story = StoryObj<typeof meta>;

const render = (path: string) => () => withRouter(<SideNav />, path);

export const Laptop1024: Story = {
  name: "Laptop 1024px",
  parameters: { viewport: { value: "laptop1024" } },
  render: render("/"),
};

export const Desktop1440: Story = {
  name: "Desktop 1440px",
  parameters: { viewport: { value: "desktop1440" } },
  render: render("/"),
};

export const Wide1920: Story = {
  name: "Wide 1920px",
  parameters: { viewport: { value: "wide1920" } },
  render: render("/"),
};

export const ActivePositionsRoute: Story = {
  name: "Active route: /positions (1440px)",
  parameters: { viewport: { value: "desktop1440" } },
  render: render("/positions"),
};

export const HiddenOnTablet: Story = {
  name: "Hidden below lg (768px)",
  parameters: { viewport: { value: "tablet768" } },
  render: render("/"),
};

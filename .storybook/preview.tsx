import type { Preview } from "@storybook/react-vite";
import "../src/styles.css";
import { NAV_VIEWPORTS } from "../src/stories/router-decorator";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    backgrounds: { disable: true },
    viewport: { options: NAV_VIEWPORTS },
    a11y: { test: "todo" },
  },
  decorators: [
    (Story) => (
      <div className="min-h-dvh bg-background text-foreground">
        <Story />
      </div>
    ),
  ],
};

export default preview;

import type { Preview } from "@storybook/react-vite";
import "../src/styles.css";
import { NAV_VIEWPORTS } from "../src/stories/router-decorator";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    backgrounds: { disable: true },
    viewport: { options: NAV_VIEWPORTS },
    a11y: {
      // Run axe-core on every story render and surface findings in the
      // Accessibility panel; violations fail the story instead of warning.
      test: "error",
      context: "body",
      config: {
        rules: [
          // jsdom-free real rendering: contrast is meaningful here, keep it on.
          { id: "color-contrast", enabled: true },
        ],
      },
      options: {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
        },
      },
    },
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

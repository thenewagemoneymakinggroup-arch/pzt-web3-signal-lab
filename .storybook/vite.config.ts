import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Storybook-only Vite config: the app config wires TanStack Start/Nitro, which
// conflicts with Storybook's own preview entry. Keep this minimal.
export default defineConfig({
  plugins: [react(), tailwindcss(), tsconfigPaths()],
});

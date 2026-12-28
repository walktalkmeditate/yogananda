import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://yogananda.app",
  output: "static",
  build: { format: "directory" },
  devToolbar: { enabled: false },
});

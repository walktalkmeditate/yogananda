import { defineConfig } from "astro/config";
import { offline } from "./src/offline/build.ts";

export default defineConfig({
  site: "https://yogananda.app",
  output: "static",
  build: { format: "directory" },
  devToolbar: { enabled: false },
  integrations: [offline()],
});

import { defineConfig } from "astro/config";
import { early } from "./src/offline/early.ts";
import { offline } from "./src/offline/build.ts";

export default defineConfig({
  site: "https://yogananda.app",
  output: "static",
  build: { format: "directory" },
  devToolbar: { enabled: false },
  integrations: [early(), offline()],
});

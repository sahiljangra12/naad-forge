import { defineConfig } from "astro/config";
export default defineConfig({
  site: process.env.NF_SITE ?? "https://sahillab.com",
  base: process.env.NF_BASE ?? "/naad-forge/",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});

import { defineConfig } from "astro/config";
import siteIndex from "./src/family/site-index.mjs";
export default defineConfig({ integrations: [siteIndex()],
  site: process.env.NF_SITE ?? "https://sahillab.com",
  base: process.env.NF_BASE ?? "/naad-forge/",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});

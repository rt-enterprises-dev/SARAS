// The live website. "vite.config.ts" builds the single-file preview; this one builds normal files
// with real web addresses for Cloudflare. Run it with: node scripts/build.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = (p: string) => path.join(root, "src", p);

export default defineConfig({
  define: { "import.meta.env.VITE_SARAS_SERVER": JSON.stringify("1") },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // Pictures come from /images on the live site, and the practice server is left out completely.
      { find: "@/lib/local-assets", replacement: src("lib/local-assets.live.ts") },
      { find: "@/preview/server", replacement: src("preview/none.ts") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
  build: {
    outDir: "dist-cloudflare",
    emptyOutDir: true,
    rollupOptions: { output: { manualChunks: { react: ["react", "react-dom"], motion: ["motion/react"] } } },
  },
});

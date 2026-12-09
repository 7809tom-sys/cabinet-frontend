import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

// Vercel sets VERCEL_ENV=production only for the production deployment.
// Copy it to a Vite public name so the cart can refuse checkout on previews.
if (!process.env.VITE_VERCEL_ENV) {
  process.env.VITE_VERCEL_ENV = process.env.VERCEL_ENV ?? "";
}

// Writes /version.json into the build output so open tabs can tell a newer frontend
// has been deployed (see client/src/lib/versionWatcher.ts). The commit SHA of the
// host is the same for every region/instance of one deployment.
function buildVersionFile(): Plugin {
  const version =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
    process.env.GIT_COMMIT_SHA?.slice(0, 12) ||
    String(Date.now());
  return {
    name: "build-version-file",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version, timestamp: Date.now() }),
      });
    },
  };
}

// Marks the stylesheet links Vite injects into index.html so the inline guard in
// client/index.html can reload the page once when one of them fails to load (for
// example a 404 for the previous deploy's hashed CSS during a production switch).
// Only same-origin /assets/ links are marked; Google Fonts failing never reloads.
function markBuiltStylesheets(html: string): string {
  return html.replace(/<link rel="stylesheet"(?=[^>]*\shref="\/assets\/)/g, '<link rel="stylesheet" data-cd-reload-on-error');
}

function stylesheetReloadGuard(): Plugin {
  return {
    name: "stylesheet-reload-guard",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: markBuiltStylesheets,
    },
  };
}

const plugins = [react(), tailwindcss(), jsxLocPlugin(), buildVersionFile(), stylesheetReloadGuard()];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Only libraries that do not import React. Putting React-based
        // packages (recharts, streamdown, jspdf wrappers) in a manual chunk
        // makes Rollup hoist React into that chunk and preload it on every
        // page. three / maplibre are pulled in only by the designer and maps.
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (!norm.includes("/node_modules/")) return;
          if (/\/node_modules\/(three|three-gpu-pathtracer|@react-three)\//.test(norm)) return "vendor-three";
          if (/\/node_modules\/maplibre-gl\//.test(norm)) return "vendor-map";
        },
      },
    },
  },
  server: {
    host: true,
    // Same path production and Vercel previews rewrite in vercel.json, so local
    // flooring textures stay relative and do not depend on cross-origin headers.
    proxy: {
      "/manus-storage": {
        target: "https://www.cabinetdealz.com",
        changeOrigin: true,
      },
    },
    allowedHosts: [
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});

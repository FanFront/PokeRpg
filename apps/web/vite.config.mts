import { defineConfig } from "vite";
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";

const root = resolve(import.meta.dirname, "../..");
const run = promisify(execFile);
export default defineConfig({
  plugins: [
    {
      name: "vale-rules",
      apply: "serve",
      configureServer(server) {
        server.watcher.add([
          resolve(root, "crates"),
          resolve(root, "content/data"),
        ]);
      },
      async handleHotUpdate({ file, server }) {
        if (!/\/(crates\/.*\.(rs|toml)|content\/data\/.*\.json)$/.test(file))
          return;
        const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
        await run(pnpm, ["wasm"], {
          cwd: root,
          shell: process.platform === "win32",
        });
        server.ws.send({ type: "full-reload" });
        return [];
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
          react: ["react", "react-dom/client"],
        },
      },
    },
  },
});

import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

// Blossom Books client.
// VITE_DATA_MODE=demo (default) ships the seeded demo library + on-device storage.
// VITE_DATA_MODE=trpc talks to the Express/tRPC server in /server (needs DATABASE_URL, auth, storage).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    target: "es2019",
    cssCodeSplit: true,
  },
  server: { host: true },
});

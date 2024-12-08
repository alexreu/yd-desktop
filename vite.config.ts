import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  root: path.join(__dirname, "src"),
  publicDir: "public",
  server: {
    port: 5173,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  base: "./",
  build: {
    outDir: path.join(__dirname, "dist"),
    assetsDir: ".",
    emptyOutDir: true,
    rollupOptions: {
      external: ["@electron/remote"],
    },
  },
  optimizeDeps: {
    exclude: ["@electron/remote"],
  },
  define: {
    "process.env": {
      NODE_ENV: JSON.stringify(process.env.NODE_ENV),
    },
    "process.platform": JSON.stringify(process.platform),
    "process.cwd": JSON.stringify(process.cwd()),
    __dirname: JSON.stringify(__dirname),
  },
});

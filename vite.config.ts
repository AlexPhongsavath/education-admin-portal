import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev: the portal on :5175 proxies the API to the Bun backend on :3400 (education-backend: bun run dev).
export default defineConfig({
  plugins: [react()],
  server: { port: 5175, proxy: { "/api": "http://localhost:3400" } },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(root, "src") },
      { find: "next/link", replacement: path.resolve(root, "src/compat/link.tsx") },
      { find: "next/image", replacement: path.resolve(root, "src/compat/image.tsx") }
    ]
  },
  define: {
    "process.env.NEXT_PUBLIC_SUPABASE_URL": "import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL",
    "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
  },
  build: { target: "es2018", outDir: "dist", sourcemap: false }
});
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ============================================================
 * Vite config — single-file artifact build.
 *
 * CRITICAL DEPLOYMENT CONSTRAINT:
 * This environment serves ONLY dist/index.html — the assets/
 * directory is NOT served (separate chunk requests 404). Every
 * byte of JS and CSS must therefore be inlined into the single
 * HTML file via vite-plugin-singlefile.
 *
 * React Router runs in SPA mode (hash history) from src/main.tsx.
 * Framework-mode files (react-router.config.ts, src/app/*) remain
 * for real SSR/server deployments using the @react-router/dev
 * runner, where multi-file output is supported.
 * ============================================================ */
export default defineConfig({
  base: './',

  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },

  optimizeDeps: {
    exclude: [
      'node:crypto',
      'node:zlib',
      'node:sqlite',
      'node:fs',
      'node:path',
    ],
  },

  build: {
    /* Mermaid + Shiki grammars are large; inlined into one file
       by design (deployment serves only index.html). */
    chunkSizeWarningLimit: 6000,
  },
});

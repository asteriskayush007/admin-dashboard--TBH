import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Stamps a fresh build token into dist/sw.js during production builds so
 * clients automatically detect new deployments and trigger the update prompt.
 */
function pwaSwVersionPlugin(): Plugin {
  return {
    name: 'pwa-sw-version-stamp',
    apply: 'build',
    closeBundle() {
      const distSwPath = path.resolve(__dirname, 'dist', 'sw.js');
      if (!fs.existsSync(distSwPath)) return;
      const version = Date.now().toString(36);
      const raw = fs.readFileSync(distSwPath, 'utf8');
      fs.writeFileSync(
        distSwPath,
        raw.replace(/__PWA_CACHE_VERSION__/g, version),
        'utf8'
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), pwaSwVersionPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'state-vendor': ['@tanstack/react-query', 'zustand'],
          'ui-vendor': ['lucide-react', '@radix-ui/react-slot', 'class-variance-authority', 'clsx', 'tailwind-merge'],
          'schema-vendor': ['zod'],
        },
      },
    },
  },
});

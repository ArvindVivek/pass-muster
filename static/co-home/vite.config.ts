import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { aliases, repoRoot } from './aliases.ts';

// Forge serves the build from a relative path inside Jira's iframe, so assets use base './'.
// `--mode mock` swaps the Forge bridge for in-memory sample data, for screenshots and UI work
// before a site exists.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  define: {
    __CO_MOCK__: JSON.stringify(mode === 'mock'),
  },
  resolve: { alias: aliases },
  server: { fs: { allow: [repoRoot] } },
  build: {
    outDir: 'build',
    emptyOutDir: true,
    // Atlaskit is large and the app is one page inside Jira's iframe; one chunk is fine.
    chunkSizeWarningLimit: 4000,
  },
}));

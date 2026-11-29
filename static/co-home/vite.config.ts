import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { aliases, dedupe, mockBridgeAlias, repoRoot } from './aliases.ts';

// Forge serves the build from a relative path inside Jira's iframe, so assets use base './'.
// `--mode mock` swaps the Forge bridge for in-memory sample data, for screenshots and UI work
// before a site exists.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  define: {
    __CO_MOCK__: JSON.stringify(mode === 'mock'),
  },
  resolve: { alias: mode === 'mock' ? { ...aliases, ...mockBridgeAlias } : aliases, dedupe },
  server: { fs: { allow: [repoRoot] } },
  // Atlaskit's icon glyphs (@atlaskit/icon/core/*) ship as CommonJS only, with `exports.default`.
  // Vite 8 follows Node rules in a "type": "module" package, so `import Icon from` gave the
  // whole exports object and React threw "Element type is invalid" (a blank page). This restores
  // the pre-Vite 8 interop, which unwraps `default`.
  legacy: { inconsistentCjsInterop: true },
  build: {
    outDir: 'build',
    emptyOutDir: true,
    // Atlaskit is large and the app is one page inside Jira's iframe; one chunk is fine.
    chunkSizeWarningLimit: 4000,
  },
}));

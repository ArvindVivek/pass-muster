import { defineProject } from 'vitest/config';
import { aliases } from './aliases.ts';

export default defineProject({
  define: { __CO_MOCK__: 'true' },
  resolve: {
    alias: aliases,
    // One React copy: the UI package's own.
    dedupe: ['react', 'react-dom'],
  },
  test: {
    name: 'ui',
    root: import.meta.dirname,
    include: ['src/**/*.test.tsx', 'src/**/*.test.ts'],
    // happy-dom, not jsdom: jsdom's bundled undici crashes on this Mac's default Node 23,
    // so the UI files never started while the run still looked green.
    environment: 'happy-dom',
  },
});

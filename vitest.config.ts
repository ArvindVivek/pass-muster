import { defineConfig } from 'vitest/config';

// Two projects: the backend and engine tests in test/, and the Custom UI tests that live
// beside the UI code (they need the UI's own React copy and a DOM).
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'core',
          include: ['test/**/*.test.ts'],
          environment: 'node',
        },
      },
      'static/co-home/vitest.config.ts',
    ],
  },
});

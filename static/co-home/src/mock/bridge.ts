// Seam (main session). Stand-in for `@forge/bridge` in `--mode mock` and in UI tests, where no
// Jira iframe exists. vite.config.ts and vitest.config.ts alias `@forge/bridge` to this file,
// so the vendored kit UI (src/kit/ui), which imports invoke and view from the bridge itself,
// runs unchanged. App calls go through lib/api.ts and the mock transport; kit calls
// (kit.getJob, kit.limits) come here.
import { mockKitCall, mockTransport } from './backend';

export async function invoke(name: string, payload?: Record<string, unknown>): Promise<unknown> {
  if (name.startsWith('kit.')) return mockKitCall(name, payload);
  return mockTransport(name, payload);
}

// mock/install.ts sets the Atlaskit theme from ?theme=; there is no Jira theme to follow.
export const view = {
  theme: {
    enable: async (): Promise<void> => undefined,
  },
};

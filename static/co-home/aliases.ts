import { fileURLToPath } from 'node:url';
import { KIT_UI_DEDUPE } from '../../src/kit/ui/vite-preset.ts';

// The UI shares the pure engine, the brand constants and the resolver contract with the backend,
// and imports the vendored kit UI (contract C14). The same aliases are in tsconfig.json "paths".
export const aliases = {
  '@engine': fileURLToPath(new URL('../../src/engine', import.meta.url)),
  '@brand': fileURLToPath(new URL('../../src/brand.ts', import.meta.url)),
  '@contracts': fileURLToPath(new URL('../../src/contracts.ts', import.meta.url)),
  '@kit/ui': fileURLToPath(new URL('../../src/kit/ui/index.ts', import.meta.url)),
};

// Mock mode and UI tests have no Jira iframe, so `@forge/bridge` becomes the in-memory mock.
export const mockBridgeAlias = {
  '@forge/bridge': fileURLToPath(new URL('./src/mock/bridge.ts', import.meta.url)),
};

// The kit UI files live outside this package (in ../../src/kit/ui), so Node resolution would look
// for their imports in the repo root, which has no React or Atlaskit. Dedupe resolves these from
// this package instead, which also keeps one React copy. The kit's list (kit v0.1.0) leaves out
// `@forge/bridge`, which three kit UI files import, so the real build adds it here.
export const dedupe = [...KIT_UI_DEDUPE, '@forge/bridge'];

export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

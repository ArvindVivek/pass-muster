import { fileURLToPath } from 'node:url';

// The UI shares the pure engine, the brand constants and the resolver contract with the backend.
// The same three aliases are in tsconfig.json "paths".
export const aliases = {
  '@engine': fileURLToPath(new URL('../../src/engine', import.meta.url)),
  '@brand': fileURLToPath(new URL('../../src/brand.ts', import.meta.url)),
  '@contracts': fileURLToPath(new URL('../../src/contracts.ts', import.meta.url)),
};

export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

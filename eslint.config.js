import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      'src/kit/**',
      'src/generated/**',
      'static/co-home/build/**',
      'static/co-home/build-mock/**',
      'spikes/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['static/co-home/src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // App code reaches a model only through the kit's getLlm().
    files: ['src/**/*.ts'],
    ignores: ['src/kit/**'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{ name: '@anthropic-ai/sdk', message: 'Call models only through the kit getLlm().' }],
        patterns: [{ group: ['@forge/llm'], message: 'Call models only through the kit getLlm().' }],
      }],
    },
  },
  {
    // The engine is pure: no Forge package may load there, so the skill and the UI can run it anywhere.
    // This block comes last so it replaces the one above for src/engine.
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{ name: '@anthropic-ai/sdk', message: 'src/engine is pure. No AI.' }],
        patterns: [{ group: ['@forge/*'], message: 'src/engine is pure. No Forge imports.' }],
      }],
    },
  },
);

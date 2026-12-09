import globals from 'globals';
import tseslint from 'typescript-eslint';
import { baseConfig } from './base.js';

/** NestJS (Node) workspaces. */
export const nestConfig = tseslint.config(
  ...baseConfig,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      // Nest dependency injection needs runtime class references in constructor parameters.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
  {
    // CLI entry points (seed, exporters) report progress on stdout.
    files: ['**/scripts/**', '**/prisma/seed.ts'],
    rules: { 'no-console': 'off' },
  },
);

export default nestConfig;

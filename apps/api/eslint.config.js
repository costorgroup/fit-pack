import { nestConfig } from '@fitpack/config/eslint/nest';

export default [
  ...nestConfig,
  // Operations CLIs (backup, restore drill, integrity check, load test) report on stdout.
  { files: ['ops/**/*.mjs'], rules: { 'no-console': 'off' } },
];

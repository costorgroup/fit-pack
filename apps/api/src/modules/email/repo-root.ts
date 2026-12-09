import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';

/** Resolves a path relative to the monorepo root (directory containing pnpm-workspace.yaml). */
export const resolveFromRepoRoot = (path: string): string => {
  if (isAbsolute(path)) return path;
  let dir = process.cwd();
  while (!existsSync(join(dir, 'pnpm-workspace.yaml'))) {
    const parent = dirname(dir);
    if (parent === dir) return resolve(process.cwd(), path);
    dir = parent;
  }
  return join(dir, path);
};

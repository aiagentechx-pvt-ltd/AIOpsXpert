import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { readFileSync } from 'node:fs';

/**
 * Workspace aliases come from tsconfig.base.json so the test runner resolves
 * exactly what the compiler resolves. A hand-maintained copy drifted and left
 * libs such as @aiopsxpert/reporting unresolvable, so any spec that imported
 * the composed AppModule could not even load.
 */
const tsconfigPaths: Record<string, string[]> = JSON.parse(
  readFileSync(path.resolve(__dirname, 'tsconfig.base.json'), 'utf8'),
).compilerOptions.paths;

const workspaceAliases = Object.fromEntries(
  Object.entries(tsconfigPaths)
    .filter(([alias]) => !alias.includes('*'))
    .map(([alias, [target]]) => [alias, path.resolve(__dirname, target)]),
);

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['libs/**/*.spec.ts', 'apps/**/*.spec.ts', 'tools/**/*.spec.mjs']
  },
  resolve: {
    alias: workspaceAliases
  }
});

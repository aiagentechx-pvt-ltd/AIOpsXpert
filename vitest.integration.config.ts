import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import ts from 'typescript';
import path from 'node:path';
import baseConfig from './vitest.config';

/**
 * Vitest transpiles with esbuild, which silently ignores `emitDecoratorMetadata`.
 * TypeORM relies on that metadata to infer column types, so entities using the
 * short form (`@Column({ default: false })`) fail to load with
 * ColumnTypeUndefinedError. Run .ts through the TypeScript compiler instead — it
 * honours the flag already set in tsconfig.base.json.
 */
function typescriptDecoratorMetadata(): Plugin {
  const configPath = path.resolve(__dirname, 'tsconfig.base.json');
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, __dirname);

  const compilerOptions: ts.CompilerOptions = {
    ...options,
    // Vite consumes ES modules; the base config targets CommonJS for Node builds.
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    sourceMap: true,
    declaration: false,
    emitDeclarationOnly: false,
    noEmit: false
  };

  return {
    name: 'typescript-decorator-metadata',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.ts') || id.includes('node_modules')) return null;

      const out = ts.transpileModule(code, { fileName: id, compilerOptions });
      return {
        code: out.outputText,
        map: out.sourceMapText ? JSON.parse(out.sourceMapText) : null
      };
    }
  };
}

export default defineConfig({
  ...baseConfig,
  plugins: [typescriptDecoratorMetadata()],
  // Disabled so esbuild does not re-transform (and strip metadata from) the
  // output of the plugin above.
  esbuild: false,
  test: {
    ...baseConfig.test,
    // Integration tests run against a real Postgres (see .github/workflows/migrations.yml)
    // and sit outside the unit-test globs, so they get their own config rather than
    // widening the default run — a bare `vitest run` must not try to reach a database.
    include: ['libs/**/*.integration.ts', 'tests/**/*.spec.ts'],
    // Connecting to Postgres and seeding tenants exceeds the 10s default hook timeout.
    testTimeout: 30_000,
    hookTimeout: 60_000
  }
});

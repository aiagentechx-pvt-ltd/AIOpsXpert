// Lint rules for every project. The presets add each plugin's recommended rules;
// the rules block below names the readability-guide rule each setting enforces
// (docs/engineering/readability-guide.md). Existing violations live in
// eslint-suppressions.json, which may only shrink: never disable a rule here to
// make a run pass.
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';

// R6: at most three parameters. typescript-eslint's max-params cannot exempt
// constructors, which NestJS dependency injection needs, so selectors are used.
const TOO_MANY_PARAMS_MESSAGE = 'At most 3 parameters (R6). Pass a named object; constructors are exempt.';
const tooManyParamsSelectors = [
  { selector: 'FunctionDeclaration[params.length>3]', message: TOO_MANY_PARAMS_MESSAGE },
  { selector: 'ArrowFunctionExpression[params.length>3]', message: TOO_MANY_PARAMS_MESSAGE },
  // Every other function expression (class and object methods, callbacks) except constructors.
  {
    selector: ':not(MethodDefinition[kind="constructor"]) > FunctionExpression[params.length>3]',
    message: TOO_MANY_PARAMS_MESSAGE,
  },
  {
    selector: 'TSAbstractMethodDefinition > TSEmptyBodyFunctionExpression[params.length>3]',
    message: TOO_MANY_PARAMS_MESSAGE,
  },
];

// R22 / AGENTS.md Architecture Boundary: business libraries stay free of
// frameworks and infrastructure. The library list matches the domain, auth and
// pure engine rules in .dependency-cruiser.cjs, which
// tools/quality/dependency-boundaries.spec.mjs checks. Keep the packages in step
// with that file too.
// dependency-cruiser checks the resolved files and require() too, but does not see an import that is
// used only as a type. This rule does.
const BUSINESS_LIBRARY_FILES = [
  'domain',
  'workflow',
  'assignment',
  'audit',
  'preventive-maintenance',
  'calibration',
  'reporting',
  'inventory',
  'notification',
  'feature-flags',
  'predictive',
  'gps',
  'iot',
  'migration',
  'integration',
  'billing',
  'process-workflow',
  'event-bus',
  'utils',
  'auth',
  'evidence',
  'esignature',
  'ai',
].map((library) => `libs/${library}/src/**/*.ts`);
const FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES = [
  '@nestjs/*',
  'typeorm',
  'express',
  'kafkajs',
  'ioredis',
  'pg',
  '@aiopsxpert/database',
];

// The security plugin ships every rule as a warning, and warnings are neither
// suppressed nor counted, so new findings could grow unnoticed. Raise them to
// errors so they go through the same shrink-only baseline as everything else.
const securityRulesAsErrors = Object.fromEntries(
  Object.keys(security.configs.recommended.rules).map((ruleName) => [ruleName, 'error']),
);

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/node_modules/**',
      '**/coverage/**',
      '.nx/**',
      'tmp/**',
      'apps/web/next-env.d.ts',
      // Migrations are applied in order and never edited once merged.
      'libs/database/src/migrations/**',
    ],
  },
  ...tseslint.configs.recommended,
  sonarjs.configs.recommended,
  security.configs.recommended,
  noUnsanitized.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.mjs'],
    rules: {
      ...securityRulesAsErrors,
      '@typescript-eslint/no-explicit-any': 'error', // R14
      '@typescript-eslint/no-non-null-assertion': 'error', // R14
      // R13. A leading underscore is allowed only on parameters that a framework
      // or interface signature requires but this implementation does not use.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': 'error', // R13
      'no-nested-ternary': 'error', // R7
      'no-restricted-syntax': ['error', ...tooManyParamsSelectors], // R6
    },
  },
  {
    files: BUSINESS_LIBRARY_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES,
              message: 'Business libraries must not depend on frameworks or infrastructure (AGENTS.md: Architecture Boundary).',
            },
          ],
        },
      ],
    },
  },
);

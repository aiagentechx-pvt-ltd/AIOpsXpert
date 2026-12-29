/**
 * Architecture boundaries for the AIOpsXpert monorepo.
 *
 * Layering rules (see AGENTS.md, BACKEND_RULES.md):
 *
 *   apps/api ─┐
 *   apps/web  ┴─► libs/api-contracts ─► libs/domain
 *                     ▲                      ▲
 *                     │                      │
 *          libs/database (TypeORM) ─────────┘   (implements interfaces from libs/domain)
 *                     ▲
 *                     │
 *          libs/workflow, libs/assignment, libs/audit,
 *          libs/preventive-maintenance, libs/calibration,
 *          libs/reporting, libs/inventory, libs/notification,
 *          libs/feature-flags, libs/predictive and the other libraries
 *          that pure-engines-no-infra names  (pure business engines)
 *
 * Pure engines must NEVER depend on NestJS, TypeORM, HTTP, or other infrastructure.
 * libs/domain must NEVER depend on libs/database or any framework.
 */

// With and without node_modules, because a package that is not installed keeps its plain name.
const FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES = '^(node_modules/)?(@nestjs|typeorm|express|kafkajs|ioredis|pg)(/|$)';

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies are forbidden anywhere in the monorepo.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'info',
      comment: 'Orphan modules (no incoming or outgoing edges) are usually dead code.',
      from: {
        orphan: true,
        pathNot: [
          '/\\.[^./]+\\.cjs$',
          '/\\.[^./]+\\.js$',
          '/\\.[^./]+\\.ts$',
          '\\.d\\.ts$',
          '/tsconfig\\.json$',
          '/tsconfig\\.[^./]+\\.json$',
          '\\.spec\\.ts$',
          '\\.test\\.ts$',
          'apps/[^/]+/src/main\\.ts$',
          'apps/[^/]+/jest\\.config\\.cjs$',
          'apps/[^/]+/jest\\.config\\.js$',
          'apps/[^/]+/jest\\.config\\.ts$',
          'libs/database/src/seed\\.ts$',
        ],
      },
      to: {},
    },
    {
      name: 'domain-no-framework',
      severity: 'error',
      comment:
        'libs/domain is the dependency root. It must not import frameworks, ORM, HTTP, message bus libraries, or libs/database.',
      from: { path: '^libs/domain/' },
      to: {
        path: [FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES, '^libs/database/'],
      },
    },
    {
      name: 'pure-engines-no-infra',
      severity: 'error',
      comment:
        'Pure business engines (the libraries this rule names, the same as in eslint.config.mjs) must not import NestJS, TypeORM, HTTP server, message brokers, Redis, or libs/database. They depend only on libs/domain and pure utility libraries. libs/cache is not one of them: it is an infrastructure adapter (ADR-0002).',
      from: {
        path: '^libs/(workflow|assignment|audit|preventive-maintenance|calibration|reporting|inventory|notification|feature-flags|predictive|gps|iot|migration|integration|billing|process-workflow|event-bus|utils|evidence|esignature|ai)/',
      },
      to: {
        path: [FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES, '^libs/database/'],
      },
    },
    {
      name: 'auth-no-framework',
      severity: 'error',
      comment: 'libs/auth is a pure JWT/permissions library. It must not import NestJS or other server framework code.',
      from: { path: '^libs/auth/' },
      to: {
        path: [FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES, '^libs/database/'],
      },
    },
    {
      name: 'database-only-implements-domain',
      severity: 'error',
      comment:
        'libs/database may depend on libs/domain (it implements the interfaces) but must not import application-level libs (workflow, assignment, etc.).',
      from: { path: '^libs/database/' },
      to: {
        path: [
          '^libs/workflow/',
          '^libs/assignment/',
          '^libs/audit/',
          '^libs/preventive-maintenance/',
          '^libs/calibration/',
          '^libs/reporting/',
          '^libs/inventory/',
          '^libs/notification/',
          '^libs/predictive/',
          '^libs/iot/',
          '^libs/feature-flags/',
        ],
      },
    },
    {
      name: 'apps-not-importing-each-other',
      severity: 'error',
      comment: 'apps must not depend on each other. Shared code belongs in libs.',
      from: { path: '^apps/(api|web)/' },
      to: {
        path: ['^apps/api/', '^apps/web/'],
        pathNot: [
          // Allow self-references
          '^apps/api/src',
          '^apps/web/src',
        ],
      },
    },
    {
      name: 'web-no-server-libs',
      severity: 'error',
      comment:
        'The Next.js web app must not bundle server-only libraries (NestJS, TypeORM, database adapters). Use libs/api-client for backend calls.',
      from: { path: '^apps/web/' },
      to: {
        path: ['^node_modules/@nestjs/', '^node_modules/typeorm', '^node_modules/kafkajs', '^libs/database/'],
      },
    },
    // The React Native app lives in its own repository (aiopsxpert-mobile) and
    // consumes this backend over HTTP only, so it needs no boundary rule here.
    {
      name: 'no-deprecated-node-built-ins',
      severity: 'warn',
      from: {},
      to: { dependencyTypes: ['core'], path: '^(punycode|domain|sys)$' },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', 'dist', '\\.next', 'coverage'] },
    exclude: {
      path: [
        // Not every dist: packages such as @nestjs/swagger have their code in one.
        '^(libs|apps)/[^/]+/dist/',
        '\\.next',
        'coverage',
        '\\.spec\\.ts$',
        '\\.test\\.ts$',
        '\\.integration\\.ts$',
      ],
    },
    // A package missing here, or matched by `exclude`, is not in the graph, and the rules that forbid it never fire.
    includeOnly: {
      path: ['^libs/', '^apps/', FRAMEWORK_AND_INFRASTRUCTURE_PACKAGES],
    },
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
      mainFields: ['main', 'types'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};

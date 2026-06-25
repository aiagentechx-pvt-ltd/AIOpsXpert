/**
 * Architecture boundaries for the AIOpsXpert monorepo.
 *
 * Layering rules (see AGENTS.md, BACKEND_RULES.md):
 *
 *   apps/api ─┐
 *   apps/web  ├─► libs/api-contracts ─► libs/domain
 *   apps/mobile─┘
 *                     ▲                      ▲
 *                     │                      │
 *          libs/database (TypeORM) ─────────┘   (implements interfaces from libs/domain)
 *                     ▲
 *                     │
 *          libs/workflow, libs/assignment, libs/audit,
 *          libs/preventive-maintenance, libs/calibration,
 *          libs/reporting, libs/inventory, libs/notification,
 *          libs/feature-flags, libs/predictive  (pure business engines)
 *
 * Pure engines must NEVER depend on NestJS, TypeORM, HTTP, or other infrastructure.
 * libs/domain must NEVER depend on libs/database or any framework.
 */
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
        path: [
          '^node_modules/@nestjs/',
          '^node_modules/typeorm',
          '^node_modules/express',
          '^node_modules/kafkajs',
          '^node_modules/ioredis',
          '^node_modules/pg',
          '^libs/database/',
        ],
      },
    },
    {
      name: 'pure-engines-no-infra',
      severity: 'error',
      comment:
        'Pure business engines (workflow, assignment, audit, preventive-maintenance, calibration, reporting, inventory, notification, feature-flags, predictive, gps) must not import NestJS, TypeORM, HTTP server, message brokers, Redis, or libs/database. They depend only on libs/domain and pure utility libraries.',
      from: {
        path:
          '^libs/(workflow|assignment|audit|preventive-maintenance|calibration|reporting|inventory|notification|feature-flags|predictive|gps|iot|migration|integration|cache|billing)/',
      },
      to: {
        path: [
          '^node_modules/@nestjs/',
          '^node_modules/typeorm',
          '^node_modules/express',
          '^node_modules/kafkajs',
          '^node_modules/ioredis',
          '^node_modules/pg',
          '^libs/database/',
        ],
      },
    },
    {
      name: 'auth-no-framework',
      severity: 'error',
      comment:
        'libs/auth is a pure JWT/permissions library. It must not import NestJS or other server framework code.',
      from: { path: '^libs/auth/' },
      to: {
        path: [
          '^node_modules/@nestjs/',
          '^node_modules/typeorm',
          '^node_modules/express',
          '^libs/database/',
        ],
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
      comment:
        'apps must not depend on each other. Shared code belongs in libs.',
      from: { path: '^apps/(api|web|mobile)/' },
      to: {
        path: ['^apps/api/', '^apps/web/', '^apps/mobile/'],
        pathNot: [
          // Allow self-references
          '^apps/api/src',
          '^apps/web/src',
          '^apps/mobile/src',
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
        path: [
          '^node_modules/@nestjs/',
          '^node_modules/typeorm',
          '^node_modules/kafkajs',
          '^libs/database/',
        ],
      },
    },
    {
      name: 'mobile-no-server-libs',
      severity: 'error',
      comment:
        'The React Native mobile app must not bundle server-only libraries. Use libs/api-client for backend calls.',
      from: { path: '^apps/mobile/' },
      to: {
        path: [
          '^node_modules/@nestjs/',
          '^node_modules/typeorm',
          '^node_modules/express',
          '^libs/database/',
        ],
      },
    },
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
        'node_modules',
        'dist',
        '\\.next',
        'coverage',
        '\\.spec\\.ts$',
        '\\.test\\.ts$',
        '\\.integration\\.ts$',
      ],
    },
    includeOnly: {
      path: ['^libs/', '^apps/'],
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

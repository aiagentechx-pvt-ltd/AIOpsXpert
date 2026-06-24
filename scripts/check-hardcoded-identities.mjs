#!/usr/bin/env node
/**
 * CI gate: fail if hardcoded user/tenant identity literals remain in source.
 *
 * Patterns are intentionally narrow — only flag actual userId / byUserId /
 * tenantId assignments, not incidental strings like LLM role: 'system'.
 *
 * Run via: npm run lint:hardcoded
 */
import { execSync } from 'child_process';

// Each entry: { label, pattern } where pattern is a grep extended-regex (-E)
const CHECKS = [
  // userId or byUserId set to a hardcoded placeholder
  { label: "userId: 'user-default'",   pattern: `userId[[:space:]]*:[[:space:]]*'user-default'` },
  { label: 'userId: "user-default"',   pattern: `userId[[:space:]]*:[[:space:]]*"user-default"` },
  { label: "byUserId: 'supervisor-web'", pattern: `byUserId[[:space:]]*:[[:space:]]*'supervisor-web'` },
  { label: 'byUserId: "supervisor-web"', pattern: `byUserId[[:space:]]*:[[:space:]]*"supervisor-web"` },
  { label: "byUserId: 'system'",       pattern: `byUserId[[:space:]]*:[[:space:]]*'system'` },
  { label: 'byUserId: "system"',       pattern: `byUserId[[:space:]]*:[[:space:]]*"system"` },
  // Default parameter value for userId
  { label: "userId = 'user-default' (default param)", pattern: `userId[[:space:]]*=[[:space:]]*'user-default'` },
  { label: 'userId = "user-default" (default param)', pattern: `userId[[:space:]]*=[[:space:]]*"user-default"` },
  // Mock JWT token literal in source (config/index.ts is the only allowed home for dev tokens)
  { label: "mock-jwt-token literal",   pattern: `mock-jwt-token` },
];

const SCAN_DIRS = ['apps', 'libs'];
const BASE_FLAGS = [
  '--include=*.ts',
  '--include=*.tsx',
  '--exclude-dir=dist',
  '--exclude-dir=node_modules',
  '--exclude-dir=.next',
  '--exclude=*.spec.ts',
  '--exclude=*.test.ts',
  '--exclude=*.d.ts',
  // Dev-only config is the single allowed home for mock tokens/IDs
  '--exclude=config/index.ts',
  '-E',  // extended regex
  '-n',
].join(' ');

let failed = false;

for (const { label, pattern } of CHECKS) {
  try {
    const result = execSync(
      `grep -r ${BASE_FLAGS} "${pattern}" ${SCAN_DIRS.join(' ')}`,
      { cwd: process.cwd(), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    ).trim();
    if (result) {
      console.error(`\n❌  ${label}`);
      console.error(result);
      failed = true;
    }
  } catch {
    // grep exits 1 when no matches — success
  }
}

if (failed) {
  console.error('\n[lint:hardcoded] FAILED — eliminate hardcoded identities listed above.');
  process.exit(1);
} else {
  console.log('[lint:hardcoded] PASSED — no hardcoded identities found.');
}

/**
 * Fails when the code has an unused file, export or dependency (R13) that
 * quality/knip-baseline.json does not record, or when the baseline records one that is
 * gone. The baseline holds what was unused when this check was added; it may only shrink.
 *
 * knip.json says what counts as used. The reasons for its less obvious settings:
 * - `jest` is off: knip cannot load jest.config.js, and no script runs Jest.
 * - `next` and `postcss` give a path: their config files are in apps/web, not in the root.
 * - `pino-pretty` is ignored: the logger names it in a string, which knip cannot follow.
 * - `prettier` is ignored: package.json scripts start it by its file path (#42), which knip cannot follow.
 * - migrations are ignored: TypeORM loads them by path.
 *
 * Usage: npm run quality:knip
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { compareWithBaseline, summariseFindings } from './knip-baseline.mjs';

const BASELINE_PATH = 'quality/knip-baseline.json';
const KNIP_PATH = 'node_modules/knip/bin/knip.js';
const KNIP_EXIT_CODES_WITH_REPORT = [0, 1]; // 1 means knip found something; 2 means it could not run.
const KNIP_REPORT_MAX_BYTES = 64 * 1024 * 1024;

function runKnip() {
  // --no-suppressions: knip's own suppressions file would hide findings from this check.
  const { status, stdout, error } = spawnSync(process.execPath, [KNIP_PATH, '--reporter', 'json', '--no-suppressions'], {
    encoding: 'utf8',
    maxBuffer: KNIP_REPORT_MAX_BYTES,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (error) throw error;
  if (!KNIP_EXIT_CODES_WITH_REPORT.includes(status)) throw new Error(`knip could not check the code: exit code ${status}`);
  return JSON.parse(stdout);
}

function printList(title, lines) {
  if (lines.length === 0) return;
  process.stdout.write([title, ...lines].join('\n  ') + '\n');
}

function main() {
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  const { newFindings, staleEntries } = compareWithBaseline(summariseFindings(runKnip()), baseline);

  printList('New unused code. Remove it, or use it; never add it to the baseline (README.md, Unused code):', newFindings);
  printList(`No longer unused. Update ${BASELINE_PATH}, which may only shrink:`, staleEntries);
  if (newFindings.length > 0 || staleEntries.length > 0) {
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`No unused code beyond ${BASELINE_PATH}.\n`);
}

main();

/**
 * Fails when the code has copied blocks (R10) that quality/jscpd-baseline.json does not
 * record, or when the baseline records copied code that is gone. The baseline holds what
 * was copied when this check was added; it may only shrink.
 *
 * .jscpd.json says what is compared. The reasons for its less obvious settings:
 * - `minTokens` is 85: at 75, blocks that hold only DTO fields count as copies; at 85 none
 *   do, and 119 of 120 functions of about 30 lines were found when copied to a new file.
 * - `crossFormats` compares .ts with .tsx files, which jscpd otherwise keeps apart.
 *
 * Usage: npm run quality:jscpd
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runJscpd } from 'jscpd';
import { compareWithBaseline, summariseCopiedCode } from './jscpd-baseline.mjs';
import { printList } from './print-list.mjs';

const BASELINE_PATH = 'quality/jscpd-baseline.json';
const CONFIG_PATH = '.jscpd.json';

function findCopies() {
  const reportFolder = mkdtempSync(join(tmpdir(), 'jscpd-'));
  try {
    // --fail-on-empty: without it, a pattern that matches no files would pass.
    const { status, error } = runJscpd(
      ['--config', CONFIG_PATH, '--silent', '--fail-on-empty', '--reporters', 'json', '--output', reportFolder],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    );
    if (error) throw error;
    if (status !== 0) throw new Error(`jscpd could not check the code: exit code ${status}`);
    return readJson(join(reportFolder, 'jscpd-report.json'));
  } finally {
    rmSync(reportFolder, { recursive: true });
  }
}

function readJson(path) {
  return JSON.parse(readText(path));
}

function readLines(path) {
  return readText(path).split('\n');
}

function readText(path) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the paths are constants of this file and files jscpd found
  return readFileSync(path, 'utf8');
}

function main() {
  const copiedCode = summariseCopiedCode(findCopies(), readLines);
  const { minTokens } = readJson(CONFIG_PATH);
  const { newFindings, staleEntries } = compareWithBaseline(copiedCode, readJson(BASELINE_PATH), minTokens);

  if (newFindings.length > 0) {
    // Stale entries are not listed yet: a new copy can hide a recorded one until it is removed.
    printList('New copied code. Reuse the original; never add to the baseline (README.md, Copied code):', newFindings);
    process.exitCode = 1;
    return;
  }
  if (staleEntries.length > 0) {
    printList(`No longer copied. Update ${BASELINE_PATH}, which may only shrink:`, staleEntries);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`No copied code beyond ${BASELINE_PATH}.\n`);
}

main();

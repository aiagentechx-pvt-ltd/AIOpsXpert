/**
 * Fails when the code has copied blocks (R10) that quality/jscpd-baseline.json does not
 * record, or when the baseline records copied code that is gone. The baseline holds what
 * was copied when this check was added; it may only shrink. A `jscpd:ignore` comment fails
 * too, because it would hide copied code.
 *
 * .jscpd.json says what is compared. The reasons for its less obvious settings:
 * - `minTokens` is 85: at 75, blocks that hold only DTO fields count as copies; at 85 none
 *   do, and 119 of 120 functions of about 30 lines were found when copied to a new file.
 * - `crossFormats` compares .ts with .tsx files, which jscpd otherwise keeps apart.
 *
 * Usage: npm run quality:jscpd
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runJscpd } from 'jscpd';
import { compareWithBaseline, summariseCopiedCode } from './jscpd-baseline.mjs';
import { printList } from './print-list.mjs';

const BASELINE_PATH = 'quality/jscpd-baseline.json';
const CONFIG_PATH = '.jscpd.json';
const IGNORE_MARKER = 'jscpd:ignore';
const GIT_GREP_NO_MATCH = 1;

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

/** Finds the files that hide code from jscpd with a comment, which no option of jscpd turns off. */
function findFilesWithIgnoreMarker() {
  const args = ['grep', '--untracked', '--files-with-matches', IGNORE_MARKER, '--', 'apps', 'libs'];
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- a developer tool that uses the developer's own git
  const { status, stdout, error } = spawnSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  if (error) throw error;
  if (status === GIT_GREP_NO_MATCH) return [];
  if (status !== 0) throw new Error(`git could not search the code: exit code ${status}`);
  return stdout.trimEnd().split('\n');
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
  const filesWithIgnoreMarker = findFilesWithIgnoreMarker();
  if (filesWithIgnoreMarker.length > 0) {
    printList(`Remove the "${IGNORE_MARKER}" comments, which hide copied code from this check:`, filesWithIgnoreMarker);
    process.exitCode = 1;
    return;
  }

  const copiedCode = summariseCopiedCode(findCopies(), readLines);
  const { minTokens } = readJson(CONFIG_PATH);
  const { newFindings, staleEntries } = compareWithBaseline(copiedCode, readJson(BASELINE_PATH), minTokens);

  if (newFindings.length > 0) {
    // Stale entries are not listed yet: while a new copy exists, jscpd may leave out a recorded one, which then looks stale.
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

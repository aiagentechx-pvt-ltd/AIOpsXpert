import { describe, expect, it } from 'vitest';
import { compareWithBaseline, summariseFindings } from './knip-baseline.mjs';

const EXPORTS_FILE = 'apps/api/src/common/logger/log-context.ts';
const UNUSED_FILE = 'apps/web/src/i18n.ts';

const findings = summariseFindings({
  issues: [
    { file: EXPORTS_FILE, exports: [{ name: 'currentLogContext' }, { name: 'resetLogContext' }] },
    { file: UNUSED_FILE, files: [{ name: UNUSED_FILE }] },
    { file: 'package.json', dependencies: [{ name: 'multer' }], devDependencies: [{ name: 'jest' }] },
  ],
});
const matchingBaseline = baselineAllowingExports(2);
const noFindings = summariseFindings({ issues: [] });

function baselineAllowingExports(exportCount) {
  return {
    unusedCodeByFile: { [EXPORTS_FILE]: { exports: exportCount }, [UNUSED_FILE]: { files: 1 } },
    unusedDependencies: ['multer', 'jest'],
  };
}

describe('compareWithBaseline', () => {
  it('#39 TC1 passes when the findings equal the baseline', () => {
    expect(compareWithBaseline(findings, matchingBaseline)).toEqual({ newFindings: [], staleEntries: [] });
  });

  it('#39 TC2 names the file and the symbols when a file has more unused exports than its baseline', () => {
    expect(compareWithBaseline(findings, baselineAllowingExports(1))).toEqual({
      newFindings: [`${EXPORTS_FILE}: 2 unused exports, the baseline allows 1 (currentLogContext, resetLogContext)`],
      staleEntries: [],
    });
  });

  it('#39 TC2 names a file that nothing imports and that is not in the baseline', () => {
    const { newFindings } = compareWithBaseline(findings, {
      ...matchingBaseline,
      unusedCodeByFile: { [EXPORTS_FILE]: { exports: 2 } },
    });

    expect(newFindings).toEqual([`${UNUSED_FILE}: nothing imports this file`]);
  });

  it('#39 TC3 asks for an entry to be removed when its finding is gone', () => {
    expect(compareWithBaseline(noFindings, matchingBaseline)).toEqual({
      newFindings: [],
      staleEntries: [
        `${EXPORTS_FILE}: remove "exports"`,
        `${UNUSED_FILE}: remove "files"`,
        'unusedDependencies: remove "multer"',
        'unusedDependencies: remove "jest"',
      ],
    });
  });

  it('#39 TC3 asks for a lower count when some of the findings are gone', () => {
    expect(compareWithBaseline(findings, baselineAllowingExports(5))).toEqual({
      newFindings: [],
      staleEntries: [`${EXPORTS_FILE}: lower "exports" from 5 to 2`],
    });
  });

  it('#39 TC4 names every dependency that nothing imports and that is not in the baseline', () => {
    const { newFindings } = compareWithBaseline(findings, { ...matchingBaseline, unusedDependencies: [] });

    expect(newFindings).toEqual(['package.json: nothing imports "multer"', 'package.json: nothing imports "jest"']);
  });
});

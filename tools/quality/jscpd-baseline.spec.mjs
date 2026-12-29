import { describe, expect, it } from 'vitest';
import { compareWithBaseline, summariseCopiedCode } from './jscpd-baseline.mjs';

const SERVICE = 'apps/api/src/modules/work-order/work-order.service.ts';
const DIALOG = 'apps/web/src/components/work-orders/CreateWorkOrderDialog.tsx';
const MIN_TOKENS = 85;

const TEN_TOKEN_LINE = 'total = first + second + third + 4;';
const readLines = () => Array(200).fill(TEN_TOKEN_LINE);

function cloneBetween(firstFile, secondFile) {
  return { firstFile, secondFile };
}

function reportOf(...duplicates) {
  return summariseCopiedCode({ duplicates }, readLines);
}

const recordedCopies = reportOf(cloneBetween({ name: SERVICE, start: 10, end: 29 }, { name: DIALOG, start: 40, end: 59 }));
const baseline = Object.fromEntries(recordedCopies);

const withWindowsPath = (place) => ({ ...place, name: place.name.replaceAll('/', '\\') });
const recordedCopiesOnWindows = reportOf(
  cloneBetween(withWindowsPath({ name: SERVICE, start: 10, end: 29 }), withWindowsPath({ name: DIALOG, start: 40, end: 59 })),
);

describe('summariseCopiedCode', () => {
  it('#40 TC1 counts the tokens of every copied line once, also when two clones overlap', () => {
    const copiedCode = reportOf(
      cloneBetween({ name: SERVICE, start: 1, end: 10 }, { name: DIALOG, start: 1, end: 10 }),
      cloneBetween({ name: SERVICE, start: 6, end: 15 }, { name: DIALOG, start: 101, end: 110 }),
    );

    expect(copiedCode.get(SERVICE)).toEqual({
      copiedTokens: 150,
      copies: [`1-10 as in ${DIALOG}:1-10`, `6-15 as in ${DIALOG}:101-110`],
    });
  });
});

describe('compareWithBaseline', () => {
  it('#40 TC1 passes when the copied code equals the baseline', () => {
    expect(compareWithBaseline(recordedCopies, baseline, MIN_TOKENS)).toEqual({ newFindings: [], staleEntries: [] });
  });

  it('#40 TC1 passes when an edit higher up moved the copied lines', () => {
    const moved = reportOf(cloneBetween({ name: SERVICE, start: 60, end: 79 }, { name: DIALOG, start: 40, end: 59 }));

    expect(compareWithBaseline(moved, baseline, MIN_TOKENS)).toEqual({ newFindings: [], staleEntries: [] });
  });

  it.each([12, 28])(
    '#40 TC1 passes when a clone of 20 lines becomes %i lines, less than a whole clone of difference',
    (lineCount) => {
      const resized = reportOf(
        cloneBetween({ name: SERVICE, start: 1, end: lineCount }, { name: DIALOG, start: 1, end: lineCount }),
      );

      expect(compareWithBaseline(resized, baseline, MIN_TOKENS)).toEqual({ newFindings: [], staleEntries: [] });
    },
  );

  it('#40 TC2 names both places when a block is copied into a new file', () => {
    const { newFindings } = compareWithBaseline(recordedCopies, {}, MIN_TOKENS);

    expect(newFindings).toEqual([
      `${SERVICE}: 200 copied tokens, the baseline allows 0 (10-29 as in ${DIALOG}:40-59)`,
      `${DIALOG}: 200 copied tokens, the baseline allows 0 (40-59 as in ${SERVICE}:10-29)`,
    ]);
  });

  it('#448 TC1 a report with Windows paths equals the baseline', () => {
    expect(recordedCopiesOnWindows).toEqual(recordedCopies);
    expect(compareWithBaseline(recordedCopiesOnWindows, baseline, MIN_TOKENS)).toEqual({
      newFindings: [],
      staleEntries: [],
    });
  });

  it('#448 TC2 a new copy in a report with Windows paths is named with slashes', () => {
    const { newFindings } = compareWithBaseline(recordedCopiesOnWindows, {}, MIN_TOKENS);

    expect(newFindings).toEqual([
      `${SERVICE}: 200 copied tokens, the baseline allows 0 (10-29 as in ${DIALOG}:40-59)`,
      `${DIALOG}: 200 copied tokens, the baseline allows 0 (40-59 as in ${SERVICE}:10-29)`,
    ]);
  });

  it('#40 TC2 fails when a recorded file gains another clone', () => {
    const withAnotherClone = reportOf(
      cloneBetween({ name: SERVICE, start: 10, end: 29 }, { name: DIALOG, start: 40, end: 59 }),
      cloneBetween({ name: SERVICE, start: 101, end: 109 }, { name: SERVICE, start: 121, end: 129 }),
    );

    const { newFindings } = compareWithBaseline(withAnotherClone, baseline, MIN_TOKENS);

    expect(newFindings).toEqual([expect.stringContaining(`${SERVICE}: 380 copied tokens, the baseline allows 200`)]);
  });

  it('#40 TC3 asks for an entry to be removed when its copied code is gone', () => {
    expect(compareWithBaseline(new Map(), baseline, MIN_TOKENS)).toEqual({
      newFindings: [],
      staleEntries: [`remove "${SERVICE}"`, `remove "${DIALOG}"`],
    });
  });

  it('#40 TC3 asks for a lower count when a whole clone is gone', () => {
    const smaller = reportOf(cloneBetween({ name: SERVICE, start: 10, end: 19 }, { name: DIALOG, start: 40, end: 49 }));

    expect(compareWithBaseline(smaller, baseline, MIN_TOKENS).staleEntries).toEqual([
      `${SERVICE}: lower "copiedTokens" from 200 to 100`,
      `${DIALOG}: lower "copiedTokens" from 200 to 100`,
    ]);
  });
});

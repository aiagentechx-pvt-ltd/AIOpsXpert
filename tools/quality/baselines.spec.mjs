import { describe, expect, it } from 'vitest';
import {
  findAddedFiles,
  findEntriesOfUnlistedFiles,
  findGrownEntries,
  keepListedRenames,
  listEslintEntries,
  listJscpdEntries,
  listKnipEntries,
  readFileList,
  renameFiles,
  renameFilesOfEntries,
} from './baselines.mjs';

const FILE = 'libs/domain/src/asset.ts';
const NEW_PATH = 'libs/domain/src/asset.model.ts';
const OTHER_FILE = 'libs/domain/src/site.ts';

// The same change for each baseline: `more` raises the count of FILE, `withOtherFile` adds an entry.
const BASELINES = [
  {
    path: 'eslint-suppressions.json',
    listEntries: listEslintEntries,
    current: { [FILE]: { 'no-console': { count: 2 } } },
    more: { [FILE]: { 'no-console': { count: 3 } } },
    withOtherFile: { [FILE]: { 'no-console': { count: 2 } }, [OTHER_FILE]: { 'no-console': { count: 1 } } },
    raised: `${FILE}: "no-console" went from 2 to 3`,
    added: `${OTHER_FILE}: "no-console" went from 0 to 1`,
  },
  {
    path: 'quality/knip-baseline.json',
    listEntries: listKnipEntries,
    current: { unusedCodeByFile: { [FILE]: { exports: 1 } }, unusedDependencies: [] },
    more: { unusedCodeByFile: { [FILE]: { exports: 2 } }, unusedDependencies: [] },
    withOtherFile: { unusedCodeByFile: { [FILE]: { exports: 1 }, [OTHER_FILE]: { files: 1 } }, unusedDependencies: [] },
    raised: `${FILE}: "exports" went from 1 to 2`,
    added: `${OTHER_FILE}: "files" went from 0 to 1`,
  },
  {
    path: 'quality/jscpd-baseline.json',
    listEntries: listJscpdEntries,
    current: { [FILE]: { copiedTokens: 200, copies: [] } },
    more: { [FILE]: { copiedTokens: 201, copies: [] } },
    withOtherFile: { [FILE]: { copiedTokens: 200, copies: [] }, [OTHER_FILE]: { copiedTokens: 90, copies: [] } },
    raised: `${FILE}: "copiedTokens" went from 200 to 201`,
    added: `${OTHER_FILE}: "copiedTokens" went from 0 to 90`,
  },
];

describe.each(BASELINES)('findGrownEntries for $path', ({ listEntries, current, more, withOtherFile, raised, added }) => {
  const entries = listEntries(current);

  it('#41 TC1 passes when the baseline did not change', () => {
    expect(findGrownEntries(entries, entries)).toEqual([]);
  });

  it('#41 TC1 passes when a count is lower or an entry is gone', () => {
    expect(findGrownEntries(entries, listEntries(more))).toEqual([]);
    expect(findGrownEntries(entries, listEntries(withOtherFile))).toEqual([]);
  });

  it('#41 TC2 names an entry whose count went up', () => {
    expect(findGrownEntries(listEntries(more), entries)).toEqual([raised]);
  });

  it('#41 TC2 names an added entry', () => {
    expect(findGrownEntries(listEntries(withOtherFile), entries)).toEqual([added]);
  });
});

describe('findGrownEntries', () => {
  it('#41 TC2 names a second rule added to a file that already has an entry', () => {
    const earlier = listEslintEntries({ [FILE]: { 'no-console': { count: 2 } } });
    const now = listEslintEntries({ [FILE]: { 'no-console': { count: 2 }, 'no-undef': { count: 1 } } });

    expect(findGrownEntries(now, earlier)).toEqual([`${FILE}: "no-undef" went from 0 to 1`]);
  });

  it('#41 TC2 names a dependency added to the unused dependencies', () => {
    const earlier = listKnipEntries({ unusedCodeByFile: {}, unusedDependencies: ['jest'] });
    const now = listKnipEntries({ unusedCodeByFile: {}, unusedDependencies: ['jest', 'multer'] });

    expect(findGrownEntries(now, earlier)).toEqual(['unusedDependencies: "multer" went from 0 to 1']);
  });
});

describe('findEntriesOfUnlistedFiles', () => {
  const entries = listKnipEntries({ unusedCodeByFile: { [FILE]: { exports: 1 } }, unusedDependencies: ['jest'] });

  it('#41 TC3 names an entry of a file that is not in the list', () => {
    expect(findEntriesOfUnlistedFiles(entries, [OTHER_FILE])).toEqual([`${FILE}: "exports"`]);
  });

  it('#41 TC3 passes when the list has every file, and does not look for dependencies in it', () => {
    expect(findEntriesOfUnlistedFiles(entries, [FILE])).toEqual([]);
  });
});

describe('findAddedFiles', () => {
  it('#41 TC4 names a line the list gained', () => {
    expect(findAddedFiles([FILE, OTHER_FILE], [FILE])).toEqual([OTHER_FILE]);
  });

  it('#41 TC4 passes when the list is the same or shorter', () => {
    expect(findAddedFiles([FILE], [FILE])).toEqual([]);
    expect(findAddedFiles([FILE], [FILE, OTHER_FILE])).toEqual([]);
  });
});

describe('readFileList', () => {
  it('#41 TC4 reads the same files with Windows and with Unix line ends', () => {
    expect(readFileList(`${FILE}\r\n${OTHER_FILE}\r\n`)).toEqual([FILE, OTHER_FILE]);
    expect(readFileList(`${FILE}\n${OTHER_FILE}\n`)).toEqual([FILE, OTHER_FILE]);
  });
});

describe('a renamed file', () => {
  const newPathByOldPath = new Map([[FILE, NEW_PATH]]);
  const earlierEntries = listEslintEntries({ [FILE]: { 'no-console': { count: 2 } } });

  it('#41 TC1 passes when a renamed file keeps its count', () => {
    const now = listEslintEntries({ [NEW_PATH]: { 'no-console': { count: 2 } } });

    expect(findGrownEntries(now, renameFilesOfEntries(earlierEntries, newPathByOldPath))).toEqual([]);
  });

  it('#41 TC2 names a renamed file whose count went up', () => {
    const now = listEslintEntries({ [NEW_PATH]: { 'no-console': { count: 3 } } });

    expect(findGrownEntries(now, renameFilesOfEntries(earlierEntries, newPathByOldPath))).toEqual([
      `${NEW_PATH}: "no-console" went from 2 to 3`,
    ]);
  });

  it('#41 TC4 passes when the new path replaces the old line, and names it when both lines are there', () => {
    const earlierFiles = renameFiles([FILE, OTHER_FILE], newPathByOldPath);

    expect(findAddedFiles([NEW_PATH, OTHER_FILE], earlierFiles)).toEqual([]);
    expect(findAddedFiles([FILE, NEW_PATH, OTHER_FILE], earlierFiles)).toEqual([FILE]);
  });

  it('#41 TC1 passes when the branch renamed a file and left the baselines and the list as they were', () => {
    const listedFiles = [FILE, OTHER_FILE];
    const listedRenames = keepListedRenames(newPathByOldPath, listedFiles);

    expect(findAddedFiles(listedFiles, renameFiles(listedFiles, listedRenames))).toEqual([]);
    expect(findGrownEntries(earlierEntries, renameFilesOfEntries(earlierEntries, listedRenames))).toEqual([]);
  });

  it('#41 TC4 follows a rename whose new path is in the list', () => {
    expect(keepListedRenames(newPathByOldPath, [NEW_PATH])).toEqual(newPathByOldPath);
  });
});

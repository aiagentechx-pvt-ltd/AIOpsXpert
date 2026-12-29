/**
 * Compares the quality baselines with an earlier version of them. Pure, so it is tested
 * without git.
 *
 * Each baseline has its own format, so each is first turned into the same list of entries,
 * `{ file, name, count }`: the count of one rule, kind of unused code or copied tokens in
 * one file. An unused dependency belongs to no file, so its entry has none.
 */
import { listAllowedCounts } from './knip-baseline.mjs';

export function listEslintEntries(baseline) {
  return Object.entries(baseline).flatMap(([file, suppressionByRule]) =>
    Object.entries(suppressionByRule).map(([rule, { count }]) => ({ file, name: rule, count })),
  );
}

export function listKnipEntries(baseline) {
  return [
    ...listAllowedCounts(baseline).map(({ file, kind, count }) => ({ file, name: kind, count })),
    ...baseline.unusedDependencies.map((dependency) => ({ name: dependency, count: 1 })),
  ];
}

export function listJscpdEntries(baseline) {
  return Object.entries(baseline).map(([file, { copiedTokens }]) => ({ file, name: 'copiedTokens', count: copiedTokens }));
}

/** Splits quality/baseline-files.txt into paths. Git on Windows may check it out with \r\n. */
export function readFileList(text) {
  return text.split(/\r?\n/).filter((line) => line !== '');
}

/**
 * Keeps the renames whose new path is in quality/baseline-files.txt. A file without entries
 * may be renamed without a change to the list; following that rename would report its old
 * line as added.
 */
export function keepListedRenames(newPathByOldPath, listedFiles) {
  const listed = new Set(listedFiles);
  return new Map([...newPathByOldPath].filter(([, newPath]) => listed.has(newPath)));
}

/** Gives the entries of renamed files their new path, so that a renamed file keeps its entries. */
export function renameFilesOfEntries(entries, newPathByOldPath) {
  return entries.map((entry) => ({ ...entry, file: newPathByOldPath.get(entry.file) ?? entry.file }));
}

/** Gives renamed files in the earlier list their new path, so that a rename is not an added line. */
export function renameFiles(files, newPathByOldPath) {
  return files.map((file) => newPathByOldPath.get(file) ?? file);
}

/** Names the entries that are new or have a higher count than before. */
export function findGrownEntries(entries, earlierEntries) {
  const earlierCounts = new Map(earlierEntries.map((entry) => [describeEntry(entry), entry.count]));
  return entries.flatMap((entry) => {
    const description = describeEntry(entry);
    const earlierCount = earlierCounts.get(description) ?? 0;
    return entry.count > earlierCount ? [`${description} went from ${earlierCount} to ${entry.count}`] : [];
  });
}

/** Names the entries of files that are not in quality/baseline-files.txt. */
export function findEntriesOfUnlistedFiles(entries, listedFiles) {
  const listed = new Set(listedFiles);
  return entries.filter(({ file }) => file !== undefined && !listed.has(file)).map(describeEntry);
}

/** Names the lines that quality/baseline-files.txt gained. */
export function findAddedFiles(listedFiles, earlierListedFiles) {
  const earlierListed = new Set(earlierListedFiles);
  return listedFiles.filter((file) => !earlierListed.has(file));
}

/** `findGrownEntries` matches entries by this text, so it must be different for each file and name. */
function describeEntry({ file = 'unusedDependencies', name }) {
  return `${file}: "${name}"`;
}

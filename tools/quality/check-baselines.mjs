/**
 * Fails when a quality baseline grew compared with the commit where the branch left
 * origin/main, or when a baseline has an entry of a file that is not in
 * quality/baseline-files.txt. That list holds the code files that existed when the baselines
 * were made; it may not grow either, so new code never gets an entry.
 *
 * It does not compare with the newest origin/main: a branch would then fail because
 * another branch made a baseline smaller.
 *
 * A file that git sees as renamed keeps its entries and its line in the list.
 *
 * Usage: npm run quality:baselines
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
import { printList } from './print-list.mjs';

const FILE_LIST_PATH = 'quality/baseline-files.txt';
const BASELINES = [
  { path: 'eslint-suppressions.json', listEntries: listEslintEntries },
  { path: 'quality/knip-baseline.json', listEntries: listKnipEntries },
  { path: 'quality/jscpd-baseline.json', listEntries: listJscpdEntries },
];
const GIT_OUTPUT_MAX_BYTES = 64 * 1024 * 1024;

/** Throws when git fails, so that the check never passes because there was nothing to compare with. */
function runGit(gitArguments) {
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- a developer tool that uses the developer's own git
  return execFileSync('git', gitArguments, { encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES });
}

/** Lists the renamed files between a commit and the working copy, as a map from the old path to the new one. */
function listRenames(commit) {
  // --find-renames: a developer's own git settings may turn it off. -z keeps non-ASCII paths as they are.
  const output = runGit(['diff', '--find-renames', '--diff-filter=R', '--name-status', '-z', commit]);
  // Each rename is three fields: R and the similarity, the old path, the new path.
  const fields = output.split('\0');
  const newPathByOldPath = new Map();
  for (let index = 0; index + 2 < fields.length; index += 3) {
    newPathByOldPath.set(fields.at(index + 1), fields.at(index + 2));
  }
  return newPathByOldPath;
}

function readText(path) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the paths are constants of this file
  return readFileSync(path, 'utf8');
}

function readTextAt(commit, path) {
  return runGit(['show', `${commit}:${path}`]);
}

function hasFileAt(commit, path) {
  return runGit(['ls-tree', '--name-only', commit, '--', path]) !== '';
}

/** Finds what is wrong with one baseline, compared with the commit where the branch started. */
function checkBaseline({ path, listEntries }, { startOfBranch, newPathByOldPath, listedFiles }) {
  const entries = listEntries(JSON.parse(readText(path)));
  const earlierEntries = listEntries(JSON.parse(readTextAt(startOfBranch, path)));
  return {
    path,
    grownEntries: findGrownEntries(entries, renameFilesOfEntries(earlierEntries, newPathByOldPath)),
    unlistedEntries: findEntriesOfUnlistedFiles(entries, listedFiles),
  };
}

function main() {
  const startOfBranch = runGit(['merge-base', 'origin/main', 'HEAD']).trim();
  const listedFiles = readFileList(readText(FILE_LIST_PATH));
  const newPathByOldPath = keepListedRenames(listRenames(startOfBranch), listedFiles);
  // A branch that started before the list was on main has nothing to compare it with.
  const earlierListedFiles = hasFileAt(startOfBranch, FILE_LIST_PATH)
    ? renameFiles(readFileList(readTextAt(startOfBranch, FILE_LIST_PATH)), newPathByOldPath)
    : listedFiles;

  const results = BASELINES.map((baseline) => checkBaseline(baseline, { startOfBranch, newPathByOldPath, listedFiles }));
  const addedFiles = findAddedFiles(listedFiles, earlierListedFiles);

  for (const { path, grownEntries, unlistedEntries } of results) {
    printList(`${path} may only shrink. Fix the code instead of adding to it:`, grownEntries);
    printList(`${path} has entries of files that are not in ${FILE_LIST_PATH}. New files get no entry:`, unlistedEntries);
  }
  printList(`${FILE_LIST_PATH} may not grow. Remove these lines:`, addedFiles);

  const hasFindings =
    addedFiles.length > 0 ||
    results.some(({ grownEntries, unlistedEntries }) => grownEntries.length + unlistedEntries.length > 0);
  if (hasFindings) {
    process.stdout.write('If you renamed a file, see tools/quality/README.md.\n');
    process.exitCode = 1;
    return;
  }
  process.stdout.write('No quality baseline grew.\n');
}

main();

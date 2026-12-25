/**
 * Runs a Node command-line tool on only the files this branch changes, so a check
 * never reports, or rewrites, a file the change did not touch (R24). The tool is an
 * argument because the local gate (#43) will run other checks on the same files.
 *
 * Not `nx format`: it also rewrites nx.json and the root tsconfig, and formats the
 * whole repository when it cannot list the changed files.
 *
 * Usage: node tools/quality/changed-files.mjs <tool.js> [tool options]
 * <tool.js> is the path of the tool's JavaScript file, not its command name: Windows
 * cannot start npm's command wrappers without a shell.
 */
import { execFileSync, spawnSync } from 'node:child_process';

/**
 * Committed, staged, unstaged and new files that differ from the point where the
 * branch left origin/main. Deleted files are left out: there is nothing to check.
 */
function listChangedFiles() {
  const trackedFiles = listGitPaths(['diff', '--name-only', '--diff-filter=d', '--merge-base', 'origin/main']);
  const untrackedFiles = listGitPaths(['ls-files', '--others', '--exclude-standard']);
  return [...trackedFiles, ...untrackedFiles];
}

function listGitPaths(gitArguments) {
  // -z keeps non-ASCII paths as they are; without it git quotes and escapes them.
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- git's location differs per machine, and npm itself is found through the same PATH
  const output = execFileSync('git', [...gitArguments, '-z'], { encoding: 'utf8' });
  return output.split('\0').filter((path) => path !== '');
}

const toolCommand = process.argv.slice(2);
const changedFiles = listChangedFiles();

if (changedFiles.length === 0) {
  process.stdout.write('No files changed against origin/main.\n');
} else {
  const { status, error } = spawnSync(process.execPath, [...toolCommand, '--', ...changedFiles], { stdio: 'inherit' });
  if (error) throw error;
  // A tool that was killed has no exit status; that is a failure, not a pass.
  process.exitCode = status ?? 1;
}

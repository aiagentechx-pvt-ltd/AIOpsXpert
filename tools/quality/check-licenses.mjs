/**
 * Fails when a dependency has a licence that quality/license-policy.json does not allow, or
 * when the policy has an exception that no dependency needs.
 *
 * The list of packages comes from package-lock.json. The licence comes from the installed
 * package.json, because the lock file leaves out many. A package for another platform is not
 * installed: then the licence in the lock file counts, and the output names those without one.
 *
 * Usage: npm run quality:licenses
 */
import { existsSync, readFileSync } from 'node:fs';
import { comparePackagesWithPolicy, readLicense } from './license-policy.mjs';
import { printList } from './print-list.mjs';

const POLICY_PATH = 'quality/license-policy.json';
const LOCK_FILE_PATH = 'package-lock.json';
const PACKAGE_FOLDER = 'node_modules/';

function readPackage([path, lockEntry]) {
  const { version, optional } = lockEntry;
  // An entry has a name only when the package is installed under another one.
  const name = lockEntry.name ?? path.slice(path.lastIndexOf(PACKAGE_FOLDER) + PACKAGE_FOLDER.length);
  const packageJsonPath = `${path}/package.json`;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the paths come from package-lock.json
  if (existsSync(packageJsonPath)) return { name, version, license: readLicense(readJson(packageJsonPath)) };
  // npm installs an optional package only on the platform it is made for.
  if (!optional) throw new Error(`${path} is not installed. Run npm ci --legacy-peer-deps.`);
  return { name, version, license: lockEntry.license };
}

function readJson(path) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the paths are constants of this file or come from package-lock.json
  return JSON.parse(readFileSync(path, 'utf8'));
}

function main() {
  // The entry with an empty path is this repository.
  const lockEntries = Object.entries(readJson(LOCK_FILE_PATH).packages).filter(([path]) => path !== '');
  const packages = lockEntries.map(readPackage);
  const checkedPackages = packages.filter(({ license }) => license !== undefined);
  const uncheckedNames = packages.filter(({ license }) => license === undefined).map(({ name }) => name);
  process.stdout.write(`Not checked, for other platforms and without a licence in the lock file: ${uncheckedNames.join(', ')}\n`);
  const { refusedPackages, unusedExceptions } = comparePackagesWithPolicy(checkedPackages, readJson(POLICY_PATH));

  printList(`Licences that ${POLICY_PATH} does not allow. Use another package, or ask the owner:`, refusedPackages);
  printList(`No package needs these exceptions. Remove them from ${POLICY_PATH}:`, unusedExceptions);
  if (refusedPackages.length > 0 || unusedExceptions.length > 0) {
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`No licence outside ${POLICY_PATH}. Checked: ${checkedPackages.length} packages.\n`);
}

main();

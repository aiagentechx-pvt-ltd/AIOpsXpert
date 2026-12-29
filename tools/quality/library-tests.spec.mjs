/**
 * Fails when a spec file in libs would not run with `npm test`: that command runs the
 * `test` target of each library, and leaves out a library without one. A target can also only
 * check types, or run a single file, so the path directly after `vitest run` is compared too.
 */
import { describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = '../../';
const VITEST_RUN_PATH_PATTERN = /vitest run (\S+)/g;

const GPS_SPEC_FILE = 'libs/gps/src/gps.spec.ts';

// Vite expands import.meta.glob when it loads this file, so each pattern must be written out.
const specFiles = Object.keys(import.meta.glob('../../libs/**/*.spec.ts')).map(fromRepositoryRoot);
const projects = Object.values(import.meta.glob('../../libs/*/project.json', { eager: true, import: 'default' }));

function fromRepositoryRoot(path) {
  return path.replace(REPOSITORY_ROOT, '');
}

function findSpecFilesNotRun(allSpecFiles, allProjects) {
  const testedPaths = allProjects.flatMap(listTestedPaths);
  return allSpecFiles.filter((file) => !testedPaths.some((path) => file === path || file.startsWith(`${path}/`)));
}

function listTestedPaths({ targets }) {
  if (!targets.test) return [];
  const { command, commands } = targets.test.options;
  const commandText = commands ? commands.join('\n') : command;
  return [...commandText.matchAll(VITEST_RUN_PATH_PATTERN)].map(([, path]) => path);
}

function projectWithTest(command) {
  return { targets: { test: { options: { command } } } };
}

describe('npm test', () => {
  it('#326 TC1 runs every spec file in libs', () => {
    expect(specFiles).not.toEqual([]);
    expect(findSpecFilesNotRun(specFiles, projects)).toEqual([]);
  });

  it.each([
    ['has no test target', { targets: {} }],
    ['only checks types', projectWithTest('tsc -p libs/gps/tsconfig.lib.json --noEmit')],
    ['runs another file', projectWithTest('vitest run libs/gps/src/other.spec.ts')],
    ['is for a library with a longer name', projectWithTest('vitest run libs/gps-devices')],
  ])('#326 TC2 a library whose tests would not run is named: the project %s', (_, project) => {
    expect(findSpecFilesNotRun([GPS_SPEC_FILE], [project])).toEqual([GPS_SPEC_FILE]);
  });

  it.each([
    ['one command', projectWithTest('vitest run libs/gps --passWithNoTests')],
    ['a list of commands', { targets: { test: { options: { commands: ['tsc --noEmit', 'vitest run libs/gps/src'] } } } }],
  ])('#326 TC2 a library that runs its tests with %s is not named', (_, project) => {
    expect(findSpecFilesNotRun([GPS_SPEC_FILE], [project])).toEqual([]);
  });
});

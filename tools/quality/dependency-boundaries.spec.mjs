/**
 * Fails when `npm run depcruise:validate` would leave a folder out (an option before the folders can take one as its value),
 * and when ESLint and dependency-cruiser keep different libraries free of frameworks.
 */
import { describe, expect, it } from 'vitest';
import dependencyCruiserConfig from '../../.dependency-cruiser.cjs';
import eslintConfig from '../../eslint.config.mjs';
import packageJson from '../../package.json';

const FRAMEWORK_FREE_RULES = ['domain-no-framework', 'pure-engines-no-infra', 'auth-no-framework'];

/** ESLint lists each library as `libs/<library>/src/...`. */
function librariesOfEslint() {
  const { files } = eslintConfig.find(({ rules }) => rules?.['no-restricted-imports']);
  return files.map((pattern) => pattern.split('/')[1]);
}

/** A rule of dependency-cruiser names its libraries as `^libs/<library>/` or `^libs/(<library>|<library>)/`. */
function librariesOfDependencyCruiser() {
  return dependencyCruiserConfig.forbidden
    .filter(({ name }) => FRAMEWORK_FREE_RULES.includes(name))
    .flatMap(({ from }) => {
      const libraryPattern = from.path.split('/')[1];
      return libraryPattern.replace(/[()]/g, '').split('|');
    });
}

describe('npm run depcruise:validate', () => {
  it('#431 TC1 the script hands both libs and apps to the check', () => {
    expect(packageJson.scripts['depcruise:validate']).toBe('depcruise --config .dependency-cruiser.cjs libs apps');
  });
});

describe('the business libraries', () => {
  it('#476 TC1 both lists name the same business libraries', () => {
    const eslintLibraries = librariesOfEslint();

    expect(librariesOfDependencyCruiser().sort()).toEqual(eslintLibraries.sort());
    expect(eslintLibraries).toEqual(expect.arrayContaining(['evidence', 'esignature', 'ai']));
  });
});

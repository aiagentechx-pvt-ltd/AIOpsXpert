import { describe, expect, it } from 'vitest';
import { comparePackagesWithPolicy, readLicense } from './license-policy.mjs';

const POLICY = {
  allowedLicenses: ['MIT', 'ISC'],
  exceptions: [{ packages: ['sharp-*'], license: 'LGPL-3.0-or-later', reason: 'Used as a separate library file.' }],
};
const SHARP = { name: 'sharp-linux', version: '1.0.0', license: 'LGPL-3.0-or-later' };

/** The packages the policy refuses, with the one that needs the exception always present. */
function listRefused(name, license) {
  return comparePackagesWithPolicy([SHARP, { name, version: '2.0.0', license }], POLICY).refusedPackages;
}

describe('comparePackagesWithPolicy', () => {
  it.each(['MIT', '(MIT OR GPL-3.0-only)', 'MIT AND ISC'])('#44 TC2 allows a package with the licence %s', (license) => {
    expect(listRefused('left-pad', license)).toEqual([]);
  });

  it.each(['GPL-3.0-only', 'MIT AND GPL-3.0-only', '(MIT OR ISC) AND GPL-3.0-only', 'none declared'])(
    '#44 TC2 refuses and names a package with the licence %s',
    (license) => {
      expect(listRefused('left-pad', license)).toEqual([`left-pad@2.0.0: ${license}`]);
    },
  );

  it('#44 TC2 names a package once when it is installed in several places', () => {
    const copy = { name: 'left-pad', version: '2.0.0', license: 'GPL-3.0-only' };

    expect(comparePackagesWithPolicy([SHARP, copy, copy], POLICY).refusedPackages).toHaveLength(1);
  });

  it('#44 TC2 an exception covers only its own packages, and only its own licence', () => {
    expect(listRefused('sharp-win32', 'MIT AND LGPL-3.0-or-later')).toEqual([]);
    expect(listRefused('sharp-win32', 'GPL-3.0-only')).toEqual(['sharp-win32@2.0.0: GPL-3.0-only']);
    expect(listRefused('left-pad', 'LGPL-3.0-or-later')).toEqual(['left-pad@2.0.0: LGPL-3.0-or-later']);
  });

  it('#44 TC2 names an exception that no package needs any more', () => {
    const packages = [{ ...SHARP, license: 'MIT' }];

    expect(comparePackagesWithPolicy(packages, POLICY).unusedExceptions).toEqual(['sharp-*: LGPL-3.0-or-later']);
  });
});

describe('readLicense', () => {
  it.each([
    [{ license: 'MIT' }, 'MIT'],
    [{ license: { type: 'MIT', url: 'https://example.com' } }, 'MIT'],
    [{ licenses: [{ type: 'MIT' }, { type: 'GPL-2.0' }] }, 'MIT AND GPL-2.0'],
    [{}, 'none declared'],
  ])('#44 TC2 reads the licence of %j', (packageJson, license) => {
    expect(readLicense(packageJson)).toBe(license);
  });
});

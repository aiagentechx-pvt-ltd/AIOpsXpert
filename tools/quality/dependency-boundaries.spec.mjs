/** Fails when `npm run depcruise:validate` would leave a folder out: an option before the folders can take one as its value. */
import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json';

describe('npm run depcruise:validate', () => {
  it('#431 TC1 the script hands both libs and apps to the check', () => {
    expect(packageJson.scripts['depcruise:validate']).toBe('depcruise --config .dependency-cruiser.cjs libs apps');
  });
});

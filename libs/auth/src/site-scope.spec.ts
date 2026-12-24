import { describe, it, expect } from 'vitest';
import { resolveSiteScope } from './index';

describe('Site scope of a signed-in user (#96)', () => {
  it('#96 TC1 a user without site limits who asks for no site sees every site', () => {
    expect(resolveSiteScope([], [])).toEqual({ kind: 'all' });
  });

  it('#96 TC2 a user without site limits sees only the sites they ask for', () => {
    expect(resolveSiteScope([], ['site-b'])).toEqual({ kind: 'only', siteIds: ['site-b'] });
  });

  it('#96 TC3 a user limited to sites A and C sees both when they ask for none', () => {
    expect(resolveSiteScope(['site-a', 'site-c'], [])).toEqual({ kind: 'only', siteIds: ['site-a', 'site-c'] });
  });

  it('#96 TC4 a user limited to site A who asks for site B sees nothing', () => {
    expect(resolveSiteScope(['site-a'], ['site-b'])).toEqual({ kind: 'only', siteIds: [] });
  });

  it('#96 TC5 a user who asks for one of their sites and another sees only their own', () => {
    expect(resolveSiteScope(['site-a', 'site-c'], ['site-c', 'site-d'])).toEqual({ kind: 'only', siteIds: ['site-c'] });
  });
});

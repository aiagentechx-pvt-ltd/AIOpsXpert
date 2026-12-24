import { SiteScope } from '@aiopsxpert/domain';

/**
 * The sites a request may see, from the user's own sites and the sites asked for in the filter.
 * No user sites means the user is not limited, as in `hasSiteAccess`; no requested sites means no filter.
 */
export function resolveSiteScope(userSiteIds: string[], requestedSiteIds: string[]): SiteScope {
  if (userSiteIds.length === 0 && requestedSiteIds.length === 0) return { kind: 'all' };
  if (userSiteIds.length === 0) return { kind: 'only', siteIds: requestedSiteIds };
  if (requestedSiteIds.length === 0) return { kind: 'only', siteIds: userSiteIds };

  // May be empty: a user who asks only for other people's sites sees nothing, never everything.
  return { kind: 'only', siteIds: requestedSiteIds.filter((siteId) => userSiteIds.includes(siteId)) };
}

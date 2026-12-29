/**
 * Compares the licences of the installed packages with quality/license-policy.json. Pure,
 * so it is tested without reading node_modules.
 */

const NO_LICENSE = 'none declared';

/** Reads the licence a package.json names. Old packages have an object, or a list in `licenses`; each entry of a list counts. */
export function readLicense({ license, licenses }) {
  const entries = [license ?? licenses ?? []].flat();
  if (entries.length === 0) return NO_LICENSE;
  return entries.map((entry) => entry.type ?? entry).join(' AND ');
}

/** Lists the packages the policy does not allow, and the exceptions that no package needs. */
export function comparePackagesWithPolicy(packages, { allowedLicenses, exceptions }) {
  // One name for each exception, so that each can be compared with the packages on its own.
  const exceptionsByName = exceptions.flatMap(({ packages: patterns, license }) =>
    patterns.map((pattern) => ({ pattern, license })),
  );
  return {
    refusedPackages: findRefusedPackages(packages, allowedLicenses, exceptionsByName),
    unusedExceptions: findUnusedExceptions(packages, exceptionsByName),
  };
}

function findRefusedPackages(packages, allowedLicenses, exceptions) {
  const refusedPackages = packages.filter(({ name, license }) => {
    const ownExceptions = exceptions.filter(({ pattern }) => matchesName(pattern, name));
    return !isAllowed(license, [...allowedLicenses, ...ownExceptions.map((exception) => exception.license)]);
  });
  // The same version can be installed in several places.
  return [...new Set(refusedPackages.map(({ name, version, license }) => `${name}@${version}: ${license}`))];
}

function findUnusedExceptions(packages, exceptions) {
  return exceptions
    .filter(
      ({ pattern, license }) => !packages.some((entry) => matchesName(pattern, entry.name) && entry.license.includes(license)),
    )
    .map(({ pattern, license }) => `${pattern}: ${license}`);
}

/** A `*` at the end stands for the platform, as in `lightningcss-linux-x64-gnu`. */
function matchesName(pattern, name) {
  return pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern;
}

/** `A AND B` needs both licences, `A OR B` needs one. An expression that mixes them is refused, so that a person looks at it. */
function isAllowed(license, allowedLicenses) {
  // Only a single pair of brackets around the whole expression is taken off.
  const expression = license.replace(/^\(([^()]*)\)$/, '$1');
  if (expression.includes(' AND ')) return expression.split(' AND ').every((part) => allowedLicenses.includes(part));
  return expression.split(' OR ').some((part) => allowedLicenses.includes(part));
}

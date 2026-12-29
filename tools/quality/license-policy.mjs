/**
 * Compares the licences of the installed packages with quality/license-policy.json. Pure,
 * so it is tested without reading node_modules.
 */

const NO_LICENSE = 'none declared';

/** Reads the licence a package.json names. Old packages have an object, or a list in `licenses`; each entry of a list counts. */
export function readLicense({ license, licenses }) {
  const entries = [license ?? licenses ?? []].flat();
  return entries.map((entry) => entry.type ?? entry).join(' AND ') || NO_LICENSE;
}

/** Lists the packages the policy does not allow, and the exceptions that no package needs. */
export function comparePackagesWithPolicy(packages, { allowedLicenses, exceptions }) {
  const refusedPackages = packages
    .filter(({ name, license }) => {
      const ownExceptions = exceptions.filter((exception) => exception.packages.some((pattern) => matchesName(pattern, name)));
      return !isAllowed(license, [...allowedLicenses, ...ownExceptions.map((exception) => exception.license)]);
    })
    .map(({ name, version, license }) => `${name}@${version}: ${license}`);

  const unusedExceptions = exceptions.flatMap((exception) =>
    exception.packages
      .filter(
        (pattern) => !packages.some(({ name, license }) => matchesName(pattern, name) && license.includes(exception.license)),
      )
      .map((pattern) => `${pattern}: ${exception.license}`),
  );

  return { refusedPackages: [...new Set(refusedPackages)], unusedExceptions };
}

/** A `*` at the end stands for the platform, as in `lightningcss-linux-x64-gnu`. */
function matchesName(pattern, name) {
  return pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern;
}

/** `A AND B` needs both licences, `A OR B` needs one. An expression that mixes them is refused, so that a person looks at it. */
function isAllowed(license, allowedLicenses) {
  const expression = license.replace(/^\(([^()]*)\)$/, '$1');
  if (expression.includes(' AND ')) return expression.split(' AND ').every((part) => allowedLicenses.includes(part));
  return expression.split(' OR ').some((part) => allowedLicenses.includes(part));
}

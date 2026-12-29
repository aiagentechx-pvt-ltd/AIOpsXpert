/** Compares what knip found with quality/knip-baseline.json. Pure, so it is tested without running knip. */

/**
 * Turns knip's JSON report into the unused names per file and kind, and the unused
 * dependencies.
 */
export function summariseFindings(report) {
  const unusedCode = report.issues.flatMap(({ file, files, exports, types }) => [
    { file, kind: 'files', unusedNames: namesOf(files) },
    { file, kind: 'exports', unusedNames: namesOf(exports) },
    { file, kind: 'types', unusedNames: namesOf(types) },
  ]);
  return {
    unusedCode: unusedCode.filter(({ unusedNames }) => unusedNames.length > 0),
    unusedDependencies: report.issues.flatMap((issue) => [...namesOf(issue.dependencies), ...namesOf(issue.devDependencies)]),
  };
}

function namesOf(knipItems = []) {
  return knipItems.map(({ name }) => name);
}

/** Lists the findings the baseline does not allow, and the baseline entries that are out of date. */
export function compareWithBaseline(findings, baseline) {
  const { unusedCode, unusedDependencies } = findings;
  const allowedCounts = listAllowedCounts(baseline);
  const newDependencies = unusedDependencies.filter((name) => !baseline.unusedDependencies.includes(name));
  const staleDependencies = baseline.unusedDependencies.filter((name) => !unusedDependencies.includes(name));

  const newCode = unusedCode.flatMap((finding) => {
    const allowedCount = findSameKind(allowedCounts, finding)?.count ?? 0;
    return describeNewCode(finding, allowedCount);
  });
  const staleCounts = allowedCounts.flatMap((allowed) => {
    const currentCount = findSameKind(unusedCode, allowed)?.unusedNames.length ?? 0;
    return describeStaleCount(allowed, currentCount);
  });

  return {
    newFindings: [...newCode, ...newDependencies.map((name) => `package.json: nothing imports "${name}"`)],
    staleEntries: [...staleCounts, ...staleDependencies.map((name) => `unusedDependencies: remove "${name}"`)],
  };
}

/** Turns the counts per file of the baseline into one list. */
export function listAllowedCounts(baseline) {
  return Object.entries(baseline.unusedCodeByFile).flatMap(([file, countByKind]) =>
    Object.entries(countByKind).map(([kind, count]) => ({ file, kind, count })),
  );
}

function findSameKind(entries, { file, kind }) {
  return entries.find((entry) => entry.file === file && entry.kind === kind);
}

function describeNewCode({ file, kind, unusedNames }, allowedCount) {
  if (unusedNames.length <= allowedCount) return [];
  if (kind === 'files') return [`${file}: nothing imports this file`];
  // A count cannot tell which symbol is new, so all of them are named.
  return [`${file}: ${unusedNames.length} unused ${kind}, the baseline allows ${allowedCount} (${unusedNames.join(', ')})`];
}

function describeStaleCount({ file, kind, count }, currentCount) {
  if (currentCount >= count) return [];
  if (currentCount === 0) return [`${file}: remove "${kind}"`];
  return [`${file}: lower "${kind}" from ${count} to ${currentCount}`];
}

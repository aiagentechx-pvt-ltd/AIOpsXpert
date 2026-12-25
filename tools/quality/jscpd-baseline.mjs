/**
 * Compares the copied code that jscpd found with quality/jscpd-baseline.json. Pure, so it
 * is tested without running jscpd.
 *
 * The comparison uses one number for each file: how many tokens of it are copied.
 * - Line ranges do not work: an edit higher up in the file moves them.
 * - Pairs of files do not work: with three copies jscpd names pairs around one of them, so
 *   cleaning up that one makes a pair of the other two appear.
 */

const WORD_OR_SYMBOL = /\w+|[^\s\w]/g;

/**
 * Turns jscpd's JSON report into the copied tokens and the places of the copies, by file.
 * `readLines` returns the lines of a file.
 */
export function summariseCopiedCode({ duplicates }, readLines) {
  const clonesByFile = new Map();
  for (const [place, otherPlace] of duplicates.flatMap(bothDirections)) {
    clonesByFile.set(place.name, [...(clonesByFile.get(place.name) ?? []), { place, otherPlace }]);
  }

  return new Map(
    [...clonesByFile].map(([file, clones]) => [
      file,
      { copiedTokens: countCopiedTokens(readLines(file), clones), copies: clones.map(describeCopy) },
    ]),
  );
}

function bothDirections({ firstFile, secondFile }) {
  return [
    [firstFile, secondFile],
    [secondFile, firstFile],
  ];
}

/** Counts a line once, also when several clones cover it. */
function countCopiedTokens(lines, clones) {
  const copiedLines = lines.filter((_, index) => clones.some(({ place }) => place.start <= index + 1 && index + 1 <= place.end));
  return copiedLines.join('\n').match(WORD_OR_SYMBOL)?.length ?? 0;
}

function describeCopy({ place, otherPlace }) {
  return `${place.start}-${place.end} as in ${otherPlace.name}:${otherPlace.start}-${otherPlace.end}`;
}

/**
 * Lists the copied code the baseline does not allow, and the baseline entries that are out
 * of date. A difference smaller than `smallestClone` tokens passes: it cannot be a whole
 * clone, and reformatting the same code changes the count a little.
 */
export function compareWithBaseline(copiedCode, baseline, smallestClone) {
  const baselineByFile = new Map(Object.entries(baseline));
  const newFindings = [...copiedCode].flatMap(([file, { copiedTokens, copies }]) => {
    const allowedTokens = baselineByFile.get(file)?.copiedTokens ?? 0;
    if (copiedTokens - allowedTokens < smallestClone) return [];
    // A count cannot tell which copy is new, so all of them are named.
    return [`${file}: ${copiedTokens} copied tokens, the baseline allows ${allowedTokens} (${copies.join('; ')})`];
  });
  const staleEntries = [...baselineByFile].flatMap(([file, { copiedTokens: allowedTokens }]) => {
    const copiedTokens = copiedCode.get(file)?.copiedTokens ?? 0;
    if (copiedTokens === 0) return [`remove "${file}"`];
    if (allowedTokens - copiedTokens < smallestClone) return [];
    return [`${file}: lower "copiedTokens" from ${allowedTokens} to ${copiedTokens}`];
  });

  return { newFindings, staleEntries };
}

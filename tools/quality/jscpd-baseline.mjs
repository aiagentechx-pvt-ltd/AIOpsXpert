/**
 * Compares the copied code that jscpd found with quality/jscpd-baseline.json. Pure, so it
 * is tested without running jscpd.
 *
 * The comparison uses one number for each file: how many tokens of it are copied.
 * - Line ranges do not work: an edit higher up in the file moves them.
 * - Pairs of files do not work: with three copies jscpd names pairs around one of them, so
 *   cleaning up that one makes a pair of the other two appear.
 */

// Counted here and not taken from jscpd: it counts per clone, so lines in two clones would count twice.
// The count is never below jscpd's, which takes a string or `=>` as one token,
// so a new clone of `minTokens` always reaches the limit in `compareWithBaseline`.
const WORD_OR_SYMBOL = /\w+|[^\s\w]/g;

/**
 * Turns jscpd's JSON report into the copied tokens and the places of the copies, by file.
 * `readLines` returns the lines of a file.
 */
export function summariseCopiedCode({ duplicates }, readLines) {
  const clonesByFile = new Map();
  for (const clone of duplicates.flatMap(seenFromBothPlaces)) {
    const file = clone.place.name;
    const earlierClones = clonesByFile.get(file) ?? [];
    clonesByFile.set(file, [...earlierClones, clone]);
  }

  return new Map(
    [...clonesByFile].map(([file, clones]) => [
      file,
      { copiedTokens: countCopiedTokens(readLines(file), clones), copies: clones.map(describeCopy) },
    ]),
  );
}

function seenFromBothPlaces({ firstFile, secondFile }) {
  const firstPlace = withSlashes(firstFile);
  const secondPlace = withSlashes(secondFile);
  return [
    { place: firstPlace, otherPlace: secondPlace },
    { place: secondPlace, otherPlace: firstPlace },
  ];
}

/** On Windows, jscpd names files with `\`. The baseline always uses `/`. */
function withSlashes(place) {
  return { ...place, name: place.name.replaceAll('\\', '/') };
}

/** Counts a line once, also when several clones cover it. */
function countCopiedTokens(lines, clones) {
  const copiedLines = lines.filter((_, index) => {
    const lineNumber = index + 1;
    return clones.some(({ place }) => place.start <= lineNumber && lineNumber <= place.end);
  });
  return copiedLines.join('\n').match(WORD_OR_SYMBOL)?.length ?? 0;
}

function describeCopy({ place, otherPlace }) {
  return `${place.start}-${place.end} as in ${otherPlace.name}:${otherPlace.start}-${otherPlace.end}`;
}

/**
 * Lists the copied code the baseline does not allow, and the baseline entries that are out
 * of date. A difference smaller than `minTokens`, the smallest clone jscpd reports, passes:
 * reformatting the same code changes the count a little.
 */
export function compareWithBaseline(copiedCode, baseline, minTokens) {
  const baselineByFile = new Map(Object.entries(baseline));
  const newFindings = [...copiedCode].flatMap(([file, { copiedTokens, copies }]) => {
    const allowedTokens = baselineByFile.get(file)?.copiedTokens ?? 0;
    if (copiedTokens - allowedTokens < minTokens) return [];
    // A count cannot tell which copy is new, so all of them are named.
    return [`${file}: ${copiedTokens} copied tokens, the baseline allows ${allowedTokens} (${copies.join('; ')})`];
  });
  const staleEntries = [...baselineByFile].flatMap(([file, { copiedTokens: allowedTokens }]) => {
    const copiedTokens = copiedCode.get(file)?.copiedTokens ?? 0;
    if (copiedTokens === 0) return [`remove "${file}"`];
    if (allowedTokens - copiedTokens < minTokens) return [];
    return [`${file}: lower "copiedTokens" from ${allowedTokens} to ${copiedTokens}`];
  });

  return { newFindings, staleEntries };
}

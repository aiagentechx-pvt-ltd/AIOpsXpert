/** Prints a title and its lines, indented. Prints nothing when there are no lines. */
export function printList(title, lines) {
  if (lines.length === 0) return;
  process.stdout.write([title, ...lines].join('\n  ') + '\n');
}

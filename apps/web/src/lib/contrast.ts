const BLACK = '#000000';
const WHITE = '#ffffff';

/** How well two colours, written as `#rrggbb`, can be told apart: from 1 to 21, as WCAG 2 defines it. */
export function contrastRatio(first: string, second: string): number {
  const luminances = [relativeLuminance(first), relativeLuminance(second)];
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

/** Black or white, whichever is easier to read on the background. One of them always has a contrast of at least 4.5. */
export function readableTextOn(background: string): string {
  return contrastRatio(BLACK, background) >= contrastRatio(WHITE, background) ? BLACK : WHITE;
}

/** From 0 for black to 1 for white, with the weights and the curve of WCAG 2. */
function relativeLuminance(colour: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(colour.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

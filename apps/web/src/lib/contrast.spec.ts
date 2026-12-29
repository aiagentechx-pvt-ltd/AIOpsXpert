import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio, readableTextOn } from './contrast';

const READABLE = 4.5;
/** The path starts at the repository root, where the tests run. */
const GLOBALS_CSS = readFileSync('apps/web/src/app/globals.css', 'utf8');

type Theme = 'light' | 'dark';

/** The variables that one block of `globals.css`, such as `.dark`, declares. */
function readVariables(selector: string): [string, string][] {
  const start = GLOBALS_CSS.indexOf(`\n${selector} {`);
  const lines = GLOBALS_CSS.slice(start, GLOBALS_CSS.indexOf('\n}', start)).split('\n');
  return lines.flatMap((line) => {
    const [name, value] = line.trim().replace(';', '').split(': ');
    return name.startsWith('--') && value ? [[name, value]] : [];
  });
}

const LIGHT_VARIABLES = new Map([...readVariables('@theme'), ...readVariables(':root')]);
const DARK_VARIABLES = new Map([...LIGHT_VARIABLES, ...readVariables('.dark')]);

/** The value behind `--color-<name>`, following each `var(...)` to the end. */
function readColour(name: string, theme: Theme): string {
  const variables = theme === 'light' ? LIGHT_VARIABLES : DARK_VARIABLES;
  let value = variables.get(`--color-${name}`);
  while (value?.startsWith('var(')) {
    const [reference] = value.slice('var('.length, -1).split(',');
    value = variables.get(reference);
  }
  if (!value) throw new Error(`globals.css has no colour "${name}" for the ${theme} theme`);
  return value;
}

/** What a translucent colour looks like on an opaque one. */
function blend(colour: string, opacity: number, below: string): string {
  const channels = [1, 3, 5].map((start) => {
    const [top, bottom] = [colour, below].map((hex) => parseInt(hex.slice(start, start + 2), 16));
    return Math.round(top * opacity + bottom * (1 - opacity));
  });
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** The colour the user sees: the dark card is translucent and lies on the page. */
function readVisibleColour(name: string, theme: Theme): string {
  const value = readColour(name, theme);
  const translucent = value.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/);
  if (!translucent) return value;
  const [red, green, blue] = translucent.slice(1, 4).map((channel) => Number(channel).toString(16).padStart(2, '0'));
  return blend(`#${red}${green}${blue}`, Number(translucent[4]), readColour('background', theme));
}

const THEMES: Theme[] = ['light', 'dark'];

const PAIRS = THEMES.flatMap((theme) => [
  { theme, text: 'primary-foreground', background: 'primary' },
  { theme, text: 'secondary-foreground', background: 'secondary' },
  { theme, text: 'accent-foreground', background: 'accent' },
  { theme, text: 'destructive-foreground', background: 'destructive' },
  { theme, text: 'popover-foreground', background: 'popover' },
  { theme, text: 'destructive', background: 'background' },
  { theme, text: 'destructive', background: 'card' },
  { theme, text: 'destructive', background: 'popover' },
]);

describe('Colours of the themes', () => {
  it.each(PAIRS)('#533 TC1 $text on $background can be read in the $theme theme', ({ theme, text, background }) => {
    const ratio = contrastRatio(readColour(text, theme), readVisibleColour(background, theme));

    expect(ratio).toBeGreaterThanOrEqual(READABLE);
  });

  it.each(THEMES)('#533 TC1 destructive on its own tint can be read in the %s theme', (theme) => {
    const destructive = readColour('destructive', theme);
    // The error boxes are `bg-destructive/10` on a card.
    const tint = blend(destructive, 0.1, readVisibleColour('card', theme));

    expect(contrastRatio(destructive, tint)).toBeGreaterThanOrEqual(READABLE);
  });

  it.each([
    { colour: '#facc15', text: '#000000' },
    { colour: '#1e3a8a', text: '#ffffff' },
    { colour: '#0ea5e9', text: '#000000' },
    { colour: '#6366f1', text: '#000000' },
    { colour: '#f43f5e', text: '#000000' },
  ])('#533 TC2 the text on $colour is $text', ({ colour, text }) => {
    expect(readableTextOn(colour)).toBe(text);
    expect(contrastRatio(text, colour)).toBeGreaterThanOrEqual(READABLE);
  });

  it.each(['primary', 'secondary', 'accent'])('#533 globals.css starts with the text that suits %s', (brandColour) => {
    expect(readColour(`${brandColour}-foreground`, 'light')).toBe(readableTextOn(readColour(brandColour, 'light')));
  });

  it('#533 the contrast goes from 1 for the same colour to 21 for black on white', () => {
    expect(contrastRatio('#0ea5e9', '#0ea5e9')).toBe(1);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21);
  });
});

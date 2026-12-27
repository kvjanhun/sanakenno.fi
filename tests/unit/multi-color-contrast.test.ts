import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RANKS } from '@sanakenno/shared';
import { rankColor } from '../../packages/web/src/features/theme/rank-colors.js';

const CSS = fs
  .readFileSync(path.resolve('packages/web/src/styles/tokens.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

type Rgb = [number, number, number];

interface Rule {
  selector: string;
  media: string;
  declarations: Map<string, string>;
}

/** Every rule that declares color tokens, in source order. */
function readTokenRules(): Rule[] {
  const rules: Rule[] = [];
  const read = (css: string, media: string) => {
    for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      const declarations = new Map(
        [...body!.matchAll(/(--color-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
      );
      if (declarations.size > 0) rules.push({ selector: selector!.trim(), media, declarations });
    }
  };
  let rest = CSS;
  while (rest.length > 0) {
    const start = rest.indexOf('@media');
    read(start < 0 ? rest : rest.slice(0, start), '');
    if (start < 0) break;
    const open = rest.indexOf('{', start);
    let depth = 1;
    let end = open + 1;
    for (; depth > 0; end++) depth += rest[end] === '{' ? 1 : rest[end] === '}' ? -1 : 0;
    read(rest.slice(open + 1, end - 1), rest.slice(start, open));
    rest = rest.slice(end);
  }
  return rules;
}

const RULES = readTokenRules();
const specificity = (selector: string) => (selector.match(/:root|\[/g) ?? []).length;

/** The tokens on <html> for a palette, resolved by the same cascade as the browser. */
function tokensFor(palette: string, theme: 'light' | 'dark' | null, systemDark: boolean) {
  const root = document.createElement('html');
  root.setAttribute('data-palette', palette);
  if (theme) root.setAttribute('data-theme', theme);
  const matching = RULES.filter(
    (rule) =>
      (rule.media === '' || (systemDark && rule.media.includes('prefers-color-scheme: dark'))) &&
      // jsdom only matches :root on an attached document, so drop it from the selector
      root.matches(rule.selector.replace(/^:root/, 'html')),
  ).sort((a, b) => specificity(a.selector) - specificity(b.selector));
  const tokens = new Map(matching.flatMap((rule) => [...rule.declarations]));

  const resolve = (value: string): Rgb => {
    const hex = /^#([0-9a-f]{6})$/i.exec(value);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as Rgb;
    const ref = /^var\((--color-[\w-]+)\)$/.exec(value);
    if (ref) return resolve(tokens.get(ref[1]!) ?? `undefined token ${ref[1]}`);
    const mix = /^color-mix\(in srgb, (var\([\w-]+\)) (\d+)%, (var\([\w-]+\))\)$/.exec(value);
    if (mix) {
      const [a, b] = [resolve(mix[1]!), resolve(mix[3]!)];
      const share = Number(mix[2]) / 100;
      return a.map((channel, i) => channel * share + b[i]! * (1 - share)) as Rgb;
    }
    throw new Error(`Cannot resolve ${value}`);
  };
  return (name: string) => resolve(`var(--color-${name})`);
}

function contrast(a: Rgb, b: Rgb): number {
  const luminance = (rgb: Rgb) => {
    const [r, g, bl] = rgb.map((channel) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT_PAIRS = [
  ['on-action', 'action'],
  ['on-accent', 'accent'],
  ['accent', 'bg-primary'],
  ['accent', 'bg-secondary'],
  ['link', 'bg-primary'],
  ['link', 'bg-secondary'],
  ['game', 'bg-primary'],
  ['game', 'bg-secondary'],
  ['hint', 'bg-primary'],
  ['hint', 'bg-secondary'],
  ['on-center-tile', 'center-tile'],
  ['on-rank-button', 'rank-button'],
  ['rank-current', 'bg-primary'],
  ['on-selected', 'selected'],
  ['link', 'day-selected'],
  ['text-primary', 'day-selected'],
  ['heading', 'panel'],
  ['heading', 'panel-header'],
  ['on-badge', 'badge'],
  ['on-badge', 'badge-soft'],
  ['text-secondary', 'bg-secondary'],
  ['text-tertiary', 'bg-secondary'],
] as const;

const RANK_TOKENS = RANKS.map((rank) => rankColor(rank.name).replace(/^var\(--color-|\)$/g, ''));

/** Bars, borders, icons and the large center letter. */
const MARK_PAIRS = [
  ['on-center', 'center'],
  ['center', 'bg-primary'],
  ['progress', 'bg-primary'],
  ['progress', 'bg-secondary'],
  ['meter', 'bg-primary'],
  ['meter', 'bg-secondary'],
  ['action', 'bg-primary'],
  ['selected-border', 'bg-primary'],
  ['milestone', 'bg-primary'],
  ['celebration', 'bg-primary'],
  ['icon', 'bg-primary'],
  ['game', 'day-selected'],
  ['text-tertiary', 'day-selected'],
  // The empty bar in the game, then in the statistics
  ...RANK_TOKENS.flatMap((rank) => [
    [rank, 'bg-secondary'] as const,
    [rank, 'bg-primary'] as const,
  ]),
] as const;

describe('Multi-color palette contrast (Spec 87)', () => {
  it.each([
    ['light', 'light', false],
    ['light on a dark system', 'light', true],
    ['dark', 'dark', false],
    ['automatic on a dark system', null, true],
  ] as const)('keeps text at 4.5:1 and marks at 3:1 in %s', (_name, theme, systemDark) => {
    const token = tokensFor('moni', theme, systemDark);
    const tooLow = [
      ...TEXT_PAIRS.map((pair) => ({ pair, min: 4.5 })),
      ...MARK_PAIRS.map((pair) => ({ pair, min: 3 })),
    ]
      .map(({ pair: [fg, bg], min }) => ({ fg, bg, min, ratio: contrast(token(fg), token(bg)) }))
      .filter(({ ratio, min }) => ratio < min);

    expect(tooLow).toEqual([]);
  });

  it('gives the same dark colors for "Tumma" and for a dark system', () => {
    const explicit = tokensFor('moni', 'dark', false);
    const automatic = tokensFor('moni', null, true);
    for (const name of new Set([...TEXT_PAIRS, ...MARK_PAIRS].flat())) {
      expect([name, automatic(name)]).toEqual([name, explicit(name)]);
    }
  });

  it('gives every rank a color of its own (Spec 89)', () => {
    for (const theme of ['light', 'dark'] as const) {
      const token = tokensFor('moni', theme, false);
      expect(new Set(RANK_TOKENS.map((rank) => token(rank).join())).size).toBe(RANKS.length);
    }
  });

  it('leaves the one-accent palettes on their accent', () => {
    const token = tokensFor('meri', 'light', false);
    for (const role of [
      'action',
      'link',
      'center',
      'game',
      'progress',
      'icon',
      'heading',
      ...RANK_TOKENS,
    ]) {
      expect([role, token(role)]).toEqual([role, token('accent')]);
    }
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RANKS, THEME_IDS } from '@sanakenno/shared';
import { STRONGEST_SHADE_WORDS } from '../../packages/web/src/features/gameplay/hints.js';
import { rankColor } from '../../packages/web/src/features/theme/rank-colors.js';
import { timeShares } from '../../packages/web/src/features/theme/time-color.js';
import {
  ACCENT_THEME_IDS,
  swatchColor,
} from '../../packages/web/src/features/theme/usePaletteStore.js';

const CSS = ['rank-colors.css', 'tokens.css']
  .map((file) => fs.readFileSync(path.resolve('packages/web/src/styles', file), 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

type Rgb = [number, number, number];

interface Rule {
  selector: string;
  media: string;
  declarations: Map<string, string>;
}

const blend = (color: Rgb, share: number, base: Rgb) =>
  color.map((channel, i) => channel * share + base[i]! * (1 - share)) as Rgb;

/** Every rule that declares color tokens, in source order. */
function readTokenRules(): Rule[] {
  const rules: Rule[] = [];
  const read = (css: string, media: string) => {
    for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      const declarations = new Map(
        [...body!.matchAll(/(--color-[\w-]+|--matrix-shade)\s*:\s*([^;]+);/g)].map((m) => [
          m[1]!,
          m[2]!.trim().replace(/\s+/g, ' ').replace('( ', '(').replace(' )', ')'),
        ]),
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
function tokensFor(
  palette: string,
  theme: 'light' | 'dark' | null,
  systemDark: boolean,
  {
    rank,
    rankColors = palette === 'moni',
    seconds,
  }: { rank?: number; rankColors?: boolean; seconds?: number } = {},
) {
  const root = document.createElement('html');
  if (rank !== undefined) root.setAttribute('data-rank', String(rank));
  root.toggleAttribute('data-rank-colors', rankColors);
  root.setAttribute('data-palette', palette);
  const shares = timeShares(seconds ?? 0);
  root.toggleAttribute('data-time-color', seconds !== undefined);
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
    const mix = /^color-mix\(in srgb, (var\([\w-]+\)) (.+)%, (var\([\w-]+\))\)$/.exec(
      value.replace(/var\((--time-\w+)\)/, (_, name: string) => {
        if (!(name in shares)) throw new Error(`Unknown share ${name}`);
        return shares[name]!;
      }),
    );
    if (mix) {
      const [a, b] = [resolve(mix[1]!), resolve(mix[3]!)];
      const share = Number(mix[2]) / 100;
      return blend(a, share, b);
    }
    throw new Error(`Cannot resolve ${value}`);
  };
  return Object.assign((name: string) => resolve(`var(--color-${name})`), {
    share: (name: string) => parseFloat(tokens.get(name)!) / 100,
  });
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
  // Spec 92
  ['text-primary', 'raised'],
  ['text-primary', 'float'],
  ['text-primary', 'chip'],
  ['link', 'raised'],
  ['link', 'chip'],
  ['link', 'action-soft'],
  ['error', 'bg-primary'],
  ['error', 'bg-secondary'],
  ['error', 'danger-soft'],
  ['on-action-empty', 'action-empty'],
  ['on-error', 'error'],
  // Spec 94
  ['success', 'bg-primary'],
  ['success', 'announcement-tile'],
  ['done', 'bg-primary'],
  ['done', 'bg-secondary'],
  ['clue', 'bg-secondary'],
  ['matrix-label', 'bg-primary'],
  ['matrix-length', 'bg-primary'],
  ['puzzle-number', 'bg-primary'],
  ['on-found-pangram', 'found-pangram'],
  ['on-found-pangram', 'bg-primary'],
  ['on-upgrade', 'upgrade'],
  // Spec 95
  ['pangram', 'bg-primary'],
  ['pangram', 'bg-secondary'],
  ['words-left', 'bg-primary'],
  ['value', 'bg-secondary'],
  ['value', 'raised'],
  ['revealed', 'bg-secondary'],
  ['on-word-pangram', 'word-pangram'],
  ['text-secondary', 'word-pangram-missed'],
  ['text-primary', 'points'],
  ['on-word-pangram', 'points-pangram'],
  // Spec 96. The found mark in the hint matrix is `success` on the page, above.
  ['text-primary', 'hex-hi'],
  ['text-primary', 'hex-lo'],
] as const;

/** The same in every palette (Spec 97). */
const MESSAGE_PAIRS = [
  ['on-message-ok', 'message-ok'],
  ['on-message-special', 'message-special'],
  ['on-message-notice', 'message-notice'],
  ['on-message-error', 'message-error'],
  ['on-refound', 'refound'],
] as const;

const ACHIEVEMENT_TIERS = ['bronze', 'silver', 'gold', 'diamond', 'master'] as const;
const TIER_TOKENS = ['tier-bronze', 'tier-silver', 'tier-gold'] as const;
const RANK_TOKENS = RANKS.map((rank) => rankColor(rank.name).replace(/^var\(--color-|\)$/g, ''));

/** Bars, borders, icons and the large center letter. */
const MARK_PAIRS = [
  ['on-center', 'center'],
  ['on-key', 'key'],
  ['on-message-error', 'key-delete-hi'],
  ['on-message-error', 'key-delete-lo'],
  ['on-message-ok', 'key-accept-hi'],
  ['on-message-ok', 'key-accept-lo'],
  ['center', 'bg-primary'],
  ['progress', 'bg-primary'],
  ['meter', 'bg-primary'],
  ['meter', 'bg-secondary'],
  ['meter', 'track'],
  ['action', 'bg-primary'],
  ['selected-border', 'bg-primary'],
  ['day-ring', 'day-selected'],
  ['switch-knob', 'switch-off'],
  ['switch-knob', 'link'],
  ['link', 'float'],
  ['milestone', 'bg-primary'],
  ['icon', 'bg-primary'],
  // The circles for "Vaalea", "Tumma" and "Automaattinen" on their buttons
  ['mode-edge', 'raised'],
  ['mode-edge', 'selected'],
  // Hint level dots on both tabs, and the arrow that shows more hints
  ['clue', 'bg-primary'],
  ['clue', 'raised'],
  ['game', 'day-selected'],
  ['text-tertiary', 'day-selected'],
  // The celebration card, the empty bar in the game and in the statistics, the rank list and
  // the current rank in it, and the archive
  ...RANK_TOKENS.flatMap((rank) =>
    (
      [
        'bg-primary',
        'bg-secondary',
        'rank-track',
        'track',
        'chip',
        'raised',
        'day-selected',
      ] as const
    ).map((surface) => [rank, surface] as const),
  ),
  ...TIER_TOKENS.flatMap((tier) => [[tier, 'track'] as const, [tier, 'bg-secondary'] as const]),
] as const;

/**
 * The honey yellow of rank 0 is under 3:1 on white. It only fills things that a dark letter, icon or
 * text on them shows, or a dot beside the rank's name, so text on it is what has to be readable.
 */
const isHoney = (color: Rgb, honey: Rgb) => color.join() === honey.join();

/** Not from the own color: a faint edge on a filled button, a mark in a circle, and the medals. */
const NOT_OWN_COLOR = new Set(['selected-border', 'mode-edge', ...TIER_TOKENS]);

describe('Multi-color palette contrast (Spec 87)', () => {
  it.each([
    ['light', 'light', false],
    ['light on a dark system', 'light', true],
    ['dark', 'dark', false],
    ['automatic on a dark system', null, true],
  ] as const)('keeps text at 4.5:1 and marks at 3:1 in %s', (_name, theme, systemDark) => {
    const tooLow = [undefined, ...RANKS.map((rank) => rank.pct)].flatMap((rank) => {
      const token = tokensFor('moni', theme, systemDark, { rank });
      return [
        ...TEXT_PAIRS.map((pair) => ({ pair, min: 4.5 })),
        ...MARK_PAIRS.map((pair) => ({ pair, min: 3 })),
      ]
        .map(({ pair: [fg, bg], min }) => ({
          rank,
          fg,
          bg,
          min,
          ratio: contrast(token(fg), token(bg)),
        }))
        .filter(({ ratio, min }) => ratio < min)
        .filter(
          ({ min, fg }) => !(min === 3 && theme === 'light' && isHoney(token(fg), token('rank-0'))),
        );
    });

    expect(tooLow).toEqual([]);
  });

  it.each([
    ['light', 'light', false],
    ['dark', 'dark', false],
    ['automatic on a dark system', null, true],
  ] as const)('keeps every second of Pikakenno readable in %s (Spec 111)', (_name, theme, dark) => {
    // A bar or a key may be faint on white like the honey yellow, but not what is on it
    const onSurface = new Set(['center', 'progress', 'action']);
    const pairs = [
      ...TEXT_PAIRS.map((pair) => ({ pair, min: 4.5 })),
      ...MARK_PAIRS.filter(([fg]) => theme !== 'light' || !onSurface.has(fg)).map((pair) => ({
        pair,
        min: 3,
      })),
    ].filter(({ pair: [fg] }) => !(RANK_TOKENS as string[]).includes(fg));
    const tooLow = Array.from({ length: 61 }, (_, seconds) => {
      const token = tokensFor('moni', theme, dark, { rank: 40, seconds });
      return pairs
        .map(({ pair: [fg, bg], min }) => ({
          seconds,
          fg,
          bg,
          min,
          ratio: contrast(token(fg), token(bg)),
        }))
        .filter(({ ratio, min }) => ratio < min);
    }).flat();
    expect(tooLow).toEqual([]);
  });

  it('goes from green through yellow to red, and an own color replaces it (Spec 111)', () => {
    for (const theme of ['light', 'dark'] as const) {
      const center = (seconds: number, palette = 'moni') =>
        tokensFor(palette, theme, false, { rank: 40, seconds })('center');
      const byRank = tokensFor('moni', theme, false);
      expect(center(60)).toEqual(byRank('time-green-fill'));
      expect(center(90)).toEqual(center(60));
      expect(center(30)).toEqual(byRank('rank-0-fill'));
      expect(center(0)).toEqual(byRank('time-red-fill'));
      const link = (seconds: number) =>
        tokensFor('moni', theme, false, { rank: 40, seconds })('link');
      expect(link(60)).toEqual(byRank('rank-20-text'));
      expect(link(30)).toEqual(byRank('rank-0-text'));
      expect(link(0)).toEqual(byRank('rank-55-text'));
      const colors = Array.from({ length: 61 }, (_, seconds) => center(seconds).join());
      expect(new Set(colors).size).toBe(61);
      expect(center(0, 'meri')).toEqual(byRank('rank-10-fill'));
    }
  });

  it('keeps the name of a tier at 4.5:1 on its tinted pill (Spec 92)', () => {
    const share =
      Number(
        /\.tier-pill \{\s*background: color-mix\(in srgb, var\(--tone\) (\d+)%/.exec(CSS)![1],
      ) / 100;
    const tooLow = (['light', 'dark'] as const).flatMap((theme) => {
      const token = tokensFor('moni', theme, false);
      return ACHIEVEMENT_TIERS.map((tier) => {
        const pill = blend(token(`tier-${tier}`), share, token('tier-pill'));
        return { theme, tier, ratio: contrast(token(`tier-${tier}-text`), pill) };
      });
    });
    expect(tooLow.filter(({ ratio }) => ratio < 4.5)).toEqual([]);
  });

  it.each(THEME_IDS)(
    'keeps the strongest shade of the hint matrix readable in %s (Specs 94, 96)',
    (palette) => {
      const perWord = /var\(--matrix-shade\) \+ var\(--words\) \* (\d+)%/.exec(CSS)!;
      for (const [theme, systemDark] of [
        ['light', false],
        ['dark', false],
        [null, true],
      ] as const) {
        for (const { pct } of palette === 'moni' ? RANKS : RANKS.slice(-1)) {
          const token = tokensFor(palette, theme, systemDark, { rank: pct });
          const strongest =
            token.share('--matrix-shade') + (STRONGEST_SHADE_WORDS * Number(perWord[1])) / 100;
          const cell = blend(token('clue'), strongest, token('bg-primary'));
          expect([pct, contrast(token('text-primary'), cell) >= 4.5]).toEqual([pct, true]);
        }
      }
    },
  );

  it('keeps every own color as readable as "Pelin mukaan" (Spec 103)', () => {
    const tooLow = THEME_IDS.filter((id) => id !== 'moni').flatMap((palette) =>
      (
        [
          ['light', false],
          ['dark', false],
          [null, true],
        ] as const
      ).flatMap(([theme, systemDark]) => {
        const token = tokensFor(palette, theme, systemDark);
        return [
          ...TEXT_PAIRS.map((pair) => ({ pair, min: 4.5 })),
          ...MARK_PAIRS.filter(([fg]) => !NOT_OWN_COLOR.has(fg)).map((pair) => ({ pair, min: 3 })),
        ]
          .map(({ pair: [fg, bg], min }) => ({
            palette,
            theme,
            fg,
            bg,
            min,
            ratio: contrast(token(fg), token(bg)),
          }))
          .filter(({ ratio, min }) => ratio < min)
          .filter(
            ({ min, fg }) =>
              !(min === 3 && theme === 'light' && isHoney(token(fg), token('rank-0-fill'))),
          );
      }),
    );
    expect(tooLow).toEqual([]);
  });

  it('gives each rank an own color with the center it has in "Pelin mukaan" (Spec 103)', () => {
    const choices = ACCENT_THEME_IDS.filter((id) => id !== 'mono');
    for (const [theme, systemDark] of [
      ['light', false],
      ['dark', false],
      [null, true],
    ] as const) {
      const own = choices.map((palette) => {
        const token = tokensFor(palette, theme, systemDark);
        const swatch = token(swatchColor(palette).replace(/^var\(--color-|\)$/g, ''));
        expect([palette, swatch]).toEqual([palette, token('center')]);
        return token('center').join();
      });
      const byRank = RANKS.map(({ pct: rank }) =>
        tokensFor('moni', theme, systemDark, { rank })('center').join(),
      );
      expect(own.toSorted()).toEqual(byRank.toSorted());
    }
  });

  it('gives messages the same readable colors in every palette (Spec 97)', () => {
    for (const [theme, systemDark] of [
      ['light', true],
      ['dark', false],
      [null, true],
    ] as const) {
      const colors = THEME_IDS.map((palette) => {
        const token = tokensFor(palette, theme, systemDark);
        for (const [fg, bg] of MESSAGE_PAIRS) {
          expect([fg, contrast(token(fg), token(bg)) >= 4.5]).toEqual([fg, true]);
        }
        return MESSAGE_PAIRS.flat().map((name) => token(name).join());
      });
      expect(new Set(colors.map(String)).size).toBe(1);
    }
  });

  it('gives the same dark colors for "Tumma" and for a dark system', () => {
    for (const { pct: rank } of RANKS) {
      const explicit = tokensFor('moni', 'dark', false, { rank });
      const automatic = tokensFor('moni', null, true, { rank });
      for (const name of new Set([...TEXT_PAIRS, ...MARK_PAIRS, ...MESSAGE_PAIRS].flat())) {
        expect([rank, name, automatic(name)]).toEqual([rank, name, explicit(name)]);
      }
    }
  });

  it('gives every rank a color of its own (Spec 89)', () => {
    for (const theme of ['light', 'dark'] as const) {
      const token = tokensFor('moni', theme, false);
      expect(new Set(RANK_TOKENS.map((rank) => token(rank).join())).size).toBe(RANKS.length);
    }
  });

  it('gives the center the color of the rank on screen (Spec 98)', () => {
    const centers = RANKS.map(({ pct: rank }) => tokensFor('moni', 'light', false, { rank }));
    expect(centers.map((token) => token('center'))).toEqual(
      RANKS.map(({ pct }, i) => centers[i]!(`rank-${pct}`)),
    );
  });

  it('gives a one-accent palette rank colors in the bar only when asked (Spec 98)', () => {
    const own = tokensFor('meri', 'dark', false, { rank: 40, rankColors: true });
    expect(own('rank-40')).toEqual(tokensFor('moni', 'dark', false)('rank-40'));
    expect(own('center')).toEqual(own('rank-10-fill'));
  });

  it('uses the text tone of an own color for text and its fill for bars', () => {
    const token = tokensFor('meri', 'light', false);
    for (const [tone, roles] of [
      ['rank-10-text', ['link', 'game', 'hint', 'icon', 'heading', 'accent']],
      ['rank-10-button', ['action', 'selected', 'rank-button']],
      ['rank-10-fill', ['center', 'key', 'progress', ...RANK_TOKENS]],
    ] as const) {
      for (const role of roles) expect([role, token(role)]).toEqual([role, token(tone)]);
    }
  });

  it('keeps the locked theme dashed border token visible on raised surfaces in moni', () => {
    for (const [theme, systemDark] of [
      ['light', false],
      ['dark', false],
    ] as const) {
      const token = tokensFor('moni', theme, systemDark);
      expect(contrast(token('mark-open'), token('raised'))).toBeGreaterThanOrEqual(1.5);
    }
  });
});

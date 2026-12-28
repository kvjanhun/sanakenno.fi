import { describe, expect, it } from 'vitest';
import { PlayerPreferencesSchema } from '../../packages/shared/src/schemas/domain.js';
import {
  mergePalette,
  resolveThemeId,
  type PalettePreference,
} from '../../packages/shared/src/index.js';

const T1 = '2026-01-01T00:00:00.000Z';
const T2 = '2026-02-01T00:00:00.000Z';
const T3 = '2026-03-01T00:00:00.000Z';

const none: PalettePreference = {};
const unmarked: PalettePreference = { themeId: 'hehku' };
const chosen: PalettePreference = { themeId: 'hehku', themeChosen: true };
const moni: PalettePreference = { themeId: 'moni' };
const meri: PalettePreference = { themeId: 'meri', themeChosen: true };

describe('resolveThemeId', () => {
  it('shows the default for a missing palette and an unmarked hehku only', () => {
    expect(resolveThemeId(undefined)).toBe('moni');
    expect(resolveThemeId(null, true)).toBe('moni');
    expect(resolveThemeId('hehku')).toBe('moni');
    expect(resolveThemeId('hehku', true)).toBe('hehku');
    expect(resolveThemeId('moni')).toBe('moni');
    expect(resolveThemeId('meri')).toBe('meri');
    expect(resolveThemeId('meri', true)).toBe('meri');
  });
});

describe('mergePalette', () => {
  it.each([
    // older, newer, result
    [none, none, none],
    [none, unmarked, unmarked],
    [none, chosen, chosen],
    [none, moni, moni],
    [none, meri, meri],
    [unmarked, none, unmarked],
    [unmarked, unmarked, unmarked],
    [unmarked, chosen, chosen],
    [unmarked, moni, moni],
    [unmarked, meri, meri],
    [chosen, none, chosen],
    [chosen, unmarked, chosen],
    [chosen, chosen, chosen],
    [chosen, moni, moni],
    [chosen, meri, meri],
    [moni, none, moni],
    [moni, unmarked, moni],
    [moni, chosen, chosen],
    [moni, moni, moni],
    [moni, meri, meri],
    [meri, none, meri],
    [meri, unmarked, unmarked],
    [meri, chosen, chosen],
    [meri, moni, moni],
    [meri, meri, meri],
  ])('merges an older %j with a newer %j into %j', (older, newer, result) => {
    const a = { ...older, updated_at: T1 };
    const b = { ...newer, updated_at: T2 };
    for (const merged of [mergePalette(a, b), mergePalette(b, a)]) {
      expect({ themeId: merged.themeId, themeChosen: merged.themeChosen }).toEqual({
        themeId: result.themeId,
        themeChosen: result.themeChosen,
      });
    }
  });

  it('goes by the time of the pick, not by the time of the save', () => {
    const picked = { ...chosen, themeChosenAt: T2, updated_at: T2 };
    const savedLater = { ...moni, themeChosenAt: T1, updated_at: T3 };
    const result = { ...chosen, themeChosenAt: T2 };
    expect(mergePalette(picked, savedLater)).toEqual(result);
    expect(mergePalette(savedLater, picked)).toEqual(result);
  });

  it('dates a palette without a time by its save, and takes no repeat of it as a new pick', () => {
    const first = { ...meri, updated_at: T1 };
    const repeat: PalettePreference = { themeId: 'meri' };
    expect(mergePalette(null, first)).toEqual({ ...meri, themeChosenAt: T1 });
    expect(mergePalette(first, { ...repeat, updated_at: T3 })).toEqual({
      ...meri,
      themeChosenAt: T1,
    });
    expect(mergePalette(first, { ...meri, themeChosenAt: T3, updated_at: T3 })).toEqual({
      ...meri,
      themeChosenAt: T3,
    });
  });

  it('takes the incoming palette on a tie, and returns nothing when there is none', () => {
    const at = { updated_at: T1 };
    expect(mergePalette({ ...moni, ...at }, { ...meri, ...at }).themeId).toBe('meri');
    expect(mergePalette(undefined, at)).toEqual({});
  });
});

describe('PlayerPreferencesSchema', () => {
  it('drops a mark or a time it cannot read, and keeps the palette', () => {
    const saved = { themeId: 'meri', updated_at: T1 };
    expect(
      PlayerPreferencesSchema.parse({ ...saved, themeChosen: 'yes', themeChosenAt: 'eilen' }),
    ).toEqual(saved);
    expect(PlayerPreferencesSchema.parse({ ...saved, themeChosenAt: T2 })).toEqual({
      ...saved,
      themeChosenAt: T2,
    });
  });
});

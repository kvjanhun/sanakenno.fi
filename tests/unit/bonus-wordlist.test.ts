import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getCanonicalLemma } from '@sanakenno/shared';
import { afterEach, describe, expect, it } from 'vitest';
import {
  getBonusWordlist,
  loadBonusWordlist,
  setBonusWordlist,
} from '../../packages/server/src/features/puzzle/bonus-wordlist.js';
import { filterBonusWordlist } from '../../scripts/filter-bonus-wordlist.js';

describe('Bonus wordlist filtering, loader & canonical lemmas (unit)', () => {
  afterEach(() => {
    setBonusWordlist([]);
  });

  it('filters synthetic Vuoden sanapoiminnot TSV entries against main wordlist and resolves collisions', () => {
    const sample = [
      'Hakusana\tVuosi\tLähde',
      'aivomätä\t2025\thtml-2025',
      'e‑polttoaine\t2023\thtml-2023', // non-breaking hyphen \u2011
      'Dubai-suklaa\t2025\thtml-2025',
      'dubaisuklaa\t2025\thtml-2025', // normalized collision -> prefers unhyphenated
      'pokekakku\t2017\thtml-2017',
      'poke-kakku\t2017\thtml-2017', // reverse order -> still prefers unhyphenated
      'vaaratiedote\t2026\thtml-2026', // already in mainWords
      'temu-\t2025\thtml-2025', // prefix
      '-lainen\t2020\thtml-2020', // suffix
      'sininen aalto\t2026\thtml-2026', // space
      '2D-koodi\t2026\thtml-2026', // digit
      'unc\t2026\thtml-2026', // < 4 chars
      'a'.repeat(33) + '\t2026\thtml-2026', // > 32 chars
      '#metoo-kampanja\t2017\thtml-2017', // invalid char
      'ääripiirteinen\t2026\thtml-2026',
    ].join('\n');

    const mainWords = new Set(['vaaratiedote', 'kana']);
    const result = filterBonusWordlist(sample, mainWords);

    expect(result.words).toEqual([
      'aivomätä',
      'dubaisuklaa',
      'e-polttoaine',
      'pokekakku',
      'ääripiirteinen',
    ]);
    expect(result.hyphenatedWords).toEqual(['e-polttoaine']);

    expect(result.stats).toEqual({
      totalInputLines: 15,
      filteredCount: 5,
      hyphenatedCompoundCount: 1,
      prefixesDropped: 1,
      suffixesDropped: 1,
      spacesDropped: 1,
      digitsDropped: 1,
      shortWordsDropped: 1,
      longWordsDropped: 1,
      invalidCharsDropped: 1,
      inMainWordlistDropped: 1,
      normalizedCollisionsResolved: 2,
    });
  });

  it('loads, normalizes, and handles missing files via loadBonusWordlist() and setBonusWordlist()', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanakenno-bonus-wordlist-'));
    const tmpFile = path.join(tmpDir, 'bonus_test.txt');
    fs.writeFileSync(tmpFile, 'Aivomätä\ne‑polttoaine\nunc\n12345\n#metoo\n', 'utf8');

    try {
      const words = loadBonusWordlist(tmpFile);
      expect(Array.from(words).sort()).toEqual(['aivomätä', 'epolttoaine']);
      expect(Array.from(getBonusWordlist()).sort()).toEqual(['aivomätä', 'epolttoaine']);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    expect(loadBonusWordlist('/tmp/non-existent-sanakenno-bonus-wordlist.txt').size).toBe(0);

    setBonusWordlist(['Zoom-ponnari', 'ala', 'a'.repeat(33), 'bad!']);
    expect(Array.from(getBonusWordlist())).toEqual(['zoomponnari']);
  });

  it('resolves hyphenated bonus words to their canonical lemmas in @sanakenno/shared', () => {
    expect(getCanonicalLemma('epolttoaine')).toBe('e-polttoaine');
    expect(getCanonicalLemma('zoomponnari')).toBe('zoom-ponnari');
  });
});

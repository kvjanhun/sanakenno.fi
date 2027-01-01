import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Finnish alphabet characters accepted in Sanakenno (a–ö, including å). */
const FINNISH_LETTERS = new Set('abcdefghijklmnopqrstuvwxyzåäö'.split(''));
const MIN_WORD_LENGTH = 4;
const MAX_WORD_LENGTH = 32;

export interface BonusWordlistFilterStats {
  totalInputLines: number;
  filteredCount: number;
  hyphenatedCompoundCount: number;
  prefixesDropped: number;
  suffixesDropped: number;
  spacesDropped: number;
  digitsDropped: number;
  shortWordsDropped: number;
  longWordsDropped: number;
  invalidCharsDropped: number;
  inMainWordlistDropped: number;
  normalizedCollisionsResolved: number;
}

export interface BonusFilterResult {
  words: string[];
  hyphenatedWords: string[];
  stats: BonusWordlistFilterStats;
}

/**
 * Filter raw Kotus Vuoden sanapoiminnot entries into Sanakenno supporter bonus words.
 * Drops entries already in `mainWords` and deduplicates hyphenated/unhyphenated pairs
 * preferring the unhyphenated form.
 */
export function filterBonusWordlist(
  rawContent: string,
  mainWords: ReadonlySet<string>,
): BonusFilterResult {
  const lines = rawContent.split(/\r?\n/).filter(Boolean);
  const dataLines = lines[0]?.startsWith('Hakusana\t') ? lines.slice(1) : lines;

  // Map normalized (hyphen-stripped) form -> preferred display lemma
  const byNormalized = new Map<string, string>();
  const stats: BonusWordlistFilterStats = {
    totalInputLines: dataLines.length,
    filteredCount: 0,
    hyphenatedCompoundCount: 0,
    prefixesDropped: 0,
    suffixesDropped: 0,
    spacesDropped: 0,
    digitsDropped: 0,
    shortWordsDropped: 0,
    longWordsDropped: 0,
    invalidCharsDropped: 0,
    inMainWordlistDropped: 0,
    normalizedCollisionsResolved: 0,
  };

  for (const line of dataLines) {
    const rawWord = line.split('\t')[0];
    if (!rawWord) continue;

    const word = rawWord
      .replaceAll('\u2011', '-')
      .replaceAll('\u00ad', '')
      .replaceAll('\u200f', '')
      .replaceAll('\u200b', '')
      .trim()
      .toLowerCase();

    if (!word) continue;

    if (word.startsWith('-')) {
      stats.suffixesDropped += 1;
      continue;
    }
    if (word.endsWith('-')) {
      stats.prefixesDropped += 1;
      continue;
    }
    if (word.includes(' ')) {
      stats.spacesDropped += 1;
      continue;
    }
    if (/[0-9]/.test(word)) {
      stats.digitsDropped += 1;
      continue;
    }

    const unhyphenated = word.replaceAll('-', '');
    if (unhyphenated.length < MIN_WORD_LENGTH) {
      stats.shortWordsDropped += 1;
      continue;
    }
    if (unhyphenated.length > MAX_WORD_LENGTH) {
      stats.longWordsDropped += 1;
      continue;
    }

    let hasInvalidChar = false;
    for (const ch of word) {
      if (ch !== '-' && !FINNISH_LETTERS.has(ch)) {
        hasInvalidChar = true;
        break;
      }
    }
    if (hasInvalidChar) {
      stats.invalidCharsDropped += 1;
      continue;
    }

    if (mainWords.has(unhyphenated)) {
      stats.inMainWordlistDropped += 1;
      continue;
    }

    const existing = byNormalized.get(unhyphenated);
    if (existing === undefined) {
      byNormalized.set(unhyphenated, word);
    } else if (existing !== word) {
      // Prefer the unhyphenated form when both variants appear
      if (existing.includes('-') && !word.includes('-')) {
        byNormalized.set(unhyphenated, word);
      }
      stats.normalizedCollisionsResolved += 1;
    }
  }

  const sortedWords = Array.from(byNormalized.values()).sort((a, b) => a.localeCompare(b, 'fi'));
  const hyphenatedWords = sortedWords.filter((w) => w.includes('-'));

  stats.filteredCount = sortedWords.length;
  stats.hyphenatedCompoundCount = hyphenatedWords.length;

  return {
    words: sortedWords,
    hyphenatedWords,
    stats,
  };
}

function run(): void {
  const rootDir = path.resolve(import.meta.dirname, '..');
  const inputPath = path.join(rootDir, 'packages/server/assets/kotus_sanapoiminnot_2010_2026.tsv');
  const mainWordlistPath = path.join(rootDir, 'packages/server/assets/kotus_words.txt');
  const outputBonusWords = path.join(rootDir, 'packages/server/assets/bonus_words.txt');
  const outputHyphenatedJson = path.join(
    rootDir,
    'packages/shared/src/bonus-hyphenated-words.json',
  );

  console.log(`Reading ${mainWordlistPath}...`);
  const mainRaw = readFileSync(mainWordlistPath, 'utf8');
  const mainWords = new Set<string>();
  for (const line of mainRaw.split(/\r?\n/)) {
    const trimmed = line.trim().toLowerCase().replaceAll('\u2011', '-').replaceAll('-', '');
    if (trimmed) mainWords.add(trimmed);
  }

  console.log(`Reading ${inputPath}...`);
  const raw = readFileSync(inputPath, 'utf8');
  const result = filterBonusWordlist(raw, mainWords);

  console.log('Filtering stats:', result.stats);

  console.log(`Writing ${result.words.length} entries to ${outputBonusWords}...`);
  writeFileSync(outputBonusWords, `${result.words.join('\n')}\n`, 'utf8');

  console.log(
    `Writing ${result.hyphenatedWords.length} hyphenated lemmas to ${outputHyphenatedJson}...`,
  );
  writeFileSync(
    outputHyphenatedJson,
    `${JSON.stringify(result.hyphenatedWords, null, 2)}\n`,
    'utf8',
  );

  console.log('Bonus wordlist filtering complete!');
}

const isMain = process.argv[1]?.endsWith('filter-bonus-wordlist.ts');
if (isMain) {
  run();
}

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  isFinnishAlphabetOnly,
  MAX_WORD_LENGTH,
  MIN_WORD_LENGTH,
  normalizeWord,
} from '@sanakenno/shared';

let _bonusWords = new Set<string>();
let _bonusWordlistLoaded = false;

function resolveDefaultBonusWordlistPath(): string | null {
  const candidates = [
    process.env.BONUS_WORDLIST_PATH,
    path.resolve(import.meta.dirname, '../../../assets/bonus_words.txt'),
  ];

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function normalizeBonusEntries(entries: Iterable<string>): Set<string> {
  const words = new Set<string>();
  for (const line of entries) {
    const raw = line.trim().toLowerCase().replaceAll('\u2011', '-');
    if (!raw) continue;
    const normalized = normalizeWord(raw);
    if (
      normalized.length >= MIN_WORD_LENGTH &&
      normalized.length <= MAX_WORD_LENGTH &&
      isFinnishAlphabetOnly(normalized)
    ) {
      words.add(normalized);
    }
  }
  return words;
}

/**
 * Load the bundled supporter bonus wordlist from disk, lowercasing and stripping hyphens.
 */
export function loadBonusWordlist(customPath?: string): Set<string> {
  const targetPath = customPath ?? resolveDefaultBonusWordlistPath();
  if (!targetPath || !existsSync(targetPath)) {
    _bonusWords = new Set();
    _bonusWordlistLoaded = true;
    return _bonusWords;
  }

  const content = readFileSync(targetPath, 'utf8');
  _bonusWords = normalizeBonusEntries(content.split(/\r?\n/));
  _bonusWordlistLoaded = true;
  return _bonusWords;
}

/**
 * Return the currently loaded in-memory bundled bonus wordlist.
 */
export function getBonusWordlist(): Set<string> {
  if (!_bonusWordlistLoaded && _bonusWords.size === 0) {
    loadBonusWordlist();
  }
  return _bonusWords;
}

/**
 * Replace the in-memory bundled bonus wordlist (for testing and deterministic seeding).
 */
export function setBonusWordlist(words: Iterable<string>): void {
  _bonusWords = normalizeBonusEntries(words);
  _bonusWordlistLoaded = true;
}

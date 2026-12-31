import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeLettersKey, normalizeWord, type SuggestionQualityGrade } from '@sanakenno/shared';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RATINGS_PATH = join(__dirname, '..', '..', '..', 'assets', 'pangram-ratings.json');

const WEAK_RATING = 2;
const WELL_KNOWN_RATING = 4;

export interface PangramRatings {
  /** How well players know each pangram, from 1 (obscure) to 5 (known to everyone). */
  ratings: Readonly<Record<string, number>>;
  /** Pangrams that make a letter set risky however well known they are. */
  sensitive: readonly string[];
}

export interface PangramQuality {
  grade: SuggestionQualityGrade;
  bestRating: number;
}

const NO_RATINGS: PangramRatings = { ratings: {}, sensitive: [] };
const UNREVIEWED: PangramQuality = { grade: 'unreviewed', bestRating: 0 };

let ratingsOverride: PangramRatings | null = null;
let cachedRatings: PangramRatings | null = null;

export function setPangramRatingsForTesting(
  ratings: Record<string, number> | null,
  sensitive: string[] = [],
): void {
  ratingsOverride = ratings ? { ratings, sensitive } : null;
}

export function loadPangramRatings(): PangramRatings {
  if (ratingsOverride) return ratingsOverride;
  if (cachedRatings) return cachedRatings;
  if (!existsSync(RATINGS_PATH)) return NO_RATINGS;
  try {
    const raw = JSON.parse(readFileSync(RATINGS_PATH, 'utf-8')) as Partial<PangramRatings>;
    cachedRatings = { ratings: raw.ratings ?? {}, sensitive: raw.sensitive ?? [] };
    return cachedRatings;
  } catch {
    return NO_RATINGS;
  }
}

function gradePangrams(pangrams: Array<{ rating: number; sensitive: boolean }>): PangramQuality {
  const bestRating = Math.max(...pangrams.map((p) => p.rating));
  const weakCount = pangrams.filter((p) => p.rating <= WEAK_RATING).length;

  if (bestRating <= WEAK_RATING || pangrams.some((p) => p.sensitive)) {
    return { grade: 'risky', bestRating };
  }
  const isGood = bestRating >= WELL_KNOWN_RATING && weakCount * 2 <= pangrams.length;
  return { grade: isGood ? 'good' : 'ok', bestRating };
}

/**
 * Return a lookup from a normalized letter set to its quality, computed from the
 * rated pangrams that are not blocked right now.
 */
export function buildPangramQualityLookup(
  { ratings, sensitive }: PangramRatings,
  blockedWords: readonly string[],
): (lettersKey: string) => PangramQuality {
  const blocked = new Set(blockedWords.map((word) => normalizeWord(word)));
  const sensitiveWords = new Set(sensitive);
  const pangramsBySet = new Map<string, Array<{ rating: number; sensitive: boolean }>>();

  for (const [word, rating] of Object.entries(ratings)) {
    if (blocked.has(word)) continue;
    const key = normalizeLettersKey(Array.from(word));
    const entry = { rating, sensitive: sensitiveWords.has(word) };
    const pangrams = pangramsBySet.get(key);
    if (pangrams) pangrams.push(entry);
    else pangramsBySet.set(key, [entry]);
  }

  return (lettersKey) => {
    const pangrams = pangramsBySet.get(lettersKey);
    return pangrams ? gradePangrams(pangrams) : UNREVIEWED;
  };
}

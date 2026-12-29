import { scoreWord } from '@sanakenno/shared';
import { useBonusWordsStore } from './useBonusWordsStore.js';

export interface BonusWordsProps {
  slot: number;
  allLetters: Set<string>;
}

/** The found bonus words with their own points, below the words of the puzzle. */
export function BonusWords({ slot, allLetters }: BonusWordsProps): React.JSX.Element | null {
  const found = useBonusWordsStore((s) => s.found);
  const loadedSlot = useBonusWordsStore((s) => s.slot);
  if (loadedSlot !== slot || found.length === 0) return null;

  const points = found.reduce((sum, word) => sum + scoreWord(word, allLetters), 0);
  return (
    <section
      className="mt-3 rounded-xl px-3 py-2 text-sm"
      style={{ backgroundColor: 'var(--color-bg-secondary)', color: 'var(--color-text-primary)' }}
      aria-label="Lisäsanat"
      data-testid="bonus-words"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold">Lisäsanat</span>
        <span className="font-bold tabular-nums" style={{ color: 'var(--color-link)' }}>
          +{points} p
        </span>
      </div>
      <p className="m-0 font-[var(--font-mono)] break-words">
        {[...found].sort((a, b) => a.localeCompare(b, 'fi')).join(', ')}
      </p>
    </section>
  );
}

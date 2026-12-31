import { useMemo } from 'react';
import { compareFinnishAlphabetically, isPangram } from '@sanakenno/shared';
import { Trash2, Undo2 } from 'lucide-react';

interface WordListProps {
  words: string[];
  letters: string;
  loading: boolean;
  onBlock: (word: string) => void;
  blockedWords?: ReadonlySet<string>;
  onUnblock?: (word: string) => void;
}

const NO_WORDS: ReadonlySet<string> = new Set();

export function WordList({
  words,
  letters,
  loading,
  onBlock,
  blockedWords = NO_WORDS,
  onUnblock,
}: WordListProps): React.JSX.Element {
  const sorted = useMemo(() => [...words].sort(compareFinnishAlphabetically), [words]);
  const letterSet = useMemo(
    () => new Set(letters.toLowerCase().replace(/[^a-zåäö]/g, '')),
    [letters],
  );
  const allowed = sorted.filter((word) => !blockedWords.has(word));
  const pangramCount =
    letterSet.size === 7 ? allowed.filter((word) => isPangram(word, letterSet)).length : 0;

  if (loading) {
    return (
      <div className="text-sm py-4 text-center" style={{ color: 'var(--color-text-secondary)' }}>
        Ladataan sanoja...
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="text-sm py-4 text-center" style={{ color: 'var(--color-text-secondary)' }}>
        Ei sanoja
      </div>
    );
  }

  return (
    <div>
      <div
        className="text-xs mb-3 font-medium tabular-nums"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        {allowed.length} {allowed.length === 1 ? 'sana' : 'sanaa'}, {pangramCount}{' '}
        {pangramCount === 1 ? 'pangrammi' : 'pangrammia'}
      </div>
      <div
        className="grid gap-x-3 gap-y-1 text-xs"
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
        }}
      >
        {sorted.map((word) => {
          const blocked = blockedWords.has(word);
          const pg = !blocked && letterSet.size === 7 && isPangram(word, letterSet);
          return (
            <div key={word} className="flex items-center gap-1.5 group py-0.5 min-w-0">
              <button
                type="button"
                onClick={() => (blocked ? onUnblock?.(word) : onBlock(word))}
                className="inline-flex h-6 w-6 max-md:h-9 max-md:w-9 items-center justify-center rounded-md opacity-60 max-md:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer transition-opacity shrink-0"
                style={{
                  color: blocked ? 'var(--color-accent)' : 'var(--color-error)',
                  background: 'none',
                  border: 'none',
                }}
                title={blocked ? `Palauta "${word}"` : `Estä "${word}"`}
                aria-label={blocked ? `Palauta ${word}` : `Estä ${word}`}
              >
                {blocked ? (
                  <Undo2 size={13} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
              <span
                className="min-w-0 break-words"
                style={{
                  color: pg
                    ? 'var(--color-accent)'
                    : blocked
                      ? 'var(--color-text-secondary)'
                      : 'var(--color-text-primary)',
                  textDecoration: blocked ? 'line-through' : undefined,
                  fontWeight: pg ? 700 : 400,
                }}
              >
                {word}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

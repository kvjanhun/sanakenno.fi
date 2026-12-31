import { useEffect, useMemo, useRef } from 'react';
import { getCanonicalLemma, isPangram, toColumns } from '@sanakenno/shared';
import { DictionaryWord } from './DictionaryWord.js';
import { ChevronDownIcon } from './icons.js';
import { useCustomWords } from './useCustomWords.js';

/** Where the row of recent words fades out, `--fade-width` in tokens.css. */
const FADE_WIDTH_PX = 28;

export interface FoundWordsProps {
  foundWords: string[];
  recentWords: string[];
  showAll?: boolean;
  allLetters: Set<string>;
  /** Without it only the row of recent words is shown. */
  onToggleShowAll?: () => void;
  lastResubmittedWord: string | null;
  customWordHashes?: string[];
  /** The words without a Kotus entry, when they are known as such. */
  customWords?: ReadonlySet<string>;
  /** Beside the count: the share key when the layout of the keys has it here, or ending Pikakenno. */
  action?: React.ReactNode;
}

export function FoundWords({
  foundWords,
  recentWords,
  showAll = false,
  allLetters,
  onToggleShowAll,
  lastResubmittedWord,
  customWordHashes,
  customWords: knownCustomWords,
  action,
}: FoundWordsProps): React.JSX.Element | null {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const sorted = useMemo(
    () => [...foundWords].sort((a, b) => a.localeCompare(b, 'fi')),
    [foundWords],
  );

  const columns = useMemo(() => toColumns(sorted), [sorted]);

  const hashedCustomWords = useCustomWords(foundWords, customWordHashes);
  const customWords = knownCustomWords ?? hashedCustomWords;

  const count = recentWords.length;
  const latestWord = recentWords[0];

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0;
    }
  }, [count, latestWord]);

  // Bring the highlighted word into the visible part of the row. scrollIntoView could also move the page.
  useEffect(() => {
    const row = scrollContainerRef.current;
    const word = lastResubmittedWord === null ? null : row?.querySelector('[data-refound]');
    if (!row || !word) return;
    const visible = row.getBoundingClientRect();
    const { left, right } = word.getBoundingClientRect();
    const visibleRight = visible.right - FADE_WIDTH_PX;
    if (left < visible.left) row.scrollLeft -= visible.left - left;
    else if (right > visibleRight) row.scrollLeft += right - visibleRight;
  }, [lastResubmittedWord, showAll]);

  if (foundWords.length === 0) {
    return action ? <div className="flex justify-end">{action}</div> : null;
  }

  const countText = foundWords.length === 1 ? 'löydetty sana' : 'löydettyä sanaa';
  const collapsed = recentWords;

  return (
    <section className="w-full" data-testid="found-words">
      <div className="flex items-center justify-between mb-2">
        <div
          className="flex items-center gap-1.5 text-sm"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <span
            data-testid="found-words-count"
            className="font-bold"
            style={{ color: 'var(--color-link)' }}
          >
            {foundWords.length}
          </span>
          <span>{countText}</span>
        </div>
        <div className="flex items-center gap-2">
          {action}
          {onToggleShowAll && (
            <button
              type="button"
              onClick={onToggleShowAll}
              aria-expanded={showAll}
              className="flex items-center gap-1 text-sm font-medium cursor-pointer bg-transparent border-none px-2 py-2 -mx-2 -my-2 rounded-lg transition-colors"
              style={{ color: 'var(--color-link)' }}
            >
              <span>{showAll ? 'Vähemmän' : 'Kaikki'}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-3.5 w-3.5 items-center justify-center transition-transform duration-150"
                style={{
                  transform: showAll ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              >
                <ChevronDownIcon size={14} strokeWidth={2.5} />
              </span>
            </button>
          )}
        </div>
      </div>

      {showAll ? (
        <div className="flex gap-6 flex-wrap">
          {columns.map((col, ci) => (
            <ul key={ci} className="list-none p-0 m-0">
              {col.map((word) => {
                const displayWord = getCanonicalLemma(word);
                const refound = word === lastResubmittedWord;
                const pangram = isPangram(word, allLetters);
                return (
                  <li
                    key={word}
                    className="font-[var(--font-mono)] text-sm transition-colors duration-300"
                    style={{
                      color: refound
                        ? 'var(--color-on-refound)'
                        : pangram
                          ? 'var(--color-on-found-pangram)'
                          : 'var(--color-text-primary)',
                      fontWeight: pangram ? 700 : 400,
                    }}
                  >
                    <DictionaryWord
                      word={word}
                      hasEntry={!customWords.has(word)}
                      showTitle
                      refound={refound}
                      className={refound ? '-mx-[5px] rounded-md px-[5px]' : ''}
                      style={{
                        color: 'inherit',
                        backgroundColor: refound ? 'var(--color-refound)' : undefined,
                      }}
                    >
                      {displayWord}
                    </DictionaryWord>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      ) : (
        <div ref={scrollContainerRef} className="fade-end w-full overflow-x-auto scrollbar-none">
          <div
            className="fade-end-space flex gap-1.5"
            style={{ flexWrap: 'nowrap', width: 'max-content' }}
          >
            {collapsed.map((word) => {
              const displayWord = getCanonicalLemma(word);
              const refound = word === lastResubmittedWord;
              const pangram = isPangram(word, allLetters);
              const [background, color] = refound
                ? ['var(--color-refound)', 'var(--color-on-refound)']
                : pangram
                  ? ['var(--color-found-pangram)', 'var(--color-on-found-pangram)']
                  : ['var(--color-bg-secondary)', 'var(--color-text-primary)'];
              return (
                <DictionaryWord
                  key={word}
                  word={word}
                  hasEntry={!customWords.has(word)}
                  showTitle
                  refound={refound}
                  className="font-[var(--font-mono)] text-sm px-2 py-0.5 rounded-full transition-colors duration-300 animate-pill-slide-in"
                  style={{
                    flexShrink: 0,
                    backgroundColor: background,
                    color,
                    border: 'var(--border-width) solid var(--color-outline)',
                    fontWeight: pangram ? 700 : 400,
                  }}
                >
                  {displayWord}
                </DictionaryWord>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

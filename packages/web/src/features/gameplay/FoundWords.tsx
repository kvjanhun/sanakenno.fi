import { useEffect, useMemo, useRef } from 'react';
import { getCanonicalLemma, isPangram, toColumns } from '@sanakenno/shared';
import { getRecentWordRank } from '../bonus-words/recent-order.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { DictionaryWord } from './DictionaryWord.js';
import { ChevronDownIcon, SparklesIcon } from './icons.js';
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
  /** Found bonus words for supporters, merged into the same list when shown. */
  extraWords?: string[];
  /** Total available bonus words in this puzzle; shows the n/N toggle when > 0. */
  extraWordsTotal?: number;
  /** Whether extra words are shown inline in the list. */
  showExtraWords?: boolean;
  onToggleExtraWords?: () => void;
  /** Caption shown when viewing unsaved replay bonus words. */
  extraWordsUnsaved?: boolean;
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
  extraWords = [],
  extraWordsTotal = 0,
  showExtraWords = true,
  onToggleExtraWords,
  extraWordsUnsaved = false,
  action,
}: FoundWordsProps): React.JSX.Element | null {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const extraSet = useMemo(() => new Set(extraWords), [extraWords]);
  const shownExtraWords = useMemo(
    () => (showExtraWords ? extraWords : []),
    [showExtraWords, extraWords],
  );

  const mergedSorted = useMemo(
    () => [...foundWords, ...shownExtraWords].sort((a, b) => a.localeCompare(b, 'fi')),
    [foundWords, shownExtraWords],
  );

  const columns = useMemo(() => toColumns(mergedSorted), [mergedSorted]);

  const collapsed = useMemo(() => {
    if (shownExtraWords.length === 0) return recentWords;
    return [...recentWords, ...[...shownExtraWords].reverse()].sort(
      (a, b) => getRecentWordRank(b) - getRecentWordRank(a),
    );
  }, [recentWords, shownExtraWords]);

  const hashedCustomWords = useCustomWords(foundWords, customWordHashes);
  const customWords = knownCustomWords ?? hashedCustomWords;

  const visibleCount = collapsed.length;
  const latestWord = collapsed[0];

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0;
    }
  }, [visibleCount, latestWord]);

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

  const hasExtraFeature = extraWordsTotal > 0;
  if (foundWords.length === 0 && !hasExtraFeature) {
    return action ? <div className="flex justify-end">{action}</div> : null;
  }

  const countText = foundWords.length === 1 ? 'löydetty sana' : 'löydettyä sanaa';
  const showWords = mergedSorted.length > 0;

  return (
    <section className="w-full" data-testid="found-words">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
        <div
          className="flex items-center gap-1.5 text-sm"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <span
            data-testid="found-words-count"
            className="font-bold tabular-nums"
            style={{ color: 'var(--color-link)' }}
          >
            {foundWords.length}
          </span>
          <span>{countText}</span>
        </div>
        <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap justify-end">
          {action}
          {hasExtraFeature && onToggleExtraWords && (
            <button
              type="button"
              onClick={onToggleExtraWords}
              aria-pressed={showExtraWords}
              data-testid="toggle-extra-words"
              className="flex items-center gap-1 text-sm font-medium cursor-pointer bg-transparent border-none px-1 py-2 -mx-1 -my-2 rounded-lg transition-colors tabular-nums whitespace-nowrap"
              style={{
                color: !showExtraWords
                  ? 'var(--color-text-secondary)'
                  : extraWords.length >= extraWordsTotal
                    ? 'var(--color-success)'
                    : 'var(--color-link)',
              }}
            >
              <ColorIcon
                line={SparklesIcon}
                flat="sparkles"
                size={13}
                colorSize={16}
                strokeWidth={2.2}
                muted={!showExtraWords}
              />
              <span>
                Lisäsanat {extraWords.length}/{extraWordsTotal}
              </span>
            </button>
          )}
          {onToggleShowAll && showWords && (
            <button
              type="button"
              onClick={onToggleShowAll}
              aria-expanded={showAll}
              className="flex items-center gap-1 text-sm font-medium cursor-pointer bg-transparent border-none px-1 py-2 -mx-1 -my-2 rounded-lg transition-colors whitespace-nowrap"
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

      {showWords &&
        (showAll ? (
          <div className="flex gap-6 flex-wrap">
            {columns.map((col, ci) => (
              <ul key={ci} className="list-none p-0 m-0">
                {col.map((word) => {
                  const isExtra = extraSet.has(word);
                  const displayWord = getCanonicalLemma(word);
                  const refound = word === lastResubmittedWord;
                  const pangram = !isExtra && isPangram(word, allLetters);
                  return (
                    <li
                      key={word}
                      data-bonus={isExtra ? 'true' : undefined}
                      className="font-[var(--font-mono)] text-sm transition-colors duration-300"
                      style={{
                        color: refound
                          ? 'var(--color-on-refound)'
                          : isExtra
                            ? 'var(--color-link)'
                            : pangram
                              ? 'var(--color-on-found-pangram)'
                              : 'var(--color-text-primary)',
                        fontWeight: pangram ? 700 : 400,
                      }}
                    >
                      <DictionaryWord
                        word={word}
                        hasEntry={!isExtra && !customWords.has(word)}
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
          <div
            ref={scrollContainerRef}
            className="fade-end -ml-2 -my-2 overflow-x-auto scrollbar-none"
          >
            <div
              className="fade-end-space flex gap-2 py-2 pl-2"
              style={{ flexWrap: 'nowrap', width: 'max-content' }}
            >
              {collapsed.map((word) => {
                const isExtra = extraSet.has(word);
                const displayWord = getCanonicalLemma(word);
                const refound = word === lastResubmittedWord;
                const pangram = !isExtra && isPangram(word, allLetters);
                const [background, color] = refound
                  ? ['var(--color-refound)', 'var(--color-on-refound)']
                  : isExtra
                    ? ['var(--bonus-pill-bg)', 'var(--color-link)']
                    : pangram
                      ? ['var(--color-found-pangram)', 'var(--color-on-found-pangram)']
                      : ['var(--color-bg-secondary)', 'var(--color-text-primary)'];
                return (
                  <DictionaryWord
                    key={word}
                    word={word}
                    hasEntry={!isExtra && !customWords.has(word)}
                    showTitle
                    refound={refound}
                    bonus={isExtra}
                    className={`font-[var(--font-mono)] text-sm px-2 py-0.5 rounded-full transition-colors duration-300 animate-pill-slide-in${isExtra ? ' bonus-word-pill' : ''}`}
                    style={{
                      flexShrink: 0,
                      backgroundColor: background,
                      color,
                      border: isExtra
                        ? 'var(--border-width) solid transparent'
                        : 'var(--border-width) solid var(--color-outline)',
                      fontWeight: pangram ? 700 : 400,
                    }}
                  >
                    {displayWord}
                  </DictionaryWord>
                );
              })}
            </div>
          </div>
        ))}

      {extraWordsUnsaved && showExtraWords && extraWords.length > 0 && (
        <p className="m-0 mt-1 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
          Harjoitus, ei tallenneta
        </p>
      )}
    </section>
  );
}

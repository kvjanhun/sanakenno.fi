import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCanonicalLemma, isPangram } from '@sanakenno/shared';
import { DictionaryWord } from '../gameplay/DictionaryWord.js';
import { CheckIcon, SparklesIcon } from '../gameplay/icons.js';
import {
  loadFromStorage,
  puzzleStateKey,
  revealedKey,
  setRawStorage,
} from '../gameplay/storage.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { ModalShell } from './ModalShell.js';
import { usePuzzleWordsQuery } from './usePuzzleWordsQuery.js';

interface SavedGameState {
  foundWords?: string[];
}

type WordFilter = 'all' | 'missing' | 'pangrams';

const FILTER_TABS: readonly { id: WordFilter; label: string; tabId: string }[] = [
  { id: 'all', label: 'Kaikki', tabId: 'puzzle-words-tab-all' },
  { id: 'missing', label: 'Puuttuvat', tabId: 'puzzle-words-tab-missing' },
  { id: 'pangrams', label: 'Pangrammit', tabId: 'puzzle-words-tab-pangrams' },
];

export interface PuzzleWordsModalProps {
  show: boolean;
  onClose: () => void;
  onBack?: () => void;
  puzzleNumber: number | null;
  displayNumber?: number | null;
}

/**
 * Word list modal for past puzzles ("reveal answers").
 * Sets `revealed_<slot> = 'true'` in localStorage and renders found/missed words, linked to Kotus when it has an entry.
 */
export function PuzzleWordsModal({
  show,
  onClose,
  onBack,
  puzzleNumber,
  displayNumber,
}: PuzzleWordsModalProps): React.JSX.Element | null {
  const { data, isLoading, isLoadingError } = usePuzzleWordsQuery(puzzleNumber, show);
  const [filter, setFilter] = useState<WordFilter>('all');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setFilter('all');
  }, [puzzleNumber, show]);

  const foundWords = useMemo(() => {
    if (!show || puzzleNumber === null) return new Set<string>();
    const saved = loadFromStorage<SavedGameState>(puzzleStateKey(puzzleNumber));
    return new Set<string>(saved?.foundWords ?? []);
  }, [puzzleNumber, show]);

  useEffect(() => {
    if (show && puzzleNumber !== null && Boolean(data)) {
      setRawStorage(revealedKey(puzzleNumber), 'true');
      void useAuthStore.getState().syncRevealedPuzzle(puzzleNumber);
    }
  }, [puzzleNumber, show, data]);

  const sortedWords = useMemo(() => {
    if (!data?.words) return [];
    return [...data.words].sort((a, b) => a.localeCompare(b, 'fi'));
  }, [data]);

  const allLetterSet = useMemo(() => {
    if (!data) return new Set<string>();
    return new Set(
      [data.center, ...(data.letters ?? [])].map((c) => c.trim().toLowerCase()).filter(Boolean),
    );
  }, [data]);

  const isWordFound = useCallback(
    (word: string): boolean => {
      const lower = word.toLowerCase();
      const normalized = lower.replace(/-/g, '');
      const canonical = getCanonicalLemma(lower);
      return (
        foundWords.has(word) ||
        foundWords.has(lower) ||
        foundWords.has(normalized) ||
        foundWords.has(canonical)
      );
    },
    [foundWords],
  );

  const isWordPangram = useCallback(
    (word: string): boolean =>
      allLetterSet.size === 7 && isPangram(word.toLowerCase(), allLetterSet),
    [allLetterSet],
  );

  const customWords = useMemo(() => new Set(data?.custom_words ?? []), [data]);

  const wordEntries = useMemo(
    () =>
      sortedWords.map((word) => ({
        word,
        displayWord: getCanonicalLemma(word),
        hasEntry: !customWords.has(word),
        found: isWordFound(word),
        pangram: isWordPangram(word),
      })),
    [sortedWords, customWords, isWordFound, isWordPangram],
  );

  const foundCount = useMemo(
    () => wordEntries.reduce((acc, item) => acc + (item.found ? 1 : 0), 0),
    [wordEntries],
  );

  const filteredEntries = useMemo(() => {
    if (filter === 'missing') return wordEntries.filter((item) => !item.found);
    if (filter === 'pangrams') return wordEntries.filter((item) => item.pangram);
    return wordEntries;
  }, [wordEntries, filter]);

  if (!show || puzzleNumber === null) return null;

  const shownDisplayNumber = data?.display_number ?? displayNumber ?? puzzleNumber + 1;
  const activeTabMeta = FILTER_TABS.find((t) => t.id === filter) ?? FILTER_TABS[0]!;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number): void => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % FILTER_TABS.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (index - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = FILTER_TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = FILTER_TABS[nextIndex]!;
      setFilter(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const emptyFilterMessage =
    filter === 'missing'
      ? 'Kaikki sanat löydetty!'
      : filter === 'pangrams'
        ? 'Ei pangrammeja.'
        : 'Ei sanoja.';

  return (
    <ModalShell
      show={show}
      title={`Kenno #${shownDisplayNumber}`}
      titleId="puzzle-words-title"
      onClose={onClose}
      onBack={onBack}
      onEscape={onBack ?? onClose}
      headerMeta={
        !isLoading && !isLoadingError ? (
          <span
            className="text-xs font-medium tabular-nums px-2 py-0.5 rounded-md border"
            style={{
              backgroundColor: 'var(--color-chip)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            {foundCount}/{sortedWords.length} löydetty
          </span>
        ) : undefined
      }
      subHeader={
        !isLoading && !isLoadingError && sortedWords.length > 0 ? (
          <div className="px-4 pt-2.5 pb-2">
            <div
              className="flex rounded-lg p-1 gap-1"
              style={{
                background: 'var(--color-bg-secondary)',
                border: 'var(--border-width) solid var(--color-outline)',
              }}
              role="tablist"
              aria-label="Sanalistan suodatin"
            >
              {FILTER_TABS.map((tab, idx) => {
                const isSelected = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={tab.tabId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls="puzzle-words-tabpanel"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setFilter(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className="flex-1 min-h-8 py-1 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-link)]"
                    style={{
                      background: isSelected ? 'var(--color-raised)' : 'transparent',
                      color: isSelected
                        ? 'var(--color-text-primary)'
                        : 'var(--color-text-secondary)',
                      border: isSelected
                        ? 'var(--border-width) solid var(--color-outline)'
                        : 'var(--border-width) solid transparent',
                      boxShadow: isSelected ? '0 1px 3px var(--color-button-shadow)' : 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : undefined
      }
    >
      {isLoading && (
        <div
          className="flex-1 text-sm py-4 text-center"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Ladataan...
        </div>
      )}

      {isLoadingError && (
        <div
          className="flex-1 text-sm py-4 text-center"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Sanalistaa ei voitu ladata.
        </div>
      )}

      {!isLoading && !isLoadingError && (
        <div id="puzzle-words-tabpanel" role="tabpanel" aria-labelledby={activeTabMeta.tabId}>
          {filteredEntries.length === 0 ? (
            <div
              className="text-sm py-6 text-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {emptyFilterMessage}
            </div>
          ) : (
            <ul
              role="list"
              className="grid grid-cols-2 gap-x-1.5 sm:gap-x-2 gap-y-1 list-none p-0 m-0"
            >
              {filteredEntries.map(({ word, displayWord, hasEntry, found, pangram }) => (
                <li
                  key={word}
                  data-word-found={found ? 'true' : 'false'}
                  data-word-pangram={pangram ? 'true' : 'false'}
                  className="min-w-0"
                >
                  <DictionaryWord
                    word={displayWord}
                    hasEntry={hasEntry}
                    className="min-h-8 px-1.5 sm:px-2 py-1 rounded-lg font-[var(--font-mono)] text-xs sm:text-[13px] leading-snug flex items-center gap-1 sm:gap-1.5 transition-colors"
                    linkClassName="hover:bg-[var(--color-bg-secondary)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-link)]"
                    style={{
                      color: !found
                        ? 'var(--color-text-secondary)'
                        : pangram
                          ? 'var(--color-on-word-pangram)'
                          : 'var(--color-text-primary)',
                      fontWeight: pangram ? 700 : found ? 600 : 400,
                      backgroundColor: !pangram
                        ? undefined
                        : found
                          ? 'var(--color-word-pangram)'
                          : 'var(--color-word-pangram-missed)',
                      border: pangram
                        ? 'var(--border-width) solid var(--color-word-pangram-border)'
                        : 'var(--border-width) solid transparent',
                    }}
                  >
                    {found ? (
                      <CheckIcon
                        size={12}
                        strokeWidth={2.75}
                        className="shrink-0"
                        style={{ color: 'var(--color-success)' }}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-3 shrink-0 text-center text-xs leading-none select-none"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        ·
                      </span>
                    )}
                    <span className="min-w-0 break-words">{displayWord}</span>
                    {pangram && (
                      <ColorIcon
                        line={SparklesIcon}
                        flat="flash-on"
                        size={11}
                        colorSize={14}
                        className="shrink-0 ml-auto"
                        style={{ color: 'var(--color-pangram)' }}
                      />
                    )}
                  </DictionaryWord>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ModalShell>
  );
}

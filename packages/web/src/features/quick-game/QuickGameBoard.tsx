import { useMemo } from 'react';
import { QUICK_GAME_LAST_SECONDS } from '@sanakenno/shared';
import { BonusWords } from '../bonus-words/BonusWords.js';
import { AnnouncementBanner } from '../gameplay/AnnouncementBanner.js';
import { FoundWords } from '../gameplay/FoundWords.js';
import { PlayAreaLayout } from '../gameplay/PlayArea.js';
import { useKeyboard } from '../gameplay/useKeyboard.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { QuickGameClock } from './QuickGameClock.js';
import { useQuickClock } from './useQuickClock.js';
import { useQuickGameStore } from './useQuickGameStore.js';

/** The game on the clock. While `paused` the time stands still and the letters are covered. */
export function QuickGameBoard({ paused }: { paused: boolean }): React.JSX.Element | null {
  const game = useQuickGameStore((s) => s.game);
  const outerLetters = useQuickGameStore((s) => s.outerLetters);
  const typed = useQuickGameStore((s) => s.typed);
  const found = useQuickGameStore((s) => s.found);
  const isReplay = useQuickGameStore((s) => s.isReplay);
  const replayExtraWords = useQuickGameStore((s) => s.replayExtraWords);
  const canRecall = useQuickGameStore((s) => s.lastSubmitted !== null);
  const lastResubmittedWord = useUiStore((s) => s.lastResubmittedWord);
  const glow = useDisplaySettingsStore((s) => s.lastSecondsGlow);
  const isEnding = useQuickGameStore((s) => s.remainingSeconds <= QUICK_GAME_LAST_SECONDS) && glow;
  const store = useQuickGameStore.getState();

  useQuickClock(!paused);
  useKeyboard({
    onLetter: store.addLetter,
    onBackspace: store.deleteLetter,
    onClearWord: store.clearWord,
    onShuffle: store.shuffle,
    onEnter: store.submit,
    // Escape is heard during a pause too, when it closes a menu
    onEscape: () => {
      if (!paused) store.clearWord();
    },
    enabled: !paused,
  });

  const allLetters = useMemo(() => new Set(game?.letters), [game]);
  const customWords = useMemo(() => new Set(game?.custom_words), [game]);
  const recentWords = useMemo(() => [...found].reverse(), [found]);

  if (!game) return null;
  return (
    <>
      <div
        className="sticky top-0 z-20 py-1 mb-2"
        style={{ backgroundColor: 'var(--color-bg-primary)' }}
      >
        <QuickGameClock />
      </div>
      <div className="relative">
        <div
          style={{ visibility: paused ? 'hidden' : undefined }}
          aria-hidden={paused}
          data-testid="quick-play-area"
          data-last-seconds={isEnding && !paused ? '' : undefined}
        >
          <PlayAreaLayout
            center={game.center}
            outerLetters={outerLetters}
            allLetters={allLetters}
            currentWord={typed}
            canRecall={canRecall}
            keysInComb
            onLetter={store.addLetter}
            onRecall={store.recallWord}
            controls={{
              onDelete: store.deleteLetter,
              onClear: store.clearWord,
              onShuffle: store.shuffle,
              onSubmit: store.submit,
            }}
          />
        </div>
        {paused && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl text-center"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              color: 'var(--color-text-primary)',
            }}
            role="status"
          >
            <p className="m-0 text-lg font-bold">Tauko</p>
            <p className="m-0 text-sm">Kello jatkaa, kun palaat peliin.</p>
          </div>
        )}
      </div>
      <div className="min-h-[56px] w-full">
        {/* Over the found words, so that it hides neither the typed word nor the keys */}
        <div className="relative -top-1.5 z-10">
          <AnnouncementBanner />
        </div>
        <FoundWords
          foundWords={found}
          recentWords={recentWords}
          allLetters={allLetters}
          lastResubmittedWord={lastResubmittedWord}
          customWords={customWords}
        />
        <BonusWords
          number={game.number}
          game="pikakenno"
          allLetters={allLetters}
          unsaved={isReplay ? replayExtraWords : undefined}
        />
      </div>
    </>
  );
}

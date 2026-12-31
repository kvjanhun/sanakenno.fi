import { useMemo, useState } from 'react';
import { QUICK_GAME_LAST_SECONDS } from '@sanakenno/shared';
import { BonusWords } from '../bonus-words/BonusWords.js';
import { FoundWords } from '../gameplay/FoundWords.js';
import { PlayAreaLayout } from '../gameplay/PlayArea.js';
import { useKeyboard } from '../gameplay/useKeyboard.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { EndGameButton, EndGameDialog } from './EndGame.js';
import { NotificationSpace, TOP_CLASS } from './NotificationSpace.js';
import { QuickGameClock } from './QuickGameClock.js';
import { useQuickClock } from './useQuickClock.js';
import { useQuickGameStore } from './useQuickGameStore.js';

/** The game on the clock. While `paused` the time stands still and the letters are covered. */
export function QuickGameBoard({
  paused: pausedOutside,
}: {
  paused: boolean;
}): React.JSX.Element | null {
  const [asking, setAsking] = useState(false);
  const paused = pausedOutside || asking;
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
        className={`sticky top-0 z-20 py-1 ${TOP_CLASS}`}
        style={{ backgroundColor: 'var(--color-bg-primary)' }}
      >
        <QuickGameClock />
      </div>
      <NotificationSpace />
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
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl text-center"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              color: 'var(--color-text-primary)',
            }}
          >
            <div role="status">
              <p className="m-0 text-lg font-bold">Tauko</p>
              <p className="m-0 mt-1 text-sm">Kello jatkaa, kun palaat peliin.</p>
            </div>
            <EndGameButton onCard onClick={() => setAsking(true)} />
          </div>
        )}
      </div>
      <div className="min-h-[56px] w-full">
        <FoundWords
          foundWords={found}
          recentWords={recentWords}
          allLetters={allLetters}
          lastResubmittedWord={lastResubmittedWord}
          customWords={customWords}
          action={
            <button
              type="button"
              onClick={(e) => {
                // Without focus here, Enter submits a word again after the question
                e.currentTarget.blur();
                setAsking(true);
              }}
              className="-mx-2 -my-2 cursor-pointer border-none bg-transparent px-2 py-2 text-sm font-medium"
              style={{
                color: 'var(--color-text-secondary)',
                visibility: paused ? 'hidden' : undefined,
              }}
            >
              Lopeta peli
            </button>
          }
        />
        <BonusWords
          number={game.number}
          game="pikakenno"
          allLetters={allLetters}
          unsaved={isReplay ? replayExtraWords : undefined}
        />
      </div>
      <EndGameDialog open={asking} onClose={() => setAsking(false)} />
    </>
  );
}

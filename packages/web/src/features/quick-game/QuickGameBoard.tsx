import { useMemo, useState } from 'react';
import { QUICK_GAME_LAST_SECONDS } from '@sanakenno/shared';
import { useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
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
  const bonusPuzzle = useBonusWordsStore((s) => s.puzzle);
  const bonusHashes = useBonusWordsStore((s) => s.hashes);
  const bonusFound = useBonusWordsStore((s) => s.found);
  const showExtraWords = useUiStore((s) => s.showExtraWords);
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
  const bonusActive =
    bonusPuzzle?.game === 'pikakenno' && bonusPuzzle.number === game.number && bonusHashes.size > 0;
  const extraWords = bonusActive ? (isReplay ? replayExtraWords : bonusFound) : [];
  const extraWordsTotal = bonusActive ? bonusHashes.size : 0;

  return (
    <>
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
        isEnding={isEnding && !paused}
        status={<QuickGameClock />}
        statusClass={TOP_CLASS}
        notifications={<NotificationSpace />}
        cover={
          paused && (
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
          )
        }
        found={
          <FoundWords
            foundWords={found}
            recentWords={recentWords}
            allLetters={allLetters}
            lastResubmittedWord={lastResubmittedWord}
            customWords={customWords}
            extraWords={extraWords}
            extraWordsTotal={extraWordsTotal}
            showExtraWords={showExtraWords}
            onToggleExtraWords={() => useUiStore.getState().setShowExtraWords(!showExtraWords)}
            extraWordsUnsaved={isReplay}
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
        }
      />
      <EndGameDialog open={asking} onClose={() => setAsking(false)} />
    </>
  );
}

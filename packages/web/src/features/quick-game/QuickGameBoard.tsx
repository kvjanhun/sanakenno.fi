import { useEffect, useState } from 'react';
import { GameControls } from '../gameplay/GameControls.js';
import { Honeycomb } from '../gameplay/Honeycomb.js';
import { MessageBar } from '../gameplay/MessageBar.js';
import { useGameTimer } from '../gameplay/useGameTimer.js';
import { useKeyboard } from '../gameplay/useKeyboard.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { WordInput } from '../gameplay/WordInput.js';
import { usePaletteStore } from '../theme/usePaletteStore.js';
import { useThemePreferenceStore } from '../theme/useThemePreferenceStore.js';
import { useQuickGameStore } from './useQuickGameStore.js';

const TICK_MS = 100;
/** The clock turns red when this much time is left. */
const HURRY_SECONDS = 10;

/** The game on the clock. Mounted for one game at a time, which starts the clock. */
export function QuickGameBoard(): React.JSX.Element | null {
  const game = useQuickGameStore((s) => s.game);
  const outerLetters = useQuickGameStore((s) => s.outerLetters);
  const typed = useQuickGameStore((s) => s.typed);
  const found = useQuickGameStore((s) => s.found);
  const score = useQuickGameStore((s) => s.score);
  const totalMs = useQuickGameStore((s) => s.totalMs);
  const { message, messageType, secondaryMessage, secondaryType, wordShake, pressedHexIndex } =
    useUiStore();
  const themeId = usePaletteStore((s) => s.themeId);
  const scheme = useThemePreferenceStore((s) => s.resolvedScheme);

  const timer = useGameTimer(undefined, 0);
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    timer.restore(0);
    const id = window.setInterval(() => {
      const elapsed = timer.getElapsedMs();
      setElapsedMs(elapsed);
      const state = useQuickGameStore.getState();
      if (elapsed >= state.totalMs) state.finish();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [timer]);

  const store = useQuickGameStore.getState();
  useKeyboard({
    onLetter: store.addLetter,
    onBackspace: store.deleteLetter,
    onClearWord: store.clearWord,
    onShuffle: store.shuffle,
    onEnter: store.submit,
    onEscape: store.clearWord,
    enabled: true,
  });

  if (!game) return null;
  const seconds = Math.ceil(Math.max(0, totalMs - elapsedMs) / 1000);
  return (
    <>
      <div className="flex items-baseline justify-between pt-2 mb-3">
        <span
          role="timer"
          aria-label="Aikaa jäljellä"
          className="text-4xl font-bold tabular-nums"
          style={{
            color: seconds <= HURRY_SECONDS ? 'var(--color-error)' : 'var(--color-text-primary)',
          }}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
        <span className="text-xl font-bold tabular-nums" data-testid="quick-score">
          {score} p
        </span>
      </div>

      <div className="mb-2">
        <WordInput
          currentWord={typed}
          center={game.center}
          allLetters={new Set(game.letters)}
          shake={wordShake}
          allFound={false}
        />
      </div>
      <div className="mb-2">
        <MessageBar
          message={message}
          type={messageType}
          secondaryMessage={secondaryMessage}
          secondaryType={secondaryType}
        />
      </div>
      <div className="mb-3 flex justify-center">
        <Honeycomb
          center={game.center}
          outerLetters={outerLetters}
          pressedHexIndex={pressedHexIndex}
          themeId={themeId}
          scheme={scheme}
          onLetterPress={store.addLetter}
          onHexDown={(index) => useUiStore.getState().setPressedHexIndex(index)}
          onHexUp={() => useUiStore.getState().setPressedHexIndex(null)}
        />
      </div>
      <GameControls
        onDelete={store.deleteLetter}
        onClear={store.clearWord}
        onShuffle={store.shuffle}
        onSubmit={store.submit}
      />
      <p className="mt-4 text-sm" data-testid="quick-found">
        <span className="font-bold">
          {found.length}/{game.words.length} sanaa
        </span>{' '}
        {found.join(', ')}
      </p>
    </>
  );
}

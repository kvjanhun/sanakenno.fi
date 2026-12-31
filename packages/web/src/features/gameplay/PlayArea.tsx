import type { ReactNode } from 'react';
import { usePaletteStore } from '../theme/usePaletteStore.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { useThemePreferenceStore } from '../theme/useThemePreferenceStore.js';
import { CombKeys } from './CombKeys.js';
import { GameControls, type GameControlsProps } from './GameControls.js';
import { Honeycomb } from './Honeycomb.js';
import { MessageBar } from './MessageBar.js';
import { SideKeys } from './SideKeys.js';
import { useGameStore } from './useGameStore.js';
import { useUiStore } from './useUiStore.js';
import { WordBar } from './WordBar.js';
import { WordInput } from './WordInput.js';

export interface PlayAreaLayoutProps {
  center: string;
  outerLetters: string[];
  allLetters: Set<string>;
  currentWord: string;
  allFound?: boolean;
  wordCount?: number;
  /** Whether a word has been submitted on this board. */
  canRecall: boolean;
  onLetter: (letter: string) => void;
  onRecall: () => void;
  controls: Omit<GameControlsProps, 'shareCopied' | 'disabled'>;
  /** Puts the keys in the honeycomb of five letters, whatever layout the player has chosen. */
  keysInComb?: boolean;
}

/**
 * The typed word, its message, the honeycomb and the keys, in the layout the player has chosen
 * or in the honeycomb. Both games use it.
 */
export function PlayAreaLayout({
  center,
  outerLetters,
  allLetters,
  currentWord,
  allFound = false,
  wordCount,
  canRecall,
  onLetter,
  onRecall,
  controls: actions,
  keysInComb = false,
}: PlayAreaLayoutProps): React.JSX.Element {
  const chosenLayout = useDisplaySettingsStore((s) => s.controlLayout);
  const layout = keysInComb ? 'comb' : chosenLayout;
  const themeId = usePaletteStore((s) => s.themeId);
  const scheme = useThemePreferenceStore((s) => s.resolvedScheme);

  const message = useUiStore((s) => s.message);
  const messageType = useUiStore((s) => s.messageType);
  const secondaryMessage = useUiStore((s) => s.secondaryMessage);
  const secondaryType = useUiStore((s) => s.secondaryType);
  const wordShake = useUiStore((s) => s.wordShake);
  const shareCopied = useUiStore((s) => s.shareCopied);
  const pressedHexIndex = useUiStore((s) => s.pressedHexIndex);

  const controls = { ...actions, shareCopied, disabled: allFound };

  const word: ReactNode = (
    <WordInput
      currentWord={currentWord}
      center={center}
      allLetters={allLetters}
      shake={wordShake}
      allFound={allFound}
      wordCount={wordCount}
      inBar={layout === 'word'}
    />
  );

  const honeycomb = (
    <div className="flex justify-center" style={{ opacity: allFound ? 0.7 : 1 }}>
      <Honeycomb
        center={center}
        outerLetters={outerLetters}
        pressedHexIndex={pressedHexIndex}
        disabled={allFound}
        themeId={themeId}
        scheme={scheme}
        onLetterPress={onLetter}
        onHexDown={(idx) => useUiStore.getState().setPressedHexIndex(idx)}
        onHexUp={() => useUiStore.getState().setPressedHexIndex(null)}
      />
    </div>
  );

  return (
    <>
      <div className="mb-2">
        {layout === 'word' ? <WordBar {...controls}>{word}</WordBar> : word}
      </div>

      {!allFound && (
        <div className="mb-2">
          <MessageBar
            message={message}
            type={messageType}
            secondaryMessage={secondaryMessage}
            secondaryType={secondaryType}
          />
        </div>
      )}

      <div className="mb-3">
        {layout === 'comb' && <CombKeys {...controls}>{honeycomb}</CombKeys>}
        {layout === 'side' && (
          <SideKeys {...controls} onRecall={onRecall} canRecall={canRecall}>
            {honeycomb}
          </SideKeys>
        )}
        {(layout === 'below' || layout === 'word') && honeycomb}
      </div>

      {layout === 'below' && (
        <div className="mb-3">
          <GameControls {...controls} />
        </div>
      )}
    </>
  );
}

export interface PlayAreaProps {
  center: string;
  allLetters: Set<string>;
  wordCount: number;
  allFound: boolean;
  onShare: () => void;
}

/** The play area of the daily board. */
export function PlayArea({ onShare, ...board }: PlayAreaProps): React.JSX.Element {
  const currentWord = useGameStore((s) => s.currentWord);
  const outerLetters = useGameStore((s) => s.outerLetters);
  const canRecall = useGameStore((s) => s.lastSubmittedWord !== null);
  return (
    <PlayAreaLayout
      {...board}
      currentWord={currentWord}
      outerLetters={outerLetters}
      canRecall={canRecall}
      onLetter={(letter) => useGameStore.getState().addLetter(letter)}
      onRecall={() => useGameStore.getState().recallWord()}
      controls={{
        onDelete: () => useGameStore.getState().deleteLetter(),
        onClear: () => useGameStore.getState().clearWord(),
        onShuffle: () => useGameStore.getState().shuffleLetters(),
        onSubmit: () => void useGameStore.getState().submitWord(),
        onShare,
      }}
    />
  );
}

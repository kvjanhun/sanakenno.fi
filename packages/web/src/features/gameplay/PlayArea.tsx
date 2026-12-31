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
import { usePhoneLandscape } from './usePhoneLandscape.js';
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
  /** The points and the progress or the clock, always in sight. */
  status: ReactNode;
  /** The height and margin of the points or the clock in the upright layout. */
  statusClass?: string;
  /** An empty space for announcements, in place of `banner`. */
  notifications?: ReactNode;
  /** A passing announcement, which hangs below what is above it. */
  banner?: ReactNode;
  hints?: ReactNode;
  /** The found words. */
  found: ReactNode;
  /** Shown over the letters and the keys, which are hidden meanwhile. */
  cover?: ReactNode;
  /** The glow of the last seconds. */
  isEnding?: boolean;
}

/** The width of the letters and keys on a phone on its side. The rest is for the words. */
const LANDSCAPE_PLAY_WIDTH = {
  below: '300px',
  side: 'max(312px, min(370px, 54%))',
  word: '280px',
  comb: '280px',
} as const;

/**
 * The board of both games, with the keys in the layout the player has chosen or in the
 * honeycomb: one column, or two on a phone on its side. There the honeycomb and its keys are at the side
 * of the chosen hand and never move, and only the hints and the found words scroll.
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
  status,
  statusClass,
  notifications,
  banner,
  hints,
  found,
  cover,
  isEnding = false,
}: PlayAreaLayoutProps): React.JSX.Element {
  const chosenLayout = useDisplaySettingsStore((s) => s.controlLayout);
  const layout = keysInComb ? 'comb' : chosenLayout;
  const leftHanded = useDisplaySettingsStore((s) => s.leftHanded);
  const landscape = usePhoneLandscape();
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

  const typedWord = (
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
    </>
  );

  const letters = (
    <>
      {layout === 'comb' && <CombKeys {...controls}>{honeycomb}</CombKeys>}
      {layout === 'side' && (
        <SideKeys {...controls} onRecall={onRecall} canRecall={canRecall}>
          {honeycomb}
        </SideKeys>
      )}
      {(layout === 'below' || layout === 'word') && honeycomb}
    </>
  );

  const covered = cover ? { 'aria-hidden': true, style: { visibility: 'hidden' } as const } : {};
  const play = { 'data-testid': 'play-area', 'data-last-seconds': isEnding ? '' : undefined };

  if (landscape) {
    const words = (
      <div key="words" className="flex h-full min-w-0 flex-1 flex-col">
        <div className="relative z-20 shrink-0 pt-1 pb-1.5">{status}</div>
        <div className="shrink-0" {...covered}>
          {typedWord}
        </div>
        {notifications && <div className="shrink-0">{notifications}</div>}
        <div className="relative min-h-0 flex-1">
          {banner && <div className="absolute inset-x-0 -top-1.5 z-10">{banner}</div>}
          <div
            className="-mx-3 h-full overflow-y-auto overscroll-contain px-3 pb-2"
            data-testid="words-scroll"
          >
            {hints}
            {found}
          </div>
        </div>
      </div>
    );
    const keys = (
      <div
        key="keys"
        className="landscape-play relative h-full shrink-0"
        style={{ width: LANDSCAPE_PLAY_WIDTH[layout] }}
      >
        <div className="flex h-full flex-col justify-center gap-2 pb-2" {...play} {...covered}>
          {letters}
          {layout === 'below' && <GameControls {...controls} />}
        </div>
        {cover}
      </div>
    );
    // In the order of the screen, so that focus moves the same way
    return (
      <div className="flex h-full gap-4" data-testid="landscape-board">
        {leftHanded ? [keys, words] : [words, keys]}
      </div>
    );
  }

  return (
    <>
      <div
        className={`sticky top-0 z-20 py-1 ${statusClass ?? (hints ? '' : 'mb-2')}`}
        style={{ backgroundColor: 'var(--color-bg-primary)' }}
      >
        {status}
        {banner}
      </div>
      {notifications}
      {hints}
      <div className="relative">
        <div {...play} {...covered}>
          {typedWord}
          <div className="mb-3">{letters}</div>
          {layout === 'below' && (
            <div className="mb-3">
              <GameControls {...controls} />
            </div>
          )}
        </div>
        {cover}
      </div>
      <div className="min-h-[56px] w-full">{found}</div>
    </>
  );
}

export interface PlayAreaProps extends Pick<
  PlayAreaLayoutProps,
  'status' | 'banner' | 'hints' | 'found'
> {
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

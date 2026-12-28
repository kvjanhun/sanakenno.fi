import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useForegroundSync } from '../player-sync/useForegroundSync.js';
import { applyRankToRoot } from '../theme/rank-colors.js';
import { usePaletteStore } from '../theme/usePaletteStore.js';
import { useThemePreferenceStore } from '../theme/useThemePreferenceStore.js';
import { AnnouncementBanner } from './AnnouncementBanner.js';
import { Celebration } from './Celebration.js';
import { FoundWords } from './FoundWords.js';
import { GameControls } from './GameControls.js';
import { GameplayModals, type RevealPuzzleTarget } from './GameplayModals.js';
import { HintPanels } from './HintPanels.js';
import { Honeycomb } from './Honeycomb.js';
import { ArrowLeftIcon, CalendarIcon, BookOpenIcon, SettingsIcon, StatsIcon } from './icons.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { MessageBar } from './MessageBar.js';
import { RankProgress } from './RankProgress.js';
import { setLiveElapsedMsReader, useGameStore } from './useGameStore.js';
import { useGameTimer } from './useGameTimer.js';
import { useKeyboard } from './useKeyboard.js';
import { useMidnightRollover } from './useMidnightRollover.js';
import { usePuzzleQuery } from './usePuzzleQuery.js';
import { useScrollBoundaryGuard } from './useScrollBoundaryGuard.js';
import { useUiStore } from './useUiStore.js';
import { WordInput } from './WordInput.js';

export function GameplayView(): React.JSX.Element {
  const queryClient = useQueryClient();
  const viewingPuzzleDate = useUiStore((s) => s.viewingPuzzleDate);
  const { data, isError, refetch } = usePuzzleQuery(viewingPuzzleDate);

  const themeId = usePaletteStore((s) => s.themeId);
  const scheme = useThemePreferenceStore((s) => s.resolvedScheme);

  const [revealPuzzle, setRevealPuzzle] = useState<RevealPuzzleTarget | null>(null);

  const puzzle = useGameStore((s) => s.puzzle);
  const currentWord = useGameStore((s) => s.currentWord);
  const score = useGameStore((s) => s.score);
  const foundWords = useGameStore((s) => s.foundWords);
  const outerLetters = useGameStore((s) => s.outerLetters);
  const hintsUnlocked = useGameStore((s) => s.hintsUnlocked);
  const scoreBeforeHints = useGameStore((s) => s.scoreBeforeHints);
  const timerEpoch = useGameStore((s) => s.timerEpoch);

  const message = useUiStore((s) => s.message);
  const messageType = useUiStore((s) => s.messageType);
  const secondaryMessage = useUiStore((s) => s.secondaryMessage);
  const secondaryType = useUiStore((s) => s.secondaryType);
  const showRanks = useUiStore((s) => s.showRanks);
  const showRules = useUiStore((s) => s.showRules);
  const showAllFoundWords = useUiStore((s) => s.showAllFoundWords);
  const showArchive = useUiStore((s) => s.showArchive);
  const showStats = useUiStore((s) => s.showStats);
  const showSettings = useUiStore((s) => s.showSettings);
  const showVersionHistory = useUiStore((s) => s.showVersionHistory);
  const showAuth = useUiStore((s) => s.showAuth);
  const celebration = useUiStore((s) => s.celebration);
  const wordShake = useUiStore((s) => s.wordShake);
  const lastResubmittedWord = useUiStore((s) => s.lastResubmittedWord);
  const shareCopied = useUiStore((s) => s.shareCopied);
  const pressedHexIndex = useUiStore((s) => s.pressedHexIndex);

  const displayScoreBeforeHints = hintsUnlocked.size === 0 ? score : (scoreBeforeHints ?? 0);

  const puzzleNumber = puzzle?.puzzle_number ?? null;
  // The store keeps the previous puzzle until the requested one loads; only draw a matching slot.
  const board = data && puzzle?.puzzle_number === data.puzzle_number ? puzzle : null;
  const loadFailed = isError && data === undefined;
  const timer = useGameTimer((elapsed) => {
    useGameStore.getState().tickTimer(elapsed);
  });

  // Until the timer has restarted from a replaced board, its time belongs to the old one.
  const restoredEpochRef = useRef<number | null>(null);

  useEffect(() => {
    setLiveElapsedMsReader(() =>
      restoredEpochRef.current === useGameStore.getState().timerEpoch ? timer.getElapsedMs() : 0,
    );
    return () => setLiveElapsedMsReader(null);
  }, [timer]);

  useEffect(() => {
    restoredEpochRef.current = timerEpoch;
    if (puzzleNumber !== null) {
      timer.restore(useGameStore.getState().elapsedMs);
    } else {
      timer.reset();
    }
  }, [puzzleNumber, timerEpoch, timer]);

  useForegroundSync();

  useMidnightRollover(() => {
    void queryClient.invalidateQueries({ queryKey: ['archive'] });
    void queryClient.invalidateQueries({ queryKey: ['puzzle', 'today'] });
    void useAuthStore
      .getState()
      .pullAndMerge()
      .catch(() => undefined);
    if (useUiStore.getState().viewingPuzzleDate === null) {
      void refetch();
    }
  });

  useEffect(() => () => void useAuthStore.getState().flushPendingSync(), [viewingPuzzleDate]);

  const [connectToken, setConnectToken] = useState<string | null>(null);

  useEffect(() => {
    void useAuthStore.getState().initialize();
    const params = new URLSearchParams(window.location.search);
    const token = params.get('connect');
    if (token) {
      setConnectToken(token);
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  const handleEscape = useCallback(() => {
    const ui = useUiStore.getState();
    const hasModal =
      ui.showRules ||
      ui.showArchive ||
      ui.showStats ||
      ui.showSettings ||
      ui.showVersionHistory ||
      ui.showAuth ||
      ui.celebration !== null ||
      connectToken !== null ||
      revealPuzzle !== null;
    if (ui.showRanks) ui.setShowRanks(false);
    else if (ui.hintNudgeVisible) ui.dismissHintNudge();
    else if (!hasModal && useGameStore.getState().currentWord.length > 0) {
      useGameStore.getState().clearWord();
    }
  }, [connectToken, revealPuzzle]);

  useKeyboard({
    onLetter: (letter) => useGameStore.getState().addLetter(letter),
    onBackspace: () => useGameStore.getState().deleteLetter(),
    onClearWord: () => useGameStore.getState().clearWord(),
    onShuffle: () => useGameStore.getState().shuffleLetters(),
    onEnter: () => {
      void useGameStore.getState().submitWord();
    },
    onEscape: handleEscape,
    enabled:
      !showRules &&
      !showArchive &&
      !showStats &&
      !showSettings &&
      !showVersionHistory &&
      !showAuth &&
      connectToken === null &&
      celebration === null &&
      revealPuzzle === null &&
      !!board,
  });

  const storeState = useGameStore.getState();
  const center = board?.center ?? '';
  const allLetters = storeState.allLetters();
  const rank = storeState.rank();
  const hasBoard = board !== null;
  // While another board loads, the previous rank keeps its color.
  useLayoutEffect(() => {
    if (hasBoard) applyRankToRoot(rank);
  }, [hasBoard, rank]);

  const recentFoundWords = storeState.recentFoundWords();
  const sortedFoundWords = storeState.sortedFoundWords();
  const allFound = board !== null && foundWords.size === board.hint_data.word_count;

  const handleShare = useCallback(() => {
    void useGameStore.getState().copyStatus();
  }, []);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  useScrollBoundaryGuard(mainScrollRef);

  const puzzleNumberBadge = board && (
    <span className="ml-3.5" style={{ color: 'var(--color-puzzle-number)', fontWeight: 300 }}>
      {board.display_number}
    </span>
  );

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-primary)' }}
    >
      <header
        className="fixed top-0 left-0 right-0 z-50 border-b"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="w-full max-w-[440px] mx-auto h-12 px-3.5 sm:px-4 flex items-center justify-between">
          <div className="flex w-[80px] shrink-0 items-center -ml-2.5">
            <button
              type="button"
              aria-label="Arkisto"
              onClick={() => useUiStore.getState().setShowArchive(true)}
              className="h-10 w-10 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <ColorIcon line={CalendarIcon} flat="calendar" size={20} colorSize={26} />
            </button>
            <button
              type="button"
              aria-label="Tilastot"
              onClick={() => useUiStore.getState().setShowStats(true)}
              className="h-10 w-10 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <ColorIcon line={StatsIcon} flat="bar-chart" size={20} colorSize={26} />
            </button>
          </div>

          <div
            className="min-w-0 flex-1 text-center text-lg font-semibold whitespace-nowrap overflow-hidden text-ellipsis"
            style={{ color: 'var(--color-text-primary)' }}
            data-testid="puzzle-header"
          >
            {viewingPuzzleDate ? (
              <span className="inline-flex min-w-0 items-center justify-center">
                <button
                  type="button"
                  aria-label="Takaisin tähän päivään"
                  onClick={() => useUiStore.getState().setViewingPuzzleDate(null)}
                  className="mr-1 h-8 w-8 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
                  style={{ color: 'var(--color-link)' }}
                >
                  <ArrowLeftIcon />
                </button>
                <span className="min-w-0 overflow-hidden text-ellipsis">
                  {new Date(viewingPuzzleDate + 'T12:00:00').toLocaleDateString('fi-FI', {
                    day: 'numeric',
                    month: 'numeric',
                  })}
                </span>
                {puzzleNumberBadge}
              </span>
            ) : (
              <>
                Sanakenno
                <span style={{ color: 'var(--color-game)', fontWeight: 800 }}>.</span>
                <span style={{ fontWeight: 300 }}>fi</span>
                {puzzleNumberBadge}
              </>
            )}
          </div>

          <div className="flex w-[80px] shrink-0 items-center justify-end -mr-2.5">
            <button
              type="button"
              aria-label="Peliohjeet"
              onClick={() => useUiStore.getState().setShowRules(true)}
              className="h-10 w-10 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <ColorIcon line={BookOpenIcon} flat="open-book" size={20} colorSize={26} />
            </button>
            <button
              type="button"
              aria-label="Asetukset"
              onClick={() => useUiStore.getState().setShowSettings(true)}
              className="h-10 w-10 rounded-lg bg-transparent border-none cursor-pointer flex items-center justify-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <ColorIcon line={SettingsIcon} flat="settings" size={20} colorSize={26} />
            </button>
          </div>
        </div>
      </header>

      <GameplayModals
        currentPuzzleNumber={board?.puzzle_number ?? null}
        connectToken={connectToken}
        onClearConnectToken={() => setConnectToken(null)}
        revealPuzzle={revealPuzzle}
        onSetRevealPuzzle={setRevealPuzzle}
      />

      <main
        ref={mainScrollRef}
        data-game-scroll
        className="absolute left-0 right-0 bottom-0 z-10 overflow-y-auto overscroll-contain game-scroll-surface"
        style={{
          top: 'calc(env(safe-area-inset-top) + 3rem)',
          backgroundColor: 'var(--color-bg-primary)',
        }}
      >
        <div
          className="w-full max-w-[440px] mx-auto px-3.5 sm:px-4 pt-1"
          style={{
            touchAction: 'manipulation',
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)',
          }}
        >
          {!board && !loadFailed && (
            <div className="text-center py-16" style={{ color: 'var(--color-text-primary)' }}>
              Ladataan...
            </div>
          )}

          {loadFailed && (
            <div className="text-center py-16" role="alert">
              <p className="text-base mb-4" style={{ color: 'var(--color-error)' }}>
                Lataus epäonnistui.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="px-4 py-2 rounded-lg font-semibold cursor-pointer border-none"
                style={{
                  backgroundColor: 'var(--color-action)',
                  color: 'var(--color-on-action)',
                }}
              >
                Yritä uudelleen
              </button>
            </div>
          )}

          {board && (
            <>
              <div
                className="sticky z-20"
                style={{
                  top: 0,
                  backgroundColor: 'var(--color-bg-primary)',
                  paddingTop: '0.25rem',
                  paddingBottom: '0.25rem',
                }}
              >
                <RankProgress
                  score={score}
                  maxScore={board.max_score}
                  rank={rank}
                  showRanks={showRanks}
                  onToggleRanks={() => useUiStore.getState().setShowRanks(!showRanks)}
                  scoreBeforeHints={displayScoreBeforeHints}
                  hasUnlockedHints={hintsUnlocked.size > 0}
                />
                <AnnouncementBanner />
              </div>

              <HintPanels
                hintsUnlocked={hintsUnlocked}
                onUnlock={(id) => useGameStore.getState().unlockHint(id)}
              />

              <div className="mb-2">
                <WordInput
                  currentWord={currentWord}
                  center={center}
                  allLetters={allLetters}
                  shake={wordShake}
                  allFound={allFound}
                  wordCount={board.hint_data.word_count}
                />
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

              <div className="flex justify-center mb-3" style={{ opacity: allFound ? 0.7 : 1 }}>
                <Honeycomb
                  center={center}
                  outerLetters={outerLetters}
                  pressedHexIndex={pressedHexIndex}
                  disabled={allFound}
                  themeId={themeId}
                  scheme={scheme}
                  onLetterPress={(letter) => useGameStore.getState().addLetter(letter)}
                  onHexDown={(idx) => useUiStore.getState().setPressedHexIndex(idx)}
                  onHexUp={() => useUiStore.getState().setPressedHexIndex(null)}
                />
              </div>

              <div className="mb-3">
                <GameControls
                  onDelete={() => useGameStore.getState().deleteLetter()}
                  onClear={() => useGameStore.getState().clearWord()}
                  onShuffle={() => useGameStore.getState().shuffleLetters()}
                  onShare={handleShare}
                  shareCopied={shareCopied}
                  onSubmit={() => {
                    void useGameStore.getState().submitWord();
                  }}
                  disabled={allFound}
                  themeId={themeId}
                  scheme={scheme}
                />
              </div>

              <div className="w-full min-h-[56px]">
                <FoundWords
                  foundWords={sortedFoundWords}
                  recentWords={recentFoundWords}
                  showAll={showAllFoundWords}
                  allLetters={allLetters}
                  onToggleShowAll={() =>
                    useUiStore.getState().setShowAllFoundWords(!showAllFoundWords)
                  }
                  lastResubmittedWord={lastResubmittedWord}
                  customWordHashes={board.custom_word_hashes}
                />
              </div>
            </>
          )}
        </div>
      </main>

      {board && (
        <Celebration
          show={celebration !== null}
          type={celebration}
          score={score}
          maxScore={board.max_score}
          onClose={() => useUiStore.getState().setCelebration(null)}
          onShare={handleShare}
        />
      )}
    </div>
  );
}

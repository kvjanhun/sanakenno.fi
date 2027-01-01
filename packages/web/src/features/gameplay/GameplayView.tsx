import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useBonusWordsSync } from '../bonus-words/bonus-sync.js';
import { useBonusWords } from '../bonus-words/useBonusWords.js';
import { useBonusWordsStore } from '../bonus-words/useBonusWordsStore.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useForegroundSync } from '../player-sync/useForegroundSync.js';
import { QUICK_GAME_PATH } from '../quick-game/quick-game-route.js';
import { useQuickGameOpen, useSupporterStatus } from '../supporter/useSupporterStatus.js';
import { applyRankToRoot } from '../theme/rank-colors.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { useWelcome } from '../welcome/useWelcome.js';
import { AnnouncementBanner } from './AnnouncementBanner.js';
import { Celebration } from './Celebration.js';
import { FoundWords } from './FoundWords.js';
import { GameplayModals, type RevealPuzzleTarget } from './GameplayModals.js';
import { HintPanels } from './HintPanels.js';
import { GameHeader } from './GameHeader.js';
import { GameSurface } from './GameSurface.js';
import { ZapIcon } from './icons.js';
import { PlayArea } from './PlayArea.js';
import { QuickGameTip } from './QuickGameTip.js';
import { RankProgress } from './RankProgress.js';
import { setLiveElapsedMsReader, useGameStore } from './useGameStore.js';
import { useGameTimer } from './useGameTimer.js';
import { useKeyboard } from './useKeyboard.js';
import { useMidnightRollover } from './useMidnightRollover.js';
import { usePuzzleQuery } from './usePuzzleQuery.js';
import { useUiStore } from './useUiStore.js';
import { InlineShareButton } from './WordBar.js';

export function GameplayView(): React.JSX.Element {
  const queryClient = useQueryClient();
  const viewingPuzzleDate = useUiStore((s) => s.viewingPuzzleDate);
  const { data, isError, refetch } = usePuzzleQuery(viewingPuzzleDate);

  const [revealPuzzle, setRevealPuzzle] = useState<RevealPuzzleTarget | null>(null);

  const puzzle = useGameStore((s) => s.puzzle);
  const score = useGameStore((s) => s.score);
  const foundWords = useGameStore((s) => s.foundWords);
  const hintsUnlocked = useGameStore((s) => s.hintsUnlocked);
  const scoreBeforeHints = useGameStore((s) => s.scoreBeforeHints);
  const timerEpoch = useGameStore((s) => s.timerEpoch);

  const showRanks = useUiStore((s) => s.showRanks);
  const showRules = useUiStore((s) => s.showRules);
  const showAllFoundWords = useUiStore((s) => s.showAllFoundWords);
  const showWelcome = useUiStore((s) => s.showWelcome);
  const showArchive = useUiStore((s) => s.showArchive);
  const showStats = useUiStore((s) => s.showStats);
  const showSettings = useUiStore((s) => s.showSettings);
  const showVersionHistory = useUiStore((s) => s.showVersionHistory);
  const showSupporter = useUiStore((s) => s.showSupporter);
  const showSupport = useUiStore((s) => s.showSupport);
  const showAuth = useUiStore((s) => s.showAuth);
  const celebration = useUiStore((s) => s.celebration);
  const lastResubmittedWord = useUiStore((s) => s.lastResubmittedWord);
  const shareCopied = useUiStore((s) => s.shareCopied);
  const controlLayout = useDisplaySettingsStore((s) => s.controlLayout);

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
    return () => {
      // Opening Pikakenno unmounts the board, so keep the time played since the last flush
      if (
        useGameStore.getState().puzzle &&
        restoredEpochRef.current === useGameStore.getState().timerEpoch
      ) {
        useGameStore.getState().tickTimer(timer.getElapsedMs());
      }
      setLiveElapsedMsReader(null);
    };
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
  const supporterUnlocked = useSupporterStatus();
  const quickGameOpen = useQuickGameOpen() === true;
  useBonusWords(board?.puzzle_number ?? null, supporterUnlocked);
  useBonusWordsSync(supporterUnlocked);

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

  useWelcome('sanakenno', board !== null && connectToken === null);

  const handleEscape = useCallback(() => {
    const ui = useUiStore.getState();
    const hasModal =
      ui.showRules ||
      ui.showWelcome ||
      ui.showArchive ||
      ui.showStats ||
      ui.showSettings ||
      ui.showVersionHistory ||
      ui.showSupporter ||
      ui.showSupport ||
      ui.showAuth ||
      ui.celebration !== null ||
      connectToken !== null ||
      revealPuzzle !== null;
    if (ui.showRanks) ui.setShowRanks(false);
    else if (ui.hintNudgeVisible) ui.dismissHintNudge();
    else if (ui.quickTipVisible) useUiStore.setState({ quickTipVisible: false });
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
      !showWelcome &&
      !showArchive &&
      !showStats &&
      !showSettings &&
      !showVersionHistory &&
      !showSupporter &&
      !showSupport &&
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

  const bonusPuzzle = useBonusWordsStore((s) => s.puzzle);
  const bonusHashes = useBonusWordsStore((s) => s.hashes);
  const bonusFound = useBonusWordsStore((s) => s.found);
  const showExtraWords = useUiStore((s) => s.showExtraWords);
  const bonusActive =
    supporterUnlocked &&
    board !== null &&
    bonusPuzzle?.game === 'sanakenno' &&
    bonusPuzzle.number === board.puzzle_number &&
    bonusHashes.size > 0;
  const extraWords = bonusActive ? bonusFound : [];
  const extraWordsTotal = bonusActive ? bonusHashes.size : 0;

  const recentFoundWords = storeState.recentFoundWords();
  const sortedFoundWords = storeState.sortedFoundWords();
  const allRegularFound = board !== null && foundWords.size === board.hint_data.word_count;
  const allFound = allRegularFound && !(bonusActive && bonusFound.length < bonusHashes.size);

  const handleShare = useCallback(() => {
    void useGameStore.getState().copyStatus();
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-primary)' }}
    >
      <GameHeader
        gameLink={
          quickGameOpen && {
            path: QUICK_GAME_PATH,
            label: 'Pikakenno',
            line: ZapIcon,
            flat: 'flash-on',
          }
        }
        tip={
          board && (
            <QuickGameTip
              puzzleNumber={board.puzzle_number}
              isBehind={connectToken !== null || revealPuzzle !== null}
            />
          )
        }
        onArchive={() => useUiStore.getState().setShowArchive(true)}
        onStats={() => useUiStore.getState().setShowStats(true)}
        viewingDate={viewingPuzzleDate}
        onBackToToday={() => useUiStore.getState().setViewingPuzzleDate(null)}
        number={board?.display_number}
      >
        Sanakenno
        <span style={{ color: 'var(--color-game)', fontWeight: 800 }}>.</span>
        <span style={{ fontWeight: 300 }}>fi</span>
      </GameHeader>

      <GameplayModals
        currentPuzzleNumber={board?.puzzle_number ?? null}
        supporterUnlocked={supporterUnlocked}
        quickGameOpen={quickGameOpen}
        connectToken={connectToken}
        onClearConnectToken={() => setConnectToken(null)}
        revealPuzzle={revealPuzzle}
        onSetRevealPuzzle={setRevealPuzzle}
      />

      <GameSurface hasBoard={board !== null}>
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
          <PlayArea
            center={center}
            allLetters={allLetters}
            wordCount={board.hint_data.word_count}
            allFound={allFound}
            onShare={handleShare}
            status={
              <RankProgress
                score={score}
                maxScore={board.max_score}
                rank={rank}
                showRanks={showRanks}
                onToggleRanks={() => useUiStore.getState().setShowRanks(!showRanks)}
                scoreBeforeHints={displayScoreBeforeHints}
                hasUnlockedHints={hintsUnlocked.size > 0}
              />
            }
            banner={<AnnouncementBanner />}
            hints={
              <HintPanels
                hintsUnlocked={hintsUnlocked}
                onUnlock={(id) => useGameStore.getState().unlockHint(id)}
              />
            }
            found={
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
                extraWords={extraWords}
                extraWordsTotal={extraWordsTotal}
                showExtraWords={showExtraWords}
                onToggleExtraWords={() => useUiStore.getState().setShowExtraWords(!showExtraWords)}
                action={
                  controlLayout === 'word' && (
                    <InlineShareButton onShare={handleShare} shareCopied={shareCopied} />
                  )
                }
              />
            }
          />
        )}
      </GameSurface>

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

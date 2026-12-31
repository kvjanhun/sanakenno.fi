import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { QUICK_GAME_START_MS } from '@sanakenno/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useBonusWordsSync } from '../bonus-words/bonus-sync.js';
import { useBonusWords } from '../bonus-words/useBonusWords.js';
import { GameHeader } from '../gameplay/GameHeader.js';
import { HexagonIcon } from '../gameplay/icons.js';
import { SharedModals } from '../gameplay/SharedModals.js';
import { useMidnightRollover } from '../gameplay/useMidnightRollover.js';
import { useScrollBoundaryGuard } from '../gameplay/useScrollBoundaryGuard.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useForegroundSync } from '../player-sync/useForegroundSync.js';
import { useSupporterStatus } from '../supporter/useSupporterStatus.js';
import { useTimeColor } from '../theme/time-color.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { QuickArchiveModal } from './QuickArchiveModal.js';
import { QuickGameBoard } from './QuickGameBoard.js';
import { QuickGameResult } from './QuickGameResult.js';
import { QuickGameStart } from './QuickGameStart.js';
import { QuickRulesModal } from './QuickRulesModal.js';
import { QuickStatsModal } from './QuickStatsModal.js';
import { DAILY_PATH } from './quick-game-route.js';
import { setInstalledGame } from './start-game.js';
import { useIsAway } from './useQuickClock.js';
import { useQuickGameQuery } from './useQuickGameQuery.js';
import { refreshQuickDay, useQuickGameStore } from './useQuickGameStore.js';

const SANAKENNO_LINK = {
  path: DAILY_PATH,
  label: 'Sanakenno',
  line: HexagonIcon,
  flat: 'full-comb',
} as const;

/** Pikakenno: five letters against a clock that every found word extends. */
export function QuickGameView(): React.JSX.Element {
  const queryClient = useQueryClient();
  // The archive waits for buying, so only the supporter features open it
  const supporterUnlocked = useSupporterStatus();
  const [archiveDate, setViewingDate] = useState<string | null>(null);
  const viewingDate = supporterUnlocked ? archiveDate : null;
  const { data, isError, refetch } = useQuickGameQuery(viewingDate);
  const phase = useQuickGameStore((s) => s.phase);
  const game = useQuickGameStore((s) => s.game);
  const justFinished = useQuickGameStore((s) => s.justFinished);
  // When the run is over, the time that ran out no longer colors the screen red
  useTimeColor(
    useQuickGameStore((s) =>
      s.phase === 'over' ? QUICK_GAME_START_MS / 1000 : s.remainingSeconds,
    ),
  );
  const controlLayout = useDisplaySettingsStore((s) => s.controlLayout);
  const showRules = useUiStore((s) => s.showRules);
  const showArchive = useUiStore((s) => s.showArchive);
  const showStats = useUiStore((s) => s.showStats);
  const modalOpen = useUiStore(
    (s) =>
      s.showRules ||
      s.showArchive ||
      s.showStats ||
      s.showSettings ||
      s.showVersionHistory ||
      s.showAuth,
  );
  const syncRevision = useAuthStore((s) => s.syncRevision);
  const today = useQuickGameQuery(null).data;
  const away = useIsAway();

  // The two games share these, and nothing of the daily board belongs here
  useLayoutEffect(() => {
    useUiStore.getState().resetUi();
    document.title = 'Pikakenno';
    setInstalledGame('pikakenno');
    return () => {
      document.title = 'Sanakenno';
      setInstalledGame('sanakenno');
      useQuickGameStore.getState().reset();
      useUiStore.getState().resetUi();
    };
  }, []);

  useEffect(() => {
    void useAuthStore.getState().initialize();
  }, []);
  useForegroundSync();
  useBonusWords(game?.number ?? null, supporterUnlocked, 'pikakenno');
  useBonusWordsSync(supporterUnlocked);

  // At midnight a game that is being played, or its result, stays until the player goes on
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const isHeld = viewingDate === loadedFor && (phase === 'playing' || justFinished);
  const hasOther = data !== undefined && data.date !== game?.date;
  useEffect(() => {
    if (!data || !hasOther || isHeld) return;
    useQuickGameStore.getState().load(data);
    setLoadedFor(viewingDate);
  }, [data, hasOther, isHeld, viewingDate]);

  // Progress can be deleted or merged in the settings, and a sync can bring another device's try
  useEffect(() => {
    if (!modalOpen) refreshQuickDay();
  }, [modalOpen, syncRevision]);

  useMidnightRollover(() => {
    void queryClient.invalidateQueries({ queryKey: ['quick-game'] });
  });

  const scrollRef = useRef<HTMLElement | null>(null);
  useScrollBoundaryGuard(scrollRef);

  const onScreen = game !== null && (isHeld || game.date === data?.date);
  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-primary)', color: 'var(--color-text-primary)' }}
    >
      <GameHeader
        gameLink={SANAKENNO_LINK}
        onArchive={supporterUnlocked ? () => useUiStore.getState().setShowArchive(true) : undefined}
        onStats={() => useUiStore.getState().setShowStats(true)}
        viewingDate={viewingDate}
        onBackToToday={() => setViewingDate(null)}
        number={onScreen ? game.number : undefined}
      >
        Pikakenno
      </GameHeader>

      {showRules && (
        <QuickRulesModal
          show
          hasArchive={supporterUnlocked}
          onClose={() => useUiStore.getState().setShowRules(false)}
        />
      )}
      {supporterUnlocked && showArchive && (
        <QuickArchiveModal
          today={today}
          current={game?.date ?? null}
          onSelect={setViewingDate}
          onClose={() => useUiStore.getState().setShowArchive(false)}
        />
      )}
      {showStats && (
        <QuickStatsModal
          supporterUnlocked={supporterUnlocked}
          onClose={() => useUiStore.getState().setShowStats(false)}
        />
      )}
      <SharedModals quickGameOpen inQuickGame />

      <main
        ref={scrollRef}
        data-game-scroll
        data-keys={controlLayout}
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
          {!onScreen && !isError && <p className="py-16 text-center">Ladataan...</p>}
          {!onScreen && isError && (
            <div className="py-16 text-center" role="alert">
              <p className="mb-4 text-base" style={{ color: 'var(--color-error)' }}>
                Lataus epäonnistui.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="cursor-pointer rounded-lg border-none px-4 py-2 font-semibold"
                style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
              >
                Yritä uudelleen
              </button>
            </div>
          )}
          {onScreen && phase === 'start' && <QuickGameStart />}
          {onScreen && phase === 'playing' && <QuickGameBoard paused={away || modalOpen} />}
          {onScreen && phase === 'over' && (
            <QuickGameResult
              onNext={hasOther ? () => useQuickGameStore.getState().load(data) : undefined}
            />
          )}
        </div>
      </main>
    </div>
  );
}

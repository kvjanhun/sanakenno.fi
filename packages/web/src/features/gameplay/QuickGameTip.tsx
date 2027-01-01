import { useEffect, useRef } from 'react';
import { getHelsinkiDateString } from '@sanakenno/shared';
import { openPath, QUICK_GAME_PATH } from '../quick-game/quick-game-route.js';
import { readAllQuickDays } from '../quick-game/quick-storage.js';
import { IconTile } from '../theme/ColorIcon.js';
import { wasWelcomedToday } from '../welcome/welcome-storage.js';
import { CloseIcon, ZapIcon } from './icons.js';
import { loadFromStorage, saveToStorage } from './storage.js';
import { useUiStore } from './useUiStore.js';

const DISMISSED_KEY = 'sanakenno_quick_tip_dismissed';
const SHOWN_DATE_KEY = 'sanakenno_quick_tip_shown_date';
/** The player sees the board before the tip. */
export const QUICK_TIP_DELAY_MS = 1_200;
export const QUICK_TIP_VISIBLE_MS = 8_000;

const setVisible = (quickTipVisible: boolean) => useUiStore.setState({ quickTipVisible });

/** A bubble under the link to Pikakenno. It waits while something else needs the player's attention. */
export function QuickGameTip({
  puzzleNumber,
  isBehind = false,
}: {
  /** The puzzle on screen. A new one can bring the tip on a new day. */
  puzzleNumber: number;
  /** Whether a modal that the store does not know of is open. */
  isBehind?: boolean;
}): React.JSX.Element | null {
  const visible = useUiStore((s) => s.quickTipVisible);
  const isBusy = useUiStore(
    (s) =>
      isBehind ||
      s.showRanks ||
      s.showRules ||
      s.showWelcome ||
      s.showArchive ||
      s.showStats ||
      s.showSettings ||
      s.showVersionHistory ||
      s.showSupporter ||
      s.showSupport ||
      s.showAuth ||
      s.celebration !== null ||
      s.hintNudgeVisible ||
      s.activeAnnouncement !== null,
  );
  // Kept here too, for a browser that refuses to store them
  const shownDate = useRef<string | null>(null);
  const isDismissed = useRef(false);

  useEffect(() => {
    if (isBusy) return;
    /**
     * At most once a day, not on the day of a welcome, and never to a player who has tried
     * Pikakenno or does not want the tip.
     */
    const isWanted = () => {
      const today = getHelsinkiDateString();
      return (
        document.visibilityState !== 'hidden' &&
        !isDismissed.current &&
        shownDate.current !== today &&
        !wasWelcomedToday() &&
        loadFromStorage<boolean>(DISMISSED_KEY) !== true &&
        loadFromStorage<string>(SHOWN_DATE_KEY) !== today &&
        readAllQuickDays().length === 0
      );
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (!isWanted()) return;
      timer = setTimeout(() => {
        // Another tab may have shown it, or the page may have been hidden
        if (!isWanted()) return;
        shownDate.current = getHelsinkiDateString();
        saveToStorage(SHOWN_DATE_KEY, shownDate.current);
        setVisible(true);
      }, QUICK_TIP_DELAY_MS);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      setVisible(false);
    };
  }, [isBusy, puzzleNumber]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), QUICK_TIP_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible || isBusy) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="quick-game-tip"
      className="hint-bubble animate-announcement-in absolute top-full left-0 z-10 mt-3 flex w-[270px] flex-col gap-2 rounded-xl px-3 py-2.5"
    >
      <span
        aria-hidden="true"
        className="hint-bubble-arrow pointer-events-none absolute -top-1.5 left-[11px] h-2.5 w-2.5 rotate-45"
      />
      <div className="flex items-center gap-2.5 pr-5">
        <IconTile
          line={ZapIcon}
          flat="flash-on"
          background="var(--color-badge-soft)"
          size={15}
          colorSize={30}
          strokeWidth={2.5}
        />
        <div
          className="text-xs font-bold leading-snug"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Kokeile uutta Pikakennoa!
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5">
        <button
          type="button"
          onClick={() => openPath(QUICK_GAME_PATH)}
          className="h-7 shrink-0 cursor-pointer rounded-lg border-none px-2.5 text-xs font-semibold transition-opacity hover:opacity-90 active:scale-95"
          style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
        >
          Pelaa nyt!
        </button>
        <label
          className="inline-flex min-h-[28px] cursor-pointer select-none items-center gap-1.5 text-[11px] leading-tight"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <input
            type="checkbox"
            checked={false}
            onChange={() => {
              isDismissed.current = true;
              saveToStorage(DISMISSED_KEY, true);
              setVisible(false);
            }}
            className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded"
            style={{ accentColor: 'var(--color-link)' }}
          />
          <span>Älä näytä uudelleen.</span>
        </label>
      </div>
      <button
        type="button"
        aria-label="Sulje vinkki"
        onClick={() => setVisible(false)}
        className="absolute top-2 right-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-none bg-transparent transition-colors hover:bg-[var(--color-bg-secondary)]"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        <CloseIcon size={14} />
      </button>
    </div>
  );
}

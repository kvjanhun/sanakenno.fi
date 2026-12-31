import { useMemo, useState } from 'react';
import {
  formatClock,
  formatTries,
  getHelsinkiDateString,
  quickRankForScore,
  type DailyQuickGame,
  type QuickDay,
} from '@sanakenno/shared';
import { ArchiveCalendar, toYearMonth, type CalendarEntry } from '../modals/ArchiveCalendar.js';
import { formatFinnishDate, type ArchivePlayStatus } from '../modals/archiveStatus.js';
import { ModalShell } from '../modals/ModalShell.js';
import { SideBySide } from '../modals/SideBySide.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { RankDot } from '../theme/RankDot.js';
import { readAllQuickDays, readQuickRun } from './quick-storage.js';

const DAY_MS = 86_400_000;

/** One entry for each day from game #0 to today. */
function listDays(today: DailyQuickGame, tries: Map<string, QuickDay>): CalendarEntry[] {
  const last = Date.parse(`${today.date}T00:00:00Z`);
  return Array.from({ length: today.number + 1 }, (_, i) => {
    const date = new Date(last - (today.number - i) * DAY_MS).toISOString().slice(0, 10);
    const day = tries.get(date);
    return {
      date,
      puzzle_number: i,
      display_number: i,
      is_today: date === getHelsinkiDateString(),
      word_count: day?.word_count ?? 0,
      max_score: day?.max_score ?? 0,
    };
  });
}

function statusOf(day: QuickDay | undefined): ArchivePlayStatus {
  const played = day !== undefined && day.finished_at !== null;
  return {
    played,
    rank: played ? quickRankForScore(day.score, day.max_score) : null,
    wordsFound: day?.found.length ?? 0,
    isFullBoard: played && day.found.length >= day.word_count,
    isRevealed: day !== undefined && day.revealed_at !== null,
  };
}

export interface QuickArchiveModalProps {
  /** Today's game, whose number tells how many days there have been. */
  today: DailyQuickGame | undefined;
  /** The date of the game on screen. */
  current: string | null;
  /** Opens a day, or today's game with null. */
  onSelect: (date: string | null) => void;
  onClose: () => void;
}

/** The earlier days of Pikakenno. Letters stay hidden, because the clock is not running here. */
export function QuickArchiveModal({
  today,
  current,
  onSelect,
  onClose,
}: QuickArchiveModalProps): React.JSX.Element {
  const syncRevision = useAuthStore((s) => s.syncRevision);
  const tries = useMemo(
    () => new Map(syncRevision < 0 ? [] : readAllQuickDays().map((day) => [day.date, day])),
    [syncRevision],
  );
  const entries = useMemo(() => (today ? listDays(today, tries) : []), [today, tries]);
  const [selectedDate, setSelectedDate] = useState(current ?? today?.date ?? null);
  const selected = entries.find((entry) => entry.date === selectedDate) ?? entries.at(-1) ?? null;
  const [yearMonth, setYearMonth] = useState(() =>
    toYearMonth(selectedDate ?? getHelsinkiDateString()),
  );
  const select = (entry: CalendarEntry) => {
    setSelectedDate(entry.date);
    setYearMonth(toYearMonth(entry.date));
  };

  const isPlayed = (entry: CalendarEntry) => statusOf(tries.get(entry.date)).played;
  const playedCount = entries.filter(isPlayed).length;
  const nextUnplayed = entries.findLast((entry) => !entry.is_today && !isPlayed(entry));
  const day = selected ? tries.get(selected.date) : undefined;
  const status = statusOf(day);
  const isUnfinished =
    !status.isRevealed && selected !== null && readQuickRun(selected.date) !== null;

  return (
    <ModalShell show title="Pikakennon arkisto" titleId="quick-archive-title" onClose={onClose}>
      {!selected ? (
        <p className="m-0 py-6 text-center text-sm">Arkiston lataus epäonnistui.</p>
      ) : (
        <SideBySide
          first={
            <>
              <div className="flex h-7 items-center justify-between gap-2 px-0.5 text-xs">
                <span className="font-semibold tabular-nums">
                  Pelattu {playedCount} / {entries.length}
                </span>
                {nextUnplayed && (
                  <button
                    type="button"
                    onClick={() => select(nextUnplayed)}
                    className="h-7 shrink-0 cursor-pointer rounded-lg border px-2.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--color-action-soft)',
                      borderColor: 'var(--color-outline)',
                      color: 'var(--color-link)',
                    }}
                  >
                    Seuraava pelaamaton
                  </button>
                )}
              </div>
              <ArchiveCalendar
                entries={entries}
                selectedEntry={selected}
                currentPuzzleNumber={entries.find((e) => e.date === current)?.puzzle_number ?? null}
                onSelectEntry={select}
                yearMonth={yearMonth}
                onYearMonthChange={setYearMonth}
                availableYearMonths={[...new Set(entries.map((entry) => entry.date.slice(0, 7)))]}
                statusOf={(entry) => statusOf(tries.get(entry.date))}
              />
            </>
          }
          second={
            <div
              className="flex flex-col gap-2.5 rounded-xl p-2.5"
              style={{ backgroundColor: 'var(--color-bg-secondary)' }}
            >
              <div className="flex h-9 items-center justify-between gap-2 px-1 text-xs">
                <span className="leading-tight">
                  <span className="block text-sm font-semibold">
                    {formatFinnishDate(selected.date)}
                  </span>
                  Pikakenno #{selected.display_number}
                </span>
                {day && status.played ? (
                  <span className="text-right leading-tight" data-testid="quick-archive-result">
                    <span
                      className="flex items-center justify-end gap-1.5 font-semibold"
                      style={{ color: 'var(--color-value)' }}
                    >
                      <RankDot rank={status.rank ?? ''} />
                      {status.rank}
                    </span>
                    <span className="flex justify-end gap-2.5 tabular-nums">
                      <strong>{day.score} p.</strong>
                      <span>
                        {status.wordsFound}/{day.word_count} sanaa
                      </span>
                      <span>{formatClock(Math.round(day.elapsed_ms / 1000))}</span>
                      <span>{formatTries(day.tries)}</span>
                    </span>
                  </span>
                ) : (
                  <span style={{ color: 'var(--color-text-tertiary)' }}>
                    {day ? 'Kesken' : 'Ei pelattu'}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelect(selected.is_today ? null : selected.date);
                  onClose();
                }}
                className="h-8 cursor-pointer rounded-lg border-none text-xs font-semibold"
                style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
              >
                {isUnfinished ? 'Jatka peliä' : status.played ? 'Näytä tulos' : 'Avaa'}
              </button>
            </div>
          }
        />
      )}
    </ModalShell>
  );
}

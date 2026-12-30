import { useMemo } from 'react';
import type { ArchiveEntry, PlayerStats } from '@sanakenno/shared';
import { ChevronLeftIcon, ChevronRightIcon } from '../gameplay/icons.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { rankColor } from '../theme/rank-colors.js';
import { useMultiColor } from '../theme/usePaletteStore.js';
import {
  formatFinnishMonth,
  getArchivePlayStatus,
  loadArchivePlayerStats,
  type ArchivePlayStatus,
} from './archiveStatus.js';

const WEEKDAYS = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

export interface YearMonth {
  year: number;
  monthIndex: number;
}

/** Month of a 'YYYY-MM-DD' date or a 'YYYY-MM' key. */
export function toYearMonth(date: string): YearMonth {
  return { year: Number(date.slice(0, 4)), monthIndex: Number(date.slice(5, 7)) - 1 };
}

/** What the calendar needs of a day, in either game. */
export type CalendarEntry = Omit<ArchiveEntry, 'letters' | 'center'>;

export interface ArchiveCalendarProps<Entry extends CalendarEntry> {
  entries: Entry[];
  selectedEntry: Entry | null;
  currentPuzzleNumber: number | null;
  onSelectEntry: (entry: Entry) => void;
  yearMonth: YearMonth;
  onYearMonthChange: (ym: YearMonth) => void;
  availableYearMonths: string[];
  playerStats?: PlayerStats | null;
  /** How a day went, when it does not come from Sanakenno's statistics. */
  statusOf?: (entry: Entry) => ArchivePlayStatus;
}

export function ArchiveCalendar<Entry extends CalendarEntry>({
  entries,
  selectedEntry,
  currentPuzzleNumber,
  onSelectEntry,
  yearMonth,
  onYearMonthChange,
  availableYearMonths,
  playerStats: propPlayerStats,
  statusOf,
}: ArchiveCalendarProps<Entry>): React.JSX.Element {
  const inColor = useMultiColor();
  const currentKey = `${yearMonth.year}-${String(yearMonth.monthIndex + 1).padStart(2, '0')}`;
  const currentIndex = availableYearMonths.indexOf(currentKey);
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex !== -1 && currentIndex < availableYearMonths.length - 1;

  const entryByDate = useMemo(() => {
    const map = new Map<string, Entry>();
    for (const e of entries) {
      map.set(e.date, e);
    }
    return map;
  }, [entries]);

  const syncRevision = useAuthStore((s) => s.syncRevision);
  const playerStats = useMemo(() => {
    if (syncRevision < 0) return null;
    return propPlayerStats !== undefined ? propPlayerStats : loadArchivePlayerStats();
  }, [propPlayerStats, syncRevision]);

  const { daysInMonth, leadingEmptyCount, trailingEmptyCount } = useMemo(() => {
    const count = new Date(yearMonth.year, yearMonth.monthIndex + 1, 0).getDate();
    const firstDay = new Date(yearMonth.year, yearMonth.monthIndex, 1).getDay();
    const mondayFirst = (firstDay + 6) % 7;
    const trailing = Math.max(0, 42 - mondayFirst - count);
    return {
      daysInMonth: count,
      leadingEmptyCount: mondayFirst,
      trailingEmptyCount: trailing,
    };
  }, [yearMonth]);

  const handlePrev = () => {
    if (!canGoPrev) return;
    const prevKey = availableYearMonths[currentIndex - 1];
    if (prevKey) onYearMonthChange(toYearMonth(prevKey));
  };

  const handleNext = () => {
    if (!canGoNext) return;
    const nextKey = availableYearMonths[currentIndex + 1];
    if (nextKey) onYearMonthChange(toYearMonth(nextKey));
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {/* Slim Month Header */}
      <div className="h-7 flex items-center justify-between">
        <button
          type="button"
          aria-label="Edellinen kuukausi"
          onClick={handlePrev}
          disabled={!canGoPrev}
          className="h-7 w-7 rounded-md flex items-center justify-center bg-transparent border-none cursor-pointer disabled:cursor-default disabled:opacity-25"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <ChevronLeftIcon size={16} />
        </button>

        <span className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {formatFinnishMonth(yearMonth.year, yearMonth.monthIndex)}
        </span>

        <button
          type="button"
          aria-label="Seuraava kuukausi"
          onClick={handleNext}
          disabled={!canGoNext}
          className="h-7 w-7 rounded-md flex items-center justify-center bg-transparent border-none cursor-pointer disabled:cursor-default disabled:opacity-25"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <ChevronRightIcon size={16} />
        </button>
      </div>

      {/* Weekdays Row */}
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-[10px] font-medium py-0.5"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 6-Week Days Grid */}
      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Arkiston kalenteripäivät">
        {Array.from({ length: leadingEmptyCount }).map((_, i) => (
          <div key={`empty-${i}`} className="h-9" aria-hidden="true" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, i) => {
          const d = i + 1;
          const dateStr = `${yearMonth.year}-${String(yearMonth.monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const entry = entryByDate.get(dateStr);

          if (!entry) {
            return (
              <div
                key={dateStr}
                className="h-9 flex flex-col items-center justify-center text-xs opacity-25 rounded-lg"
                style={{ color: 'var(--color-text-tertiary)' }}
                aria-hidden="true"
              >
                <span className="leading-none tabular-nums">{d}</span>
                <span className="h-2 mt-0.5" />
              </div>
            );
          }

          const status: ArchivePlayStatus = statusOf
            ? statusOf(entry)
            : getArchivePlayStatus(entry.puzzle_number, entry.max_score, playerStats);
          const isSelected = selectedEntry?.date === entry.date;
          const isCurrent = entry.puzzle_number === currentPuzzleNumber;

          return (
            <button
              key={dateStr}
              type="button"
              data-testid={`archive-entry-${entry.display_number}`}
              data-date={dateStr}
              aria-pressed={isSelected}
              aria-label={`${d}. ${formatFinnishMonth(yearMonth.year, yearMonth.monthIndex)}, Kenno #${entry.display_number}${entry.is_today ? ', tänään' : ''}${status.played ? `, ${status.rank}, ${status.wordsFound}/${entry.word_count} sanaa` : ', ei pelattu'}`}
              onClick={() => onSelectEntry(entry)}
              className="h-9 rounded-lg flex flex-col items-center justify-center relative cursor-pointer border-none transition-colors"
              style={{
                backgroundColor: isSelected
                  ? 'var(--color-day-selected)'
                  : 'var(--color-bg-secondary)',
                boxShadow: isSelected
                  ? 'inset 0 0 0 var(--selected-ring-width) var(--color-day-ring)'
                  : entry.is_today
                    ? 'inset 0 0 0 var(--border-width) var(--color-today-ring)'
                    : isCurrent
                      ? 'inset 0 0 0 var(--border-width) var(--color-border)'
                      : undefined,
              }}
            >
              <span
                className="text-xs leading-none tabular-nums"
                style={{
                  fontWeight: isSelected || entry.is_today ? 700 : 500,
                  color: entry.is_today ? 'var(--color-link)' : 'var(--color-text-primary)',
                }}
              >
                {d}
              </span>

              <span className="h-2 flex items-center justify-center mt-0.5">
                {status.played && (
                  <span
                    className={`rounded-full ${inColor ? 'w-4 h-1' : 'w-1.5 h-1.5'}`}
                    style={{
                      backgroundColor: inColor
                        ? rankColor(status.rank ?? '')
                        : status.isFullBoard
                          ? 'var(--color-game)'
                          : 'var(--color-text-tertiary)',
                    }}
                    title={status.rank ?? undefined}
                  />
                )}
              </span>
            </button>
          );
        })}

        {Array.from({ length: trailingEmptyCount }).map((_, i) => (
          <div key={`trailing-empty-${i}`} className="h-9" aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}

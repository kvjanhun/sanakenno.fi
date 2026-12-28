import { wordCountDifficultyLabel, type ArchiveEntry, type PlayerStats } from '@sanakenno/shared';
import { ChevronLeftIcon, ChevronRightIcon, EyeIcon } from '../gameplay/icons.js';
import { RankDot } from '../theme/RankDot.js';
import { formatFinnishDate, getArchivePlayStatus } from './archiveStatus.js';

export interface ArchiveDayPanelProps {
  entry: ArchiveEntry;
  currentPuzzleNumber: number | null;
  onPlay: (entry: ArchiveEntry) => void;
  onReveal: (entry: ArchiveEntry) => void;
  onPrevDay: () => void;
  onNextDay: () => void;
  canPrevDay: boolean;
  canNextDay: boolean;
  playerStats?: PlayerStats | null;
}

export function ArchiveDayPanel({
  entry,
  currentPuzzleNumber,
  onPlay,
  onReveal,
  onPrevDay,
  onNextDay,
  canPrevDay,
  canNextDay,
  playerStats,
}: ArchiveDayPanelProps): React.JSX.Element {
  const status = getArchivePlayStatus(entry.puzzle_number, entry.max_score, playerStats);
  const isCurrent = entry.puzzle_number === currentPuzzleNumber;
  const outerLetters = entry.letters.filter((l) => l !== entry.center);

  return (
    <div
      className="rounded-xl p-2.5 flex flex-col gap-2.5"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
    >
      {/* Slim Info Header Row */}
      <div className="h-9 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Edellinen kenno"
          title="Edellinen kenno"
          onClick={onPrevDay}
          disabled={!canPrevDay}
          className="h-7 w-7 -ml-1 rounded-md flex items-center justify-center bg-transparent border-none cursor-pointer disabled:cursor-default disabled:opacity-25 shrink-0"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <ChevronLeftIcon size={16} />
        </button>

        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div
              className="h-5 text-sm font-semibold leading-none truncate flex flex-wrap content-start items-center gap-x-1.5"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <span className="h-5 flex items-center">{formatFinnishDate(entry.date)}</span>
              {entry.is_today && (
                <span
                  className="text-[10px] font-semibold leading-none px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--color-badge-soft)',
                    color: 'var(--color-on-badge)',
                  }}
                >
                  tänään
                </span>
              )}
            </div>
            <div
              className="h-4 overflow-hidden text-xs leading-4 flex flex-wrap gap-x-1"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {/* The difficulty drops out of the row when it does not fit beside the number */}
              <span className="font-medium whitespace-nowrap">Kenno #{entry.display_number}</span>
              <span className="whitespace-nowrap">
                · {wordCountDifficultyLabel(entry.word_count)}
              </span>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-1.5 text-xs">
            {status.isRevealed && (
              <span
                aria-label="Vastaukset paljastettu"
                title="Vastaukset paljastettu"
                style={{ color: 'var(--color-revealed)' }}
              >
                <EyeIcon />
              </span>
            )}
            {status.played ? (
              <span
                className="min-w-0 text-right leading-tight"
                title={`${status.wordsFound}/${entry.word_count} sanaa, ${status.rank}`}
                aria-label={`${status.rank}, ${status.wordsFound}/${entry.word_count} sanaa`}
              >
                <span
                  className="flex items-center justify-end gap-1.5 font-semibold"
                  style={{ color: 'var(--color-value)' }}
                >
                  <RankDot
                    rank={status.rank ?? ''}
                    className={status.isRevealed ? 'max-[408px]:hidden' : 'max-[385px]:hidden'}
                  />
                  <span className="truncate">{status.rank}</span>
                </span>
                <span className="block" style={{ color: 'var(--color-text-primary)' }}>
                  {status.wordsFound}/{entry.word_count} sanaa
                </span>
              </span>
            ) : (
              <span className="text-right" style={{ color: 'var(--color-text-tertiary)' }}>
                Ei pelattu
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Seuraava kenno"
          title="Seuraava kenno"
          onClick={onNextDay}
          disabled={!canNextDay}
          className="h-7 w-7 -mr-1 rounded-md flex items-center justify-center bg-transparent border-none cursor-pointer disabled:cursor-default disabled:opacity-25 shrink-0"
          style={{ color: 'var(--color-text-primary)' }}
        >
          <ChevronRightIcon size={16} />
        </button>
      </div>

      {/* The seven letters: tiles, and in the multi-color palette small honeycomb cells */}
      <div className="letter-tiles flex items-center justify-center font-[var(--font-mono)]">
        <span
          className="letter-tile flex items-center justify-center text-sm font-bold shadow-xs"
          style={{
            backgroundColor: 'var(--color-center-tile)',
            color: 'var(--color-on-center-tile)',
          }}
          title={`Keskikirjain: ${entry.center.toUpperCase()}`}
        >
          {entry.center.toUpperCase()}
        </span>
        {outerLetters.map((l, i) => (
          <span
            key={i}
            className="letter-tile flex items-center justify-center text-xs font-semibold"
            style={{
              backgroundColor: 'var(--color-raised)',
              border: 'var(--border-width) solid var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            {l.toUpperCase()}
          </span>
        ))}
      </div>

      {/* Slim Action Buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onPlay(entry)}
          className="flex-1 h-8 rounded-lg font-semibold text-xs flex items-center justify-center cursor-pointer border-none transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--color-action)',
            color: 'var(--color-on-action)',
          }}
        >
          {isCurrent ? 'Jatka peliä' : 'Pelaa'}
        </button>

        {!entry.is_today && (
          <button
            type="button"
            onClick={() => onReveal(entry)}
            className="flex-1 h-8 rounded-lg font-medium text-xs flex items-center justify-center cursor-pointer border transition-colors"
            style={{
              backgroundColor: 'var(--color-raised)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            Näytä vastaukset
          </button>
        )}
      </div>
    </div>
  );
}

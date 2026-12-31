import {
  APP_VERSION,
  formatFinnishDate,
  groupVersionHistoryByMonth,
  VERSION_HISTORY,
} from '@sanakenno/shared';
import { ModalShell } from './ModalShell.js';

export interface VersionHistoryModalProps {
  show: boolean;
  onClose: () => void;
  onBack?: () => void;
}

const MONTH_GROUPS = groupVersionHistoryByMonth(VERSION_HISTORY);

/**
 * Public release history modal displaying player-facing CalVer updates grouped by Finnish month.
 */
export function VersionHistoryModal({
  show,
  onClose,
  onBack,
}: VersionHistoryModalProps): React.JSX.Element {
  return (
    <ModalShell
      show={show}
      title="Versiohistoria"
      titleId="version-history-modal-title"
      onClose={onClose}
      onBack={onBack}
      backLabel="Takaisin asetuksiin"
      headerMeta={
        <span
          className="font-mono text-xs font-medium tabular-nums px-2 py-0.5 rounded-md border"
          style={{
            backgroundColor: 'var(--color-chip)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          {APP_VERSION}
        </span>
      }
    >
      <div className="space-y-5">
        {MONTH_GROUPS.map((group) => (
          <section key={`${group.year}-${group.month}`} className="space-y-2">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
              {group.label}
            </h3>

            <div className="grid gap-2.5 phone-side:min-[640px]:grid-cols-2 phone-side:min-[640px]:items-start">
              {group.entries.map((entry) => (
                <article
                  key={entry.version}
                  data-testid={`version-entry-${entry.version}`}
                  className="px-3 py-2.5 rounded-xl"
                  style={{ backgroundColor: 'var(--color-bg-secondary)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md border"
                      style={{
                        backgroundColor: 'var(--color-raised)',
                        borderColor: 'var(--color-outline)',
                        color: 'var(--color-value)',
                      }}
                    >
                      {entry.version}
                    </span>
                    <time
                      dateTime={entry.date}
                      className="text-[11px] tabular-nums"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {formatFinnishDate(entry.date)}
                    </time>
                  </div>

                  {entry.heading && (
                    <p
                      className="m-0 mt-2.5 text-xs font-bold leading-snug"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {entry.heading}
                    </p>
                  )}
                  <ul
                    className={`list-disc m-0 ${entry.heading ? 'mt-1' : 'mt-2.5'} pl-4 space-y-0.5 text-xs leading-snug marker:text-[var(--color-text-tertiary)]`}
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {entry.changes.map((change, idx) => (
                      <li key={idx}>{change}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ModalShell>
  );
}

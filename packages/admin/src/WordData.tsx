import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AdminFailedGuessesResponse } from '@sanakenno/shared';
import { adminGetFailedGuesses } from './api/admin-client.js';
import {
  ADMIN_CARD_STYLE,
  ADMIN_TABLE_HEAD_ROW_CLASS,
  ADMIN_TABLE_HEAD_ROW_STYLE,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_WRAPPER_CLASS,
  AdminAlert,
  AdminPageHeader,
  SegmentedControl,
  adminButtonClass,
  adminButtonStyle,
  useIsDesktop,
} from './AdminPrimitives.js';
import { HardestWords } from './HardestWords.js';
import { WordFinds } from './WordFinds.js';
import { WordReview } from './WordReview.js';

interface WordDataProps {
  csrfToken: string | null;
}

const DAY_WORDS_SHOWN = 15;

function DayWords({ words }: { words: AdminFailedGuessesResponse['daily'][number]['words'] }) {
  const [expanded, setExpanded] = useState(false);
  const hidden = expanded ? 0 : Math.max(0, words.length - DAY_WORDS_SHOWN);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {words.slice(0, words.length - hidden).map((w) => (
        <span
          key={w.word}
          className="px-2 py-0.5 rounded-full text-[11px] font-medium border"
          style={{
            backgroundColor: 'var(--color-bg-primary)',
            borderColor: 'var(--color-border)',
          }}
        >
          {w.word} <span style={{ color: 'var(--color-text-secondary)' }}>({w.count})</span>
        </span>
      ))}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={adminButtonClass('sm')}
          style={adminButtonStyle('secondary', 'secondary')}
        >
          Näytä lisää ({hidden})
        </button>
      )}
    </div>
  );
}

export function WordData({ csrfToken }: WordDataProps): React.JSX.Element {
  const [tab, setTab] = useState<'failed' | 'words' | 'hardest' | 'review'>('failed');
  const [days, setDays] = useState(7);
  const isDesktop = useIsDesktop();

  const {
    data,
    isFetching: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'failed-guesses', csrfToken, days],
    enabled: Boolean(csrfToken) && tab === 'failed',
    queryFn: async () => {
      return (await adminGetFailedGuesses(csrfToken!, days)) as AdminFailedGuessesResponse;
    },
  });

  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Virhearvausten haku epäonnistui'
        : null;

  return (
    <div className="space-y-6 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <AdminPageHeader
        title="Pelitilastot & Sanadata"
        subtitle="Seuraa vääriä arvauksia ja tarkastele pulmien sanojen löytöasteita"
        actions={
          <SegmentedControl
            ariaLabel="Sanadatan välilehdet"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'failed', label: 'Virhearvaukset' },
              { value: 'words', label: 'Löydetyt sanat' },
              { value: 'hardest', label: 'Vaikeimmat sanat' },
              { value: 'review', label: 'Sanatarkistus' },
            ]}
          />
        }
      />

      {tab === 'words' ? (
        <WordFinds csrfToken={csrfToken} />
      ) : tab === 'hardest' ? (
        <HardestWords csrfToken={csrfToken} />
      ) : tab === 'review' ? (
        <WordReview csrfToken={csrfToken} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
              Virhearvauksia yhteensä:{' '}
              <strong className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {data ? `${data.grand_total} kpl` : '–'}
              </strong>
            </span>

            <div className="flex flex-wrap gap-2 items-center">
              <SegmentedControl
                ariaLabel="Aikaväli"
                value={days}
                onChange={setDays}
                options={[
                  { value: 7, label: '7 pv' },
                  { value: 30, label: '30 pv' },
                  { value: 90, label: '90 pv' },
                ]}
              />
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={loading}
                className={adminButtonClass('sm')}
                style={adminButtonStyle('secondary', 'secondary')}
              >
                {loading ? 'Päivitetään...' : 'Päivitä'}
              </button>
            </div>
          </div>

          {error && <AdminAlert variant="error">{error}</AdminAlert>}

          {!data && !error && (
            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              Ladataan virhearvauksia...
            </p>
          )}

          {data && isDesktop && (
            <div className={ADMIN_TABLE_WRAPPER_CLASS} style={ADMIN_CARD_STYLE}>
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className={ADMIN_TABLE_HEAD_ROW_CLASS} style={ADMIN_TABLE_HEAD_ROW_STYLE}>
                    <th className="p-3">Päivämäärä</th>
                    <th className="p-3 text-right">Virheitä yht</th>
                    <th className="p-3">Yleisimmät väärät arvaukset</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((day) => (
                    <tr
                      key={day.date}
                      className={ADMIN_TABLE_ROW_CLASS}
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <td className="p-3 font-medium whitespace-nowrap">{day.date}</td>
                      <td className="p-3 text-right font-bold">{day.total_count}</td>
                      <td className="p-3">
                        {day.words.length === 0 ? (
                          <span style={{ color: 'var(--color-text-tertiary)' }}>—</span>
                        ) : (
                          <DayWords words={day.words} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && !isDesktop && (
            <div className="space-y-2 tabular-nums">
              {data.daily.map((day) => (
                <div
                  key={day.date}
                  className="p-3 rounded-xl border space-y-2"
                  style={ADMIN_CARD_STYLE}
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium">{day.date}</span>
                    <span style={{ color: 'var(--color-text-secondary)' }}>
                      Virheitä{' '}
                      <strong style={{ color: 'var(--color-text-primary)' }}>
                        {day.total_count}
                      </strong>
                    </span>
                  </div>
                  {day.words.length > 0 && <DayWords words={day.words} />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

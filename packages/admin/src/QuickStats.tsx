import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatClock, type AdminQuickStatsDay } from '@sanakenno/shared';
import { adminGetQuickGameStats } from './api/admin-client.js';
import {
  ADMIN_CARD_STYLE,
  ADMIN_TABLE_HEAD_ROW_CLASS,
  ADMIN_TABLE_HEAD_ROW_STYLE,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_WRAPPER_CLASS,
  AdminAlert,
  AdminPageHeader,
  SegmentedControl,
} from './AdminPrimitives.js';

const COLUMNS: ReadonlyArray<{ label: string; value: (day: AdminQuickStatsDay) => string }> = [
  { label: 'Aloitti', value: (day) => String(day.started) },
  { label: 'Loppuun', value: (day) => String(day.finished) },
  { label: 'Tulos', value: (day) => `${Math.round(day.average_result)} %` },
  { label: 'Aika', value: (day) => formatClock(Math.round(day.average_ms / 1000)) },
  { label: 'Sanoja', value: (day) => day.average_words.toFixed(1).replace('.', ',') },
  { label: 'Yrityksiä', value: (day) => day.average_tries.toFixed(1).replace('.', ',') },
  { label: 'Täysiä', value: (day) => String(day.full) },
];

/** How the players of Pikakenno did, day by day. */
export function QuickStats(): React.JSX.Element {
  const [days, setDays] = useState(7);
  const { data, error } = useQuery({
    queryKey: ['admin', 'quick-games', 'stats', days],
    queryFn: () => adminGetQuickGameStats(days),
  });
  return (
    <div className="space-y-6 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <AdminPageHeader
        title="Pikakennon tilastot"
        subtitle="Pelaajien parhaat yritykset. Tulos, aika, sanat ja yritysten määrä ovat keskiarvoja niistä, jotka ovat pelanneet loppuun."
        actions={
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
        }
      />
      {error && <AdminAlert variant="error">{error.message}</AdminAlert>}
      {data?.days.length === 0 && <p>Ei vielä pelejä tällä aikavälillä.</p>}
      {data && data.days.length > 0 && (
        <div className={`${ADMIN_TABLE_WRAPPER_CLASS} overflow-x-auto`} style={ADMIN_CARD_STYLE}>
          <table className="w-full border-collapse text-left text-xs tabular-nums">
            <thead>
              <tr className={ADMIN_TABLE_HEAD_ROW_CLASS} style={ADMIN_TABLE_HEAD_ROW_STYLE}>
                <th className="p-3 max-sm:px-2">Päivä</th>
                {COLUMNS.map(({ label }) => (
                  <th key={label} className="p-3 text-right max-sm:px-1.5">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.days.map((day) => (
                <tr
                  key={day.date}
                  className={ADMIN_TABLE_ROW_CLASS}
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <td className="p-3 font-medium whitespace-nowrap max-sm:px-2">
                    {`${Number(day.date.slice(8))}.${Number(day.date.slice(5, 7))}.`}
                    <span style={{ color: 'var(--color-text-secondary)' }}> #{day.number}</span>
                  </td>
                  {COLUMNS.map(({ label, value }) => (
                    <td key={label} className="p-3 text-right max-sm:px-1.5">
                      {value(day)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

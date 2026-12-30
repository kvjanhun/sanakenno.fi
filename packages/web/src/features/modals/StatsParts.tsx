import type { CSSProperties, ReactNode } from 'react';
import { formatFinnishNumber, getCanonicalLemma, rankForScore, RANKS } from '@sanakenno/shared';
import { FlatIcon, type FlatIconName } from '../theme/ColorIcon.js';
import { rankColor } from '../theme/rank-colors.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';

/**
 * One number with its label. With color icons it is a tile of its own with an icon,
 * otherwise a centred column in a shared panel, where `divider` draws the line towards the next one.
 */
export function Stat({
  label,
  value,
  icon,
  tone = 'var(--color-text-primary)',
  divider,
}: {
  label: string;
  value: ReactNode;
  icon: FlatIconName;
  tone?: string;
  divider?: boolean;
}): React.JSX.Element {
  const inColor = useColorIcons();
  if (inColor) {
    // The number is above its label, but a screen reader reads the label first. On a narrow phone
    // the label moves below the icon, so that it fits in a third of the row,
    // and on the narrowest ones a four-digit number needs the tighter spacing.
    return (
      <div
        className="grid grid-cols-[22px_minmax(0,1fr)] items-center gap-x-2 rounded-lg px-2 py-1.5 text-left max-[359px]:gap-x-1 max-[359px]:px-1.5"
        style={{ background: 'var(--color-raised)' }}
      >
        <FlatIcon name={icon} size={22} className="row-span-2 max-[385px]:row-span-1" />
        <span
          className="order-2 text-[10px] leading-tight whitespace-nowrap max-[385px]:col-span-2"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {label}
        </span>
        <span
          className="order-1 text-[15px] font-bold leading-tight tabular-nums max-[359px]:text-[13px]"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {value}
        </span>
      </div>
    );
  }
  return (
    <div
      className="flex flex-col items-center"
      style={
        divider
          ? {
              borderRight: 'var(--border-width) solid var(--color-panel-border)',
            }
          : undefined
      }
    >
      <span className="text-[10px]" style={{ color: 'var(--color-text-primary)' }}>
        {label}
      </span>
      <span className="text-xs font-bold tabular-nums" style={{ color: tone }}>
        {value}
      </span>
    </div>
  );
}

/** The numbers share a panel, except with color icons, where each has its own tile. */
export function useStatsPanel(): { className: string; style: CSSProperties | undefined } {
  return useColorIcons()
    ? { className: 'gap-1.5', style: undefined }
    : {
        className: 'gap-1 py-1.5 px-2 rounded-lg text-center',
        style: {
          background: 'var(--color-panel)',
          border: 'var(--border-width) solid var(--color-panel-border)',
        },
      };
}

export type StatsTab = 'summary' | 'achievements';

export function StatsTabs({
  active,
  onChange,
}: {
  active: StatsTab;
  onChange: (tab: StatsTab) => void;
}): React.JSX.Element {
  return (
    <div className="px-4 pt-2.5 pb-2.5">
      <div
        className="flex rounded-lg p-1 gap-1"
        style={{
          background: 'var(--color-bg-secondary)',
          border: 'var(--border-width) solid var(--color-outline)',
        }}
        role="tablist"
        aria-label="Tilastojen välilehdet"
      >
        <button
          type="button"
          role="tab"
          aria-selected={active === 'summary'}
          onClick={() => onChange('summary')}
          className="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer border-none"
          style={{
            background: active === 'summary' ? 'var(--color-raised)' : 'transparent',
            color:
              active === 'summary' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
            boxShadow: active === 'summary' ? '0 1px 3px var(--color-button-shadow)' : 'none',
          }}
        >
          Yhteenveto
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={active === 'achievements'}
          onClick={() => onChange('achievements')}
          className="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer border-none"
          style={{
            background: active === 'achievements' ? 'var(--color-raised)' : 'transparent',
            color:
              active === 'achievements'
                ? 'var(--color-text-primary)'
                : 'var(--color-text-secondary)',
            boxShadow: active === 'achievements' ? '0 1px 3px var(--color-button-shadow)' : 'none',
          }}
        >
          Saavutukset
        </button>
      </div>
    </div>
  );
}

/** The average result as a bar. */
export function AverageBar({
  percent,
  rank = rankForScore(percent, 100),
}: {
  percent: number;
  rank?: string;
}): React.JSX.Element {
  return (
    <div data-stats-all-average className="flex flex-col gap-1 pt-0.5">
      <div className="flex justify-between items-baseline text-[11px]">
        <span style={{ color: 'var(--color-text-primary)' }}>Keskimääräinen tulos</span>
        <span className="font-bold tabular-nums" style={{ color: 'var(--color-value)' }}>
          {percent.toFixed(0)} %
        </span>
      </div>
      <div
        className="w-full rounded-full overflow-hidden border border-solid"
        style={{
          height: '10px',
          boxSizing: 'border-box',
          backgroundColor: 'var(--color-track)',
          borderColor: 'var(--color-outline)',
          boxShadow: 'var(--shadow-track)',
        }}
      >
        <div
          data-testid="average-bar"
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.min(100, percent)}%`,
            background: `var(--shading-bar), ${rankColor(rank)}`,
            boxShadow: 'var(--shadow-bar)',
          }}
        />
      </div>
    </div>
  );
}

export function LongestWord({ word }: { word: string }): React.JSX.Element {
  const inColor = useColorIcons();
  return (
    <div
      className={`flex items-center justify-between text-xs ${inColor ? 'px-2.5 py-2 rounded-lg' : 'pt-1 px-1.5'}`}
      style={
        inColor
          ? { background: 'var(--color-raised)' }
          : { borderTop: 'var(--border-width) solid var(--color-panel-border)' }
      }
    >
      <span
        className={inColor ? 'flex items-center gap-2 text-[11px]' : 'text-[10.5px]'}
        style={{ color: 'var(--color-text-primary)' }}
      >
        {inColor && <FlatIcon name="ruler" size={22} />}
        Pisin sana
      </span>
      <span
        className={`text-right truncate max-w-[200px] ${inColor ? 'text-[13px] font-bold' : 'font-semibold'}`}
        style={{ color: 'var(--color-text-primary)' }}
      >
        {word ? getCanonicalLemma(word) : '—'}
      </span>
    </div>
  );
}

/** How many games ended in each rank. */
export function RankCounts({ counts }: { counts: Record<string, number> }): React.JSX.Element {
  const maxCount = Math.max(1, ...Object.values(counts));
  const ranksLowestFirst = [...RANKS].reverse();
  return (
    <div data-stats-all-ranks className="flex flex-col gap-1 pt-1">
      <div className="text-xs font-bold px-1" style={{ color: 'var(--color-text-primary)' }}>
        Saavutetut tasot
      </div>
      <div className="space-y-0.5">
        {ranksLowestFirst.map((rank) => {
          const count = counts[rank.name] ?? 0;
          const pct = (count / maxCount) * 100;
          return (
            <div key={rank.name} className="flex items-center gap-2 text-[10.5px] px-1 py-0.5">
              <span
                className="w-20 shrink-0 truncate"
                style={{
                  color: count > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
                }}
                title={rank.name}
              >
                {rank.name}
              </span>
              <div
                className="flex-1 min-w-0 rounded-full overflow-hidden border border-solid"
                style={{
                  height: '8px',
                  boxSizing: 'border-box',
                  backgroundColor: 'var(--color-track)',
                  borderColor: 'var(--color-outline)',
                  boxShadow: 'var(--shadow-track)',
                }}
              >
                {count > 0 && (
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      background: `var(--shading-bar), ${rankColor(rank.name)}`,
                      boxShadow: 'var(--shadow-bar)',
                    }}
                  />
                )}
              </div>
              <span
                className="w-4 text-right shrink-0 font-semibold tabular-nums"
                style={{
                  color: count > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
                }}
              >
                {count > 0 && formatFinnishNumber(count)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

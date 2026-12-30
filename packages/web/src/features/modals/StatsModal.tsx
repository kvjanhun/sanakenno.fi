import { useEffect, useState, type ReactNode } from 'react';
import {
  computeAverageCompletion,
  computeLifetimeNoHintStats,
  computeLifetimeStats,
  computeRankDistribution,
  computeStreak,
  emptyStats,
  formatFinnishNumber,
  getCanonicalLemma,
  rankForScore,
  RANKS,
  STATS_STORAGE_KEY,
  type PlayerStats,
} from '@sanakenno/shared';
import { countFoundBonusWords } from '../bonus-words/bonus-storage.js';
import { ShareIcon } from '../gameplay/icons.js';
import { loadFromStorage } from '../gameplay/storage.js';
import { useGameStore } from '../gameplay/useGameStore.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { FlatIcon, IconTile, type FlatIconName } from '../theme/ColorIcon.js';
import { rankColor } from '../theme/rank-colors.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { AchievementsList } from './AchievementsList.js';
import { TrophyIcon } from './achievementIcons.js';
import { ModalShell } from './ModalShell.js';

export interface StatsModalProps {
  show: boolean;
  supporterUnlocked?: boolean;
  onClose: () => void;
}

/**
 * One number with its label. With color icons it is a tile of its own with an icon,
 * otherwise a centred column in a shared panel, where `divider` draws the line towards the next one.
 */
function Stat({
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

/**
 * Player statistics modal rendering lifetime stats, current/best streak,
 * rank distribution, no-hint milestone stats, and share action.
 */
export function StatsModal({
  show,
  supporterUnlocked = false,
  onClose,
}: StatsModalProps): React.JSX.Element {
  const [stats, setStats] = useState<PlayerStats>(emptyStats());
  const [extraWords, setExtraWords] = useState(0);
  const [activeTab, setActiveTab] = useState<'summary' | 'achievements'>('summary');
  const shareCopied = useUiStore((s) => s.shareCopied);
  const syncRevision = useAuthStore((s) => s.syncRevision);

  useEffect(() => {
    if (show) {
      void useAuthStore.getState().flushPendingSync();
    }
  }, [show]);

  useEffect(() => {
    if (!show || syncRevision < 0) return;
    const loaded = loadFromStorage<PlayerStats>(STATS_STORAGE_KEY);
    setStats(loaded ?? emptyStats());
    setExtraWords(countFoundBonusWords('sanakenno'));
  }, [show, syncRevision]);

  const { records } = stats;
  const { current: currentStreak, best: bestStreak } = computeStreak(records);
  const rankDist = computeRankDistribution(records);
  const avgCompletion = computeAverageCompletion(records);
  const lifetime = computeLifetimeStats(records);
  const noHintLifetime = computeLifetimeNoHintStats(records);
  const maxCount = Math.max(1, ...Object.values(rankDist));

  const ranksLowestFirst = [...RANKS].reverse();

  // The numbers share a panel, except with color icons, where each has its own tile
  const inColor = useColorIcons();
  const panel = inColor
    ? { className: 'gap-1.5', style: undefined }
    : {
        className: 'gap-1 py-1.5 px-2 rounded-lg text-center',
        style: {
          background: 'var(--color-panel)',
          border: 'var(--border-width) solid var(--color-panel-border)',
        },
      };

  return (
    <ModalShell
      show={show}
      title="Tilastot"
      titleId="stats-title"
      onClose={onClose}
      bodyKey={activeTab}
      subHeader={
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
              aria-selected={activeTab === 'summary'}
              onClick={() => setActiveTab('summary')}
              className="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer border-none"
              style={{
                background: activeTab === 'summary' ? 'var(--color-raised)' : 'transparent',
                color:
                  activeTab === 'summary'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow:
                  activeTab === 'summary' ? '0 1px 3px var(--color-button-shadow)' : 'none',
              }}
            >
              Yhteenveto
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'achievements'}
              onClick={() => setActiveTab('achievements')}
              className="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer border-none"
              style={{
                background: activeTab === 'achievements' ? 'var(--color-raised)' : 'transparent',
                color:
                  activeTab === 'achievements'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow:
                  activeTab === 'achievements' ? '0 1px 3px var(--color-button-shadow)' : 'none',
              }}
            >
              Saavutukset
            </button>
          </div>
        </div>
      }
    >
      {activeTab === 'achievements' ? (
        <AchievementsList
          stats={stats}
          streak={{ current: currentStreak, best: bestStreak }}
          extraWords={supporterUnlocked ? extraWords : undefined}
        />
      ) : records.length === 0 ? (
        <div className="text-sm py-4 text-center" style={{ color: 'var(--color-text-primary)' }}>
          Ei vielä tilastoja. Pelaa kenno!
        </div>
      ) : (
        <div className="flex flex-col gap-2 pb-0.5">
          {/* 1. KAIKKI PELIT — All-Games Master Card */}
          <div
            className="p-3 rounded-xl flex flex-col gap-2 transition-all"
            style={{
              background: 'var(--color-bg-secondary)',
              border: 'var(--border-width) solid var(--color-outline)',
            }}
            data-stats-section="all-games"
          >
            {/* Header: Trophy icon + KAIKKI PELIT + played games */}
            <div className="flex items-center gap-2">
              {!inColor && <IconTile line={TrophyIcon} flat="rating" />}
              <div>
                <h3
                  className="text-sm font-bold m-0 leading-none"
                  data-stats-heading="all-games"
                  style={{ color: 'var(--color-heading)' }}
                >
                  Kaikki pelit
                </h3>
                <p
                  className="text-[11px] m-0 mt-0.5 leading-none"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {formatFinnishNumber(records.length)}{' '}
                  {records.length === 1 ? 'pelattu peli' : 'pelattua peliä'}
                </p>
              </div>
            </div>

            {/* Compact 3-metric summary */}
            <div
              data-stats-all-summary
              className={`grid grid-cols-3 ${panel.className}`}
              style={panel.style}
            >
              <Stat
                icon="puzzle"
                label={inColor ? 'Pelejä' : 'Pelattuja pelejä'}
                value={formatFinnishNumber(records.length)}
                divider
              />
              <Stat
                icon="planner"
                label="Putki"
                value={formatFinnishNumber(currentStreak)}
                tone="var(--color-game)"
                divider
              />
              <Stat
                icon="positive-dynamic"
                label="Pisin putki"
                value={formatFinnishNumber(bestStreak)}
              />
            </div>

            {/* Average completion track */}
            <div data-stats-all-average className="flex flex-col gap-1 pt-0.5">
              <div className="flex justify-between items-baseline text-[11px]">
                <span style={{ color: 'var(--color-text-primary)' }}>Keskimääräinen tulos</span>
                <span className="font-bold tabular-nums" style={{ color: 'var(--color-value)' }}>
                  {avgCompletion.toFixed(0)} %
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
                    width: `${Math.min(100, avgCompletion)}%`,
                    background: `var(--shading-bar), ${rankColor(rankForScore(avgCompletion, 100))}`,
                    boxShadow: 'var(--shadow-bar)',
                  }}
                />
              </div>
            </div>

            {/* Word and pangram totals */}
            <div
              data-stats-all-totals
              className={`flex flex-col gap-1.5 ${inColor ? '' : 'py-1.5 px-2 rounded-lg'}`}
              style={panel.style}
            >
              <div className={`grid grid-cols-2 ${inColor ? 'gap-1.5' : 'gap-1 text-center'}`}>
                <Stat
                  icon="alphabetical-sorting-az"
                  label="Sanoja löydetty"
                  value={formatFinnishNumber(lifetime.totalWords)}
                  divider
                />
                <Stat
                  icon="flash-on"
                  label="Pangrammeja"
                  value={formatFinnishNumber(lifetime.totalPangrams)}
                />
              </div>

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
                  {lifetime.longestWord ? getCanonicalLemma(lifetime.longestWord) : '—'}
                </span>
              </div>
            </div>

            {/* Saavutetut tasot (ranks) across all games */}
            <div data-stats-all-ranks className="flex flex-col gap-1 pt-1">
              <div
                className="text-xs font-bold px-1"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Saavutetut tasot
              </div>
              <div className="space-y-0.5">
                {ranksLowestFirst.map((rank) => {
                  const count = rankDist[rank.name] || 0;
                  const pct = (count / maxCount) * 100;
                  return (
                    <div
                      key={rank.name}
                      className="flex items-center gap-2 text-[10.5px] px-1 py-0.5"
                    >
                      <span
                        className="w-20 shrink-0 truncate"
                        style={{
                          color:
                            count > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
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
                          color:
                            count > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
                        }}
                      >
                        {count > 0 && formatFinnishNumber(count)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. ILMAN APUJA — Distinct Hintless Card */}
          <div
            data-stats-section="no-hint"
            className="p-3 rounded-xl flex flex-col gap-2 transition-all"
            style={{
              background: 'var(--color-bg-secondary)',
              border: 'var(--border-width) solid var(--color-outline)',
            }}
          >
            <div>
              <h3
                className="text-sm font-bold m-0 leading-none"
                data-stats-heading="no-hint"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Ilman apuja
              </h3>
              <p
                className="text-[10px] m-0 mt-0.5 leading-none"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Ratkaistu ilman vihjeitä
              </p>
            </div>

            <div
              data-stats-no-hint-summary
              className={`grid grid-cols-2 ${panel.className}`}
              style={panel.style}
            >
              <Stat
                icon="rating"
                label="Paras tulos"
                value={<>{noHintLifetime.highestPercentage.toFixed(0)} %</>}
                divider
              />
              <Stat
                icon="diploma-2"
                label="Ällistyttäviä pelejä"
                value={formatFinnishNumber(noHintLifetime.topTierCount)}
                tone="var(--color-link)"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void useGameStore.getState().copyStatus()}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg font-semibold text-xs cursor-pointer border-none transition-opacity hover:opacity-90 mt-0.5"
            style={{
              backgroundColor: 'var(--color-action)',
              color: 'var(--color-on-action)',
            }}
          >
            <ShareIcon size={14} strokeWidth={2.5} />
            <span>{shareCopied ? 'Kopioitu!' : 'Jaa tulos'}</span>
          </button>
        </div>
      )}
    </ModalShell>
  );
}

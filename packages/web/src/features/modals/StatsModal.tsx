import { useEffect, useState } from 'react';
import {
  computeAverageCompletion,
  computeLifetimeNoHintStats,
  computeLifetimeStats,
  computeRankDistribution,
  computeStreak,
  emptyStats,
  evaluateAchievements,
  formatFinnishNumber,
  STATS_STORAGE_KEY,
  type PlayerStats,
} from '@sanakenno/shared';
import { countFoundBonusPuzzles, countFoundBonusWords } from '../bonus-words/bonus-storage.js';
import { ShareIcon } from '../gameplay/icons.js';
import { loadFromStorage } from '../gameplay/storage.js';
import { useGameStore } from '../gameplay/useGameStore.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { IconTile } from '../theme/ColorIcon.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { AchievementsList } from './AchievementsList.js';
import { TrophyIcon } from './achievementIcons.js';
import { ModalShell } from './ModalShell.js';
import { SideBySide } from './SideBySide.js';
import {
  AverageBar,
  LongestWord,
  RankCounts,
  Stat,
  STATS_TABS,
  StatsTabs,
  useStatsPanel,
  type StatsTab,
} from './StatsParts.js';

export interface StatsModalProps {
  show: boolean;
  supporterUnlocked?: boolean;
  onClose: () => void;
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
  const [extraWordPuzzles, setExtraWordPuzzles] = useState(0);
  const [activeTab, setActiveTab] = useState<StatsTab>('summary');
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
    setExtraWordPuzzles(countFoundBonusPuzzles('sanakenno'));
  }, [show, syncRevision]);

  const { records } = stats;
  const { current: currentStreak, best: bestStreak } = computeStreak(records);
  const rankDist = computeRankDistribution(records);
  const avgCompletion = computeAverageCompletion(records);
  const lifetime = computeLifetimeStats(records);
  const noHintLifetime = computeLifetimeNoHintStats(records);

  const inColor = useColorIcons();
  const panel = useStatsPanel();
  const extraCard = supporterUnlocked && (
    <div
      data-stats-section="extra-words"
      className="p-3 rounded-xl flex flex-col gap-2 transition-all"
      style={{
        background: 'var(--color-bg-secondary)',
        border: 'var(--border-width) solid var(--color-outline)',
      }}
    >
      <div>
        <h3
          className="text-sm font-bold m-0 leading-none"
          data-stats-heading="extra-words"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Lisäsanat
        </h3>
        <p
          className="text-[10px] m-0 mt-0.5 leading-none"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Tukijaetu (ei vaikuta pelin pisteisiin)
        </p>
      </div>

      <div
        data-stats-extra-words-summary
        className={`grid grid-cols-2 ${panel.className}`}
        style={panel.style}
      >
        <Stat
          icon="sparkles"
          label="Lisäsanoja löydetty"
          value={formatFinnishNumber(extraWords)}
          divider
        />
        <Stat
          icon="puzzle"
          label="Kennoissa löydetty"
          value={formatFinnishNumber(extraWordPuzzles)}
        />
      </div>
    </div>
  );

  return (
    <ModalShell
      show={show}
      title="Tilastot"
      titleId="stats-title"
      onClose={onClose}
      bodyKey={activeTab}
      subHeader={<StatsTabs tabs={STATS_TABS} active={activeTab} onChange={setActiveTab} />}
    >
      {activeTab === 'achievements' ? (
        <AchievementsList
          achievements={evaluateAchievements(
            stats,
            { current: currentStreak, best: bestStreak },
            supporterUnlocked ? extraWords : undefined,
          )}
        />
      ) : (
        <div className="flex flex-col gap-2 pb-0.5">
          {records.length === 0 ? (
            <div
              className="text-sm py-4 text-center"
              style={{ color: 'var(--color-text-primary)' }}
            >
              Ei vielä tilastoja. Pelaa kenno!
            </div>
          ) : (
            <>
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

                <SideBySide
                  first={
                    <>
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
                      <AverageBar percent={avgCompletion} />

                      {/* Word and pangram totals */}
                      <div
                        data-stats-all-totals
                        className={`flex flex-col gap-1.5 ${inColor ? '' : 'py-1.5 px-2 rounded-lg'}`}
                        style={panel.style}
                      >
                        <div
                          className={`grid grid-cols-2 ${inColor ? 'gap-1.5' : 'gap-1 text-center'}`}
                        >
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

                        <LongestWord word={lifetime.longestWord} />
                      </div>
                    </>
                  }
                  second={<RankCounts counts={rankDist} />}
                />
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
            </>
          )}

          {extraCard}

          {records.length > 0 && (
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
          )}
        </div>
      )}
    </ModalShell>
  );
}

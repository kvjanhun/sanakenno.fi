import { useMemo, useState } from 'react';
import {
  computeQuickStats,
  evaluateQuickAchievements,
  formatClock,
  formatFinnishNumber,
  getHelsinkiDateString,
  quickRankForScore,
} from '@sanakenno/shared';
import { countFoundBonusPuzzles, countFoundBonusWords } from '../bonus-words/bonus-storage.js';
import { AchievementsList } from '../modals/AchievementsList.js';
import { ModalShell } from '../modals/ModalShell.js';
import { SideBySide } from '../modals/SideBySide.js';
import {
  AverageBar,
  LongestWord,
  RankCounts,
  Stat,
  StatsTabs,
  useStatsPanel,
} from '../modals/StatsParts.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { readAllQuickDays } from './quick-storage.js';
import { QuickTodayStats } from './QuickTodayStats.js';

const TABS = [
  { id: 'today', label: 'Tänään' },
  { id: 'all', label: 'Kaikki pelit' },
  { id: 'achievements', label: 'Saavutukset' },
] as const;

/** Pikakenno's statistics of today and of all games, and its achievements. */
export function QuickStatsModal({
  supporterUnlocked,
  onClose,
}: {
  supporterUnlocked: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const syncRevision = useAuthStore((s) => s.syncRevision);
  // A sync can bring tries and extra words from another device
  const { stats, today, extraWords, extraWordPuzzles } = useMemo(() => {
    const days = readAllQuickDays();
    return {
      revision: syncRevision,
      stats: computeQuickStats(days),
      today: days.find((day) => day.date === getHelsinkiDateString()),
      extraWords: countFoundBonusWords('pikakenno'),
      extraWordPuzzles: countFoundBonusPuzzles('pikakenno'),
    };
  }, [syncRevision]);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]['id']>(
    today && today.finished_at !== null ? 'today' : 'all',
  );
  const inColor = useColorIcons();
  const panel = useStatsPanel();
  const extraCard = supporterUnlocked && (
    <div
      data-stats-section="extra-words"
      className="rounded-xl p-3 flex flex-col gap-2"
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
          label="Päivissä löydetty"
          value={formatFinnishNumber(extraWordPuzzles)}
        />
      </div>
    </div>
  );
  return (
    <ModalShell
      show
      title="Pikakennon tilastot"
      titleId="quick-stats-title"
      onClose={onClose}
      bodyKey={activeTab}
      subHeader={<StatsTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />}
    >
      {activeTab === 'today' ? (
        <QuickTodayStats day={today} />
      ) : activeTab === 'achievements' ? (
        <AchievementsList
          achievements={evaluateQuickAchievements(
            stats,
            supporterUnlocked ? extraWords : undefined,
          )}
        />
      ) : (
        <div className="flex flex-col gap-2 pb-0.5">
          {stats.games === 0 ? (
            <p className="m-0 py-4 text-center text-sm">
              Ei vielä tilastoja. Pelaa päivän Pikakenno loppuun!
            </p>
          ) : (
            <div
              className="rounded-xl p-3"
              style={{
                background: 'var(--color-bg-secondary)',
                border: 'var(--border-width) solid var(--color-outline)',
              }}
            >
              <SideBySide
                first={
                  <>
                    <div className={`grid grid-cols-3 ${panel.className}`} style={panel.style}>
                      <Stat
                        icon="puzzle"
                        label="Pelejä"
                        value={formatFinnishNumber(stats.games)}
                        divider
                      />
                      <Stat
                        icon="planner"
                        label="Putki"
                        value={formatFinnishNumber(stats.currentStreak)}
                        tone="var(--color-game)"
                        divider
                      />
                      <Stat
                        icon="positive-dynamic"
                        label="Pisin putki"
                        value={formatFinnishNumber(stats.bestStreak)}
                      />
                    </div>

                    <AverageBar
                      percent={stats.averageResult}
                      rank={quickRankForScore(stats.averageResult, 100)}
                    />

                    <div
                      className={`flex flex-col gap-1.5 ${inColor ? '' : 'rounded-lg px-2 py-1.5'}`}
                      style={panel.style}
                    >
                      <div
                        className={`grid grid-cols-2 ${inColor ? 'gap-1.5' : 'gap-1 text-center'}`}
                      >
                        <Stat
                          icon="clock"
                          label="Pisin peliaika"
                          value={formatClock(Math.round(stats.longestMs / 1000))}
                          divider
                        />
                        <Stat
                          icon="full-comb"
                          label="Täysiä kennoja"
                          value={formatFinnishNumber(stats.fullGames)}
                        />
                        <Stat
                          icon="alphabetical-sorting-az"
                          label="Sanoja löydetty"
                          value={formatFinnishNumber(stats.words)}
                          divider
                        />
                        <Stat
                          icon="flash-on"
                          label="Pangrammeja"
                          value={formatFinnishNumber(stats.pangrams)}
                        />
                        <Stat
                          icon="keyboard"
                          label="Yrityksiä"
                          value={formatFinnishNumber(stats.tries)}
                          divider
                        />
                        <Stat
                          icon="positive-dynamic"
                          label="Yrityksiä päivässä"
                          value={(stats.tries / stats.games).toFixed(1).replace('.', ',')}
                        />
                      </div>
                      <LongestWord word={stats.longestWord} />
                    </div>
                  </>
                }
                second={
                  <>
                    <RankCounts counts={stats.ranks} />
                    <p className="m-0 px-1 text-[11px]">
                      Jokaisesta päivästä lasketaan paras yritys, mutta pisin peliaika on kaikista.
                      Putkeen kuuluvat omana päivänään pelatut pelit.
                    </p>
                  </>
                }
              />
            </div>
          )}
          {extraCard}
        </div>
      )}
    </ModalShell>
  );
}

import { useMemo, useState } from 'react';
import {
  computeQuickStats,
  evaluateQuickAchievements,
  formatClock,
  formatFinnishNumber,
  quickRankForScore,
} from '@sanakenno/shared';
import { countFoundBonusWords } from '../bonus-words/bonus-storage.js';
import { AchievementsList } from '../modals/AchievementsList.js';
import { ModalShell } from '../modals/ModalShell.js';
import {
  AverageBar,
  LongestWord,
  RankCounts,
  Stat,
  StatsTabs,
  useStatsPanel,
  type StatsTab,
} from '../modals/StatsParts.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { readAllQuickDays } from './quick-storage.js';

/** Statistics and achievements from the best runs of Pikakenno. */
export function QuickStatsModal({
  supporterUnlocked,
  onClose,
}: {
  supporterUnlocked: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const syncRevision = useAuthStore((s) => s.syncRevision);
  const [activeTab, setActiveTab] = useState<StatsTab>('summary');
  // A sync can bring tries and extra words from another device
  const { stats, extraWords } = useMemo(
    () => ({
      revision: syncRevision,
      stats: computeQuickStats(readAllQuickDays()),
      extraWords: countFoundBonusWords('pikakenno'),
    }),
    [syncRevision],
  );
  const inColor = useColorIcons();
  const panel = useStatsPanel();
  return (
    <ModalShell
      show
      title="Pikakennon tilastot"
      titleId="quick-stats-title"
      onClose={onClose}
      bodyKey={activeTab}
      subHeader={<StatsTabs active={activeTab} onChange={setActiveTab} />}
    >
      {activeTab === 'achievements' ? (
        <AchievementsList
          achievements={evaluateQuickAchievements(
            stats,
            supporterUnlocked ? extraWords : undefined,
          )}
        />
      ) : stats.games === 0 ? (
        <p className="m-0 py-4 text-center text-sm">
          Ei vielä tilastoja. Pelaa päivän Pikakenno loppuun!
        </p>
      ) : (
        <div
          className="flex flex-col gap-2 rounded-xl p-3"
          style={{
            background: 'var(--color-bg-secondary)',
            border: 'var(--border-width) solid var(--color-outline)',
          }}
        >
          <div className={`grid grid-cols-3 ${panel.className}`} style={panel.style}>
            <Stat icon="puzzle" label="Pelejä" value={formatFinnishNumber(stats.games)} divider />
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
            <div className={`grid grid-cols-2 ${inColor ? 'gap-1.5' : 'gap-1 text-center'}`}>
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

          <RankCounts counts={stats.ranks} />
          <p className="m-0 px-1 text-[11px]">
            Jokaisesta päivästä lasketaan paras yritys. Putkeen kuuluvat omana päivänään pelatut
            pelit.
          </p>
        </div>
      )}
    </ModalShell>
  );
}

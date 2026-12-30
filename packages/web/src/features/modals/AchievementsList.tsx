import {
  evaluateAchievements,
  formatFinnishNumber,
  type PlayerAchievementProgress,
  type PlayerStats,
} from '@sanakenno/shared';
import { CheckIcon } from '../gameplay/icons.js';
import { IconTile } from '../theme/ColorIcon.js';
import { toneStyle } from '../theme/tone.js';
import { useMultiColor } from '../theme/usePaletteStore.js';
import {
  getTierTextToken,
  getTierToken,
  HexagonMedallion,
  TrophyIcon,
} from './achievementIcons.js';

export interface AchievementsListProps {
  stats: PlayerStats;
  streak: { current: number; best: number };
  /** Number of found extra words, given only for players who have them. */
  extraWords?: number;
}

function computeTimelineProgress(item: PlayerAchievementProgress): number {
  if (item.isCompleted || item.unlockedTier >= 5) return 100;
  const tiers = item.tiers;
  const val = item.currentValue;

  if (item.unlockedTier === 0) {
    const t1 = tiers[0]?.target ?? 1;
    const ratio = Math.max(0, Math.min(1, val / t1));
    return ratio * 10;
  }

  const currentLevel = item.unlockedTier;
  const prevTarget = tiers[currentLevel - 1]?.target ?? 0;
  const nextTarget = tiers[currentLevel]?.target ?? prevTarget + 1;
  const range = nextTarget - prevTarget;
  const progressInRange = Math.max(0, Math.min(1, (val - prevTarget) / (range || 1)));

  const basePct = 10 + (currentLevel - 1) * 20;
  return basePct + progressInRange * 20;
}

export function AchievementsList({
  stats,
  streak,
  extraWords,
}: AchievementsListProps): React.JSX.Element {
  const inColor = useMultiColor();
  const achievements = evaluateAchievements(stats, streak, extraWords);
  const totalUnlockedTiers = achievements.reduce((sum, item) => sum + item.unlockedTier, 0);
  const totalPossibleTiers = achievements.reduce((sum, item) => sum + item.tiers.length, 0);
  const completedCount = achievements.filter((item) => item.isCompleted).length;
  const overallPercentage = Math.round((totalUnlockedTiers / totalPossibleTiers) * 100);

  return (
    <div className="flex flex-col gap-2.5 pb-2" data-testid="achievements-list">
      {/* Redesigned Showcase Header Hero Card */}
      <div
        className="p-3 rounded-xl flex flex-col gap-2 transition-all"
        style={{
          background: 'var(--color-panel-header)',
          border: 'var(--border-width) solid var(--color-panel-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconTile line={TrophyIcon} flat="rating" />
            <div>
              <h3
                className="text-sm font-bold m-0 leading-none"
                style={{ color: 'var(--color-heading)' }}
              >
                Saavutukset
              </h3>
              <p
                className="text-[11px] m-0 mt-0.5 leading-none"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {completedCount === achievements.length
                  ? 'Kaikki saavutukset suoritettu!'
                  : `${totalUnlockedTiers} / ${totalPossibleTiers} saavutettu`}
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-bold tabular-nums"
            style={{
              background: 'var(--color-raised)',
              border: 'var(--border-width) solid var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            <span style={{ color: 'var(--color-value)' }}>{overallPercentage} %</span>
          </div>
        </div>

        {/* Master progression track */}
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
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${(totalUnlockedTiers / totalPossibleTiers) * 100}%`,
              background:
                totalUnlockedTiers === totalPossibleTiers
                  ? 'var(--shading-bar), var(--color-tier-master)'
                  : 'var(--shading-bar), var(--color-meter)',
              boxShadow: 'var(--shadow-bar)',
            }}
          />
        </div>
      </div>

      {/* Redesigned Achievement Cards */}
      {achievements.map((item: PlayerAchievementProgress) => {
        const isMaxCompleted = item.isCompleted;
        const isActivated = item.unlockedTier >= 1;
        const currentTierToken = item.currentTier ? getTierToken(item.currentTier.key) : undefined;
        const currentTierText = item.currentTier
          ? getTierTextToken(item.currentTier.key)
          : undefined;
        const timelinePct = computeTimelineProgress(item);

        return (
          <div
            key={item.id}
            data-testid={`achievement-card-${item.id}`}
            data-frame={isMaxCompleted ? 'complete' : currentTierToken ? 'tier' : undefined}
            className="achievement-card flex flex-col p-3 rounded-xl transition-all duration-200"
            style={{ background: 'var(--color-bg-secondary)', ...toneStyle(currentTierToken) }}
          >
            {/* Header: Hexagon Medallion + Titles + Progress Number */}
            <div className="flex items-center gap-3 mb-2.5">
              <HexagonMedallion
                id={item.id}
                tierToken={currentTierToken}
                isActivated={isActivated}
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4
                    className="text-sm font-bold m-0 leading-tight"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {item.title}
                  </h4>
                  {item.currentTier && (
                    <span
                      className="tier-pill text-[10.5px] font-bold px-1.5 py-0.5 rounded-md leading-none"
                      style={{ color: currentTierText }}
                    >
                      {item.currentTier.name}
                    </span>
                  )}
                </div>
                <p
                  className="text-[11px] m-0 mt-0.5 leading-snug line-clamp-2"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {item.description}
                </p>
              </div>

              {/* Numerical progress */}
              <div className="text-right shrink-0 pl-1">
                <div
                  className="text-xs font-sans font-bold tabular-nums leading-tight"
                  style={{
                    color: inColor
                      ? 'var(--color-text-primary)'
                      : isMaxCompleted
                        ? getTierTextToken('master')
                        : isActivated && currentTierText
                          ? currentTierText
                          : 'var(--color-text-primary)',
                  }}
                >
                  {[item.currentValue, item.nextTierTarget]
                    .filter((count) => count !== null)
                    .map(formatFinnishNumber)
                    .join(' / ')}
                </div>
                <div
                  className="text-[10px] leading-tight mt-0.5"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {item.unit}
                </div>
              </div>
            </div>

            {/* Redesigned 5-Tier Journey Stepper Timeline */}
            <div className="relative pt-1 pb-0.5">
              {/* Connected Track Line behind nodes */}
              <div
                className={`absolute left-[10%] right-[10%] top-[12px] ${inColor ? 'h-[3px]' : 'h-[2px]'} rounded-full z-0 overflow-hidden`}
                style={{ background: 'var(--color-track)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, (timelinePct - 10) / 0.8))}%`,
                    background: isMaxCompleted
                      ? 'var(--color-tier-master)'
                      : (currentTierToken ?? 'var(--color-meter)'),
                  }}
                />
              </div>

              {/* 5 Node Markers */}
              <div className="grid grid-cols-5 relative z-10">
                {item.tiers.map((tier) => {
                  const isUnlocked = tier.level <= item.unlockedTier;
                  const tokenColor = getTierToken(tier.key);

                  return (
                    <div
                      key={tier.level}
                      data-tier-level={tier.level}
                      data-tier-unlocked={isUnlocked ? 'true' : 'false'}
                      className="flex flex-col items-center text-center"
                    >
                      {/* Node Pip: ONLY colored when actually unlocked/achieved */}
                      <div
                        className={`w-[18px] h-[18px] rounded-full flex items-center justify-center transition-all duration-200 ${isUnlocked ? 'tier-glow' : ''}`}
                        style={{
                          background: isUnlocked ? tokenColor : 'var(--color-track)',
                          border: isUnlocked
                            ? `var(--border-width-strong) solid ${tokenColor}`
                            : 'var(--border-width) solid var(--color-outline)',
                          ...toneStyle(tokenColor),
                        }}
                      >
                        {isUnlocked ? (
                          <CheckIcon
                            size={9}
                            strokeWidth={3.5}
                            style={{ color: 'var(--color-on-tier)' }}
                          />
                        ) : (
                          <div
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ background: 'var(--color-mark-open)' }}
                          />
                        )}
                      </div>

                      {/* Tier Name: in the tier's color when unlocked, except in "Tason mukaan" */}
                      <span
                        className="text-[9.5px] font-bold mt-1 leading-tight tracking-tight"
                        style={{
                          color: !isUnlocked
                            ? 'var(--color-text-tertiary)'
                            : inColor
                              ? 'var(--color-text-primary)'
                              : getTierTextToken(tier.key),
                        }}
                      >
                        {tier.name}
                      </span>

                      {/* Target Number: clearly visible tabular numbers */}
                      <span
                        className="text-[9px] font-sans font-medium tabular-nums leading-tight mt-0.5"
                        style={{
                          color: isUnlocked
                            ? 'var(--color-text-primary)'
                            : 'var(--color-text-tertiary)',
                        }}
                      >
                        {formatFinnishNumber(tier.target)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

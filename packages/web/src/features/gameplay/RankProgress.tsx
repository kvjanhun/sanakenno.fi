import { useEffect, useRef } from 'react';
import {
  RANKS,
  noHintMilestoneStates,
  rankThresholds,
  type NoHintMilestoneState,
} from '@sanakenno/shared';
import { NoHintMark, type NoHintMarkProps } from '../theme/NoHintMark.js';
import { RankDot } from '../theme/RankDot.js';
import { useMultiColor } from '../theme/usePaletteStore.js';
import { ChevronDownIcon } from './icons.js';
import { RankBarFill } from './RankBarFill.js';

export interface RankProgressProps {
  score: number;
  maxScore: number;
  rank: string;
  showRanks: boolean;
  onToggleRanks: () => void;
  scoreBeforeHints: number;
  hasUnlockedHints: boolean;
}

const INTERMEDIATE_RANKS = [...RANKS].filter((r) => r.pct > 0 && r.pct < 100).reverse();

const NO_HINT_STATE_TEXTS: Record<NoHintMarkProps['state'], string> = {
  reached: 'Saavutettu',
  lost: 'Ei enää saavutettavissa (avut käytössä)',
  open: 'Tavoite ilman apuja',
};

export function RankProgress({
  score,
  maxScore,
  rank,
  showRanks,
  onToggleRanks,
  scoreBeforeHints,
  hasUnlockedHints,
}: RankProgressProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const inColor = useMultiColor();
  const totalProgress = maxScore > 0 ? Math.min(100, Math.max(0, (score / maxScore) * 100)) : 0;
  const thresholds = rankThresholds(rank, maxScore);
  const nextRank = thresholds.find((t) => t.points > score);
  const noHintMilestones = noHintMilestoneStates(scoreBeforeHints, maxScore);
  const currentNoHintMilestone = [...noHintMilestones].reverse().find((item) => item.unlocked);
  const currentNoHintText =
    currentNoHintMilestone?.name === 'Ällistyttävä ilman apuja'
      ? 'uskomatonta!'
      : currentNoHintMilestone?.name === 'Avuitta taitava'
        ? 'taidokasta!'
        : currentNoHintMilestone?.name === 'Omin avuin'
          ? 'hyvä!'
          : '';
  const noHintSuffix = ` ilman apuja${currentNoHintText ? `, ${currentNoHintText}` : ''}`;

  const noHintSummary = `Ilman apuja: ${
    noHintMilestones.filter((item) => item.unlocked).length
  } / ${noHintMilestones.length} saavutusta`;

  const noHintState = ({ unlocked }: NoHintMilestoneState): NoHintMarkProps['state'] =>
    unlocked ? 'reached' : hasUnlockedHints ? 'lost' : 'open';
  const noHintTitle = (milestone: NoHintMilestoneState): string =>
    `${milestone.name} (${milestone.pct}% pisteistä): ${NO_HINT_STATE_TEXTS[noHintState(milestone)]}`;

  useEffect(() => {
    if (!showRanks) return;
    function handlePointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onToggleRanks();
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [showRanks, onToggleRanks]);

  return (
    <div ref={containerRef} className="w-full" style={{ position: 'relative' }}>
      <div className="@container flex items-center justify-between mb-1.5">
        <span
          className="whitespace-nowrap text-[26px] font-bold leading-none"
          data-testid="score-display"
          style={{
            color: 'var(--color-text-primary)',
            fontFamily: 'var(--font-game)',
          }}
        >
          {score}{' '}
          {/* Beside a long rank name on a small phone on its side, only the short form fits */}
          <span className="@max-[280px]:sr-only">{score === 1 ? 'piste' : 'pistettä'}</span>
          <span aria-hidden="true" className="hidden after:content-['p.'] @max-[280px]:inline" />
        </span>
        <button
          key={rank}
          type="button"
          onClick={onToggleRanks}
          data-testid="rank-button"
          className={`flex items-center gap-1 ${inColor ? 'pl-3' : 'pl-4.5'} pr-3 py-1 text-sm rounded-full cursor-pointer border-none rank-pulse`}
          style={{
            backgroundColor: 'var(--color-rank-button)',
            color: 'var(--color-on-rank-button)',
            boxShadow: 'inset 0 0 0 var(--border-width) var(--color-rank-button-border)',
            fontWeight: 600,
            flexShrink: 0,
          }}
          aria-expanded={showRanks}
        >
          <RankDot rank={rank} testId="rank-button-dot" className="rank-button-dot mr-1" />
          <span>{rank}</span>
          <span
            aria-hidden="true"
            className="inline-flex h-3.5 w-3.5 items-center justify-center transition-transform duration-150"
            style={{
              transform: showRanks ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          >
            <ChevronDownIcon size={14} strokeWidth={2.5} />
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2.5 h-5">
        <div
          className="relative flex-1 rounded-full overflow-hidden transition-[width] duration-200 border border-solid"
          style={{
            height: '15px',
            boxSizing: 'border-box',
            backgroundColor: 'var(--color-rank-track)',
            borderColor: 'var(--color-outline)',
            boxShadow: 'var(--shadow-rank-track)',
          }}
          role="progressbar"
          aria-label="Pistetilanne"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={maxScore}
        >
          <RankBarFill rank={rank} progress={totalProgress} />

          {INTERMEDIATE_RANKS.map((r) => {
            const isFilled = totalProgress > r.pct;
            return (
              <div
                key={r.name}
                data-testid={`rank-notch-${r.pct}`}
                data-rank={r.name}
                data-filled={isFilled ? 'true' : 'false'}
                title={`${r.name} (${r.pct}%)`}
                className="absolute top-0 bottom-0 pointer-events-none z-10"
                style={{
                  left: `${r.pct}%`,
                  width: '1px',
                  transformOrigin: 'left center',
                  transform: 'scaleX(var(--rank-notch-scale))',
                  backgroundColor: isFilled
                    ? 'var(--color-rank-notch-filled)'
                    : 'var(--color-rank-notch)',
                }}
              />
            );
          })}
        </div>

        {!showRanks && (
          <div
            className="flex items-center gap-1.5 shrink-0"
            title="Saavutukset ilman apuja (25%, 50%, 70%)"
            role="img"
            aria-label={noHintSummary}
          >
            {noHintMilestones.map((milestone) => {
              const state = noHintState(milestone);
              return (
                <span
                  key={milestone.name}
                  data-testid={`milestone-pip-${milestone.pct}`}
                  data-state={state}
                  title={noHintTitle(milestone)}
                  className="flex items-center justify-center transition-colors duration-200"
                  style={{
                    color:
                      state === 'reached'
                        ? 'var(--color-milestone)'
                        : state === 'lost'
                          ? 'color-mix(in srgb, var(--color-text-tertiary) 45%, transparent)'
                          : 'var(--color-text-tertiary)',
                  }}
                >
                  <NoHintMark pct={milestone.pct} state={state} size={22} />
                </span>
              );
            })}
          </div>
        )}
      </div>

      {showRanks && (
        <div
          data-testid="rank-thresholds-panel"
          className="rank-panel"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 20,
            background: 'var(--color-bg-primary)',
            marginTop: '0.35rem',
            overflow: 'hidden',
          }}
        >
          <div
            data-testid="rank-panel-no-hints"
            style={{
              borderBottom: 'var(--border-width) solid var(--color-outline)',
              padding: '0.65rem 0.85rem',
              background: 'var(--color-bg-secondary)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="min-w-0 text-sm leading-tight"
                data-no-hint-current
                style={{ color: 'var(--color-text-primary)' }}
              >
                <strong className="font-bold" data-no-hint-points>
                  {scoreBeforeHints} p.
                </strong>
                {noHintSuffix}
              </span>
              <div
                className="flex shrink-0 items-center gap-1.5"
                role="img"
                aria-label={noHintSummary}
              >
                {noHintMilestones.map((milestone, index) => {
                  const state = noHintState(milestone);
                  return (
                    <span
                      key={milestone.name}
                      data-testid={`milestone-pip-${milestone.pct}`}
                      data-state={state}
                      data-no-hint-indicator={index + 1}
                      data-no-hint-state={state === 'reached' ? 'unlocked' : 'locked'}
                      title={noHintTitle(milestone)}
                      className="flex items-center justify-center transition-colors duration-200"
                      style={{
                        color:
                          state === 'reached'
                            ? 'var(--color-milestone)'
                            : state === 'lost'
                              ? 'color-mix(in srgb, var(--color-text-tertiary) 40%, var(--color-bg-secondary))'
                              : 'var(--color-text-tertiary)',
                      }}
                    >
                      <NoHintMark pct={milestone.pct} state={state} size={28} />
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
          <ul
            className={`list-none p-0 m-0 text-sm ${inColor ? '' : 'space-y-1'}`}
            style={{ padding: '0.5rem 0.75rem' }}
          >
            {thresholds.map((t) => (
              <li
                key={t.name}
                className={`flex justify-between ${inColor ? '-mx-2 rounded-md px-2 py-0.5' : ''}`}
                style={{
                  backgroundColor: inColor && t.isCurrent ? 'var(--color-chip)' : undefined,
                  color: t.isCurrent ? 'var(--color-rank-current)' : 'var(--color-text-primary)',
                  fontWeight: t.isCurrent ? 700 : 400,
                }}
              >
                <span className="flex items-center gap-2">
                  <RankDot rank={t.name} testId="rank-dot" />
                  {t.name}
                </span>
                <span className="tabular-nums">
                  {t === nextRank && (
                    <span
                      data-testid="points-to-next-rank"
                      className="mr-2.5 text-xs"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      vielä {t.points - score} p.
                    </span>
                  )}
                  {t.points}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

import {
  countQuickPangrams,
  formatClock,
  formatFinnishNumber,
  quickRankForScore,
  type QuickDay,
} from '@sanakenno/shared';
import { SideBySide } from '../modals/SideBySide.js';
import { AverageBar, LongestWord, Stat, useStatsPanel } from '../modals/StatsParts.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';

const clock = (ms: number) => formatClock(Math.round(ms / 1000));

function Heading({ children }: { children: string }): React.JSX.Element {
  return (
    <h3 className="m-0 px-1 text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
      {children}
    </h3>
  );
}

/** Today's best run, and the most that any of today's runs has had. */
export function QuickTodayStats({ day }: { day: QuickDay | undefined }): React.JSX.Element {
  const inColor = useColorIcons();
  const panel = useStatsPanel();
  if (!day || day.finished_at === null) {
    return (
      <p className="m-0 py-4 text-center text-sm">
        Ei vielä tuloksia tältä päivältä. Pelaa päivän Pikakenno loppuun!
      </p>
    );
  }
  const percent = day.max_score > 0 ? (day.score / day.max_score) * 100 : 0;
  const rank = quickRankForScore(day.score, day.max_score);
  const longestWord = day.found.reduce((best, w) => (w.length > best.length ? w : best), '');
  return (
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
            <Heading>Paras yritys</Heading>
            <div className={`grid grid-cols-3 ${panel.className}`} style={panel.style}>
              <Stat icon="rating" label="Pisteitä" value={formatFinnishNumber(day.score)} divider />
              <Stat
                icon="alphabetical-sorting-az"
                label="Sanoja"
                value={formatFinnishNumber(day.found.length)}
                divider
              />
              <Stat icon="clock" label="Peliaika" value={clock(day.elapsed_ms)} />
            </div>
            <AverageBar label={`Taso: ${rank}`} percent={percent} rank={rank} />
            <div
              className={inColor ? '' : 'rounded-lg px-2 py-1.5'}
              style={inColor ? undefined : panel.style}
            >
              <div
                className={`grid grid-cols-2 ${inColor ? 'mb-1.5 gap-1.5' : 'gap-1 text-center'}`}
              >
                <Stat
                  icon="flash-on"
                  label="Pangrammeja"
                  value={formatFinnishNumber(countQuickPangrams(day.found))}
                  divider
                />
                <Stat icon="keyboard" label="Yrityksiä" value={formatFinnishNumber(day.tries)} />
              </div>
              {day.revealed_at !== null && <LongestWord word={longestWord} />}
            </div>
          </>
        }
        second={
          <>
            <Heading>Päivän ennätykset</Heading>
            <div
              className={`grid grid-cols-[1fr_1.35fr_1fr] ${panel.className}`}
              style={panel.style}
            >
              <Stat
                icon="alphabetical-sorting-az"
                label="Sanoja"
                value={formatFinnishNumber(day.most_words)}
                divider
              />
              <Stat
                icon="flash-on"
                label="Pangrammeja"
                value={formatFinnishNumber(day.most_pangrams)}
                divider
              />
              <Stat icon="clock" label="Peliaika" value={clock(day.longest_ms)} />
            </div>
            <p className="m-0 px-1 text-[11px]">
              Ennätykset ovat kaikista päivän yrityksistä, eivät vain parhaasta.
            </p>
          </>
        }
      />
    </div>
  );
}

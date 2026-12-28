import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RANKS,
  type ArchiveEntry,
  type PlayerStats,
  type StatsRecord,
} from '../../packages/shared/src/index.js';
import { ArchiveCalendar } from '../../packages/web/src/features/modals/ArchiveCalendar.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

const day = (n: number) => `2026-04-${String(n).padStart(2, '0')}`;

const entry = (n: number): ArchiveEntry => ({
  date: day(n),
  puzzle_number: n,
  display_number: n,
  letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
  center: 'a',
  is_today: false,
  max_score: 100,
  word_count: 20,
});

const record = (n: number, rank: string, score: number): StatsRecord => ({
  puzzle_number: n,
  date: day(n),
  best_rank: rank,
  best_score: score,
  max_score: 100,
  words_found: 10,
  hints_used: 0,
  elapsed_ms: 1000,
});

describe('ArchiveCalendar rank colors (Spec 95)', () => {
  const initialThemeId = usePaletteStore.getState().themeId;
  beforeEach(() => window.localStorage.clear());
  afterEach(() => act(() => usePaletteStore.getState().setLocal(initialThemeId)));

  it('marks each played day in the color of its rank and names the rank for screen readers', () => {
    const lowestFirst = [...RANKS].reverse();
    const playerStats: PlayerStats = {
      version: 1,
      records: lowestFirst.map(({ name, pct }, i) => record(i + 1, name, pct)),
    };
    const unplayed = lowestFirst.length + 1;
    act(() => usePaletteStore.getState().setLocal('moni'));
    render(
      <ArchiveCalendar
        entries={Array.from({ length: unplayed }, (_, i) => entry(i + 1))}
        selectedEntry={null}
        currentPuzzleNumber={null}
        onSelectEntry={vi.fn()}
        yearMonth={{ year: 2026, monthIndex: 3 }}
        onYearMonthChange={vi.fn()}
        availableYearMonths={['2026-04']}
        playerStats={playerStats}
      />,
    );
    const mark = (n: number) =>
      screen.getByTestId(`archive-entry-${n}`).querySelector<HTMLElement>('span[title]');

    lowestFirst.forEach(({ name, pct }, i) => {
      expect(mark(i + 1)?.style.backgroundColor).toBe(`var(--color-rank-${pct})`);
      expect(screen.getByTestId(`archive-entry-${i + 1}`)).toHaveAccessibleName(
        new RegExp(`Kenno #${i + 1}, ${name}, 10/20 sanaa$`),
      );
    });
    expect(mark(unplayed)).toBeNull();
    expect(screen.getByTestId(`archive-entry-${unplayed}`)).toHaveAccessibleName(/ei pelattu$/);

    act(() => usePaletteStore.getState().setLocal('meri'));
    expect(mark(1)?.style.backgroundColor).toBe('var(--color-text-tertiary)');
    expect(mark(lowestFirst.length)?.style.backgroundColor).toBe('var(--color-game)');
  });
});

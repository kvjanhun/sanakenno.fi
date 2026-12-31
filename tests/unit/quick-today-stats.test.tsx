import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { QuickTodayStats } from '../../packages/web/src/features/quick-game/QuickTodayStats.js';

describe('Today in the statistics of Pikakenno (Spec 122)', () => {
  afterEach(cleanup);

  it('has the best run first and the records of any run after it', () => {
    render(
      <QuickTodayStats
        day={{
          date: '2027-01-10',
          number: 12,
          found: ['kalalasi', 'aika'],
          score: 14,
          max_score: 16,
          word_count: 4,
          elapsed_ms: 80_000,
          played_on: '2027-01-10',
          finished_at: 1,
          tries: 3,
          revealed_at: null,
          most_words: 3,
          most_pangrams: 2,
          longest_ms: 95_000,
        }}
      />,
    );
    const texts = (label: string) =>
      screen.getAllByText(label).map((element) => element.parentElement!.textContent);
    expect(texts('Pisteitä')).toEqual(['Pisteitä14']);
    expect(texts('Sanoja')).toEqual(['Sanoja2', 'Sanoja3']);
    expect(texts('Pangrammeja')).toEqual(['Pangrammeja1', 'Pangrammeja2']);
    expect(texts('Peliaika')).toEqual(['Peliaika1:20', 'Peliaika1:35']);
    expect(texts('Yrityksiä')).toEqual(['Yrityksiä3']);
    expect(screen.getByText('88 %')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('kalalasi');
  });
});

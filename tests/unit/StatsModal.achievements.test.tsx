import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  evaluateAchievements,
  STATS_STORAGE_KEY,
  type PlayerStats,
  type StatsRecord,
} from '@sanakenno/shared';
import { saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import { AchievementsList } from '../../packages/web/src/features/modals/AchievementsList.js';
import { StatsModal } from '../../packages/web/src/features/modals/StatsModal.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

function createMockRecord(overrides: Partial<StatsRecord> = {}): StatsRecord {
  return {
    puzzle_number: 1,
    date: '2026-11-05',
    best_rank: 'Onnistuja',
    best_score: 50,
    max_score: 100,
    words_found: 10,
    hints_used: 0,
    elapsed_ms: 60000,
    is_daily: true,
    played_at_date: '2026-11-05',
    ...overrides,
  };
}

describe('StatsModal Achievements & Streak UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders tab buttons Yhteenveto and Saavutukset', () => {
    render(<StatsModal show={true} onClose={() => {}} />);

    expect(screen.getByRole('tab', { name: 'Yhteenveto' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Saavutukset' })).toBeInTheDocument();
  });

  it('switches view on clicking Saavutukset and lists all 6 achievement cards', () => {
    render(<StatsModal show={true} onClose={() => {}} />);

    const achievementsTab = screen.getByRole('tab', { name: 'Saavutukset' });
    fireEvent.click(achievementsTab);

    expect(screen.getByTestId('achievements-list')).toBeInTheDocument();

    const expectedTitles = [
      'Päivittäinen tapa',
      'Sanasampo',
      'Taitava #7',
      'Sanahirviö',
      'Täyteen, kiitos!',
      'Omin siivin',
    ];

    for (const title of expectedTitles) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it('opens a switched tab scrolled to the top and keeps focus on the tab', () => {
    render(<StatsModal show={true} onClose={() => {}} />);
    const body = () => document.querySelector<HTMLElement>('[data-modal-body]')!;

    for (const name of ['Saavutukset', 'Yhteenveto']) {
      body().scrollTop = 120;
      const tab = screen.getByRole('tab', { name });
      tab.focus();
      fireEvent.click(tab);

      expect(body().scrollTop).toBe(0);
      expect(tab).toHaveFocus();
    }
  });

  it('displays progress bars, tier badge indicators, and completion states', () => {
    // Seed stats with completed streak (365 days)
    const stats: PlayerStats = {
      version: 1,
      records: [
        createMockRecord({
          puzzle_number: 1,
          words_found: 500, // Hopea
          is_daily: true,
        }),
      ],
    };
    saveToStorage(STATS_STORAGE_KEY, stats);

    render(<StatsModal show={true} onClose={() => {}} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Saavutukset' }));

    // Card for total_words
    const wordsCard = screen.getByTestId('achievement-card-total_words');
    expect(wordsCard).toBeInTheDocument();
    // Hopea tier badge should be unlocked
    const hopeaBadge = wordsCard.querySelector('[data-tier-level="2"]');
    expect(hopeaBadge).toHaveAttribute('data-tier-unlocked', 'true');
    const kultaBadge = wordsCard.querySelector('[data-tier-level="3"]');
    expect(kultaBadge).toHaveAttribute('data-tier-unlocked', 'false');

    // All tier labels should be present in badges
    expect(screen.getAllByText('Pronssi').length).toBeGreaterThanOrEqual(6);
    expect(screen.getAllByText('Hopea').length).toBeGreaterThanOrEqual(6);
    expect(screen.getAllByText('Kulta').length).toBeGreaterThanOrEqual(6);
    expect(screen.getAllByText('Timantti').length).toBeGreaterThanOrEqual(6);
    expect(screen.getAllByText('Mestari').length).toBeGreaterThanOrEqual(6);
  });

  it('shows only the count of an achievement with every tier, and frames its card', () => {
    render(
      <AchievementsList
        achievements={evaluateAchievements({ version: 1, records: [] }, { current: 0, best: 1200 })}
      />,
    );
    const complete = screen.getByTestId('achievement-card-streak');
    expect(complete).toHaveAttribute('data-frame', 'complete');
    expect(within(complete).getByText('1 200')).toBeInTheDocument();

    const untouched = screen.getByTestId('achievement-card-total_words');
    expect(untouched).not.toHaveAttribute('data-frame');
    expect(within(untouched).getByText('0 / 100')).toBeInTheDocument();
  });

  it('colors the overall bar as a master tier once every tier is unlocked', () => {
    const overallBar = () =>
      (
        screen
          .getByTestId('achievements-list')
          .querySelector('[style*="width"].h-full')! as HTMLElement
      ).style.background;
    const { rerender } = render(
      <AchievementsList
        achievements={evaluateAchievements({ version: 1, records: [] }, { current: 0, best: 1200 })}
      />,
    );
    expect(overallBar()).toContain('var(--color-meter)');

    const perfect = createMockRecord({
      best_rank: 'Täysi kenno',
      best_score: 100,
      words_found: 1000,
      pangrams_found: 100,
      long_words_count: 100,
    });
    rerender(
      <AchievementsList
        achievements={evaluateAchievements(
          { version: 1, records: Array(1000).fill(perfect) },
          { current: 0, best: 1200 },
        )}
      />,
    );
    expect(screen.getByText('Kaikki saavutukset suoritettu!')).toBeInTheDocument();
    expect(overallBar()).toContain('var(--color-tier-master)');
  });

  it('displays correct streak values in Yhteenveto derived from streak logic without archive inflation', () => {
    vi.useFakeTimers({ now: new Date('2026-11-05T12:00:00Z') });

    // 2 daily puzzles on consecutive days + 5 archive puzzles
    const records = [
      createMockRecord({ puzzle_number: 10, date: '2026-11-04', is_daily: true }),
      createMockRecord({ puzzle_number: 11, date: '2026-11-05', is_daily: true }),
      // Archive puzzles that should not inflate streak
      createMockRecord({ puzzle_number: 1, date: '2026-10-01', is_daily: false }),
      createMockRecord({ puzzle_number: 2, date: '2026-10-02', is_daily: false }),
      createMockRecord({ puzzle_number: 3, date: '2026-10-03', is_daily: false }),
    ];
    saveToStorage(STATS_STORAGE_KEY, { version: 1, records });

    render(<StatsModal show={true} onClose={() => {}} />);

    // In summary tab
    const summarySection = document.querySelector('[data-stats-all-summary]');
    expect(summarySection).not.toBeNull();
    // Putki should reflect 2, not 5
    expect(screen.getByText('Putki').nextElementSibling?.textContent).toBe('2');
    expect(screen.getByText('Pisin putki').nextElementSibling?.textContent).toBe('2');
  });

  it('evaluates Sanahirviö achievement directly from persisted long_words_count', () => {
    const statsWithLongWords: PlayerStats = {
      version: 1,
      records: [
        createMockRecord({
          puzzle_number: 42,
          words_found: 4,
          longest_word: 'päivittäinen',
          long_words_count: 3,
        }),
      ],
    };
    saveToStorage(STATS_STORAGE_KEY, statsWithLongWords);

    render(<StatsModal show={true} onClose={() => {}} />);

    // Switch to Saavutukset tab
    fireEvent.click(screen.getByRole('tab', { name: 'Saavutukset' }));

    const sanahirvioCard = screen.getByTestId('achievement-card-long_word');
    expect(sanahirvioCard).toBeInTheDocument();
    // 3 long words found out of next tier target 5
    expect(sanahirvioCard).toHaveTextContent('3 / 5');
  });

  it('displays canonical hyphenated lemma for Pisin sana in summary tab', () => {
    saveToStorage(STATS_STORAGE_KEY, {
      version: 1,
      records: [
        createMockRecord({
          puzzle_number: 55,
          longest_word: 'aamuuninen',
        }),
      ],
    });

    render(<StatsModal show={true} onClose={() => {}} />);
    expect(screen.getByText('aamu-uninen')).toBeInTheDocument();
  });

  describe('in "Pelin mukaan" (Spec 95)', () => {
    const initialThemeId = usePaletteStore.getState().themeId;
    afterEach(() =>
      act(() => {
        usePaletteStore.getState().setLocal(initialThemeId);
        useDisplaySettingsStore.setState({ colorIcons: true });
      }),
    );

    it.each([
      [100, 'var(--color-rank-100)'],
      [70, 'var(--color-rank-70)'],
      [69, 'var(--color-rank-55)'],
      [2, 'var(--color-rank-2)'],
      [1, 'var(--color-rank-0)'],
    ])('gives an average of %i %% the color of the rank it reaches', (average, color) => {
      act(() => usePaletteStore.getState().setLocal('moni'));
      saveToStorage(STATS_STORAGE_KEY, {
        version: 1,
        records: [
          createMockRecord({ puzzle_number: 1, best_score: average * 2, max_score: 200 }),
          createMockRecord({ puzzle_number: 2, best_score: average, max_score: 100 }),
        ],
      });
      render(<StatsModal show={true} onClose={() => {}} />);

      expect(document.querySelector('[data-stats-all-average]')).toHaveTextContent(`${average} %`);
      expect(screen.getByTestId('average-bar').style.background).toContain(color);
    });

    it('shows each number in a tile with its own icon, and a shorter label for games', () => {
      act(() => usePaletteStore.getState().setLocal('moni'));
      saveToStorage(STATS_STORAGE_KEY, {
        version: 1,
        records: [createMockRecord({ words_found: 1234, pangrams_found: 5 })],
      });
      render(<StatsModal show={true} onClose={() => {}} />);
      const tile = (label: string) => {
        const text = screen.getByText(label);
        return [text.nextElementSibling?.textContent, text.previousElementSibling];
      };

      for (const [label, value, icon] of [
        ['Pelejä', '1', 'puzzle'],
        ['Sanoja löydetty', '1\u00a0234', 'alphabetical-sorting-az'],
        ['Pangrammeja', '5', 'flash-on'],
        ['Paras tulos', '50 %', 'rating'],
        ['Ällistyttäviä pelejä', '0', 'diploma-2'],
      ] as const) {
        expect(tile(label)[0]).toBe(value);
        expect(tile(label)[1]).toHaveAttribute('data-flat', icon);
      }

      const rankBar = screen.getByTitle('Onnistuja').nextElementSibling!.firstElementChild;
      expect((rankBar as HTMLElement).style.background).toContain('var(--color-rank-20)');

      act(() => useDisplaySettingsStore.setState({ colorIcons: false }));
      expect(screen.getByText('Pelattuja pelejä').nextElementSibling?.textContent).toBe('1');
      expect(document.querySelector('[data-stats-all-summary] img')).toBeNull();
    });

    it('shows a separate Lisäsanat summary card and sparkles icons only for supporters', () => {
      act(() => {
        usePaletteStore.getState().setLocal('moni');
        useDisplaySettingsStore.setState({ colorIcons: true });
      });
      const { rerender } = render(
        <StatsModal show={true} supporterUnlocked={false} onClose={() => {}} />,
      );
      expect(document.querySelector('[data-stats-section="extra-words"]')).toBeNull();

      rerender(<StatsModal show={true} supporterUnlocked={true} onClose={() => {}} />);
      const extraCard = document.querySelector('[data-stats-section="extra-words"]');
      expect(extraCard).not.toBeNull();
      const extraIcons = [...extraCard!.querySelectorAll('img')].map((img) => img.dataset.flat);
      expect(extraIcons).toEqual(['sparkles', 'puzzle']);

      fireEvent.click(screen.getByRole('tab', { name: 'Saavutukset' }));
      const extraAch = screen.getByTestId('achievement-card-extra_words');
      expect(extraAch.querySelector('img')).toHaveAttribute('data-flat', 'sparkles');
    });
  });
});

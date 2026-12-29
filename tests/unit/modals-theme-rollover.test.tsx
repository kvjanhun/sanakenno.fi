import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_THEME_ID,
  STATS_STORAGE_KEY,
  type PlayerStats,
  type PuzzleResponse,
} from '../../packages/shared/src/index.js';
import { getRawStorage, saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import {
  msUntilMidnight,
  useMidnightRollover,
} from '../../packages/web/src/features/gameplay/useMidnightRollover.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { NextPuzzleCountdown } from '../../packages/web/src/features/modals/NextPuzzleCountdown.js';
import { RulesModal } from '../../packages/web/src/features/modals/RulesModal.js';
import { SettingsModal } from '../../packages/web/src/features/modals/SettingsModal.js';
import { StatsModal } from '../../packages/web/src/features/modals/StatsModal.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { PREFERENCES_UPDATED_AT_KEY } from '../../packages/web/src/features/theme/preference-sync.js';
import { ThemeSelector } from '../../packages/web/src/features/theme/ThemeSelector.js';
import { ThemeToggle } from '../../packages/web/src/features/theme/ThemeToggle.js';
import {
  OWN_COLOR_STORAGE_KEY,
  useDisplaySettingsStore,
} from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import {
  PALETTE_STORAGE_KEY,
  THEME_ID_STORAGE_KEY,
  usePaletteStore,
} from '../../packages/web/src/features/theme/usePaletteStore.js';
import {
  THEME_PREFERENCE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  useThemePreferenceStore,
} from '../../packages/web/src/features/theme/useThemePreferenceStore.js';

function RolloverHarness({ onRollover }: { onRollover: () => void }) {
  useMidnightRollover({ onRollover, intervalMs: 5_000 });
  return <div data-testid="rollover-harness" />;
}

describe('Theme & Palette Stores, Midnight Rollover, and Settings/Stats/Rules Modals', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useUiStore.getState().resetUi();
    usePaletteStore.getState().setLocal(DEFAULT_THEME_ID);
    useThemePreferenceStore.getState().setLocal('system');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('updates data-palette and data-theme DOM attributes and persists to localStorage keys', () => {
    expect(document.documentElement.getAttribute('data-palette')).toBe('moni');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();

    act(() => {
      usePaletteStore.getState().setThemeId('meri');
    });
    expect(document.documentElement.getAttribute('data-palette')).toBe('meri');
    expect(JSON.parse(getRawStorage(THEME_ID_STORAGE_KEY) ?? '""')).toBe('meri');
    expect(getRawStorage(PALETTE_STORAGE_KEY)).toBeNull();

    act(() => {
      useThemePreferenceStore.getState().setPreference('dark');
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(JSON.parse(getRawStorage(THEME_PREFERENCE_STORAGE_KEY) ?? '""')).toBe('dark');
    expect(getRawStorage(THEME_STORAGE_KEY)).toBeNull();

    act(() => {
      useThemePreferenceStore.getState().setPreference('light');
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    act(() => {
      useThemePreferenceStore.getState().setPreference('system');
    });
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('switches palettes and themes via ThemeSelector, ThemeToggle, and SettingsModal', () => {
    render(
      <div>
        <ThemeSelector />
        <ThemeToggle />
        <SettingsModal show={true} onClose={() => {}} />
      </div>,
    );

    // Palette names are accessible via aria-label on radio/menuitemradio, not rendered visually
    expect(screen.queryByText('Oranssi')).not.toBeInTheDocument();
    expect(screen.queryByText('Vihreä')).not.toBeInTheDocument();

    // Open ThemeSelector menu and select Vihreä
    fireEvent.click(screen.getByRole('button', { name: 'Valitse väriteema' }));
    expect(screen.queryByText('Vihreä')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Oma väri' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Vihreä' }));
    expect(usePaletteStore.getState().themeId).toBe('metsa');
    expect(document.documentElement.getAttribute('data-palette')).toBe('metsa');

    // Toggle theme via ThemeToggle
    fireEvent.click(screen.getByRole('button', { name: 'Vaihda tummaan teemaan' }));
    expect(useThemePreferenceStore.getState().preference).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    // Switch palette and theme via SettingsModal radio controls
    fireEvent.click(screen.getByRole('radio', { name: 'Oma väri' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Sininen' }));
    expect(usePaletteStore.getState().themeId).toBe('yo');
    expect(document.documentElement.getAttribute('data-palette')).toBe('yo');

    fireEvent.click(screen.getByRole('radio', { name: 'Vaalea' }));
    expect(useThemePreferenceStore.getState().preference).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    expect(screen.queryByRole('radio', { name: 'Laite' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Automaattinen' }));
    expect(useThemePreferenceStore.getState().preference).toBe('system');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('shows the swatches only under "Oma väri" and brings back the last own color (Spec 98)', () => {
    window.localStorage.clear();
    act(() => useDisplaySettingsStore.getState().hydrate());
    render(<SettingsModal show={true} onClose={() => {}} />);
    const mode = within(screen.getByRole('radiogroup', { name: 'Väri' }));
    const swatches = () => screen.queryByRole('radiogroup', { name: 'Oma väri' });
    const palette = () => document.documentElement.getAttribute('data-palette');
    const byRank = mode.getByRole('radio', { name: 'Tason mukaan' });
    const own = mode.getByRole('radio', { name: 'Oma väri' });
    expect(byRank).toBeChecked();
    expect(swatches()).toBeNull();

    fireEvent.click(own);
    expect(own).toBeChecked();
    expect(palette()).toBe('yo');
    expect(within(swatches()!).getAllByRole('radio')).toHaveLength(8);

    fireEvent.click(within(swatches()!).getByRole('radio', { name: 'Turkoosi' }));
    expect(palette()).toBe('meri');
    fireEvent.click(own); // already chosen, so it keeps the color
    expect(palette()).toBe('meri');

    fireEvent.click(byRank);
    expect(swatches()).toBeNull();
    expect(JSON.parse(getRawStorage(THEME_ID_STORAGE_KEY) ?? '""')).toBe('moni');

    act(() => useDisplaySettingsStore.getState().hydrate()); // as after a reload
    fireEvent.click(own);
    expect(palette()).toBe('meri');
  });

  it('keeps "Hiili" for a player who has it, and offers it to nobody else (Spec 103)', () => {
    act(() => usePaletteStore.getState().setLocal('mono', true));
    render(<SettingsModal show={true} onClose={() => {}} />);
    const swatches = within(screen.getByRole('radiogroup', { name: 'Oma väri' }));
    expect(swatches.getByRole('radio', { name: 'Hiili' })).toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Tason mukaan' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Oma väri' }));
    expect(document.documentElement.getAttribute('data-palette')).toBe('mono');

    fireEvent.click(screen.getByRole('radio', { name: 'Violetti' }));
    expect(document.documentElement.getAttribute('data-palette')).toBe('kanerva');
    expect(screen.queryByRole('radio', { name: 'Hiili' })).toBeNull();
  });

  it('brings back a color that was picked before the app saved it separately (Spec 98)', () => {
    act(() => usePaletteStore.getState().setLocal('meri'));
    window.localStorage.removeItem(OWN_COLOR_STORAGE_KEY);
    render(<SettingsModal show={true} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Tason mukaan' }));
    act(() => useDisplaySettingsStore.getState().hydrate()); // as after a reload
    fireEvent.click(screen.getByRole('radio', { name: 'Oma väri' }));
    expect(usePaletteStore.getState().themeId).toBe('meri');
  });

  it('keeps the rank bar switch and leaves the time of the other preferences alone (Spec 102)', () => {
    const hasRankColors = () => document.documentElement.hasAttribute('data-rank-colors');
    render(<SettingsModal show={true} onClose={() => {}} />);
    const name = /^Etenemispalkki tason värissä/;
    expect(screen.queryByRole('switch', { name })).toBeNull();
    expect(hasRankColors()).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: 'Oma väri' }));
    const rankBar = screen.getByRole('switch', { name });
    expect(rankBar).not.toBeChecked();
    expect(hasRankColors()).toBe(false);

    // With a new time here, an old light or dark mode would replace a newer one
    const synced = window.localStorage.getItem(PREFERENCES_UPDATED_AT_KEY);
    fireEvent.click(rankBar);
    expect(rankBar).toBeChecked();
    expect(hasRankColors()).toBe(true);
    expect(window.localStorage.getItem(PREFERENCES_UPDATED_AT_KEY)).toBe(synced);

    act(() => useDisplaySettingsStore.setState({ rankBar: false }));
    act(() => useDisplaySettingsStore.getState().hydrate());
    expect(rankBar).toBeChecked();
    fireEvent.click(rankBar);
    expect(hasRankColors()).toBe(false);
  });

  it('renders SettingsModal with single sync management button and dual cloud/device indicator', () => {
    useAuthStore.setState({ isLoggedIn: true });
    const onOpenSync = vi.fn();
    const { rerender } = render(
      <SettingsModal show={true} onClose={() => {}} onOpenSync={onOpenSync} sessionCount={1} />,
    );

    expect(screen.getByText('Pilvitallennus aktiivinen')).toBeInTheDocument();
    expect(screen.getByText('Käytössä vain tällä laitteella')).toBeInTheDocument();
    expect(screen.queryByText('Synkronoi tämä laite')).not.toBeInTheDocument();
    expect(screen.queryByText('Yhdistä olemassa olevaan tiliin')).not.toBeInTheDocument();

    const manageBtn = screen.getByRole('button', { name: 'Hallitse synkronointia' });
    expect(manageBtn).toBeInTheDocument();
    fireEvent.click(manageBtn);
    expect(onOpenSync).toHaveBeenCalledTimes(1);

    // When linked across multiple devices (sessionCount = 2)
    rerender(
      <SettingsModal show={true} onClose={() => {}} onOpenSync={onOpenSync} sessionCount={2} />,
    );
    expect(screen.getByText('Synkronoitu (2 laitetta)')).toBeInTheDocument();
  });

  it('detects Europe/Helsinki midnight rollover on timer/interval and visibilitychange', () => {
    vi.useFakeTimers();
    // 2026-04-01 23:59:50 in Europe/Helsinki (EEST = UTC+3 -> 20:59:50Z)
    vi.setSystemTime(new Date('2026-04-01T20:59:50.000Z'));

    expect(msUntilMidnight(new Date())).toBe(10_000);

    const onRollover = vi.fn();
    render(<RolloverHarness onRollover={onRollover} />);
    expect(onRollover).not.toHaveBeenCalled();

    // Advance 12 seconds across Helsinki midnight (00:00:02 on 2026-04-02)
    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    expect(onRollover).toHaveBeenCalledTimes(1);

    // Simulate next day crossing while tab is hidden and then becoming visible
    vi.setSystemTime(new Date('2026-04-02T21:05:00.000Z')); // 2026-04-03 00:05:00 in Helsinki
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onRollover).toHaveBeenCalledTimes(2);
  });

  it('ticks NextPuzzleCountdown live every second, highlights under 30 minutes, and pauses when inactive', () => {
    vi.useFakeTimers();
    // 2026-04-01 23:29:59 in Europe/Helsinki (EEST = UTC+3 -> 20:29:59Z) -> 00:30:01 remaining
    vi.setSystemTime(new Date('2026-04-01T20:29:59.000Z'));

    const { rerender } = render(<NextPuzzleCountdown active={true} />);
    const timeEl = screen.getByText('00:30:01');
    expect(timeEl).toHaveStyle({ color: 'var(--color-text-primary)' });

    // Advance 2 seconds -> 00:29:59 remaining (below 30 minutes -> accent color)
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByText('00:29:59')).toHaveStyle({ color: 'var(--color-game)' });

    // Pause ticking when inactive
    rerender(<NextPuzzleCountdown active={false} />);
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.getByText('00:29:59')).toBeInTheDocument();
  });

  it('renders StatsModal with computed streaks, rank distribution, no-hint stats, and RulesModal live countdown', () => {
    vi.useFakeTimers();
    // 2026-04-01 22:15:30 in Europe/Helsinki (EEST = UTC+3 -> 19:15:30Z) -> 01:44:30 remaining
    vi.setSystemTime(new Date('2026-04-01T19:15:30.000Z'));

    const sampleStats: PlayerStats = {
      version: 1,
      records: [
        {
          puzzle_number: 1,
          date: '2026-04-01',
          best_rank: 'Onnistuja',
          best_score: 15,
          max_score: 50,
          words_found: 5,
          hints_used: 0,
          elapsed_ms: 45_000,
          longest_word: 'kana',
          pangrams_found: 0,
          best_no_hint_score: 15,
        },
        {
          puzzle_number: 2,
          date: '2026-04-02',
          best_rank: 'Ällistyttävä',
          best_score: 40,
          max_score: 50,
          words_found: 9,
          hints_used: 0,
          elapsed_ms: 60_000,
          longest_word: 'kansallinen',
          pangrams_found: 1,
          best_no_hint_score: 40,
        },
      ],
    };
    saveToStorage(STATS_STORAGE_KEY, sampleStats);

    const { copyStatus } = useGameStore.getState();
    const copySpy = vi.fn(async () => {});
    useGameStore.setState({ copyStatus: copySpy });
    render(
      <div>
        <StatsModal show={true} onClose={() => {}} />
        <RulesModal show={true} onClose={() => {}} />
      </div>,
    );

    expect(screen.getByText('Pelejä')).toBeInTheDocument(); // the default palette is "Tason mukaan"
    expect(
      screen
        .getByRole('tablist', { name: 'Tilastojen välilehdet' })
        .closest('[data-modal-subheader]'),
    ).not.toBeNull();
    expect(screen.getByText('Pisin putki')).toBeInTheDocument();
    expect(screen.getByText('kansallinen')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument(); // 5 + 9 words found
    expect(screen.getByText('80 %')).toBeInTheDocument(); // 40/50 highest no-hint percentage
    expect(screen.getByText('Saavutetut tasot')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Jaa tulos' }));
    expect(copySpy).toHaveBeenCalledTimes(1);
    useGameStore.setState({ copyStatus });

    expect(screen.getByText('Peliohjeet')).toBeInTheDocument();
    const rulesDialog = screen.getByRole('dialog', { name: 'Peliohjeet' });
    expect(rulesDialog.querySelector('[data-modal-header]')?.textContent).toContain(
      'Seuraava kenno: 01:44:30',
    );
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(rulesDialog.querySelector('[data-modal-header]')?.textContent).toContain(
      'Seuraava kenno: 01:44:29',
    );

    expect(screen.getByText('palo-ovi')).toBeInTheDocument();
    expect(screen.getByText('Matriisi')).toBeInTheDocument();
    expect(screen.getByText('Vihjeet')).toBeInTheDocument();
    expect(screen.getByText(/alkuparit/)).toBeInTheDocument();
    expect(screen.queryByText(/Yleiskuva/)).not.toBeInTheDocument();
  });

  it('renders SettingsModal open licenses accordion and lists Kotus, Zod, and core libraries', async () => {
    render(<SettingsModal show={true} onClose={() => {}} />);

    // Initial focus moves to dialog container rather than the Sulje button, and headerMeta shows Seuraava kenno
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('dialog'));
    });
    expect(screen.getByText(/Seuraava kenno:/).closest('[data-modal-header]')).not.toBeNull();

    const licensesSummary = screen.getByText('Lisenssit').closest('summary')!;
    const licensesDetails = licensesSummary.closest('details')!;
    expect(licensesDetails.open).toBe(false);

    fireEvent.click(licensesSummary);
    expect(licensesDetails.open).toBe(true);
    expect(
      screen.getByText('Sanakenno käyttää seuraavia avoimen lähdekoodin kirjastoja ja aineistoja:'),
    ).toBeInTheDocument();
    expect(screen.getByText('Kotus (Nykysuomen sanalista)')).toBeInTheDocument();
    expect(screen.getByText('CC BY 4.0')).toBeInTheDocument();
    expect(screen.getByText('Zod')).toBeInTheDocument();
    expect(screen.getByText('Argon2')).toBeInTheDocument();
    expect(screen.getByText('libSQL (@libsql/client)')).toBeInTheDocument();
  });

  describe('sharing a result', () => {
    const writeText = vi.fn(async (_text: string) => {});
    const stubNavigator = (key: 'share' | 'clipboard', value: unknown) =>
      Object.defineProperty(navigator, key, { configurable: true, value });

    beforeEach(() => {
      vi.useFakeTimers();
      writeText.mockClear();
      stubNavigator('clipboard', { writeText });
      const puzzle: PuzzleResponse = {
        center: 'a',
        letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
        word_hashes: [],
        hint_data: {
          word_count: 0,
          pangram_count: 0,
          by_letter: {},
          by_length: {},
          by_pair: {},
        },
        max_score: 100,
        puzzle_number: 57,
        display_number: 12,
        total_puzzles: 60,
      };
      useGameStore.setState({
        puzzle,
        score: 40,
        hintsUnlocked: new Set(['tier1']),
        scoreBeforeHints: 10,
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'share');
      Reflect.deleteProperty(navigator, 'clipboard');
      useGameStore.getState().reset();
    });

    it('copies the result without a share sheet and confirms it for 2 s', async () => {
      saveToStorage(STATS_STORAGE_KEY, {
        version: 1,
        records: [
          {
            puzzle_number: 57,
            date: '2026-04-01',
            best_rank: 'Onnistuja',
            best_score: 40,
            max_score: 100,
            words_found: 5,
            hints_used: 1,
            elapsed_ms: 1000,
          },
        ],
      });
      render(<StatsModal show={true} onClose={() => {}} />);

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Jaa tulos' }));
      });

      expect(writeText).toHaveBeenCalledTimes(1);
      const text = writeText.mock.calls[0]![0];
      expect(text).toContain('Sanakenno #12\n');
      expect(text).toContain('40/100 p.');
      expect(text).toContain('10% ilman apuja');
      expect(screen.getByRole('button', { name: 'Kopioitu!' })).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2_000);
      });
      expect(screen.getByRole('button', { name: 'Jaa tulos' })).toBeInTheDocument();
    });

    it.each([
      ['is completed', async () => {}, 0],
      [
        'is cancelled',
        async () => {
          throw new DOMException('cancelled', 'AbortError');
        },
        0,
      ],
      [
        'fails',
        async () => {
          throw new DOMException('denied', 'NotAllowedError');
        },
        1,
      ],
    ])('uses the clipboard only if needed when sharing %s', async (_, share, copies) => {
      const shareStub = vi.fn(share);
      stubNavigator('share', shareStub);

      await act(() => useGameStore.getState().copyStatus());

      expect(shareStub).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledTimes(copies);
      expect(useUiStore.getState().shareCopied).toBe(copies === 1);
    });
  });
});

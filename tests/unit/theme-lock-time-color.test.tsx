import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupporterStatusResponse } from '@sanakenno/shared';
import { SettingsModal } from '../../packages/web/src/features/modals/SettingsModal.js';
import {
  applyServerPreferences,
  buildLocalPreferences,
} from '../../packages/web/src/features/player-sync/sync-local.js';
import { useSupporterStatus } from '../../packages/web/src/features/supporter/useSupporterStatus.js';
import { applyRankToRoot } from '../../packages/web/src/features/theme/rank-colors.js';
import { ThemeSelector } from '../../packages/web/src/features/theme/ThemeSelector.js';
import { useTimeColor } from '../../packages/web/src/features/theme/time-color.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

const server = vi.hoisted(() => ({
  status: null as SupporterStatusResponse | null,
}));
vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => {
    if (!server.status) throw new Error('offline');
    return server.status;
  },
}));

const root = document.documentElement;
const palette = () => root.getAttribute('data-palette');

function Settings({ onOpenSupporter }: { onOpenSupporter?: () => void }): React.JSX.Element {
  useSupporterStatus();
  return <SettingsModal show={true} onClose={() => {}} onOpenSupporter={onOpenSupporter} />;
}

/** Open the app with this answer from the server, or offline with null. */
async function open(status: SupporterStatusResponse | null, onOpenSupporter?: () => void) {
  cleanup();
  act(() => usePaletteStore.getState().hydrate()); // as after a reload
  server.status = status;
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Settings onOpenSupporter={onOpenSupporter} />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
}

const FREE = { unlocked: false, quick_game: false, themes_locked: false };
const LOCKED = { unlocked: false, quick_game: false, themes_locked: true };
const SUPPORTER = { unlocked: true, quick_game: false, themes_locked: false };

describe('Theme lock (Spec 111 & Spec 133)', () => {
  const reset = () => {
    window.localStorage.clear();
    act(() => {
      usePaletteStore.getState().hydrate();
      useDisplaySettingsStore.getState().hydrate();
    });
  };
  beforeEach(reset);
  afterEach(() => {
    cleanup();
    reset();
  });

  it('leaves the choice to everyone while the lock is off', async () => {
    act(() => usePaletteStore.getState().setThemeId('meri'));
    await open(FREE);
    expect(palette()).toBe('meri');
    expect(screen.getByRole('radio', { name: 'Oma väri' })).toBeChecked();
  });

  it('keeps Pelin mukaan and Hiili free when locked, hints at other colors, and restores paid choice when unlocked', async () => {
    const onOpenSupporter = vi.fn();
    act(() => {
      usePaletteStore.getState().setThemeId('meri');
      useDisplaySettingsStore.getState().setRankBar(false);
    });
    await open(LOCKED, onOpenSupporter);
    expect(palette()).toBe('moni');
    expect(root).toHaveAttribute('data-rank-colors');
    expect(screen.getByRole('radio', { name: 'Pelin mukaan' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Hiili' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Oma väri' })).toBeNull();
    expect(screen.queryByRole('switch', { name: /^Etenemispalkki tason värissä/ })).toBeNull();

    // Clicking the hint button opens the supporter modal and uses the visible dashed token border
    const lockedButton = screen.getByTestId('locked-themes-button');
    expect(lockedButton.style.border).toBe(
      'var(--border-width-strong) dashed var(--color-mark-open)',
    );
    expect(lockedButton).not.toHaveAttribute('role');
    fireEvent.click(lockedButton);
    expect(onOpenSupporter).toHaveBeenCalledTimes(1);

    // Light and dark mode, the key layout and the icon style stay free
    expect(screen.getByRole('radio', { name: 'Tumma' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Kennon alla' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Värilliset kuvakkeet' })).toBeInTheDocument();

    // Paid palette cannot be selected while locked
    act(() => usePaletteStore.getState().setThemeId('ruusu'));
    expect(palette()).toBe('moni');

    await open(null); // the last answer counts offline
    expect(palette()).toBe('moni');

    // Unlocking restores the previously stored paid palette
    await open(SUPPORTER);
    expect(palette()).toBe('meri');
    expect(screen.getByRole('radio', { name: 'Turkoosi' })).toBeChecked();
  });

  it('gives locked ThemeSelector hint role="menuitem" and restores focus on Escape only from inside', async () => {
    const onOpenSupporter = vi.fn();
    await open(LOCKED);
    cleanup();
    render(
      <div>
        <button type="button">Outside</button>
        <ThemeSelector onOpenSupporter={onOpenSupporter} />
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Valitse väriteema' });
    fireEvent.click(trigger);

    const menuItem = screen.getByRole('menuitem', { name: 'Lisää värejä' });
    expect(menuItem).toHaveAttribute('data-testid', 'locked-themes-button');
    menuItem.focus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Reopen and focus outside: Escape closes the menu without stealing focus
    fireEvent.click(trigger);
    const outside = screen.getByRole('button', { name: 'Outside' });
    outside.focus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(outside);
  });

  it('allows selecting Hiili and toggling rank bar while locked', async () => {
    await open(LOCKED);
    fireEvent.click(screen.getByRole('radio', { name: 'Hiili' }));
    expect(palette()).toBe('mono');
    expect(screen.getByRole('radio', { name: 'Hiili' })).toBeChecked();

    const rankBarSwitch = screen.getByRole('switch', { name: /^Etenemispalkki tason värissä/ });
    expect(rankBarSwitch).not.toBeChecked();
    expect(root).not.toHaveAttribute('data-rank-colors');
    fireEvent.click(rankBarSwitch);
    expect(rankBarSwitch).toBeChecked();
    expect(root).toHaveAttribute('data-rank-colors');
    fireEvent.click(rankBarSwitch);
    expect(rankBarSwitch).not.toBeChecked();
    expect(root).not.toHaveAttribute('data-rank-colors');

    // Persists offline while still locked
    await open(null);
    expect(palette()).toBe('mono');
    expect(buildLocalPreferences()).toMatchObject({ themeId: 'mono', themeChosen: true });
  });

  it('keeps syncing the hidden choice while locked', async () => {
    act(() => usePaletteStore.getState().setThemeId('meri'));
    await open(LOCKED);
    expect(buildLocalPreferences()).toMatchObject({ themeId: 'meri', themeChosen: true });

    const later = new Date(Date.now() + 60_000).toISOString();
    act(() =>
      applyServerPreferences(
        {
          themeId: 'kanerva',
          themeChosen: true,
          themeChosenAt: later,
          themePreference: 'system',
          updated_at: later,
        },
        () => {},
      ),
    );
    expect(palette()).toBe('moni');
    await open(SUPPORTER);
    expect(palette()).toBe('kanerva');
  });
});

describe('Color from the time left (Spec 111)', () => {
  function Clock({ seconds }: { seconds: number }): null {
    useTimeColor(seconds);
    return null;
  }
  const shares = () =>
    ['--time-green', '--time-red'].map((name) => root.style.getPropertyValue(name));

  it('follows the clock both ways, and gives the color back to the rank after it', () => {
    applyRankToRoot('Sanavalmis');
    const { rerender, unmount } = render(<Clock seconds={60} />);
    expect(root).toHaveAttribute('data-time-color');
    expect(shares()).toEqual(['100.0%', '0.0%']);
    rerender(<Clock seconds={15} />);
    expect(shares()).toEqual(['0.0%', '50.0%']);
    rerender(<Clock seconds={45} />); // found words add time
    expect(shares()).toEqual(['50.0%', '0.0%']);
    rerender(<Clock seconds={0} />);
    expect(shares()).toEqual(['0.0%', '100.0%']);

    unmount();
    expect(root).not.toHaveAttribute('data-time-color');
    expect(shares()).toEqual(['', '']);
    expect(root).toHaveAttribute('data-rank', '40');
  });
});

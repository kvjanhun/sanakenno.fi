import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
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

function Settings(): React.JSX.Element {
  useSupporterStatus();
  return <SettingsModal show={true} onClose={() => {}} />;
}

/** Open the app with this answer from the server, or offline with null. */
async function open(status: SupporterStatusResponse | null) {
  cleanup();
  act(() => usePaletteStore.getState().hydrate()); // as after a reload
  server.status = status;
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Settings />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
}

const FREE = { unlocked: false, quick_game: false, themes_locked: false };
const LOCKED = { unlocked: false, quick_game: false, themes_locked: true };
const SUPPORTER = { unlocked: true, quick_game: false, themes_locked: false };

describe('Theme lock (Spec 111)', () => {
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

  it('shows the automatic color when locked, and brings the choice back when unlocked', async () => {
    act(() => {
      usePaletteStore.getState().setThemeId('meri');
      useDisplaySettingsStore.getState().setRankBar(false);
    });
    await open(LOCKED);
    expect(palette()).toBe('moni');
    expect(root).toHaveAttribute('data-rank-colors');
    expect(screen.queryByRole('radiogroup', { name: 'Väri' })).toBeNull();
    expect(screen.queryByRole('switch', { name: /^Etenemispalkki tason värissä/ })).toBeNull();
    // Light and dark mode, the key layout and the icon style stay free
    expect(screen.getByRole('radio', { name: 'Tumma' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Kennon alla' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Värilliset kuvakkeet' })).toBeInTheDocument();

    act(() => usePaletteStore.getState().setThemeId('ruusu'));
    expect(palette()).toBe('moni');

    await open(null); // the last answer counts offline
    expect(palette()).toBe('moni');

    await open(SUPPORTER);
    expect(palette()).toBe('meri');
    expect(screen.getByRole('radio', { name: 'Turkoosi' })).toBeChecked();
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

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { AchievementsList } from '../../packages/web/src/features/modals/AchievementsList.js';
import { SettingsModal } from '../../packages/web/src/features/modals/SettingsModal.js';
import { RulesModal } from '../../packages/web/src/features/modals/RulesModal.js';
import { PREFERENCES_UPDATED_AT_KEY } from '../../packages/web/src/features/theme/preference-sync.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

vi.mock('../../packages/web/src/api/client.js', () => {
  const offline = vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
  return {
    apiClient: {
      api: {
        puzzle: { $get: offline },
        player: { me: { $get: offline }, auth: { init: { $post: offline } } },
      },
    },
    postAchievement: vi.fn(),
    postFailedGuess: vi.fn(),
    postWordFind: vi.fn(),
  };
});

const HEADER_ICONS = [
  ['Arkisto', 'calendar'],
  ['Tilastot', 'bar-chart'],
  ['Peliohjeet', 'open-book'],
  ['Asetukset', 'settings'],
] as const;

describe('Color icons (Spec 88)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useUiStore.getState().resetUi();
    usePaletteStore.getState().setLocal('meri');
    useDisplaySettingsStore.getState().hydrate();
  });

  it('turns color icons on and off with any color, on this device only (Spec 99)', () => {
    const reload = () => act(() => useDisplaySettingsStore.getState().hydrate());
    render(<SettingsModal show onClose={vi.fn()} />);
    const icons = screen.getByRole('switch', { name: 'Värilliset kuvakkeet' });
    const licenses = () => screen.getByText('Lisenssit').closest('summary')!.querySelector('img');
    expect(icons).not.toBeChecked();

    fireEvent.click(icons);
    reload();
    expect(icons).toBeChecked();
    expect(licenses()).toHaveAttribute('data-flat', 'license');

    fireEvent.click(screen.getByRole('radio', { name: 'Tason mukaan' }));
    const synced = window.localStorage.getItem(PREFERENCES_UPDATED_AT_KEY);
    fireEvent.click(icons);
    reload();
    expect(icons).not.toBeChecked();
    expect(licenses()).toBeNull();
    expect(window.localStorage.getItem(PREFERENCES_UPDATED_AT_KEY)).toBe(synced);
  });

  it('switches the icons with the palette in settings and keeps the button names', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GameplayView />
      </QueryClientProvider>,
    );
    const header = within(screen.getByRole('banner'));
    const headerButton = (name: string) => header.getByRole('button', { name });

    fireEvent.click(headerButton('Asetukset'));
    const settings = within(screen.getByRole('dialog', { name: 'Asetukset' }));
    const privacyRow = settings.getByText('Tietosuoja ja evästeet').closest('summary')!;

    const expectLineIcons = () => {
      for (const [name] of HEADER_ICONS) {
        expect(headerButton(name).querySelector('svg')).toBeInTheDocument();
        expect(headerButton(name).querySelector('img')).not.toBeInTheDocument();
      }
      expect(privacyRow.querySelector('img')).not.toBeInTheDocument();
    };

    expectLineIcons();

    fireEvent.click(settings.getByRole('radio', { name: 'Tason mukaan' }));
    for (const [name, file] of HEADER_ICONS) {
      expect(headerButton(name).querySelector('img')).toHaveAttribute('data-flat', file);
      expect(headerButton(name).querySelector('svg')).not.toBeInTheDocument();
    }
    expect(privacyRow.querySelector('img')).toHaveAttribute('data-flat', 'data-protection');
    for (const [name, mode] of [
      ['Automaattinen', 'system'],
      ['Vaalea', 'light'],
      ['Tumma', 'dark'],
    ] as const) {
      const button = settings.getByRole('radio', { name });
      expect(within(button).getByTestId(`mode-circle-${mode}`)).toBeInTheDocument();
    }

    fireEvent.click(settings.getByRole('radio', { name: 'Oma väri' }));
    expectLineIcons();
  });

  it('shows an achievement without any tier in grayscale', () => {
    usePaletteStore.getState().setLocal('moni');
    render(
      <AchievementsList stats={{ version: 1, records: [] }} streak={{ current: 7, best: 7 }} />,
    );
    const icon = (id: string) =>
      within(screen.getByTestId(`achievement-card-${id}`)).getByRole('presentation', {
        hidden: true,
      });

    expect(icon('streak')).not.toHaveClass('grayscale');
    expect(icon('full_board')).toHaveClass('grayscale');
  });

  it('gives the rules headings color icons but keeps the install symbols as line icons', () => {
    usePaletteStore.getState().setLocal('moni');
    render(<RulesModal show onClose={vi.fn()} />);
    const rules = screen.getByRole('dialog', { name: 'Peliohjeet' });
    const files = [...rules.querySelectorAll('img')].map((img) => img.dataset.flat);

    expect(files).toEqual(['rules', 'rating', 'flash-on', 'idea', 'multiple-devices', 'keyboard']);
    for (const guide of rules.querySelectorAll('details details')) {
      expect(guide.querySelector('img')).not.toBeInTheDocument();
    }
  });

  it('has bare heading icons and honeycomb cells as bullets in the rules, only with color icons', () => {
    render(<RulesModal show onClose={vi.fn()} />);
    const headingTile = () => screen.getByText('Pelin säännöt').previousElementSibling;
    const bullets = () =>
      [...screen.getByText('Pelin säännöt').closest('section')!.querySelectorAll('svg')]
        .slice(-5)
        .map((icon) => [icon.classList.contains('fill-current'), icon.style.color]);
    const center = [true, 'var(--color-center)'];

    expect(headingTile()).toHaveStyle({ background: 'var(--color-action)' });
    expect(bullets()).toEqual([center, ...Array(4).fill([false, ''])]);

    act(() => usePaletteStore.getState().setLocal('moni'));
    expect((headingTile() as HTMLElement).style.background).toBe('');
    expect(bullets()).toEqual([center, ...Array(4).fill([true, 'var(--color-mark-open)'])]);
  });
});

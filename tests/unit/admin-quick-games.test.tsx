import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminQuickGame } from '@sanakenno/shared';
import { AdminLayout, useAdminStore } from '@sanakenno/admin';

const getGames = vi.fn();
const saveGame = vi.fn();
const redrawGame = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminCheckSession: async () => ({ username: 'admin', csrfToken: 'test-csrf' }),
  adminGetHealth: async () => ({ days_remaining: 10 }),
  adminGetSlots: async () => ({ slots: [], active_slots: [], total_puzzles: 0, today_slot: null }),
  adminGetQuickGames: (...args: unknown[]) => getGames(...args),
  adminPreviewQuickGame: async (letters: string) => ({
    letters: [...letters],
    variations: [...letters].map((center) => ({
      center,
      word_count: 12,
      max_score: 40,
      pangram_count: 1,
    })),
  }),
  adminSaveQuickGame: (...args: unknown[]) => saveGame(...args),
  adminRedrawQuickGame: (...args: unknown[]) => redrawGame(...args),
}));

const day = (over: Partial<AdminQuickGame>): AdminQuickGame => ({
  number: 1,
  date: '2027-01-10',
  is_today: true,
  editable: false,
  letters: ['a', 'i', 'k', 'l', 's'],
  center: 'k',
  words: Array.from({ length: 25 }, (_, i) => `sana${i}`),
  max_score: 90,
  pangram_count: 1,
  shared_letters: [],
  ...over,
});

describe('Pikakenno calendar in the admin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    useAdminStore.setState({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'test-csrf',
      isLoading: false,
      error: null,
    });
    getGames.mockResolvedValue({
      open: true,
      games: [
        day({}),
        day({
          number: 2,
          date: '2027-01-11',
          is_today: false,
          editable: true,
          shared_letters: ['a', 'i', 'k'],
        }),
      ],
    });
  });

  const openCalendar = async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AdminLayout />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Pikakenno' }));
    return screen.findByRole('listitem', { name: /Pikakenno 2/ });
  };

  it('shows only the tabs of Pikakenno and leaves today alone', async () => {
    const tomorrow = await openCalendar();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Kalenteri',
      'Estetyt sanat',
      'Tilastot',
      'Sanadata',
    ]);
    // The warning about the end of the rotation belongs to Sanakenno
    expect(screen.queryByText(/Kierto päättyy/)).toBeNull();
    const today = screen.getByRole('listitem', { name: /Pikakenno 1/ });
    expect(within(today).queryByRole('button')).toBeNull();
    expect(within(tomorrow).getByText(/samoja kirjaimia: A, I, K/)).toBeInTheDocument();

    fireEvent.click(within(tomorrow).getByRole('button', { name: 'Arvo uusi' }));
    await waitFor(() => expect(redrawGame).toHaveBeenCalledWith('test-csrf', '2027-01-11'));
  });

  it('asks before saving an unusual game', async () => {
    const tomorrow = await openCalendar();
    saveGame.mockResolvedValueOnce({ confirm: 'Tallennetaanko silti? Huomaa: sanoja on 12.' });
    saveGame.mockResolvedValueOnce({ confirm: null });
    fireEvent.click(within(tomorrow).getByRole('button', { name: 'Muokkaa' }));
    fireEvent.change(within(tomorrow).getByLabelText('Viisi kirjainta'), {
      target: { value: 'aehkt' },
    });
    fireEvent.click(await within(tomorrow).findByRole('button', { name: 'H · 12 sanaa' }));
    fireEvent.click(within(tomorrow).getByRole('button', { name: 'Tallenna' }));
    fireEvent.click(await within(tomorrow).findByRole('button', { name: 'Tallenna silti' }));
    await waitFor(() => expect(within(tomorrow).queryByLabelText('Viisi kirjainta')).toBeNull());
    expect(saveGame.mock.calls.map((call) => call[2])).toEqual([
      { letters: 'aehkt', center: 'h', force: false },
      { letters: 'aehkt', center: 'h', force: true },
    ]);
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockedWords, HardestWords, WordData, WordFinds, useAdminStore } from '@sanakenno/admin';

const mockAdminGetSlots = vi.fn();
const mockAdminGetWordFinds = vi.fn();
const mockAdminGetHardestWords = vi.fn();
const mockAdminGetFailedGuesses = vi.fn();
const mockAdminGetBlocked = vi.fn();
const mockAdminBlockWord = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminGetSlots: (...args: unknown[]) => mockAdminGetSlots(...args),
  adminGetWordFinds: (...args: unknown[]) => mockAdminGetWordFinds(...args),
  adminGetHardestWords: (...args: unknown[]) => mockAdminGetHardestWords(...args),
  adminGetFailedGuesses: (...args: unknown[]) => mockAdminGetFailedGuesses(...args),
  adminGetBlocked: (...args: unknown[]) => mockAdminGetBlocked(...args),
  adminBlockWord: (...args: unknown[]) => mockAdminBlockWord(...args),
  adminUnblockWord: vi.fn(),
}));

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function slots(todaySlot: number | null) {
  return {
    slots: [
      { slot: 0, display_number: 1 },
      { slot: 4, display_number: 2 },
      { slot: 7, display_number: 3 },
    ],
    active_slots: [0, 4, 7],
    total_puzzles: 3,
    today_slot: todaySlot,
  };
}

const requestedNumbers = () =>
  mockAdminGetWordFinds.mock.calls.map((c) => (c[1] as { display_number: number }).display_number);

describe('Admin word data views', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAdminStore.setState({ isAuthenticated: true, username: 'admin', csrfToken: 'test-csrf' });
    mockAdminGetSlots.mockResolvedValue(slots(4));
    mockAdminGetWordFinds.mockImplementation(
      async (_token: string, params: { display_number: number }) => ({
        puzzle_number: 0,
        display_number: params.display_number,
        letters: 'a,e,i,k,l,n,s',
        center: 'a',
        total_words: 1,
        recorded_words: 1,
        total_finds: 1,
        words: [{ word: `sana${params.display_number}`, find_count: 1 }],
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('asks for confirmation before blocking a hardest word', async () => {
    mockAdminGetHardestWords.mockResolvedValue({
      puzzles_analyzed: 4,
      words: [
        {
          word: 'selys',
          puzzles_appeared: 2,
          total_finds: 0,
          estimated_players: 10,
          find_rate: 0,
        },
      ],
    });
    mockAdminBlockWord.mockResolvedValue({ affected_puzzles: 3, affected_quick_games: 2 });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

    renderWithQuery(<HardestWords csrfToken="test-csrf" />);
    const button = await screen.findByRole('button', { name: 'Estä sana' });

    fireEvent.click(button);
    expect(confirm).toHaveBeenCalledWith(
      'Haluatko varmasti estää sanan "selys" tulevista peleistä?',
    );
    expect(mockAdminBlockWord).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(button);
    await waitFor(() => expect(mockAdminBlockWord).toHaveBeenCalledWith('test-csrf', 'selys'));
  });

  it("opens found words on today's puzzle without requesting puzzle 1", async () => {
    renderWithQuery(<WordFinds csrfToken="test-csrf" />);

    expect(screen.getByText('Ladataan löydettyjä sanoja...')).toBeInTheDocument();
    await screen.findByText('sana2');
    expect(screen.getByText('Peli #2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tänään' })).toBeDisabled();
    expect(requestedNumbers()).toEqual([2]);
    // Letters arrive comma separated; the commas get no tile.
    expect(screen.queryByText(',')).not.toBeInTheDocument();
  });

  it('falls back to puzzle 1 when today has no slot', async () => {
    mockAdminGetSlots.mockResolvedValue(slots(null));
    renderWithQuery(<WordFinds csrfToken="test-csrf" />);

    await screen.findByText('sana1');
    expect(screen.getByRole('button', { name: 'Tänään' })).toBeDisabled();
  });

  it('jumps to a puzzle number, rejects one out of range and returns to today', async () => {
    renderWithQuery(<WordFinds csrfToken="test-csrf" />);
    await screen.findByText('sana2');
    const field = screen.getByRole('spinbutton', { name: 'Siirry pelinumeroon' });

    fireEvent.change(field, { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Siirry' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Anna pelinumero 1-3');
    expect(requestedNumbers()).toEqual([2]);

    fireEvent.change(field, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Siirry' }));
    await screen.findByText('sana3');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tänään' }));
    await screen.findByText('sana2');
  });

  it('shows the result of the latest action after a rejected jump', async () => {
    mockAdminBlockWord.mockResolvedValue({ affected_puzzles: 3, affected_quick_games: 2 });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderWithQuery(<WordFinds csrfToken="test-csrf" />);
    await screen.findByText('sana2');

    fireEvent.change(screen.getByRole('spinbutton', { name: 'Siirry pelinumeroon' }), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Siirry' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Anna pelinumero 1-3');

    fireEvent.click(screen.getByRole('button', { name: 'Estä sana' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Sana "sana2" estetty'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Siirry' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Anna pelinumero 1-3');
  });

  it('shows 15 failed guesses for a day until asked for the rest', async () => {
    mockAdminGetFailedGuesses.mockResolvedValue({
      days: 7,
      grand_total: 20,
      daily: [
        {
          date: '2026-12-28',
          total_count: 20,
          words: Array.from({ length: 20 }, (_, i) => ({ word: `arvaus${i + 1}`, count: 1 })),
        },
      ],
    });
    renderWithQuery(<WordData csrfToken="test-csrf" />);

    await screen.findByText('arvaus15');
    expect(screen.queryByText('arvaus16')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Näytä lisää (5)' }));
    expect(screen.getByText('arvaus20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Näytä lisää/ })).not.toBeInTheDocument();
  });

  it('shows loading states instead of zero or empty results', () => {
    mockAdminGetBlocked.mockReturnValue(new Promise(() => {}));
    mockAdminGetFailedGuesses.mockReturnValue(new Promise(() => {}));
    renderWithQuery(
      <>
        <BlockedWords />
        <WordData csrfToken="test-csrf" />
      </>,
    );

    expect(screen.getByText('Ladataan estettyjä sanoja...')).toBeInTheDocument();
    expect(screen.getByText('Ladataan virhearvauksia...')).toBeInTheDocument();
    expect(screen.queryByText('Ei vielä estettyjä sanoja.')).not.toBeInTheDocument();
    expect(screen.queryByText(/Yhteensä:/)).not.toBeInTheDocument();
    expect(screen.queryByText('0 kpl')).not.toBeInTheDocument();
  });

  it('shows only the error when blocked words cannot be loaded', async () => {
    mockAdminGetBlocked.mockRejectedValue(new Error('Haku kaatui'));
    renderWithQuery(<BlockedWords />);

    await screen.findByText('Haku kaatui');
    expect(screen.queryByText('Ei vielä estettyjä sanoja.')).not.toBeInTheDocument();
    expect(screen.queryByText('Ladataan estettyjä sanoja...')).not.toBeInTheDocument();
  });
});

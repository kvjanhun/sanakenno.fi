import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PuzzleEditor,
  SuggestionRejections,
  useAdminStore,
  WordFinds,
  WordReview,
} from '@sanakenno/admin';

const mockAdminGetSlots = vi.fn();
const mockAdminGetPuzzleVariations = vi.fn();
const mockAdminPreview = vi.fn();
const mockAdminSavePuzzle = vi.fn();
const mockAdminGetWordFinds = vi.fn();
const mockAdminGetWordDecisions = vi.fn();
const mockAdminGetNextWordReview = vi.fn();
const mockAdminGetSuggestionRejections = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminGetSlots: (...args: unknown[]) => mockAdminGetSlots(...args),
  adminGetPuzzleVariations: (...args: unknown[]) => mockAdminGetPuzzleVariations(...args),
  adminPreview: (...args: unknown[]) => mockAdminPreview(...args),
  adminSavePuzzle: (...args: unknown[]) => mockAdminSavePuzzle(...args),
  adminGetWordFinds: (...args: unknown[]) => mockAdminGetWordFinds(...args),
  adminGetWordDecisions: (...args: unknown[]) => mockAdminGetWordDecisions(...args),
  adminGetSuggestionRejections: (...args: unknown[]) => mockAdminGetSuggestionRejections(...args),
  adminGetNextWordReview: (...args: unknown[]) => mockAdminGetNextWordReview(...args),
  adminGetSuggestion: vi.fn(),
  adminRejectSuggestion: vi.fn(),
  adminDeleteSuggestionRejection: vi.fn(),
  adminDeletePuzzle: vi.fn(),
  adminSwapPuzzles: vi.fn(),
  adminBlockWord: vi.fn(),
  adminSubmitWordDecision: vi.fn(),
  adminDeleteWordDecision: vi.fn(),
}));

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderWithQuery(ui: ReactElement, client = newClient()) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function puzzle(slot: number) {
  return {
    slot,
    display_number: 1,
    total_puzzles: 2,
    prev_slot: null,
    next_slot: 9,
    letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
    center: 'a',
    variations: [],
    is_active: true,
  };
}

const slotsResponse = {
  slots: [{ slot: 5, display_number: 1 }],
  active_slots: [5],
  total_puzzles: 1,
  today_slot: null,
};

const wordFinds = {
  letters: 'aeiklns',
  center: 'a',
  words: [],
  recorded_words: 0,
  total_words: 0,
  total_finds: 0,
};

const saved = { status: 'saved', slot: 9, display_number: 2, total_puzzles: 2 };

function fillForm(letters = 'a,e,i,k,l,n,s', center = 'a') {
  fireEvent.change(screen.getByLabelText(/Kirjaimet/i), { target: { value: letters } });
  fireEvent.change(screen.getByLabelText(/Keskuskirjain/i), { target: { value: center } });
}

async function renderLoadedEditor() {
  renderWithQuery(<PuzzleEditor />);
  await screen.findByText('Peli 1 / 2');
}

describe('Admin editor regressions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAdminStore.setState({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'test-csrf',
      isLoading: false,
      error: null,
    });
    mockAdminGetSlots.mockResolvedValue(slotsResponse);
    mockAdminGetPuzzleVariations.mockImplementation(async (_t: string, p: { slot?: number }) =>
      puzzle(p.slot ?? 5),
    );
    mockAdminGetWordFinds.mockResolvedValue(wordFinds);
    mockAdminGetNextWordReview.mockResolvedValue({ candidate: null, remaining_count: 0 });
  });

  it('keeps one slots cache shape from WordFinds to PuzzleEditor', async () => {
    const client = newClient();
    const first = renderWithQuery(<WordFinds csrfToken="test-csrf" />, client);
    await waitFor(() => expect(client.getQueryData(['admin', 'slots', 'test-csrf'])).toBeDefined());
    first.unmount();

    renderWithQuery(<PuzzleEditor />, client);
    await waitFor(() => expect(mockAdminGetPuzzleVariations).toHaveBeenCalled());
    expect(mockAdminGetPuzzleVariations.mock.calls[0]?.[1]).toEqual({ slot: 5 });
  });

  it('keeps one slots cache shape from PuzzleEditor to WordFinds', async () => {
    const client = newClient();
    const first = renderWithQuery(<PuzzleEditor />, client);
    await screen.findByText('Peli 1 / 2');
    first.unmount();

    // The refetch never answers, so only the cached value can set the last-puzzle limit.
    mockAdminGetSlots.mockReturnValue(new Promise(() => undefined));
    renderWithQuery(<WordFinds csrfToken="test-csrf" />, client);
    // Let the word list settle: the button is also disabled while words are loading.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(client.isFetching({ queryKey: ['admin', 'word-finds'] })).toBe(0);
    expect(screen.getByRole('button', { name: 'Seuraava peli →' })).toBeDisabled();
  });

  it('drops the force override once the form is edited', async () => {
    const warning = Object.assign(new Error('Sama kirjainyhdistelmä'), { requires_force: true });
    mockAdminSavePuzzle.mockRejectedValueOnce(warning).mockResolvedValueOnce(saved);
    await renderLoadedEditor();

    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna peli' }));
    await screen.findByRole('button', { name: 'Luo silti (Ohita varoitus)' });

    fillForm('a,e,k,m,n,o,s');
    expect(
      screen.queryByRole('button', { name: 'Luo silti (Ohita varoitus)' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna peli' }));

    await waitFor(() => expect(mockAdminSavePuzzle).toHaveBeenCalledTimes(2));
    expect(mockAdminSavePuzzle.mock.calls[1]?.[1]).toEqual({
      letters: 'a,e,k,m,n,o,s',
      center: 'a',
      force: false,
    });
  });

  it('shows why a preview failed', async () => {
    mockAdminPreview.mockRejectedValue(new Error('Keskuskirjain ei ole kirjaimissa'));
    await renderLoadedEditor();

    fillForm('a,e,i,k,l,n,s', 'z');
    fireEvent.click(screen.getByRole('button', { name: 'Esikatsele' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Keskuskirjain ei ole kirjaimissa');
  });

  it('replaces an old success message with a later load error', async () => {
    mockAdminSavePuzzle.mockResolvedValue(saved);
    mockAdminGetPuzzleVariations.mockImplementation(async (_t: string, p: { slot?: number }) => {
      if (p.slot === 9) throw new Error('Pelin lataus epäonnistui');
      return puzzle(5);
    });
    await renderLoadedEditor();

    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna peli' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Pelin lataus epäonnistui'),
    );
  });

  it('shows a failed slots request instead of an empty rotation', async () => {
    mockAdminGetSlots.mockRejectedValue(new Error('Pelien haku epäonnistui'));
    renderWithQuery(<PuzzleEditor />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Pelien haku epäonnistui');
  });

  it('rejects a negative slot instead of appending a new puzzle', async () => {
    await renderLoadedEditor();

    fillForm();
    fireEvent.change(screen.getByLabelText(/Slotti/i), { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna peli' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Virheellinen slotti');
    expect(mockAdminSavePuzzle).not.toHaveBeenCalled();
  });

  it('shows the Helsinki day of a word decision', async () => {
    mockAdminGetWordDecisions.mockResolvedValue({
      decisions: [{ word: 'pitsa', decision: 'accepted', decided_at: '2026-12-20 22:30:00' }],
    });
    renderWithQuery(<WordReview csrfToken="test-csrf" />);

    expect(await screen.findByText('2026-12-21')).toBeInTheDocument();
  });

  it('shows the Helsinki day of a suggestion rejection', async () => {
    mockAdminGetSuggestionRejections.mockResolvedValue({
      rejections: [
        { id: 1, letters_key: 'aeiklns', center: 'a', rejected_at: '2026-12-20 22:30:00' },
      ],
    });
    renderWithQuery(<SuggestionRejections csrfToken="test-csrf" />);

    expect(await screen.findByText(/2026-12-21/)).toBeInTheDocument();
  });
});

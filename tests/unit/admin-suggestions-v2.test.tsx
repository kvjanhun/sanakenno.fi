import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AdminLayout,
  SuggestionPanel,
  SuggestionRejections,
  useAdminStore,
} from '@sanakenno/admin';
import { useSuggestionStore } from '../../packages/admin/src/useSuggestionStore.js';

const mockAdminGetHealth = vi.fn();
const mockAdminGetSuggestion = vi.fn();
const mockAdminRejectSuggestion = vi.fn();
const mockAdminGetSuggestionRejections = vi.fn();
const mockAdminDeleteSuggestionRejection = vi.fn();
const mockAdminGetSlots = vi.fn();
const mockAdminGetPuzzleVariations = vi.fn();
const mockAdminPreview = vi.fn();
const mockAdminSavePuzzle = vi.fn();
const mockAdminBlockWord = vi.fn();
const mockAdminGetBlocked = vi.fn();
const mockAdminUnblockWord = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminCheckSession: async () => ({ username: 'admin', csrfToken: 'test-csrf-token' }),
  adminLogout: vi.fn(),
  adminGetHealth: (...args: unknown[]) => mockAdminGetHealth(...args),
  adminGetSuggestion: (...args: unknown[]) => mockAdminGetSuggestion(...args),
  adminRejectSuggestion: (...args: unknown[]) => mockAdminRejectSuggestion(...args),
  adminGetSuggestionRejections: (...args: unknown[]) => mockAdminGetSuggestionRejections(...args),
  adminDeleteSuggestionRejection: (...args: unknown[]) =>
    mockAdminDeleteSuggestionRejection(...args),
  adminGetSlots: (...args: unknown[]) => mockAdminGetSlots(...args),
  adminGetPuzzleVariations: (...args: unknown[]) => mockAdminGetPuzzleVariations(...args),
  adminPreview: (...args: unknown[]) => mockAdminPreview(...args),
  adminSavePuzzle: (...args: unknown[]) => mockAdminSavePuzzle(...args),
  adminDeletePuzzle: vi.fn(),
  adminSwapPuzzles: vi.fn(),
  adminGetBlocked: (...args: unknown[]) => mockAdminGetBlocked(...args),
  adminUnblockWord: (...args: unknown[]) => mockAdminUnblockWord(...args),
  adminBlockWord: (...args: unknown[]) => mockAdminBlockWord(...args),
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const firstSuggestion = {
  letters: ['a', 'e', 'k', 'm', 'n', 'o', 's'],
  letters_key: 'aekmnos',
  center: 'a',
  word_count: 30,
  pangram_count: 1,
  max_score: 110,
  quality_grade: 'good',
  quality_label: 'Hyvä pangrammilaatu',
  score: 900,
  overlaps: {
    previous: { slot: 1, shared_letters: 2, shared_short_words: 1 },
  },
  variations: ['a', 'e', 'k', 'm', 'n', 'o', 's'].map((center) => ({
    center,
    word_count: 30,
    max_score: 110,
    pangrams: 1,
  })),
  reasons: ['sanamäärä tuo vaihtelua (tavallinen)'],
  pangrams: ['kaamoksen'],
};

const secondSuggestion = {
  ...firstSuggestion,
  letters: ['e', 'i', 'l', 'm', 'o', 'r', 's'],
  letters_key: 'eilmors',
  center: 'e',
  word_count: 45,
  pangram_count: 2,
  max_score: 160,
  pangrams: ['reilomies', 'mielisero'],
  variations: ['e', 'i', 'l', 'm', 'o', 'r', 's'].map((center) => ({
    center,
    word_count: 45,
    max_score: 160,
    pangrams: 2,
  })),
};

/** The word list of a game names its letters and center, so a test can tell which one is shown. */
const wordOf = (letters: string, center: string) =>
  `${letters.replaceAll(',', '').slice(0, 3)}-${center}`;

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function renderPanel(onOpenSlot = vi.fn()) {
  const view = renderWithQuery(
    <SuggestionPanel csrfToken="test-csrf-token" onOpenSlot={onOpenSlot} />,
  );
  await screen.findByText(wordOf('aekmnos', 'a'));
  return view;
}

describe('Spec 57 Admin Rotation Headroom, Rejections & Suggestions Tab', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useSuggestionStore.setState({ items: [], index: 0, rejectedKeys: [] });
    window.sessionStorage.clear();
    mockAdminGetHealth.mockResolvedValue({ status: 'ok', days_remaining: 90, total_puzzles: 389 });
    mockAdminPreview.mockImplementation(
      async (_token: string, { letters, center }: { letters: string; center: string }) => ({
        words: [wordOf(letters, center)],
        max_score: 20,
      }),
    );
    mockAdminGetSlots.mockResolvedValue({
      slots: [],
      active_slots: [],
      total_puzzles: 0,
      today_slot: null,
    });
    useAdminStore.setState({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'test-csrf-token',
      isLoading: false,
      error: null,
    });
  });

  it('shows rotation headroom warning banner when days_remaining <= 45 and hides banner when > 45', async () => {
    mockAdminGetHealth.mockResolvedValueOnce({
      status: 'ok',
      days_remaining: 30,
      total_puzzles: 329,
    });

    const { unmount } = renderWithQuery(<AdminLayout />);

    await waitFor(() => {
      expect(screen.getByText('30 pv kierrossa')).toBeInTheDocument();
      expect(screen.getByText(/Kierto päättyy 30 pv kuluttua/)).toBeInTheDocument();
    });
    unmount();

    mockAdminGetHealth.mockResolvedValueOnce({
      status: 'ok',
      days_remaining: 90,
      total_puzzles: 389,
    });

    renderWithQuery(<AdminLayout />);

    await waitFor(() => {
      expect(screen.getByText('90 pv kierrossa')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Kierto päättyy/)).not.toBeInTheDocument();
  });

  it('shows the words of another center and adds the game with it', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    mockAdminSavePuzzle.mockResolvedValueOnce({ slot: 12, display_number: 7 });
    const onOpenSlot = vi.fn();
    await renderPanel(onOpenSlot);
    expect(mockAdminGetSuggestion).toHaveBeenCalledWith('test-csrf-token', { declined: [] });

    fireEvent.click(screen.getByTitle('Valitse K keskuskirjaimeksi'));
    await screen.findByText(wordOf('aekmnos', 'k'));

    click('Lisää peli');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminSavePuzzle).toHaveBeenCalledWith('test-csrf-token', {
      letters: 'a,e,k,m,n,o,s',
      center: 'k',
    });
    // The added set is in rotation, so declining it as well would skip a suggestion target
    expect(mockAdminGetSuggestion).toHaveBeenLastCalledWith('test-csrf-token', { declined: [] });

    expect(screen.getByText('Lisätty peliksi 7 (keskus K).')).toBeInTheDocument();
    click('Avaa editorissa');
    expect(onOpenSlot).toHaveBeenCalledWith(12);
  });

  it('keeps the suggestion when adding fails, and adds with force once the server asks', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    mockAdminSavePuzzle
      .mockRejectedValueOnce(Object.assign(new Error('Samat kirjaimet'), { requires_force: true }))
      .mockResolvedValueOnce({ slot: 12, display_number: 7 });
    await renderPanel();

    click('Lisää peli');
    await screen.findByText('Samat kirjaimet');
    expect(screen.getByText(wordOf('aekmnos', 'a'))).toBeInTheDocument();
    expect(mockAdminGetSuggestion).toHaveBeenCalledTimes(1);

    // The confirmation is for one center only
    fireEvent.click(screen.getByTitle('Valitse K keskuskirjaimeksi'));
    expect(screen.getByRole('button', { name: 'Lisää peli' })).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Valitse A keskuskirjaimeksi'));

    click('Lisää silti');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminSavePuzzle).toHaveBeenLastCalledWith('test-csrf-token', {
      letters: 'a,e,k,m,n,o,s',
      center: 'a',
      force: true,
    });
  });

  it('returns to a skipped suggestion with its chosen center', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    await renderPanel();
    expect(screen.getByRole('button', { name: 'Edellinen' })).toBeDisabled();

    fireEvent.click(screen.getByTitle('Valitse K keskuskirjaimeksi'));
    click('Ohita');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminGetSuggestion).toHaveBeenLastCalledWith('test-csrf-token', {
      declined: ['aekmnos:a'],
    });
    expect(mockAdminRejectSuggestion).not.toHaveBeenCalled();

    click('Edellinen');
    await screen.findByText(wordOf('aekmnos', 'k'));
    click('Ohita');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminGetSuggestion).toHaveBeenCalledTimes(2);
  });

  it('rejects a whole set and brings it back on "Kumoa"', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    mockAdminRejectSuggestion.mockResolvedValueOnce({ id: 5 });
    mockAdminDeleteSuggestionRejection.mockResolvedValueOnce({ status: 'restored' });
    await renderPanel();

    click('Hylkää');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminRejectSuggestion).toHaveBeenCalledWith(
      'test-csrf-token',
      firstSuggestion.letters,
      '*',
    );
    expect(mockAdminGetSuggestion).toHaveBeenLastCalledWith('test-csrf-token', {
      declined: ['aekmnos:*'],
    });

    click('Kumoa');
    await screen.findByText(wordOf('aekmnos', 'a'));
    expect(mockAdminDeleteSuggestionRejection).toHaveBeenCalledWith('test-csrf-token', 5);
    expect(useSuggestionStore.getState().rejectedKeys).toEqual([]);

    // What was loaded after the rejection is still next
    click('Ohita');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminGetSuggestion).toHaveBeenCalledTimes(2);
  });

  it('declines the suggested center too when another center is rejected', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    mockAdminRejectSuggestion.mockResolvedValueOnce({ id: 5 });
    await renderPanel();

    fireEvent.click(screen.getByTitle('Valitse K keskuskirjaimeksi'));
    click('Hylkää vain keskus K');
    await screen.findByText(wordOf('eilmors', 'e'));
    expect(mockAdminRejectSuggestion).toHaveBeenCalledWith(
      'test-csrf-token',
      firstSuggestion.letters,
      'k',
    );
    expect(mockAdminGetSuggestion).toHaveBeenLastCalledWith('test-csrf-token', {
      declined: ['aekmnos:k', 'aekmnos:a'],
    });
  });

  it('blocks words with one tap each, keeps the list in place and brings a word back', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    mockAdminGetSuggestion.mockResolvedValueOnce(firstSuggestion);
    mockAdminPreview.mockResolvedValueOnce({ words: ['kaamos', 'kamose', 'kosme'], max_score: 9 });
    renderWithQuery(<SuggestionPanel csrfToken="test-csrf-token" onOpenSlot={vi.fn()} />);
    const list = (await screen.findByText('kosme')).closest('section')!;

    let answerFirst = (_: unknown) => {};
    mockAdminBlockWord
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce({ affected_puzzles: 2, affected_quick_games: 3 });
    mockAdminPreview.mockResolvedValue({ words: ['kosme'], max_score: 5 });

    click('Estä kaamos');
    click('Estä kamose');
    // Both show at once, and the second is sent only after the first is done
    expect(list).toHaveTextContent('1 sana, 0 pangrammia');
    await waitFor(() => expect(mockAdminBlockWord).toHaveBeenCalledTimes(1));
    answerFirst({ affected_puzzles: 1, affected_quick_games: 0 });

    expect(await screen.findByText(/"kamose" estetty/)).toHaveTextContent(
      'poistuu 2 tulevasta Sanakennosta ja 3 Pikakennosta',
    );
    expect(mockAdminBlockWord.mock.calls.map(([, word]) => word)).toEqual(['kaamos', 'kamose']);
    await screen.findByText('5 p');
    expect(list).toHaveTextContent(/kaamos.*kamose.*kosme/);
    expect(confirm).not.toHaveBeenCalled();

    mockAdminGetBlocked.mockResolvedValueOnce({
      blocked: [
        { id: 8, word: 'kaamos' },
        { id: 9, word: 'kamose' },
      ],
    });
    mockAdminUnblockWord.mockResolvedValueOnce({ affected_puzzles: 2, affected_quick_games: 3 });
    click('Palauta kamose');
    await screen.findByText(/Esto poistettu/);
    expect(mockAdminUnblockWord).toHaveBeenCalledWith('test-csrf-token', 9);
    expect(screen.getByRole('button', { name: 'Estä kamose' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Palauta kaamos' })).toBeInTheDocument();
  });

  it('shows a word as allowed again when blocking it fails', async () => {
    mockAdminGetSuggestion.mockResolvedValueOnce(firstSuggestion);
    mockAdminBlockWord.mockRejectedValueOnce(new Error('Verkkovirhe'));
    await renderPanel();
    const word = wordOf('aekmnos', 'a');

    click(`Estä ${word}`);
    expect(screen.getByRole('button', { name: `Palauta ${word}` })).toBeInTheDocument();
    await screen.findByText('Verkkovirhe');
    expect(screen.getByRole('button', { name: `Estä ${word}` })).toBeInTheDocument();
  });

  it('keeps "Kumoa" when loading the next suggestion fails after a rejection', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockRejectedValueOnce(new Error('Ei ehdotuksia saatavilla'));
    mockAdminRejectSuggestion.mockResolvedValueOnce({ id: 5 });
    mockAdminDeleteSuggestionRejection
      .mockRejectedValueOnce(new Error('Verkkovirhe'))
      .mockResolvedValueOnce({ status: 'restored' });
    await renderPanel();

    click('Hylkää');
    await screen.findByText('Ei ehdotuksia saatavilla');
    expect(screen.getByText('Hylätty: AEKMNOS.')).toBeInTheDocument();

    click('Kumoa');
    await screen.findByText('Verkkovirhe');
    click('Kumoa');
    await screen.findByText(wordOf('aekmnos', 'a'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('can suggest a set again after its rejection is deleted in "Hylätyt"', async () => {
    useSuggestionStore.setState({ rejectedKeys: ['aekmnos:*', 'eilmors:e'] });
    mockAdminGetSuggestionRejections.mockResolvedValue({
      rejections: [
        {
          id: 5,
          letters_key: 'aekmnos',
          letters: firstSuggestion.letters,
          center: '*',
          rejected_at: '2026-12-20 12:00:00',
        },
      ],
    });
    mockAdminDeleteSuggestionRejection.mockResolvedValue({
      status: 'restored',
      letters_key: 'aekmnos',
    });
    renderWithQuery(<SuggestionRejections csrfToken="test-csrf-token" />);

    fireEvent.click(await screen.findByRole('button', { name: /Palauta/ }));
    await waitFor(() => expect(useSuggestionStore.getState().rejectedKeys).toEqual(['eilmors:e']));
  });

  it('opens the tab from "Lisää pelejä" in the headroom warning', async () => {
    mockAdminGetHealth.mockResolvedValue({ status: 'ok', days_remaining: 10, total_puzzles: 9 });
    mockAdminGetSuggestion.mockResolvedValueOnce(firstSuggestion);
    renderWithQuery(<AdminLayout />);

    fireEvent.click(await screen.findByRole('button', { name: 'Lisää pelejä' }));
    await screen.findByText(wordOf('aekmnos', 'a'));
    expect(screen.queryByRole('button', { name: 'Lisää pelejä' })).not.toBeInTheDocument();
  });

  it('offers a retry when no suggestion could be loaded', async () => {
    mockAdminGetSuggestion
      .mockRejectedValueOnce(new Error('Ei ehdotuksia saatavilla'))
      .mockResolvedValueOnce(firstSuggestion);
    renderWithQuery(<SuggestionPanel csrfToken="test-csrf-token" onOpenSlot={vi.fn()} />);

    await screen.findByText('Ei ehdotuksia saatavilla');
    click('Hae ehdotus');
    await screen.findByText(wordOf('aekmnos', 'a'));
    expect(screen.queryByText('Ei ehdotuksia saatavilla')).not.toBeInTheDocument();
  });

  it('keeps the suggestion over a change of tab and opens an added game in the editor', async () => {
    mockAdminGetSuggestion
      .mockResolvedValueOnce(firstSuggestion)
      .mockResolvedValueOnce(secondSuggestion);
    mockAdminSavePuzzle.mockResolvedValueOnce({ slot: 12, display_number: 7 });
    mockAdminGetSuggestionRejections.mockResolvedValue({ rejections: [] });
    mockAdminGetPuzzleVariations.mockResolvedValue({
      slot: 12,
      display_number: 7,
      total_puzzles: 7,
      letters: firstSuggestion.letters,
      center: 'k',
      variations: [],
    });
    renderWithQuery(<AdminLayout />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Ehdotukset' }));
    fireEvent.click(await screen.findByTitle('Valitse K keskuskirjaimeksi'));
    fireEvent.click(screen.getByRole('tab', { name: 'Hylätyt' }));
    expect(screen.queryByText(wordOf('aekmnos', 'k'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Ehdotukset' }));
    await screen.findByText(wordOf('aekmnos', 'k'));
    expect(mockAdminGetSuggestion).toHaveBeenCalledTimes(1);

    click('Lisää peli');
    fireEvent.click(await screen.findByRole('button', { name: 'Avaa editorissa' }));
    await screen.findByText('Peli 7 / 7');
    expect(mockAdminGetPuzzleVariations).toHaveBeenLastCalledWith('test-csrf-token', { slot: 12 });
  });

  it('renders "Kaikki" badge for wildcard (*) rejections in SuggestionRejections', async () => {
    mockAdminGetSuggestionRejections.mockResolvedValue({
      rejections: [
        {
          id: 11,
          letters_key: 'ehimnov',
          letters: ['e', 'h', 'i', 'm', 'n', 'o', 'v'],
          center: '*',
          rejected_at: '2026-12-20 12:00:00',
        },
      ],
    });

    renderWithQuery(<SuggestionRejections csrfToken="test-csrf-token" />);

    await waitFor(() => {
      expect(screen.getByText('ehimnov')).toBeInTheDocument();
      expect(screen.getByText('Kaikki')).toBeInTheDocument();
    });
  });
});

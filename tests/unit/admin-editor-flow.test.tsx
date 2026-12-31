import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PuzzleEditor, useAdminStore } from '@sanakenno/admin';

const mockAdminGetSlots = vi.fn();
const mockAdminGetPuzzleVariations = vi.fn();
const mockAdminPreview = vi.fn();
const mockAdminGetSuggestion = vi.fn();
const mockAdminBlockWord = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminGetSlots: (...args: unknown[]) => mockAdminGetSlots(...args),
  adminGetPuzzleVariations: (...args: unknown[]) => mockAdminGetPuzzleVariations(...args),
  adminPreview: (...args: unknown[]) => mockAdminPreview(...args),
  adminGetSuggestion: (...args: unknown[]) => mockAdminGetSuggestion(...args),
  adminBlockWord: (...args: unknown[]) => mockAdminBlockWord(...args),
  adminSavePuzzle: vi.fn(),
  adminRejectSuggestion: vi.fn(),
  adminDeletePuzzle: vi.fn(),
  adminSwapPuzzles: vi.fn(),
}));

const letters = ['a', 'e', 'i', 'k', 'l', 'n', 's'];
const variations = letters.map((center) => ({
  center,
  word_count: 20,
  max_score: 60,
  pangram_count: 1,
  is_active: center === 'a',
}));

function renderEditor(props: React.ComponentProps<typeof PuzzleEditor> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PuzzleEditor {...props} />
    </QueryClientProvider>,
  );
}

async function renderLoaded() {
  renderEditor();
  await screen.findByText('Peli 2 / 2');
  await screen.findByText('kala');
}

async function previewSuggestion() {
  fireEvent.click(screen.getByRole('button', { name: 'Ehdota peliä' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Esikatsele ehdotus' }));
  await screen.findByText('kaamo');
}

describe('Admin puzzle editor flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAdminStore.setState({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'test-csrf',
      isLoading: false,
      error: null,
    });
    mockAdminGetSlots.mockResolvedValue({
      slots: [
        { slot: 0, display_number: 1 },
        { slot: 5, display_number: 2 },
      ],
      active_slots: [0, 5],
      total_puzzles: 2,
      today_slot: 5,
    });
    mockAdminGetPuzzleVariations.mockResolvedValue({
      slot: 5,
      display_number: 2,
      total_puzzles: 2,
      prev_slot: 0,
      next_slot: null,
      letters,
      center: 'a',
      variations,
      saved_words: ['kala'],
      saved_max_score: 20,
      is_active: true,
    });
    mockAdminPreview.mockImplementation(async (_token: string, payload: { letters: string }) => ({
      words: payload.letters.includes('m') ? ['kaamo'] : ['kilta'],
      max_score: 10,
      variations: [],
    }));
    mockAdminGetSuggestion.mockResolvedValue({
      letters: ['a', 'e', 'k', 'm', 'n', 'o', 's'],
      center: 'a',
      word_count: 30,
      pangram_count: 1,
      max_score: 110,
      quality_label: 'Hyvä',
      reasons: [],
      pangrams: [],
    });
    mockAdminBlockWord.mockResolvedValue({ affected_puzzles: 1, affected_quick_games: 2 });
  });

  it('announces an action once and lets it be dismissed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderLoaded();

    fireEvent.click(screen.getByLabelText('Estä kala'));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Sana "kala" estetty'));
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Sulje ilmoitus' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names the game number and the slot when confirming a delete', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Poista kierrosta' }));
    expect(confirm).toHaveBeenCalledWith('Haluatko varmasti poistaa pelin 2 (slotti 5) kierrosta?');
  });

  it('moves focus to the letters field on "+ Uusi peli"', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: '+ Uusi peli' }));
    expect(screen.getByLabelText(/Kirjaimet \(7/)).toHaveFocus();
  });

  it('focuses the form, not a field, when prefilled', async () => {
    const onPrefillConsumed = vi.fn();
    renderEditor({ prefillLetters: 'a,e,k,m,n,o,s', onPrefillConsumed });

    expect(document.getElementById('manual-puzzle-form')).toHaveFocus();
    expect(onPrefillConsumed).toHaveBeenCalled();
  });

  it('labels a preview and returns to the saved words', async () => {
    await renderLoaded();
    await previewSuggestion();
    expect(screen.getByText('Esikatselu: A E K M N O S, keskus A')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin peliin' }));
    expect(screen.getByText('Sanalista')).toBeInTheDocument();
    expect(screen.getByText('kala')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Takaisin peliin' })).not.toBeInTheDocument();
  });

  it('restores the saved words when "+ Uusi peli" follows a preview', async () => {
    await renderLoaded();
    await previewSuggestion();

    fireEvent.click(screen.getByRole('button', { name: '+ Uusi peli' }));
    expect(screen.getByText('kala')).toBeInTheDocument();
    expect(screen.queryByText('kaamo')).not.toBeInTheDocument();
  });

  it('keeps an unsaved center change in the list, without a preview title', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByTitle('Valitse K keskuskirjaimeksi'));
    await screen.findByText('kilta');
    expect(screen.getByText('Sanalista')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Uusi peli' }));
    expect(screen.getByText('kilta')).toBeInTheDocument();
    expect(screen.queryByText('kala')).not.toBeInTheDocument();
  });
});

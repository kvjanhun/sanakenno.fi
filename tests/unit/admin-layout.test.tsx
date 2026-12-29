import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminLayout, ManualPuzzleForm, useAdminStore, VariationsGrid } from '@sanakenno/admin';
import { SegmentedControl } from '../../packages/admin/src/AdminPrimitives.js';

const mockAdminGetSlots = vi.fn();
const mockAdminGetPuzzleVariations = vi.fn();
const mockAdminGetSchedule = vi.fn();

vi.mock('../../packages/admin/src/api/admin-client.js', () => ({
  adminCheckSession: async () => ({ username: 'admin', csrfToken: 'test-csrf' }),
  adminGetHealth: async () => ({ days_remaining: 200 }),
  adminGetSlots: (...args: unknown[]) => mockAdminGetSlots(...args),
  adminGetPuzzleVariations: (...args: unknown[]) => mockAdminGetPuzzleVariations(...args),
  adminGetSchedule: (...args: unknown[]) => mockAdminGetSchedule(...args),
  adminGetBlocked: async () => ({ blocked: [] }),
}));

const letters = ['a', 'e', 'i', 'k', 'l', 'n', 's'];

function renderLayout() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AdminLayout />
    </QueryClientProvider>,
  );
}

const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const selectedTab = () => screen.getByRole('tab', { selected: true }).textContent;

function scheduleEntry(slot: number, displayNumber: number, date: string) {
  return {
    date,
    slot,
    display_number: displayNumber,
    letters,
    center: 'a',
    word_count: 20,
    max_score: 60,
    pangram_count: 1,
    is_today: slot === 5,
  };
}

describe('Admin layout navigation', () => {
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
    mockAdminGetSlots.mockResolvedValue({
      slots: [
        { slot: 0, display_number: 1 },
        { slot: 5, display_number: 2 },
      ],
      active_slots: [0, 5],
      total_puzzles: 2,
      today_slot: 5,
    });
    mockAdminGetPuzzleVariations.mockImplementation(
      async (_token: string, params: { slot: number }) => ({
        slot: params.slot,
        display_number: params.slot === 5 ? 2 : 1,
        total_puzzles: 2,
        prev_slot: null,
        next_slot: null,
        letters,
        center: 'a',
        variations: [],
        saved_words: ['kala'],
        saved_max_score: 20,
        is_active: true,
        is_frozen: params.slot === 0,
      }),
    );
    mockAdminGetSchedule.mockResolvedValue({
      schedule: [scheduleEntry(5, 2, '2026-12-29'), scheduleEntry(0, 1, '2026-12-30')],
    });
  });

  it('opens a scheduled day in the editor, and only that once', async () => {
    renderLayout();
    await screen.findByText('Peli 2 / 2');

    openTab('Aikataulu');
    mockAdminGetPuzzleVariations.mockClear();
    fireEvent.click(await screen.findByRole('button', { name: 'Avaa peli 1 muokkaimessa' }));

    await screen.findByText('Peli 1 / 2');
    expect(selectedTab()).toBe('Puzzlet');
    const requested = mockAdminGetPuzzleVariations.mock.calls.map(
      (call) => (call[1] as { slot: number }).slot,
    );
    expect(requested).not.toContain(5);
    expect(screen.getByRole('button', { name: 'Poista kierrosta' })).toBeDisabled();

    openTab('Aikataulu');
    openTab('Puzzlet');
    await screen.findByText('Peli 2 / 2');
  });

  it('keeps the open tab over a remount', async () => {
    const first = renderLayout();
    await screen.findByRole('tablist');
    openTab('Aikataulu');
    first.unmount();

    renderLayout();
    await waitFor(() => expect(selectedTab()).toBe('Aikataulu'));
  });

  it('falls back to the editor on an unknown stored tab', async () => {
    window.sessionStorage.setItem('sanakenno_admin_tab', 'nope');
    renderLayout();

    await screen.findByText('Peli 2 / 2');
    expect(selectedTab()).toBe('Puzzlet');
  });
});

describe('Pressed state of admin toggles', () => {
  function Toggles() {
    const [tab, setTab] = useState('x');
    const [center, setCenter] = useState('a');
    const [formCenter, setFormCenter] = useState('a');
    return (
      <>
        <SegmentedControl
          value={tab}
          options={[
            { value: 'x', label: 'Eka' },
            { value: 'y', label: 'Toka' },
          ]}
          onChange={setTab}
        />
        <VariationsGrid
          variations={['a', 'e'].map((c) => ({
            center: c,
            word_count: 1,
            max_score: 1,
            pangram_count: 0,
            is_active: c === 'a',
          }))}
          activeCenter={center}
          onSelect={setCenter}
        />
        <ManualPuzzleForm
          newLetters={letters.join('')}
          newCenter={formCenter}
          newSlot=""
          saving={false}
          forceRequired={false}
          onLettersChange={() => undefined}
          onCenterChange={setFormCenter}
          onSlotChange={() => undefined}
          onPreview={() => undefined}
          onCreate={() => undefined}
        />
      </>
    );
  }

  it.each([
    ['segmented control', 'Eka', 'Toka'],
    ['variations', /^A.*sanaa/i, /^E.*sanaa/i],
    ['center letters', 'a', 'e'],
  ])('moves to the clicked option: %s', (_name, first, second) => {
    render(<Toggles />);
    const pressed = (name: string | RegExp) =>
      screen.getByRole('button', { name }).getAttribute('aria-pressed');
    expect([pressed(first), pressed(second)]).toEqual(['true', 'false']);

    fireEvent.click(screen.getByRole('button', { name: second }));
    expect([pressed(first), pressed(second)]).toEqual(['false', 'true']);
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleResponse } from '@sanakenno/shared';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { PHONE_LANDSCAPE_QUERY } from '../../packages/web/src/features/gameplay/usePhoneLandscape.js';
import { ROTATION_SETTLE_MS } from '../../packages/web/src/features/gameplay/useRotationReset.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useDisplaySettingsStore } from '../../packages/web/src/features/theme/useDisplaySettingsStore.js';

const puzzle: PuzzleResponse = {
  puzzle_number: 1,
  display_number: 1,
  total_puzzles: 10,
  center: 'a',
  letters: ['a', 'e', 'i', 'k', 'l', 'n', 's'],
  word_hashes: ['x', 'y'],
  max_score: 100,
  hint_data: {
    word_count: 2,
    pangram_count: 0,
    by_letter: { k: 2 },
    by_length: { '4': 2 },
    by_pair: {},
    matrix: { k: { '4': 2 } },
  },
};

vi.mock('../../packages/web/src/api/client.js', () => ({
  apiClient: {
    api: {
      puzzle: {
        $get: vi.fn(async () => ({ ok: true, status: 200, json: async () => puzzle })),
      },
      player: {
        me: { $get: vi.fn(async () => ({ ok: false, status: 401 })) },
        auth: { init: { $post: vi.fn(async () => ({ ok: false, status: 400 })) } },
      },
    },
  },
  postAchievement: vi.fn(),
  postFailedGuess: vi.fn(),
  postWordFind: vi.fn(),
}));

let isLandscape = false;
const listeners = new Set<() => void>();

/** Turns the installed app on a phone. */
const turn = (landscape: boolean) =>
  act(() => {
    isLandscape = landscape;
    listeners.forEach((listener) => listener());
    window.dispatchEvent(new Event('orientationchange'));
  });

/** What iOS does to the page when the phone is turned. */
const movePage = (y: number) =>
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });

const scrollTo = vi.fn(() => movePage(0));

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.getState().reset();
  useUiStore.getState().resetUi();
  useDisplaySettingsStore.getState().hydrate();
  isLandscape = false;
  movePage(0);
  scrollTo.mockClear();
  vi.stubGlobal('scrollTo', scrollTo);
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === PHONE_LANDSCAPE_QUERY && isLandscape;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const renderGame = async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GameplayView />
    </QueryClientProvider>,
  );
  await screen.findByTestId('play-area');
};

const isBefore = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('The game on a phone on its side (Spec 128)', () => {
  it('keeps the game going when the phone is turned and turned back', async () => {
    await renderGame();
    fireEvent.click(screen.getByTestId('show-hints-button'));
    fireEvent.click(screen.getByTestId('tier-tab-2'));
    fireEvent.pointerDown(screen.getByTestId('hex-cell-k'));
    expect(useUiStore.getState().pressedHexIndex).not.toBeNull();

    turn(true);
    expect(useUiStore.getState().pressedHexIndex).toBeNull();
    expect(screen.getByTestId('landscape-board')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-phone-side');
    expect(screen.getByTestId('tier-tab-2')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.pointerDown(screen.getByTestId('hex-cell-a'));
    expect(screen.getByTestId('word-input')).toHaveTextContent('KA');

    turn(false);
    expect(screen.queryByTestId('landscape-board')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-phone-side');
    expect(screen.getByTestId('tier-tab-2')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.pointerDown(screen.getByTestId('hex-cell-l'));
    expect(screen.getByTestId('word-input')).toHaveTextContent('KAL');
  });

  it('has the letters and keys on the side of the chosen hand', async () => {
    await renderGame();
    turn(true);
    const order = () => isBefore(screen.getByTestId('word-input'), screen.getByTestId('play-area'));
    expect(order()).toBe(true);
    act(() => useDisplaySettingsStore.getState().setLeftHanded(true));
    expect(order()).toBe(false);
  });
});

describe('The place of the page after a turn (Spec 128)', () => {
  it('puts a page that iOS moved back, also when it moves after the turn', async () => {
    await renderGame();
    vi.useFakeTimers();
    movePage(-62);
    turn(true);
    expect(window.scrollY).toBe(0);

    movePage(-62);
    act(() => vi.advanceTimersByTime(ROTATION_SETTLE_MS));
    expect(window.scrollY).toBe(0);
  });

  it('starts the game area from its top, where a fitting board cannot be dragged', async () => {
    await renderGame();
    const main = screen.getByRole('main');
    main.scrollTop = 40;
    turn(false);
    expect(main.scrollTop).toBe(0);
  });

  it('leaves the page alone while the player types, and puts it back after that', async () => {
    await renderGame();
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    movePage(120);
    turn(true);
    expect(window.scrollY).toBe(120);

    vi.useFakeTimers();
    field.blur();
    act(() => vi.advanceTimersByTime(ROTATION_SETTLE_MS));
    expect(window.scrollY).toBe(0);
    field.remove();
  });

  it('does not scroll a page that is in its place when the window only changes size', async () => {
    await renderGame();
    scrollTo.mockClear();
    window.dispatchEvent(new Event('resize'));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

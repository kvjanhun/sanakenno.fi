import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { writeClearMarker } from '../../packages/web/src/features/gameplay/clear-marker.js';
import { GameplayView } from '../../packages/web/src/features/gameplay/GameplayView.js';
import { puzzleStateKey } from '../../packages/web/src/features/gameplay/storage.js';
import { useGameStore } from '../../packages/web/src/features/gameplay/useGameStore.js';
import { buildPuzzle, stored } from './two-tabs.js';

const api = vi.hoisted(() => ({ getPuzzle: vi.fn() }));

vi.mock('../../packages/web/src/api/client.js', () => ({
  apiClient: { api: { puzzle: { $get: api.getPuzzle }, archive: { $get: vi.fn() } } },
  postSyncProgress: vi.fn(async () => ({ status: 'synced' })),
  postPlayerAuthInit: vi.fn(async () => {
    throw new Error('offline');
  }),
}));

const SLOT = 4;

beforeEach(async () => {
  window.localStorage.clear();
  const puzzle = await buildPuzzle(SLOT);
  api.getPuzzle.mockResolvedValue({ ok: true, status: 200, json: async () => puzzle });
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  useGameStore.getState().reset();
  vi.useRealTimers();
});

it('gives a board that was cleared elsewhere none of the running timer’s old time', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GameplayView />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(useGameStore.getState().puzzle).not.toBeNull());

  vi.setSystemTime(Date.now() + 40_000);
  act(() => useGameStore.getState().unlockHint('tier1'));
  expect(stored(SLOT)?.elapsedMs).toBeGreaterThanOrEqual(40_000);

  // Another tab deletes everything, and the next click here comes before any event or render.
  window.localStorage.removeItem(puzzleStateKey(SLOT));
  writeClearMarker();
  act(() => useGameStore.getState().unlockHint('tier2'));
  expect(stored(SLOT)).toMatchObject({ hintsUnlocked: ['tier2'], elapsedMs: 0 });

  // The timer has restarted with the board and keeps counting from zero.
  vi.setSystemTime(Date.now() + 5_000);
  act(() => useGameStore.getState().unlockHint('tier3'));
  expect(stored(SLOT)?.elapsedMs).toBeGreaterThanOrEqual(5_000);
  expect(stored(SLOT)?.elapsedMs).toBeLessThan(10_000);
});

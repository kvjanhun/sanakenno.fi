import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY } from '@sanakenno/shared';
import * as clientModule from '../../packages/web/src/api/client.js';
import {
  LINKED_STATE_STORAGE_KEY,
  PLAYER_KEY_STORAGE_KEY,
} from '../../packages/web/src/features/player-sync/sync-reconcile.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import {
  loadFromStorage,
  puzzleStateKey,
  saveToStorage,
  STATS_STORAGE_KEY,
} from '../../packages/web/src/features/gameplay/storage.js';

describe('Player session state (logout and session refresh)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    useAuthStore.setState({
      isLoggedIn: false,
      playerId: null,
      playerKey: null,
      isLinked: false,
      sessionCount: 1,
      isLoading: false,
      error: null,
    });
  });

  it('logout preserves local progress by default and wipes when clearLocalProgress: true', async () => {
    saveToStorage(STATS_STORAGE_KEY, { records: [{ puzzle_number: 1 }] });
    saveToStorage(puzzleStateKey(1), { foundWords: ['kana'] });
    saveToStorage('revealed_1', 'true');

    const initSpy = vi.fn().mockResolvedValue(undefined);
    const linkedState = {
      initPlayer: initSpy,
      isLoggedIn: true,
      playerId: 99,
      isLinked: true,
      sessionCount: 2,
    };
    useAuthStore.setState(linkedState);
    await useAuthStore.getState().logout({ clearLocalProgress: false });

    expect(loadFromStorage(STATS_STORAGE_KEY)).toEqual({ records: [{ puzzle_number: 1 }] });
    expect(loadFromStorage(puzzleStateKey(1))).toEqual({ foundWords: ['kana'] });
    expect(useAuthStore.getState().isLinked).toBe(false);
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
    expect(initSpy).not.toHaveBeenCalled();

    useAuthStore.setState(linkedState);
    await useAuthStore.getState().logout({ clearLocalProgress: true });

    expect(loadFromStorage(STATS_STORAGE_KEY)).toBeNull();
    expect(loadFromStorage(puzzleStateKey(1))).toBeNull();
    expect(window.localStorage.getItem('revealed_1')).toBeNull();
    expect(initSpy).not.toHaveBeenCalled();
  });

  it('logout signs the device out at once, without waiting for the server', async () => {
    const postLogout = vi
      .spyOn(clientModule, 'postPlayerLogout')
      .mockReturnValue(new Promise(() => {}));
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'slow-token');
    window.localStorage.setItem(PLAYER_KEY_STORAGE_KEY, 'a'.repeat(64));
    saveToStorage(puzzleStateKey(1), { foundWords: ['kana'] });
    useAuthStore.setState({ isLoggedIn: true, playerId: 7, sessionCount: 2, isLinked: true });

    await useAuthStore.getState().logout({ clearLocalProgress: true });

    expect(postLogout).toHaveBeenCalledWith('slow-token');
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(PLAYER_KEY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(puzzleStateKey(1))).toBeNull();
    expect(useAuthStore.getState()).toMatchObject({ isLoggedIn: false, sessionCount: 1 });
  });

  it('refreshSessionCount updates sessionCount and isLinked from /me', async () => {
    saveToStorage(AUTH_TOKEN_STORAGE_KEY, 'valid-token');
    const mockMe = vi.spyOn(clientModule, 'fetchPlayerMe');
    mockMe.mockResolvedValueOnce({ player_id: 1, session_count: 3 });

    await useAuthStore.getState().refreshSessionCount();
    expect(useAuthStore.getState()).toMatchObject({ sessionCount: 3, isLinked: true });
    expect(loadFromStorage(LINKED_STATE_STORAGE_KEY)).toBe('true');

    mockMe.mockResolvedValueOnce({ player_id: 1, session_count: 1 });
    await useAuthStore.getState().refreshSessionCount();
    expect(useAuthStore.getState()).toMatchObject({ sessionCount: 1, isLinked: false });
    expect(loadFromStorage(LINKED_STATE_STORAGE_KEY)).toBeNull();
  });

  it('refreshSessionCount signs the store in after a start without a connection', async () => {
    const fetchMe = vi.spyOn(clientModule, 'fetchPlayerMe').mockRejectedValueOnce(new Error('off'));
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'tok');
    await useAuthStore.getState().initialize();
    expect(useAuthStore.getState().isLoggedIn).toBe(false);

    fetchMe.mockResolvedValueOnce(null);
    await useAuthStore.getState().refreshSessionCount();
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
    expect(loadFromStorage(AUTH_TOKEN_STORAGE_KEY)).toBe('tok');

    fetchMe.mockResolvedValueOnce({ player_id: 7, session_count: 2 });
    await useAuthStore.getState().refreshSessionCount();
    expect(useAuthStore.getState()).toMatchObject({
      isLoggedIn: true,
      playerId: 7,
      sessionCount: 2,
      isLinked: true,
    });
  });

  it.each([
    ['signed out', null],
    ['paired with another player', 'new-token'],
  ])('refreshSessionCount drops an answer that arrives after the device %s', async (_, next) => {
    let answer: (me: { player_id: number; session_count: number }) => void = () => {};
    vi.spyOn(clientModule, 'fetchPlayerMe').mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'old-token');
    const refresh = useAuthStore.getState().refreshSessionCount();
    if (next) window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, next);
    else window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    answer({ player_id: 7, session_count: 2 });
    await refresh;

    expect(useAuthStore.getState()).toMatchObject({
      isLoggedIn: false,
      playerId: null,
      sessionCount: 1,
    });
    expect(window.localStorage.getItem(LINKED_STATE_STORAGE_KEY)).toBeNull();
  });
});

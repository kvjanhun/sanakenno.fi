import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminGetBlocked, adminSavePuzzle, useAdminStore } from '@sanakenno/admin';

const SIGNED_IN = { isAuthenticated: true, username: 'admin', csrfToken: 'old-token' };
const SESSION = { username: 'admin', csrfToken: 'new-token' };
const PUZZLE = { letters: 'a,e,i,k,l,n,s', center: 'a' };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function csrfOf(init: RequestInit | undefined) {
  return new Headers(init?.headers).get('X-CSRF-Token');
}

describe('Admin Store (Web)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAdminStore.setState({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('populates admin session on checkSession 200 and clears state on 401 or network failure', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ username: 'admin', csrfToken: 'csrf-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
      )
      .mockRejectedValueOnce(new TypeError('Network error'));

    await useAdminStore.getState().checkSession();
    expect(fetchSpy).toHaveBeenNthCalledWith(1, '/api/auth/session', expect.any(Object));
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'csrf-123',
      isLoading: false,
      error: null,
    });

    await useAdminStore.getState().checkSession();
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: false,
    });

    useAdminStore.setState({ isAuthenticated: true, username: 'admin', csrfToken: 'csrf-123' });
    await useAdminStore.getState().checkSession();
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: false,
    });
  });

  it('sets auth state on login success and surfaces server error message on failure', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ username: 'editor', csrfToken: 'csrf-login' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Virheellinen tunnus' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const ok = await useAdminStore.getState().login('editor', 'secret1234');
    expect(ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: true,
      username: 'editor',
      csrfToken: 'csrf-login',
      isLoading: false,
      error: null,
    });

    const failed = await useAdminStore.getState().login('editor', 'wrong');
    expect(failed).toBe(false);
    expect(useAdminStore.getState()).toMatchObject({
      isLoading: false,
      error: 'Virheellinen tunnus',
    });
  });

  it('calls /api/auth/logout and resets auth state on logout', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));

    useAdminStore.setState({
      isAuthenticated: true,
      username: 'admin',
      csrfToken: 'test-token',
    });

    await useAdminStore.getState().logout();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [logoutUrl, logoutInit] = fetchSpy.mock.calls[0]!;
    expect(logoutUrl).toBe('/api/auth/logout');
    expect(logoutInit?.method).toBe('POST');
    expect(new Headers(logoutInit?.headers).get('X-CSRF-Token')).toBe('test-token');
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: false,
    });
  });

  it.each([
    ['adminGetBlocked', () => adminGetBlocked('old-token')],
    ['adminSavePuzzle', () => adminSavePuzzle('old-token', PUZZLE)],
  ])('returns to login with a message when %s answers 401', async (_name, call) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ error: 'Unauthorized' }, 401));
    useAdminStore.setState(SIGNED_IN);

    await expect(call()).rejects.toThrow('Unauthorized');

    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      error: 'Istunto on vanhentunut. Kirjaudu uudelleen.',
    });
  });

  it('refreshes a stale CSRF token after a 403 without a loading state or a retry', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ error: 'CSRF token mismatch' }, 403))
      .mockResolvedValueOnce(json(SESSION));
    useAdminStore.setState(SIGNED_IN);
    const loading: boolean[] = [];
    const unsubscribe = useAdminStore.subscribe((s) => loading.push(s.isLoading));

    await expect(adminSavePuzzle('old-token', PUZZLE)).rejects.toThrow('CSRF token mismatch');
    await vi.waitFor(() => expect(useAdminStore.getState().csrfToken).toBe('new-token'));
    unsubscribe();

    expect(loading).not.toContain(true);
    expect(useAdminStore.getState()).toMatchObject({ isAuthenticated: true, error: null });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('stays signed in when the session check after a 403 fails', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ error: 'CSRF token mismatch' }, 403))
      .mockResolvedValueOnce(json({ error: 'Server error' }, 500));
    useAdminStore.setState(SIGNED_IN);

    await expect(adminGetBlocked('old-token')).rejects.toThrow('CSRF token mismatch');
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useAdminStore.getState()).toMatchObject({ ...SIGNED_IN, error: null });
  });

  it('logs out with the refreshed token when another tab replaced the session', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ error: 'CSRF token mismatch' }, 403))
      .mockResolvedValueOnce(json(SESSION))
      .mockResolvedValueOnce(json({ status: 'ok' }));
    useAdminStore.setState(SIGNED_IN);

    await useAdminStore.getState().logout();

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(csrfOf(fetchSpy.mock.calls[2]![1])).toBe('new-token');
    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      csrfToken: null,
      error: null,
    });
  });

  it('stays signed in with an error when a 403 logout finds no session', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ error: 'CSRF token mismatch' }, 403))
      .mockResolvedValueOnce(json({ error: 'Server error' }, 500));
    useAdminStore.setState(SIGNED_IN);

    await useAdminStore.getState().logout();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(useAdminStore.getState()).toMatchObject({
      ...SIGNED_IN,
      error: 'Uloskirjautuminen epäonnistui. Yritä uudelleen.',
    });
  });

  it('stays signed in with an error when logout hits a network error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Network error'));
    useAdminStore.setState(SIGNED_IN);

    await useAdminStore.getState().logout();

    expect(useAdminStore.getState()).toMatchObject({
      ...SIGNED_IN,
      isLoading: false,
      error: 'Uloskirjautuminen epäonnistui. Yritä uudelleen.',
    });
  });

  it('treats a 401 from logout as logged out without an error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ error: 'Unauthorized' }, 401));
    useAdminStore.setState(SIGNED_IN);

    await useAdminStore.getState().logout();

    expect(useAdminStore.getState()).toMatchObject({
      isAuthenticated: false,
      csrfToken: null,
      error: null,
    });
  });

  it.each([401, 403])('ignores a late %i that arrives after signing out', async (status) => {
    useAdminStore.setState({ isAuthenticated: false, csrfToken: null, error: null });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'nope' }), { status }));

    await expect(adminGetBlocked('old-token')).rejects.toThrow('nope');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(useAdminStore.getState()).toMatchObject({ isAuthenticated: false, error: null });
  });
});

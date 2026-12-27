import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY } from '@sanakenno/shared';
import { PLAYER_KEY_STORAGE_KEY } from '../../packages/web/src/features/player-sync/sync-reconcile.js';
import { saveToStorage } from '../../packages/web/src/features/gameplay/storage.js';
import { ConnectBanner } from '../../packages/web/src/features/player-sync/ConnectBanner.js';
import { SyncModal } from '../../packages/web/src/features/player-sync/SyncModal.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';

/** Real store and RPC client; only the network (globalThis.fetch) is stubbed. */
const PLAYER_KEY = '0123456789abcdef'.repeat(4);
const TICKET = 'fedcba9876543210'.repeat(4);
const CREATE = 'Luo yhdistämiskoodi';

type Route = () => Promise<Response>;

const json = (status: number, body: unknown): Route => {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
};
const offline: Route = async () => {
  throw new TypeError('Failed to fetch');
};
const unauthorized = json(401, { error: 'Unauthorized' });
const ticketOk = json(200, { ticket: TICKET, code: '123-456', expires_at: '2099-01-01' });

function stubNetwork(routes: Record<string, Route>) {
  const all: Record<string, Route> = {
    '/player/me': json(200, { player_id: 42, session_count: 1 }),
    '/sync/preferences': json(200, {}),
    ...routes,
  };
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const path = Object.keys(all).find((p) => url.includes(p));
    if (!path) throw new Error(`Unexpected request: ${url}`);
    return all[path]!();
  });
  return { routes: all, spy };
}

function logIn(playerKey: string | null) {
  saveToStorage(AUTH_TOKEN_STORAGE_KEY, 'session-token');
  if (playerKey) saveToStorage(PLAYER_KEY_STORAGE_KEY, playerKey);
  useAuthStore.setState({ isLoggedIn: true, playerId: 42, playerKey });
}

const paired = json(200, {
  token: 'new-session',
  player_id: 7,
  session_count: 2,
  stats: { version: 1, records: [] },
  puzzle_states: [],
});

function sentBody(net: ReturnType<typeof stubNetwork>, path: string): unknown {
  const call = net.spy.mock.calls.find(([url]) => String(url).includes(path));
  return JSON.parse(String(call?.[1]?.body));
}

describe('Sync dialogs show only real codes and Finnish errors', () => {
  beforeEach(() => {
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

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each([
    ['with a stored player key', PLAYER_KEY],
    ['paired by PIN, without a player key', null],
  ])('logged in %s', (_label, playerKey) => {
    it('shows no code after a failed ticket request and retries from the same dialog', async () => {
      logIn(playerKey);
      const net = stubNetwork({ '/transfer/ticket': offline });
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });

      render(<SyncModal show={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Koodin luominen epäonnistui');
      });
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(document.body.innerHTML).not.toContain(PLAYER_KEY);
      expect(screen.queryByRole('button', { name: 'Kopioi koodi' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Kopioi linkki' })).not.toBeInTheDocument();

      net.routes['/transfer/ticket'] = ticketOk;
      fireEvent.click(screen.getByRole('button', { name: CREATE }));

      expect(await screen.findByText('123-456')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Kopioi koodi' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Kopioi linkki' }));
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?connect=${TICKET}`);
      expect(await screen.findByRole('button', { name: 'Linkki kopioitu!' })).toBeInTheDocument();
    });
  });

  it('drops an old pairing error when a new code is requested', async () => {
    logIn(null);
    const net = stubNetwork({
      '/transfer/ticket': offline,
      '/transfer/use': json(400, { error: 'Tunniste on vanhentunut' }),
    });
    render(<SyncModal show={true} onClose={vi.fn()} />);
    await screen.findByRole('button', { name: CREATE });
    fireEvent.change(screen.getByLabelText(/6-numeroinen koodi/i), {
      target: { value: '111-222' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Yhdistä' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Tunniste on vanhentunut');
    });

    net.routes['/transfer/ticket'] = ticketOk;
    fireEvent.click(screen.getByRole('button', { name: CREATE }));

    expect(await screen.findByText('123-456')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['a pasted connect link', ` https://sanakenno.fi/?connect=${TICKET} `, TICKET],
    ['a typed code', '123-456', '123-456'],
  ])('pairs with %s', async (_label, typed, token) => {
    const net = stubNetwork({ '/transfer/use': json(400, { error: 'Tunniste on vanhentunut' }) });
    render(<SyncModal show={true} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/6-numeroinen koodi/i), { target: { value: typed } });
    fireEvent.click(screen.getByRole('button', { name: 'Yhdistä' }));

    await screen.findByRole('alert');
    expect(sentBody(net, '/transfer/use')).toMatchObject({ token });
  });

  it('e-mails a connect link from a device that was itself paired by link', async () => {
    logIn(null);
    const net = stubNetwork({
      '/transfer/use': paired,
      '/transfer/create': json(200, { status: 'ok' }),
    });

    await useAuthStore.getState().useTransfer(TICKET);
    await useAuthStore.getState().sendTransferEmail('pelaaja@esimerkki.fi');

    // The used ticket is not the player's key, and the server refuses a wrong key.
    expect(sentBody(net, '/transfer/create')).toEqual({ email: 'pelaaja@esimerkki.fi' });
    expect(useAuthStore.getState().error).toBeNull();
  });

  it('passes the server rate limit message through and forgets it on close', async () => {
    logIn(null);
    const net = stubNetwork({
      '/transfer/ticket': json(429, { error: 'Liian monta yritystä, odota hetki' }),
    });
    const { rerender } = render(<SyncModal show={true} onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Liian monta yritystä, odota hetki');
    });

    rerender(<SyncModal show={false} onClose={vi.fn()} />);
    net.routes['/transfer/ticket'] = () => new Promise<Response>(() => {});
    rerender(<SyncModal show={true} onClose={vi.fn()} />);

    expect(screen.getByText('Luodaan koodia...')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never renders the create button while the opening request is being made', () => {
    logIn(null);
    stubNetwork({ '/transfer/ticket': () => new Promise<Response>(() => {}) });
    const { rerender } = render(<SyncModal show={false} onClose={vi.fn()} />);

    const observer = new MutationObserver(() => {});
    observer.observe(document.body, { childList: true, subtree: true });
    rerender(<SyncModal show={true} onClose={vi.fn()} />);
    // Anything drawn and then replaced shows up among the removed nodes.
    const touched = observer
      .takeRecords()
      .flatMap((record) => [...record.addedNodes, ...record.removedNodes])
      .map((node) => node.textContent)
      .join();
    observer.disconnect();

    expect(touched).toContain('Luodaan koodia...');
    expect(touched).not.toContain(CREATE);
  });

  it('still closes after a successful pairing when the ticket request fails meanwhile', async () => {
    logIn(null);
    let failTicket = () => {};
    let finishPairing = () => {};
    const net = stubNetwork({
      '/transfer/ticket': () =>
        new Promise<Response>((_resolve, reject) => {
          failTicket = () => reject(new TypeError('Failed to fetch'));
        }),
      '/transfer/use': () =>
        new Promise<Response>((resolve) => {
          finishPairing = () => void paired().then(resolve);
        }),
    });
    const onClose = vi.fn();
    render(<SyncModal show={true} onClose={onClose} />);

    fireEvent.change(screen.getByLabelText(/6-numeroinen koodi/i), {
      target: { value: '111-222' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Yhdistä' }));
    await waitFor(() => {
      expect(net.spy.mock.calls.some(([url]) => String(url).includes('/transfer/use'))).toBe(true);
    });
    failTicket();
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Koodin luominen epäonnistui');
    });
    finishPairing();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  describe.each([
    ['a network failure', offline],
    ['a rejected session', unauthorized],
  ])('store errors after %s', (_label, failure) => {
    it.each([
      ['Alustus epäonnistui', '/auth/init', () => useAuthStore.getState().initPlayer()],
      [
        'Sähköpostin lähetys epäonnistui',
        '/transfer/create',
        () => useAuthStore.getState().sendTransferEmail('pelaaja@esimerkki.fi'),
      ],
      [
        'Yhdistäminen epäonnistui',
        '/transfer/use',
        () => useAuthStore.getState().useTransfer('111-222'),
      ],
      [
        'Muiden laitteiden poistaminen epäonnistui',
        '/auth/rotate',
        () => useAuthStore.getState().rotatePlayerKey(),
      ],
    ])('reads "%s"', async (fallback, path, action) => {
      if (path !== '/auth/init') logIn(null);
      const net = stubNetwork({ [path]: failure });

      await action();

      expect(net.spy).toHaveBeenCalled();
      expect(useAuthStore.getState().error).toBe(fallback);
    });
  });

  it.each([
    [400, 'Tunniste on vanhentunut'],
    [429, 'Liian monta yritystä, odota hetki'],
  ])('keeps the server message for a %i response', async (status, message) => {
    stubNetwork({ '/transfer/use': json(status, { error: message }) });

    await useAuthStore.getState().useTransfer('111-222');

    expect(useAuthStore.getState().error).toBe(message);
  });

  it('shows a Finnish error in the connect dialog when pairing fails offline', async () => {
    stubNetwork({ '/transfer/use': offline });
    render(<ConnectBanner token="111-222" onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Yhdistä laite' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Yhdistäminen epäonnistui');
    });
  });
});

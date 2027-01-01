import { hc } from 'hono/client';
import type { AppType } from '@sanakenno/server/app';
import {
  AUTH_TOKEN_STORAGE_KEY,
  type AchievementPayload,
  type BonusWordsResponse,
  type DailyQuickGame,
  type DeviceKeyResponse,
  type ExtraWordsGame,
  type ExtraWordsSync,
  type FailedGuessPayload,
  type PlayerAuthInitResponse,
  type PlayerAuthRotateResponse,
  type PlayerMeResponse,
  type PlayerPreferences,
  type PlayerStats,
  type SupporterCheckoutRequest,
  type SupporterCheckoutResponse,
  type SupporterStatusResponse,
  type SyncPayload,
  type QuickDay,
  type SyncProgressPayload,
  type SyncQuickDayResponse,
  type SyncProgressResponse,
  type SyncPuzzleState,
  type TransferTicketResponse,
  type TransferUseResponse,
  type WordFindPayload,
} from '@sanakenno/shared';
import { loadStoredToken } from '../features/gameplay/storage.js';

/**
 * Single typed Hono RPC client for @sanakenno/web.
 * Direct HTTP calls must go through `apiClient`; raw `fetch` is forbidden by tests/architecture.test.ts.
 */
export const apiClient = hc<AppType>('/');

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

function optionalAuthHeaders(): Record<string, string> {
  const token = loadStoredToken(AUTH_TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? fallback;
  } catch {
    return fallback;
  }
}

async function createApiError(
  res: Response,
  fallback: string,
): Promise<Error & { status: number }> {
  const message = await readErrorMessage(res, fallback);
  return Object.assign(new Error(message), { status: res.status });
}

async function unwrapJson<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) throw await createApiError(res, fallback);
  return (await res.json()) as T;
}

async function unwrapOptionalJson<T>(res: Response): Promise<T | null> {
  if (!res.ok) return null;
  return (await res.json()) as T;
}

async function assertOk(res: Response, fallback: string): Promise<void> {
  if (!res.ok) throw await createApiError(res, fallback);
}

export async function fetchSupporterStatus(): Promise<SupporterStatusResponse> {
  return unwrapJson<SupporterStatusResponse>(
    await apiClient.api.supporter.$get({}, { headers: optionalAuthHeaders() }),
    'Lisäosien tarkistus epäonnistui',
  );
}

export async function postSupporterCheckout(
  token: string,
  payload: SupporterCheckoutRequest = {},
): Promise<SupporterCheckoutResponse> {
  return unwrapJson<SupporterCheckoutResponse>(
    await apiClient.api.supporter.checkout.$post(
      { json: payload },
      { headers: authHeaders(token) },
    ),
    'Maksusivun avaaminen epäonnistui',
  );
}

export async function postSupporterDemoComplete(
  token: string,
  demoToken: string,
): Promise<{ status: 'ok'; unlocked: boolean; supporter_since: string | null }> {
  return unwrapJson<{ status: 'ok'; unlocked: boolean; supporter_since: string | null }>(
    await apiClient.api.supporter['demo-complete'].$post(
      { json: { token: demoToken } },
      { headers: authHeaders(token) },
    ),
    'Tukijaetujen aktivointi epäonnistui',
  );
}

export async function fetchBonusWords(
  puzzleNumber: number,
  game: ExtraWordsGame = 'sanakenno',
): Promise<BonusWordsResponse> {
  const param = { number: String(puzzleNumber) };
  const opts = { headers: optionalAuthHeaders() };
  const { supporter } = apiClient.api;
  return unwrapJson<BonusWordsResponse>(
    game === 'pikakenno'
      ? await supporter['quick-bonus-words'][':number'].$get({ param }, opts)
      : await supporter['bonus-words'][':number'].$get({ param }, opts),
    'Lisäsanojen haku epäonnistui',
  );
}

/** The Pikakenno of today, or of an earlier date. */
export async function fetchQuickGame(date: string | null): Promise<DailyQuickGame> {
  return unwrapJson<DailyQuickGame>(
    await apiClient.api['quick-game'].$get(
      { query: date ? { date } : {} },
      { headers: optionalAuthHeaders() },
    ),
    'Pelin haku epäonnistui',
  );
}

export async function fetchPlayerMe(token: string): Promise<PlayerMeResponse | null> {
  const res: Response = await apiClient.api.player.me.$get({}, { headers: authHeaders(token) });
  if (res.status === 401) return null;
  if (!res.ok) throw await createApiError(res, 'Istunnon tarkistus epäonnistui');
  return (await res.json()) as PlayerMeResponse;
}

export async function fetchPlayerSync(token: string): Promise<SyncPayload | null> {
  return unwrapOptionalJson<SyncPayload>(
    await apiClient.api.player.sync.$get({}, { headers: authHeaders(token) }),
  );
}

export async function postPlayerAuthInit(): Promise<PlayerAuthInitResponse> {
  return unwrapJson<PlayerAuthInitResponse>(
    await apiClient.api.player.auth.init.$post(),
    'Alustus epäonnistui',
  );
}

export async function postPlayerTransferTicket(token: string): Promise<TransferTicketResponse> {
  return unwrapJson<TransferTicketResponse>(
    await apiClient.api.player.auth.transfer.ticket.$post({}, { headers: authHeaders(token) }),
    'Koodin luominen epäonnistui',
  );
}

export async function postPlayerTransferCreate(
  token: string,
  payload: { email: string },
): Promise<void> {
  await assertOk(
    await apiClient.api.player.auth.transfer.create.$post(
      { json: payload },
      { headers: authHeaders(token) },
    ),
    'Sähköpostin lähetys epäonnistui',
  );
}

export async function postPlayerTransferUse(
  payload: {
    token: string;
    stats?: PlayerStats;
    puzzle_states?: SyncPuzzleState[];
    quick_days?: QuickDay[];
  },
  currentToken?: string | null,
): Promise<TransferUseResponse> {
  const headers: Record<string, string> = {};
  if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
  return unwrapJson<TransferUseResponse>(
    await apiClient.api.player.auth.transfer.use.$post(
      { json: payload },
      Object.keys(headers).length > 0 ? { headers } : undefined,
    ),
    'Yhdistäminen epäonnistui',
  );
}

export async function postPlayerDeviceKey(
  token: string,
  currentKey: string | null,
): Promise<DeviceKeyResponse> {
  return unwrapJson<DeviceKeyResponse>(
    await apiClient.api.player.auth['device-key'].$post(
      { json: { player_key: currentKey ?? undefined } },
      { headers: authHeaders(token) },
    ),
    'Tunnisteen luominen epäonnistui',
  );
}

export async function postPlayerRotate(token: string): Promise<PlayerAuthRotateResponse> {
  return unwrapJson<PlayerAuthRotateResponse>(
    await apiClient.api.player.auth.rotate.$post({}, { headers: authHeaders(token) }),
    'Muiden laitteiden poistaminen epäonnistui',
  );
}

export async function postPlayerLogout(token: string): Promise<void> {
  await apiClient.api.player.auth.logout
    .$post({}, { headers: authHeaders(token), init: { keepalive: true } })
    .catch(() => undefined);
}

export async function postSyncProgress(
  token: string,
  payload: SyncProgressPayload,
): Promise<SyncProgressResponse> {
  return unwrapJson<SyncProgressResponse>(
    await apiClient.api.player.sync.progress.$post(
      { json: payload },
      {
        headers: authHeaders(token),
        init: { keepalive: true },
      },
    ),
    'Synkronointi epäonnistui',
  );
}

/** Save a Pikakenno day. The answer combines it with what the server had. */
export async function postSyncQuickDay(token: string, day: QuickDay): Promise<QuickDay> {
  const { day: winner } = await unwrapJson<SyncQuickDayResponse>(
    await apiClient.api.player.sync['quick-day'].$post(
      { json: day },
      { headers: authHeaders(token), init: { keepalive: true } },
    ),
    'Synkronointi epäonnistui',
  );
  return winner;
}

/** Send found extra words and get back all that are saved for the player. */
export async function postSyncExtraWords(
  token: string,
  payload: ExtraWordsSync,
  keepalive = false,
): Promise<ExtraWordsSync> {
  return unwrapJson<ExtraWordsSync>(
    await apiClient.api.player.sync['extra-words'].$post(
      { json: payload },
      { headers: authHeaders(token), init: { keepalive } },
    ),
    'Synkronointi epäonnistui',
  );
}

export async function postSyncPreferences(token: string, prefs: PlayerPreferences): Promise<void> {
  await apiClient.api.player.sync.preferences
    .$post({ json: prefs }, { headers: authHeaders(token) })
    .catch(() => undefined);
}

export function postAchievement(payload: AchievementPayload): void {
  void apiClient.api.achievement
    .$post({ json: payload }, { headers: optionalAuthHeaders() })
    .catch(() => undefined);
}

export function postFailedGuess(payload: FailedGuessPayload): void {
  void apiClient.api['failed-guess']
    .$post({ json: payload }, { headers: optionalAuthHeaders() })
    .catch(() => undefined);
}

export function postWordFind(payload: WordFindPayload): void {
  void apiClient.api['word-find']
    .$post({ json: payload }, { headers: optionalAuthHeaders() })
    .catch(() => undefined);
}

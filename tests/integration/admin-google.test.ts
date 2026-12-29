import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetGoogleRateLimit } from '../../packages/server/src/features/admin-auth/admin-google.routes.js';
import { createTestHarness } from '../../packages/server/src/testing.js';

const ORIGIN = 'https://admin.example';
const CLIENT_ID = 'client-id.apps.googleusercontent.com';
const CLIENT_SECRET = 'top-secret-value';
const ADMIN_EMAIL = 'the.admin@gmail.com';
const CODE = 'one-time-code';

type Claims = Record<string, unknown>;

function idToken(claims: Claims): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.signature`;
}

describe('Admin sign-in with Google', () => {
  let harness: Awaited<ReturnType<typeof createTestHarness>>;
  let warnings: string[];
  let tokenRequest: { url: string; body: URLSearchParams; signal: unknown } | null;

  beforeEach(async () => {
    resetGoogleRateLimit();
    vi.stubEnv('GOOGLE_OAUTH_CLIENT_ID', CLIENT_ID);
    vi.stubEnv('GOOGLE_OAUTH_CLIENT_SECRET', CLIENT_SECRET);
    vi.stubEnv('ADMIN_GOOGLE_EMAIL', ADMIN_EMAIL);
    vi.stubEnv('BASE_URL', ORIGIN);
    warnings = [];
    vi.spyOn(console, 'warn').mockImplementation((line) => void warnings.push(String(line)));
    tokenRequest = null;
    harness = await createTestHarness();
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await harness.destroy();
  });

  function request(path: string, headers: Record<string, string> = {}) {
    return harness.app.request(path, { headers: { Host: 'admin.example', ...headers } });
  }

  async function start() {
    const res = await request('/api/auth/google/start');
    expect(res.status).toBe(302);
    const google = new URL(res.headers.get('location') ?? '');
    const setCookie = res.headers.get('set-cookie') ?? '';
    return { google, setCookie, cookie: setCookie.split(';')[0]! };
  }

  function answerTokenRequest(respond: () => Response | Promise<Response>) {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      tokenRequest = {
        url: String(input),
        body: init?.body as URLSearchParams,
        signal: init?.signal,
      };
      return respond();
    });
  }

  /** Go through a whole sign-in, with Google answering with the given claims. */
  async function signIn(changes: Claims = {}) {
    const { google, cookie } = await start();
    answerTokenRequest(() =>
      Response.json({
        id_token: idToken({
          iss: 'https://accounts.google.com',
          aud: CLIENT_ID,
          exp: Math.floor(Date.now() / 1000) + 3600,
          nonce: google.searchParams.get('nonce'),
          email: ADMIN_EMAIL,
          email_verified: true,
          ...changes,
        }),
      }),
    );
    const state = google.searchParams.get('state');
    const res = await request(`/api/auth/google/callback?code=${CODE}&state=${state}`, {
      Cookie: cookie,
    });
    return { res, google };
  }

  function countSessions() {
    return harness.db
      .selectFrom('sessions')
      .selectAll()
      .execute()
      .then((rows) => rows.length);
  }

  async function expectRefused(res: Response, code: string) {
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`/#/admin?login_error=${code}`);
    expect(res.headers.get('set-cookie') ?? '').not.toContain('sanakenno_session');
    expect(await countSessions()).toBe(0);
  }

  it('opens a working admin session for the allowed account and logs it', async () => {
    const { res } = await signIn({ email: 'The.Admin@Gmail.com' });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/#/admin');
    const session = res.headers.getSetCookie().find((c) => c.startsWith('sanakenno_session='))!;
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/SameSite=Strict/);
    const flow = res.headers.getSetCookie().find((c) => c.startsWith('sanakenno_google_flow='));
    expect(flow).toMatch(/Max-Age=0/);

    const stats = await request('/api/admin/achievements', { Cookie: session.split(';')[0]! });
    expect(stats.status).toBe(200);
    const log = await harness.db.selectFrom('admin_log').select(['action', 'detail']).execute();
    expect(log).toEqual([{ action: 'login', detail: 'google' }]);
  });

  it('asks Google for the registered address with a challenge that matches the later verifier', async () => {
    const { google } = await signIn();

    expect(google.origin).toBe('https://accounts.google.com');
    expect(google.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/google/callback`);
    expect(google.toString()).not.toContain('the.admin');

    expect(tokenRequest?.url).toBe('https://oauth2.googleapis.com/token');
    expect(tokenRequest?.signal).toBeInstanceOf(AbortSignal);
    const body = tokenRequest!.body;
    expect(body.get('code')).toBe(CODE);
    expect(body.get('client_secret')).toBe(CLIENT_SECRET);
    expect(body.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/google/callback`);
    expect(google.searchParams.get('code_challenge_method')).toBe('S256');
    expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(
      google.searchParams.get('code_challenge'),
    );
  });

  it.each<[string, Claims, string]>([
    ['another account', { email: 'someone.else@gmail.com' }, 'denied'],
    ['an unverified address', { email_verified: false }, 'denied'],
    ['another client', { aud: 'other-client' }, 'failed'],
    ['another issuer', { iss: 'https://evil.example' }, 'failed'],
    ['an expired token', { exp: 1_700_000_000 }, 'failed'],
    ['another nonce', { nonce: 'replayed' }, 'failed'],
  ])('refuses %s', async (_name, changes, code) => {
    const { res } = await signIn(changes);
    await expectRefused(res, code);
  });

  it('refuses a wrong or missing state without asking Google for a token', async () => {
    answerTokenRequest(() => Response.json({}));
    const { google, cookie } = await start();
    const state = google.searchParams.get('state');

    const callback = '/api/auth/google/callback';
    const withCookie = { Cookie: cookie };
    await expectRefused(await request(`${callback}?code=x&state=wrong`, withCookie), 'failed');
    await expectRefused(await request(`${callback}?code=x`, withCookie), 'failed');
    await expectRefused(await request(`${callback}?code=x&state=${state}`), 'failed');
    expect(tokenRequest).toBeNull();
  });

  it('reports a sign-in that was cancelled at Google', async () => {
    const { google, cookie } = await start();
    const state = google.searchParams.get('state');
    const res = await request(`/api/auth/google/callback?error=access_denied&state=${state}`, {
      Cookie: cookie,
    });
    await expectRefused(res, 'cancelled');
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['refuses the code', () => Response.json({ error: 'invalid_grant' }, { status: 400 })],
    ['answers without a token', () => Response.json({})],
    ['times out', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
  ])('fails cleanly when Google %s', async (_name, respond) => {
    const { google, cookie } = await start();
    answerTokenRequest(respond);
    const state = google.searchParams.get('state');
    const res = await request(`/api/auth/google/callback?code=${CODE}&state=${state}`, {
      Cookie: cookie,
    });
    await expectRefused(res, 'failed');
  });

  it.each([
    'GOOGLE_OAUTH_CLIENT_ID',
    'GOOGLE_OAUTH_CLIENT_SECRET',
    'ADMIN_GOOGLE_EMAIL',
    'BASE_URL',
  ])('lets nobody in without %s', async (name) => {
    const { google, cookie } = await start();
    vi.stubEnv(name, '');

    await expectRefused(await request('/api/auth/google/start'), 'failed');
    const state = google.searchParams.get('state');
    const res = await request(`/api/auth/google/callback?code=${CODE}&state=${state}`, {
      Cookie: cookie,
    });
    await expectRefused(res, 'failed');
  });

  it('sends other hosts to the one registered address without starting a sign-in', async () => {
    const res = await request('/api/auth/google/start', { Host: 'pr-7---staging.run.app' });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/#/admin`);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('never takes the redirect address from request headers', async () => {
    const res = await request('/api/auth/google/start', {
      Host: 'evil.example',
      'X-Forwarded-Host': 'admin.example',
    });
    const google = new URL(res.headers.get('location') ?? '');
    expect(google.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/google/callback`);
  });

  it('keeps the attempt in a short-lived cookie that Google can return with', async () => {
    const { setCookie } = await start();
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Lax/);
    expect(setCookie).toMatch(/Path=\/api\/auth\/google/);
    expect(setCookie).toMatch(/Max-Age=600/);
  });

  it('refuses the 21st request from one IP until the window has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const from = { 'X-Forwarded-For': '198.51.100.88' };
    for (let i = 0; i < 20; i++) {
      const res = await request('/api/auth/google/start', from);
      expect(res.headers.get('location')).toContain('accounts.google.com');
    }
    await expectRefused(await request('/api/auth/google/start', from), 'busy');
    await expectRefused(await request('/api/auth/google/callback', from), 'busy');

    vi.setSystemTime(Date.now() + 15 * 60 * 1000 + 1000);
    const again = await request('/api/auth/google/start', from);
    expect(again.headers.get('location')).toContain('accounts.google.com');
  });

  it('logs why a sign-in was refused without the address, code, secret or token', async () => {
    const { res } = await signIn({ email: 'someone.else@gmail.com' });

    expect(warnings).toHaveLength(1);
    expect(JSON.parse(warnings[0]!)).toMatchObject({ reason: 'not the admin account' });
    const exposed = `${warnings.join()} ${res.headers.get('location')}`;
    for (const secret of ['someone.else', 'the.admin', CODE, CLIENT_SECRET, 'signature']) {
      expect(exposed).not.toContain(secret);
    }
  });
});

import argon2 from 'argon2';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAdminUser } from '../../packages/server/src/features/admin-auth/admin-auth.queries.js';
import { resetLoginRateLimit } from '../../packages/server/src/features/admin-auth/admin-auth.routes.js';
import { createTestHarness } from '../../packages/server/src/testing.js';

const PASSWORD = 'admin-auth-test-secret';

describe('Admin sessions, CSRF and password change', () => {
  let harness: Awaited<ReturnType<typeof createTestHarness>>;

  beforeEach(async () => {
    resetLoginRateLimit();
    harness = await createTestHarness();
    await createAdminUser(harness.db, 'admin', await argon2.hash(PASSWORD));
  });

  afterEach(async () => {
    resetLoginRateLimit();
    await harness.destroy();
  });

  async function login() {
    const res = await harness.client.api.auth.login.$post({
      json: { username: 'admin', password: PASSWORD },
    });
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
    const { csrfToken } = (await res.json()) as { csrfToken: string };
    return { Cookie: cookie, 'X-CSRF-Token': csrfToken };
  }

  async function sessionStatus({ Cookie }: { Cookie: string }) {
    const res = await harness.client.api.auth.session.$get({}, { headers: { Cookie } });
    return res.status;
  }

  it('rejects a wrong CSRF token, of the right length or not, without writing', async () => {
    const headers = await login();
    const real = headers['X-CSRF-Token'];
    const sameLength = (real.startsWith('0') ? '1' : '0') + real.slice(1);

    for (const token of [sameLength, 'abc123']) {
      const res = await harness.app.request('/api/admin/word-review', {
        method: 'POST',
        headers: {
          Cookie: headers.Cookie,
          'X-CSRF-Token': token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ word: 'kalske', decision: 'rejected' }),
      });
      expect(res.status, `token of length ${token.length}`).toBe(403);
    }

    const decisions = await harness.db.selectFrom('word_decisions').selectAll().execute();
    expect(decisions).toEqual([]);
  });

  it('rejects a session past its expiry with 401', async () => {
    const headers = await login();
    expect(await sessionStatus(headers)).toBe(200);

    await harness.db
      .updateTable('sessions')
      .set({ expires_at: new Date(Date.now() - 60_000).toISOString() })
      .execute();

    expect(await sessionStatus(headers)).toBe(401);
  });

  it('changes the password only with the current one and ends the other sessions', async () => {
    const current = await login();
    const other = await login();
    const changePassword = (currentPassword: string) =>
      harness.client.api.auth['change-password'].$post(
        { json: { currentPassword, newPassword: 'a-brand-new-password' } },
        { headers: current },
      );

    expect((await changePassword('not-the-password')).status).toBe(400);
    expect(await sessionStatus(other)).toBe(200);

    expect((await changePassword(PASSWORD)).status).toBe(200);
    expect(await sessionStatus(other)).toBe(401);
    expect(await sessionStatus(current)).toBe(200);
  });
});

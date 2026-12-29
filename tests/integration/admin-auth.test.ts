import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

describe('Admin sessions and CSRF', () => {
  let harness: Awaited<ReturnType<typeof createTestHarness>>;

  beforeEach(async () => {
    harness = await createTestHarness();
  });

  afterEach(async () => {
    await harness.destroy();
  });

  async function login() {
    const { sessionCookie, csrfToken } = await signInAdmin(harness.db);
    return { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken };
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
});

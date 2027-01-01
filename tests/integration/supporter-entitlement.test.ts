import { createHmac } from 'node:crypto';
import { getHelsinkiDateString } from '@sanakenno/shared';
import SQLite from 'better-sqlite3';
import { Kysely, sql, SqliteDialect } from 'kysely';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASYNC_MIGRATIONS } from '../../packages/server/src/db/async-migrations.js';
import type { Database } from '../../packages/server/src/db/schema.js';
import { resetPlayerAuthRateLimits } from '../../packages/server/src/features/player-auth/player-auth.middleware.js';
import { setBonusWordlist } from '../../packages/server/src/features/puzzle/bonus-wordlist.js';
import {
  computePuzzle,
  DEFAULT_SEED_WORDS,
  hashWord,
  setWordlist,
} from '../../packages/server/src/features/puzzle/wordlist.js';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';
import { signInAdmin } from './admin-session-helper.js';

const LETTERS = 'a,e,i,k,l,n,s';
const WEBHOOK_SECRET = 'test-webhook-secret-123';

function signWebhook(body: string, secret = WEBHOOK_SECRET): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

describe('Supporter entitlement & payment foundation (Spec 133)', () => {
  let harness: TestHarness;
  let adminHeaders: Record<string, string>;

  beforeEach(async () => {
    resetPlayerAuthRateLimits();
    vi.stubEnv('SUPPORTER_PREVIEW', '');
    vi.stubEnv('PAYMENT_PROVIDER', 'demo');
    vi.stubEnv('PAYMENT_WEBHOOK_SECRET', WEBHOOK_SECRET);
    vi.stubEnv('THEME_LOCK', '');
    vi.stubEnv('APP_ENV', 'staging');
    vi.stubEnv('NODE_ENV', 'test');
    harness = await createTestHarness();
    setWordlist(DEFAULT_SEED_WORDS);
    setBonusWordlist([]);

    const today = getHelsinkiDateString();
    const computed = JSON.stringify(computePuzzle(LETTERS, 'a'));
    await harness.db
      .insertInto('puzzles')
      .values({ slot: 1, letters: LETTERS, center: 'a', is_active: 1, computed_data: computed })
      .execute();
    await harness.db.insertInto('config').values({ key: 'epoch_date', value: today }).execute();
    await harness.db
      .insertInto('quick_games')
      .values({
        date: '2026-12-31',
        letters: 'a,e,i,k,n',
        center: 'a',
        computed_data: JSON.stringify(computePuzzle('a,e,i,k,n', 'a')),
      })
      .execute();

    const { sessionCookie, csrfToken } = await signInAdmin(harness.db);
    adminHeaders = {
      Cookie: sessionCookie,
      'X-CSRF-Token': csrfToken,
      'Content-Type': 'application/json',
    };

    const bonusRes = await harness.app.request('/api/admin/word-review', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ word: 'alasi', decision: 'bonus' }),
    });
    expect(bonusRes.status).toBe(200);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    resetPlayerAuthRateLimits();
    await harness.destroy();
  });

  async function initPlayer(): Promise<{ playerId: number; token: string }> {
    const res = await harness.app.request('/api/player/auth/init', { method: 'POST' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { player_id: number; token: string };
    return { playerId: body.player_id, token: body.token };
  }

  const sendWebhook = (payload: object, sig?: string) => {
    const body = JSON.stringify(payload);
    return harness.app.request('/api/supporter/webhook/demo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sanakenno-signature': sig ?? signWebhook(body),
      },
      body,
    });
  };

  it('migrates players.supporter_since and player_payments directly on a legacy DB', async () => {
    const legacySqlite = new SQLite(':memory:');
    const legacyDb = new Kysely<Database>({
      dialect: new SqliteDialect({ database: legacySqlite }),
    });
    try {
      await sql`
        CREATE TABLE players (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          player_key_hash TEXT NOT NULL UNIQUE,
          preferences     TEXT,
          created_at      TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `.execute(legacyDb);
      await sql`INSERT INTO players (player_key_hash) VALUES ('legacy-key-hash')`.execute(legacyDb);

      const migration = ASYNC_MIGRATIONS.find((m) => m.version === '0021-player-supporter');
      expect(migration).toBeDefined();
      await migration!.up(legacyDb);

      const tables = await legacyDb.introspection.getTables();
      const payments = tables.find((t) => t.name === 'player_payments');
      const players = tables.find((t) => t.name === 'players');
      expect(payments).toBeDefined();
      expect(players?.columns.some((c) => c.name === 'supporter_since')).toBe(true);
      const row = await legacyDb
        .selectFrom('players')
        .select(['player_key_hash', 'supporter_since'])
        .executeTakeFirstOrThrow();
      expect(row).toEqual({ player_key_hash: 'legacy-key-hash', supporter_since: null });
    } finally {
      await legacyDb.destroy();
    }
  });

  it('gates perks per player and unlocks themes, bonus words, extra-words sync, and Pikakenno archive after demo checkout', async () => {
    const supporter = await initPlayer();
    const regular = await initPlayer();

    // Unauthenticated & non-supporter are locked
    const anonStatus = await (await harness.app.request('/api/supporter')).json();
    expect(anonStatus).toEqual({
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: true,
      supporter_since: null,
    });
    expect(
      (
        await harness.app.request('/api/supporter/bonus-words/1', {
          headers: { Authorization: `Bearer ${regular.token}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await harness.app.request('/api/quick-game?date=2026-12-31', {
          headers: { Authorization: `Bearer ${regular.token}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await harness.app.request('/api/player/sync/extra-words', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${regular.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ puzzles: [] }),
        })
      ).status,
    ).toBe(403);

    // Checkout returns a player-bound staging demo token
    const checkoutRes = await harness.app.request('/api/supporter/checkout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supporter.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ return_path: '/pikakenno' }),
    });
    expect(checkoutRes.status).toBe(200);
    const checkout = (await checkoutRes.json()) as { checkout_url: string; demo_token: string };
    expect(checkout.checkout_url).toContain('/pikakenno');
    expect(checkout.demo_token).toBeTruthy();

    // Another player cannot redeem someone else's demo token
    const wrongPlayerRes = await harness.app.request('/api/supporter/demo-complete', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regular.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token: checkout.demo_token }),
    });
    expect(wrongPlayerRes.status).toBe(400);

    // Owner completes demo checkout
    const completeRes = await harness.app.request('/api/supporter/demo-complete', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supporter.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token: checkout.demo_token }),
    });
    expect(completeRes.status).toBe(200);

    // Supporter now gets unlocked=true, themes_locked=false, bonus words, sync, and archive
    const supStatus = (await (
      await harness.app.request('/api/supporter', {
        headers: { Authorization: `Bearer ${supporter.token}` },
      })
    ).json()) as { unlocked: boolean; themes_locked: boolean; supporter_since: string | null };
    expect(supStatus.unlocked).toBe(true);
    expect(supStatus.themes_locked).toBe(false);
    expect(supStatus.supporter_since).toBeTruthy();

    const bonusRes = await harness.app.request('/api/supporter/bonus-words/1', {
      headers: { Authorization: `Bearer ${supporter.token}` },
    });
    expect(bonusRes.status).toBe(200);
    expect(((await bonusRes.json()) as { word_hashes: string[] }).word_hashes).toEqual([
      hashWord('alasi'),
    ]);

    const archiveRes = await harness.app.request('/api/quick-game?date=2026-12-31', {
      headers: { Authorization: `Bearer ${supporter.token}` },
    });
    expect(archiveRes.status).toBe(200);

    const syncRes = await harness.app.request('/api/player/sync/extra-words', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supporter.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        puzzles: [{ game: 'sanakenno', puzzle_number: 1, words: ['alasi'] }],
      }),
    });
    expect(syncRes.status).toBe(200);
    expect(await syncRes.json()).toEqual({
      puzzles: [{ game: 'sanakenno', puzzle_number: 1, words: ['alasi'] }],
    });

    // Regular player stays locked
    const regStatus = (await (
      await harness.app.request('/api/supporter', {
        headers: { Authorization: `Bearer ${regular.token}` },
      })
    ).json()) as { unlocked: boolean; themes_locked: boolean };
    expect(regStatus.unlocked).toBe(false);
    expect(regStatus.themes_locked).toBe(true);
  });

  it('strictly refuses DemoPaymentProvider in real production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_ENV', '');
    vi.stubEnv('PAYMENT_PROVIDER', 'demo');

    const player = await initPlayer();
    const status = await (await harness.app.request('/api/supporter')).json();
    expect(status).toEqual({
      unlocked: false,
      quick_game: true,
      themes_locked: false,
      checkout_available: false,
      supporter_since: null,
    });

    const checkoutRes = await harness.app.request('/api/supporter/checkout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${player.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    expect(checkoutRes.status).toBe(503);

    const demoCompleteRes = await harness.app.request('/api/supporter/demo-complete', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${player.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token: 'anything' }),
    });
    expect(demoCompleteRes.status).toBe(404);
  });

  it('verifies webhook signatures, handles duplicate deliveries idempotently, and revokes on refund only when no other payment exists', async () => {
    const player = await initPlayer();
    const badSig = await sendWebhook(
      { event_id: 'pay_1', player_id: player.playerId, status: 'completed' },
      'deadbeef',
    );
    expect(badSig.status).toBe(401);

    // First payment completes and is idempotent on replay
    expect(
      (
        await sendWebhook({
          event_id: 'pay_1',
          player_id: player.playerId,
          status: 'completed',
          amount_cents: 500,
          currency: 'EUR',
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await sendWebhook({
          event_id: 'pay_1',
          player_id: player.playerId,
          status: 'completed',
          amount_cents: 500,
          currency: 'EUR',
        })
      ).status,
    ).toBe(200);

    const rows = await harness.db
      .selectFrom('player_payments')
      .selectAll()
      .where('player_id', '=', player.playerId)
      .execute();
    expect(rows).toHaveLength(1);

    const rowAfter1 = await harness.db
      .selectFrom('players')
      .select('supporter_since')
      .where('id', '=', player.playerId)
      .executeTakeFirst();
    expect(rowAfter1?.supporter_since).toBeTruthy();

    // Second completed payment keeps supporter active even if first is refunded
    expect(
      (await sendWebhook({ event_id: 'pay_2', player_id: player.playerId, status: 'completed' }))
        .status,
    ).toBe(200);
    expect(
      (await sendWebhook({ event_id: 'pay_1', player_id: player.playerId, status: 'refunded' }))
        .status,
    ).toBe(200);
    expect(
      (
        await harness.db
          .selectFrom('players')
          .select('supporter_since')
          .where('id', '=', player.playerId)
          .executeTakeFirst()
      )?.supporter_since,
    ).toBeTruthy();

    // Refunding the last completed payment clears supporter_since
    expect(
      (await sendWebhook({ event_id: 'pay_2', player_id: player.playerId, status: 'refunded' }))
        .status,
    ).toBe(200);
    expect(
      (
        await harness.db
          .selectFrom('players')
          .select('supporter_since')
          .where('id', '=', player.playerId)
          .executeTakeFirst()
      )?.supporter_since,
    ).toBeNull();
  });

  it('preserves supporter entitlement when pairing in both directions', async () => {
    const supporter = await initPlayer();
    const regular = await initPlayer();

    const checkout = (await (
      await harness.app.request('/api/supporter/checkout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${supporter.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    ).json()) as { demo_token: string };
    await harness.app.request('/api/supporter/demo-complete', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supporter.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: checkout.demo_token }),
    });

    // Direction 1: regular device links into supporter's ticket -> receives supporter token
    const supTicket = (await (
      await harness.app.request('/api/player/auth/transfer/ticket', {
        method: 'POST',
        headers: { Authorization: `Bearer ${supporter.token}` },
      })
    ).json()) as { ticket: string };
    const link1Res = await harness.app.request('/api/player/auth/transfer/use', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regular.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token: supTicket.ticket, puzzle_states: [] }),
    });
    expect(link1Res.status).toBe(200);
    const link1 = (await link1Res.json()) as { token: string };
    const status1 = (await (
      await harness.app.request('/api/supporter', {
        headers: { Authorization: `Bearer ${link1.token}` },
      })
    ).json()) as { unlocked: boolean };
    expect(status1.unlocked).toBe(true);

    // Direction 2: supporter device links into a brand new non-supporter's ticket -> carries supporter over
    const other = await initPlayer();
    const otherTicket = (await (
      await harness.app.request('/api/player/auth/transfer/ticket', {
        method: 'POST',
        headers: { Authorization: `Bearer ${other.token}` },
      })
    ).json()) as { ticket: string };
    const link2Res = await harness.app.request('/api/player/auth/transfer/use', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supporter.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token: otherTicket.ticket, puzzle_states: [] }),
    });
    expect(link2Res.status).toBe(200);
    const link2 = (await link2Res.json()) as { token: string; player_id: number };
    expect(link2.player_id).toBe(other.playerId);

    const status2 = (await (
      await harness.app.request('/api/supporter', {
        headers: { Authorization: `Bearer ${link2.token}` },
      })
    ).json()) as { unlocked: boolean };
    expect(status2.unlocked).toBe(true);

    // Original player's entitlement moved with the payment instead of duplicating
    const oldSupporterRow = await harness.db
      .selectFrom('players')
      .select('supporter_since')
      .where('id', '=', supporter.playerId)
      .executeTakeFirst();
    expect(oldSupporterRow?.supporter_since).toBeNull();

    // Look up transferred payment ID to test replay mismatch & refund-after-pairing
    const payment = await harness.db
      .selectFrom('player_payments')
      .select(['provider_payment_id', 'player_id'])
      .where('player_id', '=', other.playerId)
      .executeTakeFirstOrThrow();

    const replay = await sendWebhook({
      event_id: payment.provider_payment_id,
      player_id: regular.playerId,
      status: 'completed',
    });
    expect(replay.status).toBe(200);
    const bystander = await harness.db
      .selectFrom('players')
      .select('supporter_since')
      .where('id', '=', regular.playerId)
      .executeTakeFirst();
    expect(bystander?.supporter_since).toBeNull();

    // Refund webhook carrying original playerId still revokes the paired owner
    const refund = await sendWebhook({
      event_id: payment.provider_payment_id,
      player_id: supporter.playerId,
      status: 'refunded',
    });
    expect(refund.status).toBe(200);
    const afterRefund = (await (
      await harness.app.request('/api/supporter', {
        headers: { Authorization: `Bearer ${link2.token}` },
      })
    ).json()) as { unlocked: boolean };
    expect(afterRefund.unlocked).toBe(false);
  });
});

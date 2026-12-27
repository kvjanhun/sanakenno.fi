import { pathToFileURL } from 'node:url';
import { sql, type Kysely, type Selectable } from 'kysely';
import {
  checkpointAndDestroyDb,
  initDb,
  runImmediateTransactionWithRetry,
} from '../packages/server/src/db/connection.js';
import type { Database, PlayerPuzzleStatesTable } from '../packages/server/src/db/schema.js';
import { mergeTwoStates, parseJsonArray, type StateRowData } from './dedup-merge-states.js';

/** Rows per write statement, so that a large player fits Turso's 5-second transaction limit. */
const WRITE_CHUNK_SIZE = 50;

export interface PuzzleStartFingerprint {
  player_id: number;
  puzzle_number: number;
  started_at: number;
  found_words: string;
}

export interface CloneScan {
  clusters: number[][];
  /** Pairs tied by one start time alone, whose words do not back it up. Never merged. */
  unconfirmedPairs: Array<[number, number]>;
}

export interface ClonedClusterPlan {
  canonicalPlayerId: number;
  duplicatePlayerIds: number[];
  memberPlayerIds: number[];
  duplicateStates: number;
}

export interface DedupReport {
  clusters: ClonedClusterPlan[];
  unconfirmedPairs: Array<[number, number]>;
  duplicatePlayersRemoved: number;
  duplicateStatesMerged: number;
  sessionsRepointed: number;
  applied: boolean;
}

/** True when the shorter word list is not empty and the longer one contains all of it. */
function oneContainsTheOther(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  return small.size > 0 && [...small].every((word) => large.has(word));
}

/**
 * Group player IDs by exact 13-digit millisecond `(puzzle_number, started_at)` matches.
 * Two players belong together when at least two puzzles match. A single match can be a coincidence,
 * so it counts only when one player's words in that puzzle contain the other's.
 */
export function findClonedPlayerClusters(rows: readonly PuzzleStartFingerprint[]): CloneScan {
  const parent = new Map<number, number>();
  const find = (id: number): number => {
    let cur = id;
    while ((parent.get(cur) ?? cur) !== cur) cur = parent.get(cur)!;
    return cur;
  };

  const byStart = new Map<string, PuzzleStartFingerprint[]>();
  for (const row of rows) {
    if (!Number.isFinite(row.started_at) || row.started_at < 1_000_000_000_000) continue;
    const key = `${row.puzzle_number}:${row.started_at}`;
    byStart.set(key, [...(byStart.get(key) ?? []), row]);
  }

  const pairs = new Map<string, { ids: [number, number]; matches: number; contained: boolean }>();
  for (const group of byStart.values()) {
    if (group.length < 2) continue;
    const members = group
      .map((row) => ({ id: row.player_id, words: new Set(parseJsonArray(row.found_words)) }))
      .sort((a, b) => a.id - b.id);
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        const [a, b] = [members[i]!, members[j]!];
        const key = `${a.id}:${b.id}`;
        const pair = pairs.get(key) ?? { ids: [a.id, b.id], matches: 0, contained: false };
        pair.matches += 1;
        pair.contained ||= oneContainsTheOther(a.words, b.words);
        pairs.set(key, pair);
      }
    }
  }

  const unconfirmed: Array<[number, number]> = [];
  for (const { ids, matches, contained } of pairs.values()) {
    if (matches < 2 && !contained) {
      unconfirmed.push(ids);
      continue;
    }
    const [a, b] = [find(ids[0]), find(ids[1])];
    parent.set(Math.max(a, b), Math.min(a, b));
  }

  const groups = new Map<number, number[]>();
  for (const id of new Set([...pairs.values()].flatMap((pair) => pair.ids))) {
    const root = find(id);
    groups.set(root, [...(groups.get(root) ?? []), id]);
  }

  return {
    clusters: [...groups.values()]
      .filter((group) => group.length > 1)
      .map((group) => group.sort((a, b) => a - b))
      .sort((a, b) => a[0]! - b[0]!),
    unconfirmedPairs: unconfirmed.filter(([a, b]) => find(a) !== find(b)),
  };
}

function toStateRow(r: Selectable<PlayerPuzzleStatesTable>): StateRowData {
  return {
    player_id: Number(r.player_id),
    puzzle_number: Number(r.puzzle_number),
    found_words: r.found_words,
    score: Number(r.score),
    hints_unlocked: r.hints_unlocked,
    started_at: Number(r.started_at),
    total_paused_ms: Number(r.total_paused_ms),
    score_before_hints: r.score_before_hints !== null ? Number(r.score_before_hints) : null,
    revealed: Number(r.revealed),
    date: r.date,
    max_score: Number(r.max_score),
    is_daily: Number(r.is_daily),
    played_at_date: r.played_at_date,
    elapsed_ms: Number(r.elapsed_ms),
    frozen_stats_json: r.frozen_stats_json,
    updated_at: r.updated_at,
  };
}

interface PlayerRows {
  states: StateRowData[];
  sessions: Array<{ player_id: number; expires_at: string }>;
}

/** Read the progress and sessions of the given players, or of everyone. */
async function readPlayerRows(
  db: Kysely<Database>,
  playerIds?: readonly number[],
): Promise<PlayerRows> {
  let states = db.selectFrom('player_puzzle_states').selectAll();
  let sessions = db.selectFrom('player_sessions').select(['player_id', 'expires_at']);
  if (playerIds) {
    states = states.where('player_id', 'in', playerIds);
    sessions = sessions.where('player_id', 'in', playerIds);
  }
  return {
    states: (await states.execute()).map(toStateRow),
    sessions: (await sessions.execute()).map((s) => ({ ...s, player_id: Number(s.player_id) })),
  };
}

interface ClusterMerge {
  plan: ClonedClusterPlan;
  activeSessionsToMove: number;
  /** Merged rows that differ from what the kept player already has. */
  changedStates: StateRowData[];
}

function planCluster(memberIds: readonly number[], rows: PlayerRows): ClusterMerge {
  const nowMs = Date.now();
  const members = memberIds.map((id) => {
    const expiries = rows.sessions
      .filter((s) => s.player_id === id)
      .map((s) =>
        Date.parse(
          s.expires_at.includes('T') ? s.expires_at : `${s.expires_at.replace(' ', 'T')}Z`,
        ),
      )
      .filter((ms) => ms > nowMs);
    return {
      id,
      states: rows.states.filter((s) => s.player_id === id),
      activeSessions: expiries.length,
      latestExpiry: Math.max(0, ...expiries),
    };
  });
  members.sort(
    (a, b) =>
      b.activeSessions - a.activeSessions ||
      b.latestExpiry - a.latestExpiry ||
      b.states.length - a.states.length ||
      b.id - a.id,
  );

  const [kept, ...duplicates] = members;
  const keptId = kept!.id;
  const before = new Map(kept!.states.map((s) => [s.puzzle_number, JSON.stringify(s)]));
  const merged = new Map<number, StateRowData>();
  let totalRows = 0;
  for (const member of [...members].sort((a, b) => a.id - b.id)) {
    for (const row of member.states) {
      totalRows += 1;
      const existing = merged.get(row.puzzle_number);
      merged.set(
        row.puzzle_number,
        existing ? mergeTwoStates(existing, row) : { ...row, player_id: keptId },
      );
    }
  }

  return {
    plan: {
      canonicalPlayerId: keptId,
      duplicatePlayerIds: duplicates.map((d) => d.id),
      memberPlayerIds: [...memberIds],
      duplicateStates: totalRows - merged.size,
    },
    activeSessionsToMove: duplicates.reduce((sum, d) => sum + d.activeSessions, 0),
    changedStates: [...merged.values()].filter(
      (s) => before.get(s.puzzle_number) !== JSON.stringify(s),
    ),
  };
}

async function applyCluster(trx: Kysely<Database>, merge: ClusterMerge): Promise<void> {
  const { canonicalPlayerId: keptId, duplicatePlayerIds } = merge.plan;

  for (let i = 0; i < merge.changedStates.length; i += WRITE_CHUNK_SIZE) {
    await trx
      .insertInto('player_puzzle_states')
      .values(merge.changedStates.slice(i, i + WRITE_CHUNK_SIZE))
      .onConflict((oc) =>
        oc.columns(['player_id', 'puzzle_number']).doUpdateSet((eb) => ({
          found_words: eb.ref('excluded.found_words'),
          score: eb.ref('excluded.score'),
          hints_unlocked: eb.ref('excluded.hints_unlocked'),
          started_at: eb.ref('excluded.started_at'),
          total_paused_ms: eb.ref('excluded.total_paused_ms'),
          score_before_hints: eb.ref('excluded.score_before_hints'),
          revealed: eb.ref('excluded.revealed'),
          date: eb.ref('excluded.date'),
          max_score: eb.ref('excluded.max_score'),
          is_daily: eb.ref('excluded.is_daily'),
          played_at_date: eb.ref('excluded.played_at_date'),
          elapsed_ms: eb.ref('excluded.elapsed_ms'),
          frozen_stats_json: eb.ref('excluded.frozen_stats_json'),
          updated_at: eb.ref('excluded.updated_at'),
        })),
      )
      .execute();
  }

  for (const table of ['player_sessions', 'player_transfer_tickets', 'player_keys'] as const) {
    await trx
      .updateTable(table)
      .set({ player_id: keptId })
      .where('player_id', 'in', duplicatePlayerIds)
      .execute();
  }

  // A browser may still hold a duplicate's key, so the key has to open the kept player from now on.
  await trx
    .insertInto('player_keys')
    .columns(['key_hash', 'player_id'])
    .expression((eb) =>
      eb
        .selectFrom('players')
        .select(['player_key_hash', sql<number>`${keptId}`.as('player_id')])
        .where('id', 'in', duplicatePlayerIds),
    )
    .execute();

  await trx
    .deleteFrom('player_puzzle_states')
    .where('player_id', 'in', duplicatePlayerIds)
    .execute();
  await trx.deleteFrom('players').where('id', 'in', duplicatePlayerIds).execute();
}

async function assertPlayerKeysTable(db: Kysely<Database>): Promise<void> {
  const found = await sql<{ name: string }>`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'player_keys'
  `.execute(db);
  if (found.rows.length === 0) {
    throw new Error(
      'The player_keys table is missing. Deploy the release that adds it, then run this again.',
    );
  }
}

/**
 * Find players cloned from each other and, with `apply`, merge each group into one player.
 * Every group is read again and merged inside one write transaction, so progress saved after the
 * scan is part of the merge.
 */
export async function runDeduplication(
  db: Kysely<Database>,
  options: { apply?: boolean } = {},
): Promise<DedupReport> {
  const apply = Boolean(options.apply);
  await assertPlayerKeysTable(db);

  const scanned = await readPlayerRows(db);
  const { clusters, unconfirmedPairs } = findClonedPlayerClusters(scanned.states);

  const merges: ClusterMerge[] = [];
  for (const memberIds of clusters) {
    if (!apply) {
      merges.push(planCluster(memberIds, scanned));
      continue;
    }
    const applied = await runImmediateTransactionWithRetry(db, async (trx) => {
      const rows = await readPlayerRows(trx, memberIds);
      const current = findClonedPlayerClusters(rows.states).clusters.map((ids) =>
        planCluster(ids, rows),
      );
      for (const merge of current) await applyCluster(trx, merge);
      return current;
    });
    merges.push(...applied);
  }

  const plans = merges.map((m) => m.plan);
  return {
    clusters: plans,
    unconfirmedPairs,
    duplicatePlayersRemoved: plans.reduce((sum, p) => sum + p.duplicatePlayerIds.length, 0),
    duplicateStatesMerged: plans.reduce((sum, p) => sum + p.duplicateStates, 0),
    sessionsRepointed: merges.reduce((sum, m) => sum + m.activeSessionsToMove, 0),
    applied: apply,
  };
}

async function main() {
  const apply = process.argv.includes('--apply');
  const dbPath = process.env.DB_PATH || process.env.SQLITE_DB_PATH;
  const { db, engine } = await initDb({ ...process.env, DB_PATH: dbPath }, { migrate: false });
  try {
    const report = await runDeduplication(db, { apply });
    console.log(
      JSON.stringify(
        {
          mode: report.applied ? 'APPLY' : 'DRY_RUN',
          engine,
          clusters_found: report.clusters.length,
          duplicate_players_removed: report.duplicatePlayersRemoved,
          duplicate_states_merged: report.duplicateStatesMerged,
          sessions_repointed: report.sessionsRepointed,
          unconfirmed_pairs_skipped: report.unconfirmedPairs,
          clusters: report.clusters,
        },
        null,
        2,
      ),
    );
  } finally {
    await checkpointAndDestroyDb(db, engine);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}

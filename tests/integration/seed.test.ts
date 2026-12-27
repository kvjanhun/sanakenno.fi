import { describe, expect, it } from 'vitest';
import { createDb } from '../../packages/server/src/db/connection.js';
import { seedDatabase } from '../../packages/server/src/db/seed.js';
import {
  addDaysToIsoDate,
  computeDaysRemainingInCycle,
  computePuzzleSlotForDate,
} from '../../packages/server/src/features/puzzle/puzzle-rotation.js';

async function seedOn(today: string) {
  const db = await createDb(':memory:');
  try {
    await seedDatabase(db, today);
    const puzzles = await db.selectFrom('puzzles').selectAll().orderBy('slot').execute();
    const { value: epoch } = await db
      .selectFrom('config')
      .select('value')
      .where('key', '=', 'epoch_date')
      .executeTakeFirstOrThrow();
    const slots = puzzles.map((p) => p.slot);
    return { puzzles, epoch, slots, todaySlot: computePuzzleSlotForDate(slots, epoch, today)! };
  } finally {
    await db.destroy();
  }
}

describe('seedDatabase', () => {
  it('keeps two extreme puzzles and otherwise seeds normal-sized ones', async () => {
    const { puzzles } = await seedOn('2026-12-28');
    const [huge, pangramless, ...normal] = puzzles;

    expect(huge!.word_count).toBeGreaterThan(400);
    expect(pangramless!.pangram_count).toBe(0);
    for (const p of normal) {
      expect(p.word_count, p.letters).toBeGreaterThanOrEqual(25);
      expect(p.word_count, p.letters).toBeLessThanOrEqual(65);
      expect(p.pangram_count, p.letters).toBeGreaterThanOrEqual(1);
      expect(p.pangram_count, p.letters).toBeLessThanOrEqual(5);
    }
  });

  it('opens on a normal puzzle every day of the week, with a week behind and ahead of it', async () => {
    const monday = '2026-12-28';
    const todaySlots: number[] = [];

    for (let day = 0; day < 7; day += 1) {
      const today = addDaysToIsoDate(monday, day);
      const { epoch, slots, todaySlot } = await seedOn(today);
      expect(epoch).toBe('2026-12-21');
      expect(computeDaysRemainingInCycle(slots, epoch, today)).toBeGreaterThan(7);
      todaySlots.push(todaySlot);
    }

    expect(todaySlots).toEqual([8, 9, 10, 11, 12, 13, 14]);
  });
});

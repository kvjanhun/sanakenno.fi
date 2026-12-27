import type { Kysely } from 'kysely';
import type { Database } from '../../packages/server/src/db/schema.js';

/** Wraps `db` so that `write` commits right before its first write transaction opens. */
export function writeBeforeFirstTransaction(
  db: Kysely<Database>,
  write: () => Promise<unknown>,
): Kysely<Database> {
  let done = false;
  return new Proxy(db, {
    get(target, key) {
      if (key === 'transaction' && !done) {
        return () => ({
          execute: async <T>(work: (trx: Kysely<Database>) => Promise<T>) => {
            done = true;
            await write();
            return target.transaction().execute(work);
          },
        });
      }
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === 'function' ? (value.bind(target) as unknown) : value;
    },
  });
}

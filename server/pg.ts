// PostgreSQL connection. Used by Cloudflare (through Hyperdrive), the setup commands and the tests.
import pg from "pg";
import type { Db, Row } from "./core";

// Whole numbers and calendar dates arrive as plain numbers and "YYYY-MM-DD", never as text or shifted dates.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1082, (v: string) => v);

export function wrap(client: Pick<pg.Client, "query">): Db {
  const db: Db = {
    async query<T = Row>(sql: string, params: unknown[] = []) {
      return (await client.query(sql, params)).rows as T[];
    },
    async tx(fn) {
      await client.query("BEGIN");
      try {
        const result = await fn({ query: db.query, tx: (inner) => inner(db) });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    },
  };
  return db;
}

export async function connect(connectionString: string, ssl?: pg.ClientConfig["ssl"]): Promise<{ db: Db; close: () => Promise<void> }> {
  const client = new pg.Client({ connectionString, ...(ssl === undefined ? {} : { ssl }), connectionTimeoutMillis: 10_000, query_timeout: 20_000 });
  await client.connect();
  return { db: wrap(client), close: () => client.end() };
}

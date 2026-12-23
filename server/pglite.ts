// Runs the same server on PGlite, a PostgreSQL that works inside a browser or a test process.
import type { Db, Row } from "./core";

interface Engine {
  query(sql: string, params?: unknown[], options?: unknown): Promise<{ rows: unknown[] }>;
  exec(sql: string): Promise<unknown>;
  transaction<T>(fn: (tx: Omit<Engine, "transaction">) => Promise<T>): Promise<T>;
}
const options = { parsers: { 20: Number, 1082: (v: string) => v } };

export function wrapPglite(engine: Engine): Db & { exec(sql: string): Promise<unknown> } {
  const over = (e: Pick<Engine, "query">): Db => {
    const db: Db = {
      query: async <T = Row>(sql: string, params: unknown[] = []) => (await e.query(sql, params, options)).rows as T[],
      tx: (fn) => fn(db),
    };
    return db;
  };
  return { ...over(engine), tx: (fn) => engine.transaction((tx) => fn(over(tx))), exec: (sql) => engine.exec(sql) };
}

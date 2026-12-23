export interface ToolDb {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query(sql: string, params?: unknown[]): Promise<any[]>;
  exec(sql: string): Promise<unknown>;
}
export function migrate(db: ToolDb, files: { name: string; sql: string }[], log?: (line: string) => void): Promise<number>;
export function backup(db: ToolDb, now?: Date): Promise<Record<string, unknown>>;
export function restore(db: ToolDb, file: unknown): Promise<Record<string, number>>;

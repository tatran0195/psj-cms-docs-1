/* ============================================================
 * SSR SQLite connection helper.
 *
 * This module is STRICTLY for the Node/Bun SSR runner.
 * It is completely hollow in the browser to avoid bundling
 * any native or node:* modules.
 * ============================================================ */

export interface SqliteStatement<TParams extends unknown[] = unknown[], TResult = unknown> {
  all(...params: TParams): TResult[];
  get(...params: TParams): TResult | undefined;
  run(...params: TParams): { changes: number; lastInsertRowid: number | bigint };
}

export interface SqliteDatabase {
  exec(sql: string): void;
  prepare<TParams extends unknown[] = unknown[], TResult = unknown>(sql: string): SqliteStatement<TParams, TResult>;
  transaction<T>(fn: () => T): T;
  close(): void;
}

export async function withSqlite<T>(fn: (db: SqliteDatabase) => T | Promise<T>): Promise<T> {
  if (typeof window !== 'undefined') {
    throw new Error('SQLite native driver requested in browser');
  }

  // Hide Node modules from static analysis
  const dynamicImport = Function('s', 'return import(s)');
  const { DatabaseSync } = await dynamicImport('node:sqlite');
  const { SQLITE_PRAGMAS, SQLITE_MIGRATION } = await import('./schema');

  const path = process.env.PSJ_CMS_DB_PATH || 'cms.db';
  const db = new DatabaseSync(path);
  db.exec(SQLITE_PRAGMAS);

  // Simple one-time init check
  const migrated = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
  if (!migrated) {
    db.exec(SQLITE_MIGRATION);
  }

  try {
    return await fn(db);
  } finally {
    // In a short-lived request we don't necessarily close the pool,
    // but better-sqlite3 DatabaseSync handles persistent connections well.
  }
}

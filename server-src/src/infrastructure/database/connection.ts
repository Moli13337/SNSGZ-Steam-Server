import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { migrateDatabase } from './migrations.js';

export type SqliteDatabase = Database.Database;

export interface DatabaseOptions {
  readonly busyTimeoutMs?: number;
  readonly migrate?: boolean;
}

export function openDatabase(filename: string, options: DatabaseOptions = {}): SqliteDatabase {
  if (filename !== ':memory:') {
    mkdirSync(dirname(resolve(filename)), { recursive: true });
  }

  const db = new Database(filename, { timeout: options.busyTimeoutMs ?? 5_000 });
  db.pragma('foreign_keys = ON');
  db.pragma(`busy_timeout = ${options.busyTimeoutMs ?? 5_000}`);
  db.pragma('synchronous = NORMAL');
  if (filename !== ':memory:') db.pragma('journal_mode = WAL');

  if (options.migrate !== false) migrateDatabase(db);
  return db;
}

export function closeDatabase(db: SqliteDatabase): void {
  if (db.open) db.close();
}

import { AsyncLocalStorage } from 'node:async_hooks';
import type { UnitOfWork } from '../domain/repositories.js';
import type { SqliteDatabase } from '../../../infrastructure/database/connection.js';
import { mapIdentitySqliteError } from './sqlite-error-mapper.js';

const transactionContext = new AsyncLocalStorage<SqliteDatabase>();
const transactionQueues = new WeakMap<SqliteDatabase, Promise<void>>();

export class SqliteUnitOfWork implements UnitOfWork {
  constructor(private readonly db: SqliteDatabase) {}

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    const activeDatabase = transactionContext.getStore();
    if (activeDatabase === this.db) return this.nestedTransaction(work);
    if (activeDatabase) {
      throw new Error('cannot enlist a second SQLite connection in an active unit of work');
    }

    let release!: () => void;
    const previous = transactionQueues.get(this.db) ?? Promise.resolve();
    const current = new Promise<void>(resolve => {
      release = resolve;
    });
    transactionQueues.set(this.db, current);
    await previous;

    try {
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const result = await transactionContext.run(this.db, work);
        this.db.exec('COMMIT');
        return result;
      } catch (error) {
        if (this.db.inTransaction) {
          try {
            this.db.exec('ROLLBACK');
          } catch {
            // Preserve the original failure; SQLite may already have rolled back.
          }
        }
        throw mapError(error);
      }
    } finally {
      release();
    }
  }

  private async nestedTransaction<T>(work: () => Promise<T>): Promise<T> {
    const savepoint = `identity_uow_${process.hrtime.bigint().toString(36)}`;
    this.db.exec(`SAVEPOINT ${savepoint}`);
    try {
      const result = await work();
      this.db.exec(`RELEASE SAVEPOINT ${savepoint}`);
      return result;
    } catch (error) {
      if (this.db.inTransaction) {
        try {
          this.db.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          this.db.exec(`RELEASE SAVEPOINT ${savepoint}`);
        } catch {
          // Preserve the original failure and let the outer transaction decide.
        }
      }
      throw mapError(error);
    }
  }
}

function mapError(error: unknown): unknown {
  const mapped = mapIdentitySqliteError(error);
  return mapped === error ? error : mapped;
}

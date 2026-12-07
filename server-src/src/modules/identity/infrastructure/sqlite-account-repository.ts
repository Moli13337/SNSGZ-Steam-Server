import type { Account } from '../domain/models.js';
import type { AccountRepository } from '../domain/repositories.js';
import type { SqliteDatabase } from '../../../infrastructure/database/connection.js';
import { mapIdentitySqliteError } from './sqlite-error-mapper.js';

interface AccountRow {
  readonly id: number;
  readonly external_id: string;
  readonly created_at: number;
}

export class SqliteAccountRepository implements AccountRepository {
  private readonly findByExternalIdStatement;
  private readonly insertStatement;

  constructor(db: SqliteDatabase) {
    this.findByExternalIdStatement = db.prepare<[string], AccountRow>(
      'SELECT id, external_id, created_at FROM accounts WHERE external_id = ?',
    );
    this.insertStatement = db.prepare<[string, number]>(
      'INSERT INTO accounts (external_id, created_at) VALUES (?, ?) ON CONFLICT(external_id) DO NOTHING',
    );
  }

  async findByExternalId(externalId: string): Promise<Account | null> {
    const row = this.findByExternalIdStatement.get(externalId);
    return row ? toAccount(row) : null;
  }

  async findOrCreate(externalId: string, now: number): Promise<Account> {
    const existing = await this.findByExternalId(externalId);
    if (existing) return existing;

    try {
      this.insertStatement.run(externalId, now);
    } catch (error) {
      const mapped = mapIdentitySqliteError(error);
      if (mapped !== error) throw mapped;
      throw error;
    }

    const account = await this.findByExternalId(externalId);
    if (!account) throw new Error(`account was not persisted: ${externalId}`);
    return account;
  }
}

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    externalId: row.external_id,
    createdAt: row.created_at,
  };
}

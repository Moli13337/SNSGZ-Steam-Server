import { ConflictError } from '../../../shared/errors.js';

export type IdentityConflictReason =
  | 'ACCOUNT_EXTERNAL_ID_CONFLICT'
  | 'ROLE_NAME_TAKEN'
  | 'ROLE_ALREADY_EXISTS'
  | 'IDENTITY_CONFLICT';

export class IdentityConflictError extends ConflictError {
  constructor(
    readonly reason: IdentityConflictReason,
    message: string,
  ) {
    super(message, reason);
    this.name = 'IdentityConflictError';
  }
}

interface SqliteErrorLike {
  readonly code?: unknown;
  readonly message?: unknown;
}

function asSqliteError(error: unknown): SqliteErrorLike | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as SqliteErrorLike;
  return typeof candidate.message === 'string' ? candidate : null;
}

function isUniqueViolation(error: SqliteErrorLike): boolean {
  const code = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message : '';
  return (
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
    (code === 'SQLITE_CONSTRAINT' && /unique constraint failed/i.test(message)) ||
    /unique constraint failed/i.test(message)
  );
}

export function mapIdentitySqliteError(error: unknown): unknown {
  const sqliteError = asSqliteError(error);
  if (!sqliteError || !isUniqueViolation(sqliteError)) return error;

  const message = String(sqliteError.message);
  if (
    /roles\.account_id\s*,\s*roles\.server_id/i.test(message) ||
    /roles_account_server_uq/i.test(message)
  ) {
    return new IdentityConflictError(
      'ROLE_ALREADY_EXISTS',
      'account already has a role on this server',
    );
  }
  if (
    /roles\.server_id\s*,\s*roles\.name/i.test(message) ||
    /roles_server_name_uq/i.test(message)
  ) {
    return new IdentityConflictError('ROLE_NAME_TAKEN', 'role name already exists on this server');
  }
  if (/accounts\.external_id/i.test(message)) {
    return new IdentityConflictError('ACCOUNT_EXTERNAL_ID_CONFLICT', 'account external ID already exists');
  }
  return new IdentityConflictError('IDENTITY_CONFLICT', 'identity record conflicts with an existing record');
}

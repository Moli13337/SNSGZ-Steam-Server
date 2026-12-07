import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  closeDatabase,
  openDatabase,
  type SqliteDatabase,
} from '../src/infrastructure/database/connection.js';
import { migrateDatabase } from '../src/infrastructure/database/migrations.js';
import { SqliteAccountRepository } from '../src/modules/identity/infrastructure/sqlite-account-repository.js';
import { SqliteRoleRepository } from '../src/modules/identity/infrastructure/sqlite-role-repository.js';
import {
  IdentityConflictError,
  type IdentityConflictReason,
} from '../src/modules/identity/infrastructure/sqlite-error-mapper.js';
import { SqliteUnitOfWork } from '../src/modules/identity/infrastructure/sqlite-unit-of-work.js';

describe('SQLite identity infrastructure', () => {
  let directory: string;
  let filename: string;
  let db: SqliteDatabase | undefined;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'snsgz-identity-'));
    filename = join(directory, 'identity.sqlite');
    db = openDatabase(filename);
  });

  afterEach(() => {
    if (db?.open) closeDatabase(db);
    db = undefined;
    rmSync(directory, { recursive: true, force: true });
  });

  function database(): SqliteDatabase {
    if (!db) throw new Error('database is not open');
    return db;
  }

  function reopen(): void {
    closeDatabase(database());
    db = openDatabase(filename);
  }

  function repositories() {
    const current = database();
    return {
      accounts: new SqliteAccountRepository(current),
      roles: new SqliteRoleRepository(current),
      unitOfWork: new SqliteUnitOfWork(current),
    };
  }

  async function expectConflict(
    promise: Promise<unknown>,
    reason: IdentityConflictReason,
  ): Promise<void> {
    await expect(promise).rejects.toMatchObject({
      name: 'IdentityConflictError',
      reason,
      code: reason,
    } satisfies Partial<IdentityConflictError>);
  }

  it('supports :memory: and enables SQLite pragmas', () => {
    const memory = openDatabase(':memory:');
    try {
      expect(memory.memory).toBe(true);
      expect(memory.pragma('foreign_keys', { simple: true })).toBe(1);
      expect(memory.pragma('busy_timeout', { simple: true })).toBeGreaterThan(0);
    } finally {
      closeDatabase(memory);
    }

    expect(database().pragma('journal_mode', { simple: true })).toBe('wal');
  });

  it('applies migrations repeatedly and after reopening', () => {
    migrateDatabase(database());
    migrateDatabase(database());

    const versions = database()
      .prepare<[], { version: number }>('SELECT version FROM schema_migrations ORDER BY version')
      .all();
    expect(versions).toEqual([{ version: 1 }]);

    reopen();
    migrateDatabase(database());
    const tables = database()
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      )
      .all()
      .map(row => row.name);
    expect(tables).toEqual(
      expect.arrayContaining(['schema_migrations', 'accounts', 'roles', 'role_attributes']),
    );
    expect(database().prepare('SELECT COUNT(*) AS count FROM roles').get()).toEqual({ count: 0 });
  });

  it('findOrCreate is idempotent and restores accounts after reopen', async () => {
    const first = await repositories().accounts.findOrCreate('steam-76561198000000001', 1000);
    const second = await repositories().accounts.findOrCreate('steam-76561198000000001', 2000);

    expect(second).toEqual(first);
    expect(first).toMatchObject({ externalId: 'steam-76561198000000001', createdAt: 1000 });
    expect(await repositories().accounts.findByExternalId('missing')).toBeNull();

    reopen();
    expect(await repositories().accounts.findByExternalId(first.externalId)).toEqual(first);
    expect(await repositories().accounts.findOrCreate(first.externalId, 3000)).toEqual(first);
  });

  it('synchronizes role level and combat columns with initial attributes', async () => {
    const { accounts, roles } = repositories();
    const account = await accounts.findOrCreate('template', 1000);
    const role = await roles.create({
      accountId: account.id,
      serverId: 1,
      name: 'Maxed',
      sex: 1,
      now: 2000,
      initialAttributes: { 1: 999, 2: 0, 3: 1, 4: 999_999, 5: 999_999 },
    });
    expect(role).toMatchObject({ level: 999, exp: 0, combatPower: 999_999 });
    const row = database().prepare(
      'SELECT level, exp, combat_power FROM roles WHERE id = ?',
    ).get(role.id);
    expect(row).toEqual({ level: 999, exp: 0, combat_power: 999_999 });
  });

  it('allows only one role name per server, including concurrent creation', async () => {
    const { accounts, roles } = repositories();
    const firstAccount = await accounts.findOrCreate('account-a', 1000);
    const secondAccount = await accounts.findOrCreate('account-b', 1000);
    const input = (accountId: number) => ({
      accountId,
      serverId: 101,
      name: 'SameName',
      sex: 1,
      now: 2000,
      initialAttributes: { 1: 10, 2: 20.5 },
    });

    const results = await Promise.allSettled([
      roles.create(input(firstAccount.id)),
      roles.create(input(secondAccount.id)),
    ]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find(result => result.status === 'rejected');
    expect(rejected).toBeDefined();
    if (rejected?.status === 'rejected') {
      expect(rejected.reason).toBeInstanceOf(IdentityConflictError);
      expect(rejected.reason).toMatchObject({ reason: 'ROLE_NAME_TAKEN' });
    }

    expect(await roles.findByName(101, 'SameName')).not.toBeNull();
    expect(await roles.findByName(102, 'SameName')).toBeNull();
    expect(
      database().prepare('SELECT COUNT(*) AS count FROM roles WHERE server_id = 101').get(),
    ).toEqual({ count: 1 });

    const thirdAccount = await accounts.findOrCreate('account-c', 1000);
    await expectConflict(roles.create(input(thirdAccount.id)), 'ROLE_NAME_TAKEN');
    expect(await roles.findByAccountAndServer(thirdAccount.id, 101)).toBeNull();
  });

  it('rejects a second role for the same account and server without partial rows', async () => {
    const { accounts, roles } = repositories();
    const account = await accounts.findOrCreate('account-one', 1000);
    const created = await roles.create({
      accountId: account.id,
      serverId: 201,
      name: 'First',
      sex: 2,
      now: 2000,
      initialAttributes: {},
    });

    await expectConflict(
      roles.create({
        accountId: account.id,
        serverId: 201,
        name: 'Second',
        sex: 1,
        now: 3000,
        initialAttributes: { 99: 1 },
      }),
      'ROLE_ALREADY_EXISTS',
    );

    expect((await roles.findByAccountAndServer(account.id, 201))?.id).toBe(created.id);
    expect(database().prepare('SELECT COUNT(*) AS count FROM role_attributes').get()).toEqual({
      count: 0,
    });

    const otherServer = await roles.create({
      accountId: account.id,
      serverId: 202,
      name: 'OtherServer',
      sex: 1,
      now: 3000,
      initialAttributes: {},
    });
    expect(otherServer.serverId).toBe(202);
  });

  it('allows only one role per account and server under concurrent creation', async () => {
    const { accounts, roles } = repositories();
    const account = await accounts.findOrCreate('account-concurrent', 1000);
    const create = (name: string) =>
      roles.create({
        accountId: account.id,
        serverId: 203,
        name,
        sex: 1,
        now: 2000,
        initialAttributes: { 1: 1 },
      });

    const results = await Promise.allSettled([create('ConcurrentA'), create('ConcurrentB')]);
    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof create>>> =>
        result.status === 'fulfilled',
    );
    const rejected = results.filter(result => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toMatchObject({ reason: 'ROLE_ALREADY_EXISTS' });
    expect(await roles.findByAccountAndServer(account.id, 203)).not.toBeNull();
    expect(
      database()
        .prepare('SELECT COUNT(*) AS count FROM roles WHERE account_id = ? AND server_id = ?')
        .get(account.id, 203),
    ).toEqual({ count: 1 });
  });

  it('persists every role field and numeric attributes through save and reopen', async () => {
    const { accounts, roles } = repositories();
    const account = await accounts.findOrCreate('account-details', 1000);
    const created = await roles.create({
      accountId: account.id,
      serverId: 301,
      name: 'Before',
      sex: 1,
      now: 2000,
      initialAttributes: { 1: 100, 2: 1.25 },
    });

    const role = (await roles.findByAccountAndServer(account.id, 301))!;
    Object.assign(role, {
      name: 'After',
      sex: 2,
      level: 60,
      exp: 123456,
      combatPower: 98765,
      headId: 11,
      headFrameId: 12,
      titleId: 13,
      titleName: 'Title',
      bodyId: 14,
      vipLevel: 8,
      guideState: 7,
      birthdayYear: 1998,
      birthdayMonth: 6,
      birthdayDay: 15,
      updatedAt: 4000,
      lastLoginAt: 5000,
      attributes: { 1: 150, 3: 3.5, 4: 0 },
    });
    await roles.save(role);

    const saved = await roles.findByName(301, 'After');
    expect(saved).toEqual(role);
    expect(saved?.attributes).toEqual({ 1: 150, 3: 3.5, 4: 0 });
    expect(saved?.createdAt).toBe(created.createdAt);

    reopen();
    const restored = await repositories().roles.findByAccountAndServer(account.id, 301);
    expect(restored).toEqual(role);
    expect(restored?.attributes).toEqual({ 1: 150, 3: 3.5, 4: 0 });
  });

  it('rolls back account and role writes when a transaction fails', async () => {
    const { accounts, roles, unitOfWork } = repositories();

    await expect(
      unitOfWork.transaction(async () => {
        const account = await accounts.findOrCreate('rolled-back-account', 1000);
        await roles.create({
          accountId: account.id,
          serverId: 401,
          name: 'RolledBack',
          sex: 1,
          now: 2000,
          initialAttributes: { 1: 999 },
        });
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');

    expect(await accounts.findByExternalId('rolled-back-account')).toBeNull();
    expect(await roles.findByName(401, 'RolledBack')).toBeNull();
    expect(database().prepare('SELECT COUNT(*) AS count FROM accounts').get()).toEqual({ count: 0 });
    expect(database().prepare('SELECT COUNT(*) AS count FROM roles').get()).toEqual({ count: 0 });
    expect(database().prepare('SELECT COUNT(*) AS count FROM role_attributes').get()).toEqual({
      count: 0,
    });
    expect(database().inTransaction).toBe(false);

    const account = await accounts.findOrCreate('committed-account', 3000);
    const committed = await unitOfWork.transaction(async () => {
      return roles.create({
        accountId: account.id,
        serverId: 402,
        name: 'Committed',
        sex: 1,
        now: 4000,
        initialAttributes: { 7: 7.5 },
      });
    });
    expect((await roles.findByAccountAndServer(account.id, 402))?.id).toBe(committed.id);
  });

  it('converts unique violations inside an explicit unit of work', async () => {
    const { accounts, roles, unitOfWork } = repositories();
    const first = await accounts.findOrCreate('uow-first', 1000);
    const second = await accounts.findOrCreate('uow-second', 1000);
    await roles.create({
      accountId: first.id,
      serverId: 501,
      name: 'Taken',
      sex: 1,
      now: 2000,
      initialAttributes: {},
    });

    await expectConflict(
      unitOfWork.transaction(async () => {
        await roles.create({
          accountId: second.id,
          serverId: 501,
          name: 'Taken',
          sex: 1,
          now: 2000,
          initialAttributes: {},
        });
      }),
      'ROLE_NAME_TAKEN',
    );
    expect(database().inTransaction).toBe(false);
    expect(await roles.findByAccountAndServer(second.id, 501)).toBeNull();
  });
});

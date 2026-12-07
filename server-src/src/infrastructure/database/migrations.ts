import type BetterSqlite3 from 'better-sqlite3';

type Database = BetterSqlite3.Database;

interface Migration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'identity',
    sql: `
      CREATE TABLE accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        external_id TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE roles (
        id TEXT PRIMARY KEY,
        account_id INTEGER NOT NULL,
        server_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        sex INTEGER NOT NULL,
        level INTEGER NOT NULL,
        exp INTEGER NOT NULL,
        combat_power INTEGER NOT NULL,
        head_id INTEGER NOT NULL,
        head_frame_id INTEGER NOT NULL,
        title_id INTEGER NOT NULL,
        title_name TEXT NOT NULL,
        body_id INTEGER NOT NULL,
        vip_level INTEGER NOT NULL,
        guide_state INTEGER NOT NULL,
        birthday_year INTEGER NOT NULL,
        birthday_month INTEGER NOT NULL,
        birthday_day INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_login_at INTEGER NOT NULL,
        CONSTRAINT roles_account_server_uq UNIQUE (account_id, server_id),
        CONSTRAINT roles_server_name_uq UNIQUE (server_id, name),
        CONSTRAINT roles_account_fk FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT
      );

      CREATE TABLE role_attributes (
        role_id TEXT NOT NULL,
        "key" INTEGER NOT NULL,
        value REAL NOT NULL,
        PRIMARY KEY (role_id, "key"),
        CONSTRAINT role_attributes_role_fk FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
      );
    `,
  },
];

interface AppliedMigrationRow {
  readonly version: number;
}

export function migrateDatabase(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const appliedRows = db
    .prepare<[], AppliedMigrationRow>('SELECT version FROM schema_migrations')
    .all();
  const appliedVersions = new Set(appliedRows.map(row => row.version));

  const findVersion = db.prepare<[number], AppliedMigrationRow>(
    'SELECT version FROM schema_migrations WHERE version = ?',
  );

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) continue;

    const apply = db.transaction(() => {
      // Recheck after BEGIN IMMEDIATE: another connection may have migrated first.
      if (findVersion.get(migration.version)) return;
      db.exec(migration.sql);
      db.prepare<[number, string, number]>(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(migration.version, migration.name, Date.now());
    });
    apply.immediate();
  }
}

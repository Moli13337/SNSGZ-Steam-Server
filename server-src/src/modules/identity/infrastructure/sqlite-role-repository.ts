import { randomUUID } from 'node:crypto';
import type { CreateRoleInput, Role } from '../domain/models.js';
import type { RoleRepository } from '../domain/repositories.js';
import type { SqliteDatabase } from '../../../infrastructure/database/connection.js';
import { mapIdentitySqliteError } from './sqlite-error-mapper.js';

interface RoleRow {
  readonly id: string;
  readonly account_id: number;
  readonly server_id: number;
  readonly name: string;
  readonly sex: number;
  readonly level: number;
  readonly exp: number;
  readonly combat_power: number;
  readonly head_id: number;
  readonly head_frame_id: number;
  readonly title_id: number;
  readonly title_name: string;
  readonly body_id: number;
  readonly vip_level: number;
  readonly guide_state: number;
  readonly birthday_year: number;
  readonly birthday_month: number;
  readonly birthday_day: number;
  readonly created_at: number;
  readonly updated_at: number;
  readonly last_login_at: number;
}

interface AttributeRow {
  readonly key: number;
  readonly value: number;
}

interface RoleInsertParameters {
  readonly id: string;
  readonly accountId: number;
  readonly serverId: number;
  readonly name: string;
  readonly sex: number;
  readonly level: number;
  readonly exp: number;
  readonly combatPower: number;
  readonly headId: number;
  readonly headFrameId: number;
  readonly titleId: number;
  readonly titleName: string;
  readonly bodyId: number;
  readonly vipLevel: number;
  readonly guideState: number;
  readonly birthdayYear: number;
  readonly birthdayMonth: number;
  readonly birthdayDay: number;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly lastLoginAt: number;
}

type RoleUpdateParameters = Omit<
  RoleInsertParameters,
  'accountId' | 'serverId' | 'createdAt'
>;

const ROLE_COLUMNS = `
  id, account_id, server_id, name, sex, level, exp, combat_power,
  head_id, head_frame_id, title_id, title_name, body_id, vip_level,
  guide_state, birthday_year, birthday_month, birthday_day,
  created_at, updated_at, last_login_at
`;

export class SqliteRoleRepository implements RoleRepository {
  private readonly findByAccountAndServerStatement;
  private readonly findByNameStatement;
  private readonly findByIdStatement;
  private readonly attributesStatement;
  private readonly insertRoleStatement;
  private readonly updateRoleStatement;
  private readonly deleteAttributesStatement;
  private readonly insertAttributeStatement;
  private readonly createTransaction;
  private readonly saveTransaction;

  constructor(db: SqliteDatabase) {
    this.findByIdStatement = db.prepare<[string], RoleRow>(
      `SELECT ${ROLE_COLUMNS} FROM roles WHERE id = ?`,
    );
    this.findByAccountAndServerStatement = db.prepare<[number, number], RoleRow>(
      `SELECT ${ROLE_COLUMNS} FROM roles WHERE account_id = ? AND server_id = ?`,
    );
    this.findByNameStatement = db.prepare<[number, string], RoleRow>(
      `SELECT ${ROLE_COLUMNS} FROM roles WHERE server_id = ? AND name = ?`,
    );
    this.attributesStatement = db.prepare<[string], AttributeRow>(
      'SELECT "key", value FROM role_attributes WHERE role_id = ? ORDER BY "key"',
    );
    this.insertRoleStatement = db.prepare<RoleInsertParameters>(
      `INSERT INTO roles (
        id, account_id, server_id, name, sex, level, exp, combat_power,
        head_id, head_frame_id, title_id, title_name, body_id, vip_level,
        guide_state, birthday_year, birthday_month, birthday_day,
        created_at, updated_at, last_login_at
      ) VALUES (
        @id, @accountId, @serverId, @name, @sex, @level, @exp, @combatPower,
        @headId, @headFrameId, @titleId, @titleName, @bodyId, @vipLevel,
        @guideState, @birthdayYear, @birthdayMonth, @birthdayDay,
        @createdAt, @updatedAt, @lastLoginAt
      )`,
    );
    this.updateRoleStatement = db.prepare<RoleUpdateParameters>(
      `UPDATE roles SET
        name = @name,
        sex = @sex,
        level = @level,
        exp = @exp,
        combat_power = @combatPower,
        head_id = @headId,
        head_frame_id = @headFrameId,
        title_id = @titleId,
        title_name = @titleName,
        body_id = @bodyId,
        vip_level = @vipLevel,
        guide_state = @guideState,
        birthday_year = @birthdayYear,
        birthday_month = @birthdayMonth,
        birthday_day = @birthdayDay,
        updated_at = @updatedAt,
        last_login_at = @lastLoginAt
      WHERE id = @id`,
    );
    this.deleteAttributesStatement = db.prepare<[string]>(
      'DELETE FROM role_attributes WHERE role_id = ?',
    );
    this.insertAttributeStatement = db.prepare<[string, number, number]>(
      'INSERT INTO role_attributes (role_id, "key", value) VALUES (?, ?, ?)',
    );

    this.createTransaction = db.transaction((role: Role): Role => {
      this.insertRoleStatement.run(toInsertParameters(role));
      this.replaceAttributes(role.id, role.attributes);
      return role;
    });

    this.saveTransaction = db.transaction((role: Role): void => {
      const result = this.updateRoleStatement.run(toUpdateParameters(role));
      if (result.changes === 0) throw new Error(`role not found: ${role.id}`);
      this.replaceAttributes(role.id, role.attributes);
    });
  }

  async findByAccountAndServer(accountId: number, serverId: number): Promise<Role | null> {
    const row = this.findByAccountAndServerStatement.get(accountId, serverId);
    return row ? this.toRole(row) : null;
  }

  async findByName(serverId: number, name: string): Promise<Role | null> {
    const row = this.findByNameStatement.get(serverId, name);
    return row ? this.toRole(row) : null;
  }

  async findById(id: string): Promise<Role | null> {
    const row = this.findByIdStatement.get(id);
    return row ? this.toRole(row) : null;
  }

  async create(input: CreateRoleInput): Promise<Role> {
    const now = input.now;
    const role: Role = {
      id: randomUUID(),
      accountId: input.accountId,
      serverId: input.serverId,
      name: input.name,
      sex: input.sex,
      level: input.initialAttributes[1] ?? 1,
      exp: input.initialAttributes[2] ?? 0,
      combatPower: input.initialAttributes[4] ?? 0,
      headId: input.appearance?.headId ?? 105004,
      headFrameId: input.appearance?.headFrameId ?? 6001,
      titleId: input.appearance?.titleId ?? 7001,
      titleName: input.appearance?.titleName ?? '初出茅庐',
      bodyId: input.appearance?.bodyId ?? 105004,
      vipLevel: 0,
      guideState: 0,
      birthdayYear: 2000,
      birthdayMonth: 1,
      birthdayDay: 1,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      attributes: { ...input.initialAttributes },
    };

    try {
      return structuredClone(this.createTransaction(role));
    } catch (error) {
      const mapped = mapIdentitySqliteError(error);
      if (mapped !== error) throw mapped;
      throw error;
    }
  }

  async save(role: Role): Promise<void> {
    try {
      this.saveTransaction(role);
    } catch (error) {
      const mapped = mapIdentitySqliteError(error);
      if (mapped !== error) throw mapped;
      throw error;
    }
  }

  private replaceAttributes(roleId: string, attributes: Readonly<Record<number, number>>): void {
    this.deleteAttributesStatement.run(roleId);
    for (const [key, value] of Object.entries(attributes)) {
      this.insertAttributeStatement.run(roleId, Number(key), value);
    }
  }

  private toRole(row: RoleRow): Role {
    const attributes: Record<number, number> = {};
    for (const attribute of this.attributesStatement.all(row.id)) {
      attributes[attribute.key] = attribute.value;
    }

    return {
      id: row.id,
      accountId: row.account_id,
      serverId: row.server_id,
      name: row.name,
      sex: row.sex,
      level: row.level,
      exp: row.exp,
      combatPower: row.combat_power,
      headId: row.head_id,
      headFrameId: row.head_frame_id,
      titleId: row.title_id,
      titleName: row.title_name,
      bodyId: row.body_id,
      vipLevel: row.vip_level,
      guideState: row.guide_state,
      birthdayYear: row.birthday_year,
      birthdayMonth: row.birthday_month,
      birthdayDay: row.birthday_day,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastLoginAt: row.last_login_at,
      attributes,
    };
  }
}

function toInsertParameters(role: Role): RoleInsertParameters {
  return {
    id: role.id,
    accountId: role.accountId,
    serverId: role.serverId,
    name: role.name,
    sex: role.sex,
    level: role.level,
    exp: role.exp,
    combatPower: role.combatPower,
    headId: role.headId,
    headFrameId: role.headFrameId,
    titleId: role.titleId,
    titleName: role.titleName,
    bodyId: role.bodyId,
    vipLevel: role.vipLevel,
    guideState: role.guideState,
    birthdayYear: role.birthdayYear,
    birthdayMonth: role.birthdayMonth,
    birthdayDay: role.birthdayDay,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
    lastLoginAt: role.lastLoginAt,
  };
}

function toUpdateParameters(role: Role): RoleUpdateParameters {
  const parameters = toInsertParameters(role);
  const { accountId: _accountId, serverId: _serverId, createdAt: _createdAt, ...update } = parameters;
  return update;
}

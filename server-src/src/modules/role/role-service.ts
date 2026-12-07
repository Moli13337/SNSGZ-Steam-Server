import { randomInt, randomUUID } from 'node:crypto';
import { ConflictError, ValidationError } from '../../shared/errors.js';
import type { Role, RoleRepository } from '../identity/index.js';
import { chenghaoEntries } from './resource-catalog.js';

export const ROLE_ATTR = Object.freeze({
  LEVEL: 1,
  EXP: 2,
  EXP_MAX: 3,
  COMBAT_POWER: 4,
  DIAMOND: 5,
  GOLD: 6,
  HEART: 7,
  LEVEL_SCORE: 8,
  STAR_SCORE: 9,
  ADVANCE_SCORE: 10,
  EQUIP_SCORE: 11,
  UNION_SCORE: 12,
  RUNE_SCORE: 13,
  DEMON_SCORE: 14,
} as const);

const MAXED_ATTRIBUTES = [
  ROLE_ATTR.HEART,
  ROLE_ATTR.LEVEL_SCORE,
  ROLE_ATTR.STAR_SCORE,
  ROLE_ATTR.ADVANCE_SCORE,
  ROLE_ATTR.EQUIP_SCORE,
  ROLE_ATTR.UNION_SCORE,
  ROLE_ATTR.RUNE_SCORE,
  ROLE_ATTR.DEMON_SCORE,
] as const;

export interface RoleConfig {
  readonly serverId: number;
  readonly serverName: string;
  readonly maxRoleLevel: number;
  readonly initialGold: number;
  readonly initialDiamond: number;
  readonly initialCurrency: number;
}

const NAME_ADJECTIVES = ['云海', '星野', '月影', '花见', '清风', '白夜', '千寻', '琉璃'] as const;
const NAME_NOUNS = ['旅人', '剑士', '术士', '守卫', '游侠', '先知', '梦想家', '同行者'] as const;

export class RoleService {
  constructor(
    private readonly roles: RoleRepository,
    private readonly config: RoleConfig,
    private readonly now: () => number,
  ) {}

  initialAppearance() {
    return {
      headId: 105004,
      headFrameId: 6001,
      bodyId: 105004,
      titleId: 7001,
      titleName: '初出茅庐',
    };
  }

  randomName(sex: number): { sex: number; name: string } {
    if (sex !== 1 && sex !== 2) sex = 1;
    const adjective = NAME_ADJECTIVES[randomInt(NAME_ADJECTIVES.length)] ?? '云海';
    const noun = NAME_NOUNS[randomInt(NAME_NOUNS.length)] ?? '旅人';
    return { sex, name: `${adjective}${noun}${randomInt(100, 1000)}` };
  }

  async create(accountId: number, rawName: string, sex: number): Promise<Role> {
    const name = validateRoleName(rawName);
    if (sex !== 1 && sex !== 2) throw new ValidationError('invalid sex');
    const existing = await this.roles.findByAccountAndServer(accountId, this.config.serverId);
    if (existing) throw new ConflictError('role already exists', 'ROLE_ALREADY_EXISTS');
    const duplicateName = await this.roles.findByName(this.config.serverId, name);
    if (duplicateName) throw new ConflictError('role name already exists', 'ROLE_NAME_TAKEN');

    try {
      const appearance = this.initialAppearance();
      return await this.roles.create({
        accountId,
        serverId: this.config.serverId,
        name,
        sex,
        now: this.now(),
        appearance,
        initialAttributes: this.initialAttributes(),
      });
    } catch (error) {
      if (error instanceof ConflictError) throw error;
      if (error instanceof Error && /UNIQUE|constraint|duplicate/i.test(error.message)) {
        throw new ConflictError('role or role name already exists', 'ROLE_NAME_TAKEN');
      }
      throw error;
    }
  }

  initialAttributes(): Record<number, number> {
    const values: Record<number, number> = {
      [ROLE_ATTR.LEVEL]: this.config.maxRoleLevel,
      [ROLE_ATTR.EXP]: 0,
      [ROLE_ATTR.EXP_MAX]: 1,
      [ROLE_ATTR.COMBAT_POWER]: this.config.initialCurrency,
      [ROLE_ATTR.DIAMOND]: this.config.initialDiamond,
      [ROLE_ATTR.GOLD]: this.config.initialGold,
    };
    for (const key of MAXED_ATTRIBUTES) values[key] = this.config.initialCurrency;
    return values;
  }

  async prepareForLogin(role: Role): Promise<void> {
    this.applyDeveloperTemplate(role);
    await this.roles.save(role);
  }

  /** Persists an appearance change (head 1, frame 2, body 3, title 4, mascot/skin 5). */
  async updateAppearance(role: Role, id: number, type: number, extra: number): Promise<void> {
    switch (type) {
      case 1: role.headId = id; break;
      case 2: role.headFrameId = id; break;
      case 3: role.bodyId = id; break;
      case 4:
        role.titleId = id;
        role.titleName = chenghaoEntries().find(entry => entry.id === id)?.name ?? role.titleName;
        break;
      case 5:
        role.bodyId = extra > 0 ? extra : id;
        break;
      default: break;
    }
    await this.roles.save(role);
  }

  applyDeveloperTemplate(role: Role): void {
    role.level = this.config.maxRoleLevel;
    role.exp = 0;
    role.attributes = { ...role.attributes, ...this.initialAttributes() };
    role.combatPower = role.attributes[ROLE_ATTR.COMBAT_POWER] ?? role.combatPower;
  }

  toRoleBase(role: Role, accountExternalId: string, signInCount = 0) {
    return {
      uuid: role.id || randomUUID(),
      name: role.name,
      identity: accountExternalId,
      lv: this.config.maxRoleLevel,
      head: role.headId,
      headFrame: role.headFrameId,
      chenghaoID: role.titleId,
      chenghaoName: role.titleName,
      body: role.bodyId,
      birthday: { year: role.birthdayYear, month: role.birthdayMonth, day: role.birthdayDay },
      sex: role.sex,
      signature: '',
      zhandouli: role.combatPower,
      unionUuid: '',
      bannerID: 0,
      yellow: { lv: 0, year: 0, lux: 0 },
      blue: { lv: 0, year: 0, lux: 0 },
      serverName: this.config.serverName,
      createTime: Math.floor(role.createdAt / 1000),
      signInCnt: signInCount,
    };
  }

  attributes(role: Role) {
    const values: Record<number, number> = {
      ...this.initialAttributes(),
      ...role.attributes,
      [ROLE_ATTR.LEVEL]: this.config.maxRoleLevel,
      [ROLE_ATTR.EXP]: 0,
      [ROLE_ATTR.EXP_MAX]: 1,
      [ROLE_ATTR.COMBAT_POWER]: role.combatPower,
    };
    return Object.entries(values)
      .map(([key, value]) => ({ key: Number(key), value }))
      .sort((a, b) => a.key - b.key);
  }
}

export function validateRoleName(rawName: string): string {
  const name = rawName.trim();
  if ([...name].length < 2 || [...name].length > 16) {
    throw new ValidationError('role name must contain 2-16 characters', 'INVALID_ROLE_NAME');
  }
  if (/[\u0000-\u001f\u007f<>]/.test(name)) {
    throw new ValidationError('role name contains forbidden characters', 'INVALID_ROLE_NAME');
  }
  return name;
}

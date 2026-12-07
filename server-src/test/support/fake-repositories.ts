import type {
  Account,
  AccountRepository,
  CreateRoleInput,
  Role,
  RoleRepository,
} from '../../src/modules/identity/index.js';

export class FakeAccountRepository implements AccountRepository {
  private nextId = 1;
  readonly accounts: Account[] = [];

  async findByExternalId(externalId: string): Promise<Account | null> {
    return this.accounts.find(account => account.externalId === externalId) ?? null;
  }

  async findOrCreate(externalId: string, now: number): Promise<Account> {
    const existing = await this.findByExternalId(externalId);
    if (existing) return existing;
    const account = { id: this.nextId++, externalId, createdAt: now };
    this.accounts.push(account);
    return account;
  }
}

export class FakeRoleRepository implements RoleRepository {
  readonly roles: Role[] = [];

  async findByAccountAndServer(accountId: number, serverId: number): Promise<Role | null> {
    return this.roles.find(role => role.accountId === accountId && role.serverId === serverId) ?? null;
  }

  async findByName(serverId: number, name: string): Promise<Role | null> {
    return this.roles.find(role => role.serverId === serverId && role.name === name) ?? null;
  }

  async create(input: CreateRoleInput): Promise<Role> {
    if (await this.findByAccountAndServer(input.accountId, input.serverId)) {
      throw new Error('duplicate account role');
    }
    if (await this.findByName(input.serverId, input.name)) throw new Error('duplicate role name');
    const now = input.now;
    const role: Role = {
      id: `role-${this.roles.length + 1}`,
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
    this.roles.push(role);
    return structuredClone(role);
  }

  async save(role: Role): Promise<void> {
    const index = this.roles.findIndex(item => item.id === role.id);
    if (index < 0) throw new Error('role not found');
    this.roles[index] = structuredClone(role);
  }
}

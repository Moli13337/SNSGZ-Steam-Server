import type { Account, CreateRoleInput, Role } from './models.js';

export interface AccountRepository {
  findByExternalId(externalId: string): Promise<Account | null>;
  findOrCreate(externalId: string, now: number): Promise<Account>;
}

export interface RoleRepository {
  findByAccountAndServer(accountId: number, serverId: number): Promise<Role | null>;
  findByName(serverId: number, name: string): Promise<Role | null>;
  create(input: CreateRoleInput): Promise<Role>;
  save(role: Role): Promise<void>;
}

export interface UnitOfWork {
  transaction<T>(work: () => Promise<T>): Promise<T>;
}

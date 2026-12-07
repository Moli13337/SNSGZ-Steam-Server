import { randomBytes } from 'node:crypto';
import { AuthenticationError, ValidationError } from '../../shared/errors.js';
import type { Account, AccountRepository } from '../identity/index.js';
import type { AskLogin } from './protocol.js';

export interface AuthTicket {
  readonly token: string;
  readonly account: string;
  readonly expiresAt: number;
}

export class DevelopmentTicketService {
  private readonly tickets = new Map<string, AuthTicket>();

  constructor(
    private readonly options: {
      accounts: AccountRepository;
      enabled: boolean;
      ttlMs: number;
      now: () => number;
    },
  ) {}

  async issue(accountName: string): Promise<{ account: Account; token: string; expiresAt: number }> {
    if (!this.options.enabled) throw new AuthenticationError('development login is disabled');
    const externalId = normalizeAccountName(accountName);
    const account = await this.options.accounts.findOrCreate(externalId, this.options.now());
    const token = randomBytes(32).toString('base64url');
    const expiresAt = this.options.now() + this.options.ttlMs;
    this.tickets.set(token, { token, account: externalId, expiresAt });
    this.prune();
    return { account, token, expiresAt };
  }

  verify(token: string): AuthTicket | null {
    if (!token) return null;
    const ticket = this.tickets.get(token);
    if (!ticket) return null;
    if (ticket.expiresAt <= this.options.now()) {
      this.tickets.delete(token);
      return null;
    }
    return ticket;
  }

  private prune(): void {
    const now = this.options.now();
    for (const [token, ticket] of this.tickets) {
      if (ticket.expiresAt <= now) this.tickets.delete(token);
    }
  }
}

export class AuthService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly tickets: DevelopmentTicketService,
    private readonly options: { allowDirectDevelopmentLogin: boolean; serverId: number; now: () => number },
  ) {}

  async authenticate(input: AskLogin): Promise<Account> {
    const externalId = normalizeWsAccount(input.account, this.options.serverId);
    const ticket = this.tickets.verify(input.authKey);
    if (ticket) {
      if (ticket.account !== externalId) throw new AuthenticationError('ticket account mismatch');
      return this.accounts.findOrCreate(externalId, this.options.now());
    }
    if (!this.options.allowDirectDevelopmentLogin) {
      throw new AuthenticationError('a valid development ticket is required');
    }
    return this.accounts.findOrCreate(externalId, this.options.now());
  }
}

export function normalizeAccountName(value: string): string {
  const account = value.trim();
  if (!account || account.length > 128 || /[\u0000-\u001f]/.test(account)) {
    throw new ValidationError('invalid account');
  }
  return account;
}

export function normalizeWsAccount(value: string, serverId: number): string {
  const account = normalizeAccountName(value);
  const prefix = `${serverId}-`;
  if (account.startsWith(prefix)) return account.slice(prefix.length);
  const match = /^(\d+)-/.exec(account);
  if (match && Number(match[1]) !== serverId) {
    throw new AuthenticationError('account belongs to another server');
  }
  return account;
}

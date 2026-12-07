import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ServerConfig } from '../config.js';
import { AuthenticationError, ValidationError } from '../shared/errors.js';
import type { AccountRepository, RoleRepository } from '../modules/identity/index.js';
import {
  DevelopmentTicketService,
  normalizeAccountName,
} from '../modules/auth/auth-service.js';

interface ListQuery {
  lst?: string;
  ac?: string;
  min?: string;
  max?: string;
  platform?: string;
  v?: string;
}

interface DevLoginBody {
  account?: unknown;
}

export function registerServerRoutes(
  app: FastifyInstance,
  options: {
    config: ServerConfig;
    accounts: AccountRepository;
    roles: RoleRepository;
    tickets: DevelopmentTicketService;
  },
): void {
  app.get('/game/getServerList.php', async (request: FastifyRequest<{ Querystring: ListQuery }>) => {
    const query = request.query;
    const list = query.lst ?? 'last';
    if (list !== 'last' && list !== 'all') throw new ValidationError('lst must be last or all');

    let accountId: number | null = null;
    if (query.ac) {
      const account = await options.accounts.findByExternalId(query.ac);
      accountId = account?.id ?? null;
    }
    const hasRole = accountId === null
      ? false
      : (await options.roles.findByAccountAndServer(accountId, options.config.serverId)) !== null;

    return [{
      id: options.config.serverIndex,
      sid: options.config.serverId,
      name: options.config.serverName,
      status: 1,
      server: options.config.gameServerUrl,
      isNewAccount: hasRole ? 0 : 1,
      minSid: options.config.serverId,
      maxSid: options.config.serverId,
      channel: 'steam',
    }];
  });

  app.post('/api/auth/dev', async (request, reply) => {
    if (!options.config.devLogin) throw new AuthenticationError('development login is disabled');
    const body = request.body as DevLoginBody | null;
    if (typeof body?.account !== 'string') throw new ValidationError('account is required');
    const account = normalizeAccountName(body.account);
    const ticket = await options.tickets.issue(account);
    return reply.code(200).send({
      result: 0,
      data: {
        account: ticket.account.externalId,
        token: ticket.token,
        expires_at: ticket.expiresAt,
      },
    });
  });
}

import type { FastifyInstance } from 'fastify';
import type { ServerConfig } from './config.js';
import type { Logger } from './shared/logger.js';
import { buildHttpApp } from './http/app.js';
import { registerServerRoutes } from './http/server-routes.js';
import { MessageRegistry } from './application/message-registry.js';
import { SessionRegistry } from './application/session-registry.js';
import { GameWebSocketServer } from './transport/websocket-server.js';
import { AuthService, DevelopmentTicketService } from './modules/auth/auth-service.js';
import { AuthModule } from './modules/auth/auth-module.js';
import { RoleService } from './modules/role/role-service.js';
import { RoleModule } from './modules/role/role-module.js';
import { RoleInitializationService } from './modules/role/initialization-service.js';
import type { AccountRepository, RoleRepository } from './modules/identity/index.js';
import type { Clock } from './application/ports/clock.js';

export interface AppDependencies {
  readonly config: ServerConfig;
  readonly logger: Logger;
  readonly accounts: AccountRepository;
  readonly roles: RoleRepository;
  readonly clock?: Clock;
  readonly auth?: AuthService;
  readonly tickets?: DevelopmentTicketService;
}

export interface GameApplication {
  readonly http: FastifyInstance;
  readonly ws: GameWebSocketServer;
  readonly registry: MessageRegistry;
  readonly sessions: SessionRegistry;
  readonly tickets: DevelopmentTicketService;
  close(): Promise<void>;
}

export async function createGameApplication(deps: AppDependencies): Promise<GameApplication> {
  const { config, logger, accounts, roles } = deps;
  const clock = deps.clock ?? { now: () => Date.now() };
  const sessions = new SessionRegistry();
  const tickets = deps.tickets ?? new DevelopmentTicketService({
    accounts,
    enabled: config.devLogin,
    ttlMs: config.authTtlMs,
    now: clock.now,
  });
  const auth = deps.auth ?? new AuthService(accounts, tickets, {
    allowDirectDevelopmentLogin: config.devTrustAccount,
    serverId: config.serverId,
    now: clock.now,
  });

  const roleService = new RoleService(roles, {
    serverId: config.serverId,
    serverName: config.serverName,
    maxRoleLevel: config.maxRoleLevel,
    initialGold: config.initialGold,
    initialDiamond: config.initialDiamond,
    initialCurrency: config.maxInitialCurrency,
  }, clock.now);
  const initialization = new RoleInitializationService(roleService, {
    sendGuideToNewRole: config.sendGuideToNewRole,
    enterCity: config.enterCityAfterLogin,
    itemQuantity: config.maxInitialCurrency,
  });

  const registry = new MessageRegistry({ maxStringBytes: config.maxStringBytes });
  new AuthModule(auth, roles, sessions, initialization, config.serverId, clock.now).register(registry);
  new RoleModule(roleService, initialization).register(registry);

  const http = buildHttpApp({ config, logger });
  registerServerRoutes(http, { config, accounts, roles, tickets });
  const ws = new GameWebSocketServer(config, registry, sessions, clock, logger);

  return {
    http,
    ws,
    registry,
    sessions,
    tickets,
    async close() {
      await ws.close();
      await http.close();
    },
  };
}

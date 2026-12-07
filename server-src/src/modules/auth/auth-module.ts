import type { MessageModule, MessageRegistry } from '../../application/message-registry.js';
import type { SessionRegistry } from '../../application/session-registry.js';
import type { RoleRepository } from '../identity/index.js';
import type { RoleInitializationService } from '../role/initialization-service.js';
import { AuthService } from './auth-service.js';
import {
  CG_ASK_DISCONNECT,
  CG_ASK_LOGIN,
  CG_HEART_BEAT,
  GC_HEART_BEAT,
} from './protocol.js';

export class AuthModule implements MessageModule {
  readonly name = 'auth';

  constructor(
    private readonly auth: AuthService,
    private readonly roles: RoleRepository,
    private readonly sessions: SessionRegistry,
    private readonly initialization: RoleInitializationService,
    private readonly serverId: number,
    private readonly now: () => number,
  ) {}

  register(registry: MessageRegistry): void {
    registry.register(CG_ASK_LOGIN, async ({ session }, input) => {
      const account = await this.auth.authenticate(input);
      if (session.closed) return;
      session.authenticate(account);
      const role = await this.roles.findByAccountAndServer(account.id, this.serverId);
      if (session.closed) return;
      session.attachRole(role);
      this.sessions.register(session);
      if (role) await this.initialization.startExistingRole(session, role, account.externalId);
      else this.initialization.startPendingRole(session, account.externalId, this.now());
    }, { public: true });

    registry.register(CG_HEART_BEAT, ({ session }) => {
      session.sendWith(GC_HEART_BEAT, { serverTime: Math.floor(this.now() / 1000) });
    }, { public: true });

    registry.register(CG_ASK_DISCONNECT, ({ session }) => {
      session.close();
    }, { public: true });
  }
}

import type { MessageModule, MessageRegistry } from '../../application/message-registry.js';
import { ConflictError, GameError, ValidationError } from '../../shared/errors.js';
import { RoleService } from './role-service.js';
import type { RoleInitializationService } from './initialization-service.js';
import {
  CG_ROLE_CHANGE_NAME_QUERY,
  CG_ROLE_CREATE_ROLE_CHANGE_MSG,
  CG_ROLE_RANDOM_NAME,
  CG_ROLE_COMBATHERO_QUERY,
  GC_ROLE_CHANGE_NAME_QUERY,
  GC_ROLE_CREATE_ROLE_CHANGE_MSG,
  GC_ROLE_RANDOM_NAME,
} from './protocol.js';

export class RoleModule implements MessageModule {
  readonly name = 'role';

  constructor(
    private readonly roles: RoleService,
    private readonly initialization: RoleInitializationService,
  ) {}

  register(registry: MessageRegistry): void {
    registry.register(CG_ROLE_RANDOM_NAME, ({ session }, input) => {
      const random = this.roles.randomName(input.sex);
      session.sendWith(GC_ROLE_RANDOM_NAME, random);
    });

    registry.register(CG_ROLE_CHANGE_NAME_QUERY, ({ session }) => {
      session.sendWith(GC_ROLE_CHANGE_NAME_QUERY, { price: 0 });
    });

    registry.register(CG_ROLE_CREATE_ROLE_CHANGE_MSG, async ({ session }, input) => {
      if (!session.account) throw new GameError('account missing', 'AUTHENTICATION_REQUIRED');
      try {
        const role = await this.roles.create(session.account.id, input.name, input.sex);
        session.attachRole(role);
        session.sendWith(GC_ROLE_CREATE_ROLE_CHANGE_MSG, { result: 0 });
        if (session.account) {
          await this.initialization.startExistingRole(session, role, session.account.externalId);
        }
      } catch (error) {
        if (error instanceof ConflictError || error instanceof ValidationError) {
          session.sendWith(GC_ROLE_CREATE_ROLE_CHANGE_MSG, { result: 1 });
          return;
        }
        throw error;
      }
    });

    registry.register(CG_ROLE_COMBATHERO_QUERY, ({ session }, input) => {
      this.initialization.sendCombatFormation(session, input.type);
    }, { requiresRole: true });
  }
}

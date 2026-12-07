import type { GameSession } from '../../application/game-session.js';
import type { Role } from '../identity/index.js';
import { RoleService } from './role-service.js';
import { initialRoleSystems } from './role-system.js';
import {
  GC_BAG_LIST,
  GC_ENTER_CITY,
  GC_HERO_BAG_LIST,
  GC_ROLE_ATTR,
  GC_ROLE_COMBATHERO_QUERY,
  GC_ROLESYSTEM_QUERY,
  GC_ZZ_HUMAN_INFO,
} from './protocol.js';
import { GC_GUIDE_STEP, createRoleGuideStep } from '../guide/protocol.js';
import { developerItems } from './resource-catalog.js';

export interface InitializationOptions {
  readonly sendGuideToNewRole: boolean;
  readonly enterCity: boolean;
  readonly itemQuantity: number;
}

export class RoleInitializationService {
  constructor(
    private readonly roles: RoleService,
    private readonly options: InitializationOptions,
  ) {}

  sendHumanInfo(session: GameSession, role: Role, accountExternalId: string): void {
    session.sendWith(GC_ZZ_HUMAN_INFO, {
      roleBase: this.roles.toRoleBase(role, accountExternalId),
      identity: accountExternalId,
      bannerID: 0,
      unionName: '',
      unionIdentity: '',
      unionFrame: 0,
      vipLv: role.vipLevel,
      roleBody: role.bodyId,
      bgBody: 0,
      debug: 0,
      wordLv: 0,
      openDay: 1,
      guideState: role.guideState,
      animationSkin: role.bodyId,
    });
  }

  sendItems(session: GameSession): void {
    const items = developerItems(this.options.itemQuantity);
    session.sendWith(GC_BAG_LIST, []);
    for (let index = 0; index < items.length; index += 8) {
      session.sendWith(GC_BAG_LIST, items.slice(index, index + 8));
    }
  }

  sendSnapshot(session: GameSession, role: Role, accountExternalId: string): void {
    this.sendHumanInfo(session, role, accountExternalId);
    session.sendWith(GC_ROLE_ATTR, this.roles.attributes(role));
    this.sendItems(session);
    session.sendWith(GC_HERO_BAG_LIST, []);
    session.sendWith(GC_ROLESYSTEM_QUERY, initialRoleSystems(role.level, true));
  }

  enterCity(session: GameSession): void {
    if (this.options.enterCity) session.sendWith(GC_ENTER_CITY, {});
  }

  async startExistingRole(session: GameSession, role: Role, accountExternalId: string): Promise<void> {
    await this.roles.prepareForLogin(role);
    if (session.closed) return;
    this.sendSnapshot(session, role, accountExternalId);
    this.enterCity(session);
  }

  startPendingRole(session: GameSession, accountExternalId: string, now: number): void {
    const placeholder: Role = {
      id: '', accountId: session.account!.id, serverId: 0, name: '', sex: 1,
      level: 1, exp: 0, combatPower: 0, headId: 0, headFrameId: 0,
      titleId: 0, titleName: '', bodyId: 0, vipLevel: 0, guideState: 0,
      birthdayYear: 2000, birthdayMonth: 1, birthdayDay: 1,
      createdAt: now, updatedAt: now, lastLoginAt: now,
      attributes: { 1: 1, 2: 0, 3: 100, 4: 0, 5: 0, 6: 0 },
    };
    this.sendHumanInfo(session, placeholder, accountExternalId);
    session.sendWith(GC_ROLE_ATTR, this.roles.attributes(placeholder));
    this.sendItems(session);
    session.sendWith(GC_HERO_BAG_LIST, []);
    session.sendWith(GC_ROLESYSTEM_QUERY, initialRoleSystems(1, true));
    if (this.options.sendGuideToNewRole) session.sendWith(GC_GUIDE_STEP, [createRoleGuideStep()]);
    this.enterCity(session);
  }

  sendCombatFormation(session: GameSession, type: number): void {
    const role = session.role;
    session.sendWith(GC_ROLE_COMBATHERO_QUERY, {
      type: 0,
      power: role?.combatPower ?? 0,
      heroes: [],
      combatType: type,
    });
  }
}

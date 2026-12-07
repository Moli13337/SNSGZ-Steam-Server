import type { GameSession } from '../../application/game-session.js';
import type { Role } from '../identity/index.js';
import { RoleService } from './role-service.js';
import { initialRoleSystems } from './role-system.js';
import {
  GC_BAG_LIST,
  GC_CHENGHAO_QUERY,
  GC_ENTER_CITY,
  GC_FUWEN_BAG_LIST,
  GC_HERO_BAG_DOTS,
  GC_HERO_BAG_LIST,
  GC_HERO_BOOK_QUERY_CS,
  GC_HERO_CAP_QUERY,
  GC_ROLE_ATTR,
  GC_ROLE_COMBATHERO_QUERY,
  GC_ROLESYSTEM_QUERY,
  GC_SKIN_BAG,
  GC_ZZ_HUMAN_INFO,
} from './protocol.js';
import { GC_GUIDE_STEP, createRoleGuideStep } from '../guide/protocol.js';
import { chenghaoEntries, allDeveloperItems, fuwenItems, rosterHeroes } from './resource-catalog.js';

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
    const items = allDeveloperItems(this.options.itemQuantity);
    session.sendWith(GC_BAG_LIST, []);
    for (let index = 0; index < items.length; index += 8) {
      session.sendWith(GC_BAG_LIST, items.slice(index, index + 8));
    }
  }

  sendHeroCap(session: GameSession): void {
    session.sendWith(GC_HERO_CAP_QUERY, { capNum: 200, buyZuanshi: 0 });
  }

  /** Pushes empty bag dots; the client renders the hero list when this arrives. */
  sendHeroBagDots(session: GameSession): void {
    session.sendWith(GC_HERO_BAG_DOTS, { dots: [], bookDot: 0 });
  }

  /** Fuwen bag: the client rune tab reads only data delivered via GC 752. */
  sendFuwenList(session: GameSession): void {
    session.sendWith(GC_FUWEN_BAG_LIST, fuwenItems());
  }

  /** Pre-fills the hero book (图鉴) data for every camp; the client filters by camp. */
  sendHeroBook(session: GameSession): void {
    const heroes = rosterHeroes(session.role?.combatPower ?? 0, session.role?.level ?? 1);
    for (let camp = 1; camp <= 5; camp += 1) {
      session.sendWith(GC_HERO_BOOK_QUERY_CS, {
        campType: camp,
        list: heroes.filter(hero => hero.camp === camp).map(hero => ({ heros: hero, isDot: 0 })),
        dots: [0, 0, 0, 0, 0],
        flag: 0,
      });
    }
  }

  sendHeroList(session: GameSession, role: Role): void {
    const heroes = rosterHeroes(role.combatPower, role.level);
    session.sendWith(GC_HERO_BAG_LIST, heroes);
  }

  sendTitleList(session: GameSession, role: Role): void {
    const entries = chenghaoEntries();
    const first = entries[0]?.id ?? 7001;
    const activeID = role.titleId || first;
    session.sendWith(GC_CHENGHAO_QUERY, {
      list: entries.map(entry => ({
        id: entry.id,
        name: entry.name,
        attrs: [],
        desc: '',
        isActive: entry.id === activeID ? 1 : 0,
      })),
      activeID,
    });
  }

  sendSkinBag(session: GameSession): void {
    session.sendWith(GC_SKIN_BAG, { type: 0, count: 0 });
  }

  sendSnapshot(session: GameSession, role: Role, accountExternalId: string): void {
    this.sendHumanInfo(session, role, accountExternalId);
    session.sendWith(GC_ROLE_ATTR, this.roles.attributes(role));
    this.sendItems(session);
    this.sendHeroList(session, role);
    this.sendHeroCap(session);
    this.sendHeroBagDots(session);
    this.sendFuwenList(session);
    this.sendHeroBook(session);
    this.sendTitleList(session, role);
    this.sendSkinBag(session);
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
    this.sendHeroList(session, placeholder);
    this.sendHeroCap(session);
    this.sendHeroBagDots(session);
    this.sendFuwenList(session);
    this.sendHeroBook(session);
    this.sendTitleList(session, placeholder);
    this.sendSkinBag(session);
    session.sendWith(GC_ROLESYSTEM_QUERY, initialRoleSystems(1, true));
    if (this.options.sendGuideToNewRole) session.sendWith(GC_GUIDE_STEP, [createRoleGuideStep()]);
    this.enterCity(session);
  }

  sendCombatFormation(session: GameSession, type: number): void {
    const role = session.role;
    const heroes = rosterHeroes(role?.combatPower ?? 0, role?.level ?? 1);
    session.sendWith(GC_ROLE_COMBATHERO_QUERY, {
      type: 0,
      power: role?.combatPower ?? 0,
      heroes: heroes.slice(0, 5).map(hero => hero.index),
      combatType: type,
    });
  }
}

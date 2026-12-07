import type { MessageModule, MessageRegistry } from '../../application/message-registry.js';
import { ConflictError, GameError, ValidationError } from '../../shared/errors.js';
import { RoleService } from './role-service.js';
import type { RoleInitializationService } from './initialization-service.js';
import type { HeadList } from './protocol.js';
import {
  AVATAR_IDS,
  BACKGROUND_IDS,
  BODY_IDS,
  HEAD_FRAME_IDS,
  rosterHeroes,
} from './resource-catalog.js';
import {
  CG_HERO_BAG_DOTS,
  CG_HERO_BAG_DYNAMIC,
  CG_HERO_BAG_STATIC,
  CG_HERO_BOOK_QUERY_CS,
  CG_ROLE_BG_LH_QUERY,
  CG_ROLE_CHANGE_NAME_QUERY,
  CG_ROLE_CREATE_ROLE_CHANGE_MSG,
  CG_ROLE_COMBATHERO_QUERY,
  CG_ROLE_HEAD_QUERY,
  CG_ROLE_HEAD_SET,
  CG_ROLE_RANDOM_NAME,
  CG_SKIN_BAG,
  CG_SKIN_HERO_V2,
  CG_XINGYAOMEN_GONGMING_OPEN_QUERY,
  CG_XINGYAOMEN_GONGMING_QUERY,
  GC_HERO_BAG_DOTS,
  GC_HERO_BAG_DYNAMIC,
  GC_HERO_BAG_STATIC,
  GC_HERO_BOOK_QUERY_CS,
  GC_ROLE_BG_LH_QUERY,
  GC_ROLE_CHANGE_NAME_QUERY,
  GC_ROLE_CREATE_ROLE_CHANGE_MSG,
  GC_ROLE_HEAD_QUERY,
  GC_ROLE_HEAD_SET,
  GC_ROLE_RANDOM_NAME,
  GC_SKIN_HERO_V2,
  GC_XINGYAOMEN_GONGMING_OPEN_QUERY,
  GC_XINGYAOMEN_GONGMING_QUERY,
} from './protocol.js';

function headEntries(ids: readonly number[]): HeadList[] {
  return ids.map(id => ({
    headID: id,
    isActive: 1,
    desc: '',
    name: String(id),
    keepTime: 0,
    camp: Math.floor(id / 100000),
    attr: [],
  }));
}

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

    registry.register(CG_ROLE_HEAD_QUERY, ({ session }, input) => {
      // The title tab (type 4) expects the title list (GC 683) instead of a head list.
      if (input.type === 4) {
        this.initialization.sendTitleList(session, session.role!);
        return;
      }
      const role = session.role;
      const list = (() => {
        switch (input.type) {
          case 1: return headEntries(AVATAR_IDS);
          case 2: return headEntries(HEAD_FRAME_IDS);
          case 3: return headEntries(BODY_IDS);
          case 5: return headEntries(BODY_IDS);
          case 6: return headEntries(BACKGROUND_IDS.map(id => Number(id)));
          default: return [];
        }
      })();
      const useID = (() => {
        switch (input.type) {
          case 1: return role?.headId ?? AVATAR_IDS[0];
          case 2: return role?.headFrameId ?? HEAD_FRAME_IDS[1];
          case 3: return role?.bodyId ?? BODY_IDS[0];
          case 5: return role?.bodyId ?? BODY_IDS[0];
          case 6: return 0;
          default: return 0;
        }
      })();
      session.sendWith(GC_ROLE_HEAD_QUERY, { type: input.type, list, extra: [], useID });
    }, { requiresRole: true });

    registry.register(CG_ROLE_HEAD_SET, async ({ session }, input) => {
      // The client only applies the change (incl. the main-page mascot) after GC 950.
      await this.roles.updateAppearance(session.role!, input.id, input.type, input.extra);
      session.sendWith(GC_ROLE_HEAD_SET, input);
    }, { requiresRole: true });

    registry.register(CG_ROLE_BG_LH_QUERY, ({ session }) => {
      const role = session.role;
      session.sendWith(GC_ROLE_BG_LH_QUERY, [
        {
          type: 5,
          headList: headEntries(BODY_IDS),
          useID: role?.bodyId ?? BODY_IDS[0],
        },
        {
          type: 6,
          headList: headEntries(BACKGROUND_IDS.map(id => Number(id))),
          useID: 0,
        },
      ]);
    }, { requiresRole: true });

    registry.register(CG_SKIN_BAG, ({ session }) => {
      this.initialization.sendSkinBag(session);
    }, { requiresRole: true });

    // Hero bag list refresh: the panel only renders after this response arrives.
    registry.register(CG_HERO_BAG_DOTS, ({ session }) => {
      session.sendWith(GC_HERO_BAG_DOTS, { dots: [], bookDot: 0 });
    }, { requiresRole: true });

    // Hero book (图鉴) per-camp data. campType 100 is the skin book (filters skin == 1).
    registry.register(CG_HERO_BOOK_QUERY_CS, ({ session }, input) => {
      const skinOnly = input.campType === 100;
      const heroes = rosterHeroes(session.role?.combatPower ?? 0, session.role?.level ?? 1)
        .map(hero => ({
          heros: skinOnly ? { ...hero, skin: 1 } : hero,
          isDot: 0,
        }));
      session.sendWith(GC_HERO_BOOK_QUERY_CS, {
        campType: input.campType,
        list: heroes,
        dots: [0, 0, 0, 0, 0],
        flag: 0,
      });
    }, { requiresRole: true });

    registry.register(CG_HERO_BAG_DYNAMIC, ({ session }, input) => {
      const hero = rosterHeroes(session.role?.combatPower ?? 0, session.role?.level ?? 1)
        .find(candidate => candidate.id === input.heroId);
      if (!hero) return;
      session.sendWith(GC_HERO_BAG_DYNAMIC, {
        index: hero.index,
        hero: {
          id: hero.id,
          uuid: hero.uuid,
          lv: hero.lv,
          head: hero.icon,
          maxLv: 999,
          zhandouli: hero.zhandouli,
          quality: hero.quality,
          star: hero.star,
          upLv: 0,
          upLvJinbi: 0,
          upLvSoul: 0,
          attrs: [],
          skin: [],
          techLv: 0,
          maxQuality: hero.quality,
          skillList: [],
          beSkill: [],
        },
        flags: [0, 0, 0, 0, 0, 0, 0],
      });
    }, { requiresRole: true });

    registry.register(CG_HERO_BAG_STATIC, ({ session }, input) => {
      const hero = rosterHeroes(session.role?.combatPower ?? 0, session.role?.level ?? 1)
        .find(candidate => candidate.id === input.heroId);
      if (!hero) return;
      session.sendWith(GC_HERO_BAG_STATIC, {
        id: hero.id,
        name: hero.name,
        body: hero.body,
        job: hero.job,
        normalAtkID: 0,
        skillList: [],
        beSkill: [],
        weightLv: hero.weightLv,
        skin: hero.skin,
      });
    }, { requiresRole: true });

    // 共鸣 (XingYaoMen): empty grids + full hero roster keeps the panel populated.
    registry.register(CG_XINGYAOMEN_GONGMING_QUERY, ({ session }) => {
      const heroes = rosterHeroes(session.role?.combatPower ?? 0, session.role?.level ?? 1);
      session.sendWith(GC_XINGYAOMEN_GONGMING_QUERY, {
        grids: [],
        param: 0,
        heroes,
        item: {
          id: 0, cnt: 0, mainType: 0, subType: 0, order: 0, icon: 0, name: '', rare: 0,
          desc1: '', desc2: '', panelID: 0, getway: [], priceIcon: 0, price: 0,
          opflag: 0, score: 0, equip: [], suipian: [], fuwen: [], isShow: 0, effects: 0,
        },
      });
    }, { requiresRole: true });

    registry.register(CG_SKIN_HERO_V2, ({ session }) => {
      session.sendWith(GC_SKIN_HERO_V2, { list: [], param: 0 });
    }, { requiresRole: true });

    registry.register(CG_XINGYAOMEN_GONGMING_OPEN_QUERY, ({ session }) => {
      session.sendWith(GC_XINGYAOMEN_GONGMING_OPEN_QUERY, {
        item: {
          id: 0, cnt: 0, mainType: 0, subType: 0, order: 0, icon: 0, name: '', rare: 0,
          desc1: '', desc2: '', panelID: 0, getway: [], priceIcon: 0, price: 0,
          opflag: 0, score: 0, equip: [], suipian: [], fuwen: [], isShow: 0, effects: 0,
        },
        num: 0,
      });
    }, { requiresRole: true });
  }
}

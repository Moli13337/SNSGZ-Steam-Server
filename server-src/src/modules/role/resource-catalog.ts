import type { EquipNet, FuWenNet, ItemData, SuiPianNet } from './item-protocol.js';
import type { HeroSimple } from './item-protocol.js';

/** Item ids whose icons exist under image/equipment/ in the client resources. */
export const ORDINARY_ITEM_IDS = [
  103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 115, 116, 117, 118,
  119, 120, 121, 122, 124, 125, 126, 127, 128, 129, 132, 133, 134, 135,
  136, 149, 150, 151, 163, 164, 165, 171, 174, 175, 186, 187,
  234, 299, 537, 539, 585, 830,
] as const;

const ITEM_NAME_PREFIX = '豪华物资';

export function developerItems(quantity: number): ItemData[] {
  return ORDINARY_ITEM_IDS.map((id, index) => ({
    id,
    cnt: quantity,
    // Client bag tabs filter on MAINTYPE_ITEM(1) / ITEM_SUBTYPE_COMMON(1).
    mainType: 1,
    subType: 1,
    order: index,
    icon: id,
    // Chinese clients render ItemData.name verbatim (getLang is identity for CN).
    name: `${ITEM_NAME_PREFIX}-${id}`,
    rare: 4,
    desc1: '私服开发物资，数量充足。',
    desc2: '',
    panelID: 0,
    getway: [],
    priceIcon: 0,
    price: 0,
    opflag: 0,
    score: 0,
    equip: [],
    suipian: [],
    fuwen: [],
    isShow: 0,
    effects: 0,
  }));
}

/** Avatar ids valid under image/head/ in the client resources. */
export const AVATAR_IDS = [
  101001, 102001, 103001, 104001, 104002, 104003, 105004, 105005, 105006,
  105007, 105008, 105009, 105010, 105011, 105012, 204001, 204002, 204003,
  205004, 205005, 205006, 205007, 205008, 205009, 205010, 205011, 205012,
  205013, 304001, 304002, 304003, 305004, 305005, 305006, 305007, 305008,
  305009, 305010, 305011, 305012, 305013, 305014, 404001, 405004, 405005,
  405006, 503001, 504002, 505004, 505005, 505006, 505007, 505010, 505011,
] as const;

/** Head frame ids valid under image/headFrame/ and uispine/HandFrame/. */
export const HEAD_FRAME_IDS = [6000, 6001, 6002, 6003, 6004, 6005, 6006, 6007] as const;

/** Hero body prefabs valid under Prefab/HeroPrefab/ (also used as icons/book ids). */
export const BODY_IDS = [
  104001, 104002, 104003, 105004, 105005, 105006, 105007, 105008, 105009,
  105010, 105011, 105012, 204001, 204002, 204003, 205004, 205005, 205006,
  205007, 205008, 205009, 205010, 205011, 205012, 205013, 304001, 304002,
  304003, 305004, 305005, 305006, 305007, 305008, 305009, 305010, 305011,
  305012, 305013, 305014, 404001, 405004, 405005, 405006, 503001, 504002,
  505004, 505005, 505006, 505007, 505010, 505011,
] as const;

/** Title ids valid under image/Title/ and uispine/Title/. */
export const TITLE_IDS = [
  7001, 7002, 7003, 7004, 7005, 7006, 7007, 7008, 7009, 7010, 7011, 7012,
] as const;

const TITLE_NAMES: Record<number, string> = {
  7001: '初出茅庐',
  7002: '崭露头角',
  7003: '小有名气',
  7004: '名动一方',
  7005: '威震天下',
  7006: '一世之雄',
  7007: '盖世英豪',
  7008: '无双国士',
  7009: '卧龙凤雏',
  7010: '乱世枭雄',
  7011: '天下无双',
  7012: '万人之上',
};

/** Background prefabs valid under Prefab/bigImage/. */
export const BACKGROUND_IDS = [
  '010', '020', '030', '040', '050', '04001', '04002', '04003',
  '05001', '05003', '05004', '05005', '05006', '05007', '05008',
] as const;

export interface HeroRosterEntry {
  readonly id: number;
  readonly name: string;
  readonly camp: number;
  readonly job: number;
  readonly jobDesc: string;
  readonly label: string;
}

/** Known display names; remaining heroes get generated names. */
const HERO_NAMES: Record<number, string> = {
  104001: '赵云',
  104002: '关羽',
  104003: '张飞',
  105004: '貂蝉',
  204001: '吕布',
  304001: '诸葛亮',
  404001: '司马懿',
  505004: '孙尚香',
};

const JOB_LABELS = ['输出', '近战', '坦克', '辅助'];
const CAMP_NAMES = ['蜀', '魏', '吴', '群', '汉'];

/**
 * Full hero roster across all five camps. Jobs stay in 1..4 because the client
 * hero bag list filters out job 5 heroes (HeroConstant.heroJob5).
 */
export const HERO_ROSTER: readonly HeroRosterEntry[] = BODY_IDS.map(id => {
  const camp = Math.floor(id / 100000);
  const job = ((id % 100) - 1) % 4 + 1;
  const name = HERO_NAMES[id] ?? `${CAMP_NAMES[camp - 1] ?? ''}·战姬${id}`;
  return {
    id,
    name,
    camp,
    job,
    jobDesc: '私服武将，属性充足。',
    label: JOB_LABELS[job - 1] ?? '输出',
  };
});

export function rosterHeroes(zhandouli: number, level: number): HeroSimple[] {
  return HERO_ROSTER.map((entry, index) => ({
    id: entry.id,
    index,
    uuid: `hero-${entry.id}`,
    icon: entry.id,
    lv: level,
    camp: entry.camp,
    job: entry.job,
    zhandouli,
    star: 5,
    quality: 5,
    isget: 1,
    isLock: 0,
    hp: 999999,
    hpMax: 999999,
    up: 0,
    gl: 0,
    body: entry.id,
    cnt: 0,
    weightLv: 0,
    name: entry.name,
    grade: 4,
    jobDesc: entry.jobDesc,
    label: entry.label,
    order: index,
    isGongMing: 0,
    general: [],
    skin: 0,
  }));
}

export function chenghaoEntries(): { id: number; name: string }[] {
  return TITLE_IDS.map(id => ({ id, name: TITLE_NAMES[id] ?? `称号${id}` }));
}

/** Equipment sub types accepted by the client bag tab: weapon 1, cloth 2, shipin 3. */
const EQUIP_SUBTYPE_COUNT = 3;

const EQUIP_NAMES = [
  '青釭剑', '方天画戟', '青龙偃月刀', '丈八蛇矛', '贯石斧', '流星锤', '双股剑', '铁蒺藜',
  '亮银枪', '麒麟弓', '诸葛连弩', '寒冰箭', '白银狮子', '仁王盾', '八卦阵', '藤甲',
  '玉如意', '兵书二十四篇', '赤兔马鞍', '的卢马鞍', '金丝软甲', '护心镜', '孙子兵法', '孟德新书',
];

const FUWEN_NAMES = [
  '青龙符', '白虎符', '朱雀符', '玄武符', '麒麟符', '凤凰符', '貔貅符', '鲲鹏符',
];

/** Builds a bag item with all protocol fields filled. */
function bagItem(overrides: {
  id: number;
  cnt: number;
  mainType: number;
  subType: number;
  order: number;
  icon: number;
  name: string;
  rare: number;
  desc1: string;
  equip?: EquipNet[];
  suipian?: SuiPianNet[];
  fuwen?: FuWenNet[];
}): ItemData {
  return {
    id: overrides.id,
    cnt: overrides.cnt,
    mainType: overrides.mainType,
    subType: overrides.subType,
    order: overrides.order,
    icon: overrides.icon,
    name: overrides.name,
    rare: overrides.rare,
    desc1: overrides.desc1,
    desc2: '',
    panelID: 0,
    getway: [],
    priceIcon: 0,
    price: 0,
    opflag: 0,
    score: 0,
    equip: overrides.equip ?? [],
    suipian: overrides.suipian ?? [],
    fuwen: overrides.fuwen ?? [],
    isShow: 0,
    effects: 0,
  };
}

/** Equipment items: MAINTYPE_EQUIP(2) with subType 1..8 fills the first bag tab. */
export function equipmentItems(): ItemData[] {
  return EQUIP_NAMES.map((name, index) => {
    const id = 2000 + index;
    const icon = ORDINARY_ITEM_IDS[index % ORDINARY_ITEM_IDS.length] ?? 103;
    const equip: EquipNet = {
      uuid: `equip-${id}`,
      putUuid: '',
      index: index,
      level: 1,
      exp: 0,
      star: 5,
      baseAttr: [{ key: 2, value: 9999 }, { key: 4, value: 999 }],
      tzAttr: [],
      suit: [],
      job: 0,
      jobAttr: [],
      camp: 0,
      campAttr: [],
      args: [],
    };
    return bagItem({
      id,
      cnt: 1,
      mainType: 2,
      subType: (index % EQUIP_SUBTYPE_COUNT) + 1,
      order: index,
      icon,
      name: `装备·${name}`,
      rare: 4,
      desc1: '私服开发装备，属性充足。',
      equip: [equip],
    });
  });
}

/** Hero shard items: MAINTYPE_ITEM(1) / ITEM_SUBTYPE_SUIPIAN(2) fills the shard tab.
 * get = 1 (SUMMON_TYPE_TARGET) makes the client render the icon from image/head/<icon>. */
export function suipianItems(): ItemData[] {
  return HERO_ROSTER.map((entry, index) => {
    const id = 3000 + index;
    const suipian: SuiPianNet = {
      star: 5,
      camp: entry.camp,
      fullcnt: 50,
      grade: 4,
      get: 1,
    };
    return bagItem({
      id,
      cnt: 50,
      mainType: 1,
      subType: 2,
      order: index,
      icon: entry.id,
      name: `${entry.name}碎片`,
      rare: 4,
      desc1: '集齐后可合成对应战姬。',
      suipian: [suipian],
    });
  });
}

/** Fuwen (rune) items: MAINTYPE_FUWEN(3), delivered via GC_FUWEN_BAG_LIST (752). */
export function fuwenItems(): ItemData[] {
  return FUWEN_NAMES.map((name, index) => {
    const id = 4000 + index;
    const icon = ORDINARY_ITEM_IDS[(index * 7 + 3) % ORDINARY_ITEM_IDS.length] ?? 103;
    const fuwen: FuWenNet = {
      id,
      index,
      fenjieGet: 100,
      refine: 0,
      attrs: [{ key: 2, value: 9999 }, { key: 6, value: 999 }],
      skills: [],
      zhandouli: 9999,
    };
    return bagItem({
      id,
      cnt: 1,
      mainType: 3,
      subType: 0,
      order: index,
      icon,
      name: `符文·${name}`,
      rare: 4,
      desc1: '私服开发符文，属性充足。',
      fuwen: [fuwen],
    });
  });
}

/** Bag items delivered via GC_BAG_LIST (632): ordinary items, equipment and shards. */
export function allDeveloperItems(quantity: number): ItemData[] {
  return [
    ...developerItems(quantity),
    ...equipmentItems(),
    ...suipianItems(),
  ];
}

import { defineCodec, EmptyCodec } from '../../protocol/codec.js';
import type { GameReader, GameWriter } from '../../protocol/binary.js';
import {
  readHeroDynamic,
  readHeroSimple,
  readHeroSimpleArray,
  readItem,
  readItemArray,
  readSkillNet,
  writeHeroDynamic,
  writeHeroSimple,
  writeHeroSimpleArray,
  writeItem,
  writeItemArray,
  writeSkillNet,
  type HeroDynamic,
  type HeroSimple,
  type ItemData,
  type SkillNet,
} from './item-protocol.js';

export interface Attr {
  key: number;
  value: number;
}

export function writeAttr(writer: GameWriter, value: Attr): void {
  writer.writeI16(value.key).writeF64(value.value);
}

export function readAttr(reader: GameReader): Attr {
  return { key: reader.readI16(), value: reader.readF64() };
}

export const GC_ROLE_ATTR = defineCodec<readonly Attr[]>(
  941,
  reader => reader.readArray(readAttr),
  (writer, values) => writer.writeArray(values, writeAttr),
);

export interface Birthday {
  year: number;
  month: number;
  day: number;
}

export interface Tequan {
  lv: number;
  year: number;
  lux: number;
}

export interface RoleBase {
  uuid: string;
  name: string;
  identity: string;
  lv: number;
  head: number;
  headFrame: number;
  chenghaoID: number;
  chenghaoName: string;
  body: number;
  birthday: Birthday;
  sex: number;
  signature: string;
  zhandouli: number;
  unionUuid: string;
  bannerID: number;
  yellow: Tequan;
  blue: Tequan;
  serverName: string;
  createTime: number;
  signInCnt: number;
}

function readTequan(reader: GameReader): Tequan {
  return { lv: reader.readU8(), year: reader.readU8(), lux: reader.readU8() };
}

function writeTequan(writer: GameWriter, value: Tequan): void {
  writer.writeU8(value.lv).writeU8(value.year).writeU8(value.lux);
}

export function writeRoleBase(writer: GameWriter, value: RoleBase): void {
  writer.writeString(value.uuid).writeString(value.name).writeString(value.identity)
    .writeI16(value.lv).writeI32(value.head).writeI32(value.headFrame)
    .writeI32(value.chenghaoID).writeString(value.chenghaoName).writeI32(value.body)
    .writeI16(value.birthday.year).writeU8(value.birthday.month).writeU8(value.birthday.day)
    .writeU8(value.sex).writeString(value.signature).writeI32(value.zhandouli)
    .writeString(value.unionUuid).writeU8(value.bannerID);
  writeTequan(writer, value.yellow);
  writeTequan(writer, value.blue);
  writer.writeString(value.serverName).writeI32(value.createTime).writeI32(value.signInCnt);
}

export function readRoleBase(reader: GameReader): RoleBase {
  return {
    uuid: reader.readString(),
    name: reader.readString(),
    identity: reader.readString(),
    lv: reader.readI16(),
    head: reader.readI32(),
    headFrame: reader.readI32(),
    chenghaoID: reader.readI32(),
    chenghaoName: reader.readString(),
    body: reader.readI32(),
    birthday: { year: reader.readI16(), month: reader.readU8(), day: reader.readU8() },
    sex: reader.readU8(),
    signature: reader.readString(),
    zhandouli: reader.readI32(),
    unionUuid: reader.readString(),
    bannerID: reader.readU8(),
    yellow: readTequan(reader),
    blue: readTequan(reader),
    serverName: reader.readString(),
    createTime: reader.readI32(),
    signInCnt: reader.readI32(),
  };
}

export interface HumanInfo {
  roleBase: RoleBase;
  identity: string;
  bannerID: number;
  unionName: string;
  unionIdentity: string;
  unionFrame: number;
  vipLv: number;
  roleBody: number;
  bgBody: number;
  debug: number;
  wordLv: number;
  openDay: number;
  guideState: number;
  animationSkin: number;
}

export const GC_ZZ_HUMAN_INFO = defineCodec<HumanInfo>(
  1102,
  reader => ({
    roleBase: readRoleBase(reader),
    identity: reader.readString(),
    bannerID: reader.readU8(),
    unionName: reader.readString(),
    unionIdentity: reader.readString(),
    unionFrame: reader.readI32(),
    vipLv: reader.readU8(),
    roleBody: reader.readI32(),
    bgBody: reader.readI32(),
    debug: reader.readU8(),
    wordLv: reader.readI16(),
    openDay: reader.readI16(),
    guideState: reader.readU8(),
    animationSkin: reader.readI32(),
  }),
  (writer, value) => {
    writeRoleBase(writer, value.roleBase);
    writer.writeString(value.identity).writeU8(value.bannerID)
      .writeString(value.unionName).writeString(value.unionIdentity)
      .writeI32(value.unionFrame).writeU8(value.vipLv)
      .writeI32(value.roleBody).writeI32(value.bgBody).writeU8(value.debug)
      .writeI16(value.wordLv).writeI16(value.openDay)
      .writeU8(value.guideState).writeI32(value.animationSkin);
  },
);

export const GC_ENTER_CITY = new EmptyCodec(720);

export interface RoleRandomName {
  sex: number;
  name: string;
}

export const CG_ROLE_RANDOM_NAME = defineCodec<{ sex: number }>(
  400,
  reader => ({ sex: reader.readU8() }),
  (writer, value) => writer.writeU8(value.sex),
);
export const GC_ROLE_RANDOM_NAME = defineCodec<RoleRandomName>(
  951,
  reader => ({ sex: reader.readU8(), name: reader.readString() }),
  (writer, value) => writer.writeU8(value.sex).writeString(value.name),
);

export const CG_ROLE_CHANGE_NAME_QUERY = new EmptyCodec(395);
export const GC_ROLE_CHANGE_NAME_QUERY = defineCodec<{ price: number }>(
  946,
  reader => ({ price: reader.readI16() }),
  (writer, value) => writer.writeI16(value.price),
);

export interface CreateRole {
  name: string;
  sex: number;
  inviteCode: string;
}

export const CG_ROLE_CREATE_ROLE_CHANGE_MSG = defineCodec<CreateRole>(
  397,
  reader => ({
    name: reader.readString(64),
    sex: reader.readU8(),
    inviteCode: reader.readString(64),
  }),
  (writer, value) => writer.writeString(value.name).writeU8(value.sex).writeString(value.inviteCode),
);

export const GC_ROLE_CREATE_ROLE_CHANGE_MSG = defineCodec<{ result: number }>(
  948,
  reader => ({ result: reader.readU8() }),
  (writer, value) => writer.writeU8(value.result),
);

export const CG_ROLESYSTEM_QUERY = defineCodec<{ id: number }>(
  390,
  reader => ({ id: reader.readI16() }),
  (writer, value) => writer.writeI16(value.id),
);

export interface RoleSystemNet {
  id: number;
  isOpen: number;
  lv: number;
  needDay: number;
  dot: number;
  touch: number;
  lockType: number;
  name: string;
  desc: string;
  doubleDay: number;
  doubleDesc: string;
  panelID: number;
  double: number;
}

export function writeRoleSystem(writer: GameWriter, value: RoleSystemNet): void {
  writer.writeI16(value.id).writeU8(value.isOpen).writeI32(value.lv).writeI32(value.needDay)
    .writeU8(value.dot).writeU8(value.touch).writeU8(value.lockType)
    .writeString(value.name).writeString(value.desc)
    .writeU8(value.doubleDay).writeString(value.doubleDesc)
    .writeI16(value.panelID).writeU8(value.double);
}

export function readRoleSystem(reader: GameReader): RoleSystemNet {
  return {
    id: reader.readI16(), isOpen: reader.readU8(), lv: reader.readI32(), needDay: reader.readI32(),
    dot: reader.readU8(), touch: reader.readU8(), lockType: reader.readU8(),
    name: reader.readString(), desc: reader.readString(), doubleDay: reader.readU8(),
    doubleDesc: reader.readString(), panelID: reader.readI16(), double: reader.readU8(),
  };
}

export const GC_ROLESYSTEM_QUERY = defineCodec<RoleSystemNet[]>(
  940,
  reader => reader.readArray(readRoleSystem),
  (writer, values) => writer.writeArray(values, writeRoleSystem),
);

export const CG_ROLE_COMBATHERO_QUERY = defineCodec<{ type: number }>(
  396,
  reader => ({ type: reader.readU8() }),
  (writer, value) => writer.writeU8(value.type),
);

export const GC_ROLE_COMBATHERO_QUERY = defineCodec<{
  type: number;
  power: number;
  heroes: number[];
  combatType: number;
}>(
  947,
  reader => ({
    type: reader.readU8(), power: reader.readI32(), heroes: reader.readArray(r => r.readI32()),
    combatType: reader.readU8(),
  }),
  (writer, value) => {
    writer.writeU8(value.type).writeI32(value.power)
      .writeArray(value.heroes, (w, id) => w.writeI32(id)).writeU8(value.combatType);
  },
);

export const GC_BAG_LIST = defineCodec<ItemData[]>(
  632,
  readItemArray,
  (writer, items) => writeItemArray(writer, items),
);

export const GC_HERO_BAG_LIST = defineCodec<HeroSimple[]>(
  785,
  readHeroSimpleArray,
  (writer, heroes) => writeHeroSimpleArray(writer, heroes),
);

export interface HeadList {
  headID: number;
  isActive: number;
  desc: string;
  name: string;
  keepTime: number;
  camp: number;
  attr: Attr[];
}

function writeHeadList(writer: GameWriter, value: HeadList): void {
  writer.writeI32(value.headID).writeU8(value.isActive)
    .writeString(value.desc).writeString(value.name)
    .writeI32(value.keepTime).writeU8(value.camp)
    .writeArray(value.attr, writeAttr);
}

function readHeadList(reader: GameReader): HeadList {
  return {
    headID: reader.readI32(),
    isActive: reader.readU8(),
    desc: reader.readString(),
    name: reader.readString(),
    keepTime: reader.readI32(),
    camp: reader.readU8(),
    attr: reader.readArray(readAttr),
  };
}

export const CG_ROLE_HEAD_QUERY = defineCodec<{ type: number }>(
  398,
  reader => ({ type: reader.readU8() }),
  (writer, value) => writer.writeU8(value.type),
);

export const CG_ROLE_HEAD_SET = defineCodec<{ id: number; type: number; extra: number }>(
  399,
  reader => ({ id: reader.readI32(), type: reader.readU8(), extra: reader.readI32() }),
  (writer, value) => writer.writeI32(value.id).writeU8(value.type).writeI32(value.extra),
);

export const GC_ROLE_HEAD_SET = defineCodec<{ id: number; type: number; extra: number }>(
  950,
  reader => ({ id: reader.readI32(), type: reader.readU8(), extra: reader.readI32() }),
  (writer, value) => writer.writeI32(value.id).writeU8(value.type).writeI32(value.extra),
);

export const GC_ROLE_HEAD_QUERY = defineCodec<{
  type: number;
  list: HeadList[];
  extra: number[];
  useID: number;
}>(
  949,
  reader => ({
    type: reader.readU8(),
    list: reader.readArray(readHeadList),
    extra: reader.readArray(r => r.readU8()),
    useID: reader.readI32(),
  }),
  (writer, value) => {
    writer.writeU8(value.type).writeArray(value.list, writeHeadList)
      .writeArray(value.extra, (w, id) => w.writeU8(id)).writeI32(value.useID);
  },
);

export const CG_ROLE_BG_LH_QUERY = new EmptyCodec(391);

export interface BgAndLh {
  type: number;
  headList: HeadList[];
  useID: number;
}

export const GC_ROLE_BG_LH_QUERY = defineCodec<BgAndLh[]>(
  942,
  reader => reader.readArray(r => ({
    type: r.readU8(),
    headList: r.readArray(readHeadList),
    useID: r.readI32(),
  })),
  (writer, values) => writer.writeArray(values, (w, value) => {
    w.writeU8(value.type).writeArray(value.headList, writeHeadList).writeI32(value.useID);
  }),
);

export const CG_SKIN_BAG = new EmptyCodec(424);

export const GC_SKIN_BAG = defineCodec<{ type: number; count: number }>(
  970,
  reader => ({ type: reader.readU8(), count: reader.readI16() }),
  (writer, value) => writer.writeU8(value.type).writeI16(value.count),
);

export interface ChenghaoNet {
  id: number;
  name: string;
  attrs: Attr[];
  desc: string;
  isActive: number;
}

export const GC_CHENGHAO_QUERY = defineCodec<{ list: ChenghaoNet[]; activeID: number }>(
  683,
  reader => ({
    list: reader.readArray(r => ({
      id: r.readI16(),
      name: r.readString(),
      attrs: r.readArray(readAttr),
      desc: r.readString(),
      isActive: r.readU8(),
    })),
    activeID: reader.readI16(),
  }),
  (writer, value) => writer.writeArray(value.list, (w, item) => {
    w.writeI16(item.id).writeString(item.name)
      .writeArray(item.attrs, writeAttr)
      .writeString(item.desc).writeU8(item.isActive);
  }).writeI16(value.activeID),
);

export const CG_HERO_BAG_DOTS = new EmptyCodec(217);

export interface HeroBagDotNet {
  bagIndex: number;
  isDot: number;
}

export const GC_HERO_BAG_DOTS = defineCodec<{ dots: HeroBagDotNet[]; bookDot: number }>(
  782,
  reader => ({
    dots: reader.readArray(r => ({ bagIndex: r.readI32(), isDot: r.readU8() })),
    bookDot: reader.readU8(),
  }),
  (writer, value) => writer.writeArray(value.dots, (w, dot) => {
    w.writeI32(dot.bagIndex).writeU8(dot.isDot);
  }).writeU8(value.bookDot),
);

export interface HeroBookMsg {
  heros: HeroSimple;
  isDot: number;
}

export const CG_HERO_BOOK_QUERY_CS = defineCodec<{ campType: number }>(
  224,
  reader => ({ campType: reader.readU8() }),
  (writer, value) => writer.writeU8(value.campType),
);

export const GC_HERO_BOOK_QUERY_CS = defineCodec<{
  campType: number;
  list: HeroBookMsg[];
  dots: number[];
  flag: number;
}>(
  789,
  reader => ({
    campType: reader.readU8(),
    list: reader.readArray(r => ({
      heros: readHeroSimple(r),
      isDot: r.readU8(),
    })),
    dots: reader.readArray(r => r.readU8()),
    flag: reader.readU8(),
  }),
  (writer, value) => {
    writer.writeU8(value.campType)
      .writeArray(value.list, (w, msg) => {
        writeHeroSimple(w, msg.heros);
        w.writeU8(msg.isDot);
      })
      .writeArray(value.dots, (w, dot) => w.writeU8(dot))
      .writeU8(value.flag);
  },
);

export const CG_HERO_BAG_DYNAMIC = defineCodec<{ heroId: number; unknown: number }>(
  218,
  reader => ({ heroId: reader.readI32(), unknown: reader.readI16() }),
  (writer, value) => writer.writeI32(value.heroId).writeI16(value.unknown),
);

export const GC_HERO_BAG_DYNAMIC = defineCodec<{
  index: number;
  hero: HeroDynamic;
  flags: number[];
}>(
  783,
  reader => {
    const index = reader.readI16();
    const hero = readHeroDynamic(reader);
    const flags: number[] = [];
    for (let i = 0; i < 7; i += 1) flags.push(reader.readU8());
    return { index, hero, flags };
  },
  (writer, value) => {
    writer.writeI16(value.index);
    writeHeroDynamic(writer, value.hero);
    for (let index = 0; index < 7; index += 1) writer.writeU8(value.flags[index] ?? 0);
  },
);

export const CG_HERO_BAG_STATIC = defineCodec<{ heroId: number; unknown: number }>(
  221,
  reader => ({ heroId: reader.readI32(), unknown: reader.readU8() }),
  (writer, value) => writer.writeI32(value.heroId).writeU8(value.unknown),
);

export interface HeroStaticNet {
  id: number;
  name: string;
  body: number;
  job: number;
  normalAtkID: number;
  skillList: SkillNet[];
  beSkill: SkillNet[];
  weightLv: number;
  skin: number;
}

export const GC_HERO_BAG_STATIC = defineCodec<HeroStaticNet>(
  787,
  reader => ({
    id: reader.readI32(),
    name: reader.readString(),
    body: reader.readI32(),
    job: reader.readU8(),
    normalAtkID: reader.readI32(),
    skillList: reader.readArray(readSkillNet),
    beSkill: reader.readArray(readSkillNet),
    weightLv: reader.readU8(),
    skin: reader.readU8(),
  }),
  (writer, value) => {
    writer.writeI32(value.id).writeString(value.name).writeI32(value.body)
      .writeU8(value.job).writeI32(value.normalAtkID)
      .writeArray(value.skillList, writeSkillNet)
      .writeArray(value.beSkill, writeSkillNet)
      .writeU8(value.weightLv).writeU8(value.skin);
  },
);

export const GC_HERO_CAP_QUERY = defineCodec<{ capNum: number; buyZuanshi: number }>(
  791,
  reader => ({ capNum: reader.readI16(), buyZuanshi: reader.readI32() }),
  (writer, value) => writer.writeI16(value.capNum).writeI32(value.buyZuanshi),
);

export const GC_FUWEN_BAG_LIST = defineCodec<ItemData[]>(
  752,
  readItemArray,
  (writer, items) => writeItemArray(writer, items),
);

export interface XyGmGridNet {
  index: number;
  heroes: HeroSimple[];
  oldLV: number;
  leftTime: number;
}

export const CG_XINGYAOMEN_GONGMING_QUERY = new EmptyCodec(147);

export const CG_XINGYAOMEN_GONGMING_OPEN_QUERY = defineCodec<{ type: number }>(
  54,
  reader => ({ type: reader.readU8() }),
  (writer, value) => writer.writeU8(value.type),
);

export const GC_XINGYAOMEN_GONGMING_OPEN_QUERY = defineCodec<{ item: ItemData; num: number }>(
  570,
  reader => ({ item: readItem(reader), num: reader.readI32() }),
  (writer, value) => {
    writeItem(writer, value.item);
    writer.writeI32(value.num);
  },
);

export const GC_XINGYAOMEN_GONGMING_QUERY = defineCodec<{
  grids: XyGmGridNet[];
  param: number;
  heroes: HeroSimple[];
  item: ItemData;
}>(
  573,
  reader => ({
    grids: reader.readArray(r => ({
      index: r.readI16(),
      heroes: readHeroSimpleArray(r),
      oldLV: r.readI16(),
      leftTime: r.readI32(),
    })),
    param: reader.readI16(),
    heroes: readHeroSimpleArray(reader),
    item: readItem(reader),
  }),
  (writer, value) => {
    writer.writeArray(value.grids, (w, grid) => {
      w.writeI16(grid.index);
      writeHeroSimpleArray(w, grid.heroes);
      w.writeI16(grid.oldLV).writeI32(grid.leftTime);
    }).writeI16(value.param);
    writeHeroSimpleArray(writer, value.heroes);
    writeItem(writer, value.item);
  },
);

export const CG_SKIN_HERO_V2 = defineCodec<{ param: number }>(
  1296,
  reader => ({ param: reader.readI32() }),
  (writer, value) => writer.writeI32(value.param),
);

export interface SkinNet {
  id: number;
  heroName: string;
  name: string;
  desc: string;
  head: number;
  body: number;
  icon: number;
  camp: number;
  order: number;
  type: number;
  upID: number;
  attrs: Attr[];
  fenjie: ItemData[];
  upAddExp: number;
  upNeedExp: number;
  ronghe: number;
  quality: number;
  activate_type: number;
  activate_item: number;
}

export interface SkinBagNet {
  data: SkinNet;
  ind: number;
  isOn: number;
}

export const GC_SKIN_HERO_V2 = defineCodec<{ list: SkinBagNet[]; param: number }>(
  1297,
  reader => ({
    list: reader.readArray(r => ({
      data: {
        id: r.readI32(),
        heroName: r.readString(),
        name: r.readString(),
        desc: r.readString(),
        head: r.readI32(),
        body: r.readI32(),
        icon: r.readI32(),
        camp: r.readI32(),
        order: r.readI32(),
        type: r.readU8(),
        upID: r.readI32(),
        attrs: r.readArray(readAttr),
        fenjie: readItemArray(r),
        upAddExp: r.readI32(),
        upNeedExp: r.readI32(),
        ronghe: r.readU8(),
        quality: r.readU8(),
        activate_type: r.readI32(),
        activate_item: r.readI32(),
      },
      ind: r.readI32(),
      isOn: r.readU8(),
    })),
    param: reader.readI32(),
  }),
  (writer, value) => {
    writer.writeArray(value.list, (w, bag) => {
      const d = bag.data;
      w.writeI32(d.id).writeString(d.heroName).writeString(d.name).writeString(d.desc)
        .writeI32(d.head).writeI32(d.body).writeI32(d.icon).writeI32(d.camp)
        .writeI32(d.order).writeU8(d.type).writeI32(d.upID)
        .writeArray(d.attrs, writeAttr)
        .writeArray(d.fenjie, (w2, item) => writeItem(w2, item))
        .writeI32(d.upAddExp).writeI32(d.upNeedExp)
        .writeU8(d.ronghe).writeU8(d.quality)
        .writeI32(d.activate_type).writeI32(d.activate_item);
      w.writeI32(bag.ind).writeU8(bag.isOn);
    }).writeI32(value.param);
  },
);

import { defineCodec, EmptyCodec } from '../../protocol/codec.js';
import type { GameReader, GameWriter } from '../../protocol/binary.js';
import {
  readHeroSimpleArray,
  readItemArray,
  writeHeroSimpleArray,
  writeItemArray,
  type HeroSimple,
  type ItemData,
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

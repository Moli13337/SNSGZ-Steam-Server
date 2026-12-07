import type { GameReader, GameWriter } from '../../protocol/binary.js';

export interface AttrPair {
  key: number;
  value: number;
}

export interface SuitNet {
  id: number;
  name: string;
  num: number;
  attr: AttrPair[];
}

export interface EquipNet {
  uuid: string;
  putUuid: string;
  index: number;
  level: number;
  exp: number;
  star: number;
  baseAttr: AttrPair[];
  tzAttr: AttrPair[];
  suit: SuitNet[];
  job: number;
  jobAttr: AttrPair[];
  camp: number;
  campAttr: AttrPair[];
  args: number[];
}

export interface SuiPianNet {
  star: number;
  camp: number;
  fullcnt: number;
  grade: number;
  get: number;
}

export interface FuwenSkillInfo {
  skillID: number;
  skillIcon: number;
  skillName: string;
  skillDesc: string;
  isRare: number;
  lv: number;
  isOnlyBinshu: number;
}

export interface FuWenNet {
  id: number;
  index: number;
  fenjieGet: number;
  refine: number;
  attrs: AttrPair[];
  skills: FuwenSkillInfo[];
  zhandouli: number;
}

export interface ItemData {
  id: number;
  cnt: number;
  mainType: number;
  subType: number;
  order: number;
  icon: number;
  name: string;
  rare: number;
  desc1: string;
  desc2: string;
  panelID: number;
  getway: number[];
  priceIcon: number;
  price: number;
  opflag: number;
  score: number;
  equip: EquipNet[];
  suipian: SuiPianNet[];
  fuwen: FuWenNet[];
  isShow: number;
  effects: number;
}

function writeAttrPair(writer: GameWriter, value: AttrPair): void {
  writer.writeI16(value.key).writeF64(value.value);
}

function readAttrPair(reader: GameReader): AttrPair {
  return { key: reader.readI16(), value: reader.readF64() };
}

function writeSuitNet(writer: GameWriter, value: SuitNet): void {
  writer.writeI32(value.id).writeString(value.name).writeI16(value.num)
    .writeArray(value.attr, writeAttrPair);
}

function readSuitNet(reader: GameReader): SuitNet {
  return {
    id: reader.readI32(),
    name: reader.readString(),
    num: reader.readI16(),
    attr: reader.readArray(readAttrPair),
  };
}

function writeEquipNet(writer: GameWriter, value: EquipNet): void {
  writer.writeString(value.uuid).writeString(value.putUuid)
    .writeI16(value.index).writeU8(value.level).writeI32(value.exp)
    .writeU8(value.star)
    .writeArray(value.baseAttr, writeAttrPair)
    .writeArray(value.tzAttr, writeAttrPair)
    .writeArray(value.suit, writeSuitNet)
    .writeU8(value.job)
    .writeArray(value.jobAttr, writeAttrPair)
    .writeU8(value.camp)
    .writeArray(value.campAttr, writeAttrPair)
    .writeArray(value.args, (w, id) => w.writeI32(id));
}

function readEquipNet(reader: GameReader): EquipNet {
  return {
    uuid: reader.readString(),
    putUuid: reader.readString(),
    index: reader.readI16(),
    level: reader.readU8(),
    exp: reader.readI32(),
    star: reader.readU8(),
    baseAttr: reader.readArray(readAttrPair),
    tzAttr: reader.readArray(readAttrPair),
    suit: reader.readArray(readSuitNet),
    job: reader.readU8(),
    jobAttr: reader.readArray(readAttrPair),
    camp: reader.readU8(),
    campAttr: reader.readArray(readAttrPair),
    args: reader.readArray(r => r.readI32()),
  };
}

function writeSuiPianNet(writer: GameWriter, value: SuiPianNet): void {
  writer.writeU8(value.star).writeU8(value.camp).writeI16(value.fullcnt)
    .writeU8(value.grade).writeU8(value.get);
}

function readSuiPianNet(reader: GameReader): SuiPianNet {
  return {
    star: reader.readU8(),
    camp: reader.readU8(),
    fullcnt: reader.readI16(),
    grade: reader.readU8(),
    get: reader.readU8(),
  };
}

function writeFuwenSkillInfo(writer: GameWriter, value: FuwenSkillInfo): void {
  writer.writeI32(value.skillID).writeI32(value.skillIcon)
    .writeString(value.skillName).writeString(value.skillDesc)
    .writeI32(value.isRare).writeU8(value.lv).writeU8(value.isOnlyBinshu);
}

function readFuwenSkillInfo(reader: GameReader): FuwenSkillInfo {
  return {
    skillID: reader.readI32(),
    skillIcon: reader.readI32(),
    skillName: reader.readString(),
    skillDesc: reader.readString(),
    isRare: reader.readI32(),
    lv: reader.readU8(),
    isOnlyBinshu: reader.readU8(),
  };
}

function writeFuWenNet(writer: GameWriter, value: FuWenNet): void {
  writer.writeI32(value.id).writeI32(value.index).writeI32(value.fenjieGet)
    .writeI32(value.refine)
    .writeArray(value.attrs, writeAttrPair)
    .writeArray(value.skills, writeFuwenSkillInfo)
    .writeF64(value.zhandouli);
}

function readFuWenNet(reader: GameReader): FuWenNet {
  return {
    id: reader.readI32(),
    index: reader.readI32(),
    fenjieGet: reader.readI32(),
    refine: reader.readI32(),
    attrs: reader.readArray(readAttrPair),
    skills: reader.readArray(readFuwenSkillInfo),
    zhandouli: reader.readF64(),
  };
}

export function writeItem(writer: GameWriter, item: ItemData): void {
  writer.writeI32(item.id).writeF64(item.cnt)
    .writeI8(item.mainType).writeI8(item.subType)
    .writeI32(item.order).writeI32(item.icon)
    .writeString(item.name).writeI8(item.rare)
    .writeString(item.desc1).writeString(item.desc2).writeI16(item.panelID);
  writer.writeArray(item.getway, (w, id) => w.writeI16(id));
  writer.writeI32(item.priceIcon).writeI32(item.price)
    .writeI16(item.opflag).writeI32(item.score);
  writer.writeArray(item.equip, writeEquipNet);
  writer.writeArray(item.suipian, writeSuiPianNet);
  writer.writeArray(item.fuwen, writeFuWenNet);
  writer.writeI8(item.isShow).writeI32(item.effects);
}

export function readItem(reader: GameReader): ItemData {
  const item: ItemData = {
    id: reader.readI32(), cnt: reader.readF64(), mainType: reader.readI8(), subType: reader.readI8(),
    order: reader.readI32(), icon: reader.readI32(), name: reader.readString(), rare: reader.readI8(),
    desc1: reader.readString(), desc2: reader.readString(), panelID: reader.readI16(),
    getway: reader.readArray(r => r.readI16()), priceIcon: reader.readI32(), price: reader.readI32(),
    opflag: reader.readI16(), score: reader.readI32(),
    equip: reader.readArray(readEquipNet),
    suipian: reader.readArray(readSuiPianNet),
    fuwen: reader.readArray(readFuWenNet),
    isShow: reader.readI8(), effects: reader.readI32(),
  };
  return item;
}

export function writeItemArray(writer: GameWriter, items: readonly ItemData[]): void {
  writer.writeI16(items.length);
  for (const item of items) writeItem(writer, item);
}

export function readItemArray(reader: GameReader): ItemData[] {
  return reader.readArray(readItem);
}

export interface HeroGeneral {
  cm: number;
  age: number;
  character: string;
  kg: number;
  cup: string;
  interest: string;
  desc: string;
}

export interface HeroSimple {
  id: number;
  index: number;
  uuid: string;
  icon: number;
  lv: number;
  camp: number;
  job: number;
  zhandouli: number;
  star: number;
  quality: number;
  isget: number;
  isLock: number;
  hp: number;
  hpMax: number;
  up: number;
  gl: number;
  body: number;
  cnt: number;
  weightLv: number;
  name: string;
  grade: number;
  jobDesc: string;
  label: string;
  order: number;
  isGongMing: number;
  general: HeroGeneral[];
  skin: number;
}

function writeHeroGeneral(writer: GameWriter, value: HeroGeneral): void {
  writer.writeI32(value.cm).writeI32(value.age).writeString(value.character)
    .writeI32(value.kg).writeString(value.cup).writeString(value.interest)
    .writeString(value.desc);
}

function readHeroGeneral(reader: GameReader): HeroGeneral {
  return {
    cm: reader.readI32(),
    age: reader.readI32(),
    character: reader.readString(),
    kg: reader.readI32(),
    cup: reader.readString(),
    interest: reader.readString(),
    desc: reader.readString(),
  };
}

export function writeHeroSimple(writer: GameWriter, hero: HeroSimple): void {
  writer.writeI32(hero.id).writeI16(hero.index).writeString(hero.uuid)
    .writeI32(hero.icon).writeI16(hero.lv)
    .writeU8(hero.camp).writeU8(hero.job)
    .writeF64(hero.zhandouli)
    .writeU8(hero.star).writeU8(hero.quality).writeU8(hero.isget).writeU8(hero.isLock)
    .writeI32(hero.hp).writeI32(hero.hpMax)
    .writeU8(hero.up).writeU8(hero.gl)
    .writeI32(hero.body).writeI32(hero.cnt).writeU8(hero.weightLv)
    .writeString(hero.name)
    .writeU8(hero.grade)
    .writeString(hero.jobDesc).writeString(hero.label)
    .writeU8(hero.order).writeU8(hero.isGongMing)
    .writeArray(hero.general, writeHeroGeneral)
    .writeU8(hero.skin);
}

export function readHeroSimple(reader: GameReader): HeroSimple {  return {
    id: reader.readI32(),
    index: reader.readI16(),
    uuid: reader.readString(),
    icon: reader.readI32(),
    lv: reader.readI16(),
    camp: reader.readU8(),
    job: reader.readU8(),
    zhandouli: reader.readF64(),
    star: reader.readU8(),
    quality: reader.readU8(),
    isget: reader.readU8(),
    isLock: reader.readU8(),
    hp: reader.readI32(),
    hpMax: reader.readI32(),
    up: reader.readU8(),
    gl: reader.readU8(),
    body: reader.readI32(),
    cnt: reader.readI32(),
    weightLv: reader.readU8(),
    name: reader.readString(),
    grade: reader.readU8(),
    jobDesc: reader.readString(),
    label: reader.readString(),
    order: reader.readU8(),
    isGongMing: reader.readU8(),
    general: reader.readArray(readHeroGeneral),
    skin: reader.readU8(),
  };
}

export function writeHeroSimpleArray(writer: GameWriter, heroes: readonly HeroSimple[]): void {
  writer.writeI16(heroes.length);
  for (const hero of heroes) writeHeroSimple(writer, hero);
}

export function readHeroSimpleArray(reader: GameReader): HeroSimple[] {
  return reader.readArray(readHeroSimple);
}

export interface BuffNet {
  id: number;
  name: string;
  desc: string;
}

export interface SkillNet {
  id: number;
  icon: string;
  name: string;
  type: number;
  desc: string;
  need: number;
  lv: number;
  cd: number[];
  buff: BuffNet[];
  lvUpDesc: string;
}

export interface HeroSkin {
  name: string;
  body: number;
  normalAtkID: number;
  skillList: SkillNet[];
  beSkill: SkillNet[];
}

export interface HeroDynamic {
  id: number;
  uuid: string;
  lv: number;
  head: number;
  maxLv: number;
  zhandouli: number;
  quality: number;
  star: number;
  upLv: number;
  upLvJinbi: number;
  upLvSoul: number;
  attrs: AttrPair[];
  skin: HeroSkin[];
  techLv: number;
  maxQuality: number;
  skillList: SkillNet[];
  beSkill: SkillNet[];
}

function writeBuffNet(writer: GameWriter, value: BuffNet): void {
  writer.writeI32(value.id).writeString(value.name).writeString(value.desc);
}

export function writeSkillNet(writer: GameWriter, value: SkillNet): void {
  writer.writeI32(value.id).writeString(value.icon).writeString(value.name)
    .writeU8(value.type).writeString(value.desc).writeU8(value.need)
    .writeI32(value.lv)
    .writeArray(value.cd, (w, id) => w.writeU8(id))
    .writeArray(value.buff, writeBuffNet)
    .writeString(value.lvUpDesc);
}

export function readSkillNet(reader: GameReader): SkillNet {
  return {
    id: reader.readI32(),
    icon: reader.readString(),
    name: reader.readString(),
    type: reader.readU8(),
    desc: reader.readString(),
    need: reader.readU8(),
    lv: reader.readI32(),
    cd: reader.readArray(r => r.readU8()),
    buff: reader.readArray(r => ({
      id: r.readI32(), name: r.readString(), desc: r.readString(),
    })),
    lvUpDesc: reader.readString(),
  };
}

function writeHeroSkin(writer: GameWriter, value: HeroSkin): void {
  writer.writeString(value.name).writeI32(value.body).writeI32(value.normalAtkID)
    .writeArray(value.skillList, writeSkillNet)
    .writeArray(value.beSkill, writeSkillNet);
}

function readHeroSkin(reader: GameReader): HeroSkin {
  return {
    name: reader.readString(),
    body: reader.readI32(),
    normalAtkID: reader.readI32(),
    skillList: reader.readArray(readSkillNet),
    beSkill: reader.readArray(readSkillNet),
  };
}

export function writeHeroDynamic(writer: GameWriter, value: HeroDynamic): void {
  writer.writeI32(value.id).writeString(value.uuid).writeI16(value.lv)
    .writeI32(value.head).writeI16(value.maxLv).writeF64(value.zhandouli)
    .writeU8(value.quality).writeU8(value.star)
    .writeU8(value.upLv).writeI32(value.upLvJinbi).writeI32(value.upLvSoul)
    .writeArray(value.attrs, writeAttrPair)
    .writeArray(value.skin, writeHeroSkin)
    .writeI32(value.techLv).writeU8(value.maxQuality)
    .writeArray(value.skillList, writeSkillNet)
    .writeArray(value.beSkill, writeSkillNet);
}

export function readHeroDynamic(reader: GameReader): HeroDynamic {
  return {
    id: reader.readI32(),
    uuid: reader.readString(),
    lv: reader.readI16(),
    head: reader.readI32(),
    maxLv: reader.readI16(),
    zhandouli: reader.readF64(),
    quality: reader.readU8(),
    star: reader.readU8(),
    upLv: reader.readU8(),
    upLvJinbi: reader.readI32(),
    upLvSoul: reader.readI32(),
    attrs: reader.readArray(readAttrPair),
    skin: reader.readArray(readHeroSkin),
    techLv: reader.readI32(),
    maxQuality: reader.readU8(),
    skillList: reader.readArray(readSkillNet),
    beSkill: reader.readArray(readSkillNet),
  };
}

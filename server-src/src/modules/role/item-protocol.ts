import type { GameReader, GameWriter } from '../../protocol/binary.js';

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
  equip: unknown[];
  suipian: unknown[];
  fuwen: unknown[];
  isShow: number;
  effects: number;
}

export function writeEmptyItemArray(writer: GameWriter): void {
  writer.writeI16(0);
}

export function writeItemArray(writer: GameWriter, items: readonly ItemData[]): void {
  writer.writeI16(items.length);
  for (const item of items) {
    writer.writeI32(item.id).writeF64(item.cnt)
      .writeI8(item.mainType).writeI8(item.subType)
      .writeI32(item.order).writeI32(item.icon)
      .writeString(item.name).writeI8(item.rare)
      .writeString(item.desc1).writeString(item.desc2).writeI16(item.panelID);
    writer.writeArray(item.getway, (w, id) => w.writeI16(id));
    writer.writeI32(item.priceIcon).writeI32(item.price)
      .writeI16(item.opflag).writeI32(item.score);
    if (item.equip.length || item.suipian.length || item.fuwen.length) {
      throw new Error('nested item equipment encoding is not implemented');
    }
    writeEmptyItemArray(writer);
    writeEmptyItemArray(writer);
    writeEmptyItemArray(writer);
    writer.writeI8(item.isShow).writeI32(item.effects);
  }
}

export function readItemArray(reader: GameReader): ItemData[] {
  return reader.readArray(itemReader);
}

function itemReader(reader: GameReader): ItemData {
  const item: ItemData = {
    id: reader.readI32(), cnt: reader.readF64(), mainType: reader.readI8(), subType: reader.readI8(),
    order: reader.readI32(), icon: reader.readI32(), name: reader.readString(), rare: reader.readI8(),
    desc1: reader.readString(), desc2: reader.readString(), panelID: reader.readI16(),
    getway: reader.readArray(r => r.readI16()), priceIcon: reader.readI32(), price: reader.readI32(),
    opflag: reader.readI16(), score: reader.readI32(), equip: [], suipian: [], fuwen: [],
    isShow: reader.readI8(), effects: reader.readI32(),
  };
  const equipCount = reader.readI16();
  if (equipCount !== 0) throw new Error(`equip decoding not implemented: ${equipCount}`);
  const suipianCount = reader.readI16();
  if (suipianCount !== 0) throw new Error(`suipian decoding not implemented: ${suipianCount}`);
  const fuwenCount = reader.readI16();
  if (fuwenCount !== 0) throw new Error(`fuwen decoding not implemented: ${fuwenCount}`);
  return item;
}

export interface HeroSimple {
  id: number;
}

export function writeHeroSimpleArray(writer: GameWriter, heroes: readonly HeroSimple[]): void {
  if (heroes.length !== 0) throw new Error('HeroSimple encoding is not implemented for non-empty lists');
  writer.writeI16(0);
}

export function readHeroSimpleArray(reader: GameReader): HeroSimple[] {
  const count = reader.readI16();
  if (count !== 0) throw new Error(`HeroSimple decoding is not implemented: ${count}`);
  return [];
}

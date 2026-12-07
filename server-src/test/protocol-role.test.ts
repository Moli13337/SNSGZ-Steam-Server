import { describe, expect, it } from 'vitest';
import { GameReader, GameWriter } from '../src/protocol/binary.js';
import {
  GC_BAG_LIST,
  GC_ENTER_CITY,
  GC_HERO_BAG_LIST,
  GC_ROLE_ATTR,
  GC_ROLE_COMBATHERO_QUERY,
  GC_ROLE_CREATE_ROLE_CHANGE_MSG,
  GC_ROLE_RANDOM_NAME,
  GC_ROLESYSTEM_QUERY,
  GC_ZZ_HUMAN_INFO,
  readRoleBase,
  writeRoleBase,
  type HumanInfo,
  type RoleBase,
} from '../src/modules/role/protocol.js';
import { createRoleGuideStep, GC_GUIDE_STEP } from '../src/modules/guide/protocol.js';
import { developerItems, ORDINARY_ITEM_IDS } from '../src/modules/role/resource-catalog.js';

function roundTrip<T>(codec: { encode(writer: GameWriter, value: T): void; decode(reader: GameReader): T }, value: T): T {
  const writer = new GameWriter();
  codec.encode(writer, value);
  const reader = new GameReader(writer.toUint8Array());
  const result = codec.decode(reader);
  reader.assertEnd();
  return result;
}

const roleBase: RoleBase = {
  uuid: '00000000-0000-4000-8000-000000000001',
  name: '星野旅人',
  identity: 'tester',
  lv: 1,
  head: 1001,
  headFrame: 0,
  chenghaoID: 0,
  chenghaoName: '',
  body: 2001,
  birthday: { year: 2000, month: 12, day: 31 },
  sex: 2,
  signature: 'hello',
  zhandouli: 42,
  unionUuid: '',
  bannerID: 0,
  yellow: { lv: 1, year: 2, lux: 3 },
  blue: { lv: 4, year: 5, lux: 6 },
  serverName: 'S1',
  createTime: 1_700_000_000,
  signInCnt: 7,
};

const human: HumanInfo = {
  roleBase,
  identity: 'tester',
  bannerID: 0,
  unionName: 'union',
  unionIdentity: 'uid',
  unionFrame: 0,
  vipLv: 3,
  roleBody: 2001,
  bgBody: 0,
  debug: 0,
  wordLv: 0,
  openDay: 1,
  guideState: 0,
  animationSkin: 2001,
};

describe('role protocol structures', () => {
  it('round-trips RoleBase and the complete 1102 human info layout', () => {
    const writer = new GameWriter();
    writeRoleBase(writer, roleBase);
    const reader = new GameReader(writer.toUint8Array());
    expect(readRoleBase(reader)).toEqual(roleBase);
    reader.assertEnd();
    expect(roundTrip(GC_ZZ_HUMAN_INFO, human)).toEqual(human);
  });

  it('round-trips attribute arrays and role system arrays', () => {
    expect(roundTrip(GC_ROLE_ATTR, [
      { key: 1, value: 1 }, { key: 5, value: 10_000 }, { key: 6, value: 100_000 },
    ])).toHaveLength(3);

    const systems = [101, 1001].map(id => ({
      id, isOpen: 1, lv: 1, needDay: 0, dot: 0, touch: 1, lockType: 0,
      name: '', desc: '', doubleDay: 0, doubleDesc: '', panelID: id, double: 0,
    }));
    expect(roundTrip(GC_ROLESYSTEM_QUERY, systems)).toEqual(systems);
  });

  it('round-trips creation, random name, formation, empty lists and enter city', () => {
    expect(roundTrip(GC_ROLE_RANDOM_NAME, { sex: 1, name: '测试' })).toEqual({ sex: 1, name: '测试' });
    expect(roundTrip(GC_ROLE_CREATE_ROLE_CHANGE_MSG, { result: 0 })).toEqual({ result: 0 });
    expect(roundTrip(GC_ROLE_COMBATHERO_QUERY, {
      type: 0, power: 0, heroes: [], combatType: 1,
    })).toEqual({ type: 0, power: 0, heroes: [], combatType: 1 });
    expect(roundTrip(GC_BAG_LIST, [])).toEqual([]);
    const items = developerItems(999_999);
    const decodedItems = roundTrip(GC_BAG_LIST, items);
    expect(decodedItems).toHaveLength(ORDINARY_ITEM_IDS.length);
    expect(decodedItems.every(item => item.cnt === 999_999)).toBe(true);
    expect(roundTrip(GC_HERO_BAG_LIST, [])).toEqual([]);
    expect(roundTrip(GC_ENTER_CITY, {})).toEqual({});
  });

  it('round-trips the minimal create-role guide step', () => {
    const steps = [createRoleGuideStep()];
    const decoded = roundTrip(GC_GUIDE_STEP, steps);
    expect(decoded).toEqual(steps);
    expect(JSON.parse(decoded[0]!.behavior)).toEqual(['changeName', ['1007']]);
  });
});

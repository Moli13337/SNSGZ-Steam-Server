import type { ItemData } from './item-protocol.js';

/** Ordinary currencies/materials exported as ITEM_* by the client. */
export const ORDINARY_ITEM_IDS = [
  103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 115, 116, 117, 118,
  119, 120, 121, 122, 124, 125, 126, 127, 128, 129, 132, 133, 134, 135,
  136, 149, 150, 151, 163, 164, 165, 171, 174, 175, 176, 184, 186, 187,
  234, 299, 537, 538, 539, 585, 830,
] as const;

export function developerItems(quantity: number): ItemData[] {
  return ORDINARY_ITEM_IDS.map(id => ({
    id,
    cnt: quantity,
    mainType: 0,
    subType: 0,
    order: 0,
    icon: id,
    name: '',
    rare: 0,
    desc1: '',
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

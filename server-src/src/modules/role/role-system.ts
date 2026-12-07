import type { RoleSystemNet } from './protocol.js';

export const ROLE_SYSTEM_IDS = [
  101, 102, 103, 104, 105, 106, 107, 108,
  201, 202, 203, 204, 205, 206, 207,
  301, 302, 401, 402, 501, 502,
  601, 602, 603, 604, 605, 606,
  701, 702, 703, 704, 801, 802, 803, 901,
  1001, 1002, 1003, 1004, 1005, 1006,
  1101, 1102, 1103, 1104, 1105,
  1201, 1202, 1203, 1204, 1205, 1206, 1207, 1208, 1209, 12100,
  1300, 1301, 1302, 1303, 1401, 1402,
  2001, 2002, 10010, 10009, 10023,
] as const;

export function initialRoleSystems(level: number, unlockAll = true): RoleSystemNet[] {
  return ROLE_SYSTEM_IDS.map(id => {
    const requiredLevel = level;
    const isOpen = unlockAll ? 1 : 0;
    return {
      id,
      isOpen,
      lv: requiredLevel,
      needDay: 0,
      dot: 0,
      touch: 1,
      lockType: 0,
      name: '',
      desc: '',
      doubleDay: 0,
      doubleDesc: '',
      panelID: id,
      double: 0,
    };
  });
}

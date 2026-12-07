import { describe, expect, it } from 'vitest';
import { ROLE_SYSTEM_IDS, initialRoleSystems } from '../src/modules/role/role-system.js';

describe('role system initial data', () => {
  it('contains every role-system constant used by the client', () => {
    const required = [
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
    ];
    expect([...ROLE_SYSTEM_IDS].sort((a, b) => a - b)).toEqual(required.sort((a, b) => a - b));
  });

  it('unlocks every system for the full-access developer template', () => {
    const systems = initialRoleSystems(999, true);
    const byId = new Map(systems.map(system => [system.id, system]));
    for (const id of [1101, 1102, 1104, 1105, 1204, 1205, 1207, 1300]) {
      expect(byId.get(id), `missing role system ${id}`).toBeDefined();
      expect(byId.get(id)?.lockType).toBeTypeOf('number');
      expect(byId.get(id)?.double).toBe(0);
    }
    expect(byId.get(1104)).toMatchObject({ isOpen: 1, lockType: 0 });
    expect(byId.get(1204)).toMatchObject({ isOpen: 1, lockType: 0 });
    expect(systems.every(system => system.isOpen === 1)).toBe(true);
  });
});

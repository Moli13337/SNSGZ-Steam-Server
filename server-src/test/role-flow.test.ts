import { afterEach, describe, expect, it } from 'vitest';
import { GameReader, GameWriter } from '../src/protocol/binary.js';
import { CG_ASK_LOGIN } from '../src/modules/auth/protocol.js';
import {
  CG_ROLE_CREATE_ROLE_CHANGE_MSG,
  CG_ROLE_RANDOM_NAME,
  GC_ROLE_CREATE_ROLE_CHANGE_MSG,
  GC_ROLE_RANDOM_NAME,
} from '../src/modules/role/protocol.js';
import { startTestServer, TestClient } from './support/test-server.js';

let server: Awaited<ReturnType<typeof startTestServer>> | undefined;
const clients: TestClient[] = [];

afterEach(async () => {
  await Promise.all(clients.splice(0).map(client => client.close().catch(() => undefined)));
  await server?.close();
  server = undefined;
});

async function connectAndLogin(account = 'role-tester'): Promise<TestClient> {
  const client = await TestClient.connect(server!.url);
  clients.push(client);
  const writer = new GameWriter();
  CG_ASK_LOGIN.encode(writer, {
    account: `1-${account}`, timestamp: 1, authKey: '', lang: 'cn', region: 'CN',
    userIp: '127.0.0.1', pfJson: '{}',
  });
  client.send(62, writer.toUint8Array());
  await new Promise(resolve => setTimeout(resolve, 30));
  return client;
}

function createRolePacket(name: string, sex = 1): Uint8Array {
  const writer = new GameWriter();
  CG_ROLE_CREATE_ROLE_CHANGE_MSG.encode(writer, { name, sex, inviteCode: '' });
  return writer.toUint8Array();
}

describe('role creation flow', () => {
  it('creates a role, rejects duplicate creation and restores it after reconnect', async () => {
    server = await startTestServer();
    const client = await connectAndLogin();

    const randomWriter = new GameWriter();
    CG_ROLE_RANDOM_NAME.encode(randomWriter, { sex: 2 });
    client.send(400, randomWriter.toUint8Array());
    const random = await client.next(951);
    const randomReader = new GameReader(random!.payload);
    const randomName = GC_ROLE_RANDOM_NAME.decode(randomReader);
    randomReader.assertEnd();
    expect(randomName.sex).toBe(2);
    expect(randomName.name.length).toBeGreaterThan(1);

    client.send(397, createRolePacket('星野旅人'));
    const created = await client.next(948);
    const createReader = new GameReader(created!.payload);
    expect(GC_ROLE_CREATE_ROLE_CHANGE_MSG.decode(createReader)).toEqual({ result: 0 });
    createReader.assertEnd();
    expect(server.roles.roles).toHaveLength(1);
    expect(server.roles.roles[0]).toMatchObject({ name: '星野旅人', sex: 1, level: 999 });

    client.send(397, createRolePacket('另一个名字'));
    const duplicate = await client.next(948);
    const duplicateReader = new GameReader(duplicate!.payload);
    expect(GC_ROLE_CREATE_ROLE_CHANGE_MSG.decode(duplicateReader)).toEqual({ result: 1 });
    expect(server.roles.roles).toHaveLength(1);

    await client.close();
    await connectAndLogin();
    const session = [...server.sessions['byAccount'].values()][0];
    expect(session?.role?.name).toBe('星野旅人');
    expect(session?.role?.attributes[5]).toBe(999_999);
    expect(session?.role?.attributes[6]).toBe(999_999);
  });

  it('rejects duplicate role names and invalid names without persistence', async () => {
    server = await startTestServer();
    const first = await connectAndLogin('first');
    first.send(397, createRolePacket('唯一名字'));
    expect((await first.next(948))?.messageId).toBe(948);

    const second = await connectAndLogin('second');
    second.send(397, createRolePacket('唯一名字'));
    const duplicate = await second.next(948);
    const reader = new GameReader(duplicate!.payload);
    expect(GC_ROLE_CREATE_ROLE_CHANGE_MSG.decode(reader).result).toBe(1);

    second.send(397, createRolePacket(' '));
    const invalid = await second.next(948);
    const invalidReader = new GameReader(invalid!.payload);
    expect(GC_ROLE_CREATE_ROLE_CHANGE_MSG.decode(invalidReader).result).toBe(1);
    expect(server.roles.roles).toHaveLength(1);
  });
});

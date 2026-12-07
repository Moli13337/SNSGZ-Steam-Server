import { afterEach, describe, expect, it } from 'vitest';
import { GameReader, GameWriter } from '../src/protocol/binary.js';
import { CG_ASK_LOGIN, GC_HEART_BEAT } from '../src/modules/auth/protocol.js';
import { startTestServer, TestClient } from './support/test-server.js';

let server: Awaited<ReturnType<typeof startTestServer>> | undefined;
const clients: TestClient[] = [];

afterEach(async () => {
  await Promise.all(clients.splice(0).map(client => client.close().catch(() => undefined)));
  await server?.close();
  server = undefined;
});

async function login(client: TestClient, account = 'tester'): Promise<void> {
  const writer = new GameWriter();
  CG_ASK_LOGIN.encode(writer, {
    account: `1-${account}`,
    timestamp: Math.floor(Date.now() / 1000),
    authKey: '',
    lang: 'cn',
    region: 'CN',
    userIp: '127.0.0.1',
    pfJson: '{}',
  });
  client.send(62, writer.toUint8Array());
  await new Promise(resolve => setTimeout(resolve, 30));
}

describe('WebSocket authentication and heartbeat', () => {
  it('logs in and answers heartbeat 213 with 772', async () => {
    server = await startTestServer();
    const client = await TestClient.connect(server.url);
    clients.push(client);
    await login(client);
    expect(server.sessions.size()).toBe(1);

    client.send(213);
    const response = await client.next(772);
    expect(response).toBeDefined();
    const reader = new GameReader(response.payload);
    const message = GC_HEART_BEAT.decode(reader);
    reader.assertEnd();
    expect(message.serverTime).toBeGreaterThan(1_700_000_000);
  });

  it('rejects business messages before authentication', async () => {
    server = await startTestServer();
    const client = await TestClient.connect(server.url);
    clients.push(client);
    client.send(397);
    const response = await client.next(709);
    expect(response?.messageId).toBe(709);
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(server.sessions.size()).toBe(0);
  });

  it('isolates unknown messages and malformed frames without stopping other clients', async () => {
    server = await startTestServer();
    const bad = await TestClient.connect(server.url);
    const good = await TestClient.connect(server.url);
    clients.push(bad, good);

    bad.send(29999);
    await login(good, 'good-user');
    good.send(213);
    expect((await good.next(772))?.messageId).toBe(772);

    const writer = new GameWriter().writeString('ok');
    bad.send(62, writer.toUint8Array().subarray(0, 2));
    await bad.close();

    good.send(213);
    expect((await good.next(772))?.messageId).toBe(772);
    expect(server.wsServer.connectionCount()).toBeGreaterThanOrEqual(1);
  });

  it('kicks the previous connection when the same account logs in again', async () => {
    server = await startTestServer();
    const first = await TestClient.connect(server.url);
    clients.push(first);
    await login(first, 'same');

    const second = await TestClient.connect(server.url);
    clients.push(second);
    await login(second, 'same');

    expect((await first.next(709))?.messageId).toBe(709);
    expect(server.sessions.findByAccount(1)?.id).not.toBeUndefined();
    second.send(213);
    expect((await second.next(772))?.messageId).toBe(772);
  });
});

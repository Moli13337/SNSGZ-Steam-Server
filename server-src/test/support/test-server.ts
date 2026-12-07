import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { loadConfig } from '../../src/config.js';
import { noopLogger } from '../../src/shared/logger.js';
import { createGameApplication } from '../../src/app.js';
import { FakeAccountRepository, FakeRoleRepository } from './fake-repositories.js';

export interface TestServerOptions {
  config?: Partial<Parameters<typeof loadConfig>[0]>;
}

export async function startTestServer(options: TestServerOptions = {}) {
  const config = loadConfig({
    PORT: '0',
    DATABASE_PATH: ':memory:',
    ...options.config,
  });
  const accounts = new FakeAccountRepository();
  const roles = new FakeRoleRepository();
  const game = await createGameApplication({ config, logger: noopLogger, accounts, roles });

  await game.http.listen({ host: '127.0.0.1', port: 0 });
  const address = game.http.server.address() as AddressInfo;
  game.ws.attach(game.http.server);
  const url = `ws://127.0.0.1:${address.port}/ws`;

  return {
    app: game.http,
    config,
    accounts,
    roles,
    sessions: game.sessions,
    registry: game.registry,
    wsServer: game.ws,
    url,
    close: () => game.close(),
  };
}

type TestMessage = { messageId: number; payload: Uint8Array };
type MessageWaiter = {
  messageId: number;
  resolve: (message: TestMessage) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

export class TestClient {
  private readonly socket: WebSocket;
  private readonly messages: TestMessage[] = [];
  private waiters: MessageWaiter[] = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data: Buffer, isBinary: boolean) => {
      if (!isBinary || data.length < 4) return;
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const messageId = view.getInt16(2, false);
      const message = { messageId, payload: new Uint8Array(data.subarray(4)) };
      const index = this.waiters.findIndex(waiter => waiter.messageId === messageId);
      if (index >= 0) {
        const waiter = this.waiters[index];
        if (!waiter) return;
        this.waiters.splice(index, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(message);
      } else {
        this.messages.push(message);
      }
    });
  }

  static async connect(url: string): Promise<TestClient> {
    const socket = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve());
      socket.once('error', reject);
    });
    return new TestClient(socket);
  }

  send(messageId: number, payload: Uint8Array = new Uint8Array()): void {
    const frame = new Uint8Array(4 + payload.length);
    const view = new DataView(frame.buffer);
    view.setInt16(0, payload.length, false);
    view.setInt16(2, messageId, false);
    frame.set(payload, 4);
    this.socket.send(frame);
  }

  next(messageId: number, timeoutMs = 2_000): Promise<TestMessage> {
    const existingIndex = this.messages.findIndex(message => message.messageId === messageId);
    if (existingIndex >= 0) {
      const message = this.messages.splice(existingIndex, 1)[0];
      return Promise.resolve(message!);
    }
    return new Promise<TestMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter(waiter => waiter.timer !== timer);
        reject(new Error(`timed out waiting for message ${messageId}`));
      }, timeoutMs);
      this.waiters.push({ messageId, resolve, reject, timer });
    });
  }

  async close(): Promise<void> {
    if (this.socket.readyState === WebSocket.CLOSED) return;
    await new Promise<void>(resolve => {
      this.socket.once('close', () => resolve());
      this.socket.close();
    });
  }
}

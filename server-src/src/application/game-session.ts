import type { Account } from '../modules/identity/domain/models.js';
import type { Role } from '../modules/identity/domain/models.js';
import type { MessageSender } from './ports/message-sender.js';
import type { Logger } from '../shared/logger.js';
import { encodeFrame, GameWriter, GC_MESSAGE_NAMES, type MessageCodec } from '../protocol/index.js';

export class GameSession {
  readonly id: string;
  readonly connectedAt: number;
  lastSeenAt: number;
  account: Account | null = null;
  role: Role | null = null;
  closed = false;

  constructor(
    id: string,
    private readonly sender: MessageSender,
    readonly remoteAddress: string,
    private readonly logger: Logger,
    now: number,
  ) {
    this.id = id;
    this.connectedAt = now;
    this.lastSeenAt = now;
  }

  get accountKey(): string | null {
    return this.account ? String(this.account.id) : null;
  }

  get isAuthenticated(): boolean {
    return this.account !== null;
  }

  touch(now: number): void {
    this.lastSeenAt = now;
  }

  authenticate(account: Account): void {
    this.account = account;
  }

  attachRole(role: Role | null): void {
    this.role = role;
  }

  send(messageId: number, payload: Uint8Array = new Uint8Array()): void {
    if (this.closed) return;
    this.logger.debug('message sent', {
      connectionId: this.id,
      messageId,
      messageName: GC_MESSAGE_NAMES[messageId] ?? 'UNKNOWN_GC',
      payloadBytes: payload.byteLength,
    });
    try {
      this.sender.sendFrame(encodeFrame(messageId, payload));
    } catch (error) {
      this.logger.warn('send failed', { connectionId: this.id, messageId, error });
      this.closed = true;
    }
  }

  sendWith<T>(codec: MessageCodec<T>, value: T): void {
    const writer = new GameWriter();
    codec.encode(writer, value);
    this.send(codec.messageId, writer.toUint8Array());
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.sender.close();
  }
}

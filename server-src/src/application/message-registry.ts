import type { MessageCodec } from '../protocol/codec.js';
import { GameReader, type ReadLimits } from '../protocol/binary.js';
import type { Logger } from '../shared/logger.js';
import type { MessageContext, MessageHandler } from './message-context.js';

interface Registration {
  readonly decode: (reader: GameReader) => unknown;
  readonly handle: (context: MessageContext, message: unknown) => Promise<void> | void;
  readonly requiresRole: boolean;
  readonly public: boolean;
}

export class MessageRegistry {
  private readonly registrations = new Map<number, Registration>();

  constructor(private readonly readLimits: ReadLimits = { maxStringBytes: 65_535 }) {}

  register<T>(
    codec: MessageCodec<T>,
    handler: MessageHandler<T>['handle'],
    options: { requiresRole?: boolean; public?: boolean } = {},
  ): this {
    if (this.registrations.has(codec.messageId)) {
      throw new Error(`message ${codec.messageId} is already registered`);
    }
    this.registrations.set(codec.messageId, {
      decode: reader => codec.decode(reader),
      handle: handler as (context: MessageContext, message: unknown) => Promise<void> | void,
      requiresRole: options.requiresRole ?? false,
      public: options.public ?? false,
    });
    return this;
  }

  has(messageId: number): boolean {
    return this.registrations.has(messageId);
  }

  requiresRole(messageId: number): boolean {
    return this.registrations.get(messageId)?.requiresRole ?? false;
  }

  isPublic(messageId: number): boolean {
    return this.registrations.get(messageId)?.public ?? false;
  }

  async dispatch(
    messageId: number,
    payload: Uint8Array,
    context: MessageContext,
    logger: Logger,
  ): Promise<boolean> {
    const registration = this.registrations.get(messageId);
    if (!registration) return false;
    const reader = new GameReader(payload, this.readLimits);
    const message = registration.decode(reader);
    reader.assertEnd();
    if (registration.requiresRole && !context.session.role) {
      logger.warn('role-bound message without role', { messageId });
      return true;
    }
    await registration.handle(context, message);
    return true;
  }

  registeredIds(): number[] {
    return [...this.registrations.keys()].sort((a, b) => a - b);
  }
}

export interface MessageModule {
  readonly name: string;
  register(registry: MessageRegistry): void;
}

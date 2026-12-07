import type { GameSession } from './game-session.js';
import type { Logger } from '../shared/logger.js';

export interface MessageContext {
  readonly session: GameSession;
  readonly logger: Logger;
}

export interface MessageHandler<T = unknown> {
  handle(context: MessageContext, message: T): Promise<void> | void;
}

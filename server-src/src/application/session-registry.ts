import type { GameSession } from './game-session.js';
import { DISCONNECT_CODE, GC_DISCONNECT } from '../protocol/system.js';

export class SessionRegistry {
  private readonly byAccount = new Map<string, GameSession>();

  register(session: GameSession): GameSession | null {
    const key = session.accountKey;
    if (!key) return null;
    const previous = this.byAccount.get(key) ?? null;
    if (previous && previous !== session) {
      previous.sendWith(GC_DISCONNECT, { code: DISCONNECT_CODE.DUPLICATE, message: 'logged in elsewhere' });
      previous.close();
    }
    this.byAccount.set(key, session);
    return previous;
  }

  remove(session: GameSession): void {
    const key = session.accountKey;
    if (!key) return;
    if (this.byAccount.get(key) === session) this.byAccount.delete(key);
  }

  findByAccount(accountId: number): GameSession | undefined {
    return this.byAccount.get(String(accountId));
  }

  clear(): void {
    for (const session of this.byAccount.values()) session.close();
    this.byAccount.clear();
  }

  size(): number {
    return this.byAccount.size;
  }
}

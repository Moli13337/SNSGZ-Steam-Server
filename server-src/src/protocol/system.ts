import { defineCodec } from './codec.js';

export interface DisconnectNotice {
  readonly code: number;
  readonly message: string;
}

export const GC_DISCONNECT = defineCodec<DisconnectNotice>(
  709,
  reader => ({ code: reader.readI32(), message: reader.readString() }),
  (writer, value) => { writer.writeI32(value.code).writeString(value.message); },
);

export const DISCONNECT_CODE = Object.freeze({
  NORMAL: 1,
  KICK_OTHER: 2,
  KICK_ALL: 3,
  DUPLICATE: 4,
  AUTH_FAILED: 5,
  NORMAL_AFTER: 6,
  SERVER_FULL: 7,
  BANNED: 8,
  IP_BANNED: 9,
  ANTI_ADDICTION: 10,
  ANTI_ADDICTION_NEW: 11,
} as const);

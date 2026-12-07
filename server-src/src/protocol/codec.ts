import type { GameReader, GameWriter } from './binary.js';

export interface MessageCodec<T> {
  readonly messageId: number;
  decode(reader: GameReader): T;
  encode(writer: GameWriter, value: T): void;
}

export class EmptyCodec implements MessageCodec<Record<string, never>> {
  constructor(readonly messageId: number) {}

  decode(reader: GameReader): Record<string, never> {
    reader.assertEnd();
    return {};
  }

  encode(_writer: GameWriter, _value: Record<string, never>): void {}
}

export function defineCodec<T>(
  messageId: number,
  decode: (reader: GameReader) => T,
  encode: (writer: GameWriter, value: T) => void,
): MessageCodec<T> {
  return { messageId, decode, encode };
}

export interface EncodedMessage {
  readonly messageId: number;
  readonly payload: Uint8Array;
}

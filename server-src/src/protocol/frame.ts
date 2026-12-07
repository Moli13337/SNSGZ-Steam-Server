import { ProtocolError } from '../shared/errors.js';

export const FRAME_HEADER_BYTES = 4;

export interface GameFrame {
  readonly messageId: number;
  readonly payload: Uint8Array;
}

export function encodeFrame(messageId: number, payload: Uint8Array = new Uint8Array()): Uint8Array {
  if (!Number.isInteger(messageId) || messageId < -32_768 || messageId > 32_767) {
    throw new ProtocolError(`message id out of range: ${messageId}`);
  }
  if (payload.byteLength > 32_767) throw new ProtocolError('payload exceeds int16 length');
  const frame = new Uint8Array(FRAME_HEADER_BYTES + payload.byteLength);
  const view = new DataView(frame.buffer);
  view.setInt16(0, payload.byteLength, false);
  view.setInt16(2, messageId, false);
  frame.set(payload, FRAME_HEADER_BYTES);
  return frame;
}

export function decodeFrame(frame: Uint8Array): GameFrame {
  if (frame.byteLength < FRAME_HEADER_BYTES) throw new ProtocolError('short frame header');
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  const length = view.getInt16(0, false);
  const messageId = view.getInt16(2, false);
  if (length < 0) throw new ProtocolError(`negative payload length: ${length}`);
  if (frame.byteLength !== length + FRAME_HEADER_BYTES) {
    throw new ProtocolError(`frame length mismatch: expected ${length + 4}, got ${frame.byteLength}`);
  }
  return {
    messageId,
    payload: frame.subarray(FRAME_HEADER_BYTES),
  };
}

/** Incremental parser for WebSocket messages or a byte stream. */
export class FrameDecoder {
  private buffer = new Uint8Array(0);

  constructor(private readonly maxFrameBytes: number) {
    if (maxFrameBytes < FRAME_HEADER_BYTES || maxFrameBytes > 32_771) {
      throw new Error('maxFrameBytes must be between 4 and 32771 for int16 frames');
    }
  }

  push(chunk: Uint8Array): GameFrame[] {
    const combined = new Uint8Array(this.buffer.byteLength + chunk.byteLength);
    combined.set(this.buffer);
    combined.set(chunk, this.buffer.byteLength);
    this.buffer = combined;
    const frames: GameFrame[] = [];

    while (this.buffer.byteLength >= FRAME_HEADER_BYTES) {
      const view = new DataView(this.buffer.buffer, this.buffer.byteOffset, this.buffer.byteLength);
      const payloadLength = view.getInt16(0, false);
      if (payloadLength < 0) throw new ProtocolError('negative frame length');
      const frameLength = payloadLength + FRAME_HEADER_BYTES;
      if (frameLength > this.maxFrameBytes) throw new ProtocolError('frame exceeds configured limit');
      if (this.buffer.byteLength < frameLength) break;
      frames.push(decodeFrame(this.buffer.subarray(0, frameLength)));
      this.buffer = this.buffer.slice(frameLength);
    }

    if (this.buffer.byteLength > this.maxFrameBytes) {
      throw new ProtocolError('buffered partial frame exceeds limit');
    }
    return frames;
  }

  bufferedBytes(): number {
    return this.buffer.byteLength;
  }
}

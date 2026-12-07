import { describe, expect, it } from 'vitest';
import { GameReader, GameWriter } from '../src/protocol/binary.js';
import { decodeFrame, encodeFrame, FrameDecoder } from '../src/protocol/frame.js';
import { ProtocolError } from '../src/shared/errors.js';

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

describe('binary primitives', () => {
  it('uses big-endian numeric fields', () => {
    const writer = new GameWriter()
      .writeI8(-1)
      .writeI16(-2)
      .writeI32(0x12345678)
      .writeU32(0xf1234567)
      .writeF64(1.5);
    const bytes = writer.toUint8Array();
    expect(hex(bytes)).toBe('ff' + 'fffe' + '12345678' + 'f1234567' + '3ff8000000000000');

    const reader = new GameReader(bytes);
    expect(reader.readI8()).toBe(-1);
    expect(reader.readI16()).toBe(-2);
    expect(reader.readI32()).toBe(0x12345678);
    expect(reader.readU32()).toBe(0xf1234567);
    expect(reader.readF64()).toBe(1.5);
    expect(reader.remaining()).toBe(0);
  });

  it('uses int16 byte lengths for UTF-8 strings and arrays', () => {
    const writer = new GameWriter().writeString('中文🙂').writeArray([1, 2], (w, v) => w.writeI32(v));
    const bytes = writer.toUint8Array();
    expect(hex(bytes.subarray(0, 2))).toBe('000a');

    const reader = new GameReader(bytes);
    expect(reader.readString()).toBe('中文🙂');
    expect(reader.readArray(r => r.readI32())).toEqual([1, 2]);
    reader.assertEnd();
  });

  it('rejects truncation, invalid UTF-8, NUL and trailing bytes', () => {
    expect(() => new GameReader(new Uint8Array([0, 2, 65])).readString()).toThrow(ProtocolError);
    expect(() => new GameReader(new Uint8Array([0, 1, 0xff])).readString()).toThrow(/UTF-8/);
    expect(() => new GameReader(new Uint8Array([0, 1, 0])).readString()).toThrow(/NUL/);
    expect(() => new GameReader(new Uint8Array([0, 5, 65, 66, 67, 68, 69]), { maxStringBytes: 4 }).readString()).toThrow(/invalid string length/);
    expect(() => new GameReader(new Uint8Array([1])).assertEnd()).toThrow(/trailing/);
  });
});

describe('game frames', () => {
  it('encodes heartbeat 213 as 000000d5', () => {
    expect(hex(encodeFrame(213))).toBe('000000d5');
    expect(decodeFrame(encodeFrame(213))).toMatchObject({ messageId: 213, payload: new Uint8Array() });
  });

  it('encodes CG_ASK_LOGIN 62 in exact field order', () => {
    const writer = new GameWriter();
    writer.writeString('1-42').writeI32(1700000000).writeString('auth')
      .writeString('cn').writeString('CN').writeString('127.0.0.1')
      .writeString('{"pf":"steam"}');
    const frame = encodeFrame(62, writer.toUint8Array());
    expect(hex(frame.subarray(0, 4))).toBe('0033003e');
    expect(hex(frame.subarray(4, 10))).toBe('0004312d3432');
    expect(hex(frame.subarray(10, 14))).toBe('6553f100');

    const decoded = decodeFrame(frame);
    const reader = new GameReader(decoded.payload);
    expect(reader.readString()).toBe('1-42');
    expect(reader.readI32()).toBe(1700000000);
    expect(['auth', 'cn', 'CN', '127.0.0.1', '{"pf":"steam"}'].map(() => reader.readString()))
      .toEqual(['auth', 'cn', 'CN', '127.0.0.1', '{"pf":"steam"}']);
    reader.assertEnd();
  });

  it('supports fragmented and coalesced frames', () => {
    const first = encodeFrame(213);
    const second = encodeFrame(720);
    const decoder = new FrameDecoder(32_771);
    expect(decoder.push(first.subarray(0, 2))).toHaveLength(0);
    expect(decoder.push(first.subarray(2))).toMatchObject([{ messageId: 213 }]);
    const frames = decoder.push(new Uint8Array([...second, ...first]));
    expect(frames.map(frame => frame.messageId)).toEqual([720, 213]);
    expect(decoder.bufferedBytes()).toBe(0);
  });

  it('rejects negative lengths, oversized frames and inconsistent frames', () => {
    expect(() => decodeFrame(new Uint8Array([ff(), 0xff, 0, 1]))).toThrow(/negative/);
    const valid = encodeFrame(213, new Uint8Array([1]));
    const truncated = valid.slice(0, -1);
    expect(() => decodeFrame(truncated)).toThrow(/length mismatch/);
    expect(() => decodeFrame(new Uint8Array([...valid, 2]))).toThrow(/length mismatch/);
    const decoder = new FrameDecoder(16);
    expect(() => decoder.push(new Uint8Array([0, 100, 0, 1]))).toThrow(/limit/);
  });
});

function ff(): number {
  return 0xff;
}

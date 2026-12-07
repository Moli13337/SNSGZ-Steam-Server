import { ProtocolError } from '../shared/errors.js';

const textDecoder = new TextDecoder('utf-8', { fatal: true });

export interface ReadLimits {
  readonly maxStringBytes: number;
}

export class GameReader {
  private offset = 0;

  constructor(
    private readonly buffer: Uint8Array,
    private readonly limits: ReadLimits = { maxStringBytes: 65_535 },
  ) {}

  get position(): number {
    return this.offset;
  }

  get length(): number {
    return this.buffer.byteLength;
  }

  remaining(): number {
    return this.buffer.byteLength - this.offset;
  }

  readI8(): number {
    return this.view().getInt8(this.take(1));
  }

  readU8(): number {
    return this.view().getUint8(this.take(1));
  }

  readI16(): number {
    const offset = this.take(2);
    return this.view().getInt16(offset, false);
  }

  readU16(): number {
    const offset = this.take(2);
    return this.view().getUint16(offset, false);
  }

  readI32(): number {
    const offset = this.take(4);
    return this.view().getInt32(offset, false);
  }

  readU32(): number {
    const offset = this.take(4);
    return this.view().getUint32(offset, false);
  }

  readF64(): number {
    const offset = this.take(8);
    return this.view().getFloat64(offset, false);
  }

  readString(maxBytes = 65_535): string {
    const length = this.readI16();
    maxBytes = Math.min(maxBytes, this.limits.maxStringBytes);
    if (length < 0 || length > maxBytes) {
      throw new ProtocolError(`invalid string length ${length}`);
    }
    const start = this.take(length);
    const bytes = this.buffer.subarray(start, start + length);
    if (bytes.includes(0)) throw new ProtocolError('NUL in string is not accepted');
    try {
      return textDecoder.decode(bytes);
    } catch {
      throw new ProtocolError('invalid UTF-8 string');
    }
  }

  readArray<T>(readElement: (reader: GameReader) => T, lengthType: 'i16' | 'u16' = 'i16'): T[] {
    const count = lengthType === 'i16' ? this.readI16() : this.readU16();
    if (count < 0 || count > 100_000) throw new ProtocolError(`invalid array length ${count}`);
    const result: T[] = new Array(count);
    for (let index = 0; index < count; index++) result[index] = readElement(this);
    return result;
  }

  readRemaining(): Uint8Array {
    const start = this.offset;
    this.offset = this.length;
    return this.buffer.subarray(start);
  }

  assertEnd(): void {
    if (this.remaining() !== 0) {
      throw new ProtocolError(`${this.remaining()} trailing payload bytes`);
    }
  }

  private view(): DataView {
    return new DataView(this.buffer.buffer, this.buffer.byteOffset, this.buffer.byteLength);
  }

  private take(size: number): number {
    if (size < 0 || this.offset + size > this.buffer.byteLength) {
      throw new ProtocolError(`unexpected end of payload at ${this.offset}, need ${size}`);
    }
    const start = this.offset;
    this.offset += size;
    return start;
  }
}

export class GameWriter {
  private buffer = new ArrayBuffer(256);
  private view = new DataView(this.buffer);
  private offset = 0;

  get length(): number {
    return this.offset;
  }

  writeI8(value: number): this {
    this.ensure(1);
    this.view.setInt8(this.offset, value);
    this.offset += 1;
    return this;
  }

  writeU8(value: number): this {
    this.ensure(1);
    this.view.setUint8(this.offset, value);
    this.offset += 1;
    return this;
  }

  writeI16(value: number): this {
    this.ensure(2);
    this.view.setInt16(this.offset, value, false);
    this.offset += 2;
    return this;
  }

  writeU16(value: number): this {
    this.ensure(2);
    this.view.setUint16(this.offset, value, false);
    this.offset += 2;
    return this;
  }

  writeI32(value: number): this {
    this.ensure(4);
    this.view.setInt32(this.offset, value, false);
    this.offset += 4;
    return this;
  }

  writeU32(value: number): this {
    this.ensure(4);
    this.view.setUint32(this.offset, value, false);
    this.offset += 4;
    return this;
  }

  writeF64(value: number): this {
    this.ensure(8);
    this.view.setFloat64(this.offset, value, false);
    this.offset += 8;
    return this;
  }

  writeString(value: string, maxBytes = 65_535): this {
    const bytes = Buffer.from(value, 'utf8');
    if (bytes.length > maxBytes || bytes.length > 32_767) {
      throw new ProtocolError(`string is too long: ${bytes.length}`);
    }
    this.writeI16(bytes.length);
    this.writeBytes(bytes);
    return this;
  }

  writeArray<T>(values: readonly T[], writeElement: (writer: GameWriter, value: T) => void): this {
    if (values.length > 32_767) throw new ProtocolError('array is too long');
    this.writeI16(values.length);
    for (const value of values) writeElement(this, value);
    return this;
  }

  writeBytes(value: Uint8Array): this {
    this.ensure(value.byteLength);
    new Uint8Array(this.buffer, this.offset, value.byteLength).set(value);
    this.offset += value.byteLength;
    return this;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buffer, 0, this.offset).slice();
  }

  private ensure(size: number): void {
    const required = this.offset + size;
    if (required <= this.buffer.byteLength) return;
    let capacity = this.buffer.byteLength;
    while (capacity < required) capacity *= 2;
    const next = new ArrayBuffer(capacity);
    new Uint8Array(next).set(new Uint8Array(this.buffer, 0, this.offset));
    this.buffer = next;
    this.view = new DataView(next);
  }
}

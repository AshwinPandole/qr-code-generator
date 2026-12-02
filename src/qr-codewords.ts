import type { ErrorCorrection } from './index.js';
import { versions } from './qr-layout.js';

const correctionIndex: Record<ErrorCorrection, number> = { L: 0, M: 1, Q: 2, H: 3 };

function layoutFor(version: number, level: ErrorCorrection) {
  const { totalCodewords, correction } = versions[version - 1];
  const [blockCount, parityLength] = correction[correctionIndex[level]];
  return { totalCodewords, blockCount, parityLength, dataLength: totalCodewords - blockCount * parityLength };
}

function countWidth(version: number): number {
  return version < 10 ? 8 : 16;
}

function payloadCapacity(version: number, dataLength: number): number {
  // Four mode bits for ECI, eight for its assignment, then four for byte mode.
  return Math.floor((dataLength * 8 - 16 - countWidth(version)) / 8);
}

export function maxPayloadBytes(level: ErrorCorrection): number {
  return payloadCapacity(40, layoutFor(40, level).dataLength);
}

function dataCodewords(bytes: Uint8Array, version: number, length: number): Uint8Array {
  const data = new Uint8Array(length);
  let cursor = 0;

  function append(value: number, width: number): void {
    for (let bit = width - 1; bit >= 0; bit--, cursor++) {
      data[cursor >>> 3] |= ((value >>> bit) & 1) << (7 - (cursor & 7));
    }
  }

  append(0b0111, 4); // ECI
  append(26, 8);     // UTF-8
  append(0b0100, 4); // Byte mode
  append(bytes.length, countWidth(version));
  for (const byte of bytes) append(byte, 8);

  // The zero-filled buffer supplies the terminator and byte-alignment bits.
  const terminatorLength = Math.min(4, data.length * 8 - cursor);
  let pad = 0xec;
  for (let index = Math.ceil((cursor + terminatorLength) / 8); index < data.length; index++) {
    data[index] = pad;
    pad ^= 0xec ^ 0x11;
  }
  return data;
}

// GF(256), with the QR primitive polynomial x^8 + x^4 + x^3 + x^2 + 1.
function multiply(a: number, b: number): number {
  let result = 0;
  while (b !== 0) {
    if (b & 1) result ^= a;
    a <<= 1;
    if (a & 0x100) a ^= 0x11d;
    b >>>= 1;
  }
  return result;
}

function generatorPolynomial(degree: number): Uint8Array {
  let coefficients = Uint8Array.of(1);
  let root = 1;
  for (let term = 0; term < degree; term++) {
    const next = new Uint8Array(coefficients.length + 1);
    for (let i = 0; i < coefficients.length; i++) {
      next[i] ^= coefficients[i];
      next[i + 1] ^= multiply(coefficients[i], root);
    }
    coefficients = next;
    root = multiply(root, 2);
  }
  return coefficients;
}

function parityFor(data: Uint8Array, generator: Uint8Array): Uint8Array {
  const dividend = new Uint8Array(data.length + generator.length - 1);
  dividend.set(data);
  for (let i = 0; i < data.length; i++) {
    const leading = dividend[i];
    if (leading === 0) continue;
    for (let j = 1; j < generator.length; j++) {
      dividend[i + j] ^= multiply(generator[j], leading);
    }
  }
  return dividend.subarray(data.length);
}

function interleave(data: Uint8Array, blockCount: number, parityLength: number): Uint8Array {
  const generator = generatorPolynomial(parityLength);
  const shortLength = Math.floor(data.length / blockCount);
  const shortCount = blockCount - (data.length % blockCount);
  const blocks: Uint8Array[] = [];
  const parity: Uint8Array[] = [];

  let offset = 0;
  for (let index = 0; index < blockCount; index++) {
    const length = shortLength + Number(index >= shortCount);
    const block = data.subarray(offset, offset + length);
    blocks.push(block);
    parity.push(parityFor(block, generator));
    offset += length;
  }

  const result = new Uint8Array(data.length + blockCount * parityLength);
  let cursor = 0;
  for (let column = 0; column < shortLength; column++) {
    for (const block of blocks) result[cursor++] = block[column];
  }
  for (let index = shortCount; index < blockCount; index++) {
    result[cursor++] = blocks[index][shortLength];
  }
  for (let column = 0; column < parityLength; column++) {
    for (const block of parity) result[cursor++] = block[column];
  }
  return result;
}

export function makeCodewords(bytes: Uint8Array, level: ErrorCorrection) {
  for (let version = 1; version <= versions.length; version++) {
    const { dataLength, blockCount, parityLength } = layoutFor(version, level);
    if (bytes.length <= payloadCapacity(version, dataLength)) {
      const data = dataCodewords(bytes, version, dataLength);
      return { version, codewords: interleave(data, blockCount, parityLength) };
    }
  }
  throw new RangeError('No QR version can hold the data.');
}

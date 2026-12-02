import { encodeModules, encodePng } from './lean-qr-adapter.js';

export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';
export type QrMatrix = readonly (readonly boolean[])[];

export interface EncodeQrOptions {
  readonly errorCorrection?: ErrorCorrection;
}

export interface RenderPngOptions {
  readonly scale?: number;
  readonly quietZone?: number;
}

const errorMessages = {
  INVALID_PAYLOAD: 'Payload must be a nonempty, well-formed Unicode string.',
  PAYLOAD_TOO_LARGE: 'Payload exceeds the UTF-8 byte limit for the selected correction level.',
  INVALID_OPTIONS: 'Options contain an unsupported key or value.',
  INVALID_MATRIX: 'Matrix must be a square QR-sized array of booleans.',
  IMAGE_TOO_LARGE: 'PNG dimensions exceed 2048 pixels per side.',
  ENCODE_FAILED: 'QR encoding failed.',
  RENDER_FAILED: 'PNG rendering failed.',
} as const;

export type QrErrorCode = keyof typeof errorMessages;

export class QrError extends Error {
  constructor(public readonly code: QrErrorCode) {
    super(errorMessages[code]);
    this.name = 'QrError';
  }
}

// Version 40 byte-mode capacities with the 12-bit UTF-8 ECI header.
const byteLimits: Readonly<Record<ErrorCorrection, number>> = {
  L: 2952,
  M: 2330,
  Q: 1662,
  H: 1272,
};

function readOptions(options: unknown, keys: readonly string[]): Record<string, unknown> {
  if (options === undefined) return {};
  if (options === null || typeof options !== 'object') throw new QrError('INVALID_OPTIONS');

  const prototype: unknown = Object.getPrototypeOf(options);
  if (prototype !== Object.prototype && prototype !== null) throw new QrError('INVALID_OPTIONS');

  const values: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(options)) {
    const descriptor = Object.getOwnPropertyDescriptor(options, key);
    if (typeof key !== 'string' || !keys.includes(key) || !descriptor || !('value' in descriptor)) {
      throw new QrError('INVALID_OPTIONS');
    }
    values[key] = descriptor.value;
  }
  return values;
}

export function encodeQr(payload: string, options?: EncodeQrOptions): QrMatrix {
  const { errorCorrection = 'M' } = readOptions(options, ['errorCorrection']);
  if (errorCorrection !== 'L' && errorCorrection !== 'M' &&
      errorCorrection !== 'Q' && errorCorrection !== 'H') {
    throw new QrError('INVALID_OPTIONS');
  }

  if (typeof payload !== 'string' || payload.length === 0) throw new QrError('INVALID_PAYLOAD');
  const limit = byteLimits[errorCorrection];
  // UTF-8 requires at least as many bytes as the number of UTF-16 code units.
  if (payload.length > limit) throw new QrError('PAYLOAD_TOO_LARGE');
  if (!payload.isWellFormed()) throw new QrError('INVALID_PAYLOAD');

  const bytes = new TextEncoder().encode(payload);
  if (bytes.length > limit) throw new QrError('PAYLOAD_TOO_LARGE');

  try {
    return encodeModules(bytes, errorCorrection);
  } catch {
    throw new QrError('ENCODE_FAILED');
  }
}

function readInteger(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new QrError('INVALID_OPTIONS');
  }
  return value;
}

function validateMatrix(matrix: unknown): asserts matrix is QrMatrix {
  if (!Array.isArray(matrix)) throw new QrError('INVALID_MATRIX');
  const size = matrix.length;
  if (size < 21 || size > 177 || (size - 21) % 4 !== 0) throw new QrError('INVALID_MATRIX');

  for (let y = 0; y < size; y++) {
    const row: unknown = matrix[y];
    if (!Array.isArray(row) || row.length !== size) throw new QrError('INVALID_MATRIX');
    for (let x = 0; x < size; x++) {
      if (typeof row[x] !== 'boolean') throw new QrError('INVALID_MATRIX');
    }
  }
}

export function renderPng(matrix: QrMatrix, options?: RenderPngOptions): Uint8Array {
  const { scale = 8, quietZone = 4 } = readOptions(options, ['scale', 'quietZone']);
  const pixelsPerModule = readInteger(scale, 1, 64);
  const margin = readInteger(quietZone, 4, 32);
  validateMatrix(matrix);

  if ((matrix.length + 2 * margin) * pixelsPerModule > 2048) {
    throw new QrError('IMAGE_TOO_LARGE');
  }

  try {
    return encodePng(matrix, pixelsPerModule, margin);
  } catch {
    throw new QrError('RENDER_FAILED');
  }
}

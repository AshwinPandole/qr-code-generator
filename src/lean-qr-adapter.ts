import { correction, generate, mode } from 'lean-qr';
import { toPngBuffer } from 'lean-qr/extras/node_export';
import type { ErrorCorrection, QrMatrix } from './index.js';

export function encodeModules(bytes: Uint8Array, level: ErrorCorrection): QrMatrix {
  const bitmap = generate(mode.multi(mode.eci(26), mode.bytes(bytes)), {
    minCorrectionLevel: correction[level],
    maxCorrectionLevel: correction[level],
  });

  const matrix = Array.from({ length: bitmap.size }, (_, y) =>
    Object.freeze(Array.from({ length: bitmap.size }, (_, x) => bitmap.get(x, y))),
  );
  return Object.freeze(matrix);
}

export function encodePng(matrix: QrMatrix, scale: number, quietZone: number): Uint8Array {
  return toPngBuffer(
    { size: matrix.length, get: (x, y) => matrix[y]?.[x] ?? false },
    { scale, pad: quietZone, on: [0, 0, 0, 255], off: [255, 255, 255, 255] },
  );
}

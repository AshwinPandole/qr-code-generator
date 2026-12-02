import { deflateSync } from 'node:zlib';
import type { QrMatrix } from './index.js';

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return value;
});

function chunk(type: string, data: Uint8Array): Buffer {
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length);
  result.write(type, 4, 4, 'ascii');
  result.set(data, 8);

  let crc = 0xffffffff;
  for (let i = 4; i < result.length - 4; i++) {
    crc = crcTable[(crc ^ result[i]) & 255] ^ (crc >>> 8);
  }
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4);
  return result;
}

export function encodePng(matrix: QrMatrix, scale: number, quietZone: number): Uint8Array {
  const side = (matrix.length + 2 * quietZone) * scale;
  const stride = 1 + Math.ceil(side / 8); // Filter byte followed by packed samples.
  const scanlines = Buffer.alloc(side * stride);
  const white = Buffer.alloc(stride, 255);
  white[0] = 0; // PNG filter method 0 (None) for this row.

  const margin = quietZone * scale;
  for (let y = 0; y < side; y += scale) {
    const row = matrix[Math.floor((y - margin) / scale)];
    const line = row ? Buffer.from(white) : white;
    if (row) {
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        const start = margin + x * scale;
        for (let pixel = start; pixel < start + scale; pixel++) {
          line[1 + (pixel >>> 3)] &= ~(0x80 >>> (pixel & 7));
        }
      }
    }
    for (let dy = 0; dy < scale; dy++) line.copy(scanlines, (y + dy) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header[8] = 1; // One-bit grayscale. Zero is black and one is white.
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

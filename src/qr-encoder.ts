import type { ErrorCorrection, QrMatrix } from './index.js';
import { makeCodewords } from './qr-codewords.js';
import { versions } from './qr-layout.js';

const vacant = 2;
const formatLevel: Record<ErrorCorrection, number> = { L: 1, M: 0, Q: 3, H: 2 };

const masks: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];

function bch(value: number, width: number, generator: number, parityWidth: number): number {
  const message = value << parityWidth;
  let remainder = message;
  for (let shift = width - 1; shift >= 0; shift--) {
    if ((remainder >>> (shift + parityWidth)) & 1) remainder ^= generator << shift;
  }
  return message | remainder;
}

function writeFormat(grid: Uint8Array, side: number, level: ErrorCorrection, mask: number): void {
  const bits = bch((formatLevel[level] << 3) | mask, 5, 0x537, 10) ^ 0x5412;
  const aroundTopLeft = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < aroundTopLeft.length; i++) {
    const bit = (bits >>> i) & 1;
    const [x, y] = aroundTopLeft[i];
    grid[y * side + x] = bit;
    const mirror = i < 8 ? 8 * side + side - 1 - i : (side - 15 + i) * side + 8;
    grid[mirror] = bit;
  }
  grid[(side - 8) * side + 8] = 1;
}

function drawFunctions(side: number, version: number, level: ErrorCorrection): Uint8Array {
  const grid = new Uint8Array(side * side).fill(vacant);
  for (let i = 8; i < side - 8; i++) {
    grid[6 * side + i] = grid[i * side + 6] = 1 - (i & 1);
  }
  for (const [x, y] of [[3, 3], [side - 4, 3], [3, side - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const col = x + dx;
        const row = y + dy;
        if (col < 0 || col >= side || row < 0 || row >= side) continue;
        const radius = Math.max(Math.abs(dx), Math.abs(dy));
        grid[row * side + col] = Number(radius !== 2 && radius !== 4);
      }
    }
  }

  const centers = versions[version - 1].alignment;
  const last = centers.length - 1;
  for (const [row, y] of centers.entries()) {
    for (const [col, x] of centers.entries()) {
      if ((row === 0 && (col === 0 || col === last)) || (row === last && col === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          grid[(y + dy) * side + x + dx] = Number(Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // Reserve the format positions before placing payload bits.
  writeFormat(grid, side, level, 0);
  if (version >= 7) {
    const bits = bch(version, 6, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const x = side - 11 + (i % 3);
      const y = Math.floor(i / 3);
      grid[y * side + x] = grid[x * side + y] = (bits >>> i) & 1;
    }
  }
  return grid;
}

function dataPositions(grid: Uint8Array, side: number): number[] {
  const positions: number[] = [];
  let ascending = true;
  for (let right = side - 1; right > 0; right -= 2) {
    if (right === 6) right--; // Skip the vertical timing column.
    for (let i = 0; i < side; i++) {
      const y = ascending ? side - 1 - i : i;
      for (let x = right; x >= right - 1; x--) {
        const position = y * side + x;
        if (grid[position] === vacant) positions.push(position);
      }
    }
    ascending = !ascending;
  }
  return positions;
}

function linePenalty(grid: Uint8Array, start: number, step: number, side: number): number {
  let score = 0;
  let color = 0;
  // Include the light area outside each end when checking finder-like patterns.
  const runs = [side];
  for (let i = 0; i < side; i++) {
    const cell = grid[start + i * step];
    if (cell === color) {
      runs[runs.length - 1]++;
    } else {
      runs.push(1);
      color = cell;
    }
  }
  if (color === 1) runs.push(side);
  else runs[runs.length - 1] += side;

  for (let i = 0; i < runs.length; i++) {
    const length = runs[i] - (i === 0 ? side : 0) - (i === runs.length - 1 ? side : 0);
    if (length >= 5) score += length - 2;
  }
  for (let i = 1; i + 5 < runs.length; i += 2) {
    const unit = runs[i];
    if (runs[i + 1] === unit && runs[i + 2] === 3 * unit &&
        runs[i + 3] === unit && runs[i + 4] === unit) {
      const before = runs[i - 1];
      const after = runs[i + 5];
      if ((before >= 4 * unit && after >= unit) || (after >= 4 * unit && before >= unit)) score += 40;
    }
  }
  return score;
}

function penalty(grid: Uint8Array, side: number): number {
  let score = 0;
  let dark = 0;
  for (let y = 0; y < side; y++) {
    score += linePenalty(grid, y * side, 1, side) + linePenalty(grid, y, side, side);
    for (let x = 0; x < side; x++) {
      const i = y * side + x;
      const cell = grid[i];
      dark += cell;
      if (x > 0 && y > 0 && cell === grid[i - 1] &&
          cell === grid[i - side] && cell === grid[i - side - 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs(20 * dark / grid.length - 10)) * 10;
}

export function encodeModules(bytes: Uint8Array, level: ErrorCorrection): QrMatrix {
  const { version, codewords } = makeCodewords(bytes, level);
  const side = 17 + 4 * version;
  const reserved = drawFunctions(side, version, level);
  const positions = dataPositions(reserved, side);
  const bitCount = codewords.length * 8;
  if (positions.length < bitCount || positions.length > bitCount + 7) {
    throw new Error('QR codewords do not match the symbol layout.');
  }

  let best = reserved;
  let bestPenalty = Infinity;
  for (const [mask, invert] of masks.entries()) {
    const candidate = reserved.slice();
    writeFormat(candidate, side, level, mask);
    for (const [i, pos] of positions.entries()) {
      const bit = i < bitCount ? (codewords[i >>> 3] >>> (7 - (i & 7))) & 1 : 0;
      candidate[pos] = bit ^ Number(invert(pos % side, Math.floor(pos / side)));
    }
    const score = penalty(candidate, side);
    if (score < bestPenalty) {
      best = candidate;
      bestPenalty = score;
    }
  }
  return Object.freeze(Array.from({ length: side }, (_, y) =>
    Object.freeze(Array.from({ length: side }, (_, x) => best[y * side + x] === 1)),
  ));
}

import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { encodeQr, QrError, renderPng } from 'headless-qr-generator';

function assertRoundTrip(payload, encodeOptions, renderOptions) {
  const matrix = encodeQr(payload, encodeOptions);
  const bytes = renderPng(matrix, renderOptions);
  assert.ok(bytes instanceof Uint8Array);
  const png = PNG.sync.read(Buffer.from(bytes));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
    inversionAttempts: 'dontInvert',
  });
  assert.ok(decoded, 'The PNG should contain a decodable QR code');
  assert.equal(decoded.data, payload);
  assert.deepEqual(decoded.binaryData, Array.from(Buffer.from(payload, 'utf8')));
  return { matrix, png, decoded };
}

function assertQrError(action, code, excludedText) {
  assert.throws(action, (error) => {
    assert.ok(error instanceof QrError);
    assert.equal(error.code, code);
    assert.equal(error.cause, undefined);
    if (excludedText !== undefined) assert.ok(!error.message.includes(excludedText));
    return true;
  });
}

test('decodes a synthetic URL from a PNG with the default dimensions and colors', () => {
  const { matrix, png } = assertRoundTrip('https://example.test/orders?id=123&lang=en');
  const side = (matrix.length + 8) * 8;
  assert.equal(png.width, side);
  assert.equal(png.height, side);
  assert.ok(Object.isFrozen(matrix));
  assert.ok(matrix.every(Object.isFrozen));

  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const color = matrix[Math.floor(y / 8) - 4]?.[Math.floor(x / 8) - 4] ? 0 : 255;
      const index = (y * side + x) * 4;
      assert.equal(png.data[index], color);
      assert.equal(png.data[index + 1], color);
      assert.equal(png.data[index + 2], color);
      assert.equal(png.data[index + 3], 255);
    }
  }
});

test('preserves Unicode, combining marks, embedded NUL, and a leading BOM', () => {
  assertRoundTrip('\uFEFFCafé e\u0301 — 日本語 — 😀\0', { errorCorrection: 'Q' });
});

for (const [level, capacity] of Object.entries({ L: 2952, M: 2330, Q: 1662, H: 1272 })) {
  test(`accepts exactly ${capacity} UTF-8 bytes at correction level ${level}`, () => {
    const payload = 'é'.repeat(capacity / 2);
    const options = { errorCorrection: level };
    const { matrix } = assertRoundTrip(payload, options, { scale: 4 });
    assert.equal(matrix.length, 177);
    assertQrError(() => encodeQr(payload + 'x', options), 'PAYLOAD_TOO_LARGE', payload);
  });
}

test('rejects invalid payloads and oversized ASCII without exposing input', () => {
  for (const payload of ['', null, 42, '\uD800', '\uDC00', '\uD800x']) {
    assertQrError(() => encodeQr(payload), 'INVALID_PAYLOAD');
  }
  const payload = 'synthetic-secret'.repeat(160);
  assertQrError(() => encodeQr(payload), 'PAYLOAD_TOO_LARGE', 'synthetic-secret');
});

test('rejects invalid option values, unknown keys, and invalid matrices', () => {
  for (const options of [null, [], { errorCorrection: 'm' }, { errorCorrection: null }, { level: 'M' }]) {
    assertQrError(() => encodeQr('synthetic-secret', options), 'INVALID_OPTIONS', 'synthetic-secret');
  }
  const matrix = encodeQr('x');
  for (const options of [
    null, [], { color: 'black' }, { scale: null }, { scale: 0 }, { scale: 65 },
    { scale: 1.5 }, { scale: NaN }, { scale: Infinity }, { scale: '8' },
    { quietZone: 3 }, { quietZone: 33 }, { quietZone: 4.5 },
  ]) {
    assertQrError(() => renderPng(matrix, options), 'INVALID_OPTIONS');
  }

  const invalidMatrices = [null, [], Array(22), Array(181), matrix.slice(1), Array(21).fill(Array(21))];
  for (const invalid of invalidMatrices) {
    assertQrError(() => renderPng(invalid), 'INVALID_MATRIX');
  }
});

test('uses custom dimensions and bounds the PNG side before allocation', () => {
  const { matrix, png } = assertRoundTrip('x', undefined, { scale: 3, quietZone: 6 });
  assert.equal(png.width, (matrix.length + 12) * 3);
  assert.equal(png.height, png.width);
  const max = PNG.sync.read(Buffer.from(renderPng(matrix, { scale: 64, quietZone: 5 })));
  assert.equal(max.width, 1984);
  assert.equal(max.height, 1984);
  assertQrError(() => renderPng(matrix, { scale: 64, quietZone: 6 }), 'IMAGE_TOO_LARGE');

  // Every QR side with a symmetric quiet zone is odd in modules.
  const boundary = PNG.sync.read(Buffer.from(renderPng(matrix, { scale: 32, quietZone: 21 })));
  assert.equal(boundary.width, 2016);
  assertQrError(() => renderPng(matrix, { scale: 32, quietZone: 22 }), 'IMAGE_TOO_LARGE');
});

test('round-trips bounded Unicode strings and all correction levels with a fixed seed', () => {
  fc.assert(
    fc.property(
      fc.string({ unit: 'binary', minLength: 1, maxLength: 96 }),
      fc.constantFrom('L', 'M', 'Q', 'H'),
      fc.integer({ min: 4, max: 6 }),
      (payload, errorCorrection, scale) => {
        assertRoundTrip(payload, { errorCorrection }, { scale });
      },
    ),
    { seed: 20261202, numRuns: 60 },
  );
});

test('decodes PNGs for every QR Model 2 version at level M', () => {
  // First payload size for each version, derived from ISO/IEC 18004 data capacities.
  const firstSizes = [
    1, 14, 26, 42, 62, 84, 106, 122, 152, 180,
    213, 251, 287, 331, 362, 412, 450, 504, 560, 624,
    666, 711, 779, 857, 911, 997, 1059, 1125, 1190, 1264,
    1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989, 2099, 2213,
  ];
  const pattern = 'https://example.test/1234567890?id=example&lang=en|';
  for (const [index, size] of firstSizes.entries()) {
    const payload = pattern.repeat(Math.ceil(size / pattern.length)).slice(0, size);
    const { matrix, decoded } = assertRoundTrip(payload, undefined, { scale: 4 });
    assert.equal(matrix.length, 21 + 4 * index);
    assert.equal(decoded.version, index + 1);
  }
});

test('corrects a damaged data module in the rendered PNG', () => {
  const matrix = encodeQr('fix me', { errorCorrection: 'H' }).map((row) => [...row]);
  const last = matrix.length - 1;
  matrix[last][last] = !matrix[last][last];
  const png = PNG.sync.read(Buffer.from(renderPng(matrix)));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
    inversionAttempts: 'dontInvert',
  });
  assert.equal(decoded?.data, 'fix me');
});

test('writes packed one-bit grayscale PNGs', () => {
  const bytes = Buffer.from(renderPng(encodeQr('x'), { scale: 1 }));
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR');
  assert.equal(bytes[24], 1);
  assert.equal(bytes[25], 0);
  const png = PNG.sync.read(bytes);
  assert.equal(png.width, 29);
  assert.equal(png.height, 29);
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = fileURLToPath(new URL('../', import.meta.url));
const tsc = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run the package smoke test with npm run test:package.');

const scratch = mkdtempSync(join(tmpdir(), 'qr-package-smoke-'));
try {
  execFileSync(process.execPath, [npm, 'pack', '--pack-destination', scratch], {
    cwd: projectDir,
    stdio: 'inherit',
  });

  const archives = readdirSync(scratch).filter((file) => file.endsWith('.tgz'));
  assert.equal(archives.length, 1, 'npm pack should produce one tarball');
  const consumer = join(scratch, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), '{"name":"qr-smoke-consumer","private":true}\n');

  execFileSync(process.execPath, [
    npm, 'install', '--offline', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund',
    join(scratch, archives[0]),
  ], { cwd: consumer, stdio: 'inherit' });

  writeFileSync(join(consumer, 'smoke.mjs'), `
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { encodeQr, renderPng, QrError } from 'headless-qr-generator';

const commonjs = createRequire(import.meta.url)('headless-qr-generator');
const payload = 'https://example.test/consumer/雪';
for (const api of [{ encodeQr, renderPng, QrError }, commonjs]) {
  const matrix = api.encodeQr(payload, { errorCorrection: 'M' });
  assert.ok(Array.isArray(matrix) && matrix.length >= 21);
  const bytes = api.renderPng(matrix, { scale: 3 });
  assert.ok(bytes instanceof Uint8Array);
  const png = Buffer.from(bytes);
  const expectedSide = (matrix.length + 8) * 3;
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.toString('ascii', 12, 16), 'IHDR');
  assert.equal(png.readUInt32BE(16), expectedSide);
  assert.equal(png.readUInt32BE(20), expectedSide);
  assert.throws(() => api.encodeQr(''), { name: 'QrError', code: 'INVALID_PAYLOAD' });
  assert.throws(() => api.encodeQr(''), api.QrError);
}
`);

  writeFileSync(join(consumer, 'types.mts'), `
import { encodeQr, renderPng, type QrMatrix } from 'headless-qr-generator';
import qr = require('headless-qr-generator');

const matrix: QrMatrix = encodeQr('consumer', { errorCorrection: 'Q' });
const png: Uint8Array = renderPng(matrix);
const commonjsMatrix: QrMatrix = qr.encodeQr('consumer');
// @ts-expect-error Error correction level must be L, M, Q, or H.
qr.encodeQr('consumer', { errorCorrection: 'X' });
void [png, commonjsMatrix];
`);

  execFileSync(process.execPath, ['smoke.mjs'], { cwd: consumer, stdio: 'inherit' });
  execFileSync(process.execPath, [
    tsc, '--strict', '--noEmit', '--target', 'ES2022', '--module', 'NodeNext', 'types.mts',
  ], { cwd: consumer, stdio: 'inherit' });

  console.log('Installed tarball passed ESM, CommonJS, and TypeScript checks.');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

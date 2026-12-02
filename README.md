# Headless QR Generator

Production candidate `0.1.0-rc.1` for Node.js 22 and newer. The package exposes synchronous functions and TypeScript declarations. It supports CommonJS `require` and Node.js named ESM imports.

```ts
import { encodeQr, renderPng } from 'headless-qr-generator';

const matrix = encodeQr('https://example.test/orders/123', { errorCorrection: 'M' });
const png = renderPng(matrix, { scale: 8, quietZone: 4 });
```

## API

### `encodeQr(payload, options?)`

Returns a frozen, square array of frozen rows. Read `matrix[y][x]` from the top-left. A `true` module is dark. The matrix contains the QR symbol and excludes the quiet zone. The encoder does not perform filesystem or network I/O or use the DOM.

The input must be a nonempty, well-formed JavaScript string. The encoder preserves the text without normalization and encodes it as UTF-8 byte mode with ECI assignment 26. Readers need UTF-8 support to interpret Unicode reliably. The encoder uses the smallest QR version that fits at the exact requested error-correction level, from version 1 through 40. Higher correction levels dedicate more codewords to recovery and reduce payload capacity.

| `errorCorrection` | Maximum UTF-8 bytes |
| --- | ---: |
| `L` | 2,952 |
| `M` (default) | 2,330 |
| `Q` | 1,662 |
| `H` | 1,272 |

These limits include the effect of the ECI header. For example, an ASCII character uses one byte and many emoji use four. Unpaired UTF-16 surrogates are rejected. A string whose UTF-16 length already exceeds the byte cap is rejected before UTF-8 allocation.

### `renderPng(matrix, options?)`

Returns PNG bytes as a `Uint8Array`. Output is opaque black on white. The matrix must have square QR dimensions from 21 to 177 modules in increments of four and contain only booleans. This checks matrix shape and cell types. Scannability depends on the supplied modules.

| Option | Default | Accepted values |
| --- | ---: | --- |
| `scale` | 8 | Integer from 1 to 64 pixels per module |
| `quietZone` | 4 | Integer from 4 to 32 modules on each edge |

The side length in pixels is `(matrix.length + 2 * quietZone) * scale`. The image is limited to 2,048 pixels per side, or 4,194,304 pixels, before rendering.

### Errors

Both functions accept plain options objects with the documented keys. Omitted options and `undefined` fields use defaults. For expected failures, catch `QrError` and branch on `error.code`. Error messages contain no input text or upstream exception details.

| Code | Meaning |
| --- | --- |
| `INVALID_PAYLOAD` | Empty string, invalid UTF-16, or wrong input type |
| `PAYLOAD_TOO_LARGE` | UTF-8 byte limit exceeded |
| `INVALID_OPTIONS` | Invalid options object, unknown option, or unsupported value |
| `INVALID_MATRIX` | Matrix has invalid dimensions, rows, or cells |
| `IMAGE_TOO_LARGE` | Requested PNG exceeds the pixel limit |
| `ENCODE_FAILED` | Upstream QR generation failed |
| `RENDER_FAILED` | Upstream PNG generation failed |

## Dependency choice

[`lean-qr` 2.7.4](https://www.npmjs.com/package/lean-qr/v/2.7.4) was published to npm on 7 September 2026 and was the registry's latest release at review. The npm package is MIT-licensed and declares zero runtime, peer, or optional dependencies. The runtime tree therefore contains only this direct dependency. The lockfile records the exact tarball and its integrity. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) for the upstream licence.

The adapter uses the package's public `generate`, `mode`, and `correction` exports and copies the result through its `size` and `get(x, y)` interface. PNG rendering uses the public `lean-qr/extras/node_export` entry point. The public types and methods are independent of upstream types.

`pngjs` parses actual PNG bytes and `jsQR` independently decodes their pixels in tests. `fast-check` exercises 60 bounded Unicode cases with seed `20261202`. These dependencies are development-only.

## Local checks

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm pack --dry-run
```

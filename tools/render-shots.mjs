// Render TWIN LANTERNS screenshots by executing the game's own painting
// code (game/src/shots.js) on the stdlib rasterizer. Same scenes in a
// browser at game/index.html?shot=hero|districts|winter|ledger&seed=1.
// Usage: node tools/render-shots.mjs [hero|districts|winter|ledger ...]

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RasterContext } from './raster.mjs';
import { renderShot } from '../game/src/shots.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'screenshots');

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

export function encodePng(rgb, width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  // Best of Sub/Up/Paeth per row keeps rich night gradients under the
  // 256 KiB screenshot cap.
  const stride = width * 3;
  const raw = Buffer.alloc(height * (1 + stride));
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    let bestFilter = 1, bestScore = Infinity, bestRow = null;
    for (const filter of [1, 2, 4]) {
      const row = Buffer.alloc(stride);
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const cur = rgb[y * stride + x];
        const left = x >= 3 ? rgb[y * stride + x - 3] : 0;
        const up = y > 0 ? rgb[(y - 1) * stride + x] : 0;
        const upLeft = y > 0 && x >= 3 ? rgb[(y - 1) * stride + x - 3] : 0;
        const pred = filter === 1 ? left : filter === 2 ? up : paeth(left, up, upLeft);
        const v = (cur - pred) & 0xff;
        row[x] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) { bestScore = score; bestFilter = filter; bestRow = row; }
    }
    raw[y * (1 + stride)] = bestFilter;
    bestRow.copy(raw, y * (1 + stride) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const SHOTS = [
  ['hero', '1-hero.png'],
  ['districts', '2-districts.png'],
  ['winter', '3-winter.png'],
  ['ledger', '4-ledger.png'],
];
const SIZES = [[1152, 648], [1024, 576], [896, 504], [768, 432]];
const CAP = 262144;

const wanted = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
for (const [name, file] of SHOTS) {
  if (wanted.length && !wanted.includes(name)) continue;
  const started = Date.now();
  const ctx = new RasterContext(1280, 720, 2);
  renderShot(ctx, name, 1.2);
  let png = null, size = null;
  for (const [w, h] of SIZES) {
    png = encodePng(ctx.toRGB(w, h), w, h);
    size = `${w}x${h}`;
    if (png.length <= CAP) break;
  }
  writeFileSync(join(outDir, file), png);
  console.log(`${file}: ${(png.length / 1024).toFixed(0)} KiB at ${size} in ${Date.now() - started} ms${png.length > CAP ? ' OVER CAP' : ''}`);
}

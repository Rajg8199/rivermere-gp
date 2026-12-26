// Makes win/icon.ico from the icon of the Mac app, with the picture tools that come with macOS. Only needed again when mac/icon.png changes.
//   node win/icon.mjs
import { execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), from = path.join(here, '../mac/icon.png'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-'));
// The Mac's icon has an empty margin of 100 points all round, which Windows does not use. Small sizes come closer: a whole car on 16 points is only a smudge
const WHOLE = [100, 100, 824], CLOSE = [262, 330, 500], picture = (size, [x, y, side]) => { const cut = path.join(tmp, `cut-${side}.png`), out = path.join(tmp, `${size}.png`); if (!fs.existsSync(cut)) execFileSync('sips', ['-c', side, side, '--cropOffset', y, x, from, '--out', cut].map(String), { stdio: 'ignore' }); execFileSync('sips', ['-z', size, size, cut, '--out', out].map(String), { stdio: 'ignore' }); return fs.readFileSync(out); };

// a PNG as red, green, blue and alpha, one byte each
function pixels(png) {
  let at = 8, head, data = []; while (at < png.length) { const n = png.readUInt32BE(at), kind = png.toString('latin1', at + 4, at + 8), part = png.subarray(at + 8, at + 8 + n); if (kind === 'IHDR') head = part; else if (kind === 'IDAT') data.push(part); at += n + 12; }
  const w = head.readUInt32BE(0), h = head.readUInt32BE(4), n = { 2: 3, 6: 4 }[head[9]]; if (head[8] !== 8 || !n || head[12]) throw new Error('an unexpected kind of PNG'); const raw = zlib.inflateSync(Buffer.concat(data)), row = w * n, a = Buffer.alloc(row * h), out = Buffer.alloc(w * h * 4, 255);
  for (let y = 0; y < h; y++) { const how = raw[y * (row + 1)]; for (let i = 0; i < row; i++) { const v = raw[y * (row + 1) + 1 + i], l = i >= n ? a[y * row + i - n] : 0, u = y ? a[(y - 1) * row + i] : 0, c = y && i >= n ? a[(y - 1) * row + i - n] : 0, p = l + u - c, pl = Math.abs(p - l), pu = Math.abs(p - u), pc = Math.abs(p - c); a[y * row + i] = v + [0, l, u, (l + u) >> 1, pl <= pu && pl <= pc ? l : pu <= pc ? u : c][how]; } }
  for (let i = 0; i < w * h; i++) for (let k = 0; k < n; k++) out[i * 4 + k] = a[i * n + k]; return { w, h, out };
}
// how Windows keeps small icons: a header, the picture from the bottom up as blue, green, red and alpha, and an empty mask
function bitmap(png, round) { const { w, h, out } = pixels(png); if (round) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = w * 0.22, q = v => Math.max(0, Math.abs(v + 0.5 - w / 2) - (w / 2 - r)); out[(y * w + x) * 4 + 3] *= Math.min(1, Math.max(0, r + 0.5 - Math.hypot(q(x), q(y)))); }
  const head = Buffer.alloc(40), body = Buffer.alloc(w * h * 4), mask = Buffer.alloc(Math.ceil(w / 32) * 4 * h); head.writeUInt32LE(40, 0); head.writeInt32LE(w, 4); head.writeInt32LE(h * 2, 8); head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14); head.writeUInt32LE(body.length + mask.length, 20); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; body[d] = out[s + 2]; body[d + 1] = out[s + 1]; body[d + 2] = out[s]; body[d + 3] = out[s + 3]; } return Buffer.concat([head, body, mask]); }

const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256], parts = sizes.map(s => { const png = picture(s, s < 40 ? CLOSE : WHOLE); return s < 128 ? bitmap(png, s < 40) : png; }), head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((s, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(parts[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += parts[i].length; });
fs.writeFileSync(path.join(here, 'icon.ico'), Buffer.concat([head, ...parts])); if (process.argv[2]) for (const s of sizes) fs.copyFileSync(path.join(tmp, `${s}.png`), path.join(process.argv[2], `icon-${s}.png`)); fs.rmSync(tmp, { recursive: true, force: true }); console.log('win/icon.ico', (at / 1024).toFixed(0) + ' KB,', sizes.join(' '));

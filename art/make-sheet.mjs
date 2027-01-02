// A 2x2 Gemini sheet -> one row of four pictures: background and painted shadows
// removed, all at one scale, feet on one line and centred on the body.
// node art/make-sheet.mjs <in.png> <out.png> [size of one picture] [rows: a scale for each row] [olive: greener skin] [one: a single picture, not four]
// [drops: keep small loose pieces too, such as a falling drop]
// [fill: mend thin nicks where something was too like the background, such as a red coat's edge]
// [keep=left,top,right,bottom: leave the brown alone in this part, as fractions]
import { execFileSync } from 'node:child_process';
const [, , file, out, size = '256', ...flags] = process.argv;
const rows = flags.includes('rows');
const one = flags.includes('one');
const CELLS = one ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]];
const SIZE = Number(size); const BIG = SIZE * 4; const FOOT = 9 / 128; const TOP = 3 / 128;
const [W, H] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number);
const px = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 });

// The background is the commonest strong colour, whatever borders were drawn round the
// panels. A shadow painted on it is the same colour, darker.
const count = new Map();
for (let i = 0; i < W * H; i += 5) {
  const p = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  if (Math.max(...p) - Math.min(...p) < 90) continue;
  const k = p.map((v) => v >> 4).join();
  const c = count.get(k) || count.set(k, [0, 0, 0, 0]).get(k);
  p.forEach((v, n) => { c[n] += v; }); c[3]++;
}
const [r0, g0, b0, n0] = [...count.values()].sort((a, b) => b[3] - a[3])[0];
const bg = [r0, g0, b0].map((v) => Math.round(v / n0));
const len = bg.reduce((s, v) => s + v * v, 0);
const alpha = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  const p = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  const k = p.reduce((s, v, c) => s + v * bg[c], 0) / len;
  const off = Math.hypot(...p.map((v, c) => v - k * bg[c]));
  alpha[i] = k < 0.55 ? 255 : Math.max(0, Math.min(255, (off - 26) * 9));
}
if (flags.includes('fill')) {
  // Widen the shape by R and narrow it again: what is still covered was a thin nick.
  const R = 9; const disc = [];
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) disc.push([x, y]);
  disc.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
  const any = (mask, x, y, v) => disc.find(([i, j]) => x + i >= 0 && y + j >= 0 && x + i < W && y + j < H && mask[(y + j) * W + x + i] === v);
  const solid = alpha.map((v) => (v > 250 ? 1 : 0)); const wide = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) wide[y * W + x] = any(solid, x, y, 1) ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (solid[i] || !wide[i] || any(wide, x, y, 0)) continue;
    const [u, v] = any(solid, x, y, 1); const from = ((y + v) * W + x + u) * 4;
    px.copy(px, i * 4, from, from + 3); alpha[i] = 255;
  }
}
// Only edges are see-through: a red coat on a pink background is still solid.
const clear = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!(alpha[(y + j) * W + x + i] > 0)) return true; return false; };
const inside = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] && alpha[y * W + x] < 255 && !clear(x, y)) inside.push(y * W + x);
for (const i of inside) alpha[i] = 255;
const blue = bg[2] > bg[0];
const near = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!(alpha[(y + j) * W + x + i] > 20)) return true; return false; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  px[i * 4 + 3] = alpha[i];
  if (!alpha[i] || !near(x, y)) continue;
  const [r, g, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  const spill = Math.max(0, blue ? b - Math.max(r, g) : Math.min(r, b) - g);
  if (!blue) px[i * 4] = r - spill;
  px[i * 4 + 2] = b - spill;
}

// Gemini likes its goblins brown. Dull tan and brown turns olive; strong colours and pale cloth stay.
const keep = flags.filter((f) => f.startsWith('keep=')).map((f) => f.slice(5).split(',').map(Number));
if (flags.includes('olive')) for (let i = 0; i < W * H * 4; i += 4) {
  const [u, v] = [((i / 4) % W) / W, Math.floor(i / 4 / W) / H];
  if (keep.some(([l, t, r, b]) => u > l && u < r && v > t && v < b)) continue;
  const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
  if (!px[i + 3] || r < g || g <= b) continue;
  const [hue, sat] = [((g - b) / (r - b)) * 60, (r - b) / r];
  const much = Math.min(1, Math.max(0, (hue - 11) / 7)) * Math.min(1, Math.max(0, (0.58 - sat) / 0.1)) * Math.min(1, Math.max(0, (178 - r) / 25)) * Math.min(1, Math.max(0, (sat - 0.2) / 0.08));
  // From tan to a green a little past yellow, keeping the brightness.
  px[i] = r + (g * 0.98 - r) * much;
  px[i + 1] = g + (r * 0.97 - g) * much;
}

const frames = CELLS.map(([cx, cy]) => {
  const [w, h] = one ? [W, H] : [W >> 1, H >> 1];
  const at = (x, y) => ((cy * h + y) * W + cx * w + x) * 4;
  // Only what hangs together with the biggest shape: no watermarks or specks.
  const seen = new Int32Array(w * h); let best = 0; let most = 0; let n = 0; const loose = new Set();
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || px[at(s % w, (s / w) | 0) + 3] < 40) continue;
    const todo = [s]; seen[s] = ++n; let count = 0;
    while (todo.length) {
      const q = todo.pop(); count++;
      const [x, y] = [q % w, (q / w) | 0];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const [a, b] = [x + i, y + j]; const t = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && !seen[t] && px[at(a, b) + 3] >= 40) { seen[t] = n; todo.push(t); }
      }
    }
    if (flags.includes('drops') && count > 120 && count < w * h * 0.004) loose.add(n);
    if (count > most) { most = count; best = n; }
  }
  const b = { l: w, r: 0, t: h, b: 0 }; let sum = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (loose.has(seen[y * w + x])) continue;
    if (seen[y * w + x] !== best) { px[at(x, y) + 3] = 0; continue; }
    b.l = Math.min(b.l, x); b.r = Math.max(b.r, x); b.t = Math.min(b.t, y); b.b = Math.max(b.b, y); sum += x;
  }
  return { at, w, h, b, mid: (sum / most) * 0.6 + ((b.l + b.r) / 2) * 0.4 };
});
const fit = (list) => Math.min((1 - FOOT - TOP) / Math.max(...list.map((f) => f.b.b - f.b.t)), (1 - 4 / 128) / Math.max(...list.map((f) => 2 * Math.max(f.mid - f.b.l, f.b.r - f.mid))));
const scales = rows ? [0, 0, 1, 1].map((r) => fit(frames.slice(r * 2, r * 2 + 2))) : CELLS.map(() => fit(frames));
const sheet = Buffer.alloc(BIG * CELLS.length * BIG * 4);
frames.forEach((f, i) => {
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) {
    const sx = Math.round(f.mid + (x / BIG - 0.5) / scales[i]);
    const sy = Math.round(f.b.b - (1 - FOOT - y / BIG) / scales[i]);
    if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
    const from = f.at(sx, sy);
    px.copy(sheet, (y * BIG * CELLS.length + i * BIG + x) * 4, from, from + 4);
  }
});
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${BIG * CELLS.length}x${BIG}`, '-i', '-',
  '-vf', `premultiply=inplace=1,scale=${SIZE * CELLS.length}:${SIZE}:flags=area,unpremultiply=inplace=1,format=rgba`, '-frames:v', '1', out], { input: sheet, maxBuffer: 1e9 });
console.log(out, 'background', bg.join(), 'scale', scales.map((s) => (s * SIZE).toFixed(2)).join());

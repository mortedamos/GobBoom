// Four keyed panels -> one 512x128 sheet: same scale, feet on one line, centred
// on the feet, with the magenta fringe taken out of the outlines.
// node art/compose-frames.mjs <in prefix> <out.png> [saturation] [brightness]
import { execFileSync } from 'node:child_process';
const [, , prefix, out, sat = '1', bright = '1'] = process.argv;
const BIG = 1024; const FOOT = 9 / 128; const TOP = 4 / 128;
const read = (f) => {
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim().split(',').map(Number);
  return { w, h, px: execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 }) };
};
const frames = [0, 1, 2, 3].map((i) => {
  const f = read(`${prefix}${i}.png`);
  const b = { l: f.w, r: 0, t: f.h, b: 0 };
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const p = (y * f.w + x) * 4;
    const [r, g, bl] = [f.px[p], f.px[p + 1], f.px[p + 2]];
    // Pink: red and blue both well above green. Fire has little blue and ice little red.
    const spill = Math.min(r, bl) - g;
    if (spill > 4) { f.px[p] = r - spill; f.px[p + 2] = bl - spill; if (spill > 60) f.px[p + 3] = Math.max(0, f.px[p + 3] - spill * 1.5); }
    if (f.px[p + 3] > 60) { b.l = Math.min(b.l, x); b.r = Math.max(b.r, x); b.t = Math.min(b.t, y); b.b = Math.max(b.b, y); }
  }
  let sum = 0; let n = 0;
  for (let y = Math.round(b.b - (b.b - b.t) * 0.12); y <= b.b; y++) for (let x = b.l; x <= b.r; x++) if (f.px[(y * f.w + x) * 4 + 3] > 60) { sum += x; n++; }
  const mid = (sum / n) * 0.5 + ((b.l + b.r) / 2) * 0.5;
  return { ...f, b, mid };
});
const tall = Math.max(...frames.map((f) => f.b.b - f.b.t));
const wide = Math.max(...frames.map((f) => 2 * Math.max(f.mid - f.b.l, f.b.r - f.mid)));
const scale = Math.min((1 - FOOT - TOP) / tall, (1 - 4 / 128) / wide);     // of one frame, per source pixel
const sheet = Buffer.alloc(BIG * 4 * BIG * 4);
frames.forEach((f, i) => {
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) {
    const sx = Math.round(f.mid + (x / BIG - 0.5) / scale);
    const sy = Math.round(f.b.b - (1 - FOOT - y / BIG) / scale);
    if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
    f.px.copy(sheet, (y * BIG * 4 + i * BIG + x) * 4, (sy * f.w + sx) * 4, (sy * f.w + sx) * 4 + 4);
  }
});
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${BIG * 4}x${BIG}`, '-i', '-',
  '-vf', `premultiply=inplace=1,scale=512:128:flags=area,unpremultiply=inplace=1,colorchannelmixer=rr=${bright}:gg=${bright}:bb=${bright},hue=s=${sat},format=rgba`, '-frames:v', '1', out], { input: sheet, maxBuffer: 1e9 });
console.log(out, 'scale', (scale * 128).toFixed(3), frames.map((f) => JSON.stringify(f.b)).join(' '));

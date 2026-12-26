// Gemini paints Pilcrow's skin and cloak brownish. Turns both a proper green, and leaves
// the leather, brass, feathers, teeth and eyes alone. node art/ranger-greens.mjs <in.png> <out.png>
import { execFileSync } from 'node:child_process';
const [, , file, out] = process.argv;
const size = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', file]).toString().trim();
const px = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 });
const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
for (let i = 0; i < px.length; i += 4) {
  const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  if (max < 30 || b > Math.min(r, g)) continue;
  const hue = max === g ? 120 - ((r - b) / (max - min || 1)) * 60 : ((g - b) / (max - min || 1)) * 60;
  const sat = (max - min) / max;
  // Skin is the stronger colour of the two; the cloak is nearly grey.
  const skin = ramp(sat, 0.32, 0.42);
  const much = ramp(hue, 29, 33) * ramp(sat, 0.07, 0.11) * (1 - ramp(sat, 0.53, 0.59)) * (1 - ramp(max, 195, 215)) * (skin > 0.5 ? 1 : 1 - ramp(max, 140, 165));
  if (!much) continue;
  const v = max * (1 + 0.12 * skin);
  const to = [v * (0.6 + 0.12 * skin), v, v * (0.62 - 0.3 * skin)];
  [r, g, b].forEach((c, n) => { px[i + n] = Math.min(255, c + (to[n] - c) * much); });
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', size, '-i', '-', '-frames:v', '1', '-update', '1', out], { input: px, maxBuffer: 1e9 });

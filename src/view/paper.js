// Old paper, drawn afresh for each bill: mottled and creased, worn at the edges, and now and
// then stained, trodden on by a chicken, or singed. Only looks, so it may use Math.random.
const rand = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// Smooth noise from 0 to 1.
function noise() {
  const grid = Float32Array.from({ length: 4096 }, Math.random);
  const at = (x, y) => grid[((y & 63) << 6) | (x & 63)];
  const one = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - i, y - j];
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  return (x, y) => one(x, y) * 0.58 + one(x * 2.3 + 9, y * 2.3 + 5) * 0.28 + one(x * 5.1 + 3, y * 5.1 + 17) * 0.14;
}

// Where it burned: mostly corners and edges, so the words stay readable. [x, y, radius]
function burns(w, h) {
  const small = w < 400 || h < 340 ? 0.55 : 1;
  const corners = [[0, 0, 36], [0, h, 56], [w, h, 56]].sort(() => Math.random() - 0.5);
  const spots = corners.slice(0, Math.random() < 0.5 ? 1 : 2).map(([x, y, r]) => [x, y, rand(0.65, 1) * r * small]);
  for (let i = 0; i < 2; i++) {
    const deep = rand(20, 32) * small;
    spots.push([Math.random() < 0.5 ? -deep * 0.55 : w + deep * 0.55, rand(0.25, 0.85) * h, deep]);
  }
  return spots;
}

// marks: { singed, chicken }
export function drawPaper(canvas, w, h, { singed = false, chicken = false } = {}) {
  [w, h] = [Math.round(w), Math.round(h)];
  Object.assign(canvas, { width: w, height: h });
  const g = canvas.getContext('2d');
  const img = g.createImageData(w, h);
  const n = noise();
  const fire = singed ? burns(w, h) : [];
  const folds = [h * rand(0.31, 0.36), h * rand(0.64, 0.69)];
  const middle = w * rand(0.47, 0.53);
  // Rings from a mug, and blotches: [x, y, radius, how strong, ring?]
  const stains = [];
  if (Math.random() < 0.6) stains.push([rand(0.55, 0.9) * w, rand(0.55, 0.9) * h, rand(38, 52), 0.2, true]);
  for (let i = 0; i < 3; i++) stains.push([rand(0, w), rand(0, h), rand(24, 80), rand(0.06, 0.14), false]);

  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    const big = n(x / 70, y / 70);
    const fine = n(x / 6 + 40, y / 6);
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
    // How far in from the torn edge, and from the nearest burn.
    const torn = edge - Math.max(0, n(x / 13, y / 13 + 30) - 0.42) * 13;
    let char = 99;
    for (const [bx, by, r] of fire) char = Math.min(char, Math.hypot(x - bx, y - by) - r - (n(x / 11 + 7, y / 11) - 0.5) * 24);

    let light = 0.9 + (big - 0.5) * 0.2 + (fine - 0.5) * 0.1 + (Math.random() - 0.5) * 0.025;
    // Creases: a dark line with a worn, pale one beside it.
    for (const [d, wob] of [[y - folds[0], x], [y - folds[1], x], [x - middle, y]]) {
      const off = d + (n(wob / 30, 3) - 0.5) * 3;
      if (Math.abs(off) < 5) light += (off > 0 ? 0.07 : -0.09) * (1 - Math.abs(off) / 5);
    }
    let age = smooth(46, 0, torn) * 0.6 + smooth(0.52, 0.8, big) * 0.25;
    for (const [sx, sy, r, k, ring] of stains) {
      const d = Math.hypot(x - sx, y - sy) + (big - 0.5) * (ring ? 5 : 40);
      age += k * (ring ? smooth(4, 0, Math.abs(d - r)) * (0.5 + fine) + smooth(r, r - 8, d) * 0.15 : smooth(r, r * 0.86, d) * (0.6 + 0.4 * smooth(r * 0.6, r, d)));
    }
    age = Math.min(1, age);
    let [r, v, b] = [mix(246, 188, age) * light, mix(228, 143, age) * light, mix(188, 82, age) * light];
    if (char < 30) {
      const brown = smooth(30, 5, char) * 0.85, black = smooth(12, 1, char);
      r = mix(mix(r, 112, brown), 20, black); v = mix(mix(v, 62, brown), 13, black); b = mix(mix(b, 26, brown), 10, black);
    }
    img.data[p] = r; img.data[p + 1] = v; img.data[p + 2] = b;
    img.data[p + 3] = 255 * smooth(-0.5, 1, torn) * smooth(-0.8, 0.8, char);
  }
  g.putImageData(img, 0, 0);
  if (chicken) tracks(g, w, h);
}

// Straight across the paperwork, in ink.
function tracks(g, w, h) {
  let [x, y] = [w * rand(0.1, 0.25), h * 0.98];
  const way = rand(-1.25, -0.95);
  Object.assign(g, { strokeStyle: 'rgba(74, 48, 34, .26)', lineWidth: 2.6, lineCap: 'round', globalCompositeOperation: 'source-atop' });
  for (let i = 0; y > -10 && x < w + 10; i++) {
    const side = i % 2 ? 9 : -9;
    const [fx, fy] = [x - Math.sin(way) * side, y + Math.cos(way) * side];
    for (const [turn, long] of [[-0.6, 13], [0, 16], [0.6, 13], [Math.PI, 7]]) {
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(way + turn) * long, fy + Math.sin(way + turn) * long); g.stroke();
    }
    x += Math.cos(way) * 34; y += Math.sin(way) * 34;
  }
  g.globalCompositeOperation = 'source-over';
}

// Paints the ground for each terrain, and says how each one is lit and dressed.
import * as THREE from 'three';

const PX = 96;

// Years of weather over a finished ground. It all repeats at the edges.
// blots: [how many a tile, colour, widest]; strokes: [how many a tile, colours, length, straight up?]; stones: [how many a tile, colours].
function age(c, rnd, { blots = [], strokes = [], stones = null }) {
  const g = c.getContext('2d');
  const [W, H] = [c.width, c.height];
  const area = (W / PX) * (H / PX);
  const wrap = (x, y, r, draw) => {
    for (const X of [x, ...(x < r ? [x + W] : []), ...(x > W - r ? [x - W] : [])]) for (const Y of [y, ...(y < r ? [y + H] : []), ...(y > H - r ? [y - H] : [])]) draw(X, Y);
  };
  for (const [n, color, most] of blots) for (let i = 0; i < n * area; i++) {
    const r = most * (0.35 + rnd() * 0.65);
    const lobes = Array.from({ length: 4 }, () => [(rnd() - 0.5) * r, (rnd() - 0.5) * r, r * (0.35 + rnd() * 0.4)]);
    wrap(rnd() * W, rnd() * H, r * 1.3, (x, y) => {
      for (const [dx, dy, q] of lobes) {
        const f = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q);
        f.addColorStop(0, `rgb(${color[0]} / ${color[1]})`); f.addColorStop(0.55, `rgb(${color[0]} / ${color[1] * 0.75})`); f.addColorStop(1, `rgb(${color[0]} / 0)`);
        g.fillStyle = f; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2);
      }
    });
  }
  g.lineCap = 'round';
  for (const [n, colors, long, up] of strokes) for (let i = 0; i < n * area; i++) {
    const a = up ? -Math.PI / 2 + (rnd() - 0.5) * 1.1 : rnd() * 7;
    const l = long * (0.4 + rnd() * 0.6);
    g.strokeStyle = colors[Math.floor(rnd() * colors.length)];
    g.lineWidth = 1 + rnd() * 1.4;
    wrap(rnd() * W, rnd() * H, l, (x, y) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.4) * l, y + Math.sin(a + 0.4) * l); g.stroke(); });
  }
  if (stones) for (let i = 0; i < stones[0] * area; i++) {
    const [r, turn, flat] = [2 + rnd() * 4, rnd() * 3, 0.6 + rnd() * 0.3];
    const color = stones[1][Math.floor(rnd() * stones[1].length)];
    wrap(rnd() * W, rnd() * H, 8, (x, y) => {
      for (const [d, f] of [[1.5, 'rgb(30 26 24 / .45)'], [0, color]]) { g.fillStyle = f; g.beginPath(); g.ellipse(x + d, y + d, r, r * flat, turn, 0, 7); g.fill(); }
    });
  }
  return c;
}

// Grass, snow and graveyard earth: flat colour, soft mottling, pale tile edges
// and small tufts, after the Kingdom Marches plains.
function paintEarth(w, h, rnd, grid, { base, mottle, line, blades, bladeChance, specks, speck, worn }) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x * PX;
      const Y = y * PX;
      const v = rnd() * 5 - 2.5 + (grid && (x + y) % 2 ? -5 : 0);
      g.fillStyle = `rgb(${base[0] + v} ${base[1] + v} ${base[2] + v * 0.6})`;
      g.fillRect(X, Y, PX, PX);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = mottle[rnd() > 0.5 ? 0 : 1];
        g.beginPath();
        g.ellipse(X + 18 + rnd() * 60, Y + 14 + rnd() * 68, 7 + rnd() * 11, 3 + rnd() * 6, rnd() * 3, 0, 7);
        g.fill();
      }
      if (grid) {
        g.strokeStyle = line;
        g.lineWidth = 2;
        g.strokeRect(X + 1, Y + 1, PX - 2, PX - 2);
      }
      const n = rnd() < bladeChance ? 1 + Math.floor(rnd() * 2) : 0;
      for (let i = 0; i < n; i++) {
        const bx = X + 18 + rnd() * 56;
        const by = Y + 24 + rnd() * 56;
        g.fillStyle = blades[rnd() > 0.45 ? 0 : 1];
        for (const [dx, tall] of [[-7, 6], [-3, 11], [1, 13], [5, 9]]) {
          g.beginPath(); g.moveTo(bx + dx, by); g.lineTo(bx + dx * 1.5 + 1, by - tall); g.lineTo(bx + dx + 5, by); g.fill();
        }
      }
      if (rnd() < specks) {
        g.fillStyle = speck;
        for (let i = 0; i < 3; i++) g.fillRect(X + 14 + rnd() * 66, Y + 14 + rnd() * 66, 4, 4);
      }
    }
  }
  return age(c, rnd, worn);
}

// Pale lavender bricks, two courses to a tile.
function paintBrick(w, h, rnd, grid) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#77728a';
  g.fillRect(0, 0, c.width, c.height);
  const brick = (x, y, bw, bh) => {
    const v = rnd() * 16 - 8;
    g.fillStyle = `rgb(${165 + v} ${160 + v} ${179 + v})`;
    g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(255,255,255,.13)';
    g.fillRect(x + 2, y + 2, bw - 4, 4);
    if (rnd() < 0.14) {                        // a crack
      g.strokeStyle = 'rgba(70,64,88,.5)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + bw * 0.3, y + 4); g.lineTo(x + bw * 0.45, y + bh * 0.5); g.lineTo(x + bw * 0.38, y + bh - 5); g.stroke();
    }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x * PX;
      const Y = y * PX;
      brick(X, Y, PX, PX / 2);
      brick(X, Y + PX / 2, PX / 2, PX / 2);
      brick(X + PX / 2, Y + PX / 2, PX / 2, PX / 2);
      if (grid) {
        if ((x + y) % 2) { g.fillStyle = 'rgba(60,54,84,.1)'; g.fillRect(X, Y, PX, PX); }
        g.strokeStyle = 'rgba(66,60,88,.6)';
        g.lineWidth = 3;
        g.strokeRect(X, Y, PX, PX);
      }
    }
  }
  return age(c, rnd, {
    blots: [[0.2, ['136 130 158', 0.18], 110], [0.24, ['222 216 232', 0.22], 90]],
    strokes: [[5, ['rgb(92 86 110 / .3)', 'rgb(232 228 242 / .35)'], 9]], stones: [0.2, ['#8b859b', '#a9a3b8', '#767087']],
  });
}

// Worn flagstones: one great slab to a tile, some cracked, some carved, with
// moss creeping in from the joints.
function paintFlags(w, h, rnd) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#58663c';
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x * PX;
      const Y = y * PX;
      const v = rnd() * 12 - 6 + ((x + y) % 2 ? -7 : 0);
      g.fillStyle = `rgb(${151 + v} ${152 + v} ${122 + v})`;
      g.fillRect(X + 3, Y + 3, PX - 6, PX - 6);
      g.fillStyle = 'rgba(255,250,214,.16)';
      g.fillRect(X + 3, Y + 3, PX - 6, 5);
      g.lineWidth = 4;
      if (rnd() < 0.13) {                      // a carved key pattern
        g.strokeStyle = 'rgba(82,84,62,.5)';
        g.strokeRect(X + 17, Y + 17, 62, 62);
        g.beginPath();
        [[30, 66], [30, 30], [66, 30], [66, 56], [44, 56], [44, 44], [54, 44]].forEach(([a, b], i) => (i ? g.lineTo(X + a, Y + b) : g.moveTo(X + a, Y + b)));
        g.stroke();
      } else if (rnd() < 0.2) {                // a crack
        g.strokeStyle = 'rgba(74,78,56,.55)';
        g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(X + 20 + rnd() * 40, Y + 4); g.lineTo(X + 34 + rnd() * 20, Y + 44); g.lineTo(X + 22 + rnd() * 50, Y + PX - 5); g.stroke();
      }
      for (let i = 0; i < 4; i++) {            // moss
        if (rnd() < 0.45) continue;
        g.fillStyle = rnd() > 0.5 ? 'rgba(98,138,62,.55)' : 'rgba(78,114,52,.5)';
        const along = rnd() * PX;
        const near = rnd() < 0.5 ? 5 : PX - 5;
        const [mx, my] = i % 2 ? [along, near] : [near, along];
        g.beginPath(); g.ellipse(X + mx, Y + my, i % 2 ? 9 + rnd() * 14 : 5 + rnd() * 5, i % 2 ? 5 + rnd() * 5 : 9 + rnd() * 14, 0, 0, 7); g.fill();
      }
    }
  }
  return age(c, rnd, {
    blots: [[0.2, ['112 116 86', 0.2], 90], [0.2, ['190 190 154', 0.24], 90]],
    strokes: [[5, ['rgb(98 102 74 / .35)', 'rgb(214 212 178 / .3)'], 9], [2.5, ['rgb(62 100 44 / .7)', 'rgb(104 146 66 / .6)'], 12, true]], stones: [0.3, ['#8d8e72', '#a5a688', '#6f7158']],
  });
}

// Broad floorboards, four to a tile, with staggered ends and nail heads.
function paintPlanks(w, h, rnd, grid, [red, green, blue] = [184, 142, 98]) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#6d4a30';
  g.fillRect(0, 0, c.width, c.height);
  const deep = PX / 4;
  for (let row = 0; row < h * 4; row++) {
    for (let x = -Math.floor(rnd() * 3) * PX / 2; x < c.width;) {
      const long = PX * (1.5 + Math.floor(rnd() * 4) / 2);
      const v = rnd() * 22 - 11;
      const y = row * deep;
      g.fillStyle = `rgb(${red + v} ${green + v} ${blue + v * 0.8})`;
      g.fillRect(x + 1, y + 1, long - 2, deep - 2);
      g.fillStyle = 'rgba(255,236,196,.16)';
      g.fillRect(x + 1, y + 1, long - 2, 3);
      g.fillStyle = 'rgba(94,60,36,.22)';                    // grain
      for (let i = 0; i < 3; i++) g.fillRect(x + 8 + rnd() * (long - 60), y + 6 + rnd() * (deep - 11), 18 + rnd() * 40, 2);
      g.fillStyle = 'rgba(70,44,30,.7)';
      for (const nx of [x + 6, x + long - 9]) { g.fillRect(nx, y + 6, 3, 3); g.fillRect(nx, y + deep - 9, 3, 3); }
      x += long;
    }
  }
  if (grid) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((x + y) % 2) { g.fillStyle = 'rgba(80,46,24,.13)'; g.fillRect(x * PX, y * PX, PX, PX); }
    g.strokeStyle = 'rgba(84,52,32,.5)';
    g.lineWidth = 2;
    g.strokeRect(x * PX, y * PX, PX, PX);
    if (rnd() < 0.05) {                                     // spilt ale
      g.fillStyle = 'rgba(96,56,28,.3)';
      g.beginPath(); g.ellipse((x + 0.3 + rnd() * 0.4) * PX, (y + 0.3 + rnd() * 0.4) * PX, 16 + rnd() * 16, 10 + rnd() * 9, rnd() * 3, 0, 7); g.fill();
    }
  }
  return age(c, rnd, {
    blots: [[0.2, ['240 214 170', 0.16], 110]],
    strokes: [[2.5, ['rgb(104 68 44 / .3)', 'rgb(240 216 178 / .25)'], 16]],
  });
}

// Great slabs of blue-grey stone, chipped at the corners, some with a rune cut into them.
function paintDungeon(w, h, rnd, grid) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#4f4b68';
  g.fillRect(0, 0, c.width, c.height);
  const slab = (x, y, sw, sh) => {
    const v = rnd() * 14 - 7 + (grid && (Math.floor(x / PX) + Math.floor(y / PX)) % 2 ? -7 : 0);
    g.fillStyle = `rgb(${132 + v} ${128 + v} ${160 + v})`;
    g.beginPath(); g.roundRect(x + 2, y + 2, sw - 4, sh - 4, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillRect(x + 7, y + 3, sw - 14, 4);
    if (rnd() < 0.16) { g.strokeStyle = 'rgba(58,54,84,.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + sw * rnd(), y + 4); g.lineTo(x + sw * 0.5, y + sh * 0.5); g.lineTo(x + sw * rnd(), y + sh - 4); g.stroke(); }
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [X, Y, k] = [x * PX, y * PX, rnd()];
    if (k < 0.2) { slab(X, Y, PX, PX / 2); slab(X, Y + PX / 2, PX, PX / 2); }
    else if (k < 0.36) { slab(X, Y, PX / 2, PX); slab(X + PX / 2, Y, PX / 2, PX); }
    else slab(X, Y, PX, PX);
    if (k > 0.95 && grid) {                    // a rune, faintly alight
      g.strokeStyle = 'rgba(150,226,255,.6)'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.arc(X + 48, Y + 48, 27, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(X + 48, Y + 28); g.lineTo(X + 48, Y + 68); g.moveTo(X + 34, Y + 40); g.lineTo(X + 48, Y + 52); g.lineTo(X + 62, Y + 40); g.stroke();
    }
    if (grid) { g.strokeStyle = 'rgba(60,56,88,.55)'; g.lineWidth = 3; g.strokeRect(X, Y, PX, PX); }
  }
  return age(c, rnd, {
    blots: [[0.2, ['104 100 140', 0.24], 110], [0.22, ['178 174 208', 0.2], 90]],
    strokes: [[4, ['rgb(80 76 110 / .35)', 'rgb(206 202 230 / .3)'], 9]], stones: [0.3, ['#7d7898', '#a29dbd']],
  });
}

// Riveted plates: warm steel, with a brass one here and there.
function paintPlates(w, h, rnd, grid) {
  const c = document.createElement('canvas');
  c.grates = [];
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [X, Y] = [x * PX, y * PX];
    const v = rnd() * 10 - 5 + (grid && (x + y) % 2 ? -8 : 0);
    const kind = rnd();
    const base = kind < 0.055 ? [200, 164, 104] : [165, 165, 172];
    g.fillStyle = '#6f6670'; g.fillRect(X, Y, PX, PX);
    g.fillStyle = `rgb(${base[0] + v} ${base[1] + v} ${base[2] + v})`; g.fillRect(X + 2, Y + 2, PX - 4, PX - 4);
    g.fillStyle = 'rgba(255,248,230,.2)'; g.fillRect(X + 2, Y + 2, PX - 4, 4);
    if (kind > 0.86) {                         // a grating, which steam comes up through
      c.grates.push({ x, y });
      g.fillStyle = 'rgba(74,66,78,.75)';
      for (let i = 0; i < 5; i++) g.fillRect(X + 20, Y + 22 + i * 12, 56, 6);
    } else if (kind > 0.55) {                  // tread
      g.fillStyle = 'rgba(255,248,236,.17)';
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.save(); g.translate(X + 24 + i * 16, Y + 24 + j * 16); g.rotate((i + j) % 2 ? 0.8 : -0.8); g.fillRect(-6, -1.5, 12, 3); g.restore(); }
    }
    for (const [a, b] of [[11, 11], [85, 11], [11, 85], [85, 85]]) {
      g.fillStyle = 'rgba(66,58,70,.6)'; g.beginPath(); g.arc(X + a + 1, Y + b + 1.5, 4, 0, 7); g.fill();
      g.fillStyle = '#e4bd6e'; g.beginPath(); g.arc(X + a, Y + b, 3.4, 0, 7); g.fill();
    }
  }
  return age(c, rnd, { blots: [[0.16, ['240 214 160', 0.14], 110]], strokes: [[3, ['rgb(96 88 98 / .28)', 'rgb(250 244 232 / .28)'], 14]] });
}

// What gets drawn on a battle mat, as strokes in a box about 2 across, up being up.
const loop = (x, y, rx, ry, from = 0, turns = 1.08) => Array.from({ length: 15 }, (_, i) => { const a = from + (i / 14) * turns * Math.PI * 2; return [x + Math.cos(a) * rx * (1 + i * 0.006), y + Math.sin(a) * ry * (1 - i * 0.006)]; });
const DOODLES = [
  () => [[[0.35, -0.72], [0.95, -0.7], [0.98, 0.62], [-0.96, 0.66], [-0.93, -0.74], [-0.2, -0.7]], [[-0.2, -0.88], [-0.18, -0.52]], [[0.35, -0.9], [0.37, -0.54]], [[0.1, 0.1], [0.42, 0.42]], [[0.42, 0.08], [0.12, 0.44]]],      // a room, with a door and something in it
  () => [[[-0.6, -0.55], [0.55, 0.6]], [[0.58, -0.6], [-0.05, 0.05], [-0.62, 0.52]], loop(0, 0, 0.95, 0.85, 2)],                                                             // X marks the spot
  () => [[[-1.1, 0.5], [-0.75, 0.1], [-0.4, 0.05]], [[-0.15, 0.15], [0.1, 0.25], [0.3, 0.1]], [[0.45, -0.15], [0.65, -0.45], [0.95, -0.6]], [[0.62, -0.72], [1.02, -0.64], [0.9, -0.22]]],      // this way
  () => [loop(0, -0.2, 0.62, 0.55, 1.2, 0.86), [[-0.36, 0.25], [-0.32, 0.62], [0.34, 0.6], [0.36, 0.22]], loop(-0.24, -0.15, 0.13, 0.15), loop(0.25, -0.17, 0.14, 0.13), [[-0.1, 0.38], [-0.11, 0.6]], [[0.12, 0.38], [0.11, 0.6]]],   // a skull
  () => [loop(0, 0, 0.5, 0.48, 0.5), [[-0.45, -0.2], [-1.05, -0.5], [-0.5, 0.12]], [[0.45, -0.2], [1.08, -0.42], [0.5, 0.14]], loop(-0.18, -0.1, 0.06, 0.07), loop(0.2, -0.08, 0.06, 0.07), [[-0.28, 0.16], [-0.12, 0.28], [0.1, 0.29], [0.3, 0.12]]],     // somebody's goblin
  () => [[[-1.1, -0.3], [-0.7, -0.55], [-0.3, -0.3], [0.1, -0.1], [0.5, -0.35], [1.1, -0.2]], [[-1.05, 0.2], [-0.65, -0.05], [-0.3, 0.18], [0.15, 0.4], [0.55, 0.12], [1.05, 0.3]]],     // a river
  () => [-0.6, 0.05, 0.62].flatMap((x, i) => [[[x - 0.28, 0.35 - i * 0.12], [x + 0.02, -0.45 - i * 0.1], [x + 0.3, 0.32 - i * 0.1], [x - 0.24, 0.36 - i * 0.12]], [[x, 0.35 - i * 0.1], [x + 0.02, 0.6 - i * 0.1]]]),        // trees
  () => [[[-0.55, 0.6], [-0.5, -0.1], [0.5, -0.12], [0.55, 0.58], [-0.6, 0.62]], [[-0.75, 0], [0.02, -0.72], [0.78, 0.02]], [[-0.12, 0.58], [-0.1, 0.2], [0.14, 0.2], [0.15, 0.6]]],      // a hut
  () => [Array.from({ length: 34 }, (_, i) => { const a = i * 0.52; const r = 0.08 + i * 0.024; return [Math.cos(a) * r, Math.sin(a) * r * 0.92]; })],                       // a whirlpool
  () => [[[-0.35, -0.3], [-0.15, -0.68], [0.28, -0.62], [0.32, -0.25], [0.02, 0], [0, 0.25]], loop(0.01, 0.55, 0.04, 0.04)],                                                 // ?
  () => [[-0.5, -0.45, -0.52, 0.45], [-0.25, -0.5, -0.22, 0.42], [0.02, -0.44, 0, 0.5], [0.28, -0.5, 0.25, 0.44], [-0.75, 0.25, 0.55, -0.3]].map(([a, b, x, y]) => [[a, b], [x, y]]),     // five beaten
  () => [Array.from({ length: 13 }, (_, i) => [-0.9 + i * 0.15, i % 2 ? -0.42 + (i % 3) * 0.07 : 0.38 - (i % 4) * 0.05])],                                                   // scribbled out
];

// A battle mat: old canvas that has been folded, spilt on and wiped, with squares ruled on it
// and a map drawn on that in marker, by somebody in a hurry.
function paintMat(w, h, rnd, grid) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  const off = (n) => (rnd() - 0.5) * 2 * n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = off(5) + ((x + y) % 2 ? -7 : 0);
    g.fillStyle = `rgb(${236 + v} ${220 + v} ${182 + v})`;
    g.fillRect(x * PX, y * PX, PX, PX);
  }
  age(c, rnd, { blots: [[0.3, ['190 150 92', 0.2], 120], [0.28, ['255 246 220', 0.3], 100], [0.12, ['150 112 74', 0.16], 60]] });
  // The weave.
  for (let i = 0; i < w * h * 150; i++) {
    const [x, y, l] = [rnd() * c.width, rnd() * c.height, 5 + rnd() * 20];
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,250,230,.2)' : 'rgba(120,84,50,.13)';
    if (rnd() > 0.5) g.fillRect(x, y, l, 1.3); else g.fillRect(x, y, 1.3, l);
  }

  // A line as a hand draws it: through the points, wavering, pressing harder here and there.
  const hand = (k, points, wide, waver) => {
    const path = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [p, a, b, q] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7));
      for (let j = 0; j < n; j++) {
        const t = j / n;
        // Corners are only a little rounded.
        path.push([0, 1].map((d) => { const [m0, m1] = [(b[d] - p[d]) * 0.22, (q[d] - a[d]) * 0.22]; return a[d] * (1 + 2 * t ** 3 - 3 * t * t) + b[d] * (3 * t * t - 2 * t ** 3) + m0 * (t ** 3 - 2 * t * t + t) + m1 * (t ** 3 - t * t); }));
      }
    }
    path.push(points.at(-1));
    const [s1, s2, s3] = [rnd() * 9, rnd() * 9, rnd() * 9];
    const at = (i) => [path[i][0] + (Math.sin(i * 0.31 + s1) + Math.sin(i * 0.83 + s2) * 0.5) * waver, path[i][1] + (Math.cos(i * 0.27 + s2) + Math.sin(i * 0.71 + s3) * 0.5) * waver];
    k.lineCap = k.lineJoin = 'round';
    for (let i = 1; i < path.length; i++) {
      k.lineWidth = wide * (0.85 + Math.sin(i * 0.19 + s3) * 0.24 + (i > path.length - 4 ? -0.2 : 0));
      k.beginPath(); k.moveTo(...at(i - 1)); k.lineTo(...at(i)); k.stroke();
    }
  };
  // Ink goes on a sheet of its own first, so that it doesn't darken where it crosses itself.
  const ink = (alpha, dry, draw) => {
    const sheet = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
    const k = sheet.getContext('2d');
    const gaps = draw(k) || [];
    k.globalCompositeOperation = 'destination-out';
    for (const [x, y, r] of gaps) for (let i = 0; i < dry * r * r / 900; i++) { k.fillStyle = `rgb(0 0 0 / ${0.3 + rnd() * 0.6})`; k.fillRect(x + off(r), y + off(r), 2 + rnd() * 9, 1 + rnd() * 1.6); }
    g.globalAlpha = alpha; g.globalCompositeOperation = 'multiply';
    g.drawImage(sheet, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };

  // The squares, worn away in places.
  ink(0.55, 40, (k) => {
    k.strokeStyle = 'rgb(140 96 70)';
    const rule = (a, b) => hand(k, [a, [(a[0] + b[0]) / 2 + off(1.5), (a[1] + b[1]) / 2 + off(1.5)], b], 2.6, 0.7);
    for (let x = 0; x <= w; x++) rule([x * PX, 0], [x * PX, c.height]);
    for (let y = 0; y <= h; y++) rule([0, y * PX], [c.width, y * PX]);
    return Array.from({ length: Math.ceil(w * h / 3) }, () => [rnd() * c.width, rnd() * c.height, 30 + rnd() * 60]);
  });
  // Where it has been folded.
  for (const [n, long, up] of [[w, c.height, true], [h, c.width, false]]) for (let q = 1; q < 3; q++) {
    const at = Math.round(n * q / 3) * PX + PX * 0.5 + off(20);
    for (const [d, color] of [[-2, 'rgba(120,84,50,.2)'], [0, 'rgba(255,250,232,.6)'], [3, 'rgba(120,84,50,.13)']]) {
      g.strokeStyle = color;
      hand(g, up ? [[at + d, 0], [at + d + 5, long / 2], [at + d, long]] : [[0, at + d], [long / 2, at + d - 5], [long, at + d]], 2.4, 1.2);
    }
  }
  // Rings left by somebody's drink.
  for (let n = 0; n < Math.round(w * h / 60); n++) {
    const [x, y, r] = [rnd() * c.width, rnd() * c.height, 50 + rnd() * 26];
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `rgba(134,84,40,${0.1 + rnd() * 0.12})`; g.lineWidth = 2 + rnd() * 5;
      const from = rnd() * 7;
      g.beginPath(); g.ellipse(x + off(2), y + off(2), r + off(2), r + off(2), 0, from, from + 3.5 + rnd() * 2.6); g.stroke();
    }
  }
  if (!grid) return c;

  const pens = ['rgb(46 98 186)', 'rgb(36 128 66)', 'rgb(194 48 48)', 'rgb(60 50 66)'];
  const spots = [];
  const doodle = (k, what) => {
    let [x, y] = [0, 0];
    for (let i = 0; i < 30; i++) { [x, y] = [(1 + rnd() * (w - 2)) * PX, (1 + rnd() * (h - 2)) * PX]; if (spots.every(([a, b]) => Math.hypot(a - x, b - y) > PX * 2.3)) break; if (i === 29) return []; }
    spots.push([x, y]);
    const size = PX * (0.62 + rnd() * 0.4);
    const turn = -Math.PI / 4 + off(0.5);               // up the screen, more or less
    const [cos, sin, squash] = [Math.cos(turn), Math.sin(turn), 0.85 + rnd() * 0.3];
    k.strokeStyle = pens[Math.floor(rnd() * pens.length)];
    const wide = 5 + rnd() * 2.5;
    for (const stroke of what()) hand(k, stroke.map(([a, b]) => { const [u, v] = [(a * squash + off(0.05)) * size, (b + off(0.05)) * size]; return [x + u * cos - v * sin, y + u * sin + v * cos]; }), wide, 1.5);
    return [[x, y, size * 1.1]];
  };
  let left = [];
  const next = () => { if (!left.length) left = [...DOODLES]; return left.splice(Math.floor(rnd() * left.length), 1)[0]; };
  // What never quite wiped off from last time, and then tonight's.
  ink(0.15, 130, (k) => Array.from({ length: Math.round(w * h / 45) }, () => doodle(k, next())).flat());
  spots.length = 0;
  ink(0.62, 60, (k) => Array.from({ length: Math.round(w * h / 19) }, () => doodle(k, next())).flat());
  return c;
}
// The table under it: boards three tiles wide, waxed.
function paintTable(w, h, rnd) {
  const c = document.createElement('canvas');
  c.width = w * PX;
  c.height = h * PX;
  const g = c.getContext('2d');
  const deep = PX * 3;
  for (let row = 0; row < h / 3; row++) {
    const v = rnd() * 16 - 8;
    g.fillStyle = `rgb(${176 + v} ${116 + v} ${72 + v})`; g.fillRect(0, row * deep, c.width, deep);
    for (let i = 0; i < 26; i++) {
      const y = row * deep + 10 + rnd() * (deep - 20);
      const sway = rnd() * 7;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(128,74,42,.28)' : 'rgba(226,170,116,.3)'; g.lineWidth = 2 + rnd() * 4;
      g.beginPath();
      for (let x = 0; x <= c.width; x += 24) g.lineTo(x, y + Math.sin((x / c.width) * Math.PI * 4 + sway) * 7);
      g.stroke();
    }
    g.fillStyle = 'rgba(96,52,30,.8)'; g.fillRect(0, row * deep, c.width, 5);
    g.fillStyle = 'rgba(255,220,170,.3)'; g.fillRect(0, row * deep + 5, c.width, 4);
  }
  return c;
}

const GRASS = {
  base: [112, 163, 72], mottle: ['rgba(132,176,84,.16)', 'rgba(82,132,56,.14)'], line: 'rgba(160,190,118,.55)',
  blades: ['#456632', '#5b8840'], bladeChance: 0.7, specks: 0.22, speck: '#e2d5ab',
  worn: {
    blots: [[0.26, ['84 140 56', 0.3], 130], [0.26, ['150 196 88', 0.32], 120]],
    strokes: [[34, ['rgb(70 112 46 / .55)', 'rgb(88 134 56 / .5)', 'rgb(148 186 92 / .5)', 'rgb(176 208 108 / .45)'], 13, true]], stones: [0.3, ['#f1ead0', '#f0c95a', '#d9b0cf', '#b9b7ac']],
  },
};
const SNOW = {
  base: [212, 223, 236], mottle: ['rgba(255,255,255,.4)', 'rgba(168,190,216,.2)'], line: 'rgba(150,174,204,.55)',
  blades: ['#8fa3a8', '#a9bcc0'], bladeChance: 0.16, specks: 0.3, speck: '#ffffff',
  worn: {
    blots: [[0.26, ['182 204 232', 0.34], 120], [0.32, ['250 252 255', 0.55], 100]],
    strokes: [[7, ['rgb(255 255 255 / .6)', 'rgb(150 174 206 / .4)'], 26], [0.6, ['rgb(140 158 160 / .5)'], 11, true]], stones: [0.08, ['#a4acb8', '#b8c0cc']],
  },
};
const GRAVE = {
  base: [96, 108, 78], mottle: ['rgba(120,122,86,.2)', 'rgba(62,66,58,.22)'], line: 'rgba(140,146,116,.45)',
  blades: ['#3d4a35', '#55603f'], bladeChance: 0.6, specks: 0.16, speck: '#cfc8b0',
  worn: {
    blots: [[0.24, ['72 86 66', 0.3], 130], [0.2, ['124 136 100', 0.28], 110]],
    strokes: [[26, ['rgb(58 70 48 / .6)', 'rgb(124 130 92 / .45)', 'rgb(138 146 104 / .4)'], 13, true]], stones: [0.3, ['#8a8a88', '#6d6e70', '#a39f92']],
  },
};

const JUNGLE = {
  base: [74, 122, 58], mottle: ['rgba(112,150,66,.2)', 'rgba(38,80,46,.24)'], line: 'rgba(0,0,0,0)',
  blades: ['#2f5c30', '#4b8a3a'], bladeChance: 0.85, specks: 0.2, speck: '#c98a4a',
  worn: {
    blots: [[0.26, ['52 98 50', 0.32], 130], [0.24, ['112 162 70', 0.3], 110]],
    strokes: [[34, ['rgb(40 84 42 / .6)', 'rgb(104 152 66 / .5)', 'rgb(58 108 48 / .55)'], 16, true], [0.5, ['rgb(196 140 70 / .7)'], 7]], stones: [0.2, ['#e8c46a', '#a5a688']],
  },
};

// wild: how to paint the land outside, where that differs. tufts: how thickly grass grows. pen: colour of the markers drawn on the ground.
export const LOOKS = {
  meadow: {
    paint: (...a) => paintEarth(...a, GRASS), sky: 0x5b8a3c, outer: 0xd2d8c4, tufts: 0.55, pen: 0xffe9a8, dirt: [0x6b4a35, 0x5b8840],
    blade: [0.25, 0.36, 0.27], sun: [0xffedcf, 2.1], air: [0xfff4e0, 0x8a8fb0, 1.75], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x7c6038,
  },
  winter: {
    paint: (...a) => paintEarth(...a, SNOW), sky: 0xc9d6e4, outer: 0xdfe6ef, tufts: 0.1, pen: 0x2c4a78, dirt: [0xffffff, 0xb9cbe0],
    blade: [0.4, 0.1, 0.55], sun: [0xfff3e2, 1.9], air: [0xf2f7ff, 0x93a5cc, 1.8], water: [0x23668f, 0x5ba6c8, 0x184a6c], bank: 0xf4f8fd,
  },
  graveyard: {
    paint: (...a) => paintEarth(...a, GRAVE), sky: 0x3f4a3c, outer: 0xa9b0b4, tufts: 0.4, pen: 0xf4e7b0, dirt: [0x4e4238, 0x5b6048],
    blade: [0.22, 0.2, 0.2], sun: [0xc4d2ff, 1.5], air: [0xc9d3f0, 0x5d5f80, 1.6], water: [0x3c5a4a, 0x6d8f68, 0x2b4238], bank: 0x4a4034,
  },
  jungle: {
    paint: paintFlags, wild: (...a) => paintEarth(...a, JUNGLE), sky: 0x2f5a34, outer: 0xc6d2b4, tufts: 0.3, pen: 0xfff0a8, dirt: [0x8b8f74, 0x5f8a3a],
    blade: [0.27, 0.45, 0.24], sun: [0xffe6b0, 2.1], air: [0xeaf6d8, 0x5f7a68, 1.7], water: [0x2b8a7c, 0x7accae, 0x1d675f], bank: 0x7f8468,
  },
  tavern: {
    paint: paintPlanks, wild: (...a) => paintEarth(...a, GRASS), sky: 0x3f5f38, outer: 0x9aa39c, tufts: 0, pen: 0xfff3c4, dirt: [0x8a5c38, 0xc79a66],
    blade: [0.25, 0.3, 0.3], sun: [0xffe0ae, 1.9], air: [0xffe9c8, 0x8a6a68, 1.75], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x7c6038,
  },
  ship: {
    paint: (...a) => paintPlanks(...a, [208, 178, 134]), sky: 0x3f9dbb, outer: 0xffffff, tufts: 0, pen: 0x23406e, dirt: [0x8a5c38, 0xd0b286],
    blade: [0.25, 0.3, 0.3], sun: [0xfff0d0, 2.1], air: [0xeaf6ff, 0x7f8fb8, 1.75], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x7c6038,
  },
  dungeon: {
    paint: paintDungeon, sky: 0x3a3552, outer: 0xb4b0d0, tufts: 0, pen: 0xfff0a8, dirt: [0x6f6a88, 0x958fb0],
    blade: [0.25, 0.3, 0.3], sun: [0xffdcae, 1.75], air: [0xd9d2ff, 0x6a5f92, 1.75], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x77728a,
  },
  factory: {
    paint: paintPlates, sky: 0x6f6d76, outer: 0xc3c4c9, tufts: 0, pen: 0x2c3f78, dirt: [0x8c93a6, 0xe0a63e],
    blade: [0.25, 0.3, 0.3], sun: [0xffeccf, 2.05], air: [0xfcf4ea, 0x8e868f, 1.7], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x77728a,
  },
  tabletop: {
    paint: paintMat, wild: paintTable, sky: 0x8a5a38, outer: 0xffffff, tufts: 0, pen: 0x2c3f78, dirt: [0xe8d8b0, 0xb98a5c],
    blade: [0.25, 0.3, 0.3], sun: [0xfff1d8, 1.95], air: [0xfff6e6, 0xa0887c, 1.75], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x77728a,
  },
  castle: {
    paint: paintBrick, sky: 0x7f9c86, outer: 0xb9cbc4, tufts: 0, pen: 0x2c3f78, dirt: [0x8f8aa2, 0xb3afc4],
    blade: [0.25, 0.3, 0.3], sun: [0xffedcf, 2.1], air: [0xfff4e0, 0x8a8fb0, 1.7], water: [0x2f7fa8, 0x74bfd6, 0x225f86], bank: 0x77728a,
  },
};

export function groundTexture(look, w, h, rnd, grid) {
  const map = new THREE.CanvasTexture(look.paint(w, h, rnd, grid));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

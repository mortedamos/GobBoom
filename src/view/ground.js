// Paints the ground for each terrain, and says how each one is lit and dressed.
import * as THREE from 'three';

const PX = 96;

// Grass, snow and graveyard earth: flat colour, soft mottling, pale tile edges
// and small tufts, after the Kingdom Marches plains.
function paintEarth(w, h, rnd, grid, { base, mottle, line, blades, bladeChance, specks, speck }) {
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
  return c;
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
  return c;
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
  return c;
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
  return c;
}

const GRASS = {
  base: [112, 163, 72], mottle: ['rgba(132,176,84,.16)', 'rgba(82,132,56,.14)'], line: 'rgba(160,190,118,.55)',
  blades: ['#456632', '#5b8840'], bladeChance: 0.7, specks: 0.22, speck: '#e2d5ab',
};
const SNOW = {
  base: [212, 223, 236], mottle: ['rgba(255,255,255,.4)', 'rgba(168,190,216,.2)'], line: 'rgba(150,174,204,.55)',
  blades: ['#8fa3a8', '#a9bcc0'], bladeChance: 0.16, specks: 0.3, speck: '#ffffff',
};
const GRAVE = {
  base: [96, 108, 78], mottle: ['rgba(120,122,86,.2)', 'rgba(62,66,58,.22)'], line: 'rgba(140,146,116,.45)',
  blades: ['#3d4a35', '#55603f'], bladeChance: 0.6, specks: 0.16, speck: '#cfc8b0',
};

const JUNGLE = {
  base: [74, 122, 58], mottle: ['rgba(112,150,66,.2)', 'rgba(38,80,46,.24)'], line: 'rgba(0,0,0,0)',
  blades: ['#2f5c30', '#4b8a3a'], bladeChance: 0.85, specks: 0.2, speck: '#c98a4a',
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

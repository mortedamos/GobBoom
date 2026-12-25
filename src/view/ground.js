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

// tufts: how thickly grass grows. pen: colour of the markers drawn on the ground.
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

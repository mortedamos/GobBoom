// The end of an enemy, or of you: a cartoon cloud bursts over the picture with a
// skull in the middle, and when it blows away there is nobody there.
import * as THREE from 'three';

export const HIDDEN = 0.26;            // seconds until the cloud covers everything
const FULL = 0.24;
const HOLD = 0.85;
export const LIFE = 1.45;
const POOL = 14;
// x, y, radius of each billow, for a cloud about one unit across.
const BILLOWS = [
  [0, 0, 0.42], [-0.4, 0.05, 0.27], [0.41, 0.03, 0.28], [-0.24, 0.32, 0.27], [0.22, 0.35, 0.29],
  [-0.27, -0.29, 0.25], [0.26, -0.3, 0.26], [0.01, 0.46, 0.2], [0, -0.42, 0.21],
];
const LAYERS = 2;                      // shaded smoke, drawn curls
const CURLS = 0.6;                     // how strongly the curls show

export function skullTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const shape = (fill, line, path) => {
    g.beginPath(); path();
    if (line) { g.lineWidth = line; g.strokeStyle = '#1a1418'; g.lineJoin = 'round'; g.stroke(); }
    g.fillStyle = fill; g.fill();
  };
  const dome = () => g.ellipse(128, 104, 82, 76, 0, 0, 7);
  const jaw = () => g.roundRect(80, 140, 96, 82, 20);
  shape('#1a1418', 26, dome);
  shape('#1a1418', 26, jaw);
  shape('#d9cfb8', 0, dome);
  shape('#d9cfb8', 0, jaw);
  shape('#fff8e6', 0, () => g.ellipse(121, 97, 72, 66, 0, 0, 7));
  shape('#fff8e6', 0, () => g.roundRect(86, 142, 80, 70, 16));
  shape('#1a1418', 0, () => g.ellipse(94, 116, 25, 29, 0.2, 0, 7));
  shape('#1a1418', 0, () => g.ellipse(162, 116, 25, 29, -0.2, 0, 7));
  shape('#1a1418', 0, () => { g.moveTo(128, 138); g.lineTo(141, 164); g.lineTo(115, 164); g.closePath(); });
  g.strokeStyle = '#1a1418'; g.lineWidth = 7; g.lineCap = 'round';
  for (const x of [106, 128, 150]) { g.beginPath(); g.moveTo(x, 186); g.lineTo(x, 215); g.stroke(); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

const canvas = (draw) => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  draw(g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};
// One ball of smoke, lit from the upper left in flat steps with ragged edges, and mottled.
export const smokeBall = (seed) => canvas((g) => {
  const ragged = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * 6.283;
      const q = r * (1 + 0.05 * Math.sin(a * 5 + seed) + 0.035 * Math.sin(a * 9 + seed * 2.3));
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.fill();
  };
  g.beginPath(); g.arc(0, 0, 63, 0, 7); g.clip();
  g.fillStyle = '#8d87a0'; g.fillRect(-64, -64, 128, 128);
  ragged(-6, -7, 57, '#b5afc4');
  ragged(-12, -14, 47, '#d6d1df');
  ragged(-19, -21, 32, '#efecf4');
  ragged(-25, -28, 13, '#ffffff');
  for (let i = 0; i < 46; i++) {
    const a = (i * 2.4 + seed) % 6.283;
    const d = 60 * Math.sqrt(((i * 0.618 + seed * 0.13) % 1));
    g.globalAlpha = 0.16;
    g.fillStyle = i % 3 ? '#6f6884' : '#ffffff';
    g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 3 + (i % 5) * 1.6, 2 + (i % 4), a, 0, 7); g.fill();
  }
  // A soft edge in place of an outline.
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(0, 0, 50, 0, 0, 63);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(-64, -64, 128, 128);
});
// A cartoon curl or two, thick in the middle and tapering away.
const curls = (seed) => canvas((g) => {
  g.lineCap = 'round';
  g.strokeStyle = '#5d5670';
  const curl = (x, y, r, start, turns) => {
    let last = null;
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const a = start + k * turns * 6.283;
      const q = r * (1 - k * 0.78);
      const p = [x + Math.cos(a) * q, y + Math.sin(a) * q];
      if (last) { g.lineWidth = 1.2 + Math.sin(k * Math.PI) * 4.2; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); }
      last = p;
    }
  };
  curl(6, 4, 38, seed, 1.15);
  curl(-26, 24, 17, seed + 2.4, 0.85);
});
const pop = (k) => { const q = Math.min(1, Math.max(0, k)) - 1; return 1 + 2.7 * q ** 3 + 1.7 * q ** 2; };

export class SkullClouds {
  constructor(stage) {
    this.stage = stage;
    const disc = new THREE.CircleGeometry(1, 28);
    const paint = (o) => new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, ...o });
    const balls = [1, 2.7, 4.4].map(smokeBall);
    const lines = [0.4, 2.2, 4.5].map(curls);
    const bone = skullTexture();
    const face = new THREE.PlaneGeometry(1, 1);
    this.pool = Array.from({ length: POOL }, () => {
      const root = new THREE.Group();
      // Its own paints, because each cloud fades by itself.
      const smoke = balls.map((map) => paint({ map }));
      const drawn = lines.map((map) => paint({ map }));
      const skull = paint({ map: bone });
      // From the outside in, each ball's curls straight after it.
      const billows = Array.from({ length: LAYERS }, (_, l) => BILLOWS.map((b, i) => {
        const m = new THREE.Mesh(disc, [smoke, drawn][l][i % 3]);
        m.renderOrder = 9 + (BILLOWS.length - i) * 0.2 + l * 0.05;
        root.add(m);
        return m;
      }));
      const head = new THREE.Mesh(face, skull);
      head.renderOrder = 12;
      root.add(head);
      root.visible = false;
      stage.scene.add(root);
      return { root, billows, head, smoke, drawn, skull, t: 99, size: 1, seed: 0 };
    });
  }

  // size: how tall the picture being hidden is.
  burst(x, y, z, size) {
    const c = this.pool.reduce((a, b) => (b.t > a.t ? b : a));
    Object.assign(c, { t: 0, size: size * 0.95, seed: Math.random() * 6 });
    c.root.position.set(x, y, z);
  }

  clear() { for (const c of this.pool) c.t = 99; }

  update(dt) {
    for (const c of this.pool) {
      c.t += dt;
      c.root.visible = c.t < LIFE;
      if (!c.root.visible) continue;
      c.root.quaternion.copy(this.stage.camera.quaternion);
      c.root.scale.setScalar(c.size);
      // Hazy, then solid just as the picture is taken away, then thinning out to nothing.
      const haze = Math.min(1, 0.35 + 0.65 * (c.t / (HIDDEN - 0.04))) * (1 - THREE.MathUtils.smoothstep(c.t, HIDDEN + 0.2, LIFE));
      for (const m of c.smoke) m.opacity = haze;
      for (const m of c.drawn) m.opacity = haze * CURLS;
      c.skull.opacity = 1 - THREE.MathUtils.smoothstep(c.t, HOLD, LIFE);
      const away = Math.max(0, (c.t - HOLD) / (LIFE - HOLD));
      BILLOWS.forEach(([x, y, r], i) => {
        // Pops up, churns, then the billows drift apart and dwindle.
        const grow = Math.max(0, pop((c.t - (i % 3) * 0.02) / FULL));
        const churn = 1 + Math.sin(c.t * 9 + i * 2.3 + c.seed) * 0.06;
        const out = grow * (1 + away * 0.45);
        const radius = r * grow * churn * (1 - away * (0.45 + (i % 3) * 0.12));
        for (let l = 0; l < LAYERS; l++) {
          const m = c.billows[l][i];
          m.visible = radius > 0.02;
          m.position.set(x * out, y * out + away * 0.25, 0);
          m.scale.setScalar(Math.max(0.001, radius));
          if (l) m.rotation.z = c.seed + (i % 2 ? 1 : -1) * c.t * 1.3;
        }
      });
      const up = pop((c.t - 0.12) / 0.26);
      const gone = Math.max(0, (away - 0.35) / 0.65);
      c.head.visible = c.t > 0.12 && gone < 1;
      c.head.position.set(0, 0.02 + away * 0.3, 0);
      c.head.scale.setScalar(Math.max(0.001, 0.62 * up * (1 - gone * gone * 0.3)));
      c.head.rotation.z = Math.sin(c.t * 14) * 0.13 * (1 - away);
    }
  }
}

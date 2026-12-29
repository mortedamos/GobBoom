// Goblin Frenzy: tiny goblins, running about and up to no good. The rules for them are in
// sim/mayhem.js.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';
import { brighten } from './goblin.js';

const SIZE = 0.95;
const FOOT = 9 / 128;
const STAND = 0, SWING = 1, RUN = 2, CHEER = 3;       // frames on Gobb's sheet
const TINTS = [[1.25, 1.75, 1], [1.8, 1.45, 0.95], [1.2, 1.55, 1.8]];      // brighter than the picture, to stand out

export class MobView {
  constructor(stage, fx, image) {
    this.stage = stage;
    this.fx = fx;
    const map = new THREE.CanvasTexture(brighten(image));
    map.colorSpace = THREE.SRGBColorSpace;
    const h = SIZE / Math.cos(PITCH);
    this.frames = [0, 1, 2, 3].map((f) => {
      const g = new THREE.PlaneGeometry(SIZE, h).translate(0, h / 2 - FOOT * h, 0);
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + f) / 4);
      return g;
    });
    this.mats = TINTS.map((rgb) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(...rgb), transparent: true, alphaTest: 0.35 }));
    this.dark = new THREE.MeshBasicMaterial({ map, color: 0x5a4a5c, transparent: true, alphaTest: 0.35 });      // blown up
    this.shade = new THREE.MeshBasicMaterial({ color: 0xa8ff5a, transparent: true, opacity: 0.4, depthWrite: false });
    this.round = new THREE.RingGeometry(0.2, 0.27, 20).rotateX(-Math.PI / 2);
    this.views = new Map();
  }

  add(m, i) {
    const body = new THREE.Mesh(this.frames[0], this.mats[i % this.mats.length]);
    body.rotation.y = YAW;
    body.renderOrder = 2;
    const shadow = new THREE.Mesh(this.round, this.shade);
    shadow.position.y = 0.012;
    const root = new THREE.Group();
    root.add(body, shadow);
    root.position.set(this.stage.x(m.x), 0, this.stage.x(m.y));
    this.stage.scene.add(root);
    this.fx.poof(root.position.x, root.position.z, 0xa8e05a, 7);
    const v = { root, body, mat: body.material, flip: 1, act: 0, fly: 0, soot: 0 };
    this.views.set(m.id, v);
    return v;
  }
  swing(m) { const v = this.views.get(m.id); if (v) v.act = 0.4; }
  blow(m) { const v = this.views.get(m.id); if (v) { v.fly = 0.7; v.soot = 3; } }
  clear() { for (const v of this.views.values()) v.root.removeFromParent(); this.views.clear(); }

  sync(world, dt, time) {
    const seen = new Set();
    // They find their own way from one area to the next.
    const about = world.phase === 'leaving' || world.phase === 'entering' ? [] : world.mayhem.mob;
    about.forEach((m, i) => {
      seen.add(m.id);
      const v = this.views.get(m.id) || this.add(m, i);
      const at = world.mayhem.pos(m);
      const p = v.root.position;
      const dx = this.stage.x(at.x) - p.x;
      const dz = this.stage.x(at.y) - p.z;
      p.x += dx;
      p.z += dz;
      const right = dx * Math.cos(YAW) - dz * Math.sin(YAW);
      if (Math.abs(right) > 0.004) v.flip = Math.sign(right);
      const running = m.path.length > 0 && Math.hypot(dx, dz) > 0;
      v.act -= dt; v.fly -= dt; v.soot -= dt;
      const { body } = v;
      // With nothing else to do they jump up and down on the spot, never quite together.
      const beat = time * 7 + i * 2.1;
      const jig = Math.sin(time * 0.9 + i * 2) > 0;
      body.geometry = this.frames[v.act > 0 ? SWING : running ? RUN : jig ? CHEER : STAND];
      body.material = v.soot > 0 ? this.dark : v.mat;
      const k = Math.max(0, v.fly / 0.7);
      body.position.y = k > 0 ? Math.sin(k * Math.PI) * 1.5 : running ? Math.abs(Math.sin(time * 20 + i)) * 0.14 : Math.abs(Math.sin(beat)) * (jig ? 0.2 : 0.04);
      body.rotation.z = k > 0 ? k * Math.PI * 4 : v.act > 0 ? -v.flip * 0.35 : running ? Math.cos(time * 20 + i) * 0.14 : Math.sin(beat * 0.5) * 0.1;
      body.scale.x = v.flip;
    });
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.fx.poof(v.root.position.x, v.root.position.z, 0xa8e05a, 7);
      v.root.removeFromParent();
      this.views.delete(id);
    }
  }
}

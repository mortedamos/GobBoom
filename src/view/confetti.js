// The glitter packed into Laurel's bombs: thrown high by the blast, then fluttering down for
// a few seconds and lying about for a moment. Only for show.
import * as THREE from 'three';

const R = Math.random;
const PINKS = [0xff5fbd, 0xff8fd8, 0xffb8e6, 0xff3fa4];
const PURPLES = [0x9b5cff, 0xb87bff, 0xd3a6ff, 0x7a3ff0];
const RAINBOW = [0xff5a5a, 0xffa53c, 0xffe14d, 0x7dee7a, 0x5fd8ff, 0x6f8cff];
const WHITE = new THREE.Color(0xffffff);
const DRAG = 2.6;                          // how fast the throw is spent
const REST = [0.7, 2.2];                   // seconds on the ground

const pick = (list) => list[Math.floor(R() * list.length)];
const shade = () => { const n = R(); return pick(n < 0.45 ? PINKS : n < 0.8 ? PURPLES : RAINBOW); };

export class Confetti {
  constructor(stage) {
    this.stage = stage;
    this.most = stage.small ? 700 : 1700;
    // Little rectangles, seen turning over and over.
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.72), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), this.most);
    this.mesh.renderOrder = 5;                 // in front of the smoke
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.bits = Array.from({ length: this.most }, () => ({ on: false, color: new THREE.Color() }));
    this.next = 0;
    this.obj = new THREE.Object3D();
    this.tone = new THREE.Color();
    for (let i = 0; i < this.most; i++) this.mesh.setColorAt(i, WHITE);
    stage.scene.add(this.mesh);
  }

  clear() { for (const b of this.bits) b.on = false; this.mesh.visible = false; }

  // tiles: where it comes down. The bigger the blast, the more there was in the bomb.
  burst(x, z, tiles) {
    const n = Math.min(320, 110 + tiles.length * 8) * (this.stage.small ? 0.5 : 1);
    for (let i = 0; i < n; i++) {
      const t = pick(tiles);
      const b = this.bits[this.next];          // the oldest makes way
      this.next = (this.next + 1) % this.most;
      const tx = this.stage.x(t.x) + (R() - 0.5) * 1.3;
      const tz = this.stage.x(t.y) + (R() - 0.5) * 1.3;
      Object.assign(b, {
        on: true, t: -R() * 0.12, x, z, tx, tz,
        top: 2.2 + R() * 4.3, fall: 0.75 + R() * 0.75, size: 0.085 + R() * 0.075,
        sway: 0.08 + R() * 0.2, beat: 1.8 + R() * 2.2, seed: R() * 6.283,
        spin: (R() > 0.5 ? 1 : -1) * (1.5 + R() * 3), flip: 5 + R() * 7, down: 0, rest: REST[0] + R() * (REST[1] - REST[0]),
      });
      b.color.set(shade());
    }
    this.mesh.visible = true;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    const o = this.obj;
    const facing = this.stage.camera.quaternion;
    let any = false;
    this.bits.forEach((b, i) => {
      o.scale.setScalar(0);
      if (b.on && (b.t += dt) > 0) {
        // Out and up in a rush, then down as slowly as paper.
        const out = 1 - Math.exp(-b.t * DRAG);
        const y = 0.3 + b.top * (1 - Math.exp(-b.t * DRAG * 1.5)) - b.fall * Math.max(0, b.t - 0.35 + 0.35 * Math.exp(-b.t * 3));
        const drift = Math.min(1, b.t) * b.sway;
        if (!b.down && y <= 0.05) b.down = b.t;
        const at = b.down || b.t;                // stops where it lands
        const w = at * b.beat + b.seed;
        o.position.set(
          b.x + (b.tx - b.x) * out + Math.sin(w) * drift,
          Math.max(0.05, y), b.z + (b.tz - b.z) * out + Math.cos(w * 0.8) * drift,
        );
        const lying = b.down ? (b.t - b.down) / b.rest : 0;
        const turn = Math.cos(at * b.flip + b.seed);
        const size = b.size * (1 - Math.max(0, lying - 0.6) / 0.4);
        if (lying >= 1) b.on = false;
        if (b.down) o.rotation.set(-Math.PI / 2, 0, b.seed); else { o.quaternion.copy(facing); o.rotateZ(b.seed + b.t * b.spin); }
        o.scale.set(Math.max(0.0001, size), Math.max(0.0001, size * (b.down ? 1 : Math.max(0.12, Math.abs(turn)))), 1);
        // It catches the light each time it turns flat to us.
        const glint = b.down ? 0.5 + 0.5 * Math.sin(b.t * 7 + b.seed) : turn;
        this.mesh.setColorAt(i, this.tone.copy(b.color).lerp(WHITE, glint > 0.95 ? 0.6 : 0));
      }
      any ||= b.on;
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = any;
  }
}

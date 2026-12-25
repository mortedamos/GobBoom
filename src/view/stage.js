// The scene, the light, the meadow and the camera.
import * as THREE from 'three';
import { makeBush, makeObstacle, makePost, makeRock } from './models.js';

export const YAW = THREE.MathUtils.degToRad(35);
export const PITCH = THREE.MathUtils.degToRad(40);


export function random(seed) {
  let s = seed;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}

// The Kingdom Marches plains: flat olive green, pale tile edges, a few small
// dark tufts and cream petals.
function paintGrass(w, h, rnd, grid) {
  const px = 96;
  const c = document.createElement('canvas');
  c.width = w * px;
  c.height = h * px;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x * px;
      const Y = y * px;
      const v = rnd() * 5 - 2.5 + (grid && (x + y) % 2 ? -5 : 0);
      g.fillStyle = `rgb(${112 + v} ${163 + v} ${72 + v * 0.6})`;
      g.fillRect(X, Y, px, px);
      for (let i = 0; i < 7; i++) {            // soft brush mottling
        g.fillStyle = rnd() > 0.5 ? 'rgba(132,176,84,.16)' : 'rgba(82,132,56,.14)';
        g.beginPath();
        g.ellipse(X + 18 + rnd() * 60, Y + 14 + rnd() * 68, 7 + rnd() * 11, 3 + rnd() * 6, rnd() * 3, 0, 7);
        g.fill();
      }
      if (grid) {
        g.strokeStyle = 'rgba(160,190,118,.55)';
        g.lineWidth = 2;
        g.strokeRect(X + 1, Y + 1, px - 2, px - 2);
      }
      const n = rnd() < 0.7 ? 1 + Math.floor(rnd() * 2) : 0;
      for (let i = 0; i < n; i++) {
        const bx = X + 18 + rnd() * 56;
        const by = Y + 24 + rnd() * 56;
        g.fillStyle = rnd() > 0.45 ? '#456632' : '#5b8840';
        for (const [dx, h] of [[-7, 6], [-3, 11], [1, 13], [5, 9]]) {
          g.beginPath(); g.moveTo(bx + dx, by); g.lineTo(bx + dx * 1.5 + 1, by - h); g.lineTo(bx + dx + 5, by); g.fill();
        }
      }
      if (rnd() < 0.22) {
        g.fillStyle = '#e2d5ab';
        for (let i = 0; i < 3; i++) g.fillRect(X + 14 + rnd() * 66, Y + 14 + rnd() * 66, 4, 4);
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const MAX_SHAKE = 1.5;

export class Stage {
  constructor(canvas, world) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5b8a3c);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
    this.focus = new THREE.Vector3();
    this.zoom = 1;
    this.trauma = 0;
    this.time = 0;
    this.calm = false;
    this.back = new THREE.Vector3(
      Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH),
    );

    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a8fb0, 1.75));
    const sun = new THREE.DirectionalLight(0xffedcf, 2.1);
    sun.position.set(-9, 16, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 45 });
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;

    const beyond = paintGrass(12, 12, random(23), false);
    beyond.wrapS = beyond.wrapT = THREE.RepeatWrapping;
    beyond.repeat.set(7, 7);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), new THREE.MeshLambertMaterial({ map: beyond, color: 0xd2d8c4 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.03;
    outer.receiveShadow = true;
    this.scene.add(outer);
    this.seed = 11;
    this.build(world);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // Lays out the ground, fence and scenery for a field of any size.
  build(world) {
    if (this.field) {
      this.scene.remove(this.field);
      this.ground.geometry.dispose();
      this.ground.material.map.dispose();
      this.ground.material.dispose();
      this.tufts.geometry.dispose();
      this.tufts.material.dispose();
      this.tufts.dispose();
    }
    // One offset serves both axes, so a field that isn't square sits off centre.
    this.half = (world.w - 1) / 2;
    this.mid = (world.h - world.w) / 2;
    // Half the height and width the field takes up as the camera sees it.
    this.fit = {
      wide: (world.w * Math.cos(YAW) + world.h * Math.sin(YAW)) / 2 + 0.6,
      tall: (world.w * Math.sin(YAW) + world.h * Math.cos(YAW)) / 2 * Math.sin(PITCH),
    };
    this.sun.position.set(-9, 16, 7 + this.mid);
    this.sun.target.position.set(0, 0, this.mid);
    this.field = new THREE.Group();
    this.scene.add(this.field);
    this.buildGround(world, random(this.seed += 7));
    this.buildSurroundings(world, random(this.seed));
    this.focus.set(0, 0, this.mid);
  }

  x(tile) { return tile - this.half; }

  buildGround(world, rnd) {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(world.w, world.h),
      new THREE.MeshLambertMaterial({ map: paintGrass(world.w, world.h, rnd, true) }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = this.mid;
    this.ground = ground;
    ground.receiveShadow = true;
    this.field.add(ground);

    // Grass and flowers that blasts blow away and that slowly grow back.
    const blade = new THREE.ConeGeometry(0.035, 0.24, 4);
    blade.translate(0, 0.12, 0);
    const count = Math.round(world.w * world.h * 0.55) * 3;
    this.tufts = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial(), count);
    this.tufts.receiveShadow = true;
    this.tuftData = [];
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 3) {
      const x = rnd() * world.w - 0.5;
      const z = rnd() * world.h - 0.5;
      const flower = rnd() < 0.24;
      for (let j = 0; j < 3 && i + j < count; j++) {
        this.tuftData.push({
          x: x + (rnd() - 0.5) * 0.16, z: z + (rnd() - 0.5) * 0.16, tilt: (rnd() - 0.5) * 0.8,
          size: 0.7 + rnd() * 0.7, grow: 1, shown: -1,
        });
        if (flower && j === 0) color.set([0xe8dfc0, 0xd9a441, 0xb88a9a, 0x9c94b8][Math.floor(rnd() * 4)]);
        else color.setHSL(0.25 + rnd() * 0.05, 0.36, 0.27 + rnd() * 0.12);
        this.tufts.setColorAt(i + j, color);
      }
    }
    this.tufts.frustumCulled = false;
    this.field.add(this.tufts);
    this.tuftObj = new THREE.Object3D();
    this.updateTufts(0);
  }

  mow(tx, ty) {
    for (const t of this.tuftData) if (Math.round(t.x) === tx && Math.round(t.z) === ty) t.grow = -0.8;
  }

  updateTufts(dt) {
    let changed = false;
    this.tuftData.forEach((t, i) => {
      t.grow = Math.min(1, t.grow + dt * 0.1);
      const s = Math.max(0.0001, t.grow) * t.size;
      if (Math.abs(s - t.shown) < 0.01) return;
      t.shown = s;
      changed = true;
      const o = this.tuftObj;
      o.position.set(this.x(t.x), 0, this.x(t.z));
      o.rotation.set(0, i, t.tilt);
      o.scale.setScalar(s);
      o.updateMatrix();
      this.tufts.setMatrixAt(i, o.matrix);
    });
    if (changed) this.tufts.instanceMatrix.needsUpdate = true;
  }

  buildSurroundings(world, rnd) {
    const ex = world.w / 2 + 0.12;
    const ez = world.h / 2 + 0.12;
    const post = (x, z, turned) => {
      const p = makePost();
      p.position.set(x, 0, this.mid + z);
      if (turned) p.rotation.y = Math.PI / 2;
      this.field.add(p);
    };
    for (let i = 0; i < world.w; i++) for (const z of [-ez, ez]) post(i - world.w / 2, z);
    for (let i = 0; i < world.h; i++) for (const x of [-ex, ex]) post(x, i + 1 - world.h / 2, true);
    const spots = [];
    for (let tries = 0; tries < 900 && spots.length < 130; tries++) {
      const x = (rnd() - 0.5) * 34;
      const z = (rnd() - 0.5) * 34;
      if ((Math.abs(x) < ex + 0.9 && Math.abs(z) < ez + 0.9) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.25)) continue;
      spots.push([x, z]);
      // Only low things in front, so nothing hides the play area.
      const front = x > ex - 0.5 || z > ez - 0.5;
      const pick = rnd();
      const make = front ? (pick < 0.65 ? makeBush : makeRock)
        : pick < 0.72 ? makeObstacle.tree[Math.floor(rnd() * 3)] : pick < 0.88 ? makeBush : makeRock;
      const m = make();
      m.position.set(x, -0.03, this.mid + z);
      m.rotation.y = rnd() * 6;
      m.scale.setScalar(front ? 0.9 + rnd() * 0.5 : 1.1 + rnd() * 0.7);
      this.field.add(m);
    }
  }

  resize() {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.aspect = w / Math.max(1, h);
  }

  // The shake grows with the square of what builds up here, so big blasts and
  // long chains hit far harder than small ones.
  shake(amount) { this.trauma = Math.min(MAX_SHAKE, this.trauma + amount * (this.calm ? 0.2 : 1)); }

  // goblin is a world position; chain is the longest one running now.
  // look: where the pointer is, -1..1 each way, or null.
  updateCamera(dt, goblin, look, chain, snap = false) {
    this.time += dt;
    // The whole field stays roughly in view, leaning toward the goblin and
    // toward the pointer. Using the pointer's place on the screen, not the tile
    // under it, keeps the camera from chasing itself.
    const [lx, ly] = look || [0, 0];
    const right = lx * 1.3;
    const down = -ly * 1.1;
    const wantX = goblin.x * 0.2 + Math.cos(YAW) * right + Math.sin(YAW) * down;
    const wantZ = this.mid + (goblin.z - this.mid) * 0.2 - Math.sin(YAW) * right + Math.cos(YAW) * down;
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    this.focus.x += (wantX - this.focus.x) * k;
    this.focus.z += (wantZ - this.focus.z) * k;
    const wantZoom = 1 + Math.min(0.28, Math.max(0, chain - 3) * 0.035);
    this.zoom += (wantZoom - this.zoom) * (1 - Math.exp(-dt * (wantZoom > this.zoom ? 5 : 1.6)));

    this.trauma = Math.max(0, this.trauma - dt * 1.35);
    const s = this.trauma ** 2 * 0.55;
    const t = this.time * 38;
    const sx = Math.sin(t) * s + Math.sin(t * 1.7 + 1) * s * 0.5;
    const sy = Math.cos(t * 1.3) * s + Math.sin(t * 2.1) * s * 0.5;
    const c = this.camera;
    const h = Math.max(this.fit.tall * 1.36, this.fit.wide / this.aspect) * this.zoom;
    Object.assign(c, { top: h, bottom: -h, left: -h * this.aspect, right: h * this.aspect });
    c.position.copy(this.focus).addScaledVector(this.back, 45);
    c.lookAt(this.focus);
    c.translateX(sx);
    c.translateY(sy - h * 0.12);   // keep the field clear of the hotbar
    c.rotateZ(s * 0.05 * Math.sin(t * 0.9));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  // Tile under a point given in -1..1 screen coordinates.
  pick(nx, ny) {
    const o = new THREE.Vector3(nx, ny, -1).unproject(this.camera);
    const d = new THREE.Vector3(0, 0, -1).transformDirection(this.camera.matrixWorld);
    const at = o.addScaledVector(d, -o.y / d.y);
    return { x: Math.round(at.x + this.half), y: Math.round(at.z + this.half) };
  }

  // World position to CSS pixels.
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  }
}

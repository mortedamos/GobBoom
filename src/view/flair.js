// What each goblin carries about with it. Most is only for show, but the Bishop's halo,
// Spooncroft's raincloud and Pilcrow's red lights also say what they can do now.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';
import { smokeBall } from './skull.js';

const R = Math.random;
const GLITTER = 38;
const GLITTER_COLORS = [0xff6fc4, 0xffa8dc, 0xb87bff, 0xd9b0ff, 0xffffff, 0xffe066, 0x74e4ff, 0x8df5a5];
const SURGE = { first: 3, rest: [9, 18], length: [3.5, 6] };     // seconds

const GLINT = [7, 15];                 // seconds between gleams of Pilcrow's teeth
const NOTES = 9;
const LIGHTS = 12;
const RIGHT = [Math.cos(YAW), -Math.sin(YAW)];
const FRONT = [Math.sin(YAW), Math.cos(YAW)];
// Of the little raincloud: x, y, radius.
const PUFFS = [[-0.2, -0.02, 0.14], [0.2, -0.02, 0.14], [0.09, 0.08, 0.15], [-0.08, 0.07, 0.17], [0, -0.03, 0.17]];

const between = ([a, b]) => a + R() * (b - a);

// A four-pointed twinkle.
function twinkle() {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 0.28 : 1;
    s[i ? 'lineTo' : 'moveTo'](Math.cos((i / 8) * 6.283) * r, Math.sin((i / 8) * 6.283) * r);
  }
  return new THREE.ShapeGeometry(s);
}

function painted(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
// One note, or two joined by a beam, with a dark outline.
const noteTexture = (pair) => painted(96, (g) => {
  const draw = () => {
    for (const x of pair ? [26, 62] : [40]) {
      g.beginPath(); g.ellipse(x, 72, 13, 10, -0.4, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.rect(x + 8, 22, 5, 50); g.fill(); g.stroke();
    }
    g.beginPath();
    if (pair) g.rect(34, 18, 41, 12); else { g.moveTo(50, 20); g.quadraticCurveTo(76, 30, 68, 54); g.quadraticCurveTo(66, 38, 50, 36); }
    g.fill(); g.stroke();
  };
  g.lineJoin = 'round';
  g.fillStyle = g.strokeStyle = '#241a30'; g.lineWidth = 11; draw();
  g.fillStyle = g.strokeStyle = '#ffffff'; g.lineWidth = 1; draw();
});
const redLight = () => painted(64, (g) => {
  const f = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  f.addColorStop(0, 'rgba(255,235,225,1)');
  f.addColorStop(0.2, 'rgba(255,50,40,1)');
  f.addColorStop(0.36, 'rgba(255,30,30,0.6)');
  f.addColorStop(1, 'rgba(255,0,0,0)');
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
});

const auraVertex = /* glsl */`
  varying vec2 vP;
  void main() { vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const auraFragment = /* glsl */`
  uniform sampler2D uNoise; uniform float uTime; uniform float uPower;
  varying vec2 vP;
  void main() {
    float r = length(vP * vec2(1.0, 0.92));
    float turn = atan(vP.y, vP.x) / 6.2832;
    // Clouds of power streaming outward, with bright threads running through them.
    float n = texture2D(uNoise, vec2(turn * 2.0 + uTime * 0.05, r * 0.45 - uTime * 0.3)).r;
    float m = texture2D(uNoise, vec2(turn * 3.0 - uTime * 0.09, r * 0.6 - uTime * 0.42)).r;
    float body = 0.8 - r + (n - 0.5) * 1.1 - (1.0 - uPower) * 0.7;
    float a = smoothstep(0.0, 0.7, body) * 0.55;
    float thread = (1.0 - smoothstep(0.0, 0.05, abs(m - 0.5))) * smoothstep(0.0, 0.3, body);
    a = max(a, thread * 0.9) * uPower * (1.0 - smoothstep(0.6, 0.95, r)) * smoothstep(-0.72, -0.3, vP.y);
    if (a < 0.01) discard;
    vec3 c = mix(vec3(0.05, 0.2, 0.85), vec3(0.16, 0.55, 1.0), smoothstep(0.1, 0.6, body));
    gl_FragColor = vec4(mix(c, vec3(0.75, 0.95, 1.0), thread), a);
    #include <colorspace_fragment>
  }`;

export class Flair {
  constructor(stage, fx, goblin) {
    Object.assign(this, { stage, fx, goblin });
    this.obj = new THREE.Object3D();
    this.glitter = new THREE.InstancedMesh(twinkle(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), GLITTER);
    this.glitter.frustumCulled = false;
    this.glitter.visible = false;
    this.motes = Array.from({ length: GLITTER }, (_, i) => {
      this.glitter.setColorAt(i, new THREE.Color(GLITTER_COLORS[i % GLITTER_COLORS.length]));
      return { t: 9, life: 1 };
    });
    stage.scene.add(this.glitter);

    this.uniforms = { uNoise: fx.vapour.noise, uTime: fx.vapour.time, uPower: { value: 0 } };
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: auraVertex, fragmentShader: auraFragment, uniforms: this.uniforms, transparent: true, depthWrite: false,
    }));
    this.aura.renderOrder = 1;               // behind the goblin
    this.aura.visible = false;
    goblin.root.add(this.aura);

    const flat = new THREE.PlaneGeometry(1, 1);
    const paint = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
    // The Bishop's halo, a little crooked.
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 8, 32).rotateX(-Math.PI / 2), paint({ color: 0xffdf6b }));
    this.halo.renderOrder = 4;
    goblin.root.add(this.halo);
    // Spooncroft's own weather.
    this.cloud = new THREE.Group();
    this.cloudMat = [1, 2.7, 4.4].map((seed) => paint({ map: smokeBall(seed), color: 0x8b90ad }));
    PUFFS.forEach(([x, y, r], i) => {
      const m = new THREE.Mesh(flat, this.cloudMat[i % 3]);
      m.position.set(x, y, 0);
      m.scale.setScalar(r * 2);
      m.renderOrder = 4 + i * 0.1;
      this.cloud.add(m);
    });
    const maps = [noteTexture(false), noteTexture(true)];
    this.notes = Array.from({ length: NOTES }, (_, i) => {
      const m = new THREE.Mesh(flat, paint({ map: maps[i % 2], depthTest: false }));
      m.renderOrder = 6;
      m.visible = false;
      return { m, t: 9, life: 1 };
    });
    const red = redLight();
    this.lights = Array.from({ length: LIGHTS }, () => {
      const m = new THREE.Mesh(flat, paint({ map: red }));
      m.renderOrder = 5;
      m.visible = false;
      return m;
    });
    this.gleam = new THREE.Mesh(twinkle(), paint({ depthTest: false, side: THREE.DoubleSide }));
    this.gleam.renderOrder = 6;
    stage.scene.add(this.cloud, this.gleam, ...this.notes.map((n) => n.m), ...this.lights);
    this.reset(null);
  }

  reset(who) {
    this.who = who;
    this.next = SURGE.first;                 // seconds until the next surge
    this.surging = 0;                        // seconds left of this one
    this.uniforms.uPower.value = 0;
    this.holy = 0;                           // how much of the halo there is
    this.gloom = 0;                          // and of the raincloud
    this.singing = 0;                        // seconds left of the ballad
    this.nextNote = 0;
    this.nextGleam = 3;
    this.gleamT = 9;
    this.steam = 0;
    this.hopping = false;
    for (const n of this.notes) n.t = 9;
    for (const m of this.motes) Object.assign(m, { t: 0, life: R() * 1.2, size: 0 });
  }

  // Whoever this was with has gone.
  hide() {
    this.reset(null);
    for (const o of [this.glitter, this.aura, this.halo, this.cloud, this.gleam, ...this.notes.map((n) => n.m), ...this.lights]) o.visible = false;
  }

  // Casting a spell always brings it on.
  surge(seconds = between(SURGE.length)) { this.surging = Math.max(this.surging, seconds); this.next = between(SURGE.rest); }

  update(dt, world, time) {
    if (world.who !== this.who) this.reset(world.who);
    const here = this.goblin.root.visible && !world.dead;
    this.glitter.visible = here && this.who === 'laurel';
    this.aura.visible = here && this.who === 'grizzleghast';
    if (this.goblin.crying) this.weep(dt);
    this.bless(dt, here && this.who === 'stabscotch' && world.fight && world.blessed, here, time);
    this.rain(dt, here && world.heartbroken, time);
    this.perform(dt, here, time);
    this.arm(here && this.who === 'pilcrow' && !world.charging ? world.powerTargets() : [], time);
    this.grin(dt, here && this.who === 'pilcrow');
    const hop = here && world.goblin.mode === 'hop';
    if (hop && !this.hopping && this.who === 'mumbleypeg') this.spill(world.gold);
    this.hopping = hop;
    if (!here) return;
    if (this.who === 'rahrah') this.boil(dt, Object.keys(world.drinks).length);
    if (this.who === 'laurel') this.sparkle(dt, time);
    if (this.who === 'plumbbob') this.smoulder(dt);
    if (this.who === 'grizzleghast') this.crackle(dt);
  }

  // side: along the screen. front: toward the camera.
  at(side, up, front = 0) {
    const { pos, big } = this.goblin;
    return [pos.x + (RIGHT[0] * side + FRONT[0] * front) * big, pos.y + up * big, pos.z + (RIGHT[1] * side + FRONT[1] * front) * big];
  }

  // There while his gods are still paying attention, and gone with a pop once one has stepped in.
  bless(dt, on, here, time) {
    if (!on && here && this.holy > 0.6 && this.who === 'stabscotch') {
      const [x, y, z] = this.at(0, 1.3);
      for (let i = 0; i < 22; i++) this.fx.bit(this.fx.sparks, x, y, z, 2.2, 3.4, 0.09, 0.8, i % 3 ? 0xffdf6b : 0xffffff);
      this.fx.flash(x, y, z, 1.6);
      this.holy = 0;
    }
    this.holy = on ? Math.min(1, this.holy + dt * 2) : 0;
    this.halo.visible = this.holy > 0;
    if (!this.holy) return;
    const { big, calm, asleep } = this.goblin;
    // A loose connection somewhere.
    const flicker = !calm && Math.sin(time * 1.7) + Math.sin(time * 4.3) > 1.25 && Math.sin(time * 47) > 0 ? 0.3 : 1;
    this.halo.material.opacity = 0.95 * this.holy * flicker;
    this.halo.position.set(asleep ? -0.42 : 0.03, (asleep ? 0.55 : 1.3) * big + Math.sin(time * 2) * 0.02, 0);
    this.halo.rotation.set(0.1, 0, -0.22 + Math.sin(time * 1.3) * 0.05);
    this.halo.scale.setScalar(big * this.holy);
  }

  // His next chain starts higher for as long as it rains.
  rain(dt, on, time) {
    this.gloom += ((on ? 1 : 0) - this.gloom) * (1 - Math.exp(-dt * 5));
    this.cloud.visible = this.gloom > 0.03;
    if (!this.cloud.visible) return;
    const up = this.goblin.asleep ? 0.8 : 1.42;
    this.cloud.position.set(...this.at(Math.sin(time * 0.9) * 0.05, up + Math.sin(time * 1.7) * 0.025));
    this.cloud.quaternion.copy(this.stage.camera.quaternion);
    this.cloud.scale.setScalar(this.goblin.big * this.gloom);
    for (const m of this.cloudMat) m.opacity = Math.min(1, this.gloom * 1.2);
    if (on && R() < dt * 16) this.fx.bit(this.fx.sparks, ...this.at((R() - 0.5) * 0.5, up - 0.12, (R() - 0.5) * 0.2), 0.05, 0, 0.05, 0.42, R() > 0.4 ? 0x7fb4ff : 0xcfe6ff);
  }

  // Notes for as long as the ballad plays.
  sing(seconds) { this.singing = Math.max(this.singing, seconds); }
  perform(dt, here, time) {
    this.singing = here && this.who === 'spooncroft' ? Math.max(0, this.singing - dt) : 0;
    if (this.singing > 0.8 && (this.nextNote -= dt) <= 0) {
      this.nextNote = 0.3 + R() * 0.25;
      const n = this.notes.find((q) => q.t >= q.life);
      if (n) {
        const side = R() > 0.5 ? 1 : -1;
        const [x, y, z] = this.at(side * (0.25 + R() * 0.15), 0.75, 0.1);
        Object.assign(n, { t: 0, life: 1.7 + R() * 0.6, x, y, z, side, seed: R() * 6 });
        n.m.material.color.set([0x9fb4ff, 0xc9a8ff, 0xffffff, 0xff9fc0][Math.floor(R() * 4)]);
      }
    }
    for (const n of this.notes) {
      n.t += dt;
      const k = n.t / n.life;
      n.m.visible = k < 1;
      if (k >= 1) continue;
      const sway = n.side * k * 0.35 + Math.sin(n.t * 4 + n.seed) * 0.07;
      n.m.position.set(n.x + RIGHT[0] * sway, n.y + k * 1.1, n.z + RIGHT[1] * sway);
      n.m.quaternion.copy(this.stage.camera.quaternion);
      n.m.rotateZ(Math.sin(time * 3 + n.seed) * 0.25);
      n.m.scale.setScalar(0.3 * Math.min(1, k * 6));
      n.m.material.opacity = 1 - Math.max(0, k - 0.6) / 0.4;
    }
  }

  // A red light on every bomb his remote would set off now.
  arm(bombs, time) {
    const on = this.goblin.calm || (time * 1.6) % 1 < 0.55;
    this.lights.forEach((m, i) => {
      const b = bombs[i];
      m.visible = !!b && on;
      if (!m.visible) return;
      const tall = b.type === 'barrel' ? 0.42 : 0.28;
      m.position.set(this.stage.x(b.x) + FRONT[0] * 0.42 - RIGHT[0] * 0.12, tall, this.stage.x(b.y) + FRONT[1] * 0.42 - RIGHT[1] * 0.12);
      m.quaternion.copy(this.stage.camera.quaternion);
      m.scale.setScalar(0.34);
    });
  }

  grin(dt, here) {
    this.gleamT += dt;
    if (here && !this.goblin.asleep && (this.nextGleam -= dt) <= 0) { this.nextGleam = between(GLINT); this.gleamT = 0; }
    const k = this.gleamT / 0.55;
    this.gleam.visible = here && k < 1;
    if (!this.gleam.visible) return;
    this.gleam.position.set(...this.at(-0.05 * this.goblin.flip, 0.89, 0.1));
    this.gleam.quaternion.copy(this.stage.camera.quaternion);
    this.gleam.rotateZ(k * 1.6);
    this.gleam.scale.setScalar(Math.max(0.001, 0.13 * Math.sin(k * Math.PI)));
  }

  // A few coins shaken loose at every hop, more the richer she is. Nobody can pick them up.
  spill(gold) {
    const n = gold > 0 ? 1 + Math.min(5, Math.floor(gold / 60)) : 0;
    for (let i = 0; i < n; i++) this.fx.bit(this.fx.debris, ...this.at((R() - 0.5) * 0.35, 0.4 + R() * 0.2), 0.8, 3.2, 0.075, 0.8, i % 3 ? 0xffc93a : 0xffe98a, R() * 0.14);
  }

  // Steam from both ears, in puffs that come quicker with every drink.
  boil(dt, drinks) {
    if (this.goblin.asleep || (this.steam -= dt) > 0) return;
    this.steam = (1.5 + R() * 0.6) / (1 + drinks * 0.7);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      this.fx.vapour.add(...this.at(side * (0.3 + i * 0.015), 0.82, 0.04), 0.06 + i * 0.012, 0.6 + R() * 0.25, {
        delay: i * 0.05, rise: 0.35, drift: 0.05, strength: 0.85, tint: 0xf2f0f6, vx: RIGHT[0] * side * 0.75 - 0.12, vz: RIGHT[1] * side * 0.75,
      });
    }
  }

  weep(dt) {
    const { pos, big } = this.goblin;
    if (R() < dt * 5) this.fx.bit(this.fx.sparks, pos.x, pos.y + 0.62 * big, pos.z, 0.9, 2.6, 0.06, 0.55, R() > 0.3 ? 0xbfe6ff : 0xffffff);
  }

  // Each mote is left where it was shed, so glitter trails behind her.
  sparkle(dt, time) {
    const { pos, big } = this.goblin;
    const o = this.obj;
    o.quaternion.copy(this.stage.camera.quaternion);
    const facing = o.quaternion.clone();
    this.motes.forEach((m, i) => {
      if ((m.t += dt) >= m.life) {
        const a = R() * 6.283;
        const out = 0.22 + R() * 0.38;
        Object.assign(m, {
          t: 0, life: 1.1 + R() * 1.3, x: pos.x + Math.cos(a) * out, y: pos.y + (0.3 + R() * 1.05) * big, z: pos.z + Math.sin(a) * out,
          size: 0.04 + R() * 0.055, turn: R() * 6, seed: R() * 6,
        });
      }
      const k = m.t / m.life;
      const blink = this.goblin.calm ? 1 : 0.55 + 0.45 * Math.sin(time * 9 + m.seed);
      o.position.set((m.x || 0) + Math.sin(m.t * 2 + m.seed) * 0.05, Math.max(0.04, (m.y || 0) - m.t * 0.22), m.z || 0);
      o.quaternion.copy(facing);
      o.rotateZ(m.turn + m.t);
      o.scale.setScalar(Math.max(0.0001, m.size * Math.sin(k * Math.PI) * blink));
      o.updateMatrix();
      this.glitter.setMatrixAt(i, o.matrix);
    });
    this.glitter.instanceMatrix.needsUpdate = true;
  }

  // As if the last one went off a moment ago. After a real one, more so.
  smoulder(dt) {
    const { pos, big, asleep, sootT } = this.goblin;
    const fresh = sootT < 3 ? 3 : 1;
    const y = pos.y + (asleep ? 0.3 : 0.9 * big);
    if (R() < dt * 6 * fresh) {
      this.fx.vapour.add(pos.x + (R() - 0.5) * 0.3, y, pos.z + (R() - 0.5) * 0.12, 0.1 + R() * 0.07, 1.5 + R() * 0.8, {
        rise: 0.5 + R() * 0.25, drift: 0.16, strength: 0.6, tint: R() > 0.5 ? 0x4d474e : 0x77717b,
      });
    }
    if (R() < dt * 0.7 * fresh) this.fx.bit(this.fx.sparks, pos.x + (R() - 0.5) * 0.3, y - R() * 0.4, pos.z + 0.05, 0.4, 2, 0.045, 0.5, 0xff9226);
  }

  // Now and then more power gets out than he meant to let out.
  crackle(dt) {
    this.surging -= dt;
    if (this.surging <= 0 && (this.next -= dt) <= 0) this.surge();
    const power = this.uniforms.uPower;
    power.value += ((this.surging > 0 ? 1 : 0) - power.value) * (1 - Math.exp(-dt * 3));
    this.aura.visible = power.value > 0.02;
    if (!this.aura.visible) return;
    const { pos, big } = this.goblin;
    this.aura.scale.set(1.75 * big, (1.75 * big) / Math.cos(PITCH), 1);
    this.aura.position.set(0, 0.62 * big, -0.12);
    if (R() < dt * 9 * power.value) {
      const a = R() * 6.283;
      this.fx.bit(this.fx.sparks, pos.x + Math.cos(a) * 0.45, pos.y + 0.2 + R() * 0.7, pos.z + Math.sin(a) * 0.45, 0.3, 3, 0.05, 0.6, R() > 0.5 ? 0x5fc8ff : 0xd6f3ff);
    }
  }
}

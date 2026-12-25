// What some goblins carry about with them: Laurel's glitter, Plumbbob's smoke and
// Grizzleghast's bursts of arcane power. Only for show.
import * as THREE from 'three';
import { PITCH } from './stage.js';

const R = Math.random;
const GLITTER = 38;
const GLITTER_COLORS = [0xff6fc4, 0xffa8dc, 0xb87bff, 0xd9b0ff, 0xffffff, 0xffe066, 0x74e4ff, 0x8df5a5];
const SURGE = { first: 3, rest: [9, 18], length: [3.5, 6] };     // seconds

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
    this.reset(null);
  }

  reset(who) {
    this.who = who;
    this.next = SURGE.first;                 // seconds until the next surge
    this.surging = 0;                        // seconds left of this one
    this.uniforms.uPower.value = 0;
    for (const m of this.motes) Object.assign(m, { t: 0, life: R() * 1.2, size: 0 });
  }

  // Casting a spell always brings it on.
  surge(seconds = between(SURGE.length)) { this.surging = Math.max(this.surging, seconds); this.next = between(SURGE.rest); }

  update(dt, world, time) {
    if (world.who !== this.who) this.reset(world.who);
    const here = this.goblin.root.visible && !world.dead;
    this.glitter.visible = here && this.who === 'laurel';
    this.aura.visible = here && this.who === 'grizzleghast';
    if (this.goblin.crying) this.weep(dt);
    if (!here) return;
    if (this.who === 'laurel') this.sparkle(dt, time);
    if (this.who === 'plumbbob') this.smoulder(dt);
    if (this.who === 'grizzleghast') this.crackle(dt);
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

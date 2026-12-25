// The treasure trow: waits by the goblin, runs out for gold, runs back.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';

const SIZE = 0.95;
const FOOT = 18 / 128;
const STAND = 0, FIDDLE = 1, CHEER = 3;      // frames on the sheet

export class TrowView {
  constructor(stage, fx, image) {
    this.stage = stage;
    this.fx = fx;
    this.map = new THREE.CanvasTexture(image);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.repeat.set(0.25, 1);
    const h = SIZE / Math.cos(PITCH);
    this.body = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, h).translate(0, h / 2 - FOOT * h, 0),
      new THREE.MeshBasicMaterial({ map: this.map, transparent: true, alphaTest: 0.35 }),
    );
    this.body.rotation.y = YAW;
    this.body.renderOrder = 2;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c3a1c, transparent: true, opacity: 0.35, depthWrite: false }));
    this.shadow.position.y = 0.012;
    this.root = new THREE.Group();
    this.root.add(this.body, this.shadow);
    this.root.visible = false;
    this.flip = 1;
    this.cheer = 0;
    stage.scene.add(this.root);
  }

  grab() { this.cheer = 0.35; }

  sync(world, dt, time) {
    const t = world.trow;
    const p = this.root.position;
    if (!t) {
      if (this.root.visible) this.fx.poof(p.x, p.z, 0x9a86c8, 6);
      this.root.visible = false;
      return;
    }
    const at = world.trowPos();
    // At home it stands just off the goblin's shoulder.
    const home = t.path.length ? 0 : 0.42;
    const x = this.stage.x(at.x) - Math.cos(YAW) * home;
    const z = this.stage.x(at.y) + Math.sin(YAW) * home;
    if (!this.root.visible) {
      this.root.visible = true;
      p.set(x, 0, z);
      this.fx.poof(x, z, 0x9a86c8, 6);
    }
    const dx = x - p.x;
    const dz = z - p.z;
    const ease = 1 - Math.exp(-dt * 14);
    p.x += dx * ease;
    p.z += dz * ease;
    const right = dx * Math.cos(YAW) - dz * Math.sin(YAW);
    if (Math.abs(right) > 0.03) this.flip = Math.sign(right);
    const running = Math.hypot(dx, dz) > 0.06;
    this.cheer -= dt;
    // Between errands it plays a tune now and then.
    const tune = !running && time % 9 > 5.5;
    this.map.offset.x = (this.cheer > 0 ? CHEER : tune ? FIDDLE + (Math.floor(time * 5) % 2) : STAND) / 4;
    this.body.position.y = running ? Math.abs(Math.sin(time * 15)) * 0.16 : tune ? Math.abs(Math.sin(time * 6)) * 0.03 : 0;
    this.body.rotation.z = running ? Math.cos(time * 15) * 0.12 : tune ? Math.sin(time * 6) * 0.05 : 0;
    this.body.scale.x = this.flip;
  }
}

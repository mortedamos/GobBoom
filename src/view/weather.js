// Falling snow, and mist over the graveyard.
import * as THREE from 'three';
import { YAW } from './stage.js';

const FLAKES = 420;
const MISTS = 9;

function dot(soft) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(soft ? 0.3 : 0.6, soft ? 'rgba(255,255,255,.55)' : '#fff');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class Weather {
  constructor(stage) {
    this.stage = stage;
    const place = new Float32Array(FLAKES * 3);
    for (let i = 0; i < FLAKES; i++) place.set([(Math.random() - 0.5) * 36, Math.random() * 14, (Math.random() - 0.5) * 36], i * 3);
    const geo = new THREE.BufferGeometry();
    this.place = new THREE.BufferAttribute(place, 3);
    geo.setAttribute('position', this.place);
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({
      map: dot(false), color: 0xffffff, size: 6, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 6;
    const fog = new THREE.MeshBasicMaterial({ map: dot(true), color: 0xb9c9c2, transparent: true, opacity: 0.2, depthWrite: false });
    this.mist = new THREE.Group();
    for (let i = 0; i < MISTS; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), fog);
      m.rotation.y = YAW;
      m.position.set((Math.random() - 0.5) * 24, 0.7, (Math.random() - 0.5) * 20);
      m.renderOrder = 4;
      this.mist.add(m);
    }
    stage.scene.add(this.snow, this.mist);
  }

  set(terrain) {
    this.snow.visible = terrain === 'winter';
    this.mist.visible = terrain === 'graveyard';
    this.snow.position.z = this.mist.position.z = this.stage.mid;
  }

  update(dt, time) {
    if (this.snow.visible) {
      const p = this.place.array;
      for (let i = 0; i < FLAKES; i++) {
        const j = i * 3;
        p[j] += Math.sin(time * 0.8 + i) * dt * 0.35 + dt * 0.25;
        p[j + 1] -= dt * (0.75 + (i % 5) * 0.12);
        if (p[j + 1] < 0) p[j + 1] = 14;
        if (p[j] > 18) p[j] = -18;
      }
      this.place.needsUpdate = true;
    }
    if (this.mist.visible) for (const [i, m] of this.mist.children.entries()) {
      m.position.x += dt * (0.18 + (i % 3) * 0.08);
      if (m.position.x > 14) m.position.x = -14;
      m.position.y = 0.7 + Math.sin(time * 0.4 + i) * 0.15;
    }
  }
}

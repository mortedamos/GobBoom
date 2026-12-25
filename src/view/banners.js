// Cloth banners that ripple down the castle's outer walls.
import * as THREE from 'three';
import { makeBannerPole } from './models.js';

const CLOTHS = [['#a5302b', '#7d2023', '#e6bd55'], ['#2f4f8f', '#223a6e', '#e8e2cf'], ['#5c3a7e', '#432a60', '#e6bd55']];
const LONG = 2.7;

const vertex = /* glsl */`
  uniform float uTime, uSeed;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    float down = 1.0 - uv.y;                 // still at the pole, loosest at the hem
    float a = down * 7.0 - uTime * 2.6 + uSeed + uv.x * 1.6;
    vec3 p = position;
    p.z += sin(a) * 0.15 * down + 0.1 * down;
    p.x += sin(uTime * 1.1 + uSeed + down * 2.0) * 0.07 * down;
    vShade = 0.9 + cos(a) * 0.24 * down;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const fragment = /* glsl */`
  uniform sampler2D uMap;
  varying vec2 vUv; varying float vShade;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    if (c.a < 0.5) discard;
    gl_FragColor = vec4(c.rgb * vShade, 1.0);
    #include <colorspace_fragment>
  }`;

// Swallow-tailed, with a trim and a crown.
function cloth([main, dark, trim]) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 352;
  const g = c.getContext('2d');
  const shape = (inset) => {
    g.beginPath();
    g.moveTo(inset, 0); g.lineTo(128 - inset, 0); g.lineTo(128 - inset, 350 - inset * 2.1);
    g.lineTo(64, 300 - inset); g.lineTo(inset, 350 - inset * 2.1); g.closePath();
  };
  for (const [inset, color] of [[0, '#1d1a24'], [5, trim], [13, main]]) { g.fillStyle = color; shape(inset); g.fill(); }
  g.fillStyle = dark;
  g.fillRect(13, 0, 102, 26);
  g.fillStyle = trim;
  g.beginPath();
  for (const [x, y] of [[34, 172], [28, 112], [48, 138], [64, 98], [80, 138], [100, 112], [94, 172]]) g.lineTo(x, y);
  g.fill();
  g.fillRect(34, 180, 60, 11);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

const time = { value: 0 };
let shared = null;
export const windBlows = (t) => { time.value = t; };

// Hangs from its pole at the origin, facing +z.
export function makeBanner(pick) {
  shared ||= {
    geo: new THREE.PlaneGeometry(1.02, LONG, 6, 18).translate(0, -LONG / 2, 0.24),
    mats: CLOTHS.map((colors, i) => new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide,
      uniforms: { uTime: time, uSeed: { value: i * 2.1 }, uMap: { value: cloth(colors) } },
    })),
  };
  const root = makeBannerPole();
  root.add(new THREE.Mesh(shared.geo, shared.mats[pick % shared.mats.length]));
  return root;
}

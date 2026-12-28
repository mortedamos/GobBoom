// On the tabletop, enemies are painted gaming miniatures: glossy plastic, stuck to a round
// base, and only ever moved as if by somebody's hand.
import * as THREE from 'three';
import { YAW } from './stage.js';

export const BASE = 0.1;                 // how high the base lifts them
const DROP = 0.22;                       // seconds to be put down on the table

// The picture as if it were painted on: bolder colours in flatter coats, under a varnish that
// gleams along its upper edges and wherever it is bright, with shade along the lower ones.
const varnish = /* glsl */`
#include <map_fragment>
{
  vec3 paint = sqrt(diffuseColor.rgb);
  float lum = dot(paint, vec3(0.3, 0.59, 0.11));
  float coat = (floor(lum * 7.0) + smoothstep(0.25, 0.75, fract(lum * 7.0))) / 7.0;
  paint *= mix(1.0, coat / max(lum, 0.05), 0.6);
  paint = clamp(mix(vec3(coat), paint, 1.35) * 1.08, 0.0, 1.0);
  float above = 0.0, below = 0.0;
  for (int i = 1; i <= 3; i++) {
    float d = float(i) * 0.011;
    above += 1.0 - texture2D(map, vMapUv + vec2(0.0, d)).a;
    below += 1.0 - texture2D(map, vMapUv - vec2(0.0, d)).a;
  }
  paint *= 1.0 - below * 0.1;
  paint += vec3(1.0, 0.98, 0.94) * (above * 0.1 + smoothstep(0.55, 0.8, lum) * 0.24);
  // The light of the room, reflected in two slanting bands. There are four pictures to a sheet.
  float across = fract(vMapUv.x * 4.0) * 0.55 + vMapUv.y + lum * 0.12;
  float band = smoothstep(0.76, 0.8, across) * smoothstep(0.92, 0.88, across) + 0.6 * smoothstep(0.96, 0.98, across) * smoothstep(1.03, 1.01, across);
  paint += (1.0 - paint) * band * 0.3;
  diffuseColor.rgb = paint * paint;
}`;

export function glaze(material) {
  const m = material.clone();
  m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', varnish); };
  m.customProgramCacheKey = () => 'varnish';
  return m;
}

// Drawn after the figure, so that its feet don't show through as if it stood behind something.
const profile = [[0, 0], [0.47, 0], [0.47, 0.035], [0.43, BASE - 0.012], [0.41, BASE], [0, BASE]].map(([x, y]) => new THREE.Vector2(x, y));
const body = new THREE.LatheGeometry(profile, 36);
const rim = new THREE.CylinderGeometry(0.465, 0.5, BASE + 0.03, 36).translate(0, BASE / 2, 0);
const bodyMat = new THREE.MeshPhongMaterial({ color: 0x2b2833, specular: 0x9a94ac, shininess: 60, transparent: true, side: THREE.DoubleSide });
const rimMat = new THREE.MeshBasicMaterial({ color: 0x1a1418, side: THREE.BackSide, transparent: true });
// The Dragon's is square, and fills its 2 x 2 tiles.
const slab = (half, height, bevel) => {
  const [h, r] = [half - bevel, 0.16];
  const shape = new THREE.Shape().moveTo(-h + r, -h).lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r).lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
    .lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r).lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ExtrudeGeometry(shape, { depth: height - bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 }).rotateX(-Math.PI / 2);
};
let square = null;
export function makeBase(radius, wide = false) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  if (wide) square ||= [slab(1.0, BASE + 0.03, 0).translate(0, -0.015, 0), slab(0.965, BASE, 0.03)];
  const [a, b] = [new THREE.Mesh(wide ? square[0] : rim, rimMat), new THREE.Mesh(wide ? square[1] : body, bodyMat)];
  if (wide) a.rotation.y = b.rotation.y = -YAW;      // square to the tiles, whichever way the figure is turned
  a.renderOrder = 4;
  b.renderOrder = 5;
  b.castShadow = true;
  root.add(a, b);
  if (!wide) root.scale.set(radius / 0.47, 1, radius / 0.47);
  return root;
}

// How it is moved: picked up, carried across and put down; rattled before an attack, tipped
// forward in one, and rocking on its base when stunned. It never changes its pose.
export function handle(v, e, p, time, dt, now) {
  v.put = Math.min(DROP, (v.put ?? 0) + dt);
  let lift = (1 - (v.put / DROP) ** 2) * 1.6;
  let turn = 0;
  let reach = 0;
  if (e.state === 'move' && p.k < 1) {
    lift += Math.min(1, Math.sin(p.k * Math.PI) * 1.8) * 0.34;
    turn = Math.sin(p.k * Math.PI * 2) * -0.07;
  } else if (e.state === 'windup') {
    turn = Math.sin(time * (now ? 30 : 14)) * (now ? 0.05 : 0.02);
  } else if (e.state === 'cast' || (e.state === 'toss' && e.t < 0.6)) {
    const k = Math.sin(Math.min(1, e.t / 0.35) * Math.PI);
    turn = -0.24 * k;
    reach = 0.12 * k;
  } else if (e.state === 'charge') turn = -0.12;
  else if (e.state === 'stunned') turn = Math.sin(time * 9) * 0.13;
  if (v.wobble < 0.5) turn += Math.sin(v.wobble * 40) * (0.5 - v.wobble) * 0.5;
  return { lift: lift + Math.abs(Math.sin(turn)) * v.radius, turn, reach };      // it tips over the edge of its base
}

// Chunky cartoon models: each prop is one coloured mesh plus one dark shell
// behind it that reads as an ink outline. The colour is weathered in the shader:
// everything is a little blotchy, and each part may have a skin of its own.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTexture } from './vapour.js';

const ramp = new THREE.DataTexture(new Uint8Array([112, 184, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const INK = 0x1a1418;

// What a part is made of. Wood, leaves and rock are recognised by their colour; the others are asked for.
const SKINS = { plain: 0, wood: 1, tiles: 2, plaster: 3, stone: 4, thatch: 5, leaf: 6, rock: 7 };
const wear = /* glsl */`
  vec2 q = vSkin.xy;
  float skin = vSkin.z;
  vec3 c = diffuseColor.rgb;
  float broad = worn(q * 0.31 + vPlace);
  float small = worn(q * 1.45 + vPlace.yx + 0.3);
  float tone = (broad - 0.5) * 0.34 + (small - 0.5) * 0.26;
  if (skin > 6.5) {                                        // bare rock: pitted, cracked, stained and mossy
    float pit = worn(q * 2.9 + vPlace);
    float crack = 1.0 - smoothstep(0.0, 0.02, abs(worn(q * 0.62 + vPlace + 0.37) - 0.5));
    tone += (broad - 0.5) * 0.3 - 0.06;
    c *= 1.0 - 0.3 * smoothstep(0.6, 0.72, pit);
    c *= 1.0 - 0.5 * crack * smoothstep(0.47, 0.6, small);
    c *= 1.0 - 0.28 * smoothstep(0.52, 0.8, worn(vec2(q.x * 1.5, q.y * 0.2) + vPlace));
    c = mix(c, vec3(0.16, 0.2, 0.09), smoothstep(0.62, 0.76, broad + (pit - 0.5) * 0.35) * 0.45);
  } else if (skin > 5.5) {                                 // leaves: dabs of light over dabs of shade
    float dab = worn(q * 2.3 + vPlace);
    float deep = worn(q.yx * 1.9 + vPlace.yx + 0.5);
    c *= 1.0 - 0.36 * smoothstep(0.53, 0.58, deep);
    c = mix(c, c * vec3(1.6, 1.42, 1.05), smoothstep(0.57, 0.62, dab) * 0.75);
    c = mix(c, vec3(0.3, 0.24, 0.05), smoothstep(0.66, 0.8, broad) * 0.3);
  } else if (skin > 4.5) {                                        // thatch: strands, in shaggy layers
    float strand = worn(vec2(q.x * 3.6, q.y * 0.3) + vPlace);
    float lap = fract(q.y / 0.27 + (strand - 0.5) * 0.7);
    tone += (strand - 0.5) * 0.9 - smoothstep(0.72, 1.0, lap) * 0.34;
    c = mix(c, vec3(0.2, 0.19, 0.08), smoothstep(0.6, 0.85, broad) * 0.4);
  } else if (skin > 3.5) {                                 // stone: rough blocks
    vec4 b = course(q + (small - 0.5) * 0.02, vec2(0.36, 0.2));
    tone += (chance(b.zw) - 0.5) * 0.36;
    c *= 1.0 - 0.5 * seam(b.xy, vec2(0.36, 0.2), 0.012);
    c = mix(c, vec3(0.13, 0.19, 0.07), smoothstep(0.62, 0.8, broad) * 0.4);
  } else if (skin > 2.5) {                                 // plaster: stained, cracked, and off in places
    float gone = worn(q * vec2(0.24, 0.3) + vPlace.yx + 0.61) + (small - 0.5) * 0.16;
    float hole = smoothstep(0.69, 0.7, gone);
    vec2 size = vec2(0.21, 0.095);
    vec4 b = course(q, size);
    vec3 brick = mix(vec3(0.3, 0.1, 0.055), vec3(0.42, 0.18, 0.1), chance(b.zw));
    brick = mix(brick, vec3(0.38, 0.33, 0.27), seam(b.xy, size, 0.009));
    float crack = 1.0 - smoothstep(0.0, 0.016, abs(worn(q * 0.52 + vPlace + 0.17) - 0.5));
    c *= 1.0 - 0.42 * crack * smoothstep(0.5, 0.62, broad);
    c *= 1.0 - 0.3 * smoothstep(0.55, 0.85, worn(vec2(q.x * 1.3, q.y * 0.16) + vPlace));
    c *= 1.0 - 0.45 * smoothstep(0.655, 0.69, gone);
    c = mix(c, brick, hole);
  } else if (skin > 1.5) {                                 // roof tiles, each its own shade, some slipped
    vec2 size = vec2(0.21, 0.185);
    float row = floor(q.y / size.y);
    vec4 b = course(q + vec2(0.0, (chance(vec2(floor(q.x / size.x + 0.5 * mod(row, 2.0)), row) + vPlace) - 0.5) * 0.035), size);
    float one = chance(b.zw + floor(vPlace * 40.0));
    tone += (one - 0.5) * 0.5 + (b.y - 0.5) * 0.12;
    c *= 1.0 - 0.6 * smoothstep(0.84, 0.95, b.y);
    c *= 1.0 - 0.45 * seam(vec2(b.x, 0.5), size, 0.01);
    c *= 1.0 - 0.55 * step(0.965, one);
    c = mix(c, vec3(0.13, 0.19, 0.06), smoothstep(0.6, 0.78, broad + (small - 0.5) * 0.3) * 0.55);
  } else if (skin > 0.5) {                                 // wood: grain along its length, and splits
    float grain = worn(vec2(q.x * 0.22, q.y * 2.7) + vPlace + 0.11);
    float split = worn(vec2(q.x * 0.16, q.y * 3.9) + vPlace.yx + 0.47);
    tone += (grain - 0.5) * 0.62;
    c *= 1.0 - 0.42 * smoothstep(0.7, 0.78, split);
  }
  c *= 1.0 + tone;
  #ifdef STILL
    c *= mix(0.6, 1.0, smoothstep(-0.05, 0.42, vHigh + (small - 0.5) * 0.5));      // splashed with mud
  #endif
  diffuseColor.rgb = max(c, 0.0);`;
const grime = { value: null };
function weathered(still) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  if (still) m.defines = { ...m.defines, STILL: '' };
  m.onBeforeCompile = (shader) => {
    if (!grime.value) {
      grime.value = noiseTexture();
      grime.value.generateMipmaps = true;
      grime.value.minFilter = THREE.LinearMipmapLinearFilter;
    }
    shader.uniforms.uGrime = grime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSkin; varying vec3 vSkin; varying vec2 vPlace; varying float vHigh;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSkin = aSkin; vPlace = vec2(0.0); vHigh = 1.0;
        #ifdef STILL
          vPlace = fract(modelMatrix[3].xz * vec2(0.173, 0.291)); vHigh = (modelMatrix * vec4(position, 1.0)).y - modelMatrix[3].y;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uGrime; varying vec3 vSkin; varying vec2 vPlace; varying float vHigh;
        float worn(vec2 p) { return texture2D(uGrime, p).r; }
        float chance(vec2 p) { return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
        // Which brick of a running bond this is, and where on it: xy 0..1 across, zw its number.
        vec4 course(vec2 p, vec2 size) { p /= size; p.x += 0.5 * mod(floor(p.y), 2.0); return vec4(fract(p), floor(p)); }
        float seam(vec2 f, vec2 size, float w) { vec2 d = min(f, 1.0 - f) * size; return 1.0 - smoothstep(w * 0.6, w * 1.6, min(d.x, d.y)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${wear} }`);
  };
  m.customProgramCacheKey = () => `worn${still}`;
  return m;
}
export const toonMat = weathered(false);
const stillMat = weathered(true);      // for what never moves: no two alike, and muddy at the foot
export const plainToonMat = new THREE.MeshToonMaterial({ gradientMap: ramp });
export const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

// Places the skin on each face: along and across it, seen from its own flattest side.
// Wood runs along the longest way; everything else has its second axis up, or down a roof.
const hsl = {};
function clad(g, color, skin) {
  if (!skin) {
    const { h, s, l } = new THREE.Color(color).getHSL(hsl, THREE.SRGBColorSpace);
    skin = h > 0.02 && h < 0.12 && s > 0.15 && s < 0.65 && l < 0.6 ? 'wood'
      : h > 0.2 && h < 0.44 && s > 0.2 && l < 0.43 ? 'leaf'
        : s < 0.22 && l > 0.35 && l < 0.9 ? 'rock' : 'plain';
  }
  g.computeBoundingBox();
  const long = g.boundingBox.getSize(new THREE.Vector3()).toArray();
  const at = g.attributes.position.array;
  const out = new Float32Array(at.length);
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (let i = 0; i < at.length; i += 9) {
    a.fromArray(at, i); b.fromArray(at, i + 3); c.fromArray(at, i + 6);
    n.crossVectors(b.sub(a), c.sub(a));
    const [x, y, z] = n.toArray().map(Math.abs);
    let [u, v] = y >= x && y >= z ? [0, 2] : x > z ? [2, 1] : [0, 1];
    if (skin === 'wood' && long[v] > long[u]) [u, v] = [v, u];
    for (let k = 0; k < 9; k += 3) out.set([at[i + k + u], at[i + k + v], SKINS[skin]], i + k);
  }
  g.setAttribute('aSkin', new THREE.BufferAttribute(out, 3));
}

// part(geometry, colour, { p: position, r: rotation, s: scale, skin: what it is made of })
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], skin } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  clad(g, color, skin);
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s),
  ));
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function shell(geo, width) {
  const bare = new THREE.BufferGeometry();
  bare.setAttribute('position', geo.attributes.position.clone());
  const g = mergeVertices(bare, 1e-3);
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) + n.getX(i) * width, p.getY(i) + n.getY(i) * width, p.getZ(i) + n.getZ(i) * width);
  }
  return g;
}

export function model(parts, width = 0.038, still = false) {
  const body = mergeGeometries(parts);
  // Outline each part on its own so overlapping parts get a line between them.
  const ink = mergeGeometries(parts.map((g) => shell(g, g.userData.ink ?? width)));
  return () => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(body, still ? stillMat : toonMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh, new THREE.Mesh(ink, inkMat));
    group.userData.body = mesh;
    return group;
  };
}

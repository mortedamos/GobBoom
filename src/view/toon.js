// Chunky cartoon models: each prop is one coloured mesh plus one dark shell
// behind it that reads as an ink outline.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const ramp = new THREE.DataTexture(new Uint8Array([112, 184, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const INK = 0x1a1418;
export const toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
export const plainToonMat = new THREE.MeshToonMaterial({ gradientMap: ramp });
export const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

// part(geometry, colour, { p: position, r: rotation, s: scale })
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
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

export function model(parts, width = 0.038) {
  const body = mergeGeometries(parts);
  // Outline each part on its own so overlapping parts get a line between them.
  const ink = mergeGeometries(parts.map((g) => shell(g, g.userData.ink ?? width)));
  return () => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(body, toonMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh, new THREE.Mesh(ink, inkMat));
    group.userData.body = mesh;
    return group;
  };
}

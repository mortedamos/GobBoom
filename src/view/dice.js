// Proper polyhedral dice, with a number on every face, that tumble when thrown and
// come to rest on the one that was rolled.
import * as THREE from 'three';
import { YAW } from './stage.js';

const CELL = 128;
const COLORS = { 4: ['#2f9e8a', '#f4fff8'], 6: ['#3f74c8', '#ffffff'], 8: ['#8a4fc0', '#fff4c8'], 20: ['#d8343f', '#ffe9a8'] };
const SIZE = { 4: 0.56, 6: 0.6, 8: 0.52, 20: 0.54 };

const shapes = { 4: () => new THREE.TetrahedronGeometry(1), 6: () => new THREE.BoxGeometry(1.15, 1.15, 1.15).toNonIndexed(), 8: () => new THREE.OctahedronGeometry(1), 20: () => new THREE.IcosahedronGeometry(1) };
const made = {};
function build(sides) {
  if (made[sides]) return made[sides];
  const g = shapes[sides]();
  const at = g.attributes.position;
  const tris = at.count / 3;
  const per = sides === 6 ? 2 : 1;                          // triangles to a face
  const [paint, ink] = COLORS[sides];
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 5; canvas.height = CELL * 4;
  const c = canvas.getContext('2d');
  c.fillStyle = paint; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  const uv = new Float32Array(at.count * 2);
  const faces = [];
  const corner = (i) => new THREE.Vector3().fromBufferAttribute(at, i);
  const points = [];                                         // of a d4, which reads from its top corner
  const point = (v) => { let n = points.findIndex((p) => p.distanceTo(v) < 0.01); if (n < 0) n = points.push(v) - 1; return n + 1; };
  for (let f = 0; f < tris / per; f++) {
    const [cx, cy] = [(f % 5) * CELL + CELL / 2, Math.floor(f / 5) * CELL + CELL / 2];
    const own = Array.from({ length: per * 3 }, (_, i) => corner(f * per * 3 + i));
    const mid = own.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(own.length);
    if (per === 2) mid.copy(own[0]).add(own[1]).add(own[2]).add(own[4]).divideScalar(4);        // its four corners
    const normal = new THREE.Vector3().crossVectors(own[1].clone().sub(own[0]), own[2].clone().sub(own[0])).normalize();
    const up = per === 2 ? new THREE.Vector3(Math.abs(normal.y) > 0.5 ? 0 : 0, Math.abs(normal.y) > 0.5 ? 0 : 1, Math.abs(normal.y) > 0.5 ? 1 : 0) : own[0].clone().sub(mid).normalize();
    const side = new THREE.Vector3().crossVectors(up, normal);
    const far = Math.max(...own.map((v) => v.distanceTo(mid)));
    const flat = (v) => { const d = v.clone().sub(mid); return [d.dot(side) / far * CELL * 0.46, -d.dot(up) / far * CELL * 0.46]; };
    own.forEach((v, i) => { const [x, y] = flat(v); uv.set([(cx + x) / canvas.width, 1 - (cy + y) / canvas.height], (f * per * 3 + i) * 2); });
    if (sides === 4) {
      c.font = '34px "Lilita One", sans-serif';
      for (const v of own) { const [x, y] = flat(v); c.save(); c.translate(cx + x * 0.52, cy + y * 0.52); c.rotate(Math.atan2(x, -y)); c.fillText(point(v), 0, 0); c.restore(); }
    } else {
      c.font = `${sides === 6 ? 70 : sides === 8 ? 52 : 44}px "Lilita One", sans-serif`;
      const n = f + 1;
      // Centred by its ink, as fonts leave more room above a number than below.
      const { actualBoundingBoxAscent: over, actualBoundingBoxDescent: under, actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = c.measureText(n);
      c.fillText(n, cx + (left - right) / 2, cy + (over - under) / 2);
      if (sides > 8 && (n === 6 || n === 9)) c.fillRect(cx - 12, cy + 21, 24, 4);
    }
    faces.push({ normal, up });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map, emissive: paint, emissiveIntensity: 0.12 });
  const edges = new THREE.EdgesGeometry(g, 5);
  // How it lies with each number up, turned so that the number reads the right way round.
  const away = new THREE.Vector3(-Math.sin(YAW), 0, -Math.cos(YAW));
  const UP = new THREE.Vector3(0, 1, 0);
  const rest = Array.from({ length: sides }, (_, i) => {
    const { normal, up } = sides === 4 ? { normal: points[i].clone().normalize(), up: null } : faces[i];
    const q = new THREE.Quaternion().setFromUnitVectors(normal, UP);
    const lean = up ? up.clone().applyQuaternion(q) : null;
    const turn = lean ? Math.atan2(away.x, away.z) - Math.atan2(lean.x, lean.z) : YAW;
    return new THREE.Quaternion().setFromAxisAngle(UP, turn).multiply(q);
  });
  const low = rest.map((q) => -Math.min(...Array.from({ length: at.count }, (_, i) => corner(i).applyQuaternion(q).y)));
  return (made[sides] = { g, mat, edges, rest, low });
}

const line = new THREE.LineBasicMaterial({ color: 0x1a1418 });
// A die showing a number. size: how much bigger than one in play.
export function makeDie(sides, face, size = 1) {
  const { g, mat, edges, rest, low } = build(sides);
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true;
  mesh.add(new THREE.LineSegments(edges, line));
  const k = SIZE[sides] * size;
  mesh.scale.setScalar(k);
  mesh.quaternion.copy(rest[face - 1]);
  mesh.position.y = low[face - 1] * k;
  root.add(mesh);
  root.userData.body = mesh;
  root.userData.lie = (n) => ({ q: rest[n - 1], y: low[n - 1] * k });
  return root;
}

const spin = new THREE.Quaternion();
const axis = new THREE.Vector3();
// k: 0 as it is thrown, 1 at rest. X, Z: where it is now, in the world.
export function poseDie(root, die, k, X, Z) {
  const { q, y } = root.userData.lie(die.face);
  const mesh = root.userData.body;
  root.position.set(X, 0, Z);
  // One great arc, then two small bounces.
  const hop = k < 0.7 ? Math.sin((k / 0.7) * Math.PI) * 3.4 : k < 0.88 ? Math.sin(((k - 0.7) / 0.18) * Math.PI) * 0.5 : Math.sin(((k - 0.88) / 0.12) * Math.PI) * 0.14;
  mesh.position.y = y + (k < 1 ? hop : 0);
  axis.set(Math.sin(die.id), 0.4, Math.cos(die.id * 1.7)).normalize();
  mesh.quaternion.copy(spin.setFromAxisAngle(axis, (1 - k) ** 1.4 * 19)).multiply(q);
}

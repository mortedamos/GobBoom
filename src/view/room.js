// Shared by the terrains that are indoors: walls around the arena, tall at the back and
// low in front so that it can be seen into, and the room beyond each doorway.
import * as THREE from 'three';

// back and front: (length, door) => a function that makes that wall, along x and centred.
// door is how far along the way through is, or null. Returns the empty stretches of the
// tall walls and a function to hang things there.
export function buildWalls(stage, world, { back, front, bay = 2.15 }) {
  const { ex, ez } = stage;
  const stand = (make, x, z, turned) => {
    const m = make();
    m.position.set(x, 0, stage.mid + z);
    if (turned) m.rotation.y = Math.PI / 2;
    stage.field.add(m);
    return m;
  };
  const wall = (make, x, z, turned, solid) => {
    const m = stand(make, x, z, turned);
    m.children[0].castShadow = solid;          // or the room would sit in the dark
    stage.own.push(...m.children.map((c) => c.geometry));
  };
  const door = (d, side) => (d?.side !== side ? null : side === 'right' ? stage.x(d.at) : stage.mid - stage.x(d.at));
  const [w, h] = [2 * ex + 0.2, 2 * ez + 0.2];
  wall(back(w, door(world.gate, 'right')), 0, -ez - 0.02, false, false);
  wall(back(h, door(world.gate, 'left')), -ex - 0.02, 0, true, false);
  wall(front(w, door(world.entry, 'right')), 0, ez, false, true);
  wall(front(h, door(world.entry, 'left')), ex, 0, true, true);
  const bays = [];
  for (const [long, side] of [[w, 'right'], [h, 'left']]) {
    const way = door(world.gate, side);
    const n = Math.floor((long - 0.8) / bay);
    for (let i = 0; i < n; i++) {
      const at = (i - (n - 1) / 2) * bay;
      if (way === null || Math.abs(at - way) > 1.75) bays.push([side, at]);
    }
  }
  // Where on the wall that is in the world, y up and out from it.
  const spot = ([side, at], y, out) => (side === 'right' ? [at, y, stage.mid - ez + out] : [-ex + out, y, stage.mid - at]);
  const hang = (make, place) => {
    const m = place[0] === 'right' ? stand(make, place[1], -ez + 0.1) : stand(make, -ex + 0.1, -place[1], true);
    m.traverse((c) => { c.castShadow = false; });
    return m;
  };
  return { bays, hang, spot };
}
// The stretches of a wall either side of its door.
export const runsOf = (length, door, room = 0.78) => (door === null ? [[-length / 2, length / 2]] : [[-length / 2, door - room], [door + room, length / 2]]);

// Things lying about outside. kinds: [make, room it needs, how often, only at the back?].
export function scatter(stage, world, rnd, kinds, most, turn = () => rnd() * 6) {
  const span = 20 + Math.max(14, world.w, world.h);
  const { ex, ez } = stage;
  const total = kinds.reduce((s, k) => s + k[2], 0);
  for (let tries = 0, n = 0; tries < 700 && n < most; tries++) {
    let r = rnd() * total;
    const [make, room, , far] = kinds.find((k) => (r -= k[2]) < 0) || kinds[0];
    const [x, z] = [(rnd() - 0.5) * span, (rnd() - 0.5) * span];
    const front = x > ex - 0.5 || z > ez - 0.5;
    if (far && front) continue;
    if (Math.abs(x) < ex + room * 0.6 + 0.3 && Math.abs(z) < ez + room * 0.6 + 0.3) continue;
    if (!stage.isClear(x, stage.mid + z, room)) continue;
    stage.blocks.push([x, z, room * 0.45, room * 0.45]);
    const m = make(rnd);
    m.position.set(x, -0.03, stage.mid + z);
    m.rotation.y = turn(m);
    stage.field.add(m);
    n++;
  }
}
export const plate = (w, d, paint, own, y = 0) => {
  const map = new THREE.CanvasTexture(paint);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
  m.position.y = y;
  m.receiveShadow = true;
  own(m.geometry, m.material, map);
  return m;
};

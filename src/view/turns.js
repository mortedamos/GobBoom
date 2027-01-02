// A little sign over every gadget that the player can turn by hand: a mouse with its right
// button lit, or a tapping finger on a touch screen, and an arrow going round.
import * as THREE from 'three';

const TALL = { catapult: 1.25, cannon: 1.25, bumper: 1.15 };
const NEAR = 0.62;               // how close to a gadget's middle counts as on it, in tiles

function sign(finger) {
  const c = document.createElement('canvas');
  c.width = 176; c.height = 104;
  const g = c.getContext('2d');
  const [dark, gold, cream] = ['#2a1b2e', '#ffd23e', '#fff6df'];
  g.lineJoin = g.lineCap = 'round';
  g.beginPath(); g.roundRect(4, 4, 168, 96, 30);
  g.fillStyle = dark; g.fill();
  g.lineWidth = 5; g.strokeStyle = gold; g.stroke();
  if (finger) {
    g.beginPath(); g.arc(50, 34, 17, Math.PI * 0.85, Math.PI * 2.15); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.roundRect(41, 27, 18, 50, 9); g.fillStyle = cream; g.fill();
    g.beginPath(); g.roundRect(33, 56, 42, 30, 12); g.fill();
  } else {
    const mouse = new Path2D(); mouse.roundRect(28, 18, 46, 68, 23);
    g.fillStyle = cream; g.fill(mouse);
    g.save(); g.clip(mouse); g.fillStyle = '#f0603c'; g.fillRect(51, 10, 40, 38); g.restore();
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.moveTo(51, 18); g.lineTo(51, 48); g.moveTo(28, 48); g.lineTo(74, 48); g.stroke();
  }
  // Clockwise, the way it turns.
  g.strokeStyle = g.fillStyle = gold; g.lineWidth = 9;
  g.beginPath(); g.arc(122, 56, 23, Math.PI * 0.95, Math.PI * 1.82); g.stroke();
  g.beginPath(); g.moveTo(155, 40); g.lineTo(150, 69); g.lineTo(127, 51); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TurnSigns {
  constructor(stage) { this.stage = stage; this.signs = []; }

  // The gadget under a point on the screen, in pixels. They stand up, so go by where they look to be.
  at(world, x, y) {
    let best = null;
    for (const g of world.turnables) {
      const [X, Z] = [this.stage.x(g.x), this.stage.x(g.y)];
      const [a, b] = this.stage.toScreen(X, 0.4, Z);
      const [c, d] = this.stage.toScreen(X + 0.5, 0.4, Z - 0.5);       // half a tile's corner, across the screen
      const far = Math.hypot(a - x, b - y) / (Math.hypot(c - a, d - b) * Math.SQRT2);
      if (far < NEAR && (!best || far < best.far)) best = { g, far };
    }
    return best?.g || null;
  }

  // Only the gadget under the mouse has one. A finger can't hover, so on touch screens they all do.
  // over: the gadget under the mouse. hide: while a touch player is choosing where to throw.
  update(world, over, finger, hide, time) {
    const list = hide || !world.myTurn ? [] : finger ? world.turnables : over ? [over] : [];
    this.maps ||= [sign(false), sign(true)];
    list.forEach((g, i) => {
      const s = this.signs[i] ||= new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
      if (!s.parent) { s.renderOrder = 8; this.stage.scene.add(s); }
      const big = g === over;
      s.material.map = this.maps[finger ? 1 : 0];
      s.material.opacity = big ? 1 : 0.8;
      const size = big ? 0.72 + Math.sin(time * 7) * 0.03 : 0.5;
      s.scale.set(size * 1.69, size, 1);
      s.position.set(this.stage.x(g.x), TALL[g.type] + (big ? 0.1 : 0), this.stage.x(g.y));
      s.visible = true;
    });
    for (const s of this.signs.slice(list.length)) s.visible = false;
  }
}

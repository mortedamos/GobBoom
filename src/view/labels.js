// The labels on the giant drinks around the tabletop: a design for each, with the name from
// DRINKS worked in. Each is painted three times round, so that one always faces the camera.
export const LABEL = { w: 2049, h: 720 };
const W = LABEL.w / 3;
const H = LABEL.h;
const INK = '#2a1c30';
const TAU = Math.PI * 2;

// Every design draws one panel, W by H, with 0 across at its middle. What reaches the sides
// has to meet the next panel there.
const fill = (c, color, draw) => { c.fillStyle = color; c.beginPath(); draw(c); c.fill(); };
const ink = (c, color, wide, draw) => { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); draw(c); c.stroke(); };
const both = (c, color, wide, draw) => { fill(c, color, draw); ink(c, INK, wide, draw); };
const all = (c, color) => { c.fillStyle = color; c.fillRect(-W / 2 - 1, 0, W + 2, H); };
const bands = (c, tall, color, line) => { for (const y of [0, H - tall]) { c.fillStyle = color; c.fillRect(-W / 2 - 1, y, W + 2, tall); c.fillStyle = line; c.fillRect(-W / 2 - 1, y ? y - 12 : tall, W + 2, 12); } };
const star = (x, y, r, n, inner, turn = 0) => (c) => { for (let i = 0; i < n * 2; i++) { const a = turn + (i / (n * 2)) * TAU; const q = i % 2 ? r * inner : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); };
const round = (x, y, r, s = 1) => (c) => c.ellipse(x, y, r, r * s, 0, 0, TAU);
const shape = (...points) => (c) => { points.forEach((p, i) => (p.length > 2 ? c.bezierCurveTo(...p) : c[i ? 'lineTo' : 'moveTo'](...p))); c.closePath(); };
const at = (c, x, y, turn, scale, draw) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(scale, scale); draw(); c.restore(); };

function words(c, text, x, y, size, color, { most = 590, edge = INK, wide = 24, turn = 0, lean = 0, font = '"Lilita One", sans-serif', shade = null } = {}) {
  c.save();
  c.translate(x, y); c.rotate(turn); c.transform(1, 0, lean, 1, 0, 0);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.font = `${size}px ${font}`;
  c.font = `${Math.floor(size * Math.min(1, most / c.measureText(text).width))}px ${font}`;
  if (shade) { c.fillStyle = c.strokeStyle = shade; c.lineWidth = wide; c.strokeText(text, 9, 11); c.fillText(text, 9, 11); }
  if (wide) { c.strokeStyle = edge; c.lineWidth = wide; c.strokeText(text, 0, 0); }
  c.fillStyle = color; c.fillText(text, 0, 0);
  c.restore();
}

const DESIGNS = {
  // Black and gold: a goblet running over, under more of the same.
  gold(c, a, b) {
    all(c, '#2b1d3a');
    for (let i = 0; i < 24; i += 2) fill(c, '#4a3152', (k) => { const [p, q] = [i, i + 1].map((n) => (n / 24) * TAU); k.moveTo(0, 215); k.lineTo(Math.cos(p) * 335, 215 + Math.sin(p) * 335); k.lineTo(Math.cos(q) * 335, 215 + Math.sin(q) * 335); });
    c.fillStyle = '#e8b02c'; c.fillRect(-W / 2 - 1, H - 44, W + 2, 44); c.fillStyle = '#fff0a8'; c.fillRect(-W / 2 - 1, H - 56, W + 2, 12);
    const runs = [[-306, 96], [-248, 176], [-190, 78], [190, 118], [248, 206], [306, 84]];
    both(c, '#f0b428', 12, (k) => { k.moveTo(-W / 2 - 20, -20); k.lineTo(-W / 2 - 20, 46); for (const [x, y] of runs) { k.lineTo(x - 26, 46); k.lineTo(x - 21, y); k.arc(x, y, 21, Math.PI, 0, true); k.lineTo(x + 26, 46); } k.lineTo(W / 2 + 20, 46); k.lineTo(W / 2 + 20, -20); k.closePath(); });
    c.lineCap = 'round';
    for (const [x, y] of runs) ink(c, '#fff0a8', 7, (k) => { k.moveTo(x - 9, 40); k.lineTo(x - 9, y - 6); });
    const coin = (x, y, r) => { both(c, '#f0b428', 9, round(x, y, r)); ink(c, '#fff0a8', 7, round(x, y, r * 0.62)); };
    for (const [x, y, r] of [[-168, 332, 36], [172, 330, 38], [-104, 344, 40], [108, 346, 38]]) coin(x, y, r);
    both(c, '#d3d8e4', 11, shape([-20, 236], [20, 236], [18, 300, 30, 330, 78, 350], [-78, 350], [-30, 330, -18, 300, -20, 236]));
    both(c, '#d3d8e4', 11, shape([-108, 112], [-104, 210, -60, 252, 0, 252], [60, 252, 104, 210, 108, 112]));
    fill(c, '#ffffff', shape([-78, 150], [-72, 192, -56, 212, -40, 222], [-52, 196, -56, 176, -56, 150]));
    both(c, '#4fc3e8', 7, shape([0, 176], [26, 204], [0, 234], [-26, 204]));
    both(c, '#ffc52e', 11, shape([-116, 112], [-100, 82, -80, 92, -66, 70], [-54, 96, -30, 92, -14, 52], [2, 92, 26, 90, 44, 62], [58, 94, 92, 80, 116, 112], [116, 142, 98, 132, 96, 166], [92, 190, 70, 186, 70, 160], [70, 128, 30, 134, 0, 134], [-24, 134, -30, 138, -34, 152], [-42, 168, -58, 162, -60, 142], [-68, 128, -110, 140, -116, 112]));
    words(c, a, 0, 502, 150, '#fff0a8', { edge: '#120b1a' });
    words(c, b, 0, 652, 178, '#ffc52e', { edge: '#120b1a' });
  },
  // A comic-book bang.
  boom(c, a, b) {
    all(c, '#ffcf2e');
    for (let y = 0; y < 19; y++) for (let x = 0; x < 17; x++) fill(c, '#f79a1e', round(-W / 2 + (x + (y % 2) / 2 + 0.25) * (W / 17), y * 40, 4 + Math.abs(y - 9) * 1.1));
    both(c, '#e0322a', 14, star(0, 350, 334, 15, 0.76, 0.1));
    fill(c, '#ff8a1e', star(0, 350, 274, 13, 0.78));
    fill(c, '#fff3c4', star(0, 350, 215, 11, 0.76, 0.2));
    both(c, '#34303f', 12, round(0, 195, 100)); both(c, '#e8b02c', 10, (k) => k.roundRect(-36, 70, 72, 40, 8));
    ink(c, INK, 20, (k) => { k.moveTo(0, 76); k.quadraticCurveTo(20, 28, 74, 48); }); ink(c, '#f3e2b8', 9, (k) => { k.moveTo(0, 76); k.quadraticCurveTo(20, 28, 74, 48); });
    both(c, '#ffe14d', 7, star(92, 52, 44, 8, 0.5)); fill(c, '#8a859c', round(-56, 146, 20, 0.7));
    for (const s of [-1, 1]) { fill(c, '#fff6df', shape([s * 10, 196], [s * 14, 160, s * 50, 142, s * 64, 152], [s * 66, 190, s * 30, 208, s * 10, 196])); fill(c, '#e0322a', round(s * 32, 180, 9)); }
    fill(c, '#fff6df', shape([-62, 214], [-30, 236, 30, 236, 62, 214], [44, 276, -44, 276, -62, 214]));
    for (const x of [-24, 0, 24]) ink(c, '#34303f', 6, (k) => { k.moveTo(x, 224); k.lineTo(x, 266); });
    words(c, a.toUpperCase(), 0, 455, 190, '#ffffff', { turn: -0.09, shade: '#8a1a1a', wide: 30, most: 610 });
    words(c, b.toUpperCase(), 14, 632, 176, '#ffe14d', { turn: -0.09, shade: '#8a1a1a', wide: 30, most: 470 });
  },
  // An apple in a great hurry.
  cider(c, a, b) {
    all(c, '#d9f29a');
    for (let i = 0; i < 9; i++) { const x = -W / 2 + (i / 9) * W; fill(c, i % 3 === 0 ? '#7cc142' : '#bfe573', shape([x, 0], [x + W / 18, 0], [x + W / 18 - W / 3, H], [x - W / 3, H])); fill(c, i % 3 === 0 ? '#7cc142' : '#bfe573', shape([x + W, 0], [x + W + W / 18, 0], [x + W + W / 18 - W / 3, H], [x + W - W / 3, H])); }
    for (const [x, y, l] of [[-300, 130, 130], [-320, 200, 165], [-290, 270, 120]]) ink(c, '#ffffff', 18, (k) => { k.lineCap = 'round'; k.moveTo(x, y); k.lineTo(x + l, y); });
    c.lineCap = c.lineJoin = 'round';
    // Long bendy legs, one stretched out in front and the other kicked up behind.
    const limb = (wide, ...p) => ink(c, INK, wide, (k) => { k.moveTo(p[0], p[1]); k.bezierCurveTo(...p.slice(2)); });
    const shoe = (x, y, turn) => at(c, x, y, turn, 1, () => {
      both(c, '#e0322a', 8, shape([-20, -12], [-30, 8, -30, 24, -24, 32], [66, 32], [76, 12, 54, 2, 34, 0], [20, -2, 16, -10, 14, -16]));
      both(c, '#ffffff', 7, (k) => k.roundRect(-29, 27, 102, 15, 7));
      ink(c, '#ffffff', 6, (k) => { k.moveTo(22, 6); k.lineTo(14, 18); k.moveTo(36, 8); k.lineTo(29, 20); });
    });
    limb(17, 2, 285, -10, 352, -84, 352, -146, 304);
    limb(17, 62, 285, 92, 332, 142, 306, 178, 352);
    shoe(-150, 304, 1.25);
    shoe(180, 356, -0.3);
    limb(13, -92, 200, -150, 196, -158, 246, -126, 262); both(c, '#ffffff', 7, round(-122, 264, 17));
    both(c, '#d8343f', 13, shape([30, 100], [90, 55, 185, 90, 165, 200], [150, 290, 80, 325, 30, 298], [-20, 325, -90, 290, -105, 200], [-125, 90, -30, 55, 30, 100]));
    fill(c, '#ff8a7a', round(-48, 150, 26, 1.4)); ink(c, INK, 15, (k) => { k.moveTo(30, 104); k.quadraticCurveTo(28, 62, 4, 42); });
    both(c, '#4f9a3a', 9, shape([34, 74], [60, 18, 120, 22, 142, 40], [110, 82, 66, 88, 34, 74]));
    for (const x of [58, 112]) { both(c, '#ffffff', 7, round(x, 175, 23, 1.2)); fill(c, INK, round(x + 9, 178, 10)); }
    fill(c, '#7a1420', shape([54, 214], [70, 222, 104, 222, 122, 210], [120, 262, 62, 268, 54, 214])); fill(c, '#ff8a7a', round(88, 244, 16, 0.55));
    limb(13, 122, 246, 160, 282, 206, 262, 204, 226); both(c, '#ffffff', 7, round(204, 218, 17));
    words(c, a, 4, 520, 160, '#ffffff', { lean: -0.24, edge: '#2f5a24', wide: 26, most: 560 });
    words(c, b, 4, 672, 172, '#ffe14d', { lean: -0.24, edge: '#2f5a24', wide: 26 });
  },
  // A fight poster, and the champion on it.
  punch(c, a, b) {
    all(c, '#ff6fb0');
    fill(c, '#7a2f8f', shape([0, 0], [W / 2 + 1, 0], [W / 2 + 1, H], [0, H]));
    both(c, '#ffe14d', 12, star(0, 208, 196, 16, 0.8));
    for (const s of [-1, 1]) {
      both(c, '#8fcf4f', 11, shape([s * 74, 150], [s * 130, 96, s * 200, 78, s * 238, 62], [s * 226, 130, s * 160, 190, s * 84, 206]));
      fill(c, '#e88aa0', shape([s * 100, 158], [s * 140, 120, s * 180, 104, s * 206, 94], [s * 190, 130, s * 150, 164, s * 100, 180]));
    }
    both(c, '#8fcf4f', 12, shape([0, 62], [84, 62, 112, 122, 104, 190], [98, 256, 48, 296, 0, 296], [-48, 296, -98, 256, -104, 190], [-112, 122, -84, 62, 0, 62]));
    both(c, '#e0286a', 9, shape([-106, 128], [-60, 108, 60, 108, 106, 128], [106, 98], [60, 72, -60, 72, -106, 98]));
    for (const s of [-1, 1]) {
      both(c, '#ffffff', 7, round(s * 42, 170, 25, 0.92)); fill(c, INK, round(s * 36, 174, 9));
      ink(c, INK, 14, (k) => { k.lineCap = 'round'; k.moveTo(s * 14, 158); k.lineTo(s * 72, 136); });
    }
    both(c, '#7ab83e', 7, shape([-16, 184], [-30, 216, -18, 226, 0, 226], [18, 226, 30, 216, 16, 184]));
    both(c, '#ffffff', 7, shape([-50, 238], [-20, 250, 20, 250, 50, 238], [38, 276, -38, 276, -50, 238]));
    ink(c, INK, 5, (k) => { for (const x of [-18, 0, 18]) { k.moveTo(x, 246); k.lineTo(x, 266); } });
    // Gloves up.
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 168, 282); c.scale(s, 1); c.rotate(0.22);
      both(c, '#ffffff', 10, (k) => k.roundRect(-44, 58, 92, 48, 10));
      both(c, '#e0322a', 12, shape([-52, 66], [-86, 10, -78, -76, 2, -80], [84, -82, 92, 6, 54, 66]));
      both(c, '#e0322a', 10, shape([-40, 34], [-92, 34, -98, -30, -62, -34], [-32, -34, -22, -4, -14, 14]));
      ink(c, '#ff9a8a', 11, (k) => { k.lineCap = 'round'; k.arc(6, -10, 46, -1.3, -0.3); });
      c.restore();
    }
    for (const [x, y] of [[-296, 50], [296, 50]]) both(c, '#ffffff', 6, star(x, y, 30, 5, 0.45));
    both(c, '#fff6df', 12, shape([-326, 412], [326, 386], [318, 532], [-318, 554]));
    words(c, a.toUpperCase(), 0, 518, 122, '#e0286a', { turn: -0.037, wide: 0, most: 580 });
    words(c, b.toUpperCase(), 0, 688, 168, '#ffe14d', { wide: 30, most: 560 });
  },
  // Riveted iron, with a shield standing in the flames.
  stout(c, a, b) {
    all(c, '#3b3544');
    for (let i = 0; i < 7; i++) { const x = -W / 2 + (i + 0.5) * (W / 7); for (const [tall, wide, color] of [[330, 78, '#c8321e'], [235, 60, '#ff7a1e'], [140, 42, '#ffd34d']]) { const t = tall * (i % 2 ? 0.76 : 1); fill(c, color, shape([x - wide, H], [x - wide, H - t * 0.5, x - wide * 0.1, H - t * 0.55, x + wide * 0.2, H - t], [x + wide * 0.35, H - t * 0.6, x + wide, H - t * 0.4, x + wide, H])); } }
    for (const y of [0, H - 58]) { c.fillStyle = '#7d8598'; c.fillRect(-W / 2 - 1, y, W + 2, 58); c.fillStyle = INK; c.fillRect(-W / 2 - 1, y ? y - 9 : 58, W + 2, 9); for (let i = 0; i < 7; i++) both(c, '#c5ccd8', 6, round(-W / 2 + (i + 0.5) * (W / 7), y + 29, 14)); }
    const shield = (g) => shape([-215 + g, 92 + g], [-120, 112 + g, -60, 100 + g, 0, 84 + g], [60, 100 + g, 120, 112 + g, 215 - g, 92 + g], [235 - g, 340, 150 - g, 510 - g, 0, 592 - g * 1.2], [-150 + g, 510 - g, -235 + g, 340, -215 + g, 92 + g]);
    both(c, '#d3a03c', 14, shield(0)); both(c, '#54406e', 9, shield(28));
    ink(c, INK, 32, (k) => k.arc(74, 218, 38, -1.4, 1.4)); ink(c, '#a86a3c', 15, (k) => k.arc(74, 218, 38, -1.4, 1.4));
    both(c, '#8a5430', 10, shape([-76, 158], [76, 158], [66, 292], [-66, 292]));
    for (const x of [-26, 24]) ink(c, '#5d3620', 6, (k) => { k.moveTo(x * 1.1, 170); k.lineTo(x, 286); });
    both(c, '#c5ccd8', 7, shape([-71, 246], [71, 246], [69, 268], [-69, 268]));
    both(c, '#fff6df', 9, shape([-84, 176], [-112, 146, -84, 116, -58, 126], [-46, 98, -4, 96, 10, 116], [40, 98, 74, 112, 72, 134], [104, 138, 100, 178, 78, 180], [56, 186, 52, 168, 36, 172], [32, 182, 34, 218, 16, 218], [-2, 218, 2, 184, -8, 176], [-30, 170, -54, 190, -84, 176]));
    words(c, a, 0, 418, 132, '#fff6df', { most: 540 });
    words(c, b, 0, 544, 140, '#c9a6ff', { most: 320 });
  },
  // Honeycomb, a bee and a very big heart.
  mead(c, a, b) {
    all(c, '#ffd766');
    const [across, tall] = [W / 6, 100];
    for (let y = -1; y < 9; y++) for (let x = -1; x < 7; x++) { const [cx, cy] = [-W / 2 + (x + (y & 1 ? 0.5 : 0)) * across, y * tall]; const cell = (k) => { for (let i = 0; i < 6; i++) k.lineTo(cx + Math.sin((i / 6) * TAU) * across * 0.577, cy - Math.cos((i / 6) * TAU) * tall * 0.667); k.closePath(); }; fill(c, (x * 5 + y * 3 + 60) % 4 ? '#ffc93e' : '#f7a823', cell); ink(c, '#fff0b8', 9, cell); }
    both(c, '#d8343f', 15, shape([0, 398], [-300, 235, -262, 30, -120, 42], [-52, 46, -14, 84, 0, 128], [14, 84, 52, 46, 120, 42], [262, 30, 300, 235, 0, 398]));
    fill(c, '#ff8a90', round(-138, 120, 40, 0.75));
    at(c, 26, 236, -0.2, 1.15, () => {
      for (const [x, t] of [[-6, -0.5], [38, 0.35]]) { c.save(); c.translate(x, -46); c.rotate(t); both(c, '#eaf6ff', 8, round(0, -34, 28, 1.6)); c.restore(); }
      both(c, '#ffd23e', 11, round(0, 0, 78, 0.68));
      c.save(); c.beginPath(); c.ellipse(0, 0, 73, 48, 0, 0, TAU); c.clip(); for (const x of [-8, 34]) { c.fillStyle = INK; c.fillRect(x, -60, 20, 120); } c.restore();
      fill(c, INK, round(-46, -8, 8)); ink(c, INK, 7, (k) => k.arc(-46, 8, 15, 0.4, 2.6));
    });
    both(c, '#a8242f', 10, shape([-338, 452], [-220, 440], [-220, 610], [-338, 622], [-300, 536])); both(c, '#a8242f', 10, shape([338, 452], [220, 440], [220, 610], [338, 622], [300, 536]));
    both(c, '#fff6df', 12, shape([-276, 424], [-100, 396, 100, 396, 276, 424], [276, 668], [100, 640, -100, 640, -276, 668]));
    words(c, a, 0, 520, 134, '#d8343f', { most: 480, wide: 0 });
    words(c, b, 0, 627, 122, '#8a4a1e', { most: 480, wide: 0 });
  },
  // Old-fashioned medicine, with the trow himself.
  trow(c, a, b) {
    all(c, '#e4dcf4');
    bands(c, 40, '#4f3a80', '#c9a6ff');
    for (const g of [0, 16]) ink(c, '#4f3a80', g ? 4 : 10, (k) => k.roundRect(-W / 2 + 26 + g, 74 + g, W - 52 - g * 2, H - 148 - g * 2, 34));
    both(c, '#a78fdc', 12, round(0, 232, 146)); ink(c, '#ffe07a', 9, round(0, 232, 126));
    // His sack, his ears, and him in his hood with leaves in it.
    both(c, '#9a8a55', 11, shape([60, 180], [120, 130, 206, 170, 204, 262], [204, 336, 130, 362, 70, 340]));
    for (const [x, y] of [[136, 206], [170, 250], [146, 304]]) both(c, '#ffcf3e', 7, round(x, y, 17));
    for (const s of [-1, 1]) {
      both(c, '#7f9a88', 11, shape([s * 66, 204], [s * 110, 150, s * 176, 130, s * 218, 128], [s * 206, 190, s * 150, 244, s * 74, 256]));
      fill(c, '#d99aa0', shape([s * 92, 210], [s * 130, 172, s * 160, 158, s * 188, 152], [s * 172, 188, s * 136, 220, s * 92, 232]));
    }
    both(c, '#6b4550', 12, shape([-150, 374], [-140, 318, -104, 312, -100, 270], [-116, 170, -70, 112, 0, 104], [70, 112, 116, 170, 100, 270], [104, 312, 140, 318, 150, 374], [60, 392, -60, 392, -150, 374]));
    both(c, '#7f9a88', 10, shape([0, 160], [62, 160, 82, 206, 78, 250], [72, 304, 34, 322, 0, 322], [-34, 322, -72, 304, -78, 250], [-82, 206, -62, 160, 0, 160]));
    both(c, '#e8b02c', 8, round(0, 346, 17));
    for (const [x, y, t] of [[-74, 132, -0.9], [-40, 110, -0.5], [0, 100, 0], [40, 110, 0.5], [74, 132, 0.9]]) at(c, x, y, t, 1, () => both(c, '#7fa84a', 7, shape([0, 22], [-26, 8, -16, -22, 0, -36], [16, -22, 26, 8, 0, 22])));
    for (const s of [-1, 1]) { both(c, '#ffffff', 7, round(s * 34, 232, 21)); fill(c, INK, round(s * 31, 235, 10)); }
    both(c, '#6d8876', 7, round(0, 262, 17, 0.8)); c.lineCap = 'round'; ink(c, INK, 8, (k) => k.arc(0, 266, 34, 0.45, 2.7));
    words(c, a, 0, 502, 148, '#4f3a80', { most: 480, wide: 14, edge: '#ffffff' });
    words(c, b, 0, 590, 108, '#3f8a5c', { most: 440, wide: 14, edge: '#ffffff' });
    words(c, 'Fetches gold!', 0, 622, 34, '#4f3a80', { wide: 0, font: 'Georgia, serif', lean: -0.2 });
  },
};
// For a drink that hasn't got one yet.
const PLAIN = (c, a, b) => { all(c, '#fff3d6'); words(c, a, 0, 330, 200, '#ffffff'); words(c, b, 0, 550, 200, '#ffe9a8'); };

export function paintLabel(c, id, { name }) {
  const cut = name.lastIndexOf(' ');
  for (let k = 0; k < 3; k++) {
    c.save();
    c.beginPath(); c.rect(W * k, 0, W, H); c.clip();
    c.translate(W * (k + 0.5), 0);
    if (DESIGNS[id]) DESIGNS[id](c, name.slice(0, cut), name.slice(cut + 1)); else PLAIN(c, name.slice(0, cut), name.slice(cut + 1));
    c.restore();
  }
}

// Figuras hechas de bloques. Cada una es una lista de [x, y, z, color, capa].
export const C = { teal: '#29c5a7', deep: '#0b6f63', yellow: '#f5c451', ink: '#10262f', white: '#ffffff', mint: '#a8eadd', grey: '#5c717a' };
export const MAX = 1300;

// Recorre una caja, guarda lo que `at` pinta y descarta los bloques que nadie ve.
function carve([x0, x1], [y0, y1], [z0, z1], at) {
  const cells = new Map(), key = (x, y, z) => `${x},${y},${z}`, out = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
    const c = at(x, y, z);
    if (c) cells.set(key(x, y, z), [x, y, z, c]);
  }
  for (const b of cells.values()) {
    const [x, y, z] = b;
    const hidden = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([i, j, k]) => cells.has(key(x + i, y + j, z + k)));
    if (!hidden) out.push(b);
  }
  return out;
}

const segment = (px, py, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};

export function mark(body, dot) {
  const v = 1.85, pts = [[12, 18], [20, 46], [32, 26], [44, 46], [52, 18]];
  return carve([-15, 15], [-14, 16], [-3, 3], (x, y, z) => {
    const X = 32 + x * v, Y = 28 - y * v;
    if (Math.hypot(X - 54, Y - 5, z * v) < 6.2) return dot;
    if (z < -2 || z > 1) return;
    for (let i = 0; i < 4; i++) if (segment(X, Y, pts[i], pts[i + 1]) < 4.1) return body;
  });
}

export const heart = () => carve([-13, 13], [-13, 13], [-7, 7], (x, y, z) => {
  const X = x / 10.6, Y = (y + 1) / 10.6, Z = z / 9.5, a = X * X + Y * Y + 2.25 * Z * Z - 1;
  if (a ** 3 - X * X * Y ** 3 - 0.1125 * Z * Z * Y ** 3 > 0) return;
  const cy = y - 1;
  const cross = (Math.abs(x) <= 1 && Math.abs(cy) <= 5) || (Math.abs(cy) <= 1 && Math.abs(x) <= 5);
  return z > 0 && cross ? C.white : C.teal;
});

export const car = () => carve([0, 27], [0, 10], [0, 11], (x, y, z) => {
  for (const wx of [6, 21]) {
    const r = Math.hypot(x - wx, y - 2.5);
    if (r < 3.1 && (z <= 1 || z >= 10)) return r < 1.3 ? C.white : C.ink;
    if (r < 3.8 && (z <= 1 || z >= 10)) return;
  }
  if (z < 1 || z > 10 || y < 2) return;
  if (y <= 5) {
    if (y === 5 && (x < 1 || x > 26)) return;
    if (x === 27 && y === 4 && (z < 4 || z > 7)) return C.yellow;
    if (x === 0 && y === 4 && (z < 4 || z > 7)) return C.yellow;
    if (y === 2) return C.ink;
    return C.teal;
  }
  const a = 5 + (y - 6) * 0.8, b = 20 - (y - 6) * 1.3;
  if (x < a || x > b || z < 2 || z > 9) return;
  if (y === 10) return C.teal;
  if (Math.abs(x - 12) < 1 && (z === 2 || z === 9)) return C.teal;
  return C.white;
});

export const bubble = () => {
  const b = carve([-13, 13], [-12, 8], [-2, 3], (x, y, z) => {
    const dx = Math.max(0, Math.abs(x) - 9), dy = Math.max(0, Math.abs(y) - 4);
    if (z === 3) return [-7, 0, 7].some((c) => Math.hypot(x - c, y) < 2.3) ? C.yellow : undefined;
    if (Math.hypot(dx, dy) <= 4.3) return C.teal;
    if (y < -7 && y >= -12 && x <= -4 && x >= -10 - (y + 7) * 0.2 && x - -10 < y + 14) return C.teal;
  });
  return b;
};

export function text(str, body, accent, limit = MAX) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), q = 8;
  const clean = str.trim();
  let lines = [clean];
  if (clean.length > (innerWidth < 700 ? 4 : 7) && clean.includes(' ')) {
    const mid = clean.length / 2, cut = [...clean.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    lines = [clean.slice(0, cut), clean.slice(cut + 1)];
  }
  for (let h = clean.length < 3 ? 22 : 17; h >= 7; h--) {
    const font = `800 ${(h / 0.72) * q}px Anybody, "Arial Black", sans-serif`;
    g.font = font;
    const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) / q) + 2, lh = Math.ceil(h * 1.45), H = lh * lines.length + 6;
    cv.width = w * q; cv.height = H * q;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => g.fillText(l, (w * q) / 2, (h * 1.25 + i * lh) * q));
    const px = g.getImageData(0, 0, cv.width, cv.height).data, out = [], depth = clean.length < 5 ? 3 : 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = 0; j < q; j += 2) for (let i = 0; i < q; i += 2) sum += px[((y * q + j) * w * q + x * q + i) * 4 + 3];
      if (sum / 16 > 118) for (let z = 0; z < depth; z++) out.push([x, -y, z, z === depth - 1 ? body : accent]);
    }
    if (out.length && out.length <= limit) return out;
  }
  return [];
}

export const layers = () => {
  const out = [], W = 15, D = 11;
  const slab = (l, col) => { for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) { const corner = (x === 0 || x === W - 1) && (z === 0 || z === D - 1); if (!corner) out.push([x, 0, z, col, l]); } };
  const bump = (l, x0, x1, z0, z1, col, y = 1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push([x, y, z, col, l]); };
  slab(3, C.teal); // app: avisos y botones
  bump(3, 2, 12, 2, 4, C.white); bump(3, 2, 6, 7, 8, C.yellow); bump(3, 8, 12, 7, 8, C.white);
  slab(2, C.ink); // pantalla del equipo: menú y filas
  bump(2, 1, 2, 1, 9, C.teal); bump(2, 5, 13, 2, 2, C.white); bump(2, 5, 13, 5, 5, C.white); bump(2, 5, 10, 8, 8, C.yellow);
  slab(1, C.yellow); // reglas: llaves en cuadrícula
  for (const x of [2, 5, 9, 12]) for (const z of [2, 5, 8]) bump(1, x, x, z, z, C.ink);
  slab(0, C.deep); // datos: tres cilindros
  for (const cx of [2, 7, 12]) for (let x = cx - 1; x <= cx + 1; x++) for (let z = 4; z <= 6; z++) for (let y = 1; y <= 2; y++) out.push([x, y, z, y === 2 ? C.mint : C.teal, 0]);
  return out;
};

export const cloud = () => carve([-14, 14], [-6, 10], [-6, 6], (x, y, z) =>
  y >= -5 && [[-7, -1, 5.4], [0, 3, 6.9], [7.5, -0.5, 5.8], [0, -2, 5.6]].some(([a, b, r]) => Math.hypot(x - a, y - b, z * 1.15) < r) ? C.teal : undefined);

export const computer = () => carve([-13, 13], [-13, 9], [-2, 2], (x, y, z) => {
  if (y >= -7) {
    if (z < -1 || z > 0 || (Math.abs(x) === 13 && (y === 9 || y === -7))) return;
    if (z === -1 || Math.abs(x) > 11 || y > 7 || y < -5) return C.white;
    if (x < -8) return C.teal;
    return y % 3 === 0 && x > -6 && x < (y === 0 ? 5 : 9) ? C.yellow : C.ink;
  }
  if (y > -12) return Math.abs(x) < 2 && Math.abs(z) < 2 ? C.white : undefined;
  return Math.abs(x) < 7 && y === -12 ? C.white : undefined;
});

export const stairs = () => carve([0, 47], [0, 11], [0, 6], (x, y) => {
  const s = Math.floor(x / 12);
  return x % 12 < 11 && y <= 2 + s * 3 ? 'step' + s : undefined;
});

// Dibujos planos de 1 letra por bloque, con relieve al frente.
const bitmap = (rows, key, depth = 3) => rows.flatMap((r, y) => [...r].flatMap((ch, x) => {
  if (!key[ch]) return [];
  const [front, side = front, up = 0] = key[ch];
  return Array.from({ length: depth + up }, (_, z) => [x, -y, z, z >= depth - 1 ? front : side]);
}));

export const calendar = () => {
  const rows = [];
  for (let y = 0; y < 18; y++) {
    let r = '';
    for (let x = 0; x < 21; x++) {
      const edge = x === 0 || x === 20 || y === 17, day = y > 5 && y < 16 && (y - 6) % 4 < 2 && x > 1 && x < 19 && (x - 2) % 5 < 3;
      if (y < 4) r += (x === 5 || x === 15) && y < 2 ? 'w' : y ? 't' : ' ';
      else r += edge ? 'w' : day ? ((x + y * 3) % 11 === 1 ? 't' : (x - 2) / 5 < 1 && y < 9 ? 'i' : (x - 2) / 5 >= 2 && (x - 2) / 5 < 3 && y > 13 ? 'i' : 'd') : 'w';
    }
    rows.push(r);
  }
  return bitmap(rows, { w: [C.white], t: [C.teal, C.deep, 1], i: [C.ink, C.white, 1], d: [C.mint, C.white, 1] }, 2);
};

const phone = () => carve([-7, 7], [-13, 13], [-1, 1], (x, y, z) => {
  if (Math.abs(x) === 7 && Math.abs(y) === 13) return;
  if (z < 1 || Math.abs(x) > 5 || Math.abs(y) > 11) return C.white;
  if (y > 6) return C.teal;
  if (y < -6 && y > -10 && Math.abs(x) < 5) return C.yellow;
  return y % 4 === 1 || Math.abs(x) > 4 ? C.ink : C.mint;
});
const check = () => bitmap([
  '                 yy', '                yyyy', '               yyyyy', '              yyyyy', '             yyyyy', '            yyyyy', ' yy        yyyyy', 'yyyy      yyyyy', 'yyyyy    yyyyy', ' yyyyy  yyyyy', '  yyyyyyyyyy', '   yyyyyyyy', '    yyyyyy', '     yyyy', '      yy',
], { y: [C.yellow, C.teal] }, 5);
const arrows = () => bitmap([
  '            t', '            ttt', 'ttttttttttttttttt', 'tttttttttttttttttttt', 'ttttttttttttttttt', '            ttt', '            t', '', '       y', '     yyy', '   yyyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyyyyyy', '   yyyyyyyyyyyyyyyyy', '     yyy', '       y',
], { t: [C.teal, C.deep], y: [C.yellow] }, 4);
const folder = () => bitmap([
  '  tttttttt', ' tttttttttt', 'tttttttttttttttttttttt', 'tttttttttttttttttttttt', 'tttttttttttttttttttttt', 'tttwwwwwwwwwwwwwwwwttt', 'ttttttttttttttttttttttt', 'tttwwwwwwwwwwwtttttttt', 'tttttttttttttttttttttt', 'tttyyyyyyytttttttttttt', 'tttyyyyyyytttttttttttt', 'tttttttttttttttttttttt', 'tttttttttttttttttttttt', ' tttttttttttttttttttt',
], { t: [C.teal, C.deep], w: [C.white, C.deep, 1], y: [C.yellow, C.deep, 1] }, 3);
export const steps = [phone, check, arrows, folder];
export const modes = [computer, cloud, phone];

// Estante bajo la galería.
export const shelf = () => { const out = []; for (let x = 0; x < 72; x++) for (let z = 0; z < 6; z++) for (let y = 0; y < 2; y++) if (y || z === 5) out.push([x, y, z, (x + (y ? 0 : 3)) % 12 < 6 ? C.ink : C.teal]); return out; };

// El nombre sobre una base: una pieza de color por cada módulo elegido.
export function build(name, mods) {
  const base = mods.length * 4 * 2 * 4, letters = text(name, C.white, C.yellow, MAX - base);
  if (!mods.length || !letters.length) return letters;
  const xs = letters.map((b) => b[0]), ys = letters.map((b) => b[1]), mid = (Math.min(...xs) + Math.max(...xs)) / 2, low = Math.min(...ys) - 3;
  const tints = [C.ink, C.yellow, C.white, C.deep, C.mint, C.ink];
  mods.forEach((m, i) => { for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) for (let z = -1; z < 3; z++) letters.push([Math.round(mid - mods.length * 2.5 + i * 5 + x), low - y, z, tints[m]]); });
  return letters;
}

export const pile = (n, back) => {
  const side = Math.max(4, Math.ceil(Math.cbrt(n) * 1.05)), out = [];
  for (let i = 0; i < n; i++) out.push([i % side, Math.floor(i / (side * side)), Math.floor(i / side) % side, i >= n - back ? C.yellow : C.teal]);
  return out;
};

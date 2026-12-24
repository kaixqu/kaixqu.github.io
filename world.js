/* The small house that stays next to the text on the whole page: a WebGL 2 scene with no libraries, models or textures.
   Everything is generated here. Each thing you can ask the robot to do is a toy version of a paper. */
(function () {
  'use strict';
  const root = document.querySelector('.world'), cv = root && root.querySelector('canvas');
  if (!cv) return;
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) {                                                                       // no 3D: a still picture, and the buttons only explain
    root.classList.add('nogl');
    document.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => { root.querySelector('.about').innerHTML = root.querySelector('template[data-about=' + b.dataset.ask + ']').innerHTML; }));
    return;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { sin, cos, abs, min, max, hypot, atan2, PI, exp, floor, random, sign, pow } = Math;
  const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => atan2(sin(a), cos(a));
  const ease = (v, to, k, dt) => v + (to - v) * (1 - exp(-k * dt));

  /* ---------- matrices (column major) ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RX = a => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1];
  const RY = a => [cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1];
  const RZ = a => [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const chain = (...m) => m.reduce(mul);

  /* ---------- shapes ---------- */
  const verts = [], idx = []; let X = null;
  const rgb = {}, hex = h => rgb[h] || (rgb[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const next = () => verts.length / 10;
  function vert(x, y, z, a, b, c, col, k) {
    if (X) { const m = X; verts.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c); }
    else verts.push(x, y, z, a, b, c);
    verts.push(col[0], col[1], col[2], k || 0);
  }
  const at = (m, f) => { const old = X; X = old ? mul(old, m) : m; f(); X = old; };
  const part = f => { const s = idx.length; f(); return { s: s, n: idx.length - s }; };
  // Box with bevelled edges. (x, z) is the centre and y the bottom.
  function box(x, y, z, w, h, d, color, b = 0.025, k = 0) {
    const c = hex(color), e = next(); b = min(b, w / 2, h / 2, d / 2);
    for (let a = 0; a < 3; a++) for (let i = 0; i < 8; i++) {
      const p = i & 1 ? 1 : -1, q = i & 2 ? 1 : -1, r = i & 4 ? 1 : -1;
      vert(x + p * (w / 2 - (a === 0 ? 0 : b)), y + h / 2 + q * (h / 2 - (a === 1 ? 0 : b)), z + r * (d / 2 - (a === 2 ? 0 : b)), a === 0 ? p : 0, a === 1 ? q : 0, a === 2 ? r : 0, c, k);
    }
    const id = (a, i) => e + a * 8 + i, quad = (p, q, r, s) => idx.push(p, q, r, p, r, s);
    for (let a = 0; a < 3; a++) {
      const A = 1 << a, B = (a + 1) % 3, u = 1 << B, v = 1 << (a + 2) % 3;
      for (const s of [0, A]) { quad(id(a, s), id(a, s + u), id(a, s + u + v), id(a, s + v)); for (const t of [0, u]) quad(id(a, s + t), id(a, s + t + v), id(B, s + t + v), id(B, s + t)); }
    }
    for (let i = 0; i < 8; i++) idx.push(id(0, i), id(1, i), id(2, i));
  }
  // Rounded blob: e = 1 is an ellipsoid, smaller e is boxier.
  const sp = (v, e) => sign(v) * pow(abs(v), e);
  function blob(x, y, z, rx, ry, rz, color, e = 1, k = 0, U = 18, V = 12) {
    const c = hex(color), s = next();
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const p = -PI / 2 + PI * j / V, q = 2 * PI * i / U, cp = max(0, cos(p)), sq = sin(p);
      const nx = sp(cp, 2 - e) * sp(cos(q), 2 - e) / rx, ny = sp(sq, 2 - e) / ry, nz = sp(cp, 2 - e) * sp(sin(q), 2 - e) / rz, l = hypot(nx, ny, nz) || 1;
      vert(x + rx * sp(cp, e) * sp(cos(q), e), y + ry * sp(sq, e), z + rz * sp(cp, e) * sp(sin(q), e), nx / l, ny / l, nz / l, c, k);
      if (j < V && i < U) { const a = s + j * (U + 1) + i; idx.push(a, a + 1, a + U + 2, a, a + U + 2, a + U + 1); }
    }
  }
  // Upright cylinder or cone.
  function rod(x, y, z, r0, r1, h, color, k = 0, n = 16, open = false) {
    const c = hex(color), s = next(), l = hypot(h, r0 - r1) || 1;
    for (let i = 0; i <= n; i++) { const a = 2 * PI * i / n, p = cos(a), q = sin(a); vert(x + p * r0, y, z + q * r0, p * h / l, (r0 - r1) / l, q * h / l, c, k); vert(x + p * r1, y + h, z + q * r1, p * h / l, (r0 - r1) / l, q * h / l, c, k); if (i < n) { const b = s + i * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); } }
    if (open) return;
    for (const [yy, r, ny] of [[y, r0, -1], [y + h, r1, 1]]) { const o = next(); vert(x, yy, z, 0, ny, 0, c, k); for (let i = 0; i <= n; i++) { const a = 2 * PI * i / n; vert(x + cos(a) * r, yy, z + sin(a) * r, 0, ny, 0, c, k); if (i < n) idx.push(o, o + i + 1, o + i + 2); } }
  }
  // Tube along a curve lying flat: f(t) gives [x, y, z, radius], paint(t) its colour.
  function tube(f, paint, n = 22, U = 12, k = 0) {
    const s = next(); for (let j = 0; j <= n; j++) { const t = j / n, p = f(t), a = f(max(0, t - 0.01)), b = f(min(1, t + 0.01)), dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1, c = hex(paint(t));
      for (let i = 0; i <= U; i++) { const q = i / U * 2 * PI, m = 1 - 0.07 * cos(q * 5), u = cos(q), v = sin(q); vert(p[0] - dz / l * u * p[3] * m, p[1] + v * p[3] * m, p[2] + dx / l * u * p[3] * m, -dz / l * u, v, dx / l * u, c, k); if (j < n && i < U) { const e = s + j * (U + 1) + i; idx.push(e, e + 1, e + U + 2, e, e + U + 2, e + U + 1); } } }
  }
  function tile(x0, z0, x1, z1, color, y = 0) { const c = hex(color), s = next(); vert(x0, y, z0, 0, 1, 0, c); vert(x1, y, z0, 0, 1, 0, c); vert(x1, y, z1, 0, 1, 0, c); vert(x0, y, z1, 0, 1, 0, c); idx.push(s, s + 1, s + 2, s, s + 2, s + 3); }

  /* ---------- the house ---------- */
  const HW = 10.4, HD = 8, Q = 0.1, GW = 104, GH = 80, N = GW * GH;
  const solid = new Uint8Array(N), owner = new Int16Array(N).fill(-1), items = [];   // solid: 1 blocks the view, 2 only blocks the way
  const cell = (x, z) => clamp(floor(z / Q), 0, GH - 1) * GW + clamp(floor(x / Q), 0, GW - 1);
  const inside = (x, z) => x >= 0 && z >= 0 && x < HW && z < HD;
  const roomAt = (x, z) => z < 3.4 ? (x < 3.6 ? 0 : x < 7.4 ? 1 : 2) : z < 4.6 ? 3 : x < 3.4 ? 4 : x < 7 ? 5 : 6;
  const blocks = [];                                                                       // what light cannot pass: walls
  function mark(x0, z0, x1, z1, kind, id) { if (kind === 1) blocks.push([x0, z0, x1, z1]); for (let z = z0 + Q / 2; z < z1; z += Q) for (let x = x0 + Q / 2; x < x1; x += Q) if (inside(x, z)) { solid[cell(x, z)] = kind; owner[cell(x, z)] = id; } }
  function thing(name, x, z, w, d, kind, draw) { items.push({ name: name, x: x, z: z, room: roomAt(x, z), seen: false }); mark(x - w / 2, z - d / 2, x + w / 2, z + d / 2, kind, items.length - 1); draw(x, z); }
  const WALL = '#fbf3e4', CAP = '#e9dcc4';
  function wall(x0, z0, x1, z1) { const w = max(x1 - x0, 0.12), d = max(z1 - z0, 0.12), x = (x0 + x1) / 2, z = (z0 + z1) / 2; box(x, 0, z, w, 0.58, d, WALL, 0.01); box(x, 0.58, z, w + 0.03, 0.04, d + 0.03, CAP, 0.01); mark(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 1, -1); }

  const house = part(() => {
    box(HW / 2, -0.3, HD / 2, HW + 0.7, 0.28, HD + 0.7, '#d9cbb2', 0.06);
    // floors
    const planks = (x0, z0, x1, z1, a, b, step) => { let i = 0; for (let x = x0; x < x1 - 0.01; x += step) tile(x, z0, min(x1, x + step), z1, i++ % 2 ? a : b); };
    for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) tile(i * 0.4, j * 0.425, i * 0.4 + 0.4, j * 0.425 + 0.425, (i + j) % 2 ? '#fdf8ee' : '#9fd3c9');
    planks(3.6, 0, 7.4, 3.4, '#f0dcbd', '#e9d2ae', 0.38); planks(7.4, 0, 10.4, 3.4, '#f8ddd0', '#f4d3c4', 0.375);
    planks(0, 3.4, 10.4, 4.6, '#ecd6b4', '#e5cca6', 0.4); planks(0, 4.6, 3.4, 8, '#cfd3d6', '#c7ccd0', 0.425);
    planks(3.4, 4.6, 7, 8, '#c9b6e0', '#c2aedb', 0.36); planks(7, 4.6, 10.4, 8, '#b9d7a8', '#b1d09f', 0.425);
    // outer walls: tall at the back, low in front so you can look in
    box(HW / 2, -0.02, -0.08, HW + 0.32, 1.55, 0.16, WALL, 0.02); box(-0.08, -0.02, HD / 2, 0.16, 1.55, HD, WALL, 0.02);
    box(HW / 2, -0.02, HD + 0.08, HW + 0.32, 0.16, 0.16, CAP, 0.02); box(HW + 0.08, -0.02, HD / 2, 0.16, 0.16, HD, CAP, 0.02);
    for (const x of [5.6, 8.9]) { box(x, 0.62, 0, 1.0, 0.66, 0.06, '#ffffff', 0.02); box(x, 0.67, 0.02, 0.88, 0.56, 0.05, '#9bd7f0', 0.01); box(x, 0.67, 0.04, 0.04, 0.56, 0.05, '#ffffff', 0.01); }
    for (const z of [4.0, 6.25]) { box(0, 0.62, z, 0.06, 0.66, 0.9, '#ffffff', 0.02); box(0.02, 0.67, z, 0.05, 0.56, 0.78, '#9bd7f0', 0.01); }
    // inner walls, with doors left open
    wall(0, 3.4, 2.2, 3.4); wall(3.2, 3.4, 4.2, 3.4); wall(6.6, 3.4, 7.8, 3.4); wall(8.8, 3.4, 10.4, 3.4);
    wall(3.6, 0, 3.6, 3.4); wall(7.4, 0, 7.4, 3.4);
    wall(0, 4.6, 2.3, 4.6); wall(3.3, 4.6, 3.8, 4.6); wall(4.8, 4.6, 9.0, 4.6); wall(10.0, 4.6, 10.4, 4.6);
    wall(3.4, 4.6, 3.4, 8); wall(7, 4.6, 7, 8);

    // kitchen
    thing('stove', 1.35, 0.32, 2.7, 0.62, 2, () => {
      box(1.35, 0, 0.31, 2.62, 0.56, 0.54, '#ffffff'); box(1.35, 0.56, 0.32, 2.7, 0.06, 0.62, '#8a5a3c');
      for (let i = 0; i < 4; i++) if (i !== 1) box(0.37 + i * 0.66, 0.08, 0.6, 0.56, 0.4, 0.03, '#f4eadb', 0.012);
      box(1.02, 0.06, 0.6, 0.56, 0.44, 0.04, '#3c454d', 0.02); box(1.02, 0.62, 0.32, 0.56, 0.02, 0.5, '#2b3238', 0.005);
      for (const [a, b] of [[0.9, 0.22], [1.15, 0.22], [0.9, 0.43], [1.15, 0.43]]) rod(a, 0.64, b, 0.08, 0.08, 0.012, '#e8553a', 0, 14);
      box(2.05, 0.6, 0.32, 0.5, 0.035, 0.36, '#b7c5cd', 0.01); rod(2.05, 0.62, 0.14, 0.02, 0.02, 0.2, '#93a4ad', 0, 8); box(2.05, 0.8, 0.2, 0.035, 0.03, 0.15, '#93a4ad', 0.01);
      rod(1.15, 0.65, 0.22, 0.09, 0.1, 0.12, '#3f7fd0', 0, 16);
      box(0.95, 1.05, 0.16, 1.7, 0.4, 0.3, '#ffffff'); for (const x of [0.53, 0.95, 1.37]) box(x, 1.08, 0.315, 0.38, 0.34, 0.02, '#f4eadb', 0.01);
    });
    thing('fridge', 3.2, 0.36, 0.6, 0.6, 1, (x, z) => { box(x, 0, z, 0.58, 1.3, 0.56, '#e8553a', 0.07); box(x, 0.8, z + 0.285, 0.52, 0.02, 0.01, '#b63a24', 0.002); box(x - 0.2, 0.92, z + 0.3, 0.04, 0.24, 0.04, '#ffffff', 0.015); box(x - 0.2, 0.45, z + 0.3, 0.04, 0.28, 0.04, '#ffffff', 0.015); });
    thing('table', 1.7, 2.05, 1.3, 0.7, 2, (x, z) => { box(x, 0.4, z, 1.3, 0.06, 0.7, '#f6f1e6', 0.03); for (const a of [-0.55, 0.55]) for (const b of [-0.26, 0.26]) rod(x + a, 0, z + b, 0.03, 0.035, 0.4, '#c98a57', 0, 8); });
    // living room
    box(5.5, 0, 1.95, 2.0, 0.014, 1.7, '#3f7fd0', 0.005); box(5.5, 0.006, 1.95, 1.75, 0.014, 1.45, '#5b95dd', 0.005);
    thing('tv', 4.55, 0.3, 1.1, 0.4, 2, (x, z) => { box(x, 0, z, 1.1, 0.26, 0.36, '#a86b42'); box(x, 0.3, z - 0.04, 0.9, 0.52, 0.07, '#23292e', 0.02); box(x, 0.33, z, 0.82, 0.44, 0.02, '#46606e', 0.005); });
    thing('plant', 5.65, 0.35, 0.36, 0.36, 2, plant);
    thing('sofa', 6.92, 2.1, 0.8, 1.7, 2, (x, z) => { box(x, 0.06, z, 0.78, 0.22, 1.66, '#f2b632', 0.06); box(x + 0.28, 0.1, z, 0.22, 0.52, 1.66, '#f2b632', 0.08); for (const s of [-1, 1]) { box(x - 0.02, 0.08, z + s * 0.74, 0.72, 0.34, 0.2, '#e9a91f', 0.07); box(x - 0.08, 0.24, z + s * 0.31, 0.52, 0.13, 0.58, '#ffcb55', 0.05); } });
    thing('coffee table', 5.55, 1.9, 0.5, 0.8, 2, (x, z) => { box(x, 0.2, z, 0.5, 0.05, 0.8, '#fdf8ee', 0.02); box(x, 0, z, 0.3, 0.2, 0.55, '#c98a57'); box(x, 0.25, z - 0.1, 0.18, 0.03, 0.25, '#e8553a', 0.008); });
    thing('lamp', 6.95, 0.5, 0.4, 0.4, 2, (x, z) => { rod(x, 0, z, 0.16, 0.14, 0.03, '#3c454d'); rod(x, 0.02, z, 0.018, 0.018, 1.0, '#3c454d', 0, 8); });
    for (const z of [1.2, 2.4]) { box(3.68, 0.26, z, 0.03, 0.24, 0.17, '#ffffff', 0.012); box(3.7, 0.33, z, 0.03, 0.1, 0.07, z < 2 ? '#3f7fd0' : '#f2b632', 0.01); }
    // playroom
    rod(8.95, 0, 1.75, 0.95, 0.95, 0.012, '#fff3cf', 0, 40); rod(8.95, 0, 1.75, 0.7, 0.7, 0.018, '#8fd0ec', 0, 40);
    thing('blocks', 9.75, 0.5, 0.9, 0.6, 2, (x, z) => { box(x - 0.28, 0, z, 0.24, 0.24, 0.24, '#e8553a'); box(x + 0.02, 0, z + 0.04, 0.24, 0.24, 0.24, '#3f7fd0'); at(chain(T(x - 0.12, 0.24, z), RY(0.4)), () => box(0, 0, 0, 0.24, 0.24, 0.24, '#f2b632')); at(chain(T(x + 0.32, 0, z - 0.05), RY(0.7)), () => box(0, 0, 0, 0.2, 0.2, 0.2, '#58b368')); });
    thing('tent', 8.05, 0.65, 0.95, 0.95, 2, (x, z) => { rod(x, 0, z, 0.52, 0.02, 1.05, '#fdf8ee', 0, 6); rod(x, 0.36, z, 0.355, 0.24, 0.24, '#e8553a', 0, 6, true); at(chain(T(x + 0.02, 0, z + 0.32), RX(-0.44)), () => box(0, 0.02, 0.14, 0.3, 0.42, 0.02, '#7a4a35', 0.008)); });
    thing('basket', 9.75, 2.75, 0.62, 0.62, 2, (x, z) => { rod(x, 0, z, 0.24, 0.3, 0.42, '#c98a57', 0, 22, true); rod(x, 0, z, 0.24, 0.24, 0.03, '#a86b42', 0, 22); for (const y of [0.12, 0.27]) rod(x, y, z, 0.262 + y * 0.1, 0.268 + y * 0.1, 0.045, '#fdf8ee', 0, 22, true); });
    // hall
    box(5.2, 0, 4.0, 7.2, 0.014, 0.62, '#7fb6cf', 0.005); box(5.2, 0.005, 4.0, 7.0, 0.014, 0.44, '#a9d3e4', 0.005);
    thing('plant', 0.4, 4.0, 0.4, 0.4, 2, plant); thing('drawers', 10.12, 4.0, 0.4, 0.7, 2, (x, z) => { box(x, 0, z, 0.4, 0.5, 0.66, '#8fd0ec'); rod(x, 0.5, z, 0.07, 0.05, 0.16, '#ffffff'); blob(x, 0.76, z, 0.12, 0.12, 0.12, '#e8553a'); });
    // storage, with a narrow gap between two shelves
    for (const [z0, z1] of [[4.68, 6.0], [6.5, 7.98]]) thing('shelf', 1.75, (z0 + z1) / 2, 0.4, z1 - z0, 1, (x, z) => {
      const d = z1 - z0; for (const y of [0.05, 0.4, 0.76]) box(x, y, z, 0.4, 0.04, d, '#c98a57', 0.01);
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * 0.18, 0, z + b * (d / 2 - 0.03), 0.045, 0.84, 0.045, '#8a5a3c', 0.01);
      const cols = ['#e3b27a', '#3f7fd0', '#e3b27a', '#58b368', '#e8553a', '#e3b27a']; let i = z0 > 5 ? 2 : 0;
      for (const y of [0.09, 0.44]) for (let q = z - d / 2 + 0.24; q < z + d / 2 - 0.15; q += 0.36) box(x, y, q, 0.3, 0.2 + (i % 3) * 0.035, 0.29, cols[i++ % 6], 0.02);
    });
    thing('boxes', 0.42, 7.6, 0.7, 0.6, 2, (x, z) => { box(x, 0, z, 0.6, 0.42, 0.5, '#e3b27a'); box(x, 0.42, z, 0.1, 0.004, 0.5, '#f6e3c5', 0.001); at(chain(T(x, 0.42, z), RY(0.3)), () => box(0, 0, 0, 0.36, 0.26, 0.34, '#d9a56b')); });
    // bedroom
    box(4.6, 0, 6.6, 1.3, 0.014, 1.5, '#fff3cf', 0.005);
    thing('bed', 5.98, 7.15, 1.9, 1.25, 2, (x, z) => { box(x, 0.05, z, 1.86, 0.17, 1.22, '#a86b42', 0.04); box(x, 0.18, z, 1.78, 0.16, 1.14, '#ffffff', 0.06); box(x + 0.92, 0, z, 0.08, 0.72, 1.24, '#a86b42', 0.04); });
    thing('nightstand', 6.75, 6.2, 0.36, 0.36, 2, (x, z) => { box(x, 0, z, 0.34, 0.3, 0.34, '#c98a57'); rod(x, 0.3, z, 0.05, 0.05, 0.12, '#ffffff'); rod(x, 0.4, z, 0.12, 0.07, 0.13, '#f07a5f'); });
    thing('wardrobe', 6.2, 4.9, 1.2, 0.42, 1, (x, z) => { box(x, 0, z, 1.2, 0.74, 0.4, '#fdf8ee', 0.03); for (const s of [-1, 1]) { box(x + s * 0.29, 0.06, z + 0.2, 0.54, 0.62, 0.02, '#f0b7c4', 0.01); blob(x + s * 0.06, 0.38, z + 0.22, 0.022, 0.022, 0.022, '#8a5a3c', 1, 0, 8, 6); } });
    // study
    thing('desk', 10.0, 6.55, 0.66, 1.5, 2, (x, z) => { box(x, 0.4, z, 0.66, 0.05, 1.5, '#fdf8ee', 0.02); for (const s of [-1, 1]) box(x, 0, z + s * 0.66, 0.56, 0.4, 0.06, '#c98a57'); box(x + 0.16, 0.5, z - 0.1, 0.05, 0.36, 0.62, '#23292e', 0.02); box(x + 0.13, 0.53, z - 0.1, 0.02, 0.3, 0.55, '#8fd0ec', 0.004); box(x + 0.17, 0.44, z - 0.1, 0.12, 0.07, 0.14, '#23292e', 0.01); box(x - 0.14, 0.45, z - 0.1, 0.16, 0.02, 0.42, '#c7ccd0', 0.008); rod(x - 0.05, 0.45, z + 0.5, 0.045, 0.05, 0.1, '#e8553a'); });
    thing('chair', 9.35, 6.45, 0.42, 0.42, 2, (x, z) => { rod(x, 0, z, 0.17, 0.05, 0.06, '#3c454d'); rod(x, 0.05, z, 0.025, 0.025, 0.2, '#3c454d', 0, 8); blob(x, 0.27, z, 0.21, 0.05, 0.21, '#e8553a', 0.6); blob(x - 0.18, 0.48, z, 0.04, 0.17, 0.18, '#e8553a', 0.6); });
    thing('bookshelf', 7.24, 6.1, 0.32, 1.7, 1, (x, z) => { box(x, 0, z, 0.3, 0.8, 1.7, '#a86b42'); const c = ['#e8553a', '#f2b632', '#3f7fd0', '#fdf8ee', '#58b368']; for (const y of [0.08, 0.44]) for (let i = 0; i < 13; i++) box(x + 0.13, y, z - 0.75 + i * 0.125, 0.09, 0.2 + (i * 7 % 4) * 0.025, 0.09, c[(i * 3 + (y > 0.2 ? 1 : 0)) % 5], 0.01); });
    thing('plant', 10.05, 7.65, 0.4, 0.4, 2, plant);
    thing('reading lamp', 7.38, 7.5, 0.4, 0.4, 2, (x, z) => { rod(x, 0, z, 0.16, 0.14, 0.03, '#3c454d'); rod(x, 0.02, z, 0.018, 0.018, 1.0, '#3c454d', 0, 8); });
  });
  function plant(x, z) { rod(x, 0, z, 0.12, 0.16, 0.22, '#e8553a'); for (let i = 0; i < 7; i++) at(chain(T(x, 0.2, z), RY(i * 0.9), RZ(0.28 + (i % 3) * 0.2)), () => blob(0, 0.24, 0, 0.05, 0.24, 0.085, i % 2 ? '#58b368' : '#3f9a57', 1, 0, 10, 8)); }

  /* ---------- things that move ---------- */
  const SHELL = '#ffc62e', INK = '#1c2126', BONE = '#fffaf0', JOINT = '#39424a', RED = '#e8553a', GLOW = '#ffffff', GL = 1.25, LIT = 3;   // GL: glossy plastic, LIT: status light
  const FACE = { x: 0.0956, y: 0.2155, h: 0.0735, w: 0.0672 };                      // the logo's eyes, 0.0105 to a unit: distance from the middle, height on the head, half the length, how far the arrow points back. Change both together
  const bar = (x0, y0, x1, y1) => at(chain(T((x0 + x1) / 2, (y0 + y1) / 2, 0), RZ(atan2(y1 - y0, x1 - x0) - PI / 2)), () => blob(0, 0, 0, 0.024, hypot(x1 - x0, y1 - y0) / 2 + 0.02, 0.016, GLOW, 0.7, 2, 10, 8));
  // Blanket and pillow are soft sheets: grids of points, laid anew whenever something under or on them moves.
  // Blanket rows go from the foot of the bed to its open edge (position along it, white lining or not), columns from side to side.
  const BED = { x: 5.07, z: 7.15, made: 6.18, open: 5.32, tucked: 6.05 }, CLOTH = { u: [[-2, 0], [-1, 0]], v: [-1.2, -1.1], at: 0 }, PILLOW = { x: 6.5, y: 0.345, h: 0.15, rx: 0.27, rz: 0.46, n: 26, m: 34, at: 0 }, sheet = { e: BED.made, to: BED.made, k: 0, kT: 0, key: '', body: null, head: null };
  for (let i = 0; i <= 24; i++) CLOTH.u.push([i / 24 * 0.86, 0]); for (let i = 0; i <= 4; i++) CLOTH.u.push([0.86 + i / 4 * 0.14, 1]); CLOTH.u.push([2, 1], [3, 1], [4, 1]); for (let i = 0; i <= 28; i++) CLOTH.v.push(i / 14 - 1); CLOTH.v.push(1.1, 1.2);
  const grid = (n, m, color) => { const s = next(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { vert(0, 0, 0, 0, 1, 0, color(i)); if (i + 1 < n && j + 1 < m) { const a = s + i * m + j; idx.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); } } return s; };
  // points spread evenly over the surface of a part
  function dots(p) {
    const seen = new Set(), out = [], q = i => verts.slice(i * 10, i * 10 + 3);
    for (let t = p.s; t < p.s + p.n; t += 3) { const [a, b, c] = [q(idx[t]), q(idx[t + 1]), q(idx[t + 2])], n = Math.ceil(max(hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / 0.02) || 1;
      for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { const w = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * i / n + (c[k] - a[k]) * j / n), id = w.map(v => floor(v / 0.02)).join(); if (!seen.has(id)) { seen.add(id); out.push(...w); } } }
    return new Float32Array(out);
  }
  const P = {
    torso: part(() => {
      blob(0, 0.03, 0, 0.12, 0.06, 0.1, JOINT, 0.8, 1); blob(0, 0.19, 0, 0.205, 0.165, 0.145, SHELL, 0.6, GL, 22, 14); blob(0, 0.175, 0.035, 0.15, 0.115, 0.125, BONE, 0.62, GL, 20, 12);
      at(chain(T(0, 0.19, 0.155), RX(PI / 2)), () => { rod(0, -0.01, 0, 0.05, 0.046, 0.02, INK, 1, 20); }); blob(0, 0.35, 0, 0.09, 0.035, 0.08, JOINT, 0.8, 1);
      blob(0, 0.2, -0.155, 0.135, 0.125, 0.075, BONE, 0.55, GL, 18, 12); for (const y of [0.15, 0.19, 0.23]) box(0, y, -0.228, 0.13, 0.016, 0.012, INK, 0.004, 1); for (const s of [-1, 1]) at(chain(T(s * 0.075, 0.07, -0.16), RX(0.15)), () => rod(0, -0.03, 0, 0.034, 0.026, 0.05, JOINT, 1, 12));
    }),
    chest: part(() => at(chain(T(0, 0.19, 0.164), RX(PI / 2)), () => rod(0, 0, 0, 0.033, 0.03, 0.008, GLOW, LIT, 18))),
    head: part(() => {
      blob(0, 0.22, -0.01, 0.3, 0.232, 0.218, SHELL, 0.68, GL, 40, 28); blob(0, 0.205, 0.052, 0.262, 0.192, 0.196, BONE, 0.6, GL, 44, 30); blob(0, 0.205, 0.078, 0.238, 0.166, 0.186, INK, 0.6, GL, 44, 30);
      for (const s of [-1, 1]) at(chain(T(s * 0.27, 0.22, -0.005), RZ(-s * PI / 2)), () => { rod(0, 0, 0, 0.1, 0.092, 0.045, INK, GL, 22); rod(0, 0.05, 0, 0.045, 0.036, 0.022, BONE, GL, 18); });
      at(chain(T(0, 0.445, -0.03), RX(-0.12)), () => { rod(0, -0.02, 0, 0.05, 0.03, 0.035, INK, 1, 14); rod(0, 0, 0, 0.011, 0.009, 0.13, INK, 1, 8); });
    }),
    ears: part(() => { for (const s of [-1, 1]) at(chain(T(s * 0.27, 0.22, -0.005), RZ(-s * PI / 2)), () => rod(0, 0.044, 0, 0.074, 0.07, 0.008, GLOW, LIT, 22)); blob(0, 0.585, -0.047, 0.04, 0.04, 0.04, GLOW, 1, LIT, 12, 10); }),
    eye: part(() => bar(0, -FACE.h, 0, FACE.h)),
    half: part(() => bar(0, 0, 0, -FACE.h)),                                         // half of the right eye, from its outer end to the middle
    upper: part(() => { blob(0, 0, 0, 0.07, 0.07, 0.07, SHELL, 0.85, GL, 14, 10); blob(0, -0.085, 0, 0.036, 0.075, 0.036, JOINT, 0.8, 1, 10, 8); }),
    fore: part(() => { blob(0, 0, 0, 0.042, 0.042, 0.042, INK, 1, 1, 10, 8); blob(0, -0.075, 0, 0.056, 0.066, 0.056, SHELL, 0.62, GL, 14, 10); rod(0, -0.145, 0, 0.044, 0.05, 0.016, BONE, GL, 14); }),
    hand: part(() => { blob(0, -0.012, 0, 0.042, 0.032, 0.042, INK, 0.8, 1, 12, 8); for (const [x, z] of [[-0.03, 0.014], [0.03, 0.014], [0, -0.032]]) { blob(x * 1.15, -0.048, z * 1.15, 0.016, 0.03, 0.017, BONE, 0.8, GL, 8, 8); blob(x * 0.95, -0.076, z * 0.95, 0.013, 0.016, 0.014, JOINT, 0.8, 1, 8, 6); } }),
    thigh: part(() => { blob(0, 0, 0, 0.056, 0.056, 0.056, INK, 1, 1, 12, 8); blob(0, -0.065, 0, 0.044, 0.065, 0.044, JOINT, 0.8, 1, 10, 8); }),
    shin: part(() => { blob(0, 0, 0.008, 0.047, 0.047, 0.05, SHELL, 0.8, GL, 12, 8); blob(0, -0.07, 0, 0.052, 0.062, 0.054, SHELL, 0.62, GL, 14, 10); }),
    foot: part(() => { blob(0, 0.03, 0.028, 0.076, 0.048, 0.115, RED, 0.62, GL, 18, 12); blob(0, 0.008, 0.028, 0.082, 0.02, 0.122, BONE, 0.55, GL, 18, 8); }),
    elephant: part(() => {
      const G = '#8fa9e8', D = '#7a94d6', K = 1; blob(0, 0.21, -0.02, 0.13, 0.125, 0.17, G, 0.85, K); for (const a of [-1, 1]) for (const b of [-1, 1]) blob(a * 0.075, 0.07, -0.02 + b * 0.095, 0.045, 0.08, 0.048, D, 0.7, K, 10, 8);
      blob(0, 0.32, 0.15, 0.11, 0.105, 0.1, G, 0.9, K); for (const a of [-1, 1]) { at(chain(T(a * 0.13, 0.33, 0.11), RY(-a * 0.5)), () => { blob(0, 0, 0, 0.085, 0.1, 0.022, D, 1, K); blob(0, -0.005, 0.014, 0.055, 0.068, 0.016, '#ffb3c1', 1, K); }); blob(a * 0.05, 0.345, 0.238, 0.015, 0.019, 0.012, INK, 1, K, 8, 6); }
      for (let i = 0; i < 6; i++) { const t = i / 5; blob(0, 0.3 - 0.17 * sin(t * 1.9), 0.235 + 0.12 * t + 0.02 * sin(t * 3), 0.036 - t * 0.01, 0.045, 0.038 - t * 0.008, G, 1, K, 10, 8); } blob(0, 0.24, -0.2, 0.014, 0.05, 0.014, D, 1, K, 8, 6);
    }),
    egg: part(() => blob(0, 0.105, 0, 0.082, 0.107, 0.082, '#fff1dc', 1, 1, 18, 14)),
    splat: part(() => { rod(0, 0, 0, 0.17, 0.16, 0.012, '#ffffff', 1, 20); blob(0.02, 0.015, 0, 0.065, 0.035, 0.065, '#ffb81f', 1, 1, 14, 8); blob(-0.13, 0.03, 0.06, 0.04, 0.035, 0.04, '#fff1dc', 1, 1, 10, 6); blob(0.13, 0.03, -0.07, 0.04, 0.03, 0.04, '#fff1dc', 1, 1, 10, 6); }),
    banana: part(() => { for (const [r, y, s] of [[-0.42, 0.05, 1], [0, 0.072, 1.04], [0.42, 0.05, 0.97]]) at(chain(T(0.015, y, -0.17), RY(r), S(s)), () => tube(t => { const a = t * 1.75 - 0.25, R0 = 0.215; return [R0 * (1 - cos(a)) - 0.008, 0.012 * sin(t * PI), R0 * sin(a) + 0.05, 0.006 + 0.043 * pow(sin(PI * clamp(t * 0.94 + 0.02, 0, 1)), 0.55) * (t < 0.13 ? 0.35 + t * 5 : 1)]; }, t => t > 0.965 ? '#5a4327' : t < 0.09 ? '#a9b84a' : '#ffdb3d')); blob(0.012, 0.06, -0.175, 0.03, 0.026, 0.026, '#7d6a35', 0.8, 0, 10, 8); }),
    parcel: part(() => { box(0, 0, 0, 0.34, 0.24, 0.26, '#e3b27a', 0.02, 1); box(0, -0.002, 0, 0.06, 0.246, 0.265, '#e8553a', 0.004, 1); box(0, -0.002, 0, 0.345, 0.246, 0.05, '#e8553a', 0.004, 1); }),
    ball: part(() => { blob(0, 0, 0, 0.13, 0.13, 0.13, '#e8553a', 1, 1, 20, 14); for (const m of [RZ(0.5), chain(RZ(0.5), RX(PI / 2))]) at(m, () => rod(0, -0.018, 0, 0.1315, 0.1315, 0.036, '#ffffff', 1, 24, true)); }),
    book: part(() => { for (const s of [-1, 1]) at(chain(T(0, 0, 0), RZ(s * 0.22)), () => { box(s * 0.082, 0, 0, 0.17, 0.014, 0.22, RED, 0.004, 1); box(s * 0.078, 0.014, 0, 0.15, 0.022, 0.2, BONE, 0.006, 1); for (let i = 0; i < 5; i++) box(s * 0.078, 0.034, -0.065 + i * 0.032, 0.11, 0.003, 0.008, '#b9b2a4', 0.001, 1); }); }),
    page: part(() => box(0.075, 0, 0, 0.15, 0.004, 0.2, '#ffffff', 0.001, 1)),
    cloth: part(() => { CLOTH.at = grid(CLOTH.u.length, CLOTH.v.length, i => hex(CLOTH.u[i][1] ? BONE : '#3f7fd0')); }),
    pillow: part(() => { PILLOW.at = grid(PILLOW.n, PILLOW.m, () => hex('#fff3cf')); }),
    bulb: part(() => rod(0, 0, 0, 0.128, 0.078, 0.14, '#ffb493', 0, 18)),
    shade: part(() => { rod(0, 0, 0, 0.21, 0.13, 0.26, '#ffe9b8', 0, 22, true); })
  };

  /* ---------- moving around ---------- */
  const clear = new Float32Array(N), walk = new Uint8Array(N), GAP = 6.25;         // GAP: the row between the two shelves
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    let d = 0.9; if (solid[j * GW + i]) d = 0; else for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= GW || z >= GH || solid[z * GW + x]) d = min(d, hypot(a, b) * Q - 0.05); }
    clear[j * GW + i] = d; walk[j * GW + i] = d > 0.31 ? 1 : 0;
  }
  for (let x = 1.35; x < 2.2; x += Q) walk[cell(x, GAP)] = 1;                        // passable, but only sideways
  const seen = new Uint8Array(N), shown = new Float32Array(N);
  const canWalk = i => walk[i] === 1;
  function known(i) { if (!walk[i] || !seen[i]) return false; if (clear[i] < 0.3) return true; for (const o of [-2, 2, -2 * GW, 2 * GW]) if (!seen[i + o]) return false; return true; }
  function seg(ax, az, bx, bz, ok) { const n = Math.ceil(hypot(bx - ax, bz - az) / 0.05); for (let i = 1; i <= n; i++) if (!ok(cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n))) return false; return true; }
  function flood(x, z, ok) {
    const d = new Int32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), B = [[cell(x, z)]], sx = B[0][0] % GW, sz = floor(B[0][0] / GW); d[B[0][0]] = 0;   // a tight starting spot may be left
    for (let k = 0; k < B.length; k++) for (const i of B[k] || []) {
      if (d[i] !== k) continue; const cx = i % GW, cz = (i - cx) / GW;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = cx + a, v = cz + b, j = v * GW + u; if (u < 0 || v < 0 || u >= GW || v >= GH || !(ok(j) || clear[j] > 0.08 && hypot(u - sx, v - sz) < 4)) continue; const c = k + (a && b ? 14 : 10) + (clear[j] < 0.42 ? 4 : 0); if (c < d[j]) { d[j] = c; from[j] = i; (B[c] || (B[c] = [])).push(j); } }
    }
    return { d: d, from: from };
  }
  function route(tx, tz, ok) {
    const f = flood(R.x, R.z, ok); let g = -1, gd = 1e9;
    for (let i = 0; i < N; i++) if (f.d[i] < 1e9 && ok(i)) { const e = hypot((i % GW + 0.5) * Q - tx, (floor(i / GW) + 0.5) * Q - tz); if (e < gd) { gd = e; g = i; } }
    const p = []; for (let i = g; i >= 0; i = f.from[i]) p.push([(i % GW + 0.5) * Q, (floor(i / GW) + 0.5) * Q]); p.reverse(); p[0] = [R.x, R.z]; if (gd < 0.08) p.push([tx, tz]);
    const out = []; let a = 0; while (a < p.length - 1) { let b = p.length - 1; while (b > a + 1 && !seg(p[a][0], p[a][1], p[b][0], p[b][1], ok)) b--; out.push(p[b]); a = b; }
    return out;
  }

  /* ---------- the robot ---------- */
  const R = { x: 5.2, z: 4.0, yaw: 0.5, head: 0, nod: 0, lean: 0, crouch: 0, hop: 0, hopT: 0, mood: 'ok', blink: 2, arm: [0, 0], armT: [0, 0], splay: 0.12, headT: 0, nodT: 0, leanT: 0, crouchT: 0, lie: 0, up: 0, smile: 0, wink: 0, touch: [null, null], hold: [0, 0], holdT: [0, 0], palm: null };
  const RANGE = 4.4, FOV = 1.6;
  let cone = [], sight = 0, lens = [0, 0, 0], seenN = 0, roomW, curious = null, freeN = 0;
  for (let i = 0; i < N; i++) if (!solid[i]) freeN++;
  const LIKES = { blocks: 6, tent: 5, ball: 3, basket: 3, bed: 2.5, sofa: 1.4, stove: 0.12, fridge: 0.2, table: 0.4, shelf: 0.35, boxes: 0.5, desk: 0.25, bookshelf: 0.4 };
  function look(i) {
    if (seen[i]) return; seen[i] = 1; if (!solid[i]) seenN++;
    const o = owner[i]; if (o < 0 || items[o].seen) return;
    items[o].seen = true; for (let j = 0; j < N; j++) if (owner[j] === o) seen[j] = 1;
    if (curious) curious(items[o]);
  }
  function sense() {
    const a0 = R.yaw + R.head; cone = [];
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (inside(R.x + a * Q, R.z + b * Q)) look(cell(R.x + a * Q, R.z + b * Q));
    for (let r = 0; r <= 80; r++) { const a = a0 - FOV / 2 + FOV * r / 80, s = sin(a), c = cos(a); let t = 0; for (; t < RANGE; t += 0.07) { const x = R.x + s * t, z = R.z + c * t; if (!inside(x, z)) break; const i = cell(x, z); look(i); if (solid[i] === 1) break; } cone.push([R.x + s * t, R.z + c * t]); }
  }
  function canSee(x, z) { const d = hypot(x - R.x, z - R.z); return d < RANGE && abs(wrap(atan2(x - R.x, z - R.z) - R.yaw - R.head)) < FOV / 2 && seg(R.x, R.z, x, z, i => solid[i] !== 1); }
  function forget() { seen.fill(0); seenN = 0; items.forEach(o => { o.seen = false; }); }
  function knowAll() { seen.fill(1); seenN = freeN; items.forEach(o => { o.seen = true; }); }

  /* ---------- planning, as in "An Efficient Beam Search Algorithm for Active Perception" ----------
     A rapidly-exploring random annulus graph (RRAG) covers everything seen so far and grows with it. Every viewpoint
     keeps a minimum distance to all others, and all pairs within reach with a free straight line between them are linked,
     also when that line is only discovered later. A viewpoint that nothing can be linked to is left out, so there is
     always one connected graph. Reach is at least twice the minimum distance, as the paper asks for. The search
     keeps the best few routes to every node (node-wise beam search), ranked by new area seen per metre walked.
     Area that two viewpoints on a route both see counts once, and turning costs a little. */
  let graph = [], viz = null; const NEAR = 0.7, REACH = 1.5, SPREAD = 9, BEAM = 3; let enough = 0.13;
  const CW = GW / 2, CN = CW * GH / 2, coarse = i => (i / GW >> 1) * CW + (i % GW >> 1), roomC = new Uint8Array(CN), stamp = new Int32Array(CN); let stampId = 0;
  for (let i = 0; i < CN; i++) roomC[i] = roomAt((i % CW + 0.5) * 2 * Q, (floor(i / CW) + 0.5) * 2 * Q);
  // What would the robot see for the first time from here, facing the best way? n.cells lists the unseen patches.
  function gain(n) {
    n.g = 0; n.cells = []; n.did = n.did || [];                                    // did: headings already used from here
    const K = 40, rays = []; let best = 0, from = 0;
    for (let r = 0; r < K; r++) { const a = r / K * 2 * PI, s = sin(a), c = cos(a), list = []; let g = 0; for (let t = Q; t < RANGE - 0.3; t += Q) { const x = n.x + s * t, z = n.z + c * t; if (!inside(x, z)) break; const i = cell(x, z); if (!seen[i]) { list.push(coarse(i)); g += t * roomW[roomAt(x, z)]; } else if (solid[i] === 1) break; } list.g = g; rays.push(list); }
    const w = Math.round(K * FOV / (2 * PI)); for (let r = 0; r < K; r++) { if (n.did.some(a => abs(wrap((r + (w - 1) / 2) / K * 2 * PI - a)) < 0.6)) continue; let g = 0; for (let i = 0; i < w; i++) g += rays[(r + i) % K].g; if (g > best) { best = g; from = r; } }
    if (!best) return;
    n.yaw = (from + (w - 1) / 2) / K * 2 * PI; stampId++; let g = 0;
    for (let i = 0; i < w; i++) for (const c of rays[(from + i) % K]) if (stamp[c] !== stampId) { stamp[c] = stampId; n.cells.push(c); g += PATCH * roomW[roomC[c]]; }
    if (g < enough) n.cells = []; else n.g = g;
  }
  const PATCH = 0.04;
  const DOORS = [[2.35, GAP], [1.15, GAP]];                                        // one viewpoint on each side of the narrow gap
  function link(j, i, d) { const t = max(clock, graph[j].born); graph[i].adj.push([j, d, t]); graph[j].adj.push([i, d, t]); }   // t: when the line starts to grow from j to i
  function add(x, z, near) {
    if (graph.some(n => hypot(n.x - x, n.z - z) < near)) return false;
    const adj = []; graph.forEach((n, j) => { const d = hypot(n.x - x, n.z - z); if (d < REACH && seg(x, z, n.x, n.z, known)) adj.push([j, d]); }); if (!adj.length) return false;
    graph.push({ x: x, z: z, g: 1, yaw: 0, adj: [], born: min(...adj.map(([j, d]) => max(clock, graph[j].born) + d / SPREAD)) }); for (const [j, d] of adj) link(j, graph.length - 1, d); return true;
  }
  function grow() {
    let free = []; for (let i = 0; i < N; i++) if (known(i)) free.push([random(), (i % GW + random()) * Q, (floor(i / GW) + random()) * Q]); free.sort((a, b) => a[0] - b[0]);
    free = free.filter(([, x, z]) => DOORS.every(p => hypot(p[0] - x, p[1] - z) >= NEAR));
    for (let n = -1; n !== graph.length;) {                                        // until every known spot is close to a viewpoint
      n = graph.length; for (const [x, z] of DOORS) if (known(cell(x, z))) add(x, z, 0.2);
      free = free.filter(([, x, z]) => graph.every(v => hypot(v.x - x, v.z - z) >= NEAR) && !add(x, z, NEAR));
    }
    graph.forEach((a, i) => { for (let j = 0; j < i; j++) { const b = graph[j], d = hypot(a.x - b.x, a.z - b.z); if (d < REACH && !a.adj.some(e => e[0] === j) && seg(a.x, a.z, b.x, b.z, known)) link(j, i, d); } });   // lines that have become free since
    graph.forEach(n => { if (n.g) gain(n); });
  }
  const TURN = 0.4, LOOK = 1.1;
  function step(s, j, d) {                                                         // extend a route s by viewpoint j
    const n = graph[j], x = s.x, z = s.z, dir = atan2(n.x - x, n.z - z), c = s.c + d + TURN * abs(wrap(dir - s.h)); let g = 0, set = s.set;
    if (n.g) for (const k of n.cells) if (!(set[k >> 5] >>> (k & 31) & 1)) g += PATCH * roomW[roomC[k]];
    const off = n.g ? wrap(n.yaw - dir) : 0, t = { i: j, x: n.x, z: n.z, h: n.g ? n.yaw : dir, c: c + (n.g ? TURN * max(0, abs(off) - LOOK) : 0), g: s.g + g, up: s, set: set, dg: g };
    t.r = t.g / (t.c + 0.6); return t;
  }
  function claim(t) { if (t.dg) { const set = t.set.slice(); for (const k of graph[t.i].cells) set[k >> 5] |= 1 << (k & 31); t.set = set; } return t; }
  function start() { return { i: -1, x: R.x, z: R.z, h: R.yaw, g: 0, c: 0, r: 0, set: new Uint32Array((CN >> 5) + 1) }; }
  function rate(path) { let s = start(); for (const j of path) s = claim(step(s, j, max(0.05, hypot(graph[j].x - s.x, graph[j].z - s.z)))); return s.r; }
  function plan(old) {
    let first = []; graph.forEach((n, j) => { const d = hypot(n.x - R.x, n.z - R.z); if (d < REACH && seg(R.x, R.z, n.x, n.z, known)) first.push([j, max(d, 0.05)]); });
    if (!first.length) { const f = flood(R.x, R.z, known); let b = -1, bd = 1e9; graph.forEach((n, j) => { const d = f.d[cell(n.x, n.z)]; if (d < bd) { bd = d; b = j; } }); if (b < 0) return null; first = [[b, bd / 100]]; }
    const better = (a, b) => a.r !== b.r ? a.r > b.r : a.c < b.c;
    const keep = graph.map(() => []), edges = [], drawn = new Set(); let layer = [start()], best = null;
    for (let depth = 0; depth < 22 && layer.length; depth++) {
      const nextLayer = [];
      for (const s of layer) { if (s.dead) continue; for (const [j, d] of s.i < 0 ? first : graph[s.i].adj) {
        let loop = false; for (let q = s; q; q = q.up) if (q.i === j) { loop = true; break; } if (loop) continue;
        const k = keep[j], t = step(s, j, d); if (k.length >= BEAM && !better(t, k[BEAM - 1])) continue;
        claim(t); k.push(t); k.sort((a, b) => better(a, b) ? -1 : 1); if (k.length > BEAM) k.pop().dead = true;
        nextLayer.push(t); const e = min(s.i, j) * 1000 + max(s.i, j); if (!drawn.has(e)) { drawn.add(e); edges.push([s.i, j, depth]); } if (t.dg && (!best || better(t, best))) best = t;
      } }
      layer = nextLayer;
    }
    if (!best) return null;
    let path = []; for (let q = best; q.i >= 0; q = q.up) path.unshift(q.i);
    if (old && old.length && rate(old) * 1.5 > best.r && old.some(j => graph[j].g) && seg(R.x, R.z, graph[old[0]].x, graph[old[0]].z, known)) path = old;   // no better idea: carry on
    viz = { t: 0, x: R.x, z: R.z, edges: edges, path: path, on: true };
    return path;
  }

  /* ---------- small actions the jobs are made of ---------- */
  let clock = 0;
  function* wait(s) { while (s > 0) s -= yield; }
  function* face(yaw, rate = 7) { while (abs(wrap(yaw - R.yaw)) > 0.04) { const dt = yield; R.yaw += clamp(wrap(yaw - R.yaw), -rate * dt, rate * dt); } }
  function* gaze(yaw) { const off = wrap(yaw - R.yaw); if (abs(off) > LOOK) yield* face(R.yaw + off - sign(off) * LOOK * 0.8, 8); R.headT = clamp(wrap(yaw - R.yaw), -LOOK, LOOK); for (let t = 0; t < 0.5 && abs(R.headT - R.head) > 0.08;) t += yield; }
  const inGap = (x, z) => x > 1.4 && x < 2.2 && abs(z - GAP) < 0.2;
  function* follow(p, o = {}) {
    for (const [x, z] of p) {
      let d; while ((d = hypot(x - R.x, z - R.z)) > 0.03) {
        const dt = yield; if (o.stop && o.stop()) { return false; }
        const dir = atan2(x - R.x, z - R.z), side = abs(z - GAP) < 0.12 && abs(R.z - GAP) < 0.25 && min(x, R.x) < 1.9 && max(x, R.x) > 1.6 && (x < 2.6 && R.x < 2.6);
        const off = wrap((side ? 0 : dir) - R.yaw); R.yaw += clamp(off, -8 * dt, 8 * dt);
        const v = side ? (abs(off) > 0.12 ? 0 : 0.8) : (o.speed || 2.3) * max(0, cos(off)) * (d < 0.25 && !o.flow ? 0.65 : 1), go = min(d, v * dt);
        R.x += (x - R.x) / d * go; R.z += (z - R.z) / d * go;
        R.headT = o.scan ? sin(clock * 2.6) * 0.5 : 0;
      }
    }
    R.headT = 0; return true;
  }
  function* goTo(x, z, o) { yield* follow(route(x, z, canWalk), o); }
  function* stepTo(x, z, v = 0.75) { let d; while ((d = hypot(x - R.x, z - R.z)) > 0.008) { const dt = yield, go = min(d, v * dt); R.x += (x - R.x) / d * go; R.z += (z - R.z) / d * go; } }
  function touch(a, b, da, db) { R.touch = [a || R.touch[0], b || R.touch[1]]; R.holdT = [a ? 1 : 0, b ? 1 : 0]; R.palm = [da || [0, -1, 0], db || [0, -1, 0]]; }   // put the wrists at a and b, fingers pointing along da and db
  function letGo() { R.holdT = [0, 0]; }
  const sideways = () => [cos(R.yaw), 0, -sin(R.yaw)];
  function* lift(o, half, y) {                                                     // bend down, take it from both sides, stand up
    const s = sideways(), p = g => [-1, 1].map(k => [o.x + s[0] * k * g, y, o.z + s[2] * k * g]), inw = [s, s.map(v => -v)];
    R.leanT = 0.72; R.crouchT = 0.115; R.nodT = 0.25; touch(...p(half + 0.17), ...inw); yield* wait(0.5); touch(...p(half + 0.08), ...inw); yield* wait(0.3);
    o.from = null; o.k = 0; o.held = true; letGo(); R.armT = [1.25, 1.25]; R.leanT = 0; R.crouchT = 0; R.nodT = 0; yield* wait(0.55);
  }
  function* reach(a, b, t = 0.35) { R.armT = [a, b]; yield* wait(t); }
  function* cheer() { R.mood = 'happy'; R.armT = [2.6, 2.6]; R.splay = 0.95; R.hopT = 2; yield* wait(1.3); R.armT = [0, 0]; R.splay = 0.12; }

  /* ---------- things in the house ---------- */
  const home = { egg: [1.3, 1.87], banana: [2.1, 2.02], parcel: [0.6, GAP], ball: [8.95, 1.75], basket: [9.75, 2.75] };
  const O = {}, base = { day: 1, lamp: 0 }; let memory = false, wishes = 0, day = 1, dayT = 1, lampOn = 0, lampT = 0, links = [], foot = null, spot = null, chosen = null;
  const LAMPS = [[6.95, 0.95, 0.5], [7.38, 0.95, 7.5], [6.75, 0.4, 6.2]]; let lampAt = LAMPS[0];   // living room, study, bedside
  const SPOTS = [[9.1, 0.5], [8.35, 2.85], [9.75, 1.3], [8.2, 1.55], [9.0, 2.75], [4.6, 7.1], [5.2, 6.1], [3.9, 6.9]];   // only where toys end up: the playroom and next to the bed
  function tidy() {
    O.egg = { x: home.egg[0], y: 0.46, z: home.egg[1], s: 1, roll: 0 }; O.splat = null; O.parcel = { x: home.parcel[0], y: 0, z: home.parcel[1], yaw: -PI / 2 }; O.ball = { x: home.ball[0], y: 0.13, z: home.ball[1], spin: 0 };
    links = []; foot = null; if (viz) viz.on = false; curious = null; dayT = base.day; lampT = 0; lampAt = LAMPS[0]; O.book = false; if (!R.lie) { sheet.to = BED.made; sheet.k = sheet.kT = 0; } showWords(false); R.mood = 'ok'; R.armT = [0, 0]; R.holdT = [0, 0]; R.splay = 0.12; R.headT = 0; R.nodT = 0; R.leanT = 0; R.crouchT = 0; hush();
  }

  /* ---------- the jobs ---------- */
  function* survey(goal) {
    roomW = [1, 1, 1, 1, 1, 1, 1]; graph = []; viz = null; enough = goal ? 0.4 : 0.8; forget(); sense();
    const found = () => goal && canSee(O.elephant.x, O.elephant.z);
    const y0 = R.yaw; for (let a = 0; a < 2 * PI; ) { const dt = yield; if (found()) return true; a += 4.6 * dt; R.yaw = y0 + a; }
    if (!known(cell(R.x, R.z))) { let b = 9, to = null; for (let i = 0; i < GW * GH; i++) if (known(i)) { const x = (i % GW + 0.5) * Q, z = (floor(i / GW) + 0.5) * Q, d = hypot(x - R.x, z - R.z); if (d < b) { b = d; to = [x, z]; } } if (to) yield* stepTo(to[0], to[1]); }   // too close to furniture to plan from: step back first
    let rest0 = null; graph.push({ x: R.x, z: R.z, g: 1, yaw: 0, adj: [], born: clock });   // the graph grows from where the robot stands
    for (let round = 0; round < 250; round++) {
      grow(); const path = plan(rest0); rest0 = null;
      if (!path) { if (!goal || enough < 0.004) return false; enough /= 3; graph.forEach(n => { n.did = []; n.g = 1; }); continue; }   // nothing yet: check the small corners too
      if (!round) yield* wait(0.7);
      for (let i = 0; i < path.length; i++) {
        const n = graph[path[i]], direct = seg(R.x, R.z, n.x, n.z, known);
        if (!(yield* follow(direct ? [[n.x, n.z]] : route(n.x, n.z, known), { scan: true, flow: true, stop: found }))) return true;
        if (found()) return true; gain(n);
        if (n.g) { yield* gaze(n.yaw); n.did.push(n.yaw); gain(n); if (found()) return true; rest0 = path.slice(i + 1); break; }
        const target = path.slice(i + 1).find(j => graph[j].g); if (target === undefined) break; gain(graph[target]); if (!graph[target].g) { rest0 = path.slice(i + 1); break; }
      }
     
    }
    return false;
  }
  const NEST = { x: 5.42, up: 0.553, lean: 0.28, nod: 0.42 };                                                               // how it lies: upper body and head raised by the pillow
  function* getUp() {
    R.mood = 'ok'; R.leanT = R.lean = min(R.lean, NEST.lean); R.nodT = NEST.nod; const e = sheet.e, x = R.x, z = R.z, l = R.lie, u = R.up; if (e > BED.open + 0.02) for (let t = 0; t < 1;) { t = min(1, t + (yield) * 3.2); sheet.e = sheet.to = mix(e, BED.open, t * t * (3 - 2 * t)); }   // throws the blanket back
    sheet.k = sheet.kT = 0; R.leanT = R.nodT = 0;
    for (let t = 0; t < 1;) { t = min(1, t + (yield) * 1.8); R.lie = l * (1 - t); R.x = mix(x, 4.72, t); R.z = mix(z, 6.95, t); R.up = u * (1 - t) + sin(t * PI) * 0.4; } R.lie = R.up = 0; sheet.to = BED.made;
  }
  function* start1(id, a, b) { if (R.lie > 0) yield* getUp(); yield* JOBS[id](a, b); }
  function fits(x, z, yaw) { const c = cos(yaw), s = sin(yaw); for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const a = i * 0.11, b = j * 0.095, u = x + c * a + s * b, v = z - s * a + c * b; if (!inside(u, v) || solid[cell(u, v)]) return false; } return true; }
  const JOBS = {
    *explore() {
      say('New house! Let me look around.'); yield* survey(false);
      viz && (viz.on = false); knowAll(); say('Now I know my way around.'); yield* cheer();
    },
    *find() {
      const s = chosen || SPOTS[floor(random() * SPOTS.length)]; chosen = null; O.elephant = { x: s[0], z: s[1], yaw: 0.5, wag: 0, s: 0 }; spot = true;
      say('Where is the elephant?'); const told = {};
      curious = o => { const k = LIKES[o.name]; if (!k) return; roomW[o.room] *= k; graph.forEach(n => { if (n.g) gain(n); }); if (k >= 5 && !told.y) { told.y = 1; say('Toys! It could be in here.'); } else if (k < 0.3 && !told.n) { told.n = 1; say('A kitchen. Not a likely place.'); } };
      const ok = yield* survey(true); curious = null; if (viz) viz.on = false; const e = O.elephant;
      if (!ok) { say('I give up. Good hiding place!'); yield* wait(1.5); return; }
      R.headT = 0; say('There you are!'); R.mood = 'happy'; const p = route(e.x, e.z, canWalk); if (p.length) { const q = p[p.length - 1], b = p.length > 1 ? p[p.length - 2] : [R.x, R.z], l = hypot(q[0] - b[0], q[1] - b[1]) || 1, k = max(0, l - 0.35) / l; if (hypot(q[0] - e.x, q[1] - e.z) < 0.5) p[p.length - 1] = [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]; }
      yield* follow(p); yield* face(atan2(e.x - R.x, e.z - R.z)); e.wag = 3; yield* cheer(); yield* wait(0.6); knowAll();
    },
    *egg() {
      knowAll(); yield* goTo(home.egg[0], 1.22); yield* face(0); const e = O.egg, hands = (g, y) => touch([e.x - g, y, e.z], [e.x + g, y, e.z], [1, 0, 0.1], [-1, 0, 0.1]);
      yield* stepTo(e.x, 1.43); R.leanT = 0.32; R.nodT = 0.32;
      if (!memory) {
        say('I’ll pick it up.'); hands(0.27, 0.57); yield* wait(0.6); hands(0.165, 0.57); yield* wait(0.45);
        for (let t = 0; t < 0.6;) { t += yield; e.y = 0.46 + t * 0.2; hands(0.165 - max(0, t - 0.35) * 0.12, e.y + 0.11); }
        O.splat = { x: e.x, y: 0.46, z: e.z, s: 0.3 }; e.s = 0; R.mood = 'sad'; hands(0.27, 0.68); for (let t = 0; t < 0.15;) { t += yield; O.splat.s = min(1, 0.3 + t * 5); } O.splat.s = 1; say('Oops. I squeezed too hard.'); yield* wait(1.2); letGo(); R.leanT = 0.05; yield* wait(1.1);
        memory = true; say('Lesson learned: push eggs, don’t squeeze them.'); R.mood = 'ok'; yield* wait(2.4); O.splat = null; e.y = 0.46; for (let t = 0; t < 1;) { t = min(1, t + 4 * (yield)); e.s = t; } say('Second try.');
      } else say('I remember this one: push, don’t squeeze.');
      const push = [1, 0, 0], palm = () => touch([e.x - 0.18, e.y + 0.1, e.z], null, push); R.leanT = 0.32; yield* stepTo(e.x + 0.03, 1.43); touch([e.x - 0.3, 0.6, e.z], null, push); yield* wait(0.5); palm(); yield* wait(0.35);
      const to = home.banana[0] - 0.2; while (e.x < to) { const dt = yield; e.x = min(to, e.x + 0.34 * dt); e.roll -= 0.34 * dt / 0.09; palm(); R.x = e.x + 0.03; }
      yield* wait(0.25); letGo(); R.nodT = 0; R.leanT = 0; say('Safe and sound.'); yield* stepTo(R.x, 1.25); yield* cheer();
    },
    *gap() {
      knowAll(); yield* goTo(2.72, GAP); yield* face(-PI / 2); foot = true; say('The parcel is behind that gap.'); yield* wait(1.1);
      while (R.x > 2.2) { const dt = yield; R.x -= 0.9 * dt; } R.mood = 'sad'; R.leanT = -0.12; say('My shoulders don’t fit.'); yield* wait(1.4); R.leanT = 0;
      while (R.x < 2.42) { const dt = yield; R.x += 0.7 * dt; } R.mood = 'ok'; say('But sideways they do.'); yield* face(0, 3.2); yield* wait(0.3); yield* follow([[1.02, GAP]]); foot = null; yield* face(-PI / 2);
      yield* lift(O.parcel, 0.17, 0.13); yield* face(0.6); say('Got the parcel!'); R.mood = 'happy'; R.hopT = 2; yield* wait(1.9);
    },
    *lamp() {
      knowAll(); dayT = 0.3; yield* goTo(4.72, 1.85); yield* face(-PI / 2 + 0.5); const s1 = [3.72, 0.4, 1.2], s2 = [3.72, 0.4, 2.4], lamp = [6.95, 1.1, 0.5], tv = [4.55, 0.6, 0.3];
      links = [{ a: s1, b: lamp, p: 0.5, to: 0.5 }, { a: s2, b: lamp, p: 0.5, to: 0.5 }]; say('Two switches. Which one is for the lamp?'); R.headT = -0.4; yield* wait(1.2); R.headT = 0.4; yield* wait(1.2); R.headT = 0;
      links.push({ a: s1, b: tv, p: 0.1, to: 0.9, c: 1 }); links[0].to = 0.1; links[1].to = 0.9; say('The one by the TV is for the TV. So it must be the other.'); yield* wait(2.6);
      yield* goTo(4.15, 2.2); yield* face(-PI / 2); yield* stepTo(4.0, 2.2); touch(null, [3.9, 0.39, 2.4], null, [-1, 0, 0]); yield* wait(0.5); touch(null, [3.815, 0.39, 2.4], null, [-1, 0, 0]); yield* wait(0.25); lampT = 1; yield* wait(0.3); links = []; letGo(); yield* stepTo(4.15, 2.2); R.mood = 'happy'; say('Let there be light.'); yield* face(0.9); yield* wait(2.6); dayT = base.day; yield* wait(0.8);
    },
    *throw() {
      knowAll(); const b = O.ball; yield* goTo(b.x - 0.4, b.z + 0.1); yield* face(atan2(b.x - R.x, b.z - R.z)); yield* lift(b, 0.13, 0.14); say('Too easy from here.'); yield* wait(0.9);
      yield* goTo(4.75, 2.6); const [bx, bz] = home.basket; yield* face(atan2(bx - R.x, bz - R.z)); say('Over the wall. Watch this.'); yield* wait(1.0);
      R.armT = [0.15, 0.15]; R.leanT = 0.42; R.crouchT = 0.13; yield* wait(0.65); R.leanT = -0.22; R.crouchT = -0.01; R.armT = [2.5, 2.5]; R.hopT = 1; yield* wait(0.17);
      b.held = false; const p0 = [b.x, b.y, b.z], F = 1.15, vy = (0.2 - p0[1]) / F + 4.9 * F; for (let t = 0; t < F;) { t = min(F, t + (yield)); b.x = mix(p0[0], bx, t / F); b.z = mix(p0[2], bz, t / F); b.y = p0[1] + vy * t - 4.9 * t * t; b.spin -= 0.2; if (t > 0.35) { R.leanT = 0; R.crouchT = 0; R.armT = [0.3, 0.3]; } }
      say('Nothing but net.'); yield* cheer();
    },
    // Tag Map: the map is a list of words with places, and a wish in plain language is matched to one of them.
    *tags(wish) {
      knowAll(); if (!wish) { wish = WISHES[wishes++ % WISHES.length]; if (field) field.value = wish; }
      say('“' + wish + '” Let me read my map.', 9); showWords(true); yield* face(cam.yawT, 9); yield* wait(1.7);
      const w = WORDS.find(o => o.re.test(wish)); if (!w) { say('I have no word for that on my map. Try food, books or sleep.', 6); for (const h of [0.5, -0.5, 0.5, 0]) { R.headT = h; yield* wait(0.28); } yield* wait(4); showWords(false); return; }
      showWords(true, w); say(w.say); yield* wait(0.7); yield* goTo(w.go[0], w.go[1]); yield* face(atan2(w.at[0] - R.x, w.at[2] - R.z)); R.mood = 'happy'; say('Here it is.'); yield* wait(0.5); yield* face(cam.yawT); yield* cheer(); yield* wait(3);
    },
    *hello() { knowAll(); yield* goTo(5.2, 4.0); yield* face(cam.yawT); R.mood = 'happy'; say('Kaixian and friends taught me everything I know.', 6); R.armT = [0, 2.75]; for (let i = 0; i < 7; i++) { R.splay = i % 2 ? 0.2 : 0.75; yield* wait(0.24); } R.armT = [0, 0]; R.splay = 0.12; yield* wait(2.5); if (scrollY < 80) say('Scroll down and I’ll show you.', 6); yield* wait(2.5); },
    // the slider: turn in front of the gap, and walk through once the shoulders fit
    *turn() {
      knowAll(); foot = true; if (hypot(R.x - 2.42, R.z - GAP) > 0.1) yield* goTo(2.42, GAP); turnGo = false;
      for (;;) {
        const dt = yield, off = wrap(turnTo - R.yaw); R.yaw += clamp(off, -7 * dt, 7 * dt); if (!turnGo || abs(off) > 0.03) continue; turnGo = false;
        if (!fits(1.75, GAP, R.yaw)) { R.mood = 'sad'; say('Too wide this way.'); yield* wait(0.8); R.mood = 'ok'; continue; }
        say('Now I fit.'); const y = R.yaw; yield* follow([[1.02, GAP]]); R.mood = 'happy'; yield* wait(0.9); R.mood = 'ok'; yield* follow([[2.42, GAP]]); yield* face(y);
      }
    },
    *read() { knowAll(); lampAt = LAMPS[1]; lampT = 1; yield* goTo(7.95, 6.35); yield* face(cam.yawT); O.book = true; O.flip = 0; R.nodT = 0.3; hush(); yield* wait(0.6); if (paperLine) tell(paperLine); },
    *bed() {
      knowAll(); lampAt = LAMPS[2]; lampT = 1; if (R.lie < 0.5) {
        say('What a day.'); yield* goTo(4.72, BED.z); yield* face(PI / 2, 9); const smooth = t => t * t * (3 - 2 * t), hands = (x, y, w, d) => touch([x, y, BED.z + w * sign(R.yaw)], [x, y, BED.z - w * sign(R.yaw)], d, d);
        R.leanT = 0.55; R.crouchT = 0.05; hands(5.1, 0.42, 0.2, [0.8, -0.6, 0]); yield* wait(0.4);                                                // pulls the blanket open
        for (let t = 0; t < 1;) { t = min(1, t + (yield) * 1.9); const k = smooth(t); sheet.e = sheet.to = mix(BED.made, BED.open, k); R.leanT = 0.55 - 0.5 * k; hands(5.1 - 0.13 * k, 0.42 + 0.03 * k, 0.2, [0.8, -0.6, 0]); }
        letGo(); R.leanT = 0; R.crouchT = 0; yield* face(-PI / 2, 9); const x = R.x, z = R.z; R.crouchT = 0.08; yield* wait(0.2); R.crouchT = 0;
        for (let t = 0; t < 1;) { t = min(1, t + (yield) * 1.5); const k = smooth(t); R.lie = k; R.lean = R.leanT = NEST.lean * k; R.nod = R.nodT = NEST.nod * k; R.x = mix(x, NEST.x, t); R.z = mix(z, BED.z, t); R.up = NEST.up * t + sin(t * PI) * 0.42; }
        for (let t = 0; t < 1;) { t = min(1, t + (yield) * 2.6); R.up = NEST.up + 0.06 * abs(sin(t * 2 * PI)) * (1 - t); }                                 // the mattress bounces
        yield* wait(0.25); const edge = [-0.9, -0.4, 0]; R.leanT = 1.95; yield* wait(0.3); hands(BED.open + 0.05, 0.55, 0.17, edge); yield* wait(0.32); sheet.kT = 1;       // sits up, takes the edge and lies back with it
        for (let t = 0; t < 1;) { t = min(1, t + (yield) * 1.05); const k = smooth(t); sheet.e = sheet.to = mix(BED.open, BED.tucked - 0.06, k); R.lean = R.leanT = mix(1.95, NEST.lean, smooth(min(1, t * 1.15))); hands(sheet.e + 0.045, mix(0.55, 0.79, min(1, k * 1.6)), 0.15, edge); }
        letGo(); R.armT = [0.12, 0.12]; for (let t = 0; t < 1;) { t = min(1, t + (yield) * 2.2); sheet.e = sheet.to = BED.tucked - 0.06 * (1 - smooth(t)); }          // hands under the blanket, and up to the chin
      }
      yield* wait(0.5); R.mood = 'sleep'; yield* wait(0.8); lampT = 0.35; say('Zzz…', 1e9);
    },
    *stroll(x, z) { if (seenN < freeN) knowAll(); say(['On my way.', 'Coming!', 'Over there? Sure.'][floor(random() * 3)]); yield* goTo(x, z); hush(); yield* wait(0.2); }
  };
  const ORDER = ['explore', 'find', 'egg', 'tags', 'gap', 'lamp', 'throw'];
  const WISHES = ['I’m hungry', 'I want to read something', 'I need something to play with', 'I’m tired'];
  const WORDS = [
    ['fridge', [3.2, 1.42, 0.36], [3.1, 1.08], /hungry|\beat|food|lunch|dinner|snack|drink|thirst|milk|beer|juice|fridge|kitchen|cold/i, 'Food? That should be in the fridge.'],
    ['stove', [1.02, 0.86, 0.32], [1.02, 1.05], /cook|heat|hot\b|warm|\btea|coffee|soup|\bpan\b|stove|bake/i, 'The stove can warm that up.'],
    ['sink', [2.05, 1.02, 0.25], [2.05, 1.05], /water|wash|clean|dish|\btap\b|sink/i, 'You need water. I know a sink.'],
    ['bananas', [2.1, 0.72, 2.02], [2.3, 1.25], /fruit|banana|healthy|egg|breakfast/i, 'There are bananas on the table.'],
    ['TV', [4.55, 1.05, 0.3], [4.55, 0.95], /watch|film|movie|\btv\b|news|football|series|show/i, 'You want the TV.'],
    ['sofa', [6.92, 0.85, 2.3], [6.15, 2.75], /\bsit|relax|sofa|couch|chill|break|rest\b/i, 'The sofa is good for that.'],
    ['lamp', [6.95, 1.42, 0.5], [6.45, 0.85], /light|dark|bright|lamp/i, 'There is a lamp over there.'],
    ['toys', [9.75, 0.75, 0.5], [9.45, 1.15], /play|\btoy|game|bored|fun\b|kid|child|block/i, 'The toys are in the playroom.'],
    ['ball', [8.95, 0.45, 1.75], [8.95, 2.3], /ball|sport|throw/i, 'I saw a ball in the playroom.'],
    ['bed', [5.98, 0.95, 7.15], [4.72, 6.95], /sleep|tired|\bnap\b|\bbed|lie down|rest/i, 'You should lie down. This way.'],
    ['clothes', [6.2, 1.0, 4.95], [6.0, 5.65], /cloth|shirt|wear|jacket|dress|sock|wardrobe/i, 'Clothes are in the wardrobe.'],
    ['books', [7.24, 1.05, 6.1], [7.95, 6.1], /read|book|novel|study|learn|paper|story/i, 'Books! In the study.'],
    ['computer', [10.0, 1.12, 6.45], [9.0, 7.1], /work|mail\b|computer|write|code|type|internet|desk|call/i, 'The computer is in the study.'],
    ['parcel', [0.6, 0.5, 6.25], [1.02, 6.25], /parcel|package|\bpost\b|gift|present|deliver/i, 'Your parcel is behind the shelves.'],
    ['plant', [0.4, 0.95, 4.0], [0.95, 4.0], /plant|flower|green|garden/i, 'I know a plant that would like that.']
  ].map(([t, at, go, re, say]) => ({ t: t, at: at, go: go, re: re, say: say }));

  /* ---------- page elements ---------- */
  const q = s => root.querySelector(s), bubble = q('.bubble'), status = q('.status'), about = q('.about'), field = q('.wish input'), slider = q('.turn input'), bPause = q('[data-pause]'), stage = q('.stage'), tags = [...root.querySelectorAll('.tag')];
  const asks = [...document.querySelectorAll('[data-ask]')], notes = {}; root.querySelectorAll('template[data-about]').forEach(t => { notes[t.dataset.about] = t.innerHTML; });
  for (const w of WORDS) { const e = document.createElement('span'); e.className = 'word'; e.textContent = w.t; e.setAttribute('aria-hidden', 'true'); stage.append(e); w.el = e; }
  let wordsOn = false, turnTo = -PI / 2, turnGo = false, paperLine = '', act = null, actWait = 0, scrub = 0, reach1 = null;
  let hitWord = null, below = false; const tagAt = l => [mix(l.a[0], l.b[0], 0.6), mix(l.a[1], l.b[1], 0.6) + 0.48, mix(l.a[2], l.b[2], 0.6)];
  function showWords(on, hit) { wordsOn = on; hitWord = hit || null; stage.classList.toggle('picked', !!hit); WORDS.forEach((w, i) => { w.el.classList.toggle('on', on); w.el.classList.toggle('hit', w === hit); w.el.style.transitionDelay = on && !hit ? i * 45 + 'ms' : '0ms'; }); }
  let talk = 0, job = null, now = '', touched = false, paused = false, lineup = 0, rest = 0;
  function say(t, s = 3.4) {
    bubble.textContent = t; bubble.hidden = false; bubble.style.width = ''; below = false; talk = s;
    const r = document.createRange(); r.selectNodeContents(bubble); if (r.getClientRects().length > 1) bubble.style.width = Math.ceil(r.getBoundingClientRect().width + 2 * parseFloat(getComputedStyle(bubble).paddingLeft)) + 1 + 'px';   // two lines: no wider than the text
    if (touched && now !== 'read') status.textContent = t; }
  function tell(t) { if (now !== 'read' || !O.book) return; say(t, 1e9); O.flip = 1; R.nodT = -0.05; R.smile = 1.1; }   // looks up from the book
  function hush() { bubble.hidden = true; talk = 0; }
  function ask(id, a, b) {
    tidy(); now = id; job = start1(id, a, b); if (id !== 'find') O.elephant = null; if (id !== 'explore' && id !== 'find') { viz = null; graph = []; } if (base.day < 1 && id !== 'lamp') lampT = 1;
    asks.forEach(e => { if (e.dataset.ask === id) e.setAttribute('aria-pressed', 'true'); else if (e.hasAttribute('aria-pressed')) e.setAttribute('aria-pressed', 'false'); }); if (notes[id]) about.innerHTML = notes[id];
    if (paused) setPaused(false);
  }
  const atHome = () => !act || act.dataset.act === 'hero';
  function setPaused(p) { paused = p; bPause.textContent = p ? 'Play' : 'Pause'; }
  asks.forEach(e => e.addEventListener('click', () => { touched = true; ask(e.dataset.ask, e.dataset.wish); if (e.dataset.wish && field) field.value = e.dataset.wish; }));
  const wishForm = q('.wish'); if (wishForm) wishForm.addEventListener('submit', e => { e.preventDefault(); touched = true; ask('tags', field.value.trim().slice(0, 48)); });
  if (slider) { slider.addEventListener('input', () => { turnTo = -PI / 2 + slider.value * PI / 180; if (now !== 'turn') ask('turn'); }); slider.addEventListener('change', () => { turnGo = true; }); }

  /* ---------- scrolling: every section of the page is an act, and the house follows ---------- */
  const SKY = { day: [0.812, 0.91, 0.945], gold: [0.984, 0.878, 0.71], night: [0.149, 0.184, 0.306] }, sky = SKY.day.slice(); let skyT = SKY.day, warm = 0;
  const ACTS = { hero: {}, hello: { zoom: 3 }, tags: {}, explore: { yaw: 0.78 }, find: { yaw: 0.45 }, egg: {}, gap: { yaw: 0.5 }, throw: { yaw: 0.78, sky: 'gold' }, lamp: { yaw: 0.7, sky: 'night' }, read: { yaw: 0.95, zoom: 2.5, sky: 'night' }, bed: { yaw: 0.5, zoom: 2.3, sky: 'night' } };
  const acts = [...root.querySelectorAll('[data-act]')], papers = [...root.querySelectorAll('[data-say]')], themeMeta = document.querySelector('meta[name=theme-color]'); let scrolled = true, hover = null;
  const side = matchMedia('(min-width: 60rem), (min-width: 40rem) and (orientation: landscape)');                                               // text next to the house, not under it (style.css)
  function onScroll() {
    scrolled = false; const wide = side.matches, b = stage.getBoundingClientRect(), line = wide ? innerHeight * 0.6 : b.bottom + (innerHeight - b.bottom) * 0.5; let cur = acts[0], box = null;
    for (const e of acts) { const r = e.getBoundingClientRect(); if (r.top <= line) { cur = e; box = r; } }
    scrub = box && cur !== acts[0] ? clamp((line - box.top) / max(1, box.height), 0, 1) - 0.5 : 0;
    if (cur !== act) { const first = !act; act = cur; const s = ACTS[act.dataset.act] || {}, k = s.sky || 'day'; skyT = SKY[k]; base.day = k === 'night' ? 0.3 : 1; dayT = base.day; warm = k === 'gold' ? 1 : 0; cam.yawT = s.yaw || 0.6; actWait = first ? 0 : 0.3; root.classList.toggle('night', k === 'night'); if (themeMeta) themeMeta.content = 'rgb(' + skyT.map(v => Math.round(v * 255)) + ')'; }
    let p = null; if (!hover && papers.length) {                                     // the reading line starts at the first paper and reaches the last one together with the end of the list
      const y0 = wide ? 0 : b.bottom, H = innerHeight - y0, s = papers[0].closest('section').getBoundingClientRect(), a = papers[0].getBoundingClientRect().top - s.top, z = H - (s.bottom - papers[papers.length - 1].getBoundingClientRect().top), at = y0 + 30 + mix(a, z, clamp((y0 - s.top) / max(1, s.height - H), 0, 1));
      for (const e of papers) if (e.getBoundingClientRect().top <= at) p = e;
    } pick(hover || p);
  }
  function pick(p) { papers.forEach(e => e.classList.toggle('on', e === p && act && act.dataset.act === 'read')); const t = p ? p.dataset.say : ''; if (t && t !== paperLine) { paperLine = t; tell(t); } }
  function pose(id) {                                                                  // reduced motion: no walking, just the right picture
    R.lie = R.up = 0; tidy(); now = id; job = null; knowAll(); sheet.e = sheet.to; R.mood = 'ok'; R.x = 5.2; R.z = 4; R.yaw = cam.yawT; hush(); lampT = base.day < 1 ? 1 : 0;
    if (id === 'read') { lampAt = LAMPS[1]; R.x = 7.95; R.z = 6.35; O.book = true; O.flip = 0; R.nodT = 0.3; if (paperLine) say(paperLine, 1e9); }
    if (id === 'bed') { lampAt = LAMPS[2]; lampT = 0.35; R.x = NEST.x; R.z = BED.z; R.yaw = -PI / 2; R.lie = 1; R.up = NEST.up; R.lean = R.leanT = NEST.lean; R.nod = R.nodT = NEST.nod; R.mood = 'sleep'; sheet.e = sheet.to = BED.tucked; sheet.k = sheet.kT = 1; }
  }
  function play() { const id = act.dataset.act; if (calm) { pose(id); return; } if (id === 'hero') { if (!touched || /read|bed|turn|hello/.test(now)) { lineup = 0; ask('explore'); } return; } if (now !== id || !job) ask(id); }
  addEventListener('scroll', () => { scrolled = true; }, { passive: true }); addEventListener('resize', () => { scrolled = true; });
  papers.forEach(e => { e.addEventListener('pointerenter', v => { if (v.pointerType === 'mouse') { hover = e; pick(e); } }); e.addEventListener('pointerleave', () => { hover = null; }); e.addEventListener('focusin', () => { hover = e; pick(e); }); e.addEventListener('focusout', () => { hover = null; }); });
  for (const k of ['wheel', 'touchmove']) addEventListener(k, () => { hover = null; }, { passive: true });
  bPause.addEventListener('click', () => { touched = true; setPaused(!paused); });

  /* ---------- drawing ---------- */
  const VS = '#version 300 es\nin vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uM,uL;out vec3 vW,vN,vS;out vec4 vC;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vS=(uL*w).xyz*.5+.5;gl_Position=uVP*w;}';
  const FS = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vW,vN,vS;in vec4 vC;uniform sampler2D uMap;uniform sampler2DShadow uSh;uniform vec3 uSun,uEye,uTint;uniform float uDay,uGlow,uWarm;uniform vec4 uLamp,uLens;uniform vec2 uLook;uniform sampler2D uFar;out vec4 o;'
    + 'float seenBy(vec3 n){vec3 q=uLens.xyz-vW-vec3(n.x,0.,n.z)*.12;float h=length(q.xz);vec2 g=-q.xz/max(h,.001);float a=atan(g.x*uLook.y-g.y*uLook.x,dot(g,uLook));if(abs(a)>.8||h>4.4)return 0.;float hid=texture(uFar,vec2(a/1.6+.5,(h-.13)/4.4)).r*1.2;'
    + 'return smoothstep(-.10,-.02,vW.y-hid)*(1.-smoothstep(.72,.80,abs(a)))*(1.-smoothstep(3.2,4.4,h))*(1.-smoothstep(.8,1.5,q.y/max(h,.001)))*smoothstep(-.06,.16,dot(n,normalize(q)));}'
    + 'void main(){vec3 n=normalize(vN);vec2 m=texture(uMap,vW.xz/vec2(10.4,8.)).rg;float lum=dot(vC.rgb,vec3(.3,.6,.1));vec3 clay=vec3(.80,.835,.87)*(.80+.2*lum);vec3 b=mix(clay,vC.rgb,max(smoothstep(.05,.95,m.r),min(vC.a,1.)));'
    + 'if(vC.a>1.5){o=vec4(vC.a>2.5?b*uTint:b,1.);return;}float d=max(dot(n,uSun),0.);vec2 e=vec2(.0006,.0014);float s=0.;s+=texture(uSh,vec3(vS.xy+e.xy,vS.z-.004));s+=texture(uSh,vec3(vS.xy+vec2(-e.y,e.x),vS.z-.004));s+=texture(uSh,vec3(vS.xy-e.xy,vS.z-.004));s+=texture(uSh,vec3(vS.xy+vec2(e.y,-e.x),vS.z-.004));s*=.25;'
    + 'float ao=mix(1.-.38*m.g,1.,clamp(vW.y*2.2,0.,1.));vec3 a=mix(vec3(.50,.50,.58),vec3(.66,.68,.74),n.y*.5+.5)*ao;vec3 c=b*(a+d*s*vec3(.50,.46,.38));c*=mix(vec3(.30,.36,.60),vec3(1.),uDay)*mix(vec3(1.),vec3(1.07,.95,.80),uWarm);'
    + 'vec3 l=uLamp.xyz-vW;float r=dot(l,l);c+=b*vec3(1.,.74,.36)*uLamp.w*(.25+max(dot(n,normalize(l)),0.))*1.25/(1.+r*.55);c+=b*uGlow;if(uLens.w>.01){float v=seenBy(n)*uLens.w;c=mix(c,c*vec3(1.05,1.,.86)+vec3(.15,.11,.01),v);}if(vC.a>1.1){float h=max(dot(n,normalize(uSun+uEye)),0.),f=1.-max(dot(n,uEye),0.);c+=(pow(h,60.)*.75*s+pow(h,9.)*.10+f*f*f*.16)*mix(.4,1.,uDay);}o=vec4(c,1.);}';
  const VS2 = '#version 300 es\nin vec3 aP;in vec4 aC;uniform mat4 uVP;out vec4 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);}', FS2 = '#version 300 es\nprecision mediump float;in vec4 vC;uniform float uA;out vec4 o;void main(){o=vec4(vC.rgb,vC.a*uA);}';
  const VS3 = '#version 300 es\nin vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}', FS3 = '#version 300 es\nprecision mediump float;void main(){}';
  function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } ['aP', 'aN', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p: p, u: u }; }
  const main = program(VS, FS), flat = program(VS2, FS2), depth = program(VS3, FS3);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  const vao2 = gl.createVertexArray(), buf2 = gl.createBuffer(); gl.bindVertexArray(vao2); gl.bindBuffer(gl.ARRAY_BUFFER, buf2); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
  for (const n of ['torso', 'head', 'upper', 'fore', 'hand', 'thigh', 'shin', 'foot']) P[n].dots = dots(P[n]);
  const tall = new Float32Array(N); for (let t = house.s; t < house.s + house.n; t += 3) {        // how high things stand on every bit of floor
    const [a, b, c] = [0, 1, 2].map(k => { const i = idx[t + k] * 10; return [verts[i] / Q, verts[i + 1], verts[i + 2] / Q]; }), D = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (abs(D) < 1e-6) continue;
    for (let j = max(0, floor(min(a[2], b[2], c[2]))); j <= min(GH - 1, max(a[2], b[2], c[2])); j++) for (let i = max(0, floor(min(a[0], b[0], c[0]))); i <= min(GW - 1, max(a[0], b[0], c[0])); i++) { const x = i + 0.5 - a[0], z = j + 0.5 - a[2], u = (x * (c[2] - a[2]) - (c[0] - a[0]) * z) / D, v = ((b[0] - a[0]) * z - x * (b[2] - a[2])) / D; if (u >= 0 && v >= 0 && u + v <= 1) tall[j * GW + i] = max(tall[j * GW + i], a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])); }
  }
  for (let i = 0; i < N; i++) if (solid[i] === 1) tall[i] = 0;
  verts.length = 0; const triangles = idx.length / 3; idx.length = 0;
  const small = matchMedia('(pointer: coarse)').matches, SH = small ? 1024 : 2048;
  const map = gl.createTexture(), mapData = new Uint8Array(N * 2); for (let i = 0; i < N; i++) mapData[i * 2 + 1] = 255 * clamp(1 - clear[i] / 0.32, 0, 1);
  gl.bindTexture(gl.TEXTURE_2D, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, GW, GH, 0, gl.RG, gl.UNSIGNED_BYTE, mapData);
  const [[shTex, fbo], [, still]] = [0, 1].map(() => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return [tex, fb];
  });
  const RAYS = 128, FAR = 64, reachOf = new Uint8Array(RAYS * FAR), farTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, farTex); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, RAYS, FAR); gl.activeTexture(gl.TEXTURE0);
  let glowing = 0;

  // Orthographic camera from a target point, right/up/forward axes and scales.
  function ortho(C, r, u, f, kx, ky, kz, ox, oy) { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return new Float32Array([r[0] * kx, u[0] * ky, f[0] * kz, 0, r[1] * kx, u[1] * ky, f[1] * kz, 0, r[2] * kx, u[2] * ky, f[2] * kz, 0, ox - d(r, C) * kx, oy - d(u, C) * ky, -d(f, C) * kz, 1]); }
  const sunDir = (() => { const v = [0.42, 1, 0.5], l = hypot(...v); return v.map(a => a / l); })();
  const LVP = (() => { const f = sunDir.map(a => -a), l = hypot(f[2], f[0]), r = [-f[2] / l, 0, f[0] / l], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; return ortho([5.2, 0.3, 4], r, u, f, 1 / 7, 1 / 7, 1 / 9, 0, 0); })();
  const cam = { yaw: 0.6, yawT: 0.6, pitch: 0.86, x: HW / 2, z: HD / 2, zoom: 1, ppu: 50, W: 1, H: 1, r: null, u: null };
  let VP, scale = 1; const ZOOM = { egg: [2.3, 2.8], gap: [1.6, 2.1], turn: [1.9, 2.4], lamp: [1.6, 2.1], hello: [2.1, 2.6], read: [2.4, 2.8], bed: [2.2, 2.7], throw: [1, 1], tags: [1, 1.1] };
  function camera(dt) {
    const y = cam.yaw = ease(cam.yaw, clamp(cam.yawT - scrub * 0.42, 0.06, 1.42), drag ? 12 : 4, dt), p = cam.pitch, r = [cos(y), 0, -sin(y)], u = [-sin(y) * sin(p), cos(p), -cos(y) * sin(p)], f = [-sin(y) * cos(p), -sin(p), -cos(y) * cos(p)];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const x of [-0.35, HW + 0.35]) for (const z of [-0.35, HD + 0.35]) for (const h of [-0.3, x < 1 || z < 1 ? 1.55 : 0.2]) { const s = x * r[0] + z * r[2], t = x * u[0] + h * u[1] + z * u[2]; a0 = min(a0, s); a1 = max(a1, s); b0 = min(b0, t); b1 = max(b1, t); }
    const fit = min(cam.W * 0.97 / (a1 - a0), cam.H * 0.95 / (b1 - b0)), narrow = cam.W < 620 && innerWidth < 960, Z = !calm && (job || !atHome()) && ZOOM[now] || [1, 1.08];
    cam.zoom = ease(cam.zoom, calm ? 1 : Z[narrow ? 1 : 0], 2.2, dt); cam.ppu = fit * cam.zoom; const k = clamp((cam.zoom - 1) * 2.2, 0, 1) * 0.8;
    if (sky.some((v, i) => abs(v - skyT[i]) > 0.002)) { sky.forEach((v, i) => { sky[i] = ease(v, skyT[i], 2.2, dt); if (abs(sky[i] - skyT[i]) <= 0.002) sky[i] = skyT[i]; }); document.documentElement.style.setProperty('--sky', 'rgb(' + sky.map(v => (v * 255).toFixed(1)) + ')'); }
    glowing = ease(glowing, warm, 2.2, dt);
    // the middle of the house in screen axes, pulled towards the robot when zoomed in
    const ms = (a0 + a1) / 2, mt = (b0 + b1) / 2, rs = R.x * r[0] + R.z * r[2], rt = R.x * u[0] + 0.6 * u[1] + R.z * u[2];
    cam.s = ease(cam.s ?? ms, mix(ms, rs, k), 3.5, dt); cam.t = ease(cam.t ?? mt, mix(mt, rt, k), 3.5, dt); cam.r = r; cam.u = u; cam.eye = f.map(v => -v);
    const kx = 2 * cam.ppu / cam.W, ky = 2 * cam.ppu / cam.H; VP = ortho([0, 0, 0], r, u, f, kx, ky, 1 / 24, -cam.s * kx, -cam.t * ky); VP[14] = 0.55;
  }
  const toScreen = (x, y, z) => [cam.W / 2 + (x * cam.r[0] + z * cam.r[2] - cam.s) * cam.ppu, cam.H / 2 - (x * cam.u[0] + y * cam.u[1] + z * cam.u[2] - cam.t) * cam.ppu];
  function toFloor(px, py) { const s = (px - cam.W / 2) / cam.ppu + cam.s, t = (cam.H / 2 - py) / cam.ppu + cam.t, [a, , b] = cam.r, [c, , d] = cam.u, D = a * d - b * c; return [(s * d - b * t) / D, (a * t - c * s) / D]; }

  let list, ov, web, baked = false;                                                                    // solid parts and see-through floor marks for this frame
  const WHITE = [1, 1, 1], put = (p, m, light, tint) => list.push([p, m instanceof Float32Array ? m : new Float32Array(m), light || 0, tint || WHITE]);
  const O1 = [0.91, 0.24, 0.13], tri = (a, b, c, col, al) => { for (const p of [a, b, c]) ov.push(p[0], p[1], p[2], col[0], col[1], col[2], al); };
  function ribbon(a, b, w, col, al) { const dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, p = [a[0] + nx, a[1], a[2] + nz], q2 = [a[0] - nx, a[1], a[2] - nz], r = [b[0] + nx, b[1], b[2] + nz], s = [b[0] - nx, b[1], b[2] - nz]; tri(p, q2, r, col, al); tri(q2, s, r, col, al); }
  function disc(x, y, z, r, col, al) { for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, b = (i + 1) / 12 * 2 * PI; tri([x, y, z], [x + cos(a) * r, y, z + sin(a) * r], [x + cos(b) * r, y, z + sin(b) * r], col, al); } }

  const v3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = a => hypot(a[0], a[1], a[2]) || 1e-6, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function along(p, d, ref) { const l = len(d), y = d.map(v => -v / l); let x = cross(y, ref); const m = len(x); x = x.map(v => v / m); const z = cross(x, y); return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]; }
  // Height of a soft surface touching the given robot parts: s = 1 lies on top of them, s = -1 is pressed down from below.
  // Widening by three cells and then smoothing by less can never dip into a part.
  const FX = 5, FZ = 6.5, FC = 0.03, FN = 62, FM = 44;
  function relief(items, s, floorY, weight) {
    let h = new Float32Array(FN * FM).fill(floorY);
    for (const [part, m] of items) { const d = part.dots; for (let i = 0; i < d.length; i += 3) {
      const x = m[0] * d[i] + m[4] * d[i + 1] + m[8] * d[i + 2] + m[12], z = m[2] * d[i] + m[6] * d[i + 1] + m[10] * d[i + 2] + m[14], a = floor((x - FX) / FC), b = floor((z - FZ) / FC); if (a < 0 || b < 0 || a >= FN || b >= FM) continue;
      const w = weight(x); if (w <= 0) continue; const y = floorY + (s * (m[1] * d[i] + m[5] * d[i + 1] + m[9] * d[i + 2] + m[13]) - floorY) * w, k = a * FM + b; if (y > h[k]) h[k] = y;
    } }
    const pass = (step, f) => { const o = new Float32Array(h.length); for (let a = 0; a < FN; a++) for (let b = 0; b < FM; b++) o[a * FM + b] = f(q => step ? h[clamp(a + q, 0, FN - 1) * FM + b] : h[a * FM + clamp(b + q, 0, FM - 1)]); h = o; };
    for (const d of [0, 1]) pass(d, g => max(g(-3), g(-2), g(-1), g(0), g(1), g(2), g(3)));
    const slope = FC * (s > 0 ? 1 : 1.5); for (let k = 0; k < h.length; k++) { if (k >= FM) h[k] = max(h[k], h[k - FM] - slope); if (k % FM) h[k] = max(h[k], h[k - 1] - slope); } for (let k = h.length - 1; k >= 0; k--) { if (k < h.length - FM) h[k] = max(h[k], h[k + FM] - slope); if (k % FM < FM - 1) h[k] = max(h[k], h[k + 1] - slope); }
    for (const d of [0, 1, 0, 1]) pass(d, g => (g(-1) + 2 * g(0) + g(1)) / 4);
    return (x, z) => { const a = clamp((x - FX) / FC - 0.5, 0, FN - 1.001), b = clamp((z - FZ) / FC - 0.5, 0, FM - 1.001), i = floor(a), j = floor(b), k = i * FM + j; return mix(mix(h[k], h[k + 1], b - j), mix(h[k + FM], h[k + FM + 1], b - j), a - i); };
  }
  function lay(at, n, m, p, color) {
    const out = new Float32Array(n * m * 10);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const q = (a, b) => p[clamp(a, 0, n - 1) * m + clamp(b, 0, m - 1)], a = v3(q(i + 1, j), q(i - 1, j), -1), b = v3(q(i, j + 1), q(i, j - 1), -1), nx = b[1] * a[2] - b[2] * a[1], ny = b[2] * a[0] - b[0] * a[2], nz = b[0] * a[1] - b[1] * a[0], l = (hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1);
      out.set([...p[i * m + j], nx / l, ny / l, nz / l, ...color(i), 0], (i * m + j) * 10);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, at * 40, out);
  }
  const TOP = 0.395, rim = z => sheet.e + 0.055 * sheet.k * clamp((abs(z - BED.z) - 0.12) / 0.2, 0, 1);                    // the open edge runs up a little beside the neck
  const cover = (x, z) => TOP + (sheet.body ? sheet.k * max(0, sheet.body(x, z) + 0.012 - TOP) * (1 + (R.mood === 'sleep' ? 0.03 * (1 + sin(clock * 1.8)) : 0)) : 0);
  const cushion = (x, z) => { const T0 = (1 - pow(min(1, abs(x - PILLOW.x) / PILLOW.rx), 3)) * (1 - pow(min(1, abs(z - BED.z) / PILLOW.rz), 3.4)), y = PILLOW.y + PILLOW.h * Math.sqrt(max(0, T0)); return sheet.head ? min(y, -sheet.head(x, z) - 0.004) : y; };
  function soften() {
    const pose = list.filter(q => q[0].dots), inBed = R.lie > 0, key = inBed ? pose.map(q => q[1].reduce((a, v, i) => a + v * (i + 1.37), 0).toFixed(3)).join() + sheet.e.toFixed(4) + sheet.k.toFixed(3) : 'made' + sheet.e.toFixed(4), moved = key !== sheet.key; if (!moved && R.mood !== 'sleep') return; sheet.key = key;
    if (moved) {
      sheet.body = inBed && sheet.k > 0 ? relief(pose.filter(q => q[0] !== P.head), 1, TOP - 0.012, x => clamp((sheet.e + 0.16 - x) / 0.05, 0, 1)) : null; const had = sheet.head; sheet.head = inBed ? relief(pose.filter(q => q[0] === P.head), -1, -1.2, () => 1) : null;
      if (sheet.head || had !== null || !sheet.laid) { const p = []; for (let i = 0; i < PILLOW.n; i++) for (let j = 0; j < PILLOW.m; j++) { const c = v => Math.sin(v * PI / 2), u = c(i / (PILLOW.n - 1) * 2 - 1), v = c(j / (PILLOW.m - 1) * 2 - 1), x = PILLOW.x + u * PILLOW.rx * (1 - 0.13 * v ** 6), z = BED.z + v * PILLOW.rz * (1 - 0.08 * u ** 6); p.push([x, cushion(x, z), z]); } lay(PILLOW.at, PILLOW.n, PILLOW.m, p, () => hex('#fff3cf')); sheet.laid = true; }
    }
    const slack = clamp(1 - (sheet.e - BED.x) / (BED.made - BED.x), 0, 1), p = [];
    for (const [s] of CLOTH.u) for (const c of CLOTH.v) {
      const t = clamp(s, 0, 1), z = BED.z + clamp(c, -1, 1) * 0.585, w = z - BED.z, x = BED.x + t * (rim(z) - BED.x); let X = x, Z = z;
      let Y = cover(x, z) + slack * clamp(s * 7, 0, 1) * (0.12 * Math.exp(-(((s - 0.7) / 0.25) ** 2)) * (1 + 0.22 * sin(w * 6 + 1)) + 0.03 * (1 + sin(s * 21 + w * 3 + sin(w * 5)))) + (s < 0.86 ? 0.014 * pow(abs(sin(s / 0.86 * PI * 5) * sin((c + 1) * PI * 3)), 0.6) : 0.006);   // folds, and the stitching of a quilt
      if (s > 1) { X += [0.02, 0.012, -0.05][s - 2]; Y -= [0.014, 0.034, 0.04][s - 2]; } if (abs(c) > 1) { Z = BED.z + sign(c) * 0.622; Y = abs(c) > 1.15 ? 0.14 : min(Y, 0.35); } if (s < 0) { X = BED.x - 0.03; Y = min(Y, s < -1.5 ? 0.15 - 0.09 * slack : 0.35); }
      p.push([X, Y, Z]);
    }
    const blue = hex('#3f7fd0'), white = hex(BONE); lay(CLOTH.at, CLOTH.u.length, CLOTH.v.length, p, i => CLOTH.u[i][1] ? white : blue);
  }
  function limb(M, a, b, l1, l2, bend, first, second) {
    let d = v3(b, a, -1); const L = min(len(d), (l1 + l2) * 0.998); d = d.map(v => v / len(v3(b, a, -1))); const m = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(max(0, l1 * l1 - m * m));
    let n = v3(bend, d, -dot(bend, d)); const nl = len(n); n = n.map(v => v / nl); const mid = v3(v3(a, d, m), n, h), end = v3(a, d, L), ref = Math.abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
    put(first, mul(M, along(a, v3(mid, a, -1), ref))); const F = along(mid, v3(end, mid, -1), ref); put(second, mul(M, F)); return { end: end, dir: v3(end, mid, -1), ref: ref };
  }
  const SIZE = 1.15, LAMP = { ok: [0.93, 0.34, 0.23], think: [1, 0.8, 0.22], happy: [1, 0.8, 0.22], sad: [0.5, 0.27, 0.25], sleep: [0.62, 0.24, 0.18] }; let glow = LAMP.ok;
  // Each foot is planted at a point of the floor and stays exactly there until it is lifted. The body moves over it and the
  // knees follow, so nothing can slide. p is the phase of the step, a how much it walks, f and l the forward and sideways share.
  const gait = { x: R.x, z: R.z, yaw: R.yaw, vx: 0, vz: 0, w: 0, p: 0, a: 0, f: 1, l: 0, last: 1 }, LEG = 0.125, SOLE = 0.02;
  const feet = [-1, 1].map(s => ({ s: s, x: R.x + s * 0.1, z: R.z, yaw: R.yaw, t: 1, T: 0.2, fx: 0, fz: 0, fy: 0, h: 0, heel: 0 }));
  const RUGS = [[4.5, 1.1, 6.5, 2.8], [1.6, 3.69, 8.8, 4.31], [3.95, 5.85, 5.25, 7.35]], ground = (x, z) => RUGS.some(r => x > r[0] && z > r[1] && x < r[2] && z < r[3]) || hypot(x - 8.95, z - 1.75) < 0.95 ? SOLE : 0;
  function under(s, ahead) { const y = R.yaw + clamp(gait.w * ahead, -0.7, 0.7), o = s * (0.1 + 0.03 * abs(gait.l) * gait.a) * SIZE; return [R.x + gait.vx * ahead + cos(y) * o, R.z + gait.vz * ahead - sin(y) * o, y]; }   // where foot s belongs, that many seconds from now
  function pace(dt) {
    if (!dt) return; const g = gait, dx = R.x - g.x, dz = R.z - g.z, d = hypot(dx, dz), dy = wrap(R.yaw - g.yaw), c = cos(R.yaw), s = sin(R.yaw); g.x = R.x; g.z = R.z; g.yaw = R.yaw;
    if (d > 0.3 || R.lie > 0.01) { g.vx = g.vz = g.w = g.a = 0; for (const n of feet) { [n.x, n.z, n.yaw] = under(n.s, 0); n.t = 1; n.heel = 0; } return; }
    g.vx = ease(g.vx, dx / dt, 28, dt); g.vz = ease(g.vz, dz / dt, 28, dt); g.w = ease(g.w, dy / dt, 28, dt); const v = hypot(g.vx, g.vz), w = abs(g.w);
    g.a = ease(g.a, max(clamp(v / 0.9, 0, 1), clamp(w / 7, 0, 1) * 0.45), 12, dt); if (d > 1e-4) { g.f = ease(g.f, (dx * s + dz * c) / d, 14, dt); g.l = ease(g.l, (dx * c - dz * s) / d, 14, dt); }
    const T0 = clamp(min(0.34 / max(v, 0.01), 0.9 / max(w, 0.01)), 0.11, 0.24), lift = (n, over) => { n.t = clamp(over / T0, 0, 0.5); n.T = T0; n.fx = n.x; n.fz = n.z; n.fy = n.yaw; n.h = n.heel; g.last = n.s; };
    let over = 0; for (const n of feet) if (n.t < 1) {
      n.t += dt / n.T; const k = clamp(n.t, 0, 1), e = k * k * (3 - 2 * k), [x, z, y] = under(n.s, (1 - k) * n.T + (v > 0.12 || w > 0.6 ? T0 / 2 : 0)); n.x = mix(n.fx, x, e); n.z = mix(n.fz, z, e); n.yaw = n.fy + wrap(y - n.fy) * e; if (n.t >= 1) { over = (n.t - 1) * n.T; n.t = 1; }
    }
    const off = n => { const [x, z, y] = under(n.s, 0); return hypot(n.x - x, n.z - z) + abs(wrap(n.yaw - y)) * 0.12; };
    if (feet.every(n => n.t === 1)) { const next = feet.find(n => n.s !== g.last); if (v > 0.12 || w > 0.6) lift(next, over); else { const n = off(feet[0]) > off(feet[1]) ? feet[0] : feet[1]; if (off(n) > 0.02) lift(n, 0); } }
    else for (const n of feet) if (n.t === 1 && off(n) > 0.27) lift(n, 0);         // about to be stretched too far: leave the ground early
    const m = feet.find(n => n.s === g.last); g.p = clamp(m.t, 0, 1) * PI + (g.last > 0 ? -PI / 2 : PI / 2);
  }
  function placeRobot(dt) {
    pace(dt);
    const a = gait.a, f = gait.f * a, p = gait.p, busy = O.parcel.held || O.ball.held || O.book ? 0.3 : 1, lie = R.lie * PI / 2, B = chain(T(R.x, R.hop + R.up, R.z), RY(R.yaw), RX(-lie), S(SIZE)); let hip = 0.275 - R.crouch - a * (0.008 + 0.026 * sin(p) * sin(p));
    const legs = feet.map(n => {
      if (lie > 0.02) { const at = [n.s * 0.1, 0.05, 0]; return { n: n, at: at, M: chain(B, T(at[0], 0, 0), RX(-0.25)) }; }
      const c = cos(n.yaw), s = sin(n.yaw), k = n.t, air = k < 1 ? sin(k * PI) * 0.07 * (0.45 + 0.55 * a) : 0, ahead = (R.x - n.x) * s + (R.z - n.z) * c;
      const tip = k < 1 ? n.h * max(0, 1 - k / 0.4) - 0.3 * a * sin(PI * clamp((k - 0.3) / 0.7, 0, 1)) : (n.heel = clamp((ahead - 0.06) / 0.16, 0, 1) * 0.6), piv = tip > 0 ? 0.11 : 0;   // the heel comes up first, then it lands on the heel
      const M = chain(T(n.x, ground(n.x, n.z) + air + R.hop, n.z), RY(n.yaw), S(SIZE), T(0, 0, piv), RX(tip), T(0, 0, -piv)), q = [M[4] * 0.05 + M[12] - R.x, M[5] * 0.05 + M[13] - R.hop, M[6] * 0.05 + M[14] - R.z], C = cos(R.yaw), D = sin(R.yaw), at = [(q[0] * C - q[2] * D) / SIZE, q[1] / SIZE, (q[0] * D + q[2] * C) / SIZE];
      hip = min(hip, max(0.15, at[1] + Math.sqrt(max(0, 0.0619 - (at[0] - n.s * 0.088) ** 2 - at[2] ** 2)))); if (R.hop < 0.02) disc(n.x + s * 0.03, SOLE + 0.004, n.z + c * 0.03, 0.105, [0.08, 0.08, 0.16], 0.2 * (1 - air * 9)); return { n: n, at: at, M: M };
    });
    for (const g of legs) { limb(B, [g.n.s * 0.088, hip, 0], g.at, LEG, LEG, [g.n.s * 0.25, 0, 1], P.thigh, P.shin); put(P.foot, g.M); }
    const twist = 0.17 * sin(p) * f * busy, body = chain(B, T(-cos(p) * 0.012 * a, hip - 0.03, 0), RY(twist), RX(R.lean + 0.07 * f), RZ(cos(p) * 0.035 * a)); put(P.torso, body);   // shoulders turn against the hips
    const head = chain(body, T(0, 0.355, 0), RY(R.head - twist), RX(R.nod - 0.26 - R.lean * 0.5 - 0.05 * f), RZ(cos(p) * -0.03 * a)); put(P.head, head);
    const mode = R.mood !== 'ok' ? R.mood : viz && viz.on && viz.t < 0.6 ? 'think' : 'ok'; glow = glow.map((g, i) => ease(g, LAMP[mode][i], 10, dt)); put(P.ears, head, 0, glow); put(P.chest, body, 0, glow);
    const shut = R.mood === 'sleep' || R.blink < 0.12 ? 0.12 : 1, sad = R.mood === 'sad', ey = FACE.y, ez = 0.267; lens = mul(head, T(0, ey, ez)).slice(12, 15);
    put(P.eye, chain(head, T(-FACE.x, ey, ez), RZ(sad ? -0.45 : 0), S(1, shut * (sad ? 0.75 : 1), 1)));
    R.wink = ease(R.wink, R.mood === 'happy' || R.smile > 0 && R.mood === 'ok' ? 1 : 0, 20, dt);   // the right eye mirrors the left one; for the K its middle moves back until it is an arrow
    if (R.wink > 0.03) for (const s of [1, -1]) { const back = FACE.w * R.wink; put(P.half, chain(head, T(FACE.x, ey + s * FACE.h, ez), RZ(atan2(-back, s * FACE.h)), S(1, hypot(back, FACE.h) / FACE.h, 1))); }
    else put(P.eye, chain(head, T(FACE.x, ey, ez), RZ(sad ? 0.45 : 0), S(1, shut * (sad ? 0.75 : 1), 1)));
    // carried things sit between the hands; free hands follow their pose, or a point in the world
    const local = p => { const d = [p[0] - body[12], p[1] - body[13], p[2] - body[14]], k = SIZE * SIZE; return [dot(d, body.slice(0, 3)) / k, dot(d, body.slice(4, 7)) / k, dot(d, body.slice(8, 11)) / k]; };
    let grip = null; for (const [o, half] of [[O.parcel, 0.17], [O.ball, 0.125]]) if (o.held) {
      o.k = ease(o.k || 0, 1, 7, dt); const a = R.arm[0], c = [0, 0.26 - 0.18 * cos(a), 0.235 + 0.05 * abs(sin(a))], m = mul(body, T(c[0], c[1], c[2])), p = o.from || (o.from = [o.x, o.y + (half > 0.15 ? 0.12 : 0), o.z]);
      const w = [mix(p[0], m[12], o.k), mix(p[1], m[13], o.k), mix(p[2], m[14], o.k)]; o.x = w[0]; o.y = w[1] - (half > 0.15 ? 0.12 : 0); o.z = w[2]; o.yaw = R.yaw + wrap((o.yaw || 0) - R.yaw) * (1 - o.k); grip = [local(w), half / SIZE + 0.07];
    }
    if (O.book) { grip = [[0, 0.17, 0.27], 0.15]; const m = chain(body, T(0, 0.185, 0.29), RX(-0.62 + 0.5)); put(P.book, m); if (O.flip > 0) put(P.page, chain(m, T(0, 0.04, 0), RZ(PI * (1 - O.flip)))); }
    [-1, 1].forEach((s, i) => {
      const q = R.arm[i] < 0.2 ? -s * sin(p - 0.15) * f : 0, r = R.arm[i] + q * 0.62 + (R.arm[i] < 0.2 ? 0.08 * a : 0), sh = [s * 0.222, 0.285, 0]; let t = v3(sh, [s * abs(sin(R.splay)), -cos(r) * cos(R.splay), sin(r)], 0.265 - 0.03 * a - 0.03 * max(0, q));   // the arm swings with the opposite leg
      const w = R.touch[i]; if (w) { const q = local(w); t = v3(t, v3(q, t, -1), R.hold[i]); } if (grip) t = v3(grip[0], [s * grip[1], 0, 0]);
      const e = limb(body, sh, t, 0.15, 0.15, [s * mix(0.9, 0.35, a), -0.5, mix(-0.5, -1, a)], P.upper, P.fore), d = grip ? [-s, 0, 0.25] : w && R.hold[i] > 0.5 && R.palm ? local(v3([body[12], body[13], body[14]], R.palm[i])) : e.dir; put(P.hand, mul(body, along(e.end, d, abs(d[2] / len(d)) > 0.9 ? [0, 1, 0] : [0, 0, 1])));
    });
  }
  // What it sees is lit as if by a lamp in its face. For every direction and distance: how high must something be to be seen from there?
  // Furniture throws shadows. The walls are cut low for the view from above, but for the robot they are full height.
  function shine() {
    const a0 = R.yaw + R.head, y = lens[1], dt = RANGE / FAR / 2;
    for (let r = 0; r < RAYS; r++) {
      const a = a0 + ((r + 0.5) / RAYS - 0.5) * FOV, s = sin(a) || 1e-6, c = cos(a) || 1e-6, X = lens[0], Z = lens[2]; let up = -9, end = min(((s > 0 ? HW : 0) - X) / s, ((c > 0 ? HD : 0) - Z) / c);
      for (const b of blocks) { const x0 = (b[0] - X) / s, x1 = (b[2] - X) / s, z0 = (b[1] - Z) / c, z1 = (b[3] - Z) / c, near = max(min(x0, x1), min(z0, z1)); if (near > 0 && near < min(max(x0, x1), max(z0, z1))) end = min(end, near); }
      for (let k = 0; k < FAR * 2; k++) { const t = (k + 1) * dt, x = X + s * t, z = Z + c * t, h = inside(x, z) ? tall[cell(x, z)] : 0; if (h > 0.06 && t > 0.15) up = max(up, (h - y) / t); if (k & 1) reachOf[(k >> 1) * RAYS + r] = 255 * max(clamp((y + up * t) / 1.2, 0, 1), clamp((t - end) / dt / 2 + 0.5, 0, 1)); }
    }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, farTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RAYS, FAR, gl.RED, gl.UNSIGNED_BYTE, reachOf); gl.activeTexture(gl.TEXTURE0);
  }
  function scene(dt) {
    list = []; ov = []; web = []; put(house, S(1)); placeRobot(dt);
    put(P.banana, chain(T(home.banana[0], 0.455, home.banana[1]), RY(0.35), S(1.45))); const e = O.egg; if (e.s > 0.01) put(P.egg, chain(T(e.x, e.y + (e.roll ? 0.085 : 0), e.z), RZ(e.roll), T(0, e.roll ? -0.105 : 0, 0), S(e.s))); if (O.splat) put(P.splat, chain(T(O.splat.x, O.splat.y, O.splat.z), S(1.35 * O.splat.s)));
    put(P.parcel, chain(T(O.parcel.x, O.parcel.y, O.parcel.z), RY(O.parcel.yaw))); put(P.ball, chain(T(O.ball.x, O.ball.y, O.ball.z), RX(O.ball.spin))); LAMPS.slice(0, 2).forEach(l => put(P.shade, T(...l), l === lampAt ? lampOn * 0.9 : 0)); if (lampAt === LAMPS[2]) put(P.bulb, T(...lampAt), lampOn * 0.9);
    soften(); put(P.cloth, S(1)); put(P.pillow, S(1));
    if (O.elephant) { const g = O.elephant; put(P.elephant, chain(T(g.x, g.wag > 0 ? abs(sin(clock * 9)) * 0.1 : 0, g.z), RY(g.yaw + (g.wag > 0 ? sin(clock * 9) * 0.25 : 0)), S(g.s * 1.1))); }
    sight = calm ? 0 : ease(sight, job && (now === 'explore' || now === 'find') && !R.lie && R.mood !== 'sleep' ? 1 : 0, 6, dt); if (sight > 0.01) shine();
    if (viz) {
      const fade = viz.fade, at2 = i => i < 0 ? [viz.x, 0.034, viz.z] : [graph[i].x, 0.034, graph[i].z];
      const ink = [0.13, 0.17, 0.25], born = i => i < 0 || clock >= graph[i].born, other = ov; ov = web;
      graph.forEach((n, i) => n.adj.forEach(([j, d, t]) => { if (j > i || clock <= t) return; const a = at2(j), b = at2(i), k = min(1, (clock - t) * SPREAD / d); ribbon(a, [mix(a[0], b[0], k), a[1], mix(a[2], b[2], k)], 0.026, ink, 0.5 * fade); }));   // grows out of the older viewpoint, so what you see is connected at any moment
      const reachD = viz.t * 16; viz.edges.forEach(([a, b, d]) => { if (d < reachD && born(a) && born(b)) ribbon(at2(a), at2(b), 0.03, O1, clamp(0.6 - (reachD - d) * 0.035, 0, 0.6) * fade); });
      graph.forEach((n, i) => { if (!born(i)) return; const pop = min(1, (clock - n.born) * 5), g = pop * (n.g ? 0.05 + min(0.085, 0.045 * Math.sqrt(n.g)) : 0.042); if (n.g) { for (const s of [-1, 1]) tri([n.x + sin(n.yaw + s) * g, 0.04, n.z + cos(n.yaw + s) * g], [n.x + sin(n.yaw) * g * 2, 0.04, n.z + cos(n.yaw) * g * 2], [n.x, 0.04, n.z], O1, 0.95 * fade); } disc(n.x, 0.042, n.z, g, n.g ? O1 : ink, (n.g ? 0.95 : 0.75) * fade); });
      let a = [viz.x, 0.05, viz.z]; const shownLen = viz.t * 9 - 1.5; viz.path.every((j, k) => { if (k > shownLen || !born(j)) return false; const b = [graph[j].x, 0.05, graph[j].z]; ribbon(a, b, 0.075, O1, 0.95 * fade); disc(b[0], 0.052, b[2], 0.0375, O1, 0.95 * fade); a = b; return true; });
      ov = other;
    }
    if (foot) {                                                                     // where the robot could stand, facing the way it faces now
      const yaw = R.yaw, blue = [0.2, 0.52, 0.86]; for (let j = 46; j < GH; j++) { let from = -1; for (let i = 0; i <= 34; i++) { const ok = i < 34 && fits((i + 0.5) * Q, (j + 0.5) * Q, yaw); if (ok && from < 0) from = i; if (!ok && from >= 0) { const x0 = from * Q, x1 = i * Q, z0 = j * Q, z1 = z0 + Q; tri([x0, 0.021, z0], [x1, 0.021, z0], [x1, 0.021, z1], blue, 0.42); tri([x0, 0.021, z0], [x1, 0.021, z1], [x0, 0.021, z1], blue, 0.42); from = -1; } } }
    }
    if (foot) { const w = 0.33, d = 0.19, c = (a, b) => [R.x + cos(R.yaw) * a + sin(R.yaw) * b, 0.05, R.z - sin(R.yaw) * a + cos(R.yaw) * b]; let ok = true; for (let i = -4; i <= 4; i++) for (const m of [-1, 0, 1]) { const y = c(i / 4 * w, m * d), u = clamp(y[0], 1.55, 1.95), hit = y[0] > 1.55 && y[0] < 1.95 + 0.12 && abs(y[2] - GAP) > 0.25; if (hit && u) ok = false; } const col = ok ? [0.1, 0.62, 0.3] : O1, k = [c(-w, -d), c(w, -d), c(w, d), c(-w, d)]; tri(k[0], k[1], k[2], col, 0.3); tri(k[0], k[2], k[3], col, 0.3); k.forEach((p, i) => ribbon(p, k[(i + 1) % 4], 0.04, col, 1)); }
    links.forEach(l => { const col = l.c ? [0.25, 0.5, 0.82] : [0.95, 0.65, 0.1]; let a = l.a; for (let i = 1; i <= 14; i++) { const t = i / 14, b = [mix(l.a[0], l.b[0], t), mix(l.a[1], l.b[1], t) + sin(t * PI) * 0.5, mix(l.a[2], l.b[2], t)]; ribbon(a, b, 0.02 + 0.08 * l.p, col, 0.25 + 0.7 * l.p); a = b; } });
  }
  function paint(dt = 0) {
    scene(dt); gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(vao); gl.viewport(0, 0, SH, SH); gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.u.uVP, false, LVP);
    if (!baked) { baked = true; gl.bindFramebuffer(gl.FRAMEBUFFER, still); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u.uM, false, new Float32Array(S(1))); gl.drawElements(gl.TRIANGLES, house.n, gl.UNSIGNED_INT, 0); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, still); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo); gl.blitFramebuffer(0, 0, SH, SH, 0, 0, SH, SH, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (const [p, m] of list) if (p !== house) { gl.uniformMatrix4fv(depth.u.uM, false, m); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, p.s * 4); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(sky[0], sky[1], sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = main.u; gl.useProgram(main.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uL, false, LVP); gl.uniform3fv(u.uSun, sunDir); gl.uniform1f(u.uDay, day); gl.uniform1f(u.uWarm, glowing); gl.uniform4f(u.uLamp, lampAt[0], lampAt[1], lampAt[2] + 0.12, lampOn * mix(1, 0.3, day));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.uSh, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.uniform1i(u.uMap, 0);
    gl.uniform3fv(u.uEye, cam.eye); gl.uniform1i(u.uFar, 2); gl.uniform4f(u.uLens, lens[0], lens[1], lens[2], sight); gl.uniform2f(u.uLook, sin(R.yaw + R.head), cos(R.yaw + R.head));
    const solids = l => { gl.useProgram(main.p); gl.bindVertexArray(vao); for (const [p, m, light, tint] of l) { gl.uniformMatrix4fv(u.uM, false, m); gl.uniform1f(u.uGlow, light); gl.uniform3fv(u.uTint, tint); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, p.s * 4); } };
    const marks = (v, a) => { if (!v.length) return; gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.u.uVP, false, VP); gl.uniform1f(flat.u.uA, a); gl.bindVertexArray(vao2); gl.bindBuffer(gl.ARRAY_BUFFER, buf2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7); gl.depthMask(true); gl.disable(gl.BLEND); };
    solids(list.slice(0, 1)); gl.depthFunc(gl.GREATER); marks(web, 0.4); gl.depthFunc(gl.LESS);   // the graph shows faintly through the walls, so it does not seem to break at a door
    solids(list.slice(1)); marks(web, 1); marks(ov, 1);
    // speech bubble and percentage tags are ordinary page text
    if (!bubble.hidden) {
      const [x, y] = toScreen(R.x + 0.95 * R.lie, 1.36 + R.hop + 0.02 * R.lie, R.z), w = bubble.offsetWidth, h = bubble.offsetHeight, X = clamp(x - w / 2, 6, max(6, cam.W - w - 6)), Y = max(4, y - h - 10);
      if (!below) below = links.map(tagAt).concat(hitWord ? [hitWord.at] : []).some(p => { const [a, b] = toScreen(...p); return a > X - 30 && a < X + w + 30 && b > Y - 8 && b < Y + h + 30; });   // never cover a number or the word it means
      bubble.style.transform = 'translate(' + X.toFixed(1) + 'px,' + (below ? min(cam.H - h - 6, toScreen(R.x, 0, R.z)[1] + 16) : Y).toFixed(1) + 'px)';
    }
    if (wordsOn) for (const w of WORDS) { const [x, y] = toScreen(...w.at); w.el.style.transform = 'translate(-50%,-100%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
    tags.forEach((t, i) => { const l = links[i]; t.hidden = !l; if (l) { const [x, y] = toScreen(...tagAt(l)); t.textContent = Math.round(l.p * 100) + '%'; t.style.transform = 'translate(' + (x - 20).toFixed(1) + 'px,' + (y - 12).toFixed(1) + 'px)'; } });
  }

  /* ---------- time ---------- */
  function update(dt) {
    clock += dt; if (job) { if (job.next(dt).done) { job = null; rest = 2.4; R.headT = 0; } } else if (!touched && !calm && atHome() && lineup < ORDER.length - 1) { rest -= dt; if (rest < 0) ask(ORDER[++lineup]); } else if (rest > 0) { rest -= dt; if (rest <= 0 && now !== 'bed') { R.mood = 'ok'; if (atHome()) say('What should I do next?'); } }
    R.smile -= dt; if (!job && R.smile < -4.5) R.smile = 1.3; if (O.flip > 0) O.flip = max(0, O.flip - dt * 2.4); if (O.book && R.smile <= 0) R.nodT = 0.3;   // now and then it smiles, and then its face reads K
    if (talk > 0 && (talk -= dt) <= 0) hush();
    sheet.e = ease(sheet.e, sheet.to, 4, dt); if (abs(sheet.e - sheet.to) < 0.001) sheet.e = sheet.to; sheet.k = sheet.kT > sheet.k ? min(1, sheet.k + dt * 5) : sheet.kT;
    R.arm = R.arm.map((a, i) => ease(a, R.armT[i], 11, dt)); R.hold = R.hold.map((a, i) => ease(a, R.holdT[i], 9, dt)); R.lean = ease(R.lean, R.leanT, 12, dt); R.crouch = ease(R.crouch, R.crouchT, 12, dt); R.head = ease(R.head, R.headT, 8, dt); R.nod = ease(R.nod, R.nodT, 8, dt);
    if (R.hopT > 0) { R.hopT -= dt * 3; R.hop = abs(sin(max(0, R.hopT) * PI)) * 0.2; } else R.hop = 0; R.blink -= dt; if (R.blink < 0) R.blink = 1.5 + random() * 3.5;
    day = ease(day, dayT, 3, dt); lampOn = ease(lampOn, lampT, 9, dt); links.forEach(l => { l.p = ease(l.p, l.to, 3.5, dt); }); if (O.elephant) { O.elephant.s = ease(O.elephant.s, 1, 7, dt); O.elephant.wag -= dt; }
    if (viz) { viz.t += dt; viz.fade = ease(viz.fade ?? 1, viz.on ? 1 : 0, 5, dt); } sense();
    let dirty = false; const k = 1 - exp(-5.5 * dt); for (let i = 0; i < N; i++) { const d = seen[i] - shown[i]; if (d > 0.004 || d < -0.004) { shown[i] += d * (d < 0 ? min(1, k * 1.6) : k); mapData[i * 2] = shown[i] * 255; dirty = true; } }
    if (dirty) { gl.bindTexture(gl.TEXTURE_2D, map); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RG, gl.UNSIGNED_BYTE, mapData); }
  }
  function size() { const b = stage.getBoundingClientRect(); if (!b.width) return; cam.W = b.width; cam.H = b.height; let d = min(2, devicePixelRatio || 1) * scale; d = min(d, Math.sqrt((small ? 1.3e6 : 3.2e6) / (b.width * b.height))); const w = Math.round(b.width * d), h = Math.round(b.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  let last = 0, visible = true, slow = 0, frames = 0, skip = false;
  function frame(t) {
    requestAnimationFrame(frame); const gapMs = t - last;
    if (!visible || document.hidden) { last = t; return; }
    if (scrolled) onScroll();
    if (!job && !drag && actWait <= 0 && sky.every((v, i) => v === skyT[i]) && (skip = !skip)) return;   // half the frame rate when nothing happens
    last = t; const dt = min(0.05, gapMs / 1000 || 0); if (actWait > 0 && !paused && (actWait -= dt) <= 0) play(); if (!paused) update(dt); camera(dt); paint(paused ? 0 : dt);
    // if the device cannot keep up, draw fewer pixels
    if (job && gapMs < 200) { slow = slow * 0.95 + gapMs * 0.05; if (++frames > 60 && slow > 25 && scale > 0.7) { scale *= 0.85; frames = 0; size(); } }
  }

  /* ---------- touching the house ---------- */
  let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yawT, moved: false }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (abs(dx) > 7) { drag.moved = true; cam.yawT = clamp(drag.yaw - dx * 0.006, 0.08, 1.35); } }, { passive: true });
  cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(), n = toScreen(R.x, 0.6, R.z); if (hypot(e.clientX - b.left - n[0], e.clientY - b.top - n[1]) < max(26, cam.ppu * 0.5)) R.smile = max(R.smile, 0.5); }, { passive: true });
  addEventListener('pointercancel', () => { drag = null; });
  addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d || d.moved || abs(e.clientY - d.y) > 9) return; touched = true;
    const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, [x, z] = toFloor(px, py), near = toScreen(R.x, 0.6, R.z);
    if (hypot(px - near[0], py - near[1]) < max(26, cam.ppu * 0.5)) { if (R.lie > 0.5) { say('Five more minutes…'); return; } R.hopT = 1; R.mood = 'happy'; say(['Hello!', 'That tickles.', 'Beep.', 'Need something found?'][floor(random() * 4)]); if (!job) rest = 2; return; }
    if (!inside(x, z)) return;
    if (now === 'read' || now === 'bed') O.book = false;
    if (now === 'find') { if (clear[cell(x, z)] < 0.12) { say('Pick a spot on the floor.'); return; }
      const room = roomAt(x, z); if (room !== 1 && room !== 2 && room !== 5) { say(['Elephants can’t cook. Try the playroom.', '', '', 'Too busy here. Try the playroom.', 'Nobody keeps toys here. Try the bedroom.', '', 'No toys in the study. Try the playroom.'][room]); return; } chosen = [x, z]; ask('find'); return; }
    ask('stroll', x, z);
  });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('nogl'); });
  if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(stage);
  roomW = [1, 1, 1, 1, 1, 1, 1]; tidy(); onScroll(); size(); camera(0); if (calm) { play(); sense(); rest = 0.1; } else play();
  root.classList.add('ready'); requestAnimationFrame(t => { last = t; frame(t); });
})();

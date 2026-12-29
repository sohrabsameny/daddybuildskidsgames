/* The forest: an old hollow tree with an owl, a picture on a line between two birches, a fox, deer and a camp fire. */
(function (PW) {
  'use strict';
  /* ---- small helpers: all paths of this file are written in hundredths, u() makes book measures of them */
  const f4 = (v) => +v.toFixed(4), u = (d, s = 0.01) => d.replace(/-?(?:\d+\.?\d*|\.\d+)/g, (q) => ' ' + f4(q * s));
  const poly = (list) => 'M' + list.map(([x, y]) => `${f4(x)} ${f4(y)}`).join('L') + 'Z';
  const dot = (x, y, r, q = r, n = 14) => poly(PW.range(n, (i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * q]; }));
  /** a pointed leaf from (x, y) in the direction a (0 = right, a quarter = up) */
  const leaf = (x, y, l, w, a) => { const c = Math.cos(a), s = Math.sin(a), p = (q, r) => `${f4(x + c * q - s * r)} ${f4(y + s * q + c * r)}`; return `M${p(0, 0)}C${p(l * 0.25, w)} ${p(l * 0.7, w * 0.8)} ${p(l, 0)}C${p(l * 0.7, -w * 0.8)} ${p(l * 0.25, -w)} ${p(0, 0)}Z`; };
  /** the soft line through points [x, y, half width]; bone(p)(t) gives [x, y, half width, sideways x, sideways y] */
  const bone = (p) => {
    const n = p.length - 1, at = (i) => p[Math.max(0, Math.min(n, i))], raw = (t) => { const w = Math.max(0, Math.min(n - 1e-6, t * n)), i = Math.floor(w), v = w - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * v + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * v * v + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * v * v * v)); };
    return (t) => { const [x, y, r] = raw(t), a = raw(t - 0.02), b = raw(t + 0.02), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, y, r, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  };
  /** a limb: the outline around such a line, from t0 to t1; teeth: a furry edge at the beginning instead of a round one */
  const limb = (p, t0 = 0, t1 = 1, teeth = 0) => {
    const at = bone(p), n = Math.max(3, Math.round((p.length - 1) * 5 * (t1 - t0))), L = [], R = [], cap = (q, s) => { const [x, y, r, nx, ny] = at(q); return [0.75, 0.5, 0.25].map((v) => { const a = v * Math.PI - Math.PI / 2; return [x + (nx * Math.sin(a) + ny * Math.cos(a)) * r * s, y + (ny * Math.sin(a) - nx * Math.cos(a)) * r * s]; }); };
    for (let i = 0; i <= n; i++) { const [x, y, r, nx, ny] = at(t0 + ((t1 - t0) * i) / n); L.push([x + nx * r, y + ny * r]); R.push([x - nx * r, y - ny * r]); }
    const [x, y, r, nx, ny] = at(t0), first = teeth ? PW.range(teeth * 2 - 1, (i) => { const q = -1 + (i + 1) / teeth, o = i % 2 ? -0.1 : 0.55; return [x + (nx * q - ny * o) * r, y + (ny * q + nx * o) * r]; }) : cap(t0, -1);
    return poly([...L, ...cap(t1, 1), ...R.reverse(), ...first]);
  };
  /** leaves of a tree as one round cloud with n bumps */
  const puff = (x, y, rx, ry, n = 10, v = 0) => { const at = (i, q) => { const a = ((i + 0.22 * Math.sin(i * 2.4 + v)) / n) * Math.PI * 2 + v; return `${f4(x + Math.cos(a) * rx * q)} ${f4(y + Math.sin(a) * ry * q)}`; }; let d = `M${at(0, 1)}`; for (let i = 0; i < n; i++) d += `Q${at(i + 0.5, 1.13 + 2.6 / n)} ${i === n - 1 ? at(0, 1) : at(i + 1, 1)}`; return d + 'Z'; };
  /** glues parts that never move against each other to one single sheet with many colours, so that all the details stay light work */
  const tinted = new WeakMap(), glue = (k, ...parts) => {
    const T = k.T, all = k.group(...parts), by = new Map(), v = new T.Vector3(), N = new T.Matrix3(), book = PW.world.book; all.updateMatrixWorld(true);
    if (!tinted.has(book)) { const m = k.stick(0, 0, 0, 0, 1, 0, 1, '#ffffff').material.clone(); m.vertexColors = true; tinted.set(book, m); }
    const one = tinted.get(book), plain = (m) => m.map === one.map && !m.userData.glow;
    all.traverse((m) => {
      if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, mats = [m.material].flat(), { position: p, normal: q, uv } = g.attributes, back = m.matrixWorld.determinant() < 0; N.getNormalMatrix(m.matrixWorld);
      for (const r of mats.length > 1 ? g.groups : [{ start: 0, count: p.count, materialIndex: 0 }]) {
        const mat = mats[r.materialIndex], key = plain(mat) ? one : mat, c = mat.color; if (!by.has(key)) by.set(key, [[], [], [], []]); const [P, Q, U, C] = by.get(key);
        for (let i = 0; i < r.count; i++) { const j = r.start + (back ? i - (i % 3) + [0, 2, 1][i % 3] : i); v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, j).applyMatrix3(N).normalize(); Q.push(v.x, v.y, v.z); U.push(uv.getX(j), uv.getY(j)); C.push(c.r, c.g, c.b); }
      }
    });
    return k.group(...[...by].map(([mat, [P, Q, U, C]]) => { const g = new T.BufferGeometry(); [['position', P, 3], ['normal', Q, 3], ['uv', U, 2], ['color', C, 3]].forEach(([w, l, n]) => { if (w !== 'color' || mat === one) g.setAttribute(w, new T.Float32BufferAttribute(l, n)); }); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }));
  };
  /** a cut-out written in hundredths (or in s) at the depth z */
  const cutter = (k, s = 0.01) => (d, color, z = 0, o = {}) => k.at(k.cut(u([d].flat().join(''), s), color, o), 0, 0, z);
  const flip = (part) => { part.scale.x = -1; return part; };
  const wave = (t, n) => Math.sin(t * Math.PI * 2 * n), hill = (t) => Math.sin(t * Math.PI), smooth = (t) => PW.ease.inOut(PW.clamp(t, 0, 1));
  /** up to 1 between a and b, stays there, and down again between c and d */
  const stay = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));

  /* ---- things that are needed more than once */
  /** a fir tree with hanging branches: middle x, half width w, height h; side 1 or -1: only one half */
  const fir = (x, w, h, n = 4, side = 0) => {
    const y = (i) => h * (0.1 + 0.9 * (i / n) ** 0.92), r = (i) => w * (1 - (i / n) * 0.82), one = (s) => { const p = []; for (let i = 0; i < n; i++) { p.push(`L${f4(x + s * r(i))} ${f4(y(i) - h * 0.015)}`); p.push(i < n - 1 ? `Q${f4(x + s * r(i + 1) * 0.72)} ${f4(y(i) + (y(i + 1) - y(i)) * 0.42)} ${f4(x + s * r(i + 1) * 0.5)} ${f4(y(i + 1) + h * 0.02)}` : `Q${f4(x + s * r(i) * 0.3)} ${f4(y(i) + (h - y(i)) * 0.5)} ${f4(x)} ${f4(h)}`); } return p; };
    const back = () => { const p = []; for (let i = n - 1; i >= 0; i--) { if (i < n - 1) p.push(`Q${f4(x - r(i + 1) * 0.72)} ${f4(y(i) + (y(i + 1) - y(i)) * 0.42)} ${f4(x - r(i))} ${f4(y(i) - h * 0.015)}`); else p.push(`Q${f4(x - r(i) * 0.3)} ${f4(y(i) + (h - y(i)) * 0.5)} ${f4(x - r(i))} ${f4(y(i) - h * 0.015)}`); if (i) p.push(`L${f4(x - r(i) * 0.5)} ${f4(y(i) + h * 0.02)}`); } return p; };
    const t = w * 0.11, y0 = f4(y(0) + h * 0.01);
    return side ? `M${x} 0L${f4(x + side * t)} 0L${f4(x + side * t)} ${y0}` + one(side).join('') + `Z` : `M${f4(x - t)} 0L${f4(x + t)} 0L${f4(x + t)} ${y0}` + one(1).join('') + back().join('') + `L${f4(x - t)} ${y0}Z`;
  };
  /** a paper lantern, its upper end is at (0, 0, 0) */
  const lantern = (k, color = '#ffe0a0', s = 1, cap = '#8e3b2a') => {
    const g = glue(k, k.at(k.lathe([[0.022, 0], [0.043, 0.02], [0.043, 0.066], [0.022, 0.086]], 6, color, { glow: '#ffb03c' }), 0, -0.1, 0), k.at(k.lathe([[0.001, 0], [0.026, 0], [0.026, 0.012], [0.006, 0.02], [0.001, 0.02]], 6, cap), 0, -0.016, 0), k.at(k.lathe([[0.001, 0], [0.026, 0], [0.026, 0.01], [0.001, 0.01]], 6, cap), 0, -0.108, 0));
    g.scale.setScalar(s); return g;
  };
  /** fallen leaves [x, z, angle, size, colour] around a place; they fly out from its middle */
  const strew = (k, x, z, list, from, to) => { const g = glue(k, ...list.map(([a, b, w, s, col], i) => k.at(k.cut(u(leaf(-4 * s, 0, 8 * s, 2.7 * s, 0)), col, { thick: 0.004 }), a, -b, i * 0.0006, 0, 0, w))), all = k.group(g); all.rotation.x = -Math.PI / 2; k.slide(all, x, 0.006, z, { from, to }); k.move((t) => g.scale.set(Math.max(0.01, t), Math.max(0.01, t), 1), from, to); };
  const MAPLE = 'M0 -9.6L-2.2 -5.8L-4.4 -6.6L-4 -2.4L-7.6 -3.2L-6.8 -1L-9 .8L-5 3.4L-5.6 5.4L-.7 4.6L-.45 9.4H.45L.7 4.6L5.6 5.4L5 3.4L9 .8L6.8 -1L7.6 -3.2L4 -2.4L4.4 -6.6L2.2 -5.8Z';

  PW.worlds.forest = {
    desk: '#2c4a36', nightDesk: '#1f3b46', cover: '#b4502a',
    ground: '#65743a', sky: '#f7e6b0', nightSky: '#22386a',
    printGround(g, w, h, c) {
      g.fillStyle = c('#7c8b45'); g.beginPath(); g.ellipse(1.5, 1.25, 1.02, 0.5, 0, 0, 7); g.fill();
      g.strokeStyle = c('#b9a367'); g.lineWidth = 0.17; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.55, 2.1); g.bezierCurveTo(0.75, 1.55, 1.2, 1.5, 1.55, 1.42); g.bezierCurveTo(1.9, 1.34, 2.1, 1.22, 2.95, 1.42); g.stroke(); g.lineWidth = 0.09; g.beginPath(); g.moveTo(0.38, 1.45); g.quadraticCurveTo(0.42, 1.68, 0.74, 1.72); g.stroke();
      const r = PW.random(4); g.strokeStyle = c('#74843f'); g.lineWidth = 0.008;
      for (let i = 0; i < 150; i++) { const x = r.f() * w, y = r.f() * h; g.beginPath(); for (const q of [-0.014, 0, 0.014]) { g.moveTo(x, y); g.lineTo(x + q, y - 0.03); } g.stroke(); }
    },
    printSky(g, w, h, c) { g.fillStyle = c('#fbefc6'); for (const [x, y, r] of [[2.05, 0.5, 0.62], [2.05, 0.5, 0.42]]) { g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
      g.strokeStyle = c('#cdb97c'); g.lineWidth = 0.011; g.lineCap = g.lineJoin = 'round'; // wild geese fly south
      for (const [x, y] of [[1.36, 0.3], [1.29, 0.25], [1.215, 0.215], [1.14, 0.17], [1.3, 0.355], [1.235, 0.41], [1.17, 0.47]]) { g.beginPath(); g.moveTo(x - 0.032, y - 0.02); g.quadraticCurveTo(x - 0.012, y - 0.016, x, y); g.quadraticCurveTo(x + 0.012, y - 0.016, x + 0.032, y - 0.02); g.stroke(); }
    },
    printNight(g, w, h) {
      const r = PW.random(23), star = (x, y, q, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); };
      for (let i = 0; i < 44; i++) { const x = r.f() * w, y = r.f() * h * 0.72, q = 0.005 + r.f() * 0.008; if (x < 0.86 || x > 1.6 || y > 0.6) star(x, y, q, i % 5 ? '#fff6dc' : '#ffd98a'); }
      const bear = [[0.92, 0.2], [1.03, 0.17], [1.12, 0.22], [1.22, 0.27], [1.25, 0.4], [1.42, 0.43], [1.45, 0.29]]; // the stars of the great bear
      g.strokeStyle = '#4b63a0'; g.lineWidth = 0.006; g.beginPath(); bear.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(...bear[3]); g.stroke(); for (const [x, y] of bear) star(x, y, 0.015, '#ffeebb');
    },
    pieces: [
      /* 1 three rows of far firs, the nearest ones are folded in the middle */
      (k) => {
        const row = (list, hillside, dark, light) => { const c = cutter(k); return glue(k, c([hillside, ...list.map(([x, w, h]) => fir(x, w, h))], dark), c(list.map(([x, w, h]) => fir(x, w, h, 4, -1)), light, 0.012, { thick: 0.004 })); };
        const far = PW.range(17, (i) => [-123 + i * 15.4, 10 + (i % 3) * 1.5, 62 + 16 * Math.cos((i - 1) * 0.42) + (i * 7 % 5) * 3]), mid = PW.range(13, (i) => [-122 + i * 20.3, 13 + (i % 2) * 2, 45 + 12 * Math.cos((i - 0.5) * 0.52) + (i * 3 % 4) * 4]);
        k.pop(row(far, 'M-136 0V34C-90 44 -50 20 0 18C50 16 90 38 136 34V0Z', '#8db7a6', '#a3c7b3'), 0, -0.9, { to: 0.6 });
        k.pop(row(mid, 'M-136 0V20C-90 26 -50 12 0 10C50 10 90 22 136 20V0Z', '#5b9185', '#6da294'), 0, -0.8, { from: 0.2, to: 0.8 });
        const folded = (w, h, n) => { const c = cutter(k), a = c(fir(0, w, h, n, 1), '#2f655f'), b = flip(c(fir(0, w, h, n, 1), '#3f7a72')); a.rotation.y = 0.6; b.rotation.y = -0.6; return glue(k, a, b); };
        [[-1.18, -0.68, 21, 88, 5], [1.17, -0.62, 22, 104, 5], [0.92, -0.72, 18, 78, 5]].forEach(([x, z, w, h, n], i) => k.pop(folded(w, h, n), x, z, { from: 0.4 + i * 0.12, to: 0.76 + i * 0.12 }));
        // a bear lives behind the trees; he stands up when he is called, waves and hides again
        const c = cutter(k), F = '#8f5b39', bear = k.group(glue(k, c('M-17 0V42C-17 55 -11 63 0 63C11 63 17 55 17 42V0Z', F, 0, { thick: 0.03, side: '#6f452b' }), c(dot(0, 34, 10.5, 17, 20), '#c08d5c', 0.03, { thick: 0.004 }), c([dot(-9, 82, 4.4), dot(9, 82, 4.4), dot(0, 72.6, 12.8, 11, 22)], F, 0.034, { thick: 0.022, side: '#6f452b' }), c([dot(-9, 82, 2.5), dot(9, 82, 2.5)], '#d09a6c', 0.056, { thick: 0.003 }), c(dot(0, 68.6, 6.4, 4.9, 18), '#efd0a4', 0.056, { thick: 0.006 }),
          c(['M0 68.8C-1.6 69.4 -2.6 70.8 -2.2 71.8C-1.4 72.7 1.4 72.7 2.2 71.8C2.6 70.8 1.6 69.4 0 68.8Z', limb([[-2.6, 67.2, 0.25], [-1.2, 66.1, 0.32], [0, 67, 0.32], [1.2, 66.1, 0.32], [2.6, 67.2, 0.25]])], '#2f1f19', 0.062, { thick: 0.003 }), c([dot(-4.9, 74.6, 1.25, 1.45, 12), dot(4.9, 74.6, 1.25, 1.45, 12)], '#2f1f19', 0.056, { thick: 0.004 }), c([dot(-4.5, 75.1, 0.42, 0.42, 8), dot(5.3, 75.1, 0.42, 0.42, 8)], '#ffffff', 0.06, { thick: 0.002 }), c([dot(-8, 70.4, 1.7, 1.2, 10), dot(8, 70.4, 1.7, 1.2, 10)], '#e0906c', 0.056, { thick: 0.002 })));
        const paw = glue(k, c(limb([[0, 0, 5], [5, 10, 4.4], [7, 24, 4.7]]), F, 0, { thick: 0.02, side: '#6f452b' }), c([dot(7, 24.6, 2.2, 2), dot(4, 27.7, 0.9, 0.9, 8), dot(7, 28.7, 0.9, 0.9, 8), dot(10, 27.7, 0.9, 0.9, 8)], '#d09a6c', 0.02, { thick: 0.003 })); paw.position.set(0.14, 0.5, 0.032); bear.add(paw); bear.visible = false; k.slide(bear, 0.12, 0, -0.862);
        k.act((t) => { const q = stay(t, 0.04, 0.32, 0.7, 0.96); bear.visible = q > 0.001; bear.position.y = (q - 1) * 0.6 + q * 0.03; bear.rotation.z = 0.05 * wave(t, 1) * q; paw.rotation.z = -0.12 + 0.34 * wave(t, 4) * stay(t, 0.28, 0.4, 0.62, 0.72); }, 2.6);
      },
      /* 2 the sun, in the evening it turns round and is a moon */
      (k) => { k.sunmoon(0.86, 1.34, -0.66, { color: '#f2952e', ray: '#f7b445' }); },
      /* 3 the old hollow tree with its owl */
      (k) => {
        const c = cutter(k), hole = 'M0 25C7.5 25 10.6 31 10.2 38.5C9.8 46 5.6 52 0 52C-5.6 52 -9.8 46 -10.2 38.5C-10.6 31 -7.5 25 0 25Z', rim = 'M0 22.6C9.6 22.6 13 30 12.6 38.5C12.2 47.6 7 54.6 0 54.6C-7 54.6 -12.2 47.6 -12.6 38.5C-13 30 -9.6 22.6 0 22.6Z';
        const trunk = 'M-34 0C-27 2 -21 6 -19 15C-17.5 24 -18 34 -18 44C-18 54 -23 63 -32 71L-28 76C-20 71 -14 67 -10 63C-9 71 -10 81 -13 93L-6 95C-3 85 -2 76 1 67C7 71 14 77 21 87L27 83C21 73 18 62 17 50C16 38 16 26 18 15C20 7 26 2 34 0H23C19 2.6 14 2.6 10 0H-6C-10 2.6 -15 2.6 -19 0Z';
        const root = (a) => k.at(k.cut(u('M0 0H15C9 1.4 4.4 6 3 19L0 21Z'), '#9c6440', { thick: 0.016, side: '#7d4c30' }), Math.cos(a) * 0.11, 0, 0.06, a);
        const wood = glue(k, c(trunk, '#8a5535', -0.075, { thick: 0.15, side: '#6f4329', holes: u(hole) }), c(rim, '#c48a55', 0.075, { thick: 0.014, holes: u(hole) }), c('M-13 22H13V56H-13Z', '#3a2318', -0.06, { glow: '#c06a20' }), root(-2.2), root(-0.95),
          c([limb([[-14, 9, 0.2], [-13.4, 16, 0.8], [-14.4, 25, 0.2]]), limb([[13, 12, 0.2], [13.4, 22, 0.8], [14.2, 34, 0.2]]), limb([[-15, 38, 0.2], [-15, 48, 0.8], [-18, 57, 0.2]]), limb([[5, 57, 0.2], [8, 63, 0.7], [15, 73, 0.2]]), limb([[-6, 58, 0.2], [-6.4, 68, 0.7], [-8, 80, 0.2]]), limb([[2, 8, 0.2], [1.4, 13, 0.7], [2.4, 19, 0.2]])], '#6b4029', 0.075, { thick: 0.004 }));
        const crown = [[puff(1, 110, 41.5, 29, 13, 0.4), '#a93824', -0.09], [puff(-20.6, 97, 23, 18, 10, 1), '#cc4a27', 0.02], [puff(24, 99, 21, 18, 10, 2.2), '#c04325', 0.05], [puff(4, 121, 26, 17, 10, 0.2), '#dc6229', 0.09], [puff(-8, 101, 18, 12, 9, 1.7), '#ec8a35', 0.13]].map(([d, col, z]) => c(d, col, z));
        const spots = (list) => list.map(([x, y, a]) => leaf(x, y, 5, 1.5, a)).join('');
        crown.push(c(spots([[-31, 101, 2.2], [-26, 91, 3.6], [-37, 95, 3], [14, 123, 0.8], [2, 128, 1.7], [-8, 121, 2.4], [22, 117, 0.3]]), '#f4b04a', 0.105, { thick: 0.004 }), c(spots([[31, 104, 0.9], [36, 96, 0.1], [28, 92, 5.6], [24, 106, 2]]), '#ec8a35', 0.065, { thick: 0.004 }), c(spots([[-14, 104, 2.4], [-4, 105, 1.1], [-9, 96, 4.4], [1, 97, 5.6]]), '#fbd07a', 0.144, { thick: 0.004 }));
        const at = [-0.9, -0.42]; k.pop(wood, ...at, { to: 0.55 }); k.pop(glue(k, crown), ...at, { from: 0.25, to: 0.85 });
        const o = cutter(k), body = glue(k, o('M0 0C-6 0 -8.2 4 -8 9.4C-7.8 13.6 -7.4 16 -7.4 20.6C-5 19 -3 18.6 0 18.6C3 18.6 5 19 7.4 20.6C7.4 16 7.8 13.6 8 9.4C8.2 4 6 0 0 0Z', '#d99a58', 0.055, { thick: 0.02 }), o('M0 .8C-4.4 .8 -5.6 4 -5.2 7.6C-4.4 10.6 -2 11.4 0 11.4C2 11.4 4.4 10.6 5.2 7.6C5.6 4 4.4 .8 0 .8Z', '#fbe9c8', 0.076, { thick: 0.005 }),
          o([[-2, 7.6], [2, 7.6], [0, 5.4], [-2, 3.2], [2, 3.2]].map(([x, y]) => leaf(x - 0.9, y, 1.8, 0.55, 0)), '#d99a58', 0.082, { thick: 0.002 }), o([dot(-3.6, 14, 3.5), dot(3.6, 14, 3.5)], '#fff6e0', 0.076, { thick: 0.005 }), o([dot(-3.1, 13.9, 1.8), dot(3.1, 13.9, 1.8)], '#2c2019', 0.082, { thick: 0.003 }), o([dot(-2.5, 14.7, 0.55, 0.55, 8), dot(3.7, 14.7, 0.55, 0.55, 8)], '#ffffff', 0.0855, { thick: 0.002 }), o('M-1.4 12.2L1.4 12.2L0 9.2Z', '#f2a035', 0.082, { thick: 0.008 }), o([-3.4, -2.2, 1, 2.2].map((x) => leaf(x + 0.6, 1.5, 2.2, 0.55, -Math.PI / 2)), '#f2a035', 0.082, { thick: 0.005 }));
        const wing = (s) => { const g = k.group(glue(k, o('M0 1C2.6 .8 4.4 -1.6 4.4 -5C4.2 -8 3.2 -10.4 1.8 -12.4C.8 -11.8 .2 -11 0 -10C-.9 -9.8 -1.5 -8.9 -1.5 -7.7C-2.3 -7.2 -2.6 -6 -2.4 -5C-3 -3 -2.2 .4 0 1Z', '#a8663a', 0, { thick: 0.008, side: '#8a502c' }), o([leaf(0.6, -3, 6.4, 0.75, -1.35), leaf(-0.8, -3, 4.6, 0.65, -1.6), leaf(2, -3, 7, 0.75, -1.45)], '#c98a55', 0.008, { thick: 0.002 }))); g.children[0].scale.x = s; g.position.set(s * 0.066, 0.108, 0.092); return g; };
        const lids = o([dot(-3.6, 0, 3.5), dot(3.6, 0, 3.5)], '#c98545', 0.0885, { thick: 0.002 }); lids.position.y = 0.14; lids.visible = false; const wings = [wing(-1), wing(1)], owl = k.group(body, lids, ...wings), nest = k.group(owl);
        k.pop(nest, ...at, { y: 0.258, from: 0.68 }); strew(k, -0.9, -0.1, [[-0.38, -0.02, 0.4, 1, '#d9552b'], [-0.22, 0.05, 2, 0.8, '#ec8a35'], [0.24, 0.02, 1.1, 1, '#c5432a'], [0.36, -0.1, 0.2, 0.9, '#ec8a35'], [0.12, 0.12, 2.6, 0.9, '#f2ae45'], [0.46, 0.1, 0.9, 0.8, '#d9552b'], [-0.3, 0.17, 1.5, 0.9, '#c5432a']], 0.6, 0.95);
        k.act((t) => { const q = stay(t, 0.08, 0.3, 0.7, 0.94), b = Math.max(stay(t, 0.02, 0.07, 0.1, 0.16), stay(t, 0.84, 0.89, 0.92, 0.99)); wings.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (q * 1.9 + q * 0.35 * wave(t, 4)); g.scale.setScalar(1 + q * 0.28); g.position.x = (i ? 1 : -1) * (0.066 + q * 0.02); }); owl.position.y = q * 0.018; lids.visible = b > 0.02; lids.scale.y = Math.max(0.02, b); }, 2.6);
      },
      /* 4 the fox */
      (k) => {
        const s = 0.0088, c = cutter(k, s), O = '#e2702b', D = '#c95a20', W = '#fdf0da', B = '#4b2a1e', tl = [[0, 0, 2.4], [8, -0.6, 4.4], [16, 3, 6], [20.5, 11.5, 6.6], [19.6, 21, 5.6], [15.6, 28.5, 2.8], [13, 32, 0.4]];
        const tail = glue(k, c(limb(tl), D, 0, { thick: 0.03 }), c(limb(tl, 0.66, 1, 4), W, 0.03, { thick: 0.004 })); tail.position.set(7 * s, 4 * s, -0.045);
        const legs = [[-3.2, 15, 2.9], [-3, 7, 2.3], [-3.1, 1.9, 2.4]], mir = (p) => p.map(([x, y, r]) => [-x, y, r]);
        const body = glue(k, c('M-8.5 0C-14 2 -14 10 -10.4 16C-7.8 20.5 -6 23 -5.5 27H5.5C6 23 7.8 20.5 10.4 16C14 10 14 2 8.5 0Z', O, -0.035, { thick: 0.06, side: D }), c('M0 27C-5 27 -6.8 24 -7 20.4L-5 17.6L-4.8 14.6L-2.4 13L-1.6 10L0 8.6L1.6 10L2.4 13L4.8 14.6L5 17.6L7 20.4C6.8 24 5 27 0 27Z', W, 0.026, { thick: 0.004 }), c([dot(-9.4, 5.6, 4.9, 5.8), dot(9.4, 5.6, 4.9, 5.8)], O, 0.025, { thick: 0.014 }), c([limb(legs), limb(mir(legs))], O, 0.03, { thick: 0.016 }), c([limb(legs, 0.62, 1), limb(mir(legs), 0.62, 1), dot(-9, 1.4, 3.6, 1.5), dot(9, 1.4, 3.6, 1.5)], B, 0.045, { thick: 0.004 }));
        const L = 'M0 -9.4C-3 -9 -5 -6.8 -8 -5.2C-10 -4.2 -12.2 -3.2 -13.2 -1.2C-10.4 -1.4 -8.4 0 -6.4 .6C-4 1.2 -2.2 -1.5 -1.9 -4.4C-1.7 -6 -1 -7 0 -7.4Z', half = (d, col, z, o) => [c(d, col, z, o), flip(c(d, col, z, o))];
        const head = glue(k, c('M0 -9.4C-3 -9 -5 -6.8 -8 -5.2C-10 -4.2 -12.2 -3.2 -13.2 -1.2C-11.8 0 -11.2 2 -11 4.6C-11.4 8.6 -11 12.6 -9.6 16.4C-6.8 14.6 -4.6 12 -3 8.8C-1 9.3 1 9.3 3 8.8C4.6 12 6.8 14.6 9.6 16.4C11 12.6 11.4 8.6 11 4.6C11.2 2 11.8 0 13.2 -1.2C12.2 -3.2 10 -4.2 8 -5.2C5 -6.8 3 -9 0 -9.4Z', O, 0, { thick: 0.034, side: D }), ...half(L, W, 0.034, { thick: 0.004 }), ...half('M-9.4 13.4C-10 10.6 -10 8 -9.4 5.8L-5 8.6C-6 10.6 -7.6 12.2 -9.4 13.4Z', B, 0.034, { thick: 0.004 }), c([dot(-5, 0.9, 1.45, 1.7), dot(5, 0.9, 1.45, 1.7), 'M0 -9.9C-1.6 -9.6 -2.4 -8.2 -2 -7.2C-1.2 -6.4 1.2 -6.4 2 -7.2C2.4 -8.2 1.6 -9.6 0 -9.9Z'], '#2b1c18', 0.0385, { thick: 0.003 }), c([dot(-4.5, 1.6, 0.5, 0.5, 8), dot(5.5, 1.6, 0.5, 0.5, 8)], '#ffffff', 0.042, { thick: 0.002 }));
        head.position.set(0, 30.5 * s, 0.05); const h = k.group(head), z = 0.42, x = -0.47, o = { turn: 0.16 };
        k.pop(body, x, z, { ...o, to: 0.6 }); k.pop(h, x, z, { ...o, from: 0.08, to: 0.74 }); k.pop(tail, x, z, { ...o, from: 0.48 });
        k.act((t) => { const q = hill(t); tail.rotation.z = wave(t, 3) * 0.2 * q; head.rotation.z = -0.24 * stay(t, 0.05, 0.3, 0.7, 0.95); head.position.y = 30.5 * s - 0.01 * q; }, 2.2);
      },
      /* 5 a line between two birches; the child's picture hangs on it with pegs */
      (k) => {
        const c = cutter(k), tr = [[[-37, 0, 2.9], [-36, 30, 2.3], [-38, 62, 1.9], [-36.4, 100, 1]], [[37, 0, 2.7], [38, 32, 2.2], [36.2, 64, 1.8], [38, 94, 1]]], marks = [[7, 1], [15, -1], [22, 1], [33, -1], [41, 1], [50, -1], [57, 1], [70, -1]];
        const birch = (p, crown, tips) => { const at = bone(p), [ax, ay] = at(0.7), [bx, by] = at(0.8), g = c([limb(p).replace(/ -[\d.]+(?=[LZ])/g, ' 0'), limb([[ax, ay, 0.9], [ax + 7, ay + 9, 0.6], [ax + 9, ay + 15, 0.4]]), limb([[bx, by, 0.8], [bx - 6, by + 8, 0.5], [bx - 8, by + 13, 0.4]])], '#f6eddc', -0.016, { thick: 0.032, side: '#d9cdb6' }); return glue(k, g, c(marks.map(([y, s]) => { const [x, , r] = at(y / p[3][1]); return leaf(x + s * r, y, r * 1.35, 0.55, s > 0 ? Math.PI : 0); }), '#54463d', 0.016, { thick: 0.003 }), ...crown.map(([x, y, w, h, n, v, z, col]) => k.at(c(puff(0, 0, w, h, n, v), col), (at(1)[0] + x) / 100, y / 100, z, z * 2)), c(tips.map(([x, y, a]) => leaf(at(1)[0] + x, y, 3.8, 1.2, a)), '#fbdf8c', 0.0725, { thick: 0.003 })); };
        const x = 0.12, z = -0.3; k.pop(birch(tr[0], [[0, 104, 17, 20, 11, 0.4, -0.05, '#dd8f2b'], [-5, 96, 12, 11, 9, 1.4, 0.022, '#eca634'], [4, 107, 11, 11, 8, 0.6, 0.06, '#f6c04a']], [[1, 104, 1], [7, 110, 0.4], [4, 101, 5.4], [0, 112, 2.2]]), x, z, { to: 0.5 }); k.pop(birch(tr[1], [[0, 97, 15, 17, 10, 1.1, -0.05, '#d17f27'], [5, 90, 10.5, 10, 8, 0.3, 0.022, '#e39a30'], [-3, 100, 10, 10, 8, 2, 0.06, '#f0b03f']], [[-3, 98, 1.3], [-7, 102, 2.4], [1, 103, 0.5]]), x, z, { from: 0.12, to: 0.62 });
        strew(k, 0.12, -0.12, [[-0.3, 0, 0.4, 0.8, '#f3b63e'], [-0.12, 0.05, 2.1, 0.7, '#e79c2e'], [0.3, 0.02, 1.2, 0.8, '#f3b63e'], [0.16, -0.06, 0.1, 0.7, '#f8cb5c'], [-0.45, 0.08, 2.7, 0.7, '#f8cb5c']], 0.6, 0.95);
        const peg = (px, y) => glue(k, c(`M${px - 1.1} ${y - 3.4}H${px + 1.1}L${px + 0.8} ${y + 1.8}H${px - 0.8}Z`, '#d79b55', 0.004, { thick: 0.012 }), c(`M${px - 1.1} ${y - 0.7}H${px + 1.1}V${y + 0.2}H${px - 1.1}Z`, '#8a5a35', 0.016, { thick: 0.003 }));
        const art = k.drawing(0.42, 0.42); art.position.set(0, -0.44, 0.001); const picture = k.group(art, peg(-15, -2), peg(15, -2)), red = k.group(k.at(c(MAPLE, '#d5452c', 0, { thick: 0.006 }), -0.268, -0.095, 0.002, 0, 0, 0.12), peg(-26.8, -1)), gold = k.group(k.at(c(MAPLE, '#ee9c33', 0, { thick: 0.006 }), 0.27, -0.09, 0.002, 0, 0, -0.15), peg(27, -1));
        const line = k.group(c(limb([[-37, 1.6, 0.4], [-15, -0.6, 0.4], [15, -0.6, 0.4], [37, 1.6, 0.4]]), '#8a6a45', -0.003, { thick: 0.006 }), picture, red, gold); line.position.y = 0.7; const all = k.group(line); k.pop(all, x, z, { from: 0.45 });
        k.act((t) => { const q = 1 - smooth(t); picture.rotation.x = -0.42 * wave(t, 2) * q; red.rotation.x = -0.6 * wave(t, 2.5) * q; gold.rotation.x = 0.6 * wave(t, 2.5) * q; }, 2.6);
      },
      /* 6 red mushrooms, somebody lives in the big one */
      (k) => {
        const spot = (list, r1, y1, r2, y2, n, i, q, a, v, r, m = 9) => { const f = Math.cos(Math.PI / n), w = Math.PI / 2 - (i / n) * Math.PI * 2, rr = f * (r1 + (r2 - r1) * v), y = y1 + (y2 - y1) * v, l = Math.hypot(r2 - r1, y2 - y1), g = k.group(k.at(k.cut(dot(q * rr * Math.tan(Math.PI / n), 0, r, r * 0.92, m), '#fff4e0', { thick: 0.004 }), 0, 0, 0.0005)); g.position.set(Math.cos(w) * rr, y, Math.sin(w) * rr); g.rotation.set(Math.asin((r2 - r1) / l), Math.PI / 2 - w, 0, 'YXZ'); list.push(g); };
        const mushroom = (r, h, c1, c2, stem = 0.36) => { const n = 9, g = [k.lathe([[r * stem * 1.15, 0], [r * stem * 0.9, h * 0.3], [r * stem * 0.8, h * 0.62]], 7, ['#f7ead0', '#ecdbb9']), k.lathe([[r * 0.3, h * 0.6], [r, h * 0.5]], n, '#f0dcb6'), k.lathe([[r, h * 0.5], [r * 0.97, h * 0.6], [r * 0.72, h * 0.83], [r * 0.34, h * 0.97], [0.001, h]], n, [c1, c2])];
          for (const [i, j, q, v, w] of [[0, 1, -0.3, 0.45, 0.17], [1, 1, 0.3, 0.65, 0.13], [8, 1, 0.1, 0.7, 0.14], [2, 1, 0, 0.4, 0.15], [7, 1, 0, 0.35, 0.16], [0, 2, 0.5, 0.45, 0.11], [8, 2, -0.2, 0.7, 0.09], [3, 1, 0, 0.5, 0.15], [6, 1, 0, 0.5, 0.15], [4, 1, 0, 0.5, 0.15], [5, 1, 0, 0.6, 0.14]]) { const p = [[r, h * 0.5], [r * 0.97, h * 0.6], [r * 0.72, h * 0.83], [r * 0.34, h * 0.97]]; spot(g, ...p[j], ...p[j + 1], n, i, q, 0, v, w * r); } return g; };
        const c = cutter(k), R = 0.225, H = 0.42, house = glue(k, k.lathe([[0.14, 0], [0.125, 0.1], [0.118, 0.27]], 8, ['#f9eed6', '#efdfbd']), ...mushroom(R, H, '#d8392b', '#c42f25', 0.1).slice(1), k.at(c('M-3.6 0V8.4C-3.6 13 3.6 13 3.6 8.4V0Z', '#3b2418', 0, { thick: 0.002 }), 0, 0.004, 0.13, 0, -0.1),
          k.at(k.cut(u('M-5 0V8.6C-5 14.6 5 14.6 5 8.6V0H3.6V8.4C3.6 13 -3.6 13 -3.6 8.4V0Z'), '#a86a3c', { thick: 0.01 }), 0, 0, 0.13, 0, -0.1), ...[-1, 1].map((s) => k.at(k.cut(u(dot(0, 0, 3.5)), '#a86a3c', { thick: 0.006 }), s * 0.0835, 0.135, 0.0835, s * Math.PI / 4, -0.06)), k.at(k.cut(u('M-1.6 0H1.6V7H-1.6Z'), '#b9785a', { thick: 0.032 }), 0.1, 0.33, -0.02), k.at(k.cut(u('M-2.2 0H2.2V1.4H-2.2Z'), '#8e5540', { thick: 0.044 }), 0.1, 0.4, -0.026));
        const panes = k.group(...[-1, 1].map((s) => k.at(k.cut(u([dot(-1.15, 1.15, 1, 1, 8), dot(1.15, 1.15, 1, 1, 8), dot(-1.15, -1.15, 1, 1, 8), dot(1.15, -1.15, 1, 1, 8)].join('')), '#4a3a30', { thick: 0.004, glow: '#ffc24a' }), s * 0.0872, 0.135, 0.0872, s * Math.PI / 4, -0.06)));
        const mouse = glue(k, ...[[[dot(-1.5, 6.4, 1.2, 1.2, 10), dot(1.5, 6.4, 1.2, 1.2, 10), dot(0, 4.4, 2.1, 1.9), 'M-2.2 0C-2.6 2 -1.6 3.4 0 3.4C1.6 3.4 2.6 2 2.2 0Z'], '#b9aeb4', 0], [[dot(-1.5, 6.4, 0.7, 0.7, 8), dot(1.5, 6.4, 0.7, 0.7, 8), dot(0, 3.7, 0.45, 0.4, 8)], '#ee9a96', 0.005], [[dot(-0.8, 4.8, 0.35, 0.4, 8), dot(0.8, 4.8, 0.35, 0.4, 8)], '#2c2019', 0.0055]].map(([d, col, z]) => c(d, col, z, { thick: 0.005 }))); mouse.position.set(0, 0.006, 0.134);
        const door = k.group(k.at(k.group(c('M0 0V8.4C0 13 7.2 13 7.2 8.4V0Z', '#7a9a4a', 0, { thick: 0.007 }), c(dot(5.6, 5, 0.65, 0.65, 8), '#f8c545', 0.007, { thick: 0.004 })), 0, 0, 0, 0, -0.1)); door.position.set(-0.036, 0.004, 0.143);
        const x = -1.12, z = 0.3, small = glue(k, ...[[0.25, 0.03, 0.1, 0.2, 0.1], [0.185, 0.2, 0.06, 0.115, -0.12], [-0.175, 0.17, 0.078, 0.155, 0.1], [0.34, 0.17, 0.046, 0.085, 0]].map(([a, b, r, h, q]) => k.at(k.group(...mushroom(r, h, '#dd4a30', '#cc3a28')), a, 0, b, 0, 0, -q)));
        k.pop(k.group(house, panes), x, z, { to: 0.6 }); k.pop(k.group(mouse, door), x, z, { from: 0.05, to: 0.62 }); k.pop(small, x, z, { from: 0.4 }); k.lamp(x + 0.08, 0.15, z + 0.26, { size: 0.62, light: 0.4, color: '#ffc24a' });
        k.act((t) => { const q = stay(t, 0.05, 0.28, 0.72, 0.95); door.rotation.y = -1.9 * q; mouse.position.z = 0.134 + 0.03 * stay(t, 0.25, 0.4, 0.6, 0.75); }, 2.6);
      },
      /* 7 a deer and its fawn */
      (k) => {
        const s = 0.0092, c = cutter(k, s), A = '#b06c3b', B = '#8f5229', W = '#f6e2bf', K = '#33211a';
        const torso = [[-12, 28.2, 8.2], [-5, 27.8, 7.5], [4, 29, 6.8], [12.4, 28.7, 7.6]], fl = [[-13, 25, 4.8], [-12.6, 14.6, 2.1], [-13, 11.6, 1.9], [-12.7, 2.4, 1.3], [-13.2, 0.9, 1.6]], hl = [[13.4, 27.4, 6.8], [14.2, 19, 3.8], [17, 12.8, 2.1], [15.9, 6, 1.4], [15.4, 0.9, 1.7]], shift = (p, x, r) => p.map(([a, b, q]) => [a + x, b, q * r]);
        const body = glue(k, c([limb(shift(fl, 5.4, 0.92)), limb(shift(hl, -5, 0.92))], B, -0.05, { thick: 0.014 }), c([limb(shift(fl, 5.4, 0.92), 0.9, 1), limb(shift(hl, -5, 0.92), 0.9, 1)], K, -0.036, { thick: 0.003 }), c([limb(torso), limb(fl), limb(hl)], A, -0.03, { thick: 0.05, side: B }), c([limb(fl, 0.9, 1), limb(hl, 0.9, 1)], K, 0.02, { thick: 0.003 }), c('M19.6 27C20.8 30 20.2 33.8 17.6 35.6C15.8 33.6 15.4 30 16.2 27C17.2 25.4 18.8 25.4 19.6 27Z', W, 0.02, { thick: 0.004 }), c(limb([[18.6, 34, 1.4], [21.8, 32, 1.8], [22.4, 28, 0.5]]), A, 0.024, { thick: 0.01 }), c('M-13 20.8C-7 18.6 4 20.6 10.6 22C4 24 -7 23.4 -13 20.8Z', W, 0.02, { thick: 0.003 }));
        const horn = [limb([[1.2, 0, 1.5], [7.6, 4, 1.4], [12.6, 11.4, 1.2], [13.4, 21, 0.5]]), limb([[5, 2.2, 1.2], [6, 8, 0.95], [4.4, 14.4, 0.45]]), limb([[9.8, 6.4, 1.2], [9.8, 13, 0.95], [8, 19.4, 0.45]]), limb([[12.6, 11, 1.1], [16.8, 14, 0.85], [19, 19, 0.45]])];
        const far = flip(c(horn, '#cfae78', -0.016, { thick: 0.012, side: '#b8955f' })), near = c(horn, '#ecd5a6', 0.012, { thick: 0.012, side: '#cfae78' }); far.position.set(-2.6 * s, 3.6 * s, -0.016); far.scale.set(-0.92, 0.94, 1); near.position.set(-1.4 * s, 4 * s, 0.012); far.rotation.z = -0.06; near.rotation.z = -0.1;
        const head = glue(k, far, near, c(limb([[0.8, 0.6, 4.4], [-4.4, 0.4, 4.1], [-10, -2.2, 2.6], [-13.8, -3.6, 2.1]]), A, 0, { thick: 0.03, side: B }), c(limb([[-10.6, -4, 1.4], [-14, -4.7, 1.4]]), W, 0.03, { thick: 0.003 }), c([dot(-15.1, -2.7, 1.3, 1.05, 10), dot(-5.6, 1.2, 1.25, 1.45, 12)], K, 0.033, { thick: 0.003 }), c(dot(-5.2, 1.7, 0.42, 0.42, 8), '#ffffff', 0.036, { thick: 0.002 }), k.at(c(leaf(0, 0, 11, 3, 0.36), A, 0, { thick: 0.008 }), 0.014, 0.022, 0.034), k.at(c(leaf(1.6, 0, 7.8, 1.6, 0.36), '#ecbf96', 0, { thick: 0.003 }), 0.014, 0.022, 0.042));
        const neck = k.group(glue(k, c(limb([[1.4, -4, 7.8], [-2, 7, 5.7], [-5.8, 18.6, 4.1]]), A, -0.02, { thick: 0.044, side: B }), c('M-9.6 13.6L-8 11L-8.6 9L-7 6.8L-7.8 4.4L-6 2.4L-6.6 -.4L-4.4 -2L-4.6 -5L-2 -5.6L-2.4 -9C-6 -8 -8 -4.6 -7.6 -.6C-7.4 4 -8.2 8.6 -9.6 13.6Z', W, 0.024, { thick: 0.004 })), k.group(head)); const nod = neck.children[1]; nod.position.set(-5.9 * s, 18.8 * s, 0.01); neck.position.set(-13 * s, 30 * s, 0.004);
        const x = 0.99, z = -0.32; k.pop(body, x, z, { to: 0.55 }); k.pop(k.group(neck), x, z, { from: 0.06, to: 0.66 });
        const q = 0.0092, f = cutter(k, q), FA = '#c98a50', FB = '#a86a38', ft = [[-6, 15.4, 4.4], [0, 15.4, 4.2], [6, 15.8, 4.5]], f1 = [[-6, 13, 2.6], [-6, 7, 1.2], [-6.2, 0.8, 1.1]], f2 = [[6.6, 14.6, 3.6], [7.6, 9, 1.9], [8.6, 6.6, 1.2], [8, 0.8, 1.1]];
        const fawn = glue(k, f([limb(shift(f1, 3, 0.95)), limb(shift(f2, -3, 0.95))], FB, -0.03, { thick: 0.01 }), f([limb(ft), limb(f1), limb(f2), limb([[-5, 15, 3.6], [-7.4, 21, 2.6], [-8, 25, 2.4]])], FA, -0.016, { thick: 0.034, side: FB }), f([[-3, 18], [0, 17], [3, 18.4], [6, 17.6], [-1.6, 15], [1.6, 14.6], [4.8, 15.2], [7.6, 15]].map(([a, b]) => dot(a, b, 0.75, 0.65, 8)), W, 0.018, { thick: 0.003 }), f(limb([[10, 18, 0.9], [12, 17, 1.1], [12.6, 15, 0.4]]), W, 0.012, { thick: 0.008 }));
        const face = glue(k, f([leaf(-3, 3, 8.4, 2.3, 2.66), leaf(3, 3, 8.4, 2.3, 0.48)], FA, 0, { thick: 0.01 }), f([leaf(-4, 3.5, 5.8, 1.2, 2.66), leaf(4, 3.5, 5.8, 1.2, 0.48)], '#f0c39c', 0.01, { thick: 0.003 }), f('M0 5.6C-3 5.6 -4.8 3.6 -4.6 1C-4.4 -2 -2.8 -5.6 0 -5.6C2.8 -5.6 4.4 -2 4.6 1C4.8 3.6 3 5.6 0 5.6Z', FA, 0.006, { thick: 0.022, side: FB }), f('M0 -5.4C-2 -5.4 -2.8 -3.4 -2.4 -2C-1.4 -.6 1.4 -.6 2.4 -2C2.8 -3.4 2 -5.4 0 -5.4Z', W, 0.028, { thick: 0.003 }), f([dot(-2.6, 1, 0.85, 1, 10), dot(2.6, 1, 0.85, 1, 10), dot(0, -3, 1, 0.75, 10)], K, 0.031, { thick: 0.003 }), f([dot(-2.3, 1.4, 0.3, 0.3, 8), dot(2.9, 1.4, 0.3, 0.3, 8)], '#ffffff', 0.034, { thick: 0.002 })); face.position.set(-8.4 * q, 28 * q, 0.018);
        k.pop(fawn, 1.27, -0.06, { from: 0.42, to: 0.94 }); k.pop(k.group(face), 1.27, -0.06, { from: 0.47 });
        k.act((t) => { const v = stay(t, 0.02, 0.35, 0.68, 0.98); neck.rotation.z = v * 1.5; nod.rotation.z = -v * 0.55; face.rotation.z = 0.2 * stay(t, 0.3, 0.45, 0.6, 0.75); }, 2.6);
      },
      /* 8 the brook with a wooden bridge and a little paper boat */
      (k) => {
        const flow = [[56, 66, 5], [60, 48, 6.5], [70, 30, 8.5], [76, 8, 9.5], [68, -16, 10.5], [58, -36, 11], [48, -56, 13]];
        k.lay(u(limb(flow) + dot(46, -62, 25, 15, 22)), '#4d9fb0', 0, 0, { to: 0.4 }); k.lay(u([[63, 42, 7, 0.9, 5.5], [73, 22, 8, 1, 4.9], [77, 4, 7, 0.8, 4.5], [60, -36, 9, 1, 2.1], [36, -54, 15, 1, 0.1], [44, -70, 17, 1.1, 0.05], [28, -63, 9, 0.8, 0], [55, -62, 10, 0.9, 0.3]].map((q) => leaf(...q)).join('')), '#a9dad6', 0, 0, { y: 0.005, from: 0.15, to: 0.5, thick: 0.004 });
        const c = cutter(k), arc = (x) => 12.6 * Math.cos((x / 27) * Math.PI * 0.5) ** 0.9, bow = 'M-27 0C-19 9.4 -9 13 0 13C9 13 19 9.4 27 0H20.6C14 6.6 7 9.4 0 9.4C-7 9.4 -14 6.6 -20.6 0Z', planks = PW.range(13, (i) => { const x = -24.6 + i * 4.1, a = Math.atan2(arc(x + 1) - arc(x - 1), 2), b = k.box(0.037, 0.009, 0.23, i % 2 ? '#c38a50' : '#b47a44'); return k.at(b, x / 100, arc(x) / 100 + 0.002, 0, 0, 0, a); });
        const rail = [...[-21, -7.4, 7.4, 21].map((x) => limb([[x, arc(x) - 2, 0.9], [x, arc(x) + 10.5, 0.8]])), limb([[-23.5, arc(-23.5) + 8.6, 0.75], [-12, arc(-12) + 9.6, 0.75], [0, arc(0) + 9.8, 0.75], [12, arc(12) + 9.6, 0.75], [23.5, arc(23.5) + 8.6, 0.75]])];
        const bridge = glue(k, c(bow, '#8d5631', 0.092, { thick: 0.014 }), c(bow, '#8d5631', -0.106, { thick: 0.014 }), ...planks, c(rail, '#a96b3a', 0.1, { thick: 0.012 }), c(rail, '#8d5631', -0.112, { thick: 0.012 })); k.pop(bridge, 0.66, 0.2, { from: 0.25, to: 0.7, turn: -0.06 });
        const stone = ([x, z, r, h, a]) => k.at(k.lathe([[r, 0], [r * 0.86, h * 0.62], [r * 0.4, h], [0.001, h]], 6, ['#9aa198', '#878e88', '#a9afa4']), x, 0, z, a); k.pop(glue(k, ...[[0.3, 0.45, 0.05, 0.05, 0.4], [0.21, 0.55, 0.035, 0.03, 1], [0.72, 0.55, 0.055, 0.055, 0.2], [0.77, 0.66, 0.036, 0.03, 0.8], [0.44, 0.4, 0.03, 0.03, 0.3], [0.84, -0.14, 0.045, 0.045, 0.5], [0.55, -0.34, 0.04, 0.035, 0.1], [0.62, -0.06, 0.03, 0.026, 0.9]].map(stone)), 0, 0, { from: 0.45, to: 0.85 });
        const reed = (g, b) => c([leaf(-3, 0, 19, 1.1, 1.75), leaf(0, 0, 26, 1.2, 1.5), leaf(3, 0, 17, 1.1, 1.3), leaf(1, 0, 13, 1, 1.05), leaf(-2, 0, 12, 1, 2.1)], g, 0, { thick: 0.006, side: '#9db35a' }), tuft = glue(k, reed('#8fa648'), k.at(reed('#7a9440'), 0, 0, 0, 1.2), c([limb([[-1, 0, 0.3], [-3, 25, 0.25]]), limb([[2, 0, 0.3], [4.6, 21, 0.25]])], '#7a9440', 0.012, { thick: 0.005 }), c([limb([[-3, 25, 1.2], [-3.5, 31, 1.1]]), limb([[4.6, 21, 1.1], [5.3, 26.4, 1]])], '#7c4a2b', 0.006, { thick: 0.016 })); k.pop(tuft, 0.2, 0.63, { from: 0.55, to: 0.92 });
        const p = cutter(k), boat = glue(k, k.at(p('M-7.4 5L7.4 5L4.6 0H-4.6Z', '#fdf8ec'), 0, 0, 0.022, 0, 0.28), k.at(p('M-7.4 5L7.4 5L4.6 0H-4.6Z', '#efe6d2'), 0, 0, -0.03, 0, -0.28), p('M-5 3L0 11L5 3Z', '#fdf8ec', -0.005), k.at(p('M-6.9 4.1L6.9 4.1L6.5 3.2H-6.5Z', '#d8452f', 0, { thick: 0.003 }), 0, -0.0002, 0.0345, 0, 0.28)), float = k.group(boat); k.pop(float, 0.47, 0.6, { y: 0.004, from: 0.65, turn: 0.2 });
        k.act((t) => { const q = hill(t); boat.position.set(0.14 * q, 0, -0.2 * q); boat.rotation.set(0, 0.5 * q, wave(t, 3) * 0.12 * q); }, 2.6);
      },
      /* 9 a hedgehog rolls an apple */
      (k) => {
        const s = 0.0108, c = cutter(k, s), spikes = (x, y, rx, ry, n, l, w = 0) => { const p = []; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (1.04 - (1.08 * i) / (n * 2)), q = i % 2 ? 1 : 1 + l / rx; p.push([x + Math.cos(a - (i % 2 ? 0 : 0.05 + w)) * rx * q, Math.max(0, y + Math.sin(a - (i % 2 ? 0 : 0.05 + w)) * ry * q)]); } return poly([...p, [x + rx * 0.9, 0], [x - rx * 0.9, 0]]); };
        const face = [[-3, 5.8, 5.6], [-9.4, 4.9, 4], [-14.4, 4.2, 1.7]], body = glue(k, c(spikes(2.4, 3.4, 13.4, 12.4, 15, 3.6), '#4b3225', -0.045, { thick: 0.02 }), c(spikes(2, 3.2, 12, 10.8, 13, 3.4), '#6d4a35', -0.022, { thick: 0.036, side: '#4b3225' }), c([limb(face), dot(-6.6, 0.9, 2.4, 1, 10), dot(3, 0.9, 2.6, 1, 10), dot(9, 0.9, 2.4, 1, 10)], '#f2d4a8', 0.012, { thick: 0.026, side: '#d9b182' }), c(spikes(3.4, 2.6, 9.6, 8.4, 10, 3.2), '#8c6345', 0.03, { thick: 0.012 }),
          c([[0, 7.6, 2], [4, 9, 1.6], [8, 7.6, 1.2], [2, 4.4, 1.9], [6, 5, 1.5], [10, 4, 1], [0.6, 1.8, 2.1], [5, 1.8, 1.6]].map(([x, y, a]) => leaf(x, y, 2.6, 0.5, a)), '#c39a6c', 0.042, { thick: 0.003 }), c(dot(-4.6, 9.6, 2.2), '#e2ae7e', 0.038, { thick: 0.008 }), c(dot(-4.6, 9.4, 1.2), '#c4835e', 0.046, { thick: 0.003 }), c([dot(-16.4, 4.8, 1.4, 1.3), dot(-10, 6.6, 0.95, 1.15, 10)], '#2c1d18', 0.036, { thick: 0.006 }), c(dot(-9.8, 7, 0.32, 0.32, 8), '#ffffff', 0.042, { thick: 0.002 }), c(dot(-7.4, 4, 1.3, 1, 10), '#ee9f82', 0.038, { thick: 0.002 }),
          k.at(c(leaf(0, 0, 9, 3, 0.5), '#e2652c', 0, { thick: 0.006 }), 0.02, 0.135, 0.02), k.at(c(leaf(0, 0, 8, 2.7, 2.2), '#f2b23c', 0, { thick: 0.006 }), 0.05, 0.14, 0.01));
        const apple = k.group(glue(k, c('M0 4.4C1.6 5.6 4.9 5 5.3 1.6C5.6 -1.6 3 -5 0 -4.5C-3 -5 -5.6 -1.6 -5.3 1.6C-4.9 5 -1.6 5.6 0 4.4Z', '#d8392b', -0.028, { thick: 0.056, side: '#b52c22' }), c(leaf(-3.4, -1.4, 5, 0.9, 1.4), '#f08a6a', 0.028, { thick: 0.003 }), c(limb([[0, 3.6, 0.45], [0.8, 6.8, 0.5]]), '#6a4128', -0.005, { thick: 0.01 }), c(leaf(0.6, 5.6, 5, 1.5, 0.4), '#86a548', -0.004, { thick: 0.008 }))); apple.position.set(-0.255, 0.051, 0.02);
        const x = 1.12, z = 0.56, hog = k.group(body), a = k.group(apple); k.pop(hog, x, z, { to: 0.65, turn: 0.12 }); k.pop(a, x, z, { from: 0.45, to: 0.9, turn: 0.12 });
        k.lay(u([leaf(0, 0, 10, 3.2, 0.4), leaf(-30, 14, 9, 3, 2)].join('')), '#d9572b', 0.98, 0.72, { from: 0.6, to: 0.85 }); k.lay(u([leaf(0, 0, 9, 3, 2.6), leaf(16, -4, 8, 2.6, 0.9)].join('')), '#f0ab38', 1.16, 0.75, { from: 0.72, to: 1 });
        k.act((t) => { const q = smooth(hill(t)); apple.position.x = -0.255 - 0.2 * q; apple.rotation.z = (0.2 * q) / 0.051; body.position.x = -0.1 * q; body.rotation.z = 0.05 * wave(t, 4) * hill(t); }, 2.6);
      },
      /* 10 the camp fire, lanterns in the trees and on the bridge, and fireflies */
      (k) => {
        const c = cutter(k), x = 0.06, z = 0.24, big = 'M0 23C-1 17 -8.4 13.6 -8.4 6.4C-8.4 2 -4.6 0 0 0C4.6 0 8.4 2 8.4 6.4C8.4 10.6 5.2 11.6 4.8 16C3 14.4 2.4 12.6 2.6 10.4C.2 13.4 1 19 0 23Z', small = 'M0 14C-.8 10 -5 8.6 -5 4C-5 1.2 -2.8 0 0 0C2.8 0 5 1.2 5 4C5 7 2.6 8 2.2 10.4C1.4 9.6 1.2 8.6 1.2 7.6C0 9.4 .6 11.6 0 14Z';
        const log = (a, l = 0.13) => k.stick(Math.cos(a) * l, 0.014, Math.sin(a) * l, -Math.cos(a) * l * 0.5, 0.05, -Math.sin(a) * l * 0.5, 0.015, '#7a4a2d'), ring = PW.range(9, (i) => { const a = (i / 9) * Math.PI * 2; return k.at(k.lathe([[0.034, 0], [0.026, 0.026], [0.001, 0.032]], 5, ['#8d938c', '#a3a89e']), Math.cos(a) * 0.15, 0, Math.sin(a) * 0.13, a); });
        k.pop(glue(k, ...ring, log(0.5), log(2.4), log(4), log(5.5)), x, z, { to: 0.4 });
        // the whole flame shines, also its edge
        const flame = (d, col, glow, list) => { const g = glue(k, ...list.map(([dx, dz, turn, q, mirror]) => { const m = c(d, col, 0, { glow, thick: 0.007 }); m.material = m.material[0]; m.scale.set(mirror ? -q : q, q, 1); m.position.set(dx, 0, dz); m.rotation.y = turn; return m; })); g.position.y = 0.026; return g; };
        const fire = [flame(big, '#e0522a', '#ff5016', [[-0.012, -0.03, 0.12, 1, 0], [0.034, 0.0, -0.6, 0.72, 1], [-0.036, 0.0, 0.6, 0.66, 0]]), flame(big, '#f59a30', '#ff9626', [[0.006, 0.026, -0.1, 0.72, 1], [-0.02, 0.034, 0.35, 0.5, 0]]), flame(small, '#ffe07a', '#ffda62', [[0, 0.052, 0.1, 0.78, 0]])]; k.pop(k.group(...fire), x, z, { from: 0.15, to: 0.6 }); k.lamp(x, 0.16, z + 0.08, { size: 0.95, light: 0.9, color: '#ff9a3c' });
        const list = [[-0.575, 0.78, -0.39, '#ffe0a0', 1.25, 0.5], [-1.27, 0.7, -0.37, '#ffc98a', 1.05, 0], [0.625, 0.82, -0.31, '#ffd08f', 1.05, 0.3]].map(([X, Y, Z, col, sc, light], i) => { const g = k.group(lantern(k, col, sc), k.thread(0, 0, 0, 0, 0.12, 0)); k.hang(g, X, Y, Z, { nothread: true, from: 0.35 + i * 0.1, to: 0.7 + i * 0.1 }); k.lamp(X, Y - 0.06, Z + 0.06, { size: 0.5, light }); return g; });
        const posts = k.group(...[-0.21, 0.21].map((q) => k.at(lantern(k, '#ffe0a0', 0.92), q, 0.25, 0.106))); k.pop(posts, 0.66, 0.2, { turn: -0.06, from: 0.5, to: 0.9 }); [[0.444, 0.295, 0], [0.863, 0.32, 0.4]].forEach(([X, Z, light]) => k.lamp(X, 0.21, Z + 0.04, { size: 0.42, light }));
        const flies = [[-0.72, 0.4, 0.06], [-1.36, 0.46, 0.06], [-0.33, 0.52, -0.56], [0.3, 0.33, 0.48], [0.66, 0.44, 0.42], [1.02, 0.3, 0.3], [1.35, 0.5, 0.2], [0.7, 0.62, -0.58], [1.2, 0.8, -0.44], [-0.1, 0.2, 0.62]].map(([X, Y, Z], i) => {
          const g = k.group(glue(k, ...[1, -1].map((q) => { const w = c(leaf(0, -0.2, 3.2, 1, 0.75), '#dccf92', 0, { thick: 0.002 }); w.scale.x = q; return w; }), c(dot(0, 0.5, 0.75, 0.8, 8), '#54402c', 0.001, { thick: 0.008 }), c(dot(0, -0.9, 0.9, 1.3, 10), '#ecc044', 0.002, { thick: 0.008, glow: '#ffe88a' }))), h = k.group(g), w = k.stick(0, 0, 0, 0, Y, 0, 0.0016, '#56633a'); h.position.y = Y; w.castShadow = false; g.traverse((m) => { m.castShadow = false; });
          k.pop(k.group(h, w), X, Z, { from: 0.55 + i * 0.03, to: 0.73 + i * 0.03 }); k.lamp(X, Y, Z + 0.02, { size: 0.2, light: 0, color: '#ffe88a', bright: 0.8 }); return g;
        });
        k.act((t) => { const q = hill(t); fire.forEach((g, i) => { g.scale.set(1 - 0.05 * wave(t, 4 + i) * q, 1 + (0.1 + i * 0.05) * wave(t, 5 - i) * q, 1); }); list.forEach((g, i) => { g.rotation.z = 0.14 * wave(t, 2) * q * (i % 2 ? 1 : -1); }); flies.forEach((g, i) => { g.position.set(Math.sin(t * Math.PI * 4 + i) * 0.03 * q, 0.035 * q * Math.sin(t * Math.PI * 6 + i * 2), 0); }); }, 2.4);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

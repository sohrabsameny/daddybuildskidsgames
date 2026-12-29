/* The savanna: a big acacia with a giraffe, a balloon that carries the child's picture, elephants, zebras and a lion. */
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
  const wave = (t, n) => Math.sin(t * Math.PI * 2 * n), hill = (t) => Math.sin(t * Math.PI), smooth = (t) => PW.ease.inOut(PW.clamp(t, 0, 1));
  /** up to 1 between a and b, stays there, and down again between c and d */
  const stay = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));

  /* ---- skins: everything that lies on a limb keeps inside its outline. t runs along the limb, s from 1 to -1 across it */
  const on = (p) => { const at = bone(p); return (t, s) => { const [x, y, r, nx, ny] = at(PW.clamp(t, 0, 1)); return [x + nx * r * s, y + ny * r * s]; }; };
  /** stripes at the places ts, w half as wide, from the side s0 to the side s1 where they end in a point */
  const stripes = (p, ts, w, s0 = 1, s1 = -0.6, bend = 0) => { const at = on(p); return ts.map((t) => { const e = (v, q) => at(t + bend * v * v + q * w * (1 - v ** 1.7) + q * 0.002, s0 + (s1 - s0) * v); return poly([...PW.range(7, (i) => e(i / 6, -1)), ...PW.range(6, (i) => e((5 - i) / 6, 1))]); }).join(''); };
  /** rings around a leg or a neck */
  const rings = (p, ts, w, tilt = 0) => { const at = on(p); return ts.map((t, i) => { const e = (s, q) => at(t + tilt * s + q * w * (0.55 + 0.45 * s * (i % 2 ? 1 : -1)), s); return poly([...PW.range(5, (j) => e(1 - j / 2, -1)), ...PW.range(5, (j) => e(j / 2 - 1, 1))]); }).join(''); };
  /** the patches of a giraffe; pieces shorter than least are left out at both ends */
  const patches = (p, nt, ns, t0, t1, seed, least = 0.3, gap = 0.17) => {
    const at = on(p), r = PW.random(seed), out = [], w = (t1 - t0) / nt;
    for (let j = 0; j < ns; j++) for (let i = 0; i < nt + (j % 2); i++) {
      const a = t0 + w * (i - (j % 2) * 0.5), b = a + w, q = () => (r.f() - 0.5) * 0.24, A = Math.max(t0, a + w * gap * 0.5), B = Math.min(t1, b - w * gap * 0.5), h = 1.84 / ns, C = -0.92 + h * j + h * gap * 0.5, D = C + h * (1 - gap); if (B - A < w * least) continue;
      const m = (u, v) => at(A + (B - A) * (u + q() * 0.6), C + (D - C) * PW.clamp(v + q() * 0.6, 0, 1)); out.push(poly([m(0.26, 0), m(0.74, 0), m(1, 0.3), m(1, 0.72), m(0.72, 1), m(0.28, 1), m(0, 0.7), m(0, 0.3)]));
    }
    return out.join('');
  };
  /** hairs that stand on the side s of a limb: a list of single teeth */
  const mane = (p, s, t0, t1, h, n) => { const at = on(p), k = (t, q) => { const [x, y] = at(t, s * 0.8), [a, b] = at(t, s), l = Math.hypot(a - x, b - y) || 1; return [a + ((a - x) / l) * q, b + ((b - y) / l) * q]; }; return PW.range(n, (i) => { const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n, m = Math.sin(((i + 0.8) / (n + 0.6)) * Math.PI) * 0.45 + 0.55; return poly([k(a, -h * 0.35), k(a, h * m), k(b, h * m * 0.92), k(b, -h * 0.35)]); }); };
  const shift = (p, x, r = 1) => p.map(([a, b, q]) => [a + x, b, q * r]);
  /** legs stand flat on the ground */
  const feet = (d) => d.replace(/ (-\d*\.?\d+)(?=[LZ])/g, ' 0');
  const K = '#30232a';
  /** a tuft of dry grass, two crossed rows of blades */
  const grass = (k, x, z, h = 14, col = ['#b88632', '#9c9440'], turn = 0) => k.group(...col.map((q, i) => k.at(k.cut(u([[-3.4, 0.62, 2.05], [-2, 0.86, 1.82], [-0.4, 1, 1.56], [1.2, 0.8, 1.34], [2.6, 0.66, 1.05]].map(([a, b, w]) => leaf(a, 0, h * b, 0.62, w)).join('')), q, { thick: 0.004, side: q }), x, 0, z, turn + i * 1.25)));

  /** a paper lantern, its upper end is at (0, 0, 0) */
  const lantern = (k, color = '#ffe0a0', s = 1, cap = '#8e3b2a') => {
    const g = glue(k, k.at(k.lathe([[0.022, 0], [0.043, 0.02], [0.043, 0.066], [0.022, 0.086]], 6, color, { glow: '#ffb03c' }), 0, -0.1, 0), k.at(k.lathe([[0.001, 0], [0.026, 0], [0.026, 0.012], [0.006, 0.02], [0.001, 0.02]], 6, cap), 0, -0.016, 0), k.at(k.lathe([[0.001, 0], [0.026, 0], [0.026, 0.01], [0.001, 0.01]], 6, cap), 0, -0.108, 0));
    g.scale.setScalar(s); return g;
  };
  /** a tiny far acacia */
  const small = (x, y, h) => { const w = h * 0.62; return `M${x - h * 0.04} ${y - 2}L${x - h * 0.03} ${y + h * 0.5}L${x - w * 0.6} ${y + h * 0.72}L${x + w * 0.5} ${y + h * 0.72}L${x + h * 0.04} ${y + h * 0.5}L${x + h * 0.04} ${y - 2}Z` + `M${x - w} ${y + h * 0.7}C${x - w * 1.02} ${y + h * 0.84} ${x - w * 0.6} ${y + h} ${x - w * 0.1} ${y + h}C${x + w * 0.5} ${y + h} ${x + w} ${y + h * 0.86} ${x + w * 0.98} ${y + h * 0.7}Z`; };

  PW.worlds.savanna = {
    desk: '#7a3b2c', nightDesk: '#55305a', cover: '#2f6f69',
    ground: '#dca448', sky: '#fcd3a6', nightSky: '#40306f',
    printGround(g, w, h, c) {
      g.fillStyle = c('#e6b65c'); for (const [x, y, a, b] of [[0.62, 1.5, 0.6, 0.3], [2.2, 1.45, 0.72, 0.34], [1.5, 0.62, 1, 0.24]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
      const r = PW.random(9); g.strokeStyle = c('#c78c36'); g.lineWidth = 0.009; g.lineCap = 'round';
      for (let i = 0; i < 90; i++) { const x = r.f() * w, y = r.f() * h, q = 0.02 + r.f() * 0.025; g.beginPath(); for (const a of [-0.7, -0.25, 0.25, 0.7]) { g.moveTo(x, y); g.lineTo(x + a * q, y - q); } g.stroke(); }
    },
    printSky(g, w, h, c) { for (const [col, y, a] of [['#fddcb6', 0.36, 0.1], ['#fbc592', 0.74, 0.12], ['#f8b27e', 1.06, 0.1]]) { g.fillStyle = c(col); g.beginPath(); g.moveTo(0, h); g.lineTo(0, y); for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * w, y + Math.sin(i * 0.52) * a * 0.5); g.lineTo(w, h); g.fill(); } },
    printNight(g, w, h, c) {
      const r = PW.random(31), star = (x, y, q, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }, way = (x) => 0.98 - 0.27 * x + 0.05 * Math.sin(x * 4);
      for (const [q, col] of [[0.24, '#46367a'], [0.13, '#4e3e86']]) { g.fillStyle = c(col); g.beginPath(); for (let i = 0; i <= 40; i++) { const x = (i / 40) * w; g.lineTo(x, way(x) - q * (0.8 + 0.2 * Math.sin(x * 7))); } for (let i = 40; i >= 0; i--) { const x = (i / 40) * w; g.lineTo(x, way(x) + q * (0.8 + 0.2 * Math.sin(x * 6 + 2))); } g.fill(); }
      for (let i = 0; i < 70; i++) { const x = r.f() * w; star(x, way(x) + (r.f() + r.f() - 1) * 0.24, 0.003 + r.f() * 0.004, '#f3e6ff'); } for (let i = 0; i < 34; i++) { const x = r.f() * w, y = r.f() * h * 0.7; if (x > 0.75 || y > 0.56) star(x, y, 0.006 + r.f() * 0.008, i % 5 ? '#fff6dc' : '#ffd98a'); }
      for (const [x, y, q] of [[0.42, 0.14, 0.015], [0.47, 0.47, 0.018], [0.3, 0.33, 0.016], [0.56, 0.27, 0.014], [0.51, 0.36, 0.009]]) star(x, y, q, '#ffeebb'); // the cross of the south
    },
    pieces: [
      /* 1 the white mountain and the wide land */
      (k) => {
        const c = cutter(k), hill = (d, col, trees, dark) => glue(k, c(d, col), c(trees.map((q) => small(...q)), dark, 0.002, { thick: 0.01 }));
        const mountain = glue(k, c('M-92 0C-66 12 -50 30 -36 56C-31 66 -27 78 -20 83C-13 87 -5 84 2 86C9 88 15 86 21 80C28 70 33 52 42 38C46 31 51 24 57 18V0Z', '#a893b8'), c('M2 86C9 88 15 86 21 80C28 70 33 52 42 38C46 31 51 24 57 18V0H10C16 20 4 34 8 50C10 62 4 72 2 86Z', '#9480a8', 0.012, { thick: 0.003 }), c('M-32.6 62C-29 70 -26 79 -20 83C-13 87 -5 84 2 86C9 88 15 86 21 80C25 74 28 67 32 60.5L27 63L23.6 56L18 65L13 52L7.4 64L2 54L-3 66L-9.4 55L-14 66L-20 57L-24.6 67L-29 60Z', '#fff7ec', 0.0125, { thick: 0.008 }), c('M2 86C9 88 15 86 21 80C25 74 28 67 32 60.5L27 63L23.6 56L18 65L13 52L7.4 64L5 59C6 70 3 78 2 86Z', '#e8dcea', 0.0212, { thick: 0.002 }));
        k.pop(mountain, 0.79, -0.93, { to: 0.6 });
        k.pop(hill('M-136 0V25C-110 33 -84 35 -58 28C-34 21 -10 20 14 25C44 31 74 25 100 19C116 16 128 18 136 21V0Z', '#e9b083', [[-92, 32.5, 13], [-34, 21.5, 10], [-20, 20.6, 8], [36, 28, 11], [60, 27, 8], [122, 17.4, 11]], '#a8854f'), 0, -0.86, { from: 0.18, to: 0.74 });
        k.pop(hill('M-136 0V13C-112 11 -92 15 -66 17C-36 19 -6 12 24 11C54 10 84 16 108 15C120 14 130 12 136 11V0Z', '#d98d53', [[-46, 17.6, 14], [-10, 14, 9], [48, 11.4, 12], [96, 15.4, 15], [116, 14, 9]], '#8a7a3e'), 0, -0.76, { from: 0.36 });
        // a small herd of gazelles jumps along behind the hill
        const one = glue(k, c([limb([[-3, 6.4, 1.5], [0, 6.2, 1.4], [3.2, 6.6, 1.5]]), limb([[-3.4, 7, 1.2], [-5, 9.6, 0.8]]), limb([[-4.6, 10, 0.95], [-7, 9.4, 0.55]]), limb([[-4.6, 10.6, 0.35], [-3.4, 12.4, 0.25], [-3.6, 14, 0.12]]), limb([[-3.2, 6, 0.75], [-5.4, 3.6, 0.42], [-7.4, 3.4, 0.3]]), limb([[-2.4, 6, 0.75], [-3.4, 3, 0.42], [-5.4, 1.8, 0.3]]), limb([[3.4, 6.2, 0.9], [5.6, 4.2, 0.45], [6.4, 1.8, 0.3]]), limb([[2.8, 6.2, 0.9], [4, 3.6, 0.45], [5.4, 1.4, 0.3]]), leaf(4, 7.4, 2, 0.5, 0.6)], '#a2592c', 0, { thick: 0.008 }), c([limb([[-2.6, 5.3, 0.4], [0, 5.1, 0.5], [2.6, 5.5, 0.4]])], '#fbead0', 0.008, { thick: 0.002 })); one.scale.x = -1;
        const herd = PW.range(4, (i) => { const g = k.group(one.clone()); g.children[0].scale.set(-(1 - i * 0.07), 1 - i * 0.07, 1); g.visible = false; k.slide(g, 0, 0, -0.81); return g; });
        k.act((t) => herd.forEach((g, i) => { const q = PW.clamp((t - i * 0.07) / 0.79, 0, 1), up = smooth(q / 0.16) * smooth((1 - q) / 0.16); g.visible = q > 0 && q < 1; g.position.set(-0.42 + q * 1.5, up * 0.2 - 0.06 + 0.07 * Math.abs(Math.sin(q * Math.PI * 6)) * up, 0); g.rotation.z = 0.22 * Math.cos(q * Math.PI * 6) * Math.sign(Math.sin(q * Math.PI * 6) || 1) * up; }), 2.6);
      },
      /* 2 the big sun, in the evening it turns round and is a moon */
      (k) => { k.sunmoon(-0.225, 1.235, -0.68, { r: 0.27, color: '#f0702a', ray: '#f7a03c' }); },
      /* 3 the acacia */
      (k) => {
        const c = cutter(k), B = '#7d4d35', D = '#623a28';
        const wood = glue(k, c([limb([[2, 0, 7], [0, 6, 4.6], [-1, 20, 3.8], [-3, 34, 3.8], [-10, 50, 3], [-22, 68, 2.2], [-27, 86, 1.4]]), limb([[-1.6, 28, 3.6], [6, 44, 3], [17, 60, 2.3], [24, 74, 1.8], [26, 90, 1.2]]), limb([[-5, 40, 2.6], [-3, 60, 2.2], [1, 80, 1.8], [0, 100, 1.2]]), limb([[14, 56, 1.8], [10, 70, 1.4], [11, 90, 1]]), limb([[-16, 58, 1.8], [-14, 74, 1.4], [-15, 92, 1]])].map(feet), B, -0.03, { thick: 0.055, side: D }), c([limb([[1, 4, 0.2], [0, 14, 0.8], [-1.6, 28, 0.2]]), limb([[3, 32, 0.2], [8, 45, 0.6], [15, 56, 0.2]]), limb([[-6, 40, 0.2], [-11, 50, 0.6], [-18, 61, 0.2]])], D, 0.025, { thick: 0.003 }));
        // the crown: folded paper umbrellas, every second fold in another green
        const umbrella = (x, y, z, r, h, a, b, n = 11) => k.at(k.group(k.at(k.lathe([[0.001, 0.012], [r * 0.9, 0.006]], n, '#4d672f')), ...PW.range(n, (i) => k.sheet(2, 4, (u, v) => { const q = 1 - v, w = Math.PI / 2 - ((i + u) / n) * Math.PI * 2, m = u === 0.5 ? 1 : 0; return [Math.cos(w) * r * q * (m ? 1.02 : 0.9), h * (1 - q ** 2.4) + (m ? 0.02 * q : 0) - 0.004 * q, Math.sin(w) * r * q * (m ? 1.02 : 0.9)]; }, i % 2 ? a : b, { folded: 1 }))), x, y, z);
        const crown = k.group(glue(k, ...[[-0.165, 0.8, 0.03, 0.225, 0.1, '#7f9546', '#74893e'], [0.19, 0.84, 0.05, 0.24, 0.1, '#8ba14d', '#7f9546'], [-0.01, 0.93, -0.02, 0.33, 0.13, '#93a953', '#879d4b'], [0.04, 1.05, 0.02, 0.21, 0.1, '#a9bb62', '#9baf57']].map((q) => { const g = umbrella(...q); g.scale.z = 0.62; return g; })));
        // weaver birds have hung their nests into it
        const nests = [[-0.27, 0.79, 0.1, 0.09], [-0.2, 0.78, 0.13, 0.05], [0.3, 0.83, 0.12, 0.07]].map(([x, y, z, l]) => { const g = k.group(glue(k, k.thread(0, 0, 0, 0, -l, 0), k.at(k.lathe([[0.001, 0], [0.02, 0.006], [0.031, 0.03], [0.018, 0.056], [0.004, 0.07]], 7, ['#dcb25e', '#c99c49']), 0, -l - 0.066, 0), k.at(c(dot(0, 0, 1.1, 1.2, 9), '#5a3a22', 0, { thick: 0.003 }), 0, -l - 0.044, 0.027))); g.position.set(x, y, z); return g; });
        const at = [-0.985, -0.5]; k.pop(wood, ...at, { to: 0.6 }); k.pop(k.group(crown), ...at, { from: 0.25, to: 0.85 }); k.pop(k.group(...nests), ...at, { from: 0.62 }); k.pop(glue(k, grass(k, 0.13, 0.05, 15), grass(k, -0.15, 0.07, 11, ['#c69440', '#a99a45'], 0.5), grass(k, 0.24, 0.16, 9)), ...at, { from: 0.7 });
        k.act((t) => { const q = hill(t); crown.rotation.z = 0.035 * wave(t, 2) * q; crown.position.x = -0.02 * wave(t, 2) * q; nests.forEach((g, i) => { g.rotation.z = 0.55 * Math.sin(t * Math.PI * 6 + i * 0.7) * q; }); }, 2.4);
      },
      /* 4 the giraffe */
      (k) => {
        const s = 0.0101, c = cutter(k, s), A = '#f4ca70', B = '#dba74c', P = '#b4622d', H = '#6b3d26', W = '#fbe6b4';
        const torso = [[-10, 46, 9.4], [-2, 44.4, 8.8], [6, 42, 8], [12.4, 40.2, 7.3]], fl = [[-12.4, 42, 5.8], [-12.2, 30, 3.2], [-12.4, 24.5, 2.6], [-12, 21, 2.5], [-12.3, 5, 1.7], [-12.9, 1.5, 2.3]], hl = [[12.6, 39, 6.7], [13, 29.5, 3.9], [15.2, 22, 2.5], [14.2, 13, 1.9], [13.8, 5, 1.7], [13.2, 1.5, 2.3]];
        const body = glue(k, c([limb(shift(fl, 5.8, 0.9)), limb(shift(hl, -5.6, 0.9))].map(feet), B, -0.056, { thick: 0.014 }), c([limb(shift(fl, 5.8, 0.9), 0.93, 1), limb(shift(hl, -5.6, 0.9), 0.93, 1)].map(feet), H, -0.042, { thick: 0.003 }), c([limb(torso), feet(limb(fl)), feet(limb(hl))], A, -0.034, { thick: 0.054, side: B }), c([patches(torso, 4, 3, 0.04, 0.98, 3), patches(fl, 3, 2, 0.2, 0.5, 5), patches(hl, 3, 2, 0.2, 0.52, 6)], P, 0.02, { thick: 0.004 }), c([limb(fl, 0.93, 1), limb(hl, 0.93, 1)].map(feet), H, 0.02, { thick: 0.004 }));
        const tail = k.group(glue(k, c(limb([[0, 0, 1.1], [2.6, -7, 0.8], [2.4, -15, 0.6]]), A, 0, { thick: 0.01 }), c(leaf(2.4, -13.4, 8, 1.7, -1.62), H, 0.002, { thick: 0.01 }))); tail.position.set(18.6 * s, 43.6 * s, -0.012);
        const np = [[3.4, -6, 8.6], [-0.6, 5, 6.2], [-4.4, 20, 4.6], [-7, 35, 3.8], [-8.4, 44, 3.6]];
        const head = glue(k, c(limb([[1, 1.4, 4.4], [-4, 0.8, 4.3], [-10, -2.2, 3.1], [-14.6, -4.2, 2.7]]), A, 0, { thick: 0.034, side: B }), c(limb([[1, 1.4, 4.4], [-4, 0.8, 4.3], [-10, -2.2, 3.1], [-14.6, -4.2, 2.7]], 0.76, 1), W, 0.034, { thick: 0.003 }), c([limb([[-2.4, 4, 0.9], [-3, 10, 0.75]]), limb([[0.8, 4.6, 0.9], [1.4, 10.6, 0.75]])], A, 0.006, { thick: 0.02 }), c([dot(-3.1, 10.8, 1.4, 1.4, 10), dot(1.5, 11.4, 1.4, 1.4, 10)], H, 0.004, { thick: 0.024 }),
          c([dot(-4.6, 2.4, 1.4, 1.6, 12), dot(-15.2, -3.2, 0.5, 0.6, 8), limb([[-11, -5.4, 0.12], [-13.4, -5.9, 0.28], [-15.6, -5.4, 0.12]]), leaf(-5.6, 3.6, 2, 0.35, 2.5), leaf(-4.8, 3.9, 2, 0.35, 2.1)], K, 0.037, { thick: 0.003 }), c(dot(-4.2, 2.9, 0.45, 0.45, 8), '#ffffff', 0.04, { thick: 0.002 }), k.at(c(leaf(0, 0, 9, 2.5, 0.42), A, 0, { thick: 0.008, side: B }), 0.022, 0.026, 0.034), k.at(c(leaf(1.4, 0, 6.2, 1.3, 0.42), '#e8a98a', 0, { thick: 0.003 }), 0.022, 0.026, 0.042));
        const nod = k.group(head); nod.position.set(-8.6 * s, 45 * s, 0.008); const neck = k.group(glue(k, c(limb(np), A, -0.022, { thick: 0.044, side: B }), c(patches(np, 8, 2, 0.015, 0.99, 8, 0.45), P, 0.022, { thick: 0.004 }), c(mane(np, -1, 0.2, 0.99, 1.9, 13), H, -0.012, { thick: 0.02 })), nod); neck.position.set(-13 * s, 49 * s, 0.006);
        const x = -0.29, z = -0.26; k.pop(body, x, z, { to: 0.6 }); k.pop(k.group(neck), x, z, { from: 0.1, to: 0.8 }); k.pop(k.group(tail), x, z, { from: 0.6 });
        k.act((t) => { const q = stay(t, 0.04, 0.36, 0.68, 0.97); neck.rotation.z = 0.5 * q; nod.rotation.z = -0.2 * q + 0.05 * wave(t, 6) * stay(t, 0.36, 0.42, 0.62, 0.68); tail.rotation.z = 0.4 * wave(t, 3) * hill(t); }, 2.6);
      },
      /* 5 the balloon carries the child's picture */
      (k) => {
        const c = cutter(k), line = [[0.056, 0], [0.12, 0.08], [0.188, 0.178], [0.219, 0.28], [0.205, 0.376], [0.148, 0.448], [0.07, 0.486], [0.001, 0.493]], N = 12, skin = [['#d9422f', '#b8260f'], ['#fdeecb', '#d8a04e'], ['#f0a033', '#d8720c'], ['#fdeecb', '#d8a04e'], ['#2f918b', '#0f6f62'], ['#fdeecb', '#d8a04e']], Y = 0.652;
        const flag = PW.range(N, (i) => { const a = Math.PI / 2 - (i / N) * Math.PI * 2, r = 0.2205 * Math.cos(Math.PI / N), [col, glow] = skin[i % 2 ? 2 : 1]; return k.at(k.cut(u('M-4.6 0L4.6 0L0 -5Z'), col, { thick: 0.003, glow }), Math.cos(a) * r, 0.265, Math.sin(a) * r, Math.PI / 2 - a, 0.12); });
        const envelope = glue(k, ...flag, ...[0, 1, 2, 4].map((q) => k.lathe(line, N, (i) => (skin[i % 6][0] === skin[q][0] ? skin[q][0] : null), { glow: skin[q][1] })), k.lathe([[0.06, -0.012], [0.06, 0.006]], N, '#8c4a2c'), k.lathe([[0.2215, 0.264], [0.2215, 0.294]], N, '#8c2f2a')); envelope.position.y = Y;
        const basket = glue(k, k.at(k.lathe([[0.001, 0], [0.058, 0], [0.071, 0.074], [0.062, 0.074], [0.052, 0.01], [0.001, 0.01]], 8, ['#c48a4c', '#b27a3f']), 0, 0.474, 0), k.at(k.lathe([[0.073, 0], [0.077, 0.008], [0.073, 0.016], [0.062, 0.016]], 8, '#8a5630'), 0, 0.538, 0), k.at(k.lathe([[0.0635, 0], [0.0655, 0.012]], 8, '#8a5630'), 0, 0.498, 0), ...[0.42, 2.72, 3.56, 5.86].map((a) => k.stick(Math.cos(a) * 0.069, 0.55, Math.sin(a) * 0.069, Math.cos(a) * 0.056, Y - 0.006, Math.sin(a) * 0.056, 0.0026, '#8a5630')));
        // a small monkey travels in it
        const arm = k.group(c(limb([[0, 0, 0.95], [2.6, 1.6, 0.85], [3.6, 4.6, 1.05]]), '#8a5636', 0, { thick: 0.006 })); arm.position.set(0.026, 0.556, 0.045);
        const monkey = glue(k, ...[[[dot(-3.9, 3.3, 1.7, 1.7, 10), dot(3.9, 3.3, 1.7, 1.7, 10), dot(0, 3.4, 3.6, 3.4), 'M-3 -4C-3.4 -1 -2.4 1 0 1C2.4 1 3.4 -1 3 -4Z'], '#8a5636', 0], [[dot(-3.9, 3.3, 0.95, 0.95, 8), dot(3.9, 3.3, 0.95, 0.95, 8), dot(-1.15, 4, 1.6, 1.75, 10), dot(1.15, 4, 1.6, 1.75, 10), dot(0, 2.1, 2.4, 1.65)], '#f3cf9f', 0.006], [[dot(-1.2, 4, 0.55, 0.68, 8), dot(1.2, 4, 0.55, 0.68, 8), dot(0, 2.8, 0.5, 0.34, 8), limb([[-1.1, 1.8, 0.12], [0, 1.25, 0.24], [1.1, 1.8, 0.12]])], K, 0.009]].map(([d, col, z]) => c(d, col, z, { thick: 0.006 }))); monkey.position.set(0, 0.566, 0.03);
        const art = k.drawing(0.42, 0.42); art.position.set(0, -0.44, 0.004); const rod = (y) => k.stick(-0.25, y, 0, 0.25, y, 0, 0.0095, '#8a5630'), knob = (x, y) => k.at(k.lathe([[0.001, -0.014], [0.014, -0.006], [0.014, 0.006], [0.001, 0.014]], 7, '#d9422f'), x, y, 0);
        const banner = k.group(art, glue(k, rod(-0.012), rod(-0.446), knob(-0.255, -0.012), knob(0.255, -0.012), knob(-0.255, -0.446), knob(0.255, -0.446), ...[-1, 1].map((q) => k.stick(q * 0.035, 0.032, 0, q * 0.21, -0.01, 0, 0.0028, '#8a5630')))); banner.position.y = 0.443;
        const all = k.group(envelope, basket, monkey, arm, banner); k.hang(k.group(all), 0.39, 0.505, -0.32, { top: 1.144, sway: 0.05 }); k.lamp(0.39, 1.42, -0.12, { size: 1.05, light: 0.45, color: '#ffb45c', bright: 0.42 });
        k.act((t) => { const q = hill(t); all.position.y = 0.03 * q; all.rotation.z = 0.035 * wave(t, 1.5) * q; banner.rotation.z = -0.07 * wave(t, 1.5) * q; arm.rotation.z = 0.5 * wave(t, 5) * q; }, 2.6);
      },
      /* 6 the elephant and its calf */
      (k) => {
        const elephant = (s, baby) => {
          const c = cutter(k, s), A = baby ? '#a7b5c3' : '#93a4b6', B = baby ? '#8b9aab' : '#75869b', L = '#c9b3b8', W = '#fbf0d9', th = baby ? 0.6 : 1;
          const torso = baby ? [[-7, 34, 16], [3, 34, 16], [13, 32, 15]] : [[-11, 38, 18], [1, 39, 19], [12, 38, 18.6], [19, 35.4, 17]], fl = [[-14, 30, 10], [-13.6, 16, 7.2], [-13.8, 4, 7.4]], hl = [[20, 30, 11.5], [21, 16, 7.6], [22, 4, 7.6]], nails = (x) => [-4.4, 0, 4.4].map((q) => dot(x + q - 1, 1.7, 1.8, 1.7, 8)).join('');
          const body = glue(k, c([limb(shift(fl, 10, 0.94)), limb(shift(hl, -11, 0.94))].map(feet), B, -0.085 * th, { thick: 0.03 * th }), c([limb(torso), feet(limb(fl)), feet(limb(hl))], A, -0.055 * th, { thick: 0.1 * th, side: B }), c([feet(nails(-14)), feet(nails(22))], W, 0.045 * th, { thick: 0.003 }), c([limb([[7, 26, 0.2], [10, 32, 0.55], [9.4, 40, 0.2]]), limb([[-5, 14, 0.15], [-7, 18, 0.45], [-6.6, 24, 0.15]])], B, 0.045 * th, { thick: 0.002 }));
          const tail = k.group(glue(k, c(limb([[0, 0, 1.5], [4, -7, 1.1], [4.4, -15, 0.8]]), B, 0, { thick: 0.012 * th }), c(leaf(4.4, -13.6, 7.4, 1.9, -1.6), '#4d5668', 0.002, { thick: 0.01 * th }))); tail.position.set(35 * s, 43 * s, -0.01);
          const head = glue(k, c([limb([[-24, 45, 14], [-31, 47.6, 13.2], [-37, 43, 10.4]]), limb([[-34, 38, 8.6], [-39, 33, 7]])], A, 0, { thick: 0.07 * th, side: B }), c(dot(-37, 48.4, 1.7, 1.95, 12), K, 0.07 * th, { thick: 0.003 }), c(dot(-36.6, 49, 0.5, 0.5, 8), '#ffffff', 0.07 * th + 0.003, { thick: 0.002 }), c(dot(-32.4, 40.6, 2.6, 2, 12), '#d99a9a', 0.07 * th, { thick: 0.002 }), ...(baby ? [] : [c(limb([[-35.6, 34.6, 2.1], [-43, 29.8, 1.9], [-50, 31.6, 0.6]]), W, 0.058, { thick: 0.02, side: '#e2d2b0' })]));
          // the trunk has five joints
          const joints = []; let up = k.group(); const root = up; up.position.set(-39.6 * s, 36 * s, 0.012 * th); PW.range(6, (i) => { const r0 = 7.2 - i * 0.92, l = 6.2, g = k.group(glue(k, c(limb([[0, 0, r0], [l, 0, r0 - 0.92]]), A, 0, { thick: 0.046 * th, side: B }), c(PW.range(2, (j) => limb([[1.6 + j * 3.1, r0 * 0.72, 0.12], [2.1 + j * 3.1, 0, 0.36], [1.6 + j * 3.1, -r0 * 0.72, 0.12]])), B, 0.046 * th, { thick: 0.002 }))); if (i) g.position.x = l * s; up.add(g); joints.push(g); up = g; });
          const rest = baby ? [4.0, -0.25, -0.35, -0.4, -0.35, -0.3] : [4.45, 0.12, 0.1, -0.02, -0.32, -0.55], high = baby ? [4.3, 0.1, 0.1, -0.05, -0.3, -0.5] : [3.42, -0.3, -0.3, -0.3, -0.31, -0.3], bend = (q) => joints.forEach((g, i) => { g.rotation.z = rest[i] + (high[i] - rest[i]) * q; }); bend(0);
          const ear = k.group(glue(k, c('M-1 13C5 18 16 17 20 9C23 2 21 -8 15.6 -15.6C12 -20.6 7 -19.6 6 -14C5 -8.4 2 -5 -1.6 -1.6C-5 2 -5 9 -1 13Z', B, 0, { thick: 0.012, side: '#62738a' }), c('M1 10C6 14 14 13 17 7C19.4 1 17.6 -7 13.4 -13.4C11 -16.6 9 -15.4 8.4 -11.4C7.4 -5.8 4.4 -2.6 1.2 .4C-1.6 3 -1.6 7.6 1 10Z', L, 0.012, { thick: 0.003 }))); ear.position.set(-25 * s, 47 * s, 0.082 * th); ear.rotation.y = -0.35;
          return { body, tail, face: k.group(head, root, ear), bend, ear };
        };
        const a = elephant(0.0089), b = elephant(0.0046, 1), x = 1.02, z = -0.32; k.pop(a.body, x, z, { to: 0.6 }); k.pop(k.group(a.tail), x, z, { from: 0.4, to: 0.8 }); k.pop(k.group(a.face), x, z, { from: 0.1, to: 0.72 }); const calf = k.group(b.body, b.tail, b.face); k.pop(k.group(calf), 1.2, 0.05, { from: 0.45 });
        k.act((t) => { const q = stay(t, 0.05, 0.36, 0.66, 0.96); a.bend(q); b.bend(stay(t, 0.3, 0.5, 0.75, 0.95)); a.ear.rotation.y = -0.35 - 0.35 * Math.abs(wave(t, 1.5)) * hill(t); b.ear.rotation.y = -0.35 - 0.4 * Math.abs(wave(t, 2)) * hill(t); a.tail.rotation.z = 0.35 * wave(t, 3) * hill(t); }, 2.6);
      },
      /* 7 two zebras */
      (k) => {
        const zebra = (v) => {
          const s = 0.0079, c = cutter(k, s), W = '#fbf4e6', D = '#e0d6c6', torso = [[-10.4, 26.6, 8.4], [-3, 26.2, 8], [5, 26.8, 8], [11.6, 27.6, 8]], fl = [[-12, 23, 5], [-11.6, 13.4, 2.5], [-11.8, 10.6, 2.2], [-11.5, 3, 1.6], [-12, 1.2, 2]], hl = [[12.8, 25.4, 6.9], [13.2, 17.6, 4], [15.6, 12, 2.4], [14.7, 5.4, 1.7], [14.2, 1.2, 2]];
          const body = glue(k, c([limb(shift(fl, 5.6, 0.92)), limb(shift(hl, -5.4, 0.92))].map(feet), D, -0.05, { thick: 0.014 }), c([rings(shift(fl, 5.6, 0.92), [0.42, 0.55, 0.68, 0.8], 0.02), rings(shift(hl, -5.4, 0.92), [0.42, 0.54, 0.66, 0.78], 0.02), limb(shift(fl, 5.6, 0.92), 0.9, 1), limb(shift(hl, -5.4, 0.92), 0.9, 1)].map(feet), K, -0.036, { thick: 0.003 }),
            c([limb(torso), feet(limb(fl)), feet(limb(hl))], W, -0.03, { thick: 0.05, side: D }), c([stripes(torso, [0.02, 0.17, 0.32, 0.47, 0.62], 0.034, 1, -0.72, 0.03), rings(fl, [0.3, 0.42, 0.54, 0.66, 0.78], 0.022), rings(hl, [0.33, 0.44, 0.55, 0.66, 0.77], 0.02), limb([[8.4, 35.4, 0.3], [11, 29.6, 1.3], [18.8, 25.4, 0.3]]), limb([[13.2, 35.4, 0.3], [15, 31.8, 1.1], [19.2, 29.6, 0.3]]), limb([[4.4, 26, 0.2], [9.6, 23.4, 1.3], [18.4, 20.6, 0.3]]), limb([[7, 19.4, 0.2], [11, 18.4, 1], [16.4, 16.8, 0.3]]), feet(limb(fl, 0.9, 1)), feet(limb(hl, 0.9, 1))], K, 0.02, { thick: 0.004 }));
          const tail = k.group(glue(k, c(limb([[0, 0, 1.3], [3, -5, 1], [3.2, -11, 0.7]]), W, 0, { thick: 0.01 }), c([leaf(3.2, -9.6, 8, 1.8, -1.62), rings([[0, 0, 1.3], [3, -5, 1], [3.2, -11, 0.7]], [0.25, 0.5, 0.75], 0.05)], K, 0.004, { thick: 0.008 }))); tail.position.set(18.8 * s, 31.4 * s, 0);
          const np = [[2.2, -5, 8], [-1.8, 4, 6.2], [-6.6, 13.4, 4.8]], hp = [[1.4, 1.4, 4.6], [-3.4, 0, 4.7], [-9, -4.4, 3.3], [-12.6, -7.2, 2.9]], hairs = mane(np, -1, 0.12, 1, 3.4, 11);
          const ear = k.group(glue(k, c(leaf(0, 0, 7.6, 2.3, 1.25), W, 0, { thick: 0.008 }), c([leaf(1.4, 1.4, 4.4, 1.1, 1.25), leaf(2.6, 5.6, 3, 1, 1.25)], K, 0.008, { thick: 0.003 }))); ear.position.set(1.4 * s, 4.2 * s, 0.03);
          const face = k.group(glue(k, c(leaf(-1.6, 3.6, 7.4, 2.2, 1.75), D, -0.006, { thick: 0.008 }), c(limb(hp), W, 0, { thick: 0.032, side: D }), c([limb(hp, 0.76, 1), stripes(hp, [0.1, 0.24, 0.38, 0.52], 0.028, -1, 0.35, 0.05), dot(-4.4, 1.6, 1.25, 1.45, 12)], K, 0.032, { thick: 0.004 }), c([dot(-4, 2.1, 0.42, 0.42, 8), dot(-13.2, -6, 0.5, 0.6, 8)], '#ffffff', 0.036, { thick: 0.002 })), ear); face.position.set(-6.8 * s, 14.4 * s, 0.008);
          const neck = k.group(glue(k, c(hairs.filter((_, i) => i % 2), W, -0.012, { thick: 0.02 }), c(hairs.filter((_, i) => !(i % 2)), K, -0.012, { thick: 0.02 }), c(limb(np), W, -0.02, { thick: 0.042, side: D }), c(rings(np, [0.12, 0.27, 0.42, 0.57, 0.72, 0.87], 0.036, 0.03), K, 0.022, { thick: 0.004 })), face); neck.position.set(-12.4 * s, 30.4 * s, 0.004); neck.rotation.z = v;
          return { all: k.group(body, tail, neck), tail, ear, neck, v };
        };
        const a = zebra(0), b = zebra(0.1); b.all.scale.x = -1; k.pop(b.all, 0.265, -0.13, { to: 0.7, turn: -0.08 }); k.pop(a.all, -0.045, 0.02, { from: 0.25, turn: 0.08 });
        k.act((t) => { const q = hill(t); a.tail.rotation.z = 0.6 * wave(t, 3) * q; b.tail.rotation.z = -0.6 * wave(t, 3) * q; a.ear.rotation.z = 0.45 * wave(t, 5) * q; b.ear.rotation.z = -0.45 * wave(t, 4) * q; a.neck.rotation.z = a.v + 0.12 * q; b.neck.rotation.z = b.v - 0.1 * q; }, 2.2);
      },
      /* 8 the water hole with a hippo and two flamingos */
      (k) => {
        const pool = (q) => u('M-38 2C-40 12 -26 19 -8 17C6 15.6 16 20 29 16C44 11 43 -6 31 -12C16 -20 -4 -15 -16 -17C-30 -18 -37 -9 -38 2Z', q * 0.01), x = -0.12, z = 0.5;
        k.lay(pool(1.08), '#b87f3c', x, z, { to: 0.32 }); k.lay(pool(1), '#4fa3b2', x, z, { y: 0.003, from: 0.06, to: 0.4 }); k.lay(u([[-28, -4, 11, 0.9, 0.05], [-22, -9, 8, 0.8, 0], [6, -12, 13, 0.9, 0.06], [18, 6, 10, 0.8, 0.1], [-10, 12, 12, 0.8, -0.04], [24, -4, 7, 0.7, 0]].map((q) => leaf(...q)).join('')), '#a5dbd9', x, z, { y: 0.009, from: 0.16, to: 0.5, thick: 0.004 });
        const s = 0.0103, c = cutter(k, s), A = '#93809a', B = '#77657f', M = '#b79fae', head = [[3, 7.4, 7.6], [-5, 7.6, 6.8], [-12, 6.6, 5.6], [-18, 6.2, 6.2]];
        const water = (d) => feet(d), back = glue(k, c(water(limb([[2, 2, 8], [12, 3, 10], [22, 1, 9]])), A, -0.05, { thick: 0.085, side: B }), c([water(limb([[-3, 1.6, 4.4], [-12, 1.4, 4], [-18.4, 1, 4.6]]))], M, -0.012, { thick: 0.04, side: B }), c([limb([[-17.6, 3.4, 1.1], [-17.8, 6.4, 0.9]]), limb([[-13.4, 3.4, 0.9], [-13.5, 5.6, 0.75]])], '#fdf3dc', 0.004, { thick: 0.012 }));
        const jaw = k.group(k.at(glue(k, c(['M4 4.4C6 9 5 14 1 15.4C-4 16.6 -9 14 -12 12.4C-15 13.6 -20 13.4 -23 11C-25.4 8.6 -25 5 -22.4 3.6C-16 1.6 -4 2.4 4 4.4Z', dot(-21.6, 12, 1.9, 1.7, 12), dot(-17.4, 12.6, 1.9, 1.7, 12), dot(-3.4, 15, 2.8, 2.5, 14)], A, 0, { thick: 0.05, side: B }), c('M-12.4 4.4C-13 8.6 -14 11 -17 12C-21 12.6 -24.6 9.6 -24.4 6.4C-24 4.4 -22 3.4 -20 3.2C-17 2.8 -14 3 -12.4 4.4Z', M, 0.05, { thick: 0.004 }), c([dot(-21.6, 11, 0.85, 0.7, 10), dot(-17.6, 11.4, 0.85, 0.7, 10), dot(-4.2, 14.8, 1.05, 1.2, 12)], K, 0.054, { thick: 0.003 }), c(dot(-3.9, 15.2, 0.36, 0.36, 8), '#ffffff', 0.057, { thick: 0.002 }), c(dot(-8.4, 7, 1.8, 1.3, 12), '#d58f9a', 0.05, { thick: 0.002 }), c([dot(2.4, 16.8, 1.9, 2.2, 12)], B, 0.02, { thick: 0.02 }), c([dot(2.4, 16.8, 1, 1.3, 10)], '#d7a0a8', 0.04, { thick: 0.002 })), -2 * s, -5 * s, 0)); jaw.position.set(2 * s, 5 * s, -0.018); const gum = k.group(glue(k, c('M1 -2L-19 -2C-15.6 2 -15.4 6 -17.4 11L0 1Z', '#b4545f', 0, { thick: 0.006 }), c(['M-16.6 -1.4C-15 2.6 -9 3.4 -4 .4L-4 -1.4Z'], '#e78f96', 0.006, { thick: 0.004 }))); gum.position.set(2 * s, 5 * s, -0.012); gum.scale.y = 0.02;
        const bird = glue(k, c(['M-2.6 1.4C-2.6 3.6 -1 4.8 .6 4.2C2.4 3.6 3.4 2 5 1.4C3 .4 .6 0 -.8 .2C-2 .4 -2.6 .8 -2.6 1.4Z', dot(-1.7, 4.3, 1.6, 1.5, 12)], '#f6c648', 0, { thick: 0.014 }), c(leaf(-0.4, 2.4, 4, 1.1, -0.25), '#d9962e', 0.014, { thick: 0.003 }), c('M-3 4.8L-4.9 4L-3 3.6Z', '#d9422f', 0.003, { thick: 0.008 }), c(dot(-2, 4.7, 0.36, 0.36, 8), K, 0.014, { thick: 0.003 }), c([limb([[-0.4, 0.4, 0.2], [-0.5, -1.4, 0.2]]), limb([[0.8, 0.4, 0.2], [0.7, -1.4, 0.2]])], '#a05a2c', 0.004, { thick: 0.004 })); bird.position.set(14 * s, 13.8 * s, -0.012);
        const hippo = k.group(back, jaw, gum, bird); k.pop(k.group(hippo), -0.02, 0.51, { from: 0.2, to: 0.72, y: 0.004, turn: 0.12 });
        const flamingo = (np, q) => { const f = cutter(k, q), P = '#f08a92', Q = '#dd6474', n = np.length - 1, [hx, hy] = np[n]; const down = np[n][1] < np[n - 1][1] - 2;
          const body = glue(k, f([limb([[2, 17, 0.75], [2.3, 9, 0.6], [2, 0.6, 0.55]]), limb([[4, 17.4, 0.75], [8.6, 11.4, 0.6], [3.4, 8.4, 0.5]]), leaf(3, 0.5, 5, 0.7, Math.PI)], '#d9707c', -0.008, { thick: 0.006 }), f('M-6.4 21C-6.6 25.4 -1.4 28 4 27C8.6 26 12 23 15 19.4C10 19.2 5 16.2 0 16.4C-4 16.6 -6.2 18.4 -6.4 21Z', P, -0.014, { thick: 0.034, side: Q }), f('M-2.6 22.6C-1 26 4 26.4 8 24C11 22.4 13 20.6 15.4 18.6C11 19 8.4 18 5 17.8C1 17.6 -2.6 19.4 -2.6 22.6Z', Q, 0.02, { thick: 0.006 }), f([leaf(1, 21.6, 9, 1.1, -0.12), leaf(1.4, 23.6, 8, 1, -0.2)], '#f6aab0', 0.026, { thick: 0.002 }));
          const b = down ? -1.1 : 0, beak = k.group(f('M-1 1.5C-4 1.6 -6.4 -.4 -6.2 -3.6C-4.8 -2.2 -3 -1.4 -.6 -1.4Z', '#fbe3cf', -0.004, { thick: 0.012 }), f('M-4.6 .1C-6 -.8 -6.4 -2.2 -6.2 -3.6C-5.4 -2.8 -4.6 -2.2 -3.8 -1.9Z', K, 0.008, { thick: 0.003 })); beak.position.set((hx - 0.8) * q, hy * q, 0.004); beak.rotation.z = b;
          const neck = k.group(glue(k, f([limb(np), dot(hx, hy, 2.2, 2, 14)], P, 0, { thick: 0.016, side: Q }), beak, f(dot(hx - 0.7, hy + 0.5, 0.5, 0.55, 8), K, 0.016, { thick: 0.003 }))); neck.children[0].position.set(4.6 * q, -21 * q, 0); neck.position.set(-4.6 * q, 21 * q, 0.012); return { all: k.group(body, neck), neck }; };
        const f1 = flamingo([[-3.6, 21.4, 2.9], [-9, 24, 1.8], [-10.4, 29, 1.35], [-6.4, 33, 1.25], [-5, 37.4, 1.25], [-8, 40, 1.5]], 0.0092), f2 = flamingo([[-3.6, 21.4, 2.9], [-9.6, 23.4, 1.8], [-13.4, 19, 1.4], [-12.4, 12.6, 1.25], [-13.6, 7, 1.4]], 0.0084);
        k.pop(glue(k, grass(k, 0.24, 0.31, 17, ['#7f9546', '#9aa84c']), grass(k, 0.31, 0.37, 12, ['#8f9f48', '#7f9546'], 0.6), grass(k, -0.2, 0.31, 10, ['#8f9f48', '#7f9546'], 0.2)), 0, 0, { from: 0.4, to: 0.8 }); k.pop(k.group(f1.all), -0.36, 0.36, { from: 0.45, to: 0.92 }); const m = k.group(f2.all); m.scale.x = -1; k.pop(m, -0.52, 0.46, { from: 0.58 });
        k.act((t) => { const q = stay(t, 0.06, 0.32, 0.62, 0.92); jaw.rotation.z = -0.62 * q; gum.scale.y = 0.02 + 0.98 * q; bird.position.y = 13.8 * s + 0.05 * Math.sin(Math.PI * PW.clamp((t - 0.15) * 1.6, 0, 1)); f1.neck.rotation.z = 0.22 * hill(t); f2.neck.rotation.z = -0.14 * wave(t, 2) * hill(t); }, 2.6);
      },
      /* 9 the lion on his rock */
      (k) => {
        const stone = (r, h, col, x, z, turn, q = 0.62) => { const g = k.lathe([[r, 0], [r * 0.95, h * 0.55], [r * 0.8, h], [0.001, h]], 9, col); g.scale.z = q; g.rotation.y = turn; g.position.set(x, 0, z); return g; };
        const S = ['#a08778', '#8e7567', '#b0978a'], rock = glue(k, stone(0.255, 0.09, S, 0, 0, 0.1), stone(0.105, 0.05, S, -0.235, 0.065, 0.4, 0.8), stone(0.066, 0.032, S, 0.24, 0.08, 0.9, 0.8)), s = 0.0094, c = cutter(k, s), A = '#f7d28c', B = '#d29a4a', W = '#fff1d6', R = '#a54c22', O = '#cf702a';
        const paw = [[-7, 4.4, 3.8], [-14, 2.6, 2.6], [-20.4, 2.2, 2.6]], body = glue(k, c(feet(limb(shift(paw, -1.6, 0.96).map(([a, b, r]) => [a, b + 1, r]))), B, -0.04, { thick: 0.02 }), c(feet(limb([[-9, 8.6, 8], [1, 8.2, 7.4], [11, 7.4, 7.6]])), A, -0.03, { thick: 0.06, side: B }), c([dot(11.6, 6.2, 7.2, 6, 20), feet(limb([[13, 2.4, 2.4], [6, 2, 2.1], [2.4, 2, 2.3]]))].map(feet), A, 0.022, { thick: 0.016, side: B }), c(feet(limb(paw)), A, 0.024, { thick: 0.022, side: B }), c([limb([[-21.8, 1.2, 0.18], [-22, 2.6, 0.2]]), limb([[-20.6, 1, 0.18], [-20.8, 2.4, 0.2]]), limb([[1.2, 1, 0.18], [1, 2.4, 0.2]])], '#9a5a28', 0.046, { thick: 0.002 }));
        const tp = [[0, 0, 1.4], [4.4, 2.4, 1.25], [4.2, 8.4, 1.05], [0.4, 13, 0.95], [0.8, 18, 0.9]], tail = k.group(glue(k, c(limb(tp), A, 0, { thick: 0.014, side: B }), c([leaf(0.5, 16, 8.6, 2.8, 1.45)], R, 0.002, { thick: 0.016 }))); tail.position.set(17 * s, 5 * s, -0.018);
        const eyes = glue(k, c([dot(-3.2, 0, 1.15, 1.3, 12), dot(3.2, 0, 1.15, 1.3, 12)], K, 0, { thick: 0.003 }), c([dot(-2.8, 0.45, 0.4, 0.4, 8), dot(3.6, 0.45, 0.4, 0.4, 8)], '#ffffff', 0.003, { thick: 0.002 })); eyes.position.set(0, 1.6 * s, 0.0575);
        const mouth = k.group(glue(k, c(dot(0, 0, 2.7, 3), '#7a2c2c', 0, { thick: 0.002 }), c(dot(0, -1.3, 1.7, 1.5, 12), '#e88a80', 0.002, { thick: 0.002 }))); mouth.position.set(0, -4.4 * s, 0.0575); mouth.scale.y = 0.02;
        const chin = k.group(c(dot(0, 0, 2.6, 1.7), W, 0, { thick: 0.004 })); chin.position.set(0, -5.2 * s, 0.0578);
        const lion = k.group(glue(k, c(puff(0, 0, 13.6, 13.4, 13, 0.2), R, 0, { thick: 0.02, side: '#7f3818' }), c(puff(0, 0, 10.6, 10.4, 12, 0.5), O, 0.02, { thick: 0.016, side: R }), c([dot(-6.6, 7, 2.7), dot(6.6, 7, 2.7)], A, 0.036, { thick: 0.012, side: B }), c([dot(-6.6, 7, 1.5, 1.5, 12), dot(6.6, 7, 1.5, 1.5, 12)], '#d98a6c', 0.048, { thick: 0.002 }), c('M0 8.2C-4.6 8.2 -7.8 5.4 -7.6 1C-7.4 -3 -5 -6.6 0 -6.8C5 -6.6 7.4 -3 7.6 1C7.8 5.4 4.6 8.2 0 8.2Z', A, 0.04, { thick: 0.017, side: B })), chin, mouth, eyes, glue(k, c([dot(-2, -2.7, 2.6, 2.1), dot(2, -2.7, 2.6, 2.1)], W, 0.062, { thick: 0.005 }), c(['M-1.7 -.4C-1 .1 1 .1 1.7 -.4C1.6 -1.6 .6 -2.4 0 -2.6C-.6 -2.4 -1.6 -1.6 -1.7 -.4Z', dot(-2.6, -2.8, 0.22, 0.22, 6), dot(-3.5, -3.3, 0.22, 0.22, 6), dot(2.6, -2.8, 0.22, 0.22, 6), dot(3.5, -3.3, 0.22, 0.22, 6)], '#5b2c22', 0.067, { thick: 0.003 }))); const nod = k.group(lion); nod.position.set(-10.5 * s, 17.4 * s, 0.028);
        const x = 0.69, z = 0.44; k.pop(rock, x, z, { to: 0.45 }); k.pop(glue(k, grass(k, 0.33, 0.02, 14), grass(k, -0.3, -0.06, 12, ['#c69440', '#a99a45'], 0.4), grass(k, 0.39, 0.1, 9)), x, z, { from: 0.66 }); const o = { y: 0.089, turn: 0.1 }; k.pop(body, x, z, { ...o, from: 0.22, to: 0.72 }); k.pop(k.group(nod), x, z, { ...o, from: 0.28, to: 0.86 }); k.pop(k.group(tail), x, z, { ...o, from: 0.62 });
        k.act((t) => { const q = stay(t, 0.12, 0.36, 0.6, 0.84); mouth.scale.y = 0.02 + q * 1.05; mouth.position.y = (-4.4 - 2.2 * q) * s; chin.position.y = (-5.2 - 3.6 * q) * s; eyes.scale.y = 1 - 0.86 * q; lion.rotation.z = 0.1 * q; lion.position.y = 0.008 * q; tail.rotation.z = 0.3 * wave(t, 2.5) * hill(t); }, 2.6);
      },
      /* 10 two round huts, a camp fire and lanterns */
      (k) => {
        const c = cutter(k), hut = (R, H, T) => {
          const n = 10, straw = (r0, y0, r1, y1, col, m = 40) => k.sheet(m, 1, (a, v) => { const i = Math.round(a * m), w = (-i / m) * Math.PI * 2, r = v ? r1 : r0 * (i % 2 ? 1 : 0.965); return [Math.cos(w) * r, v ? y1 : y0 - (i % 2 ? 0.012 : 0), Math.sin(w) * r]; }, col, { folded: 1 }), rr = R * Math.cos(Math.PI / n);
          const tri = PW.range(n, (i) => { const w = Math.PI / 2 - (i / n) * Math.PI * 2; return k.at(c([-1, 1].map((q) => { const e = R * 100 * Math.tan(Math.PI / n) * 0.5; return `M${q * e - e * 0.8} 0H${q * e + e * 0.8}L${q * e} 2.4Z`; }), '#fbe6bd', 0, { thick: 0.002 }), Math.cos(w) * rr * 1.004, H * 0.36, Math.sin(w) * rr * 1.004, Math.PI / 2 - w); }).filter((_, i) => i);
          return glue(k, k.lathe([[R * 1.03, 0], [R * 0.97, H * 1.02]], n, ['#cf8650', '#c17843']), k.lathe([[R * 1.034, 0], [R * 1.026, H * 0.14]], n, '#8e4a2e'), ...tri, straw(R * 1.3, H * 0.92, R * 0.78, H + T * 0.44, '#d9b257'), straw(R * 1.06, H + T * 0.24, R * 0.42, H + T * 0.74, '#e6c46c'), straw(R * 0.66, H + T * 0.55, 0.004, H + T, '#efd483', 28), k.stick(0, H + T * 0.96, 0, 0, H + T * 1.12, 0, 0.005, '#8a5630'), k.lathe([[R * 0.9, H * 1.01], [R * 1.2, H * 0.95]], n, '#a8803c'),
            k.at(k.cut(u('M-4.4 0V8C-4.4 12.4 4.4 12.4 4.4 8V0Z'), '#5a2f20', { thick: 0.002, glow: '#ff9a34' }), 0, 0.002, rr * 1.03), k.at(k.cut(u('M-5.8 0V8.2C-5.8 14.2 5.8 14.2 5.8 8.2V0H4.4V8C4.4 12.4 -4.4 12.4 -4.4 8V0Z'), '#f3d8a4', { thick: 0.006 }), 0, 0.002, rr * 1.03));
        };
        k.pop(hut(0.14, 0.19, 0.22), -1.2, -0.08, { to: 0.45, turn: -0.32 }); k.pop(hut(0.12, 0.165, 0.19), -1.0, 0.26, { from: 0.14, to: 0.58, turn: 0.2 }); k.lamp(-1.26, 0.07, 0.12, { size: 0.36, light: 0, color: '#ffa648' }); k.lamp(-0.96, 0.09, 0.45, { size: 0.5, light: 0.35, color: '#ffa648' });
        const x = -0.78, z = 0.5, big = 'M0 23C-1 17 -8.4 13.6 -8.4 6.4C-8.4 2 -4.6 0 0 0C4.6 0 8.4 2 8.4 6.4C8.4 10.6 5.2 11.6 4.8 16C3 14.4 2.4 12.6 2.6 10.4C.2 13.4 1 19 0 23Z', tiny = 'M0 14C-.8 10 -5 8.6 -5 4C-5 1.2 -2.8 0 0 0C2.8 0 5 1.2 5 4C5 7 2.6 8 2.2 10.4C1.4 9.6 1.2 8.6 1.2 7.6C0 9.4 .6 11.6 0 14Z', log = (a, l = 0.11) => k.stick(Math.cos(a) * l, 0.012, Math.sin(a) * l, -Math.cos(a) * l * 0.5, 0.04, -Math.sin(a) * l * 0.5, 0.013, '#6d402a');
        const flame = (d, col, glow, list) => { const g = glue(k, ...list.map(([dx, dz, turn, q, mirror]) => { const m = c(d, col, 0, { glow, thick: 0.007 }); m.material = m.material[0]; m.scale.set(mirror ? -q : q, q, 1); m.position.set(dx, 0, dz); m.rotation.y = turn; return m; })); g.position.y = 0.02; return g; };
        const fire = [flame(big, '#e0522a', '#ff5016', [[-0.01, -0.025, 0.12, 0.84, 0], [0.028, 0, -0.6, 0.6, 1], [-0.03, 0, 0.6, 0.55, 0]]), flame(big, '#f59a30', '#ff9626', [[0.005, 0.022, -0.1, 0.6, 1], [-0.016, 0.028, 0.35, 0.42, 0]]), flame(tiny, '#ffe07a', '#ffda62', [[0, 0.044, 0.1, 0.65, 0]])];
        k.pop(glue(k, log(0.5), log(2.4), log(4), log(5.5), ...PW.range(8, (i) => { const a = (i / 8) * Math.PI * 2; return k.at(k.lathe([[0.028, 0], [0.022, 0.022], [0.001, 0.027]], 5, ['#8e7567', '#a08778']), Math.cos(a) * 0.125, 0, Math.sin(a) * 0.105, a); })), x, z, { from: 0.3, to: 0.62 }); k.pop(k.group(...fire), x, z, { from: 0.4, to: 0.74 }); k.lamp(x, 0.14, z + 0.07, { size: 0.9, light: 0.9, color: '#ff9a3c' });
        const pole = (h, r) => c([limb([[0, 0, 0.9], [0.6, h * 0.5, 0.8], [0, h * 0.86, 0.7], [-r * 0.45, h, 0.55], [-r, h * 0.95, 0.4]]), limb([[0.2, h * 0.7, 0.6], [r * 0.4, h * 0.82, 0.5], [r * 0.8, h * 0.8, 0.35]])].map(feet), '#7d4d35', -0.006, { thick: 0.012 });
        const hangs = [[1.285, 0.6, [[-0.105, 0.475, '#ffe0a0', 1], [0.085, 0.4, '#ffb58a', 0.9]], 0.5, 10.5]].map(([X, Z, l, h, r]) => { const all = l.map(([a, b, col, sc]) => { const g = k.group(lantern(k, col, sc), k.thread(0, 0, 0, 0, 0.03, 0)); g.position.set(a, b - 0.03, 0); return g; }); k.pop(k.group(pole(h * 100, r), ...all), X, Z, { from: 0.55, to: 0.95 }); return all; }).flat(); k.lamp(1.185, 0.39, 0.66, { size: 0.5, light: 0.45 }); k.lamp(1.365, 0.33, 0.66, { size: 0.42, light: 0 });
        const tree = [[-1.29, 0.76, -0.38, '#ffe0a0', 1.15, 0], [-0.76, 0.8, -0.4, '#ffc98a', 1.2, 0.4]].map(([X, Y, Z, col, sc, light], i) => { const g = k.group(lantern(k, col, sc), k.thread(0, 0, 0, 0, 0.1, 0)); k.hang(g, X, Y, Z, { nothread: true, from: 0.5 + i * 0.12, to: 0.85 + i * 0.12 }); k.lamp(X, Y - 0.06, Z + 0.06, { size: 0.5, light }); return g; });
        k.act((t) => { const q = hill(t); fire.forEach((g, i) => { g.scale.set(1 - 0.05 * wave(t, 4 + i) * q, 1 + (0.1 + i * 0.05) * wave(t, 5 - i) * q, 1); }); [...hangs, ...tree].forEach((g, i) => { g.rotation.z = 0.2 * wave(t, 2) * q * (i % 2 ? 1 : -1); }); }, 2.4);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

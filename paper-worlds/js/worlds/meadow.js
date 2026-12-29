/* The meadow: a farm in summer. The child's own picture flies over it as a kite. */
(function (PW) {
  'use strict';
  const { sin, cos, PI, min, max, hypot } = Math, lerp = PW.lerp, clamp = PW.clamp;
  const RED = '#d6452e', DRED = '#b43a25', WHITE = '#fbf6ea', CREAM = '#f5e3b9', SILVER = '#b6cedb', SILVER2 = '#a0bdcd', BLUE = '#3b79ae', WOOD = '#94633f', DWOOD = '#6b4532';
  const LEAF = '#58a556', LEAF2 = '#3f8b4e', LEAF3 = '#2f7547', YELLOW = '#f7bf33', ORANGE = '#ef8b36', INK = '#3b2f36', PINK = '#f2a99d', SKIN = '#f6cda9', GLASS = '#3d5866', SHINE = '#ffc24a';

  /* ------------------------------------------- outlines (y goes up) */
  const num = (v) => +v.toFixed(4);
  const path = (pts) => 'M' + pts.map(([x, y]) => num(x) + ' ' + num(y)).join('L') + 'Z';
  const rect = (x, y, w, h) => path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const oval = (x, y, a, b = a) => `M${num(x + a)} ${num(y)}A${num(a)} ${num(b)} 0 1 1 ${num(x - a)} ${num(y)}A${num(a)} ${num(b)} 0 1 1 ${num(x + a)} ${num(y)}Z`;
  /** a round outline with n soft bumps: wool, bushes, clouds */
  const wool = (x, y, a, b, n, q = 0.32, turn = 0) => { const p = (i, f) => { const w = turn + (i / n) * 2 * PI; return `${num(x + cos(w) * a * f)} ${num(y + sin(w) * b * f)}`; }; return 'M' + p(0, 1) + PW.range(n, (i) => `Q${p(i + 0.5, 1 + q)} ${p(i + 1, 1)}`).join('') + 'Z'; };
  /** points on a bent line from a to d, and a strip of paper along such points (w wide at the start, w2 at the end) */
  const bend = (a, b, c, d, n = 10) => PW.range(n + 1, (i) => { const t = i / n, u = 1 - t; return [0, 1].map((q) => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]); });
  const strip = (pts, w, w2 = w) => {
    const n = pts.length, one = [], two = [];
    pts.forEach(([x, y], i) => { const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = lerp(w, w2, i / (n - 1)) / 2 / hypot(dx, dy); one.push([x - dy * q, y + dx * q]); two.unshift([x + dy * q, y - dx * q]); });
    return path([...one, ...two]);
  };
  /** the same outline in another size: every point times s (or [sx, sy], a minus turns it over), then moved */
  const sized = (d, s, x = 0, y = 0) => {
    const [a, b] = Array.isArray(s) ? s : [s, s];
    return d.replace(/([A-Z])([^A-Z]*)/g, (_, c, r) => {
      const v = (r.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number);
      return c + v.map((n, i) => num(c === 'H' ? n * a + x : c === 'V' ? n * b + y : c !== 'A' ? (i % 2 ? n * b + y : n * a + x) : [n * Math.abs(a), n * Math.abs(b), n, n, a * b < 0 ? 1 - n : n, n * a + x, n * b + y][i % 7])).join(' ');
    });
  };

  /* ------------------------------------------- more tools */
  /** glues all papers together into one (the colour of every corner is remembered), so that a piece with many small parts is still drawn quickly */
  let mixed = null;
  const join = (k, ...parts) => {
    const T = k.T, all = k.group(...parts), by = new Map(), out = k.group(), v = new T.Vector3(); all.updateMatrixWorld(true);
    all.traverse((m) => {
      if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, { position: P, normal: N, uv: U } = g.attributes, M = m.matrixWorld, R = new T.Matrix3().getNormalMatrix(M), turned = M.determinant() < 0, many = Array.isArray(m.material);
      for (const q of many ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }]) {
        let mat = many ? m.material[q.materialIndex] : m.material; const c = mat.color, plain = mat.bumpMap && !mat.userData.glow; if (plain) { if (!mixed) { mixed = mat.clone(); mixed.vertexColors = true; mixed.color.set('#ffffff'); } mat = mixed; }
        if (!by.has(mat)) by.set(mat, { p: [], n: [], u: [], c: [] }); const b = by.get(mat);
        for (let i = q.start; i < min(q.start + q.count, P.count); i += 3) for (const j of turned ? [i, i + 2, i + 1] : [i, i + 1, i + 2]) { v.fromBufferAttribute(P, j).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, j).applyMatrix3(R).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U.getX(j), U.getY(j)); if (plain) b.c.push(c.r, c.g, c.b); }
      }
    });
    for (const [mat, b] of by) { const g = new T.BufferGeometry(); for (const [name, list, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) if (list.length) g.setAttribute(name, new T.Float32BufferAttribute(list, n)); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; out.add(m); }
    return out;
  };
  /** a cord through some points in space */
  const cord = (k, pts, r, color) => { const T = k.T, m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), pts.length * 3, r, 5), k.stick(0, 0, 0, 0, 1, 0, 0.01, color).material); m.castShadow = m.receiveShadow = true; return m; };
  /** a round body of pleated paper: f(v) gives [radius, height] from the bottom (v = 0) to the top, n folds stand out */
  const pleats = (k, f, n, color, deep = 0.82) => k.sheet(2 * n, 12, (u, v) => { const i = Math.round(u * 2 * n), a = (-i / n) * PI, [r, y] = f(v), q = r * (i % 2 ? deep : 1); return [cos(a) * q, y, sin(a) * q]; }, color, { folded: 1 });
  /** something that lies on the ground, drawn as seen from above; it grows out of the paper */
  const lying = (k, x, z, from, to, ...parts) => { const g = join(k, ...parts); g.rotation.x = -PI / 2; const q = k.slide(g, x, 0.002, z, { from, to: from + 0.01 }); k.move((t) => q.scale.setScalar(max(0.001, t)), from, to); return q; };
  const wave = (t, n) => sin(t * PI * 2 * n) * sin(t * PI);                 // n times to and fro, starts and ends quietly

  PW.worlds.meadow = {
    desk: '#2b6b5a', nightDesk: '#1f4a55', cover: '#c4472f',
    ground: '#86bf58', sky: '#bfe3ef', nightSky: '#2b4470',
    printGround(g, w, h, c) {
      const r = PW.random(5); g.lineCap = 'round';
      g.fillStyle = c('#93c964'); for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.34; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y - 0.14, w * 0.6, y + 0.16, w, y - 0.04); g.lineTo(w, y + 0.11); g.bezierCurveTo(w * 0.6, y + 0.33, w * 0.3, y + 0.03, 0, y + 0.17); g.fill(); }
      // a trodden path from the barn to the mill, one arm of it comes to the front
      const way = (wide, color) => { g.strokeStyle = c(color); g.lineWidth = wide; g.beginPath(); g.moveTo(0.57, 0.72); g.bezierCurveTo(0.8, 1.05, 1.3, 1.02, 1.62, 0.92); g.bezierCurveTo(2.0, 0.8, 2.3, 0.9, 2.49, 0.72); g.moveTo(1.3, 0.98); g.bezierCurveTo(1.75, 1.15, 1.35, 1.6, 1.62, 2.1); g.stroke(); }; way(0.17, '#a7d077'); way(0.12, '#c3da90');
      g.strokeStyle = c('#74ad4a'); g.lineWidth = 0.009; for (let i = 0; i < 90; i++) { const x = r.f() * w, y = r.f() * h; for (const a of [-0.02, 0, 0.02]) { g.beginPath(); g.moveTo(x + a * 0.3, y); g.lineTo(x + a, y - 0.035 + Math.abs(a) * 0.5); g.stroke(); } }
      g.fillStyle = c('#dfeeb5'); for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(r.f() * w, r.f() * h, 0.009, 0, 7); g.fill(); }
    },
    printSky(g, w, h, c) { g.fillStyle = c('#cfebf4'); for (const [x, y, a, b] of [[0.55, 0.62, 0.62, 0.16], [2.1, 0.4, 0.75, 0.15], [1.5, 0.95, 0.9, 0.17], [2.75, 0.85, 0.5, 0.13]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); } },
    pieces: [
      /* 1 hills with striped fields and a tiny village; a balloon hides behind them */
      (k) => {
        const far = (x) => 0.5 + 0.055 * sin(x * 2.4 + 0.7) + 0.022 * sin(x * 5.6 + 2), mid = (x) => 0.3 + 0.1 * cos((x + 0.32) * 4.4) + 0.03 * sin(x * 2.2), near = (x) => 0.13 + 0.05 * cos((x - 0.42) * 3.7) + 0.02 * sin(x * 2 + 1);
        const hill = (f) => path([[-1.36, 0], ...PW.range(49, (i) => { const x = -1.36 + (i / 48) * 2.72; return [x, f(x)]; }), [1.36, 0]]);
        const field = (f, b0, b1, t0, t1, n, odd) => PW.range(n).filter((i) => i % 2 === odd).map((i) => { const side = (s) => PW.range(9, (j) => { const u = j / 8, x = lerp(lerp(b0, b1, s), lerp(t0, t1, s), sin((u * PI) / 2)); return [x, u * (f(x) - 0.004)]; }); return path([...side(i / n), ...side((i + 1) / n).reverse()]); }).join('');
        const round = (f, list) => list.map(([x, r]) => oval(x, f(x) + r * 1.25, r, r * 1.2) + rect(x - 0.004, f(x) - 0.01, 0.008, 0.03)).join(''), tall = (f, list) => list.map(([x, h]) => sized('M-12 0C-20 30 -14 75 0 100C14 75 20 30 12 0Z', h / 100, x, f(x) - 0.004)).join('');
        const flat = { thick: 0.003 }, on = (part, z) => k.at(part, 0, 0, z);
        const hut = (x, w, h) => { const y = far(x) - 0.012; return [k.cut(rect(x - w / 2, y, w, h), WHITE, flat), on(k.cut(path([[x - w / 2 - 0.007, y + h], [x + w / 2 + 0.007, y + h], [x, y + h + w * 0.55]]), RED, flat), 0.001), on(k.cut(rect(x - w * 0.24, y + h * 0.35, 0.011, h * 0.36) + rect(x + w * 0.1, y + h * 0.35, 0.011, h * 0.36), GLASS, { thick: 0.003, glow: SHINE }), 0.003)]; }, top = far(-0.29) - 0.012;
        const village = k.group(...hut(-0.43, 0.062, 0.04), ...hut(-0.16, 0.058, 0.038), ...hut(-0.335, 0.075, 0.05), k.cut(rect(-0.3, top, 0.034, 0.1), WHITE, flat), on(k.cut(path([[-0.306, top + 0.098], [-0.26, top + 0.098], [-0.283, top + 0.175]]), RED, flat), 0.001), on(k.cut(oval(-0.283, top + 0.076, 0.008), GLASS, { thick: 0.003, glow: SHINE }), 0.003));
        k.pop(join(k, k.cut(hill(far), '#a3d0b4'), on(k.cut(round(far, [[-0.9, 0.022], [-0.86, 0.028], [-0.815, 0.02], [0.22, 0.024], [0.265, 0.03], [0.96, 0.026], [1.01, 0.02]]) + tall(far, [[-0.235, 0.07], [-0.215, 0.085], [-0.105, 0.075]]), '#7fb79a', flat), 0.004), on(village, 0.013)), 0, -0.9, { to: 0.6 });
        k.pop(join(k, k.cut(hill(mid), '#a9d173'), on(k.group(k.cut(field(mid, -0.72, -0.02, -0.52, -0.2, 11, 0), '#efcd62', flat), k.cut(field(mid, -0.72, -0.02, -0.52, -0.2, 11, 1), '#e2b84b', flat), k.cut(field(mid, 0.62, 1.3, 0.9, 1.2, 11, 0), '#c9e292', flat), k.cut(field(mid, -1.36, -0.84, -1.2, -0.92, 9, 0), '#c9e292', flat)), 0.0125), on(k.cut(round(mid, [[-0.64, 0.024], [-0.6, 0.03], [0.02, 0.026], [0.07, 0.032], [0.85, 0.028], [1.24, 0.03], [-1.27, 0.03]]) + tall(mid, [[0.13, 0.1], [0.16, 0.12], [0.93, 0.1], [0.97, 0.12], [1.01, 0.09]]), '#5da35e', flat), 0.013)), 0, -0.82, { from: 0.18, to: 0.8 });
        k.pop(join(k, k.cut(hill(near), '#8fc65e'), on(k.cut(field(near, 0.05, 0.86, 0.26, 0.62, 13, 0), '#7bb64f', flat), 0.0125)), 0, -0.74, { from: 0.4 });
        const cell = (a, b) => path([...PW.range(9, (i) => [sin((i / 8) * PI) * 0.075 * a, 0.075 - (i / 8) * 0.165 + (i / 8) * 0.012]), ...PW.range(9, (i) => [sin(((8 - i) / 8) * PI) * 0.075 * b, 0.075 - ((8 - i) / 8) * 0.165 + ((8 - i) / 8) * 0.012])]);
        const balloon = join(k, k.cut(cell(-1, -0.5) + cell(0, 0.5), RED, { thick: 0.006 }), k.cut(cell(-0.5, 0) + cell(0.5, 1), '#fff3cf', { thick: 0.006 }), k.cut(rect(-0.018, -0.125, 0.036, 0.026) + rect(-0.016, -0.1, 0.002, 0.03) + rect(0.014, -0.1, 0.002, 0.03), DWOOD, { thick: 0.006 }));
        const fly = k.slide(balloon, 0.58, 0.2, -0.95, { from: 0.4, to: 0.5 }); k.act((t) => { const q = sin(t * PI); fly.position.set(0.58 + 0.08 * q, 0.2 + 1.05 * q * q, -0.95); fly.rotation.z = -0.12 * sin(t * PI * 2); }, 2.6);
      },
      /* 2 the sun (in the evening the moon) and two clouds */
      (k) => {
        const sun = k.sunmoon(-0.62, 1.34, -0.78), cloud = (d, x, y, z, from) => k.hang(k.group(k.cut(d, '#ffffff'), k.at(k.cut(sized(d, 0.62, 0.035, 0.0), '#e4f2f7', { thick: 0.006 }), 0, 0, 0.03)), x, y, z, { from, to: from + 0.55, top: 0.16 });
        const a = cloud('M-.27 0C-.36 .005 -.36 .11 -.27 .12C-.265 .2 -.16 .22 -.115 .16C-.07 .25 .09 .25 .125 .15C.19 .18 .26 .14 .25 .075C.3 .05 .28 0 .235 0Z', 0.86, 1.37, -0.88, 0.3), b = cloud('M-.17 0C-.23 .005 -.23 .07 -.17 .08C-.16 .15 -.06 .165 -.03 .11C.02 .17 .12 .15 .125 .08C.18 .08 .19 0 .14 0Z', -1.13, 1.15, -0.88, 0.45);
        k.act((t) => { sun.children[0].children[1].rotation.z = t < 1 ? (PW.ease.inOut(t) * PI) / 3 : 0; a.position.x = 0.86 + 0.07 * sin(t * PI); b.position.x = -1.14 + 0.05 * sin(t * PI); }, 2.4);
      },
      /* 3 the barn with its silo; a piglet lives behind the doors */
      (k) => {
        const W = 0.26, D = 0.4, F = D / 2, gable = `M${-W} 0H${W}V.24L.185 .4L0 .49L-.185 .4L${-W} .24Z`, thin = { thick: 0.004 }, on = (part, z) => k.at(part, 0, 0, F + z), glass = { thick: 0.003, glow: SHINE };
        const roof = strip([[-0.31, 0.19], [-0.203, 0.412], [0, 0.512], [0.203, 0.412], [0.31, 0.19]], 0.024), frame = (x, y, w, h, b) => rect(x, y, w, b) + rect(x, y + h - b, w, b) + rect(x, y, b, h) + rect(x + w - b, y, b, h);
        const side = (z) => k.at(k.group(k.cut(rect(-0.035, 0.09, 0.07, 0.08), GLASS, glass), k.at(k.cut(frame(-0.042, 0.083, 0.084, 0.094, 0.011) + rect(-0.004, 0.09, 0.008, 0.08), WHITE, thin), 0, 0, 0.002)), W, 0, z, PI / 2);
        const barn = join(k, k.at(k.cut(gable, RED, { thick: D, side: DRED }), 0, 0, -F), k.at(k.cut(roof, WHITE, { thick: D + 0.08, side: '#7d5049' }), 0, 0, -F - 0.04),
          on(k.cut(PW.range(12, (i) => { const x = -0.23 + i * 0.042; return rect(x, 0, 0.003, 0.475 - Math.abs(x) * 0.62); }).join(''), DRED, { thick: 0.002 }), 0.0005),
          on(k.cut(rect(-W, 0, 0.02, 0.24) + rect(W - 0.02, 0, 0.02, 0.24) + rect(-W, 0.236, 2 * W, 0.014) + frame(-0.132, 0, 0.264, 0.216, 0.016), WHITE, { thick: 0.007 }), 0.001),
          on(k.cut(rect(-0.118, 0, 0.236, 0.204), '#54302a', { thick: 0.002, glow: '#ff9f38' }), 0.001),
          on(k.cut('M-.05 .29H.05V.365C.05 .405 -.05 .405 -.05 .365Z', GLASS, glass), 0.002), on(k.cut('M-.06 .28H.06V.367C.06 .42 -.06 .42 -.06 .367Z', WHITE, { thick: 0.006, holes: 'M-.046 .294H.046V.363C.046 .398 -.046 .398 -.046 .363Z' }), 0.002), on(k.cut(rect(-0.004, 0.285, 0.008, 0.11) + rect(-0.05, 0.337, 0.1, 0.008), WHITE, thin), 0.003), side(0.09), side(-0.08));
        const leaf = (s) => { const w = 0.117, h = 0.2, g = join(k, k.cut(rect(0, 0, w, h), RED, { thick: 0.005 }), k.at(k.cut(frame(0, 0, w, h, 0.016) + strip([[0.01, 0.01], [w - 0.01, h - 0.01]], 0.015) + strip([[0.01, h - 0.01], [w - 0.01, 0.01]], 0.015), WHITE, thin), 0, 0, 0.005)); g.scale.x = s; g.position.set(-s * 0.118, 0.001, F + 0.017); return g; }, left = leaf(1), right = leaf(-1);
        const pig = join(k, k.cut('M-.042 .02C-.058 .055 -.045 .09 0 .09C.045 .09 .058 .055 .042 .02L.038 0H.016V.016H-.016V0H-.038Z', '#ee9c92', { thick: 0.004 }), k.at(k.cut('M-.046 .125C-.06 .15 -.058 .17 -.046 .168C-.034 .165 -.02 .155 -.012 .143ZM.046 .125C.06 .15 .058 .17 .046 .168C.034 .165 .02 .155 .012 .143Z', '#e5877d', { thick: 0.003 }), 0, 0, 0.004), k.at(k.cut(oval(0, 0.108, 0.052, 0.045), PINK, { thick: 0.004 }), 0, 0, 0.0045), k.at(k.cut(oval(0, 0.102, 0.02, 0.0145) + oval(-0.036, 0.095, 0.009, 0.006) + oval(0.036, 0.095, 0.009, 0.006), '#e5877d', { thick: 0.002 }), 0, 0, 0.0085), k.at(k.cut(oval(-0.0075, 0.102, 0.0033, 0.005) + oval(0.0075, 0.102, 0.0033, 0.005) + oval(-0.023, 0.121, 0.0055, 0.0065) + oval(0.023, 0.121, 0.0055, 0.0065) + strip(bend([-0.015, 0.082], [-0.007, 0.073], [0.007, 0.073], [0.015, 0.082]), 0.004), INK, { thick: 0.001 }), 0, 0, 0.0106)); pig.position.z = F + 0.004;
        const cock = join(k, k.stick(0, 0, 0, 0, 0.075, 0, 0.004, INK), k.stick(-0.035, 0.03, 0, 0.035, 0.03, 0, 0.003, INK), k.at(k.cut('M-.055 .062L-.04 .06C-.035 .04 -.015 .025 .01 .03C.03 .034 .036 .05 .04 .075L.06 .05C.068 .07 .06 .1 .038 .098C.02 .096 .02 .066 -.004 .064C-.02 .064 -.018 .09 -.028 .098L-.032 .106L-.038 .098L-.045 .1L-.045 .09C-.052 .086 -.05 .074 -.043 .07Z', '#e9b43c', { foil: 1, thick: 0.006 }), 0, 0.032, -0.003)); cock.position.y = 0.772;
        const house = k.group(barn, left, right, pig); k.pop(house, -0.86, -0.44, { turn: -0.3, to: 0.62 });
        const hoop = (y) => k.lathe([[0.114, y], [0.121, y], [0.121, y + 0.014], [0.114, y + 0.014]], 12, '#8bb0c3');
        const silo = join(k, k.lathe([[0.115, 0], [0.115, 0.64]], 12, [SILVER, SILVER2]), hoop(0.12), hoop(0.3), hoop(0.48), hoop(0.632), k.lathe([[0.118, 0.645], [0.102, 0.71], [0.062, 0.76], [0.001, 0.78]], 12, '#d3e2ea', { foil: 1 }), k.at(k.cut('M-.026 .53H.026V.58C.026 .615 -.026 .615 -.026 .58Z', '#6b5a3a', { thick: 0.004, glow: SHINE }), 0, 0, 0.112), k.at(k.cut('M-.035 .52H.035V.58C.035 .628 -.035 .628 -.035 .58Z', WHITE, { thick: 0.008, holes: 'M-.024 .531H.024V.58C.024 .612 -.024 .612 -.024 .58Z' }), 0, 0, 0.111));
        k.pop(k.group(silo, cock), -1.22, -0.64, { from: 0.32, to: 0.85 }); k.lamp(-1.18, 0.57, -0.48, { size: 0.42, light: 0 }); k.lamp(-0.82, 0.3, -0.12, { size: 0.6, light: 0.55 });
        k.move((t) => { cock.rotation.y = (1 - t) * 5; cock.scale.setScalar(max(0.001, t)); }, 0.7, 1);
        k.act((t) => { const open = PW.ease.inOut(clamp(min(t * 4, (1 - t) * 4), 0, 1)), out = PW.ease.inOut(clamp(min((t - 0.18) * 5, (0.82 - t) * 5), 0, 1)); left.rotation.y = -1.9 * open; right.rotation.y = 1.9 * open; pig.position.z = F + 0.004 + 0.11 * out; pig.rotation.z = 0.14 * sin(t * PI * 6) * out; cock.rotation.y = wave(t, 1) * 0.9; }, 2.6);
      },
      /* 4 three pleated trees, one is full of apples */
      (k) => {
        const ball = (r, h) => (v) => [r * sin(PI * v) + 0.002, (h * (1 - cos(PI * v))) / 2], drop = (r, h) => (v) => [r * sin(PI * Math.pow(v, 0.72)) + 0.002, h * v];
        const tree = (f, y, n, color, ...more) => join(k, k.lathe([[0.034, 0], [0.022, 0.03], [0.018, y + 0.06]], 6, [WOOD, DWOOD]), k.at(k.group(pleats(k, f, n, color), ...more), 0, y, 0));
        const apple = (x, y, z, s = 1) => k.at(k.lathe([[0.001, -0.024], [0.018, -0.022], [0.029, -0.006], [0.029, 0.009], [0.018, 0.024], [0.001, 0.019]].map(([a, b]) => [a * s, b * s]), 9, ['#e2442f', '#d33a28']), x, y, z);
        const crown = ball(0.2, 0.36), at = (i, v) => { const a = (i / 13) * 2 * PI, [r, y] = crown(v); return [cos(a) * r * 1.02, y, sin(a) * r * 1.02]; };
        const c = tree(crown, 0.16, 13, '#6bb65a', ...[[1, 0.5], [2, 0.31], [2, 0.7], [3, 0.52], [4, 0.72], [4, 0.33], [5, 0.52], [6, 0.7], [6, 0.32], [7, 0.52], [9, 0.6], [11, 0.4], [12, 0.65]].map(([i, v]) => apple(...at(i, v))));
        k.pop(tree(ball(0.19, 0.39), 0.15, 13, '#4fa45c'), -0.3, -0.52, { to: 0.6 }); k.pop(tree(drop(0.13, 0.43), 0.12, 11, '#93cb5f'), 0.03, -0.62, { from: 0.18, to: 0.72 });
        const red = k.group(apple(0, 0, 0, 1.1)), tc = k.group(c, red), [x0, y1, z0] = at(3, 0.25), y0 = y1 + 0.16; k.pop(tc, 0.36, -0.42, { from: 0.34, to: 0.88 }); red.position.set(x0, y0, z0); k.move((t) => red.scale.setScalar(max(0.001, t)), 0.86, 1);
        // an apple falls into the grass, and a new one grows
        k.act((t) => {
          const fall = clamp(t / 0.28, 0, 1), hop = clamp((t - 0.28) / 0.24, 0, 1), back = t > 0.74;
          red.position.set(back ? x0 : x0 + 0.05 * hop, back ? y0 : lerp(y0, 0.024, fall * fall) + sin(hop * PI) * 0.07, back ? z0 : z0 + 0.03 * hop);
          red.scale.setScalar(max(0.001, back ? PW.ease.inOut((t - 0.74) / 0.26) : 1 - PW.ease.inOut(clamp((t - 0.62) / 0.12, 0, 1)))); c.rotation.z = 0.04 * wave(clamp(t * 1.6, 0, 1), 2);
        }, 2.4);
      },
      /* 5 the kite with the child's own picture, and a girl who holds it */
      (k) => {
        const KX = 0.12, KY = 1.18, KZ = 0.0, tip = -0.375, kite = k.group(), tail = k.group(), diamond = (r) => `M${-r} 0L0 ${-r}L${r} 0L0 ${r}Z`;
        const tailAt = (v) => [0.52 * v, -0.03 * v - 0.062 * sin(v * 9.6) * min(1, v * 4), 0.03 * sin(v * 6)], bow = (v, c) => { const [x, y, z] = tailAt(v), [x1, y1] = tailAt(v + 0.01), q = 0.058 - 0.012 * v; return k.at(k.group(k.cut(`M0 -.008L${-q} ${num(-q * 0.64)}C${num(-q * 0.8)} ${num(-q * 0.2)} ${num(-q * 0.8)} ${num(q * 0.2)} ${-q} ${num(q * 0.64)}L0 .008L${q} ${num(q * 0.64)}C${num(q * 0.8)} ${num(q * 0.2)} ${num(q * 0.8)} ${num(-q * 0.2)} ${q} ${num(-q * 0.64)}Z`, c, { thick: 0.006 }), k.at(k.cut(oval(0, 0, 0.012), YELLOW, { thick: 0.004 }), 0, 0, 0.006)), x, y, z + 0.002, 0.15, 0, Math.atan2(y1 - y, x1 - x) + PI / 2); };
        tail.add(join(k, k.sheet(1, 26, (u, v) => { const [x, y, z] = tailAt(v), [x1, y1] = tailAt(v + 0.01), l = hypot(x1 - x, y1 - y); return [x + ((u - 0.5) * 0.02 * (y1 - y)) / l, y - ((u - 0.5) * 0.02 * (x1 - x)) / l, z]; }, ORANGE), ...[[0.17, BLUE], [0.37, WHITE], [0.57, RED], [0.77, BLUE], [0.98, WHITE]].map(([v, c]) => bow(v, c)))); tail.position.set(0, tip, 0);
        kite.add(join(k, k.at(k.cut(diamond(0.385), YELLOW, { thick: 0.008 }), 0, 0, -0.022), k.at(k.cut(PW.range(4, (i) => { const w = (i * PI) / 2, p = (r, s) => [cos(w) * r - sin(w) * s, sin(w) * r + cos(w) * s]; return path([p(0.355, 0), p(0.275, 0.078), p(0.275, -0.078)]); }).join(''), ORANGE, { thick: 0.004 }), 0, 0, -0.0135), k.at(k.cut('M-.235 -.245H.235C.241 -.245 .245 -.241 .245 -.235V.235C.245 .241 .241 .245 .235 .245H-.235C-.241 .245 -.245 .241 -.245 .235V-.235C-.245 -.241 -.241 -.245 -.235 -.245Z', RED, { thick: 0.01 }), 0, 0, -0.013)), k.at(k.drawing(0.42, 0.42), 0, -0.21, 0.004), tail);
        const fly = k.group(kite); kite.rotation.z = 0.12; k.hang(fly, KX, KY, KZ, { top: 0.38, from: 0.3, to: 0.86 });
        // the girl
        const S = 0.0116, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z), both = (d) => d + sized(d, [-1, 1]);
        const body = join(k, q(rect(-3.5, 2, 2.2, 6) + rect(1.3, 2, 2.2, 6), SKIN, -0.008, { thick: 0.016 }), q(both('M-5.6 0H-1V4.6H-3.8V3.1C-5 2.9 -5.8 1.5 -5.6 0Z'), RED, -0.014, { thick: 0.028 }),
          q('M-7 6C-5.8 11.5 -4.2 16 -3.5 20.6H3.5C4.2 16 5.8 11.5 7 6C3 5 -3 5 -7 6Z', BLUE, -0.022, { thick: 0.044, side: '#2f648f' }), q('M-2.4 13.4H2.4V17.6H-2.4Z' + rect(-3, 17, 1.2, 3.6) + rect(1.8, 17, 1.2, 3.6), '#5f9bcb', 0.022, { thick: 0.005 }), q(oval(-1.7, 17, 0.45) + oval(1.7, 17, 0.45), YELLOW, 0.028, { thick: 0.003 }),
          q(strip(bend([-3.2, 19.3], [-5.5, 17.5], [-7.4, 15], [-8.4, 12.2]), 3, 2.3), WHITE, -0.012, { thick: 0.02 }), q(oval(-8.7, 11.3, 1.3), SKIN, -0.01, { thick: 0.016 }));
        const arm = join(k, q(strip(bend([0, 0], [2.4, 1.4], [4.4, 4], [5.6, 7.4]), 3, 2.3), WHITE, 0, { thick: 0.02 }), q(oval(5.9, 8.6, 1.35), SKIN, 0.001, { thick: 0.018 })); arm.position.set(3.1 * S, 19.2 * S, 0);
        const head = join(k, q('M-6.4 -2C-8.4 -5 -7.5 -8.5 -5.6 -8.2C-4.2 -8 -4.4 -5.6 -4.6 -4H4.6C4.4 -5.6 4.2 -8 5.6 -8.2C7.5 -8.5 8.4 -5 6.4 -2C7 5.5 -7 5.5 -6.4 -2Z', '#a5582c', -0.022, { thick: 0.02 }), q(oval(0, 0, 5.5, 5.2), SKIN, -0.004, { thick: 0.024 }), q('M-5.6 .4C-5 6.6 5 6.6 5.6 .4C4 2.6 1.6 3.4 -.6 3.2C-2.6 3 -4.4 2 -5.6 .4Z', '#a5582c', 0.02, { thick: 0.006 }),
          q(oval(-2, -0.5, 0.62, 0.72) + oval(2, -0.5, 0.62, 0.72) + strip(bend([-1.5, -2.5], [-0.8, -3.4], [0.8, -3.4], [1.5, -2.5]), 0.42), INK, 0.0205, { thick: 0.0025 }), q(oval(-3.3, -2, 0.95, 0.75) + oval(3.3, -2, 0.95, 0.75), '#ef9a86', 0.0203, { thick: 0.002 }),
          q('M-10 3.4C-6 5.4 6 5.4 10 3.4C10.4 4.4 6 6.6 5.2 6.4C4.8 11.6 -4.8 11.6 -5.2 6.4C-6 6.6 -10.4 4.4 -10 3.4Z', '#f3cf76', -0.012, { thick: 0.046, side: '#e2b95c' }), q('M-5.25 6.1C-2 7.3 2 7.3 5.25 6.1C5.2 7.6 5.1 8 5 8.4C2 9.4 -2 9.4 -5 8.4C-5.1 8 -5.2 7.6 -5.25 6.1Z', RED, 0.034, { thick: 0.003 })); head.position.set(0, 25.5 * S, 0); head.rotation.z = -0.1;
        const girl = k.group(body, arm, head), GX = -0.26, GZ = 0.32; k.pop(girl, GX, GZ, { to: 0.5 });
        // the string from her hand to the lower tip of the kite
        const T = k.T, line = k.stick(0, 0, 0, 0, 1, 0, 0.0028, '#fffaf0'), up = new T.Vector3(0, 1, 0), hold = k.slide(line, 0, 0, 0, { from: 0.8, to: 0.81 }); let grown = 1; hold.rotation.set(0, 0, 0);
        const tie = () => { const a = new T.Vector3(5.9 * S, 8.8 * S, 0.012).applyAxisAngle(new T.Vector3(0, 0, 1), arm.rotation.z).add(new T.Vector3(GX + 3.1 * S, 19.2 * S + 0.008, GZ)), w = kite.rotation.z, b = new T.Vector3(KX + fly.position.x - sin(w) * tip, KY + fly.position.y + cos(w) * tip, KZ - 0.015), d = b.clone().sub(a), l = d.length() * grown; line.scale.y = max(0.001, l); line.quaternion.setFromUnitVectors(up, d.normalize()); line.position.copy(a).addScaledVector(d, l / 2); };
        k.move((t) => { grown = t; tie(); }, 0.82, 1);
        k.act((t) => { const w = wave(t, 1.5); fly.position.set(0.05 * w, 0.045 * sin(t * PI), 0); kite.rotation.z = 0.12 - 0.13 * w; tail.rotation.z = 0.3 * wave(t, 2.5); arm.rotation.z = -0.12 * w; head.rotation.z = -0.1 - 0.12 * sin(t * PI); tie(); }, 2.6);
      },
      /* 6 the windmill */
      (k) => {
        const n = 8, top = 0.72, glass = { thick: 0.004, glow: SHINE }, face = (y) => lerp(0.17, 0.1, y / top) * cos(PI / n);
        const arch = (w, y, h) => `M${-w} ${y}H${w}V${y + h - w}C${w} ${num(y + h + w * 0.3)} ${-w} ${num(y + h + w * 0.3)} ${-w} ${y + h - w}Z`, tilt = -Math.atan2(0.07, top), wall = (part, y) => k.at(part, 0, 0, face(y) + 0.001, 0, 0);
        const tower = join(k, k.lathe([[0.182, 0], [0.176, 0.06]], n, ['#9aa9ad', '#8a9a9f']), k.lathe([[0.17, 0.06], [0.1, top]], n, ['#fdf8ec', '#efe5cf']), k.at(k.lathe([[0.12, 0], [0.22, 0.012], [0.22, 0.028], [0.12, 0.028]], n, WOOD), 0, 0.3, 0), ...PW.range(n, (i) => { const w = (i / n) * 2 * PI, x = cos(w) * 0.21, z = sin(w) * 0.21, w2 = ((i + 1) / n) * 2 * PI; return [k.stick(x, 0.32, z, x, 0.385, z, 0.004, DWOOD), k.stick(x, 0.385, z, cos(w2) * 0.21, 0.385, sin(w2) * 0.21, 0.004, DWOOD)]; }).flat(),
          k.lathe([[0.125, top], [0.122, top + 0.03], [0.1, top + 0.09], [0.055, top + 0.135], [0.001, top + 0.15]], n, ['#3f7fae', '#346d99']),
          wall(k.cut(arch(0.045, 0, 0.17), '#3f7fae', { thick: 0.014 }), 0), wall(k.at(k.cut(arch(0.03, 0.115, 0.045), GLASS, glass), 0, -0.02, 0.0145), 0), k.at(k.cut(arch(0.026, 0, 0.075), GLASS, glass), 0, 0.42, face(0.42) + 0.002, 0, tilt), k.at(k.cut(arch(0.036, -0.01, 0.097), WOOD, { thick: 0.003 }), 0, 0.42, face(0.42) - 0.001, 0, tilt));
        const blade = (i) => k.at(k.group(k.cut(rect(-0.006, 0, 0.012, 0.39), DWOOD, { thick: 0.01 }), k.at(k.cut(rect(0.006, 0.09, 0.078, 0.285), '#fbe3a6', { thick: 0.004 }), 0, 0, 0.001), k.at(k.cut(PW.range(7, (j) => rect(0, 0.09 + j * 0.0465, 0.088, 0.006)).join('') + rect(0.04, 0.09, 0.006, 0.285) + rect(0.08, 0.09, 0.008, 0.285), WOOD, { thick: 0.004 }), 0, 0, 0.0055)), 0, 0, 0, 0, 0, (i * PI) / 2);
        const wheel = join(k, ...PW.range(4, blade), k.at(k.cut(oval(0, 0, 0.032), RED, { thick: 0.02 }), 0, 0, -0.002)), sails = k.group(wheel), rest = 0.5; sails.position.set(0, top + 0.035, 0.155); sails.rotation.z = rest;
        const mill = k.group(tower, k.stick(0, top + 0.035, 0, 0, top + 0.035, 0.15, 0.012, DWOOD)); k.pop(mill, 1.0, -0.46, { to: 0.65 }); k.pop(sails, 1.0, -0.46, { y: 0, from: 0.4, to: 0.95 });
        k.lamp(1.0, 0.45, -0.24, { size: 0.55, light: 0.55 }); k.act((t) => { sails.rotation.z = rest - PW.ease.inOut(t) * 2 * PI; }, 2.6);
      },
      /* 7 sheep at the fence */
      (k) => {
        const post = (x) => path([[x - 0.013, 0], [x + 0.013, 0], [x + 0.013, 0.16], [x, 0.18], [x - 0.013, 0.16]]), fence = (n, s) => join(k, k.cut(PW.range(n, (i) => post(i * s)).join(''), '#c4935a', { thick: 0.014, side: '#e0bb87' }), k.at(k.cut(rect(-0.03, 0.05, (n - 1) * s + 0.06, 0.022) + rect(-0.03, 0.112, (n - 1) * s + 0.06, 0.022), '#a97a47', { thick: 0.01, side: '#c99e69' }), 0, 0, -0.01));
        k.pop(fence(8, 0.105), -1.34, 0.17, { turn: -0.05, to: 0.45 });
        const S = 0.0105, sheep = (flip, dark = '#54434a') => {
          const q = (d, c, z, o = {}) => k.at(k.cut(sized(d, [S * flip, S]), c, o), 0, 0, z), leg = (x) => `M${x} 0H${x + 2.2}L${x + 2} 7H${x + 0.2}Z`;
          const body = join(k, q(leg(-6.5) + leg(4.2), '#3f3239', -0.036, { thick: 0.014 }), q(leg(-4.4) + leg(6.4), dark, 0.024, { thick: 0.014 }), q(wool(0, 12, 10.6, 7, 11, 0.36, 0.2), '#fffaf0', -0.045, { thick: 0.09, side: '#e8dcc4' }), q(wool(10.8, 13.4, 1.9, 1.7, 5, 0.4), '#fffaf0', -0.012, { thick: 0.03, side: '#e8dcc4' }),
            q([[2, 14.5], [6.5, 11], [-1.5, 9.4], [4.5, 7.4], [6, 15.5]].map(([x, y]) => strip(PW.range(8, (i) => [x + cos(i * 0.62) * (1.7 - i * 0.12), y + sin(i * 0.62) * (1.7 - i * 0.12)]), 0.42)).join(''), '#dccfb4', 0.0452, { thick: 0.0025 }));
          const head = join(k, q('M-3.4 3.4C-6.6 5 -8.8 3.4 -8.6 1.8C-7 .6 -4.6 .8 -3.2 1.6ZM3.4 3.4C6.6 5 8.8 3.4 8.6 1.8C7 .6 4.6 .8 3.2 1.6Z', dark, -0.002, { thick: 0.008 }), q('M-3.7 2.6C-4 -1.4 -3 -5.4 0 -5.5C3 -5.4 4 -1.4 3.7 2.6C2.6 5 -2.6 5 -3.7 2.6Z', dark, 0, { thick: 0.024 }), q(wool(0, 3.9, 3, 1.7, 7, 0.45), '#fffaf0', -0.002, { thick: 0.034, side: '#e8dcc4' }), q(oval(-1.7, 0.7, 1.05, 1.15) + oval(1.7, 0.7, 1.05, 1.15), '#ffffff', 0.0242, { thick: 0.002 }), q(oval(-1.5, 0.6, 0.5, 0.58) + oval(1.5, 0.6, 0.5, 0.58), '#2a2126', 0.0264, { thick: 0.0015 }), q(oval(0, -2.5, 1.15, 0.75) + strip(bend([-1.5, -3.7], [-0.8, -4.7], [0.8, -4.7], [1.5, -3.7]), 0.5), PINK, 0.0242, { thick: 0.002 }));
          head.position.set(-9 * S * flip, 16.4 * S, 0.05); return { g: k.group(body, head), head };
        };
        const a = sheep(1), b = sheep(-1), c = sheep(1, '#6b5560'); c.g.scale.setScalar(0.72);
        const ga = k.group(a.g); k.pop(b.g, -1.1, 0.03, { from: 0.25, to: 0.7, turn: 0.1 }); k.pop(ga, -0.72, 0.42, { from: 0.4, to: 0.85, turn: -0.08 }); k.pop(c.g, -0.47, 0.56, { from: 0.55, turn: 0.12 });
        k.act((t) => { const u = clamp((t - 0.15) / 0.55, 0, 1), j = sin(u * PI); ga.position.y = 0.17 * j; ga.rotation.z = 0.16 * sin(u * 2 * PI); a.head.rotation.z = 0.2 * j; b.head.rotation.z = 0.14 * wave(t, 2); c.head.rotation.z = -0.16 * wave(t, 2); }, 2);
      },
      /* 8 the pond with reeds and a duck family */
      (k) => {
        const PX = 0.84, PZ = 0.54, shore = 'M-.47 .02C-.47 .13 -.27 .17 -.1 .15C.05 .19 .32 .2 .42 .08C.48 -.04 .36 -.16 .18 -.16C.02 -.2 -.14 -.15 -.27 -.15C-.42 -.14 -.48 -.06 -.47 .02Z', ring = (x, y, r) => strip(PW.range(17, (i) => [x + cos((i / 16) * 2 * PI) * r, y + sin((i / 16) * 2 * PI) * r * 0.55]), 0.007);
        lying(k, PX, PZ, 0, 0.45, k.cut(shore, '#d8c78c', { thick: 0.005 }), k.at(k.cut(sized(shore, 0.92, 0.002, 0.002), '#55aecb', { thick: 0.004 }), 0, 0, 0.0035), k.at(k.cut(ring(-0.21, -0.02, 0.13) + ring(0.12, 0.03, 0.11) + ring(-0.21, -0.02, 0.085), '#8fd0df', { thick: 0.002 }), 0, 0, 0.0075), k.at(k.cut(oval(0.32, -0.01, 0.055, 0.04) + oval(0.27, -0.09, 0.045, 0.032) + oval(0.33, 0.07, 0.032, 0.024), LEAF2, { thick: 0.003 }), 0, 0, 0.0085));
        const petal = (a, s) => sized('M0 0C-14 14 -12 34 0 46C12 34 14 14 0 0Z', s).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${num(x * cos(a) - y * sin(a))} ${num(x * sin(a) + y * cos(a))}`), lily = join(k, k.cut([1.25, 0.65, -0.65, -1.25].map((a) => petal(a, 0.0011)).join(''), '#f08fa6', { thick: 0.004 }), k.at(k.cut([0, 0.42, -0.42].map((a) => petal(a, 0.00095)).join(''), '#fbc3ce', { thick: 0.004 }), 0, 0, 0.008, 0, 0.2), k.at(k.cut([0.9, -0.9].map((a) => petal(a, 0.0007)).join(''), '#f08fa6', { thick: 0.003 }), 0, 0, 0.02, 0, 0.5)); k.pop(lily, PX + 0.27, PZ + 0.09, { y: 0.006, from: 0.75 });
        const blade = (x, dx, h) => strip(bend([x, 0], [x, h * 0.5], [x + dx * 0.4, h * 0.85], [x + dx, h], 7), 0.014, 0.002), reed = (x, h) => rect(x - 0.003, 0, 0.006, h), top = (x, h) => sized('M-10 0C-14 12 -14 48 0 52C14 48 14 12 10 0Z', 0.0011, x, h - 0.02) + rect(x - 0.0015, h, 0.003, 0.06);
        const reeds = (s) => join(k, k.cut([[-0.09, -0.05, 0.2], [-0.05, 0.03, 0.26], [0, -0.03, 0.3], [0.04, 0.06, 0.24], [0.08, 0.05, 0.17]].map(([x, d, h]) => blade(x * s, d * s, h)).join('') + reed(-0.03 * s, 0.22) + reed(0.025 * s, 0.28) + reed(0.065 * s, 0.18), LEAF2, { thick: 0.006 }), k.at(k.cut(top(-0.03 * s, 0.22) + top(0.025 * s, 0.28) + top(0.065 * s, 0.18), '#7a4a2f', { thick: 0.012 }), 0, 0, -0.003));
        k.pop(reeds(1), PX + 0.36, PZ - 0.1, { from: 0.2, to: 0.65 }); k.pop(reeds(-1), PX + 0.24, PZ - 0.19, { from: 0.3, to: 0.72 });
        const S = 0.0017, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z);
        const duck = join(k, q('M-30 0C-46 4 -49 20 -39 31C-34 37 -33 41 -36 46C-50 48 -52 73 -33 74C-15 74 -13 58 -18 47C-21 38 -15 32 -3 31C14 30 30 32 52 46C52 28 45 8 28 0Z', '#fffdf6', -0.03, { thick: 0.06, side: '#e3e6e2' }), q('M-46 65C-55 64 -64 60 -67 56C-61 52 -52 52 -45 55Z', ORANGE, -0.012, { thick: 0.024 }), q(oval(-37, 63, 2.6), INK, 0.0303, { thick: 0.002 }), q('M-14 21C-8 31 12 29 38 34C32 16 18 7 2 8C-9 9 -17 13 -14 21Z', '#dfe6e6', 0.032, { thick: 0.008 }));
        const chick = () => join(k, q('M-20 0C-33 2 -36 15 -27 22C-40 28 -38 53 -18 53C-1 53 3 36 -6 26C6 22 18 25 32 33C33 15 27 3 16 0Z', '#fbd04b', -0.02, { thick: 0.04, side: '#eab52f' }), q('M-32 43C-40 42 -46 39 -48 36C-43 33 -37 33 -32 35Z', ORANGE, -0.008, { thick: 0.016 }), q(oval(-24, 43, 2.6), INK, 0.0203, { thick: 0.002 }), q('M-6 14C-2 21 10 20 22 22C18 10 8 5 0 6C-6 7 -8 10 -6 14Z', '#f2b936', 0.021, { thick: 0.006 }));
        const swim = [[-0.24, 0.02, 1], [-0.07, 0.06, 0.85], [0.035, 0.0, 0.85], [0.135, 0.055, 0.85]].map(([x, z, s], i) => { const d = k.group(i ? chick() : duck); d.scale.setScalar(s); k.pop(d, PX + x, PZ + z, { y: 0.004, from: 0.35 + i * 0.13, to: 0.7 + i * 0.1 }); return d; });
        k.act((t) => swim.forEach((d, i) => { const u = clamp(t * 1.25 - i * 0.07, 0, 1); d.position.x = -0.07 * sin(u * PI) ** 2; d.rotation.z = 0.06 * wave(u, 3); }), 2.6);
      },
      /* 9 the cow and her calf */
      (k) => {
        const cow = (S, coat, spots, dark) => {
          const q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z * S), t = (n) => ({ thick: n * S }), far = '#e3d8c4';
          const body = join(k, q('M20 44L17 8L17 3H29L30 9L32 44Z', dark ? '#7d4a30' : far, -15, t(3)), q('M78 44C80 34 85 24 84 9L84 3H95L95 9C96 24 99 36 98 48Z', dark ? '#7d4a30' : far, -15, t(3)), q('M17 4H29V0H16.5Z' + 'M84 4H95.5L96 0H83.5Z', INK, -15.2, t(3.6)),
            q('M4 60C4 74 10 84 26 82C44 79 68 80 88 82C99 82 104 74 102 62C100 50 95 42 86 39C70 35 44 33 26 38C12 42 5 50 4 60Z', coat, -12, { thick: 24 * S, side: dark ? '#8a5236' : '#eadfcb' }), dark ? null : q('M63 40C61 31 67 27 73 28C80 28 84 33 82 41Z' + oval(68, 27.5, 1.6, 2.6) + oval(76, 27.5, 1.6, 2.6), PINK, 4, t(6)),
            q(spots, dark ? '#fbf3e2' : '#8a5033', 12.1, t(0.9)), q('M9 56C9 46 11 40 12 30L11 8L11 3H24L25 9L25 30C27 42 31 50 30 58C26 67 13 67 9 56Z', coat, 12.6, t(3)), q('M75 60C74 71 98 73 101 62C102 52 99 43 95 35C93 28 95 20 95 9L95 3H83L83 9C84 18 84 26 81 33C78 42 75 50 75 60Z', coat, 12.6, t(3)), q('M10.6 4H24.4L24.8 0H10Z' + 'M82.6 4H95.4L96 0H82Z', INK, 12.4, t(3.6)));
          const tail = join(k, q('M0 1C6 0 9 -8 8.5 -20L7 -34H10L12 -20C13 -4 9 5 0 4Z', coat, 0, t(2.4)), q('M8.5 -32C3 -40 5 -48 9 -53C14 -47 15 -40 10.5 -32Z', dark ? '#5c3524' : '#8a5033', -0.4, t(3.2))); tail.position.set(99 * S, 77 * S, -3 * S);
          const head = join(k, dark ? null : q('M-9 17C-17 19 -20 26 -17 33C-14 31 -13 25 -5 23ZM9 17C17 19 20 26 17 33C14 31 13 25 5 23Z', '#f1dfb5', 1, t(4)), q('M-10 16C-18 22 -28 19 -29 12C-22 7 -14 8 -9 11ZM10 16C18 22 28 19 29 12C22 7 14 8 9 11Z', dark ? '#8a5236' : '#8a5033', 2, t(3)), q('M-14 14.5C-19 17.5 -24 16.5 -25 13C-21 10.5 -16 11 -13 12ZM14 14.5C19 17.5 24 16.5 25 13C21 10.5 16 11 13 12Z', PINK, 5.1, t(0.7)),
            q('M-12 14C-13 4 -10 -4 -10 -12H10C10 -4 13 4 12 14C10 23 -10 23 -12 14Z', coat, 0, { thick: 10 * S, side: dark ? '#8a5236' : '#eadfcb' }), q(dark ? 'M-4 19.6C-2 20.4 2 20.4 4 19.6C2.6 8 5 -2 6 -9H-6C-5 -2 -2.6 8 -4 19.6Z' : 'M-12 14C-12.6 7 -11.6 1 -10.7 -4C-5 -4 -2 2 -2.6 9C-3 15 -5 19.8 -7.6 19.4C-10 18.4 -11.6 16.6 -12 14Z', dark ? '#fbf3e2' : '#8a5033', 10.1, t(0.7)),
            q('M0 -26C-11 -26 -15 -20 -14 -14C-13 -7 -7 -5 0 -5C7 -5 13 -7 14 -14C15 -20 11 -26 0 -26Z', '#f4b3a6', -0.5, { thick: 13 * S, side: '#e39d92' }), q(oval(-5, -11.5, 1.9, 1.5) + oval(5, -11.5, 1.9, 1.5) + strip(bend([-6, -18.5], [-3, -21.5], [3, -21.5], [6, -18.5]), 1.2), '#b0584f', 12.6, t(0.6)), q(oval(-6.2, 5, 2.1, 2.5) + oval(6.2, 5, 2.1, 2.5), INK, 10.9, t(0.6)), q(oval(-5.5, 6, 0.75) + oval(6.9, 6, 0.75), '#ffffff', 11.6, t(0.4)), q('M-6 19C-7 23 -3 25 0 24C3 25 7 23 6 19C5 14 2 13 0 9C-2 13 -5 14 -6 19Z', dark ? '#6e3f28' : '#fffaf0', 10.8, t(1.4)));
          return { g: k.group(body, tail, head), head, tail };
        };
        const S = 0.0043, a = cow(S, '#fffaf0', 'M36 81C35 70 42 62 52 64C62 65 66 73 62 80.6C54 79.6 45 80 36 81ZM44 36C46 44 56 48 63 44C67 42 68 39 67 36.4C59 35 51 34.8 44 36ZM88 81.8C84 77 86 70 92 69C97 68 101 70 102.6 68C103 76 98 81.8 88 81.8Z', false);
        a.head.position.set(1 * S, 80 * S, 9 * S); a.head.rotation.z = 0.05; const bell = join(k, k.at(k.cut(sized('M-9 1C-5 -3 5 -3 9 1L9 5C4 1 -4 1 -9 5Z', S), RED, { thick: 0.012 }), 0, 0, 0), k.at(k.lathe([[0.022, -0.05], [0.018, -0.03], [0.012, -0.012], [0.001, -0.008]], 8, '#f0b840', { foil: 1 }), 0, 0, 0.006)); bell.position.set(6 * S, 49 * S, 15 * S); a.g.add(bell);
        const b = cow(S * 0.56, '#a96a45', 'M30 39C40 35 62 35 74 38C70 46 60 50 50 49C40 49 33 45 30 39Z', true); b.head.position.set(3 * S * 0.56, 84 * S * 0.56, 9 * S * 0.56); b.head.rotation.z = -0.06; b.g.scale.x = -1;
        const cg = k.group(b.g); k.pop(a.g, 0.46, 0.06, { turn: 0.08, to: 0.65 }); k.pop(cg, 0.36, 0.3, { turn: -0.1, from: 0.4, to: 0.95 });
        k.act((t) => { a.head.rotation.z = 0.05 + 0.13 * sin(t * PI); a.head.position.y = (80 - 9 * sin(t * PI)) * S; bell.rotation.z = 0.5 * wave(t, 3); a.tail.rotation.z = 0.35 * wave(t, 2); b.tail.rotation.z = 0.5 * wave(t, 3); cg.position.y = 0.05 * Math.abs(sin(clamp(t * 1.4 - 0.2, 0, 1) * PI * 2)); }, 2.4);
      },
      /* 10 sunflowers, poppies and a string of lanterns */
      (k) => {
        const petals = (n, r0, r1, w, turn = 0) => PW.range(n, (i) => { const a = turn + (i / n) * 2 * PI, p = (r, s) => `${num(cos(a) * r - sin(a) * s)} ${num(sin(a) * r + cos(a) * s)}`; return `M${p(r0, -w * 0.4)}C${p(r0 + (r1 - r0) * 0.4, -w)} ${p(r1 * 0.9, -w * 0.8)} ${p(r1, 0)}C${p(r1 * 0.9, w * 0.8)} ${p(r0 + (r1 - r0) * 0.4, w)} ${p(r0, w * 0.4)}Z`; }).join('');
        const sunflower = (x, h, r, lean) => {
          const stem = join(k, k.cut(strip(bend([0, 0], [0, h * 0.4], [lean * 0.4, h * 0.7], [lean, h]), 0.014, 0.01) + sized('M0 0C12 4 34 2 46 20C30 26 10 20 0 4Z', 0.0024, 0.002, h * 0.34) + sized('M0 0C-12 4 -34 2 -46 20C-30 26 -10 20 0 4Z', 0.0022, 0, h * 0.5), LEAF2, { thick: 0.008 }));
          const head = join(k, k.at(k.cut(petals(13, r * 0.4, r, r * 0.2, 0.24), '#eaa426', { thick: 0.005 }), 0, 0, -0.004), k.at(k.cut(petals(13, r * 0.4, r * 0.97, r * 0.19), YELLOW, { thick: 0.005 }), 0, 0, 0.006), k.at(k.cut(oval(0, 0, r * 0.47), '#7b4a2c', { thick: 0.014 }), 0, 0, 0.004), k.at(k.cut(oval(0, 0, r * 0.29), '#5c3522', { thick: 0.004 }), 0, 0, 0.018)); head.position.set(lean, h, 0.012); head.rotation.set(-0.12, 0, 0);
          const g = k.group(stem, head); return { g, head, x };
        };
        const poppy = (x, h, r, lean) => k.group(k.cut(strip(bend([0, 0], [0, h * 0.5], [lean * 0.5, h * 0.8], [lean, h]), 0.007, 0.005) + sized('M0 0C-8 2 -18 8 -22 18C-14 14 -6 10 0 4ZM0 6C8 8 16 14 20 24C12 20 5 16 0 10Z', 0.0024, 0, 0.005), LEAF, { thick: 0.005 }), k.at(k.group(k.cut(wool(-r * 0.5, 0, r * 0.6, r * 0.62, 5, 0.22) + wool(r * 0.5, 0, r * 0.6, r * 0.62, 5, 0.22, 0.6), '#d93a26', { thick: 0.005 }), k.at(k.cut(wool(0, r * 0.42, r * 0.7, r * 0.5, 6, 0.2) + wool(0, -r * 0.42, r * 0.7, r * 0.5, 6, 0.2, 0.5), '#f0583a', { thick: 0.005 }), 0, 0, 0.007), k.at(k.cut(oval(0, 0, r * 0.3), INK, { thick: 0.005 }), 0, 0, 0.013), k.at(k.cut(PW.range(7, (i) => oval(cos((i / 7) * 2 * PI) * r * 0.19, sin((i / 7) * 2 * PI) * r * 0.19, r * 0.05)).join(''), YELLOW, { thick: 0.002 }), 0, 0, 0.018)), lean, h, 0.004, 0, -0.2), k.group()).translateX(x);
        const flowers = [[-1.31, 0.6, 0.46, 0.105, 0.02], [-1.17, 0.74, 0.31, 0.088, 0.02], [1.32, 0.58, 0.47, 0.105, -0.02], [1.26, 0.8, 0.27, 0.08, -0.02]].map(([x, z, h, r, l], i) => { const f = sunflower(0, h, r, l); k.pop(f.g, x, z, { from: i * 0.08, to: 0.45 + i * 0.08 }); return f; });
        const bunch = (list) => join(k, ...list.map(([x, z, h, r, l]) => { const p = poppy(x, h, r, l); p.position.z = z; return p; }));
        k.pop(bunch([[0, 0, 0.11, 0.036, -0.01], [0.09, 0.03, 0.15, 0.04, 0.01], [0.19, 0.0, 0.1, 0.034, 0.02], [0.44, 0.03, 0.1, 0.034, 0.01]]), -1.0, 0.76, { from: 0.25, to: 0.65 }); k.pop(bunch([[0, 0, 0.15, 0.04, -0.01], [-0.1, 0.02, 0.1, 0.035, 0.01], [0.085, 0.03, 0.09, 0.033, 0.01]]), 0.25, 0.8, { from: 0.32, to: 0.7 });
        // two butterflies sit on the flowers
        const wing = sized('M0 0C6 14 22 24 28 16C31 10 24 3 12 0C22 -3 24 -12 17 -15C9 -17 3 -9 0 0Z', 0.0021), butterflies = [['#5f9fd0', '#cfe6f3', -1.235, 0.575, 0.64, 0.35], ['#f4a13c', '#fbe0a4', 0.262, 0.195, 0.82, -0.35]].map(([c, c2, x, y, z, roll]) => {
          const half = (s) => { const g = join(k, k.cut(wing, c, { thick: 0.004 }), k.at(k.cut(oval(0.036, 0.025, 0.012, 0.009) + oval(0.032, -0.016, 0.009, 0.008), c2, { thick: 0.002 }), 0, 0, 0.004)); g.scale.x = s; g.rotation.y = -s * 0.7; return g; }, a = half(1), b = half(-1);
          const g = k.group(a, b, join(k, k.cut(sized('M-1.6 -14C-2.4 -4 -2.2 8 0 13C2.2 8 2.4 -4 1.6 -14ZM0 12L-6 22L-5 22.6L.6 13ZM0 12L6 22L5 22.6L-.6 13Z', 0.0019), INK, { thick: 0.005, side: INK }))); g.rotation.set(-0.3, 0, roll); k.slide(g, x, y, z, { from: 0.72, dy: 0.5, dx: 0.12 }); return { g, a, b };
        });
        // the lanterns
        const PXX = 1.38, Z = 0.24, H = 0.9, hangs = (x) => H - 0.02 - 0.2 * (1 - (x / PXX) ** 2), pole = (x) => k.pop(k.group(k.stick(0, 0, 0, 0, H, 0, 0.011, WOOD), k.at(k.lathe([[0.001, 0], [0.018, 0.012], [0.001, 0.034]], 6, YELLOW), 0, H, 0)), x, Z, { from: 0.35, to: 0.75 }); pole(-PXX); pole(PXX);
        const rope = k.slide(cord(k, PW.range(15, (i) => { const x = -PXX + (i / 14) * 2 * PXX; return [x, hangs(x), Z]; }), 0.0035, '#7a5a44'), 0, 0, 0, { from: 0.62, to: 0.64 }); k.move((t) => { rope.scale.set(1, max(0.001, t), 1); }, 0.62, 0.8);
        const colors = [['#ffcf4d', '#ffbd3a'], ['#f27f3d', '#ff8a36'], ['#f29b93', '#ff8f7c'], ['#fff0b8', '#ffd766']];
        const lanterns = PW.range(7, (i) => { const x = -1.2 + i * 0.4, [c, glow] = colors[min(i, 6 - i)], g = k.group(join(k, k.at(k.lathe([[0.024, 0], [0.05, 0.021], [0.06, 0.053], [0.05, 0.085], [0.024, 0.106]], 10, c, { glow }), 0, -0.13, 0), k.at(k.lathe([[0.001, 0.105], [0.026, 0.105], [0.026, 0.117], [0.001, 0.117]], 8, DWOOD), 0, -0.13, 0), k.at(k.lathe([[0.001, -0.011], [0.026, -0.011], [0.026, 0.001], [0.001, 0.001]], 8, DWOOD), 0, -0.13, 0), k.stick(0, -0.02, 0, 0, 0.004, 0, 0.002, DWOOD)));
          k.move((t) => { g.scale.setScalar(max(0.001, t)); g.visible = t > 0.002; }, 0.68 + i * 0.025, 0.82 + i * 0.025); const q = k.slide(g, x, hangs(x), Z, { from: 0.6, to: 0.61 }); k.lamp(0, -0.07, 0.03, { on: g, size: 0.4, color: glow, light: i % 2 ? 0.42 : 0, bright: 0.5 }); void q; return g; });
        k.act((t) => { lanterns.forEach((g, i) => { g.rotation.z = 0.38 * wave(clamp(t * 1.2 - i * 0.025, 0, 1), 2); }); flowers.forEach((f, i) => { f.head.rotation.z = 0.25 * wave(t, 1) * (i % 2 ? -1 : 1); }); butterflies.forEach(({ g, a, b }, i) => { const q = 0.7 + 0.6 * wave(t, 6), u = sin(t * PI) ** 2; a.rotation.y = -q; b.rotation.y = q; g.position.set((i ? -0.1 : 0.12) * u + 0.03 * wave(t, 2), 0.16 * u, 0.03 * u); }); }, 2.6);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

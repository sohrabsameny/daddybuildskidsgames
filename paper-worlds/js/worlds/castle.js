/* The castle: towers, a friendly dragon, and the child's own picture on the big banner. */
(function (PW) {
  'use strict';
  const { sin, cos, PI, min, max, hypot } = Math, lerp = PW.lerp, clamp = PW.clamp;
  const STONE = '#f5e7cf', SHADE = '#dfcba8', SHADE2 = '#c4a983', ROOF = '#4470b8', ROOF2 = '#3a61a3', RED = '#d8483a', GOLD = '#ecb73f', WOOD = '#94633f', DWOOD = '#6b4532';
  const WATER = '#63b5d0', INK = '#3b2f36', SKIN = '#f6cda9', GLASS = '#51607f', SHINE = '#ffc24a';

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
  /** a round body of pleated paper: f(v) gives [radius, height] from the bottom (v = 0) to the top, n folds stand out */
  const pleats = (k, f, n, color, deep = 0.82) => k.sheet(2 * n, 12, (u, v) => { const i = Math.round(u * 2 * n), a = (-i / n) * PI, [r, y] = f(v), q = r * (i % 2 ? deep : 1); return [cos(a) * q, y, sin(a) * q]; }, color, { folded: 1 });
  /** something that lies on the ground, drawn as seen from above; it grows out of the paper */
  const lying = (k, x, z, from, to, ...parts) => { const g = k.glue(...parts); g.rotation.x = -PI / 2; const q = k.slide(g, x, 0.002, z, { from, to: from + 0.01 }); k.move((t) => q.scale.setScalar(max(0.001, t)), from, to); return q; };
  const wave = (t, n) => sin(t * PI * 2 * n) * sin(t * PI);                 // n times to and fro, starts and ends quietly
  /** a small round-topped window or door */
  const arch = (x, y, w, h) => `M${num(x - w)} ${num(y)}H${num(x + w)}V${num(y + h - w)}C${num(x + w)} ${num(y + h + w * 0.33)} ${num(x - w)} ${num(y + h + w * 0.33)} ${num(x - w)} ${num(y + h - w)}Z`;
  /** a wall from x0 to x1 with n teeth on top */
  const wall = (x0, x1, h, n, m = 0.05) => { const s = (x1 - x0) / (2 * n - 1), pts = [[x0, 0], [x1, 0]]; for (let i = 0; i < n; i++) { const r = x1 - 2 * i * s; pts.push([r, h + m], [r - s, h + m]); if (i < n - 1) pts.push([r - s, h], [r - 2 * s, h]); } return path(pts); };
  /** puts a flat part on side i of a round tower with n sides (0 is the front) */
  const onSide = (k, part, r, n, i, y = 0, z = 0.001) => { const a = (i / n) * 2 * PI, d = r * cos(PI / n) + z; return k.at(part, sin(a) * d, y, cos(a) * d, a); };
  /** a tulip: two crossed blossoms on a stem with two leaves */
  const tulip = (k, h, c, c2) => {
    const s = h / 32, cup = 'M-6.5 15C-8.5 22 -8 27 -7.5 31L-3.6 27L0 32L3.6 27L7.5 31C8 27 8.5 22 6.5 15C4.5 10.5 -4.5 10.5 -6.5 15Z', leaf = sized('M0 0C-3 7 -8 12 -12 15C-12 7 -7 2 0 0ZM0 0C3 6 7 10 10.5 12C10.5 6 6 2 0 0Z', s);
    return k.group(k.cut(strip([[0, 0], [0, 14 * s]], 0.007), '#5d9f58', { thick: 0.006 }), k.at(k.cut(leaf, '#6fb163', { thick: 0.004 }), 0, 0, 0.004), k.at(k.cut(sized(cup, s), c, { thick: 0.006 }), 0, 0, -0.003, PI / 2), k.at(k.cut(sized(cup, s), c, { thick: 0.006 }), 0, 0, -0.003), k.at(k.cut(sized(cup, [s * 0.56, s * 0.86], 0, 1.6 * s), c2, { thick: 0.003 }), 0, 0, 0.004));
  };
  const heart = (s, x = 0, y = 0) => sized('M0 -9C-4 -4 -11 0 -11 6C-11 13 -3 13 0 7C3 13 11 13 11 6C11 0 4 -4 0 -9Z', s, x, y);
  /** a little flag that waves: its cloth turns around the pole */
  const flag = (k, h, w, c, c2) => { const cloth = k.glue(k.sheet(6, 1, (u, v) => [u * w, h - 0.004 - w * 0.62 * (1 - v) * (1 - u * 0) + (v ? -1 : 1) * u * w * 0.27, 0.014 * sin(u * 5)], c), k.at(k.cut(oval(w * 0.3, h - 0.004 - w * 0.31, w * 0.11), c2, { thick: 0.003 }), 0, 0, 0.0125)); return { g: k.group(k.stick(0, 0, 0, 0, h, 0, 0.0045, DWOOD), k.at(k.lathe([[0.001, 0], [0.01, 0.008], [0.001, 0.018]], 6, GOLD), 0, h, 0), cloth), cloth }; };

  PW.worlds.castle = {
    desk: '#43325c', nightDesk: '#2b2750', cover: '#a83a52',
    ground: '#a9cc88', sky: '#e3d8f0', nightSky: '#352c63',
    printGround(g, w, h, c) {
      const r = PW.random(8), X = (x) => x + w / 2, Z = (z) => z + h / 2; g.lineCap = 'round'; g.lineJoin = 'round';
      g.fillStyle = c('#b3d392'); for (const [x, y, a, b] of [[0.5, 0.5, 0.5, 0.16], [2.4, 0.62, 0.6, 0.17], [1.3, 1.1, 0.7, 0.16], [0.45, 1.55, 0.55, 0.2], [2.5, 1.45, 0.5, 0.2]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
      const way = (wide, color) => { g.strokeStyle = c(color); g.lineWidth = wide; g.beginPath(); g.moveTo(X(-0.08), Z(-0.3)); g.lineTo(X(-0.08), Z(0.1)); g.bezierCurveTo(X(-0.08), Z(0.42), X(-0.36), Z(0.55), X(-0.3), Z(1.1)); g.moveTo(X(-0.13), Z(0.42)); g.lineTo(X(0.62), Z(0.42)); g.bezierCurveTo(X(0.8), Z(0.42), X(0.86), Z(0.5), X(0.9), Z(0.52)); g.stroke(); }; way(0.22, '#c9d79c'); way(0.17, '#ecdfb8');
      g.fillStyle = c('#ddcc9d'); for (let i = 0; i < 60; i++) { const t = r.f(), x = lerp(-0.08, -0.3, t * t) + (r.f() - 0.5) * 0.12, z = lerp(0.1, 0.95, t); g.beginPath(); g.ellipse(X(x), Z(z), 0.012, 0.007, 0, 0, 7); g.fill(); }
      // grass and small flowers, not on the path
      const free = () => { for (;;) { const x = (r.f() - 0.5) * w, z = (r.f() - 0.5) * h; if (Math.abs(x + lerp(0.08, 0.31, clamp((z - 0.1) / 0.6, 0, 1))) > 0.13 && !(Math.abs(z - 0.44) < 0.13 && x > 0 && x < 1.05)) return [X(x), Z(z)]; } };
      g.strokeStyle = c('#93bb73'); g.lineWidth = 0.009; for (let i = 0; i < 80; i++) { const [x, y] = free(); for (const a of [-0.02, 0, 0.02]) { g.beginPath(); g.moveTo(x + a * 0.3, y); g.lineTo(x + a, y - 0.035 + Math.abs(a) * 0.5); g.stroke(); } }
      for (let i = 0; i < 46; i++) { const [x, y] = free(), q = 0.007 + r.f() * 0.004; g.fillStyle = c(['#fbeff4', '#f3bccb', '#fdf6e2'][i % 3]); for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + cos(j * 1.257) * q * 1.3, y + sin(j * 1.257) * q, q, 0, 7); g.fill(); } g.fillStyle = c('#eebf4e'); g.beginPath(); g.arc(x, y, q * 0.8, 0, 7); g.fill(); }
    },
    printSky(g, w, h, c) { g.fillStyle = c('#ece4f6'); for (const [x, y, a, b] of [[0.5, 0.75, 0.6, 0.15], [2.3, 0.36, 0.7, 0.14], [1.45, 0.62, 0.8, 0.17], [2.75, 0.95, 0.5, 0.13]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); } },
    pieces: [
      /* 1 far mountains, hills with a forest edge; a rainbow sleeps behind them */
      (k) => {
        const r = PW.random(4), flat = { thick: 0.003 }, on = (part, z) => k.at(part, 0, 0, z), hill = (x) => 0.36 + 0.07 * cos((x - 0.9) * 2.6) + 0.02 * sin(x * 6), low = (x) => 0.13 + 0.03 * sin(x * 3 + 1);
        const fir = (x, y, h) => sized('M-3 0L-3 10L-24 8L-9 36L-18 34L-6 64L-11 63L0 100L11 63L6 64L18 34L9 36L24 8L3 10L3 0Z', h / 100, x, y), ground = (f) => path([[-1.36, 0], ...PW.range(41, (i) => { const x = -1.36 + (i / 40) * 2.72; return [x, f(x)]; }), [1.36, 0]]);
        const tops = [[-1.36, 0.44], [-1.12, 0.72], [-0.92, 0.55], [-0.66, 0.86], [-0.36, 0.56], [-0.08, 0.72], [0.22, 0.52], [0.58, 0.82], [0.8, 0.62], [1.06, 0.8], [1.36, 0.5]];
        const snow = [1, 3, 7, 9].map((i) => { const [x, y] = tops[i], [a, b] = tops[i - 1], [c, d] = tops[i + 1], p = 0.24, l = [lerp(x, a, p), lerp(y, b, p)], q = [lerp(x, c, p), lerp(y, d, p)], w = q[0] - l[0]; return path([[x, y], l, [l[0] + w * 0.22, l[1] + 0.03], [l[0] + w * 0.4, l[1] - 0.03], [l[0] + w * 0.6, l[1] + 0.025], [l[0] + w * 0.8, l[1] - 0.02], q]); }).join('');
        k.pop(k.glue(k.cut(path([[-1.36, 0], ...tops, [1.36, 0]]), '#bdb6de'), on(k.cut(snow, '#f6f1fb', flat), 0.0125)), 0, -0.94, { to: 0.55 });
        k.pop(k.glue(k.cut(ground(hill), '#97c8b9'), on(k.cut(PW.range(34, (i) => { const x = -1.32 + i * 0.08 + r.f() * 0.02; return fir(x, hill(x) - 0.02, 0.07 + r.f() * 0.05); }).join(''), '#7fb7aa', flat), -0.004)), 0, -0.88, { from: 0.2, to: 0.75 });
        k.pop(k.glue(k.cut(ground(low) + PW.range(24, (i) => { const x = -1.29 + i * 0.112 + r.f() * 0.03; return fir(x, low(x) - 0.03, 0.17 + r.f() * 0.12); }).join(''), '#4f938a')), 0, -0.83, { from: 0.4 });
        // the rainbow turns up from below the ground
        const band = (a, b) => path([...PW.range(33, (i) => { const w = (i / 32) * PI; return [cos(w) * a, sin(w) * a]; }), ...PW.range(33, (i) => { const w = PI - (i / 32) * PI; return [cos(w) * b, sin(w) * b]; })]);
        const bow = k.glue(...['#e5705c', '#f2a154', '#f8d269', '#86c17c', '#6a9fd4', '#9a7fc4'].map((c, i) => k.cut(band(1.3 - i * 0.045, 1.255 - i * 0.045), c, { thick: 0.005 }))), arc = k.slide(bow, 0, 0.14, -0.972, { from: 0.4, to: 0.41 }); arc.scale.setScalar(0.001);
        k.act((t) => { arc.scale.setScalar(t > 0 && t < 1 ? 1 : 0.001); arc.rotation.z = PI * (1 - PW.ease.inOut(clamp(t / 0.4, 0, 1)) - PW.ease.inOut(clamp((t - 0.62) / 0.38, 0, 1))); }, 2.6);
      },
      /* 2 the sun (in the evening the moon) and clouds */
      (k) => {
        const sun = k.sunmoon(-0.98, 1.38, -0.78), cloud = (d, x, y, z, from) => k.hang(k.group(k.cut(d, '#fffafd'), k.at(k.cut(sized(d, 0.62, 0.035, 0), '#efe6f6', { thick: 0.006 }), 0, 0, 0.03)), x, y, z, { from, to: from + 0.55, top: 0.14 });
        const a = cloud('M-.24 0C-.32 .005 -.32 .1 -.24 .11C-.235 .19 -.13 .2 -.095 .14C-.05 .23 .08 .22 .11 .13C.17 .16 .235 .12 .225 .065C.27 .045 .25 0 .21 0Z', 0.74, 1.4, -0.88, 0.3), b = cloud('M-.17 0C-.23 .005 -.23 .07 -.17 .08C-.16 .15 -.06 .165 -.03 .11C.02 .17 .12 .15 .125 .08C.18 .08 .19 0 .14 0Z', -0.42, 1.5, -0.9, 0.45);
        k.act((t) => { sun.children[1].rotation.z = t < 1 ? (PW.ease.inOut(t) * PI) / 3 : 0; a.position.x = 0.74 - 0.06 * sin(t * PI); b.position.x = -0.42 + 0.06 * sin(t * PI); }, 2.4);
      },
      /* 3 the castle: a wall between two round towers, a hall behind it; a guard looks over the wall */
      (k) => {
        const glass = { thick: 0.003, glow: SHINE }, CX = -0.08, n = 12, win = (x, y, w, h, z) => k.at(k.group(k.cut(arch(x, y, w + 0.009, h + 0.014), SHADE2, { thick: 0.003 }), k.at(k.cut(arch(x, y + 0.006, w, h), GLASS, glass), 0, 0, 0.0035), k.at(k.cut(rect(x - 0.0025, y + 0.006, 0.005, h) + rect(x - w, y + 0.006 + h * 0.45, 2 * w, 0.005), SHADE2, { thick: 0.002 }), 0, 0, 0.0068)), 0, 0, z);
        const bricks = (list) => k.cut(list.map(([x, y]) => rect(x, y, 0.036, 0.015) + rect(x + 0.02, y - 0.02, 0.03, 0.015)).join(''), SHADE, { thick: 0.0025, side: SHADE });
        const hall = k.glue(k.at(k.cut(wall(-0.21, 0.21, 0.74, 5), STONE, { thick: 0.14, side: SHADE }), 0, 0, -0.07), k.at(k.lathe([[0.25, 0], [0.001, 0.32]], 4, [ROOF, ROOF2], { turn: PI / 4 }), 0, 0.745, 0, 0), ...[-0.12, 0, 0.12].map((x) => win(x, 0.55, 0.026, 0.1, 0.071)), k.at(bricks([[-0.19, 0.5], [0.13, 0.7], [-0.17, 0.72], [0.05, 0.68]]), 0, 0, 0.0705), k.at(k.cut(rect(-0.215, 0.725, 0.43, 0.016), SHADE, { thick: 0.012 }), 0, 0, 0.07));
        const front = k.glue(k.at(k.cut(wall(-0.5, 0.5, 0.4, 10), STONE, { thick: 0.1, side: SHADE }), 0, 0, -0.05), k.at(k.cut(rect(-0.5, 0.375, 1, 0.016), SHADE, { thick: 0.01 }), 0, 0, 0.05), ...[-0.34, -0.2, 0.2, 0.34].map((x) => win(x, 0.21, 0.022, 0.085, 0.051)), k.at(bricks([[-0.42, 0.32], [-0.3, 0.12], [-0.14, 0.33], [0.1, 0.34], [0.26, 0.14], [0.38, 0.33], [-0.27, 0.34], [0.27, 0.33]]), 0, 0, 0.0505));
        const tower = (s) => k.glue(k.lathe([[0.142, 0], [0.13, 0.05], [0.122, 0.62]], n, [STONE, '#ecdcc0']), k.lathe([[0.122, 0.6], [0.146, 0.635], [0.146, 0.71], [0.12, 0.71]], n, [STONE, '#ecdcc0']), k.lathe([[0.184, 0.7], [0.12, 0.83], [0.055, 0.985], [0.001, 1.1]], n, [ROOF, ROOF2]), ...[[0, 0.42], [s, 0.24], [0, 0.1]].map(([i, y]) => onSide(k, win(0, 0, 0.021, 0.08, 0), 0.124, n, i, y, 0.002)), ...[-2, -1, 0, 1, 2].map((i) => onSide(k, k.cut(arch(0, 0, 0.012, 0.036), GLASS, glass), 0.146, n, i, 0.652)));
        const flags = [], pole = (x, y, z, h, w, c, c2, from) => { const f = flag(k, h, w, c, c2); f.g.position.set(x, 0, 0); flags.push(f.cloth); return f.g; };
        k.pop(k.group(hall, k.at(pole(0, 0, 0, 0.16, 0.13, RED, GOLD), 0, 1.045, 0)), CX, -0.71, { to: 0.5 }); k.pop(front, CX, -0.58, { from: 0.18, to: 0.65 });
        for (const s of [-1, 1]) k.pop(k.group(tower(-s), k.at(pole(0, 0, 0, 0.13, 0.11, s < 0 ? GOLD : RED, s < 0 ? RED : GOLD), 0, 1.09, 0)), CX + s * 0.53, -0.58, { from: s < 0 ? 0.32 : 0.45, to: s < 0 ? 0.8 : 0.95 });
        // the guard
        const S = 0.006, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z), guard = k.glue(q('M-7 -14H7L6 1H-6Z', RED, -0.006, { thick: 0.012 }), q(strip([[5, -1], [10, 4], [9.5, 11]], 3.4, 2.6), RED, -0.004, { thick: 0.008 }), q(oval(9.4, 12.5, 1.9), SKIN, -0.003, { thick: 0.008 }), q(oval(0, 6, 5.6), SKIN, -0.004, { thick: 0.012 }), q('M-6.6 7.5H6.6C6.4 15 3 18 0 18.5C-3 18 -6.4 15 -6.6 7.5Z', '#8fa3b8', -0.006, { thick: 0.018 }), q('M-1.2 18C-6 22 -4 27 1 27C6 27 6 21 1.2 18Z', GOLD, -0.001, { thick: 0.006 }), q(oval(-2, 5.6, 0.75) + oval(2, 5.6, 0.75) + strip(bend([-1.7, 3.6], [-0.8, 2.5], [0.8, 2.5], [1.7, 3.6]), 0.55), INK, 0.0085, { thick: 0.002 }));
        const tree = () => k.glue(pleats(k, (v) => [0.052 * sin(PI * Math.pow(v, 0.55)) + 0.002, 0.03 + 0.27 * v], 9, '#5d9f68'), k.lathe([[0.012, 0], [0.01, 0.06]], 6, WOOD)); k.pop(tree(), CX - 0.35, -0.42, { from: 0.6, to: 0.92 }); k.pop(tree(), CX + 0.35, -0.42, { from: 0.68 });
        const watch = k.slide(guard, CX + 0.24, 0.27, -0.635, { from: 0.6, to: 0.61 });
        k.act((t) => { flags.forEach((c, i) => { c.rotation.y = 0.7 * wave(t, 3 + (i % 2)); }); const u = PW.ease.inOut(clamp(min(t * 4, (1 - t) * 4), 0, 1)); watch.position.y = 0.27 + 0.19 * u; watch.position.x = CX + 0.24 + 0.06 * wave(t, 1); watch.rotation.z = 0.16 * wave(t, 2); }, 2.6);
      },
      /* 4 the gate house with its drawbridge over the moat */
      (k) => {
        const X = -0.08, Z = -0.25, glass = { thick: 0.003, glow: SHINE }, D = 0.17;
        lying(k, X, -0.1, 0, 0.4, k.cut('M-.78 .2C-.8 .06 -.62 -.06 -.42 -.06C-.2 -.09 .3 -.08 .46 -.05C.66 -.05 .8 .08 .76 .2C.66 .22 .62 .1 .46 .09C.3 .07 -.24 .06 -.42 .08C-.6 .09 -.66 .22 -.78 .2Z', '#d6cfa0', { thick: 0.005 }), k.at(k.cut('M-.765 .19C-.78 .07 -.61 -.045 -.42 -.045C-.2 -.075 .3 -.065 .46 -.035C.65 -.035 .78 .08 .745 .19C.67 .2 .625 .085 .46 .075C.3 .055 -.24 .045 -.42 .065C-.61 .075 -.67 .205 -.765 .19Z', WATER, { thick: 0.004 }), 0, 0, 0.003), k.at(k.cut([[-0.5, 0.01], [-0.3, 0], [0.24, -0.01], [0.5, 0.02], [-0.68, 0.1], [0.68, 0.1]].map(([x, y]) => strip(bend([x - 0.05, y], [x - 0.02, y + 0.014], [x + 0.02, y - 0.012], [x + 0.05, y], 6), 0.006)).join(''), '#a4dbe6', { thick: 0.002 }), 0, 0, 0.007));
        const body = k.glue(k.at(k.cut(wall(-0.17, 0.17, 0.33, 4), STONE, { thick: D, side: SHADE, holes: arch(0, 0.001, 0.078, 0.2) }), 0, 0, -D), k.at(k.cut(rect(-0.09, 0, 0.18, 0.21), '#5a3d46', { thick: 0.004, glow: '#ff9f38' }), 0, 0, -D - 0.004), k.at(k.cut(arch(0, 0, 0.1, 0.225), SHADE2, { thick: 0.01, holes: arch(0, 0.002, 0.079, 0.2) }), 0, 0, 0.001),
          k.at(k.cut(PW.range(5, (i) => rect(-0.066 + i * 0.03, 0.115 + (i === 2 ? -0.012 : 0), 0.009, 0.1)).join('') + rect(-0.078, 0.14, 0.156, 0.008) + rect(-0.078, 0.172, 0.156, 0.008), DWOOD, { thick: 0.006 }), 0, 0, -0.03), k.at(k.cut(rect(-0.17, 0.308, 0.34, 0.014), SHADE, { thick: 0.01 }), 0, 0, 0), k.at(k.cut(heart(0.0034, 0, 0.268), RED, { thick: 0.008 }), 0, 0, 0.002));
        const turret = (s) => k.glue(k.lathe([[0.075, 0], [0.068, 0.04], [0.064, 0.4]], 10, [STONE, '#ecdcc0']), k.lathe([[0.064, 0.385], [0.078, 0.405], [0.078, 0.44], [0.06, 0.44]], 10, SHADE), k.lathe([[0.1, 0.435], [0.05, 0.56], [0.001, 0.68]], 10, [ROOF, ROOF2]), onSide(k, k.group(k.cut(arch(0, -0.005, 0.021, 0.075), SHADE2, { thick: 0.003 }), k.at(k.cut(arch(0, 0, 0.014, 0.062), GLASS, glass), 0, 0, 0.003)), 0.066, 10, 0, 0.25), k.at(k.lathe([[0.001, 0], [0.011, 0.01], [0.001, 0.034]], 6, GOLD), 0, 0.675, 0));
        k.pop(body, X, Z, { from: 0.1, to: 0.55 }); k.pop(turret(-1), X - 0.21, Z - 0.05, { from: 0.25, to: 0.68 }); k.pop(turret(1), X + 0.21, Z - 0.05, { from: 0.32, to: 0.75 });
        const L = 0.31, plank = k.glue(...PW.range(8, (i) => k.at(k.box(0.166, 0.012, L / 8 - 0.004, i % 2 ? '#a9764a' : '#b98657', { side: DWOOD, top: i % 2 ? '#a9764a' : '#b98657' }), 0, 0, (i + 0.5) * (L / 8))), k.at(k.box(0.012, 0.018, L, DWOOD), -0.083, 0, L / 2), k.at(k.box(0.012, 0.018, L, DWOOD), 0.083, 0, L / 2));
        const bridge = k.group(plank), T = k.T, chains = [-1, 1].map((s) => k.stick(0, 0, 0, 0, 1, 0, 0.0035, '#5c5566')), up = new T.Vector3(0, 1, 0); bridge.position.set(0, 0.016, 0.006);
        const set = (a) => { bridge.rotation.x = -a; chains.forEach((m, i) => { const s = i ? 1 : -1, p = new T.Vector3(s * 0.1, 0.262, 0.012), q = new T.Vector3(s * 0.083, 0.016 + sin(a) * L * 0.94 + cos(a) * 0.016, 0.006 + cos(a) * L * 0.94 - sin(a) * 0.016), d = q.clone().sub(p); m.scale.y = max(0.01, d.length()); m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); }); }, rig = k.slide(k.group(bridge, ...chains), X, 0.006, Z, { from: 0.5, to: 0.51 });
        k.move((t) => { set((1 - t) * 1.5); rig.scale.setScalar(clamp(t * 8, 0.001, 1)); }, 0.5, 1); k.lamp(X, 0.13, Z + 0.1, { size: 0.55, light: 0.6, color: '#ffab45' });
        k.act((t) => set(1.45 * PW.ease.inOut(clamp(min(t * 2.6, (1 - t) * 2.6), 0, 1))), 2.6);
      },
      /* 5 the big banner with the child's own picture */
      (k) => {
        const W = 0.26, TOP = 0.99, pole = (x) => k.group(...PW.range(9, (i) => k.at(k.lathe([[0.0135, 0], [0.0135, 0.116]], 8, i % 2 ? '#fff5e2' : RED), x, i * 0.116, 0)), k.at(k.lathe([[0.03, 0], [0.036, 0.012], [0.018, 0.05]], 8, SHADE2), x, 0, 0), k.at(k.lathe([[0.001, 0], [0.026, 0.024], [0.001, 0.062]], 8, GOLD, { foil: 1 }), x, 1.044, 0));
        const frame = k.glue(pole(-W - 0.05), pole(W + 0.05), k.stick(-W - 0.09, TOP, 0.016, W + 0.09, TOP, 0.016, 0.0095, WOOD), ...[-1, 1].map((s) => k.at(k.lathe([[0.001, -0.02], [0.02, 0], [0.001, 0.02]], 8, GOLD), s * (W + 0.1), TOP, 0.016)));
        // the cloth: plum behind, a golden border, the picture in front
        const cloth = k.glue(k.at(k.cut(`M${-W} 0H${W}V-.53L${num(W * 0.66)} -.6L${num(W * 0.33)} -.53L0 -.6L${num(-W * 0.33)} -.53L${num(-W * 0.66)} -.6L${-W} -.53Z`, '#a43b62', { thick: 0.006 }), 0, 0, 0), k.at(k.cut(rect(-W + 0.01, -0.507, 2 * W - 0.02, 0.486), '#f4c550', { thick: 0.005 }), 0, 0, 0.0065), k.at(k.cut(rect(-W + 0.022, -0.495, 2 * W - 0.044, 0.004) + rect(-W + 0.022, -0.037, 2 * W - 0.044, 0.004) + rect(-W + 0.022, -0.495, 0.004, 0.462) + rect(W - 0.026, -0.495, 0.004, 0.462), '#c98f2b', { thick: 0.001 }), 0, 0, 0.0116), k.at(k.cut(PW.range(5, (i) => rect(-0.22 + i * 0.1, -0.035, 0.034, 0.05)).join(''), '#a43b62', { thick: 0.024 }), 0, 0, -0.008), ...[-0.66, 0, 0.66].map((f) => k.at(k.group(k.cut(oval(0, 0, 0.012), GOLD, { thick: 0.01 }), k.cut('M-.009 -.008L-.017 -.06H.017L.009 -.008Z', '#f2c55a', { thick: 0.008 })), f * W, -0.603, 0)));
        const art = k.at(k.drawing(0.43, 0.43), 0, -0.479, 0.0135), all = k.at(k.group(cloth, art), 0, TOP - 0.008, 0.028);
        k.pop(k.group(frame, all), -0.99, -0.28, { turn: 0.1, to: 0.62 }); k.move((t) => { all.scale.y = max(0.02, t); }, 0.55, 1);
        k.act((t) => { all.rotation.x = -0.24 * wave(t, 2); }, 2.4);
      },
      /* 6 the slim tower; the princess lets down her long golden braid */
      (k) => {
        const n = 10, X = 1.02, Z = -0.5, glass = { thick: 0.003, glow: SHINE }, ROSE = '#d95f74', ROSE2 = '#c64d64', r = (y) => lerp(0.13, 0.092, y / 0.85), F = 0.9;
        const win = () => k.group(k.cut(arch(0, -0.005, 0.02, 0.074), SHADE2, { thick: 0.003 }), k.at(k.cut(arch(0, 0, 0.013, 0.061), GLASS, glass), 0, 0, 0.003));
        const leaves = PW.range(26, (i) => { const y = 0.02 + i * 0.026, a = PI / 2 + 0.75 * sin(i * 0.33) + (i % 2 ? 0.14 : -0.1), d = r(y) + 0.004, lean = i * 1.7; return k.at(k.cut(sized('M0 -8C-9 -4 -9 6 0 11C9 6 9 -4 0 -8Z', 0.0026 - i * 0.00004), i % 3 ? '#5fa36a' : '#4b8f5d', { thick: 0.004, fine: 4 }), cos(a) * d, y, sin(a) * d, PI / 2 - a, 0, lean); });
        const roses = PW.range(8, (i) => { const y = 0.06 + i * 0.085, a = PI / 2 + 0.75 * sin(i * 1.08 + 0.4) + 0.05, d = r(y) + 0.009; return k.at(k.group(k.cut(wool(0, 0, 0.011, 0.011, 5, 0.35), '#ee8ba0', { thick: 0.005, fine: 4 }), k.at(k.cut(oval(0, 0, 0.0045), '#fbd6df', { thick: 0.002, fine: 3 }), 0, 0, 0.005)), cos(a) * d, y, sin(a) * d, PI / 2 - a); });
        const room = k.group(k.lathe([[0.124, F], [0.124, F + 0.25]], n, (i) => (i === 0 ? null : i % 2 ? STONE : '#ecdcc0')), k.at(k.cut(arch(0, F, 0.034, 0.225), SHADE2, { thick: 0.006, holes: arch(0, F + 0.001, 0.028, 0.212) }), 0, 0, 0.1165), k.at(k.cut(rect(-0.07, F, 0.14, 0.24), '#6b4a55', { thick: 0.003, glow: '#ff9f38' }), 0, 0, -0.085));
        const tower = k.glue(k.lathe([[0.15, 0], [0.13, 0.05], [0.092, F - 0.08], [0.138, F - 0.02], [0.138, F], [0.001, F]], n, [STONE, '#ecdcc0']), room, k.lathe([[0.178, F + 0.232], [0.12, F + 0.345], [0.052, F + 0.5], [0.001, F + 0.62]], n, [ROSE, ROSE2]), onSide(k, win(), 0.118, n, 0, 0.27), onSide(k, win(), 0.106, n, -1, 0.56), onSide(k, win(), 0.106, n, 1, 0.46), ...leaves, ...roses);
        const rail = k.glue(k.lathe([[0.001, F - 0.012], [0.195, F - 0.012], [0.195, F + 0.006], [0.001, F + 0.006]], 14, (i) => (i > 3 && i < 11 ? null : SHADE)), ...PW.range(9, (i) => { const a = PI * (i / 8), x = cos(a) * 0.18, z = sin(a) * 0.18, b = PI * ((i + 1) / 8); return [k.stick(x, F, z, x, F + 0.062, z, 0.0055, STONE), i < 8 ? k.stick(x, F + 0.064, z, cos(b) * 0.18, F + 0.064, sin(b) * 0.18, 0.007, SHADE2) : null]; }).flat().filter(Boolean));
        // the princess
        const S = 0.0062, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z);
        const lady = k.glue(q('M-7.5 0C-6 6 -4 11 -3.2 15H3.2C4 11 6 6 7.5 0Z', '#e77f9b', -0.012, { thick: 0.024 }), q('M-3 0C-2.6 6 -2 11 -1.6 15H1.6C2 11 2.6 6 3 0Z', '#fbd6df', 0.0122, { thick: 0.002 }), q(strip(bend([-3, 14], [-6, 12], [-7.5, 10], [-8, 7.5]), 2.6, 2), '#e77f9b', -0.006, { thick: 0.012 }), q(oval(-8.1, 6.6, 1.3), SKIN, -0.005, { thick: 0.01 }),
          q('M-6.6 19C-7.6 14 -6 11 -4.4 12L-3.4 18H3.4L4.4 12C6 11 7.6 14 6.6 19C7 29 -7 29 -6.6 19Z', '#f0b93f', -0.014, { thick: 0.012 }), q(oval(0, 20, 5.4, 5.1), SKIN, -0.004, { thick: 0.014 }), q('M-5.5 20.6C-5 27 5 27 5.5 20.6C3 23.6 1 24 -1 24C-3 23.6 -4.6 22.6 -5.5 20.6Z', '#f0b93f', 0.01, { thick: 0.004 }), q('M-3.6 25L-4 29.5L-1.9 27.4L0 30.4L1.9 27.4L4 29.5L3.6 25Z', '#ffd45e', 0.004, { thick: 0.006, foil: 1 }),
          q(oval(-1.9, 19.5, 0.65, 0.78) + oval(1.9, 19.5, 0.65, 0.78) + strip(bend([-1.5, 17.5], [-0.7, 16.6], [0.7, 16.6], [1.5, 17.5]), 0.5), INK, 0.0103, { thick: 0.002 }), q(oval(-3.3, 18, 0.95, 0.7) + oval(3.3, 18, 0.95, 0.7), '#ee8f83', 0.0102, { thick: 0.0015 }));
        const hand = k.glue(q(strip(bend([0, 0], [2.4, 1], [4, 3], [4.8, 6]), 2.6, 2), '#e77f9b', 0, { thick: 0.012 }), q(oval(5, 7.2, 1.3), SKIN, 0.001, { thick: 0.01 })); hand.position.set(2.8 * S, 13.6 * S, -0.004); const girl = k.group(lady, hand); girl.position.set(0, F + 0.006, 0.02);
        const plait = k.glue(...PW.range(20, (i) => k.at(k.cut(oval(0, 0, 0.0105, 0.0205), i % 2 ? '#f5c451' : '#e9ad35', { thick: 0.007, side: '#d99a28', fine: 5 }), i % 2 ? 0.007 : -0.007, -0.006 - i * 0.0222, i % 2 ? 0.001 : -0.001, 0, 0, i % 2 ? -0.62 : 0.62)), k.at(k.cut('M-.018 0L-.02 -.02L0 -.006L.02 -.02L.018 .012L0 0L-.018 .012Z', RED, { thick: 0.01 }), 0, -0.452, -0.001), k.at(k.cut('M-.008 0L-.015 -.045L0 -.036L.015 -.045L.008 0Z', '#f0b93f', { thick: 0.006 }), 0, -0.462, 0));
        const braid = k.group(plait); braid.position.set(0.045, F + 0.072, 0.193); braid.scale.y = 0.001; braid.visible = false;
        const f = flag(k, 0.1, 0.11, ROSE, GOLD); f.g.position.y = F + 0.61; k.pop(k.group(tower, f.g), X, Z, { to: 0.6 }); k.pop(k.group(rail, girl, braid), X, Z, { from: 0.45 }); k.lamp(X, F + 0.17, Z + 0.4, { size: 0.5, light: 0.42, bright: 0.24 });
        k.act((t) => { const u = PW.ease.inOut(clamp(min(t * 4.5, (1 - t) * 4.5), 0, 1)), b = PW.ease.inOut(clamp(min((t - 0.2) * 4, (0.86 - t) * 5), 0, 1)); girl.position.z = 0.02 + 0.095 * u; hand.rotation.z = u * (0.25 + 0.45 * sin(t * PI * 8)); braid.visible = b > 0.002; braid.scale.y = max(0.001, b); f.cloth.rotation.y = 0.6 * wave(t, 3); }, 2.6);
      },
      /* 7 a knight on a white horse */
      (k) => {
        const S = 0.0036, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z * S), t = (n, more) => ({ thick: n * S, ...more }), coat = '#fffaf2', far = '#e6dccf', mane = '#e9c47c', steel = '#b9c6d4';
        const leg = (pts, w, c, z) => { const [a, b, d] = pts, [x, y] = d; return k.glue(q(strip([[0, 0], [b[0] - a[0], b[1] - a[1]]], w, 7.4) + oval(b[0] - a[0], b[1] - a[1], 4) + strip([[b[0] - a[0], b[1] - a[1]], [x - a[0], y - a[1]]], 6.8, 5.6), c, 0, t(3)), q(sized('M-4 6H4L6.4 0H-4.6Z', 1, x - a[0], y - a[1] - 5), '#6a5a62', -0.3, t(3.6))); };
        const put = (g, x, y, z) => { g.position.set(x * S, y * S, z * S); return g; };
        const legs = [put(leg([[66, 46], [69, 25], [67, 5]], 14, far, 0), 66, 46, -11), put(leg([[26, 50], [22, 27], [29, 5]], 18, far, 0), 26, 50, -11), put(leg([[69, 47], [87, 35], [84, 15]], 15, coat, 0), 69, 47, 8), put(leg([[20, 54], [12, 28], [16, 5]], 24, coat, 0), 20, 54, 8)];
        const body = k.glue(q('M8 64C8 73 16 76 25 74C34 72 42 67 51 68C59 69 63 76 67 85C71 94 77 100 84 101C83 105 84 109 86.5 112C89.5 108 90.5 105 90 101C95 97 98 90 104 83C107 78 105 73 99 73C95 73 92 76 88 78C84 79 82 76 81 71C81 62 80 55 76 48C71 40 62 37 52 37C42 37 34 38 27 42C18 46 8 52 8 64Z', coat, -8, t(16, { side: '#eadfcf' })), q('M86 104C79 107 71 100 67 94C60 95 57 86 60 82C53 81 51 74 54 69L64 72C67 80 72 92 87 98C89 100 88 103 86 104Z', mane, 6, t(4)), q('M89 101C91.5 99 91 95.5 89 92.5C86.5 95 85 98 84 101Z', mane, 8.4, t(1.5)),
          q(oval(92, 90, 1.7, 2.1) + oval(101.5, 78, 1, 0.8) + strip(bend([98, 75], [96, 74.5], [94.5, 75.5], [93.5, 77.5]), 0.8), INK, 8.1, t(0.6)), q(strip([[97, 88], [92.5, 77]], 1.6) + strip([[85, 99], [94, 81]], 1.5) + strip(bend([94, 81], [86, 74], [72, 70], [58, 76]), 1.3), RED, 8.2, t(0.8)),
          q('M27 76C35 74 42 69 51 70C57 70.5 60 73 62 76C64 62 64 48 63 38C61 33 57 33 55 37C53 33 49 33 47 37C45 33 41 33 39 37C37 33 33 33 31 37C29 34 26 35 26 39C26 52 26 64 27 76Z', '#3f69b0', 8.2, t(1.6)), q('M26.4 45H63.6V41H26.2Z', GOLD, 9.9, t(0.6)), q(PW.range(3, (i) => { const x = 34 + i * 11, y = 55; return path(PW.range(10, (j) => { const a = PI / 2 + (j * PI) / 5, r = j % 2 ? 1.6 : 3.8; return [x + cos(a) * r, y + sin(a) * r]; })); }).join(''), GOLD, 9.9, t(0.6)));
        const tail = q('M2 2C-8 5 -20 0 -22 -14C-23 -24 -26 -32 -31 -36C-20 -40 -9 -32 -7 -20C-6 -12 -2 -8 4 -6Z', mane, 0, t(3)); put(tail, 9, 68, -2);
        const arm = k.glue(q(strip([[0, 0], [9, -10], [18, -7]], 7, 5.5) + oval(9, -10, 3.2), steel, 0, t(4)), q(oval(19, -6.6, 3.4), '#8898aa', -0.4, t(5)), q(rect(18, -40, 2.4, 112), WOOD, 1, t(2.4)), q('M20.4 70L46 63L20.4 54Z', RED, 1.4, t(1.2)), q(oval(27, 62.5, 2.2), GOLD, 2.7, t(0.6)), q('M16.6 71L19.2 82L21.8 71Z', '#dfe7ee', 0.4, t(3.4)));
        const man = k.glue(q(strip([[43, 73], [57, 62]], 12, 9) + oval(57, 62, 4.6) + strip([[57, 62], [53, 44]], 8, 6), steel, 10, t(4)), q('M48 45H56C62 45 64 40 63 39H48Z', '#8898aa', 9.8, t(4.6)), q('M33 71C31 84 34 97 42 100H51C58 97 59 84 55 71Z', steel, -5, t(11, { side: '#96a6b8' })), q('M35 71C34 83 36 93 41 97H51C56 93 57 83 54 71L49 69L44.5 72L40 69Z', '#d8483a', 6.2, t(1)),
          q('M34 113C33 122 40 127 47 127C55 127 60 121 59 113C59 104 54 99.5 47 99.5C39 99.5 34 104 34 113Z', steel, -5, t(11, { side: '#96a6b8' })), q('M39 113C39 119 43 121.5 49 121.500C55 121.5 57.5 118 57.5 112.500C57.5 106 54 102.6 48.5 102.600C42.5 102.6 39 106.5 39 113Z', SKIN, 6.2, t(1)), q(oval(46.6, 113, 1.2, 1.5) + oval(53.4, 113, 1.2, 1.5) + strip(bend([46.8, 108.4], [48.4, 106.6], [51.6, 106.6], [53.2, 108.4]), 1), INK, 7.3, t(0.5)), q(oval(43.4, 110, 1.7, 1.2) + oval(55.4, 110, 1.5, 1.2), '#ee9a87', 7.25, t(0.4)), q('M36 119C41 126 54 126 58 118.500L60 122C54 131 40 131 34 122Z', '#8898aa', 6, t(2.4)), q('M46 127C40 131 30 131 22 124C22 134 30 142 40 141C48 140 50 132 48.5 127Z', RED, -1.5, t(4)),
          q('M34 96H56C57 84 54 75 45 69C36 75 33 84 34 96Z', '#3f69b0', 11, t(2)), q('M36.5 93.500H53.500C54 84.5 51.5 77 45 72.300C38.5 77 36 84.5 36.5 93.500Z', '#f6d06a', 13.1, t(0.7)), q(heart(0.62, 45, 85), RED, 13.9, t(0.8)));
        const ride = k.group(body, tail, ...legs, k.at(arm, 48 * S, 92 * S, -10 * S), man), all = k.group(ride); k.pop(all, -0.83, 0.3, { to: 0.7, turn: 0.06 });
        k.act((t2) => { const w = wave(t2, 4), g = sin(t2 * PI) ** 2; all.position.x = 0.1 * g; ride.position.y = 0.014 * Math.abs(wave(t2, 4)); ride.rotation.z = 0.025 * w; legs.forEach((l, i) => { l.rotation.z = 0.42 * w * [1, -1, -0.8, 1][i]; }); tail.rotation.z = 0.25 * wave(t2, 3); }, 2.6);
      },
      /* 8 the round green dragon blows a paper heart */
      (k) => {
        const S = 0.0041, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z * S), t = (n, more) => ({ thick: n * S, ...more }), G = '#5bb06a', G2 = '#499a5b', G3 = '#7cc682', B = '#fbe6a6', O = '#ef8f47';
        const spikes = (pts, h) => pts.slice(1).map((p, i) => { const o = pts[i], dx = p[0] - o[0], dy = p[1] - o[1], l = hypot(dx, dy); return path([o, [(o[0] + p[0]) / 2 - (dy / l) * h, (o[1] + p[1]) / 2 + (dx / l) * h], p]); }).join('');
        const tail = k.glue(q(strip(bend([0, 4], [28, -6], [46, 4], [40, 30], 14), 21, 5), G2, 0, t(9, { side: G2 })), q('M38 27C28 34 28 46 40 52C52 46 52 34 43 27Z', O, 1, t(7)), q(spikes([[8, 12], [17, 10.5], [25, 10.5], [31, 14], [35, 21]].reverse().map(([x, y]) => [x, y]), -7), O, 3, t(3)));
        const body = k.glue(q('M28 0C12 6 8 30 19 46C25 55 24 62 20 72C19 88 44 88 46 75C47 63 57 60 68 53C88 42 98 20 90 0Z', G, -14, t(28, { side: G2 })), q('M30 1C18 8 14 28 23 43C28 53 28 62 24 73C30 76 36 74 37 67C39 55 43 46 43 33C43 19 41 8 36 1Z', B, 14.1, t(0.9)), q([[17.6, 41, 19], [18.6, 42.8, 29], [23.5, 41.5, 39], [27, 38.5, 49], [27, 36.6, 59]].map(([a, b, y]) => strip(bend([a, y], [a + 6, y - 2.4], [b - 6, y - 2.4], [b, y]), 1)).join(''), '#e6c67c', 15.1, t(0.4)),
          q(spikes([[45, 84], [47, 74], [53, 65], [63, 58], [74, 50], [83, 39], [89, 26]], 9), O, -2, t(4)), q('M52 14C52 29 82 32 86 14C88 4 82 0 74 0H60C54 2 52 8 52 14Z', G3, 14.2, t(5, { side: G })), q('M38 0C32 1 32 11 41 12C52 13 64 12 70 7L70 0Z', G3, 15.6, t(5.4, { side: G })), q('M34.5 0C32 3 33 7 36.5 7.500C39 5.5 39 2 38.5 0ZM41 0C39 3 40 7.5 43.5 8C46 6 46 2 45.5 0Z', '#fffaf0', 21.1, t(0.8)));
        const arm = k.glue(q(path([[-18, -9.5], [-25, -8], [-19, -5]]) + path([[-19, -6], [-26, -2.8], [-19, -2]]) + path([[-18.5, -3], [-23.5, 2], [-16, 1]]), '#fffaf0', 0.6, t(3)), q(strip(bend([0, 0], [-4, -6], [-11, -8], [-17, -4]), 9.5, 7.5) + oval(-16.6, -4, 4.6), G3, 0, t(5, { side: G }))); arm.position.set(38 * S, 45 * S, 14.5 * S);
        const wing = (z, c, c2) => k.glue(q('M0 0C0 20 6 36 22 46C22 38 26 33 33 31C27 27 26 20 29 14C22 14 17 8 14 -2Z', c, 0, t(2)), q(strip(bend([1, 0], [1, 18], [8, 34], [22, 46]), 4.5, 2.5) + strip([[2, 4], [18, 22], [32, 31]], 2.6, 1.5) + strip([[4, 1], [16, 9], [28, 14]], 2.6, 1.5), c2, 1.9, t(1.8))), w1 = wing(0, '#f9b872', G2), w2 = wing(0, '#e9a25d', G2); w1.position.set(56 * S, 52 * S, 9 * S); w2.position.set(50 * S, 55 * S, -9 * S); w1.rotation.y = -0.35; w2.rotation.y = 0.35;
        const head = k.glue(q('M15 -10C22 2 20 24 4 29C-9 32 -18 26 -21 17C-32 18 -44 13 -44 2C-44 -8 -32 -13 -19 -12C-8 -14 6 -18 15 -10Z', G, -12, t(24, { side: G2 })), q('M-43.5 -1C-34 -6 -22 -7 -12 -5C-6 -4 -2 -1 0 4C-1 -4 -4 -13 -14 -13C-30 -14 -42 -10 -43.5 -1Z', G3, 12.1, t(1)), q(strip(bend([-43, -1.5], [-32, -6.5], [-18, -7.5], [-3, 2]), 1.5), '#33533f', 13.2, t(0.5)), q(oval(-37, 8, 1.9, 2.3), '#33533f', 12.1, t(0.6)), q(oval(-7, 14, 7.2, 8.2), '#fffdf6', 12.1, t(1)), q(oval(-9, 13.5, 4, 5), INK, 13.2, t(0.6)), q(oval(-10.5, 15.8, 1.5), '#ffffff', 13.9, t(0.4)), q(oval(5.4, 5, 3.6, 2.6), '#f3a08d', 12.1, t(0.5)),
          q('M1 27C0 36 5 43 12 45C12 38 12 32 10 26ZM-9 30C-11 37 -8 44 -2 47C-1 41 -1 35 -2 30Z', '#fff0cf', -3, t(6)), q('M14 14C24 22 34 22 38 16C34 14 33 11 34 8C29 9 26 6 26 2C21 5 16 4 13 1Z', O, 4, t(3)), q(spikes([[2, 30], [10, 27], [16, 20], [19, 11]].reverse(), -8), O, -4, t(4))); head.position.set(31 * S, 82 * S, 0);
        const breath = k.group(k.glue(k.cut(heart(0.0048), '#e5577a', { thick: 0.012 }), k.at(k.cut(heart(0.0028, -0.002, 0.004), '#f58fa6', { thick: 0.003 }), 0, 0, 0.012))), puffs = [[-0.02, -0.02, 1], [0.03, -0.05, 0.75]].map(([x, y, s]) => { const g = k.cut(wool(0, 0, 0.034 * s, 0.026 * s, 7, 0.4), '#ffffff', { thick: 0.008 }); g.userData.at = [x, y]; return g; }), smoke = k.group(breath, ...puffs); smoke.visible = false;
        const all = k.group(body, k.at(tail, 82 * S, 3 * S, -4 * S), arm, w1, w2, head, smoke); k.pop(all, 0.5, 0.24, { to: 0.75, turn: 0.05 }); k.move((u) => { for (const [w, s] of [[w1, 1], [w2, 1]]) w.scale.set(s, max(0.01, u), 1); }, 0.6, 1);
        k.act((u) => {
          const up = PW.ease.inOut(clamp(min(u * 4.5, (1 - u) * 4), 0, 1)), f = clamp((u - 0.24) / 0.6, 0, 1), b = f > 0 && f < 1 ? sin(min(1, f * 1.7) * PI * 0.5) * (1 - PW.ease.inOut(clamp((f - 0.78) / 0.22, 0, 1))) : 0; head.rotation.z = -0.42 * up; w1.rotation.z = 0.28 * wave(u, 3); w2.rotation.z = 0.28 * wave(u, 3); tail.rotation.z = 0.08 * wave(u, 2);
          smoke.visible = b > 0.003; smoke.position.set((-22 - 14 * f) * S, (100 + 52 * f) * S, 0.03); breath.scale.setScalar(max(0.001, b)); breath.rotation.z = 0.25 * sin(f * 9); puffs.forEach((p, i) => { p.scale.setScalar(max(0.001, b * (1 - f * 0.6))); p.position.set(p.userData.at[0] + 0.06 * f * (i ? 1 : -1), p.userData.at[1] - 0.05, -0.012); });
        }, 2.6);
      },
      /* 9 the pond with two swans and a stone bridge */
      (k) => {
        const X = 0.26, Z = 0.66, shore = 'M-.46 0C-.47 -.1 -.3 -.15 -.1 -.14C.08 -.16 .34 -.15 .44 -.07C.52 0 .42 .1 .28 .11C.2 .12 .13 .16 .11 .24V.3H-.11V.24C-.13 .16 -.2 .13 -.3 .12C-.4 .11 -.46 .07 -.46 0Z', ring = (x, y, r) => strip(PW.range(17, (i) => [x + cos((i / 16) * 2 * PI) * r, y + sin((i / 16) * 2 * PI) * r * 0.5]), 0.007);
        lying(k, X, Z, 0, 0.4, k.cut(shore, '#d6cfa0', { thick: 0.005 }), k.at(k.cut(sized(shore, [0.93, 0.9], 0, -0.002), WATER, { thick: 0.004 }), 0, 0, 0.0035), k.at(k.cut(ring(-0.16, -0.02, 0.13) + ring(0.16, -0.02, 0.13) + ring(0, -0.04, 0.05), '#a4dbe6', { thick: 0.002 }), 0, 0, 0.0075), k.at(k.cut(oval(-0.33, 0.04, 0.045, 0.032) + oval(0.25, -0.082, 0.045, 0.032) + oval(0.35, 0.03, 0.04, 0.028), '#5fa36a', { thick: 0.003 }), 0, 0, 0.008));
        // the bridge: a wall with an arch in front and one behind, the way between them
        const hump = (h) => `M-.34 0C-.24 .01 -.17 ${num(h)} 0 ${num(h)}C.17 ${num(h)} .24 .01 .34 0H.12C.12 .13 -.12 .13 -.12 0Z`, stones = PW.range(9, (i) => { const a = PI * ((i + 0.5) / 9), p = (r, w) => [cos(w) * r * 1.02, sin(w) * r * 0.86]; return path([p(0.123, a - 0.14), p(0.152, a - 0.14), p(0.152, a + 0.14), p(0.123, a + 0.14)]); }).join('');
        const rail = (z, s) => [k.at(k.cut(hump(0.176), '#cdc3d6', { thick: 0.022, side: '#b9adc6' }), 0, 0, z - 0.011), k.at(k.cut(stones, '#a99cb9', { thick: 0.004 }), 0, 0, z + (s > 0 ? 0.0112 : -0.0152)), k.at(k.cut(strip(bend([-0.3, 0.022], [-0.17, 0.05], [-0.13, 0.177], [0, 0.18], 8).concat(bend([0, 0.18], [0.13, 0.177], [0.17, 0.05], [0.3, 0.022], 8).slice(1)), 0.016), '#e4dcec', { thick: 0.032 }), 0, 0, z - 0.016)];
        const bridge = k.glue(...rail(0.07, 1), ...rail(-0.07, -1), k.at(k.cut(hump(0.148), '#ecdfb8', { thick: 0.13, side: '#e6d6ab' }), 0, 0, -0.065), k.at(k.cut([[-0.2, 0.045], [0.17, 0.05], [-0.15, 0.09], [0.13, 0.1], [-0.24, 0.02], [0.21, 0.02]].map(([x, y]) => rect(x, y, 0.03, 0.013)).join(''), '#b1a5c0', { thick: 0.0025 }), 0, 0, 0.0812));
        k.pop(bridge, X, 0.42, { from: 0.15, to: 0.6 });
        // water lilies on two leaves, tulips on the shore
        const petals = (list, s) => list.map((a) => path([...bend([0, 0], [-14, 14], [-12, 34], [0, 46], 6), ...bend([0, 46], [12, 34], [14, 14], [0, 0], 6).slice(1, -1)].map(([x, y]) => [(x * cos(a) - y * sin(a)) * s, (x * sin(a) + y * cos(a)) * s]))).join('');
        for (const [x, z, s] of [[-0.075, 0.628, 0.00095], [0.512, 0.746, 0.00105]]) k.pop(k.glue(k.cut(petals([1.25, 0.65, -0.65, -1.25], s), '#f08fa6', { thick: 0.004 }), k.at(k.cut(petals([0, 0.42, -0.42], s * 0.86), '#fbc3ce', { thick: 0.004 }), 0, 0, 0.008, 0, 0.2)), x, z, { y: 0.006, from: 0.72 });
        k.pop(k.glue(k.at(tulip(k, 0.115, '#f0b93f', '#fadb83'), -0.06, 0, 0, 0.2, 0, 0.08), k.at(tulip(k, 0.13, '#e2574a', '#f3877a'), 0, 0, 0.015), k.at(tulip(k, 0.11, '#ee8ba8', '#f9c1cf'), 0.056, 0, -0.01, -0.3, 0, -0.08)), 0.665, 0.81, { from: 0.7 });
        const S = 0.0031, q = (d, c, z, o = {}) => k.at(k.cut(sized(d, S), c, o), 0, 0, z * S), t = (n, more) => ({ thick: n * S, ...more });
        const swan = (s) => { const neck = k.glue(q(strip([...bend([-3, -2], [-22, 14], [-32, 34], [-22, 50], 9), ...bend([-22, 50], [-16, 60], [-4, 58], [1, 47], 7).slice(1)], 11, 7.5) + oval(0.5, 48, 6, 5.2), '#ffffff', 0, t(6, { side: '#e8e6ee' })), q('M2 51L12 41C10 38 5 39 -1 43Z', '#ef8b36', 0.6, t(4.8)), q('M0.5 51.800C3 52 5.2 49.5 5.8 47L3 44.500L1 47.500Z', INK, 6.1, t(0.8)), q(oval(-2.6, 49.6, 1.3, 1.5), INK, 6.2, t(0.8)));
          const body2 = k.glue(q('M0 4C2 14 -4 24 -16 24C-26 23 -34 22 -44 26C-54 30 -62 38 -72 42C-74 28 -68 6 -52 0H-8C-4 0 -1 1 0 4Z', '#ffffff', -9, t(18, { side: '#e8e6ee' })), q('M-15 15C-22 26 -36 30 -48 34C-56 38 -62 44 -70 50C-72 40 -68 32 -62 26C-64 26 -66 24 -64 20C-60 10 -48 6 -36 6C-26 6 -17 9 -15 15Z', '#f3f1f6', 9.4, t(2.4)), q(strip(bend([-24, 14], [-36, 20], [-48, 22], [-60, 32]), 1.2) + strip(bend([-28, 10], [-40, 13], [-50, 14], [-61, 21]), 1.2), '#d9d6e4', 11.9, t(0.6)));
          neck.position.set(-10 * S, 12 * S, -3 * S); const g = k.group(body2, neck), h = k.group(g); g.scale.x = s; return { h, neck, s }; };
        const swans = [swan(1), swan(-1)]; swans.forEach((w, i) => k.pop(w.h, X, Z + 0.02 + i * 0.004, { y: 0.006, from: 0.45 + i * 0.15, to: 0.8 + i * 0.18 }));
        swans.forEach(({ h, s }) => { h.position.x = 0; h.children[0].position.x = -s * 0.004; });
        k.act((u) => { const g = sin(u * PI) ** 2; swans.forEach(({ h, neck, s }) => { h.position.x = -s * 0.085 * g; neck.rotation.z = 0.16 * wave(u, 1.5) * g; h.rotation.z = 0.02 * wave(u, 3); }); }, 2.6);
      },
      /* 10 two striped tents, torches, and paper lanterns that float over everything */
      (k) => {
        const n = 14, tent = (c, c2, flagC) => {
          const hang = PW.range(n, (i) => { const a = ((i + 0.5) / n) * 2 * PI, d = 0.212 * cos(PI / n), w = 0.212 * sin(PI / n); return k.at(k.cut(`M${num(-w)} .012H${num(w)}V-.022C${num(w * 0.6)} -.052 ${num(-w * 0.6)} -.052 ${num(-w)} -.022Z`, i % 2 ? c : c2, { thick: 0.004 }), cos(a) * d, 0.262, sin(a) * d, PI / 2 - a); });
          const all = k.glue(k.lathe([[0.19, 0], [0.184, 0.26]], n, (i) => (i === 0 || i === 1 || i === n - 1 ? null : i % 2 ? c : c2)), k.lathe([[0.216, 0.268], [0.12, 0.37], [0.05, 0.475], [0.001, 0.53]], n, (i) => (i % 2 ? c : c2)), ...hang, k.at(k.cut(rect(-0.12, 0, 0.24, 0.26), '#6b4450', { thick: 0.003, glow: '#ff9c3a' }), 0, 0, 0.02),
            k.at(k.cut(['', 1].map((m) => sized('M0 26.5H12.2V0H8C8.8 6 9.7 10 9.7 12.500C6.5 15.5 2.6 19.5 0 26.500Z', [m ? -0.01 : 0.01, 0.01])).join(''), c, { thick: 0.005 }), 0, 0, 0.156), k.at(k.cut(rect(-0.121, 0.117, 0.03, 0.013) + rect(0.091, 0.117, 0.03, 0.013), GOLD, { thick: 0.008 }), 0, 0, 0.1555));
          const f = flag(k, 0.11, 0.11, flagC, GOLD); f.g.position.y = 0.515; return { g: k.group(all, f.g), cloth: f.cloth }; };
        const a = tent('#d8483a', '#fff6e6', '#3f69b0'), b = tent('#3f69b0', '#fff6e6', '#d8483a'); k.pop(a.g, -1.16, 0.42, { to: 0.5, turn: 0.3 }); k.pop(b.g, 1.17, 0.42, { from: 0.12, to: 0.62, turn: -0.3 });
        k.pop(k.glue(k.at(tulip(k, 0.1, '#ee8ba8', '#f9c1cf'), -0.065, 0, 0, 0.3, 0, 0.08), k.at(tulip(k, 0.115, '#f0b93f', '#fadb83'), 0, 0, 0.02), k.at(tulip(k, 0.1, '#e2574a', '#f3877a'), 0.062, 0, -0.01, -0.2, 0, -0.08)), -0.61, 0.82, { from: 0.4, to: 0.85 });
        const torch = () => { const fire = k.glue(k.cut(sized('M0 0C-11 4 -13 16 -7 24C-6 20 -4 18 -2 18C-5 28 0 36 6 42C5 34 14 26 12 14C11 6 6 1 0 0Z', 0.0021), '#f59a3c', { thick: 0.008, glow: '#ff8b2b' }), k.at(k.cut(sized('M0 2C-6 5 -7 12 -3 17C0 14 1 20 3 25C6 19 8 14 6 8C5 4 3 2 0 2Z', 0.0021), '#ffd85e', { thick: 0.004, glow: '#ffd24f' }), 0, 0, 0.008)); fire.position.y = 0.335; return { g: k.group(k.glue(k.stick(0, 0, 0, 0, 0.3, 0, 0.009, DWOOD), k.lathe([[0.01, 0.285], [0.034, 0.335], [0.03, 0.34], [0.001, 0.325]], 8, '#5c5566')), fire), fire }; };
        const fires = [[-0.86, 0.7], [0.9, 0.7]].map(([x, z], i) => { const q = torch(); k.pop(q.g, x, z, { from: 0.3 + i * 0.1, to: 0.7 + i * 0.1 }); k.lamp(x, 0.38, z + 0.06, { size: 0.6, light: i ? 0.6 : 0, color: '#ff9a3a' }); return q.fire; }); k.lamp(-0.88, 0.62, 0.52, { size: 0.01, bright: 0, light: 0.85, color: '#ffa649' });
        // the lanterns hang on threads
        const lantern = (c, glow) => k.glue(k.lathe([[0.034, 0], [0.05, 0.016], [0.058, 0.1], [0.03, 0.128], [0.001, 0.132]], 6, c, { glow }), k.lathe([[0.03, -0.006], [0.036, 0], [0.036, 0.006]], 6, DWOOD));
        const paper = [['#ffe9b0', '#ffc65a'], ['#f9c3c4', '#ff8f7f'], ['#ffd0a6', '#ff9d4c']], air = [[-1.33, -0.42, [[1.2, 0.85, 2]]], [-0.36, -0.2, [[1.27, 0.95, 0], [0.84, 0.8, 2]]], [0.22, -0.15, [[1.36, 0.9, 1], [0.93, 0.82, 0]]], [0.63, 0, [[1, 1.05, 2]]], [1.32, -0.3, [[1.36, 0.85, 0], [0.95, 0.95, 1]]]].map(([x, z, list], i) => {
          const g = k.group(), y0 = list[0][0]; list.forEach(([y, s, c], j) => { const l = lantern(...paper[c]); l.scale.setScalar(s); l.position.y = y - y0; g.add(l); if (j) g.add(k.thread(0, y - y0 + 0.13 * s, 0, 0, 0, 0)); k.lamp(0, y - y0 + 0.05, 0.05, { on: g, size: 0.42, light: 0, color: paper[c][1], bright: 0.55 }); });
          return { h: k.hang(g, x, y0, z, { top: 0.13 * list[0][1], from: 0.45 + i * 0.05, to: 0.78 + i * 0.05 }), y: y0, x };
        });
        // their light falls on the swans and the dragon from the front
        k.lamp(0.12, 0.62, 0.92, { size: 0.01, bright: 0, light: 0.7, color: '#ffb457' });
        k.act((t) => { air.forEach(({ h, y, x }, i) => { h.position.y = y + 0.08 * sin(clamp(t * 1.2 - i * 0.04, 0, 1) * PI); h.position.x = x + 0.02 * wave(t, 1 + (i % 2)); }); for (const c of [a.cloth, b.cloth]) c.rotation.y = 0.6 * wave(t, 3); fires.forEach((f, i) => { f.scale.y = 1 + 0.14 * wave(t, 4 + i); f.rotation.z = 0.12 * wave(t, 3); }); }, 2.6);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

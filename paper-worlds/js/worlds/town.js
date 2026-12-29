/* The town: an old market square with a clock tower, a tram, and the child's own picture on the painter's easel. */
(function (PW) {
  'use strict';
  const INK = '#2f2d4f', PLUM = '#57497c', CREAM = '#fbeed3', RED = '#d4533d', GOLD = '#efb24a', TEAL = '#4a9a94', BLUE = '#4f77b6', WOOD = '#a5653c', STONE = '#f0d8ab', SKIN = '#f4caa6', GLOW = '#ffc24a';
  /* outlines: a round one, a rectangle and a window with a round top (x, y: lower left corner), a straight bar */
  const dot = (r, x = 0, y = 0) => `M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}Z`;
  const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
  const arch = (x, y, w, h) => `M${x} ${y}h${w}v${h - w / 2}q0 ${w * 0.5} ${-w / 2} ${w * 0.5}q${-w / 2} 0 ${-w / 2} ${-w * 0.5}Z`;
  const bar = (x1, y1, x2, y2, b) => { const l = Math.hypot(x2 - x1, y2 - y1), p = ((y2 - y1) / l) * b * 0.5, q = ((x2 - x1) / l) * b * 0.5; return `M${x1 - p} ${y1 + q}L${x1 + p} ${y1 - q}L${x2 + p} ${y2 - q}L${x2 - p} ${y2 + q}Z`; };
  const blink = (t) => Math.sin(t * Math.PI) ** 2;       // softly there and back again

  /** glues parts together: all plain papers become one mesh that carries the colours in its corners, only glowing papers stay apart. So many small details are easy to draw. */
  let mixed = null;
  function glue(k, ...parts) {
    const T = k.T, all = k.group(parts.flat(9)), by = new Map(), v = new T.Vector3(), nm = new T.Matrix3(), out = new T.Group(); all.updateMatrixWorld(true);
    all.traverse((m) => {
      if (!m.isMesh) return; const { index: I, groups, attributes: { position: P, normal: N, uv: U } } = m.geometry, many = Array.isArray(m.material), flip = m.matrixWorld.determinant() < 0; nm.getNormalMatrix(m.matrixWorld);
      for (const q of many ? groups : [{ start: 0, count: (I || P).count }]) {
        const mat = many ? m.material[q.materialIndex] : m.material, own = mat.userData.glow || !mat.bumpMap, key = (own ? mat.uuid : '') + m.castShadow, c = mat.color; if (!own && !mixed) { mixed = mat.clone(); mixed.color.set('#fff'); mixed.vertexColors = true; }
        if (!by.has(key)) by.set(key, { mat: own ? mat : mixed, cast: m.castShadow, own, p: [], n: [], u: [], c: [] }); const b = by.get(key);
        for (let i = 0; i < q.count; i++) { const j = q.start + i + (flip ? [0, 1, -1][i % 3] : 0), a = I ? I.getX(j) : j; v.fromBufferAttribute(P, a).applyMatrix4(m.matrixWorld); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, a).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U.getX(a), U.getY(a)); b.c.push(c.r, c.g, c.b); }
      }
    });
    for (const b of by.values()) { const g = new T.BufferGeometry(), put = (name, a, n) => g.setAttribute(name, new T.Float32BufferAttribute(a, n)); put('position', b.p, 3); put('normal', b.n, 3); put('uv', b.u, 2); if (!b.own) put('color', b.c, 3); const m = new T.Mesh(g, b.mat); m.castShadow = b.cast; m.receiveShadow = true; out.add(m); }
    return out;
  }
  /** the sun and moon of the engine, glued */
  const sunmoon = (k, ...o) => { for (const g of [...k.sunmoon(...o).children]) g.add(glue(k, [...g.children])); };
  /** a cut-out of one paper only, for small things */
  const bit = (k, d, color, thick = 0.006, o = {}) => k.cut(d, color, { thick, side: color, ...o });
  /** windows that shine in the evening: a list of [x, y, w, h], x is the middle, y the lower edge */
  function windows(k, list, o = {}) {
    const f = o.f || 0.007, shape = o.round ? arch : rect, pane = list.map(([x, y, w, h]) => shape(x - w / 2, y, w, h)).join('');
    const out = list.map(([x, y, w, h]) => shape(x - w / 2 - f, y - f, w + 2 * f, h + 2 * f)).join(''), cross = list.map(([x, y, w, h]) => rect(x - 0.0025, y, 0.005, h) + rect(x - w / 2, y + h * 0.52, w, 0.005)).join('');
    const glass = bit(k, pane, '#7896bd', 0.003, { glow: '#ffb23c' }), base = new k.T.Color('#7896bd'); k.night((n) => glass.material[0].color.copy(base).multiplyScalar(1 - 0.8 * n));   // no blue in the warm light
    return k.group(glass, bit(k, out + (o.plain ? '' : cross), o.frame || CREAM, 0.01, { holes: pane }));
  }
  /** far roofs in one line from left to right: [kind, width, height of the wall] */
  function roofs(list, W = 2.72) {
    const s = W / list.reduce((a, q) => a + q[1], 0); let x = -W / 2, d = `M${x} 0`, win = ''; const r = PW.random(5), seat = [];
    for (const [q, w0, h] of list) {
      const w = w0 * s, m = x + w / 2, e = x + w, a = w / 7;
      if (q === 'gable') d += `V${h}L${m} ${h + w * 0.7}L${e} ${h}`;
      if (q === 'steps') d += `V${h + a}h${a}v${a}h${a}v${a}h${a}v${a}h${a}v${-a}h${a}v${-a}h${a}v${-a}h${a}V${h}`;
      if (q === 'long') seat.push([m, h + w * 0.3]);
      if (q === 'long') d += `V${h}L${x + a} ${h + w * 0.3}H${m}v${a * 0.7}h${a * 0.8}v${-a * 0.7}H${e - a}L${e} ${h}`;
      if (q === 'spire') d += `V${h}h${-a * 0.6}v${a * 0.5}h${a * 0.9}L${m - a * 0.35} ${h + w * 2}L${m} ${h + w * 2.7}L${m + a * 0.35} ${h + w * 2}L${e - a * 0.3} ${h + a * 0.5}h${a * 0.9}v${-a * 0.5}h${-a * 0.6}`;
      if (q === 'onion') d += `V${h}h${-a * 0.4}v${a * 0.5}h${a * 0.4}C${x - a} ${h + w * 0.5} ${m - a} ${h + w * 0.8} ${m - a * 0.4} ${h + w * 1.15}L${m} ${h + w * 1.8}L${m + a * 0.4} ${h + w * 1.15}C${m + a} ${h + w * 0.8} ${e + a} ${h + w * 0.5} ${e} ${h + a * 0.5}h${a * 0.4}v${-a * 0.5}h${-a * 0.4}`;
      if (q === 'dome') d += `V${h}C${x} ${h + w * 0.42} ${m - a * 1.6} ${h + w * 0.52} ${m - a * 0.6} ${h + w * 0.54}v${a * 0.8}h${a * 0.25}L${m} ${h + w * 0.95}L${m + a * 0.35} ${h + w * 0.54 + a * 0.8}h${a * 0.25}v${-a * 0.8}C${m + a * 1.6} ${h + w * 0.52} ${e} ${h + w * 0.42} ${e} ${h}`;
      const n = w > 0.19 ? 3 : w > 0.15 ? 2 : 1; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) if (r.chance(0.55)) win += rect(x + (w * (i + 0.5)) / n - 0.009, h - 0.055 - j * 0.085, 0.018, 0.03);
      x = e;
    }
    return [d + 'V0Z', win, seat];
  }
  /** a small bird, looking to the left; its middle is between its feet */
  function pigeon(k, color, wing) {
    const w = bit(k, 'M-.018 .04C-.002 .052 .022 .044 .05 .022C.026 .012 -.004 .014 -.018 .04Z', wing, 0.005); w.position.z = 0.013;
    return k.group(k.cut('M-.056 .062L-.043 .068C-.036 .082 -.016 .08 -.012 .062C-.006 .05 .02 .046 .036 .032L.074 .02L.07 .012L.032 .014C.018 .004 -.016 .004 -.026 .02C-.034 .032 -.032 .046 -.04 .056Z', color, { thick: 0.012 }), w, bit(k, dot(0.0045, -0.028, 0.067), INK, 0.004).translateZ(0.012), k.stick(-0.006, 0, 0.006, -0.004, 0.012, 0.006, 0.002, RED), k.stick(0.01, 0, 0.006, 0.008, 0.012, 0.006, 0.002, RED));
  }

  PW.worlds.town = {
    desk: '#3d3f73', nightDesk: '#24264f', cover: '#c04a3a',
    ground: '#e9dccb', sky: '#fbccc0', nightSky: '#2b2f66',
    printGround(g, w, h, c) {
      const r = PW.random(3); g.lineWidth = 0.008; g.lineJoin = 'round';
      for (let j = 0, y = 0; y < h; j++) { const q = 0.075 + j * 0.0035; for (let x = -r.f() * 0.2; x < w;) { const b = q * (1.5 + r.f() * 0.8); g.fillStyle = c(['#e4d5c2', '#eee3d4', '#e9dccb'][r.int(0, 2)]); g.beginPath(); g.roundRect(x + 0.006, y + 0.006, b - 0.012, q - 0.012, 0.018); g.fill(); g.strokeStyle = c('#dccbb6'); g.stroke(); x += b; } y += q; }
    },
    printSky(g, w, h, c, tone = '#fddfd4') {
      const cloud = (x, y, s) => { g.beginPath(); g.moveTo(x - 0.5 * s, y); g.bezierCurveTo(x - 0.62 * s, y - 0.16 * s, x - 0.4 * s, y - 0.24 * s, x - 0.3 * s, y - 0.16 * s); g.bezierCurveTo(x - 0.22 * s, y - 0.36 * s, x + 0.06 * s, y - 0.34 * s, x + 0.1 * s, y - 0.18 * s); g.bezierCurveTo(x + 0.24 * s, y - 0.28 * s, x + 0.4 * s, y - 0.18 * s, x + 0.36 * s, y - 0.09 * s); g.bezierCurveTo(x + 0.48 * s, y - 0.1 * s, x + 0.52 * s, y, x + 0.44 * s, y); g.closePath(); g.fill(); };
      g.fillStyle = c(tone); cloud(0.55, 0.52, 0.62); cloud(1.55, 0.34, 0.5); cloud(2.5, 0.62, 0.7);
    },
    printNight(g, w, h, c) { const r = PW.random(12); for (let i = 0; i < 60; i++) { g.fillStyle = c(i % 5 ? '#fff6dc' : '#ffd98a'); g.beginPath(); g.arc(r.f() * w, r.f() * h * 0.62, r.f() * 0.009 + 0.004, 0, 7); g.fill(); } PW.worlds.town.printSky(g, w, h, c, '#3a3f7d'); },
    pieces: [
      /* 1 the town far away: roofs and church towers in two pale layers; touched, some birds fly around the towers */
      (k) => {
        const far = roofs([['long', 0.3, 0.68], ['spire', 0.12, 0.84], ['gable', 0.2, 0.7], ['long', 0.32, 0.74], ['onion', 0.13, 0.9], ['steps', 0.2, 0.72], ['gable', 0.18, 0.76], ['dome', 0.3, 0.72], ['spire', 0.1, 0.84], ['gable', 0.17, 0.74], ['spire', 0.1, 0.84], ['steps', 0.2, 0.66], ['long', 0.3, 0.62]]);
        const near = roofs([['gable', 0.22, 0.5], ['steps', 0.2, 0.54], ['long', 0.34, 0.46], ['gable', 0.19, 0.56], ['steps', 0.21, 0.5], ['long', 0.3, 0.46], ['gable', 0.2, 0.54], ['steps', 0.2, 0.46], ['spire', 0.11, 0.56], ['long', 0.32, 0.4], ['gable', 0.2, 0.46], ['steps', 0.2, 0.42]]);
        k.pop(glue(k, k.cut(far[0], '#ecaea6'), bit(k, far[1], '#d9938f', 0.003, { glow: '#e8a860' }).translateZ(0.012)), 0, -0.9, { to: 0.7 });
        k.pop(glue(k, k.cut(near[0], '#cf8a99'), bit(k, near[1], '#ad6f88', 0.003, { glow: GLOW }).translateZ(0.012)), 0, -0.79, { from: 0.25, to: 0.9 });
        const [sx, sy] = far[2][1], flock = [[-0.07, 0], [0.0, 0.12], [0.055, 0.24]].map(([a, d], i) => {
          const wing = k.group(bit(k, 'M-.01 0C-.004 .02 .012 .03 .03 .034C.026 .02 .02 .008 .012 0Z', '#f7e4da', 0.004)), b = k.group(bit(k, 'M-.034 .021L-.026 .025C-.022 .034 -.01 .033 -.008 .022C.0 .018 .014 .014 .038 .012L.036 .006C.02 .0 -.012 -.004 -.018 .008Z', '#fbeee6', 0.006), wing); wing.position.set(0.004, 0.012, 0.007); wing.rotation.z = -1.1; b.scale.setScalar(1.5);
          k.slide(b, sx + a, sy + 0.012, -0.888, { dx: 0.5, dy: 0.4, from: 0.6 + i * 0.07, to: 0.9 + i * 0.05 }); return [b, d, wing]; });
        k.act((t, s) => flock.forEach(([b, d, wing]) => { const u = PW.ease.inOut(PW.clamp(t * 1.24 - d, 0, 1)), a = u * Math.PI * 2, on = u > 0 && u < 1; b.position.set((Math.cos(a) - 1) * 0.36, Math.sin(a) * 0.2 + (1 - Math.cos(a)) * 0.05, on ? 0.03 : 0); b.scale.x = Math.sin(a) < 0 ? -1.5 : 1.5; wing.rotation.z = on ? -0.3 + Math.sin(s * 22 + d * 20) * 0.7 : -1.1; }), 2.6);
      },
      /* 2 the sun, in the evening it turns round and is a moon */
      (k) => { sunmoon(k, 0.4, 1.34, -0.7, { r: 0.18, color: '#f6b23c', ray: '#f5bd52' }); },
      /* 3 four narrow houses; touched, they close and open their shutters like eyes */
      (k) => {
        const side = [[], []];
        const house = (n, x, z, w, h, r, front, wall, roof, door, shut, more) => {
          const c = w * 0.235, high = h > 0.45 ? [0.165, 0.29] : [0.165, 0.285], big = high.flatMap((y) => [[-c, y, 0.044, 0.068], [c, y, 0.044, 0.068]]), dx = n % 2 ? 0.055 : -0.055, F = 0.15;
          const leaf = (s) => big.map(([a, y]) => rect(a + s * 0.0415 - 0.0125, y - 0.004, 0.025, 0.076)).join('');
          const body = [k.house(w - 0.012, h, 0.26, wall, { roof, rise: r * 0.86, over: 0 }), k.at(k.cut(front(w + 0.026, h, r + 0.02), CREAM), 0, 0, 0.13), k.at(k.cut(front(w, h, r), wall), 0, 0, 0.138), k.at(k.box(0.042, r * 0.75, 0.042, roof), (n % 2 ? -1 : 1) * w * 0.27, h + r * 0.28, -0.02), k.at(k.box(0.054, 0.014, 0.054, INK), (n % 2 ? -1 : 1) * w * 0.27, h + r * 1.03, -0.02)];
          const trim = [k.at(windows(k, big), 0, 0, F), k.at(windows(k, [[-dx * 1.05, 0.05, 0.066, 0.066]]), 0, 0, F), k.at(windows(k, [[0, h + r * 0.1, 0.042, 0.062]], { round: 1 }), 0, 0, F), k.at(bit(k, rect(-w / 2, 0.137, w, 0.009), CREAM, 0.008), 0, 0, F), k.at(bit(k, arch(dx - 0.034, 0, 0.068, 0.122), CREAM, 0.008), 0, 0, F), k.at(bit(k, arch(dx - 0.026, 0, 0.052, 0.112), door, 0.012), 0, 0, F), k.at(bit(k, dot(0.0045, dx + 0.015, 0.05), GOLD, 0.004), 0, 0, F + 0.012), k.at(k.box(0.085, 0.012, 0.03, '#cdbfae'), dx, 0, F + 0.014)];
          const a = k.group(k.at(glue(k, bit(k, leaf(-1), shut)), 0, 0, F + 0.0115)), b = k.group(k.at(glue(k, bit(k, leaf(1), shut)), 0, 0, F + 0.0115)); side[0].push(a); side[1].push(b);
          k.pop(k.group(glue(k, body, trim, more ? k.at(k.group(...more(w, h, r)), 0, 0, F) : null), a, b), x, z, { from: n * 0.2, to: 0.4 + n * 0.2 });
        };
        const steps = (w, h, r) => { const a = w / 9, s = r / 5; let d = `M${-w / 2} 0h${w}V${h + s}`; for (let i = 0; i < 4; i++) d += `h${-a}v${s}`; d += `h${-a}`; for (let i = 0; i < 4; i++) d += `v${-s}h${-a}`; return d + 'Z'; };
        const point = (w, h, r) => `M${-w / 2} 0h${w}V${h}L0 ${h + r}L${-w / 2} ${h}Z`;
        const neck = (w, h, r) => `M${-w / 2} 0h${w}V${h}C${w * 0.48} ${h + r * 0.3} ${w * 0.25} ${h + r * 0.2} ${w * 0.25} ${h + r * 0.62}v${r * 0.16}h${w * 0.05}v${r * 0.06}Q0 ${h + r * 1.2} ${-w * 0.3} ${h + r * 0.84}v${-r * 0.06}h${w * 0.05}v${-r * 0.16}C${-w * 0.25} ${h + r * 0.2} ${-w * 0.48} ${h + r * 0.3} ${-w / 2} ${h}Z`;
        const flowers = (y, c) => (w) => [bit(k, [-1, 1].map((s) => rect(s * w * 0.235 - 0.034, y - 0.022, 0.068, 0.014)).join(''), WOOD, 0.024), bit(k, [-1, 1].map((s) => PW.range(5, (i) => dot(0.0085, s * w * 0.235 + (i - 2) * 0.0145, y - 0.003 + (i % 2) * 0.005)).join('')).join(''), c, 0.02)];
        house(0, -0.73, -0.5, 0.27, 0.48, 0.22, steps, BLUE, PLUM, RED, CREAM);
        house(1, -0.445, -0.47, 0.28, 0.43, 0.26, point, CREAM, '#b9483a', TEAL, TEAL, (w, h, r) => { const e = w / 2, B = 0.013; return [bit(k, [rect(-e, 0, B, h), rect(e - B, 0, B, h), rect(-e, 0.14, w, B), rect(-e, 0.262, w, B), rect(-e, h - 0.03, w, B), rect(-B / 2, 0.14, B, h - 0.17), bar(-e + 0.005, h - 0.004, 0, h + r - 0.01, B * 1.2), bar(e - 0.005, h - 0.004, 0, h + r - 0.01, B * 1.2), bar(-e + 0.03, h - 0.02, -0.035, h + 0.075, B), bar(e - 0.03, h - 0.02, 0.035, h + 0.075, B), rect(-0.05, h + 0.105, 0.1, B)].join(''), '#8a5038', 0.006)]; });
        house(2, -0.155, -0.52, 0.27, 0.53, 0.25, neck, RED, PLUM, BLUE, CREAM, (w) => flowers(0.165, '#f6c9b4')(w));
        house(3, 0.133, -0.48, 0.28, 0.45, 0.24, steps, GOLD, '#b9483a', PLUM, TEAL, (w) => flowers(0.165, RED)(w));
        k.lamp(-0.3, 0.2, -0.1, { size: 0.01, light: 0.4, bright: 0 });
        k.act((t) => { for (let i = 0; i < 4; i++) { const u = PW.clamp(t * 1.9 - i * 0.3, 0, 1), q = Math.min(1, Math.sin(u * Math.PI) * 1.5) * 0.0285; side[0][i].position.x = q; side[1][i].position.x = -q; } }, 2.6);
      },
      /* 4 the clock tower; touched, the hands turn around and the bell swings */
      (k) => {
        const x = -1.12, z = -0.5, W = 0.25, four = (f) => PW.range(4, (i) => k.at(k.group(f()), 0, 0, 0, (i * Math.PI) / 2)), dark = '#d8b47c';
        const edge = PW.range(8, (i) => { const b = i % 2 ? 0.038 : 0.024; return rect(-W / 2, 0.06 + i * 0.085, b, 0.05) + rect(W / 2 - b, 0.06 + i * 0.085, b, 0.05); }).join('');
        const body = glue(k, k.box(W, 0.76, W, STONE), k.box(0.29, 0.045, 0.29, dark), four(() => k.at(bit(k, edge, dark, 0.006), 0, 0, W / 2)), k.at(k.box(0.29, 0.024, 0.29, CREAM), 0, 0.455, 0), k.at(k.box(0.3, 0.028, 0.3, CREAM), 0, 0.742, 0),
          k.at(bit(k, arch(-0.063, 0, 0.126, 0.21), CREAM, 0.024), 0, 0, W / 2), k.at(bit(k, arch(-0.049, 0, 0.098, 0.194), WOOD, 0.029), 0, 0, W / 2), k.at(bit(k, rect(-0.002, 0, 0.004, 0.19) + dot(0.005, -0.012, 0.085) + dot(0.005, 0.012, 0.085), INK, 0.004), 0, 0, W / 2 + 0.029),
          k.at(windows(k, [[-0.05, 0.31, 0.034, 0.085], [0.05, 0.31, 0.034, 0.085]], { round: 1 }), 0, 0, W / 2), k.at(windows(k, [[0, 0.31, 0.04, 0.09], [0, 0.56, 0.04, 0.09]], { round: 1 }), W / 2, 0, 0, Math.PI / 2),
          k.at(bit(k, dot(0.108), GOLD, 0.014), 0, 0.603, W / 2), k.at(bit(k, dot(0.094), '#fff6dd', 0.004, { glow: '#ffd98c' }), 0, 0.603, W / 2 + 0.014), k.at(bit(k, PW.range(12, (i) => { const a = (i * Math.PI) / 6, q = i % 3 ? 0.076 : 0.068; return bar(Math.sin(a) * q, Math.cos(a) * q, Math.sin(a) * 0.086, Math.cos(a) * 0.086, i % 3 ? 0.006 : 0.01); }).join(''), INK, 0.004), 0, 0.603, W / 2 + 0.018));
        const hand = (l, b, q) => k.at(bit(k, `M${-b} -.016L${-b * 0.5} ${l}L0 ${l + b * 1.6}L${b * 0.5} ${l}L${b} -.016Z`, INK, 0.004), 0, 0.603, W / 2 + q), hour = hand(0.042, 0.0085, 0.023), minute = hand(0.068, 0.006, 0.028), h0 = 1.02, m0 = -1.05; hour.rotation.z = h0; minute.rotation.z = m0;
        k.pop(k.group(body, hour, minute, k.at(bit(k, dot(0.009), GOLD, 0.004), 0, 0.603, W / 2 + 0.032)), x, z, { to: 0.6 });
        const bell = k.group(k.at(glue(k, k.lathe([[0.05, -0.075], [0.042, -0.06], [0.03, -0.03], [0.024, -0.006], [0.001, 0]], 8, GOLD), k.at(k.lathe([[0.001, -0.012], [0.012, 0], [0.001, 0.012]], 6, INK), 0, -0.082, 0)), 0, 0, 0)); bell.position.y = 0.128;
        const loft = k.group(glue(k, four(() => k.at(k.cut(rect(-0.115, 0, 0.23, 0.16), STONE, { thick: 0.02, holes: arch(-0.08, 0.014, 0.16, 0.128) }), 0, 0, 0.095)), k.at(k.box(0.28, 0.022, 0.28, CREAM), 0, 0.158, 0)), bell); k.pop(loft, x, z, { y: 0.77, from: 0.35, to: 0.8 });
        const cone = (s) => k.lathe([[0.024, 0], [0.024, 0.02], [0.001, 0.09]], 4, s ? '#3d857f' : TEAL);
        const roof = glue(k, k.lathe([[0.205, 0], [0.125, 0.07], [0.07, 0.17], [0.001, 0.36]], 4, [TEAL, '#3d857f']), [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => k.at(cone(a > 0), a * 0.122, 0, b * 0.122)), k.at(k.lathe([[0.001, -0.016], [0.016, 0], [0.001, 0.016]], 7, GOLD), 0, 0.366, 0), k.stick(0, 0.36, 0, 0, 0.45, 0, 0.003, GOLD), k.at(bit(k, 'M-.05 .04L-.036 .046C-.03 .062 -.016 .06 -.012 .044C-.004 .03 .012 .03 .02 .044L.05 .066C.056 .04 .04 .012 .006 .008L.008 0H-.006L-.004 .008C-.022 .014 -.026 .026 -.034 .034Z', GOLD, 0.006), 0, 0.42, -0.003)); k.pop(roof, x, z, { y: 0.95, from: 0.5 });
        k.act((t) => { const q = PW.ease.inOut(t) * Math.PI * 2; hour.rotation.z = h0 - (t < 1 ? q : 0); minute.rotation.z = m0 - (t < 1 ? 2 * q : 0); bell.rotation.z = Math.sin(t * Math.PI * 6) * 0.4 * Math.sin(t * Math.PI); }, 2.6);
      },
      /* 5 the painter's easel at the market with the child's picture in a golden frame; touched, the pigeon hops */
      (k) => {
        const s = k.group(), wood = '#b87443'; const q = 0.42;
        const legs = glue(k, k.stick(-0.19, 0, 0.09, -0.045, 0.83, -0.03, 0.012, wood), k.stick(0.19, 0, 0.09, 0.045, 0.83, -0.03, 0.012, wood), k.stick(0, 0.8, -0.04, 0, 0, -0.24, 0.012, '#94562f'), k.stick(-0.165, 0.13, 0.066, 0.165, 0.13, 0.066, 0.009, wood), k.at(k.box(0.5, 0.022, 0.055, wood), 0, 0.172, 0.095));
        const frame = k.cut(rect(-q / 2 - 0.034, -0.034, q + 0.068, q + 0.068), GOLD, { thick: 0.024, holes: rect(-q / 2 + 0.002, 0.002, q - 0.004, q - 0.004), side: '#d1902f' }), art = k.group(k.at(k.drawing(q, q), 0, 0, 0.012), glue(k, frame, k.at(bit(k, rect(-q / 2 - 0.02, -0.02, q + 0.04, q + 0.04), '#94562f', 0.004), 0, 0, 0))); k.at(art, 0, 0.229, 0.085, 0, -0.1);
        s.add(legs); k.pop(s, 0.47, -0.04, { to: 0.6 }); const p2 = k.group(art); k.pop(p2, 0.47, -0.04, { from: 0.2, to: 0.8 });
        const jar = glue(k, k.lathe([[0.075, 0.1], [0.075, 0.115], [0.001, 0.116]], 8, wood), [[-0.045, 0.045], [0.045, 0.045], [0, -0.055]].map(([a, b]) => k.stick(a * 1.2, 0, b * 1.2, a, 0.1, b, 0.007, '#94562f')), k.at(k.lathe([[0.024, 0], [0.028, 0.055], [0.022, 0.055]], 8, BLUE), 0.022, 0.116, 0), k.stick(0.02, 0.13, 0, 0.0, 0.23, 0.01, 0.004, GOLD), k.stick(0.026, 0.13, 0, 0.05, 0.235, 0, 0.004, RED), k.stick(0.022, 0.13, -0.005, 0.026, 0.245, -0.01, 0.004, CREAM), k.at(k.lathe([[0.008, 0], [0.009, 0.014], [0.001, 0.03]], 6, TEAL), 0, 0.23, 0.01), k.at(k.lathe([[0.008, 0], [0.009, 0.014], [0.001, 0.03]], 6, PLUM), 0.05, 0.235, 0), k.at(k.lathe([[0.008, 0], [0.009, 0.014], [0.001, 0.03]], 6, RED), 0.026, 0.245, -0.01));
        k.pop(jar, 0.155, 0.05, { from: 0.5, to: 0.9 });
        const spots = [[-0.036, 0.034, RED], [-0.024, 0.058, GOLD], [0.004, 0.068, TEAL], [0.034, 0.062, BLUE], [0.052, 0.04, '#fff6e4']]; k.pop(k.at(glue(k, k.cut('M-.062 .012C-.078 .06 -.03 .096 .026 .092C.08 .088 .092 .032 .064 .014C.048 .004 .036 .03 .02 .022C.002 .014 .014 -.008 -.008 -.014C-.032 -.02 -.056 -.012 -.062 .012Z', '#d99a5c', { thick: 0.007 }), spots.map(([a, b, c]) => k.at(bit(k, dot(0.0095, a, b), c, 0.004), 0, 0, 0.007))), 0, 0, 0, 0.1, -0.35, 0.12), 0.735, 0.1, { y: 0.02, from: 0.6 });
        const bird = k.group(pigeon(k, '#8c86b3', '#6d6798')); bird.scale.setScalar(1.15); const seat = k.group(bird); k.pop(glue(k, k.at(k.box(0.1, 0.03, 0.04, wood), 0, 0, 0)), 0.47, -0.04, { y: 0.755, from: 0.45, to: 0.85 }); k.slide(seat, 0.45, 0.793, -0.02, { dx: 0.5, dy: 0.5, from: 0.7 });
        k.act((t) => { const u = PW.clamp(t * 1.1, 0, 1), h = Math.abs(Math.sin(u * Math.PI * 4)); bird.position.set(-0.1 * blink(u), h * 0.045, 0); bird.rotation.z = h * 0.12; }, 2.2);
      },
      /* 6 the tram on its rails; touched, it drives over the square and comes back */
      (k) => {
        const Z = 0.7, D = 0.16, F = D / 2; for (const z of [-0.055, 0.055]) k.lay(rect(-1.45, -0.0045, 2.9, 0.009), '#8a83a0', 0, Z + z, { from: 0, to: 0.4 });
        const deep = (d, c, t) => k.at(k.cut(d, c, { thick: t, side: c }), 0, 0, -t / 2), panes = PW.range(5, (i) => [-0.2 + i * 0.1, 0.168, 0.074, 0.078]), ends = [[-0.045, 0.168, 0.062, 0.078], [0.045, 0.168, 0.062, 0.078]];
        const car = glue(k, deep('M-.29 .045H.29Q.318 .09 .312 .155H-.312Q-.318 .09 -.29 .045Z', '#3f8f8c', D), deep('M-.312 .15H.312L.298 .262H-.298Z', CREAM, D), deep('M-.33 .258H.33Q.325 .292 .27 .298H-.27Q-.325 .292 -.33 .258Z', PLUM, D + 0.03), deep('M-.2 .296H.2L.185 .322H-.185Z', '#6d5f95', 0.1), deep('M-.27 .025H.27V.05H-.27Z', INK, 0.13), [1, -1].map((s) => [k.at(windows(k, panes, { plain: 1, frame: '#2f6f70', f: 0.006 }), 0, 0, s * F, s > 0 ? 0 : Math.PI), k.at(bit(k, rect(-0.305, 0.139, 0.61, 0.009) + rect(-0.25, 0.082, 0.5, 0.006), GOLD, 0.004), 0, 0, s * F, s > 0 ? 0 : Math.PI), k.at(windows(k, ends, { plain: 1, frame: '#2f6f70', f: 0.006 }), s * 0.304, 0, 0, (s * Math.PI) / 2, s * 0), k.at(bit(k, dot(0.02, 0, 0.1), '#fff3cf', 0.012, { glow: '#ffd98c' }), s * 0.309, 0, 0, (s * Math.PI) / 2)]),
          k.at(bit(k, [[-0.21, 0.02], [0.0, 0.019], [0.095, 0.021]].map(([a, r]) => dot(r, a, 0.196) + `M${a - r * 1.4} .168h${r * 2.8}v.008q0 .012 ${-r * 1.4} .012q${-r * 1.4} 0 ${-r * 1.4} -.012Z`).join(''), INK, 0.003), 0, 0, F + 0.0032), k.at(k.cut(dot(0.024, 0, 0.108), CREAM, { thick: 0.008 }), 0, 0, F), k.at(bit(k, 'M-.009 .114L.0025 .122V.094H-.0045V.111Z', INK, 0.003), 0, 0, F + 0.008),
          [-0.026, 0.026].map((z) => [[-0.03, 0.32, -0.062, 0.35], [0.03, 0.32, 0.062, 0.35], [-0.062, 0.35, -0.012, 0.384], [0.062, 0.35, 0.012, 0.384]].map(([a, b, c, d]) => k.stick(a, b, z, c, d, z, 0.003, INK))), k.stick(-0.062, 0.35, -0.03, -0.062, 0.35, 0.03, 0.003, INK), k.stick(0.062, 0.35, -0.03, 0.062, 0.35, 0.03, 0.003, INK), k.at(k.box(0.034, 0.006, 0.12, INK), 0, 0.384, 0));
        const wheel = () => glue(k, k.cut(dot(0.036), INK, { thick: 0.014 }), k.at(bit(k, bar(-0.03, 0, 0.03, 0, 0.007) + bar(0, -0.03, 0, 0.03, 0.007) + dot(0.01), GOLD, 0.003), 0, 0, 0.014)), wheels = [-0.18, 0.18].flatMap((x) => [k.at(wheel(), x, 0.038, F - 0.022), k.at(wheel(), x, 0.038, -F + 0.022, Math.PI)]), tram = k.group(car, ...wheels); tram.scale.setScalar(0.96);
        k.pop(tram, 0.74, Z, { from: 0.25, back: 1 }); k.lamp(-0.02, 0.2, 0.16, { on: tram, size: 0.5, light: 0, bright: 0.3 });
        k.act((t) => { const x = -0.95 * blink(t); tram.position.x = x; wheels.forEach((w, i) => { w.rotation.z = (i % 2 ? 1 : -1) * (x / 0.036); }); }, 2.6);
      },
      /* 7 the fountain; touched, its paper water rises */
      (k) => {
        const x = -0.2, z = 0.2, A = '#b9bdd6', B = '#a3a8c8'; const basin = glue(k, k.lathe([[0.27, 0], [0.27, 0.018], [0.245, 0.022], [0.238, 0.075], [0.262, 0.084], [0.262, 0.1], [0.22, 0.1], [0.22, 0.07]], 12, [A, B]), k.lathe([[0.221, 0.078], [0.001, 0.078]], 12, '#58a9bd'));
        k.pop(basin, x, z, { to: 0.5 });
        k.pop(glue(k, k.lathe([[0.06, 0.07], [0.05, 0.1], [0.028, 0.13], [0.024, 0.2], [0.04, 0.225], [0.1, 0.25], [0.116, 0.268], [0.1, 0.268], [0.09, 0.256]], 10, [A, B]), k.lathe([[0.092, 0.26], [0.001, 0.26]], 10, '#58a9bd'), k.lathe([[0.03, 0.26], [0.016, 0.29], [0.016, 0.33], [0.026, 0.34], [0.001, 0.352]], 8, [A, B])), x, z, { from: 0.2, to: 0.75 });
        const arc = (n, r0, r1, y0, up, y1, w, c, a0) => PW.range(n, (i) => { const g = k.sheet(1, 7, (u, v) => [r0 + (r1 - r0) * v, y0 + (y1 - y0) * v * v + up * Math.sin(v * Math.PI) * (1 - v * 0.4), (u - 0.5) * w * (0.7 + v * 0.5)], c[i % c.length], { folded: 1 }); g.rotation.y = a0 + (i / n) * Math.PI * 2; return g; });
        const top = k.group(glue(k, arc(7, 0.004, 0.082, 0, 0.115, -0.085, 0.022, ['#d8f0f4', '#a9dbe6'], 0.2))), low = k.group(glue(k, arc(10, 0.108, 0.178, 0, 0.035, -0.19, 0.03, ['#d8f0f4', '#a9dbe6'], 0.1)));
        const w1 = k.group(low), w2 = k.group(top); k.pop(w1, x, z, { y: 0.268, from: 0.5, to: 0.85 }); k.pop(w2, x, z, { y: 0.345, from: 0.65 });
        k.act((t) => { const q = blink(t); top.scale.set(1 + q * 0.12, 1 + q * 1.5, 1 + q * 0.12); low.scale.set(1 + q * 0.12, 1, 1 + q * 0.12); }, 2.4);
      },
      /* 8 the bakery with bread and cakes in its window; touched, the pretzel swings and the smoke curls up */
      (k) => {
        const x = 1.0, z = -0.3, turn = -0.16, W = 0.54, H = 0.5, F = 0.15, brown = '#7d4636', wall = '#f3c6a0';
        const base = glue(k, k.box(W, H, 0.3, wall), k.at(k.box(W + 0.03, 0.02, 0.33, CREAM), 0, H, 0), k.at(k.cut(rect(-0.25, 0, 0.5, 0.33), brown, { thick: 0.05, side: '#653528', holes: rect(-0.222, 0.08, 0.292, 0.205) + rect(0.112, 0.012, 0.106, 0.262) }), 0, 0, F), k.at(bit(k, rect(-0.224, 0.078, 0.296, 0.209), '#fbe6b4', 0.002, { glow: '#ffb846' }), 0, 0, F + 0.001),
          k.at(bit(k, rect(0.112, 0.012, 0.106, 0.262), TEAL, 0.014), 0, 0, F), k.at(windows(k, [[0.165, 0.11, 0.066, 0.13]]), 0, 0, F + 0.014), k.at(bit(k, dot(0.006, 0.124, 0.09), GOLD, 0.006), 0, 0, F + 0.014), k.at(k.box(0.52, 0.014, 0.05, '#cdbfae'), 0, 0, F + 0.06), k.at(k.box(0.292, 0.006, 0.04, WOOD), -0.076, 0.174, F + 0.024),
          k.at(windows(k, [[-0.165, 0.398, 0.058, 0.068], [0.165, 0.398, 0.058, 0.068]]), 0, 0, F), k.at(bit(k, [-0.165, 0.165].map((a) => rect(a - 0.044, 0.372, 0.088, 0.016)).join(''), brown, 0.028), 0, 0, F), k.at(bit(k, [-0.165, 0.165].map((a) => PW.range(6, (i) => dot(0.01, a + (i - 2.5) * 0.015, 0.392 + (i % 2) * 0.005)).join('')).join(''), RED, 0.022), 0, 0, F));
        // the good things: loaves, baguettes and a roll below, cakes above
        const loaf = (a, y, s) => `M${a - 0.034 * s} ${y}h${0.068 * s}q${0.012 * s} ${0.032 * s} ${-0.034 * s} ${0.036 * s}q${-0.046 * s} ${-0.004 * s} ${-0.034 * s} ${-0.036 * s}Z`, tier = (a, y, w, h) => rect(a - w / 2, y, w, h), at = (d, c, z, t) => k.at(bit(k, d, c, t), 0, 0, z);
        const food = glue(k, at(loaf(-0.176, 0.081, 1.05) + loaf(-0.1, 0.081, 1.05) + loaf(-0.138, 0.117, 1) + bar(-0.036, 0.083, -0.022, 0.16, 0.016) + bar(-0.018, 0.083, -0.012, 0.164, 0.016) + bar(0.0, 0.083, -0.002, 0.156, 0.016) + loaf(0.04, 0.081, 0.8), '#cd8440', 0, 0.016), at([[-0.19, 0.097], [-0.174, 0.097], [-0.112, 0.097], [-0.096, 0.097], [-0.15, 0.133], [-0.134, 0.133], [-0.027, 0.12], [-0.013, 0.13]].map(([a, y]) => bar(a, y, a + 0.009, y + 0.014, 0.004)).join(''), '#f8dcae', 0.016, 0.003),
          at(tier(-0.172, 0.178, 0.078, 0.028) + tier(-0.172, 0.206, 0.052, 0.022), '#f0a097', 0, 0.02), at(tier(-0.172, 0.19, 0.078, 0.005) + tier(-0.172, 0.215, 0.052, 0.004), '#fff6e4', 0.02, 0.003), at(tier(-0.08, 0.178, 0.066, 0.036) + dot(0.009, 0.004, 0.212) + dot(0.009, 0.046, 0.212), '#fff6e4', 0, 0.02), at(tier(-0.08, 0.192, 0.066, 0.007) + `M-.008 .178h.024l.004 .026h-.032ZM.034 .178h.024l.004 .026h-.032Z`, brown, 0.018, 0.005), at([[-0.172, 0.234], [-0.1, 0.219], [-0.08, 0.219], [-0.06, 0.219], [0.004, 0.223], [0.046, 0.223]].map(([a, y]) => dot(0.0066, a, y)).join(''), RED, 0.004, 0.012));
        k.pop(k.group(base, k.at(food, 0, 0, F + 0.012)), x, z, { turn, to: 0.55 });
        const roof = glue(k, k.lathe([[0.232, 0], [0.19, 0.115], [0.15, 0.15], [0.001, 0.175]], 4, ['#c04a3a', '#a53f33']), k.at(k.box(0.036, 0.17, 0.06, '#e2a98a'), 0.085, 0.07, -0.03), k.at(k.box(0.046, 0.016, 0.075, INK), 0.085, 0.235, -0.03)); roof.scale.x = 1.72;
        const dormer = glue(k, k.house(0.12, 0.085, 0.12, wall, { roof: '#8f342b', rise: 0.055, over: 0.012 }), k.at(windows(k, [[0, 0.02, 0.05, 0.058]], { round: 1 }), 0, 0, 0.06)); k.pop(k.group(roof, k.at(dormer, -0.02, 0.012, 0.105)), x, z, { turn, y: H + 0.02, from: 0.25, to: 0.7 });
        const n = 9, s = 0.52 / n, awn = PW.range(n, (i) => { const c = i % 2 ? CREAM : RED, a = -0.26 + i * s; return [k.sheet(1, 3, (u, v) => [a + (1 - u) * s, 0.366 - 0.05 * v + 0.012 * Math.sin(v * Math.PI), F + 0.002 + v * 0.105], c), k.at(bit(k, `M0 0h${s}v-.015q0 -.02 ${-s / 2} -.02q${-s / 2} 0 ${-s / 2} .02Z`, c, 0.004), a, 0.317, F + 0.104)]; }); k.pop(glue(k, awn), x, z, { turn, from: 0.45, to: 0.85 });
        const pretzel = k.group(glue(k, k.at(k.cut('M0 -.052C.034 -.064 .078 -.05 .08 .002C.082 .048 .04 .066 0 .036C-.04 .066 -.082 .048 -.08 .002C-.078 -.05 -.034 -.064 0 -.052Z', '#cd8440', { thick: 0.016, side: '#a5653c', holes: 'M-.012 .014C-.024 .042 -.056 .036 -.057 .002C-.057 -.014 -.05 -.024 -.04 -.03ZM.012 .014C.024 .042 .056 .036 .057 .002C.057 -.014 .05 -.024 .04 -.03ZM0 -.004L.022 -.034Q0 -.042 -.022 -.034Z' }), 0, -0.07, 0), bit(k, bar(-0.03, -0.028, 0, 0.0, 0.004) + bar(0.03, -0.028, 0, 0, 0.004), INK, 0.004).translateZ(0.006))); pretzel.scale.setScalar(0.84); const sign = k.group(pretzel); k.pop(k.group(k.at(sign, 0, 0.49, F + 0.03), k.stick(0, 0.49, F, 0, 0.49, F + 0.05, 0.005, INK)), x, z, { turn, from: 0.6, to: 0.95 });
        const smoke = k.group(k.sheet(1, 12, (u, v) => { const a = v * 6.4; return [Math.sin(a) * 0.026 * (0.5 + v), v * 0.17, (0.5 - u) * 0.045 * (1 - v * 0.5) + Math.cos(a) * 0.012]; }, '#fff3ea', { folded: 1 })); smoke.rotation.y = 0.9; k.pop(k.group(smoke), x + 0.146, z - 0.01, { turn, y: H + 0.268, from: 0.75 });
        k.lamp(x - 0.12, 0.2, z + 0.4, { size: 0.8, light: 0.7, bright: 0.4 });
        k.act((t) => { pretzel.rotation.z = Math.sin(t * Math.PI * 5) * 0.35 * (1 - t); const q = blink(t); smoke.scale.set(1 + q * 0.3, 1 + q * 0.75, 1); smoke.rotation.y = 0.9 + Math.sin(t * Math.PI * 2) * 0.5; }, 2.4);
      },
      /* 9 the little park: two trees, a cat on the bench, and a girl with a balloon */
      (k) => {
        k.lay('M-.4 -.02C-.42 -.22 -.3 -.29 -.1 -.27C.1 -.29 .3 -.27 .37 -.16C.44 -.02 .4 .2 .24 .22C.1 .25 -.06 .22 -.2 .22C-.34 .23 -.4 .12 -.4 -.02Z', '#8fb872', -1.0, 0.18, { to: 0.4 });
        const tree = (s, a, b) => { const leaf = 'M-.03 0C-.1 -.02 -.16 .03 -.15 .09C-.2 .12 -.2 .2 -.15 .23C-.16 .3 -.09 .35 -.04 .33C-.01 .37 .05 .37 .07 .33C.13 .35 .18 .28 .15 .22C.2 .19 .19 .11 .15 .09C.16 .02 .09 -.02 .03 0Z'; return glue(k, k.lathe([[0.036, 0], [0.022, 0.05], [0.018, 0.22], [0.001, 0.4]], 6, WOOD), PW.range(4, (i) => k.at(k.cut(leaf, i % 2 ? a : b, { thick: 0.008, side: a }), 0, 0.17, 0, (i * Math.PI) / 4 + 0.12)), [0, 1, 2, 3, 4, 5, 6].map((i) => k.at(k.lathe([[0.001, -0.015], [0.012, -0.01], [0.016, 0.001], [0.012, 0.011], [0.001, 0.014]], 8, RED), Math.cos(i * 2.4) * 0.12, 0.26 + (i * 0.037) % 0.19, Math.sin(i * 2.4) * 0.1 + 0.03))).children.reduce((g, m) => (g.add(m.clone()), g), k.group()); };
        const t1 = tree(1, '#5f9f5b', '#78b266'), t2 = tree(1, '#4f8f63', '#67a56b'); t2.scale.setScalar(0.88); k.pop(t1, -1.27, 0.08, { from: 0.1, to: 0.55 }); k.pop(k.group(t2), -0.8, 0.0, { from: 0.2, to: 0.65 });
        const bench = glue(k, [0.058, 0.03, 0.002].map((z) => k.at(k.box(0.3, 0.009, 0.022, WOOD), 0, 0.078, z)), [0.115, 0.15].map((y) => k.at(k.box(0.3, 0.024, 0.008, WOOD), 0, y, -0.018)), [-0.12, 0.12].map((x) => k.at(bit(k, 'M-.03 0H-.018L-.01 .07H.055L.064 0H.076L.066 .082H-.02L-.03 .18H-.04L-.032 .08Z', INK, 0.01), x - 0.005, 0, 0, -Math.PI / 2))); k.pop(bench, -1.08, 0.27, { turn: 0.1, from: 0.35, to: 0.75 });
        const tail = k.group(bit(k, 'M-.006 0C.02 -.004 .034 .01 .032 .03C.03 .046 .044 .05 .05 .042L.058 .05C.046 .066 .018 .06 .02 .034C.02 .02 .012 .014 -.006 .014Z', PLUM, 0.01)); tail.position.set(0.026, 0.0, 0.002);
        const cat = k.group(glue(k, k.cut('M-.032 0C-.044 .03 -.034 .076 -.014 .088H.014C.034 .076 .044 .03 .032 0Z', PLUM, { thick: 0.026 }), k.at(k.cut('M-.03 .1L-.031 .143L-.012 .131Q0 .135 .012 .131L.031 .143L.03 .1C.028 .074 -.028 .074 -.03 .1Z', PLUM, { thick: 0.02 }), 0, 0, 0.012), k.at(bit(k, dot(0.0052, -0.0125, 0.108) + dot(0.0052, 0.0125, 0.108), '#f8d368', 0.003), 0, 0, 0.032), k.at(bit(k, 'M-.005 .097H.005L0 .091Z', '#f0a79a', 0.003), 0, 0, 0.032), k.at(bit(k, 'M-.014 0C-.02 .03 -.014 .06 0 .066C.014 .06 .02 .03 .014 0Z', '#7a6ba3', 0.003), 0, 0, 0.026)), tail); k.pop(cat, -1.13, 0.29, { turn: 0.1, y: 0.086, from: 0.55, to: 0.9 });
        const skirt = k.lathe([[0.064, 0.062], [0.05, 0.11], [0.028, 0.168], [0.016, 0.176]], 8, [GOLD, '#e0a03c']), ball = (r, c) => k.lathe([[0.001, -r], [r * 0.62, -r * 0.79], [r * 0.95, -r * 0.3], [r * 0.95, r * 0.3], [r * 0.62, r * 0.79], [0.001, r]], 10, c);
        const girl = glue(k, k.stick(-0.02, 0.01, 0, -0.018, 0.075, 0, 0.009, INK), k.stick(0.02, 0.01, 0, 0.018, 0.075, 0, 0.009, INK), k.at(k.box(0.022, 0.014, 0.036, RED), -0.02, 0, 0.006), k.at(k.box(0.022, 0.014, 0.036, RED), 0.02, 0, 0.006), skirt, k.at(ball(0.042, SKIN), 0, 0.212, 0), k.at(k.lathe([[0.03, -0.034], [0.046, -0.014], [0.047, 0.012], [0.032, 0.036], [0.001, 0.047]], 10, (i, j) => (j < 2 && (i < 2 || i > 8) ? null : '#8a4b32')), 0, 0.212, -0.002), [-1, 1].map((s) => [k.stick(s * 0.04, 0.2, -0.01, s * 0.056, 0.155, -0.004, 0.01, '#8a4b32'), k.at(ball(0.011, RED), s * 0.057, 0.157, -0.004)]), k.at(bit(k, dot(0.0048, -0.014, 0.212) + dot(0.0048, 0.014, 0.212), INK, 0.003), 0, 0, 0.0405), k.at(bit(k, dot(0.006, -0.0235, 0.2) + dot(0.006, 0.0235, 0.2), '#eb9d86', 0.002), 0, 0, 0.0385), k.at(bit(k, 'M-.009 .199Q0 .188 .009 .199Q0 .193 -.009 .199Z', '#a8412f', 0.002), 0, 0, 0.0405), k.stick(-0.024, 0.158, 0, -0.056, 0.112, 0.018, 0.0085, GOLD), k.at(ball(0.0095, SKIN), -0.058, 0.108, 0.02), k.stick(0.024, 0.158, 0, 0.066, 0.186, 0.012, 0.0085, GOLD), k.at(ball(0.0095, SKIN), 0.07, 0.189, 0.013));
        const loon = k.group(glue(k, k.at(k.lathe([[0.001, -0.076], [0.03, -0.056], [0.06, -0.008], [0.056, 0.034], [0.034, 0.062], [0.001, 0.074]], 10, [RED, '#e2654d']), 0, 0.36, 0), k.at(k.lathe([[0.012, -0.012], [0.001, 0.004]], 5, RED), 0, 0.282, 0), k.stick(0, 0, 0, 0, 0.284, 0, 0.0024, CREAM))); loon.position.set(0.07, 0.189, 0.013);
        k.pop(k.group(girl, loon), -0.66, 0.34, { turn: 0.08, from: 0.6 });
        k.act((t) => { loon.rotation.z = Math.sin(t * Math.PI * 4) * 0.2 * Math.sin(t * Math.PI); loon.position.y = 0.189 + 0.0 * t; tail.rotation.z = Math.sin(t * Math.PI * 6) * 0.35 * Math.sin(t * Math.PI); }, 2.4);
      },
      /* 10 street lamps and a long string of lanterns over the square: they make the evening bright */
      (k) => {
        const lamp = (h) => { const y = h; return glue(k, k.lathe([[0.032, 0], [0.032, 0.02], [0.016, 0.04], [0.011, 0.07], [0.009, y - 0.03], [0.02, y - 0.015], [0.02, y]], 7, INK), k.stick(-0.04, y - 0.07, 0, 0.04, y - 0.07, 0, 0.0045, INK), k.at(k.lathe([[0.024, 0], [0.041, 0.078]], 6, '#fbe7b4', { glow: '#ffc65a' }), 0, y, 0), k.at(k.lathe([[0.054, 0], [0.024, 0.032], [0.008, 0.045], [0.001, 0.07]], 6, INK), 0, y + 0.076, 0)); };
        [[0.06, 0.54, 0.4, 0.45], [1.34, 0.36, 0.44, 0.5], [-1.38, 0.46, 0.42, 0.45]].forEach(([x, z, h, light], i) => { k.pop(lamp(h), x, z, { from: i * 0.07, to: 0.4 + i * 0.07 }); k.lamp(x, h + 0.05, z + 0.02, { size: 0.55, light, bright: 0.6 }); });
        const A = [-1.33, 1.2, -0.28], B = [1.33, 1.24, -0.28], at = (u) => [PW.lerp(A[0], B[0], u), PW.lerp(A[1], B[1], u) - 0.84 * u * (1 - u), PW.lerp(A[2], B[2], u) + 0.12 * Math.sin(u * Math.PI)];
        for (const [p, s] of [[A, 1], [B, -1]]) k.pop(glue(k, k.lathe([[0.034, 0], [0.034, 0.025], [0.017, 0.05], [0.011, 0.12], [0.009, p[1] + 0.01]], 7, INK), k.at(k.lathe([[0.001, -0.018], [0.018, 0], [0.001, 0.018]], 7, GOLD), 0, p[1] + 0.024, 0)), p[0], p[2], { from: 0.2, to: 0.6 });
        const cord = k.group(glue(k, PW.range(22, (i) => k.stick(...at(i / 22), ...at((i + 1) / 22), 0.0035, INK)))); k.pop(cord, 0, 0, { from: 0.4, to: 0.75 });
        const tones = [['#fbe3a4', '#ffc24a'], ['#f3a26b', '#ff9a4a'], ['#fdf0cf', '#ffd98c'], ['#ea7f6c', '#ff7a4a']], list = PW.range(12, (i) => { const u = (i + 0.7) / 12.4, [x, y, z] = at(u), [c, glow] = tones[i % 4], big = i % 2 ? 1 : 1.18, g = k.group(glue(k, k.at(k.lathe([[0.017, -0.086], [0.034, -0.068], [0.037, -0.045], [0.032, -0.024], [0.017, -0.01]], 7, c, { glow }), 0, 0, 0), k.at(k.lathe([[0.018, 0], [0.018, 0.009], [0.001, 0.0095]], 7, INK), 0, -0.012, 0), k.at(k.lathe([[0.001, -0.0005], [0.016, 0], [0.016, 0.007]], 7, INK), 0, -0.09, 0), k.stick(0, -0.004, 0, 0, 0.002, 0, 0.004, INK))); g.position.set(x, y, z); (k.group(g)); const h = k.group(g); k.slide(h, 0, 0, 0, { dy: 0, from: 0.5, to: 0.6 }); k.move((t) => { g.scale.setScalar(Math.max(0.001, t * big)); }, 0.45 + i * 0.03, 0.66 + i * 0.03, true); k.lamp(x, y - 0.05, z + 0.03, { color: glow, size: 0.34, light: i === 6 ? 0.55 : 0, bright: 0.5 }); return g; });
        k.act((t) => list.forEach((g, i) => { const u = PW.clamp(t * 1.5 - i * 0.04, 0, 1); g.rotation.z = Math.sin(u * Math.PI * 4) * 0.45 * Math.sin(u * Math.PI); }), 2.4);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

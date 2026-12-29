/*
 * Seeing puzzles: turn, fold and put together in the head.
 *   turn     which one is the same, only turned?            (mental rotation, flat and in space)
 *   cubes    how many cubes are there, with the hidden ones?
 *   fold     a folded paper gets holes: how does it look when it is open?
 *   parts    which pieces make the whole?                    (like "Visual Puzzles")
 *   mirror   finish the other half
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW, HOLE = PW.hole;
  const near = (list, a) => list.some((b) => JSON.stringify(a) === JSON.stringify(b));

  /* ================================================================== small pieces that touch */
  /** the outline of many little polygons: an edge that two of them share is inside and vanishes */
  function outline(polys, k = 1, ox = 0, oy = 0) {
    const key = (p) => `${p[0]},${p[1]}`, edges = new Map(), from = new Map();
    for (const q of polys) q.forEach((a, i) => { const b = q[(i + 1) % q.length], back = `${key(b)}>${key(a)}`; if (edges.has(back)) edges.delete(back); else edges.set(`${key(a)}>${key(b)}`, [a, b]); });
    for (const [a, b] of edges.values()) { if (!from.has(key(a))) from.set(key(a), []); from.get(key(a)).push([a, b]); }
    let d = '';
    while (from.size) {
      const first = from.values().next().value[0][0], loop = []; let at = first;
      do { const l = from.get(key(at)), [a, b] = l.pop(); if (!l.length) from.delete(key(a)); const n = loop.length, p = loop[n - 1]; if (n && (a[0] - p[0]) * (b[1] - a[1]) === (a[1] - p[1]) * (b[0] - a[0])) { /* straight on */ } else loop.push(a); at = b; } while (key(at) !== key(first));
      d += loop.map((p, i) => `${i ? 'L' : 'M'}${+((p[0] - ox) * k).toFixed(2)} ${+((p[1] - oy) * k).toFixed(2)}`).join('') + 'Z';
    }
    return d;
  }
  const box = (pts) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) }; };

  /* ================================================================== figures made of squares: [[x, y, mark], ...] */
  const settle = (c) => { const x = Math.min(...c.map((q) => q[0])), y = Math.min(...c.map((q) => q[1])); return c.map((q) => [q[0] - x, q[1] - y, q[2] || 0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const quarter = (c) => settle(c.map(([x, y, m]) => [-y, x, m])), flip = (c) => settle(c.map(([x, y, m]) => [-x, y, m]));
  const four = (c) => { const l = [settle(c)]; for (let i = 0; i < 3; i++) l.push(quarter(l[i])); return l; };
  const sameTurned = (a, b) => near(four(a), settle(b));
  function grown(n, R, most = 4) {
    const c = [[0, 0]]; while (c.length < n) { const [x, y] = R.pick(c), [a, b] = R.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); if (!c.some((q) => q[0] === x + a && q[1] === y + b)) c.push([x + a, y + b]); }
    const l = settle(c), b = box(l); return b.x1 < most && b.y1 < most && !(b.x1 === b.y1 && n === (b.x1 + 1) ** 2) ? l : grown(n, R, most);
  }
  const linked = (c) => { const left = c.slice(1), todo = [c[0]]; while (todo.length) { const [x, y] = todo.pop(); for (let i = left.length - 1; i >= 0; i--) if (Math.abs(left[i][0] - x) + Math.abs(left[i][1] - y) === 1) todo.push(...left.splice(i, 1)); } return !left.length; };
  const squares = (c) => c.map(([x, y]) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]);
  /** a figure of squares around 0,0; it stays inside a circle of the given radius however it is turned */
  function tiles(c, color, r = 46, ghost, turn = 0) {
    const b = box(c), cx = (b.x0 + b.x1 + 1) / 2, cy = (b.y0 + b.y1 + 1) / 2, k = Math.min(r * 0.56, r / Math.max(...squares(c).flat().map(([x, y]) => Math.hypot(x - cx, y - cy)))), d = outline(squares(c), k, cx, cy);
    if (ghost) return s('path', { d, fill: 'none', stroke: PW.INK, 'stroke-width': 3, 'stroke-dasharray': '7 6', 'stroke-linejoin': 'round' });
    const seam = outline([], 1) + c.map(([x, y]) => (c.some((q) => q[0] === x + 1 && q[1] === y) ? `M${(x + 1 - cx) * k} ${(y - cy) * k}v${k}` : '') + (c.some((q) => q[0] === x && q[1] === y + 1) ? `M${(x - cx) * k} ${(y + 1 - cy) * k}h${k}` : '')).join('');
    return s('g', {}, PW.cut(d, color, turn ? PW.light(turn) : {}), PW.line(seam, 'white', 1.6, { opacity: 0.55 }), c.filter((q) => q[2]).map(([x, y]) => s('circle', { cx: (x + 0.5 - cx) * k, cy: (y + 0.5 - cy) * k, r: k * 0.24, fill: '#fff' })));
  }

  /* ================================================================== figures made of cubes: [[x, y, z], ...]
   * seen from above at an angle: x goes to the right and down, y to the left and down, z up */
  const UNIT = [1, 0, 0, 0, 1, 0, 0, 0, 1], times = (a, b) => range(9, (i) => { const r = i - (i % 3), c = i % 3; return a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]; }), put = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
  const UPRIGHT = [0, -1, 0, 1, 0, 0, 0, 0, 1], TURNS = [UNIT]; for (let i = 0; i < TURNS.length; i++) for (const q of [[1, 0, 0, 0, 0, -1, 0, 1, 0], UPRIGHT]) { const m = times(q, TURNS[i]); if (!near(TURNS, m)) TURNS.push(m); }
  const level3 = (c) => { const m = [0, 1, 2].map((i) => Math.min(...c.map((q) => q[i]))); return c.map((q) => q.map((v, i) => v - m[i])).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]); };
  const turned3 = (c, m) => level3(c.map((q) => put(m, q)));
  const sameTurned3 = (a, b) => { const t = JSON.stringify(level3(b)); return TURNS.some((m) => JSON.stringify(turned3(a, m)) === t); };
  /** which little triangles of the drawing belong to which cube; the front one covers the others */
  function seen(cubes) {
    const top = new Map();
    cubes.forEach(([x, y, z], i) => {
      const U = x - z, V = y - z, d = x + y + z, t = (n, ...p) => { const k = `${p[0][0] + p[1][0] + p[2][0]},${p[0][1] + p[1][1] + p[2][1]}`, o = top.get(k); if (!o || o.d < d) top.set(k, { d, i, n }); };
      const c = [U, V]; t('top', [U - 1, V - 1], [U, V - 1], c); t('top', [U - 1, V - 1], [U - 1, V], c); t('right', [U + 1, V], [U + 1, V + 1], c); t('right', [U + 1, V], c, [U, V - 1]); t('left', [U, V + 1], [U + 1, V + 1], c); t('left', [U, V + 1], c, [U - 1, V]);
    });
    const n = cubes.map(() => ({ top: 0, left: 0, right: 0, all: 0 })); for (const { i, n: f } of top.values()) { n[i][f]++; n[i].all++; } return n;
  }
  const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(PW.lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
  const flatten = ([x, y, z]) => [(x - y) * 0.866, (x + y) * 0.5 - z];
  /** draws cubes that are turned by m (any turn, also half way) into the group e */
  function solid(e, cubes, m, color, k, center) {
    const mid = center || [0, 1, 2].map((i) => (Math.min(...cubes.map((q) => q[i])) + Math.max(...cubes.map((q) => q[i])) + 1) / 2), base = PW.color(color), all = [];
    const axis = [0, 1, 2].map((i) => [m[i], m[i + 3], m[i + 6]]), faces = [];
    for (let a = 0; a < 3; a++) for (const q of [1, -1]) { const n = axis[a].map((v) => v * q); if (n[0] + n[1] + n[2] > 0.001) { const b = (a + 1) % 3, c = (a + 2) % 3, light = 0.62 * n[2] + 0.18 * n[1] - 0.34 * n[0]; faces.push({ a, q, b, c, fill: light > 0 ? mix(base, '#ffffff', light * 0.62) : mix(base, '#1b2f3a', -light * 0.95) }); } }
    const has = new Set(cubes.map((c) => c.join()));
    for (const c of cubes) {
      const o = put(m, c.map((v, i) => v + 0.5 - mid[i])), deep = o[0] + o[1] + o[2];
      for (const f of faces) { const next = c.slice(); next[f.a] += f.q; if (has.has(next.join())) continue; const at = (u, v) => flatten([0, 1, 2].map((i) => o[i] + (axis[f.a][i] * f.q + axis[f.b][i] * u + axis[f.c][i] * v) / 2)).map((w) => (w * k).toFixed(1)).join(' '); all.push({ deep, f, d: `M${at(-1, -1)}L${at(1, -1)}L${at(1, 1)}L${at(-1, 1)}Z` }); }
    }
    all.sort((p, q) => p.deep - q.deep);
    e.replaceChildren(...all.map((q) => s('path', { d: q.d, fill: q.f.fill, stroke: '#ffffff', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }))); return e;
  }
  /** the turn half way between two turns: axis and angle of the way from a to b */
  function between(a, b, t) {
    const back = [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], r = times(b, back), w = Math.acos(PW.clamp((r[0] + r[4] + r[8] - 1) / 2, -1, 1)); if (w < 1e-6) return b;
    let n = [r[7] - r[5], r[2] - r[6], r[3] - r[1]]; if (Math.PI - w < 1e-4) { n = [Math.sqrt(Math.max(0, (r[0] + 1) / 2)), Math.sqrt(Math.max(0, (r[4] + 1) / 2)), Math.sqrt(Math.max(0, (r[8] + 1) / 2))]; if (r[1] < -0.1) n[1] *= -1; if (r[2] < -0.1) n[2] *= -1; if (n[0] < 1e-3 && r[5] < -0.1) n[2] *= -1; }
    return times(around(n, w * t), a);
  }
  function around([x, y, z], w) { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const c = Math.cos(w), q = 1 - c, v = Math.sin(w); return [c + x * x * q, x * y * q - z * v, x * z * q + y * v, y * x * q + z * v, c + y * y * q, y * z * q - x * v, z * x * q - y * v, z * y * q + x * v, c + z * z * q]; }

  /* ================================================================== the same, only turned */
  const LOOSE = ['boot', 'house', 'arrow', 'flag', 'heart', 'drop', 'moon', 'cloud', 'half', 'triangle', 'star'];
  const TSTEPS = [null, { shapes: 1, cards: 3 }, { n: [3, 4], cards: 3 }, { n: [4, 5], cards: 4 }, { n: [5, 5], move: 1, cards: 4 }, { n: [4, 5], flip: 1, cards: 4 }, { n: [5, 6], flip: 1, move: 1, slant: 1, cards: 5 }, { n: [5, 6], flip: 1, mark: 1, slant: 1, cards: 5 }, { bends: 2, len: [6, 7], up: 1, cards: 3 }, { bends: 3, len: [7, 9], cards: 4 }, { bends: 3, len: [8, 10], cards: 5 }];
  /** a bent row of cubes that is different from its mirror image, as in the famous experiments of Shepard and Metzler */
  function bent(L, R) {
    const n = R.int(...L.len), c = [[0, 0, 0]], used = []; let at = [0, 0, 0], left = n - 1;
    for (let b = 0; b <= L.bends; b++) {
      const dirs = TURNS.map((m) => put(m, [1, 0, 0])).filter((d) => !used.length || d.reduce((q, v, i) => q + v * used[used.length - 1][i], 0) === 0), d = R.pick(dirs), len = b === L.bends ? left : R.int(1, Math.max(1, Math.min(3, left - (L.bends - b)))); used.push(d);
      for (let i = 0; i < len; i++) { at = at.map((v, j) => v + d[j]); if (near(c, at)) return null; c.push(at); } left -= len; if (left < 0) return null;
    }
    const f = level3(c); if (c.length !== n || f.some((q) => f.filter((r) => r.reduce((a, v, i) => a + Math.abs(v - q[i]), 0) === 1).length > 2)) return null;
    return sameTurned3(f, f.map(([x, y, z]) => [-x, y, z])) ? null : f;
  }
  const clear3 = (c) => { const l = seen(c); return l.every((q) => q.all >= 2) && l.reduce((a, q) => a + q.all, 0) >= c.length * 3.3; };
  const figure = (L, R) => PW.until(() => {
    const color = R.pick(['red', 'green', 'blue', 'plum']); let p;
    if (L.shapes) {
      const l = R.sample(LOOSE, L.cards), a = R.pick([90, 180, 270]); if (l[0] === 'star' || (l[0] === 'half' && a === 0)) return null;
      p = { mode: 'shape', color, ask: l[0], cards: R.shuffle(l.map((q, i) => ({ f: q, a: i ? R.int(0, 3) * 90 : a, right: i ? 0 : 1 }))) };
    } else if (L.bends) {
      const f = bent(L, R); if (!f) return null; const show = (c) => { const l = R.shuffle(L.up ? [UPRIGHT, times(UPRIGHT, UPRIGHT), times(UPRIGHT, times(UPRIGHT, UPRIGHT))] : TURNS.slice(1)); return l.map((m) => ({ f: turned3(c, m), m })).find((q) => clear3(q.f) && JSON.stringify(q.f) !== JSON.stringify(f)); };
      if (!clear3(f)) return null; const right = show(f); if (!right) return null; const cards = [{ ...right, right: 1 }], other = level3(f.map(([x, y, z]) => [-x, y, z]));
      for (let i = 0; cards.length < L.cards && i < 40; i++) { let c = other; if (i % 2 && !L.up) { c = bent(L, R); if (!c || c.length !== f.length || sameTurned3(c, f)) continue; } const q = show(c); if (q && !cards.some((o) => JSON.stringify(o.f) === JSON.stringify(q.f))) cards.push({ f: q.f, right: 0 }); }
      if (cards.length < L.cards) return null; p = { mode: 'space', color, ask: f, cards: R.shuffle(cards) };
    } else {
      const n = R.int(...L.n), f = grown(n, R); if (L.mark) f[R.int(0, n - 1)][2] = 1; if ((L.flip && sameTurned(f, flip(f))) || (four(f).length && JSON.stringify(quarter(f)) === JSON.stringify(settle(f)))) return null;
      const angle = () => (L.slant ? R.pick([45, 90, 135, 180, 225, 270, 315]) : R.pick([90, 180, 270])), pool = [], a = angle(); if (a % 90 === 0 && JSON.stringify(four(f)[a / 90]) === JSON.stringify(settle(f))) return null;
      if (L.flip) for (let i = 0; i < 12; i++) pool.push(flip(f));
      if (L.move) for (let i = 0; i < 12; i++) { const c = f.map((q) => q.slice()), [x, y] = R.pick(c), [u, v] = R.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), k = R.int(0, n - 1); if (c.some((q) => q[0] === x + u && q[1] === y + v)) continue; c[k] = [x + u, y + v, c[k][2]]; if (linked(c)) pool.push(settle(c)); }
      if (L.mark) for (let i = 0; i < 4; i++) { const c = f.map((q) => [q[0], q[1], 0]); c[R.int(0, n - 1)][2] = 1; pool.push(c, flip(c)); }
      if (!L.flip && !L.move) for (let i = 0; i < 12; i++) pool.push(grown(n, R));
      const cards = [{ f, a, right: 1 }], look = (c) => (c.a % 90 ? `${c.a % 90}|` : '') + JSON.stringify(four(c.f)[Math.floor(c.a / 90)]);
      for (const c of L.flip ? pool : R.shuffle(pool)) { const q = { f: c, a: angle(), right: 0 }; if (cards.length < L.cards && !sameTurned(c, f) && (L.flip || !sameTurned(flip(c), f)) && !cards.some((o) => look(o) === look(q)) && cards.filter((o) => sameTurned(o.f, c)).length < (L.flip ? (L.move || L.mark ? 2 : 3) : 1)) cards.push(q); }
      if (cards.length < L.cards) return null; p = { mode: 'flat', color, ask: f, cards: R.shuffle(cards) };
    }
    p.answer = p.cards.findIndex((c) => c.right); p.cards.forEach((c) => delete c.right); return p;
  });
  PW.kind({
    id: 'turn', area: 'see', chapter: PW.since(5, 8), from: 4, name: 'Which one is the same, only turned?', line: 'turn', test: '', trains: 'turning things in the head (useful for mathematics, building and maps)',
    icon: () => [g(28, 34, 0.5, 0, PW.cut(PW.SHAPES.boot, 'red')), g(72, 66, 0.5, 90, PW.cut(PW.SHAPES.boot, 'red')), PW.line('M54 22Q76 22 78 38M70 32L78 39L85 31', 'grey', 5)],
    make: (level, R) => figure(TSTEPS[level], R),
    // from level 5 on a mirror image does not count: the example has two of them beside the right figure
    demo: (R, chapter) => figure(chapter === 5 ? { n: [4, 4], flip: 1, cards: 3 } : TSTEPS[chapter], R),
    check(p) {
      const same = p.mode === 'shape' ? (c) => c.f === p.ask : p.mode === 'flat' ? (c) => sameTurned(c.f, p.ask) : (c) => sameTurned3(c.f, p.ask), ok = p.cards.map(same), n = ok.filter(Boolean).length;
      if (p.mode === 'space' && ![p.ask, ...p.cards.map((c) => c.f)].every((c) => seen(c).every((q) => q.all >= 2))) return 'a cube cannot be seen';
      return n !== 1 ? `${n} cards are the same figure` : ok[p.answer] ? '' : 'another card is right';
    },
    view(p, ui) {
      const space = p.mode === 'space', far = (c) => { const m = [0, 1, 2].map((i) => (Math.max(...c.map((q) => q[i])) + 1) / 2); return Math.max(...c.flatMap(([x, y, z]) => range(8, (i) => Math.hypot(...flatten([x + (i & 1) - m[0], y + ((i >> 1) & 1) - m[1], z + (i >> 2) - m[2]]))))); };
      const unit = space ? 47 / Math.max(far(p.ask), ...p.cards.map((c) => far(c.f))) : 0, art = (f, r = 46, a = 0) => (p.mode === 'shape' ? g(0, 0, (r * 1.9) / 100, 0, PW.cut(PW.SHAPES[f], p.color, PW.light(a))) : space ? solid(s('g', {}), f, UNIT, p.color, unit * (r / 46)) : tiles(f, p.color, r, false, a)); let fig, at;
      const turnFlat = (a0, a1, ms, e = fig) => ui.tween(ms, (t) => e.setAttribute('transform', PW.move(...at, 1, PW.lerp(a0, a1, t)))), around1 = (ms) => (space ? ui.tween(ms, (t) => solid(fig, p.ask, around([0, 0, 1], t * 2 * Math.PI), p.color, unit * 1.5), PW.ease.inOut) : turnFlat(0, 360, ms));
      return ui.choice({
        ask: { w: 170, h: 170, draw: () => { at = [85, 85]; fig = g(85, 85, 1, 0); fig.append(...(space ? art(p.ask, 69).childNodes : [art(p.ask, 72)])); return [PW.s('circle', { cx: 85, cy: 85, r: 83, fill: '#fff', class: 'lay' }), fig]; } },
        card: { w: 104, h: 104 }, cards: p.cards.map((c) => () => g(52, 52, 1, c.a || 0, art(c.f, 46, c.a || 0))), answer: p.answer, rest: 700,
        // the right one: the figure turns until it looks the same. A wrong one: its outline is laid over the figure, and it does not fit
        async after() { const c = p.cards[p.answer]; if (space) await ui.tween(1300, (t) => solid(fig, p.ask, between(UNIT, c.m, t), p.color, unit * 1.5)); else await turnFlat(0, c.a > 180 ? c.a - 360 : c.a, 900); },
        async miss(i) {
          if (space) { await around1(2600); return; } if (p.mode === 'shape') return;
          const c = p.cards[i], e = g(...at, 1, c.a, tiles(c.f, p.color, 72, true)); fig.setAttribute('opacity', 0.55); fig.parentNode.append(e); await turnFlat(c.a > 180 ? c.a - 360 : c.a, 0, 700, e); await ui.wait(1100); e.remove(); fig.removeAttribute('opacity');
        },
        clue: () => { ui.lock(true); around1(space ? 5200 : 3200).then(() => ui.lock(false)); },
      });
    },
  });

  /* ================================================================== how many cubes? */
  const CSTEPS = [null, [2, 2, 2, 2, 4, 3], [3, 2, 2, 4, 6, 3], [3, 3, 2, 5, 9, 3], [3, 3, 3, 7, 11, 4], [3, 3, 3, 10, 15, 4], [4, 3, 3, 12, 18, 4], [4, 3, 4, 16, 23, 4], [4, 4, 4, 20, 30, 5], [5, 4, 4, 26, 38, 5], [5, 5, 5, 34, 56, 5]];
  const stack = (p) => p.h.flatMap((n, i) => range(n, (z) => [i % p.n, Math.floor(i / p.n), z]));
  const ground = (p) => p.h.map((_, i) => [i % p.n, Math.floor(i / p.n), -1]);
  /** every place shows its top or its floor, so nobody has to guess what is behind a tower */
  const honest = (p, need) => { const l = [...stack(p), ...ground(p)], v = seen(l); return p.h.every((n, i) => v[l.findIndex((c) => c[0] === i % p.n && c[1] === Math.floor(i / p.n) && c[2] === n - 1)].top >= need); };
  /** builds the towers from the front to the back: what stands behind must be high enough to be seen */
  function heights(p, top, R) {
    for (let i = p.h.length - 1; i >= 0; i--) { const x = i % p.n, y = Math.floor(i / p.n); let lo = 0; for (let k = 1; x + k < p.n && y + k < p.m; k++) lo = Math.max(lo, p.h[i + k * (p.n + 1)] - k + 1); p.h[i] = Math.min(top, R.chance(0.3) ? R.int(lo, top) : lo + R.int(0, 2)); }
    return p.h.reduce((a, b) => a + b, 0);
  }
  PW.kind({
    id: 'cubes', area: 'see', chapter: PW.since(3), from: 5, name: 'How many cubes?', line: 'cubes', test: '', trains: 'imagining what cannot be seen, counting in groups',
    icon: () => [solid(g(50, 54), [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], UNIT, 'yellow', 23, [1, 1, 1])],
    make: (level, R) => PW.until(() => {
      const [n, m, top, lo, hi, cards] = CSTEPS[level], p = { n, m, h: Array(n * m).fill(0) }, sum = heights(p, top, R);
      if (sum < lo || sum > hi || !linked(p.h.map((h, i) => [i % n, Math.floor(i / n), h]).filter((c) => c[2])) || !honest(p, level < 5 ? 2 : 1)) return null;
      const c = stack(p), v = seen([...c, ...ground(p)]), hidden = c.filter((_, i) => !v[i].all).length; if (hidden < [0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 7][level] || !p.h.includes(level > 6 ? 0 : p.h[0])) return null;
      // the most tempting wrong number is the one of the cubes that can be seen
      const list = [sum], pool = [hidden ? sum - hidden : sum + 1, ...R.shuffle([sum - 1, sum + 1, sum + 2, sum - 2, sum + 3])]; for (const q of pool) if (q > 0 && !list.includes(q) && list.length < cards) list.push(q);
      p.cards = list.sort((a, b) => a - b); p.answer = p.cards.indexOf(sum); return p;
    }),
    check(p) { const n = stack(p).length; if (!honest(p, 1)) return 'a place is hidden, the number is not certain'; return p.cards.filter((c) => c === n).length === 1 && p.cards[p.answer] === n ? '' : 'the number is wrong'; },
    view(p, ui) {
      const all = stack(p), top = Math.max(...p.h), k = Math.min(230 / ((p.n + p.m) * 0.866), 210 / ((p.n + p.m) * 0.5 + top)), mid = [0, 0, 0], corner = [flatten([0, 0, top]), flatten([p.n, p.m, 0]), flatten([p.n, 0, 0]), flatten([0, p.m, 0]), ...all.map(([x, y, z]) => flatten([x, y, z + 1]))], b = box(corner), w = (b.x1 - b.x0) * k + 20, h = (b.y1 - b.y0) * k + 20; let pic;
      const floor = () => ground(p).map(([x, y]) => s('path', { d: [[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]].map((q, i) => (i ? 'L' : 'M') + flatten(q).map((v) => (v * k).toFixed(1)).join(' ')).join('') + 'Z', fill: '#fff', stroke: PW.TINT.line, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }));
      const show = (z) => solid(pic, all.filter((c) => c[2] < z), UNIT, 'wood', k, mid);
      /** the tower is built up again, one layer after the other */
      const layers = async (ms) => { for (let z = 1; z <= top; z++) { show(z); ui.snd('put'); await ui.wait(ms); } };
      return ui.choice({
        ask: { w: w + 96, h: Math.max(h, 110), draw: () => { pic = s('g', {}); show(99); const y = Math.max(h, 110) / 2; return [g(10 - b.x0 * k, 10 - b.y0 * k + Math.max(0, (110 - h) / 2), 1, 0, floor(), pic), HOLE(w + 8, y - 40, 80)]; } },
        card: { w: 84, h: 84 }, cards: p.cards.map((n) => () => (ui.level < 4 && n < 10 ? [PW.text(n, 42, 31, 46), range(n, (i) => s('circle', { cx: 42 + ((i % 5) - (Math.min(5, n - (i > 4 ? 5 : 0)) - 1) / 2) * 13, cy: i > 4 ? 77 : 64, r: 4.6, fill: PW.TINT.wood }))] : PW.text(n, 42, 42, 46))), answer: p.answer, gap: { x: w + 48, y: Math.max(h, 110) / 2 }, ratio: 1,
        miss: async () => { await ui.wait(250); await layers(850); }, after: async () => { for (let z = 1; z <= top; z++) { show(z); ui.snd('note', 58 + 4 * z); await ui.wait(260); } },
        clue: () => { ui.lock(true); layers(1500).then(() => ui.lock(false)); },
      });
    },
  });

  /* ================================================================== fold and open again */
  // fold lines: x = c, y = c, x - y = c, x + y = c, all inside the paper from 0 to 1
  const LINES = [0.25, 0.5, 0.75].flatMap((c) => [['x', c], ['y', c]]).concat([-0.5, 0, 0.5].map((c) => ['d', c]), [0.5, 1, 1.5].map((c) => ['e', c]));
  const over = { x: ([x, y], c) => [2 * c - x, y], y: ([x, y], c) => [x, 2 * c - y], d: ([x, y], c) => [y + c, x - c], e: ([x, y], c) => [c - y, c - x] };
  const beside = { x: ([x], c) => x - c, y: ([, y], c) => y - c, d: ([x, y], c) => x - y - c, e: ([x, y], c) => x + y - c };
  const back = (q, [l, c]) => over[l](q, c), where = (q, [l, c]) => beside[l](q, c), eq = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6, SHEET = [[0, 0], [1, 0], [1, 1], [0, 1]];
  function half(poly, line, keep) { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], u = where(a, line) * keep, v = where(b, line) * keep; if (u >= -1e-9) out.push(a); if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) out.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]); }); return out; }
  const edgeAway = (q, poly) => Math.min(...poly.map((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l; }));
  /** all states of the paper: [whole, after the first fold, ...] */
  const states = (folds) => folds.reduce((l, [line, keep]) => l.concat([half(l[l.length - 1], line, keep)]), [SHEET]);
  const tidy = (holes) => holes.map(([x, y, t]) => [+x.toFixed(4), +y.toFixed(4), t]).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  const unfold = (holes, folds) => { let l = holes.map((q) => q.slice()); for (const [line] of folds.slice().reverse()) l = l.concat(l.map((q) => [...back(q, line), q[2]])); return tidy(l); };
  const HALVES = ['heart', 'triangle', 'star', 'house', 'drop', 'arrow', 'cross', 'hexagon', 'flower', 'circle'], UPSIDE = ['heart', 'triangle', 'star', 'house', 'drop', 'arrow'];
  const FSTEPS = [null, { cut: 1, kinds: ['other', 'other'] }, { cut: 1, kinds: ['half', 'other', 'other'] }, { cut: 1, kinds: ['half', 'swap', 'turned'] }, { folds: 1, straight: 1, holes: 1, cards: 3 }, { folds: 1, holes: 2, cards: 4 }, { folds: 2, straight: 1, holes: 1, cards: 4 }, { folds: 2, holes: 1, cards: 4 }, { folds: 2, holes: 2, cards: 5 }, { folds: 2, holes: 2, two: 1, cards: 5 }, { folds: 3, holes: 1, cards: 6 }];
  PW.kind({
    id: 'fold', area: 'see', chapter: PW.since(4, 6), from: 5, name: 'How does it look when it is open?', line: 'fold', test: '', trains: 'thinking in steps, imagining a movement',
    icon: () => [PW.s('path', { d: 'M12 16H50V84H12Z', fill: 'none', stroke: PW.TINT.grey, 'stroke-width': 3, 'stroke-dasharray': '7 6' }), PW.cut('M50 16H88V84H50Z', 'green'), PW.s('circle', { cx: 68, cy: 50, r: 9, fill: '#fff' }), PW.line('M22 34Q36 20 50 32', 'ink', 4)],
    make: (level, R) => PW.until(() => {
      const L = FSTEPS[level];
      if (L.cut) {
        const shape = R.pick(HALVES), rest = R.shuffle(HALVES.filter((q) => q !== shape && !(shape === 'circle' && q === 'hexagon') && !(shape === 'hexagon' && q === 'circle')));
        // a circle upside down is the same circle: then another shape takes that card
        const cards = R.shuffle([['full', shape], ...L.kinds.map((k) => (k === 'other' || (k === 'turned' && !UPSIDE.includes(shape)) ? ['full', rest.pop()] : [k, shape]))]); return { mode: 'cut', shape, side: R.pick([1, -1]), cards, answer: cards.findIndex((c) => c[0] === 'full' && c[1] === shape) };
      }
      const folds = [[R.pick(LINES.filter(([l, c]) => (L.straight ? (l === 'x' || l === 'y') && c === 0.5 : c === (l === 'd' ? 0 : l === 'e' ? 1 : 0.5)))), R.pick([1, -1])]];
      while (folds.length < L.folds) { const now = states(folds).pop(), l = LINES.filter((q) => (!L.straight || q[0] === 'x' || q[0] === 'y') && now.every((a) => now.some((b) => eq(back(a, q), b))) && now.some((a) => where(a, q) > 1e-6)); if (!l.length) return null; folds.push([R.pick(l), R.pick([1, -1])]); }
      const last = states(folds).pop(), spots = range(16, (i) => [((i % 4) + 0.5) / 4, (Math.floor(i / 4) + 0.5) / 4]).filter((q) => Math.abs(edgeAway(q, last)) > 0.07 && last.every((a, i) => edgeAway(q, last) * edgeAway(last.reduce((m, b) => [m[0] + b[0] / last.length, m[1] + b[1] / last.length], [0, 0]), last) > 0)); if (spots.length < L.holes) return null;
      const holes = tidy(R.sample(spots, L.holes).map((q, i) => [...q, L.two ? i : 0])), right = unfold(holes, folds), wrong = [], add = (l) => { const t = tidy(l); if (t.every(([x, y]) => x > 0.05 && x < 0.95 && y > 0.05 && y < 0.95) && new Set(t.map((q) => q.slice(0, 2).join())).size === t.length && JSON.stringify(t) !== JSON.stringify(right) && !near(wrong, t)) wrong.push(t); };
      const pool = [() => add(holes)]; folds.forEach((_, i) => { if (folds.length > 1) pool.push(() => add(unfold(holes, folds.filter((q, j) => j !== i)))); });
      // the holes are pushed over instead of mirrored, or mirrored at a wrong line
      for (let i = 0; i < 6; i++) { pool.push(() => { let l = holes; for (const f of folds.slice().reverse()) { const other = R.pick([['x', 0.5], ['y', 0.5], ['d', 0], ['e', 1]]); l = l.concat(l.map((q) => (R.chance(0.5) ? [...back(q, other), q[2]] : [...back(q, f[0]), q[2]]))); } add(l); }); pool.push(() => { const l = right.map((q) => q.slice()), k = R.int(0, l.length - 1), j = R.int(0, 1); l[k][j] += R.pick([-0.25, 0.25]); add(l); }); }
      const first = R.chance(0.6) ? pool.shift() : null; first?.(); for (const f of R.shuffle(pool)) if (wrong.length < L.cards - 1) f(); if (wrong.length < L.cards - 1) return null;
      const cards = R.shuffle([right, ...wrong.slice(0, L.cards - 1)]); return { mode: 'punch', folds, holes, cards, answer: cards.findIndex((c) => JSON.stringify(c) === JSON.stringify(right)) };
    }),
    /** the other way round: every place of the open paper is folded and must land exactly on a hole */
    check(p) {
      if (p.mode === 'cut') { const n = p.cards.filter((c) => c[0] === 'full' && c[1] === p.shape).length; return n === 1 && p.cards[p.answer][1] === p.shape && p.cards[p.answer][0] === 'full' && (!p.cards.some((c) => c[0] === 'turned') || UPSIDE.includes(p.shape)) ? '' : 'not one right card'; }
      const lands = (q) => p.folds.reduce((a, [line, keep]) => (where(a, line) * keep < 0 ? back(a, line) : a), q), on = (q, t) => p.holes.some((o) => o[2] === t && eq(lands(q), o)), grid = range(16, (i) => [((i % 4) + 0.5) / 4, (Math.floor(i / 4) + 0.5) / 4]);
      const ok = p.cards.map((c) => c.every((q) => on(q, q[2])) && [0, 1].every((t) => grid.every((q) => !on(q, t) || c.some((o) => o[2] === t && eq(o, q))))), n = ok.filter(Boolean).length;
      return n !== 1 ? `${n} cards fit` : ok[p.answer] ? '' : 'another card fits';
    },
    view(p, ui) {
      const N = 84, X = (v) => +(8 + v * N).toFixed(1), d = (poly) => poly.map((q, i) => `${i ? 'L' : 'M'}${X(q[0])} ${X(q[1])}`).join('') + 'Z', FRONT = 'green', BACK = '#9fd6ca';
      const holeArt = (l) => l.map(([x, y, t]) => (t ? PW.rect(X(x) - 5.4, X(y) - 5.4, 10.8, 10.8, 1, '#fff', { stroke: '#2c7d6f', width: 1.4 }) : s('circle', { cx: X(x), cy: X(y), r: 6, fill: '#fff', stroke: '#2c7d6f', 'stroke-width': 1.4 })));
      const crease = ([l, c], poly) => { const q = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], u = beside[l](a, c), v = beside[l](b, c); if (Math.abs(u) < 1e-9) q.push(a); else if (u * v < -1e-12) q.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]); }); return q.length > 1 ? PW.line(`M${X(q[0][0])} ${X(q[0][1])}L${X(q[1][0])} ${X(q[1][1])}`, '#fff', 2.4, { dash: '6 5' }) : null; };
      const middle = (poly) => poly.reduce((m, b) => [m[0] + b[0] / poly.length, m[1] + b[1] / poly.length], [0, 0]);
      /** a bent arrow from the part that moves to the part that stays */
      const arrow = (poly, [line, keep]) => { const a = middle(half(poly, line, -keep)), b = middle(half(poly, line, keep)), A = [X(a[0]), X(a[1])], B = [X(b[0]), X(b[1])], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [(A[1] - B[1]) / l, (B[0] - A[0]) / l], k = n[1] > 0 ? -1 : 1, C = [(A[0] + B[0]) / 2 + n[0] * k * l * 0.55, (A[1] + B[1]) / 2 + n[1] * k * l * 0.55], w = Math.atan2(B[1] - C[1], B[0] - C[0]), h = (q) => `${B[0] - Math.cos(w + q) * 9} ${B[1] - Math.sin(w + q) * 9}`; return PW.line(`M${A}Q${C} ${B}M${h(0.55)}L${B}L${h(-0.55)}`, 'ink', 3.4); };
      const cutHalf = (shape, side) => { const id = `h${side > 0 ? 'r' : 'l'}`; return [s('clipPath', { id }, s('rect', { x: side > 0 ? 50 : 0, y: 0, width: 50, height: 100 })), s('g', { 'clip-path': `url(#${id})` }, g(50, 50, 0.52, 0, PW.cut(PW.SHAPES[shape], '#fff', { flat: true, stroke: '#2c7d6f', width: 3 })))]; };
      const open = (inner) => [PW.cut(d(SHEET), FRONT), inner];
      const card = (c) => (p.mode === 'punch' ? open(holeArt(c)) : open(c[0] === 'half' ? cutHalf(c[1], p.side) : c[0] === 'swap' ? [g(p.side > 0 ? -21 : 21, 0, 1, 0, cutHalf(c[1], p.side)), g(p.side > 0 ? 21 : -21, 0, 1, 0, cutHalf(c[1], -p.side))] : g(50, 50, 0.52, c[0] === 'turned' ? 180 : 0, PW.cut(PW.SHAPES[c[1]], '#fff', { flat: true, stroke: '#2c7d6f', width: 3 }))));
      const folds = p.mode === 'cut' ? [[['x', 0.5], p.side]] : p.folds, st = states(folds), n = st.length, last = () => [s('path', { d: d(SHEET), fill: 'none', stroke: PW.TINT.line, 'stroke-width': 2, 'stroke-dasharray': '5 5' }), PW.cut(d(st[n - 1]), BACK), p.mode === 'cut' ? cutHalf(p.shape, p.side) : holeArt(p.holes)];
      const per = ui.wide || n < 3 ? n + 1 : Math.ceil((n + 1) / 2), rows = Math.ceil((n + 1) / per), at = (i) => [(i % per) * 128, Math.floor(i / per) * 112], step = []; let final;
      const draw = () => [...st.map((poly, i) => { const [x, y] = at(i), e = i < n - 1 ? g(x, y, 1, 0, i ? s('path', { d: d(SHEET), fill: 'none', stroke: PW.TINT.line, 'stroke-width': 2, 'stroke-dasharray': '5 5' }) : null, PW.cut(d(poly), i ? BACK : FRONT), crease(folds[i][0], poly), arrow(poly, folds[i])) : (final = g(x, y, 1, 0, last())); step.push(e); return [e, (i + 1) % per ? PW.line(`M${x + 106} 50h12m-5 -5l5 5l-5 5`.replace(' 50h', ` ${y + 50}h`), 'grey', 3) : null]; }).flat(), HOLE(at(n)[0] + 4, at(n)[1] + 4, 92)];
      /** the paper opens again, fold after fold, and the holes double */
      const opening = async (until, ms) => { let l = p.holes; for (let i = n - 2; i >= until; i--) { l = p.mode === 'cut' ? l : tidy(l.concat(l.map((q) => [...back(q, folds[i][0]), q[2]]))); final.replaceChildren(s('path', { d: d(SHEET), fill: 'none', stroke: PW.TINT.line, 'stroke-width': 2, 'stroke-dasharray': '5 5' }), PW.cut(d(st[i]), i ? BACK : FRONT), ...(p.mode === 'cut' ? [g(50, 50, 0.52, 0, PW.cut(PW.SHAPES[p.shape], '#fff', { flat: true, stroke: '#2c7d6f', width: 3 }))] : holeArt(l)), PW.line('', 'ink')); ui.snd('fold'); await ui.wait(ms); } };
      return ui.choice({
        ask: { w: per * 128 - 28, h: rows * 112 - 12, draw }, card: { w: 100, h: 100 }, cards: p.cards.map((c) => () => card(c)), answer: p.answer, gap: { x: at(n)[0] + 50, y: at(n)[1] + 50 }, side: ui.wide ? false : undefined, turns: true,
        async miss() { if (n < 3) return; await opening(n - 2, 1500); final.replaceChildren(...last()); }, after: () => opening(0, 420),
        clue: async () => { for (const e of step) { ui.ring(e, { ms: 1300, pad: 3 }); ui.snd('fold'); await ui.wait(1400); } },
        clue2: (ask) => { if (p.mode === 'punch') ask.parentNode.querySelectorAll('.card svg').forEach((e) => folds.forEach((f, i) => e.append(crease(f[0], st[i]) || ''))); },
      });
    },
  });

  /* ================================================================== which pieces make the whole?
   * every square is cut into four little triangles (0 above, 1 right, 2 below, 3 left): [x, y, t] */
  const tri = ([x, y, t]) => { const c = [x + 0.5, y + 0.5], q = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; return [q[t], q[(t + 1) % 4], c]; };
  const center = (q) => { const l = tri(q); return [(l[0][0] + l[1][0] + l[2][0]) / 3, (l[0][1] + l[1][1] + l[2][1]) / 3]; };
  const sit = (c) => { const x = Math.min(...c.map((q) => q[0])), y = Math.min(...c.map((q) => q[1])); return c.map((q) => [q[0] - x, q[1] - y, q[2]]).sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2]); };
  const spin = (c, n = 1) => { for (let i = 0; i < n; i++) c = c.map(([x, y, t]) => [-y - 1, x, (t + 1) % 4]); return sit(c); }, over2 = (c) => sit(c.map(([x, y, t]) => [-x - 1, y, (4 - t) % 4]));
  const joined = (c) => { const e = c.map((q) => tri(q).map((a, i, l) => [a, l[(i + 1) % 3]].map((v) => v.join()).sort().join('|'))), left = new Set(range(c.length).slice(1)), todo = [0]; while (todo.length) { const a = todo.pop(); for (const b of [...left]) if (e[a].some((k) => e[b].includes(k))) { left.delete(b); todo.push(b); } } return !left.size; };
  const area = (w, h, ok = () => true) => range(w * h * 4, (i) => [(i >> 2) % w, Math.floor((i >> 2) / w), i & 3]).filter((q) => ok(...center(q)));
  const WHOLES = { small: () => area(3, 3), flat: () => area(4, 3), big: () => area(4, 4), long: () => area(5, 3), roof: () => area(4, 4, (x, y) => y > 2 || (x + y > 2 && x - y < 2)), peak: () => area(4, 4, (x, y) => x > y), slope: () => area(5, 3, (x, y) => x + y > 2) };
  const PSTEPS = [null, { of: ['small'], k: 2, cuts: ['line', 'slant'], cards: 3 }, { of: ['small', 'flat'], k: 2, cuts: ['line', 'slant'], cards: 4 }, { of: ['flat', 'small'], k: 2, cuts: ['step', 'slant', 'tab'], cards: 4 }, { of: ['flat', 'roof', 'peak'], k: 2, cuts: ['step', 'slant', 'tab'], cards: 5, turn: 1 }, { of: ['flat', 'big'], k: 3, cuts: ['line', 'slant'], cards: 5 }, { of: ['big', 'roof', 'flat'], k: 3, cuts: ['line', 'slant', 'step'], cards: 5 }, { of: ['flat', 'big', 'peak'], k: 3, cuts: ['slant', 'line'], cards: 5, turn: 1 }, { of: ['big', 'roof', 'long'], k: 3, cuts: ['step', 'slant', 'tab'], cards: 6, turn: 1 }, { of: ['big', 'long', 'slope'], k: 3, cuts: ['step', 'slant', 'tab'], cards: 6, turn: 1 }, { of: ['big', 'long', 'slope'], k: 4, cuts: ['slant', 'step', 'line', 'tab'], cards: 7, turn: 1 }];
  function cutUp(whole, k, kinds, R) {
    let parts = [whole];
    while (parts.length < k) {
      const i = parts.reduce((m, q, j) => (q.length > parts[m].length ? j : m), 0), p = parts[i], b = box(p.flatMap(tri)), kind = R.pick(kinds), up = R.chance(0.5), c = R.int(1, 4), at = R.int(1, 3), e = R.pick([-1, 1]);
      const side = kind === 'line' ? (x, y) => (up ? x : y) < c : kind === 'slant' ? (x, y) => (up ? x + y < c + at : x - y < c - at) : kind === 'step' ? (x, y) => (up ? x < c + (y < at ? 0 : e) : y < c + (x < at ? 0 : e)) : (x, y) => (up ? x < c + (Math.floor(y) === at ? e : 0) : y < c + (Math.floor(x) === at ? e : 0));
      const A = p.filter((q) => side(...center(q))), B = p.filter((q) => !side(...center(q))); if (A.length < 4 || B.length < 4 || !joined(A) || !joined(B) || b.x1 < 0) return null; parts.splice(i, 1, A, B);
    }
    return parts;
  }
  /** all ways to choose pieces that cover the whole exactly; pieces may be turned and turned over */
  function covers(whole, pieces, k) {
    const W = Math.max(...whole.map((q) => q[0])) + 1, H = Math.max(...whole.map((q) => q[1])) + 1, bit = ([x, y, t]) => 1n << BigInt((y * W + x) * 4 + t), full = whole.reduce((m, q) => m | bit(q), 0n);
    const spots = pieces.map((p) => { const forms = new Map(); for (const f of [p, over2(p)]) for (let i = 0; i < 4; i++) { const q = spin(f, i); forms.set(JSON.stringify(q), q); } const out = new Set(); for (const f of forms.values()) { const w = Math.max(...f.map((q) => q[0])) + 1, h = Math.max(...f.map((q) => q[1])) + 1; for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) { const m = f.reduce((a, q) => a | bit([q[0] + x, q[1] + y, q[2]]), 0n); if ((m & ~full) === 0n) out.add(m); } } return [...out]; });
    const good = [], go = (i, set, size) => { if (set.length === k) { if (size === whole.length && fit(full, set)) good.push(set.slice()); return; } if (i >= pieces.length) return; go(i + 1, [...set, i], size + pieces[i].length); go(i + 1, set, size); };
    const fit = (rest, set) => { if (!set.length) return rest === 0n; const low = rest & -rest; return set.some((i, j) => spots[i].some((m) => m & low && (m & ~rest) === 0n && fit(rest ^ m, set.filter((_, q) => q !== j)))); };
    go(0, [], 0); return good;
  }
  PW.kind({
    id: 'parts', area: 'see', chapter: PW.since(4, 5), from: 5, name: 'Which pieces make the whole?', line: 'parts', test: 'Visual Puzzles', trains: 'taking shapes apart and putting them together in the head',
    icon: () => [PW.cut('M10 14H56L32 50H10Z', 'blue'), PW.cut('M64 14H90V50H40Z', 'blue'), PW.line('M34 62L50 72L66 62', 'grey', 4), PW.rect(28, 76, 44, 18, 2, 'blue')],
    make: (level, R) => PW.until(() => {
      const L = PSTEPS[level], name = R.pick(L.of), whole = WHOLES[name](), right = cutUp(whole, L.k, L.cuts, R); if (!right) return null;
      const pieces = right.map((c) => ({ c, r: L.turn ? R.int(0, 3) : 0, in: 1 })), key = (c) => [0, 1].flatMap((f) => range(4, (i) => JSON.stringify(spin(f ? over2(c) : c, i)))).sort()[0], have = new Set(pieces.map((q) => key(q.c))); if (have.size < L.k) return null;
      for (let i = 0; pieces.length < L.cards && i < 60; i++) { const other = cutUp(whole, L.k, L.cuts, R); if (!other) continue; const c = R.pick(other), id = key(c); if (have.has(id) || c.length > whole.length * 0.7) continue; have.add(id); pieces.push({ c, r: L.turn ? R.int(0, 3) : 0 }); }
      if (pieces.length < L.cards) return null; const list = R.shuffle(pieces), p = { whole: name, k: L.k, color: R.pick(['blue', 'red', 'green', 'plum']), pieces: list.map((q) => ({ c: q.c, r: q.r })), answer: list.map((q, i) => (q.in ? i : -1)).filter((i) => i >= 0) };
      return PW.kinds.parts.check(p) ? null : p;
    }),
    check(p) { const l = covers(WHOLES[p.whole](), p.pieces.map((q) => sit(q.c)), p.k); return l.length !== 1 ? `${l.length} ways to choose` : l[0].join() === p.answer.join() ? '' : 'other pieces are right'; },
    view(p, ui) {
      const whole = WHOLES[p.whole](), U = 30, n = p.pieces.length, wide = ui.wide, shown = p.pieces.map((q) => spin(q.c, q.r)), size = Math.max(3, ...shown.map((c) => Math.max(...c.map((q) => Math.max(q[0], q[1]))) + 1)) * U + 26, wb = box(whole.flatMap(tri)), ww = wb.x1 * U, wh = wb.y1 * U;
      // as many cards in a row as make everything biggest
      const G = 12, fit = (cols) => { const rows = Math.ceil(n / cols), cw = cols * (size + G) - G, ch = rows * (size + G) - G, W = wide ? ww + 46 + cw + 12 : Math.max(cw, ww) + 12, H = wide ? Math.max(ch, wh + 40) + 12 : wh + 46 + ch + 12; return { cols, rows, cw, ch, W, H, k: Math.min(ui.room.w / W, ui.room.h / H) }; };
      const { cols, rows, cw, ch, W, H } = [2, 3, 4].map(fit).sort((x, y) => y.k - x.k)[0], st = ui.stage(W, H);
      const ox = wide ? 6 : (W - ww) / 2, oy = wide ? (H - wh - 34) / 2 : 6, cx = wide ? ww + 52 : (W - cw) / 2, cy = wide ? (H - ch) / 2 : wh + 52, art = (c, r, color) => { const l = spin(c, r), b = box(l.flatMap(tri)); return PW.cut(outline(l.map(tri), U, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), color); };
      const shadow = s('path', { d: outline(whole.map(tri), U, -ox / U, -oy / U), fill: PW.color(p.color), opacity: 0.999 }), rings = range(p.k, (i) => s('circle', { cx: ox + ww / 2 + (i - (p.k - 1) / 2) * 24, cy: oy + wh + 21, r: 7, fill: '#fff', stroke: PW.TINT.grey, 'stroke-width': 2.4 })); st.append(PW.cut(outline(whole.map(tri), U, -ox / U, -oy / U), p.color), shadow, ...rings);
      let on = [], over = false; const cards = p.pieces.map((q, i) => {
        const inRow = i >= (rows - 1) * cols ? n - (rows - 1) * cols : cols, x = cx + (i % cols) * (size + G) + ((cols - inRow) * (size + G)) / 2, y = cy + Math.floor(i / cols) * (size + G), paper = PW.rect(x, y, size, size, 10, '#fff', { class: 'lay' }), e = g(0, 0, 1, 0, paper, g(x + size / 2, y + size / 2, 1, 0, art(q.c, q.r, p.color)));
        e.x = x + size / 2; e.y = y + size / 2; e.paper = paper; st.append(e); ui.tap(e, () => press(i), { label: `${i + 1}` }); return e;
      });
      const mark = () => { cards.forEach((e, i) => { const y = on.includes(i); e.classList.toggle('picked', y); e.paper.setAttribute('stroke', y ? PW.INK : 'none'); e.paper.setAttribute('stroke-width', y ? 4 : 0); }); rings.forEach((r, i) => r.setAttribute('fill', i < on.length ? PW.INK : '#fff')); };
      async function press(i) {
        if (over || v.locked) return; on = on.includes(i) ? on.filter((q) => q !== i) : [...on, i]; mark(); ui.snd(on.includes(i) ? 'take' : 'put'); if (on.length < p.k) return;
        ui.lock(true); await ui.wait(260);
        if (on.slice().sort((a, b) => a - b).join() !== p.answer.join()) { ui.wrong(cards[on[0]]); on.slice(1).forEach((q) => ui.flash(cards[q], 'oops')); await ui.wait(750); on = []; mark(); ui.lock(false); return; }
        over = true; const move = p.answer.map((q) => { const { c, r } = p.pieces[q], b = box(c.flatMap(tri)), e = g(cards[q].x, cards[q].y, 1, r * 90, art(c, 0, p.color)); st.append(e); cards[q].lastChild.remove(); return { e, x: cards[q].x, y: cards[q].y, r: r === 3 ? -90 : r * 90, tx: ox + ((b.x0 + b.x1) / 2) * U, ty: oy + ((b.y0 + b.y1) / 2) * U }; });
        cards.forEach((e) => e.classList.add('soft')); shadow.previousSibling.setAttribute('opacity', 0.16); shadow.setAttribute('opacity', 0);
        for (const m of move) { m.e.querySelectorAll('path')[1].setAttribute('stroke', '#fff'); m.e.querySelectorAll('path')[1].setAttribute('stroke-width', 2.4); ui.snd('take'); await ui.tween(620, (t) => m.e.setAttribute('transform', PW.move(PW.lerp(m.x, m.tx, t), PW.lerp(m.y, m.ty, t), 1, m.r * (1 - t)))); ui.snd('put'); }
        ui.lock(false); ui.done();
      }
      const v = PW.sheet.current || { locked: 0 }, K = ui.anew(); let gone = 0;
      const lay = (e) => { e.classList.add('dim'); ui.off(e); };
      if (K.was) { K.was.away.forEach((i) => lay(cards[i])); gone = K.was.gone; on = K.was.on; mark(); }
      K.tell = () => ({ on, gone, away: range(n).filter((i) => cards[i].classList.contains('dim')) });
      return {
        next: () => { if (over) return null; const bad = on.find((i) => !p.answer.includes(i)); return bad !== undefined ? { tap: cards[bad] } : { tap: cards[p.answer.find((i) => !on.includes(i))] }; },
        clue(q) {
          if (q === 1) { const c = p.pieces[p.answer[0]].c, e = s('path', { d: outline(c.map(tri), U, -ox / U, -oy / U), fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-dasharray': '8 6', 'stroke-linejoin': 'round' }); st.append(e); ui.wait(5000).then(() => e.remove()); return true; }
          const bad = cards.filter((e, i) => !p.answer.includes(i) && !e.classList.contains('dim')); if (!bad.length || gone++) return false; on = []; mark(); bad.slice(0, Math.ceil(bad.length / 2)).forEach(lay); return true;
        },
      };
    },
  });

  /* ================================================================== the mirror */
  const MSTEPS = [null, { w: 2, h: 3, n: [2, 3], c: 1 }, { w: 2, h: 4, n: [3, 4], c: 1 }, { w: 3, h: 4, n: [4, 5], c: 1 }, { w: 3, h: 5, n: [5, 6], c: 2 }, { w: 3, h: 5, n: [6, 8], c: 2, down: 1 }, { w: 3, h: 6, n: [8, 10], c: 3, down: 1 }, { w: 4, h: 6, n: [9, 12], c: 3, down: 1 }, { w: 3, h: 3, n: [3, 4], c: 2, both: 1 }, { w: 3, h: 3, n: [5, 6], c: 3, both: 1 }, { size: 6, n: [8, 10], c: 3, slant: 1 }];
  /** the field that lies on the other side; a = axis: x (left | right), y (above | below), d (over the corner) */
  const across = (a, x, y, W, H) => (a === 'x' ? [W - 1 - x, y] : a === 'y' ? [x, H - 1 - y] : [y, x]);
  const mirrored = (L, R) => PW.until(() => {
    const colors = R.sample(['red', 'yellow', 'green', 'blue', 'plum'], L.c); let W, H, axes, free;
    if (L.slant) { W = H = L.size; axes = ['d']; free = range(W * H, (i) => [i % W, Math.floor(i / W)]).filter(([x, y]) => x < y); }
    else { axes = L.both ? ['x', 'y'] : [L.down && R.chance(L.down / 2) ? 'y' : 'x']; [W, H] = L.both ? [2 * L.w, 2 * L.h] : axes[0] === 'x' ? [2 * L.w, L.h] : [L.h, 2 * L.w]; free = range(W * H, (i) => [i % W, Math.floor(i / W)]).filter(([x, y]) => (axes[0] === 'y' ? y < H / 2 : x < W / 2 && (!L.both || y < H / 2))); }
    const n = R.int(...L.n), cells = R.sample(free, n).map(([x, y], i) => [x, y, i < L.c ? i : R.int(0, L.c - 1)]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); if (new Set(cells.map((c) => c[1])).size < 2 || new Set(cells.map((c) => c[0])).size < 2) return null;
    return { W, H, axes, colors, cells };
  });
  PW.kind({
    id: 'mirror', area: 'see', chapter: PW.since(4, 8, 10), from: 5, name: 'Finish the other half', line: 'mirror', test: '', trains: 'exact looking, order in space, symmetry',
    icon: () => [PW.line('M50 8V92', 'grey', 4, { dash: '8 7' }), PW.cut('M44 18C20 10 8 26 14 42C18 52 32 54 44 50ZM44 54C26 54 18 66 24 78C30 88 42 84 44 72Z', 'red'), s('path', { d: 'M56 18C80 10 92 26 86 42C82 52 68 54 56 50ZM56 54C74 54 82 66 76 78C70 88 58 84 56 72Z', fill: 'none', stroke: PW.TINT.grey, 'stroke-width': 3, 'stroke-dasharray': '6 5' })],
    make: (level, R) => mirrored(MSTEPS[level], R),
    // 4 = two colours (another press changes the colour), and the mirror may lie; 8 = two mirrors; 10 = a slanted one
    demo: (R, chapter) => mirrored({ 4: { w: 2, h: 3, n: [2, 2], c: 2, down: 2 }, 8: { w: 2, h: 2, n: [2, 2], c: 1, both: 1 }, 10: { size: 4, n: [3, 3], c: 1, slant: 1 } }[chapter] || MSTEPS[1], R),
    /** the finished picture must look the same in every mirror, and the given part must not be symmetric with itself */
    check(p) { const all = whole(p); for (const a of p.axes) for (const k in all) { const [x, y] = k.split(',').map(Number), m = across(a, x, y, p.W, p.H); if (all[m.join()] !== all[k]) return 'not symmetric'; } return Object.keys(all).length === p.cells.length * 2 ** p.axes.length ? '' : 'a field lies on the mirror'; },
    view(p, ui) {
      // upright on a phone the picture is laid on its side, so that the fields stay big
      const turn = !ui.wide && p.W > p.H, W = turn ? p.H : p.W, H = turn ? p.W : p.H, axes = p.axes.map((a) => (turn ? { x: 'y', y: 'x', d: 'd' }[a] : a)), cells = p.cells.map(([x, y, c]) => (turn ? [y, x, c] : [x, y, c])), goal = whole({ W, H, axes, cells }), given = new Set(cells.map((c) => `${c[0]},${c[1]}`));
      const U = 60, slant = axes[0] === 'd', st = ui.stage(W * U + 20, H * U + 20), X = (v) => 10 + v * U, mine = {}, box1 = {}, inside = (x, y) => (slant ? x < y : axes.every((a) => (a === 'x' ? x < W / 2 : y < H / 2))); let over = false;
      const art = (c) => PW.cut('M-23 -26H23Q26 -26 26 -23V23Q26 26 23 26H-23Q-26 26 -26 23V-23Q-26 -26 -23 -26Z', p.colors[c]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = `${x},${y}`; if (slant && x === y) { st.append(PW.rect(X(x) + 2, X(y) + 2, U - 4, U - 4, 7, 'shade')); continue; } const own = inside(x, y), e = g(X(x) + U / 2, X(y) + U / 2, 1, 0, PW.rect(-U / 2 + 2, -U / 2 + 2, U - 4, U - 4, 7, own ? '#eef2f0' : '#fff', { stroke: 'line', width: own ? 1 : 2 })); st.append(e);
        if (own) { if (given.has(k)) e.append(art(goal[k])); } else { box1[k] = e; ui.tap(e, () => press(k), { label: `${x + 1} ${y + 1}` }); }
      }
      for (const a of axes) st.append(PW.line(a === 'x' ? `M${X(W / 2)} 2V${H * U + 18}` : a === 'y' ? `M2 ${X(H / 2)}H${W * U + 18}` : `M4 4L${W * U + 16} ${H * U + 16}`, 'ink', 6));
      const wrong = () => Object.keys(box1).filter((k) => mine[k] !== goal[k]), paint = (k) => { box1[k].querySelector('.cut')?.remove(); if (mine[k] !== undefined) box1[k].append(art(mine[k])); };
      function press(k) {
        if (over) return; const c = mine[k] === undefined ? 0 : mine[k] + 1; if (c >= p.colors.length) delete mine[k]; else mine[k] = c; paint(k); ui.snd(mine[k] === undefined ? 'take' : 'put'); const bad = wrong();
        if (!bad.length) { over = true; ui.done(1300); return; }
        // as many colours as needed, but not in the right places: the wrong ones shake
        if (Object.keys(mine).length === Object.keys(goal).length - given.size && bad.every((q) => p.colors.length === 1 || goal[q] === undefined || mine[q] === undefined)) { const l = bad.filter((q) => mine[q] !== undefined); if (l.length && l.join() !== said) { said = l.join(); ui.wrong(box1[l[0]]); l.slice(1).forEach((q) => ui.flash(box1[q], 'oops')); } }
      }
      let said = '';
      return {
        next: () => { const k = wrong()[0]; return over || !k ? null : { tap: box1[k] }; },
        clue(n) {
          const bad = wrong(); if (!bad.length) return false; const k = bad.find((q) => goal[q] !== undefined) || bad[0], [x, y] = k.split(',').map(Number);
          if (n === 1) { const from = Object.keys(goal).find((q) => given.has(q) && axes.some((a) => { const m = across(a, ...q.split(',').map(Number), W, H); return m.join() === k; })) || [...given][0], [u, v] = from.split(',').map(Number), box0 = st.childNodes[[...st.childNodes].findIndex((e) => e.getAttribute('transform') === PW.move(X(u) + U / 2, X(v) + U / 2))]; ui.ring(box0, { pad: 0 }); ui.ring(box1[k], { pad: 0 }); return true; }
          const dots = bad.filter((q) => goal[q] !== undefined).map((q) => { const [a, b] = q.split(',').map(Number), e = s('circle', { cx: X(a) + U / 2, cy: X(b) + U / 2, r: 9, fill: PW.color(p.colors[goal[q]]), 'pointer-events': 'none' }); st.append(e); return e; }); ui.wait(2600).then(() => dots.forEach((e) => e.remove())); return x >= 0 && y >= 0;
        },
      };
    },
  });
  function whole(p) { let l = p.cells.map((c) => c.slice()); for (const a of p.axes) l = l.concat(l.map(([x, y, c]) => [...across(a, x, y, p.W, p.H), c])); return Object.fromEntries(l.map(([x, y, c]) => [`${x},${y}`, c])); }

  PW.lines({ turn: 'Which one is the same, only turned?', cubes: 'How many cubes are there?', fold: 'How does it look when it is open?', parts: 'Which pieces make the whole?', mirror: 'Finish the other half.' });
}(globalThis.PW = globalThis.PW || {}));

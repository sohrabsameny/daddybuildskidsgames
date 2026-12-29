/*
 * Building and putting things together.
 *   blocks   turn the cubes until the tray looks like the small picture   (like "Block Design")
 *   jigsaw   put a cut picture together again                             (like "Object Assembly")
 *   sudoku   each thing only once in every row, column and box
 *
 * The stage of these puzzles is as big as the sheet in pixels: what is 60 wide here is 60 wide on the screen.
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW;
  let last = 0;
  /** clip paths need names that nobody else has, also when two puzzles are open one after the other */
  const unique = (name) => `${name}-${++last}`;
  /** the biggest size for which everything has room; 0: not even the smallest one has (then ui.fitted takes a bigger sheet and draws it smaller) */
  const biggest = (from, to, fits) => { let k = from; while (k >= to && !fits(k)) k -= 1; return k >= to ? k : 0; };

  /* ================================================================== the cubes */
  /* the faces of a cube: 0 nothing yet, 1 blue, 2 yellow, 3 to 6 halves: the blue corner is above left, above right, below right, below left */
  const HALF = { 3: 'M0 0H1L0 1Z', 4: 'M0 0H1V1Z', 5: 'M1 0V1H0Z', 6: 'M0 0L1 1H0Z' }, FULL = 'M0 0H1V1H0Z';
  const SIDES = { 1: [1, 1, 1, 1], 2: [0, 0, 0, 0], 3: [1, 0, 0, 1], 4: [1, 1, 0, 0], 5: [0, 1, 1, 0], 6: [0, 0, 1, 1] };      // is the side blue? top, right, bottom, left
  const BESIDE = { 1: 1, 2: 2, 3: 4, 4: 3, 5: 6, 6: 5 }, BELOW = { 1: 1, 2: 2, 3: 6, 6: 3, 4: 5, 5: 4 }, TURNED = { 1: 1, 2: 2, 3: 4, 4: 5, 5: 6, 6: 3 };   // seen in a mirror, turned by a quarter
  const BSTEPS = [
    null, { w: 2, h: 2, half: [0, 0], faces: 2, lines: 1 }, { w: 2, h: 2, half: [0, 0], lines: 1 }, { w: 2, h: 2, half: [1, 2], lines: 1 }, { w: 2, h: 2, half: [3, 4], lines: 1 }, { w: 3, h: 3, half: [2, 4], lines: 1 },
    { w: 3, h: 3, half: [2, 4], melt: 0.4 }, { w: 3, h: 3, half: [4, 6], melt: 0.5 }, { w: 3, h: 3, half: [7, 9], melt: 0.5 }, { w: 4, h: 3, half: [6, 12], melt: 0.55 }, { w: 4, h: 4, half: [9, 16], melt: 0.6 },
  ];
  /** a random pattern; most of them are the same on both sides or turn around the middle, because that is nice to look at */
  function pattern(w, h, half, R) {
    const p = range(w * h, () => (R.chance(half) ? R.int(3, 6) : R.int(1, 2))), kind = w * h < 5 ? '' : R.pick(['', '', 'beside', 'beside', 'both', w === h ? 'turned' : 'beside']), plain = (i) => { if (p[i] > 2) p[i] = R.int(1, 2); };
    if (kind === 'beside' || kind === 'both') for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { if (x === w - 1 - x) plain(y * w + x); p[y * w + w - 1 - x] = BESIDE[p[y * w + x]]; }
    if (kind === 'both') for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) { if (y === h - 1 - y) plain(y * w + x); p[(h - 1 - y) * w + x] = BELOW[p[y * w + x]]; }
    if (kind === 'turned') for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) { let i = y * w + x, a = x, b = y; if (a === w - 1 - a && b === a) { plain(i); continue; } for (let k = 0; k < 3; k++) { [a, b] = [w - 1 - b, a]; p[b * w + a] = TURNED[p[i]]; i = b * w + a; } }
    return p;
  }
  const wall = (L, R) => PW.until(() => {
    const { w, h } = L, n = w * h, goal = pattern(w, h, (L.half[0] + L.half[1]) / 2 / n, R), halves = goal.filter((f) => f > 2).length, blue = goal.reduce((a, f) => a + (f === 1 ? 1 : f > 2 ? 0.5 : 0), 0) / n;
    if (halves < L.half[0] || halves > L.half[1] || new Set(goal).size < (n > 4 ? 3 : 2) || (n > 4 && (blue < 0.25 || blue > 0.72))) return null;
    // where two cubes have the same colour along their common side, the picture melts together: that makes it harder
    let same = 0, all = 0; goal.forEach((f, i) => { if (i % w < w - 1) { all++; if (SIDES[f][1] === SIDES[goal[i + 1]][3]) same++; } if (i + w < n) { all++; if (SIDES[f][2] === SIDES[goal[i + w]][0]) same++; } });
    if (L.melt && (same / all < L.melt || same / all > 0.93)) return null;
    const p = { w, h, goal, faces: L.faces || 6, lines: L.lines || 0 }; return PW.kinds.blocks.check(p) ? null : p;
  });
  PW.kind({
    id: 'blocks', area: 'see', chapter: PW.since(3), from: 4, name: 'Build the same picture', line: 'blocks', test: 'Block Design', trains: 'taking a picture apart and building it again, seeing shapes and directions',
    icon: () => [[1, 5], [4, 2]].flatMap((row, y) => row.map((f, x) => g(8 + x * 43, 8 + y * 43, 41, 0, s('path', { d: FULL, fill: PW.COLORS[f === 1 ? 'blue' : 'yellow'] }), HALF[f] ? s('path', { d: HALF[f], fill: PW.COLORS.blue }) : null))),
    make: (level, R) => wall(BSTEPS[level], R),
    // from level 3 on there are faces with two colours: the example has one of them
    demo: (R, chapter) => wall(chapter < 3 ? BSTEPS[1] : { w: 2, h: 2, half: [1, 1], lines: 1 }, R),
    /** looks at the picture in four places of every cube and counts the faces that look like this */
    check(p) {
      const blue = (f, x, y) => (f < 3 ? f === 1 : [x + y < 1, x > y, x + y > 1, x < y][f - 3]), spots = [[0.5, 0.1], [0.9, 0.5], [0.5, 0.9], [0.1, 0.5]];
      if (p.goal.length !== p.w * p.h || p.goal.every((f) => f === p.goal[0])) return 'no pattern';
      for (const f of p.goal) { const n = range(p.faces, (i) => i + 1).filter((q) => spots.every(([x, y]) => blue(q, x, y) === blue(f, x, y))).length; if (n !== 1) return `${n} faces fit`; }
      return '';
    },
    view(p, ui) {
      const { w, h, goal } = p, wide = ui.wide, SMALL = wide ? 0.58 : 0.7, M = 12, gap = (c) => Math.max(5, c * 0.045), big = (n, c) => n * c + (n - 1) * gap(c) + 2 * M, small = (n, c) => n * Math.round(c * SMALL) + 2 * M;
      const { W, H, c, between } = ui.fitted((W, H) => {
        const between = PW.clamp(Math.min(W, H) * 0.06, 18, 44), c = biggest(220, 40, (q) => (wide ? big(w, q) + small(w, q) + between <= W && big(h, q) <= H : big(w, q) <= W && big(h, q) + small(h, q) + between <= H)); return c && { c, between };
      });
      const svg = ui.stage(W, H), q = gap(c), m = Math.round(c * SMALL), tw = big(w, c), th = big(h, c), mw = small(w, c), mh = small(h, c);
      const mx = wide ? (W - tw - mw - between) / 2 : (W - mw) / 2, my = wide ? (H - mh) / 2 : (H - th - mh - between) / 2, tx = wide ? mx + mw + between : (W - tw) / 2, ty = wide ? (H - th) / 2 : my + mh + between;

      /* the model: one picture; all blue parts are one path, so that nothing shows where two cubes meet */
      const spot = goal.map((_, i) => PW.rect(mx + M + (i % w) * m, my + M + Math.floor(i / w) * m, m, m, 2, 'transparent')), lines = PW.line([...range(w - 1, (i) => `M${(i + 1) * m} 0V${h * m}`), ...range(h - 1, (i) => `M0 ${(i + 1) * m}H${w * m}`)].join(''), 'white', 3.5, { opacity: p.lines ? 1 : 0 });
      const at = (d, x, y) => d.replace(/([MLHV])([\d. ]*)/g, (_, k, v) => { const [a, b] = v.trim().split(' ').map(Number); return k + (k === 'H' ? (x + a) * m : k === 'V' ? (y + a) * m : `${(x + a) * m} ${(y + b) * m}`); });
      svg.append(PW.field(mx, my, mw, mh), g(mx + M, my + M, 1, 0, PW.rect(0, 0, w * m, h * m, 0, 'yellow'), s('path', { d: goal.map((f, i) => (f === 2 ? '' : at(HALF[f] || FULL, i % w, Math.floor(i / w)))).join(''), fill: PW.COLORS.blue }), lines), ...spot);

      /* the tray with the cubes */
      const name = unique('cube'), round = s('rect', { x: -c / 2, y: -c / 2, width: c, height: c, rx: c * 0.07 });
      svg.append(s('defs', {}, s('clipPath', { id: name }, round)), PW.rect(tx, ty, tw, th, 16, 'shade'));
      const art = (f) => g(0, 0, 1, 0, PW.rect(-c / 2, -c / 2, c, c, 0, f === 0 ? 'white' : f === 1 ? 'blue' : 'yellow'), HALF[f] ? s('path', { d: HALF[f], transform: `translate(${-c / 2} ${-c / 2}) scale(${c})`, fill: PW.COLORS.blue }) : null);
      const cubes = goal.map((_, i) => {
        const x = tx + M + c / 2 + (i % w) * (c + q), y = ty + M + c / 2 + Math.floor(i / w) * (c + q), box = s('g', { 'clip-path': `url(#${name})` }, art(0)), el = g(x, y, 1, 0, s('rect', { x: -c / 2 + 1.6, y: -c / 2 + 3.4, width: c, height: c, rx: c * 0.07, fill: '#17323c', opacity: 0.2 }), box), b = { i, x, y, el, box, face: 0, no: 0, turning: false };
        let from = null, to = null;
        ui.tap(el, () => roll(b, 1, 1, 0));
        // a small push to a side rolls the cube to this side; to the left and up is one face back
        ui.drag(el, { start: (a) => { from = to = a; }, move: (a) => { to = a; }, end: (a) => { if (!a) return; const dx = to.x - from.x, dy = to.y - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < c * 0.25) roll(b, 1, 1, 0); else if (Math.abs(dx) >= Math.abs(dy)) roll(b, Math.sign(dx), Math.sign(dx), 0); else roll(b, Math.sign(dy), 0, Math.sign(dy)); } });
        svg.append(el); return b;
      });
      let over = false;
      /** one step to the next (or the last) face: the old face turns away while the new one comes up on the other side */
      async function roll(b, step, dx, dy) {
        if (over) return;
        const f = b.face === 0 ? (step > 0 ? 1 : p.faces) : ((b.face - 1 + step + p.faces) % p.faces) + 1, old = art(b.face), now = art(f), no = ++b.no, dark = (e) => { const r = PW.rect(-c / 2, -c / 2, c, c, 0, '#17323c'); e.append(r); return r; }, d1 = dark(old), d2 = dark(now);
        b.face = f; b.turning = true; b.box.replaceChildren(old, now); ui.snd('put');
        await ui.tween(230, (t) => {
          if (no !== b.no) return; const a = Math.sin((t * Math.PI) / 2), z = Math.cos((t * Math.PI) / 2), k = a / (a + z), put = (e, part, side) => e.setAttribute('transform', `translate(${side * dx * (1 - part) * c / 2} ${side * dy * (1 - part) * c / 2}) scale(${dx ? Math.max(0.001, part) : 1} ${dy ? Math.max(0.001, part) : 1})`);
          put(old, 1 - k, 1); put(now, k, -1); d1.setAttribute('opacity', 0.35 * t); d2.setAttribute('opacity', 0.35 * (1 - t));
        });
        if (no !== b.no) return; b.box.replaceChildren(art(f)); b.turning = false; ready();
      }
      const K = ui.anew(); K.tell = () => ({ faces: cubes.map((b) => b.face), lined: lines.getAttribute('opacity') > 0 }); K.busy = () => over || cubes.some((b) => b.turning);
      if (K.was) { cubes.forEach((b, i) => { b.face = K.was.faces[i]; b.box.replaceChildren(art(b.face)); }); if (K.was.lined) lines.setAttribute('opacity', 1); }
      const wrong = () => cubes.filter((b) => b.face !== goal[b.i]);
      /** all right: the cubes move together and become one picture like the model */
      async function ready() {
        if (over || wrong().length || cubes.some((b) => b.turning)) return; over = true; ui.lock(true);
        const cx = tx + tw / 2, cy = ty + th / 2, near = c / (c + q);
        await ui.tween(420, (t) => { const k = PW.lerp(1, near, t); round.setAttribute('rx', c * 0.07 * (1 - t)); for (const b of cubes) b.el.setAttribute('transform', PW.move(cx + (b.x - cx) * k, cy + (b.y - cy) * k)); });
        ui.lock(false); ui.done();
      }
      return {
        next: () => { if (over) return { wait: true }; const b = wrong()[0]; return b ? { tap: b.el } : { wait: true }; },
        clue(n) {
          const bad = wrong(), started = bad.filter((b) => b.face); if (!bad.length) return false;
          if (n === 1 && started.length) { started.forEach((b) => ui.ring(b.el, { pad: 1, r: 12 })); return true; }
          if (n === 2 && !(lines.getAttribute('opacity') > 0)) { ui.tween(500, (t) => lines.setAttribute('opacity', t)); return true; }
          const { i, el } = bad[0]; ui.ring(spot[i], { pad: 2, r: 6, ms: 3200 }); ui.ring(el, { pad: 1, r: 12, ms: 3200 });                          // this place there is this cube here
          if (n > 1) {                                                                                                                       // and for a moment nothing else is there
            const [x, y, W, H] = [mx + M, my + M, w * m, h * m], veil = s('path', { d: `M${x} ${y}h${W}v${H}h${-W}ZM${x + (i % w) * m} ${y + Math.floor(i / w) * m}v${m}h${m}v${-m}Z`, fill: '#eff3f1', opacity: 0.86, 'pointer-events': 'none' }), others = cubes.filter((b) => b.i !== i); svg.append(veil);
            others.forEach((b) => b.el.classList.add('dim')); ui.wait(3200).then(() => { veil.remove(); others.forEach((b) => b.el.classList.remove('dim')); });
          }
          return true;
        },
      };
    },
  });

  /* ================================================================== the cut picture */
  /*
   * What the program knows about the pictures: a coarse map, 16 x 16 fields, one letter for each colour, a point for "nothing here"
   * ("4a" = "aaaa"). It is used to cut so that every piece shows something and no two pieces look alike. The maps were made once
   * from the pictures themselves; they show the part of the picture that is seen on the sheet (from 1.5 to 30.5 of 32).
   */
  const MAPS = {
    'cow': '20.a14.2b2c11.b3c10.2db3cbc8.2d4cb5c3b3.c4b5cbc2b3.c3b7c2b3.2c4b3cbc2b3.2cb2c8b3.2c11b4.12b5.2b2e.2d3bc5.2b.e2.e.2bc5.b2.e.2e.2b6.b2.e.e5.',
    'cow-face': '6.a10.2b2.2a3.a2.2b.b2a2b3c5b2ab.b2a2b3c3b2ab3.5b3c4b5.5b5c6.5b5c6.2bd2b2cd2c6.5b5c6.10a6.3ae2ae3a5.12a5.10a6.10a8.6a12.2e7.', 'pig': '66.2a15.11a4.14a.15ab2ac12ab15ab15a3.12a5.3a4b4a6.2a5b3a6.a2.d.2d.2a6.a2.d.d5.',
    'elephant': '35.2ab5a6.4a3b5a3.5a4b5a2.5a4b6a.5a5b5a.34ab15a2.14a3.3a2c2.7a.4a2c2.c3a4.3a3c2.c3a3.3a.3c2.c3a16.',
    'lion': '2.5a2.5a4.2ab6ab2a3.2abc2b2a2bcb2a.3a10b7a8b7a10b3a.a12ba.2a3bdb2ebd3b4a4be2de4b4a3b2e2d2e3b5a2b6e2b8a6e5a.4a6e4a2.5a4e5a5.8a11.2a7.',
    'tiger-face': '18.3a2.2b2.3a3.14a2.6a2b6a3.5a2b5a4.12a3.14a2.4ab4ab4a.b14a4bac2d2b2dca4b3a3d2b3d3a3b2ac6dc2a3b3a8c3ab.4a6c4a6.6c12.2c7.',
    'giraffe': '18.3a12.3a13.3a14.aba14.2a14.2a14.ab2ab2aba7.a3ba2b3a6.a4ba2b3a6.ab2a2b3a.a6.3a2.3a8.3a2.4ab6.a.2a.2a.a6.2a.2a.a2.a6.a4.a3.a2.',
    'zebra': '3.a14.2b2a11.4b2a6.a2.a5ba6.2a4.5a6.2a3.2b3a6.2a3.5babababa4.b2a3babababa3.bab5ababab3.a7ba2bab4.12b5.c2b2.3c3a5.c2b3.ca.2b5.cab3.2c.b6.c2b3.c.ab11.c2.b2.',
    'monkey': '35.3a12.a4b5.2a3.a5ba3.4a2.2a4bab2.a5.2abcb3a2.2a5.2ac6a.2a5.9a.2a4.10a.2a2.3a.7a.2a.3a3.6a.2a.3a2.9a.3a2.9a2.2ab2.4ab3a4.2b2.4a2ba4.',
    'monkey-face': '39.2a11.8a7.2a6b2a5.a10ba3.ba10bab.b2a3bc2bc3b2a2b3a8b3a2b3a8b3a2b3a8b3ab.4ab4db4a3.3a2b2d2b3a5.10a7.8a10.4a6.',
    'panda': '33.3a2.4a2.3a.5a6b8a10b3a.a12b2a.a3bc4bc3ba.a3b3c2b3c3b2a2b2cdc2bcd2c2b2a2b3c4b3c2b2a14b2a14b2a5b4d5ba.a12ba3.a10ba6.8a4.',
    'koala': '18.4a4.4a3.a3b6a2b2a.2a2b8a2b3a3b8a3b3ab10ab2a.ab10aba3.12a4.2ac2a2c2ac2a4.4a4c4a3.5a4c5a2.5a4c5a3.4a4c4a4.12a6.8a20.',
    'bear': '34.3a.4a.3a3.a2b8a2ba2.ab10aba2.14a2.14a2.14a.5ac4ac11ab2cb11a6b10a6b5a.5a4c5a3.4a4b4a5.10a9.4a6.',
    'rabbit-face': '5.a4.a9.aba2.aba8.aba2.aba8.aba2.aba8.aba2.aba8.8a7.9a7.10a5.12a4.3ac4ac3a3.13a3.6a2d6a2.5a4c4a4.5a2e5a5.10a8.5a6.',
    'fox': '4.a5.a8.3a3.3a7.a3b2.a3b5.5b.5b5.11b5.11b5.11b5.11b5.11b5.3ba3ba4b2.15b2.6c2a6c2.6ca6c4.5c2a4c6.9c10.4c6.',
    'cat': '27.3a5.a9.2a3.3a9.2a.3a2b9.a.4ab4.ba2.2ac5a.4b4a2.6abab5a3.13a3.2d11a4.2d2a2d6a5.da4d5a6.a2b2.b3a7.a2b2.b.2a7.2a4b.2a7.a.4b.a3.',
    'cat-face': '33.2a10.2a2.3a8.3a2.4a6.4a2.14a2.14a2.14a2.14a2.4ab4ab4a2.6a2c6a2.ad10ada2.5a4e5a2.d4a4e4ad3.12a5.10a3.',
    'dog': '43.3a5.a3b3.2a2.a3.3a2b3.a3.2ac4aba7.17a2.d12a5.11a5.11a5.3a4e4a6.2a2b2.b4a3.4a2b2.b4a3.3a.2b2.b2.2a8.b.2b2.2a8.b.2b3.a.',
    'dog-face': '18.3a6.3a3.5a4b5a.5a6b9a8b8a8b7a3bc2bc3b5a12b2a.14b2.6b2c6b2.14b2.6b2c6b2.5bc2dc5b3.4b4d4b8.4d13.2d7.',
    'mouse-face': '35.a8.a4.5a4.5a2.a4ba2.a4ba.a5b4a5b2a4b6a4ba.3b8a3b2.a2b8a2ba4.10a6.10a6.2ac4ac2a7.8a7.4a2b4a8.6a8.a8.a3.', 'hamster': '18.2a8.2a3.5a4.5a.6a4.13a2.23a.14a3.12a5.10a5.3ab4ab3a4.12a3.6a2c6a2.14a3.4a4b4a5.10a7.3a2.3a4.',
    'hedgehog': '72.4a10.9a6.10a4.13a2.3a2b8a3.4bc9a2.5b9ad6b9a8b7a2.14b5.2b.2c.2c.2b5.2b2.c.2c.b2.', 'frog': '18.4a4.4a4.a3ba2.a3ba3.2a3c4a3c2a2.2a3c4a3c2a3.2ab6ab2a3.14a2.14a.6a4d10a8d4a16d.14d2.14d3.12d5.10d19.',
    'crocodile': '7.3a11.7a8.9a4.5a2.5a5.2a3.2ab5a7.10a6.10a6.10a8.6a7.4ab4a7.9a7.2a.6a8.10a5.11a4.8a2.a5.6a6.',
    'penguin': '7.2a12.6a9.2a4b2a8.a6ba7.2a6b2a6.a3b2c2b2a6.2a6b2a5.2a7b3a3.3a8b3a2.3a8b3a.4a8b8a8b4a3.a8ba6.ca6bac6.2c2a2b2a2c6.3c4a3c3.',
    'owl': '2.4a4.4a4.12a4.a3b4a3ba4.acd2c2a2cdca4.ac2dc2ac2dca4.a3c4a3ca4.12a4.12a4.a10ea4.a10ea4.2a8e2a5.a8ea6.2a6e2a7.a6ea9.2f2e2f10.6f5.',
    'duck': '4.2a13.4a11.b4a9.3b4a10.2b4a12.4a11.4c12.3d7c4e2.3d7c4e.4d7c4e.3d8c4e.3d2e5c4e2.3dc10e2.3d2c8e4.2d8ce7.6ce5.',
    'rooster': '3.2a13.ab2a12.bab2a4.3c3.b2a2b4.5c2.b2a2b3.5c3.a5b2.7c.a6d.6c3.7d5c4.d10e2c3.2d9ed5.d8ed6.2d6e2d8.6d11.a3d12.a.b12.2a3b6.',
    'hatching-chick': '6.4a11.6a9.8a8.aba2c3a7.10a3.16a.6a2d6a3.2d2a4d2a2d3.3da6da3d2.14d2.14d2.14d3.12d5.10d7.8d9.6d5.',
    'parrot': '4.3a12.2ab2a10.cabdba9.3cab2a10.c6a9.7a9.3a4c8.4a4c8.4a4c8.4ae4c8.3a2e3c8.4a2e2c5a4.4a3e5a5.4a2e4a8.c.c11.5c7.',
    'peacock': '23.2a11.8a7.2ab4ab2a5.ab8aba3.4ac2b7a2.ab3a2b2d3aba2.4ad2b3d4a.5ad2b3d9a2d2be3d4a.4ad2b2ed4a2.ab2a.2b4eaba2.2a3.6b.2a9.2d14.d13.4d6.',
    'tropical-fish': '53.5a3b6.8a3b4.2c8a2b3.3c9ab3.4c8ab3.4c2a2b5a2bd4c2a2b5a2bd4c3ab4a3b.4c8a3b2.2c9ab4.c9a2b5.8a2b8.4a4b3.', 'dolphin': '5.4a2.3a6.10a5.10a5.11a5.12a5.4bab5a9.a2b4a9.a.b4a6.a4.5a6.2a2.5a7.2a.6a7.8a8.6a10.2a14.2a14.a11.',
    'spouting-whale': '3.4a2.a2.b6.5a3.2b6.a.3a2.3b4.a3.a3.4b12.b2.2b3.8b3.3b.10b3.2b.11b2.2b.7c4b2.2b.8c7b2.7c7b2.7c7b3.6c6b4.7c5b3.3b6c4b8.4c6.',
    'octopus': '21.6a9.8a7.10a6.10a6.11a4.2b8a2b4.b10ab5.10a5.2c9ac3.14a2.15a.14a4.10a5.5a2.5a6.2a4.3a3.', 'crab': '36.2ab2.b2a7.3ab2.b3a6.3a4.3a6.a8.a6.b.6a.b4.b.b8ab.b2.2b10a2b3.b10ab3.2b10a2b2.2b10a2b4.b8ab5.2b.b4ab.2b7.b4.b21.',
    'snail': '.a.a13.3a13.a.a2.6b5.3c.8b3.5c9b2.5c2b6d2b.5cb8db.5c10db5c10db5c4d4b2db5c4d5bd.5c3d6bd.5c4d4b2d.6c4d2b2dc2.7c4d4c3.12c.',
    'butterfly': '.a12.a.4a8.6ab2a2.2c2.2a2b3a2b2a.2c.2a3b3a3b2a2c2a3b5a4b2ca3b5a2ba2b2c2ba3b3a3b2a2c2a3b2a.4a2b2c2b4a3.5a2c5a3.aba3b2c3baba.a3ba2b2c2ba3b2aba2b2a2.2a2bab2ab2a2ba2.a2b2aba.a3ba4.a3ba3.3a6.3a2.',
    'honeybee': '24.3a12.5a10.6a5.b3.7a6.b2c6a2d4.3d2c3d2c2d3.4d2c3d2c3d2.2dbd2c3d2c3dc.4d2c3d2c3d3.3d2c3d2c3d5.3c3d2c2d7.2c3d2cd9.b5.2b7.b4.b22.',
    'lady-beetle': '6.a2.a13.2a13.4a8.a2.6a2.a5.a3b2a3ba6.4b2a4b5.2a2b4a2b2a2.4a2b4a2b4a2.2a2b4a2b2a4.5b2a5b4.2b2a4b2a2b4.b3a4b3ab4.ab2a4b2aba3.a.4b2a3b2.a2.a3.6b3.a17.',
    'horse-face': '38.2a2b11.b3a3b8.2b2a2c3b6.2b4ac4b6.ab4a2bc2b4.7a2bc3b2.7ac2bc3b.8a7b.8a2bc4b.2aca2.2a2bcbc2b6.2a5bc2b6.2a5bc2b5.3a3bcbc2b5.3a3bcbcb.',
    'unicorn': '18.a16.a2.2b2c9.cdc3b3c8.2c2b2e2ce6.2c4be2cde6.bf4b2cdeg4.7b2cde2g2.7be2cde2g.8b3c2e2g.8b2cded2g.2bfb2.2b2cded2g6.2b3c2ed2g6.2b3c2ed2g5.3b3cded2g5.3b3cdedg.',
    'deer': '18.5a11.ba2b11.4b11.5b7.b4.5b6.2b4.2c10b4.2c11b3.2c11b3.c12b4.3b5cd3b6.b2d3.d4b5.2b2d2.d2.2b5.b.2d.2d3.b5.b2.d.2d3.b5.a2.a.a4.a',
    'chipmunk': '21.a6.4b2.4a5.5b.6a4.4b2.a2c3a4.4b.d4c5a2.4b5c4ab2a.3b2.3c5aba.3b.3ac6aba3b.2e8aba3b2.e3ac4aba3b4.3c4aba3b4.3c4aba3b4.3c6a3b4.a2c6a3b3.9a3b.',
    'raccoon': '49.4a.4a.4a2.a2b8a2ba2.a2b8a2ba3.12a4.12a3.3a3c2a3c3a.3acbdb2cbdbc5ac2bdb2cbd2bc2a.ac3bc2dc3bca2.ac2b6c2bca3.c2bcd2cdc2bc6.b5c2b10.4c6.',
    'sloth': '29.a3.2b2c2b2ab2c3a3.b2c2b2ab2c3a4.3d.2a.2d3a3.3ad.2a.2d3a2.a4c.2a.2d3a.a2ec2e3a.2d3a.a2ef2e3a.2d3a.a5c3acdc4a.a3c4a3c3a3.12a5.11a5.10a7.8a10.4a6.',
    'sauropod': '.3a12.4a13.3a14.2a14.2a9.2a3.2a10.a3.2a10.2a2.10a2.2a2.14a2.13a3.13a3.11a6.3a2ba2b2a6.2a.5b3a5.2a.5b3a5.2a.2b.2b.2a2.',
    't-rex': '18.4a10.7a9.7a9.8a10.6a11.6a5.2a2.b2ab4a4.2a.2ba2b5a2.3a3.12a4.12a5.10a7.2b4a11.2b.2a10.3b.2a10.2b.2a6.',
    'camel': '21.a11.5a3.4a3.6a3.5a3.5a2.7a4.3a.8a4.12a4.12a4.12a5.11a6.10a6.2a2b2.2b2a6.2a2b2.2b2a6.2a2b2.b.2a6.2a.b.2b.2a6.2a.b.2b2.a.',
    'house': '8.a9.3b.4a8.3b2a2b2a7.2b2a4b2a6.b2a6b2a5.2a8b2a3.2a10b2a.2a2b3c3b2d2b2a2.2b4cb3d2b4.2b4cb3d2b4.2b4cb3d2b4.2b4c6b4.2b4c6b4.be4c6b3.14f17.',
    'house-with-garden': '53.a2.2b10.3ab2ab8.2cab4ab6.3cb6ab4.3cb8ab3.2cb10ab2.3c2a3da3ea2.4c2a3da3ea2.4c2a3da3ea3.3c2a3d3aca6.2a3d2a4c4.faf3gf5c2.9f4cf.',
    'castle': '23.2a14.2a10.b2.4c2.b9.4c9.a2.4c2.a5.3a.4c.3a4.3a.4c.3a3.5a4c5a.cacaca4cacaca40c2d13c4d12c4d12c4d6c',
    'circus-tent': '8.a15.2a29.2b13.cdef11.cd2cef8.2c2d2c2e2f5.2c2e4c2a2c4.2c2e4c2a2c4.2g3c3a2c2e3.3g3c2h3c3e2.3g2c4h3c2e2.2g2c6h2c2e2.2g2c6h2c2e2.2g2c6h2c2e2.2g2c6h2c2e.',
    'sailboat': '22.a15.ab14.ab13.ba2b12.ba2b12.ba3b10.2ba4b9.2ba4b8.9a6.12c4.12c5.cd6cd2c2.48d', 'ship': '28.2a13.b2a13.3b10.8b7.4c5b7.9b2.14a16b.15b.6bcbc6b.15b2.14d2.14d2.13d17c',
    'airplane': '12.2a5.4b2c2.4a4.7b6a4.5b7a6.2b7a8.7a8.7ab8.6a2b7.6a3bc.3a.6a.4b2.7a4.3b3.5a5.3b4.b2a7.2b3.b.3a14.2a15.a9.',
    'rocket': '13.2a12.5a9.a3b3a7.a6ba7.a2bc2d2ba6.a3bc2dcba5.a5bdcba5.a9ba3.3a8ba4.3a4e3ba6.5e3ba7.f4e2ba7.2gf3e2a7.4gfe3a7.4g2.2a24.', 'helicopter': '49.11a2.b6.2a6.2b4.12b2.3cb2c8b2.3cb2c4b5.5c5b6.5c5b6.10b7.8d9.6b11.a4.a10.b5.a7.11b4.',
    'locomotive': '19.6a10.6b.4c5.6b.5c4.6a.c3.c5.4a2.c3.c5.4a2.c3.c4.7a5c3.8a5c3.8a5c3.8a5c3.13d3.cd5eadad2a2.3ca2daea2da2da4ca3d2ad4a17.',
    'tram': '4.8a9.2a2.2a8.10b6.b8cb6.b8cb6.b8db6.b8db6.b8db6.10b6.10e6.e2f4e2fe7.8e8.2g4e2g8.8g7.10g19.', 'bus': '64.16a2b2a11ca2cba11ca2cba11ca2cba11ca2c2a3ca2c2a2c2a16de14dfed3b6d3b4db2ab4db2ab2d2.4b4.4b5.2b6.2b3.',
    'automobile': '86.8a7.3ba3b2ab6.3ba3b2ab5.bc2ba3b2a2b.15ad14aed2a2c6a2c2ae2f4c4f4c2f.fc2dc4fc2dcf3.3c6.3c18.', 'tractor': '55.6a10.6bc9.6bc8.7bc6.d.7bc3.13ac.10ac4a.9aca4e.5ac4a2ed3e2a3e5ae3d2ea2ede5a2e2d2e.2ede5.5e3.2e7.3e2.',
    'fire-engine': '35.2a12.6b10.cb3cb8d2.cb3cbd.d.d.d3.cb3cb8d2.cb3c10b2cb3c26b16e15b2fb3g6b3g4bg2eg4bg2eg2b2.4g4.4g5.2g6.2g3.',
    'ambulance': '71.9a5.2b9a4.2cb4ad4a3.3cb3a3d3a2.4cb4ad4a.6b9a.6b9ae14b2eb3f6b3fbe2bf2df4bf2df2b2.4f4.4f5.2f6.2f3.', 'delivery-truck': '55.8a8.9a7.9a2.2b3c9a2.3b2c9a.4b2c9a4b3c9a16da14dead3f6d3fde2df2cf4df2cf2d2.4f4.4f5.2f6.2f3.',
    'articulated-lorry': '39.8a7.10a3.3ba2ca2ca2ca2.4ba2ca2ca2ca2.defea2ca2ca2ca.2fefea2ca2ca2ca.2fefea2ca2ca2ca6ea2ca2ca2cag5e2aca2cac2ag2ed2e2a2d2ad2ahi2dcd2i5dc2di.2dcd2id2c2dc2d3.3d2.3d.3d18.',
    'flying-saucer': '40.a13.5a10.5aba5.7c4a4.d5ce6c4.3d4ce5c3.7d4ce2c3.10d4c4.12d5.3f7d5.6f9.7f9.7f8.8f6.', 'birthday-cake': '4.a6.a8.a2.2a2.a8.b2.2b2.b8.b2.2b2.b5.14c.64c.2dc3d2c3dc2d2.14d2.14c2.14d2.14d2.14d2.14d.',
    'shortcake': '6.2ab12.c3a3c8.2c3a6c4.10cd2c2.8c5dc.5c9d4c11d2c11d5c8d8c4d6c5d8c8d4c12d.12d4.9d7.5d12.d14.', 'cupcake': '7.2a13.4a11.6a10.6a8.3ab6a6.10a6.10a5.12a3.14a3.12a4.12c4.12c4.12d4.12d5.10d6.2de4de2d3.',
    'ice-cream': '29.a9.2b3.a9.4c.2a.2a5.6c4a4.d8ce4.3d8c2e3.3d8c3e.4d8c3e.4d8c3e2.4d6c4e.15f2.13f4.11f7.8f9.6f5.', 'hamburger': '52.8a7.3ab2ab3a5.12a4.12a4.5c2a5c2.16c.c12dc2.e12fe.6e4f6e.14e3.12a4.12a5.10a3.',
    'hot-dog': '9.2a12.6a10.7a8.3a2b2aca6.4aba4c5.3a3b6c3.4ab2a6c.4a3ba6c2.4ab2a7c.4ab2a7c2.3a2b8c4.3a8c5.3a7c6.2a7c8.2a5c12.2c9.',
    'pizza': '11.3a10.7a7.9a6.10a5.6a5b4.5a3bc3b3.5a3b3c2b2.5a4b3c2b2.4a5b3c2b3.2a3b2c6b5.2b3c6b6.2b2c2b2c2b8.4b2c2b10.6b11.5b13.2b2.',
    'doughnut': '6.4a10.8a7.5ab4a5.9ac2a4.12a3.5a4d5a2.5a4d5a2.5a4.5a2.3aba4.5a2.d12ad2.d12ad3.d10ad4.2d8a2d5.4da5d7.8d10.4d6.',
    'watermelon': '4.a14.2ab12.2ab2c10.2ab4c9.ab6c7.2ab3cd3c6.2ab8c5.2a6cd3c4.2ab2cd7c4.ab7cd3c3.ab4cd6cb2.2ab9cb2a2.2ab7cb2a4.2a7b2a6.9a10.4a5.',
    'cactus': '7.2a12.bc2acb10.ac2aca10.ac2aca.aca2.ba2.ac2aca.3a2.3a.ac2aba.3a2.3a.ac2ac3aca2.2ab.ac2aca2c2a2.3a.ab2ac4a3.aca.ac2aca6.ac3ac2aba6.2a4c2aca8.3ac2aca10.ac2aca10.ac2aca10.ac2aca5.',
    'snowman': '5.2a13.a2bac3.2d4.d.b2a3ec.2d6.a6ec4.2d.c7ec5.d.c4e2f2e7.c8e5.2acb6eb.a4.ae8b2a4.ce7b2e4.d6e3b2ec4.6e3b2ec4.6e3b2ec4.11ec4.c9ec6.2c5e2c4.',
    'teddy-bear': '5.a4.a9.8a8.8a8.8a8.3a2b3a8.2a4b2a8.3a2b3a8.8a7.10a4.5a4b5a.5a6b10a6b5a2.2aba4bab3a4.a2ba2ba3b6.a2b4a2ba7.2a4.2a4.',
    'drum': '17.a4.4b4.a3.a.8b.a5.a8ba6.ba6bab6.2ba4ba2b6.3ba2ba3b6.10b6.10b6.c8bc6.c8bc6.cbc4bcbc6.bd6cdb7.b6cb8.7b11.4b6.',
    'alarm-clock': '3.2a6.2a5.4a4.5a2.4a2.2b2.4a2.3a.7b3a3.a.3b3c3b.a4.2b6c2b6.2b2c2d3c2b4.2b3c2d3c2b4.2b3c2d3c2b5.b4c2b2c2b5.2b7c2b5.3b5c2b7.8b7.3e5b2e5.12e5.10e3.',
    'camera': '82.2a7.3a2.32a5b6c10bc4dc9bc2d2bedc8bc2d2b2dc8b2cd2bd2c9bc4dc10ba4ca5b.14a.', 'television': '21.a12.12b3.14b2.2b8c2bab2.bc8dc3b2.bc8dcbeb2.bc8dc3b2.bc8dc3b2.bc8dc3b2.2b8dc3b2.14b2.14b4.2a6.2a6.a8.a6.a8.a3.',
    'backpack': '7.2a13.a2.a11.6b9.bc4bcb7.bc2b2c4b5.5b2c5b4.12b4.12b4.12b4.12b4.12b4.12b4.12b4.bc10b4.12b5.10b3.',
    'globe-showing-europe-africa': '6.2aba10.2b6a7.4b6a5.2b10a3.8b6a2.3b11a.3b6ab2ab2a4b6a10b8a11b4a6b.5b4a5b2.6b2a6b3.5b2a5b5.10b7.8b10.4b6.',
    'rainbow': '13.2a11.6a8.4a4b6.3a7b5.3a3b5c4.2a3b4c3d3.2a3b3c5d3.2a2b2c4d3e2.2a2b2c3d5e2.a2b2c2d3e4f.2a2b2c2d2e3f3.2ab2c2d2e2f5.a2b2c2de2f5.2a2bc2d2e2f5.2a2bc2d2ef7.a2bc2d2ef6.',
    'robot': '.a12.a.2a3.6b3.2a4.8c6.12c3.a12ca2.2c10d2c.ac2de6de2dc2ac2d2e4d2e2dc2ac12dc2a14c2a14ca.14c2.5c4d5c3.5c2d5c4.12c5.10c3.',
    'carousel-horse': '2.2a13.2bab2.2c8.4ab.2c8.4ab.2c7.5a2b2c7.d5a4e2a.b4.4a4e3a2b3.4a4e3a2b3.12ab.14a2b.a2.2d.2cd4ab2.2a.2d.2cd4a3.2a.d2.2c.2d2a5.2d2.2c.2d2a5.d3.2c.d.a19.',
    'telephone': '50.12a3.14a2.4ab4ab4a.5ab4ab8a10b3a2.12b4.4bc2bc4b3.5bc2bc5b.22b4c22b16a.14a.', 'teapot': '39.a14.4b9.9c4.2a.9b4.2a.10ba2.2a11b5a11b2.3a11b.2a.a11b2a3.11ba5.9b8.8b9.6b10.6a5.',
    'cooking': '5.4a10.8a7.2a5b3a5.2a7b3a4.a3b3c3b2a3.2a2b2cd2c3ba3.2a2bc2d3c2ba3.2a2bc2d3c2ba3.2a2b5c2b2a4.2a8b2a4.3a6b2ab5.3a3b3a3b5.7a5b12.2b.2b12.4b13.2b.',
    'popcorn': '8.a14.3a11.6a9.8a8.2ba6b6.10b6.2c2d2c3d2c5.2c2d2c2d3c5.2c2d2c2d3c5.2c2d2c2d2c6.2c2d2c2d2c6.2c2d2c2d2c6.2c2d2c2d2c6.2c2d2c2d2c7.c2d2c2d2c7.c2d2c2dc4.',
    'french-fries': '5.6a8.4a2b4a5.4a5b3a3.2a10b2a2.2a10b2a2.2a10b2a2.3c8b3c2.3c7b4c2.4c6b4c3.4c4b4c4.12c4.12c4.12c4.11c6.10c6.10c3.',
    'lollipop': '4.2a2b10.2c2a3b8.4c2ab2d7.3ec2ab2df5.5ecb2d2f5.e4fe2d3f5.3f2dae3fe5.2f2dbac4e6.2d2ba3c2e7.d2b2a3cg8.2b3ac3g14.3g14.3g14.3g14.3g14.g.',
    'wrapped-gift': '3.2a6.2a5.4a4b4a4.4a4b4a4.c3a4b3ac3.5c4b5c2.5c4b5c2.5c4b5c3.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c4.4c4b4c2.',
    'roller-skate': '17.4a4b8.4a4b8.7b2a7.7b2a7.9b7.12b4.13b3.14b2.14a2.14a2.14c3.3dc4.c3d4.d2ed4.d2ed4.4d4.4d5.2d6.2d3.',
    'artist-palette': '22.3a10.9a6.4a2b5a4.5a2b6a3.2a2c10a.3a2c7a.2a.11a3.13a3.5a2d7a.3a.2a2d10a2.5ae5a6.4a2e2a9.3ae3a10.6a13.2a7.',
    'compass': '13.2a6.6a.a2.a3.4ab6a.a2.2a7b4a2.2a4bc4b2a3.2a4bc5b2a.2a3b2dcbc3b2a.2a4bd2e4b2a.2a2b2c3e3c2ba.2a4bce2c3b2a2.a5bcbc3b2a2.2a4bc5ba4.2a8b2a4.3a5b3a7.8a10.4a6.',
    'sun-with-face': '7.2a10.2a.4a.2a6.3a4b3a6.a8ba5.ac9b2a.3a2bc4bc2b5a2bcbc2bcbc2b2a.a12ba2.a12ba.2a3b2c2b2c3b4a5b2c5b2a.2a10b2a4.a8ba6.2a6b2a6.7a.2a10.2a7.',
    'sandwich': '22.4a11.6a8.10a4.14a2.14a2.2b10a2b.cd3b6a3bd3c2d3b2a3b2d2c.3c2d4b2d3c2.be3c4d3ceb2.2be8ce2b4.b2e4c2eb8.2b2a2b11.4b22.',
    'pancakes': '7.2a10.3b4a3b5.3b6a3b4.2b2c4a2c2b3.3b3c2a3c3b2.3b8c3b2.a3b6c3ba2.2a3bc2bc3b2a2.b4ac2ac4ab.2db3ac6ab4da3bc6ba4d3aba4b3a2d.2d10a2d2.14d3.12d18.',
    'basket': '5.6a9.2a4.2a8.a6.a8.a6.a8.a6.a8.a6.a4.32a.14a2.14a3.12a4.12a4.12a5.10a6.10a7.8a4.', 'toolbox': '38.4a11.6a9.ba4.ab5.14b.35b2c6b2c6b2c6b2c83b.14b.',
    'school': '8.2a14.2ab28.2c13.c2dc7.5c4d5c2.4c2d2e2d4c.4c2d4e2d4c7d2e8dfdf8dfdf2df12df2df12df2d3f3d2c3d3f7d4c12d4c12d4c6d',
    'accordion': '37.a.b2cbc4a.2ad2acb2cbc5a2de3ab2cbc5a2de3a2c2bc3a2.4d2a2c2b4a2.a3d2a2c2b4a2.a3d3a3b4a2.a3d3a3b4a3.4d2a3b4a3.a3d2a3b4a3.a2de3a2b4a3.a2de3a2b4a4.3d3a2.3a5.2a11.',
    'hibiscus': '6.2a13.5a10.6a10.2a2b5a4.4ac3b5a2.4abd5b3a2.3a3bdc4b3a.3a3b2c3b3a3.3a7b3ae3.2a7b2a3e2.3a5b3a2e3.11a6.9a2e5.4a.3a3e11.5e18.',
    'nest-with-eggs': '24.3a8.2a5b3a6.a3b2c3b2a4.2a8c2a2d2.2a8c2a2d2.2a6cac2ad3.3a3c6a4.12a3.2d10ad2.4d8a20d.14d10.e3d11.3e.d11.2e6.',
  };
  const THINGS = Object.keys(MAPS), known = {}, mapOf = (name) => known[name] || (known[name] = MAPS[name].replace(/(\d+)(.)/g, (_, n, c) => c.repeat(n)));
  const seen = (map, x, y) => map[PW.clamp(Math.floor(y / 6.25), 0, 15) * 16 + PW.clamp(Math.floor(x / 6.25), 0, 15)];

  /* A cut goes through one piece: [number of the piece, x1, y1, x2, y2, waves, height of the waves for a cut of the length 1]. A piece is a list of points in a square of 100 x 100. */
  function cutUp(cuts) { let all = [[[0, 0], [100, 0], [100, 100], [0, 100]]]; for (const [i, ...line] of cuts) { const two = cutOne(all[i], line); if (!two) return null; all.splice(i, 1, ...two); } return all; }
  function cutOne(piece, [x1, y1, x2, y2, waves, high]) {
    const side = piece.map(([x, y]) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)), here = [], there = []; let list = here, hits = [];
    for (let k = 0; k < piece.length; k++) {
      const a = piece[k], b = piece[(k + 1) % piece.length], p = side[k], q = side[(k + 1) % piece.length]; list.push(a);
      if (p >= 0 === q >= 0) continue; const t = p / (p - q), hit = [PW.lerp(a[0], b[0], t), PW.lerp(a[1], b[1], t)]; hits.push(hit);
      if (hits.length === 1) { here.push(hit); there.push(hit); list = there; } else if (hits.length === 2) { const w = wave(hits[0], hit, waves, high); there.push(hit, ...w.slice().reverse()); here.push(...w, hit); list = here; } else return null;
    }
    if (hits.length !== 2) return null; const [[u, v], [m, n]] = hits, dx = m - u, dy = n - v, long = Math.hypot(dx, dy), up = side[0] >= 0 === dx * (x2 - x1) + dy * (y2 - y1) > 0;
    /** does a point lie on the first of the two new pieces? */
    const first = (x, y) => (y - v) * dx - (x - u) * dy > (waves ? high * long * long * Math.sin((Math.PI * waves * ((x - u) * dx + (y - v) * dy)) / (long * long)) : 0) === up;
    return Object.assign([here, there], { first });
  }
  const wave = ([x1, y1], [x2, y2], n, high) => { if (!n) return []; const long = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / long, ny = (x2 - x1) / long, m = Math.round(long / 2.5); return range(m - 1, (i) => { const t = (i + 1) / m, up = high * long * Math.sin(Math.PI * n * t); return [PW.lerp(x1, x2, t) + nx * up, PW.lerp(y1, y2, t) + ny * up]; }); };
  const area = (l) => Math.abs(l.reduce((a, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return a + x * v - u * y; }, 0)) / 2;
  /** 1 is a circle, 0.78 a square, 0.6 a triangle; less is a splinter that nobody likes to hold */
  const compact = (l) => (4 * Math.PI * area(l)) / l.reduce((a, [x, y], i) => a + Math.hypot(l[(i + 1) % l.length][0] - x, l[(i + 1) % l.length][1] - y), 0) ** 2;
  const box = (l) => { const xs = l.map((p) => p[0]), ys = l.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; return { x: x0 + w / 2, y: y0 + h / 2, w, h }; };
  const inside = (l, x, y) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
  const FIELDS = range(256), middle = (c) => [(c % 16) * 6.25 + 3.1, (c >> 4) * 6.25 + 3.1];
  /** a piece must carry a good part of the thing, and there must be something to see on it: borders between colours */
  function showsLittle(fields, map) {
    const on = new Uint8Array(273); let ink = 0, borders = 0; for (const c of fields) { on[c] = 1; if (map[c] !== '.') ink++; }
    for (const c of fields) { if (c % 16 < 15 && on[c + 1] && map[c] !== map[c + 1]) borders++; if (on[c + 16] && map[c] !== map[c + 16]) borders++; }
    return ink < fields.length * 0.3 || borders < 4;
  }
  const outline = (l, k, x, y) => `M${l.map(([a, b]) => `${((a - x) * k).toFixed(1)} ${((b - y) * k).toFixed(1)}`).join('L')}Z`;
  /** what lies on a piece, seen from its middle: the colours of 27 x 27 points, '' beside the piece */
  function lookAt(piece, map) {
    const b = box(piece), o = []; for (let v = -13; v < 14; v++) for (let u = -13; u < 14; u++) { const x = b.x + u * 4, y = b.y + v * 4; o.push(Math.abs(u) * 8 <= b.w && Math.abs(v) * 8 <= b.h && inside(piece, x, y) ? seen(map, x, y) : ''); }
    return o;
  }
  /** the same when the piece is turned by a quarter */
  const quarter = (o) => o.map((_, i) => o[(26 - (i % 27)) * 27 + Math.floor(i / 27)]);
  /** could one piece be taken for the other? (nearly the same outline and nearly the same drawing) */
  function alike(a, b) { let any = 0, both = 0, same = 0; for (let i = 0; i < a.length; i++) { if (a[i] || b[i]) any++; if (a[i] && b[i]) { both++; if (a[i] === b[i]) same++; } } return both / any > 0.8 && same / both > 0.8; }

  const JSTEPS = [
    null, { n: 2, base: 2 }, { n: 3, base: 2 }, { n: 4, base: 1 }, { n: 5, slant: 24, base: 1 }, { n: 4, slant: 22, base: 1, turned: 2 },
    { n: 5, slant: 28, turned: 2 }, { n: 6, slant: 30, turned: 4 }, { n: 7, slant: 26, wave: 0.05, turned: 5 }, { n: 8, slant: 28, wave: 0.06, turned: 7 }, { n: 9, slant: 30, wave: 0.07, turned: 9 },
  ];
  PW.kind({
    id: 'jigsaw', area: 'see', chapter: PW.since(5), long: true, from: 4, name: 'Put the picture together', line: 'jigsaw', test: 'Object Assembly', trains: 'seeing how parts make a whole, turning things in the mind',
    icon: () => [[0, 'M-60 -60H0L-8 0L4 60H-60Z', -5, 3], [1, 'M60 -60H0L-8 0L4 60H60Z', 6, -4]].map(([i, d, x, y]) => { const n = unique('icon'); return g(50 + x, 50 + y, 1, i * 5, s('clipPath', { id: n }, s('path', { d })), s('g', { 'clip-path': `url(#${n})` }, PW.pic('cat-face', 0, 0, 88))); }),
    make: (level, R) => { let pic; return PW.until((no) => {
      if (no % 20 === 0) pic = R.pick(THINGS);
      const L = JSTEPS[level], map = mapOf(pic), cuts = [], thirds = L.n === 3 && R.chance(0.5) ? R.int(0, 1) : -1; let all = cutUp([]), fields = [FIELDS];
      while (all.length < L.n) {
        // the biggest piece is cut across its longer side; a bad cut is tried again a little differently
        const size = all.map(area), i = thirds >= 0 ? all.length - 1 : size.findIndex((a) => a > Math.max(...size) - 1), b = box(all[i]); let tries = 0, good = false;
        while (!good && tries++ < 14) {
          const flat = thirds >= 0 ? thirds : b.w > b.h * 1.12 ? 0 : b.h > b.w * 1.12 ? 1 : R.int(0, 1), off = () => (R.f() - 0.5) * 0.16, turn = ((flat ? 0 : 90) + (R.f() * 2 - 1) * (L.slant || 0)) * (Math.PI / 180), dx = Math.cos(turn) * 50, dy = Math.sin(turn) * 50;
          const at = 33 + 33.5 * cuts.length, [u, v] = thirds < 0 ? [b.x + off() * b.w, b.y + off() * b.h] : thirds ? [50, at] : [at, 50], cut = [i, ...[u - dx, v - dy, u + dx, v + dy].map((q) => +q.toFixed(1)), L.wave ? R.int(1, 3) : 0, L.wave ? L.wave * (R.chance(0.5) ? 1 : -1) : 0];
          const two = cutOne(all[i], cut.slice(1)); if (!two || two.some((l) => area(l) < 5600 / L.n || compact(l) < 0.56)) continue;
          const one = [], other = []; for (const c of fields[i]) (two.first(...middle(c)) ? one : other).push(c); if (showsLittle(one, map) || showsLittle(other, map)) continue;
          all.splice(i, 1, ...two); fields.splice(i, 1, one, other); cuts.push(cut); good = true;
        }
        if (!good) return null;
      }
      const turned = R.shuffle(range(L.n)).slice(0, L.turned || 0), p = { pic, cuts, base: L.base || 0, turns: range(L.n, (i) => (turned.includes(i) ? (level === 5 ? R.int(2, 3) : R.int(1, 3)) : 0)), order: L.n === 2 ? [1, 0] : R.shuffle(range(L.n)) };
      return PW.kinds.jigsaw.check(p) ? null : p;
    }, 9000); },
    /** tries every piece in every place: only one may fit there; and every piece must show enough of the thing */
    check(p) {
      const all = cutUp(p.cuts), map = mapOf(p.pic); if (!all) return 'a cut goes wrong';
      const boxes = all.map(box); for (let y = 1; y < 100; y += 3) for (let x = 1; x < 100; x += 3) if (all.filter((l, i) => Math.abs(x - boxes[i].x) * 2 <= boxes[i].w && Math.abs(y - boxes[i].y) * 2 <= boxes[i].h && inside(l, x, y)).length !== 1) return 'the pieces do not fill the square';
      if (all.some((l) => showsLittle(FIELDS.filter((c) => inside(l, ...middle(c))), map))) return 'a piece shows too little';
      const views = all.map((l) => { const o = [lookAt(l, map)]; if (p.turns.some(Boolean)) for (let k = 0; k < 3; k++) o.push(quarter(o[k])); return o; });
      for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) for (let t = 0; t < views[j].length; t++) if ((i !== j || t) && alike(views[i][0], views[j][t])) return i === j ? 'a piece looks right although it is turned' : 'two pieces can be exchanged';
      return '';
    },
    view(p, ui) {
      const wide = ui.wide, all = cutUp(p.cuts), boxes = all.map(box), n = all.length, turning = p.turns.some(Boolean), E = 9, R = PW.random(n * 7 + p.order[0]), orders = [p.order, ...range(40, () => R.shuffle(p.order))];
      /* the pieces lie in rows beside the frame (on a phone below it), and everything is as big as possible */
      const { W, H, F, lying } = ui.fitted((W, H) => {
        const between = PW.clamp(Math.min(W, H) * 0.045, 14, 34); let lying = null;
        const F = biggest(Math.min(460, W - 2 * E, H - 2 * E), 90, (f) => {
          const k = f / 100, left = wide ? f + 2 * E + between : 0, top = wide ? 0 : f + 2 * E + between, rw = W - left, rh = H - top, gap = n < 5 ? 28 : wide ? 20 : 14, size = boxes.map((b, i) => (p.turns[i] % 2 ? [b.h * k, b.w * k] : [b.w * k, b.h * k]));
          for (const order of orders) {
            const rows = [[]]; let x = 0; for (const i of order) { if (x + size[i][0] > rw && x) { rows.push([]); x = 0; } rows[rows.length - 1].push(i); x += size[i][0] + gap; }
            const high = rows.map((r) => Math.max(...r.map((i) => size[i][1]))), sum = high.reduce((a, b) => a + b, 0), broad = rows.map((r) => r.reduce((a, i) => a + size[i][0], 0)); if (sum + gap * (rows.length - 1) > rh || rows.some((r, a) => broad[a] + gap * (r.length - 1) > rw)) continue;
            lying = []; const dy = PW.clamp((rh - sum) / (rows.length + 1), gap, 60); let y = top + (rh - sum - dy * (rows.length - 1)) / 2; if (!wide) y = Math.min(y, top + dy);
            rows.forEach((r, a) => { const dx = PW.clamp((rw - broad[a]) / (r.length + 1), gap, 60); let u = left + (rw - broad[a] - dx * (r.length - 1)) / 2; for (const i of r) { lying[i] = [u + size[i][0] / 2, y + high[a] / 2]; u += size[i][0] + dx; } y += high[a] + dy; });
            return true;
          }
          return false;
        });
        return lying && { F, lying };
      }), svg = ui.stage(W, H);
      const k = F / 100, fx = wide ? E : (W - F) / 2, fy = wide ? (H - F) / 2 : E, near = F * (n < 3 ? 0.3 : n < 5 ? 0.24 : 0.18), picture = (x, y) => PW.pic(p.pic, x, y, (F * 32) / 29), spots = boxes.map((b) => [fx + b.x * k, fy + b.y * k]);

      /* the frame and what is seen in it: the pale picture, its outline, or nothing */
      const filter = unique('edge'), pale = s('g', { opacity: p.base === 2 ? 0.26 : 0 }, picture(fx + F / 2, fy + F / 2)), below = g(), above = g();
      svg.append(s('defs', {}, s('filter', { id: filter, x: '-5%', y: '-5%', width: '110%', height: '110%' }, s('feMorphology', { in: 'SourceAlpha', operator: 'dilate', radius: 1.6, result: 'big' }), s('feComposite', { in: 'big', in2: 'SourceAlpha', operator: 'out', result: 'line' }), s('feFlood', { 'flood-color': PW.TINT.grey }), s('feComposite', { in2: 'line', operator: 'in' }))),
        PW.rect(fx - E, fy - E, F + 2 * E, F + 2 * E, 14, 'line'), PW.rect(fx, fy, F, F, 3, 'shade'), pale, p.base === 1 ? s('g', { filter: `url(#${filter})` }, picture(fx + F / 2, fy + F / 2)) : null);
      const places = all.map((l, i) => { const e = s('path', { d: outline(l, k, 0, 0), transform: PW.move(fx, fy), fill: 'transparent' }); svg.append(e); ui.tap(e, () => { if (picked) drop(picked, spots[i][0], spots[i][1]); }); return e; });
      svg.append(below, above);

      let picked = null, over = false;
      const parts = all.map((l, i) => {
        const b = boxes[i], name = unique('part'), d = outline(l, k, b.x, b.y), shade = s('path', { d, fill: '#17323c', opacity: 0.2 }), edge = s('path', { d, fill: 'none', 'stroke-linejoin': 'round' }), hit = s('path', { d, fill: 'transparent' });
        const q = { i, home: lying[i], x: lying[i][0], y: lying[i][1], angle: p.turns[i] * 90, goal: p.turns[i] * 90, shade, edge, hit, no: 0, spin: 0, busy: 0, placed: false, held: false }; let off = null;
        q.el = g(0, 0, 1, 0, s('defs', {}, s('clipPath', { id: name }, s('path', { d }))), shade, s('path', { d, fill: '#fff' }), s('g', { 'clip-path': `url(#${name})` }, picture((50 - b.x) * k, (50 - b.y) * k)), edge, hit); above.append(q.el); show(q);
        ui.tap(hit, () => { if (q.placed) return; if (turning) turn(q); choose(picked === q && !turning ? null : q); });
        ui.drag(hit, {
          start: (a) => { if (q.placed) return; choose(null); q.no++; q.busy = 0; q.held = true; off = [q.x - a.x, q.y - a.y]; above.append(q.el); ui.snd('take'); show(q); },
          move: (a) => { if (q.held) { q.x = a.x + off[0]; q.y = a.y + off[1]; show(q); } },
          end: (a) => { if (!q.held) return; q.held = false; if (a) drop(q); else glide(q, ...q.home); },
        });
        return q;
      });
      function show(q) { q.el.setAttribute('transform', PW.move(q.x, q.y, q.held ? 1.04 : 1, q.angle)); q.shade.setAttribute('transform', `rotate(${-q.angle}) translate(${q.held ? '3 7' : '1.6 3'}) rotate(${q.angle})`); q.edge.setAttribute('stroke', q === picked ? '#f0a51e' : PW.TINT.line); q.edge.setAttribute('stroke-width', q === picked ? 5 : 1.6); }
      function choose(q) { const old = picked; picked = q; if (old) show(old); if (q) { show(q); ui.snd('take'); } }
      async function glide(q, x, y, ms = 320) { const no = ++q.no, a = q.x, b = q.y; q.busy = 1; await ui.tween(ms, (t) => { if (no === q.no) { q.x = PW.lerp(a, x, t); q.y = PW.lerp(b, y, t); show(q); } }); if (no !== q.no) return false; q.busy = 0; return true; }
      /** a press turns the piece by a quarter; when it lies in its place already, it slips in as soon as it is upright */
      async function turn(q) { const no = ++q.spin, a = q.angle; q.goal += 90; const b = q.goal; await ui.tween(220, (t) => { if (no === q.spin) { q.angle = PW.lerp(a, b, t); show(q); } }); if (no !== q.spin) return; q.angle = q.goal = b % 360; if (!q.angle && !q.held && Math.hypot(q.x - spots[q.i][0], q.y - spots[q.i][1]) < near) settle(q); }
      /** the finger lets go: is this its place? x, y: the place that was pressed */
      function drop(q, x = q.x, y = q.y) {
        const far = (i) => Math.hypot(spots[i][0] - x, spots[i][1] - y), mine = far(q.i), next = parts.filter((o) => !o.placed).every((o) => far(o.i) >= mine), [hx, hy] = q.home; choose(null);
        if (mine < near || (next && mine < near * 1.5)) { if (q.goal % 360 || q.angle % 360) { if (x !== q.x || y !== q.y) glide(q, x, y); ui.snd('put'); } else settle(q); return; }
        const within = x > fx && x < fx + F && y > fy && y < fy + F; if (within) ui.wrong(q.el); else ui.snd('put'); glide(q, hx, hy, within ? 460 : 320);
      }
      async function settle(q) {
        const on = document.activeElement, keys = (on === q.hit || on === places[q.i]) && on.matches(':focus-visible');
        stays(q); if (picked === q) choose(null); if (keys) open()[0]?.hit.focus(); if (!(await glide(q, ...spots[q.i], 170))) return;
        ui.snd('put'); q.shade.remove(); below.append(q.el); if (over || parts.some((o) => !o.placed || o.busy)) return;
        // the picture is whole again: the cuts disappear
        over = true; ui.lock(true); const whole = s('g', { opacity: 0 }, PW.rect(fx, fy, F, F, 3, 'white'), picture(fx + F / 2, fy + F / 2)); svg.append(whole); await ui.wait(160); await ui.tween(520, (t) => whole.setAttribute('opacity', t)); ui.lock(false); ui.done(1100);
      }
      const open = () => p.order.map((i) => parts[i]).filter((q) => !q.placed);
      function stays(q) { q.placed = true; ui.off(q.hit); ui.off(places[q.i]); }
      const K = ui.anew(); K.tell = () => parts.map((q) => ({ placed: q.placed, angle: q.goal % 360, there: Math.hypot(q.x - spots[q.i][0], q.y - spots[q.i][1]) < near })); K.busy = () => over || parts.some((q) => q.busy || q.goal !== q.angle);
      if (K.was) K.was.forEach((o, i) => { const q = parts[i]; q.angle = q.goal = o.angle; if (o.placed || o.there) [q.x, q.y] = spots[i]; if (o.placed) { stays(q); q.shade.remove(); below.append(q.el); } show(q); });
      return {
        next: () => { if (over || parts.some((q) => q.busy || q.goal !== q.angle)) return { wait: true }; const q = picked || open()[0]; return !q ? { wait: true } : q.angle ? { tap: q.hit } : { drag: q.hit, to: { x: spots[q.i][0], y: spots[q.i][1] } }; },
        clue(no) {
          const q = open()[0]; if (!q) return false;
          // first: what will it be? the picture is seen palely for a moment
          if (no === 1 && p.base < 2) { (async () => { await ui.tween(500, (t) => pale.setAttribute('opacity', 0.3 * t)); await ui.wait(2600); await ui.tween(700, (t) => pale.setAttribute('opacity', 0.3 * (1 - t))); })(); return true; }
          // then: all pieces turn to the right side
          if (no === 2 && open().some((o) => o.goal % 360)) { open().forEach((o) => { if (o.goal % 360) { o.goal = 270; turn(o); } }); return true; }
          ui.ring(q.hit, { pad: 3, ms: 3200 }); ui.ring(places[q.i], { pad: 0, r: 6, ms: 3200 }); return true;
        },
      };
    },
  });

  /* ================================================================== each one only once */
  /* open: how many fields are empty; way: what one must be able to see. last = only one field of a line or box is still open,
     cross = looking along the row, the column and the box, only one thing is left for a field, place = in a line there is only one place left for a thing;
     more: a puzzle that can be solved with less is too easy for this level */
  const SSTEPS = [
    null, { n: 3, open: [2, 3], way: 'last' }, { n: 4, open: [4, 4], way: 'last' }, { n: 4, open: [6, 6], way: 'cross', more: 'last' }, { n: 4, open: [8, 8], way: 'cross', more: 'last' }, { n: 4, open: [10, 10], way: 'place', more: 'last' },
    { n: 6, open: [11, 13], way: 'cross', more: 'last' }, { n: 6, open: [16, 17], way: 'cross', more: 'last' }, { n: 6, open: [19, 20], way: 'place', more: 'cross' }, { n: 6, open: [22, 23], way: 'place', more: 'cross' }, { n: 6, open: [24, 24], way: '', more: 'place' },
  ];
  const WAYS = ['last', 'cross', 'place'], LINES = {};
  /** all rows, columns and boxes; a box is 2 x 2 or 3 wide and 2 high; the smallest puzzle has none */
  function linesOf(n) {
    if (LINES[n]) return LINES[n]; const bw = n / 2, l = [...range(n, (y) => range(n, (x) => y * n + x)), ...range(n, (x) => range(n, (y) => y * n + x))];
    if (n > 3) for (let b = 0; b < n; b++) l.push(range(n, (k) => (Math.floor(b / 2) * 2 + Math.floor(k / bw)) * n + (b % 2) * bw + (k % bw)));
    l.near = range(n * n, (i) => [...new Set(l.filter((q) => q.includes(i)).flat())].filter((j) => j !== i)); l.of = range(n * n, (i) => range(l.length).filter((k) => l[k].includes(i))); return (LINES[n] = l);
  }
  const left = (f, n, i) => range(n).filter((v) => !linesOf(n).near[i].some((j) => f[j] === v));
  /** the field that can be decided next, with the simplest reason: { i, v, line } */
  function decide(f, n, way = 'place') {
    const L = linesOf(n), most = WAYS.indexOf(way);
    for (const line of L.slice().reverse()) { const open = line.filter((i) => f[i] === null); if (open.length === 1) return { i: open[0], v: range(n).find((v) => !line.some((j) => f[j] === v)), line }; }
    if (most > 0) for (let i = 0; i < n * n; i++) if (f[i] === null) { const c = left(f, n, i); if (c.length === 1) return { i, v: c[0] }; }
    if (most > 1) for (const line of L) for (let v = 0; v < n; v++) if (!line.some((i) => f[i] === v)) { const c = line.filter((i) => f[i] === null && !L.near[i].some((j) => f[j] === v)); if (c.length === 1) return { i: c[0], v, line }; }
    return null;
  }
  /* The same two questions, asked thousands of times while a puzzle is invented, so the things are bits here: can it be done in this way? how many solutions are there? */
  const taken = (f, n) => linesOf(n).map((l) => l.reduce((a, i) => (f[i] === null ? a : a | (1 << f[i])), 0)), single = (c) => c && !(c & (c - 1));
  function reach(f, n, way) {
    const L = linesOf(n), full = (1 << n) - 1, most = WAYS.indexOf(way), used = taken(f, n); f = f.slice(); let open = f.filter((v) => v === null).length;
    const can = (i) => { let u = 0; for (const l of L.of[i]) u |= used[l]; return full & ~u; }, put = (i, c) => { f[i] = 31 - Math.clz32(c); for (const l of L.of[i]) used[l] |= c; open--; return true; };
    for (let go = true; go && open; ) {
      go = false;
      if (most === 0) L.forEach((line, l) => { if (single(full & ~used[l])) go = put(line.find((i) => f[i] === null), full & ~used[l]); });
      else for (let i = 0; i < f.length; i++) if (f[i] === null) { const c = can(i); if (single(c)) go = put(i, c); }
      if (!go && most > 1) for (let l = 0; l < L.length && !go; l++) { let once = 0, more = 0; for (const i of L[l]) if (f[i] === null) { const c = can(i); more |= once & c; once |= c; } once &= ~more; if (once) { once &= -once; go = put(L[l].find((i) => f[i] === null && can(i) & once), once); } }
    }
    return !open;
  }
  function solutions(f, n, used = taken(f, n)) {
    const L = linesOf(n), full = (1 << n) - 1; let best = -1, few = 99, all = 0; f = f.slice();
    for (let i = 0; i < f.length; i++) if (f[i] === null) { let u = 0, k = 0; for (const l of L.of[i]) u |= used[l]; for (let c = full & ~u; c; c &= c - 1) k++; if (k < few) { few = k; best = i; all = full & ~u; } }
    if (best < 0) return 1; let sum = 0; for (; all && sum < 2; all &= all - 1) { const c = all & -all, u = used.slice(); for (const l of L.of[best]) u[l] |= c; f[best] = 0; sum += solutions(f, n, u); } return sum;
  }
  const FORMS = ['circle', 'square', 'triangle', 'star', 'heart', 'moon', 'drop', 'flower', 'cross'];
  const puzzle = (L, R) => PW.until(() => {
    const n = L.n, f = Array(n * n).fill(null), want = R.int(...L.open); let open = 0;
    const fill = (i) => { if (i === f.length) return true; for (const v of R.shuffle(left(f, n, i))) { f[i] = v; if (fill(i + 1)) return true; f[i] = null; } return false; }; fill(0);
    const goal = f.slice(); for (const i of L.at || R.shuffle(range(n * n))) { if (open === want) break; f[i] = null; if (L.way ? reach(f, n, L.way) : solutions(f, n) === 1) open++; else f[i] = goal[i]; }
    if (open < want || (L.more && reach(f, n, L.more))) return null;
    const p = { n, start: f, goal, way: L.way, things: n === 6 && R.chance(0.5) ? null : R.sample(FORMS, n).map((q, i) => [q, i < 5 ? 0 : 'grey']) };
    if (p.things) { const colors = R.shuffle(Object.keys(PW.COLORS)); p.things.forEach((q, i) => { if (!q[1]) q[1] = colors[i]; }); }
    return PW.kinds.sudoku.check(p) ? null : p;
  });
  PW.kind({
    id: 'sudoku', area: 'think', chapter: PW.since(3), long: true, from: 5, name: 'Each one only once', line: 'sudoku', test: '', trains: 'thinking step by step, looking in several directions',
    icon: () => [PW.field(6, 6, 88, 88), PW.line('M50 12V88M12 50H88', 'line', 2.5), ...[['circle', 'red', 28, 28], ['star', 'yellow', 72, 28], ['star', 'yellow', 28, 72]].map(([a, c, x, y]) => PW.shape(a, c, x, y, 30)), PW.hole(56, 56, 32)],
    make: (level, R) => puzzle(SSTEPS[level], R),
    // from level 3 on the boxes count too: here every open field is the last one of its box, but not of its row and column
    demo(R, chapter) { const x = R.int(0, 3), y = R.int(0, 3); return puzzle(chapter < 3 ? SSTEPS[1] : { n: 4, open: [3, 3], way: 'last', at: [y * 4 + x, y * 4 + ((x + 2) % 4), ((y + 2) % 4) * 4 + x] }, R); },
    check(p) {
      const n = solutions(p.start.slice(), p.n); if (n !== 1) return n ? 'several solutions' : 'no solution';
      if (linesOf(p.n).some((l) => new Set(l.map((i) => p.goal[i])).size !== p.n) || p.start.some((v, i) => v !== null && v !== p.goal[i])) return 'the solution is wrong';
      if (p.way) { const f = p.start.slice(); for (let d = decide(f, p.n, p.way); d; d = decide(f, p.n, p.way)) f[d.i] = d.v; if (f.some((v, i) => v !== p.goal[i])) return 'one would have to guess'; }
      return '';
    },
    view(p, ui) {
      const n = p.n, wide = ui.wide, L = linesOf(n), bw = n > 3 ? n / 2 : 3, bh = n > 3 ? 2 : 3, B = n > 3 ? 9 : 0, M = 5, cols = wide ? (n === 6 || (n === 4 && ui.room.h < 330) ? 2 : 1) : n === 6 ? 3 : n, rows = Math.ceil(n / cols), G = 12, K = wide || n === 6 ? 1 : 0.94;
      const gw = (c) => n * c + (n / bw - 1) * B + 2 * M, gh = (c) => n * c + (n / bh - 1) * B + 2 * M, pc = (c) => PW.clamp(c, wide ? 60 : 72, 104) * K;
      const { W, H, c, between } = ui.fitted((W, H) => {
        const between = PW.clamp(Math.min(W, H) * 0.07, 20, 56), c = biggest(n === 3 ? 140 : 126, 34, (q) => (wide ? gw(q) + between + cols * pc(q) + (cols - 1) * G <= W && gh(q) <= H && rows * pc(q) + (rows - 1) * G <= H : gw(q) <= W && gh(q) + between + rows * pc(q) + (rows - 1) * G <= H && cols * pc(q) + (cols - 1) * G <= W)); return c && { c, between };
      }), svg = ui.stage(W, H);
      const P = pc(c), tw = gw(c), th = gh(c), pw = cols * P + (cols - 1) * G, ph = rows * P + (rows - 1) * G, x0 = wide ? (W - tw - between - pw) / 2 : (W - tw) / 2, y0 = wide ? (H - th) / 2 : (H - th - between - ph) / 2, px = wide ? x0 + tw + between : (W - pw) / 2, py = wide ? (H - ph) / 2 : y0 + th + between;
      const at = (i) => { const x = i % n, y = Math.floor(i / n); return [x0 + M + x * c + Math.floor(x / bw) * B + c / 2, y0 + M + y * c + Math.floor(y / bh) * B + c / 2]; }, art = (v, x, y, size) => (p.things ? PW.shape(p.things[v][0], p.things[v][1], x, y, size * 0.7) : PW.text(v + 1, x, y, size * 0.62));

      /* the boxes are white cards, the open fields are hollows in them */
      const light = g(), above = g(), soil = [], things = [], keep = ui.anew(), f = keep.was || p.start.slice(), mine = p.start.map((v) => v === null);
      for (let y = 0; y < n / bh; y++) for (let x = 0; x < n / bw; x++) svg.append(PW.field(x0 + x * (bw * c + B), y0 + y * (bh * c + B), bw * c + 2 * M, bh * c + 2 * M));
      svg.append(light); const inner = []; for (let i = 0; i < n * n; i++) { const [x, y] = at(i); if (i % bw && i % n) inner.push(`M${x - c / 2} ${y - c / 2 + 7}V${y + c / 2 - 7}`); if (Math.floor(i / n) % bh) inner.push(`M${x - c / 2 + 7} ${y - c / 2}H${x + c / 2 - 7}`); } svg.append(PW.line(inner.join(''), 'shade', 2.5));
      let chosen = null, held = null, busy = 0, over = false, dimmed = [], why = null;
      f.forEach((v, i) => {
        const [x, y] = at(i); if (!mine[i]) { things[i] = g(x, y, 1, 0, art(v, 0, 0, c)); svg.append(things[i]); return; }
        soil[i] = PW.rect(x - c / 2 + 4.5, y - c / 2 + 4.5, c - 9, c - 9, c * 0.13, '#e3eae9', { stroke: '#e3eae9', width: 4 }); svg.append(soil[i]); ui.tap(soil[i], () => field(i));
        ui.drag(soil[i], { start: (q) => { if (f[i] === null) return; const v2 = f[i]; choose(null); take(null); show(i, null); f[i] = null; lift(v2, q); }, move: carry, end: (q) => lay(q) });
      });
      svg.append(above);
      const pad = range(n, (v) => { const x = px + (v % cols) * (P + G) + P / 2, y = py + Math.floor(v / cols) * (P + G) + P / 2, r = PW.rect(-P / 2, -P / 2, P, P, 13, 'white', { stroke: 'line', width: 2 }), e = g(x, y, 1, 0, PW.rect(-P / 2 + 1, -P / 2 + 4, P, P, 13, '#17323c', { opacity: 0.14 }), r, art(v, 0, 0, P * 0.94)); svg.append(e); ui.tap(e, () => card(v)); ui.drag(e, { start: (q) => { choose(null); take(null); lift(v, q); }, move: carry, end: (q) => lay(q) }); return { e, r, x, y }; });
      if (!p.things) ui.keys((k) => { const v = +k - 1; if (k === 'BACK' && chosen !== null && f[chosen] !== null) field(chosen); else if (v >= 0 && v < n && !busy) card(v); });

      /** draws what lies in a field */
      function show(i, v) { things[i]?.remove(); things[i] = null; if (v === null) return; const [x, y] = at(i); things[i] = g(x, y, 1, 0, art(v, 0, 0, c)); things[i].setAttribute('pointer-events', 'none'); svg.insertBefore(things[i], above); }
      keep.tell = () => f; keep.busy = () => over || busy; if (keep.was) f.forEach((v, i) => { if (mine[i]) show(i, v); });
      function choose(i) { if (chosen !== null) soil[chosen].setAttribute('stroke', '#e3eae9'); chosen = i; if (i !== null) soil[i].setAttribute('stroke', '#f0a51e'); if (dimmed.length) { dimmed.forEach((v) => pad[v].e.classList.remove('dim')); dimmed = []; } }
      function take(v) { if (held !== null) { pad[held].r.setAttribute('stroke', PW.TINT.line); pad[held].r.setAttribute('stroke-width', 2); } held = v; if (v !== null) { pad[v].r.setAttribute('stroke', '#f0a51e'); pad[v].r.setAttribute('stroke-width', 5); ui.snd('take'); } }
      /* first the field and then the thing, or first the thing and then the field: both work. A second press takes an own thing out again */
      function field(i) { if (busy) return; if (held !== null) { const v = held; take(null); put(i, v); } else if (chosen === i) { if (f[i] !== null) { const v = f[i]; f[i] = null; show(i, null); fly(v, at(i), pad[v]); ui.snd('put'); } choose(null); } else { choose(i); ui.snd('take'); } }
      function card(v) { if (busy) return; if (chosen !== null) { const i = chosen; choose(null); put(i, v); } else take(held === v ? null : v); }
      let ghost = null, on = null;
      const under = (q) => { let best = null, d = c * 0.75; soil.forEach((s2, i) => { const [x, y] = at(i), e = Math.max(Math.abs(q.x - x), Math.abs(q.y - y)); if (e < d) { d = e; best = i; } }); return best; }, mark = (i) => { if (on !== null) soil[on].setAttribute('stroke', '#e3eae9'); on = i; if (i !== null) soil[i].setAttribute('stroke', '#f0a51e'); };
      function lift(v, q) { ghost?.e.remove(); ghost = { v, e: g(q.x, q.y, 1, 0, art(v, 0, 0, c * 1.08)) }; ghost.e.setAttribute('pointer-events', 'none'); svg.append(ghost.e); ui.snd('take'); }
      function carry(q) { if (ghost) { ghost.e.setAttribute('transform', PW.move(q.x, q.y)); ghost.at = q; mark(under(q)); } }
      function lay(q) { if (!ghost) return; const { v, e, at: a } = ghost, i = q ? under(q) : null; ghost = null; mark(null); e.remove(); if (i !== null) put(i, v); else if (a) fly(v, [a.x, a.y], pad[v]); }
      /** a thing goes back to the pad */
      async function fly(v, [x, y], to) { const e = g(x, y, 1, 0, art(v, 0, 0, c)); svg.append(e); await ui.tween(360, (t) => e.setAttribute('transform', PW.move(PW.lerp(x, to.x, t), PW.lerp(y, to.y, t), PW.lerp(1, 0.9, t)))); e.remove(); }
      async function put(i, v) {
        const old = f[i]; if (old === v) return; f[i] = v; show(i, v); ui.snd('put'); why?.remove(); why = null;
        const same = L.near[i].filter((j) => f[j] === v), good = v === p.goal[i];
        if (same.length) {
          // two equal things light up together with the line they share; the one that does not belong there goes back
          busy++; ui.lock(true); const both = [i, ...same], away = good ? same : [i], line = L.find((l) => l.includes(i) && l.includes(same[0])), glow = g(); glow.append(...line.map((j) => tile(j, 0.35)), ...both.map((j) => tile(j, 1))); light.append(glow); for (const j of both) if (mine[j]) soil[j].setAttribute('opacity', 0);
          away.forEach((j) => ui.wrong(things[j])); await ui.tween(180, (t) => glow.setAttribute('opacity', t)); await ui.wait(1100);
          for (const j of away) { f[j] = null; show(j, null); fly(v, at(j), pad[v]); }
          await ui.tween(300, (t) => glow.setAttribute('opacity', 1 - t)); glow.remove(); for (const j of both) if (mine[j]) soil[j].setAttribute('opacity', 1);
          if (!good && old !== null && !L.near[i].some((j) => f[j] === old)) { f[i] = old; show(i, old); } ui.lock(false); busy--;
        }
        if (over || f.some((q, j) => q !== p.goal[j])) return; over = true;
        // everything has its place: one quiet wave runs through the field
        pad.forEach((q) => { q.e.classList.add('soft'); q.e.setAttribute('opacity', 0.25); }); ui.lock(true);
        await ui.tween(900, (t) => things.forEach((e, j) => { const [x, y] = at(j), k = PW.clamp(t * 2 - ((j % n) + Math.floor(j / n)) / (2 * n - 2), 0, 1); e.setAttribute('transform', PW.move(x, y, 1 + 0.12 * Math.sin(k * Math.PI))); }), PW.ease.line); ui.lock(false); ui.done();
      }
      const tile = (j, o) => { const [x, y] = at(j); return PW.rect(x - c / 2 + 2, y - c / 2 + 2, c - 4, c - 4, c * 0.13, 'yellow', { opacity: o }); };
      const bad = () => range(n * n).filter((i) => f[i] !== null && f[i] !== p.goal[i]), open = () => range(n * n).filter((i) => f[i] === null);
      /** which field next: something wrong first, then what can be seen most easily */
      const best = () => { const b = bad(); if (b.length) return { i: b[0] }; const d = decide(f, n); return d || { i: open().sort((a, b2) => left(f, n, a).length - left(f, n, b2).length)[0] }; };
      return {
        next() {
          if (over || busy) return { wait: true }; if (held !== null) { const i = [...bad(), ...open()].find((j) => p.goal[j] === held); return i === undefined ? { tap: pad[held].e } : { tap: soil[i] }; }
          // the example shows the reason too: the box, row or column where only one is missing
          const l = ui.demo && !why && best().line; if (l) { why = g(); why.append(...l.map((j) => tile(j, 0.4))); light.append(why); busy++; ui.wait(1000).then(() => { busy--; }); return { wait: true }; }
          const i = chosen !== null && f[chosen] !== p.goal[chosen] ? chosen : best().i; if (i === undefined) return { wait: true }; return chosen === i ? { tap: pad[p.goal[i]].e } : { tap: soil[i] };
        },
        clue(no) {
          const b = bad(), d = best(); if (d.i === undefined) return false;
          if (no === 1) { if (b.length) b.forEach((i) => ui.ring(soil[i], { pad: 1, r: 10 })); else { const frame = g(); (d.line || [d.i]).forEach((i) => frame.append(tile(i, 0))); svg.append(frame); ui.ring(frame, { pad: 2, ms: 3200 }); frame.remove(); } return true; }
          // only the things that are still possible in this field stay on the pad
          take(null); choose(d.i); const ok = left(f, n, d.i); dimmed = range(n).filter((v) => !ok.includes(v)); dimmed.forEach((v) => pad[v].e.classList.add('dim')); return true;
        },
      };
    },
  });

  PW.lines({ blocks: 'Build the same picture.', jigsaw: 'Put it together.', sudoku: 'Each one only once.' });
}(globalThis.PW = globalThis.PW || {}));

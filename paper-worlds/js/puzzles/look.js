/*
 * Looking puzzles: compare carefully, and stay with it to the end.
 *   code     which sign belongs to this picture?   (like "Coding")
 *   bugs     where is exactly the same bug?        (like "Bug Search" and "Symbol Search")
 *   collect  find everything that is wanted        (like "Cancellation")
 *
 * In a test these are done against the clock. Here there is no clock in any of them: it only counts to look closely.
 *
 * Every kind has make(level, R), which invents a puzzle from random numbers, and check(p), which finds the
 * answer again in another way and complains when it is not the only one. The drawings fill the sheet
 * (one unit is one pixel); the helpers for this are in js/puzzles/remember.js.
 */
(function (PW) {
  'use strict';
  const { s, g, range, clamp } = PW, COLORS = Object.keys(PW.COLORS), words = (t) => t.split(' ');

  /* ------------------------------------------- things to look at: the name of a picture, or a cut-out { shape, color, turn } */
  /** these shapes look different in each of the four directions (and from each other: the boot is left out, it is too much like the ell) */
  const TURNING = ['arrow', 'flag', 'drop', 'ell', 'heart', 'half', 'moon'], PLAIN = words('square triangle star heart moon flower hexagon diamond house leaf cloud drop');
  const draw = (a, x, y, size) => (typeof a === 'string' ? PW.pic(a, x, y, size) : PW.figure(a, x, y, size * 1.16));
  /** what the eye sees of it: two things with the same words here cannot be told apart */
  const look = (a) => (typeof a === 'string' ? a : `${a.color} ${a.shape} ${TURNING.includes(a.shape) ? (a.turn || 0) % 360 : 0}`);
  const alike = (l) => new Set(l).size !== l.length;
  /** pictures that belong together. Things that would fit into two of the sets are left out on purpose (a tomato is a fruit for some people, a parachute is a vehicle only for some) */
  const SETS = {
    mammals: words('cat dog cow pig horse rabbit elephant giraffe lion tiger monkey bear panda fox mouse hedgehog kangaroo koala zebra goat'), birds: words('duck owl penguin rooster eagle swan flamingo parrot turkey peacock'),
    sea: words('fish tropical-fish whale dolphin octopus blowfish squid lobster'), small: words('snail butterfly honeybee lady-beetle ant spider'),
    road: words('automobile bus delivery-truck tractor bicycle motorcycle taxi fire-engine ambulance racing-car'), boats: words('sailboat canoe speedboat ferry passenger-ship ship'), air: words('helicopter rocket flying-saucer airplane'), sky: words('helicopter rocket flying-saucer'),
    clothes: words('t-shirt dress jeans coat socks gloves scarf billed-cap top-hat running-shoe hiking-boot shorts'), music: words('guitar drum trumpet violin saxophone musical-keyboard banjo accordion flute maracas'),
    fruit: words('red-apple banana grapes strawberry pear cherries pineapple tangerine lemon peach watermelon kiwi-fruit'), vegetables: words('carrot potato onion garlic broccoli leafy-green'), baked: words('bread croissant waffle cookie doughnut'),
    tools: words('hammer wrench screwdriver scissors ladder magnet paperclip pencil key bucket'), home: words('chair light-bulb closed-book teapot spoon'),
  };

  /* ================================================================== the code */
  const dot = (x, y, r) => s('circle', { cx: x, cy: y, r, fill: PW.TINT.ink }), stroke = (d) => PW.line(d, 'ink', 11);
  /** signs that nobody can mix up, whatever way they are drawn */
  const SIGNS = {
    line: () => stroke('M0 -29V29'), ring: () => stroke('M24 0A24 24 0 1 1 -24 0A24 24 0 1 1 24 0Z'), dot: () => dot(0, 0, 17), cross: () => stroke('M-22 -22L22 22M22 -22L-22 22'), wave: () => stroke('M-31 8C-22 -22 -9 -22 0 0S22 22 31 -8'),
    dots: () => [dot(-18, 0, 12), dot(18, 0, 12)], corner: () => stroke('M-21 -25V21H25'), bars: () => stroke('M-27 -13H27M-27 13H27'),
  };
  const sign = (name, x, y, size) => g(x, y, size / 100, 0, SIGNS[name]());
  const CSTEPS = [
    null, { key: 3, n: 6, art: 'far' }, { key: 3, n: 8, art: 'shapes' }, { key: 4, n: 8, art: 'far' }, { key: 4, n: 10, art: 'shapes' }, { key: 5, n: 12, art: 'near' },
    { key: 5, n: 12, art: 'mixed' }, { key: 6, n: 12, art: 'turned' }, { key: 6, n: 15, art: 'close' }, { key: 7, n: 15, art: 'close' }, { key: 7, n: 15, art: 'one' },
  ];
  const cross = (shapes, colors, turns) => shapes.flatMap((shape) => colors.flatMap((color) => turns.map((turn) => (turn ? { shape, color, turn } : { shape, color }))));
  /** n things for the key; from step to step they have more in common */
  const ARTS = {
    far: (n, R) => R.sample(['mammals', 'fruit', 'road', 'clothes', 'music', 'tools', 'sea', 'birds'], n).map((k) => R.pick(SETS[k])),
    near: (n, R) => R.sample(SETS[R.pick(['mammals', 'fruit', 'road', 'clothes', 'music', 'birds'])], n),
    shapes: (n, R) => { const c = R.sample(COLORS, n); return R.sample(PLAIN, n).map((shape, i) => ({ shape, color: c[i] })); },
    mixed: (n, R) => R.sample(cross(R.sample(PLAIN, 3), R.sample(COLORS, 2), [0]), n),
    turned: (n, R) => R.sample(cross(R.sample(TURNING, 2), [R.pick(COLORS)], [0, 90, 180, 270]), n),
    close: (n, R) => R.sample(cross(R.sample(TURNING, 2), R.sample(COLORS, 2), R.pick([[0, 90], [0, 180], [90, 270], [90, 180]])), n),
    one: (n, R) => R.sample(cross([R.pick(TURNING)], R.sample(COLORS, 2), [0, 90, 180, 270]), n),
  };
  PW.kind({
    id: 'code', area: 'look', long: true, from: 5, name: 'Find the right sign', line: 'code', test: 'Coding', trains: 'looking things up quickly and carefully',
    icon: () => [[-24, 'star', 'yellow', 'ring'], [24, 'heart', 'red', 'cross']].map(([x, shape, color, name]) => g(50 + x, 50, 1, 0, PW.rect(-20, -40, 40, 80, 9, 'white', { stroke: 'line', width: 2.5 }), PW.shape(shape, color, 0, -19, 31), sign(name, 0, 20, 42))),
    make: (level, R) => PW.until(() => {
      const L = CSTEPS[level], arts = ARTS[L.art](L.key, R), signs = R.sample(Object.keys(SIGNS).filter((x) => x !== 'corner' || !arts.some((a) => a.shape === 'ell')), L.key), key = arts.map((art, i) => ({ art, sign: signs[i] })), p = { key, list: R.shuffle(range(L.n, (i) => i % L.key)), given: 1, pad: R.shuffle(range(L.key)) };
      return PW.kinds.code.check(p) ? null : p;
    }),
    check(p) {
      const n = p.key.length, m = p.list.length;
      if (alike(p.key.map((k) => look(k.art)))) return 'two things in the key look the same';
      if (alike(p.key.map((k) => k.sign)) || p.key.some((k) => !SIGNS[k.sign])) return 'the signs are wrong';
      if (p.key.some((k) => k.sign === 'corner') && p.key.some((k) => k.art.shape === 'ell')) return 'a sign looks like one of the things';
      if (p.pad.slice().sort().join() !== range(n).join()) return 'a sign is missing on the pad';
      if (p.pad.every((k, i) => k === i)) return 'the pad lies in the order of the key';                                          // then one could count instead of looking
      if (p.list.some((i) => !p.key[i]) || p.key.some((_, i) => !p.list.includes(i, p.given))) return 'a part of the key is never needed';
      return p.list.some((x, i) => i > 1 && i < m && x === p.list[i - 1] && x === p.list[i - 2]) ? 'three times the same' : '';
    },
    view(p, ui) {
      const K = ui.anew(); let at = K.at || p.given, ring = null;
      const n = p.key.length, m = p.list.length, tall = 1.78;
      /** the key on top, then the rows, then the signs to press; or key and signs on the left and the rows beside them. The arrangement where the smallest of the three is biggest wins */
      const P = ui.fitted((W, H) => {
        const gap = clamp(Math.min(W, H) * 0.028, 9, 18); let best = null;
        for (const part of [0, 0.36, 0.42, 0.48, 0.53]) for (const lines of [1, 2]) for (let kw = 26; kw <= 116; kw += 6) for (let pb = 40; pb <= 106; pb += 6) {
          const w = part ? W * part : W, cols = Math.ceil(n / lines), kh = kw * tall + 20, ph = pb * lines + 10 * (lines - 1), free = H - kh - ph; if (n * kw + (n - 1) * 6 + 20 > w || cols * (pb + 10) - 10 > w || free < gap * 2 || (lines > 1 && n < 5)) continue;
          const box = part ? [w + gap * 1.5, 0, W - w - gap * 1.5, H] : [0, kh + gap, W, free - gap * 2]; if (box[3] < 56) continue;
          const rows = PW.spread(m, ...box, { ratio: 1 / tall, gap: Math.min(10, gap), max: 116 }), v = Math.min(kw * 1.12, rows.w, pb) + 0.04 * (kw + rows.w + pb);
          if (!best || v > best.v) best = { v, w, kw, kh, cols, pb, rows, top: part ? (free - gap * 2) / 2 : 0, y: part ? (free + gap * 2) / 2 + kh : H - ph };
        }
        return best;
      }), svg = ui.stage(P.W, P.H);
      /** a thing with its sign below it, or with an empty place */
      const pair = (x, y, w, art, name) => {
        const h = w * tall, low = h * 0.265, hole = s('rect', { x: -w * 0.4, y: low - h * 0.185, width: w * 0.8, height: h * 0.37, rx: 9, fill: 'none', stroke: PW.TINT.grey, 'stroke-width': 3, 'stroke-dasharray': '7 7', opacity: name ? 0 : 1 }), top = draw(art, 0, -h * 0.22, w * 0.76);
        const e = g(x, y, 1, 0, PW.slip(w, h, 'white', Math.min(12, w * 0.16)), PW.line(`M${-w * 0.36} ${h * 0.045}H${w * 0.36}`, 'shade', 2.5), top, hole); if (name) e.append(sign(name, 0, low, w * 0.78));
        return { e, top, hole, x, y: y + low, w: w * 0.8, h: h * 0.37 };
      };
      const kx = (i) => P.w / 2 + (i - (n - 1) / 2) * (P.kw + 6), panel = n * P.kw + (n - 1) * 6 + 20;
      svg.append(PW.rect(P.w / 2 - panel / 2, P.top, panel, P.kh, 16, 'line', { opacity: 0.75 }));
      const key = p.key.map((k, i) => { const q = pair(kx(i), P.top + P.kh / 2, P.kw, k.art, k.sign); svg.append(q.e); return q; });
      const places = p.list.map((k, i) => { const [x, y] = P.rows.at[i], q = pair(x, y, P.rows.w, p.key[k].art, i < at ? p.key[k].sign : null); svg.append(q.e); return q; });
      const keys = []; p.pad.forEach((k, i) => {
        const r = Math.floor(i / P.cols), inRow = Math.min(P.cols, n - r * P.cols), e = g(P.w / 2 + ((i % P.cols) - (inRow - 1) / 2) * (P.pb + 10), P.y + P.pb / 2 + r * (P.pb + 10), 1, 0, PW.slip(P.pb, P.pb), sign(p.key[k].sign, 0, 0, P.pb * 0.86));
        svg.append(e); keys[k] = ui.tap(e, () => press(k), { label: p.key[k].sign });
      });
      const glow = PW.glow(svg), mark = () => { const q = places[at]; if (q) glow(q.x, q.y, q.w + 8, q.h + 8, 13); else glow(); };
      mark();
      const only = (l) => p.key.forEach((_, k) => { for (const e of [key[k].e, keys[k]]) e.classList.toggle('dim', !!l && !l.includes(k)); });
      function press(k) {
        if (at >= m) return; ring?.remove(); ring = null;
        // a wrong sign shows where it belongs
        if (p.list[at] !== k) { ui.wrong(keys[k]); ring = ui.ring(key[k].e, { ms: 1500, pad: 3 }); return; }
        const q = places[at], e = sign(p.key[k].sign, 0, 0, 100), box = g(0, 0, 1, 0, e); svg.append(box); q.hole.setAttribute('opacity', 0); only(null); K.at = ++at; ui.right(); mark();
        ui.tween(170, (t) => box.setAttribute('transform', PW.move(q.x, q.y, (P.rows.w * 0.0078) * (1.5 - 0.5 * t))), PW.ease.out); if (at === m) ui.done();
      }
      return {
        next: () => (at < m ? { tap: keys[p.list[at]] } : null),
        clue(c) {
          if (at >= m) return false; const k = p.list[at]; ring?.remove(); ring = ui.ring(key[k].top, { ms: 3200, pad: 5 }); ui.ring(places[at].top, { ms: 3200, pad: 5 });
          if (c > 1) only([k, p.pad.find((o) => o !== k && (look(p.key[o].art).split(' ')[0] === look(p.key[k].art).split(' ')[0] || o === p.pad[(p.pad.indexOf(k) + 1) % n]))]); return true;
        },
      };
    },
  });

  /* ================================================================== the bugs */
  const oval = (x, y, a, b) => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`;
  /** what a bug can be made of. A bug is the same on its left and its right side, so a mirror picture is the same bug */
  const BUG = { body: ['round', 'long', 'bell', 'two'], color: COLORS, wings: ['none', 'round', 'long'], wing: ['red', 'yellow', 'green'], marks: ['none', 'dots', 'stripes', 'spot'], legs: [2, 3, 4], feelers: ['none', 'straight', 'curl', 'knob'] };
  const BODY = {
    round: { d: oval(0, 9, 25, 27), dots: [[-10, 0], [10, 0], [-10, 18], [10, 18]], bars: [[-3, 16], [9, 19], [21, 16]], spot: [0, 9, 11] },
    long: { d: oval(0, 11, 14.5, 33), dots: [[0, -9], [0, 10], [0, 29]], bars: [[-7, 8], [10, 10.5], [27, 8]], spot: [0, 11, 9] },
    bell: { d: 'M0 -20C10 -20 13 -14 16 -4L28 27Q32 40 20 40H-20Q-32 40 -28 27L-16 -4C-13 -14 -10 -20 0 -20Z', dots: [[0, -4], [-11, 14], [11, 14], [0, 29]], bars: [[-3, 9], [12, 15], [27, 20]], spot: [0, 18, 11] },
    two: { d: oval(0, -5, 13, 14) + oval(0, 23, 21, 19), dots: [[0, -5], [-9, 23], [9, 23]], bars: [[-5, 7], [16, 13], [29, 13]], spot: [0, 23, 10] },
  };
  /** the paper bug, about 100 x 100 with the middle at 0,0. parts: the pieces that belong to one property, to show them one by one */
  function paperBug(b, turn = 0) {
    const both = (f) => [f(1), f(-1)], B = BODY[b.body], on = b.color === 'yellow' ? 'ink' : 'white', light = (a = 0) => PW.light(turn + a, { sx: 1.4, sy: 2.4 }), ink = (d, w = 4.6) => PW.line(d, 'ink', w);
    const wing = (x, y, a, w, h) => both((m) => g(x * m, y, 1, a * m, PW.cut(oval(0, 0, w, h), b.wing, light(a * m))));
    const parts = {
      wings: g(0, 0, 1, 0, b.wings === 'round' ? wing(31, -5, -24, 22, 16) : b.wings === 'long' ? [wing(32, 9, 16, 25, 8), wing(32, -13, -22, 27, 8.5)] : null),
      legs: g(0, 0, 1, 0, { 2: [0, 25], 3: [-6, 11, 28], 4: [-10, 4, 18, 32] }[b.legs].map((y) => both((m) => ink(`M${8 * m} ${y}L${32 * m} ${y - 5}L${43 * m} ${y + 6}`)))),
      feelers: g(0, 0, 1, 0, b.feelers === 'straight' ? both((m) => ink(`M${4 * m} -35L${16 * m} -53`, 3.8)) : b.feelers === 'knob' ? both((m) => [ink(`M${4 * m} -35L${13 * m} -47`, 3.8), dot(14.5 * m, -49, 5.4)]) : b.feelers === 'curl' ? both((m) => ink(`M${4 * m} -35C${6 * m} -52 ${24 * m} -57 ${26 * m} -45C${26 * m} -37 ${16 * m} -38 ${17 * m} -44`, 3.8)) : null),
      body: g(0, 0, 1, 0, PW.cut(B.d, b.color, light())),
      marks: g(0, 0, 1, 0, b.marks === 'dots' ? B.dots.map(([x, y]) => s('circle', { cx: x, cy: y, r: 4.6, fill: PW.color(on) })) : b.marks === 'stripes' ? B.bars.map(([y, w]) => PW.line(`M${-w} ${y}Q0 ${y + 5} ${w} ${y}`, on, 5)) : b.marks === 'spot' ? s('circle', { cx: B.spot[0], cy: B.spot[1], r: B.spot[2], fill: PW.color(on) }) : null),
    };
    const head = [dot(0, -27, 11), both((m) => s('circle', { cx: 4.6 * m, cy: -30, r: 3.2, fill: '#fff' }))];
    return { e: g(0, 5, 1, 0, parts.wings, parts.legs, parts.feelers, head, parts.body, parts.marks), parts };
  }
  /** the properties in which two bugs differ; without wings there is no colour of the wings */
  const unlike = (a, b) => Object.keys(BUG).filter((k) => a[k] !== b[k] && (k !== 'wing' || (a.wings !== 'none' && b.wings !== 'none')));
  const neat = (b) => { const c = { ...b }; if (c.wings === 'none') delete c.wing; return c; }, seen = (b) => Object.keys(BUG).map((k) => (k === 'wing' && b.wings === 'none' ? '-' : b[k])).join(' ');
  /** n bugs, of which so many are the same as the one in the glass; the others differ from it in lo to hi properties */
  const BSTEPS = [
    null, { n: 4, same: 1, far: [5, 7] }, { n: 6, same: 1, far: [4, 5] }, { n: 8, same: 1, far: [3, 4] }, { n: 9, same: 1, far: [2, 3], turn: 10 }, { n: 10, same: 2, far: [3, 4], turn: 10 },
    { n: 12, same: 2, far: [2, 3], turn: 16 }, { n: 12, same: 2, far: [2, 2], turn: 16 }, { n: 12, same: 3, far: [1, 2], turn: 20 }, { n: 15, same: 3, far: [1, 1], turn: 25 }, { n: 15, same: 3, far: [1, 1], turn: 45 },
  ];
  const swarm = (L, R) => PW.until(() => {
    const want = Object.fromEntries(Object.entries(BUG).map(([k, v]) => [k, R.pick(v)])), list = range(L.same, () => ({ ...neat(want) })), keys = Object.keys(BUG); if (want.wing === want.color) return null;
    // every property is the clue at least once or twice, so none of them may be forgotten
    let queue = []; for (let i = 0; i < 400 && list.length < L.n; i++) {
      const b = { ...want }, k = R.int(...L.far); while (queue.length < k) queue = [...queue, ...R.shuffle(keys)];
      for (const q of new Set(queue.splice(0, k))) b[q] = R.pick(BUG[q].filter((v) => v !== want[q]));
      const d = unlike(want, b).length; if (d >= L.far[0] && d <= L.far[1] && b.wing !== b.color && !list.some((o) => seen(o) === seen(b))) list.push(neat(b));
    }
    if (list.length < L.n) return null;
    const p = { want: neat(want), same: L.same, list: R.shuffle(list).map((b) => ({ ...b, turn: L.turn ? R.int(-L.turn, L.turn) : 0 })) }; return PW.kinds.bugs.check(p) ? null : p;
  });
  PW.kind({
    id: 'bugs', area: 'look', chapter: PW.since(5), from: 5, name: 'Find the same bug', line: 'bugs', test: 'Bug Search, Symbol Search', trains: 'comparing carefully',
    icon: () => [s('circle', { cx: 50, cy: 50, r: 45, fill: PW.COLORS.green, opacity: 0.3 }), g(50, 52, 0.72, 0, paperBug({ body: 'round', color: 'red', wings: 'none', marks: 'dots', legs: 3, feelers: 'curl' }).e), s('circle', { cx: 50, cy: 50, r: 45, fill: 'none', stroke: PW.COLORS.yellow, 'stroke-width': 6 })],
    say: (p) => [p.same > 1 ? 'bugs-more' : 'bugs'],
    make: (level, R) => swarm(BSTEPS[level], R),
    demo: (R, chapter) => swarm(chapter > 4 ? { n: 6, same: 2, far: [5, 7] } : BSTEPS[1], R),
    check(p) {
      const want = seen(p.want), l = p.list.map(seen), same = l.filter((b) => b === want).length, other = l.filter((b) => b !== want);
      if (same !== p.same) return `${same} bugs are the same, not ${p.same}`;
      if (alike(other)) return 'two of the wrong bugs are the same';                                                              // one could think that they are meant
      if ([p.want, ...p.list].some((b) => b.wing === b.color || Object.keys(BUG).some((k) => !BUG[k].includes(b[k]) && !(k === 'wing' && b.wings === 'none')))) return 'a bug is not made well';
      return p.list.some((b) => Math.abs(b.turn) > 60) ? 'a bug lies on its back' : '';
    },
    view(p, ui) {
      const K = ui.anew(); K.found = K.found || []; K.gone = K.gone || [];
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), up = H > W, gap = clamp(Math.min(W, H) * 0.03, 10, 20), side = up ? clamp(H * 0.23, 130, 200) : clamp(W * 0.27, 150, 270), many = p.same > 1;
      // the glass with the wanted bug, and small rings that say how many are to be found
      const jw = up ? Math.min(side * 0.92, W * 0.5) : side - 8, jh = up ? side - 4 : Math.min(jw * 1.18, H - (many ? 80 : 20)), jx = up ? (many ? W * 0.36 : W / 2) : side / 2, jy = up ? side / 2 : (H - (many ? 64 : 0)) / 2, lid = Math.min(24, jh * 0.13), size = Math.min(jw - 28, jh - lid - 26) / 114;
      const jar = paperBug(p.want); svg.append(PW.rect(jx - jw / 2 + 4, jy - jh / 2 + lid * 0.8, jw - 8, jh - lid * 0.8, 26, 'white', { stroke: 'sky', width: 6 }), PW.rect(jx - jw / 2 + 14, jy - jh / 2, jw - 28, lid, 7, 'wood'), PW.line(`M${jx - jw / 2 + 18} ${jy - jh * 0.16}V${jy + jh * 0.2}`, 'shade', 6), g(jx, jy + lid * 0.4, size, 0, jar.e));
      const r = up ? Math.min(30, (side - 20) / 2 / p.same) : Math.min(28, (side - 20) / 2 / p.same - 4), rings = !many ? [] : range(p.same, (i) => { const q = up ? { x: jx + jw / 2 + 24 + r, y: side / 2 + (i - (p.same - 1) / 2) * (r * 2 + 8) } : { x: side / 2 + (i - (p.same - 1) / 2) * (r * 2 + 10), y: jy + jh / 2 + 16 + r }; svg.append(s('circle', { cx: q.x, cy: q.y, r, fill: '#fff', stroke: PW.TINT.grey, 'stroke-width': 3, 'stroke-dasharray': '7 6' })); return q; });
      // the lawn
      const [x, y, w, h] = up ? [0, side + gap, W, H - side - gap] : [side + gap, 0, W - side - gap, H], q = PW.spread(p.list.length, x + 8, y + 8, w - 16, h - 16, { gap: 4, max: 230, loose: 1.3 }); svg.append(PW.rect(x, y, w, h, 20, 'green', { opacity: 0.25 }));
      for (let a = 1; a < q.cols; a++) for (let b = 1; b < q.rows; b++) svg.append(g(x + w / 2 + (a - q.cols / 2) * q.dx, y + h / 2 + (b - q.rows / 2) * q.dy, 1, 0, PW.line('M-7 6L-4 -4M0 7V-8M7 6L4 -4', 'green', 3, { opacity: 0.6 })));
      const want = seen(p.want), bugs = p.list.map((b, i) => { const c = paperBug(b, b.turn), el = g(...q.at[i], 1, 0, s('circle', { r: q.w / 2, fill: 'transparent' }), g(0, 0, q.w / 122, b.turn, c.e)); svg.append(el); return { b, parts: c.parts, el: ui.tap(el, () => press(i), { label: `${i + 1}` }), good: seen(b) === want, i }; });
      let busy = false;
      /** the pieces grow twice for a moment */
      const pulse = (els, ms = 1100) => ui.tween(ms, (t) => els.forEach((e) => e.setAttribute('transform', `scale(${(1 + 0.24 * Math.sin(t * Math.PI * 2) ** 2).toFixed(3)})`)), PW.ease.line);
      const away = (o) => { if (!K.gone.includes(o.i)) K.gone.push(o.i); o.gone = true; o.el.classList.add('dim'); ui.off(o.el); };
      /** the n-th bug that is found gets a paper ring, and a small one comes to the glass */
      const mark = (o, n) => {
        o.found = true; ui.off(o.el); const [cx, cy] = q.at[o.i]; svg.append(s('circle', { cx, cy, r: q.w * 0.49, class: 'ring', 'pointer-events': 'none' }));
        if (many) svg.append(g(rings[n].x, rings[n].y, (r * 1.7) / 112, 0, paperBug(p.want).e));
      };
      K.found.forEach((i, n) => mark(bugs[i], n)); for (const i of K.gone.slice()) away(bugs[i]);
      async function press(i) {
        const o = bugs[i]; if (busy || o.gone || o.found) return;
        if (o.good) {
          mark(o, K.found.length); ui.right(o.el); K.found.push(i);
          if (K.found.length === p.same) { busy = true; PW.fade(ui, bugs.filter((c) => !c.found && !c.gone).map((c) => c.el), 0.28, 500); ui.done(1100); } return;
        }
        // what is not the same: these pieces move, here and in the glass
        busy = true; ui.lock(true); ui.wrong(o.el); await ui.wait(420); const parts = unlike(p.want, o.b).map((k) => ({ color: 'body', wing: 'wings' }[k] || k));
        await pulse(parts.flatMap((k) => [jar.parts[k], o.parts[k]])); away(o); busy = false; ui.lock(false);
      }
      return {
        next: () => { const o = bugs.find((c) => c.good && !c.found); return !o ? null : busy ? { wait: true } : { tap: o.el }; },
        clue(c) {
          (async () => { for (const k of ['body', 'marks', 'wings', 'legs', 'feelers']) if (jar.parts[k].firstChild) await pulse([jar.parts[k]], 560); })();
          if (c > 1) bugs.filter((o) => !o.good && !o.gone).forEach((o, i) => { if (i % 2 === 0) away(o); }); return true;
        },
      };
    },
  });

  /* ================================================================== collect */
  const pool = (...l) => l.flatMap((k) => SETS[k]), MOTOR = SETS.road.filter((x) => x !== 'bicycle'), ANIMALS = ['mammals', 'birds', 'sea', 'small'], VEHICLES = ['road', 'boats', 'air'], MADE = [...VEHICLES, 'clothes', 'music', 'tools', 'home'];
  /** every idea that somebody could have about some examples. An idea may mark the same things or all of them, but nothing in between */
  const IDEAS = Object.fromEntries(Object.entries({
    ...SETS, animals: pool(...ANIMALS), vehicles: pool(...VEHICLES), food: pool('fruit', 'vegetables', 'baked'), nature: pool(...ANIMALS, 'fruit', 'vegetables'), plants: pool('fruit', 'vegetables'), made: pool(...MADE, 'baked'),
    flies: [...words('duck owl eagle swan flamingo parrot butterfly honeybee lady-beetle'), ...SETS.air], swims: [...SETS.sea, ...SETS.boats, ...words('duck swan penguin')], farm: words('cow pig horse rabbit goat duck rooster turkey cat dog mouse'),
    wild: words('elephant giraffe lion tiger monkey bear panda fox hedgehog kangaroo koala zebra owl penguin eagle flamingo parrot'), fourLegs: SETS.mammals, wheels: [...SETS.road, 'airplane'], engine: [...MOTOR, ...words('speedboat ferry passenger-ship ship helicopter rocket airplane')],
    underground: words('carrot potato onion garlic'), strings: words('guitar violin banjo'), blown: words('trumpet saxophone flute'), feet: words('socks running-shoe hiking-boot'), hats: words('billed-cap top-hat'), sweet: [...SETS.fruit.filter((x) => x !== 'lemon'), 'cookie', 'doughnut', 'waffle'], metal: [...words('hammer wrench screwdriver scissors magnet paperclip key bucket spoon trumpet saxophone'), ...SETS.road],
    trees: words('red-apple pear cherries tangerine lemon peach'), kitchen: ['teapot', 'spoon', ...pool('fruit', 'vegetables', 'baked')], loud: [...SETS.music, ...MOTOR, 'hammer', 'helicopter', 'rocket', 'airplane'],
  }).map(([k, l]) => [k, new Set(l)]));
  /** whole fields: what belongs to them, what lies between it, and examples that leave only one idea (the colours of the examples differ too) */
  const BROAD = {
    animals: { from: ANIMALS, other: ['road', 'clothes', 'tools', 'music', 'home'], show: ['cow duck fish', 'snail lion parrot', 'butterfly elephant whale', 'rabbit rooster octopus'] },
    vehicles: { from: VEHICLES, other: ['clothes', 'tools', 'home', 'music'], show: ['bus canoe helicopter', 'bicycle speedboat rocket', 'tractor sailboat airplane'] },
    clothes: { from: ['clothes'], other: ['road', 'boats', 'tools', 'music'], show: ['t-shirt running-shoe top-hat', 'jeans gloves billed-cap', 'dress scarf hiking-boot'] },
    music: { from: ['music'], other: ['clothes', 'home', 'boats'], show: ['guitar drum trumpet', 'violin maracas saxophone', 'musical-keyboard flute drum'] },
    food: { from: ['fruit', 'vegetables', 'baked'], other: ['road', 'clothes', 'tools', 'music'], show: ['red-apple bread carrot', 'banana croissant broccoli', 'strawberry bread onion'] },
  };
  const NARROW = {
    fruit: { from: ['fruit'], other: ['vegetables'], show: ['red-apple lemon strawberry', 'grapes lemon pineapple', 'watermelon lemon cherries'] },
    vegetables: { from: ['vegetables'], other: ['fruit'], show: ['carrot broccoli garlic', 'potato leafy-green carrot'] },
    birds: { from: ['birds'], other: ['mammals'], show: ['duck owl penguin', 'parrot rooster penguin', 'flamingo turkey eagle'] },
    sea: { from: ['sea'], other: ['mammals'], show: ['fish octopus whale', 'tropical-fish dolphin squid', 'blowfish lobster dolphin'] },
    road: { from: ['road'], other: ['boats', 'sky'], show: ['automobile bicycle bus', 'bicycle fire-engine tractor', 'taxi bicycle delivery-truck'] },
    boats: { from: ['boats'], other: ['road', 'air'], show: ['sailboat canoe ferry', 'canoe speedboat sailboat'] },
  };
  const LSTEPS = [
    null, { n: 12, want: 1, art: 'far' }, { n: 18, want: 1, art: 'near' }, { n: 24, want: 1, art: 'shapes' }, { n: 24, want: 2, art: 'far' }, { n: 30, want: 2, art: 'near' }, { n: 36, want: 2, art: 'shapes' },
    { n: 42, kind: BROAD }, { n: 48, want: 3, art: 'near' }, { n: 54, kind: NARROW }, { n: 60, want: 3, art: 'turned' },
  ];
  /** the wanted things and the others between them */
  const MIXES = {
    far(k, R) { const all = R.sample(['mammals', 'fruit', 'road', 'clothes', 'music', 'tools', 'birds', 'sea', 'baked'], k + 6).map((q) => R.pick(SETS[q])); return [all.slice(0, k), all.slice(k)]; },
    near(k, R) { const all = R.sample(SETS[R.pick(['mammals', 'fruit', 'road', 'clothes', 'music', 'birds', 'tools'])], 10); return [all.slice(0, k), all.slice(k)]; },
    /** the others have the shape or the colour of a wanted thing, never both: one must look at two things at once */
    shapes(k, R) {
      const a = R.sample(PLAIN, k + 2), c = R.sample(COLORS, Math.min(5, k + 2)), want = range(k, (i) => ({ shape: a[i], color: c[i] }));
      return [want, cross(a, c, [0]).filter((q) => want.some((o) => (o.shape === q.shape) !== (o.color === q.color)) && !want.some((o) => o.shape === q.shape && o.color === q.color))];
    },
    /** the others differ in one property only: another direction, another colour, or another shape */
    turned(k, R) {
      const all = cross(R.sample(TURNING, 2), R.sample(COLORS, 2), [0, 90, 180, 270]), want = R.sample(all, k), off = (a, b) => (a.shape !== b.shape) + (a.color !== b.color) + ((a.turn || 0) !== (b.turn || 0));
      return [want, all.filter((q) => !want.includes(q) && want.some((o) => off(o, q) === 1))];
    },
  };
  /** the list is made of blocks of six (two wanted things and four others), so a small sheet can take only the first ones and has a good puzzle too */
  const gather = (L, R) => PW.until(() => {
    let want, other, show, kind = null;
    if (L.kind) { kind = R.pick(Object.keys(L.kind)); const F = L.kind[kind]; show = R.shuffle(words(R.pick(F.show))); want = R.shuffle(pool(...F.from).filter((a) => !show.includes(a))); other = R.sample(pool(...F.other), 24); } else { [want, other] = MIXES[L.art](L.want, R); show = want; other = R.shuffle(other); }
    const arts = [...want, ...other], list = []; let a = 0, b = 0;
    while (list.length < L.n) list.push(...R.shuffle([0, 1, 2, 3, 4, 5].map((i) => (i < 2 ? a++ % want.length : want.length + (b++ % other.length)))));
    const used = [...new Set(list)].sort((x, y) => x - y), p = { kind, show, arts: used.map((i) => arts[i]), good: used.flatMap((i, j) => (i < want.length ? [j] : [])), list: list.map((i) => used.indexOf(i)), loose: L.n > 18, mix: R.int(1, 1e6) };
    return PW.kinds.collect.check(p) ? null : p;
  });
  /** so many things may lie on the sheet */
  const counts = (p) => range(Math.floor(p.list.length / 6) - 1, (i) => (i + 2) * 6);
  PW.kind({
    id: 'collect', area: 'look', chapter: (level) => (LSTEPS[level].kind ? 7 : 1), long: true, from: 4, name: 'Find them all', line: 'collect', test: 'Cancellation', trains: 'searching and staying with it',
    icon: () => [[24, 26, 'star', 'yellow', 1], [74, 24, 'heart', 'red'], [26, 74, 'moon', 'blue'], [72, 72, 'star', 'yellow', 1]].map(([x, y, shape, color, on]) => [PW.shape(shape, color, x, y, 30), on ? s('circle', { cx: x, cy: y, r: 22, class: 'ring' }) : null]),
    say: (p) => [p.kind ? 'collect-kind' : 'collect'],
    make: (level, R) => gather(LSTEPS[level], R),
    demo: (R, chapter) => gather(chapter === 7 ? { n: 12, kind: BROAD } : LSTEPS[1], R),
    check(p) {
      const arts = p.arts.map(look), show = p.show.map(look), right = (i) => p.good.includes(i);
      if (alike(arts) || alike(show)) return 'two different things look the same';
      if (p.kind) {
        if (show.some((a) => arts.includes(a))) return 'an example lies on the sheet too';
        if (!IDEAS[p.kind] || show.some((a) => !IDEAS[p.kind].has(a)) || arts.some((a, i) => IDEAS[p.kind].has(a) !== right(i))) return 'the marks are wrong';
        for (const k in IDEAS) if (show.every((a) => IDEAS[k].has(a))) { const m = arts.map((a) => IDEAS[k].has(a)); if (!m.every(Boolean) && m.some((x, i) => x !== right(i))) return `"${k}" would be an answer too`; }
      } else if (arts.some((a, i) => show.includes(a) !== right(i)) || show.some((a) => !arts.includes(a))) return 'the marks are wrong';
      // whatever part of the list lies on the sheet, there is something to find and something to leave
      for (const n of counts(p)) { const l = p.list.slice(0, n), want = l.filter(right).length; if (want < 3 || want > n / 2 || (!p.kind && p.good.some((i) => l.filter((x) => x === i).length < 1 + (n > 12)))) return `the first ${n} things are no good puzzle`; }
      return '';
    },
    view(p, ui) {
      const K = ui.anew(); K.found = K.found || []; K.gone = K.gone || [];
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), beside = W > H * 1.7, least = Math.min(W, H) < 520 ? 55 : 63, gap = clamp(Math.min(W, H) * 0.02, 8, 14), bar = beside ? clamp(W * 0.13, 88, 120) : clamp(H * 0.15, 80, 104), box = beside ? [bar + gap, 0, W - bar - gap, H] : [0, bar + gap, W, H - bar - gap];
      // what is wanted: every thing on its own card, or three examples together with a "..." (more of this kind)
      const n3 = p.show.length, along = beside ? H : W, one = Math.min(bar - 16, (along - 24) / (n3 + (p.kind ? 0.7 : 0)) - 12), put = (a, e) => { const q = beside ? [bar / 2, H / 2 + a] : [W / 2 + a, bar / 2]; e.setAttribute('transform', PW.move(...q)); svg.append(e); };
      svg.append(PW.rect(0, 0, beside ? bar : W, beside ? H : bar, 18, 'line', { opacity: 0.6 }));
      if (p.kind) {
        const long = one * (n3 + 0.62) + 14, [cw, ch] = beside ? [one + 4, long] : [long, one + 4]; put(0, g(0, 0, 1, 0, PW.slip(cw, ch, 'white', 18), PW.rect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, 15, 'none', { class: 'ring' })));
        p.show.forEach((a, i) => put(-long / 2 + 9 + one * (i + 0.5), g(0, 0, 1, 0, draw(a, 0, 0, one * 0.72)))); range(3, (i) => put(-long / 2 + 9 + one * n3 + one * (0.08 + i * 0.17), g(0, 0, 1, 0, s('circle', { r: Math.max(3.6, one * 0.05), fill: PW.TINT.grey }))));
      } else p.show.forEach((a, i) => put((i - (n3 - 1) / 2) * (one + 14), g(0, 0, 1, 0, PW.slip(one, one), s('circle', { r: one * 0.45, class: 'ring' }), draw(a, 0, 0, one * 0.6))));
      // as many things as there is room for
      svg.append(PW.field(...box)); const fit = (k) => PW.spread(k, box[0] + 6, box[1] + 6, box[2] - 12, box[3] - 12, { gap: 0, max: 132, loose: 1.5 }), all = counts(p), n = all.slice().reverse().find((k) => fit(k).w >= least) || all[0], q = fit(n), R = PW.random(p.mix), at = R.shuffle(range(n)), size = q.w * 0.72, play = (d) => (p.loose ? (R.f() - 0.5) * (d - q.w * 0.88) : 0);
      const things = p.list.slice(0, n).map((k, i) => {
        const [x, y] = q.at[at[i]], dx = play(q.dx), dy = play(q.dy), art = p.arts[k], el = g(x, y, 1, 0, s('rect', { x: -q.w / 2, y: -q.h / 2, width: q.w, height: q.h, fill: 'transparent' }), g(dx, dy, 1, p.loose && typeof art === 'string' ? R.int(-12, 12) : 0, draw(art, 0, 0, size)));
        return { el, x: x + dx, y: y + dy, good: p.good.includes(k), i: at[i], k: i };
      }).sort((a, b) => a.i - b.i);
      things.forEach((o, i) => { svg.append(o.el); ui.tap(o.el, () => press(o), { label: `${i + 1}` }); });
      const glow = PW.glow(svg), left = () => things.filter((o) => o.good && !o.found); let asked = 0;
      const mark = (o) => { o.found = true; ui.off(o.el); svg.append(s('circle', { cx: o.x, cy: o.y, r: q.w * 0.435, class: 'ring', 'pointer-events': 'none' })); }, away = (o) => { o.gone = true; o.el.classList.add('dim'); ui.off(o.el); };
      for (const o of things) if (K.found.includes(o.k)) mark(o); else if (K.gone.includes(o.k)) away(o);
      function press(o) {
        if (o.found || o.gone) return; if (!o.good) { ui.wrong(o.el); return; }
        K.found.push(o.k); mark(o); ui.right(o.el);
        if (!left().length) { glow(); PW.fade(ui, things.filter((c) => !c.found && !c.gone).map((c) => c.el), 0.22, 600); ui.done(1300); }
      }
      return {
        next: () => { const o = left()[0]; return o ? { tap: o.el } : null; },
        clue(c) {
          // the quarter of the sheet where most of them are left
          const mx = box[0] + box[2] / 2, my = box[1] + box[3] / 2, part = (o) => (q.at[o.i][0] > mx + 1 ? 1 : 0) + (q.at[o.i][1] > my + 1 ? 2 : 0), l = left().map(part), best = [0, 1, 2, 3].reduce((a, b) => (l.filter((x) => x === b).length > l.filter((x) => x === a).length ? b : a)), mine = ++asked, here = things.filter((o) => part(o) === best);
          const [x0, x1] = [Math.min, Math.max].map((f) => f(...here.map((o) => q.at[o.i][0]))), [y0, y1] = [Math.min, Math.max].map((f) => f(...here.map((o) => q.at[o.i][1]))); glow((x0 + x1) / 2, (y0 + y1) / 2, Math.min(x1 - x0 + q.dx, box[2]) - 6, Math.min(y1 - y0 + q.dy, box[3]) - 6, 18); ui.wait(5200).then(() => { if (mine === asked) glow(); });
          if (c > 1) things.filter((o) => !o.good && !o.gone).forEach((o, i) => { if (i % 2) { K.gone.push(o.k); away(o); } }); return true;
        },
      };
    },
  });

  PW.lines({
    code: 'Find the right sign.', bugs: 'Find the same bug.', 'bugs-more': 'Find all the bugs that look like this one.', collect: 'Find them all.', 'collect-kind': 'Find everything of this kind.',
  });
}(globalThis.PW = globalThis.PW || {}));

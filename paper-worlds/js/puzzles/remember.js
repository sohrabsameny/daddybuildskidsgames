/*
 * Remembering puzzles: look carefully, then answer from memory.
 *   numbers   which numbers were on the cards?     (like "Digit Span")
 *   remember  what was on the tray?                (like "Picture Memory")
 *   zoo       where does each animal live?         (like "Zoo Locations")
 *   frog      which way did the frog go?           (like "Spatial Span")
 *
 * They all have the same course. First something is shown and the sheet does not listen; then the scene
 * changes (keys, cards or animals come), and that is the sign for the child to begin. After a mistake it is
 * shown again, because that is how one learns to remember. There is never a time limit.
 *
 * Every kind has make(level, R), which invents a puzzle from random numbers, and check(p), which finds the
 * answer again in another way and complains when it is not the only one.
 */
(function (PW) {
  'use strict';
  const { s, g, range, lerp, clamp } = PW;

  /* ------------------------------------------- helpers for drawings that fill the sheet (js/puzzles/look.js uses them too) */
  // one unit of these drawings is one pixel (ui.room), so that everything can be made big enough for a finger
  /**
   * lays n things of the same size into the box x, y, w, h, as big as possible; the last row is centred.
   * o.ratio = width : height of a thing, o.row = room that is kept free under every row, o.loose = so much further apart they may lie when there is room (1.3 = 30 %).
   * Returns { w, h, cols, rows, dx, dy, at: [[x, y], ...] }: the size of a thing, the distances, and the middles of the things.
   */
  PW.spread = (n, x, y, w, h, o = {}) => {
    const gap = o.gap ?? 10, ratio = o.ratio || 1, under = o.row || 0; let best = null;
    for (let cols = o.cols || 1; cols <= (o.cols || n); cols++) {
      const rows = Math.ceil(n / cols), cw = Math.min((w - (cols - 1) * gap) / cols, ((h - (rows - 1) * gap) / rows - under) * ratio, o.max || 1e4), v = cw * (1 - 0.03 * (cols * rows - n)) - 0.02 * Math.abs(Math.log(((cols * cw) / ((rows * cw) / ratio) / w) * h));
      if (!best || v > best.v + 0.01) best = { v, cols, rows, cw };
    }
    const { cols, rows, cw } = best, ch = cw / ratio, loose = o.loose || 1, dx = Math.min(Math.max(cw + gap, (w + gap) / cols), (cw + gap) * loose), dy = Math.min(Math.max(ch + under + gap, (h + gap) / rows), (ch + under + gap) * loose), at = range(n, (i) => {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
      return [x + w / 2 + ((i % cols) - (inRow - 1) / 2) * dx, y + h / 2 + (r - (rows - 1) / 2) * dy];
    });
    return { w: cw, h: ch, cols, rows, dx, dy, at };
  };
  /** a white card with its middle at 0,0 */
  PW.slip = (w, h, color = 'white', r = Math.min(14, w * 0.16)) => [PW.rect(-w / 2, -h / 2 + 3, w, h, r, 'line', { opacity: 0.7 }), PW.rect(-w / 2, -h / 2, w, h, r, color, { stroke: 'shade', width: 1.5 })];
  /** the soft ring around the place that is asked now: glow(x, y, w, h) moves it, glow() takes it away */
  PW.glow = (svg) => {
    const wide = s('rect', { fill: 'none', stroke: PW.COLORS.yellow, 'stroke-width': 15, opacity: 0.38 }), thin = s('rect', { class: 'ring' }), e = s('g', { 'pointer-events': 'none', display: 'none' }, wide, thin); svg.append(e);
    return (x, y, w, h, r = 14) => { if (x === undefined) { e.setAttribute('display', 'none'); return; } svg.append(e); e.removeAttribute('display'); for (const q of [wide, thin]) for (const [k, v] of Object.entries({ x: x - w / 2, y: y - h / 2, width: w, height: h, rx: r })) q.setAttribute(k, v); };
  };
  /** makes things appear or disappear softly */
  PW.fade = (ui, els, to, ms = 300) => { els = [els].flat(); const from = els.map((e) => +(e.getAttribute('opacity') ?? 1)); return ui.tween(ms, (t) => els.forEach((e, i) => e.setAttribute('opacity', +lerp(from[i], to, t).toFixed(3)))); };
  /** says something and waits for it. Without sound there is time enough too, and a voice that hangs does not stop the puzzle */
  const spoken = (ui, id, ms) => Promise.all([ui.wait(ms), id ? Promise.race([ui.say(id), ui.wait(ms + 1300)]) : null]);

  /*
   * The course of a memory puzzle with n answers. The places of the answers are numbered 0..n-1; normally they are
   * asked in this order, with o.free in any order.
   *   o.look(slow, got)  shows everything again and then invites the child (a promise); got = the places that are solved
   *   o.ask(k)           marks the place that is asked now (null: none)
   *   o.fill(k)          shows the right answer in its place (may be a promise)
   *   o.back(got)        after a mistake: only the places in got stay solved
   *   o.end()            something calm at the end (a promise)
   */
  function course(ui, o) {
    const got = []; let keep = 0, busy = true;
    const next = () => (o.free ? range(o.n).find((k) => !got.includes(k)) : got.length), ask = () => o.ask?.(o.free ? null : got.length);
    async function run(slow) {
      busy = true; ui.lock(true); o.ask?.(null); await o.look(slow, got);
      while (got.length < keep) { const k = next(); got.push(k); ui.snd('put'); await o.fill(k); }
      ask(); busy = false; ui.lock(false);
    }
    run(false);
    return {
      next, get busy() { return busy; }, get over() { return got.length >= o.n; }, has: (k) => got.includes(k),
      async right(k) {
        got.push(k); if (!o.mute) ui.right(); const ready = o.fill(k); if (got.length < o.n) { ask(); return; }
        busy = true; o.ask?.(null); await ready; await o.end?.(); ui.done();
      },
      async wrong(el, why) {
        busy = true; ui.lock(true); ui.wrong(el); o.ask?.(null); await (why ? why() : ui.wait(600));
        if (!o.free) got.length = Math.min(got.length, keep); await o.back?.(got); ui.lock(false); run(false);
      },
      /** the first hint shows everything once more and more slowly, the second one also solves the first half */
      clue(n) { if (n > 1) keep = Math.min(o.n - 1, Math.max(Math.ceil(o.n / 2), got.length + Math.floor((o.n - got.length) / 2))); run(true); return true; },
    };
  }
  /* ================================================================== the numbers */
  const LETTERS = [...'ABCDEFGHK'];
  /** which rule, how many cards, how many different digits; the first two levels leave the cards open until all are shown */
  const NSTEPS = [
    null, { rule: 'same', n: 2, digits: 6 }, { rule: 'same', n: 3, digits: 9 }, { rule: 'same', n: 4, digits: 9 }, { rule: 'same', n: 5, digits: 10 },
    { rule: 'back', n: 3, digits: 9 }, { rule: 'back', n: 4, digits: 9 }, { rule: 'back', n: 5, digits: 10 },
    { rule: 'size', n: 5, digits: 9 }, { rule: 'size', n: 6, digits: 10 }, { rule: 'size', n: 4, digits: 9, letters: 3 },
  ];
  const word = (c) => (c < 'A' ? 'n-' : 'l-') + c.toLowerCase();
  const ruleLine = (p) => ({ same: 'numbers', back: 'numbers-back', size: p.keys.includes('A') ? 'numbers-abc' : 'numbers-size' }[p.rule]);

  const numbers = (L, R, open) => PW.until(() => {
    const digits = [...'1234567890'].slice(0, L.digits), row = R.shuffle([...R.sample(digits, L.n), ...R.sample(LETTERS, L.letters || 0)]);
    // neighbours like 3 4 or 8 7 are too easy to remember
    if (row.some((c, i) => i && Math.abs(c.charCodeAt(0) - row[i - 1].charCodeAt(0)) < (L.n > 2 ? 2 : 1)) || (L.n === 2 && +row[1] === +row[0] + 1)) return null;
    const want = L.rule === 'same' ? row.slice() : L.rule === 'back' ? row.slice().reverse() : row.slice().sort();
    if (L.rule === 'size' && want.filter((c, i) => c === row[i]).length > 1) return null;
    const p = { rule: L.rule, row, keys: [...digits, ...(L.letters ? LETTERS : [])], want, open: !!open };
    return PW.kinds.numbers.check(p) ? null : p;
  });
  PW.kind({
    id: 'numbers', area: 'remember', chapter: PW.since(5, 8, 10), from: 5, name: 'Remember the numbers', line: 'numbers', test: 'Digit Span', trains: 'keeping things in mind and putting them in order', quiet: true,
    icon: () => [g(27, 50, 1, 0, PW.slip(40, 58), PW.text(3, 0, 0, 40)), g(73, 50, 1, 0, PW.slip(40, 58, 'blue'), PW.rect(-14, -23, 28, 46, 5, 'none', { stroke: 'sky', width: 2.5 })), PW.rect(47, 15, 52, 70, 11, 'none', { stroke: '#f0a51e', width: 5 })],
    say: (p) => [ruleLine(p)],
    make: (level, R) => numbers(NSTEPS[level], R, level < 3),
    demo: (R, chapter) => { const { rule, letters } = NSTEPS[chapter]; return numbers({ rule, n: rule === 'size' ? 3 - (letters ? 1 : 0) : 2, digits: 9, letters: letters && 1 }, R, true); },
    /** finds the answer again with cards that are taken away: always the first, the last or the smallest one that is left */
    check(p) {
      const left = p.row.slice(), out = [];
      if (new Set(left).size !== left.length) return 'a card is there twice';
      if (left.some((c) => !p.keys.includes(c)) || new Set(p.keys).size !== p.keys.length) return 'the keys are wrong';
      while (left.length) { let i = 0; if (p.rule === 'back') i = left.length - 1; if (p.rule === 'size') left.forEach((c, j) => { const a = c < 'A', b = left[i] < 'A'; if (a === b ? c.localeCompare(left[i]) < 0 : a) i = j; }); out.push(...left.splice(i, 1)); }
      if (out.join() !== p.want.join()) return 'the answer is wrong';
      return p.rule !== 'same' && (out.join() === p.row.join() || (p.rule === 'size' && out.join() === p.row.slice().reverse().join())) ? 'the rule makes no difference' : '';
    },
    view(p, ui) {
      ui.anew();
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), n = p.row.length, up = H > W, gap = clamp(Math.min(W, H) * 0.024, 8, 16), stairs = p.rule === 'size';
      // the keys are below: one block of digits and perhaps one of letters
      const blocks = [p.keys.filter((k) => k < 'A'), p.keys.filter((k) => k >= 'A')].filter((b) => b.length), padH = H * (up ? 0.5 : 0.46), bh = (padH - (blocks.length - 1) * gap * 1.5) / blocks.length, pad = g(), keys = {};
      blocks.forEach((b, j) => {
        const q = PW.spread(b.length, 0, H - padH + j * (bh + gap * 1.5), W, bh, { gap, max: 116 });
        b.forEach((k, i) => { const e = g(...q.at[i], 1, 0, PW.slip(q.w, q.h), PW.text(k, 0, 0, q.h * 0.58)); keys[k] = ui.tap(e, () => press(k), { label: k }); pad.append(e); });
      });
      pad.setAttribute('opacity', 0); svg.append(pad);
      // a card can be turned: the number is on one side, blue paper on the other
      const top = H - padH - gap * 1.6, make = (c, x, y, w, h) => {
        const face = g(0, 0, 1, 0, PW.slip(w, h), PW.text(c, 0, 0, h * 0.6)), back = g(0, 0, 1, 0, PW.slip(w, h, 'blue'), PW.rect(-w / 2 + w * 0.1, -h / 2 + w * 0.1, w * 0.8, h - w * 0.2, w * 0.09, 'none', { stroke: 'sky', width: 2.5, opacity: 0.7 })), e = g(x, y, 1, 0, back, face);
        face.setAttribute('display', 'none'); return { e, face, back, x, y, w, h, open: false };
      };
      const turn = async (c, open, ms = 240) => {
        if (c.open === open) return; c.open = open;
        await ui.tween(ms, (t) => { const now = t > 0.5 === open; c.face.setAttribute('display', now ? 'inline' : 'none'); c.back.setAttribute('display', now ? 'none' : 'inline'); c.e.setAttribute('transform', `translate(${c.x} ${c.y}) scale(${Math.max(0.03, Math.abs(1 - 2 * t)).toFixed(3)} 1)`); }, PW.ease.line);
      };
      const cw = Math.min((W - 24 - (n - 1) * gap) / n, (top - 44) * 0.76, 168), ch = cw / 0.76, X = (i) => W / 2 + (i - (n - 1) / 2) * (cw + gap), Y = (top - 40) / 2 + 4, cards = p.row.map((c, i) => make(c, X(i), Y, cw, ch)), rowOf = g(0, 0, 1, 0, cards.map((c) => c.e));
      svg.append(rowOf);
      // the arrow under the cards says in which direction the answer is wanted
      const arrow = PW.line('', 'grey', 6), tip = PW.line('', 'grey', 6), run = async () => { const a = X(p.rule === 'back' ? n - 1 : 0), b = X(p.rule === 'back' ? 0 : n - 1), y = Y + ch / 2 + 27, d = Math.sign(b - a); await ui.tween(520, (t) => { const x = lerp(a, b, t); arrow.setAttribute('d', `M${a} ${y}H${x}`); tip.setAttribute('d', `M${x - d * 13} ${y - 12}L${x} ${y}L${x - d * 13} ${y + 12}`); }); };
      const way = g(0, 0, 1, 0, arrow, tip); svg.append(way);
      // or the cards go away and stairs from small to big come, one for digits and one for letters
      const steps = g(), places = [];
      if (stairs) {
        const parts = [p.want.filter((c) => c < 'A'), p.want.filter((c) => c >= 'A')].filter((b) => b.length), most = Math.max(...parts.map((b) => b.length));
        // beside each other, or one above the other on a sheet that stands upright
        const two = parts.length > 1, over = two && up, room = over ? top / 2 : top, wide = Math.min((W - (two && !over ? gap * 2 : 0)) / (over ? most : n), 128, (room - 44) / (1.52 + 0.17 * (most - 1))), rise = wide * 0.17, foot = wide * 0.25, w = wide - 8, h = w / 0.76;
        let x = W / 2 - (n * wide + gap * 2 * (parts.length - 1)) / 2, base = (room - 34 + h + foot + (most - 1) * rise) / 2;
        for (const b of parts) {
          if (over) x = W / 2 - (b.length * wide) / 2;
          b.forEach((c, i) => {
            const y = base - foot - i * rise, m = x + (i + 0.5) * wide, q = make(c, m, y - h / 2 - 5, w, h); q.e.setAttribute('opacity', 0); places.push(q);
            steps.append(PW.rect(m - wide / 2, y, wide + 0.6, base - y, 0, 'sky'), PW.rect(m - wide / 2, y, wide + 0.6, 4, 0, 'green'), PW.hole(m - w / 2, y - h - 5, w, h), q.e);
          });
          const [from, to] = b[0] < 'A' ? [p.keys.includes('0') ? 0 : 1, 9] : ['A', 'Z'], l = x + 14, r = x + b.length * wide - 14, y = base + 18;
          steps.append(PW.text(from, l, y, 24, 'grey'), PW.line(`M${l + 18} ${y}H${r - 19}M${r - 28} ${y - 8}L${r - 19} ${y}L${r - 28} ${y + 8}`, 'grey', 4), PW.text(to, r, y, 24, 'grey'));
          x += b.length * wide + gap * 2; if (over) base += room;
        }
        steps.setAttribute('opacity', 0); svg.append(steps);
      }
      const glow = PW.glow(svg), place = (k) => (stairs ? places[k] : cards[p.rule === 'back' ? n - 1 - k : k]); let first = true;
      const C = course(ui, {
        n,
        async look(slow, got) {
          const ms = slow ? 1500 : 1000, solved = got.map(place);
          if (first) await (ui.demo ? ui.wait(1900) : spoken(ui, ruleLine(p), 900));
          else { await Promise.all([PW.fade(ui, [pad, way], 0), ...(stairs ? [PW.fade(ui, steps, 0)] : [])]); if (stairs) { cards.forEach((c) => c.e.setAttribute('transform', PW.move(c.x, c.y))); await PW.fade(ui, rowOf, 1); } await ui.wait(250); }
          first = false;
          for (let i = 0; i < n; i++) { ui.snd('take'); turn(cards[i], true); await spoken(ui, word(p.row[i]), ms); if (!p.open && (stairs || !solved.includes(cards[i]))) turn(cards[i], false); }
          if (p.open) await ui.wait(slow ? 1400 : 700);
          await Promise.all(cards.map((c) => (stairs || !solved.includes(c) ? turn(c, false) : null))); await ui.wait(300);
          if (stairs) { ui.snd('page'); await ui.tween(420, (t) => cards.forEach((c, i) => c.e.setAttribute('transform', PW.move(lerp(c.x, W / 2, t), c.y, 1, (i % 3 - 1) * 5 * t)))); await PW.fade(ui, rowOf, 0, 200); await PW.fade(ui, steps, 1); } else { arrow.setAttribute('d', ''); tip.setAttribute('d', ''); way.setAttribute('opacity', 1); await run(); }
          ui.snd('put'); await PW.fade(ui, pad, 1, 260);
        },
        ask(k) { if (k === null) glow(); else { const c = place(k); glow(c.x, c.y, c.w + 13, c.h + 13, 18); } },
        fill: (k) => { const c = place(k); c.e.setAttribute('opacity', 1); return turn(c, true, 200); },
        async back(got) { const keep = got.map(place); (stairs ? places : cards).forEach((c) => { if (!keep.includes(c)) { turn(c, false); if (stairs) c.e.setAttribute('opacity', 0); } }); await ui.wait(200); },
      });
      function press(k) {
        if (C.busy || !keys[k]) return; const want = C.next(); if (p.want[want] === k) { C.right(want); return; }
        // a number that was there shows for a moment where it belongs
        const j = p.want.indexOf(k); C.wrong(keys[k], async () => { if (j > want) { const c = place(j); c.e.setAttribute('opacity', 1); await ui.wait(200); await turn(c, true); await ui.wait(700); } else await ui.wait(700); });
      }
      ui.keys(press);
      return { next: () => (C.over ? null : C.busy ? { wait: true } : { tap: keys[p.want[C.next()]] }), clue: (k) => C.clue(k) };
    },
  });

  /* ================================================================== the tray */
  /** pictures of one field look alike; nothing is in two fields, and there are no twins that only differ in colour */
  const FIELDS = [
    'cow pig horse goat donkey ram rabbit mouse rooster duck', 'lion tiger elephant giraffe zebra monkey bear panda kangaroo fox', 'dog cat poodle wolf raccoon koala hedgehog skunk chipmunk beaver',
    'fish octopus crab whale dolphin blowfish squid seal jellyfish turtle', 'lady-beetle ant honeybee butterfly beetle cricket snail spider worm fly', 'owl parrot penguin flamingo swan peacock eagle turkey dodo baby-chick',
    'red-apple pear banana strawberry grapes cherries watermelon pineapple lemon tangerine', 'carrot tomato cucumber broccoli eggplant potato onion garlic ear-of-corn pea-pod', 'doughnut cookie cupcake birthday-cake lollipop candy chocolate-bar soft-ice-cream croissant pancakes',
    't-shirt jeans dress scarf gloves socks coat shorts billed-cap top-hat', 'automobile bus tractor fire-engine ambulance delivery-truck racing-car bicycle motorcycle taxi', 'airplane helicopter rocket sailboat canoe locomotive tram parachute flying-saucer speedboat',
    'guitar violin trumpet saxophone drum accordion banjo maracas flute musical-keyboard', 'hammer wrench screwdriver carpentry-saw ladder magnet broom bucket scissors toolbox', 'teddy-bear balloon kite yo-yo puzzle-piece game-die skateboard sled roller-skate nesting-dolls',
    'badminton basketball volleyball tennis bowling american-football baseball ping-pong pool-8-ball rugby-football', 'tulip rose sunflower hibiscus cactus palm-tree deciduous-tree evergreen-tree potted-plant mushroom', 'chair bed television telephone light-bulb alarm-clock teapot bathtub key umbrella',
  ].map((l) => l.split(' '));
  /** n pictures are shown, there are so many cards from so many fields; from level 7 the order counts */
  const RSTEPS = [
    null, { n: 1, cards: 4, fields: 4 }, { n: 2, cards: 5, fields: 5 }, { n: 3, cards: 6, fields: 6 }, { n: 3, cards: 8, fields: 4 }, { n: 4, cards: 9, fields: 3 }, { n: 5, cards: 12, fields: 2 },
    { n: 3, cards: 8, fields: 8, row: 1 }, { n: 4, cards: 9, fields: 3, row: 1 }, { n: 5, cards: 10, fields: 1, row: 1 }, { n: 6, cards: 12, fields: 2, row: 1 },
  ];
  const tray = (L, R) => PW.until(() => {
    const fields = R.sample(FIELDS, L.fields), cards = R.shuffle(fields.flatMap((f) => R.sample(f, Math.ceil(L.cards / L.fields)))).slice(0, L.cards), show = R.sample(cards, L.n), p = { show, cards, row: !!L.row };
    // in a row the cards must not lie in the same order as the pictures
    if (L.row && show.every((x, i) => !i || cards.indexOf(x) > cards.indexOf(show[i - 1]))) return null;
    return PW.kinds.remember.check(p) ? null : p;
  });
  PW.kind({
    id: 'remember', area: 'remember', chapter: PW.since(7), from: 4, name: 'What was on the tray?', line: 'remember', test: 'Picture Memory', trains: 'looking closely and keeping pictures in mind',
    icon: () => [PW.rect(6, 22, 88, 60, 12, 'wood'), PW.rect(13, 29, 74, 46, 7, 'paper'), PW.pic('duck', 32, 52, 34), PW.rect(50, 18, 46, 68, 6, 'blue'), PW.rect(59, 35, 28, 34, 6, 'none', { stroke: 'sky', width: 3.5, dash: '7 6' })],
    say: (p) => [p.row ? 'remember-row' : 'remember'],
    make: (level, R) => tray(RSTEPS[level], R),
    demo: (R, chapter) => tray(chapter > 6 ? { n: 2, cards: 4, fields: 4, row: 1 } : { n: 1, cards: 3, fields: 3 }, R),
    check(p) {
      const seen = new Set(p.cards), fields = (x) => FIELDS.filter((f) => f.includes(x)).length;
      if (seen.size !== p.cards.length || new Set(p.show).size !== p.show.length) return 'a picture is there twice';
      if (p.cards.some((x) => fields(x) !== 1)) return 'a picture does not have exactly one field';
      return !p.show.every((x) => seen.has(x)) ? 'a card is missing' : p.show.length >= p.cards.length ? 'there is nothing to choose' : '';
    },
    view(p, ui) {
      ui.anew();
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), n = p.show.length, up = H > W, gap = clamp(Math.min(W, H) * 0.026, 8, 18), rim = clamp(Math.min(W, H) * 0.022, 8, 14), flap = 20;
      // above: a tray with a lid that opens to the back; below: the cards. In a row the order counts (squares and an arrow), otherwise the things lie loosely
      const th = H * (up ? 0.32 : 0.42) - flap, line = p.row ? 24 : 0, cols = !p.row ? 0 : up && n > 4 ? Math.ceil(n / 2) : n, inside = PW.spread(n, 0, flap + rim, W - 2 * rim - 12, th - 2 * rim, { gap: 6, max: n < 3 ? 186 : 146, cols, row: line });
      const loose = p.row || inside.rows > 1 || n < 2 ? 0 : Math.max(0, (th - 2 * rim - inside.w) / 2), z = inside.w * (loose > 6 ? 0.86 : 1), size = z * (p.row ? 0.84 : 0.74), at = inside.at.map(([x, y], i) => [x + rim + 6, y - line / 2 + (n > 1 ? (i % 2 ? 1 : -1) * (loose + (inside.w - z) / 2 - 3) * (loose > 6) : 0)]);
      const tw = Math.min(W, Math.max(th * 1.25, inside.cols * (inside.w + 6) + 2 * rim + 30)), hole = (x, y) => (p.row ? PW.rect(x - z * 0.47, y - z * 0.47, z * 0.94, z * 0.94, 10, 'none') : s('circle', { cx: x, cy: y, r: z * 0.47, fill: 'none' }));
      const box = g(0, 0, 1, 0, PW.rect(W / 2 - tw / 2, flap + 4, tw, th, 18, 'ink', { opacity: 0.16 }), PW.rect(W / 2 - tw / 2, flap, tw, th, 18, 'wood'), PW.rect(W / 2 - tw / 2 + rim, flap + rim, tw - 2 * rim, th - 2 * rim, 11, 'paper')), things = p.show.map((x, i) => g(...at[i], 0.01, 0, PW.pic(x, 0, 0, size)));
      const holes = g(0, 0, 1, 0, at.map(([x, y]) => hole(x, y - flap)), p.row ? range(inside.rows, (r) => { const l = at.slice(r * inside.cols, (r + 1) * inside.cols), y = l[0][1] - flap + z / 2 + 10; return PW.line(`M${l[0][0] - z / 3} ${y}H${l[l.length - 1][0] + z / 3}m-10 -8l10 8l-10 8`, 'sky', 4.5); }) : null), found = at.map(([x, y]) => g(x, y - flap)), lid = g(0, 0, 1, 0, PW.rect(W / 2 - tw / 2 + 3, 0, tw - 6, th - 3, 15, 'blue'), holes, found);
      for (const e of holes.querySelectorAll('rect, circle')) for (const [k, v] of Object.entries({ stroke: PW.TINT.sky, 'stroke-width': 3.5, 'stroke-dasharray': '9 8' })) e.setAttribute(k, v);
      // a picture on the lid lies on white paper, so that dark ones are clear too
      const sheet = (x) => [p.row ? PW.rect(-z * 0.47 - 2, -z * 0.47 - 2, z * 0.94 + 4, z * 0.94 + 4, 11, 'white') : s('circle', { r: z * 0.47 + 2, fill: '#fff' }), PW.pic(x, 0, 0, size)];
      svg.append(box, ...things, lid);
      const OPEN = -0.1, fold = (k) => { lid.setAttribute('transform', `translate(0 ${flap}) scale(1 ${k.toFixed(3)})`); for (const e of [holes, ...found]) e.setAttribute('display', k < 0.06 ? 'none' : 'inline'); }, hinge = (from, to, ms = 520) => ui.tween(ms, (t) => fold(lerp(from, to, t))); fold(OPEN);
      const q = PW.spread(p.cards.length, 0, flap + th + gap * 1.6, W, H - th - flap - gap * 1.6 - 4, { gap, max: 158 }), cards = p.cards.map((x, i) => { const pic = g(0, 0, 1, 0, PW.pic(x, 0, 0, q.w * 0.76)), e = g(...q.at[i], 1, 0, PW.slip(q.w, q.h), pic); ui.tap(e, () => press(i), { label: x.replace(/-/g, ' ') }); return { e, pic, x: q.at[i][0], y: q.at[i][1] }; }), below = g(0, 0, 1, 0, cards.map((c) => c.e));
      below.setAttribute('opacity', 0); svg.append(below);
      const glow = PW.glow(svg), cardOf = (k) => p.cards.indexOf(p.show[k]); let first = true;
      const C = course(ui, {
        n, free: !p.row,
        async look(slow, got) {
          if (first) {
            await ui.wait(ui.demo ? 700 : 500);
            for (const [i, e] of things.entries()) { ui.snd('put'); await ui.tween(260, (t) => e.setAttribute('transform', PW.move(...at[i], Math.max(0.01, t))), PW.ease.out); await ui.wait(p.row ? 760 : 560); }
            await ui.wait(500 + n * (p.row ? 150 : 350));
          } else {
            await PW.fade(ui, below, 0); ui.snd('page'); await hinge(1, OPEN); await ui.wait(300);
            // in a row the ring goes once from the first to the last
            if (p.row) for (const [x, y] of at) { glow(x, y, z, z); await ui.wait(slow ? 1150 : 800); }
            else await ui.wait((slow ? 1300 : 800) * n + 500); glow();
          }
          first = false; ui.snd('page'); await hinge(OPEN, 1); ui.snd('put'); await PW.fade(ui, below, 1);
        },
        ask(k) { if (k === null) glow(); else glow(at[k][0], at[k][1], z * 0.94 + 4, z * 0.94 + 4, 12); },
        /** the picture goes from its card to its place on the lid */
        async fill(k) {
          const c = cards[cardOf(k)], e = g(c.x, c.y, 1, 0, PW.pic(p.show[k], 0, 0, q.w * 0.76)), small = size / (q.w * 0.76); c.pic.setAttribute('display', 'none'); c.e.classList.add('dim'); svg.append(e);
          await ui.tween(340, (t) => e.setAttribute('transform', PW.move(lerp(c.x, at[k][0], t), lerp(c.y, at[k][1], t), lerp(1, small, t)))); e.remove(); if (C.has(k)) found[k].replaceChildren(...sheet(p.show[k]));
        },
        back(got) { p.show.forEach((x, k) => { if (got.includes(k)) return; found[k].replaceChildren(); const c = cards[cardOf(k)]; c.pic.removeAttribute('display'); c.e.classList.remove('dim'); }); },
        async end() { await ui.wait(250); ui.snd('page'); await hinge(1, OPEN); },
      });
      function press(i) {
        if (C.busy) return; const k = p.show.indexOf(p.cards[i]); if (k >= 0 && C.has(k)) return;
        if (k >= 0 && (!p.row || k === C.next())) C.right(k); else C.wrong(cards[i].e);
      }
      return {
        next: () => (C.over ? null : C.busy ? { wait: true } : { tap: cards[cardOf(C.next())].e }),
        clue(k) { if (k > 1) { const no = cards.filter((c, i) => !p.show.includes(p.cards[i])); for (const c of no.slice(0, Math.ceil(no.length / 2))) { c.e.classList.add('dim'); ui.off(c.e); } } return C.clue(k); },
      };
    },
  });

  /* ================================================================== the zoo */
  /** eight papers for the fields: colour, and a small sign that is repeated on it */
  const GROUNDS = {
    grass: ['green', () => PW.line('M-8 6L-4 -5M0 7V-9M8 6L4 -5', 'white', 3, { opacity: 0.55 })], water: ['blue', () => PW.line('M-13 0q6.5 -9 13 0t13 0', 'sky', 3.5, { opacity: 0.75 })],
    sand: ['yellow', () => s('circle', { r: 4.4, fill: PW.TINT.wood, opacity: 0.8 })], snow: ['white', () => PW.line('M0 -8V8M-7 -4L7 4M-7 4L7 -4', 'sky', 3)],
    stones: ['grey', () => s('ellipse', { rx: 10, ry: 7, fill: PW.TINT.shade, opacity: 0.8 })], earth: ['red', () => PW.line('M-9 4L0 -5L9 4', 'white', 3.4, { opacity: 0.5 })],
    flowers: ['plum', () => g(0, 0, 1, 0, [[0, -5], [5, 0], [0, 5], [-5, 0]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 3.6, fill: '#fff', opacity: 0.85 })), s('circle', { r: 2.8, fill: PW.COLORS.yellow }))], planks: ['wood', () => PW.line('M-15 -6H15M-7 6H9', 'white', 3.4, { opacity: 0.55 })],
  };
  /** no animal that belongs to one of the papers (a penguin to the snow, a camel to the sand): only looking may help */
  const ZOO = 'elephant giraffe zebra lion tiger monkey bear panda kangaroo rhinoceros fox koala owl parrot peacock horse cow rabbit pig snail'.split(' ');
  const ALIKE = ['horse donkey zebra deer goat cow llama water-buffalo', 'cat dog lion tiger leopard fox wolf bear', 'elephant rhinoceros koala mouse raccoon wolf badger donkey'].map((l) => l.split(' '));
  const ZSTEPS = [null, { n: 2, of: 2 }, { n: 3, of: 3 }, { n: 4, of: 4 }, { n: 5, of: 5 }, { n: 6, of: 6 }, { n: 5, of: 7 }, { n: 6, of: 8 }, { n: 5, of: 8, alike: 1 }, { n: 6, of: 8, alike: 1 }, { n: 7, of: 8, alike: 1 }];
  /** how the fields can stand in rows; the view takes what gives the most room */
  const MAPS = { 2: [[2], [1, 1]], 3: [[2, 1], [1, 2], [3], [1, 1, 1]], 4: [[2, 2], [4]], 5: [[3, 2], [2, 3], [2, 1, 2]], 6: [[3, 3], [2, 2, 2]], 7: [[4, 3], [3, 4], [2, 3, 2]], 8: [[4, 4], [3, 2, 3], [2, 2, 2, 2]] };
  PW.kind({
    id: 'zoo', area: 'remember', from: 4, name: 'Where does each animal live?', line: 'zoo', test: 'Zoo Locations', trains: 'remembering places',
    icon: () => [PW.rect(4, 4, 44, 44, 9, 'green'), PW.rect(52, 4, 44, 44, 9, 'yellow'), PW.rect(4, 52, 44, 44, 9, 'blue'), PW.rect(52, 52, 44, 44, 9, 'red'), s('circle', { cx: 74, cy: 26, r: 18, fill: '#fff' }), PW.pic('elephant', 74, 26, 28), s('circle', { cx: 26, cy: 74, r: 17, fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '6 5' })],
    make: (level, R) => PW.until(() => {
      const L = ZSTEPS[level], animals = R.sample(L.alike ? R.pick(ALIKE) : ZOO, L.n), homes = R.sample(range(L.of), L.n), line = R.shuffle(range(L.n)), p = { grounds: R.sample(Object.keys(GROUNDS), L.of), wide: range(L.of, () => R.int(4, 6)), animals, homes, line };
      // they must not wait in the same order in which they live
      if (L.n > 2 && line.filter((a, i) => i && homes[a] > homes[line[i - 1]]).length === L.n - 1) return null;
      return PW.kinds.zoo.check(p) ? null : p;
    }),
    check(p) {
      const all = (l, n) => new Set(l).size === n && l.length === n, n = p.animals.length, of = p.grounds.length;
      if (!all(p.animals, n) || !all(p.grounds, of)) return 'something is there twice';
      if (!all(p.homes, n) || p.homes.some((h) => !(h >= 0 && h < of))) return 'the homes are wrong';
      return all(p.line, n) && p.line.every((i) => p.animals[i]) ? '' : 'an animal is missing in the tray';
    },
    view(p, ui) {
      ui.anew();
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), n = p.animals.length, up = H > W, gap = clamp(Math.min(W, H) * 0.02, 7, 14);
      // the map, and beside or below it the place where the animals wait
      const bar = up ? H * (n > 4 ? 0.26 : 0.16) : W * (n > 4 ? 0.27 : 0.17), mw = up ? W : W - bar - gap * 1.6, mh = up ? H - bar - gap * 1.6 : H, room = (rows) => Math.min((mh - (rows.length - 1) * gap) / rows.length, ...rows.map((k) => (mw - (k - 1) * gap) / k)), rows = MAPS[p.grounds.length].reduce((a, b) => (room(b) > room(a) * 1.03 ? b : a)), rh = (mh - (rows.length - 1) * gap) / rows.length, slots = [], signs = g();
      let at = 0; rows.forEach((k, r) => {
        const l = range(k, (i) => p.wide[at + i]), unit = (mw - (k - 1) * gap) / l.reduce((a, b) => a + b, 0); let x = 0;
        l.forEach((q, i) => {
          const w = q * unit, y = r * (rh + gap), ground = p.grounds[at + i], [color, sign] = GROUNDS[ground], cx = x + w / 2, cy = y + rh / 2, rad = Math.min(w * 0.36, rh * 0.36, 82);
          const el = g(0, 0, 1, 0, PW.rect(x, y + 3, w, rh, 18, 'line', { opacity: 0.7 }), PW.rect(x, y, w, rh, 18, color, { stroke: ground === 'snow' ? 'shade' : 'white', width: 4 }));
          // the signs lie around the middle, where the animal stands
          const nx = Math.max(1, Math.round((w - 44) / 46)), ny = Math.max(1, Math.round((rh - 38) / 36));
          for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx - (b % 2 && ny > 1 ? 1 : 0); a++) { const sx = (a - nx / 2 + (b % 2 && ny > 1 ? 0.5 : 0)) * ((w - 44) / nx), sy = (b - ny / 2) * ((rh - 38) / ny); if (Math.hypot(sx, sy) > rad + 14) el.append(g(cx + sx, cy + sy, 1, 0, sign())); }
          const hole = g(cx, cy, 1, 0, s('circle', { r: rad, fill: '#fff', opacity: 0.32 }), s('circle', { r: rad, fill: 'none', stroke: ground === 'snow' ? PW.TINT.grey : '#fff', 'stroke-width': 4, 'stroke-dasharray': '11 9' })); signs.append(hole); svg.append(el);
          slots.push({ x: cx, y: cy, scale: rad / 50, r: Math.hypot(w, rh) * 0.5, el }); x += w + gap;
        }); at += k;
      });
      signs.setAttribute('opacity', 0); signs.setAttribute('pointer-events', 'none'); svg.append(signs, up ? PW.rect(0, H - bar, W, bar, 18, 'shade') : PW.rect(W - bar, 0, bar, H, 18, 'shade'));
      const q = PW.spread(n, up ? 8 : W - bar + 8, up ? H - bar + 8 : 8, up ? W - 16 : bar - 16, up ? bar - 16 : H - 16, { gap: 9, max: 150 }), list = p.animals.map((a, i) => {
        const [x, y] = q.at[p.line.indexOf(i)]; return { el: g(0, 0, 1, 0, g(0, 0, 1, 0, s('circle', { cy: 2.5, r: 50, fill: PW.TINT.ink, opacity: 0.2 }), s('circle', { r: 50, fill: '#fff' })), PW.pic(a, 0, 0, 72)), x, y, scale: q.w / 102, home: p.homes[i] };
      });
      let busy = true, first = true;
      const P = ui.pieces({
        list, slots,
        can(a, slot) { if (a.home === slot) return true; show(false); return false; },
        put(a) { P.fix(a); ui.right(a.el); if (list.every((b) => b.fixed)) ui.done(); },
      });
      const goal = (a) => slots[a.home];
      /** all animals that are not at home yet stand at home for a while, then they go and wait again. half: some of them stay there */
      async function show(slow, half) {
        const out = list.filter((a) => a.slot === null); busy = true; ui.lock(true);
        if (first) {
          for (const a of out) P.place(a, { ...goal(a), scale: 0.01 }); await ui.wait(ui.demo ? 700 : 500);
          for (const a of out) { ui.snd('put'); await ui.tween(300, (t) => P.place(a, { ...goal(a), scale: Math.max(0.01, goal(a).scale * t) }), PW.ease.out); await ui.wait(slow ? 700 : 380); }
        } else {
          await ui.wait(slow ? 100 : 750); PW.fade(ui, signs, 0); ui.snd('page');
          await ui.tween(600, (t) => out.forEach((a) => P.place(a, { x: lerp(a.x, goal(a).x, t), y: lerp(a.y, goal(a).y, t), scale: lerp(a.scale, goal(a).scale, t) })));
        }
        first = false; await ui.wait(900 + out.length * (slow ? 1300 : 650)); ui.snd('page'); PW.fade(ui, signs, 1, 500);
        await Promise.all(out.map(async (a, i) => { await ui.wait(i * 110); await P.glide(a, 650); }));
        if (half) for (const a of out.slice(0, Math.floor(out.length / 2))) await P.put(a, a.home);
        busy = false; ui.lock(false);
      }
      show(false);
      return { next() { const a = list.find((b) => b.slot === null); return !a ? null : busy ? { wait: true } : { drag: a.el, to: goal(a) }; }, clue(k) { show(true, k > 1); return true; } };
    },
  });

  /* ================================================================== the frog */
  /** so many hops, so many pads; back: the frog goes home the same way */
  const FSTEPS = [null, { n: 2, pads: 5 }, { n: 3, pads: 6 }, { n: 4, pads: 6 }, { n: 4, pads: 8 }, { n: 5, pads: 8 }, { n: 6, pads: 9 }, { n: 3, pads: 7, back: 1 }, { n: 4, pads: 8, back: 1 }, { n: 5, pads: 9, back: 1 }, { n: 6, pads: 9, back: 1 }];
  const LONG = 170, NEAR = { 4: 38, 5: 37, 6: 35, 7: 33, 8: 31, 9: 29 }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const pond = (L, R) => PW.until(() => {
    // the water is 170 long and 100 wide; the frog starts at the short side 0 and ends at the short side 170
    const pads = []; for (let i = 0; i < 90 && pads.length < L.pads; i++) { const q = [R.int(15, LONG - 15), R.int(15, 85)]; if (pads.every((o) => far(o, q) >= NEAR[L.pads])) pads.push(q); }
    if (pads.length < L.pads) return null; pads.sort((a, b) => a[0] - b[0]);
    const seq = R.sample(range(L.pads), L.n); if (L.n < 4 && !L.back) seq.sort((a, b) => a - b); else if (seq.every((q, i) => !i || q > seq[i - 1])) return null;
    const p = { pads, turns: pads.map(() => R.int(0, 11) * 30), seq, back: !!L.back }; return PW.kinds.frog.check(p) ? null : p;
  });
  /** a frog seen from above, about 100 long; it looks up. leap(true) stretches its legs */
  const paperFrog = (color, spot) => {
    const both = (f) => [f(1), f(-1)], legs = (back, front) => g(0, 0, 1, 0, both((m) => [PW.line(back(m), color, 12), PW.line(front(m), color, 8.5)])), dot = (x, y, r, c, o) => s('circle', { cx: x, cy: y, r, fill: PW.color(c), opacity: o });
    const sit = legs((m) => `M${15 * m} 22C${46 * m} -2 ${50 * m} 24 ${27 * m} 38L${40 * m} 47`, (m) => `M${17 * m} -12Q${38 * m} -12 ${34 * m} -32`), away = legs((m) => `M${13 * m} 26C${36 * m} 30 ${10 * m} 50 ${25 * m} 64L${20 * m} 78`, (m) => `M${15 * m} -16Q${34 * m} -26 ${24 * m} -48`);
    away.setAttribute('display', 'none');
    const e = g(0, 0, 1, 0, sit, away, s('path', { d: 'M0 -38C19 -38 27 -16 26 6C25 28 14 41 0 41C-14 41 -25 28 -26 6C-27 -16 -19 -38 0 -38Z', fill: PW.color(color) }), both((m) => [dot(13.5 * m, -31, 10, color), dot(13.5 * m, -32.5, 7, 'white'), dot(13.5 * m, -34, 3.8, 'ink'), dot(10 * m, 2, 4.4, spot, 0.75)]), dot(0, -12, 4.4, spot, 0.75), dot(0, 18, 4.4, spot, 0.75));
    return { e, leap(on) { sit.setAttribute('display', on ? 'none' : 'inline'); away.setAttribute('display', on ? 'inline' : 'none'); } };
  };
  PW.kind({
    id: 'frog', area: 'remember', chapter: PW.since(7), from: 4, name: 'Follow the frog', line: 'frog', test: 'Spatial Span (Corsi)', trains: 'remembering a way',
    icon: () => [PW.rect(3, 3, 94, 94, 16, 'sky'), ...[[24, 74], [50, 34], [78, 66]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 17, fill: PW.COLORS.green })), PW.line('M24 74Q28 38 50 34Q70 36 78 66', 'white', 4, { dash: '1 9' }), g(78, 66, 0.3, 150, paperFrog('blue', 'yellow').e)],
    say: (p) => [p.back ? 'frog-back' : 'frog'],
    make: (level, R) => pond(FSTEPS[level], R),
    demo: (R, chapter) => pond({ n: 2, pads: 4, back: chapter > 6 }, R),
    check(p) {
      const n = p.pads.length, seq = p.seq;
      if (new Set(seq).size !== seq.length || seq.some((i) => !p.pads[i])) return 'the way uses a pad twice';
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (far(p.pads[i], p.pads[j]) < 28) return 'two pads touch each other';
      return p.pads.some(([x, y]) => x < 15 || x > LONG - 15 || y < 15 || y > 85) ? 'a pad is not in the water' : seq.length < 2 ? 'the way is too short' : '';
    },
    view(p, ui) {
      ui.anew();
      const { w: W, h: H } = ui.room, svg = ui.stage(W, H), up = H > W, long = up ? H : W, wide = up ? W : H, bank = clamp(Math.min(W, H) * 0.21, 74, 116), u = (long - 2 * bank) / LONG, v = wide / 100, r = Math.min(66, Math.min(u, v) * Math.min(14.5, NEAR[p.pads.length] * 0.45));
      /** a place: how far along the water and how far across; on a sheet that stands upright the way goes from the bottom to the top */
      const at = (a, b) => (up ? { x: b, y: H - a } : { x: a, y: b }), size = Math.min(r / 60, bank / 98), spots = p.pads.map(([a, b]) => at(bank + a * u, b * v)), side = 46 * size;
      // on every shore there is room for two: the big frog and the small one, or the frog and its house
      const home = at(bank * 0.48, wide / 2 - (p.back ? side : 0)), goal = at(long - bank * 0.48, wide / 2 - (p.back ? 0 : side)), beside = at(long - bank * 0.46, wide / 2 + side);
      const shore = (a) => { const q = wide / 2, c = bank * 1.35 + side * 0.5, d = a ? long : 0, in1 = a ? long - bank * 1.12 : bank * 1.12, l = [at(d, q - c), at(in1, q - c), at(in1, q + c), at(d, q + c)]; return s('path', { d: `M${l[0].x} ${l[0].y}C${l[1].x} ${l[1].y} ${l[2].x} ${l[2].y} ${l[3].x} ${l[3].y}Z`, fill: PW.COLORS.yellow, opacity: 0.8 }); };
      svg.append(PW.rect(0, 0, W, H, 18, 'sky'), ...range(up ? 7 : 5, (i) => PW.line(`M${W * (0.12 + ((i * 0.37) % 0.7))} ${(H * (i + 0.5)) / (up ? 7 : 5)}q12 -9 24 0t24 0t24 0`, 'white', 4, { opacity: 0.45 })), shore(0), shore(1));
      const lily = `M0 0L${(-0.3 * r).toFixed(1)} ${(-0.954 * r).toFixed(1)}A${r} ${r} 0 1 0 ${(0.3 * r).toFixed(1)} ${(-0.954 * r).toFixed(1)}Z`, pads = spots.map((q, i) => {
        const e = g(q.x, q.y, 1, p.turns[i], s('circle', { r: Math.max(r, 30), fill: 'transparent' }), PW.cut(lily, 'green', PW.light(p.turns[i], { sx: 0, sy: 4 })), s('path', { d: lily, fill: '#fff', opacity: 0.3 }), range(5, (j) => { const a = ((j + 0.5) * 56 - 50) * Math.PI / 180; return PW.line(`M${(Math.cos(a) * r * 0.2).toFixed(1)} ${(Math.sin(a) * r * 0.2).toFixed(1)}L${(Math.cos(a) * r * 0.78).toFixed(1)} ${(Math.sin(a) * r * 0.78).toFixed(1)}`, 'white', 2.6, { opacity: 0.4 }); }));
        svg.append(e); return ui.tap(e, () => press(i), { label: `${i + 1}` });
      });
      if (p.back) svg.append(g(...Object.values(at(bank * 0.42, wide / 2 + side * 1.05)), size * 0.82, 0, PW.cut(PW.SHAPES.house, 'red'), PW.rect(-9, 12, 18, 30, 3, 'plum')));
      const glow = PW.glow(svg), NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79];
      /** a frog that can sit somewhere, turn and hop */
      const actor = (color, spot, k) => {
        const f = paperFrog(color, spot), shade = s('ellipse', { rx: 27 * k, ry: 30 * k, fill: PW.TINT.ink, opacity: 0.16 }), e = g(0, 0, 1, 0, shade, f.e), a = { e, x: 0, y: 0, turn: 0 }; e.setAttribute('pointer-events', 'none'); svg.append(e);
        a.put = (x, y, turn, lift = 1) => { a.x = x; a.y = y; a.turn = turn; shade.setAttribute('cx', x + 2); shade.setAttribute('cy', y + 5 + (lift - 1) * 40 * k); f.e.setAttribute('transform', PW.move(x, y, k * lift, turn)); };
        const angle = (to) => (Math.atan2(to.x - a.x, a.y - to.y) * 180) / Math.PI, way = (to) => ((angle(to) - a.turn + 900) % 360) - 180;
        a.look = (to, ms = 420) => { const b = a.turn, d = way(to); return ui.tween(ms, (t) => a.put(a.x, a.y, b + d * t)); };
        a.hop = async (to, ms, note) => {
          const b = { ...a }, d = way(to);
          await ui.tween(ms, (t) => { const q = PW.ease.inOut(clamp((t - 0.24) / 0.76, 0, 1)); f.leap(q > 0.03 && q < 0.95); a.put(lerp(b.x, to.x, q), lerp(b.y, to.y, q), b.turn + d * clamp(t / 0.24, 0, 1), 1 + 0.32 * Math.sin(Math.PI * q)); }, PW.ease.line);
          if (note) ui.snd('hop', note); else ui.snd('put');
        };
        return a;
      };
      const big = actor('green', 'yellow', size), small = p.back ? null : actor('blue', 'yellow', size * 0.74), walker = p.back ? big : small, start = p.back ? goal : home, want = p.back ? p.seq.slice().reverse() : p.seq, first = spots[p.seq[0]], face = (to, from) => (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
      big.put(home.x, home.y, face(first, home)); if (small) { small.put(home.x, home.y, face(first, home)); small.e.setAttribute('opacity', 0); }
      let row = Promise.resolve(), fresh = true;
      const C = course(ui, {
        n: want.length, mute: true,
        async look(slow, got) {
          await row; const ms = slow ? 760 : 520, rest = slow ? 620 : 380;
          if (fresh) await ui.wait(ui.demo ? 900 : 1000);
          else { await PW.fade(ui, small ? [big.e, small.e] : big.e, 0); big.put(home.x, home.y, face(first, home)); await PW.fade(ui, big.e, 1); await ui.wait(500); }
          fresh = false;
          for (const i of p.seq) { await big.hop(spots[i], ms, NOTES[i]); await ui.wait(rest); }
          await big.hop(goal, ms); await ui.wait(300);
          // there: a small frog comes and follows. back: the frog turns round, it wants to go home
          const now = got.length ? spots[want[got.length - 1]] : start;
          if (small) { small.put(now.x, now.y, face(spots[want[0]], home)); await PW.fade(ui, small.e, 1, 400); ui.snd('step'); } else { await big.look(home, 600); ui.snd('step'); if (got.length) await big.hop(now, 420); }
        },
        ask(k) { if (k !== null && !C?.has(0)) glow(start.x, start.y, 116 * size * (small ? 0.76 : 1), 116 * size * (small ? 0.76 : 1), 99); else glow(); },
        fill(k) { row = row.then(() => walker.hop(spots[want[k]], 380, NOTES[want[k]])); return row; },
        back(got) { if (!got.length) return PW.fade(ui, walker.e, 0, 250); return null; },
        async end() { await ui.wait(240); await walker.hop(p.back ? home : beside, 460); },
      });
      function press(i) { if (C.busy) return; if (want[C.next()] === i) C.right(C.next()); else C.wrong(pads[i]); }
      return { next: () => (C.over ? null : C.busy ? { wait: true } : { tap: pads[want[C.next()]] }), clue: (k) => C.clue(k) };
    },
  });

  PW.lines({
    numbers: 'Remember the numbers.', 'numbers-back': 'Remember the numbers. Then start with the last one.', 'numbers-size': 'Remember the numbers. Then put them in order, from small to big.', 'numbers-abc': 'Remember the numbers and the letters. Then put them in order.',
    remember: 'Look carefully and remember.', 'remember-row': 'Look carefully. Which picture comes first, and which comes next?', zoo: 'Where does each animal live?', frog: 'Follow the frog.', 'frog-back': 'The frog wants to go home the same way.',
    ...Object.fromEntries(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].map((w, i) => [`n-${i}`, w])),
  });
  for (const c of LETTERS) if (!PW.LINES[`l-${c.toLowerCase()}`]) PW.lines({ [`l-${c.toLowerCase()}`]: c });
}(globalThis.PW = globalThis.PW || {}));

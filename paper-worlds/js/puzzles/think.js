/*
 * Thinking puzzles: find the rule.
 *   matrix   which piece is missing in the square?     (like "Matrix Reasoning")
 *   pattern  what comes next on the string?
 *   scales   what makes the seesaw level?              (like "Figure Weights")
 *   count    how many are in the basket now?           (like "Arithmetic")
 *
 * Every kind has make(level, R), a pure function that invents a puzzle from random numbers, and
 * check(p), which solves it again in another way and returns a complaint when the answer is not the
 * only one possible. tools/check-puzzles.js runs both thousands of times.
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW;

  /* ------------------------------------------- a figure: { shape, color, n, size, turn, open } in a field of 100 x 100 */
  const PLACES = { 1: [[0, 0, 0.8]], 2: [[-22, 0, 0.42], [22, 0, 0.42]], 3: [[0, -21, 0.4], [-22, 19, 0.4], [22, 19, 0.4]], 4: [[-21, -21, 0.39], [21, -21, 0.39], [-21, 21, 0.39], [21, 21, 0.39]], 5: [[-25, -25, 0.33], [25, -25, 0.33], [0, 0, 0.33], [-25, 25, 0.33], [25, 25, 0.33]], 6: [[-26, -20, 0.31], [0, -20, 0.31], [26, -20, 0.31], [-26, 20, 0.31], [0, 20, 0.31], [26, 20, 0.31]] };
  /* where a small white figure sits inside a big one, and how big it may be */
  const INNER = { circle: [0, 0, 46], square: [0, 0, 48], triangle: [0, 13, 32], heart: [0, -4, 38], hexagon: [0, 0, 44], flower: [0, 0, 40] };
  PW.figure = (f, x = 50, y = 50, size = 100) => {
    const k = size / 100, n = f.n || 1;
    if (f.inner) { const [a, b, q] = INNER[f.shape]; return g(x, y, k, 0, PW.shape(f.shape, f.color, 0, 0, 84), PW.shape(f.inner, 'white', a, b, q, 0, { flat: true })); }
    return g(x, y, k, 0, PLACES[n].map(([a, b, q]) => {
      const e = PW.shape(f.shape, f.color, a, b, 100 * q * (f.size === 0 ? 0.5 : f.size === 1 ? 0.75 : 1), f.turn || 0, f.open ? { flat: true, stroke: PW.color(f.color), width: 11 } : undefined);
      if (f.open) e.querySelector('path').setAttribute('fill', '#fff'); return e;
    }));
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const FIELD = (x, y, w, h = w) => PW.rect(x, y, w, h, 10, '#ffffff', { class: 'lay' });
  const HOLE = (x, y, w, h = w) => PW.rect(x + 3, y + 3, w - 6, h - 6, 10, 'none', { stroke: 'grey', width: 3.5, dash: '9 8' });
  PW.field = FIELD; PW.hole = HOLE;

  /* ================================================================== the matrix */
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'moon', 'drop', 'flower', 'cross', 'hexagon'], COLORS = ['red', 'yellow', 'green', 'blue', 'plum'], TURNING = ['arrow', 'flag', 'half', 'drop', 'ell'];
  /** how the value of one property depends on row and column (n = 2 or 3 fields in a row) */
  const RULES = { still: () => 0, row: (r) => r, col: (r, c) => c, left: (r, c, n) => (r + c) % n, right: (r, c, n) => (r - c + n) % n };
  const STEPS = [
    null,
    { n: 2, use: [{ shape: 'row', color: 'row' }], cards: 3 },
    { n: 2, use: [{ shape: 'row', color: 'col' }, { shape: 'col', color: 'row' }], cards: 4 },
    { n: 2, use: [{ shape: 'row', inner: 'col', color: 'row' }, { shape: 'row', size: 'col', color: 'row' }, { shape: 'row', n: 'col', color: 'still' }, { color: 'row', turn: 'col', shape: 'still' }, { shape: 'row', open: 'col', color: 'row' }], cards: 4 },
    { n: 3, use: [{ shape: 'row', color: 'col' }, { shape: 'col', color: 'row' }], cards: 4 },
    { n: 3, use: [{ shape: 'row', n: 'col', color: 'still' }, { color: 'row', turn: 'col', shape: 'still' }, { shape: 'row', size: 'col', color: 'still' }, { color: 'col', n: 'row', shape: 'still' }, { shape: 'row', inner: 'col', color: 'row' }], cards: 5 },
    { n: 3, use: [{ shape: 'left', color: 'still' }, { shape: 'right', color: 'row' }, { color: 'left', shape: 'col' }, { color: 'right', shape: 'still' }, { inner: 'left', color: 'row', shape: 'still' }], cards: 5 },
    { n: 3, use: [{ shape: 'left', color: 'right' }, { shape: 'right', color: 'left' }, { shape: 'left', n: 'col', color: 'still' }, { color: 'left', n: 'right', shape: 'still' }, { inner: 'left', shape: 'right', color: 'col' }], cards: 6 },
    { n: 3, use: [{ shape: 'left', color: 'right', n: 'col' }, { turn: 'col', color: 'left', shape: 'row' }, { shape: 'right', color: 'left', size: 'row' }, { inner: 'left', shape: 'right', color: 'left' }], cards: 6 },
    { n: 3, bits: ['or', 'or', 'xor'], cards: 6 },
    { n: 3, bits: ['xor', 'and', 'or'], use: [{ shape: 'left', color: 'right', n: 'left' }, { shape: 'left', color: 'right', n: 'col', open: 'row' }], cards: 6 },
  ];
  // the overlay fields are made of six strokes
  const STROKES = ['M-34 -34H34', 'M34 -34V34', 'M34 34H-34', 'M-34 34V-34', 'M-34 -34L34 34', 'M34 -34L-34 34'], CO = ['blue', 'blue', 'blue', 'blue', 'red', 'red'];
  const strokes = (bits, x = 50, y = 50, k = 1) => g(x, y, k, 0, STROKES.map((d, i) => (bits >> i) & 1 ? PW.line(d, CO[i], 9) : null));
  const JOIN = { or: (a, b) => a | b, xor: (a, b) => a ^ b, and: (a, b) => a & b };
  const LESS = [(a, b) => a & ~b, (a, b) => b & ~a], COUNTS = [(a, b) => a + b, (a, b) => Math.abs(a - b)];         // never meant, but a child could see them: so they may not lead to another card
  const cellArt = (c, x, y) => (typeof c === 'number' ? strokes(c, x, y) : PW.figure(c, x, y));

  function figures(rule, n, R) {
    const v = {
      shape: R.sample(rule.turn ? TURNING : rule.inner ? Object.keys(INNER) : SHAPES.filter((x) => !(rule.size && x === 'moon') && !(rule.open && x === 'flower')), n), color: R.sample(COLORS, n), size: [0, 1, 2].slice(n === 2 ? (R.chance(0.5) ? 0 : 1) : 0), n: n === 2 ? R.pick([[1, 2], [2, 1], [1, 3], [2, 4]]) : R.pick([[1, 2, 3], [3, 2, 1], [2, 3, 4], [1, 2, 4]]),
      turn: R.pick([[0, 90, 180], [0, 180, 90], [90, 180, 270]]), open: R.chance(0.5) ? [0, 1, 0] : [1, 0, 1], inner: R.sample(['star', 'moon', 'cross', 'circle', 'square'], 3),
    };
    if (n === 2) v.size = R.chance(0.5) ? [0, 2] : [2, 0];
    return (r, c) => { const f = {}; for (const k in rule) f[k] = v[k][RULES[rule[k]](r, c, n)]; if (f.size === 2) delete f.size; if (!f.open) delete f.open; if (f.n === 1) delete f.n; return f; };
  }
  /** everything that a known rule could say about the empty field, property by property */
  function possible(cells, n, get, many) {
    const v = (r, c) => get(cells[r * n + c]), last = n - 1, out = new Set(), rows = range(n), full = rows.slice(0, last), known = rows.slice(0, last);
    const eq = (l) => l.every((x) => x === l[0]);
    if (full.every((r) => eq(rows.map((c) => v(r, c)))) && eq(known.map((c) => v(last, c)))) out.add(v(last, 0));       // the same in a row
    if (full.every((c) => eq(rows.map((r) => v(r, c)))) && eq(known.map((r) => v(r, last)))) out.add(v(0, last));       // the same in a column
    if (n === 3) {
      const set = (l) => [...l].sort().join(), a = set(rows.map((c) => v(0, c)));                                       // each value once in every row and column
      if (new Set(rows.map((c) => v(0, c))).size === 3 && set(rows.map((c) => v(1, c))) === a && set(rows.map((r) => v(r, 0))) === a && set(rows.map((r) => v(r, 1))) === a) { const rest = rows.map((c) => v(0, c)).filter((x) => x !== v(2, 0) && x !== v(2, 1)); if (rest.length === 1) out.add(rest[0]); }
      if (typeof v(0, 0) === 'number') {                                                                                 // steps of the same size
        if ([0, 1].every((r) => v(r, 2) - v(r, 1) === v(r, 1) - v(r, 0)) && v(0, 1) - v(0, 0) === v(1, 1) - v(1, 0) && v(2, 1) - v(2, 0) === v(0, 1) - v(0, 0)) out.add(2 * v(2, 1) - v(2, 0));
        if ([0, 1].every((c) => v(2, c) - v(1, c) === v(1, c) - v(0, c)) && v(1, 0) - v(0, 0) === v(1, 1) - v(0, 1) && v(1, 2) - v(0, 2) === v(1, 0) - v(0, 0)) out.add(2 * v(1, 2) - v(0, 2));
      }
      if (many) for (const f of COUNTS) { if ([0, 1].every((r) => f(v(r, 0), v(r, 1)) === v(r, 2))) out.add(f(v(2, 0), v(2, 1))); if ([0, 1].every((c) => f(v(0, c), v(1, c)) === v(2, c))) out.add(f(v(0, 2), v(1, 2))); }
    } else if (typeof v(0, 0) === 'number') { out.add(v(1, 0) + v(0, 1) - v(0, 0)); }
    return out;
  }
  const PROPS = ['shape', 'color', 'n', 'size', 'turn', 'open', 'inner'], NONE = { n: 1, size: 2, turn: 0, open: 0, inner: '' };
  const prop = (k) => (f) => f[k] ?? NONE[k];
  function fits(p, card) {
    if (typeof card === 'number') {
      const c = p.cells, out = new Set();
      for (const f of [...Object.values(JOIN), ...LESS]) { if (f(c[0], c[1]) === c[2] && f(c[3], c[4]) === c[5]) out.add(f(c[6], c[7])); if (f(c[0], c[3]) === c[6] && f(c[1], c[4]) === c[7]) out.add(f(c[2], c[5])); }
      return out.has(card);
    }
    return PROPS.every((k) => possible(p.cells, p.n, prop(k), k === 'n').has(prop(k)(card)));
  }

  PW.kind({
    id: 'matrix', area: 'think', from: 4, name: 'Which piece is missing?', line: 'matrix', test: 'Matrix Reasoning', trains: 'finding rules, thinking in two directions at once',
    icon: () => [[0, 0, 'circle', 'red'], [1, 0, 'circle', 'blue'], [0, 1, 'star', 'red']].map(([x, y, a, c]) => g(28 + x * 44, 28 + y * 44, 0.36, 0, PW.cut(PW.SHAPES[a], c))).concat(HOLE(53, 53, 38)),
    make: (level, R) => PW.until(() => {
      const L = STEPS[level], n = L.n; let cells, cards;
      if (L.bits && (!L.use || R.chance(0.55))) {
        const f = JOIN[R.pick(L.bits)], line = () => { const a = R.int(1, 62), b = R.int(1, 62); return [a, b, f(a, b)]; }; cells = [...line(), ...line(), ...line()];
        const few = (x) => { let k = 0; while (x) { k += x & 1; x >>= 1; } return k; }; if (cells.some((c, i) => few(c) < 1 || few(c) > (level > 9 ? 5 : 4) || (i % 3 === 2 && (c === cells[i - 1] || c === cells[i - 2]))) || new Set(cells).size < 7) return null;
        const a = cells[8], pool = new Set(R.shuffle([cells[6] | cells[7], cells[6] ^ cells[7], cells[6] & cells[7], cells[6], cells[7], cells[2], cells[5], ...range(6, (i) => a ^ (1 << i))])); pool.delete(a); pool.delete(0); cards = R.sample([...pool], L.cards - 1);
      } else {
        const at = figures(R.pick(L.use), n, R); cells = range(n * n, (i) => at(Math.floor(i / n), i % n));
        // wrong cards: one property is taken from another field
        const a = cells[n * n - 1], pool = []; for (const c of cells) for (const k of PROPS) if (prop(k)(c) !== prop(k)(a)) { const w = { ...a }; if (c[k] === undefined) delete w[k]; else w[k] = c[k]; pool.push(w); }
        for (const c of cells) pool.push(c); if (level === 1) pool.push({ ...a, color: R.pick(COLORS) });
        cards = []; for (const w of R.shuffle(pool)) if (!same(w, a) && !cards.some((x) => same(x, w)) && cards.length < L.cards - 1) cards.push(w);
      }
      if (cards.length < L.cards - 1) return null;
      const all = R.shuffle([cells[n * n - 1], ...cards]), p = { n, cells: cells.slice(0, -1), cards: all, answer: all.findIndex((c) => same(c, cells[n * n - 1])) };
      return PW.kinds.matrix.check(p) ? null : p;
    }),
    check(p) { const l = p.cards.map((c) => fits(p, c)), n = l.filter(Boolean).length; return n !== 1 ? `${n} cards fit` : l[p.answer] ? '' : 'another card fits'; },
    view(p, ui) {
      const n = p.n, c = n === 2 ? 118 : 100, d = 10, w = n * c + (n - 1) * d, at = (i) => [(i % n) * (c + d), Math.floor(i / n) * (c + d)], cell = [];
      return ui.choice({
        ask: { w, h: w, draw: () => range(n * n, (i) => { const [x, y] = at(i); return (cell[i] = g(0, 0, 1, 0, i < n * n - 1 ? [FIELD(x, y, c), cellArt(p.cells[i], x + c / 2, y + c / 2)] : HOLE(x, y, c))); }) },
        card: { w: 100, h: 100 }, cards: p.cards.map((q) => () => cellArt(q, 50, 50)), answer: p.answer, gap: { x: w - c / 2, y: w - c / 2 },
        // first a whole row, then a whole column, then the row with the hole; strokes are put together in rows only
        clue: async () => { const lines = [range(n), typeof p.cells[0] === 'number' ? range(n, (i) => n + i) : range(n, (r) => r * n), range(n, (i) => n * (n - 1) + i)]; for (const l of lines) { ui.ring(l.map((i) => cell[i]), { ms: 1500 }); await ui.wait(1650); } },
      });
    },
  });

  /* ================================================================== the garland */
  /** the value of a property at place i, for all simple rules; used to invent and to check */
  function guesses(list, hole) {
    const known = list.map((v, i) => [v, i]).filter(([, i]) => i !== hole), out = new Set(), n = list.length;
    for (let q = 1; q <= 4; q++) {                                         // something repeats every q places; it must be seen at least twice, except for one place
      const by = {}; let ok = true; for (const [v, i] of known) { const k = i % q; if (by[k] === undefined) by[k] = v; else if (by[k] !== v) ok = false; }
      if (ok && by[hole % q] !== undefined && known.length >= q * 1.6) { out.add(by[hole % q]); break; }
    }
    if (typeof known[0][0] === 'number') {
      const f = (i) => list[i], steps = []; for (let i = 1; i < n; i++) if (i !== hole && i - 1 !== hole) steps.push(f(i) - f(i - 1));
      if (steps.length > 1 && steps.every((d) => d === steps[0]) && steps[0] !== 0) { const d = steps[0], j = known[0]; const v = j[0] + (hole - j[1]) * d; if (known.every(([a, i]) => a === j[0] + (i - j[1]) * d)) out.add(v); }
    }
    return out;
  }
  /** number rows: steps that repeat (+2, +2 / +1, +2 / +3, -1), steps that grow (+1, +2, +3), doubling */
  const ROWS = {
    plus: (i, a, d) => a + i * d, two: (i, a, d, e) => a + Math.floor((i + 1) / 2) * d + Math.floor(i / 2) * e, grow: (i, a, d) => a + (i * (i - 1)) / 2 + i * d, double: (i, a) => a * 2 ** i, mix: (i, a, d, e, b) => (i % 2 ? b + ((i - 1) / 2) * e : a + (i / 2) * d),
  };
  function rowGuess(list, hole) {
    const out = new Set(), ok = (f) => list.every((v, i) => i === hole || f(i) === v), n = list.length;
    for (let a = 0; a <= 60; a++) for (let d = -9; d <= 12; d++) { if (ok((i) => ROWS.plus(i, a, d))) out.add(ROWS.plus(hole, a, d)); if (d >= 0 && ok((i) => ROWS.grow(i, a, d))) out.add(ROWS.grow(hole, a, d)); if (!d && ok((i) => ROWS.double(i, a))) out.add(ROWS.double(hole, a)); for (let e = -9; e <= 12; e++) if (ok((i) => ROWS.two(i, a, d, e))) out.add(ROWS.two(hole, a, d, e)); }
    if (n >= 7) { const half = (o) => { const l = list.filter((_, i) => i % 2 === o), h = hole % 2 === o ? (hole - o) / 2 : -1, k = l.map((v, i) => [v, i]).filter(([, i]) => i !== h); const d = (k[1][0] - k[0][0]) / (k[1][1] - k[0][1]); return k.every(([v, i]) => v === k[0][0] + (i - k[0][1]) * d) ? k[0][0] + (h - k[0][1]) * d : null; }; const a = half(0), b = half(1); if (a !== null && b !== null) out.add(hole % 2 ? b : a); }
    return out;
  }
  const CYCLES = { ab: [0, 1], aab: [0, 0, 1], abb: [0, 1, 1], abc: [0, 1, 2], abac: [0, 1, 0, 2], aabb: [0, 0, 1, 1], abcb: [0, 1, 2, 1] };
  const PSTEPS = [
    null, { show: 6, a: ['ab'], keys: 1, cards: 3 }, { show: 7, a: ['ab', 'aab', 'abb'], keys: 1, cards: 3 }, { show: 8, a: ['abc', 'aabb'], keys: 1, cards: 3 }, { show: 8, a: ['abc', 'abb', 'aab'], keys: 2, joined: 1, cards: 4 },
    { show: 6, turn: 1, cards: 4 }, { show: 8, a: ['ab'], b: ['abc'], keys: 2, cards: 4 }, { show: 8, a: ['abac', 'abc', 'abcb'], b: ['ab'], keys: 2, mid: 1, cards: 5 }, { rows: ['plus', 'plus', 'grow'], cards: 4, big: 20 }, { rows: ['two', 'grow', 'double'], cards: 5, big: 45 }, { rows: ['two', 'mix', 'mix', 'grow'], cards: 5, big: 70, mid: 1 },
  ];
  PW.kind({
    id: 'pattern', area: 'think', from: 4, name: 'What comes next?', line: 'pattern', test: '', trains: 'seeing what repeats, thinking ahead',
    icon: () => [PW.line('M4 24Q50 46 96 24', 'grey', 3), g(18, 50, 0.24, 0, PW.cut(PW.SHAPES.circle, 'red')), g(41, 58, 0.24, 0, PW.cut(PW.SHAPES.star, 'yellow')), g(64, 58, 0.24, 0, PW.cut(PW.SHAPES.circle, 'red')), HOLE(74, 38, 24)],
    make: (level, R) => PW.until(() => {
      const L = PSTEPS[level]; let list, cards = [];
      if (L.rows) {
        const f = R.pick(L.rows), a = R.int(0, f === 'double' ? 5 : 12), n = f === 'mix' ? 8 : f === 'double' ? 5 : 7, d = f === 'plus' ? R.pick([1, 2, 2, 3, 5, 10, -1, -2]) : f === 'mix' ? R.int(1, 3) : f === 'grow' ? R.int(0, 2) : R.int(1, 5), e = f === 'mix' ? R.pick([-1, 1, 2, 5]) : R.pick([-3, -2, -1, 1, 2, 3]), b = R.int(5, 20);
        list = range(n, (i) => ROWS[f](i, f === 'double' ? Math.max(1, a) : d < 0 && f === 'plus' ? a + 12 : a, d, e, b)); if (list.some((v) => v < 0 || v > L.big) || (f === 'two' && (d === e || d + e === 0)) || new Set(list).size < 4) return null;
      } else if (L.turn) {
        const shape = R.pick(TURNING), color = R.pick(COLORS), d = R.pick([90, 90, -90, 45, -45]), t = R.int(0, 3) * 90; list = range(L.show, (i) => ({ shape, color, turn: (((t + i * d) % 360) + 360) % 360 }));
      } else {
        const keys = R.sample(['shape', 'color', L.keys > 1 ? 'color' : 'size'], 3), one = keys[0], two = keys.find((k) => k !== one && !(one === 'color' && k === 'color')) || 'shape', a = CYCLES[R.pick(L.a)], b = L.b ? CYCLES[R.pick(L.b)] : a;
        const v = { shape: R.sample(SHAPES, 3), color: R.sample(COLORS, 3), size: [2, 0] }; if ((one === 'size' && a.includes(2)) || (L.keys > 1 && one === two)) return null; if (one === 'size') v.size = [2, 0];
        const base = { shape: v.shape[0], color: v.color[0] }; list = range(L.show, (i) => { const f = { ...base, [one]: v[one][a[i % a.length]] }; if (L.keys > 1) f[two] = v[two][b[i % b.length]]; if (f.size === 2) delete f.size; return f; });
      }
      const hole = L.mid ? R.int(Math.ceil(list.length / 2), list.length - 2) : list.length - 1, a = list[hole], num = typeof a === 'number';
      const pool = num ? [a + 1, a - 1, a + 2, a - 2, a + 10, a - 10, a + 3, list[hole - 1], list[0]].filter((x) => x >= 0 && x <= 99) : a.turn !== undefined ? [45, 90, 135, 180, 225, 270, 315].map((d) => ({ ...a, turn: (a.turn + d) % 360 })).filter((x) => list.some((y) => (y.turn - x.turn) % 90 === 0)) : [...list, ...COLORS.slice(0, 3).map((c) => ({ ...a, color: c })), { ...a, shape: R.pick(SHAPES) }, { ...a, size: a.size === undefined ? 0 : undefined }].map((x) => JSON.parse(JSON.stringify(x)));
      // what is seen on the string is the best wrong card; something never seen would be too easy
      for (const w of [...R.shuffle(pool)].sort((x, y) => (list.some((q) => same(q, y)) ? 1 : 0) - (list.some((q) => same(q, x)) ? 1 : 0))) if (!same(w, a) && !cards.some((x) => same(x, w)) && cards.length < L.cards - 1) cards.push(w);
      if (cards.length < L.cards - 1) return null;
      const all = R.shuffle([a, ...cards]); if (num && !L.mid) all.sort((x, y) => x - y);
      const p = { list: list.map((x, i) => (i === hole ? null : x)), hole, cards: all, answer: all.findIndex((c) => same(c, a)) };
      return PW.kinds.pattern.check(p) ? null : p;
    }),
    check(p) {
      const num = typeof p.cards[0] === 'number', ok = p.cards.map((c) => (num ? rowGuess(p.list, p.hole).has(c) : PROPS.every((k) => { const q = guesses(p.list.map((f) => (f ? prop(k)(f) : null)), p.hole); if (k === 'turn') { const l = p.list.filter(Boolean).map((f) => f.turn || 0); if (new Set(l).size > 1) { const d = l[1] - l[0]; return (((l[0] + d * p.hole - (c.turn || 0)) % 360) + 360) % 360 === 0; } } return q.size === 1 && q.has(prop(k)(c)); })));
      const n = ok.filter(Boolean).length; return n !== 1 ? `${n} cards fit` : ok[p.answer] ? '' : 'another card fits';
    },
    view(p, ui) {
      const n = p.list.length, two = !ui.wide && n > 5, per = two ? Math.ceil(n / 2) : n, W = per * 100 + 20, rows = two ? 2 : 1, drop = (x) => 26 * Math.sin((x / W) * Math.PI), H = rows * 168, art = (v, x, y) => (typeof v === 'number' ? [PW.shape('circle', '#fbdf9d', x, y, 98), PW.text(v, x, y, v > 9 ? 40 : 46)] : PW.figure(v, x, y, 86));
      const at = (i) => { const x = 60 + (i % per) * 100, r = Math.floor(i / per); return [x, r * 168 + 26 + drop(x) + 66]; }, item = [];
      return ui.choice({
        ask: { w: W, h: H, draw: () => [...range(rows, (r) => PW.line(`M0 ${r * 168 + 14}Q${W / 2} ${r * 168 + 14 + 52} ${W} ${r * 168 + 14}`, 'grey', 3)), ...range(n, (i) => { const [x, y] = at(i); return (item[i] = g(0, 0, 1, 0, PW.line(`M${x} ${y - 66 - 12 + 1}V${y - (i === p.hole ? 44 : 34)}`, 'grey', 2.5), i === p.hole ? HOLE(x - 44, y - 44, 88) : art(p.list[i], x, y))); })] },
        card: { w: 100, h: 100 }, cards: p.cards.map((q) => () => art(q, 50, 50)), answer: p.answer, gap: { x: at(p.hole)[0], y: at(p.hole)[1] }, side: false, turns: true,
        // the garland is read once from left to right
        clue: async () => { for (let i = 0; i < n; i++) { ui.ring(item[i], { ms: 420, pad: 3 }); ui.snd('note', 67 + (typeof p.list[i] === 'number' ? i : [0, 4, 7, 9][Math.max(0, [...new Set(p.list.filter(Boolean).map((x) => JSON.stringify(x)))].indexOf(JSON.stringify(p.list[i]))) % 4])); await ui.wait(460); } },
      });
    },
  });

  /* ================================================================== the seesaw */
  const FRUIT = ['strawberry', 'tangerine', 'lemon', 'banana', 'red-apple', 'pear', 'grapes', 'watermelon'], MOST = 12;             // from light to heavy
  const total = (side, w) => Object.entries(side).reduce((n, [k, c]) => n + c * w[k], 0), things = (side) => Object.values(side).reduce((a, b) => a + b, 0);
  const clean = (side) => { const o = {}; for (const k of Object.keys(side).sort()) if (side[k]) o[k] = side[k]; return o; };
  const sum = (...l) => { const o = {}; for (const x of l) for (const k in x) o[k] = (o[k] || 0) + x[k]; return clean(o); };
  /** things that stand on each other in rows that are easy to count; x, y is the middle of the floor */
  function pile(side, x, y) {
    const all = Object.entries(side).flatMap(([k, n]) => Array(n).fill(k)), n = all.length, per = { 5: 3, 6: 3, 9: 3 }[n] || Math.min(4, n), size = n <= 4 ? 34 : n <= 8 ? 33 : 29;
    return all.map((k, i) => { const r = Math.floor(i / per), inRow = Math.min(per, n - r * per); return PW.pic(k, x + ((i % per) - (inRow - 1) / 2) * size * 0.93, y - size * (0.47 + r * 0.93), size); });
  }
  PW.kind({
    id: 'scales', area: 'think', chapter: PW.since(3), from: 4, name: 'Make the seesaw level', line: 'scales', test: 'Figure Weights', trains: 'comparing amounts, drawing conclusions; the beginning of algebra',
    icon: () => [PW.s('path', { d: 'M50 62L64 90H36Z', fill: PW.COLORS.yellow }), PW.rect(4, 56, 92, 7, 3.5, 'ink'), PW.pic('red-apple', 20, 42, 28), PW.pic('red-apple', 80, 42, 28)],
    make: (level, R) => PW.until(() => {
      const [a, b, c] = ['a', 'b', 'c'], one = (x, n) => ({ [x]: n }); let rules = [], ask, right, w;
      if (level === 1) { w = { [a]: 1 }; ask = one(a, R.int(1, 5)); right = { ...ask }; }
      else if (level === 2) { w = { [a]: 1, [b]: R.int(2, 3) }; const n = R.int(1, 3); ask = sum(one(a, n), one(b, R.int(1, 2))); right = { ...ask }; }
      else {
        const x = R.int(2, level > 7 ? 5 : 4), y = R.int(2, 3); w = { [a]: 1, [b]: x };
        if (level === 3) { rules = [[one(b, 1), one(a, x)]]; ask = one(b, 2); right = one(a, 2 * x); }
        if (level === 4) { rules = [[one(b, 1), one(a, x)]]; const n = R.int(1, 3); ask = sum(one(b, R.int(1, 2)), one(a, n)); right = one(a, total(ask, w)); }
        if (level === 5) { const m = R.int(2, 3); rules = [[one(b, m), one(a, m * x)]]; ask = R.chance(0.6) ? one(b, 1) : sum(one(b, 1), one(a, R.int(1, 2))); right = one(a, total(ask, w)); }
        if (level >= 6) {
          w[c] = level === 6 ? x * y : R.int(2, 7); const u = w[c]; if (u === x) return null;
          if (level === 6) { rules = [[one(b, 1), one(a, x)], [one(c, 1), one(b, y)]]; ask = one(c, 1); }
          if (level === 7) { rules = [[one(b, 1), one(a, x)], [one(c, 1), one(a, u)]]; ask = sum(one(c, 1), one(b, 1)); }
          if (level === 8) { if (u <= x) return null; rules = [[one(b, 1), one(a, x)], [one(c, 1), sum(one(b, 1), one(a, u - x))]]; ask = R.chance(0.5) ? one(c, 2) : sum(one(c, 1), one(b, R.int(1, 2))); }
          if (level >= 9) { const e = R.int(1, 2); rules = [[sum(one(b, 1), one(c, 1)), one(a, x + u)], [one(b, e + 1), one(a, (e + 1) * x)]]; ask = level === 9 ? one(c, 1) : sum(one(c, 2), one(b, R.int(0, 1))); if (level === 10 && R.chance(0.5)) rules[1] = [sum(one(b, 1), one(a, 1)), one(a, x + 1)]; if (level === 10 && u > x && R.chance(0.5)) rules[1] = [one(c, 1), sum(one(b, 1), one(a, u - x))]; }
          right = one(a, total(ask, w));
        }
      }
      if (things(right) > MOST || rules.some((r) => things(r[0]) > MOST || things(r[1]) > MOST)) return null;
      const list = [], n = level < 3 ? 3 : level < 7 ? 4 : 5; let tries = 0;
      while (list.length < n - 1 && tries++ < 60) { let q; if (level === 2) q = clean({ [a]: R.int(0, 4), [b]: R.int(0, 2) }); else q = one(a, right[a] + R.pick([-3, -2, -1, 1, 2, 3])); if (!things(q) || things(q) > MOST || q[a] < 1 || total(q, w) === total(right, w) || list.some((o) => same(o, q))) continue; list.push(q); }
      if (list.length < n - 1) return null;
      const cards = [clean(right), ...list].sort((q, t) => total(q, w) - total(t, w)), answer = cards.findIndex((q) => same(q, clean(right)));
      // the fruit comes last, so that a heavy thing here is a heavy thing in the kitchen too
      const order = Object.keys(w).sort((q, t) => w[q] - w[t]), fruit = R.sample(range(FRUIT.length), order.length).sort((q, t) => q - t).map((i) => FRUIT[i]), named = (side) => clean(Object.fromEntries(Object.entries(side).map(([k, v]) => [fruit[order.indexOf(k)], v])));
      const p = { rules: rules.map((r) => r.map(named)), ask: named(ask), cards: cards.map(named), answer, w: named(w) };
      return PW.kinds.scales.check(p) ? null : p;
    }),
    /** tries all weights from 1 to 12: whatever weights agree with the rules, only the right card may balance, and it always does */
    check(p) {
      const names = [...new Set([...Object.keys(p.ask), ...p.cards.flatMap(Object.keys), ...p.rules.flatMap((r) => [...Object.keys(r[0]), ...Object.keys(r[1])])])], ok = p.cards.map(() => 0); let worlds = 0;
      const go = (i, w) => { if (i < names.length) { for (let v = 1; v <= 12; v++) go(i + 1, { ...w, [names[i]]: v }); return; } if (!p.rules.every(([l, r]) => total(l, w) === total(r, w))) return; worlds++; p.cards.forEach((c, j) => { if (total(c, w) === total(p.ask, w)) ok[j]++; }); }; go(0, {});
      if (!worlds) return 'no weights possible'; if (ok[p.answer] !== worlds) return 'the answer does not always balance';
      return ok.some((n, j) => j !== p.answer && n === worlds) || (p.rules.length && ok.some((n, j) => j !== p.answer && n)) ? 'another card can balance' : '';
    },
    view(p, ui) {
      const W = 300, H = 158, TOP = 108, EMPTY = -9, m = p.rules.length, wide = ui.wide;
      const seesaw = (x, y, left, right) => {
        const beam = s('g', {}), e = g(x + W / 2, y + TOP, 1, 0, s('path', { d: 'M0 4L22 46H-22Z', fill: PW.COLORS.yellow, 'stroke-linejoin': 'round', stroke: PW.COLORS.yellow, 'stroke-width': 4 }), beam); let now = 0;
        beam.append(PW.rect(-144, 0, 288, 9, 4.5, 'ink'), ...pile(left, -76, 1), ...(right ? pile(right, 76, 1) : []));
        return { e, beam, get now() { return now; }, lean(a) { now = a; beam.setAttribute('transform', `rotate(${a})`); } };
      };
      // the known seesaws stand on a shaded part of the paper, the open one stands free
      const w = !m ? W : wide ? 2 * W + 26 : W, h = !m ? H : wide ? Math.max(1, m) * (H + 8) : (m + 1) * (H + 10), qx = m && wide ? W + 26 : 0, qy = !m ? 0 : wide ? (h - H) / 2 : m * (H + 10) + 4; let main, known = [], hole;
      const a0 = (EMPTY * Math.PI) / 180, gx = 76, gy = -46, gap = { x: qx + W / 2 + gx * Math.cos(a0) - gy * Math.sin(a0), y: qy + TOP + gx * Math.sin(a0) + gy * Math.cos(a0) };
      const lean = (to, ms) => { const from = main.now; return ui.tween(ms, (t) => main.lean(PW.lerp(from, to, t)), PW.ease.out); };
      return ui.choice({
        ask: { w, h, draw: () => {
          main = seesaw(qx, qy, p.ask); main.lean(EMPTY); hole = HOLE(76 - 62, -93, 124, 90); main.beam.append(hole); known = p.rules.map((r, i) => seesaw(0, i * (H + 8), r[0], r[1]));
          return [m ? PW.rect(-4, -4, W + 8, m * (H + 8) + 2, 16, 'shade') : null, ...known.map((q) => q.e), main.e];
        } },
        card: { w: 128, h: 96 }, cards: p.cards.map((c) => () => pile(c, 64, 92)), answer: p.answer, gap, ratio: 1, most: 230, turns: true,
        // a wrong card is laid on the seesaw, which shows whether it is too much or too little
        async miss(i) {
          const d = total(p.cards[i], p.w) - total(p.ask, p.w), put = g(0, 0, 1, 0, pile(p.cards[i], 76, 1)); hole.setAttribute('opacity', 0); main.beam.append(put);
          await lean(d > 0 ? PW.clamp(d * 3, 4, 12) : PW.clamp(d * 2, -7, -3), 620); await ui.wait(1000); put.remove(); hole.removeAttribute('opacity'); await lean(EMPTY, 420);
        },
        async after(ask, card) { hole.remove(); main.beam.append(g(0, 0, 1, 0, pile(p.cards[p.answer], 76, 1))); card.style.visibility = 'hidden'; await ui.tween(900, (t) => main.lean(EMPTY * Math.cos(t * 11) * (1 - t) ** 1.6), PW.ease.line); main.lean(0); },
        clue: async () => { for (const q of known) { ui.ring(q.e, { ms: 1800, pad: 2 }); await ui.wait(1600); } ui.ring(main.e, { ms: 1800, pad: 2 }); },
      });
    },
  });

  /* ================================================================== how many are in the basket? */
  const THINGS = ['red-apple', 'pear', 'tangerine', 'strawberry', 'lemon', 'egg', 'chestnut', 'cookie', 'mushroom', 'carrot'];
  /* the little stories: put in, take out, k bags with n in each, shared out on plates, something happens under a cloth */
  const result = (steps) => { let n = 0, last = 0; for (const [what, a, b] of steps) { if (what === 'put' || what === 'lay') n += a; else if (what === 'take') n -= a; else if (what === 'bags') n += a * b; else if (what === 'share') n = a / b; else if (what === 'secret') { last = b - a; n = Math.abs(last); } } return n; };
  PW.kind({
    id: 'count', area: 'think', chapter: PW.since(3, 5, 7, 8, 9), from: 4, name: 'How many are there now?', line: 'count', test: 'Arithmetic', trains: 'counting on, adding and taking away in the head, holding a number in mind',
    icon: () => [PW.pic('red-apple', 32, 28, 30), PW.pic('red-apple', 62, 24, 30), PW.cut('M10 44H90L80 90H20Z', 'wood'), PW.text('?', 50, 67, 38, 'white')],
    make: (level, R) => PW.until(() => {
      const thing = R.pick(THINGS), a = R.int(1, 9), b = R.int(1, 9), c = R.int(1, 8), k = R.int(2, 5), n = R.int(2, 6); let steps, ok = true;
      if (level === 1) steps = [['lay', R.int(1, 5)]];
      else if (level === 2) steps = [['lay', R.int(4, 10)]];
      else if (level === 3) { steps = [['put', a], ['put', b]]; ok = a + b <= 5 && a < 4; }
      else if (level === 4) { steps = [['put', a], ['put', b]]; ok = a + b <= 10 && a + b > 5; }
      else if (level === 5) { steps = [['put', a], ['take', b]]; ok = a - b >= 1 && a > 3 && b > 1; }
      else if (level === 6) { steps = R.pick([[['put', a], ['put', b], ['take', c]], [['put', a], ['take', c], ['put', b]]]); ok = a + b <= 12 && a > c && a + b - c > 2 && a > 1 && b > 1; }
      else if (level === 7) { steps = [['bags', k, n]]; ok = k * n <= 16 && k < 5; }
      else if (level === 8) { steps = [['share', k * n, k]]; ok = k * n <= 15 && k < 5; }
      else if (level === 9) { const x = R.int(5, 15), y = R.int(5, 20); steps = [['secret', x, y]]; ok = Math.abs(y - x) > 2 && Math.abs(y - x) < 10; }
      else { steps = [['bags', k, n], ['take', c]]; ok = k * n <= 24 && k < 5 && c < n * 2 && c > 1 && k * n > c + 3; }
      if (!ok) return null; const sum = result(steps), pool = R.shuffle([sum + 1, sum - 1, sum + 2, sum - 2, ...(level > 4 ? steps.flatMap((q) => q.slice(1)) : []), ...(level > 6 ? [k + n] : [])]), cards = [sum];
      for (const q of pool) if (q > 0 && !cards.includes(q) && cards.length < (level < 4 ? 3 : level < 8 ? 4 : 5)) cards.push(q); if (cards.length < 3) return null; cards.sort((x, y) => x - y); return { thing, steps, cards, answer: cards.indexOf(sum) };
    }),
    /** plays the story with real heaps of things and counts what is left */
    check(p) {
      let heap = [], n; for (const [what, a, b] of p.steps) { if (what === 'put' || what === 'lay') heap.push(...Array(a).fill(1)); else if (what === 'bags') for (let i = 0; i < a; i++) heap.push(...Array(b).fill(1)); else if (what === 'take') { if (a > heap.length) return 'takes out more than there is'; heap = heap.slice(a); } else if (what === 'share') { const plates = Array(b).fill(0); for (let i = 0; i < a; i++) plates[i % b]++; if (new Set(plates).size > 1) return 'cannot be shared'; heap = Array(plates[0]).fill(1); } else { n = 0; while (a + (b > a ? n : -n) !== b) n++; heap = Array(n).fill(1); } }
      return p.cards[p.answer] === heap.length && p.cards.filter((c) => c === heap.length).length === 1 ? '' : 'the number is wrong';
    },
    view(p, ui) {
      const W = 440, H = 214, FLOOR = 196, size = 34, kind = p.steps[0][0], items = [], fronts = []; let layer, front, board, slow = 1, hole; const gap = { x: 0, y: 0 };
      const item = (x, y, show = true) => { const e = g(x, y, 1, 0, PW.pic(p.thing, 0, 0, size)); e.x = x; e.y = y; if (!show) e.setAttribute('opacity', 0); layer.append(e); items.push(e); return e; };
      const place = (e, x, y) => { e.x = x; e.y = y; e.setAttribute('transform', PW.move(x, y)); };
      const hop = (e, x, y, high = 46, ms = 380) => { const a = e.x, b = e.y; return ui.tween(ms * slow, (t) => place(e, PW.lerp(a, x, t), PW.lerp(b, y, t) - high * 4 * t * (1 - t)), PW.ease.line); };
      const box = (x, w, h) => { const e = g(x, FLOOR - h, 1, 0, PW.cut(`M${-w / 2} 0H${w / 2}L${w / 2 - 9} ${h}H${9 - w / 2}Z`, 'wood'), PW.line(`M${-w / 2 + 5} ${h * 0.3}H${w / 2 - 5}M${-w / 2 + 8} ${h * 0.68}H${w / 2 - 8}`, '#c0854a', 3)); fronts.push(e); return e; };
      /** rows inside a basket; they can be counted when the basket turns into glass */
      const spot = (i, x, w, n) => { const per = Math.max(2, Math.floor((w - 20) / 31)), r = Math.floor(i / per), inRow = Math.min(per, n - r * per); return [x + ((i % per) - (inRow - 1) / 2) * 31, FLOOR - 19 - r * 30]; };
      const glass = (on) => { for (const f of fronts) f.setAttribute('opacity', on ? 0.2 : 1); };
      const BW = 176, BH = 106, BX = W / 2;
      const draw = () => {
        layer = s('g', {}); front = s('g', {}); const out = [PW.line(`M8 ${FLOOR}H${W - 8}`, 'line', 4)];
        if (kind === 'lay') { const n = p.steps[0][1], per = n > 5 ? Math.ceil(n / 2) : n; for (let i = 0; i < n; i++) { const r = Math.floor(i / per), inRow = r ? n - per : per, u = ((i % per) - (inRow - 1) / 2) * 56; layer.append(PW.pic(p.thing, 176 + u + (n > 5 ? (r ? 9 : -9) : 0), FLOOR - 24 - (n > 5 ? (1 - r) * 62 : 24) - (i % 2) * (n > 5 ? 10 : 0), 48)); } hole = [W - 58, 112]; }
        else if (kind === 'bags') { const [, k] = p.steps[0], w = Math.min(104, 330 / k); for (let i = 0; i < k; i++) front.append(box(12 + w / 2 + i * (w + 4), w - 6, 96)); hole = [W - 48, 128]; }
        else if (kind === 'share') { const [, n, k] = p.steps[0], w = W / k; for (let i = 0; i < k; i++) out.push(g(w * (i + 0.5), FLOOR - 8, 1, 0, PW.cut('M-48 -6H48Q36 10 18 10H-18Q-36 10 -48 -6Z', 'sky'))); for (let i = 0; i < n; i++) item(W / 2 + ((i % 8) - (Math.min(8, n - Math.floor(i / 8) * 8) - 1) / 2) * 38, 24 + Math.floor(i / 8) * 36); hole = [Math.max(44, w / 2), FLOOR - 86]; }
        else { front.append(box(BX, BW, BH)); hole = [BX, FLOOR - 52]; if (kind === 'secret') { board = g(BX, FLOOR - 52, 1, 0, PW.rect(-36, -31, 72, 62, 9, '#fff', { class: 'lay' }), PW.text(p.steps[0][1], 0, 0, 40)); front.append(board); hole = [74, 78]; } }
        gap.x = hole[0]; gap.y = hole[1]; return [...out, layer, front, HOLE(hole[0] - 36, hole[1] - 36, 72)];
      };
      async function show() {
        for (const e of items.splice(0)) if (kind !== 'share') e.remove(); else items.push(e);
        if (kind === 'lay') return; let n = 0;
        if (kind === 'share') { const [, all, k] = p.steps[0], w = W / k, home = items.map((e, i) => [W / 2 + ((i % 8) - (Math.min(8, all - Math.floor(i / 8) * 8) - 1) / 2) * 38, 24 + Math.floor(i / 8) * 36]); items.forEach((e, i) => place(e, ...home[i])); await ui.wait(500); for (let i = 0; i < k; i++) { ui.snd('hop', i); await hop(items[i], w * (i + 0.5), FLOOR - 30, 10); } await ui.wait(400); return; }
        for (const [what, a, b] of p.steps) {
          if (what === 'put') { for (let i = 0; i < a; i++) item(26 + (i % 4) * 32 - Math.floor(i / 4) * 6, FLOOR - 18 - Math.floor(i / 4) * 30); await ui.wait(900 * slow); for (const e of items.slice(-a)) { ui.snd('hop', n); await hop(e, ...spot(n++, BX, BW, 12), 118 - FLOOR + 170); } }
          if (what === 'take') { await ui.wait(300); const from = items.splice(-a); for (let i = 0; i < a; i++) { ui.snd('hop', a - i); await hop(from[i], (kind === 'bags' ? 40 : W - 124) + (i % 4) * 32, kind === 'bags' ? 58 - Math.floor(i / 4) * 32 : FLOOR - 18 - Math.floor(i / 4) * 30, kind === 'bags' ? 30 : 120); n--; } await ui.wait(700 * slow); await ui.tween(420, (t) => from.forEach((e) => { e.setAttribute('opacity', 1 - t); if (kind !== 'bags') place(e, e.x + t * 3, e.y); })); from.forEach((e) => e.remove()); }
          if (what === 'bags') { const w = Math.min(104, 330 / a); for (let k = 0; k < a; k++) for (let i = 0; i < b; i++) item(...spot(i, 12 + w / 2 + k * (w + 4), w - 6, b)); for (let k = 0; k < a; k++) { fronts[k].setAttribute('opacity', 0.12); ui.snd('page'); await ui.wait(1250 * slow); fronts[k].setAttribute('opacity', 1); await ui.wait(160); } }
          if (what === 'secret') { board.lastChild.textContent = a; await ui.wait(1300 * slow); const more = b > a, cloth = g(more ? 74 : W - 74, FLOOR - 40, 1, 0, PW.cut('M-60 40C-58 -8 -40 -34 0 -34C40 -34 58 -8 60 40Z', 'plum')); front.append(cloth); const x0 = more ? 74 : BX, x1 = more ? BX : W - 74; ui.snd('page'); await ui.tween(1000 * slow, (t) => cloth.setAttribute('transform', PW.move(PW.lerp(x0, x1, t), FLOOR - 40 - 150 * 4 * t * (1 - t) * 0.6))); board.lastChild.textContent = b; ui.snd('put'); front.append(board); await ui.tween(420, (t) => cloth.setAttribute('opacity', 1 - t)); cloth.remove(); await ui.wait(300); }
          await ui.wait(250 * slow);
        }
      }
      const again = async (k) => { ui.lock(true); slow = k; await show(); slow = 1; ui.lock(false); };
      /** the truth: the basket turns into glass, the rest of the things goes to the plates, the cloth is lifted */
      async function truth() {
        if (kind === 'share') { const [, , k] = p.steps[0], w = W / k; for (let i = k; i < items.length; i++) { const j = Math.floor(i / k), x = w * ((i % k) + 0.5) + (j % 2 ? 1 : -1) * 15 * (j ? 1 : 0); ui.snd('hop', i); await hop(items[i], x, FLOOR - 30 - Math.ceil(j / 2) * 21, 12, 190); } return; }
        if (kind === 'secret') { const n = Math.abs(p.steps[0][2] - p.steps[0][1]); for (let i = 0; i < n; i++) item(...(p.steps[0][2] > p.steps[0][1] ? [22 + (i % 4) * 34, FLOOR - 18 - Math.floor(i / 4) * 32] : [W - 124 + (i % 4) * 34, FLOOR - 18 - Math.floor(i / 4) * 32])); await ui.wait(500); return; }
        glass(true); await ui.wait(700);
      }
      const face = ui.choice({
        ask: { w: W, h: H, draw }, card: { w: 84, h: 84 }, cards: p.cards.map((n) => () => (ui.level < 5 && n < 11 ? [PW.text(n, 42, 31, 46), range(n, (i) => s('circle', { cx: 42 + ((i % 5) - (Math.min(5, n - (i > 4 ? 5 : 0)) - 1) / 2) * 13, cy: i > 4 ? 77 : 64, r: 4.6, fill: PW.TINT.wood }))] : PW.text(n, 42, 42, 46))), answer: p.answer, gap, ratio: 1,
        after: truth, async miss() { if (kind === 'lay') return; if (kind === 'share' || kind === 'secret') { await ui.wait(300); await again(1.3); return; } glass(true); await ui.wait(2600); glass(false); },
        clue: () => { if (kind !== 'lay') again(1.7); }, clue2: () => { if (kind !== 'share' && kind !== 'secret') glass(true); },
      });
      if (kind !== 'lay') again(1); return face;
    },
  });

  PW.lines({ count: 'How many are there now?', matrix: 'Which piece is missing?', pattern: 'What comes next?', scales: 'What makes the seesaw level?' });
}(globalThis.PW = globalThis.PW || {}));

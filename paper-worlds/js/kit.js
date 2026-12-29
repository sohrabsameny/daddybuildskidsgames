/*
 * The toolbox that every other file uses: random numbers that can be repeated, small helpers to
 * draw (svg), the cut-out paper shapes, the pictures, and what the game remembers.
 * Everything of this game hangs on one name: PW ("paper worlds").
 */
(function (PW) {
  'use strict';

  /* ------------------------------------------- the list of puzzle kinds, filled by js/puzzles/*.js */
  PW.kinds = {};
  PW.kind = (k) => { PW.kinds[k.id] = k; };
  /**
   * The chapters of a kind: on some levels a new rule begins (now backwards; now the boxes count too). The paper hand shows every
   * chapter once before the child meets it. chapter(level) gives the level where the rules of this level begin.
   */
  PW.since = (...levels) => (level) => Math.max(1, ...levels.filter((l) => l <= level));
  PW.chapter = (kind, level) => (kind.chapter ? kind.chapter(level) : 1);
  /** the example for a level: a small puzzle with its rules, either made for that (demo) or the first one of the chapter */
  PW.example = (kind, level, R) => { const c = PW.chapter(kind, level), p = kind.demo ? kind.demo(R, c) : kind.make(c, R); p.level = c; return p; };
  /** every line that can be spoken: id -> text; the puzzle files add theirs, the recordings are in js/voice.js */
  PW.LINES = {};
  PW.lines = (more) => Object.assign(PW.LINES, more);

  /* ------------------------------------------- numbers */
  PW.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  PW.lerp = (a, b, t) => a + (b - a) * t;
  PW.range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

  /** random numbers from a seed: the same seed always gives the same puzzle */
  PW.random = (seed) => {
    let a = seed >>> 0;
    const f = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const R = {
      f,
      int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),              // both ends included
      chance: (p) => f() < p,
      pick: (list) => list[Math.floor(f() * list.length)],
      shuffle(list) {
        const c = list.slice();
        for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
        return c;
      },
      sample: (list, n) => R.shuffle(list).slice(0, n),
    };
    return R;
  };

  /** tries make() until it returns something (a puzzle that passed its own check) */
  PW.until = (make, tries = 4000) => {
    for (let i = 0; i < tries; i++) { const p = make(i); if (p) return p; }
    throw new Error('no puzzle found');
  };

  /* ------------------------------------------- elements: PW.s('path', { d, fill }, child, child) */
  const NS = 'http://www.w3.org/2000/svg';
  function fill(e, attrs, kids) {
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    for (const kid of kids.flat(9)) if (kid || kid === 0) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  }
  PW.s = (tag, attrs, ...kids) => fill(document.createElementNS(NS, tag), attrs, kids);
  PW.h = (tag, attrs, ...kids) => fill(document.createElement(tag), attrs, kids);
  /** a group that is moved, turned and scaled */
  PW.g = (x = 0, y = 0, scale = 1, turn = 0, ...kids) => PW.s('g', { transform: PW.move(x, y, scale, turn) }, ...kids);
  PW.move = (x, y, scale = 1, turn = 0) =>
    `translate(${+x.toFixed(2)} ${+y.toFixed(2)})${turn ? ` rotate(${+turn.toFixed(2)})` : ''}${scale !== 1 ? ` scale(${+scale.toFixed(4)})` : ''}`;

  /* ------------------------------------------- colours: five papers that stay different for colour-blind eyes */
  PW.INK = '#233a44';
  PW.COLORS = { red: '#e5573c', yellow: '#f8c545', green: '#46b29d', blue: '#2f63b0', plum: '#542f57' };
  PW.TINT = { ...PW.COLORS, white: '#ffffff', paper: '#f4f6f2', shade: '#dfe7e6', line: '#b4c4c6', grey: '#8ea2a6', ink: PW.INK, wood: '#d9a066', sky: '#a9d8dc' };
  PW.color = (c) => PW.TINT[c] || c;

  /* ------------------------------------------- cut-out shapes, all about 100 wide with the middle at 0,0 */
  const poly = (n, r, a0 = -90, r2) => PW.range(n * (r2 ? 2 : 1), (i) => {
    const a = ((a0 + (i * 360) / (n * (r2 ? 2 : 1))) * Math.PI) / 180, q = r2 && i % 2 ? r2 : r;
    return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  }).join('') + 'Z';
  PW.SHAPES = {
    circle: 'M44 0A44 44 0 1 1 -44 0A44 44 0 1 1 44 0Z',
    square: 'M-39 -35Q-39 -39 -35 -39H35Q39 -39 39 -35V35Q39 39 35 39H-35Q-39 39 -39 35Z',
    triangle: 'M0 -46L47 37H-47Z',
    diamond: 'M0 -48L38 0L0 48L-38 0Z',
    star: poly(5, 50, -90, 21),
    heart: 'M0 43C-28 21 -47 3 -47 -17C-47 -45 -12 -48 0 -22C12 -48 47 -45 47 -17C47 3 28 21 0 43Z',
    hexagon: poly(6, 46, 0),
    cross: 'M-15 -45H15V-15H45V15H15V45H-15V15H-45V-15H-15Z',
    moon: 'M16 -44A45 45 0 1 0 40 26A35 35 0 1 1 16 -44Z',
    drop: 'M0 -48C16 -22 33 -6 33 14A33 33 0 0 1 -33 14C-33 -6 -16 -22 0 -48Z',
    flower: PW.range(6, (i) => { const a = (i * Math.PI) / 3, x = Math.cos(a) * 25, y = Math.sin(a) * 25; return `M${(x + 21).toFixed(1)} ${y.toFixed(1)}A21 21 0 1 1 ${(x - 21).toFixed(1)} ${y.toFixed(1)}A21 21 0 1 1 ${(x + 21).toFixed(1)} ${y.toFixed(1)}Z`; }).join(''),
    arrow: 'M0 -48L36 -8H15V46H-15V-8H-36Z',
    flag: 'M-34 -46H42L22 -20L42 6H-20V46H-34Z',
    boot: 'M-32 -44H8V8H36Q44 8 44 18V42H-32Z',
    leaf: 'M-6 48C-46 26 -40 -20 6 -48C40 -22 36 22 -6 48Z',
    house: 'M0 -46L46 -6H34V42H-34V-6H-46Z',
    cloud: 'M-28 30C-54 30 -54 -4 -28 -5C-28 -34 12 -40 18 -14C46 -18 54 30 24 30Z',
    pill: 'M-22 -20H22A20 20 0 0 1 22 20H-22A20 20 0 0 1 -22 -20Z',
    half: 'M-46 20A46 46 0 0 1 46 20Z',
    ell: 'M-34 -45H-4V15H36V45H-34Z',
  };
  /** one cut-out: the shape with a small shadow, so it lies on the sheet like paper */
  PW.cut = (d, color, o = {}) => PW.s('g', { class: 'cut', 'pointer-events': o.dead ? 'none' : undefined },
    o.flat ? null : PW.s('path', { d, fill: '#17323c', opacity: 0.17, transform: `translate(${o.sx ?? 1.6} ${o.sy ?? 2.8})`, 'fill-rule': o.rule }),
    PW.s('path', { d, fill: PW.color(color), 'fill-rule': o.rule, stroke: o.stroke, 'stroke-width': o.width, 'stroke-linejoin': 'round' }));
  /** the light always comes from above left: when a thing is turned, its shadow must fall to the other side of the thing */
  PW.light = (turn, o = {}) => { const a = (-turn * Math.PI) / 180, x = o.sx ?? 1.6, y = o.sy ?? 2.8; return { ...o, sx: +(x * Math.cos(a) - y * Math.sin(a)).toFixed(2), sy: +(x * Math.sin(a) + y * Math.cos(a)).toFixed(2) }; };
  PW.shape = (name, color, x = 0, y = 0, size = 100, turn = 0, o) => PW.g(x, y, size / 100, turn, PW.cut(PW.SHAPES[name], color, turn ? PW.light(turn, o) : o));
  PW.rect = (x, y, w, h, r, color, o = {}) => PW.s('rect', { x, y, width: w, height: h, rx: r, fill: PW.color(color), stroke: o.stroke && PW.color(o.stroke), 'stroke-width': o.width, 'stroke-dasharray': o.dash, opacity: o.opacity, class: o.class });
  PW.line = (d, color = 'ink', width = 4, o = {}) => PW.s('path', { d, fill: 'none', stroke: PW.color(color), 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': o.dash, opacity: o.opacity });
  /** letters and digits */
  PW.text = (t, x, y, size, color = 'ink', o = {}) => PW.s('text', { x, y: y + size * 0.355, 'font-size': size, 'text-anchor': o.anchor || 'middle', fill: PW.color(color), class: 'type', 'font-weight': o.weight || 700 }, String(t));

  /* ------------------------------------------- pictures (js/pictures.js), size x size with the middle at x,y */
  PW.pic = (name, x = 0, y = 0, size = 100, o = {}) => {
    const src = PW.PICTURES && PW.PICTURES[name];
    const e = PW.s('svg', { x: x - size / 2, y: y - size / 2, width: size, height: size, viewBox: '0 0 32 32', class: 'pic', 'data-pic': name });
    if (src) e.innerHTML = src; else e.append(PW.s('rect', { x: 3, y: 3, width: 26, height: 26, rx: 4, fill: '#e33', 'data-lost': name }));
    if (o.flip) return PW.s('g', { transform: `translate(${2 * x} 0) scale(-1 1)` }, e);
    return e;
  };

  /* ------------------------------------------- moving softly */
  PW.ease = {
    inOut: (t) => t * t * (3 - 2 * t),
    out: (t) => 1 - (1 - t) ** 3,
    in: (t) => t * t * t,
    settle: (t) => { const u = t - 1; return 1 + 1.9 * u * u * u + 0.9 * u * u; },          // a very small overshoot
    line: (t) => t,
  };
  /** tests set this to 20 and wait 20 times less */
  PW.speed = 1;
  PW.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------- what the game remembers (only on this device) */
  const KEY = 'paper-worlds';
  const fresh = () => ({ v: 1, age: 0, sound: true, voice: true, kinds: {}, page: null, shelf: [], pages: 0, run: 0 });
  PW.save = fresh();
  PW.load = () => {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* private window or damaged data */ }
    const s = fresh();
    if (d && typeof d === 'object' && d.v === 1) {
      if (Number.isInteger(d.age) && d.age >= 4 && d.age <= 10) s.age = d.age;
      s.sound = d.sound !== false; s.voice = d.voice !== false;
      if (Number.isInteger(d.pages) && d.pages >= 0) s.pages = d.pages;
      if (Number.isInteger(d.run)) s.run = PW.clamp(d.run, -99, 99);
      if (d.kinds && typeof d.kinds === 'object') for (const id in PW.kinds) {
        const k = d.kinds[id];
        if (k && typeof k === 'object') s.kinds[id] = { at: PW.clamp(+k.at || 1, 1, 10), best: PW.clamp(Math.round(+k.best) || 0, 0, 10), n: Math.max(0, Math.round(+k.n) || 0), last: Math.max(0, +k.last || 0), seen: k.seen | 0 };
      }
      const page = (p) => p && typeof p === 'object' && (PW.worldOrder || [p.world]).includes(p.world) && Array.isArray(p.got) ? { world: p.world, book: Math.max(0, p.book | 0), got: p.got.slice(0, 10).map((g) => (g ? 1 : 0)), plan: Array.isArray(p.plan) ? p.plan.filter((x) => typeof x === 'string') : [], art: PW.goodArt(p.art), pic: typeof p.pic === 'string' && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(p.pic) && p.pic.length < 60000 ? p.pic : null } : null;
      s.page = page(d.page);
      if (Array.isArray(d.shelf)) s.shelf = d.shelf.map(page).filter(Boolean).slice(-400);
    }
    PW.save = s;
    return s;
  };
  let worked = false;
  PW.keep = () => {
    const put = () => { localStorage.setItem(KEY, JSON.stringify(PW.save)); worked = true; }, books = PW.save.shelf;
    try { put(); } catch (e) {
      if (!worked) return;                                                        // a private window: the game goes on without saving
      // full after very many books: the oldest ones give their photo away (it is taken again when the book is opened), at last whole books go
      while (books.length) {
        const old = books.filter((p) => p.pic).slice(0, 10); if (old.length) for (const p of old) delete p.pic; else books.splice(0, 5);
        try { put(); return; } catch (e2) { /* still too much */ }
      }
    }
  };
  PW.forget = () => { PW.save = fresh(); try { localStorage.removeItem(KEY); } catch (e) { /* nothing to do */ } };
  /** a drawing is a list of strokes and stamps, see js/puzzles/make.js; anything else is thrown away */
  PW.goodArt = (a) => (a && typeof a === 'object' && Array.isArray(a.marks) && a.marks.length < 4000 ? a : null);
}(globalThis.PW = globalThis.PW || {}));

/*
 * The gift for devices that cannot draw 3-D (no WebGL): the same page as a flat paper picture.
 * It has the same functions as js/worlds/paper3d.js, so the game does not notice any difference.
 */
(function (PW) {
  'use strict';
  const { s, g } = PW;
  /* ten things for every world; the fifth is always the picture that the child has made */
  const THINGS = {
    meadow: ['deciduous-tree', 'house-with-garden', 'sun', 'rainbow', '', 'cow', 'tractor', 'sunflower', 'sheep', 'horse'],
    sea: ['desert-island', 'sailboat', 'sun', 'cloud', '', 'spouting-whale', 'dolphin', 'octopus', 'tropical-fish', 'ship'],
    forest: ['evergreen-tree', 'deciduous-tree', 'sun', 'owl', '', 'deer', 'fox', 'mushroom', 'hedgehog', 'bear'],
    snow: ['evergreen-tree', 'snow-capped-mountain', 'snowflake', 'cloud-with-snow', '', 'snowman', 'penguin', 'sled', 'polar-bear', 'house'],
    town: ['office-building', 'church', 'airplane', 'balloon', '', 'bus', 'bicycle', 'dog', 'fountain', 'automobile'],
    space: ['ringed-planet', 'full-moon', 'glowing-star', 'comet', '', 'rocket', 'flying-saucer', 'satellite', 'alien-monster', 'robot'],
    savanna: ['palm-tree', 'deciduous-tree', 'sun', 'eagle', '', 'elephant', 'giraffe', 'lion', 'zebra', 'rhinoceros'],
    castle: ['castle', 'mountain', 'sun', 'dragon', '', 'crown', 'horse', 'princess', 'fire', 'unicorn'],
  };
  const PLACE = [[24, 38, 28], [97, 38, 28], [48, 16, 15], [76, 17, 15], [60, 42, 22], [14, 60, 22], [106, 60, 22], [36, 66, 20], [84, 67, 20], [60, 67, 22]];
  const start3d = PW.world.start;

  function flat(canvas) {
    const box = s('svg', { viewBox: '0 0 120 84', preserveAspectRatio: 'xMidYMid meet', class: 'flatworld' }); canvas.replaceWith(box); box.id = 'world';
    let book = null, layer, dark, now = 0;
    const during = (ms, fn) => new Promise((ok) => { const t0 = performance.now(), me = book, step = (t) => { if (book !== me) return ok(); const k = Math.min(1, ((t - t0) * PW.speed) / ms); fn(k); if (k < 1) requestAnimationFrame(step); else ok(); }; requestAnimationFrame(step); });
    const put = (i, k) => { const [x, y, size] = PLACE[i], e = book.pieces[i]; e.setAttribute('transform', `translate(${x} ${y + size / 2}) scale(${Math.max(0.001, k)}) translate(0 ${-size / 2})`); };
    function piece(i, gold) {
      const [, , size] = PLACE[i], name = THINGS[book.name][i], e = g(0, 0, 1, 0); book.pieces[i] = e; layer.append(e);
      if (name) e.append(PW.pic(name, 0, 0, size));
      else e.append(s('path', { d: `M${-size * 0.3} ${size * 0.72}L0 0L${size * 0.3} ${size * 0.72}`, fill: 'none', stroke: '#a8763f', 'stroke-width': 1.4 }), s('rect', { x: -size / 2 - 1, y: -size / 2 - 1, width: size + 2, height: size + 2, fill: '#fff' }), s('image', { x: -size / 2, y: -size / 2, width: size, height: size, href: book.art || '' }));
      if (gold) e.append(PW.shape('star', 'yellow', size * 0.42, -size * 0.42, 7));
      put(i, 0); return e;
    }
    const night = (k) => { now = k; dark.setAttribute('opacity', 0.62 * k); };
    const W = PW.world = {
      start: () => true, ready: false, set still(n) {}, calls: 0, view: {}, get book() { return book; },
      open(o) {
        const def = PW.worlds[o.world]; book = { name: o.world, pieces: [], art: o.art ? o.art.toDataURL() : '' }; layer = s('g', {});
        dark = s('g', { 'pointer-events': 'none' }, s('rect', { x: 3, y: 3, width: 114, height: 78, rx: 2, fill: '#101f48' }), PW.range(16, (i) => s('circle', { cx: 8 + ((i * 37) % 104), cy: 6 + ((i * 23) % 34), r: 0.5, fill: '#fff' })));
        box.replaceChildren(s('rect', { x: 1, y: 2, width: 118, height: 81, rx: 3, fill: '#c4472f' }), s('rect', { x: 3, y: 3, width: 114, height: 78, rx: 2, fill: def.sky || '#cfe6ea' }), s('path', { d: 'M3 48Q32 41 60 47T117 46V79Q117 81 115 81H5Q3 81 3 79Z', fill: def.ground || '#7fb85a' }), layer, dark);
        for (let i = 0; i < (o.got || 0); i++) { piece(i, o.gold && o.gold[i]); put(i, 1); } night(o.evening ? 1 : 0);
      },
      close() { book = null; box.replaceChildren(); }, resize() {}, sleep() {}, redraw() {},
      art(c) { if (book) book.art = c.toDataURL(); },
      async rise(i, gold) { if (!book) return; piece(i, gold); PW.audio.play('fold'); await during(1500, (t) => put(i, PW.ease.settle(t))); await during(500, () => {}); },
      async evening(on, ms = 3200) { if (!book) return; const a = now; await during(ms, (t) => night(PW.lerp(a, on ? 1 : 0, t))); },
      turn() {}, done: () => Promise.resolve(), photo: () => '',
      pick(x, y) { if (!book) return null; for (let i = 9; i >= 0; i--) { const e = book.pieces[i]; if (!e) continue; const r = e.getBoundingClientRect(); if (x > r.left && x < r.right && y > r.top && y < r.bottom) return { i }; } return null; },
      async act(P) { if (!P || P.busy || !book) return; P.busy = true; PW.audio.play('fold', 0.5); await during(500, (t) => put(P.i, 1 + 0.12 * Math.sin(t * Math.PI))); },
    };
    return W;
  }
  PW.world.start = (canvas) => { if (start3d(canvas) !== false) return true; flat(canvas); return false; };
}(globalThis.PW = globalThis.PW || {}));

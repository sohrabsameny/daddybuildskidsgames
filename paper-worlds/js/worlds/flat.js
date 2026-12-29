/*
 * The gift for devices that cannot draw 3-D (no WebGL): the same page as a flat paper picture.
 * It has the same functions as js/worlds/paper3d.js, so the game does not notice any difference.
 * The shelf shows such a picture too, as long as there is no photo of a book.
 */
(function (PW) {
  'use strict';
  const { s, g } = PW;
  /* ten things for every world; the fifth is always the picture that the child has made */
  const THINGS = {
    meadow: ['deciduous-tree', 'house-with-garden', 'sun', 'rainbow', '', 'cow', 'tractor', 'sunflower', 'ewe', 'horse'],
    sea: ['desert-island', 'sailboat', 'sun', 'cloud', '', 'spouting-whale', 'dolphin', 'octopus', 'tropical-fish', 'ship'],
    forest: ['evergreen-tree', 'deciduous-tree', 'sun', 'owl', '', 'deer', 'fox', 'mushroom', 'hedgehog', 'bear'],
    snow: ['evergreen-tree', 'snow-capped-mountain', 'snowflake', 'cloud-with-snow', '', 'snowman', 'penguin', 'sled', 'polar-bear', 'house'],
    town: ['office-building', 'church', 'airplane', 'balloon', '', 'bus', 'bicycle', 'dog', 'fountain', 'automobile'],
    space: ['ringed-planet', 'full-moon', 'glowing-star', 'comet', '', 'rocket', 'flying-saucer', 'satellite', 'alien-monster', 'robot'],
    savanna: ['palm-tree', 'deciduous-tree', 'sun', 'eagle', '', 'elephant', 'giraffe', 'lion', 'zebra', 'rhinoceros'],
    castle: ['castle', 'mountain', 'sun', 'dragon', '', 'crown', 'horse', 'princess', 'fire', 'unicorn'],
  };
  const PLACE = [[24, 38, 28], [97, 38, 28], [48, 16, 15], [76, 17, 15], [60, 42, 22], [14, 60, 22], [106, 60, 22], [36, 66, 20], [84, 67, 20], [60, 67, 22]];

  /** draws the page of one world into an svg: cover, sky, ground, a string of lanterns. The ten things come one by one with piece() */
  function page(svg, name, art) {
    const def = PW.worlds[name], pieces = [], suns = [], dark = '#14204d', sheet = (o) => s('rect', { x: 3, y: 3, width: 114, height: 78, rx: 2, ...o });
    // the evening lies behind the things, so that they and the drawing of the child stay bright
    const layer = g(), late = g(0, 0, 1, 0, sheet({ fill: dark, opacity: 0.8 }), PW.range(18, (i) => s('circle', { cx: 8 + ((i * 37) % 104), cy: 13 + ((i * 23) % 28), r: 0.45, fill: '#fff' })), name === 'space' ? null : PW.pic('crescent-moon', 62, 20, 10)), veil = sheet({ fill: dark, 'pointer-events': 'none' });
    const string = PW.range(8, (i) => { const x = 10 + i * 14.3, u = ((x - 3) % 57) / 57; return [x, 4.5 + 16 * u * (1 - u)]; }), glow = g(0, 0, 1, 0, string.map(([x, y]) => PW.range(9, (i) => s('circle', { cx: x, cy: y + 2.2, r: 9.5 - i, fill: '#ffcf6b', opacity: 0.03 + 0.016 * i }))));
    const lamps = g(0, 0, 1, 0, s('path', { d: 'M3 4.5Q31.5 12.5 60 4.5Q88.5 12.5 117 4.5', fill: 'none', stroke: '#8a5a3a', 'stroke-width': 0.5 }), string.map(([x, y]) => s('rect', { x: x - 1.4, y, width: 2.8, height: 4, rx: 1.3, fill: '#f8c545' })));
    svg.replaceChildren(s('rect', { x: 1, y: 2, width: 118, height: 81, rx: 3, fill: '#c4472f' }), sheet({ fill: def.sky || '#cfe6ea' }), s('path', { d: 'M3 48Q32 41 60 47T117 46V79Q117 81 115 81H5Q3 81 3 79Z', fill: def.ground || '#7fb85a' }), late, layer, veil, glow, lamps);
    const put = (i, k) => { const [x, y, size] = PLACE[i]; pieces[i].setAttribute('transform', `translate(${x} ${y + size / 2}) scale(${Math.max(0.001, k)}) translate(0 ${-size / 2})`); };
    const night = (k) => { late.setAttribute('opacity', k); veil.setAttribute('opacity', 0.16 * k); glow.setAttribute('opacity', k); suns.forEach((e) => e.setAttribute('opacity', 1 - k)); }; night(0);
    return {
      name, pieces, put, night, art,
      piece(i, gold, k = 1) {
        const [x, , size] = PLACE[i], thing = THINGS[name][i], e = pieces[i] = g(); layer.append(e); if (thing === 'sun') suns.push(e);
        if (thing) e.append(PW.pic(thing, 0, 0, size));
        else e.append(s('path', { d: `M${-size * 0.3} ${size * 0.72}L0 0L${size * 0.3} ${size * 0.72}`, fill: 'none', stroke: '#a8763f', 'stroke-width': 1.4 }), s('rect', { x: -size / 2 - 1, y: -size / 2 - 1, width: size + 2, height: size + 2, fill: '#fff' }), s('image', { x: -size / 2, y: -size / 2, width: size, height: size, href: this.art || '' }));
        if (gold) e.append(PW.shape('star', 'yellow', size * (x > 60 ? -0.42 : 0.42), -size * 0.42, 7)); put(i, k);
      },
    };
  }
  /** a finished page as a small picture */
  PW.flatBook = (p) => {
    const svg = s('svg', { viewBox: '3 3 114 78', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }), one = page(svg, p.world, p.art && PW.artCanvas(p.art, 96).toDataURL()); p.got.forEach((gold, i) => one.piece(i, gold)); return svg;
  };

  function flat(canvas) {
    const box = s('svg', { viewBox: '0 0 120 84', preserveAspectRatio: 'xMidYMid meet', class: 'flatworld' }); canvas.replaceWith(box); box.id = 'world'; let book = null, now = 0;
    const during = (ms, fn) => new Promise((ok) => { const t0 = performance.now(), me = book, step = (t) => { if (book !== me) return ok(); const k = PW.clamp(((t - t0) * PW.speed) / ms, 0, 1); fn(k); if (k < 1) requestAnimationFrame(step); else ok(); }; requestAnimationFrame(step); });
    const night = (k) => { now = k; book.night(k); };
    return PW.world = {
      start: () => true, ready: false, set still(n) {}, calls: 0, view: {}, get book() { return book; },
      open(o) { book = page(box, o.world, o.art && o.art.toDataURL()); for (let i = 0; i < (o.got || 0); i++) book.piece(i, o.gold && o.gold[i]); night(o.evening ? 1 : 0); },
      close() { book = null; box.replaceChildren(); }, resize() {}, sleep() {}, redraw() {},
      art(c) { if (book) book.art = c.toDataURL(); },
      async rise(i, gold) { if (!book) return; const b = book; b.piece(i, gold, 0); PW.audio.play('fold'); await during(1500, (t) => b.put(i, PW.ease.settle(t))); await during(500, () => {}); },
      async evening(on, ms = 3200) { if (!book) return; const a = now; await during(ms, (t) => night(PW.lerp(a, on ? 1 : 0, t))); },
      turn() {}, done: () => Promise.resolve(), photo: () => '',
      pick(x, y) { if (!book) return null; for (let i = 9; i >= 0; i--) { const e = book.pieces[i]; if (!e) continue; const r = e.getBoundingClientRect(); if (x > r.left && x < r.right && y > r.top && y < r.bottom) return i; } return null; },
      async act(i) { if (i === null || !book || !book.pieces[i]) return; const b = book; PW.audio.play('fold', 0.5); await during(500, (t) => b.put(i, 1 + 0.12 * Math.sin(t * Math.PI))); },
    };
  }

  const start3d = PW.world.start;
  /** the 3-D book. If a device cannot draw it, or if something in it fails later, the flat picture takes its place, so that there is always a gift and always a way on */
  PW.world.start = (canvas) => {
    if (start3d(canvas) === false) { flat(canvas); return false; }
    const W = PW.world, { open, rise, art } = W; let last = null;
    const instead = (got, e) => { console.error(e); try { W.close(); } catch (e2) { /* half a book */ } flat(canvas).open({ ...last, got }); };
    W.open = (o) => { last = o; try { open(o); } catch (e) { instead(o.got, e); } };
    W.art = (c) => { last = { ...last, art: c }; art(c); };
    W.rise = async (i, gold) => { try { await rise(i, gold); } catch (e) { instead(i, e); await PW.world.rise(i, gold); } };
    return true;
  };
}(globalThis.PW = globalThis.PW || {}));

/*
 * The effects engine: a full-screen canvas, a small drawing kit (K) and a list
 * of effects. Every effect lives in js/effects/*.js and looks like this:
 *
 *   FX.add({
 *     name: 'star-pop',          // unique
 *     sfx: 'sparkle',            // a sound from js/audio.js
 *     time: 1.8,                 // seconds
 *     make(c) {                  // called once, when the letter was typed
 *       const stars = c.many(40, () => ({ way: K.rand(0, K.TAU), far: K.rand(10, 60), color: K.pick(K.colors) }));
 *       return (g, t, p) => {    // paints one picture, about 60 times a second; g is the canvas
 *         for (const s of stars) {
 *           g.fillStyle = s.color;
 *           K.star(g, c.x + Math.cos(s.way) * s.far * p * c.u, c.y + Math.sin(s.way) * s.far * p * c.u, 5 * (1 - p) * c.u);
 *           g.fill();
 *         }
 *       };
 *     },
 *   });
 *
 * t is the time in seconds, p runs from 0 to 1 (a fourth one, dt, is the time since the last picture).
 *
 * c: W H  screen size | x y  middle of the typed letter | s  its height
 *    floor  the ground the letters stand on | u  1% of the shorter screen side
 *    ch  the letter | color  its colour | hue  a random hue
 *    many(n, fn)  array of n things, fewer on slow computers | sound(name, delay)
 *
 * big: true marks an effect that moves the whole screen; people who asked for less motion do not get it.
 *
 * FX.addShow({ ... }) adds a big show for a finished word (js/effects/shows-*.js). It is written the same
 * way, but x y s are the middle and the size of the big picture, floor is the top of the word below it, and
 *    pics  the loaded pictures of the word | word  the word
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  let seed = (Date.now() ^ (Math.random() * 2 ** 31)) >>> 0;
  const rnd = () => {                       // small seeded generator, so tests can repeat a picture
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------------------------------------------------------------- the kit */
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const K = {
    TAU, rnd, clamp,
    rand: (a, b) => a + (b - a) * rnd(),
    int: (a, b) => Math.floor(a + (b - a + 1) * rnd()),
    pick: (list) => list[Math.floor(rnd() * list.length)],
    chance: (q) => rnd() < q,
    shuffle(list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    lerp: (a, b, t) => a + (b - a) * t,
    /** how far t is on its way from a to b, 0..1 */
    span: (t, a, b) => clamp((t - a) / (b - a)),
    /** 0 -> 1 -> 0 while p runs 0..1; i and o are the parts used for fading in and out */
    fade: (p, i = 0.1, o = 0.35) => Math.min(clamp(p / i), clamp((1 - p) / o)),
    /** smooth random-looking wave, -1..1 */
    wave: (x) => (Math.sin(x) + Math.sin(x * 2.17 + 1.3) * 0.6 + Math.sin(x * 0.61 + 4.1) * 0.8) / 2.4,
    ease: {
      in: (t) => t * t * t,
      out: (t) => 1 - (1 - t) ** 3,
      inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      sine: (t) => 0.5 - Math.cos(Math.PI * t) / 2,
      back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
      elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
      bounce(t) {
        const n = 7.5625, d = 2.75;
        if (t < 1 / d) return n * t * t;
        if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
        if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
        return n * (t -= 2.625 / d) * t + 0.984375;
      },
    },
    colors: ['#ff4d6d', '#ff8c1a', '#ffd23f', '#6be36b', '#2fd3e8', '#4f9dff', '#ff7ac6', '#ffffff'],
    hsl: (h, s = 95, l = 62, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`,
    /** simple perspective: x y z around the origin -> [screen x, screen y, scale]; z towards you is positive */
    p3: (x, y, z, dist = 900) => { const k = dist / Math.max(60, dist - z); return [x * k, y * k, k]; },

    /* paths: they only build the path, you call g.fill() or g.stroke() */
    circle(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); },
    poly(g, x, y, r, n = 6, rot = 0) { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot - Math.PI / 2 + (i / n) * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); },
    star(g, x, y, r, n = 5, inner = 0.48, rot = 0) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + (i / n) * Math.PI, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); },
    heart(g, x, y, r, rot = 0) {
      const c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + (a * c - b * s) * r, y + (a * s + b * c) * r];
      g.beginPath(); g.moveTo(...P(0, 0.95));
      g.bezierCurveTo(...P(-1.5, -0.1), ...P(-0.85, -1.25), ...P(0, -0.45));
      g.bezierCurveTo(...P(0.85, -1.25), ...P(1.5, -0.1), ...P(0, 0.95)); g.closePath();
    },
    flower(g, x, y, r, n = 6, rot = 0) { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, px = x + Math.cos(a) * r * 0.55, py = y + Math.sin(a) * r * 0.55; g.moveTo(px + r * 0.42, py); g.arc(px, py, r * 0.42, 0, TAU); } },
    drop(g, x, y, r, rot = 0) {
      const c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + (a * c - b * s) * r, y + (a * s + b * c) * r];
      g.beginPath(); g.moveTo(...P(0, -1.5)); g.bezierCurveTo(...P(0.5, -0.6), ...P(1, -0.2), ...P(1, 0.25)); g.bezierCurveTo(...P(1, 1.25), ...P(-1, 1.25), ...P(-1, 0.25)); g.bezierCurveTo(...P(-1, -0.2), ...P(-0.5, -0.6), ...P(0, -1.5)); g.closePath();
    },
    leaf(g, x, y, r, rot = 0) {
      const c = Math.cos(rot), s = Math.sin(rot), P = (a, b) => [x + (a * c - b * s) * r, y + (a * s + b * c) * r];
      g.beginPath(); g.moveTo(...P(-1, 0)); g.quadraticCurveTo(...P(0, -0.85), ...P(1, 0)); g.quadraticCurveTo(...P(0, 0.85), ...P(-1, 0)); g.closePath();
    },
    cloud(g, x, y, r) { g.beginPath(); for (const [a, b, q] of [[-0.75, 0.15, 0.42], [-0.3, -0.18, 0.56], [0.28, -0.25, 0.62], [0.8, 0.12, 0.44], [0.05, 0.18, 0.5]]) { g.moveTo(x + (a + q) * r, y + b * r); g.arc(x + a * r, y + b * r, q * r, 0, TAU); } },
    bolt(g, x, y, r, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot); g.beginPath(); for (const [a, b] of [[0.15, -1], [-0.5, 0.15], [-0.05, 0.15], [-0.2, 1], [0.5, -0.2], [0.05, -0.2]]) g.lineTo(x + (a * c - b * s) * r, y + (a * s + b * c) * r); g.closePath(); },
    box(g, x, y, w, h, r = 0) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); },

    /** soft light (adds up like real light). Very cheap, use it instead of shadowBlur. */
    glow(g, x, y, r, color = '#fff', alpha = 1) {
      if (r <= 0 || alpha <= 0) return;
      const op = g.globalCompositeOperation, al = g.globalAlpha;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * clamp(alpha);
      g.drawImage(cached('glow' + color, 128, (q) => {
        const d = q.createRadialGradient(64, 64, 0, 64, 64, 64);
        d.addColorStop(0, color); d.addColorStop(0.25, color); d.addColorStop(1, 'rgba(0,0,0,0)');
        q.globalAlpha = 1; q.fillStyle = d; q.fillRect(0, 0, 128, 128);
        // soften: a bright heart and a long tail
        q.globalCompositeOperation = 'destination-in';
        const m = q.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (let i = 0; i <= 10; i++) m.addColorStop(i / 10, `rgba(0,0,0,${(1 - i / 10) ** 2.2})`);
        q.fillStyle = m; q.fillRect(0, 0, 128, 128);
      }), x - r, y - r, r * 2, r * 2);
      g.globalCompositeOperation = op; g.globalAlpha = al;
    },
    /** glossy toy ball */
    ball(g, x, y, r, color = '#ff4d6d', alpha = 1) {
      if (r <= 0 || alpha <= 0) return;
      const al = g.globalAlpha; g.globalAlpha = al * clamp(alpha);
      g.drawImage(cached('ball' + color, 128, (q) => {
        q.beginPath(); q.arc(64, 64, 62, 0, TAU); q.fillStyle = color; q.fill(); q.clip();
        let d = q.createRadialGradient(78, 40, 8, 64, 64, 74);
        d.addColorStop(0, 'rgba(255,255,255,.55)'); d.addColorStop(0.35, 'rgba(255,255,255,.08)'); d.addColorStop(0.7, 'rgba(40,0,60,0)'); d.addColorStop(1, 'rgba(40,0,60,.38)');
        q.fillStyle = d; q.fillRect(0, 0, 128, 128);
        d = q.createRadialGradient(56, 122, 2, 56, 122, 46); d.addColorStop(0, 'rgba(255,190,220,.45)'); d.addColorStop(1, 'rgba(255,190,220,0)');
        q.fillStyle = d; q.fillRect(0, 0, 128, 128);
        q.beginPath(); q.ellipse(84, 34, 15, 9, 0.6, 0, TAU); q.fillStyle = 'rgba(255,255,255,.8)'; q.fill();
      }), x - r, y - r, r * 2, r * 2);
      g.globalAlpha = al;
    },
    /** a glossy capital letter, the same look as the letters of the word. size = height of the letter box */
    letter(g, ch, x, y, size, color = '#ffd23f', o = {}) {
      const alpha = o.alpha === undefined ? 1 : o.alpha; if (size <= 0 || alpha <= 0) return;
      const fine = size * 1.2 * scale > 300;                    // as large as in the word: painted with more pixels, so that it stays sharp
      const im = cached('letter' + ch + color + FX.toy + fine, fine ? 640 : 256, (q) => (FX.toy ? toyLetter : flatLetter)(q, ch, color));
      const al = g.globalAlpha; g.save(); g.globalAlpha = al * clamp(alpha); g.translate(x, y); if (o.rot) g.rotate(o.rot);
      g.scale(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy); g.drawImage(im, -size * 0.6, -size * 0.6, size * 1.2, size * 1.2); g.restore();
    },
    font: (px) => `700 ${px}px Letters, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`,
    /** a small glossy picture from img/fx/ (see FX.sprites for the names) */
    sprite(g, name, x, y, size, o = {}) { K.pic(g, sprites[name], x, y, size, o); },
    /** any picture: o = { rot, alpha, flip, sx, sy } */
    pic(g, im, x, y, size, o = {}) {
      const alpha = o.alpha === undefined ? 1 : o.alpha; if (!im || !im.naturalWidth || size <= 0 || alpha <= 0) return;
      const al = g.globalAlpha; g.globalAlpha = al * clamp(alpha);
      if (!o.rot && !o.flip && o.sx === undefined && o.sy === undefined) g.drawImage(im, x - size / 2, y - size / 2, size, size);
      else { g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); g.scale((o.flip ? -1 : 1) * (o.sx === undefined ? 1 : o.sx), o.sy === undefined ? 1 : o.sy); g.drawImage(im, -size / 2, -size / 2, size, size); g.restore(); }
      g.globalAlpha = al;
    },
    /** gently shakes the stage (skipped for people who asked for less motion) */
    shake(px = 6, sec = 0.4) { if (!FX.calm) { shake.px = px; shake.t = shake.d = sec; } },
    shade: (c, k) => shade(c, k),
  };
  function shade(hex, k) {                  // k < 0 darker, k > 0 lighter; hex colours only
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  /** one letter of the word in the middle of a square canvas (which is 1.2 x as wide as the font size) */
  function write(q, font, ch, dx = 0, dy = 0) {
    const n = q.canvas.width, em = n / 1.2;
    q.font = `700 ${em}px ${font}`; q.textAlign = 'center'; q.fillText(ch, n / 2 + dx * em, n / 2 + (0.35 + dy) * em);
  }
  /** the thick lacquered letter: the yellow one of the colour font, dyed in another colour with its light and shade kept */
  function toyLetter(q, ch, color) {
    const n = q.canvas.width, layer = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d'); };
    const mix = (to, how, paint, alpha = 1) => {
      to.globalCompositeOperation = how; to.globalAlpha = alpha;
      if (typeof paint === 'string') { to.fillStyle = paint; to.fillRect(0, 0, n, n); } else to.drawImage(paint.canvas, 0, 0);
    };
    const gold = layer(), shine = layer(); write(gold, '"Letters Toy"', ch);
    mix(q, 'source-over', gold); if (/^#ffd[26]3/i.test(color)) return;
    mix(q, 'color', '#fff'); mix(q, 'multiply', color); mix(q, 'color-dodge', '#292929'); mix(q, 'saturation', color, 0.5); mix(q, 'destination-in', gold);
    mix(shine, 'source-over', gold); mix(shine, 'color', '#fff'); mix(shine, 'color-burn', '#333'); mix(shine, 'destination-in', gold);
    mix(q, 'screen', shine, 0.9); mix(q, 'destination-in', gold);
  }
  /** the same for browsers without colour fonts: a stepped edge, like the text-shadow in css/game.css */
  function flatLetter(q, ch, color) {
    const font = K.font(1).slice(8);
    q.fillStyle = color; for (let i = 8; i > 0; i--) write(q, font, ch, -0.006 * i, 0.007 * i);
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(70,0,40,.5)'; q.fillRect(0, 0, q.canvas.width, q.canvas.width);
    q.globalCompositeOperation = 'source-over'; q.fillStyle = 'rgba(255,255,255,.8)'; write(q, font, ch, 0.012, -0.012);
    q.fillStyle = color; write(q, font, ch);
  }

  /** paints something only once and keeps the picture; when there are too many, the one that was not used for the longest time goes */
  const small = new Map(), large = new Map();
  function cached(key, size, paint) {
    const store = size > 256 ? large : small, most = size > 256 ? 16 : 400;
    let c = store.get(key);
    if (c) store.delete(key);
    else { if (store.size >= most) store.delete(store.keys().next().value); c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d')); }
    store.set(key, c); return c;
  }

  /** the small pictures in img/fx/ */
  const PICTURES = `automobile baby-chick banana candy carousel-horse cat-face cherries clown-face cookie crab crown cupcake
    dog-face dolphin doughnut dragon drum duck elephant frog gem-stone giraffe glowing-star grapes guitar
    hamster hatching-chick kangaroo kick-scooter koala lion locomotive lollipop monkey mushroom owl panda
    penguin pineapple rabbit-face red-apple robot rocket sailboat snail soccer-ball strawberry sun-with-face
    t-rex tangerine teddy-bear tiger-face trumpet turtle unicorn watermelon wrapped-gift yo-yo`.split(/\s+/);

  /* ------------------------------------------------------------- the engine */
  const effects = [], shows = [], byName = {}, sprites = {}, shake = { px: 0, t: 0, d: 1 };
  let canvas, g, W = 1, H = 1, scale = 1, running = [], raf = 0, last = 0, slow = 0, bag = [], showBag = [];

  const FX = {
    K, sprites, effects, shows,
    calm: false,                            // true: skip effects marked big: true (reduced motion)
    toy: false,                             // true: the browser knows colour fonts, so K.letter can use the lacquered letters
    quality: 1,                             // goes down by itself on slow computers
    manual: false,                          // tests drive the clock themselves with FX.step()
    onSound: () => {},
    onBusy: () => {},                       // told true when an effect starts, false when the last one is nearly over
    add(e) { check(e); effects.push(e); },
    addShow(e) { check(e); shows.push(e); },
    seed(n) { seed = n >>> 0; bag = []; showBag = []; },
    get busy() { return running.length > 0; },

    init(el) { canvas = el; g = canvas.getContext('2d'); FX.resize(); addEventListener('resize', FX.resize); },
    resize() {
      W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
      const most = FX.quality < 0.7 ? 1.1e6 : 2.8e6;          // never more pixels than a modest computer can fill
      scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (W * H)));
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    },
    /** load the small pictures used by the effects */
    loadSprites(dir, names = PICTURES) { for (const n of names) { const i = new Image(); i.src = dir + n + '.webp'; sprites[n] = i; } },

    /** plays one effect; without a name the next one from a shuffled deck, so nothing repeats until all were shown */
    play(name, at = {}) {
      let e = name && byName[name];
      if (!e) { if (!bag.length) bag = K.shuffle(FX.calm ? effects.filter((q) => !q.big) : effects); e = bag.pop(); }
      return start(e, at);
    },
    /** the big picture party when a word is finished; at.pics are the loaded pictures. Nothing for people who asked for less motion */
    show(name, at = {}) {
      let e = name && byName[name];
      if (!e) { if (FX.calm) return undefined; if (!showBag.length) showBag = K.shuffle(shows); e = showBag.pop(); }
      return e && start(e, at);
    },
    /** everything still running hurries to its end */
    hurry(k = 3) { for (const r of running) rush(r, k); },
    clear() { for (const r of running) bye(r); running = []; tell(); if (g) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); } },
    step,
  };

  function check(e) {
    if (!e.name || typeof e.make !== 'function' || !(e.time > 0)) throw new Error('effect needs name, time and make(): ' + (e && e.name));
    if (byName[e.name]) throw new Error('two effects are called ' + e.name);
    byName[e.name] = e;
  }
  function start(e, at) {
    const c = {
      W, H, u: Math.min(W, H) / 100, x: W / 2, y: H / 2, s: Math.min(W, H) * 0.3, ch: 'A', color: '#f0586a', pics: [],
      hue: rnd() * 360, ...at,
      many: (n, fn) => Array.from({ length: Math.max(1, Math.round(n * FX.quality)) }, (_, i) => fn(i)),
      sound: (n, delay = 0) => FX.onSound(n, delay),
    };
    if (c.floor === undefined) c.floor = c.y + c.s * 0.38;
    let draw;
    try { draw = e.make(c); } catch (err) { console.error('effect ' + e.name, err); return e; }
    const live = running.filter((r) => r.rate === 1 && !r.show);
    if (live.length >= 2) rush(live[0], 2.6);                 // fast typing: older effects make room
    if (running.length >= 5) bye(running.splice(running.findIndex((r) => !r.show), 1)[0]);     // never the big show
    const r = { e, c, draw, t: 0, rate: 1, show: shows.includes(e), el: null };
    if (e.hide && at.el) { r.el = at.el; r.el.style.opacity = 0; }     // the effect draws the letter itself for a while
    running.push(r); tell();
    if (e.sfx) FX.onSound(e.sfx, 0);
    if (!raf && !FX.manual) { last = 0; raf = requestAnimationFrame(frame); }
    return e;
  }
  /** plays the rest of an effect k times as fast; on a very slow computer it is cut off when it should have been over */
  function rush(r, k) { if (k > r.rate) { r.rate = k; r.left = (r.e.time - r.t) / k + 0.3; } }
  let told = false;
  function tell() { const b = running.some((r) => r.t < r.e.time * 0.85); if (b !== told) { told = b; FX.onBusy(b); } }
  function bye(r) { if (r.el) { r.el.style.opacity = ''; r.el = null; } }

  function frame(now) {
    const dt = last ? (now - last) / 1000 : 1 / 60; last = now;
    slow += ((dt > 0.037 ? 1 : 0) - slow) * Math.min(0.4, dt * 1.8);            // (30 pictures a second are fine: some tablets do that to save power)
    if (slow > 0.6 && FX.quality > 0.5) { FX.quality = FX.quality > 0.7 ? 0.65 : 0.45; slow = 0; FX.resize(); }     // slow for a while? draw fewer things on fewer pixels
    step(Math.min(dt, 0.1), dt);
    raf = running.length || shake.t > 0 ? requestAnimationFrame(frame) : 0;
  }
  /** draws the next picture: dt = how far the effects move on, real = the time that has really passed (both in seconds) */
  function step(dt, real = dt) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    running = running.filter((r) => {
      r.t += dt * r.rate; const p = r.t / r.e.time;
      if (r.el && r.t >= r.e.hide) bye(r);
      if (r.left !== undefined) r.left -= real;
      if (p >= 1 || r.left <= 0) { bye(r); return false; }
      g.save(); g.setTransform(scale, 0, 0, scale, 0, 0); g.lineCap = g.lineJoin = 'round';
      try { r.draw(g, r.t, p, dt * r.rate); } catch (err) { console.error('effect ' + r.e.name, err); g.restore(); bye(r); return false; }
      g.restore(); return true;
    });
    tell();
    if (shake.t > 0) {
      shake.t -= dt; const k = Math.max(0, shake.t / shake.d) * shake.px, el = canvas.parentElement;
      el.style.transform = shake.t > 0 ? `translate(${(Math.sin(shake.t * 61) * k).toFixed(1)}px,${(Math.cos(shake.t * 47) * k).toFixed(1)}px)` : '';
    }
  }

  window.FX = FX; window.K = K;
})();

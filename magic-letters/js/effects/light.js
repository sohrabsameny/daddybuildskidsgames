/*
 * Light and night sky: fireworks, sun rays, comets, northern lights, lanterns ...
 *
 * Soft light is slow to paint, so the helpers on top paint a few small pictures
 * once (a star, a glint, a beam of light) and the effects only move them around.
 */
(function () {
  'use strict';

  const { TAU, clamp, lerp, span } = K, E = K.ease;

  /* ---------------------------------------------------------------- helpers */
  const shelf = {}, pen = document.createElement('canvas').getContext('2d');
  /** a small picture (or a gradient) that is made once and then kept */
  function keep(name, make) { return shelf[name] || (shelf[name] = make()); }
  function art(name, w, h, paint) {
    return keep(name, () => {
      const im = document.createElement('canvas'); im.width = w; im.height = h; paint(im.getContext('2d'), w, h); return im;
    });
  }
  /** draws such a picture with its middle at x, y */
  function put(g, im, x, y, w, h = w, rot = 0, alpha = 1) {
    if (alpha <= 0.004 || w <= 0 || h <= 0) return;
    const al = g.globalAlpha; g.globalAlpha = al * clamp(alpha);
    if (!rot) g.drawImage(im, x - w / 2, y - h / 2, w, h);
    else { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); }
    g.globalAlpha = al;
  }
  /** a gradient with its colours: blend(gradient, 0, 'red', 0.5, 'white', 1, 'blue') */
  function blend(d, ...stops) { for (let i = 0; i < stops.length; i += 2) d.addColorStop(stops[i], stops[i + 1]); return d; }
  /** everything painted inside adds up like real light */
  function shine(g, paint) {
    const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; paint(); g.globalCompositeOperation = op;
  }
  /** a hex colour that lets a part of the stage through */
  function tint(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

  /** the evening falls (k = 1) and goes away again (k = 0). The keys below the stage stay brighter: the next one is already wanted */
  function night(g, c, k) {
    if (k <= 0) return;
    const edge = c.el ? clamp(Math.round((c.floor + c.s * 0.12) / c.H * 50) / 50, 0, 0.9) : 0.9;      // where the stage ends, 0..1
    const low = c.el ? 0.2 : 0.45;                                               // how dark it gets below
    const dark = art('night' + edge + low, 2, 200, (q) => {
      q.fillStyle = blend(q.createLinearGradient(0, 0, 0, 200), edge, 'rgba(6,20,40,.45)', edge + 0.08, `rgba(6,20,40,${low})`);
      q.fillRect(0, 0, 2, 200);
    });
    put(g, dark, c.W / 2, c.H / 2, c.W, c.H, 0, k);
  }

  /** the typed letter while the real one hides. It stands on its feet: lift = how high it jumps, sx sy = squash */
  function hero(g, c, t, until, o = {}) {
    if (t >= until) return;
    // in the party there is no real letter: it comes and goes
    const k = c.el ? 1 : E.out(span(t, 0, 0.15)) * E.out(span(until - t, 0, 0.2));
    const sx = (o.sx || 1) * k, sy = (o.sy || 1) * k, y = c.y + c.s * 0.35 * (1 - sy) - (o.lift || 0);
    K.letter(g, c.ch, c.x + (o.dx || 0), y, c.s, c.color, { rot: o.rot, sx, sy, alpha: o.alpha });
  }

  /** coloured light falls on the real letter: the same shape laid over it */
  function lit(g, c, color, alpha) { if (alpha > 0) shine(g, () => K.letter(g, c.ch, c.x, c.y, c.s, color, { alpha })); }

  /** a chunky toy star, light on the upper right, shade on the lower left */
  function star(g, x, y, r, color, rot = 0, alpha = 1) {
    const im = art('star' + color, 128, 128, (q) => {
      const body = (dx, dy, col) => {
        K.star(q, 64 + dx, 66 + dy, 42, 5, 0.56); q.fillStyle = q.strokeStyle = col; q.lineWidth = 18; q.fill(); q.stroke();
      };
      q.lineJoin = 'round'; body(-3, 5, K.shade(color, -0.42)); body(0, 0, color); q.globalCompositeOperation = 'source-atop';
      q.fillStyle = blend(
        q.createLinearGradient(96, 14, 40, 122),
        0, 'rgba(255,255,255,.8)', 0.45, 'rgba(255,255,255,.08)', 0.6, 'rgba(120,0,60,0)', 1, 'rgba(120,0,60,.3)'
      );
      q.fillRect(0, 0, 128, 128);
      q.beginPath(); q.ellipse(74, 38, 11, 5.5, 1.15, 0, TAU); q.fillStyle = 'rgba(255,255,255,.85)'; q.fill();
    });
    put(g, im, x, y, r * 2.4, r * 2.4, rot, alpha);
  }

  /** a glint: four sharp points of light around a white heart */
  function glint(g, x, y, r, color = '#ffffff', alpha = 1, rot = 0) {
    const im = art('glint' + color, 128, 128, (q) => {
      const spike = (R, w) => {
        q.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8, d = i % 2 ? w : R; q.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); }
        q.closePath(); q.fill();
      };
      q.fillStyle = blend(
        q.createRadialGradient(64, 64, 0, 64, 64, 50), 0, tint(color, 0.75), 0.35, tint(color, 0.22), 1, tint(color, 0)
      );
      q.fillRect(0, 0, 128, 128);
      q.fillStyle = color; spike(62, 9); q.fillStyle = '#fff'; spike(46, 5.5);
    });
    shine(g, () => put(g, im, x, y, r * 2, r * 2, rot, alpha));
  }

  /**
   * a long tail, pts run from the head to the tip: colour outside, lighter inside, white-hot in the middle.
   * from, all: when pts is only a piece of the tail, where the piece begins and how many steps the whole tail has
   */
  function tail(g, pts, w, color, alpha = 1, from = 0, all = pts.length - 1) {
    if (pts.length < 2 || alpha <= 0) return;
    const al = g.globalAlpha;
    for (const [part, wide, col, a] of [[1, 1, color, 0.6], [0.75, 0.64, K.shade(color, 0.35), 0.8], [0.42, 0.3, '#fff', 0.95]]) {
      const back = []; g.beginPath();
      pts.forEach(([x, y], i) => {
        const p = pts[i - 1] || pts[i], q = pts[i + 1] || pts[i], dx = q[0] - p[0], dy = q[1] - p[1],
          d = Math.hypot(dx, dy) || 1, r = w / 2 * wide * clamp(1 - (from + i) / (all * part));
        g.lineTo(x - dy / d * r, y + dx / d * r); back.push([x + dy / d * r, y - dx / d * r]);
      });
      for (let i = back.length - 1; i >= 0; i--) g.lineTo(back[i][0], back[i][1]);
      g.closePath(); g.globalAlpha = al * clamp(alpha * a); g.fillStyle = col; g.fill();
    }
    g.globalAlpha = al;
  }

  /** a ring of light, squashed when it lies on the floor (flat < 1) */
  function ring(g, x, y, r, w, color, alpha = 1, flat = 1, rot = 0) {
    if (r <= 0 || alpha <= 0) return;
    const al = g.globalAlpha; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(1, flat); K.circle(g, 0, 0, r);
    for (const [wide, col, a] of [[2.6, color, 0.35], [1, color, 1], [0.35, '#fff', 0.85]]) {
      g.globalAlpha = al * clamp(alpha * a); g.lineWidth = w * wide; g.strokeStyle = col; g.stroke();
    }
    g.restore();
  }

  /** height above the ground of something that is thrown: from height h with speed v, gravity q, and it bounces */
  function hop(t, h, v, q) {
    let hit = (v + Math.sqrt(v * v + 2 * q * h)) / q;
    if (t < hit) return h + v * t - q * t * t / 2;
    for (v = Math.sqrt(v * v + 2 * q * h) * 0.55; v > q * 0.03; v *= 0.55) {
      t -= hit; hit = 2 * v / q; if (t < hit) return v * t - q * t * t / 2;
    }
    return 0;
  }

  /** soft light for the whole stage: painted small and then blown up, which makes it smooth and cheap */
  function haze(g, c, alpha, paint) {
    const k = Math.sqrt(60000 / (c.W * c.H)), w = Math.ceil(c.W * k), h = Math.ceil(c.H * k),
      im = keep('haze', () => document.createElement('canvas')), q = im.getContext('2d');
    if (alpha <= 0) return;
    if (im.width !== w || im.height !== h) { im.width = w; im.height = h; }
    q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); q.save();
    q.scale(k, k); q.globalCompositeOperation = 'lighter'; paint(q); q.restore();
    shine(g, () => { g.globalAlpha = clamp(alpha); g.drawImage(im, 0, 0, w / k, h / k); g.globalAlpha = 1; });
  }

  /** like c.many, but fn(i, v) also gets v = 0..1: fewer things on a slow computer still fill the whole circle */
  function spread(c, n, fn) { const m = c.many(n, () => 0).length; return Array.from({ length: m }, (_, i) => fn(i, i / m)); }

  /** always the same "random" number 0..1 for the same i, for pictures that are painted only once */
  const dice = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

  /** the shape of a letter on a small grid of S x S dots: on(x, y) is true inside. fat = how many dots thicker than the letter */
  function shape(ch, S, fat = 0) {
    const im = document.createElement('canvas'); im.width = im.height = S;
    const q = im.getContext('2d', { willReadFrequently: true }), px = S * 0.72;
    q.font = K.font(px); q.textAlign = 'center'; q.lineJoin = 'round'; q.lineWidth = fat * 2;
    q.fillText(ch, S / 2, S / 2 + px * 0.35); if (fat) q.strokeText(ch, S / 2, S / 2 + px * 0.35);
    const d = q.getImageData(0, 0, S, S).data;
    return { px, on: (x, y) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3] > 127 };
  }
  /** about n places spread evenly inside a letter, as [x, y] around its middle, 1 = the letter size */
  function places(ch, n) {
    const S = 64, { px, on } = shape(ch, S), all = [], list = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (on(x, y)) all.push([x + 0.5, y + 0.5]);
    const far = all.length / n * 0.72, mixed = K.shuffle(all);
    for (const a of mixed) if (list.every((b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 > far)) list.push(a);
    return list.map(([x, y]) => [(x - S / 2) / px, (y - S / 2) / px]);
  }

  /** the outline of a letter as a closed line of n points [x, y] around its middle, 1 = the letter size. fat = how far outside it runs */
  function outline(ch, fat, n) {
    const S = 100, { px, on } = shape(ch, S, fat * S * 0.72), at = (x, y, dx, dy) => on(Math.floor(x + dx / 2), Math.floor(y + dy / 2));
    let x = 0, y = 0, dx = 1, dy = 0; while (!on(x, y) && y < S) if (++x >= S) { x = 0; y++; }
    const x0 = x, y0 = y, wall = [];                                             // walk along the edge with the right hand on the wall
    do {
      wall.push([x, y]);
      if (at(x, y, dx + dy, dy - dx)) [dx, dy] = [dy, -dx]; else if (!at(x, y, dx - dy, dy + dx)) [dx, dy] = [-dy, dx];
      x += dx; y += dy;
    } while ((x !== x0 || y !== y0) && wall.length < 2000);
    const m = wall.length;
    return Array.from({ length: n }, (_, i) => {                                 // the mean of some neighbours makes the steps round
      let a = 0, b = 0; for (let k = -4; k <= 4; k++) { const q = wall[(Math.round(i / n * m) + k + m) % m]; a += q[0]; b += q[1]; }
      return [(a / 9 - S / 2) / px, (b / 9 - S / 2) / px];
    });
  }

  /* ---------------------------------------------------------------- effects */

  // three rockets climb out of the letter and open one after the other into round fireworks, then glitter rains down
  FX.add({
    name: 'fireworks-trio', sfx: 'whooshes', time: 2.6,
    make(c) {
      const R = Math.max(14 * c.u, Math.min(c.W * 0.34, c.y * 0.56)), side = K.pick([-1, 1]), u = c.u, climb = 0.42;
      const colors = K.shuffle([
        ['#ffd23f', '#ff4d6d', '#fff3c0'], ['#2fd3e8', '#8f7bff', '#d8fbff'],
        ['#ff7ac6', '#ffa52e', '#fff0f8'], ['#7bea5a', '#2fd3e8', '#fbffc8']
      ]);
      // where, how high, when and how big they open
      const plan = [[-1.15 * side, 0.56, 0.42, 1], [1.15 * side, 0.5, 0.77, 1], [0.05, 0.54, 1.17, 1.28]];
      const shots = plan.map(([dx, up, boom, size], i) => ({
        x: clamp(c.x + dx * R, R * 0.7, c.W - R * 0.7), y: Math.max(c.y * up, R * size * 0.7), r: R * size, boom, colors: colors[i],
        rays: [[24, 1, 1.75], [18, 0.68, 1.45], [10, 0.36, 1.15]].map(([n, far, w]) => ({
          w, list: Array.from({ length: n }, (_, k) => ({ a: (k + K.rand(-0.16, 0.16)) / n * TAU, far: far * K.rand(0.95, 1.04) }))
        })),
        glitter: c.many(24, () => ({
          a: K.rand(0, TAU), far: K.rand(0.4, 1.02), fall: K.rand(10, 26) * u,
          r: K.rand(1.6, 3.6) * u, beat: K.rand(0, TAU), from: K.rand(0.2, 0.55)
        })),
      }));
      c.sound('booms', climb);

      const rocketArt = (body, tip) => art('rocket' + body + tip, 64, 160, (q) => {
        q.lineCap = q.lineJoin = 'round'; q.strokeStyle = '#9a5526'; q.lineWidth = 6;
        q.beginPath(); q.moveTo(32, 90); q.lineTo(32, 156); q.stroke();
        K.box(q, 14, 40, 36, 62, 6); q.fillStyle = body; q.fill(); q.save(); q.clip();
        q.strokeStyle = '#fff'; q.lineWidth = 8;
        for (let i = 0; i < 4; i++) { q.beginPath(); q.moveTo(8, 58 + i * 22); q.lineTo(56, 36 + i * 22); q.stroke(); }
        q.fillStyle = 'rgba(60,0,60,.3)'; q.fillRect(14, 38, 10, 66);
        q.fillStyle = 'rgba(255,255,255,.4)'; q.fillRect(39, 38, 6, 66); q.restore();
        q.beginPath(); q.moveTo(32, 4); q.lineTo(57, 44); q.lineTo(7, 44); q.closePath();
        q.fillStyle = q.strokeStyle = tip; q.lineWidth = 4; q.fill(); q.stroke();
      });
      function rocket(g, s, k) {
        const at = (q) => [
          lerp(c.x + (s.x - c.x) * 0.1, s.x, q * q * 0.4 + q * 0.6) + Math.sin(q * 9) * u * 0.7,
          lerp(c.y - c.s * 0.15, s.y, 1 - (1 - q) ** 1.8)
        ];
        const pts = []; for (let i = 0; i < 9; i++) pts.push(at(Math.max(0, k - i * 0.05)));
        const [x, y] = pts[0], [x2, y2] = at(k + 0.03), rot = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
        tail(g, pts, 6 * u, '#ffb02e');
        put(g, rocketArt(s.colors[1], s.colors[0]), x, y, 6.4 * u, 16 * u, rot);
        K.glow(g, x - Math.sin(rot) * 6 * u, y + Math.cos(rot) * 6 * u, 8 * u, '#ffd23f', 0.9);
      }
      function firework(g, s, a, t) {
        const open = 1 - Math.exp(-5.5 * a), r = s.r * open, fall = 11 * u * a * a, gone = span(a, 0.65, 1.2);
        K.glow(g, s.x, s.y, s.r * (0.9 + open * 0.9), s.colors[0], 0.8 * (1 - span(a, 0.03, 0.5)) + 0.18 * (1 - gone));
        s.rays.forEach((layer, i) => {
          if (gone >= 1) return;
          const color = s.colors[i], from = 0.06 + 0.72 * E.sine(span(a, 0.12, 1)),
            w = layer.w * u * (1 - 0.6 * gone) * Math.min(1, 0.4 + a * 5) / r, dots = [];
          // drawn as big as 1, so one gradient fits every size
          g.save(); g.translate(s.x, s.y); g.scale(r, r); g.beginPath();
          for (const q of layer.list) {
            const hx = Math.cos(q.a) * q.far, hy = Math.sin(q.a) * q.far + fall / r, bx = hx * from,
              by = Math.sin(q.a) * q.far * from + fall / r * from * 0.6, d = Math.atan2(hy - by, hx - bx);
            g.moveTo(bx, by); g.arc(hx, hy, w, d - Math.PI / 2, d + Math.PI / 2); g.closePath(); dots.push([hx, hy]);
          }
          g.globalAlpha = 1 - gone;
          g.fillStyle = keep('ray' + color, () => blend(
            pen.createRadialGradient(0, 0, 0, 0, 0, 1.05), 0, tint(color, 0.1), 0.3, tint(color, 0.65), 0.65, color, 1, K.shade(color, 0.12)
          ));
          g.fill();
          g.beginPath(); for (const [x, y] of dots) { g.moveTo(x + w * 0.5, y); g.arc(x, y, w * 0.5, 0, TAU); }
          g.fillStyle = '#fff'; g.fill();
          g.restore();
        });
        for (const q of s.glitter) {
          const b = a - q.from; if (b < 0) continue;
          glint(
            g, s.x + Math.cos(q.a) * q.far * r, s.y + Math.sin(q.a) * q.far * r + 11 * u * q.from ** 2 + q.fall * b + 9 * u * b * b,
            q.r * (0.7 + 0.45 * Math.sin(t * 13 + q.beat)), s.colors[2], Math.min(1, b * 6) * (1 - span(a, 0.95, 1.4))
          );
        }
      }
      return (g, t) => {
        night(g, c, 0.9 * Math.min(span(t, 0, 0.25), span(2.55, t, t + 0.4)));
        for (const s of shots) {
          const k = (t - s.boom + climb) / climb;
          if (k < 0) continue;
          K.glow(g, c.x, c.y - c.s * 0.2, c.s * 0.7, '#ffd23f', 1 - k * 1.2);
          if (k < 1) rocket(g, s, k); else firework(g, s, t - s.boom, t);
        }
      };
    },
  });

  // the sun comes up behind the letter: broad golden rays turn slowly and toy stars jump out
  FX.add({
    name: 'starburst-rays', sfx: 'magic', big: true, time: 2.3, hide: 1.9,
    make(c) {
      const u = c.u, far = Math.max(c.W, c.H) * 0.62, turn = K.rand(0, TAU), way = K.pick([-1, 1]);
      const stars = spread(c, 18, (i, v) => ({
        from: 0.06 + v, vx: (i % 2 ? 1 : -1) * K.rand(16, 72) * u, vy: K.rand(66, 122) * u, r: K.rand(3.4, 6.4) * u,
        spin: K.rand(-5, 5), color: K.pick(['#ffd23f', '#ff8c1a', '#ff4d6d', '#ff7ac6', '#ffffff', '#ffd23f'])
      }));
      function rays(g, n, wide, r, rot, paint, alpha) {
        g.save(); g.translate(c.x, c.y); g.rotate(rot); g.scale(r, r); g.beginPath();
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU; g.moveTo(0, 0); g.arc(0, 0, 1, a - wide / n * Math.PI, a + wide / n * Math.PI);
        }
        g.globalAlpha = alpha; g.fillStyle = paint; g.fill(); g.restore();
      }
      const gold = keep('sun gold', () => blend(
        pen.createRadialGradient(0, 0, 0, 0, 0, 1),
        0, '#fff6c9', 0.12, '#ffdf5a', 0.4, 'rgba(255,184,28,.78)', 0.75, 'rgba(255,140,20,.34)', 1, 'rgba(255,120,20,0)'
      ));
      const pale = keep('sun pale', () => blend(
        pen.createRadialGradient(0, 0, 0, 0, 0, 1),
        0, '#ffffff', 0.14, '#fff3ae', 0.4, 'rgba(255,226,110,.7)', 0.8, 'rgba(255,190,60,.2)', 1, 'rgba(255,190,60,0)'
      ));
      return (g, t) => {
        const grow = E.back(span(t, 0, 0.42)), out = span(t, 1.75, 2.25),
          size = Math.max(0.01, grow) * (1 - E.in(out) * 0.55), light = 1 - out;
        rays(g, 11, 0.5, far * size, turn + way * (t * 0.32 + (1 - grow) * 0.7), gold, light);
        rays(g, 11, 0.2, far * size * 1.06, turn + way * (t * 0.5 + (1 - grow) * 0.7) + 0.28, pale, light);
        K.glow(g, c.x, c.y, c.s * (0.95 + 0.06 * Math.sin(t * 7)) * size, '#ffd23f', light);
        for (const s of stars) {
          const a = t - s.from; if (a < 0) continue;
          const h = hop(a, c.s * 0.35, s.vy, 210 * u), life = clamp((2.2 - t) / 0.3), pop = E.back(span(a, 0, 0.18));
          star(g, c.x + s.vx * a, c.floor + 3 * u - h, s.r * pop * life, s.color, s.spin * a, 1);
        }
        const jump = Math.sin(Math.PI * span(t, 0.1, 0.62)),
          land = Math.exp(-7 * Math.max(0, t - 0.62)) * Math.sin(Math.max(0, t - 0.62) * 22) * span(t, 0.6, 0.64);
        const down = span(t, 0, 0.1) * (1 - span(t, 0.1, 0.2)),
          big = 1 + 0.16 * E.sine(span(t, 0.1, 0.5)) * (1 - E.sine(span(t, 1.45, 1.85)));
        hero(g, c, t, 1.9, {
          lift: jump * c.s * 0.2, sx: big * (1 + down * 0.16 - jump * 0.06 + land * 0.12),
          sy: big * (1 - down * 0.2 + jump * 0.1 - land * 0.14),
          rot: Math.sin((t - 0.62) * 6) * 0.05 * span(t, 0.62, 0.8) * (1 - span(t, 1.4, 1.8))
        });
      };
    },
  });

  // comets with long tails chase each other around the letter, closer and faster, until they shoot away
  FX.add({
    name: 'comet-ring', sfx: 'whooshes', time: 2.25, hide: 1.95,
    make(c) {
      const u = c.u, tilt = K.pick([-1, 1]) * 0.3, way = K.pick([-1, 1]), GO = 1.4,
        start = K.rand(0, TAU), ct = Math.cos(tilt), st = Math.sin(tilt), LONG = 20;
      const colors = ['#ffd23f', '#ff5d8f', '#3fd8ff', '#8dea52', '#a77bff'];
      const comets = colors.map((color, i) => ({ color, a: start + i / 5 * TAU, go: GO + i * 0.04 }));
      /** where a comet is at the time t: x, y and how far in front (z > 0) or behind (z < 0) of the letter */
      function where(q, t) {
        const s = Math.min(t, q.go), a = q.a + way * (4.2 * s + 6.5 * span(s, 0, GO) ** 3),
          r = c.s * (0.15 + 1.02 * E.out(span(s, 0, 0.35)) - 0.48 * E.sine(span(s, 0.45, GO)));
        let x = Math.cos(a) * r, y = Math.sin(a) * r * 0.42;
        if (t > q.go) {
          const e = t - q.go, far = c.s * (3 * e + 9 * e * e), b = a + way; x += Math.cos(b) * far; y += Math.sin(b) * far * 0.7;
        }
        return [c.x + x * ct - y * st, c.y + x * st + y * ct, Math.sin(a)];
      }
      const dust = spread(c, 40, (i, v) => {
        const q = comets[i % 5], from = 0.12 + v * 1.28, [x, y, z] = where(q, from);
        return {
          from, x: x + K.rand(-2, 2) * u, y: y + K.rand(-2, 2) * u, z, r: K.rand(1.8, 3.6) * u, color: q.color, fall: K.rand(6, 20) * u
        };
      });
      const party = spread(c, 16, (i, v) => ({
        a: (v + K.rand(-0.02, 0.02)) * TAU, far: K.rand(0.75, 1.5) * c.s,
        r: K.rand(1.8, 3.4) * u, color: comets[i % 5].color, spin: K.rand(-6, 6)
      }));
      c.sound('sparkle', GO);
      function half(g, t, front) {
        for (const q of comets) {
          const pts = []; for (let i = 0; i <= LONG && t - i * 0.014 > 0; i++) pts.push(where(q, t - i * 0.014));
          // cut the tail where it goes behind the letter
          for (let i = 0, j; i < pts.length; i = j) {
            for (j = i + 1; j < pts.length && pts[j][2] > 0 === pts[i][2] > 0; j++);
            if (pts[i][2] > 0 === front) tail(g, pts.slice(i, j + 1), 7.5 * u, q.color, 1, i, LONG);
          }
          const [x, y, z] = pts[0] || where(q, 0), size = (1 + 0.24 * z) * Math.min(1, t * 9);
          if (z > 0 === front) { K.glow(g, x, y, 10 * u * size, q.color, 0.9); star(g, x, y, 4.8 * u * size, q.color, t * 7 * way); }
        }
        for (const d of dust) {
          const a = (t - d.from) / 0.6; if (a > 0 && a < 1 && d.z > 0 === front) glint(g, d.x, d.y + d.fall * a, d.r * (1 - a), d.color);
        }
      }
      return (g, t) => {
        const hug = E.in(span(t, 0.5, GO)) * (1 - span(t, GO, GO + 0.05)), free = Math.max(0, t - GO),
          spring = free ? Math.exp(-6 * free) * Math.sin(free * 20) : 0, burst = E.out(span(free, 0, 0.7));
        night(g, c, 0.85 * Math.min(span(t, 0, 0.25), span(2.2, t, t + 0.4)));
        half(g, t, false);
        K.glow(
          g, c.x, c.y, c.s * (0.75 + 0.45 * hug + 0.3 * burst), '#9fdcff',
          0.3 * span(2, t, t + 0.4) + 0.6 * hug + (free ? 0.9 * (1 - burst) : 0)
        );
        if (free) ring(g, c.x, c.y, c.s * (0.45 + 1.1 * burst), 1.6 * u * (1 - burst), '#fff0a8', 1 - burst, 0.45, tilt);
        for (const q of party) if (free) star(
          g, c.x + Math.cos(q.a) * q.far * burst, c.y + Math.sin(q.a) * q.far * burst + 40 * u * free * free,
          q.r * Math.sin(Math.PI * Math.min(1, span(free, 0, 0.85) * 0.9 + 0.1)), q.color, q.spin * free
        );
        hero(g, c, t, 1.95, {
          sx: 1 - 0.14 * hug + 0.18 * spring, sy: 1 + 0.12 * hug - 0.18 * spring,
          lift: c.s * 0.05 * hug, rot: Math.sin(t * 40) * 0.02 * hug
        });
        half(g, t, true);
      };
    },
  });

  // the letter becomes the heart of a galaxy: coloured star arms unwind from it, turn, and are swallowed again
  FX.add({
    name: 'galaxy-spiral', sfx: 'magic', time: 2.5, hide: 2.3, big: true,
    make(c) {
      const u = c.u, R = Math.max(c.s * 1.55, Math.min(c.W, c.H) * 0.56), way = K.pick([-1, 1]),
        lean = -0.3 * way, flat = 0.5, turn = K.rand(0, TAU), END = 1.75;
      // how far an arm has turned at the distance k from the middle
      const arm = (k) => 3.3 * Math.log(1 + k * 9);
      const [name, colors] = K.pick([
        ['rose', ['#fff0b0', '#ffb84d', '#ff5f9e', '#c050ff', '#6a6bff', '#36c6ff']],
        ['mint', ['#fff6c0', '#ffd23f', '#ff8a5c', '#ff5fc0', '#7a7bff', '#2fe0d0']]
      ]);
      const cloud = art('galaxy' + name, 512, 512, (q) => {                      // the soft arms are painted only once
        K.glow(q, 256, 256, 256, colors[4], 0.75); K.glow(q, 256, 256, 210, colors[3], 0.7); K.glow(q, 256, 256, 120, colors[1], 0.9);
        for (let i = 0; i < 520; i++) {
          const k = 0.06 + 0.94 * dice(i) ** 0.8, weak = i % 5 === 0,
            a = (i % 2 + (weak ? 0.5 : 0)) * Math.PI + arm(k) + (dice(i + 500) - 0.5) * 0.85, r = k * 214;
          K.glow(
            q, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 15 + 40 * dice(i + 900) * (0.5 + k * 0.6),
            colors[Math.min(5, Math.floor(k * 5 + dice(i + 77) * 1.4))], (weak ? 0.25 : 0.5) * (1 - k * 0.4)
          );
        }
        for (let i = 0; i < 320; i++) {
          const k = dice(i + 3) ** 0.7, a = (i % 2) * Math.PI + arm(k) + (dice(i + 41) - 0.5) * 1.5;
          q.fillStyle = i % 3 ? '#fff' : colors[0];
          K.circle(q, 256 + Math.cos(a) * k * 236, 256 + Math.sin(a) * k * 236, 0.8 + 1.7 * dice(i + 8) ** 3); q.fill();
        }
      });
      const stars = c.many(64, (i) => {
        const k = 0.2 + 0.85 * K.rand(0, 1) ** 0.8;
        return {
          k, a: (i % 2) * Math.PI + arm(k) + K.rand(-0.35, 0.35), r: K.rand(1.5, 3.9) * u,
          color: colors[Math.min(5, Math.floor(k * 5 + K.rand(0, 1.4)))], soft: i % 3 > 0, beat: K.rand(0, TAU), spin: K.rand(-3, 3)
        };
      });
      c.sound('slidedown', END);
      return (g, t) => {
        const open = E.out(span(t, 0, 0.75)), shut = E.in(span(t, END, 2.15)),
          size = open * (1 + 0.05 * Math.sin(t * 5)) * (1 - shut), a = turn + way * (t * 1.5 + open * 3.2 + shut * 3);
        night(g, c, Math.min(span(t, 0, 0.25), span(2.45, t, t + 0.35)));
        g.save(); g.translate(c.x, c.y - c.s * 0.02); g.rotate(lean); g.scale(1, flat); g.rotate(a); if (way < 0) g.scale(1, -1);
        shine(g, () => { put(g, cloud, 0, 0, R * 2.15 * size, R * 2.15 * size, 0, 1); });
        g.restore();
        K.glow(g, c.x, c.y, c.s * (0.35 + 0.55 * open) * (1 - shut * 0.4), colors[1], 0.85 * (1 - span(t, 2.1, 2.45)));
        const half = (front) => {
          for (const q of stars) {
            const b = a + q.a * way - (1 - open) * 2.5 * way * q.k,
              x = Math.cos(b) * q.k * R * size, y = Math.sin(b) * q.k * R * size * flat;
            if (y > 0 !== front) continue;
            const sx = c.x + x * Math.cos(lean) - y * Math.sin(lean), sy = c.y + x * Math.sin(lean) + y * Math.cos(lean),
              r = q.r * (0.8 + 0.3 * Math.sin(t * 9 + q.beat)) * (1 + 0.35 * Math.sin(b) * q.k) * Math.min(1, 0.3 + size);
            if (shut >= 1) continue;
            if (q.soft) glint(g, sx, sy, r * 1.25, q.color, 1, 0); else star(g, sx, sy, r * 0.95, q.color, q.spin * t);
          }
        };
        const pop = Math.max(0, t - 2.02), spring = pop ? Math.exp(-9 * pop) * Math.sin(pop * 26) : 0,
          float = Math.sin(Math.PI * span(t, 0.1, 2.05));
        half(false);
        hero(g, c, t, 2.3, {
          lift: c.s * 0.05 * float, sx: 1 - 0.12 * float + 0.2 * spring,
          sy: 1 - 0.12 * float - 0.2 * spring, rot: way * 0.13 * Math.sin(t * 3.2) * float
        });
        half(true);
        const wide = E.out(span(pop, 0, 0.44));
        if (pop) ring(g, c.x, c.y, c.s * (0.3 + 0.8 * wide), 2.4 * u * (1 - wide), colors[1], 1.5 * (1 - wide), flat, lean);
        if (pop) for (let i = 0; i < 12; i++) star(
          g, c.x + Math.cos(i * 0.52 + turn) * c.s * (0.25 + 0.6 * wide), c.y + Math.sin(i * 0.52 + turn) * c.s * (0.25 + 0.6 * wide),
          (2 + i % 3) * u * Math.sin(Math.PI * (0.15 + 0.85 * span(pop, 0, 0.44))), colors[1 + i % 5], t * 5
        );
      };
    },
  });

  // northern lights rise from the letter and wave like curtains over the dark stage, green, pink and blue
  FX.add({
    name: 'aurora', sfx: 'harp', time: 2.6,
    make(c) {
      const u = c.u, N = 44, sky = Math.max(c.y + c.s * 0.05, c.el ? 0 : c.H * 0.5);           // the light hangs from the top down to sky
      // one thin strip of a curtain: a bright lower edge that fades upwards into another colour
      const strip = (name, low, mid, top) => art('aurora' + name, 16, 128, (q) => {
        q.fillStyle = blend(
          q.createLinearGradient(0, 0, 0, 128), 0, tint(top, 0), 0.35, tint(top, 0.35), 0.7, tint(mid, 0.8), 0.9, low, 1, tint(low, 0)
        );
        q.fillRect(0, 0, 16, 128);
        q.globalCompositeOperation = 'destination-in';
        q.fillStyle = blend(q.createLinearGradient(0, 0, 16, 0), 0, 'rgba(0,0,0,0)', 0.5, '#000', 1, 'rgba(0,0,0,0)');
        q.fillRect(0, 0, 16, 128);
      });
      // name, three colours from below to above, where the lower edge hangs, how tall
      const cloth = [
        ['blue', '#6fe4ff', '#3f7dff', '#6a4dff', 0.5, 0.62],
        ['pink', '#ff9ade', '#e650d8', '#7a4dff', 0.72, 0.7],
        ['green', '#b8ffb0', '#2ee68a', '#1fb6c8', 0.98, 0.86],
      ];
      const curtains = cloth.map(([name, low, mid, top, base, tall], i) => ({
        im: strip(name, low, mid, top), y: sky * base, h: Math.min(sky * tall, c.W * 0.68), late: (2 - i) * 0.12,
        a: K.rand(0, TAU), b: K.rand(0, TAU), v: K.pick([-1, 1]) * K.rand(1.2, 1.8),
      }));
      const stars = c.many(26, () => ({
        x: K.rand(0.03, 0.97) * c.W, y: K.rand(0.03, 0.9) * sky, r: K.rand(1.1, 2.6) * u, beat: K.rand(0, TAU), late: K.rand(0, 0.6)
      }));
      const motes = c.many(18, () => ({
        x: c.x + K.rand(-0.45, 0.45) * c.s, from: K.rand(0, 1.3), v: K.rand(20, 45) * u,
        r: K.rand(1.4, 2.8) * u, a: K.rand(0, TAU), color: K.pick(['#b8ffb0', '#ff9ade', '#6fe4ff'])
      }));
      return (g, t) => {
        const on = Math.min(span(t, 0, 0.08), span(2.5, t, t + 0.6)), jet = 1 - span(t, 0.15, 0.75);
        night(g, c, Math.min(span(t, 0, 0.25), span(2.55, t, t + 0.4)));
        if (jet > 0) shine(g, () => curtains.forEach((k, i) => put(
          g, k.im, c.x + (i - 1) * c.s * 0.3, c.y + c.s * 0.3 - sky * 0.55 * E.out(span(t, 0, 0.3)),
          c.s * (0.4 + t * 0.5), sky * 1.1 * E.out(span(t, 0, 0.3)), (i - 1) * 0.14 * E.out(span(t, 0, 0.5)), jet * 0.62
        )));
        for (const s of stars) glint(
          g, s.x, s.y, s.r * (0.75 + 0.35 * Math.sin(t * 5 + s.beat)), '#ffffff', on * span(t, s.late, s.late + 0.3) * 0.9
        );
        haze(g, c, on, (q) => {
          for (const k of curtains) {
            const far = (E.out(span(t - k.late * 0.7, 0, 1.3)) * 1.35 + 0.08) * c.W;
            for (let i = 0; i <= N; i++) {
              const v = i / N, x = c.W * (v * 1.24 - 0.12) + c.W * 0.045 * Math.sin(v * 21 + t * k.v * 1.7 + k.a),
                d = Math.abs(x - c.x), up = E.back(span(far - d, 0, c.W * 0.32));
              if (up <= 0) continue;
              const y = k.y + sky * (0.09 * Math.sin(v * 6.5 + t * k.v * 1.5 + k.b) + 0.03 * Math.sin(v * 17 - t * k.v * 2.6)),
                h = k.h * up * (0.82 + 0.18 * Math.sin(v * 31 + t * 3 * k.v + k.a));
              q.globalAlpha = 0.42 + 0.34 * K.wave(v * 26 + t * k.v * 2.4 + k.b);
              q.drawImage(k.im, x - c.W * 0.032, y - h, c.W * 0.064, h);
            }
          }
        });
        ['#2ee68a', '#e650d8', '#3f7dff'].forEach((color, i) => lit(
          g, c, color, on * (0.3 + 0.3 * Math.sin(t * 3.4 + i * 2.1)) + (i ? 0 : 0.5 * jet)
        ));
        for (const m of motes) {
          const a = (t - m.from) / 1.1;
          if (a > 0 && a < 1) glint(
            g, m.x + Math.sin(a * 6 + m.a) * 2.5 * u, c.y + c.s * 0.2 - m.v * a * 1.4, m.r * Math.sin(Math.PI * a), m.color, 1
          );
        }
      };
    },
  });

  // fireflies come from everywhere, sit down in the shape of the letter, glow all together and fly off again
  FX.add({
    name: 'firefly-letter', sfx: 'sparkle', time: 2.6, hide: 2.3,
    make(c) {
      const u = c.u, size = c.s * 1.48, top = c.y + c.s * 0.35 - size * 0.35;
      const flies = places(c.ch, c.many(58, () => 0).length).map(([x, y], i) => {
        const a = K.rand(0, TAU), near = i % 5 === 0,
          d = near ? c.s * K.rand(0.6, 0.9) : Math.max(c.W, c.H) * K.rand(0.35, 0.62), b = K.rand(0, TAU);
        return {
          x: c.x + x * size, y: top + y * size, x0: c.x + Math.cos(a) * d, y0: c.y + Math.sin(a) * d * 0.8,
          from: near ? 0 : K.rand(0, 0.25), at: K.rand(0.72, 1.02), go: K.rand(1.62, 1.85),
          swing: K.rand(-0.3, 0.3) * d, a: b, r: K.rand(0.76, 1), ox: Math.cos(b), oy: Math.sin(b) - 0.25
        };
      });
      const bug = art('firefly', 96, 96, (q) => {                                // it looks up; the lamp is at its lower end
        q.fillStyle = 'rgba(190,240,255,.5)';
        for (const s of [-1, 1]) { q.beginPath(); q.ellipse(48 + s * 20, 44, 18, 8, s * -0.5, 0, TAU); q.fill(); }
        q.fillStyle = blend(q.createRadialGradient(50, 62, 2, 48, 64, 22), 0, '#ffffff', 0.45, '#fbff8a', 1, '#c4f02a');
        q.beginPath(); q.ellipse(48, 63, 16, 22, 0, 0, TAU); q.fill();
        q.fillStyle = blend(q.createLinearGradient(36, 0, 62, 0), 0, '#3a2030', 0.7, '#7a4a3a', 1, '#4a2a34');
        q.beginPath(); q.ellipse(48, 36, 13, 16, 0, 0, TAU); q.fill();
        K.circle(q, 48, 17, 10); q.fillStyle = '#ff7a4d'; q.fill(); q.fillStyle = '#fff';
        for (const s of [-1, 1]) { K.circle(q, 48 + s * 5, 13, 3); q.fill(); }
      });
      const lamp = art('lamp', 64, 64, (q) => {
        q.fillStyle = blend(
          q.createRadialGradient(32, 32, 0, 32, 32, 32), 0, 'rgba(225,255,90,.95)', 0.25,
          'rgba(200,250,60,.6)', 0.55, 'rgba(170,230,40,.2)', 1, 'rgba(150,220,30,0)'
        );
        q.fillRect(0, 0, 64, 64);
      });
      c.sound('chime', 1.1);
      function where(f, t) {
        if (t < f.go) {
          const k = span(t, f.from, f.at), e = E.inOut(k), w = Math.sin(k * Math.PI) * f.swing,
            dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy) || 1, buzz = u * lerp(2.2, 0.25, e);
          return [
            lerp(f.x0, f.x, e) - dy / d * w + Math.sin(t * 17 + f.a) * buzz,
            lerp(f.y0, f.y, e) + dx / d * w + Math.cos(t * 19 + f.a * 2) * buzz
          ];
        }
        const e = (t - f.go) / 0.7, d = Math.max(c.W, c.H) * 0.62 * e * e + 14 * u * e, b = 1.6 * e * (f.swing > 0 ? 1 : -1),
          x = f.ox * Math.cos(b) - f.oy * Math.sin(b), y = f.ox * Math.sin(b) + f.oy * Math.cos(b);
        return [f.x + x * d, f.y + y * d];
      }
      return (g, t) => {
        const together = E.sine(span(t, 0.98, 1.25)) * (1 - E.sine(span(t, 1.6, 1.85))),
          beat = 0.75 + 0.25 * Math.cos((t - 1.25) * 11), back = span(t, 1.75, 2.1);
        night(g, c, Math.min(span(t, 0, 0.25), span(2.5, t, t + 0.4)));
        hero(g, c, t, 2.3, { alpha: Math.max(1 - span(t, 0.05, 0.35), back) });
        K.glow(g, c.x, top, size * (0.7 + 0.1 * beat), '#a8e02a', 0.5 * together * beat);
        shine(g, () => K.letter(g, c.ch, c.x, top, size, '#c8f03a', { alpha: 0.34 * together * beat }));
        for (const f of flies) {
          const [x, y] = where(f, t), [x0, y0] = where(f, Math.max(0, t - 0.03)), dx = x - x0, dy = y - y0,
            fast = Math.hypot(dx, dy) / u, sit = span(t, f.at - 0.12, f.at) * (1 - span(t, f.go, f.go + 0.12));
          const gone = clamp(1 - (t - f.go - 0.45) / 0.3), r = f.r * u * gone * Math.min(1, 0.4 + t * 5),
            beam = 0.5 + 0.5 * Math.sin(t * 9 - (f.x - c.x) / c.s * 4), light = r * (lerp(7.5, 4.2, sit) + 1.2 * together * beam),
            crowd = Math.hypot(x - c.x, y - top) < size * 0.75 ? 0.36 : 0.85;
          shine(g, () => put(
            g, lamp, x - dx * 0.8, y - dy * 0.8 + 1.4 * r, light * 2 + fast * u * (1 - sit),
            light * 2, Math.atan2(dy, dx), lerp(crowd, 0.4 + 0.4 * together * beam, sit)
          ));
          put(
            g, bug, x, y, 6.6 * r * (0.85 + 0.15 * Math.sin(t * 60 + f.a)), 6.6 * r,
            sit > 0.5 ? Math.sin(f.a) * 0.35 : clamp(dx / u * 0.35, -0.7, 0.7)
          );
          K.glow(g, x, y + 1.3 * r, 2.3 * r, '#fbffb0', 0.8);
        }
      };
    },
  });

  // a fan of thick, soft beams of coloured light opens behind the letter and sweeps like a stage show; dust sparkles in it
  FX.add({
    name: 'laser-fan', sfx: 'lasers', time: 2.4, hide: 2.1,
    make(c) {
      const u = c.u, L = Math.max(c.W * 0.62, c.y * 1.3), ox = c.x, oy = c.y + c.s * 0.12, way = K.pick([-1, 1]);
      const colors = ['#ff3d5e', '#ff8a1f', '#ffd52e', '#4de36a', '#2fd0f0', '#4a7dff', '#c45cff'];
      const beam = (color) => art('beam' + color, 512, 160, (q) => {             // twelve wedges, one inside the other, give soft edges
        q.globalCompositeOperation = 'lighter';
        const heart = blend(q.createLinearGradient(0, 0, 300, 0), 0, 'rgba(255,255,255,.3)', 1, 'rgba(255,255,255,0)');
        for (let i = -2; i <= 12; i++) {
          const k = i > 0 ? i / 12 : (3 + i) / 12; q.fillStyle = i > 0 ? tint(color, 0.15) : heart; q.beginPath();
          q.moveTo(0, 80 - 9 * k); q.lineTo(512, 80 - 78 * k); q.lineTo(512, 80 + 78 * k); q.lineTo(0, 80 + 9 * k); q.fill();
        }
        q.globalCompositeOperation = 'destination-in';
        q.fillStyle = blend(q.createLinearGradient(0, 0, 512, 0), 0, '#000', 0.55, 'rgba(0,0,0,.85)', 1, 'rgba(0,0,0,0)');
        q.fillRect(0, 0, 512, 160);
      });
      const dust = c.many(54, () => ({
        a: K.rand(-1.45, 1.45), far: K.rand(0.24, 0.92) * L, r: K.rand(1.5, 3.8) * u,
        va: K.rand(-0.12, 0.12), v: K.rand(-3, 9) * u, beat: K.rand(0, TAU)
      }));
      c.sound('twirl', 1);
      return (g, t) => {
        const on = Math.min(span(t, 0, 0.08), 1 - span(t, 1.95, 2.28)),
          open = E.back(span(t, 0, 0.45)) * (1 + 0.25 * E.in(span(t, 1.9, 2.3))), sway = 0.2 * Math.sin(t * 5.4) * span(t, 0.3, 0.6);
        const angles = colors.map((_, i) => {
          // they change sides one after the other
          const from = 0.72 + i * 0.09, side = lerp(1, -1, E.inOut(span(t, from, from + 0.55)));
          return way * ((i - 3) / 3 * 1.24 * open * side + sway * (1 - Math.abs(i - 3) * 0.12) + 0.07 * Math.sin(t * 7 + i * 1.3));
        });
        night(g, c, Math.min(span(t, 0, 0.25), span(2.35, t, t + 0.4)));
        shine(g, () => colors.forEach((color, i) => {
          // beams on top of each other become softer
          const long = L * E.out(span(t, 0, 0.3)), crowd = angles.reduce((n, b) => n + Math.max(0, 1 - Math.abs(b - angles[i]) / 0.3), 0);
          g.save(); g.translate(ox, oy); g.rotate(angles[i] - Math.PI / 2);
          put(g, beam(color), long / 2, 0, long, L * 0.3, 0, on * 0.9 / Math.max(1, crowd * 0.85)); g.restore();
        }));
        for (const d of dust) {                                                  // a speck of dust only shines while a beam touches it
          const a = d.a + d.va * t; let near = 0, best = 0;
          angles.forEach((b, i) => { const k = 1 - Math.abs(b - a) / 0.13; if (k > near) { near = k; best = i; } });
          const far = d.far + d.v * t;
          if (near > 0) glint(
            g, ox + Math.sin(a) * far, oy - Math.cos(a) * far,
            d.r * (0.7 + 0.3 * Math.sin(t * 11 + d.beat)) * Math.min(1, near * 2.2), colors[best], on
          );
        }
        g.save(); g.translate(ox, c.floor); g.scale(1, 0.24); K.glow(g, 0, 0, c.s * 0.95, '#fff2c0', 0.8 * on); g.restore();
        const dance = span(t, 0.1, 0.4) * (1 - span(t, 1.7, 2.05)), b = Math.abs(Math.sin(t * 6.3));
        hero(g, c, t, 2.1, {
          lift: c.s * 0.09 * b * dance, sx: 1 + (0.07 - 0.12 * b) * dance,
          sy: 1 + (0.12 * b - 0.08) * dance, rot: Math.sin(t * 6.3) * 0.1 * dance
        });
      };
    },
  });

  // a sparkler runs once around the letter and leaves a glowing golden line, then the whole line bursts into sparks
  FX.add({
    name: 'sparkler-trace', sfx: 'sparkle', time: 2.5,
    make(c) {
      const u = c.u, N = 120, END = 1.4;                                         // END: the sparkler is back at the top
      const line = outline(c.ch, 0.075, N).map(([x, y]) => [c.x + x * c.s, c.y + y * c.s]);
      /** where the sparkler is at the time t: x, y and how many points of the line it has passed */
      function at(t) {
        const k = span(t, 0, END), i = (k * 0.55 + E.sine(k) * 0.45) * N, a = line[Math.floor(i) % N], b = line[(Math.floor(i) + 1) % N];
        return [lerp(a[0], b[0], i % 1), lerp(a[1], b[1], i % 1), i];
      }
      const spark = (from, x, y, a, v, life, i) => ({
        from, x, y, vx: Math.cos(a) * v * u, vy: Math.sin(a) * v * u - 14 * u, life, kind: i % 3
      });
      const sparks = c.many(64, (i) => {
        const from = K.rand(0, END), [x, y] = at(from); return spark(from, x, y, K.rand(0, TAU), K.rand(24, 82), K.rand(0.3, 0.62), i);
      });
      // these fly off in all directions, a little more upwards
      const burst = spread(c, 60, (i, v) => {
        const a = (v + K.rand(-0.007, 0.007)) * TAU,
          [x, y] = line.reduce((p, q) => (q[0] * Math.cos(a) + q[1] * Math.sin(a) > p[0] * Math.cos(a) + p[1] * Math.sin(a) ? q : p));
        return spark(
          END + K.rand(0, 0.05), lerp(c.x, x, K.rand(0.5, 1)), lerp(c.y, y, K.rand(0.5, 1)), a, K.rand(70, 190), K.rand(0.45, 0.8), i
        );
      });
      const crackle = Array.from({ length: 7 }, () => Array.from({ length: 16 }, (_, i) => ({
        a: (i + K.rand(-0.4, 0.4)) / 16 * TAU, r: K.rand(4.5, 13) * u
      })));
      const drips = spread(c, 34, (i, v) => {
        const [x, y] = line[Math.floor(v * N)];
        return { x: x + K.rand(-1, 1) * u, y, from: K.rand(1.65, 1.95), r: K.rand(1.8, 3.6) * u, v: K.rand(4, 26) * u };
      });
      c.sound('rain', 0.05); c.sound('chime', END);

      function path(g, from, to) {
        g.beginPath(); for (let i = Math.max(0, Math.floor(from)); i < to; i++) g.lineTo(line[i % N][0], line[i % N][1]);
        if (to >= N) g.closePath();
      }
      /** where a spark is, a seconds after it flew off: air slows it down, gravity pulls */
      const place = (s, a) => { const e = (1 - Math.exp(-3 * a)) / 3; return [s.x + s.vx * e, s.y + s.vy * e + 45 * u * a * a]; };
      /** flying sparks: thick in front, a pointed tail behind (long = seconds), one colour after the other */
      function streaks(g, t, list, wide, long) {
        ['#ffc22e', '#fff3c4', '#ff9a3c'].forEach((color, kind) => {
          g.beginPath();
          for (const s of list) {
            const a = t - s.from; if (s.kind !== kind || a <= 0 || a >= s.life) continue;
            const [x, y] = place(s, a), [x2, y2] = place(s, Math.max(0, a - long)),
              d = Math.hypot(x - x2, y - y2) || 1, w = wide * u * (1 - (a / s.life) ** 2) / d;
            g.moveTo(x2, y2); g.lineTo(x - (y - y2) * w, y + (x - x2) * w);
            g.lineTo(x + (x - x2) * w * 1.5, y + (y - y2) * w * 1.5); g.lineTo(x + (y - y2) * w, y - (x - x2) * w); g.closePath();
          }
          g.fillStyle = color; g.fill();
        });
      }
      function sparkler(g, x, y, t) {
        const lean = 0.5 + 0.12 * Math.sin(t * 6), ex = x + Math.sin(lean) * 19 * u,
          ey = y + Math.cos(lean) * 19 * u, mx = lerp(x, ex, 0.5), my = lerp(y, ey, 0.5);
        const stick = (x1, y1, x2, y2, w, color) => {
          g.lineWidth = w * u; g.strokeStyle = color; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        };
        stick(x, y, mx, my, 1.1, '#c9d3de'); stick(mx, my, ex, ey, 2.1, '#d93a72');
        stick(mx + 0.5 * u, my, ex + 0.5 * u, ey, 0.6, 'rgba(255,255,255,.65)');
        K.glow(g, x, y, 20 * u, '#ff9a1f', 0.75); K.glow(g, x, y, 10 * u, '#ffe9a0', 0.95);
        const rays = crackle[Math.floor(t * 22) % 7]; g.beginPath();
        for (const r of rays) {
          g.moveTo(x + Math.cos(r.a) * 1.5 * u, y + Math.sin(r.a) * 1.5 * u); g.lineTo(x + Math.cos(r.a) * r.r, y + Math.sin(r.a) * r.r);
        }
        g.lineWidth = 0.95 * u; g.strokeStyle = '#ffd23f'; g.stroke(); g.lineWidth = 0.45 * u; g.strokeStyle = '#fff'; g.stroke();
        rays.forEach((r, k) => { if (k % 2) glint(g, x + Math.cos(r.a) * r.r, y + Math.sin(r.a) * r.r, 2.8 * u, '#ffe37a', 1, r.a); });
        K.circle(g, x, y, 1.9 * u); g.fillStyle = '#fff'; g.fill();
      }
      return (g, t) => {
        const [x, y, i] = at(t), done = Math.max(0, t - END), flare = done ? Math.exp(-5 * done) : 0,
          fade = 1 - E.sine(span(t, 1.75, 2.25)), wide = 1 + 0.9 * flare + 0.08 * Math.sin(t * 21);
        const dark = 0.9 * Math.min(span(t, 0, 0.25), span(2.4, t, t + 0.4)),
          away = E.in(span(done, 0, 0.4)), sx = x + away * c.W * 0.3, sy = y - away * c.H * 0.55;
        night(g, c, dark);
        // its light on the floor
        g.save(); g.translate(lerp(sx, c.x, flare), c.floor + u); g.scale(1, 0.2);
        K.glow(g, 0, 0, (30 + 40 * flare) * u, '#ffb52e', 0.6 * dark * (1 - away) + 0.5 * flare); g.restore();
        lit(g, c, c.color, 0.8 * dark); lit(g, c, '#ffd23f', 0.6 * flare);
        path(g, 0, i);
        for (const [w, color, a] of [[5.6, '#ff8a1f', 0.28], [3, '#ffb52e', 0.75], [1.7, '#ffe37a', 1], [0.7, '#fffbe6', 1]]) {
          g.lineWidth = w * u * wide; g.strokeStyle = color; g.globalAlpha = a * fade; g.stroke();
        }
        // still white-hot behind the sparkler
        if (!done) { path(g, i - 14, i); g.lineWidth = 3.2 * u; g.strokeStyle = '#fff6cf'; g.globalAlpha = 0.8; g.stroke(); }
        g.globalAlpha = 1;
        streaks(g, t, sparks, 0.6, 0.08); streaks(g, t, burst, 1.05, 0.13);
        for (const s of burst) {
          const a = t - s.from; if (s.kind === 0 && a > 0 && a < s.life) glint(g, ...place(s, a), 4.5 * u * (1 - a / s.life), '#ffe37a');
        }
        for (const d of drips) {
          const a = t - d.from;
          if (a > 0 && a < 0.44) glint(g, d.x, d.y + d.v * a + 60 * u * a * a, d.r * Math.sin(Math.PI * (0.2 + a / 0.55)), '#ffd86b');
        }
        if (away < 1) sparkler(g, sx, sy, t);
      };
    },
  });

  // happy shooting stars with striped tails fall across the stage; where one lands it bounces and small stars splash up
  FX.add({
    name: 'meteor-shower', sfx: 'slidedown', time: 2.6,
    make(c) {
      const u = c.u, way = K.pick([-1, 1]), FALL = 0.55;
      const looks = [                                                            // the star and the three stripes of its tail
        ['#ffd23f', ['#ff5d8f', '#ffd23f', '#3fd0f5']], ['#ff7ac6', ['#ffb52e', '#ff7ac6', '#a77bff']],
        ['#4fc9ff', ['#8dea52', '#fff3a0', '#4fc9ff']], ['#ff9a3c', ['#ff4d6d', '#ffb52e', '#fff3a0']],
      ];
      const lanes = K.shuffle([0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.93]);
      const falls = [0.24, 0.46, 0.62, 0.8, 0.95, 1.12, 1.28, 1.45, 1.62].map((land, i) => {
        let x = i ? lanes[i - 1] * c.W : c.x - way * c.s * 0.4;
        if (Math.abs(x - c.x) < c.s * 0.38) x = c.x + (x < c.x ? -0.4 : 0.4) * c.s;             // beside the letter, not in front of it
        const y = c.floor + K.rand(-1, 7) * u, [color, stripes] = looks[i % 4], r = K.rand(5.6, 7.6) * u * (i ? 1 : 1.15);
        const bits = Array.from({ length: 8 }, (_, k) => ({
          vx: (k - 3.5 + K.rand(-0.4, 0.4)) * 8.5 * u, vy: K.rand(38, 80) * u,
          r: K.rand(1.5, 2.9) * u, color: K.pick(stripes), spin: K.rand(-9, 9),
        }));
        return { land, x, y, r, color, stripes, bits };
      });
      falls.forEach((f, i) => { if (i % 2 === 0) c.sound('pop', f.land); }); c.sound('sparkle', 0.24); c.sound('sparkle', 1.1);
      const face = (color) => art('meteor' + color, 160, 160, (q) => {
        star(q, 80, 80, 62, color); q.fillStyle = '#4a2340';
        for (const s of [-1, 1]) { q.beginPath(); q.ellipse(80 + s * 14, 76, 5, 7.5, 0, 0, TAU); q.fill(); }
        q.strokeStyle = '#4a2340'; q.lineWidth = 4.5; q.lineCap = 'round';
        q.beginPath(); q.arc(80, 84, 11, 0.25, Math.PI - 0.25); q.stroke();
        q.fillStyle = '#fff'; for (const s of [-1, 1]) { K.circle(q, 80 + s * 14 + 2, 73, 2.2); q.fill(); }
        q.fillStyle = 'rgba(255,80,110,.45)';
        for (const s of [-1, 1]) { q.beginPath(); q.ellipse(80 + s * 27, 88, 6, 4, 0, 0, TAU); q.fill(); }
      });
      /** where a star is: k = 0 above the screen, k = 1 on the floor */
      const where = (f, k) => {
        const high = f.y + 14 * u; return [f.x + way * high * 0.85 * (1 - k), f.y - f.r * 0.7 - high * (1 - k ** 1.35)];
      };
      return (g, t) => {
        night(g, c, 0.85 * Math.min(span(t, 0, 0.25), span(2.5, t, t + 0.4)));
        for (const f of falls) {
          const k = 1 + (t - f.land) / FALL, a = t - f.land; if (k < 0) continue;
          if (a < 0.3) {                                                         // three stripes, wide at the star and pointed at the end
            const pts = []; for (let i = 0; i <= 10; i++) pts.push(where(f, clamp(k - 0.01 - i * 0.05, 0, 1)));
            const alpha = 1 - span(a, 0, 0.22), dx = pts[0][0] - pts[10][0],
              dy = pts[0][1] - pts[10][1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
            f.stripes.forEach((color, j) => {
              g.beginPath();
              for (let i = 0; i <= 10; i++) {
                const o = f.r * 0.62 * (j - 1.5) * (1 - i / 10); g.lineTo(pts[i][0] + nx * o, pts[i][1] + ny * o);
              }
              for (let i = 10; i >= 0; i--) {
                const o = f.r * 0.62 * (j - 0.5) * (1 - i / 10); g.lineTo(pts[i][0] + nx * o, pts[i][1] + ny * o);
              }
              g.closePath(); g.globalAlpha = 0.92 * alpha; g.fillStyle = color; g.fill();
            });
            g.globalAlpha = 1;
          }
          if (a < 0) {
            const [x, y] = where(f, k); K.glow(g, x, y, f.r * 2.4, f.color, 0.6);
            put(g, face(f.color), x, y, f.r * 2.9, f.r * 2.9, way * 0.25 + Math.sin(t * 14) * 0.12); continue;
          }
          const e = E.out(span(a, 0, 0.5));
          ring(g, f.x, f.y, f.r * (0.8 + 2.4 * e), 2.4 * u * (1 - e), f.color, 1.4 * (1 - e), 0.3);
          K.glow(g, f.x, f.y - f.r * 0.4, f.r * 3.2, f.color, 0.8 * (1 - span(a, 0, 0.35)));
          for (const b of f.bits) {
            const s = Math.min(1, a * 14) * (1 - E.in(span(a, 0.45, 0.85)));
            if (s > 0) star(g, f.x + b.vx * a, f.y - hop(a, 1.5 * u, b.vy, 210 * u), b.r * s, b.color, b.spin * a);
          }
          const flat = Math.exp(-10 * a) * Math.cos(a * 22),
            up = hop(Math.max(0, a - 0.05), 0, 62 * u, 250 * u), s = 1 - E.in(span(a, 0.35, 0.72));
          if (s > 0) {
            g.save(); g.translate(f.x, f.y - up); g.scale(s * (1 + 0.42 * flat), s * (1 - 0.42 * flat));
            put(g, face(f.color), 0, -f.r * 0.75, f.r * 2.9, f.r * 2.9, Math.sin(a * 13) * 0.2); g.restore();
          }
        }
        lit(g, c, '#ffd23f', 0.6 * Math.exp(-5 * Math.max(0, t - 0.24)) * span(t, 0.2, 0.26) + 0.45 * (1 - span(t, 0, 0.2)));
      };
    },
  });

  // a tunnel of rainbow rings with little lamps shoots out of the letter towards you, and stars fly through it
  FX.add({
    name: 'light-tunnel', sfx: 'whooshes', time: 2.1, hide: 1.9, big: true,
    make(c) {
      const u = c.u, GAP = 0.15, SPEED = 0.42, LAST = 1.3,
        colors = ['#ff4d6d', '#ff9a1f', '#ffd92e', '#4de36a', '#2fd0f0', '#5a7dff', '#c45cff'],
        first = K.int(0, 6), a0 = K.rand(0, TAU), way = K.pick([-1, 1]);
      const stars = spread(c, 26, (i, v) => ({
        from: 0.02 + v * 1.3, a: i * 2.4 + K.rand(-0.3, 0.3), far: K.rand(0.45, 0.8),
        r: K.rand(0.07, 0.13), color: K.pick(colors), spin: K.rand(-5, 5)
      }));
      /** z = 0 at the letter, z = 1 at your nose: [x, y, radius of the tunnel] */
      const look = (z, t) => {
        const e = z * z, r = c.s * 0.56 / (1 - 0.95 * Math.min(z, 1));
        return [
          lerp(c.x, c.W * 0.5, e) + Math.sin(a0 + t * 2.6 - z * 2.5) * 11 * u * e,
          lerp(c.y - c.s * 0.01, c.H * 0.46, e) + Math.cos(a0 + t * 2 - z * 2.5) * 9 * u * e, r
        ];
      };
      c.sound('slideup', 0.1); c.sound('sparkle', LAST);
      return (g, t) => {
        const open = E.out(span(t, 0, 0.5)), rush = 1.25 * E.in(span(t, LAST, 1.95)), list = [];
        night(g, c, 0.75 * Math.min(span(t, 0, 0.25), span(2.05, t, t + 0.4)));
        for (let j = -5; j <= 6; j++) {
          const z = (j * GAP + SPEED * Math.min(t, LAST)) * open + rush;
          if (z > rush && z < 1) list.push({ z, color: colors[(j + first + 14) % 7] });
        }
        list.sort((p, q) => p.z - q.z);                                          // far rings first
        K.glow(g, c.x, c.y, c.s * 0.95, '#fff0b0', 0.5 * open * (1 - span(t, 1.45, 1.9)));
        for (const r of list) {
          const [x, y, R] = look(r.z, t), [x2, y2, R2] = look(Math.min(0.99, r.z + GAP * open), t),
            al = Math.min(1, span(r.z - rush, 0, 0.05) + 1 - open) * (1 - span(r.z, 0.8, 0.98)), w = R * 0.115;
          // the wall up to the next ring
          g.globalAlpha = 0.17 * al; g.fillStyle = r.color; g.beginPath();
          g.arc(x2, y2, R2, 0, TAU); g.arc(x, y, R, 0, TAU, true); g.fill();
          g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = K.shade(r.color, -0.32); K.circle(g, x, y, R); g.stroke();
          g.lineWidth = w * 0.74; g.strokeStyle = r.color; K.circle(g, x + w * 0.05, y - w * 0.07, R); g.stroke();
          g.beginPath();
          for (let i = 0; i < 14; i++) {
            const a = i / 14 * TAU + way * t * 0.9 + r.z * 3, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
            g.moveTo(px + w * 0.2, py); g.arc(px, py, w * 0.2, 0, TAU);
          }
          g.fillStyle = '#fffbe0'; g.fill(); g.globalAlpha = 1;
        }
        const pop = t - 1.6, spring = pop > 0 ? Math.exp(-9 * pop) * Math.sin(pop * 25) : 0,
          beat = Math.sin(t * TAU * SPEED / GAP) * open * (1 - span(t, LAST - 0.2, LAST));
        hero(g, c, t, 1.9, { sx: 1 + 0.05 * beat + 0.14 * spring, sy: 1 + 0.05 * beat - 0.14 * spring });
        for (const s of stars) {
          const z = (t - s.from) * 0.95 + rush * 0.5; if (t < s.from || z > 1 || s.from > LAST) continue;
          const [x, y, R] = look(z, t), a = s.a + way * t * 0.5;
          star(
            g, x + Math.cos(a) * R * s.far, y + Math.sin(a) * R * s.far,
            Math.min(R * s.r * span(z, 0, 0.12), 14 * u), s.color, s.spin * t, 1 - span(z, 0.86, 0.98)
          );
        }
      };
    },
  });

  // glowing paper lanterns, each with the letter on it, swing out of the letter and float up into the night
  FX.add({
    name: 'lantern-rise', sfx: 'harp', time: 2.6,
    make(c) {
      const u = c.u;
      const tints = [['#ff8a2e', '#a8321a'], ['#ff5f86', '#9c1f56'], ['#ffc02e', '#a85a08'], ['#b06bff', '#5226a0'], ['#3fbdf0', '#125a86']];
      const paper = (color) => art('lantern' + color, 160, 200, (q) => {
        const body = () => {
          q.beginPath(); q.moveTo(44, 20); q.bezierCurveTo(-6, 44, 8, 128, 44, 168); q.lineTo(116, 168);
          q.bezierCurveTo(152, 128, 166, 44, 116, 20); q.quadraticCurveTo(80, 8, 44, 20); q.closePath();
        };
        body();
        q.fillStyle = blend(q.createLinearGradient(0, 10, 0, 170), 0, K.shade(color, -0.22), 0.45, color, 1, K.shade(color, 0.45));
        q.fill(); q.save(); q.clip();
        q.fillStyle = blend(
          q.createRadialGradient(80, 160, 4, 80, 140, 118), 0, '#fffbe0', 0.3,
          'rgba(255,240,150,.85)', 0.65, 'rgba(255,220,100,.35)', 1, 'rgba(255,200,80,0)'
        );
        q.fillRect(0, 0, 160, 200);
        q.fillStyle = blend(
          q.createLinearGradient(8, 0, 152, 0), 0, 'rgba(90,0,60,.38)', 0.3, 'rgba(90,0,60,0)',
          0.72, 'rgba(255,255,255,0)', 0.86, 'rgba(255,255,255,.45)', 1, 'rgba(255,255,255,0)'
        );
        q.fillRect(0, 0, 160, 200);
        q.strokeStyle = 'rgba(120,30,40,.22)'; q.lineWidth = 2.5;
        for (const s of [-1, -0.36, 0.36, 1]) {
          q.beginPath(); q.moveTo(80 + s * 30, 14); q.bezierCurveTo(80 + s * 72, 50, 80 + s * 66, 124, 80 + s * 34, 170); q.stroke();
        }
        q.restore();
        q.beginPath(); q.ellipse(80, 168, 37, 8.5, 0, 0, TAU); q.fillStyle = '#8a4a1c'; q.fill();
        q.beginPath(); q.ellipse(80, 168, 30, 5.5, 0, 0, TAU); q.fillStyle = '#fff3a8'; q.fill();
        K.drop(q, 80, 170, 13); q.fillStyle = '#ffb52e'; q.fill(); K.drop(q, 80, 173, 8); q.fillStyle = '#fffbe0'; q.fill();
      });
      const lanterns = Array.from({ length: 11 }, (_, i) => {
        const h = lerp(14, 27, ((i * 7) % 11) / 10) * u, from = i < 2 ? 0 : i * 0.09 - 0.09,
          side = [-0.5, 0.42, -0.12, 0.85, -0.85, 0.2, -0.33, 0.62, -0.66, 0.05, 0.36][i];
        return {
          h, from, to: from + K.rand(1.55, 1.75), x: clamp(c.x + side * c.W * 0.44 + K.rand(-2, 2) * u, h * 0.55, c.W - h * 0.55),
          swing: K.rand(0, TAU), tint: tints[(i * 2 + (i > 4 ? 1 : 0)) % 5], bend: K.rand(2, 5) * u
        };
      }).sort((a, b) => a.h - b.h);
      const embers = c.many(26, () => ({
        l: K.pick(lanterns), from: K.rand(0.1, 1.9), x: K.rand(-3, 3) * u, r: K.rand(1.2, 2.4) * u, v: K.rand(4, 12) * u
      }));
      const stars = c.many(16, () => ({
        x: K.rand(0.05, 0.95) * c.W, y: K.rand(0.04, 0.7) * c.y, r: K.rand(1, 2.2) * u, beat: K.rand(0, TAU)
      }));
      c.sound('wind', 0.1);
      function where(l, t) {
        const k = span(t, l.from, l.to), up = 0.17 * E.out(span(k, 0, 0.2)) + 0.83 * k ** 1.9;
        return [lerp(c.x, l.x, 1 - (1 - k) ** 2.2) + Math.sin(t * 2.6 + l.swing) * l.bend * k, lerp(c.y - c.s * 0.08, -l.h * 0.75, up)];
      }
      return (g, t) => {
        const on = Math.min(span(t, 0, 0.25), span(2.42, t, t + 0.45));
        night(g, c, on); for (const s of stars) glint(g, s.x, s.y, s.r * (0.75 + 0.35 * Math.sin(t * 5 + s.beat)), '#fff2c8', on * 0.8);
        lit(g, c, '#ffd07a', 0.75 * span(t, 0, 0.08) * (1 - span(t, 0.45, 0.8)));
        g.save(); g.translate(c.x, c.floor); g.scale(1, 0.22);
        K.glow(g, 0, 0, c.s * 1.2, '#ffd98a', 0.55 * on * (1 - span(t, 0.5, 1.3))); g.restore();
        for (const e of embers) {
          const a = (t - e.from) / 0.7;
          if (a > 0 && a < 1 && t > e.l.from + 0.1) {
            const [x, y] = where(e.l, e.from); glint(g, x + e.x, y + e.l.h * 0.5 + e.v * a, e.r * (1 - a), '#ffd86b');
          }
        }
        for (const l of lanterns) {
          if (t < l.from) continue;
          const [x, y] = where(l, t), a = t - l.from, puff = E.back(span(a + 0.05, 0, 0.32)),
            rot = 0.2 * Math.sin(t * 3.3 + l.swing) * Math.min(1, a * 2), w = l.h * 0.8, light = 0.9 + 0.1 * Math.sin(t * 8 + l.swing);
          K.glow(g, x, y + l.h * 0.12, l.h * 1.05 * puff, '#ff9a2e', 0.55 * light);
          g.save(); g.translate(x, y); g.rotate(rot);
          g.scale(puff * (1 + 0.04 * Math.sin(t * 6 + l.swing)), puff * (1 - 0.04 * Math.sin(t * 6 + l.swing)));
          put(g, paper(l.tint[0]), 0, 0, w, l.h); K.letter(g, c.ch, 0, -l.h * 0.03, l.h * 0.52, l.tint[1], { alpha: 0.85 }); g.restore();
          K.glow(g, x - Math.sin(rot) * l.h * 0.34, y + Math.cos(rot) * l.h * 0.34, l.h * 0.4 * puff, '#ffe9a0', 0.75 * light);
        }
      };
    },
  });

  // a mirror ball drops on a string above the letter; its coloured spots travel over the whole stage and the letter dances
  FX.add({
    name: 'disco-ball', sfx: 'march', time: 2.6, hide: 2.3, big: true,
    make(c) {
      const u = c.u, head = c.y - c.s * 0.36, R = clamp(head * 0.37, 9 * u, 15 * u),
        rest = Math.max(head - R - 2 * u, R * 1.2), low = c.el ? 0 : Math.max(0, rest + R + 2 * u - head),
        far = Math.max(c.W, c.H) * 0.33, way = K.pick([-1, 1]), a0 = K.rand(0, TAU);
      const colors = ['#ff4fa0', '#ffd23f', '#3fd8ff', '#7bea5a', '#b06bff', '#ff8a2e'], ROWS = 10, COLS = 20;
      const spot = (color) => art('spot' + color, 64, 64, (q) => {
        q.fillStyle = blend(
          q.createRadialGradient(32, 32, 0, 32, 32, 32), 0, K.shade(color, 0.75), 0.35,
          K.shade(color, 0.25), 0.72, tint(color, 0.95), 0.86, tint(color, 0.5), 1, tint(color, 0)
        );
        q.fillRect(0, 0, 64, 64);
      });
      const spots = [];
      [-1.02, -0.7, -0.36, 0, 0.36, 0.72, 1.05].forEach((up, r) => {
        for (let i = 0; i < 11; i++) spots.push({
          up, a: (i + (r % 2) * 0.5) / 11 * TAU, color: colors[(i * 2 + r) % 6], beam: (i + r) % 4 === 0
        });
      });
      const ray = art('disco lamp', 256, 64, (q) => {
        q.globalCompositeOperation = 'lighter';
        for (let i = 1; i <= 8; i++) {
          q.fillStyle = 'rgba(255,226,130,.12)'; q.beginPath(); q.moveTo(0, 32 - i);
          q.lineTo(256, 32 - i * 3.6); q.lineTo(256, 32 + i * 3.6); q.lineTo(0, 32 + i); q.fill();
        }
      });
      const mirrors = [];
      for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) mirrors.push({
        r, i, tone: K.rand(-0.16, 0.16),
        rgb: K.pick([[255, 120, 190], [255, 225, 120], [120, 225, 255], [200, 150, 255], [235, 245, 255], [235, 245, 255]])
      });
      return (g, t) => {
        const on = Math.min(span(t, 0, 0.3), span(2.5, t, t + 0.4)), out = span(t, 2.02, 2.42), late = Math.max(0, t - 0.13);
        const drop = lerp(-R * 1.4, rest, E.out(span(t, 0, 0.24))), bounce = R * 0.5 * Math.exp(-4.5 * late) * Math.sin(late * 15),
          dip = R * 0.25 * Math.sin(Math.PI * span(out, 0, 0.45)), pull = (rest + R * 2) * E.in(span(out, 0.3, 1));
        const x = c.x + Math.sin(t * 3) * 0.6 * u, y = drop + bounce + dip - pull, turn = a0 + way * t * 0.95;
        night(g, c, on);
        const lx = c.W * 1.02, ly = -4 * u, long = Math.hypot(lx - x, ly - y);   // a lamp in the corner shines on the ball
        g.save(); g.translate(lx, ly); g.rotate(Math.atan2(y - ly, x - lx));
        shine(g, () => put(g, ray, long * 0.55, 0, long * 1.1, R * 2.6, 0, on * (1 - out) * 0.6)); g.restore();
        // a light goes from the ball straight on to the wall: fast at the sides, slow in the middle
        for (const s of spots) {
          const a = Math.atan2(Math.sin(s.a + turn), Math.cos(s.a + turn)), k = Math.cos(a); if (k < 0.2) continue;
          const sx = x + Math.tan(a) * far, sy = rest + Math.tan(s.up) / k * far * 0.62,
            r = 4.2 * u * Math.min(2.2, 0.6 + 0.4 / k), al = on * Math.min(1, (k - 0.2) * 3) * 0.88;
          if (sy < -r || sy > c.H + r || sx < -2 * r || sx > c.W + 2 * r) continue;
          const dx = sx - x, dy = sy - y, d = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
          if (s.beam && d > R) {
            g.globalAlpha = al * 0.3; g.fillStyle = s.color; g.beginPath(); g.moveTo(x, y);
            g.lineTo(sx - dy / d * r * 0.8, sy + dx / d * r * 0.8);
            g.lineTo(sx + dy / d * r * 0.8, sy - dx / d * r * 0.8); g.fill(); g.globalAlpha = 1;
          }
          put(g, spot(s.color), sx, sy, r * 2 * Math.min(1.9, 1 / k), r * 2, rot, al);
        }
        const beat = t * 6.283, dance = span(t, 0.25, 0.5) * (1 - span(t, 1.9, 2.25)), b = Math.abs(Math.sin(beat));
        hero(g, c, t, 2.3, {
          dx: Math.sin(beat) * c.s * 0.07 * dance, lift: c.s * 0.08 * b * dance - low,
          sx: 1 + (0.09 - 0.14 * b) * dance, sy: 1 + (0.13 * b - 0.09) * dance, rot: Math.sin(beat) * 0.15 * dance
        });
        // the ball: string, cap and rows of small mirrors
        g.strokeStyle = '#e8d6a0'; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(c.x, 0); g.lineTo(x, y - R); g.stroke();
        K.glow(g, x, y, R * 2, '#bfd8ff', 0.4 * on);
        K.box(g, x - R * 0.2, y - R * 1.14, R * 0.4, R * 0.24, R * 0.06); g.fillStyle = '#e0a52e'; g.fill();
        K.circle(g, x, y, R); g.fillStyle = '#2b3350'; g.fill();
        for (const m of mirrors) {
          const a = Math.atan2(Math.sin(m.i / COLS * TAU + turn * 1.4), Math.cos(m.i / COLS * TAU + turn * 1.4));
          if (Math.abs(a) > 1.5) continue;
          const v = ((m.r + 0.5) / ROWS - 0.5) * Math.PI, dv = Math.PI / ROWS * 0.44, da = TAU / COLS * 0.45,
            P = (q, w) => g.lineTo(x + Math.sin(q) * Math.cos(w) * R, y + Math.sin(w) * R);
          const side = 0.5 * (Math.sin(a) * Math.cos(v) * 0.6 - Math.sin(v) * 0.75),               // bright on the upper right
            wink = 0.45 * Math.max(0, Math.sin(a * 3 + m.r * 1.7 + m.tone * 20 + t * 4)) ** 6,
            light = clamp(0.52 + side + m.tone + wink), mix = (dark, i) => Math.round(lerp(dark, m.rgb[i], light));
          g.fillStyle = `rgb(${mix(52, 0)},${mix(64, 1)},${mix(104, 2)})`;
          g.beginPath(); P(a - da, v - dv); P(a + da, v - dv); P(a + da, v + dv); P(a - da, v + dv); g.closePath(); g.fill();
        }
        for (let i = 0; i < 4; i++) {
          const k = Math.max(0, Math.sin(t * 6 + i * 1.7));
          glint(g, x + R * [0.42, -0.35, 0.1, 0.66][i], y - R * [0.5, 0.3, -0.35, 0.05][i], R * 0.42 * k, '#ffffff', on, t * 0.6);
        }
      };
    },
  });

  // the pictures in the stars. stars: closed lines from star to star | parts: the coloured pieces, x y x y ... | lines: extra strokes
  const FIGURES = [
    // cat
    { glow: '#ffa53c', eyes: [[-0.27, -0.06], [0.27, -0.06]], smile: [0, 0.3, 0.11],
      stars: [[
        [-0.64, 0.12], [-0.7, -0.88], [-0.27, -0.54], [0.27, -0.54], [0.7, -0.88], [0.64, 0.12], [0.38, 0.58], [0, 0.74], [-0.38, 0.58]
      ]],
      parts: [
        ['#ff9f35', [-0.64, 0.12, -0.7, -0.88, -0.27, -0.54, 0.27, -0.54, 0.7, -0.88, 0.64, 0.12, 0.38, 0.58, 0, 0.74, -0.38, 0.58]],
        ['#ff7f9e', [-0.61, -0.66, -0.58, -0.32, -0.38, -0.46]], ['#ff7f9e', [0.61, -0.66, 0.58, -0.32, 0.38, -0.46]],
        ['#fff0d6', [-0.2, 0.22, 0.2, 0.22, 0.31, 0.44, 0, 0.66, -0.31, 0.44]], ['#ff4f7e', [-0.1, 0.17, 0.1, 0.17, 0, 0.29]]
      ],
      lines: [[-0.42, 0.2, -1.04, 0.08], [-0.42, 0.32, -1, 0.42], [0.42, 0.2, 1.04, 0.08], [0.42, 0.32, 1, 0.42]] },
    // fish
    { glow: '#2fc6f0', eyes: [[-0.52, -0.12]], smile: [-0.66, 0.12, 0.11],
      stars: [[
        [-0.98, 0.02], [-0.6, -0.44], [-0.05, -0.56], [0.42, -0.14], [0.96, -0.58],
        [0.8, 0.02], [0.96, 0.62], [0.42, 0.18], [-0.05, 0.58], [-0.6, 0.46]
      ]],
      parts: [
        ['#ffa82e', [-0.24, -0.5, 0.1, -0.9, 0.22, -0.32]],
        ['#25b9ea', [-0.98, 0.02, -0.6, -0.44, -0.05, -0.56, 0.42, -0.14, 0.42, 0.18, -0.05, 0.58, -0.6, 0.46]],
        ['#ffa82e', [0.42, -0.14, 0.96, -0.58, 0.8, 0.02, 0.96, 0.62, 0.42, 0.18]], ['#ffd76a', [-0.14, -0.12, 0.16, 0.06, -0.14, 0.26]]
      ],
      lines: [[-0.24, -0.5, 0.1, -0.9, 0.22, -0.32]] },
    // boat
    { glow: '#ff5d7e', eyes: [[-0.2, 0.5], [0.2, 0.5]], smile: [0, 0.55, 0.11],
      stars: [
        [[-0.92, 0.32], [0.92, 0.32], [0.55, 0.84], [-0.55, 0.84]],
        [[0.06, -0.86], [0.78, 0.18], [0.06, 0.18]], [[-0.08, -0.6], [-0.08, 0.18], [-0.66, 0.18]]
      ],
      parts: [
        ['#ff4f74', [-0.92, 0.32, 0.92, 0.32, 0.55, 0.84, -0.55, 0.84]], ['#fff0cf', [0.06, -0.86, 0.78, 0.18, 0.06, 0.18]],
        ['#39c4f2', [-0.08, -0.6, -0.08, 0.18, -0.66, 0.18]], ['#ffc72e', [0, -1.04, 0.34, -0.96, 0, -0.86]]
      ],
      lines: [[0, 0.32, 0, -1.04]] },
    // duck
    { glow: '#ffd02e', eyes: [[-0.32, -0.52]], smile: null,
      stars: [[
        [-1, -0.32], [-0.62, -0.48], [-0.5, -0.8], [-0.14, -0.84], [0.02, -0.44], [0.14, -0.04],
        [0.6, -0.1], [0.98, -0.46], [0.9, 0.3], [0.46, 0.7], [-0.32, 0.7], [-0.68, 0.28], [-0.5, -0.12]
      ]],
      parts: [
        ['#ffc928', [
          -0.62, -0.48, -0.5, -0.8, -0.14, -0.84, 0.02, -0.44, 0.14, -0.04, 0.6, -0.1,
          0.98, -0.46, 0.9, 0.3, 0.46, 0.7, -0.32, 0.7, -0.68, 0.28, -0.5, -0.12
        ]],
        ['#ff7a2e', [-1, -0.32, -0.62, -0.48, -0.5, -0.12]], ['#ff9f1f', [-0.1, 0.16, 0.56, 0.1, 0.4, 0.44, 0.06, 0.48]]
      ],
      lines: [[-0.1, 0.16, 0.56, 0.1, 0.4, 0.44, 0.06, 0.48, -0.1, 0.16]] },
  ];

  // stars fly out of the letter and lines join them: a cat, a fish, a boat or a duck lights up in the sky, dances and flies apart
  FX.add({
    name: 'constellation', sfx: 'musicbox', time: 2.6,
    make(c) {
      const u = c.u, f = K.pick(FIGURES), Z = Math.max(21 * u, Math.min(c.W * 0.36, c.y * 0.55)),
        X = clamp(c.x, Z * 1.08, c.W - Z * 1.08), Y = Math.max(Z * 1.06, c.y - c.s * 0.4 - Z * 0.75), OFF = 2.08, stars = [], edges = [];
      f.stars.forEach((ring) => ring.forEach(([x, y], i) => {
        const n = stars.length; edges.push([n, i === ring.length - 1 ? n - i : n + 1]);
        stars.push({
          x, y, bend: K.rand(-0.5, 0.5), beat: K.rand(0, TAU), r: K.rand(3.3, 4.6) * u,
          a: K.rand(0, TAU), spin: K.rand(3, 7) * K.pick([-1, 1]), v: K.rand(0.7, 1.5)
        });
      }));
      const step = Math.min(0.07, 0.72 / stars.length); stars.forEach((s, i) => { s.at = 0.24 + i * step; });
      const DONE = 0.24 + (stars.length - 1) * step + 0.1,
        little = c.many(18, () => ({ x: K.rand(-1.5, 1.5), y: K.rand(-1.1, 1), r: K.rand(1.2, 2.8) * u, beat: K.rand(0, TAU) }));
      c.sound('chime', DONE);
      const sheen = keep('figure sheen', () => blend(
        pen.createLinearGradient(0.7, -0.9, -0.5, 0.9), 0, 'rgba(255,255,255,.6)', 0.45, 'rgba(255,255,255,0)', 1, 'rgba(60,0,90,.35)'
      ));
      return (g, t) => {
        const on = Math.min(span(t, 0, 0.25), span(2.55, t, t + 0.4)), dance = span(t, DONE, DONE + 0.15) * (1 - span(t, OFF - 0.1, OFF)),
          b = (t - DONE) * 7.4, hopping = Math.abs(Math.sin(b)) * dance, away = Math.max(0, t - OFF), lines = 1 - span(away, 0, 0.16),
          pop = t > DONE ? E.back(span(t, DONE, DONE + 0.28)) : 0;
        night(g, c, on);
        for (const s of little) glint(g, X + s.x * Z, Y + s.y * Z, s.r * (0.7 + 0.4 * Math.sin(t * 6 + s.beat)), '#cfe6ff', on * 0.8);
        K.glow(g, X, Y, Z * 1.6, f.glow, 0.3 * pop * lines); lit(g, c, c.color, 0.7 * on);
        lit(g, c, '#fff3c8', 0.8 * (1 - span(t, 0.08, 0.5)) * span(t, 0, 0.05));
        const rot = Math.sin(b) * 0.13 * dance, sx = Z * (1 - 0.06 * hopping + 0.04 * dance),
          sy = Z * (1 + 0.08 * hopping - 0.05 * dance), oy = Y - hopping * Z * 0.1;
        g.save(); g.translate(X, oy); g.rotate(rot); g.scale(sx, sy);
        if (pop > 0 && lines > 0) {                                              // the figure gets its colour, its eyes and its smile
          g.globalAlpha = 0.88 * clamp(pop) * lines;
          f.parts.forEach(([color, q], i) => {
            g.beginPath(); for (let k = 0; k < q.length; k += 2) g.lineTo(q[k], q[k + 1]);
            g.closePath(); g.fillStyle = color; g.fill(); if (i < 4) { g.fillStyle = sheen; g.fill(); }
          });
          g.globalAlpha = lines; const blink = t % 0.8 > 0.7 ? 0.2 : 1;
          for (const [x, y] of f.eyes) {
            g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 0.105 * pop, 0.13 * pop * blink, 0, 0, TAU); g.fill();
            g.fillStyle = '#26305c'; g.beginPath(); g.ellipse(x - 0.01, y + 0.015, 0.062 * pop, 0.085 * pop * blink, 0, 0, TAU);
            g.fill(); g.fillStyle = '#fff'; K.circle(g, x + 0.018, y - 0.02, 0.026 * pop * blink); g.fill();
          }
          if (f.smile) {
            const [mx, my, r] = f.smile; g.strokeStyle = '#26305c'; g.lineWidth = 0.045;
            g.beginPath(); g.arc(mx, my, r * pop, 0.35, Math.PI - 0.35); g.stroke();
          }
        }
        g.beginPath();                                                           // the lines between the stars
        for (const [i, j] of edges) {
          const p = stars[i], q = stars[j], k = span(t, Math.max(p.at, q.at), Math.max(p.at, q.at) + 0.12);
          if (k > 0) { g.moveTo(p.x, p.y); g.lineTo(lerp(p.x, q.x, k), lerp(p.y, q.y, k)); }
        }
        if (pop > 0) for (const l of f.lines) {
          g.moveTo(l[0], l[1]);
          for (let i = 2; i < l.length; i += 2) g.lineTo(lerp(l[0], l[i], clamp(pop)), lerp(l[1], l[i + 1], clamp(pop)));
        }
        for (const [w, color, a] of [[2.8, f.glow, 0.4], [1.25, '#d6ecff', 0.95], [0.5, '#ffffff', 1]]) {
          g.lineWidth = w * u / Z; g.strokeStyle = color; g.globalAlpha = a * lines; g.stroke();
        }
        g.restore();
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (const s of stars) {                                                 // the stars themselves: out of the letter, dance, away
          const k = span(t, s.at - 0.24, s.at); if (k <= 0 && t > 0.05 && t < s.at - 0.24) continue;
          let x = X + (s.x * sx * cr - s.y * sy * sr), y = oy + (s.x * sx * sr + s.y * sy * cr);
          const dx = x - c.x, dy = y - c.y, e = E.out(k);
          if (k < 1) { const w = Math.sin(Math.PI * k) * s.bend * 0.6; x = c.x + dx * e - dy * w; y = c.y + dy * e + dx * w; }
          const e2 = away * s.v; x += Math.cos(s.a) * Z * 1.6 * e2; y += Math.sin(s.a) * Z * 1.2 * e2 + 90 * u * away * away;
          const land = t > s.at ? Math.exp(-9 * (t - s.at)) : 0,
            r = s.r * (0.55 + 0.45 * k + 0.7 * land + 0.12 * Math.sin(t * 9 + s.beat)) * (1 - E.in(span(away, 0.1, 0.46)));
          K.glow(g, x, y, r * 2.4, '#ffe08a', 0.7);
          star(g, x, y, r, '#ffd84a', (k < 1 ? (1 - k) * 5 : 0) + s.spin * away + Math.sin(t * 5 + s.beat) * 0.12);
          if (land > 0.05) glint(g, x, y, s.r * 2.6 * land, '#ffffff', land);
        }
      };
    },
  });

  // one glowing neon line draws a happy doodle around the letter (heart, star, flower or smile) and runs away in curls
  FX.add({
    name: 'neon-doodle', sfx: 'slideup', time: 2.4,
    make(c) {
      const [kind, color, other] = K.pick([
        ['heart', '#ff3f8f', '#ffa52e'], ['star', '#ffc92e', '#3fd8ff'], ['flower', '#c45cff', '#ff6fb8'], ['smile', '#35e07f', '#ffd92e'],
      ]);
      const u = c.u, way = K.pick([-1, 1]), S = c.s * 0.84, X = c.x, Y = c.y - c.s * 0.07;

      // the doodle as one long line of points, 1 = S; it starts at the bottom in the middle
      const line = [];
      /** n points of a curve: from, two points that pull at it, to */
      const bend = (n, ...q) => {
        for (let i = 0; i < n; i++) {
          const t = i / n, r = 1 - t,
            f = (k) => r * r * r * q[k] + 3 * r * r * t * q[k + 2] + 3 * r * t * t * q[k + 4] + t * t * t * q[k + 6];
          line.push([f(0), f(1)]);
        }
      };
      /** n points once around, r(k) = how far from the middle */
      const round = (n, r) => {
        for (let i = 0; i < n; i++) { const k = i / n, a = Math.PI / 2 + k * TAU; line.push([Math.cos(a) * r(k), Math.sin(a) * r(k)]); }
      };
      if (kind === 'heart') {
        bend(30, 0, 0.86, -0.42, 0.5, -1.2, 0.12, -1.06, -0.46); bend(24, -1.06, -0.46, -0.94, -1.06, -0.22, -1.04, 0, -0.5);
        bend(24, 0, -0.5, 0.22, -1.04, 0.94, -1.06, 1.06, -0.46); bend(30, 1.06, -0.46, 1.2, 0.12, 0.42, 0.5, 0, 0.86);
      }
      if (kind === 'star') {
        const V = (j) => { const a = Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 1.3 : 0.68; return [Math.cos(a) * r, Math.sin(a) * r]; };
        for (let j = 0; j < 10; j++) bend(12, ...V(j), ...V(j), ...V(j + 1), ...V(j + 1));
      }
      if (kind === 'flower') round(140, (k) => 0.76 + 0.4 * Math.abs(Math.sin(k * 6 * Math.PI)) ** 0.7);
      if (kind === 'smile') round(110, () => 1);
      const shapeEnd = line.length, foot = line[0][1];                           // then it runs away in two loops
      for (let i = 0; i <= 90; i++) {
        const k = i / 90, a = k * TAU * 2; line.push([3.6 * k + 0.4 * Math.sin(a), foot + 0.36 * (Math.cos(a) - 1) * Math.min(1, k * 4)]);
      }
      const pts = line.map(([x, y]) => [X + way * x * S, Y + y * S]), N = pts.length - 1, DRAWN = 0.78;
      const small = spread(c, 12, (i, v) => {
        const a = -0.1 - (v + 0.04) * (Math.PI - 0.2);
        return {
          a, far: K.rand(1.35, 1.8), r: K.rand(2.8, 5) * u, late: K.rand(0, 0.3), spin: K.rand(-0.4, 0.4), color: i % 2 ? color : other
        };
      });
      c.sound('sparkle', DRAWN);
      /** a small doodle of the same kind */
      function little(g, x, y, r, rot) {
        if (kind === 'heart') K.heart(g, x, y, r, rot);
        if (kind === 'star') K.star(g, x, y, r, 5, 0.5, rot);
        if (kind === 'smile') {
          K.circle(g, x, y, r * 0.9); g.moveTo(x + r * 0.45, y + r * 0.1); g.arc(x, y + r * 0.1, r * 0.45, 0, Math.PI);
          for (const s of [-0.3, 0.3]) { g.moveTo(x + s * r, y - r * 0.3); g.lineTo(x + s * r, y - r * 0.25); }
        }
        if (kind === 'flower') {
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const a = i / 40 * TAU, far = r * (0.55 + 0.45 * Math.abs(Math.sin(a * 2.5)));
            g.lineTo(x + Math.cos(a + rot) * far, y + Math.sin(a + rot) * far);
          }
        }
      }
      /** a neon tube: a wide dim light, the coloured tube and a white-hot heart */
      const tube = (g, path, wide, hue, alpha) => {
        path();
        for (const [w, col, a] of [[9, hue, 0.13], [5.2, hue, 0.3], [3, hue, 1], [1.1, '#fff', 0.92]]) {
          g.lineWidth = w * u * wide; g.strokeStyle = col; g.globalAlpha = a * alpha; g.stroke();
        }
        g.globalAlpha = 1;
      };
      return (g, t) => {
        // the light goes from point 0 to head; later the line is wiped away up to back
        const run = span(t, DRAWN, 1.2), head = t < DRAWN ? E.sine(t / DRAWN) * shapeEnd : lerp(shapeEnd, N, E.in(run) * 0.5 + run * 0.5),
          back = E.in(span(t, 1.75, 2.32)) * N, done = Math.max(0, t - DRAWN), beat = done ? Math.exp(-3 * done) * Math.cos(done * 14) : 0;
        const k = 1 + 0.08 * beat, hue = done > 0.4 && done < 0.8 ? other : color,
          out = 1 - span(t, 1.9, 2.3), e = E.back(span(done, 0, 0.25)) * (1 - E.in(span(t, 1.8, 2.15)));
        night(g, c, Math.min(span(t, 0, 0.25), span(2.35, t, t + 0.4)));
        g.save(); g.translate(X, c.floor + 2 * u); g.scale(1, 0.2);
        K.glow(g, 0, 0, S * 1.7 * span(t, 0, 0.4), hue, 0.7 * out); g.restore();
        lit(g, c, c.color, 0.85 * span(t, 0, 0.1) * out);
        if (back < N) tube(g, () => {
          g.beginPath(); for (let i = Math.ceil(back); i <= head; i++) g.lineTo(X + (pts[i][0] - X) * k, Y + (pts[i][1] - Y) * k);
        }, 1 + 0.25 * Math.max(0, beat), hue, 1);
        if (kind === 'smile' && done && e > 0) {
          tube(g, () => {
            g.beginPath();
            for (const s of [-1, 1]) {
              g.moveTo(X + s * S * 0.32, Y - S * (0.62 + 0.08 * e)); g.lineTo(X + s * S * 0.32, Y - S * (0.62 - 0.08 * e));
            }
          }, 1.35 * e, hue, clamp(e));
          tube(g, () => { g.beginPath(); g.arc(X, Y, S * 0.7, Math.PI / 2 - 0.9 * e, Math.PI / 2 + 0.9 * e); }, 1, hue, clamp(e));
        }
        for (const q of small) {                                                 // small ones pop up all around
          const a = done - q.late * 0.6, z = E.back(span(a, 0, 0.25)) * (1 - E.in(span(t, 1.8, 2.25))) * q.r;
          if (a <= 0 || z <= 0) continue;
          const x = X + Math.cos(q.a) * S * (q.far + a * 0.12),
            y = Y + Math.sin(q.a) * S * (q.far * 0.8 + a * 0.12), rot = q.spin + Math.sin(t * 5 + q.a * 3) * 0.2;
          little(g, x, y, z, rot);
          for (const [w, col, al] of [[2.4, q.color, 0.28], [1.05, q.color, 1], [0.35, '#fff', 1]]) {
            g.lineWidth = w * u; g.strokeStyle = col; g.globalAlpha = al; g.stroke();
          }
        }
        const h = pts[Math.min(N, Math.floor(t < 1.2 ? head : back))];
        if (t < 1.2 || back > 0 && back < N) {
          K.glow(g, h[0], h[1], 13 * u, hue, 0.9); glint(g, h[0], h[1], 8 * u, '#ffffff', 1, t * 5);
        }
      };
    },
  });

  // a glass ball grows around the letter; soft curly threads of light wander from the letter to the glass and follow a little star
  FX.add({
    name: 'plasma-globe', sfx: 'zap', time: 2.5,
    make(c) {
      const u = c.u, R = c.s * 0.74, X = c.x, Y = c.y - c.s * 0.16, way = K.pick([-1, 1]),
        f0 = K.rand(0, TAU), edge = outline(c.ch, 0, 60).map(([x, y]) => [c.x + x * c.s, c.y + y * c.s]);
      const threads = spread(c, 12, (i, v) => ({
        a: Math.PI / 2 + 0.8 + (v + 0.04 + K.rand(-0.018, 0.018)) * (TAU - 1.6), p: K.rand(0, TAU),
        q: K.rand(0, TAU), v: K.rand(0.8, 1.3), fork: K.pick([-1, 1]) * K.rand(0.16, 0.3)
      }));
      const glass = art('globe', 320, 320, (q) => {
        q.fillStyle = blend(
          q.createRadialGradient(160, 160, 20, 160, 160, 156), 0, 'rgba(120,60,220,.10)', 0.7,
          'rgba(110,80,240,.16)', 0.9, 'rgba(140,150,255,.34)', 1, 'rgba(215,235,255,.8)'
        );
        K.circle(q, 160, 160, 156); q.fill();
        q.save(); q.clip();
        q.fillStyle = blend(q.createLinearGradient(230, 20, 160, 150), 0, 'rgba(255,255,255,.8)', 1, 'rgba(255,255,255,0)');
        q.beginPath(); q.ellipse(212, 74, 74, 38, 0.68, 0, TAU); q.fill();
        q.fillStyle = 'rgba(255,190,240,.28)'; q.beginPath(); q.arc(160, 160, 146, 1.9, 3.3);
        q.arc(150, 150, 146, 3.2, 1.95, true); q.fill(); q.restore();
        q.fillStyle = 'rgba(255,255,255,.95)'; q.beginPath(); q.ellipse(236, 72, 20, 9, 0.8, 0, TAU); q.fill();
      });
      const base = art('globe base', 200, 90, (q) => {
        q.fillStyle = blend(q.createLinearGradient(0, 0, 200, 0), 0, '#2c1a55', 0.65, '#7a4bd0', 0.8, '#a57bf0', 1, '#4a2c8a');
        q.beginPath(); q.moveTo(46, 12); q.quadraticCurveTo(40, 58, 12, 74); q.quadraticCurveTo(100, 100, 188, 74);
        q.quadraticCurveTo(160, 58, 154, 12); q.closePath(); q.fill();
        q.beginPath(); q.ellipse(100, 14, 56, 11, 0, 0, TAU); q.fillStyle = '#e0a52e'; q.fill();
        q.beginPath(); q.ellipse(100, 11, 48, 7, 0, 0, TAU); q.fillStyle = '#ffe9a0'; q.fill();
      });
      c.sound('twirl', 0.35); c.sound('pop', 2.1);
      return (g, t) => {
        const grow = E.back(span(t, 0, 0.32)), out = span(t, 2.02, 2.35),
          size = grow * (1 + 0.08 * Math.sin(Math.PI * span(out, 0, 0.35))) * (1 - E.in(span(out, 0.25, 1))),
          r = R * size, reach = E.out(span(t, 0.06, 0.36)) * (1 - span(t, 1.95, 2.12)),
          finger = f0 + way * (t * 2.7 + 0.5 * Math.sin(t * 3)), rim = r * 0.965;
        night(g, c, Math.min(span(t, 0, 0.25), span(2.45, t, t + 0.4)));
        K.glow(g, X, Y, r * 1.6, '#8a4dff', 0.55 * size); lit(g, c, '#ff8ae8', 0.4 * reach);
        put(g, base, X, Y + r * 1.02 + (1 - size) * 4 * u, r * 1.1, r * 0.48, 0, clamp(size * 1.5));
        const ends = [], paths = [new Path2D(), new Path2D()];                    // the pink and the blue threads
        for (const [index, h] of threads.entries()) {
          const path = paths[index % 2];
          let a = h.a + 0.32 * K.wave(t * 2.4 * h.v + h.p), d = Math.atan2(Math.sin(finger - a), Math.cos(finger - a));
          a += d * 0.8 * Math.exp(-d * d * 1.6);                                 // threads near the little star reach for it
          let from = edge[0], best = 1e9; const tx = X + Math.cos(a) * r, ty = Y + Math.sin(a) * r;
          for (const e of edge) { const w = (e[0] - tx) ** 2 + (e[1] - ty) ** 2; if (w < best) { best = w; from = e; } }
          const branch = (x0, y0, a1, n, seed) => {                              // one curly thread from x0, y0 to the glass
            const x1 = lerp(x0, X + Math.cos(a1) * rim, reach), y1 = lerp(y0, Y + Math.sin(a1) * rim, reach),
              dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, pts = [];
            // the curls wander along the thread: sideways and back and forth
            for (let i = 0; i <= n; i++) {
              const v = i / n, w = Math.sin(Math.PI * v) ** 0.7 * (len * 0.09 + 1.1 * u),
                q = v * (5 + len / u * 0.16) - t * 5 * h.v + seed,
                side = w * (Math.sin(q) + 0.7 * Math.sin(q * 0.43 + seed) + 0.28 * Math.sin(q * 2.7 + t * 3)),
                along = w * 0.45 * Math.cos(q);
              pts.push([x0 + dx * v - dy / len * side + dx / len * along, y0 + dy * v + dx / len * side + dy / len * along]);
            }
            path.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < n; i++) path.quadraticCurveTo(
              pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2
            );
            path.lineTo(pts[n][0], pts[n][1]); ends.push(pts[n]); return pts;
          };
          const main = branch(from[0], from[1], a, 15, h.p), m = main[8]; branch(m[0], m[1], a + h.fork, 8, h.q);
        }
        if (reach > 0) shine(g, () => {
          for (const [w, pink, blue, al] of [
            [3.8, '#a02dff', '#3f5bff', 0.36], [1.7, '#ff5fd0', '#4fd0ff', 0.8], [0.6, '#ffffff', '#ffffff', 1]
          ]) {
            g.lineWidth = w * u; g.globalAlpha = al * Math.min(1, reach * 2);
            g.strokeStyle = pink; g.stroke(paths[0]); g.strokeStyle = blue; g.stroke(paths[1]);
          }
          g.globalAlpha = 1;
        });
        for (const [x, y] of ends) K.glow(g, x, y, 5 * u * reach, '#ff8ae8', 0.75);
        put(g, glass, X, Y, r * 2.05, r * 2.05);
        const fx = X + Math.cos(finger) * r * 1.13, fy = Y + Math.sin(finger) * r * 1.13;
        if (out < 1) {
          K.glow(g, X + Math.cos(finger) * rim, Y + Math.sin(finger) * rim, 12 * u * reach, '#bfe4ff', 0.9);
          K.glow(g, fx, fy, 9 * u * size, '#ffd84a', 0.8); star(g, fx, fy, 4.4 * u * size, '#ffd23f', t * 6 * way);
        }
        if (out > 0.6) for (let i = 0; i < 16; i++) {
          const a = i / 16 * TAU + f0, k = E.out(span(t, 2.2, 2.49));
          glint(
            g, X + Math.cos(a) * R * (0.2 + 0.75 * k), Y + Math.sin(a) * R * (0.2 + 0.75 * k),
            (3 + i % 3) * u * (1 - k), i % 2 ? '#ff8ae8' : '#bfe4ff'
          );
        }
      };
    },
  });
})();

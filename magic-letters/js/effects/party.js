/*
 * Party and paper: 15 effects with confetti, streamers, balloons, kites and other things made of paper.
 *
 * On top are the small helpers they share:
 *   art()       paints a picture once, afterwards it is as cheap as a sprite
 *   paper()     one flat piece of paper turning in space, lit from the upper right
 *   confetti()  throws many of them, drawConfetti() lets them flutter down
 *   curl()      a curly paper streamer
 *   facet()     a triangle in space: paper planes and origami birds are folded from it
 *   actor()     the typed letter itself, for the effects in which it plays along
 *   pow()       a cartoon "pop!", puff() a small cloud, shadow() a soft shadow on the floor
 *   room()      how much space there is above the letters, places() spreads things over the stage
 */
(function () {
  'use strict';

  const { TAU, clamp, rand, pick, span, lerp, ease } = K;
  const PARTY = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#5fd968', '#2fd3e8', '#4f9dff', '#ff7ac6', '#a974ff'];
  const GOLD = '#ffb52e';

  /* --------------------------------------------------------------- helpers */

  /** a picture that is painted only once, in coordinates from -1 to 1, and then drawn again and again with K.pic() */
  const pictures = new Map();
  function art(name, paint, px = 256) {
    let im = pictures.get(name);
    if (!im) {
      im = document.createElement('canvas'); im.width = im.height = im.naturalWidth = px;        // K.pic() looks at naturalWidth
      const q = im.getContext('2d'); q.translate(px / 2, px / 2); q.scale(px / 2, px / 2); q.lineCap = q.lineJoin = 'round';
      paint(q); pictures.set(name, im);
    }
    return im;
  }
  /** lays a gradient over everything painted so far: stops are [place, colour] from (x1, y1) to (x2, y2) */
  function overlay(q, x1, y1, x2, y2, stops) {
    const d = q.createLinearGradient(x1, y1, x2, y2); stops.forEach(([k, color]) => d.addColorStop(k, color));
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = d; q.fillRect(-1, -1, 2, 2); q.globalCompositeOperation = 'source-over';
  }

  /** a colour in 13 steps from shadow (0) to light (1); 0.66 is the colour itself */
  const tones = new Map();
  function tone(color, light) {
    let t = tones.get(color);
    if (!t) tones.set(color, t = Array.from({ length: 13 }, (_, i) => K.shade(color, i < 8 ? (i - 8) * 0.06 : (i - 8) * 0.13)));
    return t[Math.round(clamp(light) * 12)];
  }

  /** one flat piece of paper w x h: a and b tip it over, r turns it on the screen. round = a disc instead of a rectangle */
  function paper(g, x, y, w, h, a, b, r, color, round) {
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cr = Math.cos(r), sr = Math.sin(r);
    const nx = sb * ca * cr + sa * sr, ny = sb * ca * sr - sa * cr, nz = ca * cb;                // the direction the paper looks at
    g.fillStyle = tone(color, 0.45 + (nx * 0.45 - ny * 0.6 + nz * 0.66) * (nz < 0 ? -0.5 : 0.5));
    g.beginPath();
    if (round) g.ellipse(x, y, w / 2, Math.max(0.08, Math.abs(nz)) * w / 2, Math.atan2(ny, nx) + Math.PI / 2, 0, TAU);
    else {
      const ux = cb * cr * w / 2, uy = cb * sr * w / 2, vx = (sa * sb * cr - ca * sr) * h / 2, vy = (sa * sb * sr + ca * cr) * h / 2;
      g.moveTo(x - ux - vx, y - uy - vy); g.lineTo(x + ux - vx, y + uy - vy); g.lineTo(x + ux + vx, y + uy + vy); g.lineTo(x - ux + vx, y - uy + vy);
      g.closePath();
    }
    g.fill();
  }

  /** where a thing is s seconds after it was thrown: the air brakes it, then it sinks with the speed `fall` */
  function thrown(o, s) { const k = (1 - Math.exp(-o.air * s)) / o.air; return [o.x + o.vx * k, o.y + o.vy * k + o.fall * (s - k)]; }

  /** n pieces of confetti from (x, y); go() says how far one of them flies: [dx, dy]. size in c.u, wait = seconds */
  function confetti(c, n, x, y, go, { size = 3.4, wait = 0, colors = PARTY } = {}) {
    return c.many(n, () => {
      const [dx, dy] = go(), air = rand(2.2, 3.6), near = rand(0.7, 1.35), w = size * near * c.u;
      return {
        x, y, vx: dx * air, vy: dy * air, air, fall: rand(24, 42) * near * c.u, wait: wait + rand(0, 0.05),
        w, h: w * rand(0.55, 0.9), round: K.chance(0.25), color: pick(colors), a: rand(0, TAU), b: rand(0, TAU), r: rand(0, TAU),
        va: rand(4, 11) * pick([-1, 1]), vb: rand(-4, 4), sway: rand(3, 6), last: rand(0, 0.3),
      };
    });
  }
  /** for confetti(): in the direction `a` (-90 degrees is up) plus or minus `wide`, at most r far */
  const spray = (a, wide, r) => () => { const b = a + rand(-wide, wide), q = r * rand(0.25, 1); return [Math.cos(b) * q, Math.sin(b) * q]; };
  const UP = -Math.PI / 2;

  /** everything has fluttered away at the second `end` */
  function drawConfetti(g, list, t, end) {
    for (const o of list) {
      const s = t - o.wait, k = Math.min(1, s * 12, (end - o.last - t) * 4); if (s <= 0 || k <= 0) continue;
      const [x, y] = thrown(o, s), sway = Math.sin(s * o.sway + o.r) * o.w * Math.min(1.2, s * 1.5);
      paper(g, x + sway, y, o.w * k, o.h * k, o.a + o.va * s, o.b + o.vb * s, o.r + s, o.color, o.round);
    }
  }

  /**
   * a curly paper streamer: at(k) is its middle line, k = 0..1. It winds around this line `turns` times with the
   * radius R(k); the paper is w wide. Only the part between `from` and `to` is drawn, first the back, then the front.
   */
  function curl(g, at, from, to, turns, R, w, color, spin = 0) {
    const n = Math.ceil((to - from) * turns * 11), pts = []; if (n < 2) return;
    for (let i = 0; i <= n; i++) {
      const k = lerp(from, to, i / n), [x, y] = at(k), [x2, y2] = at(k + 0.01), d = Math.hypot(x2 - x, y2 - y) || 1;
      const tx = (x2 - x) / d, ty = (y2 - y) / d, f = k * turns * TAU + spin, cf = Math.cos(f), sf = Math.sin(f), r = R(k);
      const light = (-ty * cf * 0.45 - tx * cf * 0.6 + sf * 0.66) * (sf < 0 ? -1 : 1);
      pts.push([
        x + (-ty * cf + tx * sf * 0.45) * r, y + (tx * cf + ty * sf * 0.45) * r, tx * w / 2, ty * w / 2, sf,
        clamp(Math.floor((light + 1) * 2.5), 0, 4),
      ]);
    }
    for (const front of [false, true]) {
      for (let level = 0; level < 5; level++) {
        g.beginPath(); let some = false;
        for (let i = 0; i < n; i++) {
          const [x, y, a, b, depth, l] = pts[i], [X, Y, A, B] = pts[i + 1]; if (depth >= 0 !== front || l !== level) continue;
          some = true; g.moveTo(x - a, y - b); g.lineTo(x + a, y + b); g.lineTo(X + A, Y + B); g.lineTo(X - A, Y - B); g.closePath();
        }
        if (some) { g.fillStyle = tone(color, (front ? 0.5 : 0.22) + level * 0.11); g.fill(); }
      }
    }
  }

  /** a small white cloud: smoke of a toy cannon, dust on the floor */
  const puff = () => art('puff', (q) => {
    const lobes = [[-0.46, 0.2, 0.46], [0.48, 0.22, 0.44], [-0.2, -0.34, 0.5], [0.32, -0.28, 0.48], [0, 0.34, 0.52]];
    const bumps = (k, dx, dy) => {
      q.beginPath();
      for (const [x, y, r] of lobes) { q.moveTo(x + dx + r * k, y + dy); q.arc(x + dx, y + dy, r * k, 0, TAU); }
      q.fill();
    };
    q.fillStyle = '#e3d4f7'; bumps(1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#fffaf4'; bumps(0.92, 0.08, -0.1);
    q.globalCompositeOperation = 'source-over';
    overlay(q, 0.5, -0.8, -0.4, 0.9, [[0, 'rgba(255,255,255,.4)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(150,110,210,.4)']]);
  }, 128);
  /** puffs that swell and shrink again; each has a direction a, a way v and a radius r (in units of size) */
  function drawPuffs(g, list, x, y, size, p) {
    if (p <= 0 || p >= 1) return; const k = ease.out(p), r = Math.sin(Math.PI * Math.sqrt(p)) * size;
    for (const o of list) K.pic(g, puff(), x + Math.cos(o.a) * o.v * k * size, y + Math.sin(o.a) * o.v * k * size, o.r * 2 * r);
  }

  /** a paper roll seen from the side, and a bow */
  const roll = (color) => art('roll' + color, (q) => {
    K.circle(q, 0, 0, 0.96); q.fillStyle = color; q.fill();
    overlay(q, 0.7, -0.7, -0.7, 0.7, [[0, 'rgba(255,255,255,.45)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(70,0,70,.35)']]);
    q.strokeStyle = K.shade(color, -0.42); q.lineWidth = 0.1; q.beginPath();
    for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 3, r = 0.06 + i / 90 * 0.78; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    q.stroke();
  }, 128);
  const bow = (color, dark = K.shade(color, -0.42)) => art('bow' + color, (q) => {
    for (const d of [-1, 1]) {
      q.save(); q.scale(d, 1);
      q.fillStyle = dark; q.beginPath(); q.moveTo(-0.02, -0.1); q.quadraticCurveTo(0.3, 0.3, 0.36, 0.92); q.lineTo(0.55, 0.7); q.lineTo(0.78, 0.8);
      q.quadraticCurveTo(0.6, 0.15, 0.1, -0.12); q.closePath(); q.fill();
      q.fillStyle = color; q.beginPath(); q.moveTo(0, -0.15); q.bezierCurveTo(0.25, -0.95, 1.05, -1.05, 0.97, -0.35);
      q.bezierCurveTo(0.92, 0.22, 0.35, 0.12, 0, -0.15); q.fill();
      q.fillStyle = dark; q.beginPath(); q.moveTo(0.26, -0.24); q.bezierCurveTo(0.42, -0.72, 0.86, -0.72, 0.8, -0.38);
      q.bezierCurveTo(0.75, -0.08, 0.45, -0.1, 0.26, -0.24); q.fill();
      q.restore();
    }
    q.fillStyle = K.shade(color, 0.12); K.box(q, -0.18, -0.36, 0.36, 0.42, 0.14); q.fill();
    overlay(q, 0.5, -0.9, -0.3, 0.7, [[0, 'rgba(255,255,255,.5)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(70,0,60,.3)']]);
  }, 160);

  /** a cartoon "pop!": a wreath of pointed rays that jumps outwards, p = 0..1 */
  function pow(g, x, y, r, p, color, n = 10, turn = 0) {
    if (p <= 0 || p >= 1) return;
    const a = r * (0.25 + 0.75 * ease.out(p)), b = r * (0.2 + 0.8 * ease.out(clamp(p * 1.6 - 0.45))), w = r * 0.11 * (1 - p);
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < n; i++) {
      const f = turn + (i / n) * TAU, cf = Math.cos(f), sf = Math.sin(f), long = i % 2 ? 0.8 : 1;
      g.moveTo(x + cf * a * long, y + sf * a * long); g.lineTo(x + cf * b * long - sf * w, y + sf * b * long + cf * w);
      g.lineTo(x + cf * b * 0.85 * long, y + sf * b * 0.85 * long); g.lineTo(x + cf * b * long + sf * w, y + sf * b * long - cf * w); g.closePath();
    }
    g.fill();
  }

  /** a soft shadow on the stage floor */
  function shadow(g, x, y, w, alpha = 0.3) {
    if (alpha <= 0) return;
    g.fillStyle = `rgba(50,14,8,${alpha})`; g.beginPath(); g.ellipse(x, y, w, w * 0.2, 0, 0, TAU); g.fill();
  }

  /** the typed letter as an actor (needs `hide`): lifted above the floor, squashed (0.2 = 20% flatter), tilted, moved sideways */
  function actor(g, c, lift = 0, squash = 0, rot = 0, dx = 0) {
    const sy = 1 - squash; K.letter(g, c.ch, c.x + dx, c.floor - lift - (c.floor - c.y) * sy, c.s, c.color, { sx: 1 + squash * 0.7, sy, rot });
  }

  /** a triangle in space, corners [x, y, z] in pixels (z towards you), lit from the upper right on both sides */
  function facet(g, a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, d = Math.hypot(nx, ny, nz) || 1;
    g.fillStyle = g.strokeStyle = tone(color, 0.45 + (nx * 0.45 - ny * 0.6 + nz * 0.66) / d * (nz < 0 ? -0.5 : 0.5));
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath();
    g.fill(); g.stroke();                                                          // the thin line closes the gaps
  }
  /** a springy start: 0, a little too far, back, 1 */
  const spring = (u) => (u <= 0 ? 0 : 1 - Math.exp(-7 * u) * Math.cos(13 * u));
  const unit = (v) => { const d = Math.hypot(...v) || 1; return v.map((q) => q / d); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /** how much more room there is above the letters than on a laptop: 1 there, up to `max` on a phone that is held upright */
  const room = (c, max) => clamp(c.y / (1.32 * c.s), 1, max);

  /**
   * n places spread over the whole width of the stage, one of them (here: true) exactly where the letter stands;
   * far = the distance to the letter, 0..1
   */
  function places(c, n) {
    const slot = c.W / n, k = clamp(Math.floor(c.x / slot), 0, n - 1), d = c.x - (k + 0.5) * slot;
    return Array.from({ length: n }, (_, i) => {
      const x = (i + 0.5) * slot + d * Math.max(0, 1 - Math.abs(i - k) / 3);
      return { i, x, far: Math.abs(x - c.x) / c.W, here: i === k };
    });
  }

  /* --------------------------------------------------------------- the effects */

  /** a toy cannon: the barrel (it points to the right) and the wheel */
  const barrel = (color) => art('barrel' + color, (q) => {
    q.beginPath(); q.moveTo(-0.5, -0.36); q.bezierCurveTo(-1, -0.38, -1, 0.38, -0.5, 0.36); q.lineTo(0.7, 0.25); q.lineTo(0.7, -0.25); q.closePath();
    q.fillStyle = color; q.fill();
    q.fillStyle = '#fff3d6';
    for (const x of [-0.27, 0.27]) {
      q.beginPath(); q.moveTo(x - 0.1, -0.32); q.lineTo(x + 0.08, -0.31); q.lineTo(x + 0.08, 0.31); q.lineTo(x - 0.1, 0.32); q.fill();
    }
    q.fillStyle = GOLD; for (const [x, h] of [[-0.52, 0.42], [0, 0.36], [0.68, 0.34]]) { K.box(q, x - 0.07, -h, 0.14, h * 2, 0.05); q.fill(); }
    overlay(q, 0, -0.42, 0, 0.42, [
      [0, 'rgba(255,255,255,.1)'], [0.2, 'rgba(255,255,255,.75)'], [0.42, 'rgba(255,255,255,0)'], [0.6, 'rgba(90,0,60,.08)'],
      [1, 'rgba(70,0,60,.55)'],
    ]);
    q.fillStyle = '#ffe08a'; q.beginPath(); q.ellipse(0.78, 0, 0.12, 0.36, 0, 0, TAU); q.fill();
    q.fillStyle = '#4b1240'; q.beginPath(); q.ellipse(0.795, 0, 0.08, 0.27, 0, 0, TAU); q.fill();
  }, 480);
  const wheel = () => art('wheel', (q) => {
    for (const [color, w] of [['#c96a10', 0.24], ['#ffc845', 0.13]]) {
      q.strokeStyle = color; q.lineWidth = w; K.circle(q, 0, 0, 0.84); q.stroke();
      q.lineWidth = w * 0.8; q.beginPath();
      for (let i = 0; i < 4; i++) { const a = i * TAU / 8, x = Math.cos(a) * 0.76, y = Math.sin(a) * 0.76; q.moveTo(-x, -y); q.lineTo(x, y); }
      q.stroke();
    }
    K.ball(q, 0, 0, 0.3, '#ff4d6d');
  });

  /* Two toy cannons roll in at the sides, take a deep breath and bang! - their confetti meets above the letter. */
  FX.add({
    name: 'confetti-cannons', sfx: 'squeaks', time: 2.6,
    make(c) {
      const s = c.s, size = Math.min(s, c.W * 0.29), y = c.floor + 0.1 * s;
      const tx = clamp(c.x, 0.35 * c.W, 0.65 * c.W), ty = c.y - Math.min(0.72 * c.y, 2.7 * s);               // what they aim at
      const guns = [1, -1].map((dir, i) => {
        const x = c.W / 2 - dir * Math.min(c.W * 0.4, 2.3 * s), py = y - 0.27 * size, bang = 0.4 + i * 0.16; c.sound('boom', bang);
        const tilt = clamp(Math.atan2(py - ty, Math.abs(tx - x)) + 0.12, 0.7, 1.2);
        const mx = x + dir * Math.cos(tilt) * 0.66 * size, my = py - Math.sin(tilt) * 0.66 * size;           // the mouth of the barrel
        const go = () => {
          const k = rand(0.25, 1.25);
          return [(tx - mx) * k + rand(-0.55, 0.55) * s * (0.4 + k), (ty - my) * Math.sqrt(k) + rand(-0.45, 0.35) * s];
        };
        return {
          dir, x, py, bang, tilt, mx, my, color: i ? '#3f8cff' : '#ff4d6d', out: (dir > 0 ? x : c.W - x) + 0.7 * size,
          bits: confetti(c, 80, mx, my, go, { size: 4.4, wait: bang }),
          smoke: c.many(8, () => ({ a: -tilt + rand(-1.1, 1.1), v: rand(0.15, 0.55), r: rand(0.07, 0.16) })),
        };
      });
      return (g, t) => {
        K.glow(g, c.x, c.y, s * 0.9, '#ffe28a', 0.7 * (1 - span(t, 0, 0.4))); pow(g, c.x, c.y, s * 0.75, t * 3, '#fff3bd', 12);
        for (const o of guns) {
          // rolls in, is thrown back by the bang and rolls away again
          const after = t - o.bang;
          const back = after > 0 ? 0.26 * size * (ease.out(span(after, 0, 0.13)) - 0.6 * ease.inOut(span(after, 0.2, 0.6))) : 0;
          const away = (1 - ease.back(span(t, 0, 0.3))) * o.out + back + o.out * ease.in(span(after, 0.7, 1.3)), x = o.x - o.dir * away;
          const breath = Math.sin(Math.PI * span(after, -0.22, 0.02)), kick = after > 0 ? Math.exp(-after * 7) * Math.cos(after * 26) : 0;
          if (away < o.out * 0.99) {
            shadow(g, x, y + 0.01 * size, 0.42 * size, 0.35);
            g.save(); g.translate(x, y); g.scale(o.dir * size, size);
            g.fillStyle = '#8a3b1d'; g.beginPath(); g.moveTo(-0.5, -0.03); g.lineTo(-0.44, -0.1); g.lineTo(0.02, -0.34); g.lineTo(0.12, -0.15);
            g.lineTo(-0.44, 0); g.closePath(); g.fill();
            g.save(); g.translate(0, -0.27); g.rotate(-o.tilt - kick * 0.16 + breath * 0.1);
            K.pic(g, barrel(o.color), 0.15, 0, 1.02, { sx: 1 - breath * 0.17 + kick * 0.22, sy: 1 + breath * 0.28 - kick * 0.16 }); g.restore();
            K.pic(g, wheel(), 0, -0.2, 0.42, { rot: -away / (0.2 * size) }); g.restore();
          }
          if (after > 0) {
            K.glow(g, o.mx, o.my, size * (0.6 + after), '#ffd98a', 1 - after * 3.5);
            drawPuffs(g, o.smoke, o.mx, o.my, size, after * 2.4); pow(g, o.mx, o.my, 0.7 * size, after * 3.4, '#fff6c9', 11, o.dir * 0.3);
          }
        }
        for (const o of guns) drawConfetti(g, o.bits, t, 2.6);
      };
    },
  });

  /* Curly paper streamers shoot out of the letter, unroll over the whole stage, spring loose and tumble down. */
  FX.add({
    name: 'streamers', sfx: 'whooshes', time: 2.4,
    make(c) {
      const s = c.s, n = 9, high = Math.min(c.y * 0.92, 3.3 * s), colors = K.shuffle(PARTY); c.sound('pops', 0.1);
      const list = Array.from({ length: n }, (_, i) => {
        // the ends are spread over the whole width of the stage, high in the middle and lower at the sides
        const q = (i + rand(0.3, 0.7)) / n, dx = q * c.W - c.x, dy = -high * (0.5 + 0.5 * Math.sin(q * Math.PI)) * rand(0.78, 1);
        const droop = rand(0.12, 0.3) * s;
        return {
          color: colors[i % 8], dx, dy: dy - droop, wait: (i * 4 % n) * 0.014, droop, turns: Math.hypot(dx, dy) / (7.4 * c.u),
          R: rand(2.8, 3.7) * c.u, w: rand(3, 3.6) * c.u, ph: rand(0, TAU), drop: rand(1.05, 1.35), spin: rand(5, 9),
        };
      });
      const bits = confetti(c, 34, c.x, c.y, spray(UP, 1.9, 0.95 * s), { size: 3.2 });
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.6 + t), '#ffe9a8', 0.8 * (1 - span(t, 0, 0.45)));
        pow(g, c.x, c.y, s * 0.85, t * 2.6, '#fff3bd', 14);
        for (const o of list) {
          const to = ease.out(span(t, o.wait, o.wait + 0.6)), from = 0.2 * ease.back(span(t, 0.6, 1)); if (to <= 0.01) continue;
          const f = Math.max(0, t - o.drop), fall = f * f * 1.7 * c.H + 5 * c.u * t;
          const at = (k) => [
            c.x + o.dx * k + Math.sin(k * 5 + t * 4 + o.ph) * 1.8 * c.u * k,
            c.y + o.dy * Math.sin(k * 1.57) + o.droop * k * k * k + fall * (1 + 0.25 * Math.sin(k * 4 + o.ph)),
          ];
          curl(g, at, from, to, o.turns, (k) => o.R * Math.min(1, (k - from) * 6 + 0.25) * (1 + f * 0.5), o.w, o.color, o.ph - t * o.spin);
          // what is still rolled up flies in front
          if (to < 0.995) { const [x, y] = at(to); K.pic(g, roll(o.color), x, y, (2.5 + 6.5 * (1 - to)) * c.u, { rot: t * 20 }); }
        }
        drawConfetti(g, bits, t, 2);
      };
    },
  });

  /** a glossy balloon; print: 0 plain, 1 dots, 2 stripes */
  const balloon = (color, print = 0) => art('balloon' + color + print, (q) => {
    q.fillStyle = K.shade(color, -0.28); q.beginPath(); q.moveTo(0, 0.6); q.lineTo(-0.11, 0.8); q.quadraticCurveTo(0, 0.74, 0.11, 0.8); q.closePath();
    q.fill();
    q.beginPath(); q.moveTo(0, 0.68); q.bezierCurveTo(-0.42, 0.5, -0.74, 0.12, -0.74, -0.24); q.bezierCurveTo(-0.74, -0.68, -0.4, -0.96, 0, -0.96);
    q.bezierCurveTo(0.4, -0.96, 0.74, -0.68, 0.74, -0.24); q.bezierCurveTo(0.74, 0.12, 0.42, 0.5, 0, 0.68); q.closePath(); q.fillStyle = color;
    q.fill(); q.save(); q.clip();
    q.fillStyle = q.strokeStyle = 'rgba(255,255,255,.75)';
    if (print === 1) {
      const dots = [
        [-0.42, -0.5, 0.13], [0.02, -0.72, 0.11], [0.05, -0.2, 0.15], [-0.5, 0.02, 0.12], [0.5, -0.02, 0.12], [-0.12, 0.3, 0.11], [0.5, -0.55, 0.1],
      ];
      for (const [x, y, r] of dots) { K.circle(q, x, y, r); q.fill(); }
    }
    if (print === 2) {
      q.lineWidth = 0.13;
      for (const y of [-0.62, -0.22, 0.18]) { q.beginPath(); q.moveTo(-0.9, y); q.quadraticCurveTo(0, y + 0.26, 0.9, y); q.stroke(); }
    }
    let d = q.createRadialGradient(0.24, -0.42, 0.1, 0, -0.15, 0.95);
    d.addColorStop(0, 'rgba(255,255,255,.5)'); d.addColorStop(0.4, 'rgba(255,255,255,.04)'); d.addColorStop(0.68, 'rgba(60,0,90,.06)');
    d.addColorStop(1, 'rgba(60,0,90,.5)');
    q.fillStyle = d; q.fillRect(-1, -1, 2, 2);
    d = q.createRadialGradient(-0.34, 0.24, 0.02, -0.34, 0.24, 0.5);
    d.addColorStop(0, 'rgba(255,215,235,.5)'); d.addColorStop(1, 'rgba(255,215,235,0)');
    q.fillStyle = d; q.fillRect(-1, -1, 2, 2); q.restore();
    q.fillStyle = 'rgba(255,255,255,.92)'; q.beginPath(); q.ellipse(0.36, -0.55, 0.1, 0.19, -0.62, 0, TAU); q.fill();
    K.circle(q, 0.52, -0.26, 0.045); q.fill();
  }, 300);

  /** where strings can hold a letter: most have a top in the middle, but these need two strings, or one at the side */
  const HOOK = {
    H: [-0.21, 0.21], K: [-0.18, 0.18], M: [-0.26, 0.26], N: [-0.21, 0.21], U: [-0.21, 0.21], V: [-0.24, 0.24], W: [-0.36, 0.36],
    X: [-0.2, 0.2], Y: [-0.23, 0.23], L: [-0.13], J: [0.12],
  };

  /* A bunch of balloons swells up behind the letter and lifts it; two go pop, the letter plops down, the others sail away. */
  FX.add({
    name: 'balloon-bunch', sfx: 'slideup', time: 2.6, hide: 1.8,
    make(c) {
      // OFF: the bow comes loose, UPTO: how high the letter is lifted
      const s = c.s, OFF = 1.16, UPTO = 0.15 * s * room(c, 1.7), big = room(c, 1.4), tall = big > 1 ? big : 0.88, half = 0.82 * s * big;
      const side = clamp(c.x, half, c.W - half) - c.x, colors = K.shuffle(PARTY), pops = [0.86, 1.06];
      const hooks = HOOK[c.ch] || [0], middle = hooks.length > 1 ? 0 : hooks[0] * s;
      pops.forEach((d) => c.sound('pop', d)); c.sound('boing', OFF + 0.2);
      // where the balloons float, measured from the bow; the ones further away come first
      const spots = [
        [-0.27, -0.6], [0.3, -0.62], [0.01, -0.68], [-0.55, -0.47], [0.57, -0.49], [-0.2, -0.45], [0.23, -0.44], [-0.42, -0.26], [0.44, -0.27],
        [0.01, -0.31],
      ];
      const list = spots.map(([x, y], i) => ({
        x: x * s * big + side, y: y * s * tall, color: colors[i % 8], print: [0, 1, 0, 2, 0, 0, 1, 0, 2, 0][i], size: rand(0.44, 0.5) * s * big,
        wait: rand(0, 0.12), ph: rand(0, TAU), end: 9,
      }));
      list[5].end = pops[0]; list[4].end = pops[1];
      for (const o of list.filter((q) => q.end < 9)) {
        o.bits = confetti(c, 26, 0, 0, spray(0, Math.PI, 0.75 * s), { size: 3.2, wait: o.end, colors: [o.color, '#ffd23f', '#ffffff', '#ff7ac6'] });
      }
      const dust = [-1, 1].flatMap((d) => [0, 1, 2].map((i) => ({
        a: d > 0 ? -0.1 - i * 0.12 : Math.PI + 0.1 + i * 0.12, v: 0.42 - i * 0.05, r: 0.1 - i * 0.02,
      })));
      return (g, t) => {
        const f = t - OFF, lift = f < 0 ? UPTO * ease.sine(span(t, 0.36, 0.9)) + 0.02 * s * Math.sin(t * 9) * span(t, 0.5, 0.7) : 0;
        const free = f > 0 ? f * f * (c.y + 0.8 * s) * 0.45 + f * 0.24 * s : 0, bx = c.x + middle + Math.sin(t * 3.2) * 0.05 * s * Math.min(1, t * 2);
        const by = c.y - 0.37 * s - (f > 0 ? UPTO : lift) - free;
        // the letter: a little squat, up it goes, down it plops
        const h = f > 0 ? Math.max(0, UPTO - f * f * 3.4 * s) : lift, land = f - Math.sqrt(UPTO / (3.4 * s));
        const squash = land > 0 ? 0.24 * Math.exp(-land * 7) * Math.cos(land * 21) * clamp((1.8 - t) * 8)
          : 0.12 * Math.sin(Math.PI * span(t, 0.1, 0.42)) - 0.07 * span(t, 0.4, 0.6);
        const rot = Math.sin(t * 5.2) * 0.07 * h / UPTO;
        shadow(g, c.x, c.floor, 0.3 * s, h > 0 ? 0.3 - h / s : 0);
        const spot = list.map((o) => {
          const k = ease.back(span(t, o.wait * 0.6, 0.36 + o.wait)), sway = Math.sin(t * 3 + o.ph);
          return [
            bx + (o.x * (1 + free / s * 0.12) + sway * 0.05 * s) * k, by + o.y * k + (1 - k) * 0.4 * s + Math.cos(t * 3.4 + o.ph) * 0.02 * s, k,
            sway * 0.1 + o.x / s * 0.4,
          ];
        });
        // the strings, then the balloons, then the letter in front of them
        g.lineWidth = Math.max(1.2, 0.32 * c.u); g.strokeStyle = 'rgba(255,250,235,.95)'; g.beginPath();
        list.forEach((o, i) => {
          if (t > o.end) return;
          const [x, y, k, r] = spot[i], kx = x - Math.sin(r) * o.size * 0.38 * k, ky = y + Math.cos(r) * o.size * 0.38 * k;
          g.moveTo(kx, ky); g.quadraticCurveTo(lerp(kx, bx, 0.6) + Math.sin(t * 6 + i) * 0.03 * s, lerp(ky, by, 0.5), bx, by);
        });
        if (f < 0) for (const q of hooks) { g.moveTo(bx, by); g.lineTo(c.x + q * s, c.y - 0.31 * s - lift); }
        g.stroke();
        list.forEach((o, i) => {
          const [x, y, k, r] = spot[i], q = 0.05 * Math.sin(t * 9 + i);
          if (t < o.end) K.pic(g, balloon(o.color, o.print), x, y, o.size * k, { rot: r, sx: 1 + q, sy: 1 - q });
        });
        if (t < 1.8) actor(g, c, h, squash, rot);
        K.pic(g, bow('#ff4d6d'), bx, by + 0.03 * s, 0.3 * s * ease.back(span(t, 0.05, 0.3)), { rot: Math.sin(t * 5 - 0.6) * 0.16 });
        list.forEach((o, i) => {
          if (t < o.end) return;
          if (!o.at) o.at = spot[i];
          const [x, y] = o.at, p = (t - o.end) * 3;
          K.glow(g, x, y, s * 0.5, '#fff0b8', 1 - p); pow(g, x, y, 0.46 * s, p, '#ffffff', 11, i);
          g.save(); g.translate(x, y); drawConfetti(g, o.bits, t, 2.5); g.restore();
        });
        drawPuffs(g, dust, c.x, c.floor, s, land * 2.2);
      };
    },
  });

  /** a big striped paper cone with its mouth at the top, closed by a paper lid or open; and a plump star */
  const popper = (open) => art('popper' + open, (q) => {
    q.beginPath(); q.moveTo(-0.62, -0.44); q.quadraticCurveTo(0, -0.2, 0.62, -0.44); q.lineTo(0.09, 0.88); q.quadraticCurveTo(0, 0.99, -0.09, 0.88);
    q.closePath(); q.fillStyle = '#ff4f9a'; q.fill(); q.save(); q.clip();
    q.fillStyle = '#ffd23f';
    for (let i = 0, y = -0.5, h = 0.17; i < 7; i++) {
      q.beginPath(); q.moveTo(-0.7, y + h * 1.7); q.lineTo(0.7, y); q.lineTo(0.7, y + h); q.lineTo(-0.7, y + h * 2.7); q.fill();
      y += h * 2; h *= 0.84;
    }
    q.restore();
    overlay(q, -0.6, 0.2, 0.6, -0.1, [
      [0, 'rgba(90,0,90,.55)'], [0.36, 'rgba(90,0,90,.1)'], [0.62, 'rgba(255,255,255,.55)'], [0.78, 'rgba(255,255,255,.08)'],
      [1, 'rgba(90,0,90,.25)'],
    ]);
    q.fillStyle = '#ffe49a'; q.beginPath(); q.ellipse(0, -0.45, 0.68, 0.21, 0, 0, TAU); q.fill();
    q.fillStyle = '#5b1650'; q.beginPath(); q.ellipse(0, -0.46, 0.57, 0.145, 0, 0, TAU); q.fill();
    if (open) return;
    const d = q.createRadialGradient(0.2, -0.72, 0.04, 0, -0.5, 0.62);
    d.addColorStop(0, '#c9f4ff'); d.addColorStop(0.35, '#3fc6f5'); d.addColorStop(1, '#1c6fd0');
    q.fillStyle = d; q.beginPath(); q.ellipse(0, -0.47, 0.57, 0.36, 0, Math.PI, TAU); q.ellipse(0, -0.47, 0.57, 0.15, 0, 0, Math.PI); q.fill();
    q.fillStyle = '#ffe14d'; K.star(q, 0, -0.6, 0.17); q.fill();
  }, 512);
  const goldStar = (color = '#ffc928') => art('star' + color, (q) => {
    q.lineWidth = 0.3; q.strokeStyle = q.fillStyle = K.shade(color, -0.34); K.star(q, -0.05, 0.1, 0.7, 5, 0.5); q.fill(); q.stroke();
    q.strokeStyle = q.fillStyle = color; K.star(q, 0.02, 0, 0.7, 5, 0.5); q.fill(); q.stroke();
    overlay(q, 0.6, -0.8, -0.5, 0.8, [[0, 'rgba(255,255,255,.75)'], [0.42, 'rgba(255,255,255,0)'], [1, 'rgba(190,40,60,.35)']]);
    q.strokeStyle = 'rgba(255,255,255,.9)'; q.lineWidth = 0.09; q.beginPath(); q.moveTo(0.05, -0.62); q.lineTo(0.2, -0.3); q.lineTo(0.5, -0.24);
    q.stroke();
  }, 160);

  /* A giant party popper grows beside the letter, holds its breath until it bulges and goes POP: stars, streamers, confetti. */
  FX.add({
    name: 'party-popper-pop', sfx: 'slideup', time: 2.5,
    make(c) {
      const s = c.s, BANG = 0.52, size = 1.15 * s, lean = 0.42, x = Math.max(0.3 * s, c.x - 0.86 * s), y = c.floor + 0.12 * s;
      const up = clamp(c.y / s, 1.3, 2.3); c.sound('boom', BANG); c.sound('sparkle', BANG + 0.1);
      const mx = x + Math.sin(lean) * size * 0.68, my = y - Math.cos(lean) * size * 0.68, A = UP + lean;
      // a wide fan, mostly over the word
      const go = () => { const b = rand(-0.55, 1.35), q = rand(0.25, 1); return [Math.sin(b) * 2.3 * s * q, -Math.cos(b) * up * s * q]; };
      const bits = confetti(c, 100, mx, my, go, { size: 4.2, wait: BANG });
      const stars = c.many(10, (i) => {
        const b = lerp(-0.6, 1.4, (i + rand(0, 1)) / 10), q = rand(0.6, 1.05);
        return {
          x: mx, y: my, vx: Math.sin(b) * 4.6 * s * q, vy: -Math.cos(b) * 2.9 * up * s * q, air: 2.2, fall: 1.25 * s, size: rand(0.2, 0.36) * s,
          r: rand(-1, 1), v: rand(-5, 5), color: pick(['#ffc928', '#ffc928', '#ff7ac6', '#54d7ff']), ph: rand(0, TAU),
        };
      });
      const ribbons = [-0.75, -0.3, 0.2, 0.7, 1.05].map((a, i) => {
        const far = rand(0.95, 1.25) * up * s;
        return {
          dx: Math.sin(lean + a) * far, dy: -Math.cos(lean + a) * far, color: PARTY[(i * 3 + 4) % 8], ph: rand(0, TAU), droop: rand(0.2, 0.5) * s,
          turns: far / (7 * c.u),
        };
      });
      return (g, t) => {
        const a = t - BANG, breath = span(t, 0.14, BANG), grow = ease.back(span(t, 0, 0.16)), away = ease.in(span(t, 1.45, 1.95));
        const swell = a < 0 ? breath * (0.24 + 0.13 * Math.sin(breath * breath * 24)) : 0, kick = a > 0 ? Math.exp(-a * 6) * Math.cos(a * 22) : 0;
        shadow(g, x - 0.02 * s, y, 0.26 * s * grow * (1 - away), 0.35);
        if (a > 0) {
          K.glow(g, mx, my, s * (0.7 + a * 1.4), '#ffe08a', 1 - a * 2.6);
          for (const o of ribbons) {
            const to = ease.out(clamp(a / 0.55)), from = Math.min(0.96, 0.4 * ease.inOut(span(a, 0.25, 0.8)) + 0.7 * ease.in(span(a, 0.9, 1.7)));
            const f = Math.max(0, a - 0.55);
            const at = (k) => [
              mx + o.dx * k + Math.sin(k * 5 + t * 4 + o.ph) * 2 * c.u * k,
              my + o.dy * Math.sin(k * 1.57) + o.droop * k * k + f * f * (0.9 + 0.4 * Math.sin(k * 3 + o.ph)) * c.H,
            ];
            curl(g, at, from, to, o.turns, (k) => 3.4 * c.u * Math.min(1, (k - from) * 6 + 0.25), 3.3 * c.u, o.color, o.ph - t * 7);
          }
        }
        if (away < 1) {
          g.save(); g.translate(x, y + away * 0.3 * s - Math.sin(Math.PI * away) * 0.2 * s);
          g.rotate(lean + (a < 0 ? Math.sin(t * 46) * 0.05 * breath : kick * 0.1) - (1 - grow) * 0.8);
          K.pic(g, popper(a > 0), 0, -size * 0.45, size * (1 - away), {
            sx: grow * (1 + swell + kick * 0.2), sy: grow * (1 - swell * 0.3 - kick * 0.24),
          });
          g.restore();
        }
        if (a <= 0) return;
        drawConfetti(g, bits, t, 2.5);
        // the lid flies off
        const [lx, ly] = thrown({ x: mx, y: my, vx: 1.6 * s, vy: -5.5 * up * s, air: 1.4, fall: 0 }, a);
        paper(g, lx, ly, 0.6 * s, 0, a * 9, a * 4, 0.4, '#3fc6f5', true);
        for (const o of stars) {
          const [px, py] = thrown(o, a), k = Math.min(1, a * 9) * clamp((1.9 - a) * 3.5);
          K.glow(g, px, py, o.size * 0.9 * k, '#ffd98a', 0.35);
          K.pic(g, goldStar(o.color), px, py, o.size * k, { rot: o.r + o.v * a, sx: 0.35 + 0.65 * Math.abs(Math.cos(a * 4 + o.ph)) });
        }
        pow(g, mx, my, 0.95 * s, a * 3, '#fff6c9', 13, 0.2);
      };
    },
  });

  /** a star covered with rows of tissue-paper fringe, and the five pieces it breaks into */
  const pinata = () => art('pinata', (q) => {
    const star = new Path2D(), half = q.canvas.width / 2, inside = (x, y) => q.isPointInPath(star, (x + 1) * half, (y + 1) * half);
    for (let i = 0; i < 10; i++) { const a = UP + i * TAU / 10, r = i % 2 ? 0.5 : 0.95; star.lineTo(Math.cos(a) * r, 0.03 + Math.sin(a) * r); }
    star.closePath();
    q.fillStyle = '#c22f7d'; q.fill(star);
    const rows = ['#ff4d6d', '#ffd23f', '#2fd3e8', '#ff7ac6', '#6be36b', '#ff8c1a', '#a974ff', '#ffd23f', '#ff4d6d', '#2fd3e8', '#ff7ac6'];
    rows.reverse().forEach((color, i) => {                                       // from the bottom to the top, like roof tiles
      const y = 0.74 - i * 0.165;
      for (let k = 0; k < 40; k++) {
        const x = -0.975 + k * 0.05;
        if (!inside(x, y) && !inside(x, y + 0.06)) continue;
        q.fillStyle = K.shade(color, [0, -0.13, 0.12][(k * 7 + i) % 3]);
        K.box(q, x - 0.026, y - 0.04, 0.052, 0.2 + ((k * 5 + i * 3) % 4) * 0.018, 0.02); q.fill();
      }
    });
    overlay(q, 0.65, -0.75, -0.55, 0.75, [[0, 'rgba(255,255,255,.5)'], [0.42, 'rgba(255,255,255,0)'], [1, 'rgba(70,0,80,.45)']]);
  }, 480);
  const pinataPiece = (i) => art('pinata' + i, (q) => {
    const a = UP + i * TAU / 5; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a - 0.63) * 0.7, Math.sin(a - 0.63) * 0.7);
    q.lineTo(Math.cos(a) * 1.4, Math.sin(a) * 1.4); q.lineTo(Math.cos(a + 0.63) * 0.7, Math.sin(a + 0.63) * 0.7); q.clip();
    q.drawImage(pinata(), -1, -1, 2, 2);
  }, 480);
  /** a wrapped sweet */
  const sweet = (color) => art('sweet' + color, (q) => {
    for (const d of [-1, 1]) {
      q.save(); q.scale(d, 1); q.fillStyle = K.shade(color, -0.1); q.beginPath(); q.moveTo(0.36, -0.08); q.lineTo(0.86, -0.46); q.lineTo(0.84, -0.2);
      q.lineTo(0.98, -0.02); q.lineTo(0.84, 0.18); q.lineTo(0.88, 0.44); q.lineTo(0.36, 0.08); q.fill();
      q.strokeStyle = K.shade(color, -0.4); q.lineWidth = 0.04; q.beginPath();
      for (const y of [-0.22, 0, 0.22]) { q.moveTo(0.46, y * 0.3); q.lineTo(0.8, y); }
      q.stroke(); q.restore();
    }
    K.circle(q, 0, 0, 0.52); q.fillStyle = color; q.fill(); q.save(); q.clip(); q.fillStyle = '#fff';
    for (const x of [-0.36, 0.02, 0.4]) {
      q.beginPath(); q.moveTo(x - 0.1, -0.6); q.quadraticCurveTo(x + 0.12, 0, x - 0.1, 0.6); q.lineTo(x + 0.06, 0.6);
      q.quadraticCurveTo(x + 0.28, 0, x + 0.06, -0.6); q.fill();
    }
    const d = q.createRadialGradient(0.16, -0.2, 0.05, 0, 0, 0.56); d.addColorStop(0, 'rgba(255,255,255,.75)');
    d.addColorStop(0.4, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(80,0,60,.45)'); q.fillStyle = d; q.fillRect(-1, -1, 2, 2); q.restore();
  }, 128);

  /** a thing thrown with vx vy that falls with gravity G and bounces on the floor: [x, y, how often it has bounced] */
  function bouncing(o, s, G, floor) {
    let { x, y, vx, vy } = o, n = 0;
    for (; n < 5; n++) {
      const T = (Math.sqrt(Math.max(0, vy * vy + 2 * G * (floor - y))) - vy) / G;
      if (s < T) break;
      s -= T; x += vx * T; y = floor; vy = -(vy + G * T) * 0.5; vx *= 0.75;
    }
    return [x + vx * s, y + vy * s + G * s * s / 2, n];
  }

  /* A paper star full of sweets drops in on a rope. The letter hops up and bumps it: once ... twice ... crash, it rains sweets! */
  FX.add({
    name: 'pinata', sfx: 'boing', time: 2.6, hide: 1.5,
    make(c) {
      const s = c.s, big = room(c, 1.4), R = 0.37 * s * big, HOP = 0.2, HIT = [0.4, 0.86], jump = 0.17 * s * room(c, 1.7);
      const sy0 = c.y - 0.35 * s - jump - R * 0.78, G = 6 * s * big;
      c.sound('pop', HIT[0]); c.sound('boing', HIT[1] - HOP); c.sound('crunch', HIT[1]); c.sound('coins', HIT[1] + 0.25);
      const reach = Math.min(2 * s, c.W * 0.42);
      const sweets = c.many(26, (i) => ({
        x: c.x + rand(-0.2, 0.2) * s, y: sy0, vx: rand(Math.max(-reach, -0.75 * c.x), Math.min(reach, 0.75 * (c.W - c.x))),
        vy: rand(-3.2, 0.6) * s * big, r: rand(0, TAU), v: rand(-9, 9), size: rand(0.2, 0.28) * s * room(c, 1.2),
        floor: c.floor + rand(-0.05, 0.16) * s, name: i % 2 ? '' : pick(['lollipop', 'candy', 'doughnut', 'cookie', 'cupcake']), color: pick(PARTY),
      }));
      const pieces = [0, 1, 2, 3, 4].map((i) => ({
        x: c.x, y: sy0, vx: Math.cos(UP + i * TAU / 5) * rand(1.6, 2.4) * s, vy: (Math.sin(UP + i * TAU / 5) * 1.8 - 1.2) * s * big,
        v: rand(3, 7) * pick([-1, 1]),
      }));
      const crumbs = confetti(c, 12, c.x, sy0 + 0.6 * R, spray(0.5 * Math.PI, 2, 0.5 * s), { size: 2.8, wait: HIT[0] });
      const bits = confetti(c, 60, c.x, sy0, spray(0, Math.PI, 1.1 * s * big), { size: 3.6, wait: HIT[1] });
      return (g, t) => {
        const a = t - HIT[0], b = t - HIT[1];
        // the letter squats, jumps, bumps, lands - twice
        const hop = (at) => { const q = (t - at) / HOP; return Math.abs(q) < 1 ? jump * (1 - q * q) : 0; };
        const h = hop(HIT[0]) + hop(HIT[1]), land = b - HOP;
        const squat = 0.17 * (Math.sin(Math.PI * span(t, 0, HIT[0] - HOP)) + Math.sin(Math.PI * span(t, HIT[0] + HOP, HIT[1] - HOP)));
        shadow(g, c.x, c.floor, 0.3 * s, h > 0 ? 0.28 : 0);
        // the star on its rope: falls in, is kicked up, swings
        if (b < 0) {
          const drop = ease.back(span(t, 0, 0.24)), swing = a > 0 ? Math.sin(a * 11) * 0.4 * Math.exp(-a * 1.6) : Math.sin(t * 14) * 0.05;
          const kick = a > 0 ? Math.sin(Math.PI * clamp(a / 0.36)) * 0.1 * s : 0;
          const x = c.x + Math.sin(swing) * 0.6 * s, y = lerp(-R * 1.3, sy0, drop) - kick;
          const squash = a > 0 ? Math.exp(-a * 9) * Math.cos(a * 30) * 0.2 : 0;
          g.strokeStyle = '#fff3d6'; g.lineWidth = 0.9 * c.u; g.beginPath(); g.moveTo(c.x, -5);
          g.quadraticCurveTo(c.x + kick * 0.8, y * 0.5, x, y - R * 0.85); g.stroke();
          // paper tassels at the tips
          g.lineWidth = 0.75 * c.u;
          for (const [px, py] of [[-0.88, -0.24], [0.88, -0.24], [-0.56, 0.72], [0.56, 0.72]]) for (let i = 0; i < 3; i++) {
            const tx = x + px * R, ty = y + py * R, wave = Math.sin(t * 9 + px * 3 - i) * 0.05 * s - swing * 0.12 * s;
            g.strokeStyle = PARTY[(i * 2 + 1) % 8]; g.beginPath(); g.moveTo(tx, ty);
            g.quadraticCurveTo(tx + (i - 1) * 0.03 * s, ty + 0.08 * s, tx + (i - 1) * 0.05 * s + wave, ty + 0.17 * s); g.stroke();
          }
          K.pic(g, pinata(), x, y, 2 * R, { rot: swing * 0.9, sx: 1 + squash, sy: 1 - squash });
        }
        if (a > 0) { drawConfetti(g, crumbs, t, 1.6); pow(g, c.x, sy0 + R * 0.75, 0.42 * s, a * 3.6, '#fff6c9', 9); }
        if (t < 1.5) {
          const wobble = land > 0 ? 0.2 * Math.exp(-land * 8) * Math.cos(land * 22) * clamp((1.5 - t) * 8) : 0;
          actor(g, c, h, h > 0 ? -0.05 : squat + wobble, Math.sin(h / s * 3) * (b < -0.2 ? 0.1 : -0.1));
        }
        if (b > 0) {
          K.glow(g, c.x, sy0, s * (0.9 + b), '#ffe08a', 1 - b * 2.6);
          drawConfetti(g, bits, t, 2.5);
          pieces.forEach((o, i) => {
            const [x, y] = bouncing(o, b, 6.5 * s, c.floor + 3 * s);
            K.pic(g, pinataPiece(i), x, y, 2 * R, { rot: o.v * b, alpha: clamp((1.1 - b) * 4) });
          });
          for (const o of sweets) {
            const k = Math.min(1, b * 9) * clamp((1.5 - b + o.r * 0.035) * 5); if (k <= 0) continue;
            const [x, y, n] = bouncing(o, b, G, o.floor), rot = o.r + o.v * b * (n > 2 ? 0 : 1 / (1 + n));
            if (o.name) K.sprite(g, o.name, x, y - o.size * 0.4, o.size * 1.15 * k, { rot });
            else K.pic(g, sweet(o.color), x, y - o.size * 0.35, o.size * 1.15 * k, { rot });
          }
          pow(g, c.x, sy0, 1.05 * s, b * 2.8, '#fff6c9', 14);
        }
      };
    },
  });

  /** a small flag, its hem at the top; print: 0 plain, 1 dots, 2 stripes, 3 star */
  const flag = (color, print) => art('flag' + color + print, (q) => {
    q.beginPath(); q.moveTo(-0.96, -1); q.lineTo(0.96, -1); q.lineTo(0.08, 0.93); q.quadraticCurveTo(0, 1.02, -0.08, 0.93); q.closePath();
    q.fillStyle = color; q.fill(); q.save(); q.clip();
    q.fillStyle = q.strokeStyle = 'rgba(255,255,255,.9)';
    if (print === 1) {
      for (const [x, y] of [[-0.5, -0.52], [0, -0.52], [0.5, -0.52], [-0.25, -0.14], [0.25, -0.14], [0, 0.26]]) { K.circle(q, x, y, 0.12); q.fill(); }
    }
    if (print === 2) for (const y of [-0.5, -0.06, 0.38]) q.fillRect(-1, y - 0.1, 2, 0.2);
    if (print === 3) { K.star(q, 0, -0.32, 0.36); q.fill(); }
    q.fillStyle = K.shade(color, -0.28); q.fillRect(-1, -1, 2, 0.2); q.restore();
    overlay(q, 0.7, -0.8, -0.5, 0.6, [[0, 'rgba(255,255,255,.35)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(80,0,80,.28)']]);
  }, 128);

  /* Garlands of little flags swoop out of the letter to both sides, bounce, flap when a breeze runs through and are pulled up. */
  FX.add({
    name: 'bunting', sfx: 'whooshes', time: 2.6,
    make(c) {
      const s = c.s, space = Math.max(c.y - 0.36 * s, 0.8 * s), fw = 0.27 * s * clamp(space / (0.97 * s), 1, 1.35), fh = fw * 1.15;
      const rows = clamp(Math.round(space / (fh * 1.02)), 2, 4), n = Math.round(c.W * 1.06 / (fw * 1.12)); c.sound('harp', 0.35);
      const lines = Array.from({ length: rows }, (_, j) => ({
        y: [0, 1].map(() => space * (0.05 + 0.8 * j / rows) + rand(-0.05, 0.05) * s),                        // of the left and the right end
        sag: space * rand(0.16, 0.24), wait: j * 0.05, ph: rand(0, TAU), rope: ['#fff3d6', '#ffe08a'][j % 2],
        flags: Array.from({ length: n }, (_, i) => flag(PARTY[(i * 3 + j * 2) % 8], (i * 2 + j) % 5 > 3 ? 0 : (i * 2 + j) % 5)),
      }));
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.7 + t), '#ffe28a', 0.7 * (1 - span(t, 0, 0.4))); pow(g, c.x, c.y, 0.8 * s, t * 3, '#fff3bd', 12);
        const all = [], x0 = c.x, y0 = c.y - 0.15 * s, breeze = (t - 0.75) * 2.6 * s;
        for (const o of lines) {
          const u = t - o.wait, e = ease.out(span(u, 0, 0.5)), arc = Math.sin(Math.PI * e) * 0.25 * s, a = Math.max(0, u - 0.3);
          const shape = 1 - Math.exp(-a * 5) * Math.cos(a * 17) * 1.7;
          const L = [lerp(x0, -0.03 * c.W, e), lerp(y0, o.y[0], e) - arc], R = [lerp(x0, 1.03 * c.W, e), lerp(y0, o.y[1], e) - arc];
          const at = (k) => {
            // the ends are pulled up first, the middle follows
            const belly = 4 * k * (1 - k), up = ease.in(span(t - 0.16 * belly, 1.6 + o.wait, 2.22 + o.wait));
            return [
              lerp(L[0], R[0], k),
              lerp(L[1], R[1], k) + o.sag * shape * belly * e + Math.sin(k * 11 - t * 15) * 0.05 * s * belly * Math.exp(-a * 2.4)
                - up * (Math.max(...o.y) + o.sag + fh * 1.3),
            ];
          };
          const rope = []; for (let i = 0; i <= n * 2; i++) rope.push(at(i / n / 2));
          const flags = o.flags.map((im, i) => {
            // the flag hangs at three points of the rope; k = its size, it grows while the rope unrolls
            const [xa, ya] = rope[i * 2], [x, y] = rope[i * 2 + 1], [xb, yb] = rope[i * 2 + 2], d = Math.hypot(xb - xa, yb - ya) || 1;
            const far = Math.abs(x - c.x), late = 0.2 * far / c.W;
            const k = (0.45 + 0.55 * ease.back(span(u, 0.05 + late, 0.42 + late))) * Math.min(1, 1.5 * d / (fw * 1.12));
            const gust = Math.exp(-(((far - breeze) / (0.45 * s)) ** 2)) + 0.8 * Math.exp(-(((far - breeze + 1.7 * s) / (0.4 * s)) ** 2));
            const flap = 0.4 * Math.sin(t * 8 - x / s * 3 + o.ph) + 1.15 * gust;
            const lean = (yb - ya) / d * 0.4 + 0.16 * Math.sin(t * 7 - x / s * 2.6) + gust * 0.35 * Math.sign(x - c.x);
            return {
              im, x, y, bx: (xb - xa) / d * fw / 2 * k, by: (yb - ya) / d * fw / 2 * k, hx: Math.sin(-lean) * fh / 2 * k * -1,
              hy: Math.cos(lean) * fh / 2 * k * Math.cos(flap), flap,
            };
          });
          all.push({ o, rope, flags });
        }
        // one soft shadow for everything, a little lower and to the left
        g.fillStyle = `rgba(0,22,34,${0.26 * span(t, 0.1, 0.4)})`; g.beginPath();
        for (const { flags } of all) for (const f of flags) {
          const x = f.x - 0.06 * s, y = f.y + 0.09 * s;
          g.moveTo(x - f.bx, y - f.by); g.lineTo(x + f.bx, y + f.by); g.lineTo(x + f.hx * 2, y + f.hy * 2); g.closePath();
        }
        g.fill();
        for (const { o, rope, flags } of all) {
          for (const f of flags) {
            g.save(); g.transform(f.bx, f.by, f.hx, f.hy, f.x + f.hx, f.y + f.hy); g.drawImage(f.im, -1, -1, 2, 2);
            const l = Math.sin(f.flap); g.fillStyle = l > 0 ? `rgba(255,255,255,${(l * 0.34).toFixed(2)})` : `rgba(70,0,80,${(-l * 0.5).toFixed(2)})`;
            g.beginPath(); g.moveTo(-0.96, -1); g.lineTo(0.96, -1); g.lineTo(0, 1); g.fill(); g.restore();
          }
          g.strokeStyle = o.rope; g.lineWidth = 0.75 * c.u; g.beginPath();
          for (const [x, y] of rope) g.lineTo(x, y);
          g.stroke();
        }
      };
    },
  });

  /** a folded paper plane seen from any side: f = where it flies, up = where its back points, both [x, y, z] */
  function paperPlane(g, x, y, size, f, up, [paper, stripe], z = 0) {
    f = unit(f); const r = unit(cross(f, up)), b = cross(r, f);
    const P = (l, w, h) => [
      x + (f[0] * l + r[0] * w + b[0] * h) * size, y + (f[1] * l + r[1] * w + b[1] * h) * size, z + (f[2] * l + r[2] * w + b[2] * h) * size,
    ];
    const nose = P(1, 0, 0), keel = P(-0.62, 0, -0.36), parts = [];
    for (const q of [-1, 1]) {
      const root = P(-0.72, 0.06 * q, 0), mid = P(-0.78, 0.42 * q, 0.08), tip = P(-0.84, 0.76 * q, 0.13);
      parts.push([nose, root, keel, paper], [nose, root, mid, paper], [nose, mid, tip, stripe]);
    }
    // the ones further away first
    parts.sort((p, q) => p[0][2] + p[1][2] + p[2][2] - q[0][2] - q[1][2] - q[2][2]);
    g.lineWidth = 0.7; for (const [a, d, e, col] of parts) facet(g, a, d, e, col);
  }

  /* A squadron of folded paper planes loops around the letter, one behind the other, and fans out. */
  FX.add({
    name: 'paper-planes', sfx: 'whooshes', time: 2.5,
    make(c) {
      const s = c.s, big = room(c, 1.25), STEP = 1 / 60;
      const rx = Math.min(1.12 * s, c.W * 0.46), ry = 0.8 * s * room(c, 1.5);                                // the size of the loop
      const cx = clamp(c.x, rx + 0.2 * s, c.W - rx - 0.2 * s), cy = c.y + 0.72 * s - ry;                     // and its middle
      const colors = K.shuffle([
        ['#ffdfe8', '#ff4d6d'], ['#ffeec2', '#ff9f1a'], ['#d3f3ff', '#1fb2ee'], ['#dcf7d2', '#44c95b'], ['#ead9ff', '#9a5cff'],
      ]);
      const list = Array.from({ length: 5 }, (_, i) => {
        // the whole flight is worked out before: once around (faster at the bottom, slower at the top), then straight on
        const track = [], leave = (2.92 + i * 0.135) * Math.PI; let a = 0.42 * Math.PI, x = 0, y = 0, dx = 0, dy = 0, way = 0;
        for (let q = 0; q < 2.6; q += STEP) {
          const old = [x, y], open = 0.45 + 0.55 * ease.out(clamp(q / 0.4));
          if (a < leave) {
            a += STEP * (6.6 + 1.6 * Math.sin(a));
            x = lerp(c.x, cx, open * 1.8 - 0.8) + Math.cos(a) * rx * open; y = cy + Math.sin(a) * ry * open;
          } else {
            dx *= 1.018; dy = dy * 1.012 - 0.0012 * s; x += dx; y += dy;
          }
          if (track.length) {
            if (a < leave) { dx = x - old[0]; dy = y - old[1]; }
            way += Math.hypot(x - old[0], y - old[1]);
          }
          const z = a < leave ? Math.sin(a) : lerp(Math.sin(leave), 0, Math.min(1, (track.length - 60) / 60));
          track.push({ x, y, z, way, turn: a < leave ? 1 : 0 });
        }
        return { track, wait: i * 0.115, color: colors[i] };
      });
      const GAP = 3.6 * c.u;
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.7 + t * 0.6), '#fff0b8', 0.75 * (1 - span(t, 0, 0.45))); pow(g, c.x, c.y, 0.75 * s, t * 3, '#fff3bd', 12);
        const now = list.map((o) => ({ o, i: Math.min(o.track.length - 2, Math.floor((t - o.wait) / STEP)) })).filter((q) => q.i >= 1);
        // the dots stay where they were drawn and get smaller and smaller
        for (const { o, i } of now) {
          g.fillStyle = o.color[0]; g.beginPath();
          for (let j = Math.max(1, i - 50); j < i - 3; j++) {
            const p = o.track[j], young = clamp((50 - (i - j)) / 40);
            if (Math.floor(p.way / GAP) === Math.floor(o.track[j - 1].way / GAP)) continue;
            const r = c.u * Math.sqrt(young) * (1 + 0.25 * p.z) * Math.min(1, (2.5 - t) * 4);
            g.moveTo(p.x + r, p.y); g.arc(p.x, p.y, r, 0, TAU);
          }
          g.fill();
        }
        for (const { o, i } of now) {
          const p = o.track[i];
          if (p.y < c.floor && p.y > 0) shadow(g, p.x, c.floor + 0.05 * s, 0.13 * s, 0.22 * clamp(1 - (c.floor - p.y) / (1.6 * s)));
        }
        for (const { o, i } of now.sort((a, b) => a.o.track[a.i].z - b.o.track[b.i].z)) {
          // it looks where it flies to and leans into the curve
          const p = o.track[i], q = o.track[i + 1], f = [q.x - p.x, q.y - p.y, (q.z - p.z) * 0.5 * s];
          const lean = [(cx - p.x) / s * p.turn * 0.75, (cy - p.y) / s * p.turn * 0.75 - 0.35, 0.9];
          paperPlane(g, p.x, p.y, 0.35 * s * big * (1 + 0.26 * p.z) * Math.min(1, i / 9 + 0.3), f, lean, o.color);
        }
      };
    },
  });

  /*
   * An origami bird: the paper has a middle, 4 corners and 4 points between them. Folding means that these 9 points
   * move from the flat square to the bird: two corners become the wing tips, the others head and tail.
   */
  const SQUARE = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [-0.5, -0.5, 0], [0.5, -0.5, 0]];
  const BIRD = [
    [0, 0, 0.12], [1.08, 0, 0.62], [-0.24, 1.32, 0.12], [-0.98, 0, 0.5], [-0.24, -1.32, 0.12], [0.52, 0.1, -0.14], [-0.5, 0.12, -0.12],
    [-0.5, -0.12, -0.12], [0.52, -0.1, -0.14],
  ];
  /** x y on the screen, k = how far it is folded, beat = wings up or down (-1..1), turn, tilt: the direction it flies and leans */
  function origami(g, x, y, size, k, beat, turn, tilt, color) {
    const ct = Math.cos(turn), st = Math.sin(turn), ci = Math.cos(tilt), si = Math.sin(tilt);
    const P = SQUARE.map((q, i) => {
      // first the middle folds sink in, then the corners rise
      const late = i > 4 ? clamp(k * 1.7) : clamp(k * 1.7 - 0.7), e = ease.inOut(late), b = BIRD[i];
      let l = lerp(q[0], b[0], e), w = lerp(q[1], b[1], e), h = lerp(q[2], b[2], e) + Math.sin(Math.PI * late) * (i > 4 ? -0.25 : 0.3);
      // the wings beat
      if (i === 2 || i === 4) { const a = (0.32 + beat * 0.78) * e, r = Math.abs(w); w = Math.sign(w) * r * Math.cos(a); h += r * Math.sin(a); }
      // lean towards you, then turn on the screen
      const y1 = w * ci - h * si, z1 = w * si + h * ci;
      return [x + (l * ct - y1 * st) * size, y + (l * st + y1 * ct) * size, z1 * size];
    });
    const parts = [];
    for (const [a, b, c] of [[1, 5, 0], [5, 2, 0], [2, 6, 0], [6, 3, 0], [3, 7, 0], [7, 4, 0], [4, 8, 0], [8, 1, 0]]) parts.push([P[a], P[b], P[c]]);
    parts.sort((p, q) => p[0][2] + p[1][2] - q[0][2] - q[1][2]); g.lineWidth = 0.8;
    for (const q of parts) facet(g, ...q, color);
    // the beak folds over
    if (k > 0.85) {
      const [hx, hy, hz] = P[1], d = ease.back(clamp((k - 0.85) * 6.6)) * size * 0.34, s = Math.sin(turn), o = Math.cos(turn);
      const back = [hx - o * d * 0.55 - s * d * 0.2, hy - s * d * 0.55 + o * d * 0.2, hz];
      facet(g, P[1], back, [hx + o * d * 0.75 - s * d * 0.75, hy + s * d * 0.75 + o * d * 0.75, hz + 1], GOLD);
    }
  }

  /* Squares of paper pop out of the letter, turn over, fold themselves into birds and flap away in all directions. */
  FX.add({
    name: 'origami-birds', sfx: 'crunch', time: 2.3,
    make(c) {
      const s = c.s, n = 7, rx = Math.min(1.45 * s, c.W * 0.4), ry = Math.min(1.45 * s, c.y * 0.42);
      const side = clamp(c.x, rx + 0.3 * s, c.W - rx - 0.3 * s) - c.x; c.sound('birds', 0.95); c.sound('pops', 0.05);
      const list = K.shuffle(PARTY).slice(0, n).map((color, i) => {
        const a = lerp(-1.08, 0.08, (i + 0.5) / n) * Math.PI, dir = Math.cos(a) + rand(-0.3, 0.3) > 0 ? 1 : -1;
        return {
          color, dir, x: Math.cos(a) * rx + side, y: Math.sin(a) * ry - 0.12 * s, wait: (i * 3 % n) * 0.035, size: rand(0.3, 0.37) * s * room(c, 1.3),
          spin: rand(4, 7) * dir, ph: rand(0, TAU), up: rand(0.25, 0.9), beat: rand(15, 19),
        };
      });
      const bits = confetti(c, 22, c.x, c.y, spray(UP, 2.4, 0.9 * s), { size: 2.8 });
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.7 + t * 0.7), '#fff0b8', 0.8 * (1 - span(t, 0, 0.45))); pow(g, c.x, c.y, 0.78 * s, t * 3, '#fff3bd', 12);
        drawConfetti(g, bits, t, 1.7);
        for (const o of list) {
          // out of the letter, then it is folded (k), then it flies away (go)
          const u = t - o.wait; if (u <= 0) continue;
          const out = ease.back(span(u, 0, 0.42)), k = span(u, 0.42, 1.0), f = span(u, 0.98, 2.25 - o.wait), go = f * (0.2 + 0.8 * f);
          const flap = k > 0.8 ? Math.sin((u - 0.85) * o.beat) : -0.2;
          const x0 = c.x + o.x, x = c.x + o.x * out + o.dir * go * ((o.dir > 0 ? c.W - x0 : x0) + 1.5 * o.size);
          const y = c.y + o.y * out - go * o.up * s - (k > 0.8 ? flap * 0.045 * s : 0) - Math.sin(Math.PI * k) * 0.1 * s;
          const flat = 1 - ease.inOut(span(u, 0.1, 0.5)), size = o.size * Math.min(1, out + 0.05);
          const turn = (o.dir > 0 ? 0 : Math.PI) + flat * o.spin - (k > 0.8 ? o.dir * o.up * 0.35 : 0);
          const dark = 0.2 * span(u, 0, 0.3) * clamp(1 - (c.floor - y) / (2 * s)) * (1 - span(f, 0.2, 0.6));
          if (y < c.floor) shadow(g, x, c.floor + 0.06 * s, o.size * 0.8, dark);
          origami(g, x, y, size, k, flap, turn, o.dir * (flat * 5 + 0.62 * (1 - flat)), o.color);
        }
      };
    },
  });

  /** the head of a paper pinwheel: every vane shows its bright front and the darker back of the folded corner */
  const pinwheel = (a, b, n = 5) => art('pinwheel' + a + b, (q) => {
    for (let i = 0; i < n; i++) {
      q.save(); q.rotate(i * TAU / n); const w = TAU / n, x = Math.cos(-w * 0.62), y = Math.sin(-w * 0.62), color = i % 2 ? b : a;
      q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(0.42, -0.05, 0.96, 0.04); q.quadraticCurveTo(x * 1.05 + 0.08, y * 0.55, x * 0.96, y * 0.96);
      q.quadraticCurveTo(x * 0.62 - 0.02, y * 0.35, 0, 0); q.closePath();
      let d = q.createLinearGradient(0.2, -0.6, 0.8, 0.1);
      d.addColorStop(0, K.shade(color, 0.42)); d.addColorStop(0.55, color); d.addColorStop(1, K.shade(color, -0.12));
      q.fillStyle = d; q.fill();
      // the corner that is folded to the middle
      q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(0.42, -0.05, 0.96, 0.04); q.quadraticCurveTo(0.62, -0.3, 0.3, -0.22);
      q.quadraticCurveTo(0.14, -0.16, 0, 0); q.closePath();
      d = q.createLinearGradient(0.3, -0.25, 0.6, 0.05); d.addColorStop(0, K.shade(color, -0.42)); d.addColorStop(1, K.shade(color, -0.2));
      q.fillStyle = d; q.fill(); q.restore();
    }
  }, 360);

  /* Big paper pinwheels pop out of the floor, spin faster and faster and take off like little propellers. */
  FX.add({
    name: 'pinwheels', sfx: 'twirl', time: 2.6,
    make(c) {
      const s = c.s, OFF = 1.2;
      const pairs = K.shuffle([
        ['#ff4d6d', '#ffd23f'], ['#2fd3e8', '#ffffff'], ['#ff8c1a', '#ff7ac6'], ['#5fd968', '#ffd23f'], ['#a974ff', '#2fd3e8'],
      ]);
      c.sound('boings', 0); c.sound('wind', 0.5); c.sound('whooshes', OFF);
      const tall = room(c, 1.7), list = places(c, clamp(Math.round(c.W / (0.95 * s)), 5, 7)).map(({ i, x, far, here }) => ({
        x, top: c.y - (here ? 0.95 : i % 2 ? 0.68 : 0.88) * s * tall,                                        // where the head turns
        r: (here ? 0.33 : rand(0.29, 0.33)) * s * room(c, 1.2),
        y: c.floor + (here ? -0.05 : rand(0.02, 0.12)) * s,                                                  // where the stick stands
        wait: 0.02 + far * 0.3, pair: pairs[i % 5], dir: i % 2 ? -1 : 1,
        off: OFF + far * 0.3 + rand(0, 0.06), ph: rand(0, TAU), drift: (x - c.x) * 0.3,
        dust: [0, 1, 2, 3].map((k) => ({ a: k < 2 ? -0.3 : Math.PI + 0.3, v: 0.12 + (k % 2) * 0.1, r: 0.05 })),
      }));
      const stars = c.many(30, () => ({
        o: pick(list), d: rand(0, 0.55), a: rand(0, TAU), v: rand(0.2, 0.9), r: rand(0.8, 1.7),
        color: pick(['#fff3bd', '#ffd23f', '#ffffff', '#9ff0ff']),
      }));
      return (g, t) => {
        K.glow(g, c.x, c.y, s * 0.9, '#fff0b8', 0.7 * (1 - span(t, 0, 0.4)));
        for (const o of list) {
          const u = t - o.wait;
          if (u <= 0) continue;
          const up = spring(u), down = ease.in(span(t, o.off + 0.12, o.off + 0.5)), f = Math.max(0, t - o.off);
          const x = o.x, y0 = o.y, hy = lerp(y0, o.top, up), sy = lerp(hy, y0 + 0.1 * s, down);
          const bend = Math.sin(u * 9 + o.ph) * 0.03 * s * Math.exp(-u) + (f > 0 ? Math.sin(f * 40) * 0.03 * s * Math.exp(-f * 6) : 0);
          // the stick
          if (down < 1) {
            shadow(g, x, y0, 0.14 * s, 0.3 * Math.min(1, u * 6) * (1 - down)); g.lineWidth = 0.045 * s; g.strokeStyle = '#c9762b'; g.beginPath();
            g.moveTo(x, y0); g.quadraticCurveTo(x, lerp(y0, sy, 0.5), x + bend, sy); g.stroke();
            g.lineWidth = 0.018 * s; g.strokeStyle = '#ffd59a'; g.beginPath(); g.moveTo(x + 0.008 * s, y0 - 0.01 * s);
            g.quadraticCurveTo(x + 0.008 * s, lerp(y0, sy, 0.5), x + 0.008 * s + bend, sy); g.stroke();
          }
          drawPuffs(g, o.dust, x, y0, s, u * 2.4);
          // the head: turns faster and faster (the angle grows with the third power of time), then it lifts off
          const speed = 2 + 26 * span(u, 0.2, 1.3) ** 2, angle = o.dir * (2 * u + 10.8 * Math.min(u, 1.3) ** 3 + 27 * Math.max(0, u - 1.3));
          const lift = f * f * (o.top + o.r * 1.5) * 0.72 - Math.sin(Math.PI * clamp(f / 0.24)) * 0.05 * s;
          const hx = x + bend + o.drift * f * f + Math.sin(f * 7 + o.ph) * 0.05 * s * Math.min(1, f * 3), y = hy - lift;
          const tip = 1 - 0.55 * Math.min(1, f * 2.2), r = o.r * Math.min(1.15, up); if (y < -r * 1.5) continue;
          g.save(); g.translate(hx, y); g.rotate(o.drift / s * 0.3 * Math.min(1, f * 3)); g.scale(1, tip);
          const blur = span(speed, 8, 24), head = pinwheel(...o.pair); K.pic(g, head, 0, 0, r * 2, { rot: angle });
          // so fast that you see it several times, with lines around it
          if (blur > 0) {
            for (const k of [1, 2, 3]) K.pic(g, head, 0, 0, r * 2, { rot: angle - o.dir * k * 0.19 * blur, alpha: 0.42 * blur });
            g.strokeStyle = `rgba(255,255,255,${0.5 * blur})`; g.lineWidth = 0.02 * s;
            for (const k of [0, 2.1, 4.2]) { g.beginPath(); g.arc(0, 0, r * 1.06, angle * 0.7 + k, angle * 0.7 + k + 0.9); g.stroke(); }
          }
          g.restore(); K.ball(g, hx, y, r * 0.13, '#ffd23f');
          if (f > 0) K.glow(g, hx, y + r * 0.4, r * 1.3, '#fff0b8', 0.5 * clamp(1 - f));
        }
        for (const q of stars) {                                                   // sparkles rain from the heads that took off
          const o = q.o, f = t - o.off - q.d; if (f <= 0 || f > 0.6) continue;
          const x = o.x + o.drift * q.d * q.d + Math.cos(q.a) * q.v * f * s;
          const y = o.top - q.d * q.d * (o.top + o.r * 1.5) * 0.72 + Math.sin(q.a) * q.v * f * s * 0.5 + f * f * 1.6 * s;
          g.fillStyle = q.color; K.star(g, x, y, q.r * c.u * 1.5 * (1 - f / 0.6), 4, 0.36, f * 5); g.fill();
        }
      };
    },
  });

  /** the wrapped box (open at the top) and its lid */
  const giftBox = () => art('giftbox', (q) => {
    // look inside
    q.fillStyle = '#3a1466'; q.beginPath(); q.moveTo(-0.84, -0.42); q.lineTo(-0.68, -0.62); q.lineTo(0.68, -0.62); q.lineTo(0.84, -0.42);
    q.closePath(); q.fill();
    q.beginPath(); q.moveTo(-0.84, -0.44); q.lineTo(0.84, -0.44); q.lineTo(0.76, 0.9); q.quadraticCurveTo(0.75, 0.97, 0.68, 0.97);
    q.lineTo(-0.68, 0.97); q.quadraticCurveTo(-0.75, 0.97, -0.76, 0.9); q.closePath(); q.fillStyle = '#8d5bff'; q.fill(); q.save(); q.clip();
    q.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 24; i++) {
      K.star(q, -0.75 + (i % 6) * 0.3 + (Math.floor(i / 6) % 2) * 0.15, -0.22 + Math.floor(i / 6) * 0.34, 0.07, 5, 0.5, i); q.fill();
    }
    q.fillStyle = '#ffd23f'; q.fillRect(-0.17, -0.5, 0.34, 1.6); q.fillStyle = 'rgba(190,80,0,.35)'; q.fillRect(-0.17, -0.5, 0.05, 1.6);
    // the lid throws a shadow
    q.fillStyle = 'rgba(40,0,80,.35)'; q.fillRect(-1, -0.46, 2, 0.16); q.restore();
    overlay(q, 0.8, -0.5, -0.7, 0.9, [[0, 'rgba(255,255,255,.38)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(50,0,90,.5)']]);
  }, 400);
  const giftLid = () => art('giftlid', (q) => {
    q.fillStyle = '#b695ff'; q.beginPath(); q.moveTo(-0.95, 0.42); q.lineTo(-0.76, 0.2); q.lineTo(0.76, 0.2); q.lineTo(0.95, 0.42); q.closePath();
    q.fill();
    q.fillStyle = '#ffe68a'; q.beginPath(); q.moveTo(-0.19, 0.42); q.lineTo(-0.15, 0.2); q.lineTo(0.15, 0.2); q.lineTo(0.19, 0.42); q.fill();
    q.fillStyle = '#9a6bff'; K.box(q, -0.95, 0.4, 1.9, 0.36, 0.06); q.fill(); q.fillStyle = '#ffd23f'; q.fillRect(-0.19, 0.4, 0.38, 0.36);
    q.fillStyle = 'rgba(190,80,0,.35)'; q.fillRect(-0.19, 0.4, 0.05, 0.36);
    overlay(q, 0.9, 0.1, -0.8, 0.8, [[0, 'rgba(255,255,255,.45)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(50,0,90,.45)']]);
    q.drawImage(bow('#ffc928', '#e58200'), -0.62, -0.62, 1.24, 1.0);
  }, 400);

  /* A wrapped box plops down beside the letter, rocks because something wants to get out, and pop! - toys fly over the word. */
  FX.add({
    name: 'gift-box', sfx: 'whoosh', time: 2.7,
    make(c) {
      const s = c.s, LAND = 0.2, OPEN = 0.86, w = 0.78 * s, x = Math.max(0.32 * s, c.x - 1.02 * s), y = c.floor + 0.14 * s, G = 7 * s * room(c, 1.6);
      [LAND, 0.4, 0.56, 0.7].forEach((d) => c.sound('pop', d)); c.sound('magic', OPEN); c.sound('boings', OPEN + 0.75);
      const n = 9, names = K.shuffle([
        'teddy-bear', 'soccer-ball', 'crown', 'gem-stone', 'yo-yo', 'automobile', 'robot', 'baby-chick', 'trumpet', 'drum', 'carousel-horse',
        'rocket', 'sailboat', 'locomotive', 'glowing-star',
      ]);
      const toys = names.slice(0, n).map((name, i) => {
        const T = rand(0.86, 1.12), to = lerp(0.05, 0.96, ((i * 4) % n + rand(0.2, 0.8)) / n) * c.W;
        return {
          name, x, y: y - 0.5 * s, vx: (to - x) / T, vy: 0.5 * s / T - G * T / 2, wait: OPEN + i * 0.055, size: rand(0.32, 0.4) * s * room(c, 1.25),
          v: rand(-3, 3), floor: y + rand(-0.12, 0.08) * s,
        };
      });
      const dust = [0, 1, 2, 3, 4, 5].map((i) => ({
        a: i % 2 ? -0.12 - i * 0.05 : Math.PI + 0.12 + i * 0.05, v: 0.62 - i * 0.05, r: 0.12 - i * 0.012,
      }));
      const bits = confetti(c, 40, x, y - 0.5 * s, spray(UP + 0.35, 1, 1.35 * s), { size: 3, wait: OPEN });
      return (g, t) => {
        const a = t - OPEN, land = t - LAND, fall = land < 0 ? (1 - (t / LAND) ** 2) * (y + 0.2 * s) : 0;
        const gone = ease.in(span(t, 2.2, 2.5)), size = w * (1 - gone);
        // it is squashed when it lands, when the lid jumps off, and rocks to the left and to the right before
        let sq = land > 0 ? 0.26 * Math.exp(-land * 9) * Math.cos(land * 24) : -0.12;
        if (a > -0.13) sq += a < 0 ? 0.24 * ease.sine(span(a, -0.13, 0)) : 0.24 * Math.exp(-a * 7) * Math.cos(a * 25 + 2.6);
        const rocking = [0.36, 0.53, 0.68].reduce((r, d, i) => {
          const q = span(t, d, d + 0.17); return r + (i % 2 ? -1 : 1) * (0.1 + i * 0.05) * Math.sin(Math.PI * q) * Math.cos(q * 5);
        }, 0), side = Math.sign(rocking);
        K.glow(g, c.x, c.y, s * 0.9, '#fff0b8', 0.8 * (1 - span(t, 0, 0.4))); pow(g, c.x, c.y, 0.75 * s, t * 3, '#fff3bd', 12);
        shadow(g, x, y - 0.01 * s, 0.36 * s * (1 - 0.5 * fall / (y + s)) * (1 - gone), 0.34);
        drawPuffs(g, dust, x, y, s, land * 2.4);
        if (a > 0 && gone < 1) {                                                     // light streams out of the box
          const l = Math.exp(-a * 1.7) * (1 - gone); g.save(); g.globalCompositeOperation = 'lighter';
          g.fillStyle = `rgba(255,214,110,${(0.3 * l).toFixed(3)})`; g.beginPath();
          for (let i = 0; i < 5; i++) {
            const b = (i - 2) * 0.33 + Math.sin(t * 2 + i) * 0.08, r = 1.5 * s * ease.out(clamp(a * 4));
            g.moveTo(x + (i - 2) * 0.1 * s, y - w * 0.68); g.lineTo(x + Math.sin(b - 0.09) * r, y - w * 0.68 - Math.cos(b - 0.09) * r);
            g.lineTo(x + Math.sin(b + 0.09) * r, y - w * 0.68 - Math.cos(b + 0.09) * r); g.closePath();
          }
          g.fill(); g.restore(); K.glow(g, x, y - w * 0.75, s * 0.75, '#ffe08a', l);
        }
        // the toys: just out of the box they are behind its front (inside = true), then they fly in front of everything
        const show = (inside) => {
          for (const o of toys) {
            const u = t - o.wait; if (u <= 0 || (u < 0.12) !== inside) continue;
            const k = Math.min(1, 0.35 + u * 5) * ease.back(clamp((2.6 - t + o.v * 0.03) * 6)); if (k <= 0) continue;
            const [px, py, hops] = bouncing(o, u, G, o.floor);
            if (hops) shadow(g, px, o.floor, o.size * 0.42 * k, 0.24);
            else for (let j = 1; j < 5; j++) {                                       // a trail of sparkles
              const v = u - j * 0.05; if (v < 0) break;
              g.fillStyle = ['#ffd23f', '#ffffff', '#9ff0ff', '#ff9fd0'][j - 1];
              K.star(g, o.x + o.vx * v, o.y + o.vy * v + G * v * v / 2, (2.4 - j * 0.4) * c.u, 4, 0.36, u * 6); g.fill();
            }
            K.sprite(g, o.name, px, py - o.size * 0.45 * k, o.size * k, {
              rot: hops > 1 ? 0 : o.v * u * 0.6 / (1 + hops * 2),
              flip: o.vx > 0 && !['teddy-bear', 'rocket', 'soccer-ball', 'trumpet'].includes(o.name),
            });
          }
        };
        show(true);
        if (gone < 1) {
          g.save(); g.translate(x + side * w * 0.38, y); g.rotate(rocking); g.translate(-side * w * 0.38, -fall); g.scale(1 + sq * 0.6, 1 - sq);
          K.pic(g, giftBox(), 0, -size * 0.485, size);
          if (a < 0) K.pic(g, giftLid(), 0, -size * 0.93 - Math.abs(rocking) * 0.3 * s, size * 1.02, { rot: -rocking * 0.5 });
          g.restore();
        }
        if (a > 0) {
          const r = a * 9, px = x - a * 0.75 * s, py = y - w * 0.95 - a * 3.5 * s + a * a * 3.1 * s;
          K.pic(g, giftLid(), px, py, w * 1.02, { rot: -r * 0.6, alpha: clamp((1.25 - a) * 5) });
          pow(g, x, y - w * 0.8, 0.85 * s, a * 3.2, '#fff6c9', 13);
        }
        drawConfetti(g, bits, t, 2.5); show(false);
      };
    },
  });

  /* A sheet of coloured squares swings open in front of the letter and bursts into a dome of squares that tumble in space. */
  FX.add({
    name: 'paper-squares-3d', sfx: 'tiles', time: 2.3,
    make(c) {
      const s = c.s, D = 3 * s, size = 0.2 * s, cols = 9, rows = 7, BURST = 0.3, list = []; c.sound('whoosh', BURST); c.sound('pops', BURST);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (FX.quality < 0.6 && (i + j) % 2) continue;
        const x = (i - (cols - 1) / 2) * size * 1.05, y = (j - (rows - 1) / 2) * size * 1.05, far = Math.hypot(x, y) / s;
        const n = Math.round(Math.hypot(i - (cols - 1) / 2, j - (rows - 1) / 2));
        list.push({
          x, y, far, dir: far ? Math.atan2(y, x) : 1, front: PARTY[n % 8], back: PARTY[(n + 3) % 8],
          wait: BURST - 0.06 + far * 0.32, drop: BURST + 0.72 + rand(0, 0.16) + (rows - j) * 0.03,
          mx: rand(-0.12, 0.12) * s, my: rand(-0.12, 0.12) * s, mz: rand(-0.35, 0.35) * s, speed: rand(6.6, 8.4), lean: rand(-0.25, 0.25),
        });
      }
      // how far the sheet spreads, and where to
      const wideX = clamp(c.W / (cols * size * 1.05) / 1.35, 1, 2.6), wideY = 1.75 * room(c, 1.3);
      const side = clamp(c.x, 0.36 * c.W, 0.64 * c.W) - c.x, rise = (0.12 + 0.45 * (room(c, 2) - 1)) * s;
      const G = 1.5 * (c.H - c.y + rise + (0.6 * wideY + 0.3) * s);                                          // all of them are gone in time
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (1 + t), '#fff0b8', 0.8 * (1 - span(t, 0, 0.6)));
        const open = ease.back(span(t, 0, 0.22)), swing = (1 - ease.out(span(t, 0, 0.28))) * 1.3 + 0.5 * Math.sin(span(t, BURST, 1.9) * 2.6);
        const cw = Math.cos(swing), sw = Math.sin(swing), all = [];
        for (const o of list) {
          const u = Math.max(0, t - o.wait), k = 1 - Math.exp(-3.4 * u), f = Math.max(0, t - o.drop);
          const bump = Math.sin(o.far * 7 - t * 20) * 0.07 * s * span(t, 0.08, 0.2) * (1 - k);
          const x = (o.x * (1 + (wideX - 1) * k) + o.mx * k) * open;
          const y = (o.y * (1 + (wideY - 1) * k) + o.my * k) * open - rise * k + G * f * f;
          const z = ((1.15 - o.far * 0.75) * s + o.mz) * k + bump;
          all.push([z * cw - x * sw, x * cw + z * sw + side * k, y, o.speed * (1 - Math.exp(-1.15 * u)) + f * 3, o]);
        }
        all.sort((p, q) => p[0] - q[0]);
        for (const [z, x, y, over, o] of all) {
          // the square turns over around the line across the direction it flies to; then the whole cloud turns a little
          const cd = Math.cos(o.dir + o.lean), sd = Math.sin(o.dir + o.lean), co = Math.cos(over), so = Math.sin(over);
          const h = size / 2 * Math.min(1, open);
          const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => {
            const a = (p * cd + q * sd) * co, b = q * cd - p * sd, X = a * cd - b * sd, Z = -(p * cd + q * sd) * so;
            return K.p3(x + (X * cw + Z * sw) * h, y + (a * sd + b * cd) * h, z + (Z * cw - X * sw) * h, D);
          });
          if (P[0][1] + c.y > c.H + s) continue;
          const front = (P[1][0] - P[0][0]) * (P[3][1] - P[0][1]) > (P[1][1] - P[0][1]) * (P[3][0] - P[0][0]);
          const light = (so * cd * 0.45 - so * sd * 0.6 + co * 0.66) * (front ? 1 : -1);
          const color = front ? o.front : o.back, shade = 0.42 + light * 0.46;
          g.fillStyle = tone(color, shade); g.beginPath();
          for (const [px, py] of P) g.lineTo(c.x + px, c.y + py);
          g.closePath(); g.fill();
          // a lighter diamond is printed on it: its corners are the middles of the four sides
          g.fillStyle = tone(color, shade + 0.22); g.beginPath();
          P.forEach(([px, py], i) => { const [qx, qy] = P[(i + 1) % 4]; g.lineTo(c.x + (px + qx) / 2, c.y + (py + qy) / 2); });
          g.closePath(); g.fill();
        }
      };
    },
  });

  /** a sweet disc with a spiral of coloured bands, and the shine that stays still while the disc turns */
  const swirl = (colors) => art('swirl' + colors.join(''), (q) => {
    const n = colors.length * 2, w = TAU / n;
    const edge = (a, back) => {
      for (let i = 0; i <= 24; i++) { const r = (back ? 24 - i : i) / 24, b = a + r * 3.6; q.lineTo(Math.cos(b) * r * 0.97, Math.sin(b) * r * 0.97); }
    };
    K.circle(q, 0, 0, 0.97); q.fillStyle = colors[0]; q.fill();
    for (let i = 0; i < n; i++) {
      q.beginPath(); edge(i * w, false); q.arc(0, 0, 0.97, i * w + 3.6, (i + 1) * w + 3.6); edge((i + 1) * w, true); q.closePath();
      q.fillStyle = colors[i % colors.length]; q.fill();
    }
  }, 256);
  const shine = () => art('shine', (q) => {
    K.circle(q, 0, 0, 0.98); q.save(); q.clip();
    let d = q.createRadialGradient(0.22, -0.3, 0.1, 0, 0, 1.02);
    d.addColorStop(0, 'rgba(255,255,255,.5)'); d.addColorStop(0.38, 'rgba(255,255,255,.06)');
    d.addColorStop(0.72, 'rgba(90,0,80,.04)'); d.addColorStop(1, 'rgba(90,0,80,.5)');
    q.fillStyle = d; q.fillRect(-1, -1, 2, 2);
    d = q.createRadialGradient(-0.4, 0.55, 0.02, -0.4, 0.55, 0.5);
    d.addColorStop(0, 'rgba(255,225,240,.5)'); d.addColorStop(1, 'rgba(255,225,240,0)');
    q.fillStyle = d; q.fillRect(-1, -1, 2, 2); q.restore();
    q.strokeStyle = 'rgba(255,255,255,.92)'; q.lineWidth = 0.1;
    for (const [from, to] of [[-1.25, -0.5], [-0.24, -0.16]]) { q.beginPath(); q.arc(0, 0, 0.76, from, to); q.stroke(); }
  }, 256);

  /* Lollipops shoot up from the floor like flowers, bounce and sway while their spirals turn, and dive back into the floor. */
  FX.add({
    name: 'lollipop-forest', sfx: 'boings', time: 2.6,
    make(c) {
      const s = c.s, tall = room(c, 1.8); c.sound('sparkle', 0.5); c.sound('slidedown', 1.8);
      const looks = K.shuffle([
        ['#ff4d6d', '#ffffff'], ['#ff7ac6', '#ffffff', '#ffd23f'], ['#2fd3e8', '#ffffff'], ['#ff8c1a', '#ffd23f'], ['#5fd968', '#ffffff', '#ffd23f'],
        ['#a974ff', '#ffffff'], ['#ff4d6d', '#ffd23f', '#2fd3e8'], ['#4f9dff', '#ffffff', '#ff7ac6'],
      ]);
      const n = clamp(Math.round(c.W / (0.55 * s)), 7, 11), list = places(c, n).map(({ i, x, far, here }) => {
        // different heights, and two small ones stand in front
        const small = !here && (i === 1 || i === n - 2), h = here ? 0.98 : small ? 0.24 : [0.94, 0.7, 0.82][i % 3];
        return {
          x: x + rand(-0.04, 0.04) * s, top: c.y - h * s * (small ? 1 : tall), y: c.floor + (small ? 0.16 : 0.03) * s,
          r: (small || h < 0.8 ? 0.21 : 0.25) * s * room(c, 1.2) * rand(0.95, 1.1), look: looks[i % 8],
          wait: here ? 0 : 0.03 + far * 0.3, leave: 1.78 + Math.max(0, 0.5 - far) * 0.3,
          spin: rand(2.4, 4) * pick([-1, 1]), ph: rand(0, TAU), tie: i % 3 === 0 ? pick(['#ff4d6d', '#4f9dff', GOLD]) : '',
          dust: [0, 1, 2, 3].map((k) => ({ a: k < 2 ? -0.35 : Math.PI + 0.35, v: 0.1 + (k % 2) * 0.09, r: 0.05 })),
        };
      }).sort((a, b) => a.y - b.y);
      const sugar = c.many(26, () => {
        const o = pick(list), a = rand(0, TAU); return { o, a, wait: rand(0.35, 1.5), d: rand(1.1, 1.5), r: rand(1, 2) };
      });
      return (g, t) => {
        K.glow(g, c.x, c.y, s, '#ffd9ec', 0.8 * (1 - span(t, 0, 0.45)));
        for (const o of list) {
          const u = t - o.wait;
          if (u <= 0) continue;
          // one little hop (0.07), then down
          const f = t - o.leave, dive = ease.in(span(f, 0.12, 0.46)); if (dive >= 1) continue;
          const k = (spring(u) + 0.07 * Math.sin(Math.PI * span(f, 0, 0.22))) * (1 - dive);
          const sway = (Math.sin(u * 4.2 + o.ph) * 0.05 + Math.sin(u * 16) * 0.06 * Math.exp(-u * 3)) * s, rot = sway / s * 1.3;
          const x = o.x + sway * k, y = lerp(o.y, o.top, k), r = o.r * (0.35 + 0.65 * ease.back(span(u, 0, 0.3))) * (1 - dive * 0.75);
          shadow(g, o.x, o.y, 0.13 * s, 0.32 * Math.min(1, u * 6) * (1 - dive));
          drawPuffs(g, o.dust, o.x, o.y, s, u * 2.6); drawPuffs(g, o.dust, o.x, o.y, s, (f - 0.4) * 3.4);
          for (const [side, width, color] of [[0, 0.062, '#c9a9c4'], [0.007 * s, 0.036, '#fff8ee']]) {           // the stick: shade, then light
            g.lineWidth = width * s; g.strokeStyle = color; g.beginPath(); g.moveTo(o.x + side, o.y - side * 1.4);
            g.quadraticCurveTo(o.x + side, lerp(o.y, y, 0.55), x + side, y); g.stroke();
          }
          if (o.tie) K.pic(g, bow(o.tie), x - Math.sin(rot) * r * 1.12, y + r * 1.1, 0.24 * s * r / o.r, { rot });
          K.pic(g, swirl(o.look), x, y, r * 2, { rot: o.spin * u + o.ph }); K.pic(g, shine(), x, y, r * 2);
        }
        for (const q of sugar) {
          const p = (t - q.wait) * 2.2;
          if (p <= 0 || p >= 1 || t > 2) continue;
          g.fillStyle = '#ffffff';
          K.star(g, q.o.x + Math.cos(q.a) * q.o.r * q.d, q.o.top + Math.sin(q.a) * q.o.r * q.d, q.r * c.u * Math.sin(Math.PI * p) * 1.5, 4, 0.3);
          g.fill();
        }
      };
    },
  });

  /** a paper blower: mouthpiece at (0, 0), pointing to the right; long = how much is unrolled (0..1), max = its full length */
  function blower(g, size, long, max, bend, [a, b], side) {
    const w = 0.115 * size, from = 0.17 * size, L = max * clamp(long, 0, 1.08), n = 9, step = max / n;
    const R = Math.sqrt(0.02 * 0.02 + Math.max(0, 1 - long) * 0.0125) * size * 1.25;
    const at = (d) => { const q = d / max; return [from + d, bend * q * q * max]; }, tilt = (d) => 2 * bend * d / max;
    // the paper tube with its stripes, a light line on the lit side and a shade line on the other
    for (let i = 0; i * step < L; i++) {
      const d = i * step, e = Math.min(L, d + step), [x, y] = at(d), [X, Y] = at(e), s = tilt(d) * w / 2, S = tilt(e) * w / 2;
      g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(x - 0.5 + s, y - w / 2); g.lineTo(X + 0.5 + S, Y - w / 2);
      g.lineTo(X + 0.5 - S, Y + w / 2); g.lineTo(x - 0.5 - s, y + w / 2); g.closePath(); g.fill();
    }
    if (L > 1) {
      const [mx, my] = at(L / 2), [ex, ey] = at(L);
      const line = (o, color, lw) => {
        g.strokeStyle = color; g.lineWidth = lw; g.beginPath(); g.moveTo(from, o); g.quadraticCurveTo(mx, my * 0.4 + o, ex, ey + o); g.stroke();
      };
      line(-side * w * 0.26, 'rgba(255,255,255,.6)', w * 0.2); line(side * w * 0.36, 'rgba(80,0,80,.3)', w * 0.28);
    }
    const [ex, ey] = at(L); K.pic(g, roll(a), ex, ey - side * (R - w * 0.42), R * 2, { rot: -side * L / Math.max(R, 1), flip: side < 0 });
    // the mouthpiece
    g.fillStyle = '#ffc23d'; K.box(g, 0, -w * 0.42, from + 0.01 * size, w * 0.84, w * 0.2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; K.box(g, 0.01 * size, (side > 0 ? -0.3 : 0.12) * w, from - 0.02 * size, w * 0.18, w * 0.1); g.fill();
    g.fillStyle = '#e0820f'; K.box(g, from - 0.03 * size, -w * 0.6, 0.05 * size, w * 1.2, w * 0.2); g.fill();
  }

  /* Paper blowers sit around the letter like the petals of a flower. Toot, tooot! They unroll in all directions and roll back. */
  FX.add({
    name: 'party-blowers', sfx: 'horn', time: 2.3,
    make(c) {
      const s = c.s, n = 10, SECOND = 1.0; c.sound('horn', SECOND); c.sound('pops', SECOND + 0.32);
      const looks = K.shuffle([
        ['#ff4d6d', '#fff3d6'], ['#2fd3e8', '#ffffff'], ['#ffd23f', '#ff7ac6'], ['#5fd968', '#fff3d6'], ['#a974ff', '#ffd23f'],
        ['#4f9dff', '#ffffff'], ['#ff8c1a', '#fff3d6'], ['#ff7ac6', '#ffffff'],
      ]);
      const list = Array.from({ length: n }, (_, i) => ({
        a: UP + (i / n) * TAU, look: looks[i % 8], side: Math.cos(UP + (i / n) * TAU) >= -0.01 ? 1 : -1,
        max: rand(0.72, 0.9) * s * room(c, 1.2), ph: rand(0, TAU), late: (i * 3 % n) * 0.006,
      }));
      const bits = list.flatMap((o) => {
        const a = o.a + TAU / n / 2;
        return confetti(c, 7, c.x + Math.cos(a) * 1.25 * s, c.y + Math.sin(a) * 1.25 * s, spray(a, 0.6, 0.6 * s), { size: 3.2, wait: SECOND + 0.42 });
      });
      // how far they are unrolled: a short toot, then a long one
      const toot = (t) => 0.56 * ease.out(span(t, 0, 0.13)) - 0.42 * ease.inOut(span(t, 0.17, 0.28)) + 0.86 * ease.back(span(t, 0.28, 0.5))
        - ease.inOut(span(t, 0.7, 0.98));
      return (g, t) => {
        const round = t < SECOND ? t : t - SECOND, turn = ease.inOut(span(t, SECOND - 0.2, SECOND)) * TAU / n / 2;
        const long = t < SECOND + 0.99 ? toot(round) : 0, hum = long > 0.5 ? 1 : 0;
        const scale = ease.back(span(t, 0, 0.1)) * (1 - ease.in(span(t, 2.02, 2.26))) * (1 + 0.05 * Math.sin(Math.PI * span(round, 0.24, 0.4)));
        K.glow(g, c.x, c.y, s * (1.1 + long * 0.9), '#ffcf6a', 0.3 * scale * clamp(0.3 + long));
        if (scale <= 0) return drawConfetti(g, bits, t, 2.25);
        for (const o of list) {
          const l = clamp(toot(round - o.late), 0, 1.1) * (t < SECOND + 0.99 ? 1 : 0), a = o.a + turn, shake = hum * Math.sin(t * 60 + o.ph) * 0.02;
          g.save(); g.translate(c.x, c.y - 0.02 * s); g.rotate(a + shake); g.scale(scale, scale); g.translate(0.34 * s, 0);
          blower(g, s, l, o.max, (1 - l) * 0.25 * o.side + Math.sin(t * 22 + o.ph) * 0.035 * l, o.look, o.side);
          if (l > 0.8) {                                                              // the toot itself: little arcs in front of the tip
            const p = (t * 4 + o.ph) % 1; g.strokeStyle = `rgba(255,255,255,${(0.85 * (1 - p)).toFixed(2)})`; g.lineWidth = 0.02 * s;
            for (const q of [0, 0.09]) { g.beginPath(); g.arc(o.max + 0.12 * s, 0, (0.1 + q + p * 0.12) * s, -0.6, 0.6); g.stroke(); }
          }
          g.restore();
        }
        drawConfetti(g, bits, t, 2.25);
      };
    },
  });

  /** a paper kite made of four triangles */
  const kite = (a, b) => art('kite' + a + b, (q) => {
    const T = [0, -0.98], R = [0.74, -0.26], B = [0, 0.98], L = [-0.74, -0.26], M = [0, -0.26];
    for (const [p, r, color, k] of [[L, T, a, 0.12], [T, R, b, 0.22], [R, B, a, -0.06], [B, L, b, -0.2]]) {
      q.fillStyle = K.shade(color, k); q.beginPath(); q.moveTo(...M); q.lineTo(...p); q.lineTo(...r); q.closePath(); q.fill();
      q.strokeStyle = q.fillStyle; q.lineWidth = 0.02; q.stroke();
    }
    q.strokeStyle = 'rgba(255,255,255,.85)'; q.lineWidth = 0.05; q.beginPath(); q.moveTo(...T); q.lineTo(...B); q.moveTo(...L); q.lineTo(...R);
    q.stroke();
    q.strokeStyle = K.shade(a, -0.3); q.lineWidth = 0.045; q.beginPath();
    for (const p of [T, R, B, L]) q.lineTo(p[0] * 0.98, p[1] * 0.98);
    q.closePath(); q.stroke();
    q.fillStyle = '#ffffff'; K.star(q, 0, -0.26, 0.2); q.fill();
    overlay(q, 0.6, -0.9, -0.5, 0.7, [[0, 'rgba(255,255,255,.45)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(80,0,80,.25)']]);
  }, 360);

  /* Kites with long tails take off from the letter, dance on their strings in the wind, then the strings let go and off they fly. */
  FX.add({
    name: 'kites', sfx: 'wind', time: 2.6,
    make(c) {
      const s = c.s, high = Math.min(c.y * 0.62, 2.6 * s);
      const looks = K.shuffle([
        ['#ff4d6d', '#ffd23f'], ['#2fd3e8', '#ff7ac6'], ['#ff8c1a', '#4f9dff'], ['#5fd968', '#ffd23f'], ['#a974ff', '#2fd3e8'],
      ]);
      c.sound('whooshes', 0.05); c.sound('whoosh', 1.7);
      const spots = [[0.5, 1], [0.14, 0.7], [0.84, 0.74], [0.3, 1.02], [0.7, 0.98]];
      const list = spots.map(([x, y], i) => ({
        x: x * c.W, y: c.y - high * y - 0.1 * s, look: looks[i], wait: i * 0.05, ph: i * 1.7 + rand(0, 1), size: rand(0.6, 0.7) * s * room(c, 1.2),
        go: 1.62 + i * 0.06, ax: rand(0.13, 0.2) * s, ay: rand(0.07, 0.11) * s, sp: rand(3.4, 4.4),
      }));
      // the place of a kite at any time, so that its tail can follow the same way a little later
      const place = (o, t) => {
        const u = t - o.wait, e = ease.out(span(u, 0, 0.62)), f = Math.max(0, t - o.go), dance = span(u, 0.25, 0.8);
        return [
          lerp(c.x, o.x, e) + Math.sin(Math.PI * e) * 0.3 * s * Math.sign(o.x - c.x) + Math.sin(u * o.sp + o.ph) * o.ax * dance
            + f * f * 1.5 * Math.max(c.W, 2.6 * s) + f * 0.2 * s,
          lerp(c.y, o.y, e) - Math.sin(u * o.sp * 2 + o.ph * 2) * o.ay * dance - f * f * 0.9 * (c.y + s)
            + Math.sin(f * 9 + o.ph) * 0.05 * s * Math.min(1, f * 3),
        ];
      };
      const breeze = c.many(7, (i) => ({
        y: rand(0.12, 1) * c.floor, wait: rand(0, 1.5), long: rand(0.7, 1.3) * s, v: rand(1.5, 2.1) * Math.max(c.W, 2 * s), curl: K.chance(0.6),
      }));
      return (g, t) => {
        K.glow(g, c.x, c.y, s * 0.95, '#fff0b8', 0.8 * (1 - span(t, 0, 0.45))); pow(g, c.x, c.y, 0.75 * s, t * 3, '#fff3bd', 12);
        // the wind: white lines, some with a curl at the end
        g.lineWidth = 0.55 * c.u; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath();
        for (const o of breeze) {
          const x = -o.long + (t - o.wait) * o.v;
          if (t < o.wait || x > c.W + 2 * o.long) continue;
          g.moveTo(x - o.long, o.y); g.bezierCurveTo(x - o.long * 0.6, o.y - 0.1 * s, x - o.long * 0.3, o.y + 0.08 * s, x, o.y);
          if (o.curl) g.arc(x, o.y - 0.07 * s, 0.07 * s, Math.PI / 2, -2.6, true);
        }
        g.stroke();
        for (const o of list) {
          const u = t - o.wait;
          if (u <= 0) continue;
          const [x, y] = place(o, t), vx = (x - place(o, t - 0.05)[0]) / s, f = Math.max(0, t - o.go), k = ease.back(span(u, 0, 0.35));
          const rot = clamp(vx * 4.5, -0.7, 0.7) + Math.sin(u * 5 + o.ph) * 0.1, size = o.size * k;
          const cr = Math.cos(rot), sr = Math.sin(rot), bx = x - sr * size * 0.48, by = y + cr * size * 0.48;
          // the string: from the letter, later only its loose end
          g.strokeStyle = 'rgba(255,250,235,.9)'; g.lineWidth = Math.max(1.1, 0.28 * c.u); g.beginPath();
          g.moveTo(x + sr * size * 0.13, y - cr * size * 0.13);
          if (!f) g.quadraticCurveTo(lerp(x, c.x, 0.5) + 0.12 * s * Math.sin(u * 4), lerp(y, c.y, 0.5) + 0.16 * s, c.x, c.y - 0.1 * s);
          else {
            const e = Math.max(0, 1 - f * 1.2) * 0.8 + 0.2;
            g.quadraticCurveTo(x - 0.3 * s * e, y + 0.5 * s * e, x - 0.55 * s * e + Math.sin(t * 13) * 0.08 * s, y + 0.75 * s * e);
          }
          g.stroke();
          // the tail follows the way of the kite and waves
          const tail = [[bx, by]];
          for (let i = 1; i <= 12; i++) {
            const [qx, qy] = place(o, t - i * 0.032), q = i / 12, dx = (qx - x) * 0.9 - q * 0.34 * s * k, dy = (qy - y) * 0.5 + q * 0.68 * s * k;
            const short = Math.min(1, q * 0.95 * s * k / Math.hypot(dx, dy));                                  // it does not stretch
            tail.push([
              bx + dx * short + Math.sin(t * 11 - i * 0.75 + o.ph) * 0.055 * s * Math.sqrt(q) * k,
              by + dy * short + Math.cos(t * 9 - i * 0.6) * 0.02 * s,
            ]);
          }
          for (const [color, w] of [[K.shade(o.look[0], -0.25), 1.5], [K.shade(o.look[1], 0.3), 0.7]]) {
            g.strokeStyle = color; g.lineWidth = w * c.u; g.beginPath();
            for (const p of tail) g.lineTo(...p);
            g.stroke();
          }
          for (let i = 3; i <= 12; i += 3) {                                         // four bows, each made of two triangles
            const [qx, qy] = tail[i], [ax, ay] = tail[i - 1], a = Math.atan2(qy - ay, qx - ax) + Math.PI / 2, r = 0.1 * s * k * (1.15 - i * 0.03);
            const wing = (b) => {
              g.lineTo(qx + Math.cos(b - 0.45) * r, qy + Math.sin(b - 0.45) * r); g.lineTo(qx + Math.cos(b + 0.45) * r, qy + Math.sin(b + 0.45) * r);
              g.lineTo(qx, qy);
            };
            g.fillStyle = PARTY[(i + Math.round(o.ph)) % 8]; g.beginPath(); g.moveTo(qx, qy); wing(a); wing(a + Math.PI); g.fill();
          }
          K.pic(g, kite(...o.look), x, y, size, { rot, sx: 0.86 + 0.14 * Math.cos(u * 6 + o.ph), sy: 1 });
        }
      };
    },
  });

  /** a glossy tile with a white picture on it: 0 none, 1 star, 2 heart, 3 dot, 4 flower */
  const tile = (color, print) => art('tile' + color + print, (q) => {
    q.fillStyle = K.shade(color, -0.36); K.box(q, -0.97, -0.93, 1.94, 1.9, 0.26); q.fill();
    q.fillStyle = color; K.box(q, -0.95, -0.97, 1.92, 1.84, 0.26); q.fill();
    const d = q.createLinearGradient(0.8, -1, -0.7, 0.9);
    d.addColorStop(0, 'rgba(255,255,255,.6)'); d.addColorStop(0.45, 'rgba(255,255,255,.05)'); d.addColorStop(1, 'rgba(70,0,80,.25)');
    q.fillStyle = d; K.box(q, -0.95, -0.97, 1.92, 1.84, 0.26); q.fill();
    q.strokeStyle = 'rgba(255,255,255,.7)'; q.lineWidth = 0.07; q.beginPath(); q.moveTo(-0.5, -0.82); q.lineTo(0.58, -0.82);
    q.quadraticCurveTo(0.83, -0.82, 0.83, -0.5); q.stroke();
    q.fillStyle = 'rgba(255,255,255,.92)';
    if (print === 1) K.star(q, 0, 0, 0.56);
    else if (print === 2) K.heart(q, 0, 0.02, 0.46);
    else if (print === 3) K.circle(q, 0, -0.04, 0.36);
    else if (print === 4) K.flower(q, 0, -0.04, 0.56);
    if (print) q.fill();
    if (print === 4) { q.fillStyle = color; K.circle(q, 0, -0.04, 0.18); q.fill(); }
  }, 128);

  /* The whole stage turns over in a wave of glossy little tiles that starts at the letter and runs to the corners like a rainbow. */
  FX.add({
    name: 'flip-tiles', sfx: 'tiles', time: 1.75, big: true,
    make(c) {
      const cell = Math.sqrt(c.W * c.H / (FX.quality < 0.8 ? 110 : 176)), cols = Math.ceil(c.W / cell), rows = Math.ceil(c.H / cell);
      const ox = (c.W - (cols - 1) * cell) / 2, oy = (c.H - (rows - 1) * cell) / 2, FLIP = 0.46; c.sound('sparkle', 0.3);
      const rainbow = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#5fd968', '#2fd3e8', '#4f9dff', '#a974ff', '#ff7ac6'], start = K.int(0, 7);
      const far = Math.hypot(Math.max(c.x, c.W - c.x), Math.max(c.y, c.H - c.y)), list = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = ox + i * cell, y = oy + j * cell, dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy);
        list.push({
          x, y, a: Math.atan2(dy, dx), wait: (d / far) ** 0.9 * 1.3 - 0.2 + rand(0, 0.05),
          im: tile(rainbow[(start + Math.floor(d / cell / 1.25)) % 8], (i + j) % 2 ? 0 : (i + j * 3) % 4 + 1), dir: (i + j) % 2,
        });
      }
      const stars = c.many(26, () => {
        const o = pick(list); return { x: o.x, y: o.y, wait: o.wait + FLIP * 0.8, r: rand(1.2, 2.4), a: rand(0, 1) };
      });
      return (g, t) => {
        K.glow(g, c.x, c.y, c.s * 1.1, '#fff0b8', 0.8 * (1 - span(t, 0, 0.4)));
        for (const o of list) {
          const p = (t - o.wait) / FLIP; if (p <= 0 || p >= 1) continue;
          // it turns over around the line across the direction of the wave
          const turn = (ease.sine(p) - 0.5) * Math.PI, lift = Math.sin(Math.PI * p), size = cell * (0.86 + 0.16 * lift);
          g.save(); g.translate(o.x, o.y - lift * cell * 0.12); g.rotate(o.a); g.scale(Math.max(0.03, Math.cos(turn)), 1); g.rotate(-o.a);
          g.drawImage(o.im, -size / 2, -size / 2, size, size);
          const light = -Math.sin(turn) * Math.cos(o.a - 5.4);
          g.fillStyle = light > 0 ? `rgba(255,255,255,${(light * 0.55).toFixed(2)})` : `rgba(60,0,70,${(-light * 0.5).toFixed(2)})`;
          if (Math.abs(light) > 0.06) { K.box(g, -size / 2, -size / 2, size, size * 0.96, size * 0.14); g.fill(); }
          g.restore();
        }
        for (const o of stars) {
          const p = (t - o.wait) * 2.6;
          if (p <= 0 || p >= 1) continue;
          g.fillStyle = '#fffbe6'; K.star(g, o.x, o.y - p * cell * 0.4, o.r * c.u * Math.sin(Math.PI * p), 4, 0.3, p + o.a); g.fill();
        }
      };
    },
  });
})();

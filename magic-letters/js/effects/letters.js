/*
 * Effects: tricks with the typed letter itself.
 *
 * Most of them hide the real letter for a moment (`hide`) and draw it themselves with hero().
 * Distances are parts of S = c.s, the size of the letter.
 */
(function () {
  'use strict';

  const { TAU, clamp, span, lerp, rand, ease } = K;
  const RAINBOW = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#6be36b', '#2fd3e8', '#4f9dff', '#a97bff', '#ff7ac6'];

  /* ------------------------------------------------------------ small helpers */

  /** a darker (k < 0) or lighter (k > 0) colour as #rrggbb, which K.letter needs */
  const tone = (hex, k) =>
    '#' +
    K.shade(hex, k)
      .match(/\d+/g)
      .map((v) => (+v).toString(16).padStart(2, '0'))
      .join('');

  /**
   * The star of the show: draws the typed letter while the real one is hidden, until `end` seconds.
   * dx, up: moved by so many pixels | k: squash, + is flat and wide, - is tall and thin (the feet stay on the floor)
   * lean: tilted around its feet | rot: turned around its middle | wide: 1 = seen from the front, 0 = from its edge
   */
  function hero(c, end) {
    return (g, t, { dx = 0, up = 0, k = 0, lean = 0, rot = 0, wide = 1, size = 1, alpha = 1 } = {}) => {
      if (t >= end) return;
      if (!c.el) {
        size *= ease.back(span(t, 0, 0.2));
        alpha *= 1 - span(t, end - 0.25, end);
      } // at the picture party nobody is hidden: come and go softly
      const sx = (1 + k * 0.6) * size * wide,
        sy = (1 - k) * size,
        h = 0.35 * c.s * sy;
      K.letter(g, c.ch, c.x + dx + Math.sin(lean) * h, c.y + 0.35 * c.s - up - Math.cos(lean) * h, c.s, c.color, { rot: lean + rot, sx, sy, alpha });
    };
  }

  /** the shape of the typed letter in one flat colour, a picture of 1.2 x 1.2 letter sizes */
  const cutout = (c, col) =>
    paint(1.2 * c.s, 1.2 * c.s, (q) => {
      K.letter(q, c.ch, 0, 0, c.s, c.color);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = col;
      q.fillRect(-c.s, -c.s, 2 * c.s, 2 * c.s);
    });
  /** paints a picture once, w x h css pixels with (0, 0) in the middle; k = picture points per pixel */
  function paint(w, h, draw, k = Math.min(2, window.devicePixelRatio || 1)) {
    const im = document.createElement('canvas');
    im.width = Math.ceil(w * k);
    im.height = Math.ceil(h * k);
    const q = im.getContext('2d');
    q.scale(k, k);
    q.translate(w / 2, h / 2);
    q.lineCap = q.lineJoin = 'round';
    draw(q);
    return im;
  }
  const ART = {
    shadow(q) {
      const d = q.createRadialGradient(0, 0, 0, 0, 0, 64);
      d.addColorStop(0, 'rgba(50,14,6,.6)');
      d.addColorStop(0.5, 'rgba(50,14,6,.32)');
      d.addColorStop(1, 'rgba(50,14,6,0)');
      q.fillStyle = d;
      q.fillRect(-64, -64, 128, 128);
    },
    bubble(q) {
      // a soap bubble: clear in the middle, all colours at the rim, two window lights
      let d = q.createRadialGradient(0, 0, 20, 0, 0, 62);
      d.addColorStop(0, 'rgba(210,245,255,.1)');
      d.addColorStop(0.6, 'rgba(170,225,255,.16)');
      d.addColorStop(0.85, 'rgba(255,170,240,.34)');
      d.addColorStop(1, 'rgba(160,255,250,.75)');
      q.fillStyle = d;
      K.circle(q, 0, 0, 61);
      q.fill();
      d = q.createLinearGradient(-45, -45, 45, 45);
      ['#9ff6ff', '#ffffff', '#ffb3ec', '#ffe98a', '#8ff0ff'].forEach((col, i) => d.addColorStop(i / 4, col));
      q.strokeStyle = d;
      q.lineWidth = 3.2;
      K.circle(q, 0, 0, 60.5);
      q.stroke();
      q.strokeStyle = 'rgba(255,255,255,.95)';
      q.lineWidth = 7;
      q.beginPath();
      q.arc(0, 0, 46, -1.25, -0.5);
      q.stroke();
      q.beginPath();
      q.arc(0, 0, 46, -0.24, -0.16);
      q.stroke();
      q.strokeStyle = 'rgba(255,255,255,.55)';
      q.lineWidth = 4;
      q.beginPath();
      q.arc(0, 0, 49, 2, 2.7);
      q.stroke();
    },
  };
  const painted = {};
  function art(g, name, x, y, w, h = w, alpha = 1) {
    if (alpha <= 0 || w <= 0) return;
    const al = g.globalAlpha;
    g.globalAlpha = al * clamp(alpha);
    g.drawImage(painted[name] || (painted[name] = paint(128, 128, ART[name], 2)), x - w / 2, y - h / 2, w, h);
    g.globalAlpha = al;
  }
  /** a soft shadow on the floor; `up` = how high the thing is above it */
  const shadow = (g, c, x, w, up = 0) => {
    const k = clamp(1 - up / (2.2 * c.s));
    art(g, 'shadow', x, c.floor + 0.015 * c.s, w * (0.55 + 0.45 * k), w * 0.17 * (0.55 + 0.45 * k), k);
  };
  /** cartoon smoke: round puffs [x, y, r] that melt into one cloud, white with a lilac shade side */
  function smoke(g, puffs, light = '#fffaf3', dark = '#d3b9d6') {
    for (const [col, k, d] of [
      [dark, 1, 0],
      [light, 0.84, 0.16],
    ]) {
      g.fillStyle = col;
      g.beginPath();
      for (const [x, y, r] of puffs)
        if (r > 0) {
          g.moveTo(x + (d + k) * r, y - d * r);
          g.arc(x + d * r, y - d * r, k * r, 0, TAU);
        }
      g.fill();
    }
  }
  /** a star of light with four thin rays */
  function glint(g, x, y, r, alpha = 1, rot = 0) {
    if (alpha <= 0) return;
    K.glow(g, x, y, r * 0.8, '#fff6cf', alpha);
    g.globalAlpha = clamp(alpha);
    g.fillStyle = '#fff';
    K.star(g, x, y, r, 4, 0.13, rot);
    g.fill();
    g.globalAlpha = 1;
  }

  /** a road through many points: road.at(d) = [x, y, direction] after d pixels */
  function road(pts) {
    const far = [0],
      end = pts.length - 1;
    for (let i = 1; i <= end; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const spot = (d) => {
      let i = 1;
      while (i < end && far[i] < d) i++;
      const a = pts[i - 1],
        b = pts[i],
        q = (d - far[i - 1]) / (far[i] - far[i - 1]);
      return [lerp(a[0], b[0], q), lerp(a[1], b[1], q)];
    };
    const e = far[end] / 120;
    return {
      length: far[end],
      at(d) {
        const [x, y] = spot(d),
          a = spot(d - e),
          b = spot(d + e);
        return [x, y, Math.atan2(b[1] - a[1], b[0] - a[0])];
      },
    };
  }

  /** a smooth line through a few points, as input for road() */
  function smooth(pts, n = 14) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, d, e] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
      const at = (k, t) =>
        0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t);
      for (let j = 0; j < n; j++) out.push([at(0, j / n), at(1, j / n)]);
    }
    return [...out, pts[pts.length - 1]];
  }
  /** how much room there is above the letter: 1 on a laptop, up to 1.5 on a phone that is held upright */
  const roomy = (c) => clamp(0.8 + (0.25 * (c.y - 0.35 * c.s - 0.1 * c.H)) / c.s, 1, 1.5);
  /** n places far from each other and from the letter, always the best of many random ones; fit(x, y) = how good a place is, 0..1 */
  function spread(c, n, x0, x1, y0, y1, fit = () => 1) {
    const out = [[c.x, c.y]],
      free = (p) => Math.min(...out.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) * fit(p[0], p[1]);
    for (let i = 0; i < n; i++)
      out.push(
        Array.from({ length: 40 }, () => [rand(x0, x1), rand(y0, y1)])
          .map((p) => [free(p), p])
          .reduce((a, b) => (b[0] > a[0] ? b : a))[1]
      );
    return out.slice(1);
  }
  /** two friendly eyes; look = where they look, in radians */
  function eyes(g, x, y, r, look = 0, gap = 1.05, rot = 0) {
    for (const s of [-1, 1]) {
      const ex = x + Math.cos(rot) * s * r * gap,
        ey = y + Math.sin(rot) * s * r * gap;
      g.fillStyle = 'rgba(40,10,40,.35)';
      K.circle(g, ex - r * 0.06, ey + r * 0.1, r * 1.08);
      g.fill();
      g.fillStyle = '#fff';
      K.circle(g, ex, ey, r);
      g.fill();
      g.fillStyle = '#2a1838';
      K.circle(g, ex + Math.cos(look) * r * 0.36, ey + Math.sin(look) * r * 0.36, r * 0.58);
      g.fill();
      g.fillStyle = '#fff';
      K.circle(g, ex + Math.cos(look) * r * 0.36 + r * 0.2, ey + Math.sin(look) * r * 0.36 - r * 0.22, r * 0.2);
      g.fill();
    }
  }

  /*
   * The middle lines of the capital letters, as you would write them with a pen (SVG paths).
   * Unit: hundredths of the letter size, (0, 0) = middle of the letter. Every stroke of the font is PEN wide.
   */
  const PEN = 18.4,
    LINES = {
      A: 'M0 -25L-25.5 27M0 -25L25.5 27M-18 13.5H18',
      B: 'M-18.5 -25V26.5M-18.5 -25H5A12.6 12.6 0 0 1 5 .2H4M5 .2H6A13.1 13.1 0 0 1 6 26.5H-18.5',
      C: 'M20 -21.5A27 26.8 0 1 0 20 23.5',
      D: 'M-20.7 -25V26.5M-20.7 -25H-3A25.5 25.75 0 0 1 -3 26.5H-20.7',
      E: 'M-17 -25V26.5M-17 -25H19.5M-17 .8H10M-17 26.5H19.5',
      F: 'M-17.5 -25V26.5M-17.5 -25H19M-17.5 .8H10',
      G: 'M19 -21.5A27 26.8 0 1 0 5 27.5Q22 26.8 22 19V.8H7',
      H: 'M-20.5 -25V26.5M20.7 -25V26.5M-20.5 .8H20.7',
      I: 'M0 -25V26.5',
      J: 'M13.5 -25V10.5C13.5 21 6 27.5 -3 27.5Q-10 27.5 -15 22.5',
      K: 'M-16.5 -25V26.5M17 -25.5L-9 .8L17.5 27',
      L: 'M-14 -25V27H19',
      M: 'M-28.3 26.5V-25L0 9L28.5 -25V26.5',
      N: 'M-21.3 26.5V-25L21.5 26.5V-25',
      O: 'M0 -25.7A25.6 26.7 0 1 0 0 27.7A25.6 26.7 0 1 0 0 -25.7',
      P: 'M-17.3 -25V26.5M-17.3 -25H2.5A16.4 16.4 0 0 1 2.5 7.8H-17.3',
      Q: 'M-3 -25.7A25.5 26.7 0 1 0 -3 27.7A25.5 26.7 0 1 0 -3 -25.7M15 16L28 27',
      R: 'M-17.5 -25V26.5M-17.5 -25H2.5A16.4 16.4 0 0 1 2.5 7.8H-17.5M5 7.8L19 26.5',
      S: 'M12.5 -23Q7 -27 0 -27C-9 -27 -15 -21.5 -15 -14C-15 -6 -9 -2 0 0C10 2.2 16.5 6 16.5 13.5C16.5 22 9.5 28.2 0 28.2Q-9.5 28.2 -16 20.5',
      T: 'M-22 -26H22M0 -26V26.5',
      U: 'M-21.8 -25V5C-21.8 19 -13 27.7 0 27.7C13 27.7 21.8 19 21.8 5V-25',
      V: 'M-25 -25.5L0 27L25 -25.5',
      W: 'M-36.5 -25.5L-18.5 26.5L0 -25L18.5 26.5L36.5 -25.5',
      X: 'M-23.5 -25.5L23.5 26.5M23.5 -25.5L-23.5 26.5',
      Y: 'M-21.5 -25.5L0 6M21.5 -25.5L0 6V26.5',
      Z: 'M-19.5 -25.7H16L-17.5 26.8H20',
    };
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  /** points along these lines, one every `step` */
  function walk(ch, step) {
    const out = [];
    for (const d of (LINES[ch] || LINES.O).slice(1).split('M')) {
      line.setAttribute('d', 'M' + d);
      const len = line.getTotalLength(),
        n = Math.max(1, Math.round(len / step));
      for (let i = 0; i <= n; i++) {
        const p = line.getPointAtLength((len * i) / n);
        if (!out.some((o) => Math.hypot(o[0] - p.x, o[1] - p.y) < step * 0.6)) out.push([p.x, p.y]);
      }
    }
    return out;
  }
  /** half the width of a letter, as a part of its size */
  const half = (ch) => (Math.max(...walk(ch, 4).map((p) => Math.abs(p[0]))) + PEN / 2) / 100;
  /** fills the letter with about `count` round dots in a honeycomb: { dots: [[x, y] ...], r } */
  function honeycomb(ch, count) {
    const bones = walk(ch, 3),
      step = clamp(Math.sqrt((bones.length * 3 * PEN) / count / 0.87), 4.6, 6.8),
      r = step * 0.54,
      rows = Math.round((69 - 2 * r) / (step * 0.87)),
      dots = [];
    for (let i = 0; i <= rows; i++)
      for (let j = -11; j <= 11; j++) {
        const x = (j + (i % 2) / 2) * step,
          y = lerp(-34 + r, 35 - r, i / rows);
        if (bones.some(([a, b]) => Math.hypot(a - x, b - y) < PEN / 2 - r * 0.45)) dots.push([x, y]);
      }
    return { dots, r };
  }

  /* -------------------------------------------------------------- the effects */

  // The letter lights a rocket flame under its feet, flies a big loop through the theatre and lands again.
  FX.add({
    name: 'letter-rocket',
    sfx: 'rocket',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const S = c.s,
        dir = c.x < c.W * 0.45 ? 1 : c.x > c.W * 0.55 ? -1 : K.pick([1, -1]),
        GO = 0.26,
        TOP = 1.74,
        LAND = 2.12;
      const rx = ((dir > 0 ? c.W - c.x : c.x) - 0.32 * S) / 2,
        high = Math.max(c.H * 0.17, 0.3 * S),
        low = c.floor - 0.12 * S,
        ry = (low - high) / 2,
        cy = (low + high) / 2;
      const pts = [[c.x, c.y]];
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TAU;
        pts.push([c.x + dir * rx * (1 - Math.cos(a)), cy - ry * Math.sin(a)]);
      }
      pts.push([c.x, Math.min(cy, c.y) - 0.25 * S]);
      const way = road(pts),
        end = pts[pts.length - 1][1];
      /** where the letter is at any time: [x, y, turned by, size] */
      const at = (t) => {
        if (t >= TOP) return [c.x, lerp(end, c.y, ease.sine(span(t, TOP, LAND))), 0, 1];
        const q = ease.sine(span(t, GO, TOP)),
          [x, y, a] = way.at(q * way.length);
        return [x, y, a + Math.PI / 2, 1 - 0.3 * Math.sin(q * Math.PI)];
      };
      const below = ([x, y, r, z], d) => [x - Math.sin(r) * d * S * z, y + Math.cos(r) * d * S * z]; // d below its middle, seen from the letter
      const N = c.many(80, (i) => i).length;
      const trail = c.many(80, (i) => {
        const born = GO + ((TOP - GO) * Math.acos(1 - (2 * (i + 0.5)) / N)) / Math.PI,
          [x, y] = below(at(born), 0.54);
        return { born, x, y, r: rand(0.09, 0.17), dx: rand(-0.16, 0.16), dy: rand(-0.2, 0.08), life: rand(0.65, 0.95) };
      });
      const dust = c.many(30, (i) => ({
        born: i < 16 ? i * 0.018 : LAND - 0.12 + (i - 16) * 0.012,
        x: c.x,
        y: c.floor + rand(-0.09, 0) * S,
        r: rand(0.1, 0.17),
        dx: (i % 2 ? 1 : -1) * rand(0.35, 1.05),
        dy: rand(-0.2, 0),
        life: rand(0.4, 0.62),
      }));
      const sparks = c.many(34, (i) => {
        const born = 0.1 + i * 0.052,
          [x, y] = below(at(born), 0.55),
          r = at(born)[2];
        return {
          born,
          x,
          y,
          vx: -Math.sin(r) * 1.1 + rand(-0.8, 0.8),
          vy: Math.cos(r) * 1.1 + rand(-0.8, 0.3),
          r: rand(0.03, 0.06),
          col: K.pick(['#ffd23f', '#ff8c1a', '#fff3b0', '#ff7ac6']),
        };
      });
      const me = hero(c, 2.5);
      K.shake(3, 0.35);
      c.sound('pop', LAND);
      return (g, t) => {
        const now = at(t),
          [x, y, r, z] = now,
          burn = t < LAND ? ease.out(span(t, 0, 0.12)) * lerp(0.6, 1, span(t, GO, GO + 0.2)) * lerp(1, 0.55, span(t, TOP, LAND)) : 0;
        shadow(g, c, x, 0.8 * S, c.y - y);
        const puffs = (list) =>
          smoke(
            g,
            list.map((o) => {
              const a = (t - o.born) / o.life,
                e = ease.out(clamp(a));
              return [o.x + o.dx * S * e, o.y + o.dy * S * e, a < 0 || a > 1 ? 0 : o.r * S * Math.min(0.45 + a * 2.4, 1, (1 - a) * 2.6)];
            })
          );
        puffs(trail);
        puffs(dust);
        for (const o of sparks) {
          const a = t - o.born;
          if (a > 0 && a < 0.6) K.ball(g, o.x + o.vx * S * a, o.y + (o.vy + 1.6 * a) * S * a, o.r * S * (1 - a / 0.6), o.col);
        }
        if (burn > 0) {
          const f = burn * z * S,
            [hx, hy] = below(now, 0.45);
          K.glow(g, hx, hy, 0.95 * f, '#ff9a2e', 0.85);
          [
            ['#ff4a1c', 1],
            ['#ff9d12', 0.72],
            ['#fff3a8', 0.42],
          ].forEach(([col, w], i) => {
            // three tongues, one colour inside the other
            g.fillStyle = col;
            for (const side of [-1, 1, 0]) {
              const len = (side ? 0.1 : 0.155) * w * (1 + 0.22 * K.wave(t * 46 + side * 2 + i)),
                [a, b] = below(now, 0.3 + len * (side ? 0.9 : 1.1));
              K.drop(
                g,
                a + Math.cos(r) * side * 0.1 * w * S * z,
                b + Math.sin(r) * side * 0.1 * w * S * z,
                len * f * 1.15,
                r + Math.PI - side * 0.22
              );
              g.fill();
            }
          });
        }
        if (t < GO) me(g, t, { k: 0.18 * Math.sin(span(t, 0, GO) * Math.PI), dx: K.wave(t * 90) * 0.014 * S });
        else if (t < LAND) K.letter(g, c.ch, x, y, S * z, c.color, { rot: r, sx: 0.95, sy: 1.06 });
        else {
          const q = t - LAND;
          me(g, t, { k: 0.24 * Math.exp(-9 * q) * Math.cos(q * 20) * (1 - span(q, 0.2, 0.36)) });
        }
      };
    },
  });

  // Jack-in-the-box: a big golden coil spring shoots out of the floor under the letter, bounces it higher and higher and throws it into a somersault.
  FX.add({
    name: 'letter-spring',
    sfx: 'boing',
    time: 2.5,
    hide: 2.45,
    make(c) {
      const S = c.s,
        me = hero(c, 2.45),
        dir = K.pick([1, -1]),
        low = 0.17 * S,
        most = clamp(c.y - 0.46 * S, 0.6 * S, 1.7 * S * roomy(c));
      // three jumps on the spring; gravity G is chosen so that they always take the same time
      const tops = [0.52, 0.76, 1].map((k) => k * most - low),
        fly = tops.map((h, i) => Math.sqrt(2 * h) + Math.sqrt(2 * (h + (i === 2 ? low : 0))));
      const G = (fly.reduce((a, b) => a + b) / 1.62) ** 2,
        push = [0.07, 0.12, 0.14],
        start = [];
      let T = 0;
      push.forEach((d, i) => {
        fly[i] /= Math.sqrt(G);
        start.push(T);
        if (i) c.sound('boing', T);
        T += d + fly[i];
      });
      const LAND = T;
      c.sound('pop', LAND);
      const stars = c.many(27, (i) => ({
        n: i % 3,
        a: rand(-1.3, 1.3),
        v: rand(1.5, 2.8),
        r: rand(0.05, 0.085),
        col: K.pick(RAINBOW),
        q: rand(-6, 6),
      }));

      function spring(g, len) {
        const x = c.x,
          y = c.floor - 0.02 * S,
          n = 6,
          R = 0.2 * S,
          w = 0.052 * S,
          h = (len - 0.05 * S) / n,
          bow = 0.085 * S;
        const half = (front) => {
          g.beginPath();
          for (let i = 0; i < n; i++) {
            const a = y - (i + (front ? 0 : 0.5)) * h,
              b = a - h / 2,
              s = front ? 1 : -1;
            g.moveTo(x - s * R, a);
            g.bezierCurveTo(x - s * R, a + s * bow, x + s * R, b + s * bow, x + s * R, b);
          }
        };
        const ink = (col, lw, dy = 0) => {
          g.save();
          g.translate(0, dy);
          g.strokeStyle = col;
          g.lineWidth = lw;
          g.stroke();
          g.restore();
        };
        const plate = (py, wide) => {
          [
            ['#8f0f35', 0.03, 1],
            ['#ff4d6d', 0, 1],
            ['rgba(255,255,255,.6)', -0.012, 0.75],
          ].forEach(([col, dy, k], i) => {
            g.fillStyle = col;
            K.box(g, x - wide * k, py + dy * S - 0.03 * S, wide * 2 * k, (i === 2 ? 0.014 : 0.055) * S, 0.03 * S);
            g.fill();
          });
        };
        half(false);
        ink('#7a3f04', w * 1.1);
        ink('#c07a10', w * 0.7);
        plate(y, R * 1.35);
        half(true);
        ink('#7a3f04', w * 1.35);
        ink('#ffbf26', w);
        ink('#fff4b8', w * 0.3, -w * 0.17);
        plate(y - len, R * 1.25);
      }
      return (g, t) => {
        let up = 0,
          len = 0,
          k = 0,
          rot = 0,
          lean = 0;
        if (t >= LAND) {
          const q = t - LAND;
          k = 0.36 * Math.exp(-8 * q) * Math.cos(q * 25);
          lean = 0.16 * Math.exp(-6 * q) * Math.sin(q * 21) * dir;
        } else {
          const i = t >= start[2] ? 2 : t >= start[1] ? 1 : 0,
            a = t - start[i],
            b = a - push[i],
            fast = Math.sqrt(2 * G * tops[i]);
          if (b < 0) {
            const q = a / push[i];
            up = len = i ? low * (1 - 0.45 * Math.sin(q * Math.PI)) : low * q;
            k = i ? 0.34 * Math.sin(q * Math.PI) : 0.2 * (1 - q);
          } else {
            const v = fast - G * b,
              q = b / fly[i];
            up = len = low + (fast - (G * b) / 2) * b;
            k = -0.24 * Math.min(1, Math.abs(v) / Math.sqrt(2 * G * tops[2]));
            rot = i === 2 ? dir * TAU * ease.sine(span(q, 0.2, 0.92)) : dir * (i ? -0.2 : 0.14) * Math.sin(q * Math.PI);
            if (i === 2 && q > 0.24) {
              const p = b - fly[2] * 0.24,
                reach = low + (fast - G * fly[2] * 0.12) * fly[2] * 0.24;
              len = reach * (1 - ease.in(span(p, 0.1, 0.42))) * (1 + 0.3 * Math.exp(-6 * p) * Math.sin(p * 30));
            } // lets go of the letter
          }
        }
        shadow(g, c, c.x, 0.9 * S, up);
        for (const o of stars) {
          const a = t - start[o.n] - push[o.n] * 0.5,
            q = a / 0.72;
          if (q < 0 || q > 1) continue;
          g.fillStyle = o.col;
          g.globalAlpha = clamp((1 - q) * 3);
          K.star(
            g,
            c.x + Math.sin(o.a) * (0.2 + o.v * a * (1 - q * 0.35)) * S,
            c.floor - 0.12 * S - Math.cos(o.a) * o.v * S * a + 2.4 * S * a * a,
            o.r * S * ease.out(clamp(q * 5)),
            5,
            0.5,
            o.q * a
          );
          g.fill();
        }
        g.globalAlpha = 1;
        if (len > 0.03 * S) spring(g, len);
        me(g, t, { up, k, rot, lean });
      };
    },
  });

  // The letter comes apart into round sweets. They stream out in a rainbow swirl, once around, and build the letter again from the feet up.
  FX.add({
    name: 'letter-dots',
    sfx: 'magic',
    time: 2.4,
    hide: 2.3,
    make(c) {
      const S = c.s,
        me = hero(c, 2.3),
        { dots, r } = honeycomb(c.ch, 120),
        n = dots.length,
        dir = K.pick([1, -1]),
        a0 = dir > 0 ? -1.2 : -1.9;
      const R0 = Math.min(1.02 * S, 0.36 * c.W),
        side = R0 * 1.3,
        mx = side * 2 > c.W ? c.W / 2 : clamp(c.x, side, c.W - side); // the middle and size of the swirl
      const tall = clamp((c.floor - 0.1 * c.H) / (2.2 * S), 0.6, 1) * R0,
        my = Math.min(c.y - 0.1 * S, c.floor + 0.25 * S - tall);
      const by = (f) =>
        dots
          .map((d) => [f(d), d])
          .sort((a, b) => a[0] - b[0])
          .map((d) => d[1]);
      const from = by(([x, y]) => y - dir * x * 0.8 + rand(0, 8)),
        to = by(([, y]) => -y + rand(0, 5)); // who leaves first, who comes back first
      const all = from.map((h, i) => ({
        h,
        to: to[i],
        go: 0.04 + (0.72 * i) / n,
        lane: rand(0.82, 1.12),
        high: rand(-0.05, 0.05),
        col: RAINBOW[Math.floor((i / n) * 7.99)],
      }));
      c.sound('tiles', 1.25);
      return (g, t) => {
        const list = all
          .map((o) => {
            const q = span(t, o.go, o.go + 1.16),
              m = ease.sine(span(q, 0, 0.3)) * (1 - ease.sine(span(q, 0.66, 1))),
              A = a0 + dir * TAU * 1.12 * q,
              z = Math.sin(A);
            const home = q < 0.5 ? o.h : o.to,
              x = (home[0] * S) / 100,
              y = (home[1] * S) / 100;
            return {
              o,
              q,
              z: z * m,
              x: lerp(c.x + x, mx + Math.cos(A) * R0 * 1.12 * o.lane, m),
              y: lerp(c.y + y, my + z * tall * o.lane + o.high * S, m),
              k: 1 + m * (1.7 + 0.8 * z), // large when they fly past in front
            };
          })
          .sort((a, b) => a.z - b.z);
        const melt = span(t, 0, 0.1),
          done = span(t, 2.02, 2.18);
        if (melt < 1) me(g, t, { alpha: 1 - melt * melt, k: -0.06 * melt });
        for (const e of list) K.ball(g, e.x, e.y, ((r * S) / 100) * e.k * (1 - done * 0.5), e.o.col, 1 - done * done);
        if (done > 0) me(g, t, { alpha: done, k: -0.12 * Math.sin(span(t, 2.02, 2.3) * Math.PI) });
      };
    },
  });

  // The letter breaks into shiny pieces of coloured glass. They hang in the air, sway and glitter, and fly back together.
  FX.add({
    name: 'letter-shatter',
    sfx: 'crunch',
    time: 2.3,
    hide: 2.25,
    make(c) {
      const S = c.s,
        me = hero(c, 2.25),
        all = honeycomb(c.ch, 120).dots.map(([x, y]) => [(x * S) / 100, (y * S) / 100]),
        BREAK = 0.13,
        JOIN = 1.72,
        Z = roomy(c),
        side = 0.95 * S * Z,
        mx = clamp(c.x, side, c.W - side) - c.x;
      const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
        mids = [K.pick(all)],
        many = clamp(Math.round(all.length / 7), 9, 17);
      while (mids.length < many) {
        const free = (p) => Math.min(...mids.map((m) => gap(m, p))) * rand(0.8, 1);
        mids.push(all.map((p) => [free(p), p]).reduce((a, b) => (b[0] > a[0] ? b : a))[1]);
      }
      /** keeps the part of a polygon that is nearer to p than to q */
      const cut = (poly, p, q) => {
        const side = ([x, y]) => (x - (p[0] + q[0]) / 2) * (q[0] - p[0]) + (y - (p[1] + q[1]) / 2) * (q[1] - p[1]),
          out = [];
        poly.forEach((a, i) => {
          const b = poly[(i + 1) % poly.length],
            A = side(a),
            B = side(b),
            k = A / (A - B);
          if (A <= 0) out.push(a);
          if (A * B < 0) out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]);
        });
        return out;
      };
      const B = 0.62 * S,
        square = [
          [-B, -B],
          [B, -B],
          [B, B],
          [-B, B],
        ],
        first = K.int(0, 7);
      const pieces = mids
        .map((p, i) => {
          const poly = mids.reduce((shape, q) => (q === p ? shape : cut(shape, p, q)), square),
            size = 2.4 * Math.max(...all.filter((d) => mids.every((m) => gap(d, p) <= gap(d, m))).map((d) => gap(d, p))) + 0.22 * S;
          const path = (q) => {
              q.beginPath();
              poly.forEach(([x, y]) => q.lineTo(x - p[0], y - p[1]));
              q.closePath();
            },
            tilt = rand(-0.9, 0.3),
            lx = Math.sin(tilt) * 0.13 * S,
            ly = -Math.cos(tilt) * 0.13 * S;
          const glass = (col) =>
            paint(size, size, (q) => {
              // this piece of the letter with its own light and bright cut edges
              q.save();
              path(q);
              q.clip();
              K.letter(q, c.ch, -p[0], -p[1], S, c.color);
              q.restore();
              q.globalCompositeOperation = 'source-atop';
              if (col) {
                q.fillStyle = col;
                q.globalAlpha = 0.86;
                q.fillRect(-size, -size, size * 2, size * 2);
                q.globalAlpha = 1;
              }
              const d = q.createLinearGradient(-lx, -ly, lx, ly);
              d.addColorStop(0, 'rgba(70,0,70,.25)');
              d.addColorStop(0.5, 'rgba(255,255,255,0)');
              d.addColorStop(1, 'rgba(255,255,255,.65)');
              q.fillStyle = d;
              q.fillRect(-size, -size, size * 2, size * 2);
              path(q);
              q.strokeStyle = 'rgba(255,255,255,.9)';
              q.lineWidth = 0.022 * S;
              q.stroke();
            });
          const col = RAINBOW[(first + i * 3) % 8],
            face = glass(),
            gem = glass(col);
          const side = paint(size, size, (q) => {
            q.drawImage(face, -size / 2, -size / 2, size, size);
            q.globalCompositeOperation = 'source-in';
            q.fillStyle = K.shade(col, -0.45);
            q.fillRect(-size, -size, size * 2, size * 2);
          });
          return {
            x: p[0],
            y: p[1],
            size,
            face,
            gem,
            side,
            dx: p[0] * 0.95 + rand(-0.06, 0.06) * S,
            dy: p[1] * 0.8 + rand(-0.3, -0.16) * S,
            big: rand(1.15, 1.6),
            rot: rand(-0.6, 0.6),
            late: rand(0, 0.1),
            at: rand(0, TAU),
          };
        })
        .sort((a, b) => a.big - b.big);
      const glitter = c.many(50, () => ({
        a: rand(0, TAU),
        far: rand(0.35, 1.25),
        r: rand(0.02, 0.05),
        q: rand(-5, 5),
        col: K.pick([...RAINBOW, '#ffffff', '#ffffff', '#ffffff']),
      }));
      c.sound('sparkle', 0.35);
      c.sound('whoosh', 1.2);
      c.sound('bell', JOIN);
      return (g, t) => {
        const open = (late) => ease.out(ease.out(span(t, BREAK, 0.7))) * (1 - ease.in(span(t, 1.22 + late, JOIN))) * (1 + 0.16 * span(t, 0.4, 1.3)),
          crack = 1 + 0.06 * span(t, 0, BREAK);
        const spark = (o, far, k) => {
          g.fillStyle = o.col;
          K.star(g, X + Math.cos(o.a) * far * S * Z, Y + (Math.sin(o.a) * far * 0.85 - 0.12) * S * Z, o.r * S * k, 4, 0.36, o.q * t);
          g.fill();
        };
        const e = open(0),
          X = c.x + mx * e,
          Y = c.y - 1.1 * (Z - 1) * S * e; // the middle of the cloud of pieces
        if (t >= JOIN) {
          const q = t - JOIN,
            far = ease.out(clamp(q / 0.6));
          K.glow(g, c.x, c.y, S * (0.7 + q * 1.4), '#fff4cf', 0.9 * (1 - q / 0.4));
          me(g, t, { k: -0.24 * Math.exp(-7 * q) * Math.cos(q * 24) * (1 - span(q, 0.4, 0.6)) });
          for (const o of glitter) spark(o, 0.35 + o.far * 0.7 * far, 1.3 * (1 - far));
          return;
        }
        K.glow(g, X, Y - 0.15 * S, 1.5 * S * Z * e, '#fff0c0', 0.55);
        for (const o of pieces) {
          const q = open(o.late);
          shadow(g, c, X + o.x + o.dx * q, o.size * 0.8, c.floor - Y - o.y - o.dy * q);
        }
        for (const o of glitter) spark(o, e * o.far, clamp(e * 3) * (0.75 + 0.25 * Math.sin(t * 9 + o.a * 5)));
        for (const o of pieces) {
          const q = open(o.late),
            w = o.size,
            k = 1 + (o.big * Z - 1) * q,
            grow = crack + (Z - 1) * q,
            jolt = t < BREAK ? 0.008 * S * K.wave(t * 160 + o.at) : 0,
            turn = 0.85 * Math.sin(t * 3.1 + o.at) * q,
            flash = Math.max(0, Math.sin(t * 5 + o.at)) ** 5 * q;
          g.save();
          g.translate(X + o.x * grow + o.dx * Z * q + jolt, Y + o.y * grow + (o.dy + 0.03 * S * Math.sin(t * 3 + o.at)) * Z * q);
          g.rotate(o.rot * q);
          g.scale(k * Math.cos(turn), k);
          for (let i = 3; i > 0; i--) g.drawImage(o.side, -w / 2 - i * 0.01 * S * q, -w / 2 + i * 0.014 * S, w, w);
          if (q < 0.63) g.drawImage(o.face, -w / 2, -w / 2, w, w);
          if (q > 0.02) {
            g.globalAlpha = clamp(q * 1.6);
            g.drawImage(o.gem, -w / 2, -w / 2, w, w);
          }
          if (flash > 0.03) {
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = 0.7 * flash;
            g.drawImage(o.gem, -w / 2, -w / 2, w, w);
          }
          g.restore();
        }
      };
    },
  });

  // A ring of small copies circles the letter like the ring of a planet: they pass in front of it and disappear behind it.
  FX.add({
    name: 'letter-orbit',
    sfx: 'twirl',
    time: 2.4,
    hide: 2.35,
    make(c) {
      const S = c.s,
        me = hero(c, 2.35),
        n = 12,
        R = clamp(1.15 * Math.min(c.x, c.W - c.x), 0.85 * S, 1.12 * S),
        lean = K.pick([-1, 1]),
        moons = Array.from({ length: n }, (_, i) => ({ i, a: (i / n) * TAU, col: RAINBOW[i % 8] }));
      c.sound('magic', 0.1);
      c.sound('pop', 1.92);
      return (g, t) => {
        const spin = 3.9 * t + 4.5 * ease.in(span(t, 1.4, 2.05)),
          roll = lean * (0.2 + 0.2 * Math.sin(t * 2.6)),
          tip = 0.26 + 0.1 * Math.sin(t * 1.9),
          sr = Math.sin(roll),
          cr = Math.cos(roll);
        const place = (a, r) => {
          const x = Math.cos(a) * r,
            z = Math.sin(a) * r,
            h = z * Math.sin(tip),
            [px, py, k] = K.p3(x * cr - h * sr, x * sr + h * cr, z * Math.cos(tip), 3.6 * S);
          return { x: c.x + px, y: c.y - 0.06 * S + py, z, k };
        };
        const list = moons
          .map((m) => {
            const r = R * ease.back(span(t, 0.02 + m.i * 0.02, 0.45 + m.i * 0.02)) * (1 - ease.in(span(t, 1.5 + m.i * 0.025, 1.85 + m.i * 0.025))),
              a = m.a + spin;
            return { m, a, r, ...place(a, r) };
          })
          .sort((a, b) => a.z - b.z);
        const band = ease.out(span(t, 0.1, 0.5)) * (1 - ease.in(span(t, 1.5, 1.9)));
        /** half of the shining ring: the part behind the letter (from = PI) or in front of it (from = 0) */
        const ring = (from) =>
          [
            ['#ffd23f', 0.3, 0.07],
            ['#ff7ac6', 0.32, 0.035],
            ['#ffffff', 0.75, 0.012],
          ].forEach(([col, alpha, w], j) => {
            g.beginPath();
            for (let i = 0; i <= 24; i++) {
              const q = place(from + (i / 24) * Math.PI, R * band * (1 + 0.05 * (1 - j)));
              g.lineTo(q.x, q.y);
            }
            g.globalAlpha = alpha * band;
            g.strokeStyle = col;
            g.lineWidth = w * S;
            g.stroke();
            g.globalAlpha = 1;
          });
        const draw = (o) => {
          for (let j = 5; j > 0; j--) {
            const q = place(o.a - j * 0.075, o.r);
            g.globalAlpha = 0.16 * (6 - j) * band;
            g.fillStyle = o.m.col;
            K.circle(g, q.x, q.y, 0.1 * S * q.k * (1 - j / 6.5));
            g.fill();
          }
          g.globalAlpha = 1;
          K.letter(g, c.ch, o.x, o.y - 0.02 * S, 0.44 * S * o.k * clamp(o.r / (0.35 * S)), o.m.col, { rot: roll + 0.16 * Math.sin(o.a * 2) });
        };
        const out = span(t, 0, 0.4),
          back = span(t, 1.7, 2.3);
        for (const o of list) shadow(g, c, o.x, 0.34 * S * o.k, 0.38 * S - (o.y - c.y) + 0.2 * S);
        K.glow(g, c.x, c.y, 1.3 * S, '#ffe9a0', 0.5 * band);
        ring(Math.PI);
        for (const o of list) if (o.z < 0 && o.r > 0) draw(o);
        me(g, t, {
          k: 0.2 * Math.sin(out * TAU) * (1 - out) - 0.2 * Math.sin(back * TAU * 1.5) * (1 - back),
          up: 0.06 * S * Math.sin(span(t, 0.3, 1.65) * Math.PI),
          lean: roll * 0.12 * band,
        });
        ring(0);
        for (const o of list) if (o.z >= 0 && o.r > 0) draw(o);
      };
    },
  });

  // Glass outlines of the letter fly out of it towards you, one for every note, in all colours of the rainbow.
  FX.add({
    name: 'letter-echo',
    sfx: 'musicbox',
    time: 2.1,
    hide: 1.4,
    big: true,
    make(c) {
      const S = c.s,
        me = hero(c, 1.4),
        n = 8,
        beat = 0.13;
      return (g, t) => {
        const note = (t % (beat * 2)) / (beat * 2),
          on = 1 - span(t, n * beat, n * beat + 0.2);
        me(g, t, { k: -0.13 * Math.sin(note * Math.PI) * on });
        g.textAlign = 'center';
        for (let i = n - 1; i >= 0; i--) {
          const q = (t - i * beat) / 1.05;
          if (q < 0 || q > 1) continue;
          const z = 1 + 6.5 * q ** 2.3,
            far = q * q * 0.55,
            a = Math.min(1, q * 12) * (1 - span(q, 0.62, 1)),
            col = RAINBOW[i];
          g.save();
          g.translate(lerp(c.x, c.W / 2, far), lerp(c.y, c.H * 0.42, far));
          g.font = K.font(S * z);
          g.globalAlpha = a * 0.13;
          g.fillStyle = col;
          g.fillText(c.ch, 0, 0.35 * S * z);
          g.globalAlpha = a;
          g.lineWidth = 0.05 * S * z ** 0.75;
          g.strokeStyle = col;
          g.strokeText(c.ch, 0, 0.35 * S * z);
          g.globalAlpha = a * 0.75;
          g.lineWidth = 0.014 * S * z ** 0.75;
          g.strokeStyle = '#fff';
          g.strokeText(c.ch, 0, 0.35 * S * z);
          g.restore();
        }
      };
    },
  });

  // Pop! Hundreds of tiny coloured copies burst out of the letter, tumble through the air and flutter down to the floor.
  FX.add({
    name: 'letter-confetti',
    sfx: 'pop',
    time: 2.5,
    hide: 0.6,
    make(c) {
      const S = c.s,
        u = c.u,
        me = hero(c, 0.6),
        px = 9 * u;
      const cards = RAINBOW.map((col) =>
        [
          [col, -0.35],
          [tone(col, -0.16), -0.25],
        ].map(([paper, edge]) =>
          paint(px * 0.8, px * 0.8, (q) => {
            // cut out of paper: a bright front and a darker back
            q.font = K.font(px);
            q.textAlign = 'center';
            q.fillStyle = K.shade(paper, edge);
            q.fillText(c.ch, -0.02 * px, 0.37 * px);
            q.fillStyle = K.shade(paper, 0.55);
            q.fillText(c.ch, 0.012 * px, 0.338 * px);
            q.fillStyle = paper;
            q.fillText(c.ch, 0, 0.35 * px);
          })
        )
      );
      const bits = c
        .many(170, (i) => {
          const a = rand(-2.1, 2.1),
            v = rand(90, 310) * (1 - Math.abs(a) * 0.13) * roomy(c) ** 1.4,
            near = i > 155;
          return {
            vx: Math.sin(a) * v,
            vy: -Math.cos(a) * v,
            born: 0.03 + (i % 3) * 0.05,
            size: near ? rand(11, 15) : rand(4.4, 9),
            fall: rand(17, 34),
            sway: rand(1.5, 5),
            w: rand(3, 6),
            at: rand(0, TAU),
            flip: rand(5, 12),
            rot: rand(0, TAU),
            spin: rand(-3, 3),
            card: K.pick(cards),
            floor: c.floor + rand(-0.12, 0.13) * S,
          };
        })
        .sort((a, b) => a.size - b.size);
      c.sound('pops', 0.1);
      c.sound('magic', 0.05);
      return (g, t, p) => {
        const e = span(t, 0, 0.6);
        K.glow(g, c.x, c.y, S * (0.5 + 1.6 * ease.out(e)), '#fff2b8', 1 - e);
        me(g, t, { k: t < 0.07 ? 0.3 * span(t, 0, 0.07) : -0.34 * Math.exp(-8 * (t - 0.07)) * Math.cos((t - 0.07) * 22) * (1 - span(t, 0.4, 0.6)) });
        for (const o of bits) {
          const a = t - o.born;
          if (a < 0) continue;
          const drag = (1 - Math.exp(-4.2 * a)) / 4.2,
            x = c.x + (o.vx * drag + Math.sin(a * o.w + o.at) * o.sway * (1 - Math.exp(-3 * a))) * u;
          let y = c.y - 0.05 * S + (o.vy * drag + o.fall * (a - drag)) * u,
            lie = false;
          if (y > o.floor) {
            y = o.floor;
            lie = true;
          }
          const c1 = Math.cos(a * o.flip + o.at),
            s = o.size * u * Math.min(1, 0.4 + a * 6) * (1 - ease.in(span(p, 0.8, 0.98))),
            im = o.card[c1 > 0 || lie ? 0 : 1],
            w = px * 0.8;
          g.save();
          g.translate(x, y);
          if (lie) g.scale(1, 0.45);
          g.rotate(o.rot + (lie ? 0 : o.spin * a));
          g.scale(s / px, (s / px) * (lie ? 1 : Math.max(0.18, Math.abs(c1))));
          g.drawImage(im, -w / 2, -w / 2, w, w);
          g.restore();
        }
      };
    },
  });

  // Copies of the letter rain from above, bounce on the stage (three of them on the letter's head first) and tip over.
  FX.add({
    name: 'letter-rain',
    sfx: 'tiles',
    time: 2.5,
    hide: 1.75,
    make(c) {
      const S = c.s,
        me = hero(c, 1.75),
        h = half(c.ch),
        fit = clamp(0.62 / (h + 0.3), 0.8, 1.1),
        G = 8 * (c.floor + 0.2 * S),
        head = c.y - 0.35 * S,
        bumps = [];
      const drops = c
        .many(30, (i) => {
          const size = rand(0.28, 0.46) * S * fit,
            onHead = i < 3,
            floor = c.floor + (onHead ? rand(0.02, 0.1) : rand(-0.14, 0.14)) * S,
            out = i % 2 ? 1 : -1,
            parts = [];
          let t = onHead ? -0.1 + i * 0.3 : rand(-0.22, 0.85),
            x = onHead ? c.x + rand(-0.1, 0.1) * S : c.W * (0.08 + 0.84 * ((i * 0.618) % 1)),
            y = Math.min(-0.3 * S, head - 0.5 * S),
            vx = 0,
            vy = 0;
          for (const ground of onHead ? [head, floor, floor] : [floor, floor]) {
            const T = (-vy + Math.sqrt(vy * vy + 2 * G * (ground - y))) / G;
            parts.push({ t, T, x, y, vx, vy });
            t += T;
            x += vx * T;
            y = ground;
            vy = -(vy + G * T) * (parts.length > 1 ? 0.3 : 0.4);
            vx = ground === head ? out * rand(1.1, 1.7) * S : out * rand(0.05, 0.25) * S;
            if (ground === head) bumps.push(t);
          }
          return {
            size,
            floor,
            parts,
            x,
            lands: t,
            out,
            col: RAINBOW[(i + 3 * Math.floor(i / 8)) % 8],
            rot: rand(-1.2, 1.2),
            gone: rand(1.85, 2.15) + (Math.abs(x - c.x) / c.W) * 0.25,
          };
        })
        .sort((a, b) => a.floor - b.floor);
      c.sound('pops', 0.45);
      return (g, t) => {
        const last = bumps.filter((b) => b <= t).pop(),
          q = last === undefined ? 9 : t - last;
        const puffs = [],
          jump = t < 0.32 ? 0.12 * S * Math.sin((t / 0.32) * Math.PI) : 0;
        for (const o of drops) {
          if (t > o.parts[0].t) shadow(g, c, o.x, o.size * 0.9, t < o.lands ? 0.5 * S : 0);
          const d = (t - o.parts[1].t) / 0.35;
          if (d < 0 || d > 1 || o.parts.length > 2) continue; // dust at the first bounce
          for (const s of [-1, 1])
            for (const k of [1, 1.5])
              puffs.push([
                o.x + s * o.size * (0.26 + 0.34 * ease.out(d)) * k,
                o.floor - o.size * (0.12 - 0.05 * k),
                ((o.size * 0.19) / k) * Math.sin(Math.sqrt(d) * Math.PI),
              ]);
        }
        smoke(g, puffs);
        me(g, t, { up: jump, k: 0.26 * Math.exp(-9 * q) * Math.cos(q * 26) * (1 - span(t, 1.55, 1.75)) });
        for (const o of drops) {
          const part = o.parts.filter((b) => b.t <= t).pop(),
            n = o.parts.indexOf(part),
            away = 1 - ease.in(span(t, o.gone, o.gone + 0.2));
          if (!part || away <= 0) continue;
          let x,
            y,
            rot = 0,
            sy = 1;
          const a = t - part.t,
            z = o.size;
          if (a < part.T) {
            // in the air
            const e = a / part.T;
            x = part.x + part.vx * a;
            y = part.y + part.vy * a + (G * a * a) / 2 - 0.35 * z;
            rot = n ? o.out * 0.3 * Math.sin(e * Math.PI) : o.rot * (1 - e);
            sy = n ? 1 - 0.3 * Math.exp(-a * 16) : 1.08;
          } else {
            // tips over its lower corner and lies down
            const e = ease.bounce(span(a - part.T, 0, 0.42)),
              w = h * z * 0.9;
            rot = (o.out * e * Math.PI) / 2;
            const px = o.x + o.out * w,
              dx = -o.out * w,
              dy = -0.35 * z;
            x = px + dx * Math.cos(rot) - dy * Math.sin(rot);
            y = o.floor + dx * Math.sin(rot) + dy * Math.cos(rot);
          }
          K.letter(g, c.ch, x, y, z * away, o.col, { rot, sx: 2 - sy, sy });
        }
      };
    },
  });

  // A snake made of letters creeps out from behind the letter, winds around its feet and slithers away across the stage.
  FX.add({
    name: 'letter-snake',
    sfx: 'slideup',
    time: 2.6,
    hide: 1.9,
    make(c) {
      const S = c.s,
        me = hero(c, 1.9),
        dir = c.x < c.W * 0.45 ? 1 : c.x > c.W * 0.55 ? -1 : K.pick([1, -1]),
        X = (k) => c.x + dir * k * S;
      const pts = [
        [X(0.1), c.y],
        [X(-0.42), c.y - 0.2 * S],
        [X(-0.66), c.y + 0.1 * S],
        [X(-0.3), c.y + 0.4 * S],
      ];
      for (let k = 0.18, i = 0; (k - 1.2) * S < c.W; k += 0.46, i++) pts.push([X(k), c.y + (i % 2 ? 0.44 : 0.06) * S]);
      const way = road(smooth(pts)),
        long = 3.1 * S,
        inside = 0.62 * S; // the first bit of the way is behind the letter
      const edge = dir > 0 ? c.W - c.x : c.x,
        speed = (edge + long + 1.9 * S) / 2.45,
        body = tone(c.color, -0.12),
        dark = tone(c.color, -0.5),
        light = tone(c.color, 0.45),
        n = 11,
        big = Math.min(0.46, 0.15 / half(c.ch)) * S; // wide letters are smaller
      c.sound('squeaks', 0.5);
      return (g, t) => {
        const head = 0.32 * S + speed * (t + 0.12 * Math.sin(t * 7) * 0.4),
          wide = (u) => 0.1 * S * Math.min(1, 0.72 + u * 3) * (1 - Math.max(0, u) ** 2.6);
        /** the part of the body between two places of the way */
        const part = (from, to) => {
          const a = Math.max(from, head - long),
            b = Math.min(to, head);
          if (b <= a) return;
          const m = 34,
            line = Array.from({ length: m + 1 }, (_, i) => {
              const d = lerp(a, b, i / m),
                [x, y, r] = way.at(d);
              return [x, y, r, wide((head - d) / long)];
            });
          const tube = (col, k, off) => {
            g.beginPath();
            line.forEach(([x, y, r, w]) => g.lineTo(x + Math.sin(r) * w * k, y - Math.cos(r) * w * k - off * w));
            line
              .slice()
              .reverse()
              .forEach(([x, y, r, w]) => g.lineTo(x - Math.sin(r) * w * k, y + Math.cos(r) * w * k - off * w));
            g.closePath();
            g.fillStyle = col;
            g.fill();
          };
          tube(dark, 1.16, -0.16);
          tube(body, 1, 0);
          tube(light, 0.28, 0.42);
          for (let i = n - 1; i >= 0; i--) {
            const d = head - ((i + 1.05) * long) / (n + 1.6);
            if (d < a || d > b) continue;
            const [x, y, r] = way.at(d),
              z = big * (1 - 0.055 * i);
            K.letter(g, c.ch, x, y - 0.02 * S, z, RAINBOW[i % 8], { rot: dir > 0 ? r : r + Math.PI });
          }
        };
        for (let i = 0; i < 9; i++) {
          const [x] = way.at(head - (i * long) / 9);
          if (head - (i * long) / 9 > inside) shadow(g, c, x, 0.42 * S, 0.1 * S);
        }
        part(0, inside);
        const tickle = t < 1.5 ? 0.05 * Math.sin(t * 24) * K.fade(t / 1.5, 0.1, 0.3) : 0;
        me(g, t, { lean: tickle, k: 0.14 * Math.sin(span(t, 0, 0.3) * Math.PI) });
        part(inside, 1e6);
        const [hx, hy, r] = way.at(head),
          tongue = Math.max(0, Math.sin(t * 13)) * 0.2 * S;
        g.save();
        g.translate(hx, hy);
        g.rotate(r);
        if (dir < 0) g.scale(1, -1); // the head, looking along the way
        g.strokeStyle = '#ff2f5b';
        g.lineWidth = 0.028 * S;
        g.beginPath();
        g.moveTo(0.15 * S, 0.03 * S);
        g.lineTo(0.2 * S + tongue * 0.7, 0.035 * S);
        g.lineTo(0.2 * S + tongue, -0.01 * S);
        g.moveTo(0.2 * S + tongue * 0.7, 0.035 * S);
        g.lineTo(0.2 * S + tongue, 0.08 * S);
        g.stroke();
        const skull = (col, k, dy) => {
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(0.04 * S, dy * S, 0.19 * S * k, 0.145 * S * k, 0, 0, TAU);
          g.fill();
        };
        skull(dark, 1.07, 0.018);
        skull(body, 1, 0);
        g.fillStyle = light;
        g.beginPath();
        g.ellipse(0.07 * S, -0.085 * S, 0.08 * S, 0.022 * S, 0.2, 0, TAU);
        g.fill();
        g.strokeStyle = dark;
        g.lineWidth = 0.018 * S;
        g.beginPath();
        g.arc(0.1 * S, 0.0, 0.085 * S, 0.35, 1.7);
        g.stroke();
        eyes(g, 0.06 * S, -0.1 * S, 0.062 * S, 0.1, 0.95, -0.15);
        g.restore();
      };
    },
  });

  // The letter spins like a thick coin: light runs over it, ribbons wind around it and sparks fly off sideways.
  FX.add({
    name: 'letter-spin-3d',
    sfx: 'twirl',
    time: 2.2,
    hide: 2.1,
    make(c) {
      const S = c.s,
        me = hero(c, 2.1),
        STOP = 1.62,
        thick = 0.18 * S,
        w = 1.2 * S,
        side = cutout(c, tone(c.color, -0.45)),
        rim = cutout(c, tone(c.color, -0.12));
      const angle = (t) => TAU * 3 * (1 - (1 - span(t, 0.1, STOP)) ** 2),
        hop = (t) => Math.sin(span(t, 0.1, STOP) * Math.PI) ** 0.8; // three turns, fast at first, in one big hop
      const up = (t) => 0.34 * S * hop(t) * roomy(c) ** 2,
        near = (t) => 1 + (roomy(c) - 1) * hop(t);
      const glare = paint(w, w, (q) => {
        // two bright stripes across the letter
        q.rotate(0.5);
        q.fillStyle = '#fff';
        q.fillRect(-0.14 * S, -S, 0.18 * S, 2 * S);
        q.fillRect(0.1 * S, -S, 0.06 * S, 2 * S);
        q.rotate(-0.5);
        q.globalCompositeOperation = 'destination-in';
        K.letter(q, c.ch, 0, 0, S, '#ffffff');
      });
      const sparks = c.many(72, (i) => {
        // they leave from the two outer edges of the letter
        const born = 0.12 + (1.05 * i) / 72,
          a = angle(born) + (i % 2) * Math.PI + rand(-0.2, 0.2);
        return {
          born,
          a,
          v: rand(1.3, 3) * S,
          y: c.y - up(born) + rand(-0.32, 0.26) * S,
          r: rand(0.035, 0.075) * S,
          q: rand(-6, 6),
          col: K.pick(['#ffd23f', '#ffe98a', '#ffffff', '#ff7ac6', '#2fd3e8']),
        };
      });
      /** where a spark is b seconds after it flew off: [x, y, scale] */
      const fly = (o, b) => {
        const far = o.v * b * (1 - 0.45 * b),
          z = Math.sin(o.a) * 0.3 * S + Math.cos(o.a) * far * 0.7,
          k = 1 / Math.max(0.4, 1 - z / (3 * S));
        return [c.x + (Math.cos(o.a) * 0.3 * S - Math.sin(o.a) * far) * k, o.y + (z * 0.18 + 1.1 * S * b * b) * k, k];
      };
      c.sound('sparkle', 0.2);
      c.sound('bell', STOP);
      return (g, t) => {
        const a = angle(t),
          C = Math.cos(a),
          N = Math.sin(a),
          y = c.y - up(t),
          power = clamp(t / 0.12) * (1 - span(t, 1.1, 1.5));
        /** three ribbons of light with thin tails; first the half behind the letter, later the half in front of it */
        const ribbons = (front) =>
          ['#ffd23f', '#ffffff', '#ff7ac6'].forEach((col, j) => {
            const R = (0.62 + 0.1 * j) * S,
              pts = [];
            for (let i = 0; i <= 26; i++) {
              const p = a + j * 2.1 - i * 0.1,
                z = Math.sin(p);
              if (front ? z > -0.06 : z < 0.06)
                pts.push([c.x + Math.cos(p) * R, y + (0.26 - 0.26 * j + 0.17 * z) * S, 0.034 * S * (1 - i / 26) * (1 + 0.4 * z) * power]);
            }
            if (!pts.length || power <= 0) return;
            g.fillStyle = col;
            g.beginPath();
            for (const [px, py, r] of pts) g.lineTo(px, py - r);
            for (const [px, py, r] of pts.reverse()) g.lineTo(px, py + r);
            g.fill();
            const [hx, hy, r] = pts[pts.length - 1];
            K.circle(g, hx, hy, r);
            g.fill();
          });
        shadow(g, c, c.x, S * (0.35 + 0.5 * Math.abs(C)), up(t));
        g.translate(c.x, y);
        g.scale(near(t), near(t));
        g.translate(-c.x, -y);
        K.glow(g, c.x, y, 1.3 * S, '#fff0b8', 0.6 * power);
        ribbons(false);
        if (t < STOP) {
          // many slices behind each other make the letter thick
          const sx = (C < 0 ? -1 : 1) * Math.max(0.13, Math.abs(C)),
            dx = thick * Math.abs(N) * Math.sign(N * C),
            flash = Math.max(0, Math.cos(a - 0.5)) ** 12 * span(t, 0.3, 0.6); // one glint per turn
          const slice = (im, i, alpha = 1) => {
            g.save();
            g.translate(c.x + (i / 9 - 0.5) * dx, y);
            g.scale(sx, 1.04);
            g.globalAlpha = alpha;
            g.drawImage(im, -w / 2, -w / 2, w, w);
            g.restore();
          };
          for (let i = 0; i < 9; i++) slice(i % 8 ? side : rim, i);
          K.letter(g, c.ch, c.x + dx / 2, y, S, c.color, { sx, sy: 1.04 });
          if (flash > 0.03) slice(glare, 9, 0.85 * flash);
        } else {
          const q = t - STOP;
          me(g, t, { k: 0.26 * Math.exp(-8 * q) * Math.cos(q * 24) * (1 - span(q, 0.3, 0.48)) });
          glint(g, c.x + 0.2 * S, c.y - 0.3 * S, 0.5 * S * Math.sin(span(q, 0, 0.5) * Math.PI), 1, q * 1.5);
        }
        ribbons(true);
        for (const o of sparks) {
          const b = t - o.born,
            q = b / 0.75;
          if (q < 0 || q > 1) continue;
          const [x, y0, k] = fly(o, b),
            [bx, by] = fly(o, Math.max(0, b - 0.11)),
            r = o.r * k * (1 - q * q),
            turn = Math.atan2(y0 - by, x - bx),
            nx = -Math.sin(turn) * r * 0.36,
            ny = Math.cos(turn) * r * 0.36;
          g.fillStyle = o.col;
          g.beginPath();
          g.moveTo(x + nx, y0 + ny);
          g.lineTo(bx, by);
          g.lineTo(x - nx, y0 - ny);
          g.fill();
          K.star(g, x, y0, r, 4, 0.36, o.q * b);
          g.fill();
        }
      };
    },
  });

  // A paint roller rolls over the letter and leaves wet rainbow stripes. They drip, then the letter shakes itself like a wet dog and is clean again.
  FX.add({
    name: 'letter-paint',
    sfx: 'slidedown',
    time: 2.5,
    hide: 2.4,
    make(c) {
      const S = c.s,
        me = hero(c, 2.4),
        h = half(c.ch) + 0.02,
        n = 7,
        w = (2 * h * S) / n,
        W = 2 * h * S,
        bones = walk(c.ch, 2),
        SHAKE = 1.42;
      const stripes = (q, k, x = -h * S, b = w) => {
        for (let i = 0; i < n; i++) {
          q.fillStyle = K.shade(RAINBOW[i], k);
          q.fillRect(x + i * b, -0.6 * S, b + 1, 1.2 * S);
        }
      };
      const colorAt = (x) => RAINBOW[clamp(Math.floor(((x + h) / (2 * h)) * n), 0, n - 1)];

      const coat = paint(1.2 * S, 1.2 * S, (q) => {
        // the letter in wet paint: a white one, dyed by the stripes
        const white = () => K.letter(q, c.ch, 0, 0, S, '#ffffff'),
          how = (mode) => {
            q.globalCompositeOperation = mode;
          };
        white();
        how('multiply');
        stripes(q, 0);
        how('destination-in');
        white();
        how('source-atop');
        q.fillStyle = 'rgba(255,255,255,.34)';
        for (let i = 0; i < n; i++) q.fillRect(-h * S + (i + 0.62) * w, -0.5 * S, w * 0.16, S);
        const d = q.createLinearGradient(0, -0.4 * S, 0, 0.1 * S);
        d.addColorStop(0, 'rgba(255,255,255,.4)');
        d.addColorStop(1, 'rgba(255,255,255,0)');
        q.fillStyle = d;
        q.fillRect(-S, -S, 2 * S, 1.1 * S);
      });

      const im = W + 0.7 * S,
        roller = paint(im, 1.7 * S, (q) => {
          const R = W / 2 + 0.05 * S,
            handle = (col, x, y, wide, high, r) => {
              q.fillStyle = col;
              K.box(q, x * S, y * S, wide * S, high * S, r * S);
              q.fill();
            };
          for (const [col, lw] of [
            ['#5c6480', 0.05],
            ['#c9d2e6', 0.028],
          ]) {
            // the bent wire
            q.strokeStyle = col;
            q.lineWidth = lw * S;
            q.beginPath();
            q.moveTo(R, 0);
            q.lineTo(R + 0.09 * S, 0);
            q.lineTo(R + 0.09 * S, 0.24 * S);
            q.lineTo(0, 0.24 * S);
            q.lineTo(0, 0.4 * S);
            q.stroke();
          }
          handle('#9c1d3c', -0.065, 0.36, 0.13, 0.42, 0.06);
          handle('#ff4d6d', -0.06, 0.355, 0.115, 0.4, 0.055);
          handle('rgba(255,255,255,.55)', 0.015, 0.39, 0.02, 0.3, 0.01);
          K.box(q, -R, -0.125 * S, 2 * R, 0.25 * S, 0.055 * S);
          q.clip();
          stripes(q, 0, -R, (2 * R) / n);
          const d = q.createLinearGradient(0, -0.125 * S, 0, 0.125 * S);
          d.addColorStop(0, 'rgba(255,255,255,.15)');
          d.addColorStop(0.25, 'rgba(255,255,255,.7)');
          d.addColorStop(0.45, 'rgba(255,255,255,.05)');
          d.addColorStop(1, 'rgba(60,0,60,.5)');
          q.fillStyle = d;
          q.fillRect(-R, -S, 2 * R, 2 * S);
        });
      /** the roller goes down, up a little and all the way down */
      const roll = (t) => {
        const k = [
          [0, -0.36],
          [0.3, 0.1],
          [0.42, -0.06],
          [0.82, 0.42],
        ];
        let i = 1;
        while (i < 3 && k[i][0] < t) i++;
        return lerp(k[i - 1][1], k[i][1], ease.sine(span(t, k[i - 1][0], k[i][0]))) * S;
      };

      const inside = (x, y) => bones.some(([a, b]) => Math.hypot(a - x, b - y) < PEN / 2);
      /** the lower edges of the letter at x with enough air below them for a drip: [[y, air] ...] */
      const edges = (x) => {
        const out = [];
        for (let y = -36; y < 32; y++)
          if (inside(x, y) && !inside(x, y + 1)) {
            let z = y + 1;
            while (z < 39 && !inside(x, z)) z++;
            if (z - y > 7) out.push([y / 100, (z - y) / 100]);
          }
        return out;
      };
      const drips = c
        .many(16, (i) => {
          const x = (((i * 0.618) % 1) * 1.84 - 0.92) * h,
            all = edges(x * 100),
            [y, air] = all.length ? K.pick(all) : [0, 0];
          return {
            x,
            y,
            len: Math.min(rand(0.12, 0.34), air),
            born: 0.3 + 0.7 * Math.max(0, y + 0.3) + rand(0, 0.25),
            col: colorAt(x),
            r: rand(0.024, 0.036),
          };
        })
        .filter((o) => o.len > 0);
      const drops = c.many(60, (i) => {
        // fly off when the letter shakes
        const [bx, by] = K.pick(bones),
          x = bx + rand(-8, 8),
          y = by + rand(-8, 8),
          a = Math.atan2(y - 20, x) + rand(-0.5, 0.5),
          v = rand(1.2, 3.4);
        return {
          x: x / 100,
          y: y / 100,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 0.6,
          born: SHAKE + 0.03 + i * 0.006,
          r: rand(0.03, 0.065),
          col: colorAt(x / 100),
        };
      });
      c.sound('slidedown', 0.42);
      c.sound('splash', SHAKE);
      return (g, t) => {
        const wag = span(t, SHAKE, SHAKE + 0.55),
          lean = 0.17 * Math.sin(wag * TAU * 4) * (1 - wag),
          k = (t < 0.8 ? 0.05 * Math.sin(t * 9) : 0) - 0.1 * Math.sin(wag * Math.PI);
        const low = Math.max(roll(t), t > 0.3 ? 0.1 * S : -S),
          top = lerp(-0.45, 0.5, ease.sine(span(t, SHAKE + 0.04, SHAKE + 0.42))) * S; // paint is between these two heights
        const pool = (0.4 * ease.out(span(t, 0.8, 1.3)) + 0.6 * ease.out(span(t, SHAKE + 0.1, SHAKE + 0.5))) * (1 - ease.in(span(t, 2.1, 2.45)));
        shadow(g, c, c.x, 0.85 * S, 0.02 * S);
        for (let i = 0; i < n; i++) {
          g.fillStyle = RAINBOW[i];
          g.beginPath();
          g.ellipse(c.x + (i + 0.5 - n / 2) * w * (0.8 + 0.5 * pool), c.floor + 0.02 * S, w * 0.8 * pool, 0.035 * S * pool, 0, 0, TAU);
          g.fill();
        }
        me(g, t, { lean, k });
        if (top < 0.5 * S) {
          g.save();
          g.translate(c.x, c.y + 0.35 * S);
          g.rotate(lean);
          g.scale(1 + k * 0.6, 1 - k);
          g.translate(0, -0.35 * S); // as hero() does it
          for (const o of drips) {
            const q = ease.out(span(t, o.born, o.born + 0.7)),
              y = (o.y - 0.03) * S,
              end = y + (0.03 + o.len * q) * S;
            if (q <= 0 || y < top) continue;
            g.strokeStyle = o.col;
            g.lineWidth = o.r * 1.5 * S;
            g.beginPath();
            g.moveTo(o.x * S, y);
            g.lineTo(o.x * S, end);
            g.stroke();
            K.ball(g, o.x * S, end, o.r * (1 + 0.35 * q) * S, o.col);
          }
          g.beginPath();
          for (let i = 0; i < n; i++) {
            // every stripe has round ends
            const x = -h * S + i * w,
              a = top + 0.06 * S * Math.sin(i * 1.9),
              b = Math.max(a, low + 0.035 * S * Math.sin(i * 2.4 + 1));
            g.rect(x - 0.5, a, w + 1, b - a);
            g.moveTo(x + w, b);
            g.arc(x + w / 2, b, w / 2, 0, TAU);
            g.moveTo(x + w, a);
            g.arc(x + w / 2, a, w / 2, 0, TAU);
          }
          g.clip();
          g.drawImage(coat, -0.6 * S, -0.6 * S, 1.2 * S, 1.2 * S);
          g.restore();
        }
        const go = ease.in(span(t, 0.84, 1.25));
        if (go < 1) {
          // the roller flies away to the right
          g.save();
          g.translate(c.x + 1.1 * S * go, c.y + roll(t) + 0.03 * S * Math.sin(span(t, 0.8, 0.95) * Math.PI) - 2.4 * S * go);
          g.rotate(0.04 * Math.sin(t * 14) + 0.7 * go);
          g.drawImage(roller, -im / 2, -0.85 * S, im, 1.7 * S);
          g.restore();
        }
        for (const o of drops) {
          const a = t - o.born,
            x = c.x + (o.x + o.vx * a) * S,
            y = c.y + (o.y + o.vy * a + 4.5 * a * a) * S,
            r = o.r * S * (1 - ease.in(span(t, 2, 2.48)));
          if (a < 0 || y > c.floor + 0.04 * S) continue;
          g.fillStyle = o.col;
          K.drop(g, x, y, r, Math.atan2(o.vy + 9 * a, o.vx) - Math.PI / 2);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,.75)';
          K.circle(g, x + r * 0.35, y - r * 0.3, r * 0.22);
          g.fill();
        }
      };
    },
  });

  // The letter turns around and is a theatre sign: warm light bulbs run along its strokes and around a red arch.
  FX.add({
    name: 'letter-sign',
    sfx: 'horn',
    time: 2.5,
    hide: 2.4,
    make(c) {
      const S = c.s,
        me = hero(c, 2.4),
        wide = Math.max(0.5, half(c.ch) + 0.2),
        foot = c.floor - c.y + 0.02 * S,
        OFF = 1.95;
      const face = paint(1.3 * S, 1.3 * S, (q) => {
        // enamel letter with a golden edge
        q.font = K.font(S);
        q.textAlign = 'center';
        const text = (col, lw, dx = 0, dy = 0) => {
          q.lineWidth = lw * S;
          q.strokeStyle = q.fillStyle = col;
          q.strokeText(c.ch, dx * S, (0.35 + dy) * S);
          q.fillText(c.ch, dx * S, (0.35 + dy) * S);
        };
        for (let i = 6; i > 0; i--) text('#7a3d06', 0.045, -i * 0.005, i * 0.008);
        text('#ffc93d', 0.045);
        text('#fff0a8', 0.018, 0.004, -0.006);
        q.fillStyle = '#c4183f';
        q.fillText(c.ch, 0, 0.35 * S);
        q.globalCompositeOperation = 'source-atop';
        const d = q.createLinearGradient(0, -0.35 * S, 0, 0.4 * S);
        d.addColorStop(0, 'rgba(255,255,255,.22)');
        d.addColorStop(0.5, 'rgba(255,255,255,0)');
        d.addColorStop(1, 'rgba(60,0,40,.35)');
        q.fillStyle = d;
        q.fillRect(-S, -S, 2 * S, 2 * S);
      });
      const R = wide * S,
        arch = (q) => {
          q.beginPath();
          q.moveTo(-R, foot);
          q.lineTo(-R, -0.08 * S);
          q.ellipse(0, -0.08 * S, R, Math.min(R, 0.62 * S), 0, Math.PI, TAU);
          q.lineTo(R, foot);
        };
      const frame = paint(2 * R + 0.4 * S, 2 * S, (q) => {
        [
          ['#6b1030', 0.17, -0.012, 0.014],
          ['#ffc93d', 0.165, 0, 0],
          ['#8f0f35', 0.135, 0, 0],
          ['#d3213f', 0.12, 0.004, -0.004],
        ].forEach(([col, lw, dx, dy]) => {
          q.save();
          q.translate(dx * S, dy * S);
          arch(q);
          q.lineCap = 'butt';
          q.strokeStyle = col;
          q.lineWidth = lw * S;
          q.stroke();
          q.restore();
        });
      });
      const ry = Math.min(R, 0.62 * S),
        side = foot + 0.08 * S,
        over = (Math.PI * (R + ry)) / 2,
        n = Math.round((2 * side + over) / (0.155 * S));
      const ring = Array.from({ length: n }, (_, i) => {
        const d = ((i + 0.5) / n) * (2 * side + over);
        if (d < side) return [-R, foot - d];
        if (d > side + over) return [R, -0.08 * S + d - side - over];
        const a = Math.PI + ((d - side) / over) * Math.PI;
        return [Math.cos(a) * R, -0.08 * S + Math.sin(a) * ry];
      });
      const lamps = walk(c.ch, 8.4).map(([x, y]) => [(x * S) / 100, (y * S) / 100]);
      c.sound('chime', 0.3);
      return (g, t) => {
        const turn = ease.sine(span(t, 0, 0.3)) - ease.sine(span(t, OFF, OFF + 0.28)),
          up = ease.back(span(t, 0.02, 0.36)) * (1 - ease.in(span(t, OFF + 0.05, 2.38))),
          on = span(t, 0.3, 0.42) * (1 - span(t, OFF - 0.1, OFF + 0.05)),
          hop = 0.05 * S * Math.sin(turn * Math.PI);
        /** one bulb; b = how bright */
        const bulb = (x, y, r, b) => {
          K.ball(g, x, y, r, '#e0a040');
          if (b > 0.02) {
            K.glow(g, x, y, r * 4.4, '#ffc02e', 0.9 * b);
            g.globalAlpha = b;
            g.fillStyle = '#fffbe0';
            K.circle(g, x, y, r * 0.86);
            g.fill();
            g.globalAlpha = 1;
          }
        };
        const chase = (i) => 0.12 + 0.88 * Math.max(0, Math.cos(TAU * (i / 3 - t * 1.55))) ** 1.4; // every third bulb shines, and the light walks on
        shadow(g, c, c.x, 2.3 * R * up, 0);
        K.glow(g, c.x, c.y, 1.7 * S, '#ffb52e', 0.6 * on);
        g.save();
        g.translate(c.x, c.y + foot);
        g.scale(1, up);
        g.translate(0, -foot);
        if (up > 0) {
          g.drawImage(frame, -R - 0.2 * S, -S, 2 * R + 0.4 * S, 2 * S);
          ring.forEach(([x, y], i) => bulb(x, y, 0.036 * S, on * chase(i) * clamp((t - 0.3) * 40 - i)));
        }
        g.restore();
        if (turn < 0.5) me(g, t, { up: hop, wide: Math.max(0.05, Math.cos(turn * Math.PI)) });
        else {
          const C = Math.max(0.05, -Math.cos(turn * Math.PI));
          g.save();
          g.translate(c.x, c.y - hop);
          g.scale(C, 1);
          g.drawImage(face, -0.65 * S, -0.65 * S, 1.3 * S, 1.3 * S);
          lamps.forEach(([x, y], i) => bulb(x, y, 0.041 * S, on * chase(-i)));
          g.restore();
        }
      };
    },
  });

  // A wooden rubber stamp hits the letter on the head and then hops around: thump, thump, seven coloured prints of the letter on the stage.
  FX.add({
    name: 'letter-stamps',
    sfx: 'stamp',
    time: 2.5,
    hide: 0.9,
    make(c) {
      const S = c.s,
        me = hero(c, 0.9),
        BEAT = 0.2,
        P = clamp(Math.sqrt(c.W * c.H) * 0.19, 0.6 * S, 1.05 * S),
        spots = [
          [c.x, c.y - 0.35 * S],
          ...spread(c, 7, c.W * 0.07 + P * 0.4, c.W * 0.93 - P * 0.4, c.H * 0.06 + P * 0.45, c.floor - P * 0.35, (x, y) =>
            y > c.y - 0.6 * S && Math.abs(x / c.W - 0.5) < 0.34 ? 0.4 : 1
          ),
        ]; // next to the word, not on it
      const prints = spots
        .slice(1)
        .map((at, i) => ({
          at,
          rot: rand(-0.42, 0.42),
          hit: (i + 1) * BEAT + 0.05,
          size: P * rand(0.88, 1.08),
          col: RAINBOW[(i * 3 + 2) % 8],
          drops: Array.from({ length: 9 }, () => ({ a: rand(0, TAU), far: rand(0.62, 0.92), r: rand(0.018, 0.045) })),
        }));
      prints.forEach((o, i) => {
        const z = o.size,
          letter = (q, k) => {
            q.font = K.font(z * k);
            q.textAlign = 'center';
            q.fillText(c.ch, 0, z * k * 0.35);
          };
        o.pic = paint(z * 1.1, z * 1.1, (q) => {
          const kind = i % 3;
          q.fillStyle = q.strokeStyle = o.col;
          if (kind === 0) {
            K.circle(q, 0, 0, z * 0.48);
            q.fill();
          }
          if (kind === 1) {
            q.beginPath();
            for (let j = 0; j < 72; j++) {
              const a = (j / 72) * TAU,
                r = z * (0.465 + 0.03 * Math.cos(a * 12));
              q.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            q.closePath();
            q.fill();
          }
          if (kind === 2) {
            K.box(q, -z * 0.44, -z * 0.44, z * 0.88, z * 0.88, z * 0.14);
            q.fill();
          }
          q.globalCompositeOperation = 'destination-out';
          letter(q, 0.86);
          q.lineWidth = z * 0.022; // letter and inner line are left out, like in a real stamp
          if (kind === 2) {
            K.box(q, -z * 0.38, -z * 0.38, z * 0.76, z * 0.76, z * 0.1);
            q.stroke();
          } else {
            K.circle(q, 0, 0, z * 0.415);
            q.stroke();
          }
          for (let j = 0; j < 46; j++) {
            const a = rand(0, TAU),
              r = z * 0.5 * Math.sqrt(K.rnd());
            q.globalAlpha = rand(0.4, 1);
            K.circle(q, Math.cos(a) * r, Math.sin(a) * r, z * rand(0.003, 0.013));
            q.fill();
          } // the ink has little holes
          q.globalAlpha = 1;
          q.globalCompositeOperation = 'destination-over';
          q.fillStyle = '#fff4d6'; // cream paper shines through
          if (kind === 2) K.box(q, -z * 0.42, -z * 0.42, z * 0.84, z * 0.84, z * 0.12);
          else K.circle(q, 0, 0, z * 0.45);
          q.fill();
        });
      });
      const tool = paint(1.1 * P, 1.3 * P, (q) => {
        // (0, 0) = middle of the rubber plate
        const wood = (x, y, w, h, r, a, b) => {
          const d = q.createLinearGradient(x, 0, x + w, 0);
          d.addColorStop(0, b);
          d.addColorStop(0.65, a);
          d.addColorStop(0.85, '#ffe0a8');
          d.addColorStop(1, a);
          q.fillStyle = d;
          K.box(q, x, y, w, h, r);
          q.fill();
        };
        q.fillStyle = '#4a2030';
        K.box(q, -0.42 * P, -0.05 * P, 0.84 * P, 0.1 * P, 0.03 * P);
        q.fill();
        wood(-0.46 * P, -0.18 * P, 0.92 * P, 0.15 * P, 0.045 * P, '#e09a4c', '#94501c');
        wood(-0.1 * P, -0.4 * P, 0.2 * P, 0.25 * P, 0.04 * P, '#d98f42', '#8a4818');
        q.fillStyle = '#ffcf4a';
        K.box(q, -0.13 * P, -0.24 * P, 0.26 * P, 0.06 * P, 0.03 * P);
        q.fill();
        K.ball(q, 0, -0.45 * P, 0.17 * P, '#e8364f');
      });
      c.sound('stamp', 4 * BEAT);
      return (g, t, p, dt) => {
        const first = t - 0.05;
        if (t < 0.9) shadow(g, c, c.x, 0.85 * S);
        me(g, t, { k: first < 0 ? 0 : 0.42 * Math.exp(-8 * first) * Math.cos(first * 22) * (1 - span(t, 0.7, 0.9)) });
        for (const o of prints) {
          const a = t - o.hit,
            gone = ease.in(span(t, 1.85 + o.hit * 0.22, 2.12 + o.hit * 0.22)),
            k = (1 + 0.16 * Math.exp(-a * 16)) * (1 - gone);
          if (a < 0 || gone >= 1) continue;
          if (a - dt < 0) K.shake(3, 0.14);
          if (a < 0.35) {
            const q = ease.out(a / 0.35);
            g.fillStyle = o.col;
            for (const d of o.drops) {
              const r = o.size * d.far * (0.6 + 0.4 * q);
              K.circle(g, o.at[0] + Math.cos(d.a) * r, o.at[1] + Math.sin(d.a) * r, o.size * d.r * (1 - q));
              g.fill();
            }
          }
          g.save();
          g.translate(...o.at);
          g.rotate(o.rot + 0.8 * gone);
          g.scale(k, k);
          g.drawImage(o.pic, -o.size * 0.55, -o.size * 0.55, o.size * 1.1, o.size * 1.1);
          g.restore();
        }
        const i = Math.floor((t - 0.05) / BEAT),
          q = (t - 0.05) / BEAT - i; // the stamp jumps from place to place
        let x,
          y,
          rot = 0,
          sy = 1;
        const from = spots[clamp(i, 0, 7)],
          to = spots[i + 1],
          base = (j) => (j ? 0.3 * P : -0.02 * P);
        if (t < 0.05) {
          x = c.x;
          y = spots[0][1] - 0.3 * S * (1 - t / 0.05);
        } else if (to) {
          const e = ease.sine(span(q, 0.2, 0.9)),
            high = Math.sin(span(q, 0.12, 1) * Math.PI) * 0.42 * P;
          x = lerp(from[0], to[0], e);
          y = lerp(from[1] + base(i), to[1] + base(1), e) - high;
          rot = lerp(i ? prints[i - 1].rot * 0.5 : 0, prints[i].rot * 0.5, e) + ((to[0] - from[0]) / c.W) * 0.7 * Math.sin(e * Math.PI);
        } else {
          const e = ease.in(span(t, 0.05 + 7 * BEAT + 0.05, 1.85));
          x = from[0];
          y = from[1] + base(7) - e * (from[1] + 1.4 * P);
          rot = prints[6].rot * 0.5;
        }
        sy = 1 - 0.22 * Math.max(0, 1 - q * 5) * (i >= 0 && i < 8 ? 1 : 0);
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale(2 - sy, sy);
        g.drawImage(tool, -0.55 * P, -0.65 * P, 1.1 * P, 1.3 * P);
        g.restore();
      };
    },
  });

  // The letter is lifted up in a big soap bubble, with coloured copies in little bubbles all around. One after the other they go pop.
  FX.add({
    name: 'letter-bubbles',
    sfx: 'bubbles',
    time: 2.5,
    hide: 2.1,
    make(c) {
      const S = c.s,
        me = hero(c, 2.1),
        POP = 1.28,
        room = clamp(c.y - 0.75 * S, 0.1 * S, 0.42 * S);
      const places = spread(
        c,
        13,
        Math.max(0.3 * S, c.x - 2.5 * S),
        Math.min(c.W - 0.3 * S, c.x + 2.5 * S),
        Math.max(0.42 * S, c.y - 2.3 * S),
        c.y + 0.05 * S,
        (x, y) => (Math.hypot(x - c.x, y - c.y + 0.4 * S) < 0.85 * S ? 0.3 : 1)
      );
      const all = c
        .many(13, (i) => {
          const born = 0.02 + i * 0.05,
            [x, y] = places[i];
          return {
            x,
            y,
            born,
            R: [0.33, 0.21, 0.27, 0.17, 0.3][i % 5] * rand(0.92, 1.08) * S,
            pop: 1.4 + 0.062 * ((i * 5) % 13),
            x0: c.x + rand(-0.3, 0.3) * S,
            y0: c.y + rand(-0.1, 0.3) * S,
            sway: rand(0.03, 0.07) * S,
            at: rand(0, TAU),
            rot: rand(-0.4, 0.4),
            col: RAINBOW[i % 8],
            drops: Array.from({ length: 8 }, (_, j) => (j / 8) * TAU + rand(-0.2, 0.2)),
          };
        })
        .sort((a, b) => a.R - b.R);
      [...all]
        .sort((a, b) => a.pop - b.pop)
        .forEach((o, i) => {
          if (i % 3 === 0) c.sound('pop', o.pop);
        });
      c.sound('pop', POP);
      const ring = Array.from({ length: 16 }, (_, j) => (j / 16) * TAU + rand(-0.1, 0.1));
      /** what is left of a bubble right after it popped: a thin ring and flying drops */
      const burst = (g, x, y, R, q, drops) => {
        const e = ease.out(q);
        g.globalAlpha = (1 - q) * 0.9;
        g.strokeStyle = '#fff';
        g.lineWidth = R * 0.07 * (1 - q);
        K.circle(g, x, y, R * (1 + 0.3 * e));
        g.stroke();
        g.fillStyle = '#d9fbff';
        for (const a of drops) {
          const r = R * (1 + 0.6 * e);
          K.circle(g, x + Math.cos(a) * r, y + Math.sin(a) * r + R * 0.5 * q * q, R * 0.085 * (1 - q));
          g.fill();
        }
        g.globalAlpha = 1;
      };
      return (g, t) => {
        const lift = room * ease.sine(span(t, 0.16, 1.2)) + 0.02 * S * Math.sin(t * 6),
          big = 0.62 * S * ease.back(span(t, 0, 0.3)),
          air = t - POP,
          fall = lift - 4.2 * S * air * air,
          w = 0.05 * Math.sin(t * 9);
        shadow(g, c, c.x, 0.9 * S, air > 0 ? Math.max(0, fall) : lift);
        if (air < 0) {
          me(g, t, { up: lift, rot: 0.09 * Math.sin(t * 4), k: 0.06 * Math.sin(t * 9) });
          art(g, 'bubble', c.x, c.y - lift, big * 2 * (1 + w), big * 2 * (1 - w));
        } else {
          const land = Math.sqrt(room / (4.2 * S)),
            q = air - land;
          me(g, t, { up: q < 0 ? fall : 0, k: q < 0 ? -0.1 : 0.3 * Math.exp(-9 * q) * Math.cos(q * 24) * (1 - span(q, 0.3, 0.45)) });
          if (air < 0.3) burst(g, c.x, c.y - room, 0.62 * S, air / 0.3, ring);
        }
        for (const o of all) {
          const a = t - o.born;
          if (a < 0) continue;
          const x = lerp(o.x0, o.x, 1 - Math.exp(-3.4 * a)) + o.sway * Math.sin(a * 3.4 + o.at),
            y = lerp(o.y0, o.y, 1 - Math.exp(-2.6 * a)) - 0.07 * S * a + o.sway * 0.5 * Math.cos(a * 4 + o.at),
            R = o.R * ease.back(clamp(a / 0.3)),
            b = t - o.pop,
            wob = 0.06 * Math.sin(a * 8 + o.at);
          if (b < 0) {
            K.letter(g, c.ch, x, y, R * 1.35, o.col, { rot: o.rot * Math.sin(a * 2.5 + o.at) * 1.4 });
            art(g, 'bubble', x, y, R * 2 * (1 + wob), R * 2 * (1 - wob));
          } else if (b < 0.35) {
            const q = b / 0.35;
            K.letter(g, c.ch, x, y + 5 * S * b * b, R * 1.35 * (1 - ease.in(q)), o.col, { rot: q * 2 * Math.sign(o.rot) });
            burst(g, x, y, R, q, o.drops);
          }
        }
      };
    },
  });

  // A crowd of little letters with eyes, arms and boots pops up along the stage and does the wave. The big letter joins in.
  FX.add({
    name: 'letter-crowd',
    sfx: 'claps',
    time: 2.6,
    hide: 2.55,
    make(c) {
      const S = c.s,
        me = hero(c, 2.55),
        n = clamp(Math.round(c.W / (0.4 * S)), 7, 13),
        gap = (c.W * 0.94) / n,
        z = clamp(gap * 1.2, 0.36 * S, 0.5 * S),
        w = half(c.ch),
        fx = ({ L: -14, J: 13, F: -9, E: -6, K: -7, C: -3, G: -2, Q: -3 }[c.ch] || 0) / 100;
      const dir = K.pick([1, -1]),
        fans = Array.from({ length: n }, (_, i) => {
          const x = c.W * 0.03 + gap * (i + 0.5) + rand(-0.06, 0.06) * z;
          return {
            x,
            i: dir > 0 ? i : n - 1 - i,
            foot: c.floor + (i % 2 ? 0.02 : 0.1) * S,
            col: RAINBOW[(i * 3) % 8],
            born: 0.02 + (Math.abs(x - c.x) / c.W) * 0.4,
            tall: rand(0.92, 1.1),
            at: rand(0, TAU),
          };
        })
          .filter((o) => Math.abs(o.x - c.x) > w * S * 0.6)
          .sort((a, b) => a.foot - b.foot);
      const WAVE = 0.5,
        STEP = 0.8 / n,
        bigAt = WAVE + (0.8 * (dir > 0 ? c.x : c.W - c.x)) / c.W;
      c.sound('slideup', WAVE);
      c.sound('boings', 1.45);
      /** a jump that starts at a: [height 0..1, squash] */
      const jump = (t, a, long) => {
        const q = (t - a) / long;
        return q < -0.3 || q > 1.5
          ? [0, 0]
          : q < 0
            ? [0, 0.22 * Math.sin(((q + 0.3) / 0.3) * Math.PI)]
            : q < 1
              ? [4 * q * (1 - q), -0.12 * Math.abs(1 - 2 * q)]
              : [0, 0.25 * Math.sin(((q - 1) / 0.5) * Math.PI)];
      };
      /** arms, eyes and mouth for a letter of size z whose middle is at (x, y); lift 0..1 = arms down..up */
      const face = (g, x, y, z, lift, col, look) => {
        g.strokeStyle = col;
        g.lineWidth = 0.06 * z;
        g.beginPath();
        const hands = [];
        for (const s of [-1, 1]) {
          const a = lerp(1.15, -1.2, lift),
            ax = x + s * w * z * 0.86,
            ay = y + 0.02 * z,
            hx = ax + s * Math.cos(a) * 0.26 * z,
            hy = ay + Math.sin(a) * 0.26 * z;
          g.moveTo(ax, ay);
          g.quadraticCurveTo(ax + s * 0.17 * z, ay + 0.03 * z, hx, hy);
          hands.push([hx, hy]);
        }
        g.stroke();
        g.fillStyle = '#fff';
        for (const [hx, hy] of hands) {
          g.beginPath();
          g.arc(hx, hy, 0.055 * z, 0, TAU);
          g.fill();
        }
        return () => {
          // the face comes on top of the letter
          eyes(g, x + fx * z, y - 0.09 * z, 0.088 * z, look, 1);
          g.beginPath();
          if (lift > 0.4) {
            g.fillStyle = '#7a1230';
            g.ellipse(x + fx * z, y + 0.09 * z, 0.06 * z, 0.05 * z * lift, 0, 0, TAU);
            g.fill();
          } else {
            g.strokeStyle = '#4a1030';
            g.lineWidth = 0.022 * z;
            g.arc(x + fx * z, y + 0.035 * z, 0.07 * z, 0.5, Math.PI - 0.5);
            g.stroke();
          }
        };
      };
      return (g, t) => {
        for (const o of fans) {
          const pop = ease.back(span(t, o.born, o.born + 0.25)) * (1 - ease.in(span(t, 2.28 + o.i * 0.012, 2.46 + o.i * 0.012)));
          if (pop <= 0) continue;
          const [h1, k1] = jump(t, WAVE + o.i * STEP, 0.46),
            [h2, k2] = jump(t, 1.68 + 0.04 * Math.sin(o.at), 0.42),
            up = Math.max(h1, h2 * 0.8),
            k = k1 + k2 + 0.03 * Math.sin(t * 9 + o.at),
            q = z * o.tall * pop,
            sy = 1 - k,
            leg = 0.15 * q,
            y = o.foot - up * 0.42 * S - leg - 0.35 * q * sy;
          shadow(g, c, o.x, 0.6 * z * pop, up * S);
          g.strokeStyle = tone(o.col, -0.4);
          g.lineWidth = 0.065 * q;
          g.beginPath();
          for (const s of [-1, 1]) {
            g.moveTo(o.x + s * 0.1 * q, y + 0.28 * q * sy);
            g.lineTo(o.x + s * (0.1 + 0.07 * up) * q, y + 0.35 * q * sy + leg * (1 + 0.15 * up));
          }
          g.stroke();
          g.fillStyle = '#5b2340';
          for (const s of [-1, 1]) {
            g.beginPath();
            g.ellipse(o.x + s * (0.13 + 0.07 * up) * q, y + 0.35 * q * sy + leg * (1 + 0.15 * up) - 0.015 * q, 0.075 * q, 0.045 * q, 0, 0, TAU);
            g.fill();
          }
          const top = face(g, o.x, y, q, clamp(up * 1.6), tone(o.col, -0.3), Math.atan2(-up * 2 - 0.2, (c.x - o.x) / S));
          K.letter(g, c.ch, o.x, y, q, o.col, { sx: 1 + k * 0.6, sy });
          top();
        }
        const [h1, k1] = jump(t, bigAt, 0.5),
          [h2, k2] = jump(t, 1.68, 0.44),
          up = Math.max(h1, h2) * 0.3 * S,
          k = k1 + k2,
          lift = clamp((up / S) * 5),
          alive = ease.back(span(t, 0.05, 0.3)) * (1 - ease.in(span(t, 2.2, 2.4))),
          y = c.y + 0.35 * S - up - 0.35 * S * (1 - k);
        shadow(g, c, c.x, 0.85 * S, up);
        const top = alive > 0 && face(g, c.x, y, S * Math.max(0.6, alive), lift, tone(c.color, -0.3), t < bigAt ? 2.2 : 0.6);
        me(g, t, { up, k });
        if (top) top();
      };
    },
  });
})();

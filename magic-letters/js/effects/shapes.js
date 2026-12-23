/*
 * Geometry and patterns: kaleidoscopes, cubes, rings, gears and waves.
 *
 * Everything is measured in u = c.u (1% of the short screen side) and lit from the upper right.
 * The small helpers on top are shared by the fifteen effects below.
 */
(function () {
  'use strict';

  const TAU = K.TAU, { PI, sin, cos, exp, abs, min, max, sqrt, hypot, atan2, floor, ceil, round } = Math;
  const TOY = K.colors.slice(0, 7);                                    // the toy colours without white
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

  /* --------------------------------------------------------------- movement */
  /** grows from 0 to 1 with a little overshoot: starts at second a, takes d seconds */
  const grow = (t, a, d) => K.ease.back(K.span(t, a, a + d));
  /** the way back: swells a little, then shrinks from 1 to 0 */
  const leave = (t, a, d) => K.ease.back(1 - K.span(t, a, a + d));
  /** a spring let loose at s = 0: runs to 1, shoots over and settles */
  const spring = (s, speed = 14, damp = 7) => (s <= 0 ? 0 : 1 - exp(-damp * s) * cos(speed * s));

  /**
   * Something thrown up with speed v from height h, pulled down by the gravity q, bouncing with elasticity e.
   * Returns its height y at time t, its speed v, the number n of landings and the seconds since the last one.
   */
  function hop(t, h, v, q, e) {
    const T = (v + sqrt(v * v + 2 * q * h)) / q;
    if (t < T) return { y: h + v * t - q * t * t / 2, v: v - q * t, n: 0, since: 9 };
    let up = (q * T - v) * e, at = T, n = 1;
    while (n < 12 && t > at + 2 * up / q) { at += 2 * up / q; up *= e; n++; }
    const s = t - at;
    return { y: max(0, up * s - q * s * s / 2), v: up - q * s, n, since: s };
  }

  /* ---------------------------------------------------------------- drawing */
  const desk = document.createElement('canvas').getContext('2d');      // gradients are made here, once, inside make()
  /** a round gradient around 0 0 from radius a to b, the colours evenly spread; x y moves its bright heart */
  function radial(a, b, colors, x = 0, y = 0) {
    const d = desk.createRadialGradient(x, y, a, 0, 0, b);
    colors.forEach((color, i) => d.addColorStop(i / (colors.length - 1), color));
    return d;
  }

  /** draws a Path2D as a round plastic tube: dark edge, colour, highlight on the side of the light */
  function tube(g, path, w, color) {
    for (const [wide, tone, shift] of [[1, -0.42, 0], [0.7, 0, 0.1], [0.2, 0.7, 0.21]]) {
      g.save(); g.translate(w * shift, -w * shift);
      g.lineWidth = w * wide; g.strokeStyle = K.shade(color, tone); g.stroke(path); g.restore();
    }
  }

  /** soft shadow on the floor */
  function shadow(g, x, y, r, alpha = 0.35) {
    if (r <= 0 || alpha <= 0) return;
    g.fillStyle = `rgba(40,8,30,${alpha})`; g.beginPath(); g.ellipse(x, y, r, r * 0.26, 0, 0, TAU); g.fill();
  }

  /** the typed letter wobbles like jelly with both feet on the ground (for effects with hide) */
  function jelly(g, c, t, size) {
    const k = size * exp(-6.5 * t) * cos(t * 25);
    K.letter(g, c.ch, c.x, c.y + c.s * 0.35 * k, c.s, c.color, { sx: 1 + k, sy: 1 - k });
  }

  /** evening light until second `end`: the stage gets darker, only the typed letter keeps its light. Returns a function to draw it */
  function evening(c, end) {
    const dark = radial(c.s * 0.35, c.s * 0.95, ['rgba(6,20,40,0)', 'rgba(6,20,40,.42)']);
    return (g, t) => {
      const k = min(K.span(t, 0, 0.25), 1 - K.span(t, end - 0.3, end)); if (k <= 0) return;
      g.save(); g.translate(c.x, c.y); g.globalAlpha = k; g.fillStyle = dark; g.fillRect(-c.x, -c.y, c.W, c.H); g.restore();
    };
  }

  // An eight-fold mirrored kaleidoscope opens around the letter, glass gems stream through it, then it rushes away and drops some of them
  FX.add({
    name: 'kaleidoscope', sfx: 'magic', time: 2.3, big: true,
    make(c) {
      const u = c.u, W = TAU / 16, R = 50 * u, hole = c.s * 0.45, colors = K.shuffle(TOY), way = K.pick([-1, 1]);
      const gems = list(13, (i) => ({
        place: i / 13, n: [4, 3, 6, 4, 5][i % 5], size: K.rand(0.85, 1.2) * u, color: colors[i % 7], a: K.rand(0, TAU),
        swing: K.rand(2, 3.4) * (i % 2 ? 1 : -1), turn: K.rand(1, 3) * (i % 2 ? 1 : -1),
      }));
      const lost = c.many(20, (i) => ({
        a: (i + K.rand(0, 1)) / 20 * TAU, at: K.rand(1, 1.35), v: K.rand(14, 40) * u,
        n: K.int(3, 6), size: K.rand(2.6, 4.6) * u, color: colors[i % 7], turn: K.rand(-6, 6),
      }));

      // the slice between two mirrors is painted on its own canvas and then stamped sixteen times, every second time flipped
      const pane = document.createElement('canvas'), q = pane.getContext('2d'), zoom = 1.5, lap = 0.012;
      pane.width = R * zoom; pane.height = (R * sin(W + lap) + 6) * zoom;
      const light = radial(hole, R, ['#ff9ad5', '#b531d6', '#4a2bc4', '#17246f']);
      const paint = (t, open) => {                                        // open: radius of the hole in the middle
        q.setTransform(zoom, 0, 0, zoom, 0, 3 * zoom);
        q.globalCompositeOperation = 'source-over'; q.fillStyle = light; q.fillRect(0, -3, R, pane.height);
        for (const o of gems) o.k = (o.place + t * 0.3) % 1;              // they stream from the middle to the rim
        gems.sort((a, b) => b.k - a.k).forEach((o) => {
          const r = K.lerp(hole * 0.75, R * 1.06, o.k), w = W * (0.5 + 0.6 * sin(o.a + o.swing * t));
          gem(q, cos(w) * r, sin(w) * r, K.lerp(3.6, 9, o.k) * o.size, o.n, o.a + o.turn * t, o.color);
        });
        q.globalCompositeOperation = 'destination-in'; q.beginPath();
        q.arc(0, 0, R, -lap, W + lap); q.arc(0, 0, open, W + lap, -lap, true); q.closePath(); q.fill();
      };

      return (g, t) => {
        const rush = K.span(t, 1, 2.15) ** 2.2, turn = way * (2.4 * K.ease.out(t / 2.3) - 0.6);
        const thin = K.lerp(1.05, 0.32, K.ease.sine(K.span(t, 0.44, 1.36)));
        const out = R * (K.lerp(0.3, 1, grow(t, 0, 0.6)) + 0.1 * t + 2 * rush), inner = max(hole, out - (R - hole) * thin * (1 + rush));
        g.translate(c.x, c.y);
        for (const o of lost) {
          const s = t - o.at; if (s <= 0) continue;
          const x = cos(o.a) * (34 * u + o.v * s * 2), y = sin(o.a) * (34 * u + o.v * s) + 75 * u * s * s;
          gem(g, x, y, o.size * min(1, s * 8) * leave(s, 0.5, 0.35), o.n, o.a + o.turn * s, o.color);
        }
        g.globalAlpha = 1 - K.span(t, 1.95, 2.25);
        if (out > inner + 1) {
          const k = out / R, open = inner / k, wide = R - open; paint(t, open);
          for (let i = 0; i < 16; i++) {                                  // only the part outside the hole, that is much faster
            g.save(); g.rotate(turn + ceil(i / 2) * 2 * W); g.scale(k, i % 2 ? -k : k);
            g.drawImage(pane, open * zoom, 0, wide * zoom, pane.height, open, -3, wide, pane.height / zoom); g.restore();
          }
        }
        for (const [r, w] of [[out, 2.4], [inner, 1.6]]) {                // two golden rims with pearls
          const rim = new Path2D(); rim.arc(0, 0, r, 0, TAU); tube(g, rim, w * u * (1 + rush), '#ffc53a');
        }
        for (let i = 0; i < 16; i++) K.ball(g, cos(turn + i * W) * out, sin(turn + i * W) * out, 1.7 * u * (1 + rush), i % 2 ? '#ffffff' : '#ff4d6d');
      };
    },
  });
  /** a cut glass gem with n corners: every facet catches a different amount of light */
  function gem(g, x, y, r, n, rot, color) {
    if (r <= 0) return;
    g.fillStyle = color; K.poly(g, x, y, r, n, rot + PI / 2); g.fill();
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * TAU, b = a + TAU / n;
      g.fillStyle = K.shade(color, 0.34 * cos((a + b) / 2 + PI / 4) - 0.04);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * r, y + sin(a) * r); g.lineTo(x + cos(b) * r, y + sin(b) * r); g.fill();
    }
    g.fillStyle = K.shade(color, 0.42); K.poly(g, x, y, r * 0.48, n, rot + PI / 2); g.fill();
  }

  // Glowing pens draw a mandala line by line around the letter, colour floods the petals, then they all fly apart
  FX.add({
    name: 'mandala-draw', sfx: 'harp', time: 2.1,
    make(c) {
      const u = c.u, R = 48 * u, n = K.pick([10, 12, 12, 14]), way = K.pick([-1, 1]), dusk = evening(c, 1.5);
      const col = K.pick([
        ['#ff4d6d', '#ff8c1a', '#ffd23f', '#8b4dff', '#2fd3e8'], ['#2fd3e8', '#4f9dff', '#ff7ac6', '#ff4d6d', '#ffd23f'],
        ['#ffd23f', '#ff7ac6', '#ff4d6d', '#4f9dff', '#6be36b'], ['#ff7ac6', '#8b4dff', '#4f9dff', '#2fd3e8', '#ffd23f'],
      ]);
      /** a row of n petals from radius a to b, `wide` times as wide as there is room; tip: 0 round .. 1 pointed; turn: 0.5 = into the gaps */
      const row = (a, b, wide, tip, turn, color, draw, fill) => {
        const w = wide * sin(PI / n) * R, pts = list(25, (i) => {         // around one petal: [outwards, sideways], number 12 is its tip
          const f = (i <= 12 ? i : 24 - i) / 12, y = w * sin(PI * f ** (1 + 0.25 * tip)) * (1 - 0.3 * tip * f * f);
          return [K.lerp(a, b, K.lerp((1 - cos(PI * f)) / 2, f, tip)) * R, i <= 12 ? y : -y];
        });
        const paint = radial(a * R, b * R, [K.shade(color, -0.5), K.shade(color, -0.08), K.shade(color, 0.2)]);
        return { pts, turn, color, paint, draw, fill };                   // draw, fill: the seconds when the pen and the colour start
      };
      const rows = [                                                      // from the back to the front
        row(0.68, 1, 0.92, 0, 0.5, col[4], 0.54, 0.94),
        row(0.42, 0.98, 0.84, 1, 0, col[3], 0.38, 0.83),
        row(0.4, 0.76, 0.72, 1, 0.5, col[2], 0.23, 0.72),
        row(0.36, 0.6, 0.62, 0.7, 0, col[1], 0.08, 0.61),
        row(0.35, 0.46, 0.44, 0, 0.5, col[0], -0.12, 0.5),
      ];
      /** all petals of a row as one path: their size, the last point the pen has reached, how far they moved away from the middle */
      const petals = (o, size, end, out) => {
        const path = new Path2D(), base = o.pts[0][0];
        for (let i = 0; i < n; i++) {
          const w = (i + o.turn) / n * TAU, cw = cos(w), sw = sin(w);
          for (let j = 0; j <= end; j++) {
            const x = base + (o.pts[j][0] - base) * size + out, y = o.pts[j][1] * size;
            path[j ? 'lineTo' : 'moveTo'](x * cw - y * sw, x * sw + y * cw);
          }
        }
        return path;
      };
      return (g, t) => {
        dusk(g, t);
        const bloom = 1 + 0.07 * sin(PI * K.span(t, 1.02, 1.3));          // ta-da, finished!
        g.translate(c.x, c.y); g.scale(bloom, bloom);
        g.rotate(way * (0.5 * K.ease.sine(t / 2.1) + 0.6 * K.ease.in(K.span(t, 1.15, 2.1))));
        rows.forEach((o, i) => {
          const away = K.span(t, 1.36 - i * 0.07, 1.96 - i * 0.07), size = K.ease.back(1 - away), out = 34 * u * K.ease.in(away);
          const pen = 24 * K.ease.sine(K.span(t, o.draw, o.draw + 0.46)), full = grow(t, o.fill, 0.4) * size, long = o.pts[12][0] - o.pts[0][0];
          if (full > 0.02) {
            g.fillStyle = o.paint; g.fill(petals(o, full, 24, out));
            g.fillStyle = K.shade(o.color, 0.42); g.fill(petals(o, full * 0.36, 24, out + 0.44 * full * long));
          }
          if (pen <= 0 || size < 0.02) return;
          const line = petals(o, size, pen, out);
          g.lineWidth = 2.6 * u; g.strokeStyle = K.shade(o.color, -0.35); g.stroke(line);
          g.lineWidth = 1.3 * u; g.strokeStyle = '#fff3cf'; g.stroke(line);
          if (pen < 24) for (let j = 0; j < n; j++) {
            const w = (j + o.turn) / n * TAU, [px, py] = o.pts[floor(pen)], x = px * cos(w) - py * sin(w), y = px * sin(w) + py * cos(w);
            K.glow(g, x, y, 7 * u, o.color); g.fillStyle = '#fff'; K.circle(g, x, y, 1.3 * u); g.fill();
          }
        });
      };
    },
  });

  // A plastic wheel rolls around a toothed ring; the glowing pen on its arm draws a spirograph that lights up when it is finished
  FX.add({
    name: 'spirograph', sfx: 'twirl', time: 2.3,
    make(c) {
      const [loops, laps, arm] = K.pick([[7, 4, 1.4], [9, 4, 1.5], [9, 4, 1.35], [11, 4, 1.6]]);         // arm 1 = the pen sits on the edge of the wheel
      const u = c.u, k = laps / loops, R = 48 * u / (1 + k + arm * k), start = K.rand(0, TAU), hue = c.hue, END = 1.3, dusk = evening(c, 2.1);
      /** s = 0..1 along the curve: [pen x, pen y, where the wheel is, how far it has turned] */
      const pen = (s) => {
        const a = start + s * laps * TAU, b = start + s * (loops + laps) * TAU;
        return [((1 + k) * cos(a) + arm * k * cos(b)) * R, ((1 + k) * sin(a) + arm * k * sin(b)) * R, a, b];
      };
      const parts = 66, curve = list(parts * 6 + 1, (i) => pen(i / parts / 6)), whole = new Path2D();
      for (const [x, y] of curve) whole.lineTo(x, y);
      const paint = radial(R * (1 + k - arm * k), 48 * u, K.pick([['#ff4d9d', '#ff8c1a', '#ffd23f'], ['#2fd3e8', '#4f7dff', '#b04dff'], ['#ffd23f', '#ff7ac6', '#8b4dff']]));
      const sparks = c.many(34, (i) => {                                  // they fall from the pen when it passes
        const s = (i + 0.5) / 34, a = K.rand(0, TAU), v = K.rand(6, 16) * u, [x, y] = pen(s);
        return { s, x, y, at: END * (1 - (1 - s) ** (1 / 1.4)), vx: cos(a) * v, vy: sin(a) * v, r: K.rand(1.6, 2.8) * u };
      });
      const teeth = (g, r, n) => {
        const step = PI * r / n; g.save(); g.setLineDash([step, step]); g.lineCap = 'butt'; K.circle(g, 0, 0, r); g.stroke(); g.restore();
      };
      const drawWheel = (g, r) => {                                       // see-through, with two spokes and the arm for the pen
        g.fillStyle = 'rgba(255,90,140,.45)'; K.circle(g, 0, 0, r * 0.95); g.fill();
        g.lineWidth = 2 * u; g.strokeStyle = '#e8336a'; teeth(g, r * 0.98, laps * 6);
        g.lineWidth = 1.7 * u; g.strokeStyle = '#ff7aa2'; K.circle(g, 0, 0, r * 0.84); g.stroke();
        const spoke = (a, len) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a) * len, sin(a) * len); g.stroke(); };
        spoke(TAU / 3, r * 0.8); spoke(TAU * 2 / 3, r * 0.8);
        g.lineWidth = 3 * u; g.strokeStyle = '#e8336a'; spoke(0, arm * r);
        g.lineWidth = 1.5 * u; g.strokeStyle = '#ffc2d4'; spoke(0, arm * r);
      };
      return (g, t) => {
        const head = 1 - (1 - K.span(t, -0.02, END)) ** 1.4, [px, py, a, b] = pen(head), n = head * parts * 6;
        const toy = grow(t, -0.08, 0.3) * leave(t, END, 0.3), lit = K.span(t, END, END + 0.12), off = K.ease.in(K.span(t, 1.45, 2.15));
        dusk(g, t); g.translate(c.x, c.y); g.rotate(2.4 * off);
        if (toy > 0) {                                                    // the ring around the letter, its teeth look outwards
          const ring = new Path2D(); ring.arc(0, 0, R * 0.92 * toy, 0, TAU);
          g.lineWidth = 2.2 * u * toy; g.strokeStyle = '#2f6fd0'; teeth(g, R * 0.98 * toy, loops * 6); tube(g, ring, 3 * u * toy, '#4f9dff');
        }

        g.save(); const size = 1 + 0.1 * sin(PI * K.span(t, END, END + 0.3)) + 0.9 * off; g.scale(size, size);
        if (lit > 0) { g.globalAlpha = 0.85 * lit * (1 - off); g.fillStyle = paint; g.fill(whole, 'evenodd'); }
        // the curve, piece by piece, each a little further round the colour circle: glow, colour, bright heart
        for (const [wide, tone, alpha] of [[4, 55, 0.3], [1.7, 60, 1], [0.6, 92, 1]]) {
          g.lineWidth = wide * u; g.globalAlpha = alpha * (1 - off); g.globalCompositeOperation = alpha < 1 ? 'lighter' : 'source-over';
          for (let i = 0; i * 6 < n; i++) {
            g.strokeStyle = K.hsl(hue + i / parts * 720, 96, tone); g.beginPath();
            for (let j = i * 6; j <= min(n, i * 6 + 6); j++) g.lineTo(curve[j][0], curve[j][1]);
            if (n < i * 6 + 6) g.lineTo(px, py);
            g.stroke();
          }
        }
        g.restore();

        for (const o of sparks) {
          const s = t - o.at; if (s < 0 || s > 0.7) continue;
          g.fillStyle = K.hsl(hue + o.s * 720, 96, 75);
          K.star(g, o.x + o.vx * s, o.y + o.vy * s + 30 * u * s * s, o.r * (1 - s / 0.7), 4, 0.35, s * 5); g.fill();
        }
        if (toy > 0) { g.save(); g.translate((1 + k) * R * cos(a), (1 + k) * R * sin(a)); g.rotate(b); drawWheel(g, k * R * toy); g.restore(); }
        const shine = 1 - K.span(t, END, END + 0.2); if (shine <= 0) return;
        K.glow(g, px, py, 10 * u, '#ffffff', shine); K.glow(g, px, py, 18 * u, K.hsl(round((hue + head * 720) / 30) * 30, 96, 60), shine * 0.8);
        g.globalAlpha = shine; g.fillStyle = '#fff'; K.circle(g, px, py, 1.9 * u); g.fill();
      };
    },
  });

  // Toy blocks with the typed letter burst out of it, tumble in perspective, bounce on the floor and pop into stars
  FX.add({
    name: 'cube-burst', sfx: 'pops', time: 2.3, hide: 0.7,
    make(c) {
      const u = c.u, FAR = 110 * u, ground = c.floor - c.y, n = 13, colors = K.shuffle(TOY), order = K.shuffle(list(n, (i) => i));
      const blocks = list(n, (i) => {
        const a = (i + K.rand(0.1, 0.9)) / n * TAU;                       // where it flies, seen from above
        return {
          color: colors[i % 7], h: K.rand(4.8, 7) * u, x0: K.rand(-0.15, 0.15) * c.s, y0: K.rand(-0.1, 0.2) * c.s,
          vx: cos(a) * K.rand(55, 125) * u, vz: sin(a) * K.rand(30, 58) * u, up: K.rand(64, 138) * u, soft: K.rand(0.42, 0.55),
          ax: K.rand(0, TAU), ay: K.rand(0, TAU), az: K.rand(0, TAU), spinX: K.rand(-5, 5), spinY: K.rand(-5, 5),
          pop: 1.42 + order[i] * 0.045,
        };
      });
      const see = (x, y, z) => { const p = K.p3(x, y, z, FAR); return [c.x + p[0], c.y + p[1], p[2]]; };
      return (g, t) => {
        K.glow(g, c.x, c.y, c.s * (0.7 + t * 2), '#ffe28a', 0.9 * (1 - K.span(t, 0, 0.45)));
        const way = (1 - exp(-1.1 * t)) / 1.1;                            // the air slows them down
        for (const b of blocks) {
          const high = hop(t, ground - b.y0 - b.h, b.up, 210 * u, b.soft).y;
          b.x = b.x0 + b.vx * way; b.y = ground - b.h - high; b.z = b.vz * way; b.size = b.h * min(1, 0.35 + t * 7) * leave(t, b.pop, 0.2);
          const [x, y, k] = see(b.x, ground, b.z); shadow(g, x, y, b.size * 1.5 * k, 0.4 * K.clamp(1 - high / (45 * u)));
        }
        if (t < 0.7) jelly(g, c, t, -0.3);
        blocks.sort((a, b) => a.z - b.z).forEach((b) => {
          if (b.size > 0) drawBlock(g, c.ch, b, t, see, FAR);
          const s = (t - b.pop - 0.12) / 0.38; if (s <= 0 || s >= 1) return;
          const [x, y, k] = see(b.x, b.y, b.z), d = b.h * (0.6 + 2.6 * K.ease.out(s)) * k;
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU + b.ax; g.fillStyle = i % 2 ? K.shade(b.color, 0.55) : b.color;
            K.star(g, x + cos(a) * d, y + sin(a) * d, b.h * 0.62 * (1 - s) * k, 5, 0.5, a + s * 4); g.fill();
          }
        });
      };
    },
  });
  /** one toy block in perspective: coloured frame, cream panel, and on it the letter, a star or a heart; see() turns x y z into screen x y */
  function drawBlock(g, ch, b, t, see, FAR) {
    const h = b.size, slow = t < 1 ? t : 1 + (t - 1) * 0.6, ax = b.ax + b.spinX * slow, ay = b.ay + b.spinY * slow;
    const sx = sin(ax), cx = cos(ax), sy = sin(ay), cy = cos(ay), sz = sin(b.az), cz = cos(b.az);
    // the directions of its three edges after all the turning
    const edges = [[cy, 0, -sy], [sx * sy, cx, sx * cy], [cx * sy, -sx, cx * cy]].map(([x, y, z]) => [x * cz - y * sz, x * sz + y * cz, z]);
    for (let i = 0; i < 3; i++) for (const side of [1, -1]) {
      const n = edges[i].map((v) => v * side), p = edges[(i + 1) % 3], q = edges[(i + 2) % 3];
      if (n[2] * (FAR - b.z) - n[0] * b.x - n[1] * b.y < h) continue;     // this side looks away from us
      const at = (x, y) => see(b.x + (n[0] + p[0] * x + q[0] * y) * h, b.y + (n[1] + p[1] * x + q[1] * y) * h, b.z + (n[2] + p[2] * x + q[2] * y) * h);
      const square = (size, line, color) => {
        g.beginPath(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const s = at(x * size, y * size); g.lineTo(s[0], s[1]); }
        g.closePath(); g.fillStyle = g.strokeStyle = color; g.lineWidth = h * line; g.fill(); g.stroke();
      };
      const tone = K.lerp(-0.5, 0.12, K.clamp(0.5 + 0.55 * (n[0] * 0.45 - n[1] * 0.7 + n[2] * 0.5)));    // the light comes from the upper right
      square(0.86, 0.28, K.shade(b.color, tone)); square(0.62, 0.16, K.shade('#fff4dc', min(0, tone * 0.8)));
      // the picture is 200 wide and gets stretched along two edges of the square (and never mirrored)
      const m = at(0, 0), e = at(1, 0), f = at(0, 1), ex = (e[0] - m[0]) / 100, ey = (e[1] - m[1]) / 100, fx = (f[0] - m[0]) / 100, fy = (f[1] - m[1]) / 100;
      const flip = ex * fy - ey * fx < 0 ? -1 : 1;
      g.save(); g.transform(ex * flip, ey * flip, fx, fy, m[0], m[1]); g.fillStyle = K.shade(b.color, min(0, tone) - 0.05);
      if (i === 2) { g.font = K.font(130); g.textAlign = 'center'; g.fillText(ch, 0, 46); }
      else { if (i) K.star(g, 0, 4, 56, 5, 0.5); else K.heart(g, 0, 0, 46); g.fill(); }
      g.restore();
    }
  }

  // Thick coloured rings jump out of the letter one after the other, wobble like jelly and roll away over the edges
  FX.add({
    name: 'ring-waves', sfx: 'boings', time: 2.1, hide: 0.8, big: true,
    make(c) {
      const u = c.u, n = 5, first = K.int(0, 6);
      const rings = list(n, (i) => ({
        r: (20 + 10.5 * i) * u, start: (n - 1 - i) * 0.09 - 0.02, color: TOY[(i + first) % 7],
        waves: K.int(4, 6), a: K.rand(0, TAU), way: i % 2 ? 1 : -1,
      }));
      return (g, t) => {
        if (t < 0.8) jelly(g, c, t, 0.32);
        g.translate(c.x, c.y); g.globalAlpha = 1 - K.span(t, 1.9, 2.08);
        for (const o of rings) {
          const s = t - o.start, away = max(0, t - 1.05 - o.start * 0.4); if (s <= 0) continue;
          const r = o.r * spring(s, 8.5, 4.6) + 190 * u * away * away, w = 7.4 * u * min(1, 0.35 + s * 5) * (1 - 0.3 * min(1, away));
          const wobble = min(r * 0.15, 5 * u) * exp(-2.4 * s) * cos(s * 22), edge = (a) => r + wobble * sin(o.waves * a + o.a), ring = new Path2D();
          for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; ring.lineTo(cos(a) * edge(a), sin(a) * edge(a)); }
          ring.closePath(); tube(g, ring, w, o.color);
          for (let i = 0; i < 4; i++) {                                   // white beads run along it
            const a = o.a + i / 4 * TAU + o.way * (t * 1.7 + 0.3); K.ball(g, cos(a) * edge(a), sin(a) * edge(a), w * 0.62, '#ffffff');
          }
        }
      };
    },
  });

  // A carpet of paper triangles flips over in a wave from the letter to the edges (warm side) and comes back (cool side)
  FX.add({
    name: 'triangle-flip', sfx: 'whooshes', time: 2.2, big: true,
    make(c) {
      const side = max(11.5 * c.u, sqrt(c.W * c.H / 150)), high = side * sqrt(3) / 2, R = side / sqrt(3) * 0.96, tiles = [];
      const far = 0.8 * hypot(max(c.x, c.W - c.x), max(c.y, c.H - c.y));
      for (let r = -ceil(c.y / high) - 1; (r - 1) * high < c.H - c.y; r++) for (let q = -ceil(c.x / side * 2) - 1; (q / 2 - 1) * side < c.W - c.x; q++) {
        const up = (r + q) % 2 === 0, x = q * side / 2, y = (r + (up ? 1 / 6 : -1 / 6)) * high, a = atan2(y, x);
        // it turns around that one of its three middle lines that lies across the wave, so it always lands in its own place
        const line = [PI / 6, PI / 2, PI * 5 / 6].sort((m, n) => abs(cos(m - a)) - abs(cos(n - a)))[0] - PI / 2, turn = cos(line - a) < 0 ? line + PI : line;
        tiles.push({ x, y, up, dist: min(1, hypot(x, y) / far), nx: cos(turn), ny: sin(turn), light: K.rand(-5, 5) + (up ? 4 : -4), late: K.rand(0, 0.06) });
      }
      const LIFE = 0.5, turning = (s) => { const k = 2 * s / LIFE - 1; return PI / 2 * (0.3 * k + 0.7 * k ** 3); };       // slow while we see its face
      return (g, t) => {
        g.translate(c.x, c.y); K.glow(g, 0, 0, c.s * 1.2, '#ffd23f', 0.8 * (1 - K.span(t, 0, 0.35)));
        for (const o of tiles) {
          const out = t + 0.12 - o.dist * 0.6 - o.late, back = t - 1.02 - (1 - o.dist) * 0.55 - o.late, warm = out > 0 && out < LIFE;
          if (!warm && !(back > 0 && back < LIFE)) continue;
          const w = turning(warm ? out : back), cw = cos(w), sw = sin(w) * (warm ? 1 : -1);
          g.beginPath();
          for (let i = 0; i < 3; i++) {                                   // along: how far a corner is from the line it turns around
            const v = (o.up ? -PI / 2 : PI / 2) + i / 3 * TAU, x = cos(v) * R, y = sin(v) * R, along = x * o.nx + y * o.ny, across = y * o.nx - x * o.ny;
            const near = 1 + along * sw / (side * 2.6);
            g.lineTo(o.x + (along * cw * o.nx - across * o.ny) * near, o.y + (along * cw * o.ny + across * o.nx) * near);
          }
          const light = 61 + o.light - 22 * (1 - cw) + 11 * sw * (o.nx - o.ny);
          g.fillStyle = warm ? K.hsl(50 - o.dist * 82, 96, light) : K.hsl(272 - o.dist * 112, 88, light + 2); g.fill();
        }
      };
    },
  });

  // Honeycomb cells full of honey shoot up around the letter and sink again, twice: a big wave and a small one behind it
  FX.add({
    name: 'hex-wave', sfx: 'tiles', time: 2, big: true,
    make(c) {
      const u = c.u, r = max(6.6 * u, sqrt(c.W * c.H / 320)), flat = 0.62, dx = r * 1.5, dy = r * sqrt(3) * flat, mid = c.floor - 9 * u, cells = [];
      const far = hypot(max(c.x, c.W - c.x), max(c.y, c.H - c.y) / flat);
      for (let q = floor(-c.x / dx) - 1; (q - 1) * dx < c.W - c.x; q++) for (let i = floor(-mid / dy) - 1; (i - 3) * dy < c.H - mid; i++) {
        const x = q * dx, y = (i + abs(q) % 2 / 2) * dy;
        cells.push({ x, y, dist: hypot(x, y / flat) / far, honey: K.pick(['#ff9d1a', '#ffb01f', '#ff8a14', '#ffb93a']), late: K.rand(0, 0.03) });
      }
      cells.sort((a, b) => a.y - b.y);
      const corner = list(6, (i) => [cos(i / 6 * TAU), sin(i / 6 * TAU) * flat]);
      const BIG = 0.52, END = 0.94;                                       // the big wave ends here, the small one there
      return (g, t) => {
        g.translate(c.x, mid);
        for (const o of cells) {
          const s = (t - o.dist * 1.05 - o.late + 0.08) * 1.15; if (s <= 0 || s >= END) continue;
          const shut = 0.3 + 0.7 * K.ease.sine(1 - K.span(s, 0.42, 0.56));                               // between the waves it is small
          const size = s < 0.56 ? min(grow(s, 0, 0.2), shut) : 0.3 + 0.62 * sin(PI * K.span(s, 0.56, END)) - 0.3 * K.span(s, 0.8, END);
          const q = r * size * 0.97, h = u * (s < BIG ? 17 * sin(PI * K.ease.out(s / BIG) ** 0.9) : 8 * sin(PI * K.span(s, BIG, END))), top = o.y - h;
          if (q < 1) continue;
          if (h > 0) for (const [i, tone] of [[0, -0.18], [1, -0.36], [2, -0.54]]) {                      // three walls, the left one in the shade
            const [ax, ay] = corner[i], [bx, by] = corner[i + 1];
            g.fillStyle = K.shade('#ff9a1f', tone); g.beginPath();
            g.moveTo(o.x + ax * q, top + ay * q); g.lineTo(o.x + bx * q, top + by * q); g.lineTo(o.x + bx * q, o.y + by * q); g.lineTo(o.x + ax * q, o.y + ay * q); g.fill();
          }
          for (const [k, color, low] of [[1, '#ffe07a', 0], [0.78, K.shade(o.honey, -0.12), 0], [0.7, o.honey, 0.05]]) {
            g.fillStyle = color; g.beginPath(); for (const [x, y] of corner) g.lineTo(o.x + x * q * k, top + (y * k + low) * q); g.fill();
          }
          g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(o.x + q * 0.26, top - q * 0.12, q * 0.2, q * 0.09, -0.4, 0, TAU); g.fill();
        }
      };
    },
  });

  // A grid of glossy dots: rainbow waves run out of the letter, the dots swell, change colour and shrink again
  FX.add({
    name: 'dot-wave', sfx: 'bubbles', time: 2.3, big: true,
    make(c) {
      const gap = max(8 * c.u, sqrt(c.W * c.H / 215)), dy = gap * 0.866, dots = [];
      const far = hypot(max(c.x, c.W - c.x), max(c.y, c.H - c.y)) / gap;                                  // all distances are counted in gaps
      for (let j = floor(-c.y / dy); (j - 1) * dy < c.H - c.y; j++) for (let i = floor(-c.x / gap) - 1; (i - 1) * gap < c.W - c.x; i++) {
        const x = (i + abs(j) % 2 / 2) * gap, y = j * dy; dots.push({ x, y, d: hypot(x, y) / gap, a: atan2(y, x) });
      }
      return (g, t) => {
        g.translate(c.x, c.y);
        const front = 1.4 + t * (far + 1) / 0.95, rear = K.span(t, 1.25, 2.3) ** 1.3 * (far + 3) - 1;       // the pattern lives between these two circles
        for (const o of dots) {
          const s = front - o.d, size = min(grow(s, 0, 2.2), K.clamp((o.d - rear) / 2)); if (s <= 0 || size <= 0) continue;
          const wave = 0.5 + 0.5 * sin(s * 1.25 - 1.2), push = gap * 0.3 * (wave - 0.5);                    // big dots move a little outwards
          const color = K.hsl(round((52 - s * 21) / 12) * 12, 96, 60);
          K.ball(g, o.x + cos(o.a) * push, o.y + sin(o.a) * push, gap * size * (0.13 + 0.44 * wave ** 1.5), color);
        }
      };
    },
  });

  // A turning double helix of beads with coloured rungs grows out of the letter to both sides and rolls off the stage
  FX.add({
    name: 'double-helix', sfx: 'harp', time: 2.4,
    make(c) {
      const u = c.u, FAR = 100 * u, gap = max(6.4 * u, c.W / 32), way = K.pick([-1, 1]), dusk = evening(c, 2), steps = [];
      const strands = K.pick([['#ff4d6d', '#4f9dff'], ['#ff7ac6', '#2fd3e8'], ['#ff8c1a', '#8b5dff']]);
      const halves = [['#ffd23f', '#6be36b'], ['#ff8c1a', '#2fd3e8'], ['#6be36b', '#ff7ac6']];            // every rung has two colours
      for (let i = -ceil(c.x / gap) - 1; (i - 2) * gap < c.W - c.x; i++) {
        steps.push({ x: i * gap, side: i < 0 ? -1 : 1, start: abs(i) * gap / u * 0.0062 - 0.05, colors: halves[abs(i) % 3] });
      }
      return (g, t) => {
        dusk(g, t); g.translate(c.x, c.y - 1.5 * u); K.glow(g, 0, 0, c.s, '#fff0b0', 1 - K.span(t, 0, 0.4));
        const slide = 210 * u * K.span(t, 1.35, 2.4) ** 2.4, spin = way * (t * 4.2 + 1.4 * K.ease.in(K.span(t, 1.2, 2.4))), beads = [], rungs = [];
        for (const o of steps) {
          const size = grow(t, o.start, 0.32), open = 17.5 * u * spring(t - o.start, 9, 5); if (size <= 0) continue;
          const sway = 3.2 * u * sin(o.x / u * 0.045 - t * 4) * K.span(t, 0, 0.5);
          const ends = strands.map((color, n) => {                        // one bead above, one below, turning around each other
            const a = spin + o.x / u * 0.062 + n * PI, near = cos(a), [x, y, k] = K.p3(o.x + o.side * slide, open * sin(a) + sway, open * near, FAR);
            return { x, y, near, k: k * size, color: K.shade(color, [-0.36, -0.22, -0.1, 0][floor((near + 1) * 1.99)]) };
          });
          beads.push(...ends); rungs.push({ ends, colors: o.colors });
        }
        const bead = (e) => K.ball(g, e.x, e.y, 3.9 * u * e.k, e.color);
        beads.filter((e) => e.near < 0).forEach(bead);
        for (const { ends, colors } of rungs) ends.forEach((e, n) => {
          const half = new Path2D(); half.moveTo((ends[0].x + ends[1].x) / 2, (ends[0].y + ends[1].y) / 2); half.lineTo(e.x, e.y);
          tube(g, half, 2.9 * u * e.k, colors[n]);
        });
        beads.filter((e) => e.near >= 0).forEach(bead);
      };
    },
  });

  // The letter turns into chunky pixels, bursts, rains down into a colourful heap on the stage and builds itself up again
  FX.add({
    name: 'pixel-burst', sfx: 'pops', time: 2.4, hide: 2.15,
    make(c) {
      const u = c.u, q = c.s * 0.0885, Q = q * 1.35, ground = c.floor + 4 * u, G = 300 * u, bits = [], heap = {};         // a pixel is q wide in the letter, Q in the heap
      const BURST = 0.12, HOME = 1.3, DONE = 1.9;                         // it bursts, the first pixels fly home, the letter is back
      (PIXELS[c.ch] || PIXELS.X).split(' ').forEach((row, j) => [...row].forEach((dot, i) => {
        if (dot === '#') bits.push({
          x0: c.x + (i - 3) * q, y0: c.y + (j - 3.5) * q, tone: j < 2 ? 0 : j < 5 ? 1 : 2, color: K.pick(TOY), wait: (7 - j) * 0.03 + K.rand(0, 0.1),
          fly: K.rand(0.62, 1), out: K.rand(12, 30) * u, near: K.rand(0.2, 2), turns: K.pick([-3, -2, -1, 1, 2, 3]),
        });
      }));
      bits.sort((a, b) => a.fly - b.fly).forEach((o) => {                 // who lands first lies at the bottom: always take the lowest of three columns
        const high = (n) => heap[n] || 0, col = list(3, () => round((o.x0 - c.x) / q + K.rand(-7.5, 7.5))).sort((a, b) => high(a) - high(b))[0];
        o.x1 = c.x + col * Q * 1.02; o.y1 = ground - (high(col) + 0.5) * Q * 1.01; heap[col] = high(col) + 1;
        const a = atan2(o.y0 - c.y, o.x0 - c.x); o.dx = cos(a) * o.out; o.dy = sin(a) * o.out * 0.7;
      });
      bits.sort((a, b) => b.x0 - a.x0 || a.y0 - b.y0);
      /** where a pixel is and how it looks: in the letter, in the air, in the heap or on its way home */
      const look = (o, t) => {
        const s = t - BURST, land = s - o.fly;
        if (s <= 0) return { x: o.x0, y: o.y0, size: q * (0.86 + 0.14 * K.span(t, 0, 0.06) + 0.12 * K.span(t, 0.06, BURST)), flip: 1, tall: 1, rot: 0, color: c.color };
        if (land < 0) {                                                   // up, towards us and down again, turning over on the way
          const k = s / o.fly, puff = sin(PI * k ** 0.6), v = (o.y1 - o.y0 - G * o.fly ** 2 / 2) / o.fly;
          return {
            x: K.lerp(o.x0, o.x1, k) + o.dx * puff, y: o.y0 + v * s + G * s * s / 2 + o.dy * puff, size: K.lerp(q, Q, k) * (1 + o.near * sin(PI * min(1, k * 1.05))),
            flip: cos(PI * k * 3), tall: 1, rot: o.turns * PI / 2 * (1 - k), color: k > 1 / 6 ? o.color : c.color,
          };
        }
        const k = K.ease.inOut(K.span(t, HOME + o.wait, HOME + o.wait + 0.42)), squash = 0.35 * exp(-11 * land) * cos(30 * land);
        return {
          x: K.lerp(o.x1, o.x0, k), y: K.lerp(o.y1 + Q * squash / 2, o.y0, k) - 14 * u * sin(PI * k), size: K.lerp(Q, q, k) * (1 + 0.5 * sin(PI * k)),
          flip: (1 + squash) * cos(PI * k), tall: 1 - squash, rot: 0, color: k < 0.5 ? o.color : c.color,
        };
      };
      return (g, t) => {
        const s = t - BURST, ping = t - DONE;
        K.glow(g, c.x, c.y, c.s * (0.7 + t), '#fff3c4', 0.9 * (1 - K.span(t, 0.05, 0.6)));
        if (s > 0 && ping < 0) for (const o of bits) {
          shadow(g, K.lerp(o.x0, o.x1, min(1, s / o.fly)), ground + 0.5 * u, Q * 0.8, 0.2 * K.span(s, 0.2, o.fly) * (1 - K.span(t, HOME, HOME + 0.4)));
        }
        if (ping < 0.02) for (const o of bits) {
          const p = look(o, t), w = p.size * 1.5;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(abs(p.flip) + 0.02, p.tall);
          g.drawImage(brick(p.color), o.tone * 48, 0, 48, 48, -w / 2, -w / 2, w, w); g.restore();
        }
        if (ping <= 0) return;                                            // ping: the real letter is back
        const k = 0.2 * exp(-13 * ping) * cos(ping * 28); if (t < 2.15) K.letter(g, c.ch, c.x, c.y, c.s, c.color, { sx: 1 + k, sy: 1 + k });
        K.glow(g, c.x, c.y, c.s * (0.7 + ping * 1.6), '#fff3c4', 0.95 * (1 - K.span(ping, 0, 0.45)));
      };
    },
  });
  const bricks = {};
  /** three little bricks of one colour in a row (light, normal, dark), each 48 px wide with its shady sides; painted only once */
  function brick(color) {
    if (bricks[color]) return bricks[color];
    const art = bricks[color] = document.createElement('canvas'), q = art.getContext('2d'); art.width = 144; art.height = 48;
    [0.3, 0.06, -0.1].forEach((tone, i) => {
      const part = (light, ...p) => { q.fillStyle = K.shade(color, tone + light); q.beginPath(); for (const [x, y] of p) q.lineTo(i * 48 + 8 + x, 8 + y); q.fill(); };
      part(-0.5, [0, 0], [0, 32], [32, 32], [26, 38], [-6, 38], [-6, 6]);                                // the thickness: we look from the upper right
      part(0, [0, 0], [32, 0], [32, 32], [0, 32]);
      part(0.35, [0, 0], [32, 0], [32, 32], [27, 27], [27, 5], [5, 5]); part(-0.22, [0, 0], [5, 5], [5, 27], [27, 27], [32, 32], [0, 32]);
    });
    return art;
  }
  /** the capital letters as 8 rows of 7 pixels */
  const PIXELS = {
    A: '..###.. .#####. ##...## ##...## ####### ####### ##...## ##...##', B: '######. ##...## ##...## ######. ##...## ##...## ####### ######.',
    C: '.#####. ####### ##...## ##..... ##..... ##...## ####### .#####.', D: '#####.. ######. ##..### ##...## ##...## ##..### ######. #####..',
    E: '####### ####### ##..... ######. ######. ##..... ####### #######', F: '####### ####### ##..... ######. ######. ##..... ##..... ##.....',
    G: '.#####. ####### ##..... ##..### ##..### ##...## ####### .#####.', H: '##...## ##...## ##...## ####### ####### ##...## ##...## ##...##',
    I: '..###.. ..###.. ..###.. ..###.. ..###.. ..###.. ..###.. ..###..', J: '.....## .....## .....## .....## .....## ##...## ####### .#####.',
    K: '##...## ##..### ##.###. #####.. #####.. ##.###. ##..### ##...##', L: '##..... ##..... ##..... ##..... ##..... ##..... ####### #######',
    M: '##...## ###.### ####### ####### ##.#.## ##...## ##...## ##...##', N: '##...## ###..## ####.## ####### ##.#### ##..### ##...## ##...##',
    O: '.#####. ####### ##...## ##...## ##...## ##...## ####### .#####.', P: '######. ####### ##...## ##...## ####### ######. ##..... ##.....',
    Q: '.#####. ####### ##...## ##...## ##.#### ##..### ####### .###.##', R: '######. ####### ##...## ##...## ######. ##.###. ##..### ##...##',
    S: '.###### ####### ##..... ######. .###### .....## ####### ######.', T: '####### ####### ..###.. ..###.. ..###.. ..###.. ..###.. ..###..',
    U: '##...## ##...## ##...## ##...## ##...## ##...## ####### .#####.', V: '##...## ##...## ##...## ##...## ###.### .#####. ..###.. ...#...',
    W: '##...## ##...## ##...## ##.#.## ####### ####### ###.### ##...##', X: '##...## ###.### .#####. ..###.. ..###.. .#####. ###.### ##...##',
    Y: '##...## ##...## ###.### .#####. ..###.. ..###.. ..###.. ..###..', Z: '####### ####### ....### ...###. ..###.. .###... ####### #######',
  };

  // Big coloured hoops, hinged into each other like a gyroscope, whirl around the letter and come to rest as a target
  FX.add({
    name: 'hoops-3d', sfx: 'whooshes', big: true, time: 2.4, hide: 2.2,
    make(c) {
      const u = c.u, FAR = 130 * u, n = 4, colors = K.shuffle(TOY), way = K.pick([-1, 1]);
      const hoops = list(n, (i) => ({ r: (44 - i * 7.6) * u, color: colors[i], turns: (i % 2 ? -1 : 1) * way * K.pick([2, 3, 3]) * PI }));
      const towards = (p, q, a) => p.map((v, i) => v * cos(a) + q[i] * sin(a));                          // the direction p turned towards q
      return (g, t) => {
        g.translate(c.x, c.y); K.glow(g, 0, 0, 46 * u, '#ffe9b0', 0.45 * K.fade(t / 2.4, 0.1, 0.25));
        const things = [], up = 0.1 * sin(PI * K.span(t, 0, 1.9));        // everything goes in here and is drawn from the back to the front
        if (t < 2.2) things.push({ z: 0, draw: () => K.letter(g, c.ch, 0, -20 * up * u, c.s, c.color, { sx: 1 + up, sy: 1 + up }) });
        let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
        hoops.forEach((o, i) => {
          // every hoop turns inside the one around it, alternately around its x and its y axis
          const a = o.turns * (1 - K.span(t, 0, 1.85)) ** 2, late = (n - 1 - i) * 0.05, size = spring(t - late + 0.05, 9, 5.5) * leave(t, 1.8 + late, 0.36);
          if (i % 2) [X, Z] = [towards(X, Z, a), towards(Z, X, -a)]; else [Y, Z] = [towards(Y, Z, a), towards(Z, Y, -a)];
          if (size < 0.02) return;
          const ax = X, ay = Y, at = (w, r) => {                          // the point of the hoop at the angle w: [screen x, screen y, scale, depth]
            const p = ax.map((v, j) => (v * cos(w) + ay[j] * sin(w)) * r * size), s = K.p3(...p, FAR); return [s[0], s[1], s[2] * min(1, size * 1.5) * u, p[2]];
          };
          for (let j = 0; j < 16; j++) {
            const pts = list(8, (m) => at((j + (m - 2) / 3) / 16 * TAU, o.r)), z = (pts[3][3] + pts[4][3]) / 2;
            things.push({ z, draw: () => drawTube(g, pts, o.color, z / o.r * 0.26) });
          }
          if (i) for (const w of i % 2 ? [PI / 2, PI * 1.5] : [0, PI]) {  // the hinges
            const [x, y, k, z] = at(w, o.r + 3.8 * u); things.push({ z, draw: () => K.ball(g, x, y, 2.5 * k, '#ffffff') });
          }
        });
        things.sort((a, b) => a.z - b.z).forEach((o) => o.draw());
      };
    },
  });
  /**
   * A piece of plastic tube through the points [x, y, thickness]; light > 0 makes it brighter.
   * The dark edge is the shortest and the highlight the longest, so that no line shows where two pieces meet.
   */
  function drawTube(g, pts, color, light) {
    const last = pts.length - 1;
    for (const [wide, shift, tone, cut] of [[2.3, 0, -0.5, 2], [1.6, 0.36, -0.08, 1], [0.45, 0.95, 0.5, 0]]) {
      const left = [], right = []; g.beginPath();
      for (let i = cut; i <= last - cut; i++) {
        const [x, y, k] = pts[i], a = pts[max(0, i - 1)], b = pts[min(last, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = wide * k / (hypot(dx, dy) || 1);
        const px = x + shift * k, py = y - shift * k, ahead = (x - a[0]) * (b[0] - x) + (y - a[1]) * (b[1] - y), aside = (x - a[0]) * (b[1] - y) - (y - a[1]) * (b[0] - x);
        left.push([px - dy * m, py + dx * m]); right.unshift([px + dy * m, py - dx * m]);
        if (abs(aside) > ahead * 0.7) { g.moveTo(px + wide * k, py); g.arc(px, py, wide * k, 0, TAU, true); }     // a round corner where it turns sharply
      }
      [...left, ...right].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fillStyle = K.shade(color, K.clamp(tone + light, -0.7, 0.7)); g.fill();
    }
  }

  // Coloured toy gears pop up around the letter and drive each other, tooth by tooth
  FX.add({
    name: 'gears', sfx: 'musicbox', time: 2.5,
    make(c) {
      const u = c.u, M = 2.9 * u, ring = c.s * 0.49, colors = K.shuffle(TOY), gears = [];                 // every gear is M wide per tooth, so all of them fit together
      const add = (teeth, x, y, turn, speed) => gears.push({
        teeth, r: M * teeth / 2, x, y, turn, speed, color: colors[gears.length % 7], start: gears.length * 0.085 - 0.05, path: gearPath(teeth, M, gears.length ? 0 : ring),
      });
      add(16, 0, 0, K.rand(0, 1), K.pick([-1, 1]));                       // the big one around the letter drives the others
      for (let i = 0; i < 260 && gears.length < 9; i++) {
        const p = gears[gears.length < 5 ? 0 : K.int(0, gears.length - 1)], teeth = K.int(7, 13), r = M * teeth / 2, a = K.rand(0, TAU);
        const x = p.x + cos(a) * (p.r + r), y = p.y + sin(a) * (p.r + r), edge = r * 0.6;
        const free = gears.every((q) => q === p || hypot(q.x - x, q.y - y) > q.r + r + M * 1.25), onScreen = c.x + x > edge && c.x + x < c.W - edge && c.y + y > edge && c.y + y < c.H - edge;
        if (!free || !onScreen || abs(y) < r * 0.85 || abs(x) > 60 * u) continue;                       // keep the other letters of the word free
        const tooth = (a - p.turn) * p.teeth / TAU;                       // where two gears touch, a tooth of one has to look into a gap of the other
        add(teeth, x, y, a + PI - (0.5 - tooth) * TAU / teeth, -p.speed * p.teeth / teeth);
      }
      return (g, t) => {
        const w = 2.1 * (t - 0.25 * (1 - exp(-t * 4)));                   // the motor needs a moment to get going
        g.translate(c.x, c.y);
        gears.forEach((o, i) => {
          const k = grow(t, o.start, 0.34) * leave(t, 1.95 + (gears.length - 1 - i) * 0.025, 0.32); if (k <= 0) return;
          for (const [shift, tone] of [[1.5, -0.55], [0.75, -0.42], [0, 0]]) {                            // the same shape three times makes it thick
            g.save(); g.translate(o.x - 0.6 * shift * u, o.y + shift * u); g.rotate(o.turn + o.speed * w); g.scale(k, k);
            g.fillStyle = K.shade(o.color, tone); g.fill(o.path, 'evenodd'); g.restore();
          }
          const rim = i ? o.r - M * 1.45 : (o.r - M + ring) / 2; g.lineWidth = 1.5 * u * k;
          for (const [from, to, tone] of [[0, TAU, 0.32], [-1.35, -0.2, 0.78]]) { g.strokeStyle = K.shade(o.color, tone); g.beginPath(); g.arc(o.x, o.y, rim * k, from, to); g.stroke(); }
          if (i) K.ball(g, o.x, o.y, M * 0.95 * k, '#ffffff');
        });
      };
    },
  });
  /** a gear with its teeth and round holes; ring: the radius of one big hole in the middle instead */
  function gearPath(teeth, M, ring) {
    const path = new Path2D(), r = M * teeth / 2, low = r - M * 0.62, high = r + M * 0.55;
    const hole = (x, y, size) => { path.moveTo(x + size, y); path.arc(x, y, size, 0, TAU); };
    for (let i = 0; i < teeth; i++) for (const [k, q] of [[-0.29, low], [-0.15, high], [0.15, high], [0.29, low]]) { const a = (i + k) / teeth * TAU; path.lineTo(cos(a) * q, sin(a) * q); }
    path.closePath();
    if (ring) { hole(0, 0, ring); return path; }
    const n = teeth > 9 ? 5 : 4, inner = M * 0.95, outer = r - M * 1.45, at = (inner + outer) / 2, size = min((outer - inner) / 2 - 0.12 * M, at * sin(PI / n) * 0.8);
    if (size > 0.3 * M) for (let i = 0; i < n; i++) hole(cos(i / n * TAU) * at, sin(i / n * TAU) * at, size);
    return path;
  }

  // A huge swirl lollipop springs up behind the letter, turns, and its stripes wind themselves up into the middle
  FX.add({
    name: 'giant-swirl', sfx: 'twirl', time: 2.2, hide: 1.9, big: true,
    make(c) {
      const u = c.u, R = 47 * u, way = K.pick([-1, 1]), n = 6;
      const colors = K.pick([
        ['#ff4d6d', '#ff8c1a', '#ffd23f', '#6be36b', '#4f9dff', '#ff7ac6'], ['#ff4d6d', '#ff7ac6', '#ff4d6d', '#ff7ac6', '#ff4d6d', '#ff7ac6'],
        ['#2fd3e8', '#ff7ac6', '#ffd23f', '#2fd3e8', '#ff7ac6', '#ffd23f'],
      ]);
      const gloss = radial(R * 0.1, R, ['rgba(255,255,255,.55)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)', 'rgba(120,0,80,0)', 'rgba(120,0,80,.32)'], R * 0.35, -R * 0.4);
      return (g, t) => {
        const wind = K.ease.in(K.span(t, 0.75, 1.95)), white = 1 - K.ease.inOut(K.span(t, 0.44, 0.82)), size = spring(t + 0.03, 10, 7.5);
        const r = R * size * (1 - wind), turn = way * (t * 2.6 + 9 * wind), twist = way * (1.2 + 3.6 * K.ease.sine(K.span(t, 0, 0.9)) + 5 * wind);
        /** a stripe from the middle to the rim; from, to: its two edges, 0..1 inside the sixth part of the circle it may use */
        const stripe = (i, from, to, color) => {
          g.fillStyle = color; g.beginPath();
          for (let j = 0; j <= 42; j++) {                                 // outwards along one edge, a bit along the rim, back along the other edge
            const f = min(1, j / 18, (42 - j) / 18), edge = K.lerp(from, to, K.span(j, 18, 24)), w = turn + (i + edge) / n * TAU + twist * (1 - f) ** 1.15;
            g.lineTo(cos(w) * r * (0.02 + 0.98 * f), sin(w) * r * (0.02 + 0.98 * f));
          }
          g.fill();
        };
        g.translate(c.x, c.y);
        const drop = 110 * u * K.ease.in(K.span(t, 0.8, 1.35)), len = (c.H - c.y + 6 * u) * min(1, size);
        if (drop < 109 * u) for (const [x, w, color] of [[-2.8, 4.6, '#c9a9bd'], [-1.8, 3.6, '#fff4f8'], [0.4, 1, '#ffffff']]) {                 // the stick
          g.fillStyle = color; K.box(g, x * u, drop, w * u, len, w * u / 2); g.fill();
        }
        if (r > 1) {
          const disc = r * min(1, white * 1.6);                           // the white candy, it goes first
          if (white > 0) for (const [k, d, color] of [[1.02, 0.8, '#ffe3ee'], [1, 0, '#ffffff']]) { g.fillStyle = color; K.circle(g, -d * u, d * 2 * u, disc * k); g.fill(); }
          for (let i = 0; i < n; i++) {
            const k = 0.42 + 0.2 * white; stripe(i, 0, k, K.shade(colors[i], -0.25)); stripe(i, 0.07, k, colors[i]); stripe(i, k * 0.62, k * 0.78, K.shade(colors[i], 0.5));
          }
          if (white > 0) { g.save(); g.scale(r / R, r / R); g.globalAlpha = white; g.fillStyle = gloss; K.circle(g, 0, 0, R); g.fill(); g.restore(); }
        }
        if (t >= 1.9) return;
        const end = max(0, t - 1.45), k = 0.16 * sin(PI * K.span(t, 0, 0.8)) + 0.22 * exp(-9 * end) * sin(24 * end);                              // the letter gulps the candy
        K.letter(g, c.ch, 0, 0, c.s, c.color, { sx: 1 + k, sy: 1 + k });
      };
    },
  });

  // One toy ball lands right on the letter, more come down behind it: they bounce with squash and stretch and roll away
  FX.add({
    name: 'bouncing-balls', sfx: 'boings', time: 2.3, hide: 0.75,
    make(c) {
      const u = c.u, G = 400 * u, HIT = 0.08, OFF = 0.18, kinds = K.shuffle([0, 1, 2, 3, 0, 1, 2, 3]), way = K.pick([-1, 1]);
      /** h: height it starts from, up: speed upwards, lane: how near to us, dir: rolls to the left or right, out: how far to the edge of the screen */
      const ball = (i, start, x, r, lane, h, up, dir, out) => ({
        i, start, x, r, lane, h, up, dir, speed: (out + r * 1.3) / (2.22 - start), soft: K.rand(0.62, 0.7), skin: toyBall(kinds[i], i), a: K.rand(0, TAU),
      });
      // the first one is pressed into the letter from HIT to OFF and then jumps away, the others cross the stage from both sides
      const balls = [ball(0, OFF, c.x, 8.5 * u, 3 * u, c.s * 0.73 + 3 * u, 138 * u, -way, way < 0 ? c.W - c.x : c.x)];
      for (let i = 1; i < 8; i++) {
        const dir = i % 2 ? way : -way, r = K.rand(7, 11) * u, lane = K.rand(-3, 7) * u, into = (i * 0.065 + K.rand(-0.03, 0.03)) * c.W;
        balls.push(ball(i, (i - 1) * 0.075, dir > 0 ? into : c.W - into, r, lane, c.floor + lane + r * 2, -60 * u, dir, c.W * K.rand(0.92, 0.98)));
      }
      balls.sort((a, b) => a.lane - b.lane);
      return (g, t) => {
        const press = sin(PI * K.span(t, HIT, OFF)), after = max(0, t - OFF), now = [];
        for (const o of balls) {                                          // y: height above its lane, k: < 0 squashed, > 0 stretched
          const s = t - o.start;
          if (s >= 0) {
            const { y, v, n, since } = hop(s, o.h, o.up, G, o.soft), flat = 0.4 * exp(-16 * since) / sqrt(n || 1);
            now.push({ o, x: o.x + o.dir * o.speed * s, y, k: flat > 0.05 ? -flat : 0.1 * min(1, abs(v) / (190 * u)) ** 2 });
          } else if (!o.i) now.push({ o, x: o.x, y: o.h + 190 * u * max(0, HIT - t) - 7 * u * press, k: t < HIT ? 0.12 : -0.34 * press });
        }
        for (const { o, x, y } of now) { const high = min(1, y / (55 * u)); shadow(g, x, c.floor + o.lane, o.r * (1.15 - 0.4 * high), 0.42 - 0.3 * high); }
        if (t < 0.75) {
          const k = 0.32 * press - 0.24 * exp(-7 * after) * sin(26 * after); K.letter(g, c.ch, c.x, c.y + c.s * 0.35 * k, c.s, c.color, { sx: 1 + k * 0.8, sy: 1 - k });
        }
        const hit = K.span(t, HIT, HIT + 0.4);
        if (hit > 0 && hit < 1) for (let i = 0; i < 11; i++) {            // stars fly up where it hits the letter
          const a = PI + (i + 0.5) / 11 * PI, d = (8 + 24 * K.ease.out(hit)) * u; g.fillStyle = TOY[i % 7];
          K.star(g, c.x + cos(a) * d, c.y - c.s * 0.3 + sin(a) * d * 0.85, 3.6 * u * (1 - hit), 5, 0.5, a + hit * 3); g.fill();
        }
        for (const { o, x, y, k } of now) {
          g.save(); g.translate(x, c.floor + o.lane - y - o.r * (1 + k)); g.scale(1 - k * 0.8, 1 + k);
          g.save(); g.rotate(o.a + (x - o.x) / o.r); g.drawImage(o.skin, -o.r, -o.r, o.r * 2, o.r * 2); g.restore();         // the skin rolls, the light stays where it is
          g.drawImage(toyBall('gloss'), -o.r, -o.r, o.r * 2, o.r * 2); g.restore();
        }
      };
    },
  });
  const skins = {}, CREAM = '#fffaf0';
  /** paints the skin of a toy ball, only once: 0 beach ball, 1 star and stripe, 2 spots, 3 swirl; 'gloss' is the light that goes on top */
  function toyBall(kind, i = 0) {
    const key = kind + '/' + i; if (skins[key]) return skins[key];
    const art = skins[key] = document.createElement('canvas'), g = art.getContext('2d'), A = TOY[i % 7], B = TOY[(i + 3) % 7], C = TOY[(i + 5) % 7];
    art.width = art.height = 160; g.translate(80, 80); g.arc(0, 0, 78, 0, TAU); g.clip();
    const dot = (x, y, r) => { K.circle(g, x, y, r); g.fill(); };
    if (kind === 'gloss') {
      const light = ['rgba(255,255,255,.6)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,0)', 'rgba(50,0,70,.06)', 'rgba(50,0,70,.5)'];
      g.fillStyle = radial(8, 92, light, 24, -30); g.fillRect(-80, -80, 160, 160);
      g.rotate(0.65); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(0, -55, 19, 9, 0, 0, TAU); g.fill();
      return art;
    }
    g.fillStyle = kind === 3 ? CREAM : A; g.fillRect(-80, -80, 160, 160);
    if (kind === 0) {                                                     // six slices that meet beside the middle
      [A, CREAM, B, CREAM, C, CREAM].forEach((color, n) => { g.fillStyle = color; g.beginPath(); g.moveTo(-14, 10); g.arc(0, 0, 90, n / 6 * TAU, (n + 1) / 6 * TAU); g.fill(); });
      dot(-14, 10, 13);
    } else if (kind === 1) {
      g.fillStyle = CREAM; g.fillRect(-80, -26, 160, 52); g.fillStyle = B; K.star(g, 0, 2, 40, 5, 0.5); g.fill();
    } else if (kind === 2) {
      g.fillStyle = CREAM; for (const p of [[0, 0, 20], [46, 14, 15], [-42, 26, 16], [10, 52, 14], [-20, -46, 15], [34, -40, 14], [-62, -18, 13]]) dot(...p);
    } else for (let n = 0; n < 4; n++) {
      g.fillStyle = n % 2 ? B : A; g.beginPath();
      for (let j = 0; j <= 24; j++) { const f = min(j, 24 - j) / 12, w = (n + (j <= 12 ? 0 : 0.55)) / 4 * TAU + 2.6 * (1 - f); g.lineTo(cos(w) * f * 84, sin(w) * f * 84); }
      g.fill();
    }
    return art;
  }

  // Nested plastic outlines jump from triangle to square to star to circle, one after the other, and throw off little squares, stars and balls
  FX.add({
    name: 'polygon-morph', sfx: 'tiles', time: 2.3, big: true,
    make(c) {
      const u = c.u, n = 6, DOTS = 60, JUMPS = [0.34, 0.76, 1.18], first = K.int(0, 6), way = K.pick([-1, 1]);
      /** 60 points around a polygon; corners: how far each corner is from the middle */
      const form = (corners) => list(DOTS, (i) => {
        const m = corners.length, k = i / DOTS * m, a = floor(k), corner = (q) => { const w = q / m * TAU - PI / 2, r = corners[q % m]; return [cos(w) * r, sin(w) * r]; };
        const p = corner(a), q = corner(a + 1); return [K.lerp(p[0], q[0], k - a), K.lerp(p[1], q[1], k - a)];
      });
      const forms = [form([1.32, 1.32, 1.32]), form([1.18, 1.18, 1.18, 1.18]), form(list(10, (i) => (i % 2 ? 0.66 : 1.28))), form(list(DOTS, () => 1))];
      return (g, t) => {
        g.translate(c.x, c.y);
        for (let i = n - 1; i >= 0; i--) {
          const s = t - i * 0.055, color = TOY[(i + first) % 7], size = (15.5 + 6.7 * i) * u * spring(s + 0.03, 10, 6) * leave(t, 1.62 + i * 0.045, 0.36); if (size <= 0) continue;
          let shape = 0, turn = s * 0.5;                                  // shape 0 triangle, 1 square, 2 star, 3 circle, and everything between
          for (const j of JUMPS) { shape += grow(s, j, 0.36); turn += grow(s, j, 0.45) * PI / 3; }
          const a = K.clamp(floor(shape), 0, 2), k = shape - a, cw = cos(way * turn), sw = sin(way * turn), path = new Path2D();
          for (let j = 0; j < DOTS; j++) {
            const x = K.lerp(forms[a][j][0], forms[a + 1][j][0], k) * size, y = K.lerp(forms[a][j][1], forms[a + 1][j][1], k) * size;
            path.lineTo(x * cw - y * sw, x * sw + y * cw);
          }
          path.closePath(); tube(g, path, min(3.7 * u, size * 0.3), color);
          JUMPS.forEach((at, j) => {                                      // the little shapes fly from the corners when it snaps into its new form
            const f = K.span(s, at + 0.16, at + 0.62), m = [4, 5, 8][j]; if (f <= 0 || f >= 1) return;
            for (let q = 0; q < m; q++) {
              const w = q / m * TAU - PI / 2 + way * turn, d = size * 1.2 + 13 * u * K.ease.out(f), x = cos(w) * d, y = sin(w) * d, r = 3.1 * u * (1 - f * f);
              if (j === 2) { K.ball(g, x, y, r * 0.8, color); continue; }
              g.fillStyle = K.shade(color, 0.35); if (j) K.star(g, x, y, r * 1.2, 5, 0.5, w + f * 3); else K.poly(g, x, y, r, 4, w + f * 3); g.fill();
            }
          });
        }
      };
    },
  });
})();

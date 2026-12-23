/*
 * Effects about magic, food, colour and music. The line above each effect says what it shows.
 * First come the small helpers they share: a paint box for pictures, movements, letters and liquids.
 */
(function () {
  'use strict';

  const K = FX.K,
    { TAU, rand, int, pick, clamp, lerp, span, ease } = K;
  const PI = Math.PI,
    SWEET = ['#ff4d6d', '#ff9a1f', '#ffd23f', '#5bd75b', '#2fd3e8', '#4f8dff', '#a86bff', '#ff7ac6'];

  /* ------------------------------------------------------------ the paint box */
  /** gradients in one line. Colours are spread evenly, or placed: ['#fff', 0.2] */
  const stops = (d, list) => {
    list.forEach((c, i) => d.addColorStop(Array.isArray(c) ? c[1] : i / (list.length - 1), Array.isArray(c) ? c[0] : c));
    return d;
  };
  const lin = (q, x, y, x2, y2, ...list) => stops(q.createLinearGradient(x, y, x2, y2), list);
  const rad = (q, x, y, r, ...list) => stops(q.createRadialGradient(x, y, 0, x, y, r), list);
  /** light from the upper right and a dark rim, to lay over anything round */
  const lit = (q, x, y, r) =>
    stops(q.createRadialGradient(x + r * 0.36, y - r * 0.42, r * 0.08, x, y, r * 1.06), [
      ['rgba(255,255,255,.6)', 0],
      ['rgba(255,255,255,.12)', 0.38],
      ['rgba(60,0,60,0)', 0.66],
      ['rgba(60,0,60,.36)', 1],
    ]);
  const oval = (q, x, y, a, b, rot = 0, color) => {
    if (color) q.fillStyle = color;
    q.beginPath();
    q.ellipse(x, y, a, b, rot, 0, TAU);
    q.fill();
  };

  /** a picture that is painted only once. In paint(q) the middle is 0,0 and the longer side goes from -1 to 1 */
  const shelf = new Map();
  function art(key, w, h, paint) {
    let im = shelf.get(key);
    if (!im) {
      if (shelf.size > 160) shelf.delete(shelf.keys().next().value);
      im = document.createElement('canvas');
      im.width = w;
      im.height = h;
      shelf.set(key, im);
      const q = im.getContext('2d'),
        k = Math.max(w, h) / 2;
      q.translate(w / 2, h / 2);
      q.scale(k, k);
      q.lineCap = q.lineJoin = 'round';
      paint(q);
    }
    return im;
  }
  /** puts such a picture on the stage: size = its longer side, o = { rot, sx, sy, alpha, sq: how much it is squashed flat } */
  function put(g, im, x, y, size, o = {}) {
    const alpha = o.alpha === undefined ? 1 : clamp(o.alpha);
    if (size <= 0 || alpha <= 0) return;
    const k = size / Math.max(im.width, im.height),
      w = im.width * k,
      h = im.height * k;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    if (o.sq) g.scale(1 + o.sq, 1 - o.sq);
    if (o.rot) g.rotate(o.rot);
    g.scale(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy);
    g.drawImage(im, -w / 2, -h / 2, w, h);
    g.restore();
  }
  /** a white twinkle with four points */
  function glint(g, x, y, r, rot = 0, color = '#fff') {
    if (r <= 0) return;
    g.fillStyle = color;
    K.star(g, x, y, r, 4, 0.17, rot);
    g.fill();
  }
  /** the shadow a thing throws on the floor */
  function shadow(g, x, y, w, alpha = 0.3) {
    if (w > 0 && alpha > 0) oval(g, x, y, w, w * 0.2, 0, `rgba(48,14,0,${alpha})`);
  }

  /* ----------------------------------------------------------- the movements */
  /** follows key poses: pose(t, [0, 10], [0.3, 40, ease.out], [1, 0, ease.in]) */
  function pose(t, ...keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t < keys[i][0]) {
        const [a, v] = keys[i - 1],
          [b, w, e = ease.sine] = keys[i];
        return lerp(v, w, e((t - a) / (b - a)));
      }
    return keys[keys.length - 1][1];
  }
  /** a cartoon hop, k seconds after it began: how high (0..1), how wide, how tall. Crouch, fly, squash, wobble. */
  function hop(k, fly = 0.42) {
    if (k <= 0) return [0, 1, 1];
    if (k < 0.09) {
      const q = Math.sin((k / 0.09) * PI) * 0.2;
      return [0, 1 + q, 1 - q];
    }
    k -= 0.09;
    if (k < fly) {
      const q = k / fly,
        v = Math.abs(1 - 2 * q) * 0.16 * Math.min(1, q * 7);
      return [4 * q * (1 - q), 1 - v * 0.7, 1 + v];
    }
    k -= fly;
    const q = 0.26 * Math.cos(k * 25) * Math.exp(-k * 7) * clamp(1 - k / 0.42);
    return [0, 1 + q, 1 - q];
  }
  /** something soft: push() it and it wobbles; step() gives how much it is squashed */
  function jelly() {
    let x = 0,
      v = 0;
    return {
      push(k) {
        v += k;
      },
      step(dt) {
        for (let n = Math.ceil(dt / 0.01), h = dt / n; n-- > 0; ) {
          v -= (520 * x + 11 * v) * h;
          x += v * h;
        }
        return clamp(x, -0.2, 0.2);
      },
    };
  }

  /** jumps from place to place: legs = [[seconds, x, y, height of the arc], ...] gives [x, y, number of the leg, how far 0..1] */
  function arcs(k, x, y, legs) {
    for (let i = 0; i < legs.length; i++) {
      const [d, x2, y2, h] = legs[i];
      if (k < d) {
        const q = Math.max(0, k) / d;
        return [lerp(x, x2, q), lerp(y, y2, q) - 4 * h * q * (1 - q), i, q];
      }
      k -= d;
      x = x2;
      y = y2;
    }
    return [x, y, legs.length, k];
  }

  /* ------------------------------------------------------------- the letters */
  /** the typed letter on its feet; left = seconds until the real one takes over (when a word is finished there is none, then ours fades) */
  function letter(g, c, left, up = 0, sx = 1, sy = 1, rot = 0) {
    if (left > 0) K.letter(g, c.ch, c.x, c.y - up + (1 - sy) * c.s * 0.35, c.s, c.color, { sx, sy, rot, alpha: c.el ? 1 : clamp(left * 5) });
  }
  /** only the colours of a list that stand out from the letter */
  function unlike(c, list) {
    const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
      mine = parts(c.color);
    return list.filter((color) => Math.hypot(...parts(color).map((v, i) => v - mine[i])) > 130);
  }
  /** what every capital looks like from above: how high it reaches (9 = top) at 11 places from left to right */
  const TOPS = {
    A: '02468986420',
    B: '00999999700',
    C: '00789999800',
    D: '00999998700',
    E: '00999999900',
    F: '00999999900',
    G: '05789999800',
    H: '00995559900',
    I: '00009980000',
    J: '00232299000',
    K: '00998789800',
    L: '00099222200',
    M: '09986568990',
    N: '00998659900',
    O: '06889998860',
    P: '00999998700',
    Q: '07899998720',
    R: '00999998700',
    S: '00789998400',
    T: '00999999900',
    U: '00992229900',
    V: '08986368980',
    W: '99758985799',
    X: '08987678980',
    Y: '00997679900',
    Z: '00999999900',
  };
  /** the height on the screen where something falling at x lands on the letter; undefined beside the letter */
  function topAt(c, x) {
    const h = TOPS[c.ch] || TOPS.E,
      i = (x - c.x) / (0.08 * c.s) + 5,
      n = Math.floor(i),
      a = +h[n] || 0,
      b = +h[n + 1] || 0,
      k = i - n;
    const v = a && b ? lerp(a, b, k) : k < 0.5 ? a : b;
    return v ? c.y + (0.35 - 0.0778 * v) * c.s : undefined;
  }
  /** the highest place of the letter that is closest to its middle */
  function peakAt(c) {
    let best = c.x,
      top = 1e9;
    for (const i of [0, 1, -1, 2, -2, 3, -3]) {
      const x = c.x + i * 0.08 * c.s,
        y = topAt(c, x);
      if (y < top - c.s * 0.06) {
        top = y;
        best = x;
      }
    }
    return [best, top];
  }
  /** the letter dipped in something wet and shiny. tones = [light, main, dark]. The font size is 5/7 of the picture. */
  function glaze(ch, tones) {
    return art('glaze' + ch + tones[1], 448, 448, (q) => {
      const X = 224,
        Y = 224 + 112,
        type = (p) => {
          p.setTransform(1, 0, 0, 1, 0, 0);
          p.font = K.font(320);
          p.textAlign = 'center';
          p.textBaseline = 'alphabetic';
          p.lineJoin = 'round';
          return p;
        };
      const page = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 448;
        return type(c.getContext('2d'));
      };
      const fat = (p, x, y, w, color) => {
        p.fillStyle = p.strokeStyle = color;
        p.lineWidth = w;
        p.strokeText(ch, x, y);
        p.fillText(ch, x, y);
      };
      type(q);
      fat(q, X - 5, Y + 7, 26, tones[2]);
      fat(q, X, Y, 20, lin(q, 0, 90, 0, 360, tones[0], tones[1], tones[1], tones[2]));
      // the shine: a thin letter, minus its own copy moved to the lower left, leaves the edges that look to the light
      const thin = page();
      thin.fillStyle = '#fff';
      thin.fillText(ch, X, Y);
      thin.globalCompositeOperation = 'destination-out';
      thin.lineWidth = 12;
      thin.strokeText(ch, X, Y);
      const rim = page();
      rim.drawImage(thin.canvas, 0, 0);
      rim.globalCompositeOperation = 'destination-out';
      rim.drawImage(thin.canvas, -8, 9);
      rim.globalCompositeOperation = 'destination-in';
      rim.fillStyle = lin(rim, 0, 100, 0, 340, '#000', 'rgba(0,0,0,.25)');
      rim.fillRect(0, 0, 448, 448);
      q.drawImage(rim.canvas, 4, -5);
    });
  }

  /* ------------------------------------------------------------- the liquids */
  const flat = (x, y) => [x, y];
  /**
   * Adds one tongue of liquid to a path: from (l, base) out to (at, out) and back to (r, base). w = half its width.
   * to(a, b) says where such a place lies on the screen: just there for hanging drips, or around a middle for splashes
   * (then a is an angle and `unit` says how long one step of a is).
   */
  function tongue(p, l, r, base, at, w, out, to = flat, unit = 1) {
    const h = out - base,
      k = w / unit,
      n = k * lerp(1, 0.74, span(h, w * 1.8, w * 6)),
      curve = (...v) => p.bezierCurveTo(...to(v[0], v[1]), ...to(v[2], v[3]), ...to(v[4], v[5]));
    if (h < w * 1.8) {
      curve(at - k * 1.1, base, at - k, out, at, out);
      curve(at + k, out, at + k * 1.1, base, r, base);
      return;
    }
    const e = out - w,
      s = Math.min(base + Math.min(h * 0.5, (r - l) * unit * 0.55), e - w * 0.35),
      b = Math.max(s, e - w * 0.7); // the neck is thinner than the round end
    curve(lerp(l, at - n, 0.75), base, at - n, lerp(base, s, 0.25), at - n, s);
    curve(at - n, lerp(s, b, 0.7), at - k, b, at - k, e);
    curve(at - k, e + w * 0.55, at - k * 0.55, out, at, out);
    curve(at + k * 0.55, out, at + k, e + w * 0.55, at + k, e);
    curve(at + k, b, at + n, lerp(s, b, 0.7), at + n, s);
    curve(at + n, lerp(base, s, 0.25), lerp(r, at + n, 0.75), base, r, base);
  }
  /** fills a liquid shape: a dark lower left side, then the colour */
  function wet(g, path, color, dark, d) {
    g.fillStyle = dark;
    g.fill(path);
    g.save();
    g.clip(path);
    g.translate(d, -d);
    g.fillStyle = color;
    g.fill(path);
    g.restore();
  }
  /** a drop of liquid with a light spot; r = the size of its round part */
  const dropArt = (tones) =>
    art('drop' + tones[1], 64, 96, (q) => {
      q.fillStyle = tones[2];
      K.drop(q, 0, 0.16, 0.62);
      q.fill();
      q.fillStyle = tones[1];
      K.drop(q, 0.05, 0.12, 0.53);
      q.fill();
      oval(q, -0.14, 0.42, 0.24, 0.13, 0.5, tones[0]);
      oval(q, 0.24, 0.12, 0.1, 0.2, 0.15, 'rgba(255,255,255,.9)');
    });
  const drop = (g, x, y, r, tones, rot = 0) => put(g, dropArt(tones), x, y, r * 3.2, { rot });
  /** the direction a drop points to when it flies with the speed vx, vy */
  const heading = (vx, vy) => Math.atan2(vy, vx) - PI / 2;
  /** the three tones of a liquid */
  const liquid = (color) => [K.shade(color, 0.5), color, K.shade(color, -0.38)];
  /** splash: drops fly from a place (or from a ring around it) and fall. all = [{ a: direction, v: speed, r: size }], k = seconds since */
  function spray(g, all, x, y, k, end, tones, pull, ring = 0) {
    if (k > 0 && k < end)
      for (const o of all) {
        const vx = Math.cos(o.a) * o.v,
          vy = Math.sin(o.a) * o.v;
        drop(
          g,
          x + vx * k + Math.cos(o.a) * ring,
          y + vy * k + pull * k * k,
          o.r * Math.min(1, k * 14) * (1 - span(k, end * 0.6, end)),
          tones,
          heading(vx, vy + 2 * pull * k)
        );
      }
  }
  /**
   * Something wet that runs down over the letter. The answer is draw(g, k, off):
   * k = seconds since it touched the top of the letter, off = 0..1 how far it has run off again.
   */
  function runny(c, tones, slow = 1) {
    const z = c.s * 1.4,
      S = 448,
      [px, top] = peakAt(c),
      coat = glaze(c.ch, tones),
      sheet = document.createElement('canvas'),
      q = sheet.getContext('2d');
    sheet.width = sheet.height = S;
    const run = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 0.115, w: rand(0.036, 0.052), v: rand(0.75, 1.2) })),
      at = (v, m) => ((v - m) / z) * S + S / 2,
      step = (0.0575 / 1.4) * S,
      left = at(run[0].x * c.s, 0) - step;
    return (g, k, off = 0) => {
      if (k <= 0 || off >= 1) return;
      const edge = new Path2D(),
        from = at((off * 1.1 - 0.52) * c.s, 0),
        base = lerp(at(top, c.y), at(0.42 * c.s, 0), ease.sine(span(k, 0, 1.05 * slow)));
      let x = left;
      edge.moveTo(x, from + step * 4 * off);
      edge.lineTo(x, base);
      for (const o of run) {
        const far = Math.abs(o.x + (c.x - px) / c.s) * slow;
        tongue(
          edge,
          x,
          x + step * 2,
          base,
          x + step,
          (o.w / 1.4) * S,
          base + ((ease.out(span(k, far * 0.7, 0.8 * slow + far * 0.5)) * o.v * 0.36) / 1.4) * S
        );
        x += step * 2;
      }
      edge.lineTo(x, from + step * 4 * off);
      edge.quadraticCurveTo(at(px, c.x), from - step * 5 * off, left, from + step * 4 * off);
      edge.closePath();
      for (const lip of [1, 0]) {
        // first its dark lower lip, then the liquid itself
        q.globalCompositeOperation = 'source-over';
        q.clearRect(0, 0, S, S);
        q.fillStyle = tones[2];
        q.save();
        if (lip) q.translate(-3, 7);
        q.fill(edge);
        q.restore();
        q.globalCompositeOperation = lip ? 'destination-in' : 'source-in';
        q.drawImage(coat, 0, 0);
        g.drawImage(sheet, c.x - z / 2, c.y - z / 2, z, z);
      }
    };
  }
  /** a puddle on the floor */
  function puddle(g, x, y, wide, tones) {
    if (wide <= 0) return;
    oval(g, x, y + wide * 0.022, wide, wide * 0.17, 0, tones[2]);
    oval(g, x + wide * 0.012, y, wide * 0.97, wide * 0.155, 0, tones[1]);
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = wide * 0.042;
    g.beginPath();
    g.ellipse(x, y, wide * 0.8, wide * 0.1, 0, -1.1, -0.25);
    g.stroke();
  }
  /** a band with a light and a dark side through points [x, y, half width] */
  function ribbon(g, pts, color, round) {
    const n = pts.length;
    if (n < 3) return;
    if (round)
      for (const [x, y, w] of [pts[0], pts[n - 1]]) {
        oval(g, x, y, w * 1.25, w * 1.25, 0, K.shade(color, -0.3));
        oval(g, x, y, w, w, 0, color);
      }
    const L = [],
      R = [],
      M = [];
    pts.forEach(([x, y, w], i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(n - 1, i + 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        d = Math.hypot(dx, dy) || 1,
        nx = (-dy / d) * w,
        ny = (dx / d) * w,
        up = nx - ny > 0 ? 0.42 : -0.42;
      L.push([x + nx, y + ny]);
      R.push([x - nx, y - ny]);
      M.push([x + nx * up, y + ny * up]);
    });
    const w = pts[n >> 1][2];
    g.beginPath();
    for (const p of L.concat(R.reverse())) g.lineTo(p[0], p[1]);
    g.closePath();
    g.strokeStyle = K.shade(color, -0.3);
    g.lineWidth = w * 0.5;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.62)';
    g.lineWidth = w * 0.34;
    g.beginPath();
    for (let i = 2; i < n - 2; i++) g.lineTo(M[i][0], M[i][1]);
    g.stroke();
  }

  /** a round star like a soft toy */
  const starArt = (color) =>
    art('star' + color, 160, 160, (q) => {
      const star = (x, y, r, w, c) => {
        q.lineWidth = w;
        q.fillStyle = q.strokeStyle = c;
        K.star(q, x, y, r, 5, 0.55);
        q.fill();
        q.stroke();
      };
      star(-0.03, 0.09, 0.7, 0.3, K.shade(color, -0.36));
      star(0, 0.02, 0.7, 0.3, lin(q, 0.5, -0.8, -0.5, 0.8, K.shade(color, 0.5), color, K.shade(color, -0.1)));
      star(0.03, -0.02, 0.44, 0.1, 'rgba(255,255,255,.28)');
      q.lineWidth = 0.1;
      q.strokeStyle = 'rgba(255,255,255,.9)';
      q.beginPath();
      q.moveTo(0.1, -0.66);
      q.lineTo(0.24, -0.34);
      q.moveTo(0.46, -0.26);
      q.lineTo(0.62, -0.24);
      q.stroke();
    });

  /* ================================================================== magic */

  /** a golden star on a striped stick */
  const wandArt = () =>
    art('wand', 256, 768, (q) => {
      q.save();
      K.box(q, -0.048, -0.6, 0.096, 1.52, 0.03);
      q.clip();
      q.fillStyle = '#fff4fb';
      q.fillRect(-0.1, -0.7, 0.2, 1.7);
      q.fillStyle = '#ff5fa8';
      for (let y = -0.7; y < 1; y += 0.16) {
        q.beginPath();
        q.moveTo(-0.06, y);
        q.lineTo(0.06, y - 0.08);
        q.lineTo(0.06, y);
        q.lineTo(-0.06, y + 0.08);
        q.fill();
      }
      q.fillStyle = lin(q, -0.05, 0, 0.05, 0, 'rgba(70,0,80,.6)', ['rgba(70,0,80,.06)', 0.45], ['rgba(255,255,255,.75)', 0.72], 'rgba(120,0,90,.1)');
      q.fillRect(-0.1, -0.7, 0.2, 1.7);
      q.restore();
      for (const [y, r] of [
        [0.93, 0.065],
        [-0.3, 0.06],
      ]) {
        q.fillStyle = rad(q, 0.02, y - 0.03, r * 1.5, '#fffbd0', '#ffd23f', '#d9820a');
        K.circle(q, 0, y, r);
        q.fill();
      }
      q.drawImage(starArt('#ffd028'), -0.33, -0.98, 0.66, 0.66);
    });
  /** a little present */
  const giftArt = (paper, band) =>
    art('gift' + paper + band, 192, 192, (q) => {
      const box = (x, y, w, h, r, c) => {
        q.fillStyle = c;
        K.box(q, x, y, w, h, r);
        q.fill();
      };
      const side = (c) => lin(q, -0.7, 0, 0.7, 0, K.shade(c, -0.3), c, K.shade(c, 0.22));
      box(-0.62, -0.1, 1.24, 0.98, 0.1, side(paper));
      box(-0.15, -0.1, 0.32, 0.98, 0, side(band));
      box(-0.62, -0.06, 1.24, 0.16, 0, 'rgba(40,0,50,.25)');
      box(-0.74, -0.34, 1.48, 0.34, 0.09, side(paper));
      box(-0.74, -0.34, 1.48, 0.34, 0.09, 'rgba(255,255,255,.14)');
      box(-0.17, -0.34, 0.36, 0.34, 0, side(band));
      for (const s of [-1, 1]) {
        q.save();
        q.translate(0, -0.36);
        q.scale(s, 1);
        q.rotate(-0.5);
        q.fillStyle = lin(q, 0, -0.3, 0, 0.3, K.shade(band, s > 0 ? 0.35 : 0.1), K.shade(band, -0.25));
        q.beginPath();
        q.moveTo(0, 0);
        q.bezierCurveTo(0.2, -0.5, 0.78, -0.42, 0.7, -0.02);
        q.bezierCurveTo(0.66, 0.24, 0.2, 0.2, 0, 0);
        q.fill();
        oval(q, 0.44, -0.08, 0.13, 0.075, 0, K.shade(band, -0.45));
        q.restore();
      }
      box(-0.13, -0.52, 0.27, 0.25, 0.1, K.shade(band, 0.3));
      q.strokeStyle = 'rgba(255,255,255,.6)';
      q.lineWidth = 0.05;
      q.beginPath();
      q.moveTo(0.3, -0.25);
      q.lineTo(0.62, -0.25);
      q.moveTo(0.52, 0.14);
      q.lineTo(0.52, 0.5);
      q.stroke();
    });

  // a big wand taps the letter: stars, curls and a ring of light burst out, and little presents hop on the stage
  FX.add({
    name: 'magic-wand',
    sfx: 'magic',
    time: 2.2,
    hide: 1.25,
    make(c) {
      const { u, s } = c,
        TAP = 0.27,
        side = c.x > c.W * 0.62 ? -1 : 1,
        size = s * 1.5,
        arm = size * 0.82,
        [px, py] = peakAt(c);
      const stars = c.many(16, (i) => ({
        a: (i / 16) * TAU,
        r: i % 2 ? 1 : 0.7,
        q: rand(2, 4) * side,
        im: starArt(SWEET[i % 8]),
        z: i % 2 ? 9.5 : 7,
      }));
      const curls = c.many(8, (i) => ({
        a: (i / 8) * TAU + 0.2,
        len: rand(1.2, 1.5) * s,
        w: rand(1.5, 2.1) * u,
        color: SWEET[(i * 3 + 6) % 8],
        d: rand(0, 0.08),
      }));
      const gifts = [
        ['#4f8dff', '#ffd23f'],
        ['#ff5f8f', '#fff2a8'],
        ['#5bd75b', '#ff5f8f'],
        ['#a86bff', '#ffd23f'],
        ['#ff9a1f', '#2fd3e8'],
      ].map(([a, b], i) => ({
        im: giftArt(a, b),
        x: c.x + (i - 2) * s * 0.52,
        d: 0.05 + Math.abs(i - 2) * 0.06,
        up: rand(0.75, 1.05) * s,
        rot: rand(-0.5, 0.5),
        gone: 1.24 + i * 0.05,
      }));
      const dust = c.many(50, () => ({
        t: rand(-0.1, 1.35),
        x: rand(-1, 1),
        y: rand(-1, 1),
        r: rand(1.4, 3.2),
        color: pick(['#fff', '#ffe98a', '#ffc4ea', '#b8f4ff']),
      }));
      /** where the hand and the star of the wand are at a time: it waits, swings, taps the top of the letter and flies away */
      const wand = (t) => {
        const a =
          pose(t, [0, 0.35], [0.15, 0.62, ease.out], [TAP, -0.8, ease.in], [0.44, -0.3, ease.out], [0.7, -0.48], [0.92, -0.3], [1.4, 1.2, ease.in]) *
          side;
        const x = pose(t, [0, 0.3], [0.15, 0, ease.out], [0.92, 0.05], [1.4, 1.5, ease.in]),
          y = pose(t, [0, -0.3], [0.15, 0, ease.out], [0.92, -0.05], [1.4, -1.8, ease.in]);
        const hx = px + side * (0.72 * arm + s * (0.06 + x)),
          hy = py + 0.7 * arm + s * (y - 0.1);
        return { a, hx, hy, x: hx + Math.sin(a) * arm, y: hy - Math.cos(a) * arm };
      };
      return (g, t) => {
        const k = t - TAP,
          w = wand(t);
        K.glow(g, c.x, c.y, s * (0.9 + 0.5 * span(k, 0, 0.25)), '#ffd98a', k < 0 ? 0.5 : 0.95 * (1 - span(k, 0.05, 1)));
        if (k > 0) {
          for (const [d, col] of [
            [0, '#fff3b8'],
            [0.09, '#ff9fd6'],
          ]) {
            // rings of light
            const q = span(k, d, d + 0.55);
            if (q <= 0 || q >= 1) continue;
            g.globalAlpha = (1 - q) * 0.85;
            g.strokeStyle = col;
            g.lineWidth = 3.4 * u * (1 - q);
            K.circle(g, c.x, c.y, s * lerp(0.3, 1.5, ease.out(q)));
            g.stroke();
            g.globalAlpha = 1;
          }
          for (const o of curls) {
            // the curls draw themselves outwards, then their tails follow
            const from = ease.in(span(k - o.d, 0.35, 1.1)),
              to = ease.out(span(k - o.d, 0, 0.55)),
              pts = [],
              N = 26;
            if (to <= from) continue;
            let x = c.x + Math.cos(o.a) * s * 0.3,
              y = c.y + Math.sin(o.a) * s * 0.3;
            for (let i = 0; i <= N; i++) {
              const q = i / N,
                h = o.a + side * (0.5 * q + 5.4 * q ** 3);
              if (q >= from && q <= to) pts.push([x, y, Math.sin((PI * (q - from)) / (to - from + 0.001)) ** 0.6 * o.w * (1.1 - 0.5 * q)]);
              x += (Math.cos(h) * o.len) / N;
              y += (Math.sin(h) * o.len) / N;
            }
            ribbon(g, pts, o.color);
          }
          for (const o of stars) {
            const q = ease.out(span(k, 0, 0.95)),
              r = lerp(0.3, 1.6, q) * o.r * s,
              z = o.z * u * ease.back(span(k, 0, 0.3)) * (1 - ease.in(span(k, 0.75, 1.25))),
              a = o.a + q * 0.9 * side;
            put(g, o.im, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r + 9 * u * k * k, z, { rot: o.q * q });
          }
        }
        if (t < 0.34)
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + 0.5,
              q = span(t, -0.04 + (i % 3) * 0.03, 0.34);
            glint(g, c.x + Math.cos(a) * s * (0.44 + 0.1 * q), c.y + Math.sin(a) * s * (0.44 + 0.1 * q), 5 * u * Math.sin(PI * q), q, '#fff6c9');
          }
        if (k > 0) {
          const [up, sx, sy] = hop(k, 0.48);
          letter(g, c, 1.25 - t, up * s * 0.4, sx, sy, up ? TAU * ease.inOut(span(k, 0.09, 0.57)) * side : 0);
        } else letter(g, c, 1);
        for (const o of gifts) {
          const q = k - o.d;
          if (q < 0) continue;
          const f = span(q, 0, 0.58),
            b = span(q, 0.58, 0.82),
            out = span(k, o.gone, o.gone + 0.2),
            x = lerp(c.x, o.x, f),
            up = Math.sin(f * PI) * o.up + Math.sin(b * PI) * s * 0.09 + s * 0.3 * (1 - f),
            z = 12 * u;
          const sq = b > 0 && b < 1 ? Math.cos(b * TAU) * 0.14 : 0;
          shadow(g, x, c.floor + z * 0.02, z * 0.45 * f * (1 - out), 0.25);
          put(g, o.im, x, c.floor - z * 0.44 - up, z * ease.back(span(q, 0, 0.22)) * (1 + 0.25 * Math.sin(out * PI)) * (1 - ease.in(out)), {
            rot: o.rot * (1 - f),
            sq,
          });
          const e = span(k, o.gone + 0.08, o.gone + 0.42);
          if (e > 0)
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * TAU - 0.3,
                r = z * (0.15 + 0.65 * ease.out(e));
              glint(g, x + Math.cos(a) * r, c.floor - z * 0.4 + Math.sin(a) * r, 3 * u * Math.sin(PI * e), 0, '#fff3b0');
            }
        }
        for (const o of dust) {
          // glitter stays in the air where the star has been
          const q = t - o.t;
          if (q < 0 || q > 0.55) continue;
          const m = wand(o.t);
          glint(g, m.x + o.x * 5 * u, m.y + o.y * 5 * u + 26 * u * q * q, o.r * u * Math.sin((PI * q) / 0.55), o.x, o.color);
        }
        if (t > 1.4) return;
        K.glow(g, w.x, w.y, 14 * u, '#ffe27a', 0.8);
        for (const [i, col] of ['#2fd3e8', '#ff7ac6'].entries()) {
          // two silk ribbons follow the star
          const pts = [];
          for (let j = 0; j <= 16; j++) {
            const m = wand(t - j * 0.009),
              q = j / 16;
            pts.push([
              m.x + (m.hx - m.x) * 0.22 + (q * 13 * side + Math.sin(t * 9 + q * 5 + i * 2) * 1.6 * q) * u,
              m.y + (m.hy - m.y) * 0.22 + (q * q * (9 + i * 6) + Math.cos(t * 8 + q * 6 + i) * q) * u,
              (1.5 - q * 1.1) * u,
            ]);
          }
          ribbon(g, pts, col);
        }
        put(g, wandArt(), lerp(w.x, w.hx, 0.4), lerp(w.y, w.hy, 0.4), size * 1.02, { rot: w.a });
        glint(g, w.x + 4 * u, w.y - 5 * u, (2.8 + 2 * Math.sin(t * 11)) * u);
      };
    },
  });

  /* =================================================================== food */

  /** fluffy popped corn, three different ones: lumps [x, y, size], the last two in front */
  const CORN = [
    [
      [-0.5, -0.12, 0.4],
      [-0.14, -0.5, 0.34],
      [0.36, -0.42, 0.44],
      [0.64, 0.06, 0.28],
      [-0.56, 0.36, 0.22],
      [0.3, 0.42, 0.38],
      [-0.18, 0.36, 0.36],
      [0.06, -0.08, 0.34],
    ],
    [
      [-0.48, -0.16, 0.34],
      [0.5, -0.14, 0.38],
      [0.02, 0.6, 0.24],
      [-0.62, 0.2, 0.2],
      [0.02, -0.38, 0.5],
      [0.26, 0.28, 0.32],
      [-0.22, 0.22, 0.34],
    ],
    [
      [-0.34, -0.42, 0.42],
      [0.24, -0.54, 0.32],
      [0.56, -0.16, 0.36],
      [-0.52, 0.16, 0.34],
      [0.44, 0.4, 0.3],
      [-0.08, 0.46, 0.42],
      [0.1, -0.02, 0.34],
    ],
  ];
  const cornArt = (v) =>
    art('corn' + v, 160, 160, (q) => {
      for (const [x, y, r] of CORN[v]) oval(q, x - 0.01, y + 0.03, r + 0.06, r + 0.06, 0, '#c47a1c');
      CORN[v].forEach(([x, y, r], i) => {
        if (i === CORN[v].length - 2) {
          oval(q, 0.12, 0.2, 0.2, 0.12, -0.5, '#8f4a0e');
          oval(q, 0.14, 0.15, 0.13, 0.06, -0.5, '#e09a34');
        } // a bit of the brown shell
        oval(q, x, y, r, r, 0, rad(q, x + r * 0.32, y - r * 0.38, r * 1.5, '#fffef6', ['#fff6d2', 0.4], ['#ffe093', 0.72], '#f0ac3c'));
        oval(q, x + r * 0.36, y - r * 0.44, r * 0.24, r * 0.14, 0.6, 'rgba(255,255,255,.95)');
      });
    });
  const kernelArt = () =>
    art('kernel', 96, 96, (q) => {
      q.fillStyle = '#b05f06';
      K.drop(q, -0.02, 0.08, 0.7);
      q.fill();
      q.fillStyle = lin(q, 0.5, -0.6, -0.5, 0.8, '#ffe27a', '#ffb31f', '#e07d06');
      K.drop(q, 0.02, 0.04, 0.64);
      q.fill();
      q.fillStyle = '#fff1c4';
      K.drop(q, 0.02, -0.52, 0.22);
      q.fill();
      oval(q, 0.26, 0.02, 0.1, 0.2, 0.3, 'rgba(255,255,255,.9)');
    });

  // golden kernels jump out of the letter, pop into fluffy popcorn and fill the front of the stage, then all spill over the edge
  FX.add({
    name: 'popcorn-pop',
    sfx: 'pops',
    time: 2.4,
    make(c) {
      const { u, s, W, H } = c,
        per = Math.ceil(W / (7.8 * u)),
        corn = [];
      let n = 0;
      for (const [row, y] of [
        [2, 0.6],
        [1, 4.4],
        [0, 8.2],
      ])
        for (let i = 0; i < per; i++) {
          const x = ((i + 0.5 + rand(-0.3, 0.3)) / per) * W,
            far = Math.abs(x - c.x) / W,
            now = n++ % 10 === 0,
            near = now ? 0.12 : rand(0.25, 0.75);
          corn.push({
            x,
            y: c.floor + (y - (row === 2 ? 3 * Math.cos((x - c.x) / (0.15 * W)) : 0) + rand(-1, 1)) * u,
            px: lerp(c.x, x, near) + rand(-6, 6) * u,
            py: Math.max(9 * u, c.y - rand(0.1, now ? 0.6 : 1.15) * s),
            ox: c.x + rand(-0.28, 0.28) * s,
            t: now ? rand(-0.19, -0.05) : row * 0.14 + far * 0.25 + rand(0, 0.5),
            fly: rand(0.42, 0.58),
            im: cornArt(int(0, 2)),
            z: rand(10.5, 14) * u,
            rot: rand(-3, 3),
            end: rand(-3, 3),
            leave: 1.68 + rand(0, 0.1) + far * 0.1,
          });
        }
      return (g, t) => {
        K.glow(g, c.x, c.y - s * 0.3, s * 0.9, '#ffcf5a', 0.5 * (1 - span(t, 0.2, 0.9)));
        for (const o of corn) {
          const k = t - o.t - 0.2;
          if (k < -0.2) continue;
          if (k < 0) {
            const q = k / 0.2 + 1;
            put(g, kernelArt(), lerp(o.ox, o.px, q), lerp(c.y - s * 0.2, o.py, ease.out(q)), 6 * u * (1 + 0.35 * q * q), { rot: o.rot * q });
            continue;
          }
          const f = Math.min(1, k / o.fly),
            land = k - o.fly,
            q = Math.max(0, t - o.leave) / 0.5,
            sq = land > 0 && !q ? 0.3 * Math.exp(-land * 9) * Math.cos(land * 24) : 0;
          put(
            g,
            o.im,
            lerp(o.px, o.x, f),
            lerp(o.py, o.y, f * f) - Math.sin(f * PI) * 5 * u + (H - o.y + o.z) * (1.35 * q - 0.35) * q,
            o.z * lerp(0.45, 1, ease.back(span(k, 0, 0.17))),
            { rot: lerp(o.rot, 0, f) + o.end * (0.2 + q * 1.2), sq }
          );
          if (k < 0.17) {
            g.fillStyle = '#fff3b8';
            g.globalAlpha = 1 - k / 0.17;
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * TAU + o.rot,
                r = o.z * (0.55 + 3.4 * k);
              K.circle(g, o.px + Math.cos(a) * r, o.py + Math.sin(a) * r, 0.9 * u);
              g.fill();
            }
            g.globalAlpha = 1;
          }
        }
      };
    },
  });

  // thick golden honey runs down from the top of the screen, glazes the letter and drips off again
  const HONEY = ['#ffe07a', '#ffb01c', '#c46400'];
  FX.add({
    name: 'honey-drips',
    sfx: 'slidedown',
    time: 2.5,
    hide: 2.25,
    make(c) {
      const { u, s, W } = c,
        [px, top] = peakAt(c),
        HIT = 0.17,
        gap = 13 * u,
        hang = [],
        coat = runny(c, HONEY);
      for (let i = -Math.ceil(px / gap); i * gap + px < W + gap; i++)
        hang.push({
          main: i === 0,
          x: i * gap + px,
          w: rand(2.2, 4.2) * u,
          len: (i % 2 ? rand(8, 17) : rand(18, 31)) * u,
          d: rand(0, 0.2),
          f: rand(1, 1.6),
        });
      const falls = c.many(12, (i) => ({ x: c.x + rand(-0.32, 0.32) * s, t: 0.85 + i * 0.085 + rand(0, 0.06), r: rand(1.2, 2.1) * u }));
      const crown = c.many(10, (i) => ({ a: i % 2 ? rand(-2.9, -2.1) : rand(-1, -0.25), v: rand(35, 70) * u, r: rand(1, 2) * u }));
      let gold;
      return (g, t) => {
        const k = t - HIT;
        gold = gold || lin(g, 0, 0, 0, Math.max(42 * u, top), '#ffd24a', '#ffb01c', '#f79400');
        K.glow(g, c.x, c.y, s * 1.05, '#ffc23a', 0.85 * K.fade(t / 2.4, 0.03, 0.25));
        puddle(g, c.x, c.floor + 0.01 * s, ease.out(span(t, 0.7, 1.4)) * (1 - ease.in(span(t, 1.85, 2.4))) * s * 0.54, HONEY);
        letter(g, c, 2.25 - t);
        spray(g, crown, px, top - 1.5 * u, k, 0.6, HONEY, 130 * u, 4 * u);
        // the honey along the top of the screen, with the long stream to the letter
        const path = new Path2D(),
          slab = lerp(1, 6.5, ease.out(span(t, 0, 0.35))) * u - ease.in(span(t, 1.5, 2.3)) * 48 * u,
          tips = [];
        path.moveTo(-9, -60 * u);
        path.lineTo(-9, slab);
        path.lineTo(hang[0].x - gap / 2, slab);
        for (const o of hang) {
          let w = o.w,
            y = slab + o.len * ease.out(span(t, o.d, o.f));
          if (o.main) {
            const torn = span(t, 1.1, 1.45);
            w = Math.max(pose(t, [0, 5.6], [0.35, 5], [1.1, 1.7]), torn * 3) * u;
            y = torn ? lerp(top, slab + 15 * u, ease.out(torn)) : lerp(slab + 14 * u, top + 3 * u, span(t, 0, HIT) ** 1.4);
          }
          tongue(path, o.x - gap / 2, o.x + gap / 2, slab, o.x, w, y);
          tips.push([o.x, w, y]);
        }
        path.lineTo(W + 9, slab);
        path.lineTo(W + 9, -60 * u);
        path.closePath();
        wet(g, path, gold, HONEY[2], 1.1 * u);
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 1.1 * u;
        g.beginPath();
        for (const [x, w, y] of tips)
          if (y > slab + 5 * u) {
            g.moveTo(x + w * 0.36, Math.max(slab + 1.5 * u, y - w * 3.8));
            g.lineTo(x + w * 0.42, y - w * 0.9);
          }
        g.stroke();
        g.strokeStyle = 'rgba(255,238,150,.6)';
        g.beginPath();
        for (const [x, w, y] of tips)
          if (y > slab + 9 * u) {
            g.moveTo(x - w * 0.42, y - w * 0.9);
            g.quadraticCurveTo(x - w * 0.3, y - w * 0.4, x, y - w * 0.36);
          }
        g.stroke();
        coat(g, k, ease.in(span(t, 1.45, 2.15)));
        for (const o of falls) {
          const e = t - o.t,
            y = c.y + 0.36 * s + 150 * u * e * e;
          if (e > 0 && (y < c.floor + 2 * u || e < 0.12)) drop(g, o.x, y, o.r * Math.min(1, e * 9), HONEY);
        }
      };
    },
  });

  /**
   * Lets a thing fall for dt seconds: it bounces off the letter and off the floor, and when the floor is not solid any more it drops out of the picture.
   * o = { x, y, vx, vy, r, rot, spin, wait: seconds until it starts, deep: how far in front on the floor it is, kick: sideways }
   */
  function tumble(c, o, dt, solid, hit) {
    const tall = Math.max(1, c.floor / (62 * c.u)),
      back = -0.5 / Math.sqrt(tall); // on a tall phone it falls faster, so it takes the same time
    for (let left = dt; left > 1e-5; left -= 0.012) {
      const h = Math.min(left, 0.012),
        foot = o.y + o.r * 0.8;
      if (o.wait > 0) {
        o.wait -= h;
        continue;
      }
      o.vy += 300 * tall * c.u * h;
      o.x += o.vx * h;
      o.y += o.vy * h;
      o.rot += o.spin * h;
      o.sq *= 1 - 10 * h;
      if (o.vy < 0) continue;
      const now = o.y + o.r * 0.8,
        top = topAt(c, o.x),
        ground = c.floor + o.deep;
      if (top !== undefined && foot <= top + 1 && now > top) {
        o.y = top - o.r * 0.8;
        o.sq = 0.3;
        o.vy *= back;
        o.vx += (((o.x - c.x) / c.s) * 3 + o.kick) * 40 * c.u;
        o.spin = (o.vx / o.r) * 0.7;
        hit(o, top);
      } else if (solid && foot <= ground && now > ground) {
        o.y = ground - o.r * 0.8;
        o.sq = 0.28;
        o.vy *= back;
        o.vx *= 0.8;
        o.spin = o.vx / o.r;
      }
    }
  }

  /** sugar grains on a sweet: always the same pattern */
  const sugar = (q, n, r) => {
    q.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 1; i <= n; i++) {
      const a = i * 2.4,
        d = Math.sqrt(i / n) * r;
      q.fillRect(Math.cos(a) * d - 0.02, Math.sin(a) * d - 0.02, 0.045, 0.045);
    }
  };
  /** the sweets: every kind is painted by its own little function */
  const CANDY = {
    /** wrapped in shiny paper with two twisted ends */
    bonbon(q, a, b) {
      for (const s of [-1, 1]) {
        q.save();
        q.scale(s, 1);
        q.fillStyle = K.shade(a, -0.22);
        q.beginPath();
        for (const [x, y] of [
          [0.4, -0.1],
          [0.92, -0.5],
          [0.84, -0.24],
          [1, -0.04],
          [0.86, 0.2],
          [0.94, 0.48],
          [0.4, 0.12],
        ])
          q.lineTo(x, y);
        q.fill();
        q.fillStyle = K.shade(a, 0.3);
        q.beginPath();
        for (const [x, y] of [
          [0.42, -0.06],
          [0.84, -0.24],
          [1, -0.04],
          [0.42, 0.02],
        ])
          q.lineTo(x, y);
        q.fill();
        q.restore();
      }
      q.save();
      q.beginPath();
      q.ellipse(0, 0, 0.56, 0.48, 0, 0, TAU);
      q.fillStyle = a;
      q.fill();
      q.clip();
      q.strokeStyle = b;
      q.lineWidth = 0.17;
      for (const x of [-0.42, 0, 0.42]) {
        q.beginPath();
        q.moveTo(x - 0.22, 0.6);
        q.quadraticCurveTo(x - 0.12, 0, x + 0.22, -0.6);
        q.stroke();
      }
      q.fillStyle = lit(q, 0, 0, 0.56);
      q.fillRect(-1, -1, 2, 2);
      q.restore();
      oval(q, 0.2, -0.27, 0.15, 0.08, 0.35, 'rgba(255,255,255,.9)');
    },
    /** a round mint with a swirl */
    swirl(q, a, b) {
      const n = 10;
      oval(q, -0.02, 0.04, 0.96, 0.95, 0, K.shade(a, -0.45));
      for (let i = 0; i < n; i++) {
        const w = (i / n) * TAU,
          w2 = ((i + 1) / n) * TAU,
          p = (v, r) => [Math.cos(v) * r, Math.sin(v) * r - 0.02];
        q.fillStyle = i % 2 ? b : a;
        q.beginPath();
        q.moveTo(0, -0.02);
        q.quadraticCurveTo(...p(w - 0.75, 0.55), ...p(w, 0.93));
        q.arc(0, -0.02, 0.93, w, w2);
        q.quadraticCurveTo(...p(w2 - 0.75, 0.55), 0, -0.02);
        q.fill();
      }
      oval(q, 0, -0.02, 0.94, 0.94, 0, lit(q, 0, 0, 0.94));
      oval(q, 0.34, -0.5, 0.26, 0.12, 0.6, 'rgba(255,255,255,.85)');
    },
    /** a soft gumdrop rolled in sugar */
    gum(q, a) {
      const path = (d) => {
        q.beginPath();
        q.moveTo(-0.82 - d, 0.5);
        q.bezierCurveTo(-0.7 - d, -0.35, -0.5, -0.84 - d, 0, -0.84 - d);
        q.bezierCurveTo(0.5, -0.84 - d, 0.7 + d, -0.35, 0.82 + d, 0.5);
        q.quadraticCurveTo(0.86 + d, 0.8 + d, 0.5, 0.8 + d);
        q.lineTo(-0.5, 0.8 + d);
        q.quadraticCurveTo(-0.86 - d, 0.8 + d, -0.82 - d, 0.5);
      };
      q.fillStyle = K.shade(a, -0.4);
      path(0.05);
      q.fill();
      q.save();
      path(-0.02);
      q.clip();
      q.fillStyle = lin(q, 0.5, -0.8, -0.5, 0.8, K.shade(a, 0.45), a, K.shade(a, -0.15));
      q.fillRect(-1, -1, 2, 2);
      sugar(q, 90, 1.05);
      q.restore();
      q.strokeStyle = 'rgba(255,255,255,.7)';
      q.lineWidth = 0.12;
      q.beginPath();
      q.moveTo(0.24, -0.6);
      q.quadraticCurveTo(0.5, -0.35, 0.56, 0.05);
      q.stroke();
    },
    /** a jelly bean */
    bean(q, a) {
      const line = (dx, dy, w, c) => {
        q.strokeStyle = c;
        q.lineWidth = w;
        q.beginPath();
        q.moveTo(-0.42 + dx, 0.2 + dy);
        q.quadraticCurveTo(dx, -0.5 + dy, 0.44 + dx, 0.12 + dy);
        q.stroke();
      };
      line(-0.02, 0.04, 0.98, K.shade(a, -0.4));
      line(0, 0, 0.88, a);
      line(0.05, -0.09, 0.56, 'rgba(255,255,255,.16)');
      line(0.07, -0.2, 0.13, 'rgba(255,255,255,.9)');
    },
    /** a gummy bear */
    bear(q, a) {
      const parts = [
        [-0.34, -0.74, 0.17, 0.17],
        [0.34, -0.74, 0.17, 0.17],
        [0, -0.46, 0.44, 0.38],
        [0, 0.26, 0.46, 0.5],
        [-0.44, 0.08, 0.2, 0.14],
        [0.44, 0.08, 0.2, 0.14],
        [-0.32, 0.72, 0.24, 0.2],
        [0.32, 0.72, 0.24, 0.2],
      ];
      const all = (d, x, y, c) => {
        q.fillStyle = c;
        q.beginPath();
        for (const [px, py, w, h] of parts) {
          q.moveTo(px + x + w + d, py + y);
          q.ellipse(px + x, py + y, w + d, h + d, 0, 0, TAU);
        }
        q.fill();
      };
      all(0.07, -0.02, 0.03, K.shade(a, -0.42));
      all(0, 0, 0, lin(q, 0.5, -0.9, -0.5, 0.9, K.shade(a, 0.35), a, K.shade(a, 0.1)));
      oval(q, 0, 0.3, 0.28, 0.32, 0, 'rgba(255,255,255,.2)');
      oval(q, 0, -0.36, 0.17, 0.13, 0, 'rgba(255,255,255,.35)');
      oval(q, 0, -0.4, 0.06, 0.045, 0, K.shade(a, -0.6));
      for (const x of [-0.17, 0.17]) oval(q, x, -0.54, 0.05, 0.06, 0, K.shade(a, -0.6));
      oval(q, 0.2, -0.74, 0.13, 0.06, 0.4, 'rgba(255,255,255,.85)');
      oval(q, 0.3, 0.02, 0.07, 0.16, -0.3, 'rgba(255,255,255,.8)');
    },
    /** a macaron: two light shells and cream */
    macaron(q, a, b) {
      K.box(q, -0.86, -0.16, 1.72, 0.36, 0.16);
      q.fillStyle = b;
      q.fill();
      q.fillStyle = 'rgba(120,40,60,.2)';
      q.fillRect(-0.8, -0.16, 1.6, 0.1);
      for (const s of [-1, 1]) {
        q.fillStyle = K.shade(a, s < 0 ? -0.12 : -0.34);
        for (let i = -6; i <= 6; i++) {
          K.circle(q, i * 0.138, s * 0.18, 0.1);
          q.fill();
        }
        q.beginPath();
        q.moveTo(-0.92, s * 0.2);
        q.bezierCurveTo(-0.92, s * 0.86, 0.92, s * 0.86, 0.92, s * 0.2);
        q.closePath();
        q.fillStyle = s < 0 ? lin(q, 0.5, -0.7, -0.4, 0, K.shade(a, 0.45), a) : lin(q, 0.5, 0.1, -0.5, 0.7, a, K.shade(a, -0.25));
        q.fill();
      }
      oval(q, 0.36, -0.5, 0.24, 0.07, 0.25, 'rgba(255,255,255,.85)');
    },
    /** a glossy sugar heart */
    heart(q, a) {
      q.fillStyle = K.shade(a, -0.42);
      K.heart(q, -0.02, 0.05, 0.94);
      q.fill();
      q.fillStyle = lin(q, 0.6, -0.8, -0.4, 0.8, K.shade(a, 0.35), a, K.shade(a, -0.12));
      K.heart(q, 0.01, 0, 0.86);
      q.fill();
      q.strokeStyle = 'rgba(255,255,255,.9)';
      q.lineWidth = 0.12;
      q.beginPath();
      q.moveTo(0.4, -0.55);
      q.quadraticCurveTo(0.72, -0.5, 0.68, -0.18);
      q.stroke();
      oval(q, -0.42, -0.48, 0.13, 0.08, -0.5, 'rgba(255,255,255,.6)');
    },
    /** a sour peach ring */
    ring(q, a, b) {
      const line = (x, y, w, c) => {
        q.strokeStyle = c;
        q.lineWidth = w;
        q.beginPath();
        q.arc(x, y, 0.62, 0, TAU);
        q.stroke();
      };
      line(-0.02, 0.04, 0.68, K.shade(b, -0.4));
      line(0, 0, 0.6, lin(q, 0.6, -0.8, -0.6, 0.8, a, b));
      q.strokeStyle = 'rgba(255,255,255,.55)';
      q.lineWidth = 0.13;
      q.beginPath();
      q.arc(0, 0, 0.7, -1.35, -0.2);
      q.stroke();
      q.save();
      q.beginPath();
      q.arc(0, 0, 0.9, 0, TAU);
      q.arc(0, 0, 0.33, 0, TAU, true);
      q.clip();
      sugar(q, 80, 0.92);
      q.restore();
    },
  };
  const candyArt = ([kind, a, b]) => art('candy' + kind + a, 176, 176, (q) => CANDY[kind](q, a, b));

  // glossy sweets of all kinds pop out of the letter and pour down, bounce off it and hop across the floor
  FX.add({
    name: 'candy-rain',
    sfx: 'tiles',
    time: 2.4,
    hide: 2,
    make(c) {
      c.sound('pops', 0.45);
      c.sound('boing', 0.9);
      const { u, s, W } = c,
        kinds = [
          ['bonbon', '#ff4f9a', '#fff'],
          ['swirl', '#ff3b52', '#fff'],
          ['gum', '#5bd75b'],
          ['bean', '#ffb81f'],
          ['bear', '#ff4d5e'],
          ['macaron', '#ff9ec7', '#fff3dc'],
          ['bonbon', '#ffa51f', '#fff06b'],
          ['heart', '#ff3f6e'],
          ['ring', '#ffe04a', '#ff6a3d'],
          ['bear', '#48cf52'],
          ['swirl', '#27b8f5', '#fff'],
          ['gum', '#b06bff'],
          ['bean', '#ff5fae'],
          ['macaron', '#8fe3c0', '#fff3dc'],
          ['bonbon', '#3f8cff', '#bff3ff'],
          ['bean', '#37c5f0'],
          ['bear', '#ffb21a'],
          ['gum', '#ff6a5a'],
        ];
      const sweets = c
        .many(58, (i) => {
          const up = i < 12,
            x = up ? c.x + rand(-0.26, 0.26) * s : i % 3 ? c.x + rand(-0.62, 0.62) * s : rand(0.1, 0.9) * W;
          return {
            im: candyArt(kinds[i % kinds.length]),
            r: rand(4.6, 6.6) * u,
            x,
            y: up ? (topAt(c, x) || c.y) + 3 * u : -8 * u,
            vx: up ? ((x - c.x) / s) * 160 * u + rand(-14, 14) * u : rand(-6, 6) * u,
            vy: up ? -rand(70, 150) * u : rand(40, 80) * u * Math.max(1, c.floor / (62 * u)),
            wait: up ? i * 0.012 : (i - 12) * 0.021,
            rot: rand(0, TAU),
            spin: rand(-5, 5),
            deep: rand(0, 9) * u,
            kick: rand(-0.9, 0.9),
            sq: 0,
            age: 0,
          };
        })
        .sort((a, b) => a.deep - b.deep);
      const soft = jelly(),
        marks = [];
      const hit = (o, y) => {
        soft.push(1.5);
        if (marks.length < 40) marks.push({ x: o.x, y, t: 0, a: o.rot });
      };
      return (g, t, p, dt) => {
        const q = soft.step(dt) * clamp((2 - t) * 6);
        letter(g, c, 2 - t, 0, 1 + q, 1 - q);
        for (const o of sweets) {
          tumble(c, o, dt, t < 1.55, hit);
          if (o.wait > 0) continue;
          o.age += dt;
          if (t < 1.6) {
            const h = (c.floor + o.deep - o.y) / (40 * u);
            shadow(g, o.x, c.floor + o.deep, o.r * clamp(1.1 - h), 0.28 * clamp(1 - h));
          }
          put(g, o.im, o.x, o.y, o.r * 2 * ease.back(span(o.age, -0.04, 0.14)) * (1 - ease.in(span(t, 2.15, 2.4))), { rot: o.rot, sq: o.sq });
        }
        g.strokeStyle = '#fff7c2';
        g.lineWidth = 0.9 * u;
        g.beginPath(); // little dashes where a sweet hits the letter
        for (const m of marks) {
          m.t += dt;
          const k = m.t / 0.2;
          if (k < 1)
            for (let i = -1; i <= 1; i++) {
              const a = -PI / 2 + i * 0.75,
                r = (3.5 + 5 * k) * u,
                e = r + 3 * u * (1 - k);
              g.moveTo(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r);
              g.lineTo(m.x + Math.cos(a) * e, m.y + Math.sin(a) * e);
            }
        }
        g.stroke();
      };
    },
  });

  /** giant doughnuts: the dough, the icing that turns, and a light that stays where it is */
  const ringPath = (q, out, inn) => {
    q.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU;
      q.lineTo(Math.cos(a) * out(a), Math.sin(a) * out(a));
    }
    q.closePath();
    for (let i = 120; i >= 0; i--) {
      const a = (i / 120) * TAU;
      q[i === 120 ? 'moveTo' : 'lineTo'](Math.cos(a) * inn(a), Math.sin(a) * inn(a));
    }
    q.closePath();
  };
  const doughArt = () =>
    art('dough', 384, 384, (q) => {
      ringPath(
        q,
        () => 0.97,
        () => 0.25
      );
      q.fillStyle = '#a85a1a';
      q.fill();
      ringPath(
        q,
        () => 0.94,
        () => 0.27
      );
      q.fillStyle = '#eaa552';
      q.fill();
      ringPath(
        q,
        () => 0.9,
        () => 0.31
      );
      q.fillStyle = '#f6bf72';
      q.fill();
    });
  const icingArt = (color, dots) =>
    art('icing' + color, 384, 384, (q) => {
      const out = (a) => 0.8 + 0.045 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 9),
        inn = (a) => 0.38 + 0.02 * Math.sin(a * 4) + 0.015 * Math.sin(a * 7 + 2);
      ringPath(
        q,
        (a) => out(a) + 0.035,
        (a) => inn(a) - 0.03
      );
      q.fillStyle = K.shade(color, -0.4);
      q.fill();
      ringPath(q, out, inn);
      q.fillStyle = color;
      q.fill();
      for (let i = 0; i < 46; i++) {
        const a = i * 0.7549 * TAU,
          r = 0.45 + 0.29 * ((i * 0.5698) % 1),
          w = i * 2.3,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r,
          dx = Math.cos(w) * 0.05,
          dy = Math.sin(w) * 0.05;
        for (const [d, c, l] of [
          [0.012, 'rgba(60,0,30,.4)', 0.05],
          [0, dots[i % dots.length], 0.046],
        ]) {
          q.strokeStyle = c;
          q.lineWidth = l;
          q.beginPath();
          q.moveTo(x - dx, y - dy + d);
          q.lineTo(x + dx, y + dy + d);
          q.stroke();
        }
      }
    });
  const doughLight = () =>
    art('doughlight', 384, 384, (q) => {
      ringPath(
        q,
        () => 0.97,
        () => 0.25
      );
      q.save();
      q.clip();
      q.fillStyle = rad(
        q,
        0,
        0,
        0.98,
        ['rgba(80,20,0,.5)', 0.25],
        ['rgba(80,20,0,.1)', 0.36],
        ['rgba(255,255,255,.1)', 0.6],
        ['rgba(80,20,0,.06)', 0.78],
        ['rgba(80,20,0,.42)', 1]
      );
      q.fillRect(-1, -1, 2, 2);
      q.fillStyle = lin(q, 0.6, -0.7, -0.6, 0.7, 'rgba(255,255,255,.28)', ['rgba(255,255,255,0)', 0.45], 'rgba(90,10,30,.34)');
      q.fillRect(-1, -1, 2, 2);
      q.restore();
      q.strokeStyle = 'rgba(255,255,255,.8)';
      q.lineWidth = 0.07;
      q.beginPath();
      q.arc(0, 0, 0.7, -1.3, -0.45);
      q.stroke();
      q.beginPath();
      q.arc(0, 0, 0.7, -0.25, -0.16);
      q.stroke();
      q.strokeStyle = 'rgba(255,255,255,.4)';
      q.lineWidth = 0.05;
      q.beginPath();
      q.arc(0, 0, 0.42, 2, 3.1);
      q.stroke();
    });

  // giant doughnuts tumble out of the letter and roll across the stage; sprinkles fly at every bounce and the letter jumps over them
  FX.add({
    name: 'donut-roll',
    sfx: 'boings',
    time: 2.4,
    hide: 2.15,
    make(c) {
      const { u, s, W } = c,
        mix = ['#fff', '#ffe14a', '#5bd7ff', '#7ee05a', '#ff8a3c', '#b98bff', '#ff5f8f'];
      const list = [
        { r: 15, from: c.x, to: W + 18 * u, t0: 0, d: 1.3, born: true, high: 17, step: 0.36, color: '#ff7eb6' },
        { r: 12.5, from: c.x, to: -16 * u, t0: 0.1, d: 1.25, born: true, high: 14, step: 0.32, color: '#5fd0f5' },
        { r: 19, from: -22 * u, to: W + 22 * u, t0: 0.42, d: 1.4, high: 13, step: 0.35, color: '#6b3a24' },
        { r: 14, from: W + 17 * u, to: -17 * u, t0: 0.85, d: 1.35, high: 15, step: 0.33, color: '#ffd34d' },
      ].map((o, i) => ({
        ...o,
        r: o.r * u,
        y: c.floor + [2, 4, 8, 6][i] * u,
        im: icingArt(o.color, i === 3 ? ['#ff5f8f', '#fff', '#5bbcff', '#8a4b2a'] : mix),
      }));
      const jumps = [{ t: 0, fly: 0.2, up: 0.12 }],
        bits = SWEET.concat('#ffffff').map((color) => ({ color, all: [] }));
      const place = (o, k) => {
        const f = o.born ? ease.in(clamp(k / o.d)) * 0.35 + clamp(k / o.d) ** 1.6 * 0.65 : clamp(k / o.d),
          n = Math.floor(k / o.step),
          q = k / o.step - n;
        return { x: lerp(o.from, o.to, f), up: 4 * q * (1 - q) * o.high * u * Math.max(0.35, 1 - n * 0.16), n, q };
      };
      for (const o of list) {
        for (let n = 0; n * o.step < o.d; n++)
          for (let i = 0; i < (n ? 10 : o.born ? 16 : 0); i++) {
            // sprinkles jump out where it touches the floor
            const m = place(o, n * o.step + 0.001),
              x = m.x + rand(-0.6, 0.6) * o.r,
              y = n ? o.y - o.r * rand(0.3, 1.7) : c.y;
            if (m.x < -9 * u || m.x > W + 9 * u) break;
            const x2 = x + (Math.sign(o.to - o.from) * rand(-4, 16) + rand(-12, 12)) * u,
              x3 = x2 + (x2 - x) * 0.35;
            pick(bits).all.push({
              t: o.t0 + n * o.step,
              x,
              y,
              a: rand(0, TAU),
              spin: rand(-12, 12),
              legs: [
                [rand(0.4, 0.6), x2, o.y + rand(-1, 4) * u, rand(14, 30) * u],
                [0.22, x3, o.y + rand(0, 4) * u, rand(3, 6) * u],
              ],
            });
          }
        if (!o.born) {
          const f = (c.x - o.from) / (o.to - o.from);
          jumps.push({ t: o.t0 + f * o.d - 0.34, fly: 0.46, up: (o.r * 1.55) / s });
        }
      }
      let bumps = 0;
      return (g, t) => {
        let sx = 1,
          sy = 1,
          up = 0;
        for (const j of jumps)
          if (t >= j.t) {
            const h = hop(t - j.t, j.fly);
            up = h[0] * j.up * s;
            sx = h[1];
            sy = h[2];
          }
        shadow(g, c.x, c.floor, s * 0.3 * (1 - (up / s) * 0.5), up ? 0.25 : 0);
        letter(g, c, 2.15 - t, up, sx, sy, Math.sin(clamp(up / s) * PI) * 0.12);
        for (const o of list) {
          const k = t - o.t0;
          if (k < 0 || k > o.d) continue;
          const m = place(o, k),
            grow = o.born ? ease.back(span(k, -0.05, 0.2)) : 1,
            near = Math.min(m.q, 1 - m.q) * o.step,
            sq = m.n || !o.born ? 0.16 * Math.max(0, 1 - near / 0.05) : 0,
            lift = o.born && k < 0.2 ? lerp(s * 0.2, 0, k / 0.2) : 0;
          const y = o.y - o.r * grow * (1 - sq) - m.up - lift,
            turn = (m.x - o.from) / o.r,
            z = o.r * 2.06 * grow;
          shadow(g, m.x, o.y, o.r * 0.85 * (1 - m.up / (40 * u)), 0.32);
          put(g, doughArt(), m.x, y, z, { sq });
          put(g, o.im, m.x, y, z, { rot: turn, sq });
          put(g, doughLight(), m.x, y, z, { sq });
          if (o.r > 17 * u && m.n > bumps) {
            bumps = m.n;
            K.shake(3, 0.2);
          }
        }
        for (const { color, all } of bits) {
          // all sprinkles of one colour are one drawing
          const line = () => {
            g.beginPath();
            for (const o of all) {
              const k = t - o.t;
              if (k < 0) continue;
              const [x, y, i] = arcs(k, o.x, o.y, o.legs);
              if (i > 1) continue;
              const a = o.a + o.spin * k,
                dx = Math.cos(a) * 1.5 * u,
                dy = Math.sin(a) * 1.5 * u;
              g.moveTo(x - dx, y - dy);
              g.lineTo(x + dx, y + dy);
            }
            g.stroke();
          };
          g.lineWidth = 1.9 * u;
          g.strokeStyle = K.shade(color, -0.4);
          line();
          g.lineWidth = 1.35 * u;
          g.strokeStyle = color;
          line();
        }
      };
    },
  });

  /* =============================================================== treasure */

  const coinArt = () =>
    art('coin', 192, 192, (q) => {
      const disc = (r, c) => oval(q, 0, 0, r, r, 0, c);
      disc(0.99, '#a85f00');
      disc(0.95, lin(q, 0.7, -0.7, -0.7, 0.7, '#fff7b8', '#ffd02e', '#e59400'));
      disc(0.76, '#c97d06');
      disc(0.73, lin(q, 0.6, -0.6, -0.6, 0.6, '#ffdf5a', '#ffbe1c', '#f0a30c'));
      const star = (x, y, c) => {
        q.fillStyle = q.strokeStyle = c;
        q.lineWidth = 0.1;
        K.star(q, x, y, 0.42, 5, 0.52);
        q.fill();
        q.stroke();
      };
      star(-0.03, 0.05, '#b56c00');
      star(0.01, 0, '#ffe88a');
      star(0.0, 0.015, '#ffd23c');
      q.strokeStyle = 'rgba(255,255,255,.95)';
      q.lineWidth = 0.07;
      q.beginPath();
      q.arc(0, 0, 0.855, -1.25, -0.4);
      q.stroke();
    });
  /** a gold coin: turn = how far it has spun, lie = 1 when it lies on the floor */
  function coin(g, x, y, r, turn, lean = 0, lie = 0) {
    if (r <= 0) return;
    const co = Math.cos(turn) * (1 - lie) + lie,
      si = Math.sin(turn) * (1 - lie),
      w = Math.max(0.05, Math.abs(co)),
      h = lerp(1, 0.36, lie),
      e = r * 0.1 * si * (co < 0 ? -1 : 1),
      d = lie * r * 0.09;
    g.save();
    g.translate(x, y);
    if (lean) g.rotate(lean * (1 - lie));
    g.fillStyle = '#b06400';
    g.beginPath();
    g.ellipse(-e, d, r * w, r * h, 0, 0, TAU);
    g.ellipse(e, -d, r * w, r * h, 0, 0, TAU);
    g.rect(-Math.abs(e), -r * h, 2 * Math.abs(e), 2 * r * h);
    if (lie > 0) g.rect(-r * w, -d, 2 * r * w, 2 * d);
    g.fill();
    g.translate(e, -d);
    g.scale(w, h);
    g.drawImage(coinArt(), -r, -r, 2 * r, 2 * r);
    const shine = clamp(si * (co < 0 ? -1 : 1) * 1.1) * 0.7;
    if (shine > 0.05) {
      g.fillStyle = `rgba(255,250,205,${shine})`;
      g.beginPath();
      g.arc(0, 0, r * 0.95, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  // a treasure of spinning gold coins pours down on the letter, rings and piles up at its feet; a crown comes last
  FX.add({
    name: 'coin-shower',
    sfx: 'coins',
    time: 2.5,
    hide: 2.1,
    make(c) {
      const { u, s, W } = c,
        coins = [],
        [px, top] = peakAt(c),
        CROWN = 1.02;
      const pull = 150 * u * Math.max(1, c.floor / (62 * u)); // on a tall phone it falls faster, so it takes the same time
      const slots = []; // places on the floor in rows: [how many, how far apart, how low]; the last row is far and wide
      [
        [17, 0.11, 5.5],
        [13, 0.11, 2.6],
        [10, 0.105, -0.4],
        [6, 0.1, -3.4],
        [12, 0.36, 3],
      ].forEach(([n, gap, y], row) => {
        for (let i = 0; i < n; i++)
          slots.push({ row, x: c.x + (i - (n - 1) / 2 + rand(-0.25, 0.25)) * gap * s, y: c.floor + (y + rand(-0.7, 0.7)) * u });
      });
      slots.forEach((o, i) => {
        const wide = o.row === 4,
          up = !wide && i % 5 === 0,
          off = Math.min(1.1, Math.abs(o.x - c.x) / s),
          start = up ? rand(-0.02, 0.1) : wide ? rand(0.15, 0.95) : 0.1 + o.row * 0.13 + rand(0, 0.5),
          r = rand(4.7, 5.9) * u,
          legs = [],
          on = c.x + rand(-0.3, 0.3) * s,
          y1 = topAt(c, on);
        const x0 = up ? c.x + rand(-0.15, 0.15) * s : wide ? o.x : lerp(c.x, on, 1.2),
          y0 = up ? top + 0.1 * s : -r * 1.2;
        if (up) legs.push([rand(0.62, 0.78), o.x, o.y, rand(0.45, 0.75) * s]);
        else if (!wide && y1 !== undefined && i % 4) {
          const far = y1 - r - y0;
          legs.push([Math.sqrt(far / pull) * 0.9, on, y1 - r, far * 0.22], [0.36 + off * 0.1, o.x, o.y, rand(9, 17) * u]);
        } else legs.push([Math.sqrt((o.y - y0) / pull) * 0.95, o.x, o.y, (o.y - y0) * 0.22]);
        legs.push([0.18, o.x, o.y, 3.5 * u]);
        coins.push({
          ...o,
          r,
          t: start,
          x0,
          y0,
          legs,
          ring: !up && legs.length === 3 && i % 3 === 0,
          spin: rand(9, 16) * (i % 2 ? 1 : -1),
          a: rand(0, TAU),
          lean: rand(-0.5, 0.5),
          gone: 1.82 + off * 0.16 + rand(0, 0.12),
          z: rand(0, 1),
        });
      });
      coins.sort((a, b) => a.y - b.y);
      const soft = jelly();
      let last = 0;
      return (g, t, p, dt) => {
        for (const o of coins)
          if (o.legs.length === 3) {
            const at = o.t + o.legs[0][0];
            if (at > last && at <= t) soft.push(1.3);
          }
        if (last < CROWN + 0.36 && t >= CROWN + 0.36) soft.push(4);
        last = t;
        const q = soft.step(dt) * clamp((2.1 - t) * 6),
          glow = K.fade(t / 2.3, 0.1, 0.25);
        K.glow(g, c.x, c.floor - 2 * u, s * 0.95, '#ffc62e', 0.65 * glow);
        letter(g, c, 2.1 - t, 0, 1 + q, 1 - q);
        const crown = t - CROWN,
          drop = ease.in(span(crown, 0, 0.36)),
          away = span(t, 1.85, 2.2);
        if (crown > 0 && away < 1) {
          const h = 0.42 * s;
          K.sprite(g, 'crown', px, lerp(-h, top - h * 0.3 + q * 0.7 * s, drop) - Math.sin(away * PI * 0.6) * 0.3 * s, h * (1 - ease.in(away)), {
            rot: (1 - drop) * 0.6 + away * 0.5 + 0.06,
            sx: 1 + q,
            sy: 1 - q,
          });
        }
        for (const o of coins) {
          const k = t - o.t;
          if (k < 0) continue;
          const [x, y, leg, f] = arcs(k, o.x0, o.y0, o.legs),
            rest = leg >= o.legs.length,
            out = span(t, o.gone, o.gone + 0.26),
            lie = rest ? ease.out(span(f, 0, 0.12)) * (1 - span(out, 0, 0.3)) : leg === o.legs.length - 1 ? 0.35 * f : 0;
          if (out >= 1) continue;
          const up = ease.out(out) * 0.32 * s;
          coin(
            g,
            x,
            y - o.r * (1 - lie) * 0.7 - up,
            o.r * ease.back(span(k, -0.06, 0.12)) * (1 - ease.in(out)),
            rest ? out * 9 : o.a + o.spin * k,
            o.lean,
            lie
          );
          if (o.ring) {
            const e = span(k - o.legs[0][0], 0, 0.3);
            if (e > 0 && e < 1) {
              g.globalAlpha = 1 - e;
              g.strokeStyle = '#fff3a6';
              g.lineWidth = 0.9 * u;
              for (const r of [4, 7]) {
                K.circle(g, o.legs[0][1], o.legs[0][2] + o.r, (r + 9 * ease.out(e)) * u);
                g.stroke();
              }
              g.globalAlpha = 1;
            }
          }
          if (rest && !out) {
            const e = (t * 1.6 + o.z * 5) % 2.4;
            if (e < 0.5) glint(g, x + o.r * 0.4, y - o.r * 0.3, 3.4 * u * Math.sin((e / 0.5) * PI), e);
          }
          if (out > 0.4) glint(g, x, y - up - o.r * 0.7, 4.5 * u * Math.sin(PI * span(out, 0.4, 1)), out * 2, '#fff3b0');
        }
      };
    },
  });

  /* ======================================================= fruit, paint, potion */

  /** a splash with round tongues in all directions. arms = [{ a: direction, w: half width, out: length }] sorted by direction; to = how a place is bent (falling) */
  function splat(arms, x, y, base, grow, to = flat) {
    const p = new Path2D(),
      n = arms.length,
      M = (a, r) => to(x + Math.cos(a) * r, y + Math.sin(a) * r),
      cut = arms.map((o, i) => {
        const q = arms[(i + n - 1) % n].a;
        return (o.a + (q > o.a ? q - TAU : q)) / 2;
      });
    p.moveTo(...M(cut[0], base));
    arms.forEach((o, i) => {
      const r = i < n - 1 ? cut[i + 1] : cut[0] + TAU,
        out = Math.max(base * 1.05, o.out * grow);
      tongue(p, cut[i], r, base, o.a, Math.min(o.w, (out - base) * 0.8 + base * 0.1), out, M, out);
    });
    p.closePath();
    return p;
  }
  const armsOf = (n, long, wide) =>
    Array.from({ length: n }, (_, i) => ({ a: ((i + rand(-0.24, 0.24)) / n) * TAU, out: rand(...long), w: rand(...wide) }));

  /** a piece of fruit: rind and flesh colours, then what is inside. half: only half a slice */
  const slice = (name, { rind, white, flesh, spokes = 0, seeds, hole, half }) =>
    art('slice' + name, 128, 128, (q) => {
      if (half) {
        q.translate(0, -0.42);
        q.beginPath();
        q.rect(-1, 0, 2, 2);
        q.clip();
      }
      oval(q, 0, 0, 0.96, 0.96, 0, K.shade(rind, -0.25));
      oval(q, 0.02, -0.03, 0.9, 0.9, 0, rind);
      oval(q, 0, 0, 0.8, 0.8, 0, white);
      oval(q, 0, 0, 0.7, 0.7, 0, rad(q, 0.2, -0.25, 1, K.shade(flesh, 0.3), flesh));
      q.strokeStyle = white;
      q.lineWidth = 0.07;
      q.beginPath();
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * TAU;
        q.moveTo(0, 0);
        q.lineTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72);
      }
      q.stroke();
      if (seeds)
        for (let i = 0; i < seeds.n; i++) {
          const a = ((i + 0.5) / seeds.n) * TAU;
          oval(q, Math.cos(a) * seeds.r, Math.sin(a) * seeds.r, 0.045, 0.085, a + PI / 2, seeds.color);
        }
      if (hole) {
        q.globalCompositeOperation = 'destination-out';
        oval(q, 0, 0, 0.24, 0.24, 0, '#000');
      }
    });
  /** fruit: the colour of its juice and what flies out of it */
  const FRUIT = {
    strawberry: ['#ff3355', { rind: '#ff2f4d', white: '#ffb3bf', flesh: '#ff6b7d', seeds: { n: 9, r: 0.52, color: '#fff0a8' } }],
    tangerine: ['#ff9a1a', { rind: '#ff8a00', white: '#fff0cf', flesh: '#ffa93a', spokes: 8 }],
    grapes: ['#9b4dff', null],
    watermelon: ['#ff4a62', { rind: '#2fae4a', white: '#d9f7c4', flesh: '#ff4a62', half: true, seeds: { n: 10, r: 0.46, color: '#3a1520' } }],
    banana: ['#ffe23d', { rind: '#ffd21f', white: '#fff7c9', flesh: '#fff0a3', seeds: { n: 3, r: 0.18, color: '#a9782a' } }],
    pineapple: ['#ffc91f', { rind: '#d98e12', white: '#ffd84a', flesh: '#ffe566', spokes: 10, hole: true }],
    lime: ['#9be02f', { rind: '#35b52e', white: '#f4ffd2', flesh: '#a8e83e', spokes: 8 }],
    cherries: ['#e8194b', null],
  };

  /** a lime: the only fruit without a picture in img/fx/ */
  const limeArt = () =>
    art('lime', 256, 256, (q) => {
      q.rotate(-0.5);
      const body = (d, c) => {
        q.fillStyle = c;
        q.beginPath();
        q.moveTo(-0.92 - d, 0.04);
        q.bezierCurveTo(-0.6, -0.78 - d, 0.6, -0.78 - d, 0.76 + d, -0.08);
        q.quadraticCurveTo(0.98 + d, 0, 0.76 + d, 0.1);
        q.bezierCurveTo(0.6, 0.8 + d, -0.6, 0.8 + d, -0.92 - d, 0.04);
        q.fill();
      };
      body(0.03, '#1c7a2c');
      body(0, stops(q.createRadialGradient(0.42, -0.2, 0, 0, 0.05, 1), ['#d6ff6b', ['#8fe03a', 0.35], ['#4fc22e', 0.7], '#239433']));
      oval(q, 0.4, -0.26, 0.2, 0.09, 0.6, 'rgba(255,255,255,.85)');
      q.fillStyle = 'rgba(20,110,40,.3)';
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4,
          d = Math.sqrt(i / 40);
        K.circle(q, Math.cos(a) * d * 0.68, Math.sin(a) * d * 0.46 + 0.04, 0.014);
        q.fill();
      }
    });

  // fruits fly in, hit the letter and burst into big splashes of juice with slices and drops
  FX.add({
    name: 'fruit-splash',
    sfx: 'splash',
    time: 2.3,
    hide: 2,
    make(c) {
      const { u, s, W } = c,
        turn = c.x > W / 2 ? -1 : 1,
        spots = [
          [-0.12, -0.42, 0.06, 1.25],
          [0.52, -0.36, 0.36, 1],
          [-0.58, -0.24, 0.56, 1],
          [0.6, 0.12, 0.78, 0.9],
          [-0.44, 0.26, 0.98, 0.9],
          [0.1, -0.6, 1.2, 1.15],
        ];
      const all = K.shuffle(Object.keys(FRUIT))
        .slice(0, spots.length)
        .map((name, i) => {
          const [x, y, hit, big] = spots[i],
            [color, inside] = FRUIT[name],
            R = big * 18 * u,
            X = c.x + x * turn * s,
            Y = Math.max(c.y + y * s, 13 * u),
            from = Math.sign(x * turn) || 1;
          return {
            name,
            hit,
            R,
            X,
            Y,
            tones: liquid(color),
            arms: armsOf(10, [0.78 * R, 1.22 * R], [0.09 * R, 0.155 * R]),
            arms2: armsOf(8, [0.42 * R, 0.76 * R], [0.07 * R, 0.12 * R]),
            front: i % 5 === 0,
            fx: i ? X + from * rand(0.7, 1) * s * 1.6 : X + 0.3 * s,
            fy: i ? Y - rand(-0.3, 0.6) * s : Y - 0.5 * s,
            fly: i ? 0.34 : 0.1,
            spin: rand(4, 8) * from,
            size: big * 21 * u,
            drops: c.many(12, () => ({ a: rand(-PI, 0.35), v: rand(45, 120) * u, r: rand(1, 2.3) * u })),
            bits: c.many(4, (j) => ({
              a: -PI / 2 + (j - 1.5) * 0.55 + rand(-0.2, 0.2),
              v: rand(60, 105) * u,
              spin: rand(-9, 9),
              z: rand(6.5, 9) * u,
            })),
            im: inside && slice(name, inside),
            color,
          };
        });
      const soft = jelly();
      let last = -1;
      return (g, t, p, dt) => {
        for (const o of all) if (o.hit > last && o.hit <= t) soft.push(3.6);
        last = t;
        const q = soft.step(dt) * clamp((2 - t) * 6);
        const paint = (o) => {
          const k = t - o.hit;
          if (k < 0 || k > 1) return;
          const grow = ease.back(span(k, -0.02, 0.2)),
            gone = ease.sine(span(k, 0.3, 0.8)),
            sag = 120 * u * Math.max(0, k - 0.1) ** 2,
            bend = (x, y) => [x, y + sag * (0.72 + (0.28 * Math.hypot(x - o.X, y - o.Y)) / o.R)];
          const core = o.R * 0.5 * grow * (1 - gone);
          if (core > 0.6 * u) {
            const thin = (list) => list.map((a) => ({ ...a, w: a.w * (1 - gone * 0.6), out: a.out * (1 - gone * 0.85) }));
            wet(g, splat(thin(o.arms), o.X, o.Y, core, grow, bend), o.tones[1], o.tones[2], 0.9 * u);
            g.fillStyle = o.tones[0];
            g.fill(splat(thin(o.arms2), o.X + 0.4 * u, o.Y - 0.4 * u, core * 0.6, grow, bend));
            g.fillStyle = 'rgba(255,255,255,.85)';
            g.beginPath();
            for (const a of o.arms)
              if (Math.cos(a.a) - Math.sin(a.a) > -0.6) {
                const r = a.out * grow * (1 - gone * 0.85) - a.w,
                  [x, y] = bend(o.X + Math.cos(a.a) * r, o.Y + Math.sin(a.a) * r);
                g.moveTo(x + a.w * 0.6, y - a.w * 0.3);
                g.arc(x + a.w * 0.3, y - a.w * 0.3, a.w * 0.3 * (1 - gone), 0, TAU);
              }
            g.fill();
          }
          spray(g, o.drops, o.X, o.Y, k, 0.95, o.tones, 125 * u);
          for (const b of o.bits) {
            const e = 1 - ease.in(span(k, 0.62, 0.92)),
              x = o.X + Math.cos(b.a) * b.v * k,
              y = o.Y + Math.sin(b.a) * b.v * k + 125 * u * k * k;
            if (o.im) put(g, o.im, x, y, b.z * e * Math.min(1, k * 12), { rot: b.spin * k });
            else K.ball(g, x, y, b.z * 0.42 * e * Math.min(1, k * 12), o.color);
          }
        };
        for (const o of all) if (!o.front) paint(o);
        letter(g, c, 2 - t, 0, 1 + q, 1 - q);
        for (const o of all) if (o.front) paint(o);
        for (const o of all) {
          const f = 1 - (o.hit - t) / o.fly;
          if (f <= 0 || f > 1) continue;
          const at = [
            lerp(o.fx, o.X, f),
            lerp(o.fy, o.Y, f * f) - Math.sin(f * PI) * 5 * u,
            o.size * lerp(o.fly < 0.2 ? 1.5 : 1.15, 1, f),
            { rot: o.spin * (1 - f) * 0.4 },
          ];
          if (o.name === 'lime') put(g, limeArt(), ...at);
          else K.sprite(g, o.name, ...at);
        }
      };
    },
  });

  // fat blobs of paint hit the stage around the letter, one big one right behind it; the paint runs down and slides away
  FX.add({
    name: 'paint-splats',
    sfx: 'stamp',
    time: 2.3,
    hide: 2,
    make(c) {
      const { u, s, W, H } = c,
        first = pick(unlike(c, SWEET)),
        colors = [first, ...K.shuffle(SWEET.filter((v) => v !== first))],
        soft = jelly();
      const spots = [
        [0, 0.02, 17.5, 0],
        [-0.66, -0.8, 11, 0.13],
        [0.7, -0.84, 13, 0.24],
        [-0.62, 0.72, 9.5, 0.34],
        [0.66, 0.76, 11, 0.45],
        [0.02, -1.08, 8.5, 0.55],
        [-1.42, -0.62, 9.5, 0.65],
        [1.55, -0.6, 9, 0.75],
        [-1.42, 0.8, 8, 0.84],
        [1.42, 0.84, 7.5, 0.92],
      ];
      const all = spots.map(([x0, y, r, hit], i) => {
        const x = c.x + x0 * s < 0 || c.x + x0 * s > W ? -x0 - Math.sign(x0) * 0.7 : x0; // no room there: to the other side
        const R = r * u,
          X = clamp(c.x + x * s, 4 * u, W - 4 * u),
          Y = Math.max(8 * u, c.y + y * s),
          arms = armsOf(i ? 10 : 15, [1.12 * R, 1.6 * R], [0.11 * R, 0.21 * R]);
        for (const o of arms) if (Math.sin(o.a) > 0.45) o.out = R * rand(1.02, 1.15); // below it the paint runs down instead
        return {
          X,
          Y,
          R,
          hit: i ? hit : -0.05,
          tones: liquid(colors[i % 8]),
          arms,
          gone: (i ? 1.4 : 1.3) + i * 0.035 + rand(0, 0.05),
          runs: [-0.52, 0.02, 0.5].map((q) => {
            const x2 = q + rand(-0.1, 0.1);
            return { x: X + x2 * R, y: Y + Math.sqrt(0.74 - x2 * x2) * R * 0.8, w: rand(0.1, 0.165) * R, len: rand(0.5, 1.5) * R, v: rand(0.6, 1) };
          }),
          dots: Array.from({ length: 6 }, () => ({ a: rand(-PI, 0.3), d: rand(1.5, 2) * R, r: rand(0.06, 0.14) * R })),
          drops: c.many(9, () => ({ a: rand(0, TAU), v: rand(40, 110) * u, r: rand(0.8, 1.7) * u })),
        };
      });
      let last = -1;
      const paint = (g, o, t) => {
        const k = t - o.hit,
          out = Math.max(0, t - o.gone) / 0.55;
        if (k < 0 || out > 1) return;
        const fall = (H - o.Y + 3 * o.R) * out * out,
          long = 1 + out * 0.6,
          grow = ease.back(span(k, -0.03, 0.17));
        const to = (x, y) => [o.X + (x - o.X) * (1 - 0.35 * out), o.Y + (y - o.Y) * long + fall],
          path = splat(o.arms, o.X, o.Y, o.R * 0.86 * grow, grow, to);
        for (const r of o.runs) {
          const l = r.x - r.w * 2.2,
            e = r.y + r.len * ease.out(span(k, 0.1, 0.1 + r.v));
          if (e > r.y + r.w && grow > 0.9) {
            path.moveTo(...to(l, r.y));
            tongue(path, l, r.x + r.w * 2.2, r.y, r.x, r.w, e, to);
            path.closePath();
          }
        }
        for (const d of o.dots) {
          const [x, y] = to(o.X + Math.cos(d.a) * d.d * grow, o.Y + Math.sin(d.a) * d.d * grow);
          path.moveTo(x + d.r, y);
          path.arc(x, y, d.r * grow, 0, TAU);
        }
        wet(g, path, o.tones[1], o.tones[2], Math.max(0.8 * u, o.R * 0.07));
        const [x, y] = to(o.X, o.Y),
          r = o.R * 0.66 * grow;
        g.strokeStyle = 'rgba(255,255,255,.88)';
        g.lineWidth = o.R * 0.11;
        g.beginPath();
        g.arc(x, y, r, -1.25, -0.5);
        g.moveTo(x + Math.cos(-0.22) * r, y + Math.sin(-0.22) * r);
        g.arc(x, y, r, -0.22, -0.16);
        for (const q of o.runs) {
          const e = q.y + q.len * ease.out(span(k, 0.1, 0.1 + q.v)),
            [px, py] = to(q.x + q.w * 0.4, e - q.w * 1.1);
          if (e > q.y + q.w * 3) {
            g.moveTo(px, py - q.w);
            g.lineTo(px, py);
          }
        }
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.beginPath();
        for (const a of o.arms)
          if (Math.cos(a.a) - Math.sin(a.a) > 0) {
            const [px, py] = to(o.X + Math.cos(a.a) * (a.out * grow - a.w), o.Y + Math.sin(a.a) * (a.out * grow - a.w));
            g.moveTo(px + a.w * 0.6, py - a.w * 0.3);
            g.arc(px + a.w * 0.3, py - a.w * 0.3, a.w * 0.3, 0, TAU);
          }
        g.fill();
        spray(g, o.drops, o.X, o.Y, k, 0.6, o.tones, 110 * u, o.R * 0.8);
      };
      return (g, t, p, dt) => {
        for (const o of all) if (o.hit > last && o.hit <= t) soft.push(o === all[0] ? 5 : 1.4);
        last = t;
        const q = soft.step(dt) * clamp((2 - t) * 6);
        for (const o of all) {
          paint(g, o, t);
          if (o === all[0]) letter(g, c, 2 - t, 0, 1 + q, 1 - q);
        }
        for (const o of all) {
          const f = 1 - (o.hit - t) / 0.16;
          if (f > 0 && f < 1)
            drop(
              g,
              lerp(c.x, o.X, f),
              lerp(c.y, o.Y, f) - Math.sin(f * PI) * 12 * u,
              o.R * lerp(0.2, 0.55, f),
              o.tones,
              heading(o.X - c.x, o.Y - c.y - Math.cos(f * PI) * 30 * u)
            );
        }
      };
    },
  });

  const bubbleArt = (color) =>
    art('bubble' + color, 128, 128, (q) => {
      oval(q, 0, 0, 0.94, 0.94, 0, rad(q, 0, 0, 0.94, ['rgba(255,255,255,.1)', 0], [color + '33', 0.6], [color + 'aa', 0.88], [color, 1]));
      q.lineWidth = 0.05;
      q.strokeStyle = 'rgba(255,255,255,.6)';
      K.circle(q, 0, 0, 0.92);
      q.stroke();
      oval(q, 0.36, -0.44, 0.26, 0.14, 0.75, 'rgba(255,255,255,.95)');
      oval(q, 0.62, -0.1, 0.07, 0.1, 0.2, 'rgba(255,255,255,.8)');
      q.strokeStyle = 'rgba(255,255,255,.55)';
      q.lineWidth = 0.09;
      q.beginPath();
      q.arc(0, 0, 0.7, 2, 3);
      q.stroke();
    });
  /** a soft puff of steam or powder */
  const puffArt = (color, seed = 0) =>
    art('puff' + color + seed, 256, 256, (q) => {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4 + seed,
          d = Math.sqrt((i + 0.5) / 26) * 0.56,
          x = Math.cos(a) * d,
          y = Math.sin(a) * d,
          r = 0.26 + 0.12 * Math.abs(Math.sin(i * 7.3 + seed)),
          k = clamp(0.5 + (x - y) * 0.75);
        oval(
          q,
          x,
          y,
          r,
          r,
          0,
          rad(
            q,
            x,
            y,
            r,
            [mix(K.shade(color, -0.2), K.shade(color, 0.5), k, 0.75), 0],
            [mix(K.shade(color, -0.2), K.shade(color, 0.5), k, 0.5), 0.5],
            [mix(K.shade(color, -0.2), K.shade(color, 0.5), k, 0), 1]
          )
        );
      }
    });
  /** a colour between two rgb(...) colours, with alpha */
  function mix(a, b, k, alpha) {
    const p = a.match(/\d+/g),
      q = b.match(/\d+/g);
    return `rgba(${p.map((v, i) => Math.round(lerp(+v, +q[i], k))).join(',')},${alpha})`;
  }

  // a round flask tips over and pours glowing potion on the letter; bubbles in all colours and steam rise from it
  FX.add({
    name: 'potion-pour',
    sfx: 'bubbles',
    time: 2.5,
    hide: 2.2,
    make(c) {
      const { u, s } = c,
        [px, top] = peakAt(c),
        side = c.x > c.W * 0.4 ? -1 : 1,
        B = 0.36 * s,
        color = pick(unlike(c, ['#ff4fc0', '#35d95a', '#22c3ff', '#a45bff', '#ffb31f'])),
        tones = liquid(color),
        coat = runny(c, tones, 0.72),
        HIT = 0.3;
      const mouth = 1.95 * B,
        tilt = 1.98,
        X = px + side * Math.sin(tilt) * mouth,
        Y = Math.max(B * 1.08, top - 0.3 * s + Math.cos(tilt) * mouth);
      const bubbles = c.many(30, (i) => ({
        x: rand(-0.42, 0.42) * s,
        y: rand(-0.35, 0.3) * s,
        t: HIT + 0.05 + i * 0.045 + rand(0, 0.1),
        r: rand(1.7, 5) * u,
        v: rand(28, 52) * u,
        w: rand(0, 9),
        life: rand(0.55, 1),
        im: bubbleArt(i % 3 ? color : pick(SWEET)),
      }));
      const steam = c.many(11, (i) => ({
        x: rand(-0.3, 0.3) * s,
        t: HIT + i * 0.11,
        r: rand(8, 13) * u,
        w: rand(0, 9),
        im: puffArt(i % 2 ? '#ffffff' : color, i % 3),
      }));
      const splash = c.many(14, () => ({ a: rand(-PI + 0.2, -0.2), v: rand(30, 75) * u, r: rand(0.9, 1.9) * u }));
      return (g, t) => {
        const turn =
            -side *
            pose(t, [0, -0.2], [0.05, -0.35], [0.2, tilt + 0.12, ease.inOut], [0.34, tilt], [1.12, tilt + 0.16], [1.36, -0.25, ease.inOut], [1.5, 0]),
          full = lerp(-0.42, 0.55, span(t, 0.2, 1.15)),
          away = ease.in(span(t, 1.42, 1.8)),
          k = t - HIT;
        const fx = X,
          fy = Y - away * 60 * u - Math.sin(t * 5) * 0.6 * u,
          size = ease.back(span(t, -0.05, 0.14)),
          sin = Math.sin(turn),
          cos = Math.cos(turn),
          M = (x, y) => [fx + (x * cos - y * sin) * B * size, fy + (x * sin + y * cos) * B * size],
          [mx, my] = M(-side * -0.2, -1.95);
        K.glow(g, c.x, c.y, s * 1.15, color, 0.8 * K.fade(t / 2.4, 0.08, 0.3));
        puddle(g, c.x, c.floor + 0.01 * s, ease.out(span(t, 0.75, 1.3)) * (1 - ease.in(span(t, 1.8, 2.3))) * s * 0.5, tones);
        letter(g, c, 2.2 - t);
        for (const o of steam) {
          const q = (t - o.t) / 1.05;
          if (q > 0 && q < 1)
            put(g, o.im, c.x + o.x + Math.sin(o.w + q * 4) * 4 * u, top + 0.1 * s - q * 34 * u, o.r * (1 + 1.5 * q), {
              alpha: 0.6 * Math.sin(PI * q) ** 0.7,
              rot: o.w + q,
            });
        }
        // the stream: from the mouth of the flask down to the letter, thinner at the end
        const from = span(t, 1.12, 1.3),
          to = span(t, 0.16, HIT);
        if (to > 0 && from < 1) {
          const pts = [];
          for (let i = 0; i <= 14; i++) {
            const q = lerp(from ** 1.5, to, i / 14);
            pts.push([
              lerp(mx, px, 1 - (1 - q) ** 2) + Math.sin(q * 7 - t * 16) * 0.5 * u,
              lerp(my, top + 2 * u, q * q * 0.75 + q * 0.25),
              (3.1 - q * 0.9 + Math.sin(q * 9 - t * 22) * 0.35) * u,
            ]);
          }
          ribbon(g, pts, color, true);
        }
        coat(g, k, ease.in(span(t, 1.5, 2.15)));
        for (const d of [0, 0.4]) spray(g, splash, px, top - u, k - d, 0.65, tones, 120 * u, 4 * u);
        // the flask: glass, the potion that always stays level, light on the glass
        if (away < 1) {
          const glass = () => {
            g.beginPath();
            g.moveTo(-0.3, -1.85);
            g.lineTo(-0.3, -1.15);
            g.quadraticCurveTo(-0.32, -0.98, -0.5, -0.87);
            g.arc(0, 0, 1, -PI / 2 - 0.525, -PI / 2 + 0.525, true);
            g.quadraticCurveTo(0.32, -0.98, 0.3, -1.15);
            g.lineTo(0.3, -1.85);
            g.closePath();
          };
          g.save();
          g.translate(fx, fy);
          g.scale(B * size, B * size);
          g.rotate(turn);
          glass();
          g.fillStyle = 'rgba(214,246,255,.34)';
          g.fill();
          g.save();
          g.clip();
          g.rotate(-turn);
          const wave = Math.sin(t * 13) * 0.06,
            level = full + 0.0;
          g.fillStyle = tones[1];
          g.beginPath();
          g.moveTo(-3, 3);
          g.lineTo(-3, level + wave);
          g.bezierCurveTo(-1, level - wave * 3, 1, level + wave * 3, 3, level - wave);
          g.lineTo(3, 3);
          g.fill();
          g.fillStyle = tones[0];
          g.beginPath();
          g.ellipse(0, level, 1.02 * Math.sqrt(Math.max(0.05, 1 - level * level)), 0.11, wave, 0, TAU);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,.55)';
          g.beginPath();
          for (let i = 0; i < 6; i++) {
            const q = (t * 0.9 + i * 0.37) % 1,
              x = Math.sin(i * 5) * 0.6,
              y = lerp(0.95, level + 0.1, q);
            if (y > level) {
              g.moveTo(x + 0.08, y);
              g.arc(x, y, 0.05 + 0.04 * (i % 3), 0, TAU);
            }
          }
          g.fill();
          g.restore();
          glass();
          g.strokeStyle = 'rgba(16,74,96,.75)';
          g.lineWidth = 0.1;
          g.stroke();
          glass();
          g.strokeStyle = 'rgba(235,252,255,.95)';
          g.lineWidth = 0.045;
          g.stroke();
          K.box(g, -0.42, -2, 0.84, 0.2, 0.1);
          g.fillStyle = '#d8f6ff';
          g.fill();
          g.strokeStyle = 'rgba(16,74,96,.75)';
          g.lineWidth = 0.05;
          g.stroke();
          g.rotate(-turn);
          g.strokeStyle = 'rgba(255,255,255,.9)';
          g.lineWidth = 0.11;
          g.beginPath();
          g.arc(0, 0, 0.78, -1.15, -0.35);
          g.stroke();
          g.beginPath();
          g.arc(0, 0, 0.78, -0.12, -0.05);
          g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.4)';
          g.lineWidth = 0.07;
          g.beginPath();
          g.arc(0, 0, 0.8, 2, 2.9);
          g.stroke();
          g.restore();
        }
        for (const o of bubbles) {
          const q = (t - o.t) / o.life;
          if (q < 0 || q > 1.12) continue;
          const x = c.x + o.x + Math.sin(o.w + t * 5) * 2.4 * u,
            y = c.y + o.y - o.v * (t - o.t) * (0.6 + 0.4 * q);
          if (q < 1)
            put(g, o.im, x, y, 2 * o.r * ease.back(span(q, 0, 0.25)), {
              sx: 1 + 0.05 * Math.sin(t * 11 + o.w),
              sy: 1 - 0.05 * Math.sin(t * 11 + o.w),
            });
          else {
            g.strokeStyle = '#fff';
            g.lineWidth = 0.7 * u;
            g.globalAlpha = (1.12 - q) / 0.12;
            g.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * TAU + o.w,
                r = o.r * (1 + (q - 1) * 5);
              g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
              g.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
            }
            g.stroke();
            g.globalAlpha = 1;
          }
        }
      };
    },
  });

  /* ==================================================== weather, wind and powder */

  /** a puffy cloud, wider than high */
  const CLOUD = [
    [-0.84, 0.2, 0.16],
    [0.82, 0.16, 0.18],
    [-0.6, 0.06, 0.3],
    [0.52, -0.04, 0.34],
    [-0.24, -0.18, 0.38],
    [0.16, -0.26, 0.38],
    [-0.4, 0.24, 0.27],
    [0.4, 0.24, 0.28],
    [0, 0.2, 0.36],
  ];
  const cloudArt = (light, main, dark) =>
    art('cloud' + main, 512, 342, (q) => {
      q.scale(0.95, 0.95);
      for (const [x, y, r] of CLOUD) oval(q, x - 0.015, y + 0.035, r + 0.02, r + 0.02, 0, dark);
      for (const [x, y, r] of CLOUD)
        oval(
          q,
          x,
          y,
          r,
          r,
          0,
          stops(q.createRadialGradient(x + r * 0.35, y - r * 0.45, 0, x, y, r * 1.02), [light, [light, 0.25], [main, 0.75], [main, 0.9], dark])
        );
      for (const [x, y, r] of CLOUD)
        oval(
          q,
          x + r * 0.05,
          y - r * 0.02,
          r * 0.86,
          r * 0.84,
          0,
          stops(q.createRadialGradient(x + r * 0.35, y - r * 0.45, 0, x, y, r * 0.86), [light, [light, 0.3], main])
        );
      q.strokeStyle = 'rgba(255,255,255,.85)';
      q.lineWidth = 0.035;
      q.beginPath();
      q.arc(0.16, -0.26, 0.31, -1.25, -0.45);
      q.stroke();
      q.beginPath();
      q.arc(0.52, -0.04, 0.27, -0.95, -0.35);
      q.stroke();
    });
  /** a face: mood 0 = grumpy, 1 = happy. r = the size of the head */
  function face(g, x, y, r, mood) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    const ink = '#2c3262',
      open = 1 - Math.sin(PI * clamp(mood * 1.6)) * 0.95;
    oval(g, -0.5, 0.16, 0.13, 0.085, 0, 'rgba(255,110,150,.6)');
    oval(g, 0.5, 0.16, 0.13, 0.085, 0, 'rgba(255,110,150,.6)');
    g.strokeStyle = ink;
    g.lineWidth = 0.075;
    for (const s of [-1, 1]) {
      if (mood < 0.62) {
        oval(g, s * 0.28, -0.02, 0.085, 0.12 * open, 0, ink);
        oval(g, s * 0.28 + 0.03, -0.065, 0.032, 0.038 * open, 0, '#fff');
      } else {
        g.beginPath();
        g.arc(s * 0.28, 0.05, 0.11, PI * 1.12, PI * 1.88);
        g.stroke();
      }
      if (mood < 0.7) {
        const up = mood * 0.16;
        g.beginPath();
        g.moveTo(s * 0.44, -0.25 - up * 0.6);
        g.quadraticCurveTo(s * 0.3, -0.27 - up * 1.4, s * 0.13, -0.15 - up * 1.6);
        g.stroke();
      }
    }
    if (mood < 0.5) {
      g.lineWidth = 0.07;
      g.beginPath();
      g.moveTo(-0.13, 0.27);
      g.quadraticCurveTo(-0.06, 0.18, 0, 0.25);
      g.quadraticCurveTo(0.06, 0.32, 0.13, 0.24);
      g.stroke();
    } else {
      const w = 0.26 * span(mood, 0.4, 1);
      g.fillStyle = '#8e1f3f';
      g.beginPath();
      g.moveTo(-w, 0.17);
      g.quadraticCurveTo(0, 0.21, w, 0.17);
      g.bezierCurveTo(w * 0.85, 0.17 + w * 1.25, -w * 0.85, 0.17 + w * 1.25, -w, 0.17);
      g.fill();
      oval(g, 0, 0.17 + w * 0.72, w * 0.5, w * 0.24, 0, '#ff7d93');
    }
    g.restore();
  }
  const sunArt = () =>
    art('sun', 320, 320, (q) => {
      oval(q, 0, 0, 0.97, 0.97, 0, '#f08a00');
      oval(
        q,
        0.015,
        -0.02,
        0.93,
        0.93,
        0,
        stops(q.createRadialGradient(0.35, -0.42, 0, 0, 0, 0.98), ['#fffbd0', ['#ffe75a', 0.3], ['#ffcf24', 0.7], '#ffa90f'])
      );
      q.strokeStyle = 'rgba(255,255,255,.85)';
      q.lineWidth = 0.06;
      q.beginPath();
      q.arc(0, 0, 0.78, -1.2, -0.45);
      q.stroke();
    });
  const raysArt = () =>
    art('rays', 448, 448, (q) => {
      for (const [d, c] of [
        [0.03, '#e88400'],
        [0, '#ffc21a'],
      ]) {
        q.fillStyle = q.strokeStyle = c;
        q.lineWidth = 0.05;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU,
            l = i % 2 ? 0.78 : 0.95,
            w = 0.13;
          q.beginPath();
          q.moveTo(Math.cos(a - w) * 0.55, Math.sin(a - w) * 0.55 + d);
          q.lineTo(Math.cos(a) * l, Math.sin(a) * l + d);
          q.lineTo(Math.cos(a + w) * 0.55, Math.sin(a + w) * 0.55 + d);
          q.closePath();
          q.fill();
          q.stroke();
        }
      }
    });
  const boltArt = () =>
    art('bolt', 192, 320, (q) => {
      const bolt = (x, y, k, c, w) => {
        q.fillStyle = q.strokeStyle = c;
        q.lineWidth = w;
        q.beginPath();
        for (const [a, b] of [
          [0.2, -0.88],
          [-0.4, 0.12],
          [-0.04, 0.12],
          [-0.24, 0.88],
          [0.42, -0.16],
          [0.06, -0.16],
          [0.42, -0.88],
        ])
          q.lineTo(a * k + x, b * k + y);
        q.closePath();
        q.fill();
        q.stroke();
      };
      bolt(-0.02, 0.02, 0.92, '#d86a00', 0.17);
      bolt(0, 0, 0.92, '#ffd91f', 0.08);
      bolt(0.03, -0.02, 0.68, '#fff6a8', 0.03);
    });

  // a small grumpy cloud rumbles over the letter with rain and chunky toy lightning, then it smiles and becomes a sun
  FX.add({
    name: 'storm-cloud',
    sfx: 'rain',
    time: 2.6,
    hide: 1.7,
    make(c) {
      const { u, s } = c,
        [px, top] = peakAt(c),
        X = c.x,
        Y = Math.max(0.3 * s, top - 0.42 * s),
        wide = 1.5 * s,
        BOLTS = [
          [0.2, -0.5],
          [0.52, 0.52],
          [0.84, -0.42],
        ],
        SMILE = 1.2,
        water = liquid('#38b6ff');
      c.sound('drums', 0.18);
      c.sound('chime', SMILE + 0.1);
      const rain = c.many(54, (i) => {
        const x = X + rand(-0.6, 0.6) * s,
          land = topAt(c, x),
          y2 = land === undefined ? c.floor + rand(0, 5) * u : land,
          y1 = Y + 0.22 * s;
        return { x, y1, y2, t: 0.1 + i * 0.02 + rand(0, 0.03), d: (y2 - y1) / (165 * u), r: rand(1, 1.7) * u, bits: [rand(0.5, 1), rand(0.5, 1)] };
      });
      const puffs = c.many(9, (i) => ({ a: (i / 9) * TAU, d: rand(0.5, 0.8) * s, r: rand(0.2, 0.36) * s }));
      let shook = 0;
      return (g, t) => {
        const near = BOLTS.map(([b]) => t - b),
          kick = near.reduce(
            (v, k) =>
              v + (k > -0.1 && k < 0.22 ? (k < 0 ? -0.1 * Math.sin((((k + 0.1) / 0.1) * PI) / 2) : 0.2 * Math.cos(k * 28) * (1 - k / 0.22)) : 0),
            0
          ),
          storm = t < SMILE,
          mood = span(t, SMILE - 0.12, SMILE + 0.12),
          sun = span(t, SMILE + 0.1, SMILE + 0.5),
          end = ease.in(span(t, 2.2, 2.55));
        if (shook < 3 && t > BOLTS[shook][0]) {
          shook++;
          K.shake(3, 0.22);
        }
        const x = X + (storm ? Math.sin(t * 58) * 0.7 * u * span(t, 0.1, 0.3) : 0),
          y = lerp(-0.1 * s, Y, ease.back(span(t, -0.12, 0.22))) + Math.sin(t * 6) * u;
        puddle(g, c.x, c.floor + 0.02 * s, 0.5 * s * ease.out(span(t, 0.3, 1.1)) * (1 - ease.in(span(t, 1.4, 1.95))), [
          '#aee6ff',
          '#4cc2ff',
          '#1c78c9',
        ]);
        const hot = near.some((k) => k > 0 && k < 0.16);
        letter(g, c, 1.7 - t, 0, hot ? 1.05 : 1, hot ? 0.95 : 1, storm ? Math.sin(t * 46) * 0.012 * span(t, 0.12, 0.3) : 0);
        for (const o of rain) {
          const k = t - o.t;
          if (k < 0) continue;
          if (k < o.d) drop(g, o.x, lerp(o.y1, o.y2, k / o.d), o.r, water);
          else {
            const e = (k - o.d) / 0.2;
            if (e < 1)
              for (const [i, d] of [-1, 1].entries())
                drop(g, o.x + d * o.bits[i] * 7 * u * e, o.y2 - Math.sin(e * PI) * o.bits[i] * 5 * u, 0.7 * u * (1 - e * 0.5), water);
          }
        }
        for (const [i, [b, bx]] of BOLTS.entries()) {
          // the bolts pop out of the cloud, stand for a moment and drop into the floor
          const k = t - b;
          if (k < 0 || k > 0.5) continue;
          const h = c.floor - Y - 0.12 * s,
            z = h * 1.05,
            grow = ease.out(span(k, 0, 0.09)),
            out = ease.in(span(k, 0.24, 0.42)),
            bxx = X + bx * s;
          put(g, boltArt(), bxx, Y + 0.12 * s + h * (0.5 * grow + 0.5 * out), z * grow * (1 - out), {
            rot: bx * -0.35 + Math.sin(k * 40) * 0.03 * (1 - out),
            sx: 1.15 - 0.15 * grow,
          });
          const e = span(k, 0.07, 0.5);
          if (e > 0)
            for (let j = 0; j < 7; j++) {
              const a = (-PI * (j + 0.5)) / 7,
                r = 13 * u * ease.out(e);
              put(g, starArt('#ffd028'), bxx + Math.cos(a) * r + i, c.floor + Math.sin(a) * r * 0.9 + 14 * u * e * e, 4.6 * u * (1 - e), {
                rot: j + e * 3,
              });
            }
        }
        if (sun > 0) {
          const z = s * 0.62 * ease.back(sun) * (1 - end);
          K.glow(g, X, y, z * 2.1, '#ffd23f', 0.75);
          put(g, raysArt(), X, y, z * 2.05 * (1 + 0.05 * Math.sin(t * 9)), { rot: t * 1.3 });
          put(g, sunArt(), X, y, z * 1.12);
          for (const o of puffs) {
            const e = span(t, SMILE + 0.08, SMILE + 0.62),
              r = o.r * (1 - ease.in(e));
            put(
              g,
              cloudArt('#ffffff', '#eaf3ff', '#a9c0ea'),
              X + Math.cos(o.a) * (0.3 * s + o.d * ease.out(e)),
              y + Math.sin(o.a) * (0.12 * s + o.d * 0.5 * ease.out(e)),
              2.7 * r
            );
          }
        }
        const gone = ease.in(span(t, SMILE + 0.06, SMILE + 0.26));
        if (gone < 1) {
          const o = { sx: 1 + kick * 0.7 + gone * 0.25, sy: 1 - kick + gone * 0.25, alpha: 1 - gone };
          put(g, cloudArt('#c9d8f7', '#8ea4d6', '#5567a4'), x, y, wide * ease.back(span(t, -0.1, 0.16)), o);
          if (mood > 0) put(g, cloudArt('#ffffff', '#eaf3ff', '#a9c0ea'), x, y, wide, { ...o, alpha: mood * (1 - gone) });
        }
        if (end < 1) face(g, x, y + 0.03 * s - kick * 0.05 * s, lerp(0.36, 0.33, gone) * s * (1 - end), mood); // the smile stays while the cloud turns into the sun
      };
    },
  });

  // a candy-coloured toy tornado whirls the letter around once, picks up toys and spins across the stage with them
  FX.add({
    name: 'toy-tornado',
    sfx: 'wind',
    time: 2.5,
    hide: 1.75,
    make(c) {
      const { u, s, W } = c,
        dir = c.x < W / 2 ? 1 : -1,
        foot = c.floor + 2 * u,
        high = Math.min(1.65 * s, foot - 10 * u),
        TURNS = 6.5,
        BACK = 0.98;
      const names = K.shuffle([
        'teddy-bear',
        'soccer-ball',
        'duck',
        'automobile',
        'robot',
        'yo-yo',
        'drum',
        'locomotive',
        'sailboat',
        'kick-scooter',
        'rocket',
        'trumpet',
      ]);
      c.sound('twirl', 0.3);
      c.sound('whoosh', 1.15);
      const toys = c.many(9, (i) => ({
        name: names[i],
        h: 0.2 + 0.7 * (i / 8),
        a: i * 2.4 + rand(0, 0.5),
        v: rand(5.4, 6.8),
        z: rand(10.5, 13.5) * u,
        t: 0.08 + i * 0.05,
        w: rand(0, 9),
      }));
      const dust = c.many(26, (i) => ({ t: i * 0.085, a: rand(-2.9, -0.2), v: rand(14, 34) * u, r: rand(4, 8) * u, im: puffArt('#f0c896', i % 3) }));
      const wind = c.many(7, (i) => ({ h: 0.12 + 0.8 * (i / 6), a: i * 2.1, v: rand(9, 13), long: rand(1.1, 1.9), far: rand(1.2, 1.4) }));
      /** the middle of the funnel at the height h = 0..1; the upper part always follows a little later */
      const mid = (t, h) => {
        const q = Math.max(0, t - h * 0.13),
          sway = Math.sin(q * 7 + h * 2.6) * 0.07 * s * h;
        return sway + pose(q, [0, c.x], [0.62, c.x], [0.95, c.x - dir * 0.34 * s], [2.2, dir > 0 ? W + 0.75 * s : -0.75 * s, ease.in]);
      };
      const wide = (h) => (0.08 + 0.46 * h ** 1.25) * s,
        level = (h) => foot - h * high,
        TILT = 0.26;
      return (g, t) => {
        const grow = ease.out(span(t, -0.06, 0.34)),
          whirl = t * 15,
          bands = [
            ['#ffffff', '#b9a4ea', 0],
            ['#ff8fd0', '#c4408f', PI * 0.66],
            ['#7fe0ff', '#2c93cb', PI * 1.33],
          ];
        /** half turns of the three candy bands: the far ones, darker, or the near ones */
        const half = (near) => {
          g.lineCap = 'butt';
          for (const [color, inside, off] of bands)
            for (let n = -Math.ceil((whirl + off) / PI) - 1; n < TURNS * 2 + 2; n++) {
              if ((n % 2 === 0) !== near) continue;
              const pts = [];
              for (let i = 0; i <= 9; i++) {
                const v = (n + i / 9) * PI,
                  h = (v + (whirl % TAU) + off) / (TURNS * TAU);
                if (h >= 0 && h <= grow) pts.push([mid(t, h) + Math.cos(v) * wide(h), level(h) + Math.sin(v) * wide(h) * TILT, h]);
              }
              if (pts.length < 2) continue;
              const w = lerp(1.6, 4.4, pts[pts.length >> 1][2]) * u;
              const line = (dy) => {
                g.beginPath();
                for (const [x, y] of pts) g.lineTo(x, y + dy);
                g.stroke();
              };
              g.lineWidth = w;
              g.strokeStyle = near ? K.shade(color, -0.2) : inside;
              line(near ? w * 0.22 : 0);
              if (near) {
                g.lineWidth = w * 0.72;
                g.strokeStyle = color;
                line(-w * 0.05);
              }
            }
          g.lineCap = 'round';
          const rim = near
            ? [
                [0.8, 3.4, '#e89a00'],
                [0, 2.7, '#ffe04a'],
              ]
            : [[0, 3.4, '#d98a00']]; // the yellow rim on top
          for (const [dy, w, color] of rim) {
            g.strokeStyle = color;
            g.lineWidth = w * u;
            g.beginPath();
            g.ellipse(mid(t, grow), level(grow) + dy * u, wide(grow) * 1.03, wide(grow) * TILT * 1.03, 0, near ? 0 : PI, near ? PI : TAU);
            g.stroke();
          }
        };
        /** toys and wind lines that fly around the funnel, behind it or in front of it */
        const around = (near) => {
          for (const o of toys) {
            const k = t - o.t,
              a = o.a + o.v * k,
              d = Math.sin(a),
              h = lerp(0.05, o.h, ease.out(span(k, 0, 0.6))) + 0.02 * Math.sin(k * 5 + o.w);
            if (k < 0 || d > 0 !== near) continue;
            K.sprite(
              g,
              o.name,
              mid(t, h) + Math.cos(a) * wide(h) * 1.16,
              level(h) + d * wide(h) * 0.3,
              o.z * ease.back(span(k, 0, 0.2)) * (1 + 0.24 * d),
              { rot: Math.sin(k * 6 + o.w) * 0.5, flip: d > 0 }
            );
          }
          g.strokeStyle = near ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.4)';
          g.lineWidth = 0.8 * u;
          g.beginPath();
          for (const o of wind) {
            const a = (o.a + o.v * t) % TAU,
              h = o.h * grow,
              r = wide(h) * o.far;
            if (a < PI !== near || t < 0.1) continue;
            g.moveTo(mid(t, h) + Math.cos(a) * r, level(h) + Math.sin(a) * r * TILT);
            g.ellipse(mid(t, h), level(h), r, r * TILT, 0, a, a + o.long * Math.abs(Math.sin(a)));
          }
          g.stroke();
        };
        // the letter flies once around the funnel and lands on its feet again. near = 1 in front, -1 behind
        const q = ease.sine(span(t, 0.1, BACK)),
          a = PI / 2 + TAU * q * dir,
          near = Math.sin(a),
          k = t - BACK,
          sq = k > 0 ? 0.24 * Math.cos(k * 25) * Math.exp(-k * 7) * clamp(1 - k / 0.5) : 0;
        const fly = () => {
          const z = 1 - 0.14 * (1 - near);
          g.save();
          g.translate(c.x + Math.cos(a) * 0.62 * s, c.y);
          g.scale(z, z);
          g.translate(-c.x, -c.y);
          letter(g, c, 1.75 - t, Math.sin(PI * q) * 0.36 * s, 1 + sq, 1 - sq, Math.sin(PI * q) * Math.sin(t * 11) * 0.22);
          g.restore();
        };
        shadow(g, mid(t, 0), foot, 0.34 * s * grow, 0.35);
        half(false);
        around(false);
        if (near < 0) fly();
        half(true);
        if (near >= 0) fly();
        around(true);
        for (const o of dust) {
          const e = t - o.t,
            f = e / 0.6;
          if (f <= 0 || f >= 1) continue;
          put(g, o.im, mid(o.t, 0) + Math.cos(o.a) * o.v * e * 2, foot + Math.sin(o.a) * o.v * e, o.r * (0.6 + 1.3 * f), {
            alpha: 0.8 * (1 - f),
            rot: f * 2,
          });
        }
      };
    },
  });

  /** a thick cloud of powder: soft lumps in the shade, a lighter cap on each where the light falls, and fine grains around */
  const powderArt = (color, seed) =>
    art('powder' + color + seed, 256, 256, (q) => {
      const dark = K.shade(color, -0.42),
        main = K.shade(color, 0),
        light = K.shade(color, 0.58),
        some = (i, k) => (i * k + seed * 0.37) % 1;
      const lumps = Array.from({ length: 20 }, (_, i) => {
        const a = i * 2.4 + seed * 2,
          d = Math.sqrt((i + 0.5) / 20) * 0.58,
          x = Math.cos(a) * d + some(i, 0.73) * 0.2 - 0.1,
          y = Math.sin(a) * d + some(i, 0.41) * 0.2 - 0.1;
        return { x, y, r: Math.min(0.26 + 0.2 * some(i, 0.618), 0.97 - Math.hypot(x, y)), k: clamp(0.45 + (x - y) * 0.5) };
      });
      for (const { x, y, r, k } of lumps) {
        const v = 0.62 - 0.4 * k;
        oval(q, x, y, r, r, 0, rad(q, x, y, r, [mix(main, dark, v, 1), 0], [mix(main, dark, v, 0.9), 0.5], [mix(main, dark, v, 0), 1]));
      }
      for (const { x, y, r, k } of lumps.sort((a, b) => a.k - b.k)) {
        const X = x + r * 0.2,
          Y = y - r * 0.24,
          R = r * 0.72;
        oval(
          q,
          X,
          Y,
          R,
          R,
          0,
          rad(q, X, Y, R, [mix(main, light, k, 0.95), 0], [mix(main, light, k * 0.8, 0.7), 0.45], [mix(main, light, k * 0.6, 0), 1])
        );
      }
      for (let i = 0; i < 190; i++) {
        const a = some(i, 0.7549) * TAU,
          d = 0.45 + 0.53 * some(i, 0.5698) ** 1.5;
        q.fillStyle = i % 2 ? main : light;
        q.globalAlpha = 1.1 - d;
        K.circle(q, Math.cos(a) * d, Math.sin(a) * d, 0.006 + 0.012 * some(i, 0.31));
        q.fill();
      }
    });

  // thick clouds of pure colour powder puff out from behind the letter and mix like at a colour festival
  FX.add({
    name: 'color-smoke',
    sfx: 'whooshes',
    time: 2.4,
    hide: 1.95,
    make(c) {
      const { u, s } = c,
        colors = K.shuffle(['#ff2f92', '#ffc400', '#12b8ff', '#ff6a00', '#2ecc40', '#9b3dff']),
        puffs = [],
        grains = [];
      c.sound('boom', 0.02);
      // every burst: from where, in which direction, when
      [
        [-0.2, 0.2, -2.45, 0],
        [0.2, 0.2, -0.7, 0.03],
        [0, -0.1, -1.57, 0.2],
        [-0.25, 0.1, -2.85, 0.42],
        [0.25, 0.1, -0.3, 0.56],
        [0, 0, -1.45, 0.8],
      ].forEach(([x, y, dir, at], i) => {
        const from = { x: c.x + x * s, y: c.y + y * s, color: colors[i] };
        c.many(6, (j) =>
          puffs.push({
            ...from,
            a: dir + rand(-0.5, 0.5),
            d: (0.35 + (j / 6) * 0.95 + rand(0, 0.2)) * s,
            t: at + j * 0.014,
            r: rand(9, 12.5) * u,
            rot: rand(-0.5, 0.5),
            v: rand(-0.5, 0.5),
            im: powderArt(colors[i], j % 2),
            life: rand(1, 1.3),
            z: rand(0, 1),
          })
        );
        c.many(12, () => grains.push({ ...from, a: dir + rand(-0.8, 0.8), v: rand(0.8, 2) * s, t: at + rand(0, 0.05), r: rand(0.6, 1.4) * u }));
      });
      puffs.sort((a, b) => a.z - b.z);
      return (g, t) => {
        for (const o of puffs) {
          const q = (t - o.t) / o.life;
          if (q < 0 || q > 1) continue;
          const e = 1 - (1 - q) ** 4;
          put(g, o.im, o.x + Math.cos(o.a) * o.d * e, o.y + Math.sin(o.a) * o.d * e - 8 * u * q, 2 * o.r * lerp(0.55, 1.9, 1 - (1 - q) ** 2.6), {
            rot: o.rot + o.v * e,
            alpha: 1 - ease.sine(span(q, 0.3, 1)),
          });
        }
        const [up, sx, sy] = hop(t - 0.02, 0.42);
        letter(g, c, 1.95 - t, up * 0.35 * s, sx, sy);
        for (const o of grains) {
          const q = (t - o.t) / 1.1;
          if (q < 0 || q > 1) continue;
          const e = 1 - (1 - q) ** 3;
          g.fillStyle = o.color;
          K.circle(g, o.x + Math.cos(o.a) * o.v * e, o.y + Math.sin(o.a) * o.v * e + 26 * u * q * q, o.r * (1 - q ** 3));
          g.fill();
        }
      };
    },
  });

  /* ================================================== lamp, crystals and music */

  /** adds the soft neck between two drops of wax to a path; it gets thinner the farther they are apart. The answer is true when there is one. */
  function neck(p, a, b) {
    const d = Math.hypot(b.x - a.x, b.y - a.y),
      sum = a.r + b.r,
      v = 0.5 * (1 - span(d, sum, sum * 1.45));
    if (v <= 0.05 || d <= Math.abs(a.r - b.r) * 1.05) return;
    const dir = Math.atan2(b.y - a.y, b.x - a.x),
      in1 = d < sum ? Math.acos((a.r ** 2 + d * d - b.r ** 2) / (2 * a.r * d)) : 0,
      in2 = d < sum ? Math.acos((b.r ** 2 + d * d - a.r ** 2) / (2 * b.r * d)) : 0;
    const side = Math.acos((a.r - b.r) / d),
      w1 = in1 + (side - in1) * v,
      w2 = PI - in2 - (PI - in2 - side) * v,
      at = (o, w, r = o.r) => [o.x + Math.cos(w) * r, o.y + Math.sin(w) * r];
    const long = Math.min(v * 2.4, d / sum) * 0.9,
      bow = (from, w, to, z, k) => {
        const f = at(from, w),
          e = at(to, z);
        p.bezierCurveTo(
          f[0] + Math.cos(w - k) * from.r * long,
          f[1] + Math.sin(w - k) * from.r * long,
          e[0] + Math.cos(z + k) * to.r * long,
          e[1] + Math.sin(z + k) * to.r * long,
          ...e
        );
      };
    p.moveTo(...at(a, dir - w1));
    bow(a, dir - w1, b, dir - w2, -PI / 2);
    p.lineTo(...at(b, dir + w2));
    bow(b, dir + w2, a, dir + w1, -PI / 2);
    p.closePath();
    return true;
  }

  /** the glass of the lamp, in letter sizes around the middle of the letter */
  const glassPath = (q) => {
    q.beginPath();
    q.moveTo(-0.36, 0.38);
    q.bezierCurveTo(-0.68, 0.08, -0.36, -0.5, -0.21, -0.95);
    q.lineTo(0.21, -0.95);
    q.bezierCurveTo(0.36, -0.5, 0.68, 0.08, 0.36, 0.38);
    q.closePath();
  };
  /** the lamp in two pictures: glass and liquid behind the letter; reflections, golden foot and golden cap in front of it */
  const LAMP = 1.84,
    lampArt = (front, top, low) =>
      art('lamp' + front + top, 400, 560, (q) => {
        q.scale(2 / LAMP, 2 / LAMP);
        q.translate(0, 0.28);
        if (!front) {
          glassPath(q);
          q.fillStyle = lin(q, 0, -0.95, 0, 0.38, top, low);
          q.fill();
          q.save();
          q.clip();
          q.fillStyle = rad(q, 0, 0.42, 0.62, 'rgba(255,240,170,.85)', 'rgba(255,240,170,0)');
          q.fillRect(-1, -1, 2, 2);
          q.restore();
          q.strokeStyle = 'rgba(255,255,255,.5)';
          q.lineWidth = 0.012;
          q.stroke();
          return;
        }
        glassPath(q);
        q.save();
        q.clip();
        q.lineWidth = 0.1;
        q.strokeStyle = 'rgba(20,0,60,.28)';
        q.stroke();
        q.lineWidth = 0.035;
        q.strokeStyle = 'rgba(255,255,255,.55)';
        q.stroke();
        q.restore();
        q.strokeStyle = 'rgba(255,255,255,.85)';
        q.lineWidth = 0.045;
        q.beginPath();
        q.moveTo(0.4, 0.02);
        q.bezierCurveTo(0.37, -0.2, 0.28, -0.5, 0.2, -0.78);
        q.stroke();
        q.beginPath();
        q.moveTo(0.4, 0.13);
        q.lineTo(0.395, 0.17);
        q.stroke();
        q.strokeStyle = 'rgba(255,255,255,.4)';
        q.lineWidth = 0.03;
        q.beginPath();
        q.moveTo(-0.42, 0.12);
        q.bezierCurveTo(-0.42, -0.1, -0.32, -0.4, -0.24, -0.66);
        q.stroke();
        const metal = (w) => lin(q, -w, 0, w, 0, '#a85c00', ['#ffcf3a', 0.22], ['#ffb014', 0.5], ['#fff6b8', 0.74], ['#ffc92e', 0.84], '#c97800');
        const part = (w, ...pts) => {
          q.fillStyle = q.strokeStyle = '#8a4700';
          q.lineWidth = 0.045;
          q.beginPath();
          for (const [x, y] of pts) q.lineTo(x, y);
          for (const [x, y] of pts.reverse()) q.lineTo(-x, y);
          q.closePath();
          q.stroke();
          q.fillStyle = metal(w);
          q.fill();
        };
        part(0.24, [0.15, -1.15], [0.235, -0.92]);
        part(0.27, [0.25, -0.95], [0.25, -0.9]);
        part(0.45, [0.31, 0.44], [0.44, 0.58]);
        part(0.42, [0.4, 0.34], [0.3, 0.46]);
        part(0.47, [0.45, 0.57], [0.45, 0.6]);
      });

  // a big lava lamp pops up around the letter: soft blobs of wax rise in it, melt together and part again
  FX.add({
    name: 'lava-lamp',
    sfx: 'bubbles',
    time: 2.6,
    hide: 2.3,
    make(c) {
      const { u, s } = c,
        warm = c.color.slice(1, 3) > c.color.slice(3, 5); // more red than green in the letter: then the lamp is blue
      const [top, low, ...wax] = warm
        ? ['rgba(10,40,140,.86)', 'rgba(20,170,230,.86)', '#fff25a', '#8ff04a', '#22d6a0']
        : pick([
            ['rgba(66,22,150,.86)', 'rgba(230,60,190,.86)', '#ffe94a', '#ff9a1f', '#ff4f8f'],
            ['rgba(140,14,90,.86)', 'rgba(255,90,90,.86)', '#fff07a', '#ffc21f', '#ff7a1f'],
          ]);
      const drops = (n, small, big) =>
        c.many(n, (i) => ({
          r0: rand(small, big) * u,
          a: (i / n) * TAU + rand(0, 0.5),
          v: rand(2.7, 3.7),
          x0: (((i * 0.618) % 1) - 0.5) * 0.5 * s,
          w: rand(0, 9),
          x: 0,
          y: 0,
          r: 1,
        }));
      const far = drops(7, 4.4, 7),
        near = drops(5, 2.6, 4.4),
        pool = { x: 0, y: 0.92 * s, r: 0.62 * s },
        lid = { x: 0, y: -1.3 * s, r: 0.4 * s };
      const spots = c.many(8, (i) => ({ a: (i / 8) * TAU, d: rand(0.9, 1.2) * s, r: rand(15, 21) * u, color: wax[i % 3] })),
        splash = c.many(16, (i) => ({ a: rand(-2.7, -0.44), v: rand(45, 105) * u, r: rand(2, 3.6) * u, color: wax[i % 3] }));
      let hot;
      return (g, t) => {
        const up = ease.back(span(t, -0.07, 0.24)),
          off = ease.in(span(t, 2.06, 2.34)),
          crouch = Math.sin(PI * span(t, 1.92, 2.1)) * 0.07,
          wob = Math.sin(t * 13) * 0.03 * Math.exp(-t * 3),
          sx = (0.55 + 0.45 * up + wob + crouch) * (1 - off * 0.7),
          sy = (up - wob - crouch) * (1 - off),
          base = 0.6 * s;
        hot = hot || lin(g, 0, 0.4 * s, 0, -0.95 * s, ...wax);
        /** draws something as a part of the lamp, which grows from its foot */
        const lamp = (draw) => {
          if (sy <= 0.01) return;
          g.save();
          g.translate(c.x, c.y + base);
          g.scale(sx, sy);
          g.translate(0, -base);
          draw();
          g.restore();
        };
        const melt = (list, ends) => {
          // one path for all drops and the necks between them
          const balls = new Path2D(),
            necks = [],
            all = list.concat(ends);
          for (const o of list) {
            const h = 0.5 - 0.5 * Math.cos(o.a + o.v * t);
            o.y = lerp(0.36, -0.9, h) * s;
            o.r = o.r0 * (1.1 - 0.25 * h) * (1 + 0.06 * Math.sin(t * 7 + o.w));
            o.x = o.x0 * (1 - 0.55 * h) + Math.sin(t * 2.6 + o.w) * 2.4 * u;
          }
          all.forEach((a, i) => {
            balls.moveTo(a.x + a.r, a.y);
            balls.arc(a.x, a.y, a.r, 0, TAU);
            for (let j = i + 1; j < all.length; j++) {
              const p = new Path2D();
              if (neck(p, a, all[j])) necks.push(p);
            }
          });
          g.save();
          g.save();
          g.scale(s, s);
          glassPath(g);
          g.restore();
          g.clip();
          for (const [d, color] of [
            [0.9 * u, K.shade(wax[2], -0.35)],
            [0, hot],
          ]) {
            g.save();
            g.translate(-d, d);
            g.fillStyle = color;
            g.fill(balls);
            for (const p of necks) g.fill(p);
            g.restore();
          }
          g.fillStyle = 'rgba(255,255,255,.8)';
          g.beginPath();
          for (const o of list) {
            const x = o.x + o.r * 0.4,
              y = o.y - o.r * 0.45;
            if (all.some((b) => b !== o && Math.hypot(b.x - x, b.y - y) < b.r)) continue; // not inside its neighbour
            g.moveTo(x + o.r * 0.3, y);
            g.ellipse(x, y, o.r * 0.3, o.r * 0.17, 0.6, 0, TAU);
          }
          g.fill();
          g.restore();
        };
        const light = K.fade(t / 2.4, 0.08, 0.2);
        K.glow(g, c.x, c.y - 0.2 * s, 1.5 * s, wax[1], 0.55 * light);
        for (const o of spots) {
          const a = o.a + t * 0.9,
            r = o.d * ease.out(span(t, 0, 0.5));
          K.glow(g, c.x + Math.cos(a) * r * 1.25, c.y - 0.25 * s + Math.sin(a) * r * 0.75, o.r, o.color, 0.5 * light);
        }
        shadow(g, c.x, c.y + base, 0.55 * s * sx, 0.35 * light);
        lamp(() => {
          put(g, lampArt(false, top, low), 0, -0.28 * s, LAMP * s);
          melt(far, [pool, lid]);
        });
        const inside = ease.sine(span(t, 0, 0.3)) * (1 - ease.sine(span(t, 1.95, 2.25))),
          z = 1 - 0.17 * inside; // the letter floats in the lamp, a little smaller
        g.save();
        g.translate(c.x, c.y);
        g.scale(z, z);
        g.translate(-c.x, -c.y);
        letter(g, c, 2.3 - t, (Math.sin(t * 4.4) * 1.6 * u + 0.055 * s) * inside, 1, 1, Math.sin(t * 3.1) * 0.06 * inside);
        g.restore();
        lamp(() => {
          melt(near, []);
          put(g, lampArt(true), 0, -0.28 * s, LAMP * s);
        });
        const k = t - 2.18;
        if (k > 0)
          for (const o of splash)
            K.ball(
              g,
              c.x + Math.cos(o.a) * o.v * k,
              c.y + 0.42 * s + Math.sin(o.a) * o.v * k + 150 * u * k * k,
              o.r * (1 - span(k, 0.15, 0.4)),
              o.color
            );
      };
    },
  });

  /** a crystal that stands on its foot: three cut sides, a pointed top and light on the edges */
  const crystalArt = (color) =>
    art('crystal' + color, 192, 512, (q) => {
      const tone = (k) => K.shade(color, k),
        side = (c, ...pts) => {
          q.fillStyle = c;
          q.beginPath();
          for (const [x, y] of pts) q.lineTo(x, y);
          q.closePath();
          q.fill();
        };
      const tip = [0.05, -0.95],
        L = [-0.3, -0.52],
        R = [0.31, -0.42],
        l = [-0.1, -0.36],
        r = [0.16, -0.3],
        b = [
          [-0.24, 1],
          [-0.08, 1],
          [0.12, 1],
          [0.23, 1],
        ];
      q.strokeStyle = q.fillStyle = tone(-0.55);
      q.lineWidth = 0.05;
      q.beginPath();
      for (const [x, y] of [b[0], L, tip, R, b[3]]) q.lineTo(x, y);
      q.closePath();
      q.stroke();
      q.fill();
      side(lin(q, 0, -0.5, 0, 1, tone(-0.4), tone(-0.2), tone(0.1)), b[0], L, l, b[1]);
      side(lin(q, 0, -0.4, 0, 1, tone(0.3), tone(0), tone(-0.12), tone(0.35)), b[1], l, r, b[2]);
      side(lin(q, 0, -0.4, 0, 1, tone(0.75), tone(0.4), tone(0.55)), b[2], r, R, b[3]);
      side(tone(-0.18), L, tip, l);
      side(tone(0.55), l, tip, r);
      side(tone(0.86), r, tip, R);
      q.globalAlpha = 0.3;
      side('#fff', [-0.09, -0.1], [0.15, -0.24], [0.15, 0.02], [-0.09, 0.2]);
      q.globalAlpha = 0.18;
      side('#fff', [-0.085, 0.3], [0.13, 0.12], [0.13, 0.22], [-0.085, 0.42]);
      side('#fff', [-0.28, -0.2], [-0.11, 0], [-0.11, 0.24], [-0.27, 0.06]);
      q.globalAlpha = 1;
      q.strokeStyle = 'rgba(255,255,255,.85)';
      q.lineWidth = 0.02;
      q.beginPath();
      for (const line of [
        [b[1], l, tip],
        [b[2], r, tip],
        [L, l, r, R],
      ])
        line.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x, y));
      q.stroke();
      q.lineWidth = 0.035;
      q.strokeStyle = '#fff';
      q.beginPath();
      q.moveTo(0.255, -0.36);
      q.lineTo(0.23, 0.05);
      q.moveTo(0.225, 0.16);
      q.lineTo(0.223, 0.2);
      q.stroke();
    });
  /** the same crystal in plain light, to flash over it */
  const crystalLight = () =>
    art('crystal-light', 192, 512, (q) => {
      q.fillStyle = lin(q, 0, -1, 0, 1, '#fff', 'rgba(255,255,255,.35)');
      q.beginPath();
      for (const [x, y] of [
        [-0.24, 1],
        [-0.3, -0.52],
        [0.05, -0.95],
        [0.31, -0.42],
        [0.23, 1],
      ])
        q.lineTo(x, y);
      q.fill();
    });

  // sparkling crystals in all gem colours shoot out of the floor behind the letter and then along the whole stage
  FX.add({
    name: 'crystals-grow',
    sfx: 'chime',
    time: 2.4,
    hide: 2.05,
    make(c) {
      const { u, s, W } = c,
        GEMS = ['#ff3fa4', '#8b46ff', '#2a8cff', '#12cfd0', '#36d35f', '#ffc61f', '#ff7a1f'],
        all = [];
      c.sound('tiles', 0.08);
      c.sound('sparkle', 1.05);
      const add = (x, y, long, lean, fat, i, near) =>
        all.push({
          x: c.x + x * s,
          y: c.floor + y * u,
          long: long * s,
          lean,
          fat,
          near,
          im: crystalArt(GEMS[(i + 70) % 7]),
          color: GEMS[(i + 70) % 7],
          t: Math.abs(x) * 0.26 + rand(0, 0.05) + (near ? 0.12 : 0),
          w: rand(0, 9),
        });
      for (const [i, long] of [0.86, 1.08, 1.3, 1.22, 1.36, 1.02, 0.88].entries()) {
        const k = i - 3;
        add(k * 0.1, 1 - Math.abs(k) * 0.4, long, k * 0.2 + rand(-0.03, 0.03), rand(0.95, 1.15), i * 3 + 1, false);
      } // the fan behind the letter
      for (const side of [-1, 1])
        for (let i = 0; i < 14; i++) {
          // small ones along the floor
          const x = 0.34 + i * 0.2 + rand(-0.05, 0.05);
          if (c.x + side * x * s < -5 * u || c.x + side * x * s > W + 5 * u) break;
          add(
            side * x,
            3 + (i % 3) * 1.6,
            (i % 3 === 0 ? 0.42 : 0.26) + rand(0, 0.1),
            side * rand(0.05, 0.42) * (i % 2 ? 1 : -0.4),
            rand(1.1, 1.4),
            i * 2 + (side > 0 ? 3 : 0),
            true
          );
        }
      all.sort((a, b) => a.y - b.y);
      const bits = all.flatMap((o) =>
        c.many(o.near ? 1 : 3, () => ({
          o,
          a: -PI / 2 + o.lean * 1.4 + rand(-0.8, 0.8),
          v: rand(60, 125) * u,
          r: rand(1.2, 2.4) * u,
          spin: rand(-9, 9),
        }))
      );
      return (g, t) => {
        const out = (o) => 1.66 + (Math.abs(o.x - c.x) / s) * 0.1,
          paint = (o) => {
            const k = t - o.t,
              gone = ease.in(span(t, out(o), out(o) + 0.26)),
              grow = ease.back(span(k, -0.05, 0.26)) * (1 - gone);
            if (k < -0.05 || grow <= 0) return;
            const z = o.long * grow,
              flash = Math.sin(PI * span(t, 0.95 + (o.x / W) * 0.45, 1.2 + (o.x / W) * 0.45)),
              tx = o.x + Math.sin(o.lean) * z * 0.95,
              ty = o.y - Math.cos(o.lean) * z * 0.95;
            const at = [o.x + (Math.sin(o.lean) * z) / 2, o.y - (Math.cos(o.lean) * z) / 2, o.long],
              how = { rot: o.lean, sx: o.fat, sy: grow };
            put(g, o.im, ...at, how);
            if (flash > 0) put(g, crystalLight(), ...at, { ...how, alpha: flash * 0.6 });
            const shine = Math.max(flash, k < 0.5 ? Math.sin(PI * span(k, 0.12, 0.5)) : 0);
            glint(g, tx, ty, shine * (o.near ? 4.5 : 7.5) * u, t * 2 + o.w);
          };
        for (const o of all)
          if (!o.near)
            K.glow(
              g,
              o.x + Math.sin(o.lean) * o.long * 0.5,
              o.y - o.long * 0.4,
              o.long * 0.6,
              o.color,
              0.35 * span(t, 0, 0.2) * (1 - span(t, 1.6, 1.9))
            );
        for (const o of all) if (!o.near) paint(o);
        const [up, sx, sy] = hop(t - 0.01, 0.46);
        shadow(g, c.x, c.floor, up ? s * 0.3 * (1 - up * 0.4) : 0, 0.25);
        letter(g, c, 2.05 - t, up * 0.42 * s, sx, sy);
        for (const o of all) if (o.near) paint(o);
        for (const b of bits) {
          // splinters jump up with every crystal
          const k = t - b.o.t,
            q = k / 0.75;
          if (q < 0 || q > 1) continue;
          const x = b.o.x + Math.cos(b.a) * b.v * k,
            y = b.o.y + Math.sin(b.a) * b.v * k + 130 * u * k * k,
            r = b.r * (1 - q ** 3);
          g.save();
          g.translate(x, y);
          g.rotate(b.spin * k);
          g.fillStyle = b.o.color;
          g.beginPath();
          g.moveTo(0, -r * 1.5);
          g.lineTo(r, 0);
          g.lineTo(0, r * 1.5);
          g.lineTo(-r, 0);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,.7)';
          g.beginPath();
          g.moveTo(0, -r * 1.5);
          g.lineTo(r, 0);
          g.lineTo(0, 0);
          g.fill();
          g.restore();
        }
        for (const o of all) {
          const e = span(t, out(o) + 0.12, out(o) + 0.5);
          if (e > 0 && e < 1)
            for (let i = 0; i < (o.near ? 1 : 4); i++)
              glint(
                g,
                o.x + Math.sin(o.lean) * o.long * (0.2 + i * 0.25) + Math.sin(i * 5 + o.w) * 3 * u,
                o.y - o.long * (0.2 + i * 0.25) - 9 * u * e,
                4 * u * Math.sin(PI * e),
                e + i,
                i % 2 ? '#fff' : o.color
              );
        }
      };
    },
  });

  /** glossy notes with a small face: 0 = quarter note, 1 = eighth note, 2 = two notes with a beam, 3 = clef */
  const noteArt = (kind, color) =>
    art('note' + kind + color, 256, 256, (q) => {
      const heads = [
        [[-0.22, 0.56]],
        [[-0.26, 0.56]],
        [
          [-0.55, 0.58],
          [0.36, 0.42],
        ],
        [],
      ][kind];
      const shape = (c, fat) => {
        q.fillStyle = q.strokeStyle = c;
        q.lineWidth = 0.13 + fat;
        if (kind === 3) {
          q.lineWidth = 0.17 + fat;
          q.beginPath();
          q.moveTo(0.04, 0.3);
          q.bezierCurveTo(-0.16, 0.26, -0.14, 0.02, 0.05, 0);
          q.bezierCurveTo(0.32, -0.02, 0.42, 0.26, 0.3, 0.42);
          q.bezierCurveTo(0.16, 0.62, -0.16, 0.6, -0.32, 0.4);
          q.bezierCurveTo(-0.52, 0.12, -0.34, -0.12, -0.08, -0.32);
          q.bezierCurveTo(0.14, -0.48, 0.26, -0.62, 0.18, -0.78);
          q.bezierCurveTo(0.08, -0.92, -0.06, -0.8, -0.06, -0.6);
          q.bezierCurveTo(-0.06, -0.4, 0.06, 0.2, 0.12, 0.62);
          q.bezierCurveTo(0.14, 0.86, -0.08, 0.9, -0.2, 0.76);
          q.stroke();
          oval(q, -0.2, 0.7, 0.12 + fat / 2, 0.12 + fat / 2);
          return;
        }
        for (const [x, y] of heads) {
          oval(q, x, y, 0.36 + fat / 2, 0.28 + fat / 2, -0.35);
          q.beginPath();
          q.moveTo(x + 0.3, y - 0.08);
          q.lineTo(x + 0.3, kind === 2 ? (x < 0 ? -0.62 : -0.76) : -0.82);
          q.stroke();
        }
        if (kind === 1) {
          q.beginPath();
          q.moveTo(0.04, -0.82);
          q.bezierCurveTo(0.1, -0.5, 0.62, -0.5, 0.42, 0.06);
          q.bezierCurveTo(0.44, -0.26, 0.2, -0.34, 0.04, -0.4);
          q.closePath();
          q.fill();
          q.lineWidth = 0.05 + fat;
          q.stroke();
        }
        if (kind === 2) {
          q.lineWidth = 0.05 + fat;
          q.beginPath();
          for (const [x, y] of [
            [-0.29, -0.7],
            [0.7, -0.86],
            [0.7, -0.56],
            [-0.29, -0.4],
          ])
            q.lineTo(x, y);
          q.closePath();
          q.fill();
          q.stroke();
        }
      };
      q.save();
      q.translate(-0.02, 0.04);
      shape(K.shade(color, -0.5), 0.09);
      q.restore();
      shape(lin(q, 0.6, -0.9, -0.5, 0.9, K.shade(color, 0.35), color, K.shade(color, -0.12)), 0);
      for (const [x, y] of heads) face(q, x + 0.01, y + 0.02, 0.3, 1);
      q.strokeStyle = 'rgba(255,255,255,.9)';
      q.lineWidth = 0.05;
      q.beginPath();
      if (kind === 3) {
        q.moveTo(0.3, 0.06);
        q.quadraticCurveTo(0.38, 0.18, 0.33, 0.3);
        q.moveTo(0.16, -0.72);
        q.quadraticCurveTo(0.2, -0.64, 0.12, -0.54);
      } else
        for (const [x, y] of heads) {
          q.moveTo(x + 0.33, y - 0.35);
          q.lineTo(x + 0.33, y - 0.75);
          q.moveTo(x + 0.02, y - 0.22);
          q.quadraticCurveTo(x + 0.14, y - 0.22, x + 0.22, y - 0.14);
        }
      q.stroke();
    });
  /** one key of a piano */
  const keyArt = (color) =>
    art('key' + color, 96, 224, (q) => {
      const box = (x, y, w, h, c) => {
          q.fillStyle = c;
          K.box(q, x, y, w, h, 0.09);
          q.fill();
        },
        black = color === '#30284a';
      box(-0.42, -0.98, 0.84, 1.96, black ? '#120c22' : K.shade(color, -0.42));
      box(
        -0.38,
        -0.98,
        0.76,
        black ? 1.8 : 1.86,
        lin(q, 0, -1, 0, 0.9, K.shade(color, black ? 0.2 : -0.12), color, K.shade(color, black ? 0.35 : 0.3))
      );
      q.fillStyle = 'rgba(255,255,255,.75)';
      K.box(q, 0.2, black ? -0.5 : 0, 0.09, 0.62, 0.05);
      q.fill();
    });

  // big notes with faces dance along a wavy rainbow staff that flows out of the letter; drums and a trumpet hop over piano keys
  FX.add({
    name: 'dancing-notes',
    sfx: 'musicbox',
    time: 2.6,
    hide: 2.15,
    make(c) {
      const { u, s, W } = c,
        BEAT = 0.36,
        LINES = ['#ff4d6d', '#ffb21f', '#fff06a', '#4fdc6a', '#35bdf5'],
        reach = Math.max(c.x, W - c.x) + 9 * u,
        KEY = 5.6 * u,
        floor = c.floor + 3 * u;
      c.sound('drums', 0.36);
      /** the middle of the staff at the place x: it starts in the letter and swings up over the other letters; and how far its lines are apart */
      const staff = (x, t) => {
        const d = Math.abs(x - c.x) / s,
          open = ease.sine(clamp(d / 0.92));
        return [c.y + (0.05 - 0.78 * open + 0.09 * open * Math.sin(d * 4.2 - t * 7)) * s, (0.5 + 2.7 * open) * u];
      };
      const notes = c.many(11, (i) => ({
        side: i % 2 ? 1 : -1,
        t: i * 0.13,
        im: noteArt([2, 0, 1, 3, 2, 1][i % 6], SWEET[(i * 3) % 8]),
        z: [21, 17, 18, 21, 19, 17][i % 6] * u,
        step: rand(0.3, 0.36) * s,
        line: (i % 3) - 1,
        w: rand(0, 9),
      }));
      const band = ['drum', 'trumpet', 'drum', 'guitar'].map((name, i) => ({
        name,
        side: i % 2 ? 1 : -1,
        t: 0.16 + i * 0.24,
        z: [17, 16, 14, 18][i] * u,
        step: 0.36 * s,
      }));
      const n0 = Math.ceil((c.x + KEY) / KEY),
        n1 = Math.ceil((W - c.x + KEY) / KEY);
      /** hops on the beat: [how many steps so far, how high 0..1, how much it is squashed] */
      const dance = (k) => {
        const n = Math.floor(k / BEAT),
          q = k / BEAT - n,
          f = span(q, 0.14, 0.94);
        return [n + ease.sine(f), 4 * f * (1 - f), 0.2 * Math.max(0, 1 - Math.min(q, 1 - q) / 0.14), n];
      };
      return (g, t) => {
        const head = ease.out(span(t, -0.04, 0.5)) * reach,
          tail = ease.in(span(t, 1.55, 2.4)) * reach;
        for (const side of [-1, 1])
          for (const [i, color] of LINES.entries()) {
            // the five lines, each with a dark lower edge
            const pts = [];
            for (let j = 0; j <= 26; j++) {
              const x = c.x + side * lerp(tail, head, j / 26),
                [y, gap] = staff(x, t);
              pts.push([x, y + (i - 2) * gap]);
            }
            for (const [dy, w, col] of [
              [0.45, 1.5, K.shade(color, -0.4)],
              [0, 1.25, color],
            ]) {
              g.strokeStyle = col;
              g.lineWidth = w * u;
              g.beginPath();
              for (const [x, y] of pts) g.lineTo(x, y + dy * u);
              g.stroke();
            }
          }
        // piano keys along the front of the stage, they go down in a wave
        const key = (i, black) => {
          const d = Math.abs(i + (black ? 0.5 : 0)),
            up = ease.back(span(t - d * 0.017, 0, 0.24)) * (1 - ease.in(span(t - d * 0.012, 1.9, 2.15))),
            down = Math.max(0, Math.sin((t * TAU) / BEAT / 2 - d * 0.55)) ** 3;
          if (up <= 0) return;
          const h = (black ? 6 : 9.6) * u;
          put(
            g,
            keyArt(black ? '#30284a' : down > 0.35 ? SWEET[(i + 80) % 8] : '#fffdf6'),
            c.x + (i + (black ? 0.5 : 0)) * KEY,
            floor + h / 2 - (black ? 0.3 : 0) * u + down * 1.3 * u + (1 - up) * 14 * u,
            h,
            { alpha: up * 3, sx: ((black ? 0.66 : 1.13) * KEY) / ((h * 96) / 224) }
          );
        };
        for (let i = -n0; i <= n1; i++) key(i, false);
        for (let i = -n0; i <= n1; i++) if ([0, 1, 3, 4, 5].includes((i + 70) % 7)) key(i, true);
        const beat = t / BEAT,
          sway = clamp(t * 9) * clamp((2.15 - t) * 6),
          sq = 0.09 * Math.cos(beat * TAU) * sway;
        letter(g, c, 2.15 - t, 0, 1 + sq, 1 - sq, Math.sin(beat * PI) * 0.12 * sway);
        for (const o of band) {
          const k = t - o.t;
          if (k < 0) continue;
          const [n, up, q, turn] = dance(k),
            x = c.x + o.side * n * o.step,
            pop = ease.back(span(k, 0, 0.22)),
            y = floor - o.z * 0.42;
          if (Math.abs(x - W / 2) > W / 2 + o.z) continue;
          shadow(g, x, floor, o.z * 0.36 * (1 - up * 0.4), 0.3);
          K.sprite(g, o.name, x, y - up * 12 * u + q * o.z * 0.4, o.z * pop, {
            rot: (turn % 2 ? 1 : -1) * 0.14 * up * o.side,
            flip: o.side < 0,
            sx: 1 + q,
            sy: 1 - q,
          });
        }
        for (const o of notes) {
          const k = t - o.t;
          if (k < 0) continue;
          const [n, up, q, turn] = dance(k),
            x = c.x + o.side * n * o.step,
            [y, gap] = staff(x, t),
            out = span(t, 2 + o.t * 0.12, 2.3 + o.t * 0.12),
            z = o.z * ease.back(span(k, -0.05, 0.22)) * (1 - ease.in(out));
          if (z <= 0 || Math.abs(x - W / 2) > W / 2 + o.z) continue;
          put(g, o.im, x, y + o.line * gap - z * 0.3 - (up * 10 + ease.out(out) * 12) * u, z, {
            rot: (turn % 2 ? 1 : -1) * 0.2 * up + 0.08 * Math.sin(t * 6 + o.w),
            sq: q,
          });
          if (q > 0.1 && n > 0.5) for (let i = -1; i <= 1; i += 2) glint(g, x + i * z * 0.5, y + o.line * gap, 2.6 * u, t * 3, '#fffbd6');
        }
      };
    },
  });
})();

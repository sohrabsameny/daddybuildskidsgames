/*
 * Nature: flowers, trees, butterflies, bees, mushrooms, snow and rain.
 *
 * Petals, wings, caps and leaves are painted once with all their shading (see "the paint box")
 * and then only copied, so a frame with a hundred of them stays cheap.
 */
(function () {
  'use strict';
  const { TAU, ease, span, clamp, rand, int, pick, lerp } = K;

  /* ------------------------------------------------------------ small tools */
  const box = {};
  /** paints a picture once (w x h pixels, the origin is in the middle) and keeps it */
  function art(key, w, h, paint) {
    if (!box[key]) {
      const el = document.createElement('canvas'), q = el.getContext('2d'); el.width = w; el.height = h;
      q.translate(w / 2, h / 2); q.lineCap = q.lineJoin = 'round'; paint(q); box[key] = el;
    }
    return box[key];
  }
  /** copies such a picture: its point ax ay (0..1) goes to x y, w is its width on the screen */
  function put(g, im, x, y, w, { rot = 0, sx = 1, sy = 1, skew = 0, alpha = 1, ax = 0.5, ay = 0.5 } = {}) {
    if (alpha <= 0 || w <= 0) return;
    const h = w * im.height / im.width, al = g.globalAlpha;
    g.save(); g.globalAlpha = al * clamp(alpha); g.translate(x, y); if (rot) g.rotate(rot);
    g.transform(sx, skew, 0, sy, 0, 0); g.drawImage(im, -w * ax, -h * ay, w, h); g.restore();
  }
  /** colours evenly spread along a line, or from the middle of a circle outwards */
  function blend(q, x0, y0, x1, y1, ...list) {
    const d = q.createLinearGradient(x0, y0, x1, y1); list.forEach((col, i) => d.addColorStop(i / (list.length - 1), col)); return d;
  }
  function round(q, x, y, r, ...list) {
    const d = q.createRadialGradient(x, y, 0, x, y, r); list.forEach((col, i) => d.addColorStop(i / (list.length - 1), col)); return d;
  }
  /** jumps from 0 to 1 like a spring: shoots over, swings back, comes to rest */
  const spring = (t, speed = 14, calm = 6.5) => (t <= 0 ? 0 : 1 - Math.exp(-calm * t) * Math.cos(speed * t));
  /** a round soft shadow on the floor */
  function shadow(g, x, y, r, alpha = 0.3) {
    g.fillStyle = `rgba(50,16,4,${alpha})`; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, r * 0.24), 0, 0, TAU); g.fill();
  }
  /** the typed letter for effects that hide the real one; k squashes it (below 0) or stretches it, its feet stay on the floor unless up lifts it */
  function hero(g, c, t, until, k = 0, up = 0) {
    if (t < until)
      K.letter(g, c.ch, c.x, c.y - c.s * 0.35 * k - up, c.s, c.color, { sx: 1 / (1 + k), sy: 1 + k, alpha: c.el ? 1 : span(until - t, 0, 0.25) });
  }
  /** a jelly wobble that dies away, for hero() */
  const jelly = (t, size = 0.16) => size * Math.exp(-5 * t) * -Math.cos(t * 20);

  /**
   * A soft band along a line. P(u) is the point at u (0..1), wide(u) the thickness there; it is drawn from u = a to
   * u = b, so a growing b makes it grow. thin and off make it narrower and move it towards the light (upper right).
   */
  function band(g, P, a, b, wide, color, thin = 1, off = 0, n = 20) {
    if (b - a < 0.004) return;
    const at = (i) => P(a + (b - a) * clamp(i, 0, n) / n), row = [];
    for (let i = 0; i <= n; i++) {
      const p = at(i - 1), q = at(i + 1), [x, y] = at(i), w = Math.max(0, wide(a + (b - a) * i / n) / 2);
      row.push([x + off * w, y - off * w, w * thin, Math.atan2(q[1] - p[1], q[0] - p[0])]);
    }
    const [x0, y0, w0, h0] = row[0], [x1, y1, w1, h1] = row[n], Q = Math.PI / 2;
    g.fillStyle = color; g.beginPath(); g.arc(x0, y0, w0, h0 - Q, h0 - 3 * Q, true);
    for (const [x, y, w, h] of row) g.lineTo(x + Math.cos(h + Q) * w, y + Math.sin(h + Q) * w);
    g.arc(x1, y1, w1, h1 + Q, h1 - Q, true);
    for (const [x, y, w, h] of row.reverse()) g.lineTo(x + Math.cos(h - Q) * w, y + Math.sin(h - Q) * w);
    g.closePath(); g.fill();
  }
  /** a round stem: the same band three times, dark, coloured and light */
  const GREEN = ['#15603a', '#3fb551', '#c8f56e'], BARK = ['#4a2018', '#8e4d2c', '#d69a62'];
  function stalk(g, P, a, b, wide, [dark, main, light] = GREEN, n = 20) {
    band(g, P, a, b, wide, dark, 1, 0, n); band(g, P, a, b, wide, main, 0.76, 0.18, n); band(g, P, a, b, wide, light, 0.2, 0.36, n);
  }
  /** the direction in which such a line runs at u */
  function heading(P, u) { const p = P(Math.max(0, u - 0.01)), q = P(Math.min(1, u + 0.01)); return Math.atan2(q[1] - p[1], q[0] - p[0]); }
  /** a line from A over B to C that ends in a curl of radius r; turn = 1 or -1 */
  function curl(A, B, C, r, turn) {
    const h = Math.atan2(C[1] - B[1], C[0] - B[0]), mx = C[0] - Math.sin(h) * r * turn, my = C[1] + Math.cos(h) * r * turn,
      a = Math.atan2(C[1] - my, C[0] - mx);
    return (u) => {
      if (u < 0.6) {
        const k = u / 0.6, i = 1 - k; return [i * i * A[0] + 2 * i * k * B[0] + k * k * C[0], i * i * A[1] + 2 * i * k * B[1] + k * k * C[1]];
      }
      const k = (u - 0.6) / 0.4, q = r * (1 - 0.72 * k); return [mx + Math.cos(a + turn * k * 6.6) * q, my + Math.sin(a + turn * k * 6.6) * q];
    };
  }
  let ruler;
  /** half the width of a letter of size s */
  function half(ch, s) {
    ruler = ruler || document.createElement('canvas').getContext('2d'); ruler.font = K.font(100); return ruler.measureText(ch).width / 200 * s;
  }

  /* ---------------------------------------------------------- the paint box */
  /** a flower petal that points to the right; its foot is at the left edge */
  const petal = (deep, main, light) => art('petal' + main + light, 320, 212, (q) => {
    const shape = () => {
      q.beginPath(); q.moveTo(-154, 0); q.bezierCurveTo(-92, -24, -50, -98, 56, -98); q.bezierCurveTo(120, -98, 154, -60, 151, -22);
      q.quadraticCurveTo(136, -2, 150, 20); q.bezierCurveTo(152, 60, 118, 98, 56, 98); q.bezierCurveTo(-50, 98, -92, 24, -154, 0); q.closePath();
    };
    shape(); q.fillStyle = blend(q, -150, 0, 150, 0, deep, main, main, light); q.fill(); q.save(); q.clip();
    q.fillStyle = blend(q, 0, -98, 0, 98, 'rgba(255,255,255,.38)', 'rgba(255,255,255,0)', 'rgba(70,0,70,0)', 'rgba(70,0,70,.34)');
    q.fillRect(-160, -106, 320, 212);
    q.strokeStyle = deep; q.globalAlpha = 0.34; q.lineWidth = 4;
    for (const v of [-0.62, -0.36, -0.12, 0.12, 0.36, 0.62]) {
      q.beginPath(); q.moveTo(-140, v * 12); q.quadraticCurveTo(-20, v * 60, 92 - Math.abs(v) * 50, v * 118); q.stroke();
    }
    q.globalAlpha = 0.75; q.strokeStyle = light; q.lineWidth = 7; shape(); q.stroke(); q.restore();
    q.globalAlpha = 0.5; q.strokeStyle = deep; q.lineWidth = 2.5; shape(); q.stroke();
  });
  /** a pointed green leaf that points to the right */
  const leaf = (dark = '#1d7a3a', main = '#46c24f', light = '#c4f26a') => art('leaf' + main, 280, 150, (q) => {
    const shape = () => {
      q.beginPath(); q.moveTo(-134, 0); q.bezierCurveTo(-80, -72, 40, -84, 134, 0); q.bezierCurveTo(40, 84, -80, 72, -134, 0); q.closePath();
    };
    shape(); q.fillStyle = blend(q, 0, -66, 0, 66, light, main, main, dark); q.fill(); q.save(); q.clip();
    q.fillStyle = 'rgba(0,60,50,.2)'; q.fillRect(-140, 2, 280, 80);
    q.strokeStyle = dark; q.globalAlpha = 0.5; q.lineWidth = 4; q.beginPath();
    for (let x = -84; x < 100; x += 36) {
      q.moveTo(x, 0); q.quadraticCurveTo(x + 24, -20, x + 40, -48); q.moveTo(x, 0); q.quadraticCurveTo(x + 24, 20, x + 40, 48);
    }
    q.stroke();
    q.globalAlpha = 0.9; q.strokeStyle = light; q.lineWidth = 6; q.beginPath(); q.moveTo(-134, 0); q.lineTo(122, 0); q.stroke(); q.restore();
  });
  /** the right wings of a butterfly, hinge at the left edge; under = the paler other side */
  const WINGS = [['#4a1030', '#ff6a1a', '#ffd84a'], ['#14246e', '#2b8cff', '#93f3ff'], ['#6a0f5c', '#ff4fa3', '#ffd3ec'],
    ['#0d4a44', '#3ecf6a', '#ecff9a'], ['#33106e', '#a25aff', '#ecd0ff'], ['#7a3300', '#ffb91f', '#fff7b8'], ['#5a0d22', '#ff3d57', '#ffc9b0']];
  const wing = (kind, under) => art('wing' + kind + under, 230, 290, (q) => {
    const [dark, main, light] = WINGS[kind], X = -113;
    const fore = (k) => {
      q.beginPath(); q.moveTo(X, -4); q.bezierCurveTo(X + 40 * k, -4 - 72 * k, X + 128 * k, -4 - 140 * k, X + 196 * k, -4 - 134 * k);
      q.bezierCurveTo(X + 228 * k, -4 - 130 * k, X + 222 * k, -4 - 88 * k, X + 208 * k, -4 - 54 * k);
      q.bezierCurveTo(X + 192 * k, -4 - 16 * k, X + 110 * k, 4 * k, X, 10); q.closePath();
    };
    const hind = (k) => {
      q.beginPath(); q.moveTo(X, -2); q.bezierCurveTo(X + 60 * k, -14 * k, X + 168 * k, -8 * k, X + 184 * k, 36 * k);
      q.bezierCurveTo(X + 198 * k, 82 * k, X + 152 * k, 140 * k, X + 112 * k, 140 * k);
      q.bezierCurveTo(X + 70 * k, 140 * k, X + 34 * k, 70 * k, X, 14); q.closePath();
    };
    for (const [part, tipX, tipY] of [[hind, X + 150, 110], [fore, X + 190, -110]]) {
      part(1); q.fillStyle = dark; q.fill();
      part(0.87); q.fillStyle = under ? blend(q, X, 0, tipX, tipY, light, light, main) : blend(q, X, 0, tipX, tipY, light, main, main, main);
      q.fill();
      q.save(); q.clip(); q.strokeStyle = dark; q.lineWidth = under ? 4 : 7; q.globalAlpha = under ? 0.45 : 0.9; q.beginPath();
      for (const s of [-0.24, 0.02, 0.28]) {
        const a = Math.atan2(tipY, tipX - X) + s; q.moveTo(X + 40, tipY * 0.12); q.lineTo(X + Math.cos(a) * 260, Math.sin(a) * 260);
      }
      q.stroke(); q.restore();
    }
    q.fillStyle = under ? main : '#fff';
    for (const [x, y, r] of [[92, -124, 7], [101, -100, 6.5], [97, -76, 6], [89, -54, 5], [66, 50, 6.5], [62, 76, 7], [48, 102, 6.5],
      [26, 122, 5.5]]) {
      K.circle(q, x - 1, y, r); q.fill();
    }
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = blend(q, 0, -140, 0, 140, 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)', 'rgba(40,0,70,.28)'); q.fillRect(-115, -145, 230, 290);
  });
  const butterflyBody = () => art('butterfly-body', 90, 220, (q) => {
    q.strokeStyle = '#2a1238'; q.lineWidth = 5; q.beginPath(); q.moveTo(-3, -62); q.quadraticCurveTo(-10, -96, -30, -100); q.moveTo(3, -62);
    q.quadraticCurveTo(10, -96, 30, -100); q.stroke();
    q.fillStyle = '#2a1238'; for (const s of [-30, 30]) { K.circle(q, s, -100, 6); q.fill(); }
    q.fillStyle = blend(q, -14, 0, 14, 0, '#2a1238', '#5b2f6e', '#8d5aa0'); q.beginPath(); q.ellipse(0, 34, 10, 58, 0, 0, TAU); q.fill();
    q.beginPath(); q.ellipse(0, -22, 14, 26, 0, 0, TAU); q.fill(); K.circle(q, 0, -54, 14); q.fill();
  });
  /** one butterfly: r = length of a wing, flap 0 = wings flat, 1.5 = folded up, yaw = how far it is turned to the side */
  function butterfly(g, x, y, r, kind, { rot = 0, flap = 0, yaw = 0, alpha = 1 }) {
    if (alpha <= 0) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    for (const side of yaw > 0 ? [1, -1] : [-1, 1]) {
      const k = Math.cos(flap + side * yaw);                  // how wide this wing looks; below zero we see its other side
      put(g, wing(kind, k < 0), side * r * 0.03, 0, r, { ax: 0, sx: side * k, skew: -0.3 * Math.sin(flap), alpha });
    }
    put(g, butterflyBody(), 0, 0, r * 0.36, { alpha }); g.restore();
  }
  /** a mushroom's cap (its brim is at the lower edge) and its stem, with a face that looks happy or squeezes its eyes */
  const CAPS = [['#a80f2e', '#ff3b4e', '#ffa08a'], ['#c24a00', '#ff9320', '#ffe08a'], ['#7a159c', '#d65cf2', '#ffc6ff'],
    ['#1b48b8', '#3f9bff', '#a6f0ff'], ['#b01468', '#ff5fa8', '#ffd0e4']];
  const cap = (kind) => art('cap' + kind, 300, 220, (q) => {
    const [dark, main, light] = CAPS[kind];
    const shape = () => {
      q.beginPath(); q.moveTo(-142, 62); q.bezierCurveTo(-152, -30, -86, -104, 0, -104); q.bezierCurveTo(86, -104, 152, -30, 142, 62);
      q.bezierCurveTo(140, 88, 78, 104, 0, 104); q.bezierCurveTo(-78, 104, -140, 88, -142, 62); q.closePath();
    };
    shape(); q.fillStyle = main; q.fill(); q.save(); q.clip();
    q.fillStyle = round(q, 52, -52, 230, light, main, main, dark); q.fillRect(-150, -110, 300, 220);
    q.fillStyle = '#fff6ea';
    for (const [x, y, a, b, r] of [[6, -34, 38, 33, 0], [-92, 10, 23, 34, 0.35], [104, 12, 20, 33, -0.32], [44, 52, 21, 18, 0], [-34, 58, 17, 14, 0],
      [-54, -84, 26, 15, -0.5], [70, -80, 20, 12, 0.55]]) {
      q.beginPath(); q.ellipse(x, y, a, b, r, 0, TAU); q.fill();
    }
    q.fillStyle = blend(q, -120, 60, 90, -80, 'rgba(90,0,70,.42)', 'rgba(90,0,70,0)', 'rgba(255,255,255,0)'); q.fillRect(-150, -110, 300, 220);
    q.fillStyle = blend(q, 0, 66, 0, 106, 'rgba(70,0,50,0)', 'rgba(70,0,50,.42)'); q.fillRect(-150, 60, 300, 50);
    q.strokeStyle = 'rgba(255,255,255,.75)'; q.lineWidth = 9; q.beginPath(); q.arc(20, 22, 108, -1.12, -0.42); q.stroke(); q.restore();
  });
  const stem = (face) => art('stem' + face, 180, 190, (q) => {
    const shape = () => {
      q.beginPath(); q.moveTo(-46, -92); q.bezierCurveTo(-46, -20, -80, 10, -74, 58); q.bezierCurveTo(-70, 92, 70, 92, 74, 58);
      q.bezierCurveTo(80, 10, 46, -20, 46, -92); q.closePath();
    };
    shape(); q.fillStyle = blend(q, -76, 0, 76, 0, '#d79a6c', '#ffe6c4', '#fffaf0', '#ffeed6'); q.fill(); q.save(); q.clip();
    q.fillStyle = blend(q, 0, -92, 0, -30, 'rgba(110,40,30,.55)', 'rgba(110,40,30,0)'); q.fillRect(-90, -95, 180, 70); q.restore();
    q.fillStyle = 'rgba(255,110,120,.5)'; for (const s of [-1, 1]) { q.beginPath(); q.ellipse(s * 45, 36, 13, 9, 0, 0, TAU); q.fill(); }
    q.strokeStyle = q.fillStyle = '#4a1a24'; q.lineWidth = 7;
    for (const s of [-1, 1]) {
      if (face === 'happy') {
        q.beginPath(); q.ellipse(s * 25, 14, 9, 13, 0, 0, TAU); q.fill(); q.save(); q.fillStyle = '#fff'; K.circle(q, s * 25 + 3, 8, 4.5); q.fill();
        q.restore();
      }
      else { q.beginPath(); q.moveTo(s * 35, 4); q.lineTo(s * 18, 14); q.lineTo(s * 35, 24); q.stroke(); }
    }
    q.beginPath(); if (face === 'happy') { q.arc(0, 24, 13, 0.15 * Math.PI, 0.85 * Math.PI); q.stroke(); } else { K.circle(q, 0, 36, 8); q.fill(); }
  });

  /** a small blossom with five petals */
  const PINK = ['#e2407f', '#ff9cc4', '#ffe3ef'];
  const bloom = ([deep, main, light] = PINK) => art('bloom' + main, 200, 200, (q) => {
    for (let i = 0; i < 5; i++) {
      q.save(); q.rotate(i / 5 * TAU); q.beginPath(); q.moveTo(0, 0); q.bezierCurveTo(-64, -30, -62, -98, -18, -95);
      q.quadraticCurveTo(-5, -93, 0, -80); q.quadraticCurveTo(5, -93, 18, -95); q.bezierCurveTo(62, -98, 64, -30, 0, 0); q.closePath();
      q.fillStyle = blend(q, 0, -8, 0, -96, deep, main, light, light); q.fill(); q.globalAlpha = 0.5; q.strokeStyle = deep; q.lineWidth = 3;
      q.stroke(); q.restore();
    }
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = blend(q, -70, 70, 70, -70, 'rgba(110,0,80,.3)', 'rgba(110,0,80,0)', 'rgba(255,255,255,.35)'); q.fillRect(-100, -100, 200, 200);
    q.globalCompositeOperation = 'source-over';
    q.strokeStyle = '#fff6d0'; q.lineWidth = 3.5; q.fillStyle = '#ffc21f';
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + 0.3, r = i % 2 ? 36 : 27; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); q.stroke();
      K.circle(q, Math.cos(a) * r, Math.sin(a) * r, 5); q.fill();
    }
    q.fillStyle = round(q, 4, -4, 17, '#fff3a0', '#ffb81f', '#e88a00'); K.circle(q, 0, 0, 15); q.fill();
  });
  /** a fluffy ball of cherry blossom for the end of a twig; lit = on the sunny side of the tree */
  const puff = (n, lit) => art('puff' + n + lit, 260, 260, (q) => {
    const tones = lit ? ['#e8609a', '#ff9fc8', '#ffcbe0', '#fff0f6'] : ['#b8326c', '#ec6aa2', '#ff9cc6', '#ffc6dd'];
    [[50, 62, 7], [46, 60, -4], [34, 52, -14], [20, 48, -24]].forEach(([r, d, off], j) => {
      q.fillStyle = tones[j];
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + n, k = Math.sqrt((i + 0.4) / 9) * d;
        K.circle(q, Math.cos(a) * k - off, Math.sin(a) * k + off, r * (0.8 + 0.2 * Math.sin(i * 5 + n))); q.fill();
      }
    });
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + n * 2, k = Math.sqrt((i + 0.3) / 6) * 78;
      put(q, bloom(lit ? ['#f0609a', '#ffb3d2', '#fff4f9'] : PINK), Math.cos(a) * k + 4, Math.sin(a) * k - 4, 66, { rot: i });
    }
  });
  /** autumn leaves, the tip points up: 0 maple, 1 oak, 2 beech, 3 ginkgo */
  const MAPLE = [[0, -100], [13, -64], [34, -78], [30, -34], [54, -56], [62, -40], [96, -44], [82, -16], [94, -4], [56, 22], [62, 40], [6, 34]];
  const AUTUMN = [['#a3162c', '#f0392f', '#ff9a5c'], ['#b83a06', '#ff7f1c', '#ffd05a'], ['#c97800', '#ffc226', '#fff19a'],
    ['#7e1f3a', '#c93a4c', '#ff9a86'], ['#8a4312', '#d9782e', '#ffc684'], ['#5f7a14', '#a9c234', '#eef58e']];
  const autumn = (shape, col) => art('autumn' + shape + col, 220, 250, (q) => {
    const [deep, main, light] = AUTUMN[col];
    const trace = () => {
      q.beginPath();
      if (shape === 3) {
        q.moveTo(0, 56); q.bezierCurveTo(40, 20, 74, 0, 98, -22); q.bezierCurveTo(92, -70, 46, -98, 10, -94); q.lineTo(0, -52); q.lineTo(-10, -94);
        q.bezierCurveTo(-46, -98, -92, -70, -98, -22); q.bezierCurveTo(-74, 0, -40, 20, 0, 56);
      }
      else {                                                  // half the outline, then the same half mirrored
        const P = shape === 0 ? MAPLE : Array.from({ length: 41 }, (_, i) => {
          const v = i / 40, w = Math.sin(Math.PI * v ** 0.8) ** 0.7;
          return [shape === 1 ? 74 * w * (0.76 - 0.24 * Math.cos(v * TAU * 4)) : 56 * w * (1 + (i % 2) * 0.05), -104 + 168 * v];
        });
        for (const [x, y] of P) q.lineTo(x, y); for (const [x, y] of P.slice().reverse()) q.lineTo(-x, y);
      }
      q.closePath();
    };
    q.strokeStyle = deep; q.lineWidth = 8; q.beginPath(); q.moveTo(0, 30); q.quadraticCurveTo(2, 80, 14, 112); q.stroke();
    trace(); q.fillStyle = blend(q, -50, 70, 50, -90, main, main, light); q.fill(); q.lineWidth = 5; q.globalAlpha = 0.65; q.stroke();
    q.globalAlpha = 1; q.save(); q.clip();
    q.fillStyle = 'rgba(90,0,30,.16)'; q.fillRect(-110, -125, 110, 250);
    q.globalAlpha = 0.6; q.lineWidth = 4; q.beginPath(); q.moveTo(0, 50); q.lineTo(0, -86);
    if (shape === 0) for (const [x, y] of [[80, -34], [48, -48], [60, 20]]) for (const k of [1, -1]) { q.moveTo(0, 26); q.lineTo(k * x, y); }
    else if (shape === 3) for (const k of [-1.1, -0.75, -0.4, 0.4, 0.75, 1.1]) {
      q.moveTo(0, 50); q.lineTo(Math.sin(k) * 120, 50 - Math.cos(k) * 130);
    }
    else for (let y = -56; y < 50; y += 26) for (const k of [1, -1]) { q.moveTo(0, y + 12); q.lineTo(k * 52, y - 20); }
    q.stroke(); q.restore();
  });
  /** the yellow petals of a sunflower, and its brown middle */
  const sunPetals = () => art('sun-petals', 400, 400, (q) => {
    for (const [n, off, len, wide, cols] of [[17, 0.5, 196, 36, ['#c65a00', '#f59a12', '#ffb92e']],
      [17, 0, 184, 37, ['#e07800', '#ffc81f', '#ffe766']]]) {
      for (let i = 0; i < n; i++) {
        q.save(); q.rotate((i + off) / n * TAU); q.beginPath(); q.moveTo(-12, -70); q.bezierCurveTo(-wide, -110, -wide * 0.8, -160, 0, -len);
        q.bezierCurveTo(wide * 0.8, -160, wide, -110, 12, -70); q.closePath();
        q.fillStyle = blend(q, 0, -74, 0, -len, ...cols); q.fill(); q.strokeStyle = 'rgba(170,70,0,.55)'; q.lineWidth = 3; q.stroke(); q.beginPath();
        q.moveTo(0, -84); q.lineTo(0, -len + 34); q.stroke(); q.restore();
      }
    }
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = blend(q, -120, 140, 120, -140, 'rgba(150,40,0,.32)', 'rgba(150,40,0,0)', 'rgba(255,255,255,.3)'); q.fillRect(-200, -200, 400, 400);
  });
  const sunDisc = () => art('sun-disc', 220, 220, (q) => {
    q.fillStyle = round(q, 20, -24, 130, '#b8702f', '#9a5522', '#6b3413', '#3f1a0a'); K.circle(q, 0, 0, 106); q.fill();
    for (let i = 60; i < 190; i++) {
      const r = Math.sqrt(i / 190) * 102, a = i * 2.39996; q.fillStyle = i % 3 ? 'rgba(255,186,84,.55)' : 'rgba(50,16,4,.6)';
      K.circle(q, Math.cos(a) * r, Math.sin(a) * r, 4); q.fill();
    }
    q.fillStyle = round(q, 12, -14, 72, 'rgba(206,134,66,1)', 'rgba(190,116,52,1)', 'rgba(170,98,40,0)'); K.circle(q, 0, 0, 72); q.fill();
  });

  /** a tree trunk with roots */
  const trunk = () => art('trunk', 220, 420, (q) => {
    const [dark, main, light] = BARK,
      shape = () => {
        q.beginPath(); q.moveTo(-104, 200); q.quadraticCurveTo(-46, 178, -40, 96); q.bezierCurveTo(-36, 0, -36, -110, -42, -186);
        q.quadraticCurveTo(0, -232, 42, -186); q.bezierCurveTo(34, -110, 36, 0, 42, 96); q.quadraticCurveTo(50, 178, 106, 200);
        q.quadraticCurveTo(70, 190, 44, 206); q.quadraticCurveTo(22, 184, 0, 208); q.quadraticCurveTo(-22, 184, -46, 206);
        q.quadraticCurveTo(-72, 190, -104, 200); q.closePath();
      };
    shape(); q.fillStyle = blend(q, -46, 0, 46, 0, dark, main, light, main); q.fill(); q.save(); q.clip(); q.strokeStyle = dark; q.globalAlpha = 0.5;
    q.lineWidth = 5;
    for (const [x, y, l] of [[-18, -170, 90], [8, -120, 120], [-24, -30, 110], [16, 40, 80], [-6, 110, 70], [26, -190, 60]]) {
      q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 9, y + l / 2, x - 2, y + l); q.stroke();
    }
    q.restore();
  });
  /** a white cloud, asleep or awake */
  const cloud = (awake) => art('cloud' + awake, 360, 240, (q) => {
    const balls = [[-112, 34, 54], [-62, -14, 66], [22, -40, 76], [98, -2, 62], [128, 46, 44], [52, 50, 62], [-30, 50, 64]];
    for (const [col, r, dx, dy] of [['#7fa9dc', 1, 0, 8], ['#c3dcf6', 0.98, 0, 0], ['#eaf5ff', 0.9, 6, -8], ['#ffffff', 0.72, 12, -18]]) {
      q.fillStyle = col; for (const [x, y, k] of balls) { K.circle(q, x + dx, y + dy, k * r); q.fill(); }
    }
    q.fillStyle = 'rgba(255,120,150,.55)'; for (const k of [-1, 1]) { q.beginPath(); q.ellipse(4 + k * 62, 36, 17, 11, 0, 0, TAU); q.fill(); }
    q.strokeStyle = q.fillStyle = '#33406e'; q.lineWidth = 7;
    for (const k of [-1, 1]) {
      q.beginPath();
      if (awake) {
        q.ellipse(4 + k * 32, 12, 8, 12, 0, 0, TAU); q.fill(); q.save(); q.fillStyle = '#fff'; K.circle(q, 7 + k * 32, 7, 4); q.fill(); q.restore();
      } else { q.arc(4 + k * 32, 16, 11, 1.12 * Math.PI, 1.88 * Math.PI); q.stroke(); }
    }
    q.beginPath(); q.arc(4, 26, 15, 0.12 * Math.PI, 0.88 * Math.PI); q.stroke();
  });
  /** an open umbrella seen from the side: the roof (its edge at the bottom) and the stick */
  const roof = (one, two) => art('roof' + one, 320, 210, (q) => {
    const X = [-148, -92, -31, 31, 92, 148], edge = 62, top = -84;
    q.fillStyle = '#4a2560'; q.beginPath(); q.ellipse(0, edge - 12, 140, 13, 0, 0, TAU); q.fill();
    for (let i = 0; i < 5; i++) {
      q.beginPath(); q.moveTo(0, top); q.bezierCurveTo(X[i] * 0.72, top + 4, X[i], top + 62, X[i], edge);
      q.quadraticCurveTo((X[i] + X[i + 1]) / 2, edge - 34, X[i + 1], edge); q.bezierCurveTo(X[i + 1], top + 62, X[i + 1] * 0.72, top + 4, 0, top);
      q.closePath();
      q.fillStyle = i % 2 ? two : one; q.fill(); q.strokeStyle = 'rgba(60,10,60,.35)'; q.lineWidth = 3; q.stroke();
    }
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = round(q, 58, -46, 210, 'rgba(255,255,255,.55)', 'rgba(255,255,255,.08)', 'rgba(70,0,80,.12)', 'rgba(70,0,80,.5)');
    q.fillRect(-160, -105, 320, 210); q.globalCompositeOperation = 'source-over';
    q.strokeStyle = 'rgba(255,255,255,.8)'; q.lineWidth = 7; q.beginPath(); q.moveTo(66, -62); q.quadraticCurveTo(110, -40, 124, 4); q.stroke();
    q.fillStyle = '#ffd257'; q.beginPath(); q.moveTo(-6, top + 4); q.lineTo(0, top - 18); q.lineTo(6, top + 4); q.closePath(); q.fill();
  });
  const stick = () => art('stick', 80, 300, (q) => {
    for (const [col, w, o] of [['#6b2f12', 13, 0], ['#d9894a', 7, 1.5]]) {
      q.strokeStyle = col; q.lineWidth = w; q.beginPath(); q.moveTo(-14 + o, -146); q.lineTo(-14 + o, 106); q.arc(5 + o, 106, 19, Math.PI, 0.1, true);
      q.stroke();
    }
  });
  const drop = () => art('drop', 60, 110, (q) => {
    K.drop(q, 0, 18, 24); q.fillStyle = blend(q, 18, -20, -18, 48, '#f2fdff', '#8fe0ff', '#2f97ee'); q.fill(); q.strokeStyle = 'rgba(16,86,180,.6)';
    q.lineWidth = 3; q.stroke(); q.fillStyle = 'rgba(255,255,255,.95)'; q.beginPath(); q.ellipse(8, 14, 4.5, 10, -0.3, 0, TAU); q.fill();
  });
  /** the little crown of water that jumps up where a drop lands */
  const splash = () => art('splash', 200, 130, (q) => {
    const tops = [[-70, -12], [-38, -38], [0, -48], [38, -38], [70, -12]];
    q.beginPath(); q.moveTo(-40, 48); q.quadraticCurveTo(-54, 20, tops[0][0], tops[0][1]);
    tops.slice(1).forEach(([x, y], i) => {
      const px = tops[i][0]; q.quadraticCurveTo(px * 0.8 + 4, 8, (px + x) / 2 * 0.86, 10); q.quadraticCurveTo(x * 0.84 - 4, 6, x, y);
    });
    q.quadraticCurveTo(54, 20, 40, 48); q.quadraticCurveTo(0, 64, -40, 48); q.closePath();
    q.fillStyle = blend(q, 0, -50, 0, 56, '#ffffff', '#b5ecff', '#4fb2f4'); q.fill(); q.strokeStyle = 'rgba(24,100,190,.55)'; q.lineWidth = 3;
    q.stroke();
    for (const [x, y] of tops) { K.ball(q, x * 1.16, y - 9, 6.5, '#a5e6ff'); }
  });
  /** a dandelion seed: a fan of fine hairs on a stalk (the point where it sits is at the bottom), and the fan seen from the front */
  const seed = () => art('seed', 190, 250, (q) => {
    const fan = round(q, 0, -8, 104, 'rgba(255,255,255,.4)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.03)'); q.fillStyle = fan; q.beginPath();
    q.moveTo(0, 0); q.arc(0, -4, 100, -Math.PI * 0.94, -Math.PI * 0.06); q.closePath(); q.fill();
    q.strokeStyle = '#ffffff';
    for (let i = 0; i < 17; i++) {
      const a = -Math.PI * (0.05 + 0.9 * i / 16), x = Math.cos(a) * 100, y = Math.sin(a) * 100; q.lineWidth = 3.4; q.beginPath(); q.moveTo(0, 0);
      q.quadraticCurveTo(x * 0.42, y * 0.62, x, y); q.stroke(); q.lineWidth = 2; q.beginPath();
      for (const k of [0.6, 0.78, 0.94]) for (const b of [-0.6, 0.6]) {
        q.moveTo(x * k, y * k); q.lineTo(x * k + Math.cos(a + b) * 16, y * k + Math.sin(a + b) * 16);
      }
      q.stroke();
    }
    q.strokeStyle = '#fdf6d8'; q.lineWidth = 4; q.beginPath(); q.moveTo(0, 0); q.lineTo(0, 96); q.stroke(); q.fillStyle = '#a86a2e'; q.beginPath();
    q.ellipse(0, 106, 6, 16, 0, 0, TAU); q.fill();
  });
  /** a dandelion's leaf points to the right: big soft teeth that look back, and a blunt tip */
  const toothLeaf = () => art('tooth-leaf', 340, 150, (q) => {
    const side = [[-164, 6], [-120, 14], [-132, 34], [-84, 24], [-76, 26], [-92, 54], [-34, 34], [-26, 36], [-42, 68], [26, 40], [34, 42], [22, 70],
      [92, 56], [150, 34], [164, 0]];
    const half = (k) => {
      for (let i = 1; i < side.length - 1; i++)
        q.quadraticCurveTo(side[i][0], side[i][1] * k, (side[i][0] + side[i + 1][0]) / 2, (side[i][1] + side[i + 1][1]) / 2 * k);
      q.lineTo(164, 0);
    };
    for (const [k, light, dark] of [[-1, '#c6f07a', '#57bb48'], [1, '#57bb48', '#23803f']]) {
      q.beginPath(); q.moveTo(-164, 0); half(k); q.closePath();
      q.fillStyle = blend(q, 0, -60, 0, 60, light, dark); q.fill(); q.strokeStyle = '#1c6b3c'; q.lineWidth = 4; q.stroke();
    }
    q.strokeStyle = '#eaffc0'; q.lineWidth = 6; q.beginPath(); q.moveTo(-164, 0); q.lineTo(140, 0); q.stroke();
  });
  const fluff = () => art('fluff', 160, 160, (q) => {
    q.fillStyle = round(q, 0, 0, 78, 'rgba(255,255,255,.55)', 'rgba(255,255,255,.22)', 'rgba(255,255,255,0)'); q.fillRect(-80, -80, 160, 160);
    q.strokeStyle = '#fff';
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, x = Math.cos(a) * 74, y = Math.sin(a) * 74; q.lineWidth = 2.6; q.beginPath(); q.moveTo(0, 0); q.lineTo(x, y);
      for (const b of [-0.6, 0.6]) { q.moveTo(x * 0.72, y * 0.72); q.lineTo(x * 0.72 + Math.cos(a + b) * 15, y * 0.72 + Math.sin(a + b) * 15); }
      q.stroke();
    }
    q.fillStyle = '#fff'; K.circle(q, 0, 0, 7); q.fill();
  });
  const flake = () => art('flake', 80, 80, (q) => {
    for (const [col, w] of [['rgba(60,140,220,.5)', 11], ['#ffffff', 6]]) {
      q.strokeStyle = col; q.lineWidth = w; q.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU, x = Math.cos(a), y = Math.sin(a); q.moveTo(0, 0); q.lineTo(x * 33, y * 33);
        for (const b of [-0.9, 0.9]) { q.moveTo(x * 19, y * 19); q.lineTo(x * 19 + Math.cos(a + b) * 11, y * 19 + Math.sin(a + b) * 11); }
      }
      q.stroke();
    }
  });
  /** a six-armed snow crystal; k unfolds it: first the arms grow, then the twigs fold out like umbrella ribs */
  const CRYSTALS = [[[0.36, 0.3], [0.6, 0.27], [0.82, 0.17]], [[0.42, 0.36], [0.7, 0.24]], [[0.3, 0.2], [0.52, 0.36], [0.74, 0.22], [0.9, 0.12]]];
  function crystal(g, x, y, R, kind, k, rot, tilt = 1) {
    if (k <= 0 || R <= 0) return;
    g.save(); g.translate(x, y); g.scale(tilt, 1); g.rotate(rot); const len = R * ease.back(clamp(k * 1.7));
    for (const [col, w] of [['rgba(28,104,200,.6)', 0.13], ['#9fe2ff', 0.085], ['#ffffff', 0.04]]) {
      g.strokeStyle = col; g.lineWidth = R * w; g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU, dx = Math.cos(a) * len, dy = Math.sin(a) * len; g.moveTo(0, 0); g.lineTo(dx, dy);
        for (const [where, l] of CRYSTALS[kind]) {
          const open = ease.back(span(k, 0.25 + where * 0.4, 0.6 + where * 0.4));
          if (open > 0) for (const side of [-1, 1]) {
            const b = a + side * open * Math.PI / 3; g.moveTo(dx * where, dy * where);
            g.lineTo(dx * where + Math.cos(b) * R * l * open, dy * where + Math.sin(b) * R * l * open);
          }
        }
      }
      g.stroke();
    }
    g.lineWidth = R * 0.035; g.strokeStyle = '#ffffff'; g.fillStyle = '#c9f0ff'; K.poly(g, 0, 0, R * 0.22 * clamp(k * 2), 6, Math.PI / 6); g.fill();
    g.stroke(); g.fillStyle = '#7fd0ff'; K.poly(g, 0, 0, R * 0.11 * clamp(k * 2), 6, 0); g.fill();
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; K.poly(g, Math.cos(a) * len, Math.sin(a) * len, R * 0.075, 6, a); g.fill(); }
    g.restore();
  }
  /** the petals of the mandala: 0 round, 1 pointed like a lotus, 2 a heart, 3 a flame, 4 a shell. Half an outline each, from the foot to the tip */
  const LOTUS = [[[0, 0], [0.12, -0.34], [0.4, -0.5], [0.66, -0.44], [0.9, -0.38], [1, -0.2], [1, 0]],
    [[0, 0], [0.08, -0.36], [0.34, -0.52], [0.6, -0.4], [0.8, -0.3], [0.86, -0.1], [1, 0]],
    [[0, 0], [0.16, -0.26], [0.34, -0.52], [0.7, -0.5], [1.02, -0.47], [1.06, -0.1], [0.87, 0]],
    [[0, 0], [0.12, -0.24], [0.4, -0.4], [0.62, -0.3], [0.78, -0.22], [0.88, -0.06], [1, 0]],
    [[0, 0], [0, -0.44], [0.5, -0.58], [0.84, -0.4], [1, -0.3], [1, -0.12], [1, 0]]];
  const lotus = (shape, [deep, main, light], [, heart, glint]) => art('lotus' + shape + main + heart, 270, 270, (q) => {
    const trace = (k, from) => {
      const P = LOTUS[shape].map(([x, y]) => [(from + x * k) * 250 - 125, y * k * 250]), [, A, B, C, D, E, F] = P, m = ([x, y]) => [x, -y];
      q.beginPath(); q.moveTo(...P[0]); q.bezierCurveTo(...A, ...B, ...C); q.bezierCurveTo(...D, ...E, ...F);
      q.bezierCurveTo(...m(E), ...m(D), ...m(C)); q.bezierCurveTo(...m(B), ...m(A), ...P[0]); q.closePath();
    };
    trace(1, 0); q.fillStyle = blend(q, -125, 0, 125, 0, deep, main, main, light); q.fill(); q.save(); q.clip(); q.strokeStyle = light;
    q.lineWidth = 17; q.stroke(); q.restore(); q.strokeStyle = deep; q.lineWidth = 5; q.stroke();
    trace(0.56, 0.24); q.fillStyle = blend(q, -70, 0, 70, 0, deep, heart, glint); q.fill(); q.strokeStyle = '#fff8e6'; q.lineWidth = 6; q.stroke();
    K.ball(q, 26, 0, shape === 3 ? 13 : 17, '#fff0b8');
  });
  /** the round plate in the middle of the mandala */
  const rosette = () => art('rosette', 300, 300, (q) => {
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU; q.fillStyle = i % 2 ? '#ff7ab5' : '#ffb52e'; K.circle(q, Math.cos(a) * 118, Math.sin(a) * 118, 25); q.fill();
      q.strokeStyle = 'rgba(120,20,60,.5)'; q.lineWidth = 3; q.stroke();
    }
    q.fillStyle = round(q, 20, -26, 150, '#fffdf2', '#fff0c2', '#ffd56b'); K.circle(q, 0, 0, 118); q.fill(); q.strokeStyle = '#e8892a';
    q.lineWidth = 5; q.stroke();
    q.lineWidth = 3; q.strokeStyle = 'rgba(232,137,42,.55)';
    for (let i = 0; i < 12; i++) {
      q.save(); q.rotate(i / 12 * TAU); q.beginPath(); q.moveTo(0, -24); q.quadraticCurveTo(22, -62, 0, -98); q.quadraticCurveTo(-22, -62, 0, -24);
      q.stroke(); q.restore();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i + 0.5) / 24 * TAU; q.fillStyle = '#ff6a8f'; K.circle(q, Math.cos(a) * 107, Math.sin(a) * 107, 4.5); q.fill();
    }
  });
  /** a bee that flies to the right, without its wings, and one wing (it is fixed at the bottom) */
  const beeBody = () => art('bee', 280, 200, (q) => {
    const body = () => { q.beginPath(); q.ellipse(-24, 16, 84, 60, -0.06, 0, TAU); };
    q.fillStyle = '#4a2208'; q.beginPath(); q.moveTo(-98, 6); q.lineTo(-134, 24); q.lineTo(-96, 36); q.closePath(); q.fill();
    body(); q.fillStyle = round(q, 0, -20, 120, '#fff08a', '#ffcb26', '#f59a00'); q.fill(); q.save(); q.clip(); q.fillStyle = '#54280e';
    for (const x of [-92, -46, 0]) { q.beginPath(); q.ellipse(x - 6, 16, 13, 74, 0.1, 0, TAU); q.fill(); }
    q.fillStyle = blend(q, 0, -50, 0, 80, 'rgba(255,255,255,.35)', 'rgba(255,255,255,0)', 'rgba(130,40,0,.4)'); q.fillRect(-120, -60, 220, 150);
    q.restore();
    q.strokeStyle = '#54280e'; q.lineWidth = 6;
    for (const [x, y] of [[92, -84], [116, -74]]) {
      q.beginPath(); q.moveTo(66, -34); q.quadraticCurveTo(70, -72, x, y); q.stroke(); q.fillStyle = '#54280e'; K.circle(q, x, y, 9); q.fill();
    }
    K.circle(q, 66, 6, 50); q.fillStyle = round(q, 82, -16, 74, '#fff6b8', '#ffdc4a', '#ffb714'); q.fill();
    q.fillStyle = 'rgba(255,100,90,.5)'; for (const x of [52, 108]) { q.beginPath(); q.ellipse(x, 22, 10, 7, 0, 0, TAU); q.fill(); }
    for (const x of [66, 98]) {
      q.fillStyle = '#3a1808'; q.beginPath(); q.ellipse(x, 0, 8, 12, 0, 0, TAU); q.fill(); q.fillStyle = '#fff'; K.circle(q, x + 3, -5, 4); q.fill();
    }
    q.strokeStyle = '#3a1808'; q.lineWidth = 5; q.beginPath(); q.arc(82, 16, 13, 0.1 * Math.PI, 0.85 * Math.PI); q.stroke();
  });
  const beeWing = () => art('bee-wing', 110, 170, (q) => {
    q.beginPath(); q.moveTo(0, 82); q.bezierCurveTo(-60, 20, -56, -80, 0, -80); q.bezierCurveTo(56, -80, 60, 20, 0, 82); q.closePath();
    q.fillStyle = blend(q, -40, 60, 40, -80, 'rgba(120,205,255,.75)', 'rgba(226,247,255,.85)'); q.fill(); q.strokeStyle = 'rgba(255,255,255,.95)';
    q.lineWidth = 6; q.stroke(); q.lineWidth = 3; q.beginPath(); q.moveTo(0, 74); q.quadraticCurveTo(-14, 0, -16, -44); q.moveTo(0, 74);
    q.quadraticCurveTo(14, 0, 18, -44); q.stroke();
  });
  /** size = length of the bee, dir = where it flies to; it never flies upside down, it turns round */
  function bee(g, x, y, size, dir, t) {
    const side = clamp(Math.cos(dir) * 5, -1, 1), wide = Math.abs(side) < 0.5 ? (side < 0 ? -0.5 : 0.5) : side,
      tilt = Math.atan2(Math.sin(dir), Math.abs(Math.cos(dir)) + 0.35), flap = Math.sin(t * 74);
    g.save(); g.translate(x, y); g.scale(wide, 1); g.rotate(tilt);
    put(g, beeWing(), size * 0.02, -size * 0.12, size * 0.36, { ay: 0.95, rot: 0.1 + 0.3 * flap }); put(g, beeBody(), 0, 0, size);
    put(g, beeWing(), -size * 0.1, -size * 0.1, size * 0.4, { ay: 0.95, rot: -0.45 - 0.35 * flap, alpha: 0.9 }); g.restore();
  }
  /** a ladybug that walks to the right; its feet are at y = 80. The shell is a picture of its own, so that it can open */
  const bugBody = () => art('bug', 280, 220, (q) => {
    q.fillStyle = blend(q, 0, -30, 0, 66, '#6a3150', '#38142e'); q.beginPath(); q.ellipse(-22, 26, 88, 36, 0, 0, TAU); q.fill();
    q.strokeStyle = 'rgba(255,190,200,.3)'; q.lineWidth = 4; q.beginPath();
    for (const x of [-76, -48, -20, 8]) { q.moveTo(x, 0); q.quadraticCurveTo(x - 8, 26, x, 52); } q.stroke();
    q.strokeStyle = '#2b1024'; q.lineWidth = 6;
    for (const [x, y] of [[98, -70], [124, -58]]) {
      q.beginPath(); q.moveTo(84, -16); q.quadraticCurveTo(84, -58, x, y); q.stroke(); q.fillStyle = '#2b1024'; K.circle(q, x, y, 8); q.fill();
    }
    K.circle(q, 82, 14, 46); q.fillStyle = round(q, 98, -6, 66, '#7a4568', '#47203b', '#2b1024'); q.fill();
    for (const x of [78, 108]) {
      q.fillStyle = '#fff'; q.beginPath(); q.ellipse(x, 6, 13, 17, 0, 0, TAU); q.fill(); q.fillStyle = '#1d0a18'; q.beginPath();
      q.ellipse(x + 4, 8, 7.5, 10, 0, 0, TAU); q.fill(); q.fillStyle = '#fff'; K.circle(q, x + 7, 3, 3.5); q.fill();
    }
    q.fillStyle = 'rgba(255,110,130,.75)'; for (const x of [62, 116]) { q.beginPath(); q.ellipse(x, 30, 9, 6, 0, 0, TAU); q.fill(); }
    q.strokeStyle = '#ffd9d9'; q.lineWidth = 5; q.beginPath(); q.arc(94, 28, 12, 0.12 * Math.PI, 0.88 * Math.PI); q.stroke();
  });
  const bugShell = () => art('bug-shell', 220, 150, (q) => {
    const shape = () => {
      q.beginPath(); q.moveTo(-104, 62); q.bezierCurveTo(-112, -30, -44, -70, 12, -70); q.bezierCurveTo(68, -70, 104, -30, 104, 24);
      q.quadraticCurveTo(96, 58, 60, 64); q.quadraticCurveTo(-20, 78, -104, 62); q.closePath();
    };
    shape(); q.fillStyle = round(q, 40, -44, 190, '#ff9a86', '#ff3b3f', '#e3152f', '#8a0620'); q.fill(); q.save(); q.clip(); q.fillStyle = '#33101f';
    for (const [x, y, a, b, r] of [[-54, 14, 21, 24, 0.2], [6, 26, 20, 21, 0], [58, -4, 18, 21, -0.2], [-14, -40, 20, 13, -0.2],
      [-88, 40, 14, 18, 0.3], [42, -56, 15, 9, 0.3]]) {
      q.beginPath(); q.ellipse(x, y, a, b, r, 0, TAU); q.fill();
    }
    q.strokeStyle = 'rgba(255,255,255,.8)'; q.lineWidth = 9; q.beginPath(); q.arc(20, 30, 82, -1.05, -0.35); q.stroke(); q.restore();
    q.strokeStyle = 'rgba(70,0,24,.6)'; q.lineWidth = 4; shape(); q.stroke();
  });
  const BUG = 1 / 280;
  /** size = length of the bug, x y = the ground under it, open 0..1 lifts the shell and lets the wings whirr, turn = -1 looks to the left */
  function ladybug(g, x, y, size, rot, step, open, t, turn = 1) {
    const u = size * BUG; g.save(); g.translate(x, y); g.scale(turn, 1); g.rotate(rot); g.scale(u, u);
    g.translate(0, -80 - (open ? 0 : Math.abs(Math.sin(step)) * 9));
    g.strokeStyle = '#2b1024'; g.lineWidth = 11; g.beginPath(); const feet = [];
    [-66, -24, 20].forEach((hip, i) => {
      const a = step + i * 2.1, fx = hip + (open ? -12 : Math.cos(a) * 20), fy = 74 - (open ? 14 * open : Math.max(0, -Math.sin(a)) * 18);
      g.moveTo(hip, 42); g.lineTo(fx, fy); feet.push([fx, fy]);
    });
    g.stroke();
    g.fillStyle = '#ffc928'; g.beginPath(); for (const [fx, fy] of feet) { g.moveTo(fx + 22, fy + 2); g.ellipse(fx + 6, fy + 2, 16, 10, 0, 0, TAU); }
    g.fill();
    if (open) {
      put(g, bugShell(), 62, -22, 204, { ax: 0.92, ay: 0.5, rot: 1.35 * open });
      for (const k of [0, 1])
        put(g, beeWing(), 34, 0, 96 + 14 * open,
          { ay: 0.96, rot: -1.5 + 0.75 * open + (k ? 0.3 : -0.3) * Math.sin(t * 70) - k * 0.35, sy: 1.15 * open, alpha: 0.85 });
    }
    put(g, bugBody(), 0, 0, 280); put(g, bugShell(), 62, -22, 204, { ax: 0.92, ay: 0.5, rot: 0.95 * open }); g.restore();
  }
  /** tulips: the closed or open flower (its stalk begins at the bottom) and a pair of long leaves */
  const TULIPS = [['#a50f3c', '#ff3f63', '#ffb0b6'], ['#c23d00', '#ff8422', '#ffd489'], ['#c98a00', '#ffcf2b', '#fff7ae'],
    ['#b02677', '#ff7dbd', '#ffe0ef'], ['#5b22a8', '#a560f5', '#e6c6ff'], ['#b9a0c8', '#fff4fb', '#ffffff']];
  const tulip = (kind, open) => art('tulip' + kind + open, 170, 190, (q) => {
    const [deep, main, light] = TULIPS[kind], W = open ? 76 : 50;
    const part = (x, tip, w, y, a, b) => {
      q.beginPath(); q.moveTo(0, 84); q.bezierCurveTo(x - w, 80, x - w * 1.25, 4, tip, y); q.bezierCurveTo(x + w * 1.25, 4, x + w, 80, 0, 84);
      q.closePath(); q.fillStyle = blend(q, 0, 84, tip, y, a, b, light); q.fill(); q.strokeStyle = deep; q.globalAlpha = 0.45; q.lineWidth = 3;
      q.stroke(); q.globalAlpha = 1;
    };
    part(-W * 0.3, -W * 0.52, 34, -72, deep, deep); part(W * 0.3, W * 0.52, 34, -72, deep, deep);
    if (open) {
      q.strokeStyle = '#fff2b0'; q.lineWidth = 5;
      for (const x of [-18, 0, 18]) { q.beginPath(); q.moveTo(x * 0.4, 20); q.lineTo(x, -42); q.stroke(); K.ball(q, x, -46, 8, '#ffc11f'); }
    }
    part(-W * 0.62, -W, 30, open ? -52 : -62, deep, main); part(W * 0.62, W, 30, open ? -52 : -62, deep, main);
    part(0, 0, open ? 40 : 36, open ? -34 : -56, deep, main);
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = blend(q, -60, 50, 60, -50, 'rgba(80,0,70,.34)', 'rgba(80,0,70,0)', 'rgba(255,255,255,.3)'); q.fillRect(-85, -95, 170, 190);
  });
  const blades = () => art('blades', 190, 200, (q) => {
    for (const [k, len, a] of [[-1, 168, -0.42], [1, 146, 0.5]])
      put(q, leaf('#14603a', '#37ad54', '#b9ee74'), 0, 98, len, { ax: 0, rot: a - Math.PI / 2, sy: 0.62 * k });
  });

  /** a sunflower's head: look -1..1 turns it left or right, down 0..1 bows it, awake opens its eyes */
  function sunflower(g, x, y, r, { rot = 0, look = 0, down = 0, awake = 1, grin = 1 }) {
    if (r <= 0) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1 - 0.1 * Math.abs(look), 1 - 0.12 * down);
    put(g, sunPetals(), 0, 0, r * 2, { rot: look * 0.3 }); g.translate(look * r * 0.09, down * r * 0.07); put(g, sunDisc(), 0, 0, r * 1.16);
    g.translate(look * r * 0.15, down * r * 0.12); g.fillStyle = 'rgba(255,104,96,.6)';
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * r * 0.31, r * 0.12, r * 0.085, r * 0.06, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#38130a'; g.lineWidth = r * 0.05;
    for (const k of [-1, 1]) {
      const ex = k * r * 0.17, ey = -r * 0.07;
      if (awake < 0.25) { g.beginPath(); g.arc(ex, ey, r * 0.08, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); continue; }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, r * 0.105, r * 0.14 * awake, 0, 0, TAU); g.fill();
      g.fillStyle = '#38130a'; g.beginPath(); g.ellipse(ex + look * r * 0.035, ey + down * r * 0.035, r * 0.068, r * 0.09 * awake, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#fff'; K.circle(g, ex + look * r * 0.035 + r * 0.025, ey + down * r * 0.03 - r * 0.035, r * 0.025); g.fill();
    }
    g.fillStyle = '#7c1420'; g.beginPath(); g.moveTo(-r * 0.12, r * 0.13); g.quadraticCurveTo(0, r * 0.16, r * 0.12, r * 0.13);
    g.quadraticCurveTo(r * 0.09, r * (0.17 + 0.13 * grin), 0, r * (0.17 + 0.13 * grin));
    g.quadraticCurveTo(-r * 0.09, r * (0.17 + 0.13 * grin), -r * 0.12, r * 0.13); g.fill(); g.stroke();
    g.restore();
  }

  /* ------------------------------------------------------------ the effects */
  // A giant flower opens petal by petal around the letter, golden stamens pop out, then the petals let go and whirl away.
  FX.add({
    name: 'flower-bloom', sfx: 'harp', time: 2.3, hide: 1.6,
    make(c) {
      const [deep, main, light] = pick([['#b01058', '#ff4f9a', '#ffc6de'], ['#5a1fb8', '#a76bff', '#e9d6ff'], ['#c43a00', '#ff8a1f', '#ffe389']]);
      const turn = rand(0, TAU), petals = [];
      for (const [ring, n, size, from] of [[0, 8, 0.85, 0.02], [1, 8, 0.63, 0.2]]) {
        for (let i = 0; i < n; i++)
          petals.push({ ring, a: turn + (i + ring / 2) / n * TAU, size: c.s * size, on: from + i * 0.04, off: 1.16 + rand(0, 0.3) - ring * 0.1,
            spin: rand(2, 5), far: rand(0.7, 1.3) });
      }
      const stamens = Array.from({ length: 15 },
        (_, i) => ({ a: turn + (i + rand(-0.2, 0.2)) / 15 * TAU, r: c.s * rand(0.42, 0.54), on: 0.42 + rand(0, 0.22), bend: rand(-0.35, 0.35) }));
      const pollen = c.many(26, () => ({ a: rand(0, TAU), r: c.s * rand(0.3, 0.6), on: rand(0.5, 1.2), up: rand(16, 34), size: rand(0.6, 1.3),
        w: rand(0, 9) }));
      c.sound('sparkle', 0.55);
      return (g, t) => {
        const wind = Math.max(0, t - 1.1), slow = 0.25 * ease.out(span(t, 0, 1.6));
        for (let i = 0; i < 8; i++) {                          // green leaves peep out between the petals
          const k = ease.back(span(t, i * 0.02, 0.35 + i * 0.02)) * (1 - ease.in(span(t, 1.25, 1.65)));
          put(g, leaf(), c.x, c.y, c.s * 0.92 * k, { ax: 0, rot: turn + slow + (i + 0.5) / 8 * TAU, sy: 0.8 });
        }
        for (const q of petals) {
          const k = span(t, q.on, q.on + 0.42); if (!k) continue;
          const f = Math.max(0, t - q.off), a = q.a + slow - (1 - ease.out(k)) * 0.9 + f * f * 1.6, r = c.s * (0.04 + f * f * 2.1 * q.far);
          put(g, q.ring ? petal(main, light, '#ffffff') : petal(deep, main, light), c.x + Math.cos(a) * r, c.y + Math.sin(a) * r - f * f * 14 * c.u,
            q.size * (1 - ease.sine(span(f, 0.1, 0.78))),
            { ax: 0, rot: a + f * q.spin * f, sx: ease.back(k),
            sy: (0.3 + 0.7 * ease.back(span(k, 0.25, 1))) * (0.62 + 0.38 * Math.cos(f * q.spin * 2.2)) });
        }
        const gone = 1 - ease.in(span(t, 1.2, 1.55));
        K.ball(g, c.x, c.y, c.s * 0.31 * ease.back(span(t, 0, 0.3)) * gone, '#ffb01f');
        g.lineWidth = 0.8 * c.u; g.strokeStyle = '#fff0b0'; g.beginPath();
        const tips = stamens.map((q) => {
          const r = q.r * ease.back(span(t, q.on, q.on + 0.3)) * gone, a = q.a + slow + 0.06 * Math.sin(t * 7 + q.r); g.moveTo(c.x, c.y);
          g.quadraticCurveTo(c.x + Math.cos(a - q.bend) * r * 0.6, c.y + Math.sin(a - q.bend) * r * 0.6, c.x + Math.cos(a) * r,
            c.y + Math.sin(a) * r);
          return [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, r];
        });
        g.stroke();
        for (const [x, y, r] of tips) K.ball(g, x, y, r > c.s * 0.1 ? 1.7 * c.u : 0, '#ffc62e');
        K.glow(g, c.x, c.y, c.s * (0.5 + t), '#ffd86a', 0.7 * (1 - span(t, 0, 0.5)));
        for (const q of pollen) {
          const k = t - q.on; if (k < 0) continue;
          const x = c.x + Math.cos(q.a) * q.r + K.wave(q.w + t * 3) * 3 * c.u + wind * wind * 12 * c.u,
            y = c.y + Math.sin(q.a) * q.r - k * q.up * c.u, b = span(k, 0, 0.15) * (1 - span(k, 0.6, 1.05));
          K.glow(g, x, y, q.size * 4.5 * c.u, '#ffd23f', b); K.ball(g, x, y, q.size * c.u * b, '#fff0a0');
        }
        hero(g, c, t, 1.6, jelly(t));
      };
    },
  });

  // A cloud of butterflies bursts out of the letter and spirals up past the curtain.
  FX.add({
    name: 'butterfly-swirl', sfx: 'harp', time: 2.5,
    make(c) {
      const kinds = K.shuffle([0, 1, 2, 3, 4, 5, 6]), way = pick([-1, 1]), high = c.y + 0.35 * c.s;   // the way to above the screen
      const list = c.many(20, (i) => ({ kind: kinds[i % 7], on: i < 6 ? 0 : i * 0.022, a: i * 2.4, r: rand(0.35, 1), up: rand(0.9, 1.25),
        size: rand(6.4, 9.6), beat: rand(19, 25), w: rand(0, 9), speed: rand(3.2, 4.4) }));
      const dust = c.many(34, () => ({ a: rand(0, TAU), r: rand(0.2, 1), on: rand(0, 1.4), size: rand(0.5, 1.1), col: pick(K.colors) }));
      c.sound('whooshes', 0.1);
      return (g, t) => {
        K.glow(g, c.x, c.y, c.s * (0.5 + t * 1.6), '#ffc6f2', 0.8 * (1 - span(t, 0, 0.45)));
        for (const q of dust) {
          const k = t - q.on; if (k < 0 || k > 0.9) continue;
          const a = q.a + way * t * 3, r = c.s * (0.2 + q.r * 0.8) * ease.out(span(k, 0, 0.5));
          g.globalAlpha = 1 - k / 0.9; g.fillStyle = q.col;
          K.star(g, c.x + Math.cos(a) * r, c.y - (q.on * 0.3 + k * 0.35) * high + Math.sin(a) * r * 0.35, q.size * c.u, 4, 0.35, t * 3); g.fill();
        }
        g.globalAlpha = 1;
        const now = list.map((q) => {
          const k = Math.max(0, t - q.on), a = q.a + way * (q.speed * k - 0.5 * k * k),
            wide = c.s * (0.18 + q.r * (0.75 * ease.out(span(k, 0, 0.7)) + 0.5 * k * k * 0.4));
          return { q, k, a, z: Math.sin(a), x: c.x + Math.cos(a) * wide,
            y: c.y + 0.12 * c.s + Math.sin(a) * wide * 0.32 - high * q.up * (0.2 * k + 0.17 * k * k)
            - Math.abs(Math.sin(t * q.beat / 2 + q.w)) * 1.3 * c.u };
        }).sort((m, n) => m.z - n.z);
        for (const { q, k, a, z, x, y } of now) {
          if (!k) continue;
          const flap = 0.62 + 0.72 * Math.sin(t * q.beat + q.w);
          butterfly(g, x, y, q.size * c.u * (1 + 0.32 * z) * ease.back(span(k, 0, 0.3)), q.kind,
            { rot: -way * Math.sin(a) * 0.75 + 0.2 * K.wave(t * 2 + q.w), flap, yaw: 0.55 * Math.cos(a) * way, alpha: 1 - span(t, 2.25, 2.45) });
        }
      };
    },
  });

  // Spotted mushrooms with little faces pop out of the floor, squash down, puff out glowing spores and slip back.
  FX.add({
    name: 'mushroom-pop', sfx: 'pops', time: 2.4,
    make(c) {
      const places = [[-0.42, 0.52, 0.02], [0.43, 0.6, -0.02], [-0.1, 0.24, 0.13], [0.16, 0.3, 0.1], [-0.72, 0.3, 0.11], [0.78, 0.27, 0.12],
        [-1.24, 0.66, -0.01], [1.26, 0.56, 0], [-1.02, 0.34, 0.1], [1.54, 0.36, 0.1], [-1.58, 0.42, 0.06], [1.86, 0.62, 0], [-1.94, 0.6, 0.02],
        [2.2, 0.4, 0.1], [-2.3, 0.44, 0.09]];
      const kinds = K.shuffle([0, 1, 2, 3, 4]);
      const list = places.map(([x, h, y], i) =>
        ({ x: c.x + (x + rand(-0.03, 0.03)) * c.s, y: c.floor + y * c.s, h: h * c.s * rand(0.94, 1.06), kind: i < 2 ? 0 : kinds[i % 5],
        on: Math.max(0, i < 2 ? i * 0.05 : 0.08 + Math.abs(x) * 0.22), puff: 0.95 + Math.abs(x) * 0.12 + rand(0, 0.08), w: rand(0, 9),
        tilt: rand(-0.07, 0.07) }))
        .filter((m) => m.x > -m.h * 0.2 && m.x < c.W + m.h * 0.2).sort((m, n) => m.y - n.y);
      const spores = list.flatMap((m) => c.many(m.h > c.s * 0.4 ? 7 : 4,
        () => ({ m, a: rand(-1.25, 1.25), v: rand(0.5, 1.15), r: rand(0.7, 1.7), w: rand(0, 9) })));
      c.sound('bubbles', 0.95);
      return (g, t) => {
        K.glow(g, c.x, c.floor, c.s * (0.5 + t * 1.5), '#ffd76a', 0.7 * (1 - span(t, 0, 0.4)));
        for (const m of list) {
          const k = t - m.on; if (k < 0) continue;
          const out = span(t, 1.72 + m.on * 0.45, 2.02 + m.on * 0.45); if (out >= 1) continue;
          const j = t - m.puff, press = j < 0 ? -0.3 * ease.sine(span(j, -0.16, 0)) : -0.3 * Math.exp(-6 * j) * Math.cos(j * 19);
          const tall = spring(k, 15, 7) * (1 + press) * (1 + 0.22 * Math.sin(out * Math.PI * 0.8) - ease.in(out)),
            wide = clamp(1.05 / Math.sqrt(Math.max(0.3, tall + 0.05)), 0.7, 1.5) * span(k, 0, 0.05) * (1 - out * out);
          const lag = 0.2 * Math.exp(-6 * k) * Math.sin(15 * k - 0.8) + press * 0.5, h = m.h;
          const dust = span(k, 0, 0.4);
          if (dust < 1) {
            g.fillStyle = `rgba(255,226,180,${0.75 * (1 - dust)})`;
            for (let i = -2; i <= 2; i++) {
              K.circle(g, m.x + i * h * (0.1 + 0.16 * ease.out(dust)), m.y - h * 0.05 * (2 - Math.abs(i)), h * 0.12 * (1 - dust * 0.5)); g.fill();
            }
          }
          shadow(g, m.x, m.y, h * 0.36 * wide * Math.min(1, tall), 0.35);
          g.save(); g.translate(m.x, m.y); g.rotate(m.tilt + 0.05 * Math.sin(t * 5 + m.w)); g.scale(wide, Math.max(0.02, tall));
          put(g, stem(Math.abs(j) < 0.14 ? 'tight' : 'happy'), 0, 0, h * 0.5, { ay: 0.94 });
          put(g, cap(m.kind), 0, -h * 0.4, h * 0.86, { ay: 0.9, sx: 1 - lag * 0.6, sy: 1 + lag }); g.restore();
        }
        for (const m of list) {                               // the puff itself: a little cloud that opens and thins out
          const k = (t - m.puff) / 0.5; if (k < 0 || k > 1 || m.h < c.s * 0.28) continue;
          g.fillStyle = CAPS[m.kind][2]; g.globalAlpha = 0.6 * (1 - k);
          K.cloud(g, m.x, m.y - m.h * (0.86 + 0.3 * ease.out(k)), m.h * (0.16 + 0.34 * ease.out(k))); g.fill('nonzero'); g.globalAlpha = 1;
        }
        for (const s of spores) {
          const k = t - s.m.puff; if (k < 0 || k > 1) continue;
          const far = s.v * (1 - Math.exp(-3.4 * k)), x = s.m.x + Math.sin(s.a) * far * s.m.h * 0.9 + K.wave(s.w + k * 4) * 1.6 * c.u,
            y = s.m.y - s.m.h * 0.8 - Math.cos(s.a) * far * s.m.h * 0.8 - k * 5 * c.u, b = span(k, 0, 0.08) * (1 - span(k, 0.5, 1));
          K.glow(g, x, y, s.r * 3.4 * c.u, CAPS[s.m.kind][1], b * 0.9); K.ball(g, x, y, s.r * c.u * b, CAPS[s.m.kind][2]);
        }
      };
    },
  });

  // A vine winds around the letter, curls out over it, sprouts leaves and opens its blossoms one after the other.
  FX.add({
    name: 'vine-grow', sfx: 'slideup', time: 2.6, hide: 2.2,
    make(c) {
      const s = c.s, R = half(c.ch, s) + 0.1 * s, at = (x, y) => [c.x + x * s, c.y + y * s];
      const coil = (u) => {
        const a = Math.PI * 3.5 * u; return [c.x + Math.cos(a) * R * (1.06 - 0.16 * u), c.y + lerp(0.34, -0.4, u) * s + Math.sin(a) * 0.07 * s];
      };
      const root = coil(1),
        arms = [curl(root, at(-0.1, -0.84), at(-0.72, -0.8), 0.17 * s, -1), curl(root, at(0.1, -0.92), at(0.7, -0.9), 0.18 * s, 1),
        curl(root, at(0.02, -0.7), at(-0.1, -1.02), 0.13 * s, 1)];
      const onCoil = (u) => 0.62 * (1 - (1 - u) ** (1 / 1.7)), onArm = (u) => 0.5 + 0.5 * (1 - Math.cbrt(1 - u));
      const palettes = K.shuffle([PINK, ['#d9571a', '#ffc33d', '#fff4b0'], ['#7a3fd6', '#c9a0ff', '#f6ecff'], ['#c81e4a', '#ff5f7e', '#ffd0d6']]);
      const things = [];                                      // leaves and blossoms: they wait until the tip of the vine has passed
      const add = (arm, u, side, size, flower) => {
        const on = (arm < 0 ? onCoil(u) : onArm(u)) + (flower ? 0.22 : 0.02);
        things.push({ arm, P: arm < 0 ? coil : arms[arm], u, side, size: size * s, flower, im: flower ? bloom(palettes[things.length % 4]) : leaf(),
          on, off: arm < 0 ? 1.85 + 0.22 * Math.cbrt(u) : 1.94 + 0.2 * Math.cbrt(u), w: rand(0, 9) });
      };
      for (const [u, side] of [[0.05, 1], [0.13, -1], [0.22, 1], [0.36, 1], [0.48, -1], [0.62, 1], [0.7, -1], [0.79, 1]]) add(-1, u, side, 0.25);
      for (const u of [0.09, 0.19, 0.66, 0.77]) add(-1, u, 0, 0.18, true);
      arms.forEach((P, i) => {
        for (const [u, side] of [[0.2, 1], [0.32, -1], [0.44, 1], [0.56, -1], [0.7, 1]]) add(i, u, side * (i === 1 ? -1 : 1), 0.27 - u * 0.08);
        for (const u of [0.3, 0.52, 0.72, 0.99]) add(i, u, 0, u > 0.9 ? 0.26 : 0.19, true);
      });
      const bits = c.many(26, () => ({ t: pick(things.filter((q) => q.flower)), vx: rand(-9, 9), vy: rand(-9, 3), size: rand(1.6, 2.6), w: rand(0, 9),
        late: rand(0.05, 0.5) }));
      c.sound('pops', 0.55); c.sound('sparkle', 1.1);
      const spot = (q) => q.P(q.u);
      const draw = (g, t, q) => {
        const k = span(t, q.on, q.on + 0.32); if (!k) return;
        const [x, y] = spot(q), f = Math.max(0, t - q.off), sway = 0.09 * Math.sin(t * 5 + q.w);
        if (q.flower) {
          if (k < 1) K.glow(g, x, y, q.size * 1.5, '#fff0b0', Math.sin(k * Math.PI));
          put(g, q.im, x + f * 30 * c.u * Math.sin(q.w), y - f * 50 * c.u, q.size * ease.back(k) * (1 - ease.in(span(f, 0, 0.38))),
            { rot: (1 - k) * -2.2 + sway + f * 9 });
        }
        else put(g, q.im, x, y, q.size * ease.back(k) * (1 - span(f, 0, 0.12)),
          { ax: 0.02, rot: heading(q.P, q.u) + q.side * (0.95 - 0.5 * (1 - k)) + sway, sy: 0.4 + 0.6 * k });
      };
      return (g, t) => {
        const b1 = 1 - (1 - span(t, 0, 0.62)) ** 1.7, b2 = ease.out(span(t, 0.5, 1)), a1 = ease.in(span(t, 1.85, 2.12)),
          a2 = ease.in(span(t, 1.94, 2.24)), T = 3.4 * c.u;
        const thick = (u) => T * (1 - 0.3 * u) * clamp((b1 - u) * 9 + (b2 > 0 ? 1 : 0)) * clamp((u - a1) * 9 + 0.25);
        const part = (front) => {
          for (let h = front ? 0 : 1; h < 4; h += 2) stalk(g, coil, Math.max(a1, h / 3.5), Math.min(b1, (h + 1) / 3.5, 1), thick);
          for (const q of things) if (q.arm < 0 && (Math.floor(q.u * 3.5) % 2 === 0) === front) draw(g, t, q);
        };
        K.glow(g, c.x, c.floor, s * (0.5 + t), '#c8ff8a', 0.7 * (1 - span(t, 0, 0.45)));
        shadow(g, c.x, c.floor, R * 1.3 * span(t, 0, 0.2) * (1 - a1), 0.25);
        part(false); hero(g, c, t, 2.2, jelly(t, 0.14) + 0.05 * Math.sin(Math.PI * span(t, 0.2, 1)));
        g.save(); g.translate(...root); g.rotate(0.035 * Math.sin(t * 3.6) * b2); g.translate(-root[0], -root[1]);
        arms.forEach((P) => stalk(g, P, a2, b2, (u) =>
          T * 0.72 * (1 - 0.6 * u) * clamp((b2 - u) * 8 + (b2 === 1 ? 0.35 : 0)) * clamp((u - a2) * 9 + (a2 ? 0 : 1)), GREEN, 44));
        for (const q of things) if (q.arm >= 0) draw(g, t, q); g.restore();
        part(true);
        for (const q of bits) {                               // petals and golden dust that drop out of the opening blossoms
          const k = t - q.t.on - q.late; if (k < 0 || k > 0.9) continue;
          const [x, y] = spot(q.t);
          put(g, petal(...PINK), x + q.vx * k * c.u + K.wave(q.w + t * 4) * 2 * c.u, y + (q.vy * k + 22 * k * k) * c.u, q.size * c.u,
            { rot: q.w + t * 4, sy: Math.cos(t * 7 + q.w), alpha: 1 - span(k, 0.6, 0.9) });
        }
      };
    },
  });

  // A gust whirls autumn leaves around the letter; when it lets go they sink to the floor, and a last puff sweeps them away.
  FX.add({
    name: 'leaf-whirl', sfx: 'wind', time: 2.6,
    make(c) {
      const way = pick([-1, 1]), s = c.s;
      const kinds = [[0, 0], [0, 1], [0, 3], [1, 4], [1, 1], [2, 2], [2, 0], [2, 5], [3, 2], [3, 1]];   // shape and colour
      const leaves = c.many(44, (i) => ({ im: autumn(...kinds[i % 10]), a: i * 2.4, r: rand(0.32, 1.2), h: rand(-0.72, 0.26), size: rand(6.5, 11),
        w: rand(9, 12.5), turn: rand(-1, 1), tip: rand(6, 10), on: i < 14 ? 0 : rand(0, 0.35), land: rand(-0.1, 0.15), fall: rand(1.05, 1.4),
        swing: rand(0.1, 0.22), q: rand(0, TAU) }));
      const streaks = c.many(7, (i) => ({ a: i * 2.4, r: rand(0.5, 1.15), h: rand(-0.7, 0.3), len: rand(1.5, 2.6), v: rand(6.5, 8.5),
        w: rand(1.2, 2.2) }));
      c.sound('whoosh', 1.92);
      return (g, t) => {
        for (const q of streaks) {                            // the wind itself
          const b = span(t, 0, 0.12) * (1 - span(t, 0.95, 1.35)); if (!b) continue;
          const P = (u) => {
            const a = q.a + way * (t * q.v + u * q.len);
            return [c.x + Math.cos(a) * q.r * s * (0.7 + 0.5 * span(t, 0, 0.4)), c.y + q.h * s + Math.sin(a) * q.r * s * 0.3];
          };
          band(g, P, 0, 1, (u) => q.w * c.u * Math.sin(Math.PI * u) * b, 'rgba(236,252,255,.62)');
        }
        const now = leaves.map((q) => {
          const k = Math.max(0, t - q.on), slow = 1 - (1 - span(k, 0, 1.6)) ** 2, a = q.a + way * q.w * 0.8 * slow, up = ease.out(span(k, 0, 0.45)),
            down = span(t, q.fall, q.fall + 0.72), z = Math.sin(a);
          const r = q.r * s * (0.25 + 0.75 * up), high = c.y + q.h * s + z * r * 0.3 + K.wave(t * 3 + q.q) * 2 * c.u, low = c.floor + q.land * s;
          return { q, k, z, down, low, a, x: c.x + Math.cos(a) * r + Math.sin(down * 8 + q.q) * q.swing * s * Math.sin(down * Math.PI),
            y: lerp(lerp(low, high, up), low, down < 1 ? ease.sine(down) * 0.4 + down * down * 0.6 : 1) };
        }).sort((m, n) => m.z - n.z);
        for (const { q, k, z, down, low, a, x, y } of now) {
          if (t < q.on) continue;
          const go = Math.max(0, t - 1.98 - (way > 0 ? c.W - x : x) / c.W * 0.14), px = x + way * go * go * 5 * s,
            py = y - Math.sin(clamp(go * 3) * Math.PI) * q.swing * s, flat = ease.out(span(down, 0.75, 1)) * (go ? 0 : 1);
          if (down > 0.3 && !go) shadow(g, px, low + c.u, q.size * 0.4 * c.u * down, 0.32 * down);
          const flip = Math.cos(k * q.tip * (1 - 0.6 * down) + q.q + go * 14);
          put(g, q.im, px, py, q.size * c.u * (1 + 0.3 * z) * ease.back(span(k, 0, 0.2)),
            { rot: q.q + a * 0.6 + q.turn * k * 3 + go * 9 * way, sx: lerp(Math.sign(flip) * Math.max(0.16, Math.abs(flip)), 1, flat),
            sy: lerp(1, 0.45, flat), alpha: 1 - span(go, 0.2, 0.42) });
        }
      };
    },
  });

  // A tree shoots up behind the letter, branch by branch, bursts into pink blossom and lets its petals snow down.
  FX.add({
    name: 'fractal-tree', sfx: 'slideup', time: 2.6, hide: 2.42,
    make(c) {
      const s = c.s, twigs = [], tips = [], LAST = 5, foot = c.floor - 0.03 * s, fork = c.y - 0.42 * s;
      const grow = (x, y, a, len, w, n, on) => {              // every branch carries two smaller ones
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, bend = rand(-0.14, 0.14) * len, d = 0.15 - n * 0.01;
        twigs.push({ x, y, mx: (x + x2) / 2 - Math.sin(a) * bend, my: (y + y2) / 2 + Math.cos(a) * bend, x2, y2, w, n, on, d });
        if (n !== 4 && n > 1) {
          const lit = (x2 - c.x) * 0.55 - (y2 - c.y + 0.78 * s) + rand(-0.12, 0.12) * s > 0;
          tips.push({ x: x2, y: y2, lit, im: puff(int(0, 2), lit), size: s * rand(0.24, 0.32), rot: rand(-0.4, 0.4), on: 0.8 + rand(0, 0.26),
            off: rand(1.95, 2.18) });
        }
        if (n < LAST)
          for (const q of [-0.44, 0.44])
            grow(x2, y2, a + q + rand(-0.12, 0.12) - 0.13 * Math.cos(a), len * rand(0.78, 0.88), w * 0.68, n + 1, on + d * 0.8);
      };
      for (const q of [-0.68, 0.03, 0.7]) grow(c.x, fork, q - Math.PI / 2, 0.215 * s, 0.1 * s, 1, 0.13);
      tips.sort((p, q) => p.lit - q.lit);                     // the shady balls first, the sunny ones on top
      const petals = c.many(56, (i) => {
        const q = pick(tips);
        return { x: q.x, y: q.y, on: i < 22 ? rand(0.86, 1.15) : rand(1.15, 2), vx: rand(-16, 16), vy: rand(-18, 2), size: rand(2.2, 3.8),
          w: rand(0, 9), low: c.floor + rand(-0.08, 0.14) * s };
      });
      const sprouts = c.many(14, (i) => ({ a: -Math.PI * (0.08 + 0.84 * (i + 0.5) / 14), v: rand(0.55, 1), size: rand(0.16, 0.26) * s,
        w: rand(-7, 7) }));
      c.sound('pops', 0.75); c.sound('chime', 0.9);
      return (g, t) => {
        const jolt = Math.max(0, t - 0.85), sway = 0.02 * Math.sin(t * 3.4) + 0.05 * Math.exp(-3.5 * jolt) * Math.sin(jolt * 17),
          back = (n) => 1 - ease.in(span(t, 2.02 + (LAST - n) * 0.06, 2.14 + (LAST - n) * 0.06));
        K.glow(g, c.x, foot, s * (0.6 + t), '#d6ff8f', 0.8 * (1 - span(t, 0, 0.4)));
        for (const q of sprouts) {                            // the sprout throws up some green leaves as it breaks out of the floor
          const k = t / 0.75; if (k > 1) break;
          const r = s * q.v * (1 - Math.exp(-11 * t));
          put(g, leaf(), c.x + Math.cos(q.a) * r, foot + Math.sin(q.a) * r * 0.9 + 1.1 * s * t * t, q.size * Math.min(1, 0.4 + t * 9) * (1 - k ** 4),
            { rot: q.a + q.w * t });
        }
        shadow(g, c.x, foot, 0.62 * s * span(t, 0.05, 0.9) * back(0), 0.28);
        g.save(); g.transform(1, 0, -sway, 1, sway * foot, 0); // the whole tree leans a little, most at the top
        put(g, trunk(), c.x, foot, 0.36 * s, { ay: 0.97, sy: (foot - fork) / (0.36 * s * 1.8) * ease.out(span(t, 0, 0.16)) * back(0) });
        for (const [i, thin, off, most] of [[0, 1, 0, LAST], [1, 0.72, 0.12, LAST], [2, 0.2, 0.26, 3]]) {
          g.strokeStyle = BARK[i];
          for (let n = 1; n <= most; n++) {
            const keep = back(n); g.beginPath();
            for (const q of twigs) {
              const k = ease.out(span(t, q.on, q.on + q.d)) * keep; if (q.n !== n || k <= 0) continue;
              const o = q.w * off, ax = lerp(q.x, q.mx, k), ay = lerp(q.y, q.my, k), bx = lerp(q.mx, q.x2, k), by = lerp(q.my, q.y2, k);
              g.lineWidth = q.w * thin;
              g.moveTo(q.x + o, q.y - o); g.quadraticCurveTo(ax + o, ay - o, lerp(ax, bx, k) + o, lerp(ay, by, k) - o);
            }
            g.stroke();
          }
        }
        K.glow(g, c.x, c.y - 0.85 * s, s, '#ff8ac0', 0.6 * Math.sin(Math.PI * span(t, 0.78, 1.2)));
        for (const q of tips) {
          const k = span(t, q.on, q.on + 0.34);
          if (k) put(g, q.im, q.x, q.y, q.size * ease.back(k) * (1 - ease.in(span(t, q.off, q.off + 0.22))), { rot: q.rot + (1 - k) });
        }
        g.restore();
        hero(g, c, t, 2.42, jelly(t) + 0.12 * Math.exp(-6 * jolt) * Math.sin(jolt * 18));
        for (const q of petals) {
          const k = t - q.on; if (k < 0) continue;
          const y = Math.min(q.low, q.y + (q.vy * (1 - Math.exp(-3 * k)) / 3 + 22 * k + 13 * k * k) * c.u), down = y >= q.low;
          put(g, petal(...PINK), q.x + (q.vx * (1 - Math.exp(-2 * k)) + 4 * K.wave(q.w + k * 4) * Math.min(1, k * 2)) * c.u, y, q.size * c.u,
            { rot: down ? q.w : q.w + k * 3, sy: down ? 0.5 : Math.cos(k * 6 + q.w), alpha: span(k, 0, 0.1) * (1 - span(t, 2.3, 2.55)) });
        }
      };
    },
  });

  // Sunflowers shoot up behind the word, open their eyes, turn to the letter and nod to it.
  FX.add({
    name: 'sunflower-faces', sfx: 'boings', time: 2.6, hide: 2.3,
    make(c) {
      const s = c.s;
      const list = [[-1.88, -1.86, 0.02, 0.22, 0.2], [1.92, 1.9, -0.04, 0.22, 0.22], [-1.38, -1.34, -0.4, 0.29, 0.1], [1.42, 1.38, -0.36, 0.29, 0.12],
        [-0.12, -0.53, -0.73, 0.24, 0.05], [0.14, 0.52, -0.78, 0.24, 0.07], [0, 0.01, -0.95, 0.28, 0]]
        .map(([foot, x, y, r, on]) => ({ foot: c.x + foot * s, x: c.x + x * s, y: c.y + y * s, r: r * s, on, look: clamp(-x * 1.6, -1, 1),
        near: Math.abs(foot) < 0.5, w: rand(0, 9), beat: rand(-0.04, 0.04) }))
        .filter((q) => q.x > q.r * 0.3 && q.x < c.W - q.r * 0.3);
      const dust = c.many(40, () => ({ q: pick(list), a: rand(0, TAU), v: rand(8, 24), on: rand(0.95, 1.6), size: rand(0.8, 1.6) }));
      c.sound('birds', 0.75);
      return (g, t) => {
        K.glow(g, c.x, c.y - 0.3 * s, s * (0.6 + t), '#ffe27a', 0.8 * (1 - span(t, 0, 0.45)));
        const wake = span(t, 0.62, 0.78), turn = ease.back(span(t, 0.66, 1.02)),
          nods = t > 1.05 && t < 1.95 ? Math.sin((t - 1.05) / 0.9 * Math.PI * 4) ** 2 * Math.sin((t - 1.05) / 0.9 * Math.PI) ** 0.5 : 0;
        const paint = (q) => {
          const up = spring(t - q.on, 11, 6.5) * (1 + 0.08 * Math.sin(Math.PI * span(t, 1.95, 2.1)) - ease.in(span(t, 2.05, 2.36)));
          if (t < q.on || up <= 0.01) return;
          const lean = 0.07 * Math.sin(t * 4 + q.w) * s * 0.3, foot = q.near ? c.floor - 0.05 * s : c.floor + 0.03 * s,
            hx = lerp(q.foot, q.x, up) + lean - q.look * turn * 0.05 * s, hy = lerp(foot, q.y, up) + nods * 0.09 * s;
          const P = (u) => {
            const i = 1 - u;
            return [i * i * q.foot + 2 * i * u * lerp(q.foot, hx, 0.15) + u * u * hx, i * i * foot + 2 * i * u * lerp(foot, hy, 0.62) + u * u * hy];
          };
          if (!q.near) shadow(g, q.foot, foot, q.r * 0.6, 0.3);
          stalk(g, P, 0, 1, () => q.r * 0.17);
          for (const [u, side] of [[0.3, 1], [0.46, -1]]) {
            const [x, y] = P(u);
            if (!q.near) put(g, leaf(), x, y, q.r * 1.05 * clamp(up), { ax: 0.02, rot: -Math.PI / 2 + side * (1.15 - 0.2 * nods), sy: 1.15 });
          }
          sunflower(g, hx, hy, q.r * clamp(up * 1.1, 0, 1.15),
            { rot: (hx - q.foot) / s * 0.25 + 0.16 * q.look * turn * (1 + nods) + 0.04 * Math.sin(t * 5 + q.w), look: q.look * turn,
            down: turn * (q.near ? 0.8 : 0.3) + nods * 0.9, awake: wake * (Math.abs(t - 1.62 - q.beat) < 0.05 ? 0.2 : 1), grin: span(t, 0.8, 1) });
        };
        for (const q of list) if (q.near) paint(q);
        hero(g, c, t, 2.3, jelly(t) + 0.12 * Math.sin(Math.PI * 2 * span(t, 1.1, 1.5)), 0.1 * s * Math.sin(Math.PI * span(t, 1.2, 1.45)));
        for (const q of list) if (!q.near) paint(q);
        for (const q of dust) {
          const k = t - q.on; if (k < 0 || k > 0.8) continue;
          const x = q.q.x + Math.cos(q.a) * (q.q.r + q.v * k * c.u), y = q.q.y + Math.sin(q.a) * (q.q.r + q.v * k * c.u) + 14 * k * k * c.u,
            b = Math.sin(k / 0.8 * Math.PI);
          K.glow(g, x, y, q.size * 4 * c.u, '#ffd23f', b); K.ball(g, x, y, q.size * c.u * b, '#ffe88a');
        }
      };
    },
  });

  // Big six-armed snow crystals unfold and turn slowly while small flakes drift down; at the end they burst into glitter.
  FX.add({
    name: 'snow-crystals', sfx: 'musicbox', time: 2.6,
    make(c) {
      const s = c.s;
      const list = [[0, -0.14, 0.72, 0], [-1.0, -0.62, 0.4, 0.1], [1.02, -0.68, 0.42, 0.15], [-0.42, -1.02, 0.25, 0.26], [0.42, -1.06, 0.27, 0.22],
        [-1.62, -0.08, 0.38, 0.3], [1.66, -0.1, 0.38, 0.26], [-1.78, -0.84, 0.27, 0.36], [1.8, -0.88, 0.29, 0.34]]
        .map(([x, y, r, on], i) => ({ x: c.x + x * s, y: c.y + y * s, r: r * s, on, kind: i % 3, way: i % 2 ? 1 : -1, a: rand(0, 1),
        off: 1.66 + on * 0.6 })).filter((q) => q.x > -q.r * 0.4 && q.x < c.W + q.r * 0.4);
      const snow = c.many(64, () => ({ x: rand(0, c.W), y: rand(-0.25, 0.75) * c.floor, v: rand(18, 42), size: rand(1.4, 4), w: rand(0, 9),
        spin: rand(-3, 3) }));
      const bits = list.flatMap((q) => c.many(q.r > 0.4 * s ? 14 : 7, () => ({ q, a: rand(0, TAU), v: rand(0.5, 1.6), size: rand(0.8, 1.8) })));
      const glints = c.many(12, (i) => ({ q: list[i % list.length], a: int(0, 5) / 6 * TAU, on: rand(0.5, 1.5) }));
      c.sound('sparkle', 1.7);
      return (g, t) => {
        const cold = Math.min(span(t, 0, 0.25), 1 - span(t, 2.1, 2.45)); g.fillStyle = `rgba(6,20,60,${0.32 * cold})`; g.fillRect(0, 0, c.W, c.H);
        for (const f of snow) {
          const y = f.y + f.v * t * c.u; if (y > c.floor + 0.1 * s) continue;
          put(g, flake(), f.x + K.wave(f.w + t * 2) * 4 * c.u, y, f.size * c.u * ease.back(span(t, 0, 0.3)),
            { rot: f.w + f.spin * t, alpha: 1 - span(t, 2.15, 2.5) });
        }
        for (const q of list) {
          const k = span(t, q.on, q.on + 0.75), out = span(t, q.off, q.off + 0.26); if (!k || out === 1) continue;
          const size = q.r * (1 + 0.18 * Math.sin(Math.PI * out) - ease.in(out)), turn = q.a + q.way * (2.4 * ease.out(span(t, q.on, 2.4)) + out);
          K.glow(g, q.x, q.y, size * 1.35, '#8fdcff', 0.5 * k);
          crystal(g, q.x, q.y, size, q.kind, k, turn, 0.86 + 0.14 * Math.cos(t * 2.6 + q.a * 6));
        }
        for (const q of glints) {                             // a flash of light on the tip of an arm
          const k = (t - q.on) / 0.4; if (k < 0 || k > 1) continue;
          const a = q.a + q.q.a + q.q.way * 2.4 * ease.out(span(t, q.q.on, 2.4)), x = q.q.x + Math.cos(a) * q.q.r, y = q.q.y + Math.sin(a) * q.q.r,
            b = Math.sin(k * Math.PI);
          K.glow(g, x, y, 7 * c.u * b, '#ffffff', b); g.fillStyle = '#fff'; K.star(g, x, y, 4.2 * c.u * b, 4, 0.16, k); g.fill();
        }
        for (const o of bits) {
          const k = t - o.q.off - 0.12; if (k < 0 || k > 0.56) continue;
          const r = o.q.r * o.v * ease.out(span(k, 0, 0.6)), b = 1 - k / 0.56; g.fillStyle = '#e8faff'; g.globalAlpha = Math.min(1, b * 2);
          K.star(g, o.q.x + Math.cos(o.a) * r, o.q.y + Math.sin(o.a) * r + 40 * k * k * c.u, o.size * c.u * (0.4 + b), 4, 0.35, t * 4); g.fill();
        }
        g.globalAlpha = 1;
      };
    },
  });

  // A cloud pops up on one side and shoots a thick rainbow over the word; it lands in a second cloud, which swallows it again.
  FX.add({
    name: 'rainbow-arch', sfx: 'slideup', time: 2.6,
    make(c) {
      const BANDS = ['#ff3b52', '#ff8a1c', '#ffd62e', '#4cd964', '#2cc6f0', '#4a7dff', '#a45cff'];
      const s = c.s, rx = Math.min(c.W * 0.44, 1.85 * s), ry = Math.min(rx * 1.05, c.floor - 5 * c.u), d = 0.42 * s / 7,
        cx = clamp(lerp(c.W / 2, c.x, 0.25), rx, c.W - rx), size = 0.78 * s;
      const drops = c.many(56, (i) => ({ k: i / 56, band: int(0, 6), v: rand(-12, 12), up: rand(4, 22), size: rand(1.5, 3.2), late: rand(0, 0.12),
        spin: rand(-6, 6) }));
      const hello = c.many(16, (i) => ({ a: i / 16 * TAU, r: rand(0.6, 0.95), col: BANDS[i % 7], size: rand(1.2, 2.2) }));
      const puffs = c.many(18, (i) => ({ side: i % 2 ? 1 : -1, a: rand(0, TAU), r: rand(0.2, 0.75), size: rand(2, 4.6),
        col: i % 3 ? '#ffffff' : BANDS[i % 7] }));
      const headAt = (i, t) => 1 - (1 - span(t, i * 0.022, 0.58 + i * 0.022)) ** 2,
        tailAt = (i, t) => ease.in(span(t, 1.42 + i * 0.022, 1.92 + i * 0.022));
      c.sound('harp', 0.15); c.sound('boing', 0.58); c.sound('pop', 2.08);
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.5 + t), '#fff2b0', 0.8 * (1 - span(t, 0, 0.4)));
        for (const q of hello) {
          const k = span(t, 0, 0.5);
          if (k < 1) {
            const r = s * q.r * ease.out(k); K.ball(g, c.x + Math.cos(q.a) * r, c.y + Math.sin(q.a) * r, q.size * c.u * (1 - k * k), q.col);
          }
        }
        g.save(); g.translate(cx, c.floor); g.lineCap = 'round';
        const arc = (r, i, w, col) => {
          const a = Math.PI * (1 + tailAt(i, t)), b = Math.PI * (1 + headAt(i, t)); if (b - a < 0.01) return; g.strokeStyle = col; g.lineWidth = w;
          g.beginPath(); g.ellipse(0, 0, rx - r, ry - r, 0, a, b); g.stroke();
        };
        for (let i = 6; i >= 0; i--) {
          arc((i + 0.5) * d, i, d * 1.08, BANDS[i]); arc((i + 0.3) * d, i, d * 0.2, K.shade(BANDS[i], 0.5));
          arc((i + 0.9) * d, i, d * 0.16, K.shade(BANDS[i], -0.22));
        }
        const shine = span(t, 0.62, 1.3);
        if (shine > 0 && shine < 1) for (let w = 1; w <= 7; w++) {
          const a = Math.PI * (1.02 + 0.96 * ease.sine(shine)); g.strokeStyle = `rgba(255,255,255,${0.09 * Math.sin(Math.PI * shine)})`;
          g.lineCap = 'butt'; g.lineWidth = 7 * d; g.beginPath(); g.ellipse(0, 0, rx - 3.5 * d, ry - 3.5 * d, 0, a - w * 0.03, a + w * 0.03);
          g.stroke();
        }
        for (const q of drops) {                              // colour drips off the brush while it paints
          const k = t - (1 - Math.sqrt(1 - q.k)) * 0.58 - q.late; if (k < 0 || k > 1) continue;
          const a = Math.PI * (1 + q.k), r = (q.band + 0.5) * d; g.fillStyle = BANDS[q.band];
          K.star(g, Math.cos(a) * (rx - r) + q.v * k * c.u, Math.sin(a) * (ry - r) + (70 * k * k - q.up * k) * c.u,
            q.size * c.u * Math.min(1, k * 8) * (1 - k * k), 5, 0.5, q.spin * k);
          g.fill();
        }
        const foot = rx - 3.5 * d, left = spring(t, 15, 7) * (1 - ease.in(span(t, 1.62, 1.86))), hit = Math.max(0, t - 0.56);
        const gulp = 0.2 * Math.sin(Math.PI * span(t, 1.62, 2.02)), right = spring(t - 0.5, 15, 6) * (1 + gulp) * (1 - ease.in(span(t, 2.04, 2.14)));
        if (left > 0.01)
          put(g, cloud(true), -foot, 0.01 * s, size * clamp(left, 0, 1.3),
            { sx: 1 + 0.14 * Math.exp(-5 * t) * Math.cos(t * 17), sy: 1 - 0.18 * Math.exp(-5 * t) * Math.cos(t * 17), ay: 0.7 });
        if (right > 0.01)
          put(g, cloud(t < 1.95), foot, 0.01 * s, size * clamp(right, 0, 1.4),
            { sx: 1 + 0.16 * Math.exp(-5 * hit) * Math.cos(hit * 17), sy: 1 - 0.2 * Math.exp(-5 * hit) * Math.cos(hit * 17), ay: 0.7 });
        for (const q of puffs) {                              // both clouds go off in small puffs
          const k = (t - (q.side < 0 ? 1.8 : 2.1)) / 0.42; if (k < 0 || k > 1) continue;
          const x = q.side * foot + Math.cos(q.a) * q.r * s * ease.out(k), y = -0.05 * s + Math.sin(q.a) * q.r * s * 0.7 * ease.out(k) - k * 4 * c.u;
          K.ball(g, x, y, q.size * c.u * (1 - k * k), q.col);
        }
        g.restore();
      };
    },
  });

  // It rains: umbrellas pop open over the letter, drops bounce off them, a puddle spreads with rings and tiny crowns.
  FX.add({
    name: 'rain-ripples', sfx: 'rain', time: 2.6,
    make(c) {
      const s = c.s,
        cols = K.shuffle([['#ff4d5e', '#ffe07a'], ['#ff8f1f', '#fff1c9'], ['#ff6fb5', '#fff0f8'], ['#8a5bff', '#ffd23f'], ['#2fc27a', '#f4ffc9']]);
      const list = [[0, -0.5, 1.22, 0], [-1.42, -0.42, 0.86, 0.12], [1.46, -0.36, 0.9, 0.18], [-2.3, -0.1, 0.74, 0.26], [2.36, -0.14, 0.72, 0.3]]
        .map(([x, y, w, on], i) => ({ x: c.x + x * s, y: c.y + y * s, w: w * s, on, col: cols[i], tilt: i ? rand(-0.14, 0.14) : 0.05,
        q: rand(0, 9) })).filter((q) => q.x > -0.1 * s && q.x < c.W + 0.1 * s);
      const pool = { x: c.x, y: c.floor + 0.05 * s, rx: 1.4 * s, ry: 0.066 * s };
      const drops = c.many(170, () => {
        const x = rand(0, c.W), on = rand(-0.3, 1.4), v = (c.floor + 0.1 * s) / rand(0.42, 0.54), e = (x - pool.x) / pool.rx;
        const over = list.find((q) => {
          const at = on + (q.y + 0.1 * s) / v; return Math.abs(x - q.x) < q.w * 0.46 && at > q.on + 0.1 && at < 1.86;
        });
        const land = over ? over.y + over.w * (0.18 - 0.42 * Math.sqrt(1 - ((x - over.x) / (over.w * 0.47)) ** 2))
          : Math.abs(e) < 0.9 ? pool.y + rand(-0.8, 0.8) * pool.ry * Math.sqrt(1 - e * e) : c.floor + rand(-0.12, 0.13) * s;
        return { x, on, v, land, over, size: rand(1.9, 3.3), at: on + (land + 0.1 * s) / v, a: rand(0.3, 1.1), b: rand(-1.1, -0.3) };
      });
      c.sound('pop', 0); c.sound('pops', 0.12); c.sound('bubbles', 0.9);
      return (g, t) => {
        const dry = 1 - ease.in(span(t, 2.08, 2.45)), wet = ease.back(span(t, 0.05, 0.8)) * dry;
        if (wet > 0.01) {                                     // the puddle: dark edge, water, a mirror image of the letter, a streak of light
          const blot = (k, dy) => {
            g.beginPath();
            for (const [x, y, rx, ry] of [[0, 0, 0.78, 1], [-0.62, 0.12, 0.38, 0.62], [0.6, -0.1, 0.4, 0.7], [0.2, 0.3, 0.5, 0.8]]) {
              g.moveTo(pool.x + (x + rx * k) * pool.rx * wet, pool.y + y * pool.ry * wet + dy);
              g.ellipse(pool.x + x * pool.rx * wet, pool.y + y * pool.ry * wet + dy, rx * k * pool.rx * wet, ry * k * pool.ry * wet, 0, 0, TAU);
            }
          };
          g.fillStyle = '#2b76bd'; blot(1.03, 0.5 * c.u); g.fill(); g.fillStyle = '#6fd0f7'; blot(1, 0); g.fill();
          g.save(); g.clip(); K.letter(g, c.ch, c.x, pool.y + 0.09 * s, s, c.color, { sy: -0.34, alpha: 0.4 * wet });
          g.fillStyle = 'rgba(232,251,255,.7)'; g.beginPath();
          g.ellipse(pool.x + pool.rx * 0.42 * wet, pool.y - pool.ry * 0.3 * wet, pool.rx * 0.34 * wet, pool.ry * 0.2 * wet, 0, 0, TAU);
          g.ellipse(pool.x - pool.rx * 0.56 * wet, pool.y + pool.ry * 0.3 * wet, pool.rx * 0.16 * wet, pool.ry * 0.14 * wet, 0, 0, TAU); g.fill();
          g.restore();
        }
        for (const q of drops) {
          const k = t - q.at; if (k < 0 || q.over) continue;
          if (k < 0.5) {
            g.lineWidth = 0.6 * c.u * (1 - k / 0.5); g.strokeStyle = `rgba(236,252,255,${1 - k / 0.5})`; g.beginPath();
            for (const e of [ease.out(k / 0.5), ease.out(span(k, 0.12, 0.5))]) if (e > 0.02) {
              const r = e * q.size * 3.4 * c.u; g.moveTo(q.x + r, q.land); g.ellipse(q.x, q.land, r, r * 0.26, 0, 0, TAU);
            }
            g.stroke();
          }
          if (k < 0.34) {
            const j = k / 0.34;
            put(g, splash(), q.x, q.land, q.size * 3.6 * c.u * (0.7 + 0.5 * j),
              { ay: 0.88, sy: Math.sin(Math.PI * Math.min(1, j * 0.9 + 0.12)) * 1.1 });
          }
        }
        for (const q of list) {
          const k = t - q.on; if (k < 0) continue;
          const open = spring(k, 13, 6), shut = ease.in(span(t, 1.92, 2.4)), y = q.y - shut * shut * c.H * 0.9 + 0.012 * s * Math.sin(t * 9 + q.q),
            w = q.w * span(k, 0, 0.06);
          g.save(); g.translate(q.x, y); g.rotate(q.tilt + 0.05 * Math.sin(t * 3 + q.q));
          put(g, stick(), w * 0.045, -w * 0.12, w * 0.2, { ay: 0.04 });
          put(g, roof(...q.col), 0, 0, w, { ay: 0.5, sx: lerp(0.16, 1, open) * (1 - 0.84 * span(t, 1.88, 2.05)),
            sy: lerp(1.5, 1, open) + 0.35 * span(t, 1.88, 2.05) });
          g.restore();
        }
        for (const q of drops) {
          if (t < q.on) continue;
          const y = q.v * (t - q.on) - 0.1 * s, k = t - q.at;
          if (k < 0) put(g, drop(), q.x, y, q.size * c.u, { ay: 0.8, sy: 1.25, alpha: span(t, -0.05, 0.08) });
          else if (q.over && k < 0.36)
            for (const e of [q.a, q.b]) K.ball(g, q.x + e * 16 * k * c.u, q.land - (22 * k - 74 * k * k) * c.u, 0.7 * c.u * (1 - k * 1.8), '#bdeeff');
        }
      };
    },
  });

  // A huge dandelion clock shoots up behind the letter, leans back, and a gust blows its seeds across the whole stage.
  FX.add({
    name: 'dandelion', sfx: 'slideup', time: 2.6, hide: 2.1,
    make(c) {
      const s = c.s, way = c.x < c.W / 2 ? 1 : -1, R = 0.46 * s, N = Math.max(36, Math.round(76 * FX.quality)), hx = c.x, hy = c.y - 0.68 * s;
      const seeds = Array.from({ length: N }, (_, i) => {     // evenly spread over a ball
        const z = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - z * z), a = i * 2.39996, x = Math.cos(a) * r, y = Math.sin(a) * r;
        return { x, y, z, a: Math.atan2(y, x), go: 0.6 + 0.3 * (1 + way * x) + rand(0, 0.24), v: rand(0.35, 1.5), up: y * 0.7 + rand(-0.5, 0.45),
          size: (z > 0.25 ? rand(0.22, 0.32) : rand(0.09, 0.17)) * s, w: rand(0, 9), beat: rand(4, 6.5) };
      }).sort((p, q) => p.z - q.z);
      const streaks = c.many(6, (i) => ({ y: rand(-1.15, 0.1), on: 0.52 + i * 0.07, len: rand(1.3, 2.1), w: rand(1.2, 2.4), wave: rand(0, 9) }));
      c.sound('wind', 0.45); c.sound('whoosh', 0.6); c.sound('sparkle', 0.9);
      return (g, t) => {
        const up = spring(t, 12, 7) * (1 - ease.in(span(t, 1.72, 2.08))),
          lean = way * s * (-0.1 * Math.sin(Math.PI * span(t, 0.36, 0.72))
          + 0.2 * span(t, 0.62, 0.8) * Math.exp(-3 * Math.max(0, t - 0.8)) * Math.cos(Math.max(0, t - 0.8) * 9));
        const x = hx + lean, y = lerp(c.floor, hy, up) + Math.abs(lean) * 0.25, grow = clamp(spring(t - 0.02, 11, 7) * 1.02, 0, 1.2);
        K.glow(g, x, y, R * 2, '#ffffff', 0.35 * up * (1 - span(t, 0.7, 1.2)));
        for (const side of [-1, 1])
          for (const [a, long] of [[0.5, 0.5], [0.08, 0.72]])
            put(g, toothLeaf(), c.x + side * 0.04 * s, c.floor - 0.03 * s, long * s * clamp(up, 0, 1.1),
              { ax: 0, rot: side > 0 ? -a : a - Math.PI, sy: side * 0.85 });
        stalk(g, (u) => {
          const i = 1 - u; return [i * i * c.x + 2 * i * u * c.x + u * u * x, i * i * c.floor + 2 * i * u * lerp(c.floor, y, 0.6) + u * u * y];
        }, 0, 1, () => 0.05 * s * Math.min(1, up * 3), ['#2f7a3c', '#7cc85a', '#e6fbb0']);
        const still = seeds.filter((q) => t < q.go);
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.28 * c.u; g.beginPath();
        for (const q of still) { g.moveTo(x, y); g.lineTo(x + q.x * R * grow * 0.9, y + q.y * R * grow * 0.9); } g.stroke();
        for (const q of still)
          if (q.z < 0) put(g, fluff(), x + q.x * R * grow, y + q.y * R * grow, 0.3 * s * grow, { rot: q.a, sx: 0.35 - 0.65 * q.z, alpha: 0.55 });
        if (up > 0.02) {
          K.ball(g, x, y, 0.075 * s * grow, '#8f9a3c'); g.fillStyle = '#e9e2a8';
          for (let i = 0; i < 9; i++) {
            K.circle(g, x + Math.cos(i * 2.4) * Math.sqrt(i / 9) * 0.055 * s * grow, y + Math.sin(i * 2.4) * Math.sqrt(i / 9) * 0.055 * s * grow,
              0.3 * c.u);
            g.fill();
          }
        }
        for (const q of still)
          if (q.z >= 0) put(g, fluff(), x + q.x * R * grow, y + q.y * R * grow, 0.32 * s * grow, { rot: q.a, sx: 0.35 + 0.65 * q.z, alpha: 0.95 });
        hero(g, c, t, 2.1, jelly(t, 0.12));
        for (const q of streaks) {
          const k = (t - q.on) / 0.75; if (k < 0 || k > 1) continue;
          band(g, (u) => {
            const e = k * 2.6 - 1 + u * 0.5 * q.len; return [c.x + way * (e - 0.7) * 1.5 * s, c.y + q.y * s + Math.sin(e * 3 + q.wave) * 0.09 * s];
          }, 0, 1, (u) => q.w * c.u * Math.sin(Math.PI * u) * Math.sin(Math.PI * k), 'rgba(240,253,255,.6)');
        }
        for (const q of seeds) {                              // off they go, hanging from their little parachutes
          const k = t - q.go; if (k < 0) continue;
          const far = q.v * (1.25 * k + 0.8 * k * k) * s, px = hx + q.x * R + way * far,
            py = hy + q.y * R + (q.up * k * 0.9 + 0.05 * Math.sin(k * q.beat + q.w) * Math.min(1, k * 3) + 0.12 * k * k) * s;
          put(g, seed(), px, py, q.size * (0.7 + 0.3 * ease.back(span(k, 0, 0.25))),
            { ay: 0.45, rot: lerp(q.a + Math.PI / 2, way * (0.45 + 0.25 * Math.sin(k * q.beat + q.w)), ease.out(span(k, 0, 0.3))),
            alpha: 1 - span(t, 2.2, 2.55) });
        }
      };
    },
  });

  // Five rings of petals open around the letter like a mandala, every ring turns the other way; then they fold back into it.
  FX.add({
    name: 'petal-mandala', sfx: 'magic', time: 2.2, hide: 1.9, big: true,
    make(c) {
      const s = c.s, pink = ['#b3154f', '#ff5c9e', '#ffd3e6'], orange = ['#c94a00', '#ff9a2b', '#ffe9a8'], yellow = ['#d08a00', '#ffd02e', '#fff6b0'],
        teal = ['#0a6f8f', '#25c3dd', '#d2fbff'];
      const violet = ['#5b1fb3', '#a566ff', '#efdcff'], green = ['#1f7a3d', '#5fd06a', '#eaffb5'], red = ['#a50f2e', '#ff4d5e', '#ffc9bd'],
        blue = ['#1f3fb0', '#4a8dff', '#cfe6ff'];
      const set = pick([[yellow, pink, teal, violet, orange], [orange, red, yellow, pink, violet], [teal, green, orange, yellow, blue],
        [pink, violet, blue, teal, green]]);
      // where a ring begins, how long its petals are, how many, their shape
      const rings = [[0.35, 0.22, 12, 0], [0.4, 0.34, 12, 1], [0.58, 0.33, 14, 2], [0.72, 0.34, 18, 3], [0.9, 0.24, 24, 4]]
        .map(([r, len, n, shape], i) => ({ r: r * s, len: len * s, n, i, im: lotus(shape, set[i], set[(i + 2) % 5]), way: i % 2 ? -1 : 1,
        on: i * 0.08, off: 1.02 + (4 - i) * 0.1, a: i % 2 ? Math.PI / n : 0 }));
      const dust = c.many(34, () => ({ a: rand(0, TAU), r: rand(0.4, 1.25), on: rand(1.7, 1.78), size: rand(1.2, 2.6), col: pick(K.colors) }));
      c.sound('tiles', 0.2); c.sound('sparkle', 1.7);
      return (g, t) => {
        K.glow(g, c.x, c.y, s * 1.7, '#ffd0ea', 0.55 * ease.out(span(t, 0, 0.3)) * (1 - span(t, 1.5, 1.8)));
        for (const q of rings.slice().reverse()) {             // the outer rings lie at the bottom
          const out = ease.in(span(t, q.off, q.off + 0.3)); if (out === 1) continue;
          const turn = q.a + q.way * (1.1 * ease.out(span(t, q.on, 2.1)) + 0.25 * t + 1.4 * out);
          for (let i = 0; i < q.n; i++) {
            const k = span(t, q.on + i / q.n * 0.1, q.on + 0.38 + i / q.n * 0.1); if (!k) continue;
            const a = turn + i / q.n * TAU, r = lerp(0.1 * s, q.r, ease.back(k)) * (1 - 0.75 * out) * (1 + 0.02 * Math.sin(t * 9 - q.i));
            put(g, q.im, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, q.len * ease.back(k) * (1 - out),
              { ax: 0.04, rot: a, sy: 0.25 + 0.75 * ease.back(span(k, 0.3, 1)) });
          }
        }
        put(g, rosette(), c.x, c.y, 0.86 * s * ease.back(span(t, 0, 0.22)) * (1 - ease.in(span(t, 1.52, 1.8))),
          { rot: 0.9 * ease.out(span(t, 0, 1.9)) });
        hero(g, c, t, 1.9, jelly(t) + 0.14 * Math.sin(Math.PI * span(t, 1.68, 1.9)));
        for (const q of dust) {
          const k = (t - q.on) / 0.38; if (k < 0 || k > 1) continue;
          const r = s * q.r * ease.out(k); g.fillStyle = q.col;
          K.star(g, c.x + Math.cos(q.a) * r, c.y + Math.sin(q.a) * r, q.size * c.u * (1 - k * k), 4, 0.4, k * 3); g.fill();
        }
      };
    },
  });

  // Five bees fly loops, and their dotted trails draw a big flower around the letter; then the dots turn into honey-gold stars.
  FX.add({
    name: 'bee-trail', sfx: 'twirl', time: 2.6,
    make(c) {
      const s = c.s, N = 5, way = pick([-1, 1]), mx = c.x, my = c.y + 0.02 * s, start = rand(-0.2, 0.2) - Math.PI / 2;
      const loop = (i, u) => {
        const a = start + (i / N) * TAU + way * (u - 0.5) * 1.12, r = 1.12 * s * Math.sin(Math.PI * u) ** 0.72;
        return [mx + Math.cos(a) * r, my + Math.sin(a) * r * 0.94];
      };
      const bees = Array.from({ length: N }, (_, i) => {
        const on = i * 0.06, end = on + 1.25, h = start + (i / N) * TAU + way * 0.56 + Math.PI,
          out = [mx + Math.cos(h) * 0.9 * s, my + Math.sin(h) * 0.6 * s],
          goal = [c.x + Math.cos(h) * (0.6 * c.W), -0.25 * c.H + rand(-0.1, 0.1) * c.H];
        const P = (t) => {
          const u = (t - on) / 1.25; if (u <= 1) return loop(i, Math.max(0, ease.sine(clamp(u)) * 0.5 + clamp(u) * 0.5));
          const k = Math.min(1.2, (t - end) / 1.0), e = 1 - k;
          return [2 * e * k * out[0] + e * e * mx + k * k * goal[0],
            2 * e * k * out[1] + e * e * my + k * k * goal[1] + Math.sin(k * 14) * 0.05 * s * k];
        };
        return { P, on, end };
      });
      const dots = [];                                        // evenly spread along every loop, each knows when its bee comes by
      bees.forEach((b, i) => {
        let [px, py] = b.P(b.on), left = 0; const gap = 3.1 * c.u;
        for (let t = b.on; t < b.end; t += 0.004) {
          const [x, y] = b.P(t); left += Math.hypot(x - px, y - py); px = x; py = y;
          if (left > gap) {
            left = 0;
            dots.push({ x, y, on: t, off: 1.42 + Math.hypot(x - mx, y - my) / s * 0.28 + rand(0, 0.08), vx: rand(-6, 6), vy: rand(-14, -2),
              spin: rand(-5, 5), gold: pick(['#ffd23f', '#ffb01f', '#fff0a0']), shine: rand(0, 1) < 0.3, i });
          }
        }
      });
      c.sound('twirl', 0.7); c.sound('sparkle', 1.45);
      return (g, t) => {
        K.glow(g, mx, my, s * (0.55 + t * 0.5), '#ffc72e', 0.8 * (1 - span(t, 0, 0.5)));
        g.fillStyle = 'rgba(120,60,0,.45)'; g.beginPath();
        for (const d of dots) if (t > d.on + 0.05 && t < d.off) {
          const r = 0.95 * c.u * ease.back(span(t, d.on + 0.05, d.on + 0.2)); g.moveTo(d.x + r, d.y + 0.35 * c.u);
          g.arc(d.x, d.y + 0.35 * c.u, r, 0, TAU);
        }
        g.fill();
        g.fillStyle = '#fff3b8'; g.beginPath();
        for (const d of dots) if (t > d.on + 0.05 && t < d.off) {
          const r = 0.95 * c.u * ease.back(span(t, d.on + 0.05, d.on + 0.2)); g.moveTo(d.x + r, d.y); g.arc(d.x, d.y, r, 0, TAU);
        }
        g.fill();
        for (const d of dots) {
          const k = (t - d.off) / 0.7; if (k < 0 || k > 1) continue;
          const x = d.x + d.vx * k * c.u, y = d.y + (d.vy * k + 24 * k * k) * c.u,
            r = (k < 0.25 ? ease.back(k * 4) : 1 - ease.in((k - 0.25) / 0.75)) * 2.1 * c.u;
          if (d.shine) K.glow(g, x, y, r * 3.4, '#ffc72e', 1 - k); g.fillStyle = d.gold; K.star(g, x, y, r, 5, 0.5, d.spin * k); g.fill();
        }
        for (const b of bees) {
          if (t < b.on) continue; const [x, y] = b.P(t), [x2, y2] = b.P(t + 0.02);
          bee(g, x, y + Math.sin(t * 16 + b.on * 40) * 0.5 * c.u, 0.46 * s * ease.back(span(t, b.on, b.on + 0.2)), Math.atan2(y2 - y, x2 - x),
            t + b.on);
        }
      };
    },
  });

  // A line of ladybugs in yellow boots marches along the floor and right over the letter, then they open their shells and fly off.
  FX.add({
    name: 'ladybug-march', sfx: 'march', time: 2.6,
    make(c) {
      const s = c.s;
      // how high the letter is at nine places from left to right, 9 = its full height
      const TOP = { A: '246898642', J: '233336999', L: '999422222', C: '688999998', G: '688999997', O: '688999886', Q: '689999873',
        S: '689999985' }[c.ch] || '999999999';
      const w = half(c.ch, s) + 0.01 * s, raw = [[-3.2 * s, 0], [-w - 0.24 * s, 0], [-w - 0.05 * s, -0.2 * s]];
      for (let i = 0; i < 9; i++) raw.push([lerp(-w, w, i / 8), -(0.02 + 0.71 * TOP[i] / 9) * s]);
      raw.push([w + 0.05 * s, -0.2 * s], [w + 0.24 * s, 0], [3.2 * s, 0]);
      const way = [], step = 0.02 * s; let left = 0;          // the same way in small equal steps, corners rounded off
      for (let i = 1; i < raw.length; i++) {
        const [ax, ay] = raw[i - 1], [bx, by] = raw[i], l = Math.hypot(bx - ax, by - ay);
        for (; left < l; left += step) way.push([ax + (bx - ax) * left / l, ay + (by - ay) * left / l]); left -= l;
      }
      const path = way.map((_, i) => {
        let x = 0, y = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(way.length - 1, i + 4); j++) { x += way[j][0]; y += way[j][1]; n++; }
        return [c.x + x / n, c.floor - 0.015 * s + y / n];
      });
      const at = (d) => {
        const i = clamp(d / step, 0, path.length - 1.01), k = Math.floor(i), [ax, ay] = path[k], [bx, by] = path[k + 1];
        return [lerp(ax, bx, i - k), lerp(ay, by, i - k)];
      };
      const middle = path.findIndex(([x]) => x >= c.x) * step;
      const bugs = Array.from({ length: 9 }, (_, i) =>
        ({ d: middle + (0.52 - i * 0.35) * s, size: (0.4 - i * 0.017) * s, on: i * 0.028, off: 1.3 + i * 0.05,
        side: [0.9, 0.3, -0.5, 1.2, -1.1, 0.6, -0.2, -0.8, -1.4][i], w: rand(0, 9), pace: 19 + i * 1.4 })),
        high = c.y + 0.6 * s;
      const specks = c.many(26, (i) => ({ b: bugs[i % 9], a: rand(0, TAU), r: rand(0.2, 0.5), size: rand(0.8, 1.7),
        col: pick(['#ffd23f', '#ff8fa3', '#ffffff']) }));
      c.sound('whooshes', 1.32);
      return (g, t) => {
        K.glow(g, c.x, c.y, s * (0.5 + t), '#ff9a8a', 0.7 * (1 - span(t, 0, 0.4)));
        const spot = (b, time) => {
          const d = b.d + Math.min(time, b.off) * 0.95 * s, [x, y] = at(d), [x1, y1] = at(d - b.size * 0.34), [x2, y2] = at(d + b.size * 0.34);
          return [(x + (x1 + x2) / 2) / 2, (y + (y1 + y2) / 2) / 2, Math.atan2(y2 - y1, x2 - x1)];
        };
        for (const b of bugs.slice().reverse()) {
          const k = span(t, b.on, b.on + 0.2); if (!k) continue;
          const f = Math.max(0, t - b.off), [x, y, a] = spot(b, t); if (f > 0.8) continue;
          const away = span(f, 0, 0.28), hop = ease.out(away) * 0.16 * s, up = (f / 0.75) ** 1.8, wobble = Math.sin(f * 11 + b.w) * 0.07 * s * away;
          if (!f && Math.abs(a) < 0.3) shadow(g, x, y + 0.01 * s, b.size * 0.42, 0.3);
          ladybug(g, x + Math.sin(a) * hop + b.side * up * 1.5 * s + wobble, y - Math.cos(a) * hop - high * up, b.size * ease.back(k) * (1 + 0.8 * f),
            lerp(a, -0.4 + 0.18 * Math.sin(f * 8 + b.w), ease.out(away)),
            t * b.pace * 0.9 + b.w, ease.back(span(t, b.off - 0.16, b.off + 0.06)), t,
            b.side < 0 ? Math.cos(Math.PI * ease.sine(span(f, 0.02, 0.2))) : 1);
        }
        for (const q of specks) {
          const k = (t - q.b.off) / 0.45; if (k < 0 || k > 1) continue; const [x, y] = spot(q.b, q.b.off), r = q.r * s * ease.out(k);
          g.fillStyle = q.col; K.star(g, x + Math.cos(q.a) * r, y - 0.1 * s + Math.sin(q.a) * r * 0.7, q.size * c.u * (1 - k * k), 4, 0.4, k * 3);
          g.fill();
        }
      };
    },
  });

  // A whole meadow of tulips: a wave runs from left to right and lifts them out of the floor, on its way back they open and slip away.
  FX.add({
    name: 'tulip-wave', sfx: 'tiles', time: 2.4,
    make(c) {
      const s = c.s, gap = 0.155 * s, there = (x) => 0.03 + 0.56 * x / c.W, back = (x) => 1.12 + 0.64 * (1 - x / c.W);
      const list = [];
      for (const [row, y, tall] of [[0, -0.02, 0.7], [1, 0.06, 0.6], [2, 0.135, 0.48]]) {
        for (let x = (row % 2) * gap * 0.5; x < c.W + gap; x += gap * 1.18) {
          const px = x + rand(-0.03, 0.03) * s, near = Math.abs(px - c.x) < 0.34 * s;
          list.push({ x: px, y: c.floor + y * s, tall: tall * s * rand(0.88, 1.14), size: rand(0.17, 0.205) * s,
            kind: clamp(Math.floor(px / c.W * 6 + rand(-0.5, 0.5)), 0, 5), on: near ? rand(0, 0.06) : there(px), off: back(px), row, near,
            w: rand(0, 9) });
        }
      }
      const gold = c.many(44, () => {
        const q = pick(list); return { q, vx: rand(-10, 10), up: rand(22, 46), size: rand(0.8, 1.7), late: rand(0, 0.1) };
      });
      c.sound('harp', 0.05); c.sound('tiles', 1.12);
      return (g, t) => {
        K.glow(g, c.x, c.floor, s * (0.6 + t), '#d8ff8a', 0.8 * (1 - span(t, 0, 0.4)));
        for (const row of [0, 1, 2]) {
          const now = list.filter((q) => q.row === row && t >= q.on).map((q) => {
            const k = t - q.on, wave = Math.exp(-(((t - there(q.x) - 0.13) / 0.11) ** 2)), wash = Math.exp(-(((t - q.off) / 0.13) ** 2)),
              gone = ease.in(span(t, q.off + 0.1, q.off + 0.36));
            const h = q.tall * (0.15 * spring(k, 14, 6) + 0.85 * wave + 0.92 * wash) * (1 - gone),
              lean = 0.32 * (Math.exp(-(((t - there(q.x) - 0.02) / 0.1) ** 2)) - Math.exp(-(((t - q.off + 0.1) / 0.12) ** 2)))
              + 0.07 * Math.sin(t * 4 + q.x / s * 2.2);
            return { q, h, lean, x: q.x + Math.sin(lean) * h, y: q.y - Math.cos(lean) * h, open: t > q.off - 0.03,
              grow: clamp(k * 9) * (1 - gone * gone) };
          });
          for (const [col, w, o] of [[GREEN[0], 0.032, 0], [GREEN[1], 0.02, 0.003]]) {
            g.strokeStyle = col; g.lineWidth = w * s; g.beginPath();
            for (const n of now) if (n.h > 0.02 * s) {
              g.moveTo(n.q.x + o * s, n.q.y); g.quadraticCurveTo(n.q.x + o * s, n.q.y - n.h * 0.6, n.x + o * s, n.y);
            }
            g.stroke();
          }
          for (const { q, h, lean } of now)
            if (h > 0.02 * s)
              put(g, blades(), q.x, q.y, 0.3 * s, { ay: 0.98, sy: clamp(0.25 + h / (0.6 * s), 0, 1.1) * clamp(h / (0.1 * s)), sx: 0.9,
                rot: lean * 0.4 });
          for (const { q, x, y, lean, open, grow, h } of now)
            if (h > 0.01 * s)
              put(g, tulip(q.kind, open), x, y, q.size * grow * (1 + 0.32 * ease.back(span(t, q.off - 0.03, q.off + 0.16))),
                { ay: 0.93, rot: lean * 1.3, sy: 1 + 0.2 * Math.exp(-6 * (t - q.on)) * Math.cos((t - q.on) * 16) });
        }
        for (const o of gold) {                               // golden pollen flies up when a flower opens
          const k = t - o.q.off - o.late; if (k < 0 || k > 0.48) continue;
          const e = k / 0.48, x = o.q.x + o.vx * k * c.u, y = o.q.y - o.q.tall * 1.05 - (o.up * k - 34 * k * k) * c.u;
          K.glow(g, x, y, o.size * 3.6 * c.u, '#ffd23f', 1 - e); g.fillStyle = '#fff3a8'; K.star(g, x, y, o.size * c.u * (1 - e * e), 4, 0.4, k * 6);
          g.fill();
        }
      };
    },
  });
})();

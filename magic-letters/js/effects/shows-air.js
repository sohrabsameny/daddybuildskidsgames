/*
 * Finale shows: in the air. Things that fall, float and burst, and the actors are always the pictures of the word.
 *
 * On top are the small helpers they share:
 *   art()        paints a picture once, afterwards it is as cheap as a sprite (inside it everything runs from -1 to 1)
 *   spring()     the wobble after a bump: use it for squash and stretch
 *   hops()       the height of a thing that bounces twice after landing
 *   confetti()   throws paper bits, stars and hearts, drawConfetti() lets them flutter down
 *   shadow(), puffs()   a soft shadow and little dust clouds on the floor
 *   upright()    is this an upright phone? Then there is no floor beside the podium, but much room above and below
 *
 * In all pictures of the game the feet are 0.44 of the picture size under its middle (FOOT).
 */
(function () {
  'use strict';

  const { TAU, clamp, rand, pick, span, lerp, ease, shade } = K;
  const TOY = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#4fcf5a', '#22b8e6', '#4a7dff', '#ff6fc0', '#9b63ff'];
  const FOOT = 0.44;

  /* --------------------------------------------------------------- helpers */

  const album = new Map();
  function art(name, paint, px = 256) {
    let im = album.get(name);
    if (!im) {
      im = document.createElement('canvas');
      im.width = im.height = im.naturalWidth = px; // K.pic() looks at naturalWidth
      const q = im.getContext('2d');
      q.translate(px / 2, px / 2);
      q.scale(px / 2, px / 2);
      q.lineCap = q.lineJoin = 'round';
      paint(q);
      album.set(name, im);
    }
    return im;
  }
  /** a colour gradient: 4 numbers = from point to point, 6 numbers = from circle to circle */
  function blend(q, at, colors) {
    const d = at.length === 4 ? q.createLinearGradient(...at) : q.createRadialGradient(...at);
    colors.forEach((col, i) => d.addColorStop(i / (colors.length - 1), col));
    return d;
  }
  /** fills (or draws with a line of width w) a shape written as an svg path */
  function paint(q, d, color, w) {
    const s = new Path2D(d);
    if (w) {
      q.strokeStyle = color;
      q.lineWidth = w;
      q.stroke(s);
    } else {
      q.fillStyle = color;
      q.fill(s);
    }
  }
  function oval(g, x, y, rx, ry, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
    g.fill();
  }

  const upright = (c) => c.W < c.s * 1.9;
  /** the wobble k seconds after a bump: 0, quickly up to about 0.6, then swinging out */
  const spring = (k) => (k <= 0 || k > 1.1 ? 0 : Math.sin(k * 20) * Math.exp(-6 * k));
  /** height above the ground k seconds after touching it: one bounce h high, then a small one */
  function hops(k, h, d = 0.34) {
    if (k <= 0) return 0;
    if (k < d) return 4 * h * (k / d) * (1 - k / d);
    k = (k - d) / (d * 0.6);
    return k < 1 ? 1.2 * h * k * (1 - k) : 0;
  }
  function shadow(g, x, y, r, alpha) {
    if (r > 0 && alpha > 0) oval(g, x, y, r, r * 0.22, `rgba(60,20,30,${alpha.toFixed(3)})`);
  }

  /* paper bits: kind 0 and 1 = flat paper that turns in the air, 2 = star, 3 = heart */
  const bit = (kind, color) =>
    art(
      'bit' + kind + color,
      (q) => {
        const form = (k) => (kind === 2 ? K.star(q, 0, 0.06, k, 5, 0.52) : K.heart(q, 0, 0, k * 0.86));
        q.fillStyle = shade(color, -0.3);
        form(0.94);
        q.fill();
        q.translate(0.03, -0.05);
        q.fillStyle = color;
        form(0.84);
        q.fill();
        q.save();
        q.clip();
        q.fillStyle = blend(q, [0.5, -0.8, -0.4, 0.8], ['rgba(255,255,255,.6)', 'rgba(255,255,255,0)', 'rgba(90,0,90,.2)']);
        q.fillRect(-1, -1, 2, 2);
        q.restore();
      },
      96
    );
  /** n bits from (x, y) at the second `wait`; go() says how far one of them flies in the first moment: [dx, dy] */
  function confetti(c, n, x, y, go, wait, { size = 3.2, colors = TOY, fancy = 0.35 } = {}) {
    return c.many(n, () => {
      const [dx, dy] = go(),
        air = rand(2.4, 3.8),
        near = rand(0.7, 1.4),
        kind = K.chance(fancy) ? pick([2, 2, 3]) : pick([0, 0, 1]);
      return {
        x,
        y,
        wait,
        dx,
        dy,
        air,
        fall: rand(26, 46) * near * c.u,
        w: size * near * c.u * (kind > 1 ? 1.35 : 1),
        kind,
        color: pick(colors),
        r: rand(0, TAU),
        v: rand(5, 12) * pick([-1, 1]),
        sway: rand(3, 6),
        last: rand(0.9, 1.5),
      };
    });
  }
  /** for confetti(): in the direction `a` (-90 degrees is up) plus or minus `wide`, at most r far */
  const spray = (a, wide, r) => () => {
    const b = a + rand(-wide, wide),
      q = r * rand(0.3, 1);
    return [Math.cos(b) * q, Math.sin(b) * q];
  };
  const UP = -Math.PI / 2;
  function drawConfetti(g, list, t) {
    for (const o of list) {
      const s = t - o.wait,
        big = Math.min(1, s * 14, (o.last - s) * 4);
      if (s <= 0 || big <= 0) continue;
      const k = 1 - Math.exp(-o.air * s),
        x = o.x + o.dx * k + Math.sin(s * o.sway + o.r) * o.w * Math.min(1, s),
        y = o.y + o.dy * k + o.fall * (s - k / o.air);
      if (o.kind > 1) K.pic(g, bit(o.kind, o.color), x, y, o.w * big, { rot: o.r + o.v * 0.3 * s });
      else {
        const turn = Math.cos(o.r + o.v * s),
          a = o.r + s * 2,
          w = o.w * big,
          h = w * 0.6 * turn,
          X = Math.cos(a),
          Y = Math.sin(a);
        g.fillStyle = turn < 0 ? shade(o.color, -0.22) : o.color;
        g.beginPath();
        if (o.kind) g.ellipse(x, y, w / 2, (Math.abs(turn) * w) / 2, a, 0, TAU);
        else {
          g.moveTo(x - (X * w) / 2 + (Y * h) / 2, y - (Y * w) / 2 - (X * h) / 2);
          g.lineTo(x + (X * w) / 2 + (Y * h) / 2, y + (Y * w) / 2 - (X * h) / 2);
          g.lineTo(x + (X * w) / 2 - (Y * h) / 2, y + (Y * w) / 2 + (X * h) / 2);
          g.lineTo(x - (X * w) / 2 - (Y * h) / 2, y - (Y * w) / 2 + (X * h) / 2);
          g.closePath();
        }
        g.fill();
      }
    }
  }

  const cloud = () =>
    art(
      'cloud',
      (q) => {
        const lobes = [
          [-0.46, 0.2, 0.46],
          [0.48, 0.22, 0.44],
          [-0.2, -0.34, 0.5],
          [0.32, -0.28, 0.48],
          [0, 0.34, 0.52],
        ];
        const bumps = (k, dx, dy) => {
          q.beginPath();
          for (const [x, y, r] of lobes) {
            q.moveTo(x + dx + r * k, y + dy);
            q.arc(x + dx, y + dy, r * k, 0, TAU);
          }
          q.fill();
        };
        q.fillStyle = '#dccbf2';
        bumps(1, 0, 0);
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = '#fffaf4';
        bumps(0.9, 0.09, -0.12);
      },
      128
    );
  /** little clouds that puff out to both sides when something lands, k seconds ago */
  function puffs(g, x, y, r, k) {
    if (k <= 0 || k >= 0.45) return;
    k /= 0.45;
    const far = ease.out(k),
      size = r * Math.sin(Math.PI * Math.sqrt(k));
    for (const [d, up, q] of [
      [-1, 0.05, 0.55],
      [1, 0.05, 0.5],
      [-0.62, 0.3, 0.38],
      [0.66, 0.28, 0.42],
    ])
      K.pic(g, cloud(), x + d * r * (0.5 + far * 0.7), y - up * r * far, size * q);
  }

  /* ----------------------------------------------------------- picture-rain */

  /** a striped parachute: the canopy on top, two bunches of strings run down to the shoulders of the jumper (0, 0.95) */
  const chute = (a, b) =>
    art(
      'chute' + a + b,
      (q) => {
        const X = [-0.95, -0.6, -0.2, 0.2, 0.6, 0.95],
          low = -0.2;
        q.strokeStyle = '#fff6e2';
        q.lineWidth = 0.026;
        X.forEach((x) => {
          q.beginPath();
          q.moveTo(x, low);
          q.lineTo(x < 0 ? -0.16 : 0.16, 0.95);
          q.stroke();
        });
        oval(q, 0, low - 0.01, 0.93, 0.12, shade(a, -0.55));
        for (let i = 0; i < 5; i++) {
          const l = X[i],
            r = X[i + 1];
          q.beginPath();
          q.moveTo(0, -0.97);
          q.bezierCurveTo(l * 0.75, -0.97, l * 1.04, -0.6, l, low);
          q.quadraticCurveTo((l + r) / 2, low - 0.16, r, low);
          q.bezierCurveTo(r * 1.04, -0.6, r * 0.75, -0.97, 0, -0.97);
          q.fillStyle = i % 2 ? b : a;
          q.fill();
        }
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = blend(q, [0.7, -0.95, -0.8, -0.15], ['rgba(255,255,255,.5)', 'rgba(255,255,255,0)', 'rgba(60,0,80,.06)', 'rgba(60,0,80,.42)']);
        q.fillRect(-1, -1, 2, 0.88);
        q.globalCompositeOperation = 'source-over';
        paint(q, 'M.36-.86C.58-.79.74-.63.79-.44C.66-.58.5-.7.3-.77Z', 'rgba(255,255,255,.8)');
        K.circle(q, 0, -0.95, 0.045);
        q.fillStyle = '#ffd23f';
        q.fill();
      },
      384
    );
  /** a toy umbrella of the same size */
  const brolly = (a, b) =>
    art(
      'brolly' + a + b,
      (q) => {
        const X = [-0.95, -0.66, -0.24, 0.24, 0.66, 0.95],
          low = -0.24;
        paint(q, 'M0-.5V.9', '#7a4a22', 0.085);
        paint(q, 'M.012-.5V.9', '#e8a752', 0.04);
        oval(q, 0, low - 0.03, 0.9, 0.1, shade(a, -0.5));
        for (let i = 0; i < 5; i++) {
          const l = X[i],
            r = X[i + 1];
          q.beginPath();
          q.moveTo(0, -0.88);
          q.bezierCurveTo(l * 0.6, -0.88, l, -0.62, l, low);
          q.quadraticCurveTo((l + r) / 2, low - 0.2, r, low);
          q.bezierCurveTo(r, -0.62, r * 0.6, -0.88, 0, -0.88);
          q.fillStyle = i % 2 ? b : a;
          q.fill();
        }
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = blend(q, [0.7, -0.9, -0.8, -0.15], ['rgba(255,255,255,.5)', 'rgba(255,255,255,0)', 'rgba(60,0,80,.06)', 'rgba(60,0,80,.42)']);
        q.fillRect(-1, -1, 2, 0.8);
        q.globalCompositeOperation = 'source-over';
        paint(q, 'M.36-.78C.58-.71.74-.58.8-.42C.66-.54.5-.62.3-.69Z', 'rgba(255,255,255,.8)');
        paint(q, 'M0-.88V-.97', '#ffd23f', 0.06);
      },
      384
    );

  // the pictures sail down under striped parachutes and umbrellas, land with a bounce, build two towers and hop away
  FX.addShow({
    name: 'picture-rain',
    sfx: 'slidedown',
    time: 5,
    make(c) {
      const { s, u } = c,
        tall = upright(c),
        size = (tall ? 0.25 : 0.27) * s,
        r = 0.25 * s,
        step = 0.74 * size,
        storey = 0.68 * size;
      const ground = tall ? c.H - 4 * u : Math.min(c.H - 5 * u, c.floor + 0.2 * s),
        PARTY = 3.15,
        GO = 4.05;
      const rows = tall ? [2.6, 2] : [3, 2, 1],
        jumpers = [];
      // who lands where: [storey, place in it], first the lowest storey; left and right take turns
      for (let row = 0; row < rows.length; row++)
        for (let k = 0; k < Math.round(rows[row]); k++)
          for (const side of [-1, 1]) {
            const i = jumpers.length,
              n = Math.round(rows[row]),
              last = row === rows.length - 1;
            const mid = tall ? c.x + side * (c.W / 2 - 1.36 * step) : c.x + side * Math.min(1.0 * s, c.W / 2 - 1.9 * step);
            const x = mid + (k - (n - 1) / 2) * step * side,
              land = (tall ? [0.98, 1.62] : [1.15, 2.05, 2.85])[row] + (k + (side > 0 ? 0.5 : 0)) * (tall ? 0.17 : 0.26);
            jumpers.push({
              side,
              row,
              x,
              land: last && !tall ? 2.85 + (side > 0 ? 0.14 : 0) : land,
              start: land - rand(1.5, 1.75),
              im: c.pics[i % c.pics.length],
              hits: [],
              x0: tall ? c.x + side * rand(0.36, 0.5) * c.W : x + rand(-0.35, 0.35) * s,
              skin: (i % 3 === 2 ? brolly : chute)(TOY[(i * 3) % 8], i % 2 ? '#fff6e0' : '#ffe07a'),
              up: i % 3 === 2,
              q: rand(0, TAU),
              w: rand(3.6, 4.4),
              lean: rand(-0.07, 0.07),
              go: GO + (rows.length - 1 - row) * 0.09 + rand(0, 0.12),
              out: rand(0.1, 0.5) * s * side,
            });
          }
      // everyone feels it when somebody lands on top
      for (const a of jumpers)
        for (const b of jumpers)
          if (b.side === a.side && (b === a || b.row > a.row)) a.hits.push([b.land, b === a ? 1 : 0.5], [b.land + 0.3, b === a ? 0.5 : 0.25]);
      const bits = [-1, 1].flatMap((side) => {
        const top = jumpers.filter((j) => j.side === side).pop();
        return confetti(c, 40, top.x, ground - rows.length * storey, spray(UP - side * 0.25, 0.9, (tall ? 0.8 : 0.95) * s), PARTY, { size: 4.4 });
      });
      // small ones far away: they come later, hover in the free room and are blown up again by the wind
      const far = c.many(tall ? 7 : 8, (i) => {
        const side = i % 2 ? 1 : -1,
          n = Math.floor(i / 2);
        return {
          side,
          x: tall ? c.W * (0.12 + (0.76 * ((i * 3) % 7)) / 6) : c.x + side * (0.56 + 0.2 * ((n * 2) % 4) + rand(-0.03, 0.03)) * s,
          y: tall ? c.H * (0.1 + 0.11 * (((i * 3) % 7) % 2)) : c.H * (0.13 + 0.1 * (n % 3)),
          size: rand(0.15, 0.18) * s,
          start: 1.5 + i * 0.17,
          im: c.pics[(i + 1) % c.pics.length],
          skin: (i % 3 ? chute : brolly)(TOY[(i * 3 + 1) % 8], i % 2 ? '#fff6e0' : '#ffe07a'),
          q: rand(0, TAU),
          w: rand(3, 4),
          go: GO + i * 0.03,
        };
      });
      for (const side of [-1, 1])
        bits.push(
          ...confetti(c, 16, tall ? c.x + side * 0.3 * c.W : c.x + side * 0.9 * s, tall ? c.H * 0.1 : 0, spray(-UP, 1.4, 0.5 * s), PARTY + 0.1, {
            size: 4.2,
          })
        );
      c.sound('boings', 1.15);
      c.sound('pops', PARTY);
      c.sound('whoosh', GO);

      return (g, t) => {
        for (const j of jumpers) {
          // shadows first, then the towers from the bottom to the top
          const near = span(t, j.start, j.land);
          if (j.row === 0 && t < j.go + 0.1) shadow(g, j.x, ground, size * 0.5 * (0.4 + 0.6 * near), 0.34 * near);
        }
        for (const o of far) {
          const k = t - o.start,
            up = t - o.go;
          if (k < 0 || up > 0.7) continue;
          const gust = up > 0 ? up * up * 3.2 * c.H : 0,
            swing = Math.sin(t * o.w + o.q) * 0.25 - (up > 0 ? o.side * up * 0.8 : 0),
            hang = o.size * 0.9;
          const x = o.x + (up > 0 ? o.side * up * up * 0.8 * s : 0),
            y = lerp(-1.4 * o.size, o.y, ease.out(span(k, 0, 1.3))) + k * 0.02 * c.H - gust,
            sway = up > 0 ? 1 - Math.min(0.2, up) : 1;
          K.pic(g, o.skin, x + Math.sin(swing) * hang * 0.5, y - Math.cos(swing) * hang * sway, hang * 2.1, { rot: swing, sx: sway });
          K.pic(g, o.im, x - Math.sin(swing) * hang * 0.5, y, o.size, { rot: swing * 0.8 });
        }
        for (const j of jumpers) {
          const k = span(t, j.start, j.land),
            since = t - j.land;
          if (t < j.start) continue;
          let squash = 0;
          for (const [at, force] of j.hits) squash += spring(t - at) * force * 0.38;
          // the storeys below give way a little
          let feet = ground;
          for (let i = 0; i < j.row; i++) {
            let low = 0;
            for (const o of jumpers) if (o.side === j.side && o.row === i) low += o.now || 0;
            feet -= storey * (1 - low / Math.round(rows[i]));
          }
          j.now = squash;
          const dance = since > 0.6 ? Math.sin((t - j.row * 0.08) * 11) * 0.045 * span(since, 0.6, 0.9) : 0;
          if (since < 0) {
            // under the parachute: the whole thing swings around the canopy
            const calm = 1 - span(t, j.land - 0.35, j.land),
              swing = Math.sin(t * j.w + j.q) * 0.3 * (0.25 + 0.75 * calm),
              hang = r * 0.95;
            const x = lerp(j.x0, j.x, tall ? k ** 5 : ease.sine(k)),
              y = lerp(-0.55 * size, feet - size * FOOT, k * 0.9 + 0.1 * k * k),
              cx = x + Math.sin(swing) * hang * 0.55,
              cy = y - Math.cos(swing) * hang;
            K.pic(g, j.skin, cx, cy, r * 2, { rot: swing, sx: 1 + 0.04 * Math.sin(t * 12 + j.q), sy: 1 - 0.03 * Math.sin(t * 12 + j.q) });
            K.pic(g, j.im, cx - Math.sin(swing) * hang, y, size, { rot: swing * 0.8, sx: 0.97, sy: 1.03 });
            continue;
          }
          const away = t - j.go;
          if (since < 0.6) {
            // the wind takes the umbrella, the parachute folds up
            const f = since / 0.6,
              e = ease.out(f),
              hy = feet - size * FOOT - r * 0.95;
            if (j.up)
              K.pic(g, j.skin, j.x + j.side * e * 0.3 * s, hy - ease.in(f) * 0.9 * s - e * 0.1 * s, r * 2 * (1 - 0.4 * f), {
                rot: j.side * e * 1.3,
                alpha: (1 - f) * 3,
              });
            else
              K.pic(g, j.skin, j.x + j.side * e * 0.22 * s, hy + e * 0.24 * s, r * 2, {
                rot: j.side * e * 0.9,
                sx: 1 - 0.25 * f,
                sy: 1 - 0.7 * e,
                alpha: (1 - f) * 2.2,
              });
          }
          if (away < 0) {
            const crouch = 0.2 * ease.sine(span(away, -0.16, 0)),
              y = feet - hops(since, 0.12 * s) - size * FOOT,
              sq = squash + dance + crouch;
            if (!j.row) puffs(g, j.x, ground, size * 0.8, since);
            K.pic(g, j.im, j.x, y + sq * size * FOOT, size, {
              rot: j.lean * span(since, 0, 0.3) + Math.sin(t * 5.5 + j.row) * 0.05 * span(since, 0.5, 0.8),
              sx: 1 + sq * 0.8,
              sy: 1 - sq,
            });
          } else {
            // up and away over the edge of the stage
            const v = 3.2 * s,
              y = feet - size * FOOT - v * away + 6.6 * s * away * away,
              st = clamp(Math.abs(v - 13.2 * s * away) / (9 * s)) * 0.6;
            if (y < c.H + size)
              K.pic(g, j.im, j.x + j.out * away * 2, y, size * (1 + away * 0.35), { rot: j.side * away * 1.6, sx: 1 - st * 0.35, sy: 1 + st * 0.5 });
            if (!j.row) puffs(g, j.x, ground, size * 0.9, away);
          }
        }
        drawConfetti(g, bits, t);
      };
    },
  });

  /* ---------------------------------------------------------- balloon-lift */

  /** a glossy balloon; print: 0 plain, 1 dots, 2 stripes. Its knot is at (0, 0.76) */
  const balloon = (color, print) =>
    art('balloon' + color + print, (q) => {
      paint(q, 'M0 .6L-.11 .8Q0 .74 .11 .8Z', shade(color, -0.3));
      q.save();
      q.beginPath();
      q.moveTo(0, 0.68);
      q.bezierCurveTo(-0.42, 0.5, -0.76, 0.12, -0.76, -0.24);
      q.bezierCurveTo(-0.76, -0.68, -0.4, -0.96, 0, -0.96);
      q.bezierCurveTo(0.4, -0.96, 0.76, -0.68, 0.76, -0.24);
      q.bezierCurveTo(0.76, 0.12, 0.42, 0.5, 0, 0.68);
      q.fillStyle = color;
      q.fill();
      q.clip();
      q.fillStyle = q.strokeStyle = 'rgba(255,255,255,.78)';
      q.lineWidth = 0.14;
      if (print === 1)
        for (const [x, y, r] of [
          [-0.42, -0.5, 0.13],
          [0.02, -0.72, 0.11],
          [0.05, -0.2, 0.15],
          [-0.5, 0.02, 0.12],
          [0.5, -0.02, 0.12],
          [-0.12, 0.3, 0.11],
          [0.5, -0.55, 0.1],
        ]) {
          K.circle(q, x, y, r);
          q.fill();
        }
      if (print === 2)
        for (const y of [-0.62, -0.22, 0.18]) {
          q.beginPath();
          q.moveTo(-0.9, y);
          q.quadraticCurveTo(0, y + 0.26, 0.9, y);
          q.stroke();
        }
      q.fillStyle = blend(
        q,
        [0.24, -0.42, 0.1, 0, -0.15, 0.95],
        ['rgba(255,255,255,.5)', 'rgba(255,255,255,.06)', 'rgba(60,0,90,.04)', 'rgba(60,0,90,.5)']
      );
      q.fillRect(-1, -1, 2, 2);
      q.fillStyle = blend(q, [-0.34, 0.24, 0.02, -0.34, 0.24, 0.5], ['rgba(255,215,235,.5)', 'rgba(255,215,235,0)']);
      q.fillRect(-1, -1, 2, 2);
      q.restore();
      q.fillStyle = 'rgba(255,255,255,.95)';
      q.beginPath();
      q.ellipse(0.36, -0.55, 0.1, 0.19, -0.62, 0, TAU);
      q.fill();
      K.circle(q, 0.52, -0.26, 0.045);
      q.fill();
    });
  /** a cartoon "pop!": a star with many points that is there for a moment, k = 0..1 */
  function pow(g, x, y, r, k, color) {
    if (k <= 0 || k >= 1) return;
    const q = r * (0.5 + 0.6 * ease.out(k)) * (k > 0.6 ? (1 - k) / 0.4 : 1);
    g.fillStyle = color;
    K.star(g, x, y, q, 9, 0.58, k);
    g.fill();
    g.fillStyle = '#fffbe8';
    K.star(g, x, y, q * 0.66, 9, 0.55, k);
    g.fill();
  }

  // pictures rise under bunches of glossy balloons until all of them hang around the star; then pop, pop, pop: small pictures and
  // confetti fly out of the balloons, and everybody tumbles down, bounces and leaves
  FX.addShow({
    name: 'balloon-lift',
    sfx: 'slideup',
    time: 5,
    make(c) {
      const { s, u } = c,
        tall = upright(c),
        size = (tall ? 0.26 : 0.32) * s,
        B = (tall ? 0.19 : 0.24) * s,
        PARTY = 3.05,
        pull = (tall ? 9 : 6.5) * s;
      const ground = tall ? c.H - 4 * u : Math.min(c.H - 5 * u, c.floor + 0.18 * s),
        stand = ground - size * FOOT,
        rope = B * 1.5;
      // three balloons for everybody, measured from the picture; the one further back comes first
      const spots = [
        [0, -1.92],
        [-0.54, -1.36],
        [0.54, -1.34],
      ];
      // who hangs where in the end: [x, y, starting second, second of the pop, stands on the floor at first]
      const places = [];
      if (tall) {
        // upright phones: three above the star, the others beside and below it
        const X = (k) => c.x + k * c.W,
          top = c.y - 0.58 * s;
        places.push(
          [X(-0.33), top - 0.02 * s, 0.3, 0.36, true],
          [X(0.33), top + 0.05 * s, 0.4, 0.45, true],
          [X(0), top - 0.1 * s, 0.75, 0.54],
          [X(-0.4), c.y + 0.22 * s, 1.15, 0.18],
          [X(0.4), c.y + 0.3 * s, 1.35, 0.27],
          [X(-0.37), stand - 0.1 * s, 1.7, 0],
          [X(0.37), stand - 0.14 * s, 1.9, 0.09]
        );
      } else {
        const lanes = Math.max(1, Math.floor((c.W / 2 / s - 0.46) / 0.42)),
          gap = (c.W / 2 / s - 0.46) / lanes,
          high = Math.max(B * 2.55, 0.3 * c.H);
        for (let lane = 0; lane < lanes; lane++)
          for (const side of [-1, 1])
            for (const row of [0, 1]) {
              const n = lane * 2 + (side + 1) / 2;
              places.push([
                c.x + side * (0.48 + gap * (lane + 0.45)) * s,
                lerp(high, stand - 0.04 * s, row) + (lane % 2 ? 0.08 : 0) * s * (row ? -1 : 1) + side * 0.03 * s,
                row ? 1.1 + n * 0.16 : 0.3 + n * 0.09,
                (1 - row) * lanes * 0.13 + n * 0.07,
                !row,
              ]);
            }
      }
      const riders = places.map(([x, y, go, pop, first], i) => {
        const side = x < c.x || (x === c.x && K.chance(0.5)) ? -1 : 1,
          x0 = tall ? c.x + side * 0.4 * c.W : x;
        return {
          side,
          x,
          y,
          x0,
          y0: first ? stand : c.H + 0.7 * size,
          go,
          first,
          im: c.pics[(tall ? i : (i >> 1) + (i % 2)) % c.pics.length],
          q: rand(0, TAU),
          w: rand(2.7, 3.3),
          turn: pick([-1, 1]),
          free: PARTY + pop + 0.24,
          balls: spots.map(([a, b], j) => ({
            a,
            b,
            q: rand(0, TAU),
            skin: balloon(TOY[(i * 3 + j * 2) % 8], (i + j) % 3),
            pop: PARTY + pop + [0.18, 0, 0.09][j],
          })),
        };
      });
      // a little fright on the way: one balloon goes pop too early
      riders[0].balls[1].pop = 2.05;
      if (riders[3]) riders[3].balls[2].pop = 2.5;

      /** the picture on its way: [x, y, how it swings]; it hangs under the balloons like a pendulum */
      function at(o, t) {
        const k = Math.max(0, t - o.go),
          up = 1 - Math.exp(-2.7 * k) * (Math.cos(2.2 * k) + 1.23 * Math.sin(2.2 * k)),
          air = Math.min(1, k * 1.6);
        const y = lerp(o.y0, o.y, up),
          swing = Math.sin(t * o.w + o.q) * 0.2 * air,
          sink = o.balls.reduce((sum, b) => sum + (t > b.pop ? 0.035 + 0.12 * spring((t - b.pop) * 0.6) : 0), 0) * s;
        const x = tall ? lerp(o.x0, o.x, ease.sine(o.y < c.y - 0.4 * s ? span(y, c.y - 0.42 * s, o.y + 0.02 * s) : up)) : o.x;
        return [x + Math.sin(swing) * rope, y + Math.sin(t * 2.3 + o.q) * 0.035 * s * air + sink - (1 - Math.cos(swing)) * rope, swing];
      }
      /** where a balloon of this picture is, and how it leans */
      function spot(o, b, t, [x, y, swing]) {
        const born = o.first ? ease.back(span(t, o.go - 0.42, o.go - 0.06)) : 1,
          r = b.a * 0.4 + swing * 0.5 + Math.sin(t * 3 + b.q) * 0.05,
          wide = b.a * B * born,
          lift = b.b * B * (0.6 + 0.4 * born);
        return [x + wide - Math.sin(swing) * rope * 0.9 + Math.sin(t * 3.1 + b.q) * 0.04 * B, y + lift + Math.cos(t * 3.7 + b.q) * 0.03 * B, r, born];
      }
      const bits = [],
        small = [];
      riders.forEach((o, i) =>
        o.balls.forEach((b, j) => {
          [b.x, b.y] = spot(o, b, b.pop, at(o, b.pop));
          bits.push(...confetti(c, 7, b.x, b.y, spray(0, Math.PI, 0.34 * s), b.pop, { size: 3.8 }));
          small.push({
            im: c.pics[(i + j + 1) % c.pics.length],
            x: b.x,
            y: b.y,
            wait: b.pop,
            dx: (tall ? o.side * rand(0.05, 0.35) : b.a * 0.45 + rand(-0.12, 0.12)) * s,
            v: rand(0.7, 1.1) * s,
            size: rand(0.12, 0.15) * s,
            r: rand(-0.4, 0.4),
            spin: rand(4, 7) * pick([-1, 1]),
          });
        })
      );
      c.sound('pop', 2.05);
      c.sound('pops', PARTY);
      c.sound('boings', PARTY + 0.6);

      return (g, t) => {
        const front = []; // the pictures are drawn last, so that no balloon hides them
        for (const o of riders) {
          if (o.first) shadow(g, o.x0, ground, size * 0.5, 0.34 * (1 - span(t, o.go, o.go + 0.5)) * span(t, 0, 0.1));
          if (!o.first && t < o.go) continue;
          if (t < o.free) {
            const now = at(o, t),
              [x, y, swing] = now,
              alive = o.balls.filter((b) => t < b.pop).map((b) => [b, ...spot(o, b, t, now)]);
            g.strokeStyle = '#fff8e6';
            g.lineWidth = Math.max(1.2, 0.4 * u);
            g.beginPath();
            for (const [, bx, by, r, born] of alive) {
              if (born < 0.05) continue;
              g.moveTo(bx - Math.sin(r) * B * 0.38 * born, by + Math.cos(r) * B * 0.38 * born);
              g.quadraticCurveTo(lerp(bx, x, 0.6), lerp(by, y, 0.6), x, y - size * 0.1);
            }
            g.stroke();
            for (const [b, bx, by, r, born] of alive) K.pic(g, b.skin, bx, by, B * born, { rot: r });
            // it crouches, is pulled long when the balloons lift it, and jerks when one of them pops
            const k = t - o.go,
              long = o.first ? 0.2 * Math.sin(Math.PI * span(k, -0.05, 0.4)) - 0.16 * Math.sin(Math.PI * span(k, -0.3, -0.02)) : 0,
              jerk = o.balls.reduce((sum, b) => sum + spring(t - b.pop), 0) * 0.14;
            front.push([o.im, x, y - long * size * FOOT * (k < 0 ? 1 : 0), size, { rot: -swing, sx: 1 - (long + jerk) * 0.7, sy: 1 + long + jerk }]);
          } else {
            // no balloon left: a little hop in the air, down with a somersault, one bounce, and off the stage
            const k = t - o.free,
              [x0, y0, swing] = at(o, o.free),
              v = 0.65 * s,
              fall = (v + Math.sqrt(v * v + 2 * pull * Math.max(0, stand - y0))) / pull;
            const x = tall ? lerp(x0, c.x + o.side * 0.4 * c.W, ease.out(span(k, 0, fall * 0.6))) : x0,
              low = Math.max(stand, y0);
            if (k < fall) {
              const y = Math.min(low, y0 - v * k + (pull * k * k) / 2),
                st = clamp((k - 0.15) * 0.4, 0, 0.16),
                turns = low - y0 > 0.5 * s ? 1 : 0;
              shadow(g, x, ground, (size * 0.45 * k) / fall, (0.3 * k) / fall);
              front.push([
                o.im,
                x,
                y,
                size,
                { rot: -swing * (1 - k / fall) + o.turn * TAU * turns * ease.sine(k / fall), sx: 1 - st * 0.6, sy: 1 + st },
              ]);
            } else {
              const j = Math.max(0, k - fall - 0.1),
                press = 0.34 * Math.sin(Math.PI * span(k - fall, 0, 0.14)),
                w = 1.9 * s,
                y = low - w * j + 7 * s * j * j,
                st = Math.min(1, j * 8) * clamp(Math.abs(w - 14 * s * j) / (14 * s));
              puffs(g, x, ground, size * 0.8, k - fall);
              if (y < c.H + size)
                front.push([
                  o.im,
                  x + o.side * j * 0.3 * s,
                  y + press * size * FOOT,
                  size * (1 + 0.3 * j),
                  { rot: o.side * j * 0.9, sx: 1 + press * 0.7 - st * 0.5, sy: 1 - press + st },
                ]);
            }
          }
          for (const b of o.balls) if (t > b.pop) pow(g, b.x, b.y, B * 0.7, (t - b.pop) / 0.17, '#ffd23f');
        }
        drawConfetti(g, bits, t);
        for (const o of small) {
          // a small picture was hidden in every balloon
          const k = t - o.wait;
          if (k <= 0 || k > 1) continue;
          K.pic(
            g,
            o.im,
            o.x + o.dx * (1 - Math.exp(-3 * k)),
            o.y - o.v * k + 2.1 * s * k * k,
            o.size * ease.back(span(k, 0, 0.2)) * (1 - ease.in(span(k, 0.65, 1))),
            { rot: o.r + o.spin * k }
          );
        }
        for (const one of front) K.pic(g, ...one);
      };
    },
  });

  /* ------------------------------------------------------ fireworks-finale */

  /** a small striped rocket on a stick, it points up */
  const rocketArt = (a, b) =>
    art(
      'rocket' + a + b,
      (q) => {
        paint(q, 'M0 .2V.96', '#a8622c', 0.09);
        q.save();
        q.beginPath();
        q.rect(-0.26, -0.45, 0.52, 0.8);
        q.clip();
        q.fillStyle = a;
        q.fillRect(-1, -1, 2, 2);
        for (let i = -2; i < 4; i++) paint(q, `M-.4 ${i * 0.3 + 0.1}L.4 ${i * 0.3 - 0.2}`, '#fff7e4', 0.11);
        q.fillStyle = blend(q, [-0.26, 0, 0.26, 0], ['rgba(60,0,70,.4)', 'rgba(60,0,70,0)', 'rgba(255,255,255,.5)', 'rgba(255,255,255,.05)']);
        q.fillRect(-1, -1, 2, 2);
        q.restore();
        paint(q, 'M0-.97L.36-.42L-.36-.42Z', b);
        paint(q, 'M0-.97L.36-.42L.1-.42Z', shade(b, 0.35));
      },
      128
    );
  /** a sparkle with four points */
  function glint(g, x, y, r, color) {
    if (r <= 0) return;
    const q = r * 0.16;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x + q, y - q, x + r, y);
    g.quadraticCurveTo(x + q, y + q, x, y + r);
    g.quadraticCurveTo(x - q, y + q, x - r, y);
    g.quadraticCurveTo(x - q, y - q, x, y - r);
    g.fill();
  }

  // rockets climb with a trail of sparks and burst into big round fireworks whose stars are pictures; the last one opens around the star of the show
  FX.addShow({
    name: 'fireworks-finale',
    sfx: 'whooshes',
    time: 5,
    make(c) {
      const { s, u } = c,
        tall = upright(c),
        CLIMB = 0.44,
        R = (tall ? 0.36 : 0.44) * s,
        BIG = 3.1;
      const far = tall ? 0.27 * c.W : Math.min(1.02 * s, c.W / 2 - R * 0.75),
        skins = K.shuffle([
          ['#ff4d6d', '#ffd23f'],
          ['#22b8e6', '#c9fbff'],
          ['#ff6fc0', '#fff0a8'],
          ['#4fcf5a', '#f4ff9a'],
          ['#ff8c1a', '#fff0c2'],
          ['#9b63ff', '#ffc4f1'],
        ]);
      // [side, how far out, height, second of the bang, size]
      const plan = tall
        ? [
            [-1, 0.9, 0.14, 0.46, 1.05],
            [1, 1.08, 0.87, 0.72, 0.8],
            [1, 0.9, 0.13, 1.35, 1.05],
            [-1, 1.08, 0.88, 2.05, 0.8],
            [-0.1, 1, 0.12, 2.55, 1.15],
          ]
        : [
            [-1, 1, 0.36, 0.46, 1],
            [1, 0.98, 0.32, 0.68, 1.05],
            [-1, 0.94, 0.58, 1.3, 0.92],
            [1, 1.04, 0.6, 1.72, 0.95],
            [-1, 1.08, 0.3, 2.2, 1],
            [1, 0.95, 0.34, 2.65, 1],
          ];
      const shots = plan.map(([side, out, h, bang, k], i) => ({
        x: c.x + side * out * far,
        y: c.H * h,
        bang,
        r: R * k,
        color: skins[i % 6],
        im: c.pics[i % c.pics.length],
        n: 8,
        a0: rand(0, TAU),
        spin: pick([-1, 1]),
        rx: 1,
        ry: 1,
        size: (tall ? 0.19 : 0.2) * s,
        x0: c.x + (tall ? Math.sign(side) * 0.42 * c.W : side * lerp(far, 0.75 * s, 0.4)),
        y0: c.H + 4 * u,
        stars: c.many(16, () => [rand(0, TAU), rand(0.35, 1.05), rand(0, TAU), rand(0.2, 0.7)]),
      }));
      // the finale: no rocket, it opens behind the big picture and leaves the word free
      const last = {
        x: c.x,
        y: c.y,
        bang: BIG,
        r: s,
        rx: tall ? 0.56 : 0.98,
        ry: tall ? 0.8 : 0.66,
        color: ['#ffc21f', '#fff6c8'],
        n: tall ? 16 : 18,
        a0: -Math.PI / 2,
        spin: 0,
        size: (tall ? 0.2 : 0.24) * s,
        big: true,
        stars: c.many(44, () => [rand(0, TAU), rand(0.75, 1.3), rand(0, TAU), rand(0.1, 0.9)]),
      };
      const night = art('night', (q) => {
        q.fillStyle = blend(q, [0, 0, 0.3, 0, 0, 1], ['rgba(22,10,70,0)', 'rgba(22,10,70,.75)', 'rgba(22,10,70,1)', 'rgba(22,10,70,1)']);
        q.fillRect(-1, -1, 2, 2);
      });
      const free = (a) => Math.sin(a) < 0.55; // is this direction not towards the word?
      c.sound('booms', 0.46);
      c.sound('boom', BIG);
      c.sound('sparkle', BIG + 0.3);

      function rocket(g, o, k, t) {
        const way = (q) => {
            const up = 1 - (1 - q) ** 1.7;
            return [lerp(o.x0, o.x, tall ? ease.in(up) : up) + Math.sin(q * 12 + o.a0) * 0.6 * u, lerp(o.y0, o.y, up)];
          },
          [x, y] = way(k),
          [x2, y2] = way(k + 0.03),
          rot = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
        for (let i = 14; i > 0; i--) {
          // sparks stay behind and sink
          const q = k - i * 0.035;
          if (q < 0) continue;
          const [a, b] = way(q),
            w = 1 - i / 15;
          glint(
            g,
            a + Math.sin(i * 7 + o.a0) * (1 - w) * 3.4 * u,
            b + (1 - w) * 5 * u + 3 * u,
            (1 + 2.4 * w * (0.7 + 0.3 * Math.sin(t * 30 + i * 2))) * u,
            i % 3 ? '#ffd23f' : i % 2 ? '#fff6d0' : '#ff8c1a'
          );
        }
        K.glow(g, x - Math.sin(rot) * 5 * u, y + Math.cos(rot) * 5 * u, 9 * u, '#ffb02e', 0.9);
        K.pic(g, rocketArt(o.color[0], o.color[1]), x, y, 13 * u, { rot });
      }
      function burst(g, o, a, t) {
        const open = o.big ? 1 - 0.5 * Math.exp(-5 * a) : 1 - Math.exp(-5 * a),
          end = o.big ? 1.75 : 1.4,
          gone = span(a, o.big ? 0.75 : 0.5, o.big ? 1.3 : 1),
          sink = (tall && !o.big ? 0.12 : 0.35) * s * Math.max(0, a - 0.25) ** 2;
        K.glow(g, o.x, o.y, o.r * o.rx * (1 + open * 0.9), o.color[0], (o.big ? 0.4 : 0.75) * (1 - span(a, 0.05, 0.6)));
        // the rays: crowns of light drops: [how many, how far, colour, thickness, turned by]
        const crowns = o.big
          ? [
              [12, 1.5, '#ff4d8d', 1.5, 0],
              [12, 1.3, '#ffffff', 1.3, 1],
              [12, 1.5, '#22b8e6', 1.5, 1.5],
              [12, 1.3, '#ffb300', 1.6, 2.5],
            ]
          : [
              [16, 1.12, o.color[0], 1.3, 0.5],
              [16, 0.82, o.color[1], 0.9, 1],
            ];
        for (const [n, out, color, w, turn] of crowns) {
          const from = 0.1 + 0.85 * ease.sine(span(a, 0.08, 0.95)),
            W = w * u * (1 - gone);
          if (W <= 0.05) continue;
          g.fillStyle = color;
          g.beginPath();
          for (let i = 0; i < n; i++) {
            const b = o.a0 + ((i + (o.big ? turn / 3 : turn)) / n) * TAU;
            if (o.big && !free(b)) continue;
            const X = Math.cos(b) * o.r * o.rx * out * open,
              Y = Math.sin(b) * o.r * o.ry * out * open,
              d = Math.atan2(Y, X);
            const f = o.big ? Math.max(from, 0.66 / (open * out)) : from;
            if (f > 0.97) continue; // around the big picture the rays start outside of it
            g.moveTo(o.x + X * f, o.y + Y * f + sink);
            g.arc(o.x + X, o.y + Y + sink, W, d - Math.PI / 2, d + Math.PI / 2);
            g.closePath();
          }
          g.fill();
        }
        for (const [b, out, q, late] of o.stars) {
          // golden glitter trickles down
          const k = a - late;
          if (k < 0) continue;
          glint(
            g,
            o.x + Math.cos(b) * o.r * o.rx * out * open,
            o.y + Math.sin(b) * o.r * o.ry * out * open + k * k * 0.35 * s,
            (o.big ? 2.6 : 2.1) * u * (0.65 + 0.45 * Math.sin(t * 11 + q)) * Math.min(1, k * 8) * (1 - span(a, end - 0.35, end)),
            Math.sin(q * 9) > 0 ? '#fff3b0' : o.color[0]
          );
        }
        const small = 1 - ease.in(span(a, end - 0.5, end));
        for (let i = 0; i < o.n; i++) {
          // the stars of the firework are the pictures
          const b = o.a0 + o.spin * a * 0.35 + (i / o.n) * TAU;
          if (o.big && !free(b)) continue;
          const wave = o.big ? 0.05 * Math.sin(a * 9 + i * 1.6) * span(a, 0.4, 0.6) : 0,
            x = o.x + Math.cos(b) * o.r * o.rx * (open + wave),
            y =
              o.y +
              Math.sin(b) * o.r * o.ry * (open + wave) +
              sink * (1.2 + 0.5 * Math.sin(i * 5)) * (o.big ? 0.15 + 0.85 * Math.abs(Math.cos(b)) : 1),
            twinkle = 1 + 0.12 * Math.sin(t * 9 + i * 2.4) * span(a, 0.35, 0.6);
          const size = o.size * ease.back(span(a, -0.04, 0.32)) * twinkle * small;
          K.pic(g, c.pics[(i + 1) % c.pics.length], x, y, size, {
            rot: o.big ? Math.sin(a * 6 + i * 1.3) * 0.22 : (1 - open) * o.spin * 5 + Math.sin(a * 5 + i) * 0.15,
          });
          if (small < 1) glint(g, x, y, 4.2 * u * Math.sin(Math.PI * (1 - small)), '#fff6c8');
        }
        if (!o.big) K.pic(g, o.im, o.x, o.y + sink, 1.65 * o.size * ease.elastic(span(a, -0.03, 0.75)) * small, { rot: Math.sin(a * 5) * 0.12 });
      }
      return (g, t) => {
        const dark = 0.6 * Math.min(span(t, 0, 0.3), span(5, t, t + 0.7)),
          rx = c.W * 0.78,
          ry = c.H * 0.85;
        if (dark > 0) {
          g.globalAlpha = dark;
          g.drawImage(night, c.x - rx * 1.4, c.y - ry * 1.4, rx * 2.8, ry * 2.8);
          g.globalAlpha = 1;
        }
        for (const o of [...shots, last]) {
          const a = t - o.bang;
          if (a > 1.8) continue;
          if (a >= 0) burst(g, o, a, t);
          else if (!o.big && a > -CLIMB) rocket(g, o, 1 + a / CLIMB, t);
        }
        for (const o of shots) {
          const k = 1 - Math.abs(t - o.bang + CLIMB - 0.05) / 0.2;
          if (k > 0) K.glow(g, o.x0, Math.min(o.y0, c.H), 20 * u, '#ffb02e', k);
        }
      };
    },
  });

  /* ------------------------------------------------------- bubble-pictures */

  /** a soap bubble in four colourings: nearly clear in the middle, all colours of the rainbow along the rim */
  const soap = (n) =>
    art(
      'soap' + n,
      (q) => {
        K.circle(q, 0, 0, 0.95);
        q.fillStyle = blend(
          q,
          [0.25, -0.3, 0.1, 0, 0, 0.95],
          [
            'rgba(255,255,255,.04)',
            'rgba(160,230,255,.05)',
            'rgba(120,190,255,.18)',
            ['rgba(80,150,255,.5)', 'rgba(220,90,255,.45)', 'rgba(40,190,230,.5)', 'rgba(255,90,190,.45)'][n],
          ]
        );
        q.fill();
        q.lineCap = 'butt';
        q.lineWidth = 0.07;
        for (let i = 0; i < 120; i++)
          for (let k = 0; k < 9; k++) {
            const a = (i / 120) * TAU;
            q.beginPath();
            q.arc(0, 0, 0.92 - k * 0.04, a, a + 0.16);
            q.strokeStyle = K.hsl(210 + n * 70 + 130 * Math.sin(a + n) + 40 * Math.sin(a * 3 + n * 2) + k * 24, 100, 66, 0.24 * (1 - k / 9) ** 1.6);
            q.stroke();
          }
        q.lineCap = 'round';
        K.circle(q, 0, 0, 0.95);
        q.strokeStyle = 'rgba(60,110,220,.5)';
        q.lineWidth = 0.045;
        q.stroke();
        K.circle(q, 0, 0, 0.93);
        q.strokeStyle = 'rgba(255,255,255,.95)';
        q.lineWidth = 0.026;
        q.stroke();
        paint(q, 'M.3-.76C.55-.68.74-.48.79-.22C.7-.24.62-.26.55-.24C.5-.4.4-.5.26-.56C.25-.64.26-.7.3-.76Z', 'rgba(255,255,255,.95)');
        paint(q, 'M.82-.1C.83 0 .82.08.8.16L.62.1C.63.03.63-.03.61-.1Z', 'rgba(255,255,255,.8)');
        paint(q, 'M-.72.3C-.62.54-.46.68-.24.76', 'rgba(255,255,255,.7)', 0.07);
      },
      320
    );

  // pictures travel in big shimmering soap bubbles that wobble and bump into each other; the bubbles pop, the pictures plop down and bounce away
  FX.addShow({
    name: 'bubble-pictures',
    sfx: 'bubbles',
    time: 5,
    make(c) {
      const { s, u } = c,
        tall = upright(c),
        PARTY = 3.15,
        ground = tall ? c.H - 4 * u : Math.min(c.H - 5 * u, c.floor + 0.2 * s),
        pull = (tall ? 9.5 : 6.2) * s,
        SKIN = ['#6fb6ff', '#e58bff', '#5fe3f0', '#ff8fd2'];
      const word = c.floor + (tall ? 0.49 : 0.26) * s; // below this line there is free room again
      const all = c.many(tall ? 13 : 15, (i) => {
        const side = i % 2 ? 1 : -1,
          r = (tall ? rand(0.155, 0.185) : rand(0.185, 0.23)) * s,
          first = i < 5,
          low = tall && i % 5 > 2; // low: stays under the word (upright phones)
        const o = {
          side,
          r,
          low,
          skin: i % 4,
          im: c.pics[i % c.pics.length],
          born: first ? i * 0.07 : 0.45 + (i - 5) * 0.17,
          pop: 0,
          vx: 0,
          vy: 0,
          wob: 0.5,
          dir: 0,
          q: rand(0, TAU),
          lean: rand(-0.2, 0.2),
          turn: pick([-1, 1]),
        };
        o.pop = i < 4 ? 2.1 + i * 0.17 : PARTY + (i - 4) * (tall ? 0.065 : 0.07);
        if (tall) {
          // blown in from the sides, or up from below
          o.x = low ? c.x + side * rand(0.2, 0.42) * c.W : first ? c.x + side * rand(0.15, 0.35) * c.W : c.x + side * (c.W / 2 + r);
          o.y = low ? c.H + (first ? -r : r) : c.H * rand(0.06, 0.2);
          o.vx = low || first ? 0 : -side * 1.1 * s;
        } else {
          o.x = c.x + side * rand(0.72, Math.min(1.25, c.W / 2 / s - 0.2)) * s;
          o.y = first ? lerp(c.y - 0.1 * s, ground - r, i / 4) : c.H + r;
          o.vy = first ? -0.2 * s : -0.95 * s;
        }
        return o;
      });
      const foam = c.many(26, (i) => ({
        x: tall ? c.x + (i % 2 ? 1 : -1) * rand(0.36, 0.5) * c.W : c.x + (i % 2 ? 1 : -1) * rand(0.6, 1.4) * s,
        r: rand(0.02, 0.07) * s,
        d: rand(-0.6, 3.4),
        v: rand(0.5, 0.9) * s,
        q: rand(0, TAU),
        skin: i % 4,
        h: rand(0.45, 1),
      }));
      c.sound('pops', 2.1);
      c.sound('pops', PARTY);
      c.sound('boings', PARTY + 0.5);

      /** pushes o out of a circle; both bubbles start to wobble when they really bump */
      function bump(o, dx, dy, near, other) {
        const d = Math.hypot(dx, dy) || 1,
          over = near - d;
        if (over <= 0) return;
        const X = dx / d,
          Y = dy / d,
          share = other ? 0.5 : 1,
          hit = -((o.vx - (other ? other.vx : 0)) * X + (o.vy - (other ? other.vy : 0)) * Y);
        o.x += X * over * share * 0.35;
        o.y += Y * over * share * 0.35;
        if (other) {
          other.x -= X * over * 0.175;
          other.y -= Y * over * 0.175;
        }
        if (hit > 0) {
          const j = hit * (other ? 0.9 : 1.55);
          o.vx += X * j;
          o.vy += Y * j;
          if (other) {
            other.vx -= X * j;
            other.vy -= Y * j;
          }
          for (const b of other ? [o, other] : [o])
            if (hit > 0.08 * s) {
              b.wob = Math.min(1, b.wob + (hit / s) * 1.2);
              b.dir = Math.atan2(Y, X);
            }
        }
      }
      /** the air moves the bubbles for h seconds */
      function drift(t, h) {
        const live = all.filter((o) => t > o.born && t < o.pop);
        for (const o of live) {
          const up = tall ? (o.low ? 0.25 : 0.12) : lerp(0.5, 0.2, span(o.y, c.H * 0.6, c.H * 0.2));
          o.vx += (Math.sin(t * 1.7 + o.q) * 0.5 * s - o.vx * 0.9) * h;
          o.vy += (Math.cos(t * 2.1 + o.q * 2) * 0.35 * s - up * s * 0.9 - o.vy * 0.9) * h;
          o.x += o.vx * h;
          o.y += o.vy * h;
          o.wob *= Math.exp(-2.6 * h);
          bump(o, o.x - c.x, o.y - c.y, 0.45 * s + o.r); // the big picture keeps its place
          if (!tall && o.y > c.floor - 0.1 * s) bump(o, o.x - c.x, 0, 0.6 * s + o.r); // the word too
          const top = o.low ? word + o.r : o.r * 0.9,
            wall = o.r * (tall ? 0.7 : 0.9);
          if (o.y < top) {
            o.y += (top - o.y) * 0.2;
            if (o.vy < 0) o.vy *= -0.5;
          }
          if (o.x < wall && o.vx < 0.4 * s) o.vx += 5 * s * h;
          if (o.x > c.W - wall && o.vx > -0.4 * s) o.vx -= 5 * s * h;
          if (tall && !o.low && o.y > c.y - 0.5 * s - o.r) o.vy -= 3 * s * h;
        }
        for (let i = 0; i < live.length; i++)
          for (let j = 0; j < i; j++) {
            const a = live[i],
              b = live[j];
            bump(a, a.x - b.x, a.y - b.y, (a.r + b.r) * 0.97, b);
          }
      }
      let clock = 0;
      return (g, t) => {
        while (clock < t) {
          drift(clock, 1 / 120);
          clock += 1 / 120;
        } // always the same small steps, so every computer shows the same dance
        for (const o of foam) {
          const k = t - o.d,
            y = (tall ? c.H : ground) - o.v * k;
          if (k < 0) continue;
          const top = lerp(c.H * 0.7, -0.1 * c.H, o.h),
            life = Math.min(1, k * 5, (4.6 - t) * 4);
          if (y > top && life > 0) K.pic(g, soap(o.skin), o.x + Math.sin(k * 3 + o.q) * 0.03 * s, y, o.r * 2 * life);
        }
        for (const o of all) {
          // first the pictures that are out already
          const a = t - o.pop,
            size = o.r * 1.3;
          if (a < 0) continue;
          const low = ground - size * FOOT,
            v = 0.5 * s,
            fall = (v + Math.sqrt(v * v + 2 * pull * Math.max(0, low - o.y))) / pull,
            away = tall && !o.low ? c.x + o.side * 0.43 * c.W : o.x,
            x = lerp(o.x, away, ease.out(span(a, 0, fall * 0.5)));
          if (a < fall) {
            const y = o.y - v * a + (pull * a * a) / 2,
              st = clamp((a - 0.12) * 0.5, 0, 0.18);
            shadow(g, x, ground, (size * 0.45 * a) / fall, (0.3 * a) / fall);
            K.pic(g, o.im, x, y, size * (1 + 0.12 * ease.out(Math.min(1, a * 6))), {
              rot: o.lean * (1 - a / fall) + o.turn * Math.sin((Math.PI * a) / fall) * 0.35,
              sx: 1 - st * 0.6,
              sy: 1 + st,
            });
          } else {
            // plop, and with one big hop off the stage
            const j = Math.max(0, a - fall - 0.12),
              press = Math.sin(Math.PI * span(a - fall, 0, 0.16)) * 0.3,
              w = 2 * s,
              y = low - w * j + 7 * s * j * j,
              st = clamp(j * 3, 0, 1) * clamp(Math.abs(w - 14 * s * j) / (12 * s));
            puffs(g, x, ground, size * 0.9, a - fall);
            if (y < c.H + size)
              K.pic(g, o.im, x + o.side * j * 0.35 * s, y + press * size * FOOT, size * (1.12 + 0.3 * j), {
                rot: o.side * j * 1.1,
                sx: 1 + press * 0.8 - st * 0.25,
                sy: 1 - press + st * 0.4,
              });
          }
        }
        for (const o of all) {
          const k = t - o.born,
            a = t - o.pop;
          if (k < 0) continue;
          if (a < 0) {
            const grow = o.born < 0.4 ? 0.35 + 0.65 * ease.elastic(span(k, -0.12, 0.7)) : 1,
              swell = 1 + 0.12 * ease.in(span(a, -0.14, 0)),
              w = Math.sin(t * 15 + o.q) * (0.025 + 0.14 * o.wob),
              breathe = Math.sin(t * 5 + o.q) * 0.02;
            K.pic(g, o.im, o.x + Math.sin(t * 4 + o.q) * o.r * 0.05, o.y + Math.cos(t * 3.4 + o.q) * o.r * 0.05, o.r * 1.3 * Math.min(1, grow), {
              rot: o.lean + Math.sin(t * 2.6 + o.q) * 0.2,
            });
            g.save();
            g.translate(o.x, o.y);
            g.rotate(o.dir);
            g.scale(1 + w + breathe, 1 - w);
            g.rotate(-o.dir + Math.sin(t * 1.4 + o.q) * 0.25);
            K.pic(g, soap(o.skin), 0, 0, o.r * 2.1 * grow * swell);
            g.restore();
          } else if (a < 0.4) {
            // pop: the skin tears into pieces, drops fly on
            const e = a / 0.4,
              f = ease.out(e),
              col = SKIN[o.skin];
            g.globalAlpha = 1 - e;
            g.strokeStyle = col;
            g.lineWidth = o.r * 0.12 * (1 - f) + 0.5;
            g.setLineDash([o.r * 0.42, o.r * 0.3]);
            g.lineDashOffset = o.q * o.r;
            K.circle(g, o.x, o.y, o.r * (1 + 0.35 * f));
            g.stroke();
            g.setLineDash([]);
            g.globalAlpha = 1;
            for (let j = 0; j < 12; j++) {
              const b = (j / 12) * TAU + o.q,
                far = o.r * (0.95 + (0.6 + 0.35 * Math.sin(j * 7)) * f);
              K.ball(
                g,
                o.x + Math.cos(b) * far,
                o.y + Math.sin(b) * far + 0.25 * s * e * e,
                o.r * (0.095 + 0.04 * Math.sin(j * 5)) * (1 - e * e),
                j % 3 ? col : '#e9fbff'
              );
            }
          }
        }
      };
    },
  });

  /* -------------------------------------------------------- side-fountains */

  /** a toy fountain with two golden-rimmed bowls: the foot at y = 0.96, the nozzle at y = -0.36 */
  const basin = () =>
    art(
      'basin',
      (q) => {
        const side = ['rgba(60,0,90,.45)', 'rgba(60,0,90,.05)', 'rgba(255,255,255,.35)', 'rgba(60,0,90,.12)'];
        const part = (d, color, w) => {
          paint(q, d, color);
          paint(q, d, blend(q, [-w, 0, w, 0], side));
        };
        part('M-.5 .96C-.5 .8-.2 .84-.14 .6H.14C.2 .84 .5 .8 .5 .96Z', '#ff6fae', 0.5);
        paint(q, 'M-.5 .93H.5', '#ffc93c', 0.075);
        part('M-.13 .3L-.09-.12H.09L.13 .3Z', '#ff6fae', 0.13);
        part('M-.88 .22C-.84 .52-.46 .68 0 .68C.46 .68 .84 .52 .88 .22Z', '#2f9bff', 0.88);
        for (let i = -3; i <= 3; i++) {
          K.star(q, i * 0.22, 0.45 - Math.abs(i) * 0.022, 0.06);
          q.fillStyle = '#ffe27a';
          q.fill();
        }
        oval(q, 0, 0.22, 0.9, 0.17, '#e89a18');
        oval(q, 0, 0.2, 0.9, 0.165, '#ffd34d');
        oval(q, 0, 0.205, 0.8, 0.125, '#0f78d8');
        oval(q, 0, 0.225, 0.76, 0.1, '#5fd0ff');
        part('M-.13 .22L-.07-.12H.07L.13 .22Z', '#ff86bd', 0.13);
        part('M-.44-.16C-.4 .02-.2 .08 0 .08C.2 .08 .4 .02 .44-.16Z', '#2f9bff', 0.44);
        oval(q, 0, -0.16, 0.46, 0.09, '#e89a18');
        oval(q, 0, -0.172, 0.46, 0.088, '#ffd34d');
        oval(q, 0, -0.168, 0.39, 0.062, '#5fd0ff');
        part('M-.07-.17L-.05-.36H.05L.07-.17Z', '#ffc93c', 0.07);
      },
      384
    );

  // two toy fountains juggle: on every beat each of them tosses one picture up in a clean arc; at the high point they throw to each other,
  // and the pictures fly in a big arch over the star
  FX.addShow({
    name: 'side-fountains',
    sfx: 'splash',
    time: 5.1,
    make(c) {
      const { s, u } = c,
        tall = upright(c),
        F = (tall ? 0.36 : 0.56) * s,
        ground = tall ? c.H - 3 * u : Math.min(c.H - 4 * u, c.floor + 0.24 * s),
        DOWN = 3.85,
        HIGH = 2.72;
      const far = tall ? 0.385 * c.W : Math.min(0.98 * s, c.W / 2 - 0.3 * s),
        mouth = ground - 0.66 * F,
        G = (tall ? 8.5 : 6) * s,
        size = (tall ? 0.23 : 0.31) * s;
      const roof = c.y - (tall ? 0.62 : 0.24) * s,
        sky = 0.45 * size; // above `roof` one may fly over the star; `sky` is the highest place for a whole picture
      // the rhythm: [second, how strong 0..1]; the last three are the big throws across
      const beats = [
          [0.12, 0.62],
          [0.54, 0.72],
          [0.96, 0.66],
          [1.38, 0.8],
          [1.8, 0.7],
          [2.22, 0.84],
          [HIGH, 1],
          [HIGH + 0.22, 1],
          [HIGH + 0.44, 1],
        ],
        things = [];
      /** o flies from the nozzle on this side up to the height `peak` and lands `to` further to the right */
      function toss(side, at, peak, to, o) {
        const v = Math.sqrt(2 * G * Math.max(0.1 * s, mouth - peak)),
          low = ground - (o.im ? o.size * FOOT : 0),
          up = v / G;
        things.push({
          side,
          at,
          v,
          up,
          x: c.x + side * far,
          to,
          low,
          fall: up + Math.sqrt((2 * Math.max(0, low - peak)) / G),
          over: Math.sqrt((2 * Math.max(0, roof - peak)) / G),
          ...o,
        });
      }
      beats.forEach(([at, high], b) => {
        const big = high === 1;
        for (const side of [-1, 1]) {
          const im = c.pics[(b + (side > 0 ? 1 : 0)) % c.pics.length],
            way = b % 2 ? 1 : -1; // way: once to the wall, once to the middle
          if (big)
            toss(
              side,
              at + (side < 0 ? 0.11 : 0),
              side > 0 ? sky : tall ? lerp(sky, roof, 0.6) : c.y - 0.5 * s,
              -side * (2 * far + (tall ? 0 : [-0.22, 0.2][b % 2] * s)),
              { im, size: size * 0.88, spin: side, across: true }
            );
          else
            toss(side, at, lerp(mouth, sky, tall ? 0.45 + 0.62 * high : high), tall ? 0 : way * side * -0.27 * s, {
              im,
              size,
              spin: way * side,
              inside: tall ? rand(0.1, 0.34) * c.W : 0,
            });
          for (let i = 0; i < (big ? 5 : 3); i++) {
            // small stars and hearts around it
            const skin = i % 2 ? bit(2, pick(['#ffd23f', '#ff8c1a', '#4fcf5a'])) : bit(3, pick(['#ff4d6d', '#ff6fc0', '#9b63ff']));
            toss(
              side,
              at + 0.05 + i * 0.05,
              lerp(mouth, sky, high * rand(0.4, 0.8)),
              (tall ? rand(-0.1, 0.12) : [-1, 1, -0.6, 0.7, 0.2][i] * rand(0.3, 0.42)) * s * side,
              { art: skin, size: rand(0.09, 0.13) * s, spin: rand(-1, 1) }
            );
          }
        }
      });
      const bits = [-1, 1].flatMap((side) =>
        confetti(
          c,
          tall ? 18 : 34,
          c.x + side * far,
          mouth - 0.3 * s,
          tall ? () => [rand(-0.05, 0.12) * -side * s, rand(-2, -0.4) * s] : spray(UP - side * 0.12, 0.42, 1.15 * s),
          HIGH + 0.05,
          { size: 3.8 }
        )
      );
      const drops = c.many(40, (i) => ({ side: i % 2 ? 1 : -1, a: rand(-1, 1), v: rand(0.75, 1.1), q: rand(0, 1), r: rand(0.5, 1.1) * u }));
      c.sound('boings', 0.54);
      c.sound('whooshes', HIGH);
      c.sound('slidedown', DOWN + 0.1);

      /** how strong the water shoots up right now: 1 on the beat, then it sinks back */
      const push = (t) => {
        let k = 0;
        for (const [at, high] of beats)
          if (t > at - 0.05) k = Math.max(k * 0.6, high * ease.out(span(t, at - 0.05, at + 0.08)) * Math.exp(-3.2 * Math.max(0, t - at - 0.08)));
        return k;
      };
      return (g, t) => {
        // it takes a breath before every beat, and a very deep one before the big throw
        const force = push(t),
          next = beats.find(([at]) => at > t),
          deep = next && next[0] === HIGH,
          wind = next ? Math.sin(Math.PI * span(t, next[0] - (deep ? 0.42 : 0.17), next[0] + 0.03)) * (deep ? 2.4 : 1) : 0;
        const rise = ease.back(span(t, -0.1, 0.24)) * (1 - ease.in(span(t, DOWN + 0.2, 4.85))),
          on = Math.min(span(t, 0.02, 0.2), 1 - span(t, DOWN - 0.15, DOWN + 0.25));
        const sq = 0.09 * wind - 0.1 * force * Math.exp(-3 * force) * 2,
          sx = 1 + sq,
          sy = 1 - sq,
          foot = ground + (1 - rise) * 1.6 * F;
        const Y = (k) => foot - (0.96 - k) * F * 0.5 * sy; // a height inside the fountain picture -> the screen
        for (const side of [-1, 1]) {
          const x = c.x + side * far,
            top = Y(-0.36),
            h = on * (0.14 + 0.46 * force) * (tall ? 0.7 : 1) * s,
            w = F * 0.07 * (1 + 0.5 * force);
          shadow(g, x, ground, 0.34 * F * rise, 0.34 * rise);
          if (h > 2) {
            // the jet: a blue column with a light heart and a foamy head
            for (const [k, col] of [
              [1, '#2f9bff'],
              [0.66, '#8fe2ff'],
              [0.26, '#ffffff'],
            ]) {
              const W = w * k,
                sway = Math.sin(t * 9 + side) * W * 0.3;
              g.fillStyle = col;
              g.beginPath();
              g.moveTo(x - W * 0.6, top + 4);
              g.quadraticCurveTo(x - W * 0.5, top - h * 0.6, x - W * 1.5 + sway, top - h * (0.88 + 0.1 * k));
              g.quadraticCurveTo(x + sway, top - h * (0.98 + 0.14 * k), x + W * 1.5 + sway, top - h * (0.88 + 0.1 * k));
              g.quadraticCurveTo(x + W * 0.5, top - h * 0.6, x + W * 0.6, top + 4);
              g.fill();
            }
            for (let i = 0; i < 6; i++)
              K.ball(
                g,
                x + Math.cos(i * 1.05 + t * 7) * w * 1.7,
                top - h * 1.0 + Math.sin(i * 2.1 + t * 12) * w * 0.6,
                w * (0.62 + 0.2 * Math.sin(i * 3 + t * 15)),
                i % 2 ? '#d9f7ff' : '#ffffff'
              );
          }
          K.pic(g, basin(), x, foot - 0.48 * F * sy, F, { sx, sy });
          if (on > 0) {
            // the water runs over from bowl to bowl, stripes run down with it
            for (const [r0, y0, r1, y1] of [
              [0.03, -0.36, 0.3, -0.18],
              [0.42, -0.15, 0.6, 0.2],
            ])
              for (const d of [-1, 1])
                for (const [col, lw, dash] of [
                  ['#4db4ff', 0.05],
                  ['#e6faff', 0.022, true],
                ]) {
                  g.globalAlpha = on;
                  g.strokeStyle = col;
                  g.lineWidth = lw * F;
                  if (dash) {
                    g.setLineDash([F * 0.05, F * 0.05]);
                    g.lineDashOffset = -t * F * 0.9;
                  }
                  g.beginPath();
                  g.moveTo(x + d * r0 * F * 0.5 * sx, Y(y0));
                  g.quadraticCurveTo(x + d * lerp(r0, r1, 0.85) * F * 0.5 * sx, Y(y0 - 0.06), x + d * r1 * F * 0.5 * sx, Y(y1));
                  g.stroke();
                  g.setLineDash([]);
                  g.globalAlpha = 1;
                }
          }
        }
        for (const o of drops) {
          // drops spray from the head of the jet
          const k = (t * 1.25 + o.q) % 1,
            x = c.x + o.side * far + o.a * 0.3 * s * k,
            y = Y(-0.36) - on * (0.2 + 0.42 * force) * s * o.v * 4 * k * (1 - k) * 0.9 + 0.3 * F * k * k;
          if (on > 0.1) K.ball(g, x, y, o.r * on * (1 - k * 0.5), o.q > 0.5 ? '#bff0ff' : '#5fc6ff');
        }
        drawConfetti(g, bits, t);
        for (const layer of [0, 1])
          for (const o of things) {
            // first stars and hearts, the pictures in front of them
            const k = t - o.at;
            if (k < 0 || !o.im === !!layer) continue;
            const way = Math.min(1, k / o.fall),
              born = ease.back(span(k, 0, 0.2)),
              speed = clamp(Math.abs(o.v - G * k) / o.v);
            let x = o.x + o.to * way,
              y = mouth - o.v * k + (G * k * k) / 2,
              rot = o.across ? -o.spin * TAU * ease.sine(way) : 0.35 * o.spin * Math.sin(way * TAU),
              st = speed * 0.22,
              squash = 0;
            // past the star straight up, over it to the other side, and straight down again; on upright phones the other throws lean in a little up there, too
            if (o.across) x = o.x + o.to * lerp(way, ease.sine(span(k, o.up - o.over, o.up + o.over)), tall ? 1 : 0.8);
            if (o.inside) x -= o.side * o.inside * Math.sin(Math.PI * span(k, o.up - o.over, o.up + o.over));
            if (tall && o.im) x += (x < c.x ? -1 : 1) * 0.035 * c.W * span(k, 0, 0.25); // past the word on the outer side
            if (o.im && k > o.fall) {
              // it lands, crouches, and one big hop takes it over the edge
              const j = Math.max(0, k - o.fall - 0.1),
                w = 1.8 * s;
              squash = 0.34 * Math.sin(Math.PI * span(k - o.fall, 0, 0.15));
              y = o.low - w * j + 7 * s * j * j;
              st = Math.min(1, j * 8) * clamp(Math.abs(w - 14 * s * j) / (14 * s));
              x += Math.sign(x - c.x) * j * 0.3 * s;
              rot = Math.sign(x - c.x) * j * 1.1;
              puffs(g, x, ground, o.size * 0.75, k - o.fall);
            } else if (o.im) shadow(g, x, ground, o.size * 0.45 * way * way, 0.3 * way * way);
            if (y > c.H + o.size) continue;
            K.pic(g, o.im || o.art, x, y + squash * o.size * FOOT, o.size * born, {
              rot: o.im ? rot : o.spin * k * 4,
              sx: (1 - st * 0.7) * (1 + squash * 0.8),
              sy: (1 + st) * (1 - squash),
            });
          }
      };
    },
  });
})();

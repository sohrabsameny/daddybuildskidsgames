/*
 * Magic and machines: five finale shows in which the pictures of the word build big patterns and wheels around the big one.
 *
 * On top are the small helpers they share:
 *   sticker()   a picture with a white rim, so that it stands out from everything behind it
 *   burst()     stars, hearts or dots that fly apart, drawBurst() lets them fall
 *   heart()     a glossy heart, pow() the rays of a cartoon "pop!"
 *   above()     keeps things from hiding the word under the podium
 * All distances are measured in c.s, the size of the big picture.
 */
(function () {
  'use strict';

  const { TAU, clamp, rand, pick, span, lerp, ease } = K;
  const PI = Math.PI,
    TOYS = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#5fd968', '#2fd3e8', '#4f8dff', '#a86bff', '#ff7ac6'];

  /* --------------------------------------------------------------- helpers */

  /** a drawing that is made only once, in coordinates from -1 to 1; afterwards it is as cheap as a picture */
  const shelf = new Map();
  function art(key, px, paint) {
    let im = shelf.get(key);
    if (!im) {
      if (shelf.size > 60) shelf.delete(shelf.keys().next().value);
      im = document.createElement('canvas');
      im.width = im.height = im.naturalWidth = px;
      shelf.set(key, im); // K.pic() looks at naturalWidth
      const q = im.getContext('2d');
      q.translate(px / 2, px / 2);
      q.scale(px / 2, px / 2);
      q.lineCap = q.lineJoin = 'round';
      paint(q);
    }
    return im;
  }
  /** a picture of the word cut out with a white paper rim, like a sticker */
  const sticker = (img) =>
    !img.naturalWidth
      ? img
      : art(img.src, 320, (q) => {
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * TAU;
            q.drawImage(img, -0.94 + Math.cos(a) * 0.045, -0.94 + Math.sin(a) * 0.045, 1.88, 1.88);
          }
          q.globalCompositeOperation = 'source-in';
          q.fillStyle = '#fffdf6';
          q.fillRect(-1, -1, 2, 2);
          q.globalCompositeOperation = 'source-over';
          q.drawImage(img, -0.94, -0.94, 1.88, 1.88);
        });
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)); // like c.many(), but never fewer: for closed rings
  /** the actors: n stickers, all pictures of the word take turns */
  const cast = (c, n, fn) => row(n, (i) => ({ i, im: sticker(c.pics[i % c.pics.length]), color: TOYS[i % TOYS.length], ...fn(i) }));

  /** a glossy heart from the toy shop */
  const heart = (color) =>
    art('heart' + color, 128, (q) => {
      K.heart(q, 0, 0.06, 0.94);
      q.fillStyle = K.shade(color, -0.3);
      q.fill();
      q.clip();
      K.heart(q, 0.05, -0.02, 0.86);
      q.fillStyle = color;
      q.fill();
      const d = q.createLinearGradient(0.5, -0.8, -0.3, 0.8);
      d.addColorStop(0, 'rgba(255,255,255,.5)');
      d.addColorStop(0.5, 'rgba(255,255,255,0)');
      q.fillStyle = d;
      q.fillRect(-1, -1, 2, 2);
      q.fillStyle = 'rgba(255,255,255,.85)';
      q.beginPath();
      q.ellipse(0.5, -0.4, 0.17, 0.1, 0.7, 0, TAU);
      q.fill();
    });
  /** a glossy five-pointed star */
  const star = (color) =>
    art('star' + color, 96, (q) => {
      q.lineWidth = 0.22;
      q.strokeStyle = q.fillStyle = K.shade(color, -0.28);
      K.star(q, 0, 0.04, 0.8, 5, 0.52);
      q.fill();
      q.stroke();
      q.strokeStyle = q.fillStyle = color;
      q.lineWidth = 0.14;
      K.star(q, 0.03, -0.02, 0.76, 5, 0.52);
      q.fill();
      q.stroke();
      q.fillStyle = K.shade(color, 0.5);
      K.star(q, 0.08, -0.08, 0.4, 5, 0.52);
      q.fill();
    });

  /** things that fly apart from (x, y): r = how far in pixels, o = { size, wait, a, wide (direction and spread), fall, life, art } */
  function burst(
    c,
    n,
    x,
    y,
    r,
    { size = 0.06, wait = 0, a = 0, wide = PI, fall = 0.25, life = 1.1, art: look = star, colors = TOYS, from = 0 } = {}
  ) {
    return c.many(n, () => {
      const f = a + rand(-wide, wide),
        v = r * rand(0.45, 1.05);
      return {
        x: x + Math.cos(f) * from,
        y: y + Math.sin(f) * from,
        dx: Math.cos(f) * v,
        dy: Math.sin(f) * v,
        wait: wait + rand(0, 0.08),
        life: life * rand(0.7, 1),
        fall: fall * c.s,
        im: look(pick(colors)),
        size: size * c.s * rand(0.6, 1.3),
        rot: rand(-0.6, 0.6),
        turn: rand(-4, 4),
      };
    });
  }
  function drawBurst(g, list, t, dx = 0, dy = 0) {
    for (const o of list) {
      const s = (t - o.wait) / o.life;
      if (s <= 0 || s >= 1) continue;
      const k = 1 - (1 - s) ** 3;
      K.pic(g, o.im, o.x + dx + o.dx * k, o.y + dy + o.dy * k + o.fall * s * s, o.size * Math.min(1, s * 9, (1 - s) * 3), {
        rot: o.rot + o.turn * s,
      });
    }
  }
  /** a white twinkle with four points */
  function glint(g, x, y, r, rot = 0, color = '#fff') {
    if (r <= 0) return;
    g.fillStyle = color;
    K.star(g, x, y, r, 4, 0.17, rot);
    g.fill();
  }
  /** a cartoon "pop!": pointed rays that jump outwards, p = 0..1, never closer to the middle than `hole` */
  function pow(g, x, y, r, p, color, n = 12, turn = 0, hole = 0) {
    if (p <= 0 || p >= 1) return;
    const a = Math.max(hole, r * (0.25 + 0.75 * ease.out(p))),
      b = Math.max(hole, r * (0.2 + 0.8 * ease.out(clamp(p * 1.6 - 0.45)))),
      w = Math.min(r * 0.07 * (1 - p), (a - b) * 0.25);
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const f = turn + (i / n) * TAU,
        x1 = Math.cos(f),
        y1 = Math.sin(f),
        long = i % 2 ? 0.82 : 1;
      g.moveTo(x + x1 * a * long, y + y1 * a * long);
      g.lineTo(x + x1 * b * long - y1 * w, y + y1 * b * long + x1 * w);
      g.lineTo(x + x1 * b * long + y1 * w, y + y1 * b * long - x1 * w);
      g.closePath();
    }
    g.fill();
  }

  /** y (from the middle of the big picture, in c.s) is pressed softly together below, so that nothing hides the word */
  const above = (y, most = 0.47) => (y > 0 ? most * Math.tanh(y / most) : y);
  /** a value that passes key poses: pose(t, [0, 10], [0.3, 40, ease.out], [1, 0]) */
  function pose(t, ...keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t < keys[i][0]) {
        const [a, v] = keys[i - 1],
          [b, w, how = ease.sine] = keys[i];
        return lerp(v, w, how((t - a) / (b - a)));
      }
    return keys[keys.length - 1][1];
  }
  /** a soft round patch of colour (it covers, K.glow only brightens) */
  const mist = (color) =>
    art('mist' + color, 128, (q) => {
      const d = q.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 8; i++)
        d.addColorStop(
          i / 8,
          color +
            Math.round(255 * (1 - i / 8) ** 1.7)
              .toString(16)
              .padStart(2, '0')
        );
      q.fillStyle = d;
      q.fillRect(-1, -1, 2, 2);
    });

  /** the room on both sides of the big picture, in c.s */
  const side = (c) => Math.min(c.x, c.W - c.x) / c.s;
  /** the room above the big picture, in c.s */
  const top = (c) => c.y / c.s;

  /* --------------------------------------------------------------- the shows */

  /* A ring of pictures with rainbow tails circles the big one like the ring of a planet. It gets so fast that the tails join
     to one rainbow, then the pictures are slung out in front of the podium, one after the other. */
  FX.addShow({
    name: 'picture-orbit',
    sfx: 'whooshes',
    time: 5,
    make(c) {
      const s = c.s,
        room = span(side(c), 0.66, 1.25),
        n = room > 0.6 ? 11 : 8,
        wide = Math.min((side(c) - 0.13) / 0.87, 1.2),
        GO = 3.15,
        OUT = 2.05,
        FLY = 0.6;
      // the nearest place of the ring is in front of the podium, under the chin of the big picture; the farthest one above its head
      const front = lerp(0.64, 0.475, room),
        back = -Math.min(lerp(0.78, 0.56, room), top(c) - 0.16),
        high = (front - back) / 1.9,
        mid = front - high * 1.333;
      const fast = 1.1 + 0.39 * GO * GO,
        spin = (t) => (t < GO ? 1.1 * t + 0.13 * t ** 3 - 1.3 * Math.exp(-3 * t) : spin(GO - 1e-6) + fast * (t - GO));
      const list = cast(c, n, (i) => {
        // `go`: the moment when it comes by the place where it is slung out
        const a = (i / n) * TAU + spin(GO),
          go = GO + ((((OUT - a) % TAU) + TAU) % TAU) / fast;
        return { go, a0: (i / n) * TAU, beat: rand(0, TAU), lean: rand(0.05, 0.14) * pick([-1, 1]), up: rand(0.25, 1.1), sparks: null };
      });
      const dust = c.many(50, () => ({
        a: rand(0, TAU),
        r: rand(0.8, 1.2),
        size: rand(0.02, 0.045) * s,
        color: pick(['#fff', '#fff3b0', '#ffd23f']),
        w: rand(3, 6),
      }));
      const hello = burst(c, 26, c.x, c.y, s, { size: 0.12, from: s * 0.25 });
      c.sound('twirl', 1.7);
      c.sound('sparkle', GO);
      /** a place on the ring: angle, distance from the middle (1 = on the ring) -> screen x, y and how near it is */
      function at(t, a, r) {
        const roll = 0.17 * Math.sin(t * 1.9) * span(t, 0.3, 1.2),
          sa = Math.sin(a),
          k = 1 / (1.25 - 0.5 * sa),
          x = Math.cos(a) * wide * r * k;
        return [c.x + x * s, c.y + (mid * Math.min(1, r) + sa * high * r * k + x * roll) * s, k];
      }
      /** where one picture is at any moment: on the ring (open = how far the ring has grown), later on its way out to the left, up and towards us */
      const grow = (o, t) => ease.back(span(t, o.i * 0.03, 0.5 + o.i * 0.03));
      function where(o, t, open = 1) {
        if (t < o.go) return at(t, o.a0 + spin(t), open);
        const [x, y, k] = at(o.go, o.a0 + spin(o.go), 1),
          e = (t - o.go) / FLY,
          far = side(c) + 0.6;
        return [x - far * s * (0.75 * e + 0.25 * e * e), y - o.up * far * 0.55 * s * e * e - 0.1 * s * e, k * (1 + 0.45 * e)];
      }
      for (const o of list) {
        const [x, y] = where(o, o.go);
        o.sparks = burst(c, 6, x, y, s * 0.6, { size: 0.1, wait: o.go, a: -2.2, wide: 0.9, life: 0.8 });
      }
      return (g, t) => {
        const speed = t < GO ? 1.1 + 0.39 * t * t : fast,
          long = Math.min((TAU / n) * 1.15, 0.45 + speed * 0.14) / speed; // tails, in seconds
        pow(g, c.x, c.y, s * 1.05, t / 0.5, '#fff3b0', 16);
        const now = list
          .filter((o) => t < o.go + FLY)
          .map((o) => ({ o, p: where(o, t, grow(o, t)) }))
          .sort((a, b) => a.p[2] - b.p[2]);

        // the tails lie on the way that the picture has just come: broad behind it, pointed at the end
        for (const { o, p } of now) {
          const grown = span(t, 0.05 + o.i * 0.03, 0.5 + o.i * 0.03);
          if (!grown) continue;
          const way = row(15, (j) => where(o, t - (long * grown * j) / 14, grow(o, t))),
            edge = (j, w) => {
              const [x1, y1] = way[Math.max(0, j - 1)],
                [x2, y2] = way[Math.min(14, j + 1)],
                d = Math.hypot(x2 - x1, y2 - y1) || 1,
                q = w * (1 - j / 14) ** 0.8 * way[j][2] * s;
              return [way[j][0] - ((y2 - y1) / d) * q, way[j][1] + ((x2 - x1) / d) * q];
            };
          for (const [w, color] of [
            [0.066, K.shade(o.color, -0.28)],
            [0.052, o.color],
            [0.018, '#fff8dc'],
          ]) {
            g.fillStyle = color;
            g.beginPath();
            for (let j = 0; j < 15; j++) g.lineTo(...edge(j, w * grown));
            for (let j = 14; j >= 0; j--) g.lineTo(...edge(j, -w * grown));
            g.closePath();
            g.fill();
          }
          K.glow(g, p[0], p[1], s * 0.28 * p[2], o.color, 0.5 * grown);
        }
        const show = span(t, 0.2, 0.7) * (1 - span(t, GO + 0.3, GO + 1));
        for (const d of dust) {
          const [x, y, k] = at(t, d.a + spin(t) * 0.7, d.r);
          glint(g, x, y, d.size * k * show * (0.7 + 0.5 * Math.sin(t * d.w + d.a * 9)), t + d.a, d.color);
        }
        drawBurst(g, hello, t);
        for (const o of list) drawBurst(g, o.sparks, t);

        for (const { o, p } of now) {
          const bob = Math.sin(t * 6.5 + o.beat),
            out = span(t, o.go, o.go + FLY),
            size = s * 0.285 * p[2] ** 0.8 * ease.back(span(t, o.i * 0.03, 0.4 + o.i * 0.03));
          K.pic(g, o.im, p[0], p[1] - Math.abs(bob) * s * 0.025 * p[2], size, {
            rot: o.lean + bob * 0.13 + out * 0.5,
            sx: 1.03 - bob * bob * 0.06 + out * 0.1,
            sy: 0.97 + bob * bob * 0.06 - out * 0.06,
          });
        }
      };
    },
  });

  /* A night-blue galaxy opens around the big picture; out of its arms of star dust the pictures come whirling, bigger and bigger. */
  FX.addShow({
    name: 'picture-spiral',
    sfx: 'magic',
    time: 5,
    make(c) {
      const s = c.s,
        arms = pick([2, 3]),
        each = arms === 2 ? 13 : 9,
        ex = clamp(side(c) / 1.05, 0.72, 1.3),
        ey = clamp(top(c) / 0.85, 0.9, 1.25),
        far = 1.5,
        LIFE = 2.2,
        tint = K.shuffle(['#ff4fa0', '#2fd3f0', '#ffb81f']);
      const list = cast(c, arms * each, (i) => ({
        arm: i % arms,
        born: (Math.floor(i / arms) * 4.3) / each - 1.1 + (i % arms) * 0.05,
        lean: rand(-0.15, 0.15),
        beat: rand(0, TAU),
      }));
      const dust = c.many(150, (i) => {
        const wide = rand(-1, 1);
        return {
          arm: i % arms,
          k: rand(0, 1),
          off: wide * Math.abs(wide) * 0.6,
          size: rand(0.012, 0.03) * s * (i % 7 ? 1 : 1.9),
          color: i % 3 ? '#fff' : K.shade(tint[i % arms], 0.45),
          w: rand(3, 7),
        };
      });
      const clouds = row(arms * 16, (i) => ({ arm: i % arms, k: Math.floor(i / arms) / 16, off: rand(-0.06, 0.06) }));
      const night = art('night', 256, (q) => {
        // dark blue sky with a soft hole for the big picture
        const d = q.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (const [k, v] of [
          [0, 0],
          [0.27, 0],
          [0.4, 0.6],
          [0.55, 0.7],
          [0.75, 0.5],
          [0.9, 0.16],
          [1, 0],
        ])
          d.addColorStop(k, `rgba(38,20,104,${v})`);
        q.fillStyle = d;
        q.fillRect(-1, -1, 2, 2);
      });
      const hello = burst(c, 30, c.x, c.y, s * 1.1, { size: 0.11, from: s * 0.3 }),
        bye = burst(c, 44, c.x, c.y - s * 0.1, s * 1.7, { size: 0.12, wait: 3.5, a: -PI / 2, wide: 2.2, from: s * 0.4, life: 1.3 });
      c.sound('whooshes', 1.4);
      c.sound('harp', 3.45);
      const hurry = (t) => 1.1 * Math.max(0, t - 3.45) ** 2; // at the end everything rushes out
      /** a place in the galaxy: arm, how far out (0..1), how far beside the middle of the arm */
      function at(t, arm, k, off) {
        const r = 0.4 * (far / 0.4) ** k,
          q = clamp(k * 1.5),
          a = (arm / arms) * TAU + 2.2 * Math.log(r / 0.4) + 0.9 * t + hurry(t) * 0.35 + off;
        return [c.x + Math.cos(a) * r * lerp(1, ex, q) * s, c.y + above(Math.sin(a) * r * lerp(1, ey, q), 0.5) * s];
      }
      return (g, t) => {
        const open = ease.out(span(t, 0, 0.7)),
          go = span(t, 3.9, 4.85),
          glow = open * (1 - go),
          flow = t * 0.16 + hurry(t) * 0.3;
        g.save();
        g.globalAlpha = glow;
        g.translate(c.x, c.y);
        g.scale(1.6 * Math.max(1, ex) * (0.4 + 0.6 * open + go * 0.5), 0.4 + 0.6 * open + go * 0.5);
        g.drawImage(night, 0, 0, 256, 128, -s, -s * 1.25 * ey, s * 2, s * 1.25 * ey);
        g.drawImage(night, 0, 128, 256, 128, -s, 0, s * 2, s * 0.8);
        g.restore(); // flat below: the word stays bright
        for (const o of clouds) {
          const k = (o.k + flow * 0.7) % 1,
            [x, y] = at(t, o.arm, k, o.off);
          K.pic(g, mist(tint[o.arm]), x, y, s * (0.26 + 0.42 * k) * open, { alpha: 0.92 * glow * K.fade(k, 0.1, 0.2) });
        }
        for (const o of dust) {
          const k = (o.k + flow) % 1,
            [x, y] = at(t, o.arm, k, o.off),
            z = o.size * (0.7 + k) * (0.75 + 0.45 * Math.sin(t * o.w + o.k * 40)) * glow * K.fade(k, 0.1, 0.15);
          glint(g, x, y, z * 1.7, 0, o.color);
        }
        pow(g, c.x, c.y, s * 1.05, t / 0.5, '#fff3b0', 16);
        pow(g, c.x, c.y, s * 1.2, (t - 3.45) / 0.5, '#fff3b0', 18, 0.1, s * 0.5);
        drawBurst(g, hello, t);
        drawBurst(g, bye, t);
        for (const o of list) {
          const k = (t - o.born + hurry(t)) / LIFE;
          if (k <= 0 || k >= 1.1) continue;
          const [x, y] = at(t, o.arm, k, 0),
            bob = Math.sin(t * 7 + o.beat),
            size = s * lerp(0.13, 0.42, k) * ease.back(clamp(k * 5)) * ease.out(span(t, -0.1, 0.35)) * clamp((1.1 - k) * 8);
          K.glow(g, x, y, size * 0.95, tint[o.arm], 0.6);
          K.pic(g, o.im, x, y, size, { rot: o.lean + bob * 0.16, sx: 1 + bob * 0.03, sy: 1 - bob * 0.03 });
        }
      };
    },
  });

  /* A big candy heart draws itself around the big picture, the pictures walk along it. It thumps twice, swells up, trembles and
     bursts; every picture floats away on a glossy heart of its own. */
  FX.addShow({
    name: 'heart-burst',
    sfx: 'harp',
    time: 5,
    make(c) {
      const s = c.s,
        room = span(side(c), 0.66, 1.2),
        n = room > 0.5 ? 14 : 12,
        BIG = lerp(0.25, 0.28, room),
        BEATS = [1.5, 2.25],
        SWELL = 2.75,
        GO = 3.35,
        LAST = 5 - GO;
      const REDS = ['#ff3d63', '#ff6fa5', '#ff5a3c', '#ff8fc0', '#e8368f'];
      // the right half of the heart: notch, top, widest place, point (with two handles between them), once for narrow and once for wide screens.
      // It is so plump that the big picture fits inside, and its point ends in front of the podium.
      const SLIM = [
        [0, -0.66],
        [0.04, -0.86],
        [0.16, -0.95],
        [0.29, -0.95],
        [0.46, -0.95],
        [0.55, -0.68],
        [0.55, -0.3],
        [0.55, 0.15],
        [0.4, 0.4],
        [0, 0.68],
      ];
      const WIDE = [
        [0, -0.4],
        [0.05, -0.55],
        [0.24, -0.61],
        [0.46, -0.61],
        [0.76, -0.61],
        [0.94, -0.43],
        [0.94, -0.2],
        [0.94, 0.14],
        [0.38, 0.36],
        [0, 0.57],
      ];
      const H = SLIM.map(([x, y], i) => [lerp(x, WIDE[i][0], room), Math.max(lerp(y, WIDE[i][1], room), 0.1 - top(c))]);
      const curve = (u) => {
        const i = Math.min(2, Math.floor(u * 3)),
          q = u * 3 - i,
          r = 1 - q,
          [a, b, d, e] = H.slice(i * 3, i * 3 + 4);
        return [0, 1].map((j) => r * r * r * a[j] + 3 * r * r * q * b[j] + 3 * r * q * q * d[j] + q * q * q * e[j]);
      };
      const half = row(61, (i) => curve(i / 60)),
        line = half.concat(
          half
            .slice(1, 60)
            .reverse()
            .map(([x, y]) => [-x, y]),
          [half[0]]
        ),
        way = [0]; // all around, 121 points
      for (let i = 1; i <= 120; i++) way.push(way[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      /** a place on the outline, k = 0 at the notch, then clockwise; in c.s from the middle of the big picture */
      const spot = (k) => {
        const w = (k - Math.floor(k)) * way[120];
        let i = 1;
        while (i < 120 && way[i] < w) i++;
        const q = (w - way[i - 1]) / (way[i] - way[i - 1] || 1);
        return [lerp(line[i - 1][0], line[i][0], q), lerp(line[i - 1][1], line[i][1], q)];
      };

      const list = cast(c, n, (i) => ({ red: heart(REDS[i % REDS.length]), beat: rand(0, TAU), wait: rand(0, 0.12) }));
      /** how far they have walked: slowly to the left over the top, with a jump at every thump */
      const walk = (t) => -0.035 * t - BEATS.reduce((sum, b) => sum + (0.5 / n) * ease.sine(span(t, b, b + 0.4)), 0) - 0.02 * Math.max(0, t - SWELL);
      for (const o of list) {
        // where it is at the bang, and the free place at the side where it floats up
        const [x, y] = spot((o.i + 0.5) / n + walk(GO)),
          d = x < 0 ? -1 : 1;
        o.x = x;
        o.y = y;
        if (y > 0) o.wait += 0.22 * (1 - span(Math.abs(x), 0, 0.4)); // the lowest ones follow a little later
        o.to = d * clamp(Math.abs(x) * lerp(1.1, 1.45, room), y > -0.4 ? lerp(0.5, 0.56 + Math.abs(x) * 0.6, room) : 0, side(c) - 0.15);
      }
      const puffs = BEATS.map((b) =>
        row(18, (i) => {
          const [x, y] = spot(i / 18),
            d = Math.hypot(x, y),
            v = rand(0.3, 0.6);
          return {
            x: c.x + x * s,
            y: c.y + y * s,
            dx: (x / d) * v * s,
            dy: Math.min(0.05, y / d) * v * s,
            wait: b + 0.06,
            life: rand(0.6, 0.85),
            fall: -0.1 * s,
            im: heart(pick(REDS)),
            size: rand(0.08, 0.13) * s,
            rot: rand(-0.4, 0.4),
            turn: rand(-1, 1),
          };
        })
      );
      const bang = c.many(60, (i) => {
        const [x, y] = spot(i / 60),
          d = Math.hypot(x, y),
          v = rand(0.25, 1.1);
        return {
          x: c.x + x * s,
          y: c.y + y * s,
          dx: (x / d) * v * s,
          dy: ((y / d) * 0.7 - 0.25) * v * s,
          wait: GO,
          life: rand(0.8, 1.3),
          fall: 0.35 * s,
          im: heart(pick(REDS)),
          size: rand(0.08, 0.17) * s,
          rot: rand(-0.5, 0.5),
          turn: rand(-3, 3),
        };
      });
      const hello = burst(c, 20, c.x, c.y, s, { size: 0.12, from: s * 0.3, art: heart, colors: REDS });
      c.sound('boom', BEATS[0]);
      c.sound('boom', BEATS[1]);
      c.sound('booms', GO);
      const low = H[9][1],
        tall = (y, big) => 0.1 + (y - 0.1) * (1 + (big - 1) * (y > 0.1 ? 0.6 : lerp(1, 0.7, room))); // it grows less downwards, there stands the word
      /** the outline as a path, from the notch down on both sides; part = how much of it, big = its size (the point stays above the word) */
      function outline(g, part, big, dx = 0, dy = 0) {
        g.beginPath();
        const last = 60 * part,
          end = Math.floor(last),
          to = ([x, y]) => g.lineTo(c.x + (x * big + dx) * s, c.y + (tall(y, big) + dy) * s);
        for (let i = -end; i <= end; i++) to(line[(i + 120) % 120]);
        if (part === 1) g.closePath();
      }
      return (g, t) => {
        // the heartbeat: take a breath, thump, swing out ... then it swells and trembles
        let big = 1;
        for (const b of BEATS) {
          const k = t - b;
          if (k > -0.16 && k < 0.6) big += pose(k, [-0.16, 0], [0, -0.06], [0.1, 0.11, ease.out], [0.32, -0.025], [0.6, 0]);
        }
        const swell = span(t, SWELL, GO);
        big += 0.1 * swell * swell + 0.012 * swell * Math.sin(t * 55);
        const grown = ease.sine(span(t, 0, 0.8)),
          e = t - GO;
        pow(g, c.x, c.y, s, t / 0.5, '#ffb3cf', 16);
        drawBurst(g, hello, t);
        for (const b of BEATS)
          for (const late of [0, 0.13]) {
            // every thump sends two echoes of the heart
            const k = (t - b - 0.05 - late) / 0.5;
            if (k <= 0 || k >= 1) continue;
            outline(g, 1, 1.06 + 0.3 * ease.out(k));
            g.globalAlpha = clamp((1 - k) * 2.5);
            g.strokeStyle = late ? '#ffd0e2' : '#ff86b4';
            g.lineWidth = s * 0.075 * (1 - k * 0.7);
            g.stroke();
            g.globalAlpha = 1;
          }
        if (e < 0) {
          // the candy: dark rim, pink, white stripes that run along, a gleam
          g.save();
          const wide = 1 + 0.35 * swell * swell;
          outline(g, grown, big, -0.008, 0.01);
          g.strokeStyle = '#a80f45';
          g.lineWidth = 0.128 * wide * s;
          g.stroke();
          outline(g, grown, big);
          g.strokeStyle = '#ff3d6e';
          g.lineWidth = 0.1 * wide * s;
          g.stroke();
          g.lineCap = 'butt';
          g.setLineDash([0.06 * s, 0.11 * s]);
          g.lineDashOffset = t * 0.22 * s;
          g.strokeStyle = '#ffe3ec';
          g.stroke();
          g.setLineDash([]);
          g.lineCap = 'round';
          outline(g, grown, big, 0.014, -0.02);
          g.strokeStyle = 'rgba(255,255,255,.6)';
          g.lineWidth = 0.018 * s;
          g.stroke();
          g.restore();
        }
        for (const p of puffs) drawBurst(g, p, t);
        if (e > 0) {
          pow(g, c.x, c.y, s * 1.5, e / 0.5, '#fff0c2', 20, 0, s * 0.52);
          drawBurst(g, bang, t);
        }
        for (const o of list) {
          const sway = Math.sin(t * 5 + o.beat);
          if (e < 0) {
            // they pop up when the end of the candy has come by, and walk
            const k0 = (o.i + 0.5) / n,
              near = Math.min(k0, 1 - k0) * 2,
              born = (Math.acos(1 - 2 * near * 0.98) / PI) * 0.8,
              k = span(t, born, born + 0.35);
            if (k <= 0) continue;
            const [x, y] = spot(k0 + walk(t)),
              hop = BEATS.reduce((sum, b) => sum + Math.sin(span(t, b + 0.02, b + 0.4) * PI), 0),
              step = Math.abs(Math.sin(t * 7 + o.beat)) * 0.018,
              land = BEATS.reduce((sum, b) => sum + Math.sin(span(t, b + 0.4, b + 0.58) * PI), 0);
            const size = BIG * (1 - 0.15 * span(y, 0.25, low)) * ease.back(k);
            K.pic(g, o.im, c.x + x * big * s, c.y + (tall(y, big) - 0.03 - step - hop * 0.07) * s, size * s, {
              rot: sway * 0.12 + (1 - k) * 0.8,
              sx: 1 - hop * 0.06 + land * 0.12,
              sy: 1 + hop * 0.08 - land * 0.12,
            });
            continue;
          }
          const f = Math.max(0, e - o.wait),
            out = ease.out(span(e, 0, 0.7)),
            rise = 0.12 * f + (top(c) + 0.95) * (f / (LAST - o.wait - 0.12)) ** 2.2; // on a heart of its own: out to the side and up
          const x = c.x + (lerp(o.x, o.to, out) + Math.sin(f * 4 + o.beat) * 0.03 * out) * s,
            y = c.y + (o.y - 0.03 - rise) * s,
            rot = Math.sin(f * 4 + o.beat + 1) * 0.16,
            z = BIG * s * (1 + 0.12 * Math.sin(span(e, 0, 0.3) * PI));
          K.pic(g, o.red, x, y - 0.01 * s, z * 1.75 * ease.back(span(e, -0.06, 0.28)), { rot });
          K.pic(g, o.im, x, y, z, { rot });
        }
      };
    },
  });

  /* The pictures turn in a kaleidoscope of coloured petals and glass, which opens and closes like a flower and blooms away. */
  FX.addShow({
    name: 'kaleido-pictures',
    sfx: 'musicbox',
    time: 5,
    make(c) {
      const s = c.s,
        N = 8,
        STEP = TAU / N,
        GO = 3.95,
        set = pick([
          ['#ff4d6d', '#ffc21f', '#2fc7e8', '#8a5bff'],
          ['#8a5bff', '#ff7ac6', '#ffc21f', '#23c2a2'],
          ['#ff8c1a', '#2f9bff', '#ff5fa8', '#5fd968'],
        ]);
      const inner = cast(c, N, () => ({ beat: rand(0, TAU) })),
        outer = cast(c, N, (i) => ({ im: sticker(c.pics[(i + 1) % c.pics.length]) }));
      // the bits of glass: every one is shown 16 times, mirrored and turned, that makes the pattern
      const glass = c.many(4, (i) => ({
        r: [0.57, 0.76, 0.86, 1.04][i],
        wr: rand(0.02, 0.04),
        a: [0.28, 0.13, 0.36, 0.22][i] * STEP,
        wa: rand(0.05, 0.12) * STEP,
        f: rand(1.4, 2.6),
        b: rand(0, TAU),
        size: [0.036, 0.042, 0.05, 0.048][i],
        n: [24, 3, 4, 24][i],
        color: set[(i + 1) % 4],
        spin: rand(-3, 3),
      }));
      const hello = burst(c, 24, c.x, c.y, s, { size: 0.11, from: s * 0.3 }),
        bye = burst(c, 44, c.x, c.y - s * 0.1, s * 1.6, { size: 0.12, wait: GO, a: -PI / 2, wide: 2.2, from: s * 0.5, life: 1 });
      c.sound('twirl', 1.7);
      c.sound('sparkle', 3.1);
      c.sound('whoosh', GO);
      const steps = (t) => STEP * (0.35 * t + [0.9, 1.7, 2.5, 3.2].reduce((sum, b) => sum + 0.75 * ease.back(span(t, b, b + 0.55)), 0)); // it turns on in jerks
      const P = (a, r, most = 0.58) => [c.x + Math.cos(a) * r * s, c.y + above(Math.sin(a) * r, most) * s];
      /** at the end the lower ones go first, so that nothing slides over the word */
      const stay = (a, go) => 1 - span(go, 0, 0.4) * clamp(Math.sin(a) * 2 + 0.4);
      /** a wreath of petals: from r1 to r2, w = half the width as an angle */
      function petals(g, go, turn, r1, r2, w, color) {
        if (r2 <= r1 || w <= 0) return;
        const shape = (part, from, to) => {
          g.beginPath();
          for (let i = 0; i < N; i++) {
            const a = i * STEP + turn,
              m = lerp(from, to, 0.62),
              k = part * stay(a, go);
            if (k < 0.1) continue;
            g.moveTo(...P(a, from));
            g.bezierCurveTo(...P(a - w * k * 1.1, lerp(from, to, 0.25)), ...P(a - w * k * 1.35, m), ...P(a, to));
            g.bezierCurveTo(...P(a + w * k * 1.35, m), ...P(a + w * k * 1.1, lerp(from, to, 0.25)), ...P(a, from));
            g.closePath();
          }
        };
        shape(1, r1, r2);
        g.fillStyle = K.shade(color, -0.3);
        g.fill();
        shape(0.86, r1, r2 - 0.022);
        g.fillStyle = color;
        g.fill();
        shape(0.42, lerp(r1, r2, 0.1), lerp(r1, r2, 0.86));
        g.fillStyle = K.shade(color, 0.4);
        g.fill();
      }
      return (g, t) => {
        const open = pose(
          t,
          [0, 0.15],
          [0.55, 1.12, ease.out],
          [0.8, 1],
          [1.5, 0.42],
          [2.15, 1.12],
          [2.35, 1.02],
          [2.9, 0.42],
          [3.45, 1.22],
          [3.75, 1.12],
          [GO, 0.95]
        );
        const go = span(t, GO, GO + 0.85),
          away = go * go * 1.7,
          turn = steps(t) + go * go * 1.2,
          thin = 1 - ease.sine(span(go, 0.25, 1)),
          start = 0.45 + away;
        pow(g, c.x, c.y, s, t / 0.5, '#fff3b0', 16);
        drawBurst(g, hello, t);
        petals(g, go, turn * 0.6 + STEP / 2, start, 0.62 + 0.56 * open + away, STEP * 0.56 * thin, set[3]);
        petals(g, go, turn * 0.6, start, 0.58 + 0.44 * open + away, STEP * 0.54 * thin, set[2]);
        petals(g, go, -turn * 0.5 + STEP / 2, start, 0.52 + 0.33 * open + away, STEP * 0.5 * thin, set[1]);
        petals(g, go, -turn * 0.5, start, 0.5 + 0.2 * open + away, STEP * 0.46 * thin, set[0]);
        for (const o of glass) {
          const r = 0.5 + (o.r - 0.5) * open + o.wr * Math.sin(t * o.f + o.b) + away,
            a = o.a + o.wa * Math.sin(t * o.f * 0.8 + o.b * 2),
            z = o.size * (0.55 + 0.45 * open) * thin * span(t, 0.15, 0.6);
          for (const [k, color] of [
            [1.28, '#fffdf0'],
            [1, o.color],
            [0.42, K.shade(o.color, 0.6)],
          ]) {
            g.beginPath();
            for (let i = 0; i < N * 2; i++) {
              const d = i % 2 ? -1 : 1,
                b = (i >> 1) * STEP + turn * 0.6 + d * a,
                [x, y] = P(b, r),
                f = b + d * o.spin * t,
                big = z * k * s * stay(b, go);
              for (let j = 0; j < o.n; j++) {
                const q = f + (j / o.n) * TAU,
                  X = x + Math.cos(q) * big,
                  y1 = y + Math.sin(q) * big;
                if (j) g.lineTo(X, y1);
                else g.moveTo(X, y1);
              }
              g.closePath();
            }
            g.fillStyle = color;
            g.fill();
          }
        }
        drawBurst(g, bye, t);
        const show = ease.back(span(t, 0.08, 0.55)) * (1 - ease.in(span(go, 0.5, 1)));
        for (const o of outer) {
          const a = o.i * STEP + turn * 0.6 + STEP / 2 - PI / 2,
            [x, y] = P(a, 0.55 + 0.43 * open + away * 1.1, 0.5),
            low = 1 - 0.35 * clamp(Math.sin(a));
          K.pic(g, o.im, x, y, s * 0.24 * (0.55 + 0.45 * open) * show * low * stay(a, go), { rot: Math.sin(a + PI / 2) * 0.45 * low });
        }
        for (const o of inner) {
          const a = o.i * STEP - turn * 0.5 - PI / 2,
            [x, y] = P(a, 0.5 + 0.17 * open + away * 1.2, 0.46),
            low = 1 - 0.2 * clamp(Math.sin(a)),
            bob = Math.sin(t * 6 + o.beat) * 0.04;
          K.pic(g, o.im, x, y, s * 0.29 * (0.62 + 0.38 * open) * show * low * stay(a, go), {
            rot: Math.sin(a + PI / 2) * 0.45 * low + bob * 2,
            sx: 1 + bob,
            sy: 1 - bob,
          });
        }
      };
    },
  });

  /* A fairground wheel rolls in and turns around the big picture. The pictures ride in swinging gondolas; whoever is on top waves in a shower of sparks. */
  const tub = (color) =>
    art('tub' + color, 192, (q) => {
      const body = () => {
        q.beginPath();
        q.moveTo(-0.86, -0.42);
        q.lineTo(0.86, -0.42);
        q.bezierCurveTo(0.84, 0.4, 0.5, 0.6, 0, 0.6);
        q.bezierCurveTo(-0.5, 0.6, -0.84, 0.4, -0.86, -0.42);
        q.closePath();
      };
      body();
      q.fillStyle = color;
      q.fill();
      q.save();
      q.clip();
      q.fillStyle = '#fff6df';
      for (const x of [-0.62, 0, 0.62]) {
        q.beginPath();
        q.moveTo(x - 0.15, -0.5);
        q.lineTo(x + 0.15, -0.5);
        q.lineTo(x * 0.7 + 0.1, 0.7);
        q.lineTo(x * 0.7 - 0.1, 0.7);
        q.fill();
      }
      const d = q.createLinearGradient(0.7, -0.4, -0.6, 0.6);
      d.addColorStop(0, 'rgba(255,255,255,.35)');
      d.addColorStop(0.45, 'rgba(255,255,255,0)');
      d.addColorStop(1, 'rgba(70,0,60,.45)');
      q.fillStyle = d;
      q.fillRect(-1, -1, 2, 2);
      q.restore();
      q.fillStyle = '#d98a12';
      K.box(q, -0.97, -0.58, 1.94, 0.28, 0.14);
      q.fill();
      q.fillStyle = '#ffd34d';
      K.box(q, -0.95, -0.58, 1.9, 0.2, 0.1);
      q.fill();
    });
  FX.addShow({
    name: 'ferris-wheel',
    sfx: 'march',
    time: 5.1,
    make(c) {
      const s = c.s,
        N = 8,
        R = Math.min(0.565, side(c) - 0.11),
        mid = -0.075,
        far = side(c),
        GO = 4.15,
        HIGH = 3.1;
      const riders = cast(c, N, (i) => ({ color: TOYS[i], sway: rand(0, TAU), wave: 0, top: -9 })),
        bulbs = 24,
        LAMPS = ['#ffd23f', '#ff5a7d', '#5fe0ff', '#8df06a'];
      const showers = row(12, () => ({
        at: 99,
        list: burst(c, 14, 0, 0, s * 0.42, { size: 0.085, a: -PI / 2, wide: 1.5, fall: 0.4, life: 0.95, colors: ['#ffd23f', '#fff0a0', '#ff9d2e'] }),
      }));
      const high = burst(c, 60, c.x, c.y + mid * s, s * 1.25, {
        size: 0.11,
        wait: HIGH,
        a: -PI / 2,
        wide: 2.3,
        from: s * (R + 0.05),
        life: 1.25,
        fall: 0.35,
      });
      c.sound('musicbox', 0.9);
      c.sound('sparkle', HIGH);
      c.sound('whoosh', GO);
      /** where the wheel is (0 = around the big picture): it rolls in from the right and later away to the left */
      const roll = (t) =>
        pose(
          t,
          [0, Math.min(far + 0.35, 1.75)],
          [0.62, -0.07, ease.out],
          [0.85, 0.02],
          [1, 0],
          [GO, 0],
          [GO + 0.18, 0.06],
          [5, -far - 1, (k) => k * k]
        );
      const turn = (t) => {
        const k = clamp(t - 0.7, 0, 9);
        return roll(t) / R - 0.95 * k - 0.075 * k * k * k * clamp(1.4 - k * 0.16);
      }; // it rolls without sliding, then turns by itself
      let before = turn(0);
      return (g, t) => {
        const dx = roll(t),
          a0 = turn(t),
          X = c.x + dx * s,
          Y = c.y + mid * s,
          speed = Math.min(0.2, Math.abs(a0 - before) * 3),
          stand = ease.back(span(t, 0.7, 1.05)) * (1 - ease.in(span(t, GO - 0.25, GO)));
        before = a0;
        const place = (a, r) => [X + Math.cos(a) * r * s, Y + Math.sin(a) * r * s];
        g.fillStyle = 'rgba(60,18,6,.28)';
        g.beginPath();
        g.ellipse(X, c.floor, s * 0.42, s * 0.035, 0, 0, TAU);
        g.fill();

        // two strings of lamps from the top of the wheel to the curtains
        const string = span(t, 0.55, 1.1) * (1 - span(t, GO - 0.1, GO + 0.3));
        if (string > 0)
          for (const d of [-1, 1]) {
            const x2 = c.x + d * (far + 0.02) * s,
              y1 = Y - (R + 0.02) * s,
              y2 = c.y - s * 0.42,
              xm = lerp(X, x2, 0.55),
              ym = Math.max(y1, y2) + s * (0.14 + 0.02 * Math.sin(t * 3 + d));
            const on = (k) => [(1 - k) ** 2 * X + 2 * k * (1 - k) * xm + k * k * x2, (1 - k) ** 2 * y1 + 2 * k * (1 - k) * ym + k * k * y2],
              m = Math.max(3, Math.round(far * 7));
            g.strokeStyle = '#7a3b12';
            g.lineWidth = s * 0.009;
            g.beginPath();
            for (let i = 0; i <= 14; i++) g.lineTo(...on((i / 14) * string));
            g.stroke();
            for (let i = 1; i <= m; i++) {
              const [x, y] = on(((i - 0.3) / m) * string),
                color = LAMPS[i % 4],
                z = 0.8 + 0.25 * Math.sin(t * 5 - i * 1.3);
              K.glow(g, x, y + s * 0.02, s * 0.1 * z, color, 0.8);
              K.ball(g, x, y + s * 0.022, s * 0.026, color);
            }
          }
        // the legs behind the wheel
        if (stand > 0)
          for (const d of [-1, 1])
            for (const [w, color] of [
              [0.05, '#8f1233'],
              [0.034, '#f0475f'],
              [0.01, '#ffb3b3'],
            ]) {
              g.strokeStyle = color;
              g.lineWidth = s * w;
              g.beginPath();
              g.moveTo(X + d * 0.36 * s, Y + 0.3 * s);
              g.lineTo(X + d * lerp(0.36, Math.min(0.74, far - 0.06), stand) * s, lerp(Y + 0.3 * s, c.floor, stand));
              g.stroke();
            }
        // the wheel: two rims with a zigzag between them
        g.beginPath();
        for (let i = 0; i <= 48; i++) g.lineTo(...place(a0 + (i / 48) * TAU, i % 2 ? R : R - 0.085));
        g.strokeStyle = '#a8480c';
        g.lineWidth = s * 0.02;
        g.stroke();
        g.strokeStyle = '#ffc93c';
        g.lineWidth = s * 0.012;
        g.stroke();
        for (const [r, w, color] of [
          [R - 0.09, 0.034, '#8f1233'],
          [R - 0.09, 0.022, '#ff4d6d'],
          [R, 0.052, '#a8480c'],
          [R, 0.038, '#ffb21f'],
          [R + 0.006, 0.012, '#fff0b0'],
        ]) {
          g.strokeStyle = color;
          g.lineWidth = w * s;
          K.circle(g, X, Y, r * s);
          g.stroke();
        }
        for (let i = 0; i < bulbs; i++) {
          // the light runs around the rim
          const [x, y] = place(a0 + ((i + 0.5) / bulbs) * TAU, R),
            k = Math.max(0, Math.sin((i / bulbs) * TAU * 3 + t * 7)) ** 2,
            color = LAMPS[i % 4];
          K.ball(g, x, y, s * (0.024 + 0.006 * k), color);
          K.glow(g, x, y, s * (0.07 + 0.08 * k), color, 0.35 + 0.65 * k);
        }
        // sparks
        for (const o of showers) if (t > o.at) drawBurst(g, o.list, t - o.at, X, Y - (R + 0.06) * s);
        drawBurst(g, high, t);

        // the gondolas hang straight and swing
        for (const o of riders) {
          const a = a0 + (o.i / N) * TAU - PI / 2,
            up = -Math.sin(a),
            [x, y] = place(a, R),
            last = o.was;
          o.was = Math.cos(a);
          if (up > 0.7 && last > 0 && o.was <= 0 && t > 0.6 && t < GO) {
            o.top = t;
            const next = showers.find((q) => q.at > t);
            if (next) next.at = t;
          } // just passed the top
          const in1 = ease.back(span(t, 0.02 * o.i, 0.3 + 0.02 * o.i));
          if (in1 <= 0) continue;
          const swing =
              0.13 * Math.sin(t * 4.2 + o.sway) + 0.5 * Math.exp(-Math.max(0, t - 0.6) * 2.2) * Math.sin(Math.max(0, t - 0.6) * 7) + speed * 0.6,
            joy = Math.max(clamp((up - 0.55) * 2.4), span(t, HIGH - 0.1, HIGH) * (1 - span(t, HIGH + 0.8, HIGH + 1))),
            hop = Math.abs(Math.sin(t * 7 + o.i)) * joy;
          const z = s * in1,
            flag = Math.sin(t * 9 + o.i) * 0.02;
          g.save();
          g.translate(x, y - 0.15 * z);
          g.rotate(swing);
          g.fillStyle = o.color;
          g.beginPath();
          g.moveTo(0, -0.085 * z);
          g.quadraticCurveTo(0.05 * z, (-0.1 + flag) * z, 0.1 * z, (-0.05 + flag) * z);
          g.quadraticCurveTo(0.05 * z, (-0.05 - flag) * z, 0, -0.025 * z);
          g.fill();
          for (const [w, color] of [
            [0.026, '#a8480c'],
            [0.015, '#ffd34d'],
          ]) {
            // the handle, with a little flag
            g.strokeStyle = color;
            g.lineWidth = w * z;
            g.beginPath();
            g.moveTo(0, -0.08 * z);
            g.lineTo(0, 0);
            g.moveTo(-0.115 * z, 0.23 * z);
            g.bezierCurveTo(-0.17 * z, 0.04 * z, -0.09 * z, 0, 0, 0);
            g.bezierCurveTo(0.09 * z, 0, 0.17 * z, 0.04 * z, 0.115 * z, 0.23 * z);
            g.stroke();
          }
          K.pic(g, o.im, 0, (0.145 - hop * 0.045) * z, 0.27 * z, {
            rot: Math.sin(t * 9 + o.i) * (0.05 + 0.24 * joy),
            sx: 1 - hop * 0.05,
            sy: 1 + hop * 0.05,
          });
          K.pic(g, tub(o.color), 0, 0.255 * z, 0.25 * z, { sx: 1, sy: 0.8 });
          K.ball(g, 0, 0, 0.022 * z, '#ffd23f');
          g.restore();
        }
      };
    },
  });
})();

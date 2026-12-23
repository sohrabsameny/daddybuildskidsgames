/*
 * On the stage: 5 finale shows with things that stand, roll and jump on the boards.
 * The actors are copies of the word's own pictures.
 *
 * On top are the small helpers they share:
 *   cast()      the pictures of the word as actors; BOX knows which ones do not fill their square
 *   body()      draws one actor standing on his feet: squashed, leaning or turning a somersault
 *   hop()       one hop: how high, how squashed
 *   art()       paints a thing once, afterwards it is as cheap as a picture
 *   toss()      throws confetti, bits() lets it flutter down
 *   ribbon()    a curly paper streamer, flag() a waving flag, dust() puffs on the floor, pow() a cartoon "pop!"
 *   crowd()     a row of pictures that watches and cheers (upright phones have a free strip of floor for it below the word)
 */
(function () {
  'use strict';

  const { TAU, clamp, rand, pick, span, lerp, ease } = K;
  const TOY = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#5fd968', '#2fd3e8', '#4f9dff', '#ff7ac6', '#a974ff'];
  const LETTERS = ['#FF6B52', '#35AEF3', '#62C844', '#FF78A8', '#3FCCAC'];
  const RED = '#f0304f',
    CREAM = '#fff3d6',
    GOLD = '#ffb52e',
    PLUM = '#5b1a48';

  /* ---------------------------------------------------------------- actors */

  /** pictures that do not fill their square: where their upper and lower edge is (0 = top, 1 = bottom) */
  const BOX = {};
  `articulated-lorry .19 .91, automobile .31 .91, bear .15 .93, bed .31 .93, billed-cap .20 .78, brain .13 .91, bullet-train .22 .94,
   bus .25 .94, cat-face .15 .94, chequered-flag .13 .87, cloud-with-rain .06 .85, cloud .22 .78, coat .21 .94, crab .16 .94,
   crescent-moon .15 .94, crown .18 .89, delivery-truck .22 .94, dog-face .13 .94, dog .11 .90, evergreen-tree .20 .94, fish .18 .94,
   foot .31 .94, front-facing-baby-chick .16 .94, goat .09 .90, hiking-boot .27 .93, hippopotamus .21 .78, koala .10 .88,
   mans-shoe .53 .94, minibus .35 .94, mouth .25 .87, oncoming-automobile .31 .91, oncoming-taxi .28 .94, onion .08 .89,
   open-book .25 .96, otter .16 .94, panda .15 .93, passenger-ship .16 .94, pickup-truck .35 .94, pig-face .16 .94, pig .27 .92,
   racing-car .60 .94, radio .14 .93, red-heart .16 .92, seal .25 .91, sled .34 .91, sparkling-heart .17 .93, speedboat .40 .94,
   sport-utility-vehicle .22 .94, sushi .19 .94, t-shirt .28 .93, taco .31 .93, taxi .26 .92, tent .17 .93, tiger .25 .94, tooth .11 .89,
   trolleybus .18 .95, tropical-fish .22 .94, womans-hat .31 .93, world-map .11 .89`
    .split(',')
    .forEach((line) => {
      const [name, top, foot] = line.trim().split(' ');
      BOX[name] = [+top, +foot];
    });

  /** the pictures of the word as actors: k = how much a flat one is enlarged, h = its height, mid = its middle (all as part of its size) */
  function cast(c) {
    const all = c.pics.map((img) => {
      const [top, foot] = BOX[(/([^/]+)\.\w+$/.exec(img.src) || [])[1]] || [0.07, 0.94],
        k = clamp(0.78 / (foot - top), 1, 1.3);
      return { img, k, h: (foot - top) * k, mid: ((foot + top) / 2 - 0.5) * k };
    });
    return (i) => all[i % all.length];
  }

  /** an actor with his feet at (x, y). o: sq = squash (0.2 = 20% flatter, below 0 = stretched), lean = tilt around the feet, spin = around the middle */
  function body(g, who, x, y, size, o = {}) {
    const sq = o.sq || 0,
      h = who.h * size;
    g.save();
    g.translate(x, y);
    if (o.lean) g.rotate(o.lean);
    g.scale(1 + sq * 0.7, 1 - sq);
    g.translate(0, -h / 2);
    if (o.spin) g.rotate(o.spin);
    K.pic(g, who.img, 0, -who.mid * size, size * who.k, { alpha: o.alpha });
    g.restore();
  }

  /** one hop, u = 0..1: first the landing with a squash, then up in the air. gives [height 0..1, squash] */
  const GROUND = 0.26;
  function hop(u, soft = 0.2) {
    if (u < GROUND) return [0, Math.sin((Math.PI * u) / GROUND) * soft];
    const v = (u - GROUND) / (1 - GROUND);
    return [4 * v * (1 - v), -0.45 * soft * Math.abs(1 - 2 * v)];
  }

  /** a soft shadow on the boards; it gets smaller when the thing is high up (lift in pixels) */
  function shadow(g, x, y, w, lift = 0, alpha = 0.32) {
    const k = 1 / (1 + lift / (w * 3.5));
    if (alpha <= 0) return;
    g.fillStyle = `rgba(50,14,8,${alpha * k})`;
    g.beginPath();
    g.ellipse(x, y, w * k, w * 0.2 * k, 0, 0, TAU);
    g.fill();
  }

  /* ----------------------------------------------------------- painted once */

  /** a picture that is painted only once, in coordinates from -1 to 1, and then drawn again and again with K.pic() */
  const pictures = new Map();
  function art(name, paint, px = 256) {
    let im = pictures.get(name);
    if (!im) {
      im = document.createElement('canvas');
      im.width = im.height = im.naturalWidth = px; // K.pic() looks at naturalWidth
      const q = im.getContext('2d');
      q.translate(px / 2, px / 2);
      q.scale(px / 2, px / 2);
      q.lineCap = q.lineJoin = 'round';
      paint(q);
      pictures.set(name, im);
    }
    return im;
  }
  /** lays light and shade over everything painted so far, from (x1, y1) to (x2, y2) */
  function shine(q, x1, y1, x2, y2, light = 0.45, dark = 0.38) {
    const d = q.createLinearGradient(x1, y1, x2, y2);
    d.addColorStop(0, `rgba(255,255,255,${light})`);
    d.addColorStop(0.45, 'rgba(255,255,255,0)');
    d.addColorStop(0.55, 'rgba(70,0,60,0)');
    d.addColorStop(1, `rgba(70,0,60,${dark})`);
    q.globalCompositeOperation = 'source-atop';
    q.fillStyle = d;
    q.fillRect(-1, -1, 2, 2);
    q.globalCompositeOperation = 'source-over';
  }

  /** a round white cloud: dust, steam, smoke of a toy cannon */
  const puff = (color = '#fffaf4', shade = '#dcc8f2') =>
    art(
      'puff' + color,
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
        q.fillStyle = shade;
        bumps(1, 0, 0);
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = color;
        bumps(0.9, 0.09, -0.12);
        q.globalCompositeOperation = 'source-over';
        shine(q, 0.5, -0.8, -0.4, 0.9, 0.4, 0.16);
      },
      128
    );
  const wheel = (color = '#ff4d6d') =>
    art(
      'wheel' + color,
      (q) => {
        for (const [paint, w] of [
          ['#c96a10', 0.26],
          ['#ffc845', 0.14],
        ]) {
          q.strokeStyle = paint;
          q.lineWidth = w;
          K.circle(q, 0, 0, 0.84);
          q.stroke();
          q.lineWidth = w * 0.8;
          q.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = (i * TAU) / 8,
              x = Math.cos(a) * 0.76,
              y = Math.sin(a) * 0.76;
            q.moveTo(-x, -y);
            q.lineTo(x, y);
          }
          q.stroke();
        }
        K.ball(q, 0, 0, 0.3, color);
      },
      128
    );
  /** a coloured music note */
  const note = (color) =>
    art(
      'note' + color,
      (q) => {
        q.fillStyle = q.strokeStyle = color;
        q.lineWidth = 0.17;
        q.beginPath();
        q.ellipse(-0.42, 0.62, 0.34, 0.25, -0.4, 0, TAU);
        q.ellipse(0.46, 0.44, 0.34, 0.25, -0.4, 0, TAU);
        q.fill();
        q.beginPath();
        q.moveTo(-0.18, 0.55);
        q.lineTo(-0.18, -0.52);
        q.lineTo(0.7, -0.74);
        q.lineTo(0.7, 0.36);
        q.stroke();
        q.lineWidth = 0.3;
        q.beginPath();
        q.moveTo(-0.12, -0.46);
        q.lineTo(0.64, -0.66);
        q.stroke();
        shine(q, 0.4, -0.8, -0.4, 0.8, 0.5, 0.3);
      },
      128
    );
  /** the big drum, seen from the side of its skin */
  const bigDrum = () =>
    art('bigDrum', (q) => {
      q.fillStyle = RED;
      q.beginPath();
      q.ellipse(0.16, 0, 0.8, 0.94, 0, 0, TAU);
      q.ellipse(-0.1, 0, 0.8, 0.94, 0, 0, TAU);
      q.fill();
      q.strokeStyle = CREAM;
      q.lineWidth = 0.05;
      q.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = -1.4 + i * 0.255,
          e = i % 2 ? 0.1 : 0.94;
        q.lineTo(-0.1 + (e + (i % 2 ? 0.86 : 0)) * 0.8 * Math.cos(a) + (i % 2 ? 0.1 : 0), Math.sin(a) * 0.93);
      }
      q.stroke();
      q.fillStyle = GOLD;
      q.beginPath();
      q.ellipse(-0.14, 0, 0.8, 0.94, 0, 0, TAU);
      q.fill();
      q.fillStyle = CREAM;
      q.beginPath();
      q.ellipse(-0.15, 0, 0.69, 0.82, 0, 0, TAU);
      q.fill();
      q.fillStyle = '#4f9dff';
      q.save();
      q.translate(-0.15, 0.02);
      q.scale(0.86, 1);
      K.star(q, 0, 0, 0.56, 5, 0.5);
      q.fill();
      q.restore();
      shine(q, 0.6, -0.9, -0.5, 0.9, 0.35, 0.3);
    });

  /* -------------------------------------------------------- paper and dust */

  /** n pieces of confetti from (x, y): a = direction (-90 degrees is up) plus or minus wide, at most `far` pixels; wait = seconds */
  function toss(c, n, x, y, { a = -Math.PI / 2, wide = 0.6, far = c.s, size = 3, wait = 0, fall = 26 } = {}) {
    return c.many(n, () => {
      const b = a + rand(-wide, wide),
        v = far * rand(0.3, 1),
        near = rand(0.75, 1.3);
      return {
        x,
        y,
        vx: Math.cos(b) * v,
        vy: Math.sin(b) * v,
        fall: fall * near * c.u,
        wait: wait + rand(0, 0.08),
        size: size * near * c.u,
        color: pick(TOY),
        kind: K.int(0, 3),
        turn: rand(0, TAU),
        roll: rand(-3, 3),
        flip: rand(5, 11),
        sway: rand(3, 6),
        last: rand(0, 0.35),
      };
    });
  }
  /** the confetti flies (the air brakes it), then it flutters down; everything is gone at the second `end` */
  function bits(g, list, t, end) {
    for (const o of list) {
      const s = t - o.wait,
        k = Math.min(1, s * 12, (end - o.last - t) * 4);
      if (s <= 0 || k <= 0) continue;
      const q = 1 - Math.exp(-2.8 * s),
        z = Math.sin(s * o.flip + o.turn),
        w = o.size * k;
      const x = o.x + o.vx * q + Math.sin(s * o.sway + o.turn) * w * Math.min(1, s),
        y = o.y + o.vy * q + o.fall * (s - q / 2.8),
        r = o.turn + o.roll * s;
      g.fillStyle = z > 0.55 ? K.shade(o.color, 0.4) : z < -0.2 ? K.shade(o.color, -0.2) : o.color;
      if (o.kind === 0) {
        g.beginPath();
        g.ellipse(x, y, w * 0.5, w * 0.5 * Math.max(0.15, Math.abs(z)), r, 0, TAU);
        g.fill();
        continue;
      }
      if (o.kind === 1) {
        K.star(g, x, y, w * 0.62, 5, 0.5, r);
        g.fill();
        continue;
      }
      const ux = Math.cos(r) * w * 0.55,
        uy = Math.sin(r) * w * 0.55,
        h = Math.max(0.12, Math.abs(z)) * 0.7,
        vx = -uy * h,
        vy = ux * h;
      g.beginPath();
      g.moveTo(x - ux - vx, y - uy - vy);
      g.lineTo(x + ux - vx, y + uy - vy);
      g.lineTo(x + ux + vx, y + uy + vy);
      g.lineTo(x - ux + vx, y - uy + vy);
      g.closePath();
      g.fill();
    }
  }

  /** a curly paper streamer along the line at(k), k = 0..1: `turns` windings with the radius R, w wide. first the back, then the front */
  function ribbon(g, at, turns, R, w, color, spin = 0) {
    const n = Math.floor(turns * 10),
      pts = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n),
        [X, Y] = at(i / n + 0.01),
        d = Math.hypot(X - x, Y - y) || 1,
        f = (i / 10) * TAU + spin,
        k = Math.min(1, i / 6);
      pts.push([
        x + ((-(Y - y) / d) * Math.cos(f) + ((X - x) / d) * Math.sin(f) * 0.5) * R * k,
        y + (((X - x) / d) * Math.cos(f) + ((Y - y) / d) * Math.sin(f) * 0.5) * R * k,
        Math.sin(f),
      ]);
    }
    for (const front of [false, true]) {
      g.beginPath();
      for (let i = 0; i < n; i++)
        if (pts[i][2] >= 0 === front) {
          g.moveTo(pts[i][0], pts[i][1]);
          g.lineTo(pts[i + 1][0], pts[i + 1][1]);
        }
      g.lineWidth = w;
      g.strokeStyle = front ? color : K.shade(color, -0.36);
      g.stroke();
    }
  }

  /** a flag on a pole: foot of the pole (x, y), length of the pole, lean in radians. It waves to the right, because everybody marches to the left */
  function flag(g, x, y, len, lean, t, colors) {
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    g.lineWidth = len * 0.045;
    g.strokeStyle = '#a5560f';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -len);
    g.stroke();
    g.lineWidth = len * 0.018;
    g.strokeStyle = '#ffd98a';
    g.beginPath();
    g.moveTo(len * 0.008, 0);
    g.lineTo(len * 0.008, -len);
    g.stroke();
    const w = len * 0.68,
      h = len * 0.42,
      top = -len * 0.96,
      wave = (k) => Math.sin(k * 5 - t * 11) * len * 0.055 * k;
    const cloth = (a, b, inset) => {
      // the part from a to b (0 = pole, 1 = tip); the end is cut like a swallow's tail
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const k = lerp(a, b, i / 8);
        g.lineTo(k * w, top + inset * h + wave(k));
      }
      if (b === 1) g.lineTo(0.74 * w, top + 0.5 * h + wave(0.74));
      for (let i = 8; i >= 0; i--) {
        const k = lerp(a, b, i / 8);
        g.lineTo(k * w, top + (1 - inset) * h + wave(k));
      }
      g.closePath();
    };
    g.fillStyle = colors[0];
    cloth(0, 1, 0);
    g.fill();
    g.fillStyle = colors[1];
    cloth(0, 0.14, 0);
    g.fill();
    g.fillStyle = CREAM;
    g.beginPath();
    for (const [k, q] of [
      [0.27, 0.27],
      [0.27, 0.73],
      [0.46, 0.5],
      [0.65, 0.25],
      [0.65, 0.75],
    ]) {
      const x = k * w,
        y = top + q * h + wave(k),
        r = 0.1 * h;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
    for (let i = 0; i < 6; i++) {
      // light and shade of the folds
      const a = Math.cos(((i + 0.5) / 8) * 5 - t * 11);
      g.fillStyle = a > 0 ? `rgba(255,255,255,${a * 0.3})` : `rgba(70,0,60,${-a * 0.24})`;
      cloth(i / 8, (i + 1) / 8, 0);
      g.fill();
    }
    K.ball(g, 0, -len, len * 0.055, GOLD);
    g.restore();
  }

  /** a few puffs on the floor that run apart, p = 0..1 */
  function dust(g, x, y, r, p, n = 4) {
    if (p <= 0 || p >= 1) return;
    const k = ease.out(p),
      z = Math.sin(Math.PI * Math.sqrt(p)) * r * 0.42;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * 2 - 1;
      K.pic(g, puff(), x + a * r * (0.5 + k), y - (1 - Math.abs(a)) * r * 0.3 * k - z * 0.4, z * (1.5 + 0.7 * Math.cos(i * 2.4)));
    }
  }

  /** a cartoon "pop!": a wreath of pointed rays that jumps outwards, p = 0..1 */
  function pow(g, x, y, r, p, color, n = 10, turn = 0) {
    if (p <= 0 || p >= 1) return;
    const a = r * (0.25 + 0.75 * ease.out(p)),
      b = r * (0.2 + 0.8 * ease.out(clamp(p * 1.6 - 0.45))),
      w = r * 0.12 * (1 - p);
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const f = turn + (i / n) * TAU,
        cf = Math.cos(f),
        sf = Math.sin(f),
        long = i % 2 ? 0.78 : 1;
      g.moveTo(x + cf * a * long, y + sf * a * long);
      g.lineTo(x + cf * b * long - sf * w, y + sf * b * long + cf * w);
      g.lineTo(x + cf * b * 0.85 * long, y + sf * b * 0.85 * long);
      g.lineTo(x + cf * b * long + sf * w, y + sf * b * long - cf * w);
      g.closePath();
    }
    g.fill();
  }

  /** upright phones have a second, nearer strip of floor below the word: the height where feet can stand there, or 0 */
  const nearFloor = (c) => (c.H - c.floor > 0.8 * c.s ? c.H - 0.17 * c.s : 0);

  /**
   * the audience on this near floor: n pictures hop in, bob along, cheer at the second `cheer` and dive away before `end`. Gives a function that draws them.
   * On other screens there is no room for it; with front = true it then stands in front of the podium and comes and goes through the wings.
   */
  function crowd(c, who, n, cheer, end, front) {
    const near = nearFloor(c),
      y = near || c.floor + 0.03 * c.s,
      room = near ? 0.94 * c.W : 1.2 * c.s,
      broad = Math.max(...Array.from({ length: n }, (_, i) => who(i + 1).k));
    const size = Math.min((near ? 0.36 : 0.24) * c.s, (1.04 * room) / n / broad); // wide pictures are drawn smaller, so that nobody stands in front of his neighbour
    const men = Array.from({ length: n }, (_, i) => ({
      who: who(i + 1),
      x: c.W / 2 + ((i + 0.5) / n - 0.5) * room,
      late: 0.05 + K.int(0, 3) * 0.07,
      beat: rand(0, 1),
    }));
    return (g, t) => {
      if (!near && !front) return;
      for (const o of men) {
        const come = span(t, o.late, o.late + 0.45),
          go = span(t, end - 0.95 + o.late, end - 0.35 + o.late);
        if (go >= 1) continue;
        const [up, sq] = hop((t * 1.9 + o.beat) % 1, 0.13),
          wild = Math.max(0, 1 - Math.abs(t - cheer - 0.35) / 0.6),
          dir = o.x < c.x ? -1 : 1;
        let lift = up * (0.12 + 0.3 * wild) * size,
          x = o.x;
        if (near) {
          const depth = c.H - y + size;
          lift += Math.sin(come * Math.PI) * 0.5 * size - ((1 - come) ** 2 + 2.6 * go * go - 1.6 * go) * depth;
        } // from below and back again
        else {
          lift += (Math.sin(come * Math.PI) + Math.abs(Math.sin(go * TAU))) * 0.9 * size;
          x += dir * (1 - come + go * go) * (c.W / 2 - Math.abs(o.x - c.x) + size);
        }
        shadow(g, x, y, 0.4 * size, Math.max(0, lift), near ? 0.3 * come * (1 - go) : 0.3);
        body(g, o.who, x, y - lift, size, { sq, lean: Math.sin(t * 6 + o.beat * 6) * 0.07 });
      }
    };
  }

  /* ----------------------------------------------------------------- shows */

  /* A marching band of pictures hops along from right to left, flags and the big drum in front; at the high point all of them jump at once. */
  FX.addShow({
    name: 'parade',
    sfx: 'march',
    time: 5,
    make(c) {
      const s = c.s,
        who = cast(c),
        BEAT = 0.5,
        UP = 2.78,
        AIR = 0.72,
        near = nearFloor(c); // UP: the second of the big jump
      c.sound('drums', 1.55);
      c.sound('claps', UP + 0.1);
      c.sound('march', UP + AIR);
      const TOOLS = ['flag', 'bigdrum', 'trumpet', 'flag', 'drum', 'bigdrum', 'flag', 'trumpet', 'drum', 'flag', 'trumpet'];
      const lane = (y, size, start, n) => {
        // one row of marchers
        const gap = size * 1.14,
          len = (n + 0.6) * gap,
          dash = 0.55 * s; // they storm in and then march on
        return {
          y,
          size,
          start,
          gap,
          dash,
          speed: (c.W + len - dash) / (4.75 - start),
          men: Array.from({ length: n }, (_, i) => ({
            who: who(i),
            tool: TOOLS[i % TOOLS.length],
            late: i * 0.022,
            wild: rand(-1, 1),
            colors: [TOY[(i * 3) % 8], TOY[(i * 3 + 4) % 8]],
          })),
        };
      };
      const lanes = [lane(c.floor + 0.02 * s, 0.33 * s, 0, 9)];
      if (near) lanes.push(lane(near, 0.36 * s, 0.25, 8));
      const paper = [
        ...toss(c, 26, c.W * 1.02, c.floor - 0.35 * s, { a: -2.5, wide: 0.5, far: 1.5 * s }),
        ...toss(c, 34, c.W * 0.08, c.floor - 0.1 * s, { a: -1.15, wide: 0.45, far: 1.7 * s, wait: UP, size: 3.6 }),
        ...toss(c, 34, c.W * 0.92, c.floor - 0.1 * s, { a: -1.99, wide: 0.45, far: 1.7 * s, wait: UP, size: 3.6 }),
      ];
      const top = Math.max(0.1 * c.H, c.y - 0.95 * s),
        streamers = Array.from({ length: 7 }, (_, i) => ({
          x: ((i + 0.5) / 7) * c.W * 1.15,
          y: top + rand(0, 0.16) * s,
          wait: 0.05 + (6 - i) * 0.14 + (i % 2) * 1.5,
          color: TOY[(i * 3) % 8],
          len: rand(0.5, 0.75) * s,
          wild: rand(0, TAU),
        }));
      const notes = Array.from({ length: 12 }, (_, i) => ({
        wait: 0.5 + i * 0.3,
        color: TOY[(i * 5) % 8],
        dx: rand(-0.05, 0.12) * s,
        wild: rand(0, TAU),
      }));

      return (g, t) => {
        for (const o of streamers) {
          // paper streamers fly over the band to the left
          const p = (t - o.wait) / 2.3;
          if (p <= 0 || p >= 1) continue;
          const go = ease.out(p),
            hx = lerp(c.W + 0.1 * s, o.x - 0.35 * s, go),
            hy = o.y + Math.sin(go * Math.PI) * -0.12 * s + p * p * 0.35 * s,
            len = o.len * Math.min(1, p * 5) * Math.min(1, (1 - p) * 4);
          ribbon(
            g,
            (k) => [hx + k * len, hy + Math.sin(k * 4 + t * 5 + o.wild) * 0.04 * s + k * k * len * 0.25],
            (7 * len) / o.len,
            0.035 * s,
            0.03 * s,
            o.color,
            t * 9
          );
        }
        for (const l of lanes) {
          const m = l.size,
            posOf = (time) => {
              // how far somebody has marched: a little push with every hop
              const b = time / BEAT,
                f = b - Math.floor(b);
              return l.dash * (1 - Math.exp(-3.5 * time)) + l.speed * (time * 0.55 + (Math.floor(b) + ease.sine(span(f, GROUND, 1))) * BEAT * 0.45);
            };
          for (let i = l.men.length - 1; i >= 0; i--) {
            const o = l.men[i],
              time = t - o.late,
              x = c.W + 0.42 * m + i * l.gap - posOf(Math.max(0, t - l.start - o.late) + 0.12);
            if (x < -m || x > c.W + m) continue;
            // the hop, and once the big jump: down on the knees, up, a landing with a deep squash
            let [up, sq] = hop((time / BEAT) % 1),
              lift = up * 0.2 * m,
              lean = Math.sin((time / BEAT) * Math.PI) * 0.07,
              spin = 0;
            const j = (time - UP) / AIR,
              side = clamp(Math.abs(x - c.x) / (0.75 * s)); // in front of the big picture they jump less high
            if (time > UP - 0.28 && j < 0) {
              lift = 0;
              sq = 0.3 * ease.out(span(time, UP - 0.28, UP - 0.1));
              lean = 0;
            } else if (j >= 0 && j < 1) {
              lift = 4 * j * (1 - j) * (l.y === near ? 0.45 : lerp(0.3, 1.5, side)) * m;
              sq = -0.2 * Math.abs(1 - 2 * j) ** 2;
              lean = 0;
              spin = Math.sin(j * TAU) * 0.3 * o.wild;
            } else if (j >= 1 && j < 1.36) {
              lift = 0;
              sq = 0.34 * Math.sin(Math.PI * span(j, 1, 1.36));
            }
            const y = l.y - lift,
              down = i % 2 ? 1 : -1;
            if (o.tool === 'bigdrum') {
              // the big drum rolls on two golden wheels
              const R = 0.52 * m,
                hit = Math.exp(-(((time / BEAT) * 2) % 1) * 5),
                by = l.y - lift * 0.8 - 0.13 * m;
              shadow(g, x, l.y, 0.55 * m, lift);
              K.pic(g, bigDrum(), x, by - R * 0.86, R * 2.1, { sx: 1 + hit * 0.05, sy: 1 - hit * 0.05 });
              for (const d of [-1, 1]) K.pic(g, wheel(), x + d * 0.3 * m, by, 0.32 * m, { rot: -x / (0.16 * m) });
              for (const d of [0, 1]) {
                // two drum sticks strike in turn
                const a = Math.max(0, Math.sin((time / BEAT + d / 2) * TAU + 0.6)),
                  px = x + (d ? 0.62 : 0.2) * m,
                  py = by - R * 1.95,
                  ex = x + (d ? 0.06 : -0.3) * m + a * 0.1 * m,
                  ey = by - R * 0.95 - a * 0.62 * m;
                g.lineWidth = 0.055 * m;
                g.strokeStyle = '#a5560f';
                g.beginPath();
                g.moveTo(px, py);
                g.lineTo(ex, ey);
                g.stroke();
                K.ball(g, ex, ey, 0.11 * m, '#ff8c1a');
              }
              continue;
            }
            shadow(g, x, l.y, 0.4 * m, lift);
            if (o.tool === 'flag')
              flag(g, x + 0.26 * m, y - 0.12 * m, (l.y === near ? 1.05 : 1.25) * m * (1 - sq * 0.3), 0.12 + lean + spin * 0.5, time, o.colors);
            body(g, o.who, x, y, m, { sq, lean, spin });
            if (o.tool === 'trumpet')
              K.sprite(g, 'trumpet', x - 0.36 * m, y - (0.42 - sq * 0.5) * m, 0.6 * m, { flip: true, rot: -lean * 2 - 0.1 * up + spin });
            if (o.tool === 'drum')
              K.sprite(g, 'drum', x - 0.32 * m, y - (0.2 + up * 0.06) * m, 0.58 * m * (1 + 0.06 * down * Math.sin((time / BEAT) * TAU)), {
                rot: -lean + spin,
              });
            if (j > 1) dust(g, x, l.y, 0.5 * m, (time - UP - AIR) / 0.4, 3);
          }
          for (const o of notes) {
            // coloured notes rise from the band
            const p = (t - o.wait - l.start) / 0.95;
            if (p <= 0 || p >= 1) continue;
            const x = clamp(c.W + 2.6 * l.gap - posOf(o.wait + 0.1) + ((o.wait * 10) % 3) * 2.4 * l.gap, 0.08 * c.W, 0.92 * c.W) + o.dx;
            K.pic(g, note(o.color), x + Math.sin(p * 6 + o.wild) * 0.1 * m, l.y - m * (1.05 + p * 0.8), 0.34 * m * Math.min(1, p * 6, (1 - p) * 5), {
              rot: Math.sin(p * 7 + o.wild) * 0.3,
            });
          }
        }
        for (const d of [0.08, 0.92]) pow(g, c.W * d, c.floor - 0.1 * s, 0.4 * s, (t - UP) / 0.35, '#fff3bd', 12);
        bits(g, paper, t, 4.95);
      };
    },
  });

  /* The two halves of a round trampoline: the back rim, and the front rim with its striped skirt and golden legs. The cloth between them is drawn live. */
  const RIM = { x: 0.9, y: 0.2, at: -0.3 };
  const trampBack = () =>
    art('trampBack', (q) => {
      q.strokeStyle = '#8c1230';
      q.lineWidth = 0.11;
      q.beginPath();
      q.ellipse(0, RIM.at, RIM.x, RIM.y, 0, Math.PI, TAU);
      q.stroke();
    });
  const trampFront = (color) =>
    art('trampFront' + color, (q) => {
      q.strokeStyle = '#c97a10';
      q.lineWidth = 0.09;
      q.beginPath();
      for (const x of [-0.7, -0.28, 0.28, 0.7]) {
        q.moveTo(x, -0.1);
        q.lineTo(x * 1.06, 0.3 + (Math.abs(x) < 0.5 ? 0.05 : 0));
      }
      q.stroke();
      q.strokeStyle = '#ffd257';
      q.lineWidth = 0.045;
      q.stroke();
      const rim = (a) => [Math.cos(a) * RIM.x, RIM.at + Math.sin(a) * RIM.y];
      for (let i = 0; i < 14; i++) {
        // the striped skirt with round tips
        const [x, y] = rim(Math.PI - (i / 14) * Math.PI),
          [X, Y] = rim(Math.PI - ((i + 1) / 14) * Math.PI);
        q.fillStyle = i % 2 ? CREAM : color;
        q.beginPath();
        q.moveTo(x, y);
        q.lineTo(X, Y);
        q.lineTo(X, Y + 0.25);
        q.quadraticCurveTo((x + X) / 2, (y + Y) / 2 + 0.38, x, y + 0.25);
        q.closePath();
        q.fill();
      }
      q.strokeStyle = RED;
      q.lineWidth = 0.12;
      q.beginPath();
      q.ellipse(0, RIM.at, RIM.x, RIM.y, 0, 0, Math.PI);
      q.stroke();
      q.strokeStyle = 'rgba(255,255,255,.55)';
      q.lineWidth = 0.03;
      q.beginPath();
      q.ellipse(0, RIM.at - 0.025, RIM.x, RIM.y, 0, 0.15, Math.PI * 0.62);
      q.stroke();
      shine(q, 0.9, -0.2, -0.9, 0.1, 0.28, 0.3);
    });

  /* A stream of pictures bounces from the right trampoline in high somersaults over the big picture to the left one. At last three stand on each of them as a pyramid, crouch, and shoot out of the top on ribbons. */
  FX.addShow({
    name: 'trampoline-show',
    sfx: 'boing',
    time: 5,
    make(c) {
      const s = c.s,
        who = cast(c),
        tall = c.W < 1.7 * s,
        LAST = 3.12,
        GO = 3.5,
        TOUCH = 0.14; // LAST: all of them crouch, GO: the giant jump, TOUCH: how long feet stay on the cloth
      c.sound('boings', 0.85);
      c.sound('slideup', GO - 0.05);
      c.sound('sparkle', GO + 0.55);
      const S = (tall ? 0.48 : 0.76) * s,
        m = (tall ? 0.25 : 0.31) * s,
        half = S / 2,
        y0 = c.floor + 0.03 * s - 0.62 * half,
        high = y0 - (tall ? 0.09 : 0.02) * c.H - m; // y0: height of the cloth
      const place = (tall ? 0.43 : c.W > 3.4 * s ? 1.14 : 1.03) * s;
      const [left, right] = [-1, 1].map((side, i) => ({ x: c.x + side * place, side, color: ['#2fa8f5', '#5fcf5a'][i], late: i * 0.06 }));
      const beds = [left, right],
        jumpers = [];
      /** one jumper: from which wing he comes, and the seconds and places where he lands. `end`: he leaves through the left wing, or he stays as left foot, right foot or top of the pyramid */
      const add = (from, steps, end) =>
        jumpers.push({
          who: who(jumpers.length),
          from,
          steps: steps.map(([at, bed, dx]) => ({ at, bed, dx: dx * half })),
          end,
          color: TOY[(jumpers.length * 3) % 8],
          dir: from,
        });
      add(
        -1,
        [
          [0.24, left, -0.36],
          [1.02, left, -0.36],
        ],
        'out'
      ); // two open the show on the left
      add(
        -1,
        [
          [0.56, left, 0.36],
          [1.3, left, 0.2],
        ],
        'out'
      );
      const FEET = [
        ['left', -0.44],
        ['right', 0.44],
        ['top', 0],
      ];
      for (let i = 0; i < 6; i++) {
        // the stream: one every 0.3 seconds, so nobody bumps into anybody
        const at = 0.4 + i * 0.3,
          [end, dx] = i < 3 ? ['out', 0] : FEET[i - 3];
        add(
          1,
          [
            [at, right, 0],
            [at + TOUCH + 1, left, dx],
          ],
          end
        );
      }
      FEET.forEach(([end, dx], i) => add(1, [[2.4 + i * 0.32, right, dx]], end));
      const paper = beds.flatMap((b) => toss(c, 40, b.x, y0 - 0.1 * s, { wide: 0.42, far: 1.45 * high, wait: GO, size: 3.4, fall: 34 }));
      const stars = c.many(12, (i) => ({
        x: (c.W * (i + 0.5)) / 12,
        y: rand(0.04, 0.2) * c.H,
        at: GO + 0.35 + rand(0, 0.35),
        color: TOY[i % 8],
        r: rand(0.05, 0.09) * s,
      }));
      const people = crowd(c, who, 4, GO, 4.9, true);

      /** where a jumper is: feet (x, y), squash, spin, and how deep he presses the cloth */
      const where = (o, t) => {
        const st = o.steps,
          first = st[0],
          final = st[st.length - 1],
          bed = final.bed;
        if (t < first.at) {
          // comes flying in from the wing
          const u = span(t, first.at - 0.5, first.at),
            from = o.from < 0 ? -m : c.W + m;
          return {
            x: lerp(from, first.bed.x + first.dx, u),
            y: y0 - lerp(0.3, 0, u) * high - 4 * u * (1 - u) * 0.3 * high,
            sq: -0.12,
            spin: (1 - u) * TAU * -o.from,
            press: 0,
            hidden: u <= 0,
          };
        }
        let k = st.length - 1;
        while (st[k].at > t) k--;
        const a = st[k],
          b = st[k + 1],
          X = a.bed.x + a.dx,
          s1 = t - a.at;
        if (b || o.end === 'out') {
          if (s1 < TOUCH) {
            const d = Math.sin((Math.PI * s1) / TOUCH) * 0.85;
            return { x: X, y: y0 + d * 0.3 * half, sq: d * 0.36, spin: 0, press: d, on: a.bed };
          }
          if (!b) {
            // a last hop into the wing
            const u = (s1 - TOUCH) / 0.5;
            return { x: lerp(X, -1.2 * m, u), y: y0 - 4 * u * (1.15 - u) * 0.34 * high, sq: -0.1, spin: -u * TAU * 0.8, press: 0, hidden: u >= 1 };
          }
          const T = b.at - a.at - TOUCH,
            u = (s1 - TOUCH) / T,
            v = Math.abs(1 - 2 * u),
            far = b.bed !== a.bed; // a throw of T seconds goes T * T high
          return {
            x: lerp(X, b.bed.x + b.dx, far && tall ? ease.sine(u) : u),
            y: y0 - 4 * u * (1 - u) * T * T * high,
            sq: -0.17 * v ** 3,
            spin: -TAU * ease.sine(span(u, 0.08, 0.92)),
            press: 0,
          };
        }
        // he stays: he wobbles, hops a little when the next one lands beside him, crouches with the others and shoots up
        const men = jumpers.filter((q) => q.end !== 'out' && q.steps[q.steps.length - 1].bed === bed),
          top = o.end === 'top';
        const base = top ? 0.86 * m * Math.max(...men.filter((q) => q !== o).map((q) => q.who.h)) : 0;
        if (t >= GO) {
          const u = t - GO - (top ? 0 : 0.05),
            v = Math.max(0, u);
          return {
            x: X + a.dx * v * 1.6,
            y: y0 - base - v * (1 + v) * 2.5 * high,
            sq: -0.3 * clamp(v * 8),
            spin: 0,
            press: 0,
            lean: (a.dx / half) * 0.25 * clamp(v * 5),
            fly: v,
          };
        }
        const crouch = ease.out(span(t, LAST, LAST + 0.2)) * (1 + 0.05 * Math.sin(t * 60)),
          land = Math.exp(-s1 * 9) * Math.cos(s1 * 20);
        let lift = 0;
        for (const q of men) {
          const d = (t - q.steps[q.steps.length - 1].at) / 0.26;
          if (q !== o && d > 0 && d < 1 && s1 > 0.27) lift = 4 * d * (1 - d) * 0.13 * m * (1 - crouch);
        }
        const sq = lerp(0.34 * land + 0.03 * Math.sin(t * 11 + a.dx), 0.32, crouch),
          press = top ? 0 : lift ? 0 : clamp(0.22 + 0.6 * land + crouch * 0.5, 0, 0.75);
        return {
          x: X,
          y: y0 - base * (1 - sq * 0.9) + press * 0.3 * half + (top ? 0.2 * crouch * half : 0) - lift,
          sq,
          spin: 0,
          press,
          on: bed,
          lean: top ? 0.05 * Math.sin(t * 9) * (1 - crouch) : 0,
        };
      };
      /** the ribbon under somebody who shoots up: three stripes, wide at his feet and pointed at the end */
      const tail = (g, o, q) => {
        const y1 = q.y - 0.3 * m,
          y2 = Math.min(y0, q.y + m * (1.4 + q.fly * 5)),
          back = (k) => q.x - (q.x - o.steps[o.steps.length - 1].bed.x - o.steps[o.steps.length - 1].dx) * k * 0.7;
        [o.color, '#fff3bd', K.shade(o.color, 0.45)].forEach((color, j) => {
          const edge = (k, e) => back(k) + ((j + e) / 3 - 0.5) * 0.8 * m * (1 - k) ** 0.6 + Math.sin(k * 7 - q.fly * 22) * 0.07 * m * k;
          g.fillStyle = color;
          g.beginPath();
          for (let i = 0; i <= 12; i++) g.lineTo(edge(i / 12, 0), lerp(y1, y2, i / 12));
          for (let i = 12; i >= 0; i--) g.lineTo(edge(i / 12, 1), lerp(y1, y2, i / 12));
          g.fill();
        });
      };

      return (g, t) => {
        const now = jumpers.map((o) => where(o, t));
        for (const bed of beds) {
          const pop = ease.elastic(span(t, bed.late, bed.late + 0.75)),
            out = span(t, 4.02 + bed.late, 4.6 + bed.late),
            dx = bed.side * (ease.in(out) * 1.3 * s - Math.sin(out * Math.PI) * 0.04 * s);
          bed.front = null;
          if (out >= 1 || pop <= 0) continue;
          const x = bed.x + dx,
            back = clamp(t - GO, 0, 9),
            spring = t > GO ? -Math.cos(back * 24) * Math.exp(-back * 5) * 0.5 : 0,
            tilt = bed.side * -0.12 * Math.sin(out * Math.PI);
          shadow(g, x, c.floor + 0.03 * s, 0.95 * half * pop);
          g.save();
          g.translate(x, c.floor + 0.03 * s);
          g.rotate(tilt);
          g.scale(1, pop);
          g.translate(0, y0 - c.floor - 0.03 * s);
          K.pic(g, trampBack(), 0, 0.3 * half, S);
          const here = now.filter((q) => q.on === bed && q.press > 0);
          for (let i = 0; i < 12; i++) {
            // the cloth: 12 stripes that sink in where somebody lands
            const edge = (k) => {
              let d = 0;
              for (const q of here) d += q.press * Math.exp(-(((q.x - bed.x) / half - k * 0.9) ** 2) * 5);
              d = (Math.min(d, 1) + spring) * (1 - k ** 4);
              const e = Math.sqrt(Math.max(0, 1 - k * k)) * RIM.y * half;
              return [k * RIM.x * half, -e + d * 0.24 * half, e + d * 0.3 * half];
            };
            const [a, a1, a2] = edge(i / 6 - 1),
              [b, b1, b2] = edge((i + 1) / 6 - 1);
            g.fillStyle = i % 2 ? bed.color : K.shade(bed.color, 0.55);
            g.beginPath();
            g.moveTo(a, a1);
            g.lineTo(b + 0.5, b1);
            g.lineTo(b + 0.5, b2);
            g.lineTo(a, a2);
            g.closePath();
            g.fill();
          }
          g.restore();
          bed.front = () => {
            g.save();
            g.translate(x, c.floor + 0.03 * s);
            g.rotate(tilt);
            g.scale(1, pop);
            K.pic(g, trampFront(bed.color), 0, y0 - c.floor - 0.03 * s + 0.3 * half, S);
            g.restore();
          };
        }
        jumpers.forEach((o, i) => {
          if (now[i].fly) tail(g, o, now[i]);
        });
        jumpers.forEach((o, i) => {
          const q = now[i];
          if (!q.hidden && q.y > -2 * m) body(g, o.who, q.x, q.y, m, q);
        });
        for (const bed of beds) {
          if (bed.front) bed.front();
          pow(g, bed.x, y0 - 0.1 * s, (tall ? 0.3 : 0.5) * s, (t - GO) / 0.4, '#fff3bd', 12);
        }
        for (const o of stars) {
          // where they went, stars twinkle
          const p = (t - o.at) / 0.8;
          if (p <= 0 || p >= 1) continue;
          const z = Math.sin(Math.PI * Math.sqrt(p)) * o.r;
          K.glow(g, o.x, o.y, z * 3, '#ffe28a', 0.7);
          g.fillStyle = o.color;
          K.star(g, o.x, o.y, z * 1.25, 5, 0.5, p * 2);
          g.fill();
          g.fillStyle = '#fffbe6';
          K.star(g, o.x, o.y, z * 0.6, 5, 0.5, p * 2);
          g.fill();
        }
        bits(g, paper, t, 4.95);
        people(g, t);
      };
    },
  });

  /* The toy steam engine (it looks to the left; its cab window is open, the driver is drawn behind it) and one open wagon. The wheels are drawn live. */
  const engine = () =>
    art(
      'engine',
      (q) => {
        const rect = (x, y, w, h, r, color) => {
          q.fillStyle = color;
          K.box(q, x, y, w, h, r);
          q.fill();
        };
        rect(-0.8, 0.42, 1.72, 0.17, 0.06, PLUM); // frame
        q.fillStyle = GOLD;
        q.beginPath();
        q.moveTo(-0.72, 0.44);
        q.lineTo(-0.98, 0.82);
        q.lineTo(-0.5, 0.82);
        q.closePath();
        q.fill(); // the rail guard
        q.strokeStyle = '#c96a10';
        q.lineWidth = 0.035;
        q.beginPath();
        for (const x of [-0.86, -0.74, -0.62]) {
          q.moveTo(-0.7, 0.48);
          q.lineTo(x, 0.8);
        }
        q.stroke();
        rect(-0.56, -0.86, 0.2, 0.56, 0.02, '#3b5bdb');
        q.fillStyle = '#3b5bdb';
        q.beginPath();
        q.moveTo(-0.54, -0.6);
        q.lineTo(-0.68, -0.88);
        q.lineTo(-0.24, -0.88);
        q.lineTo(-0.38, -0.6);
        q.fill();
        rect(-0.72, -0.96, 0.52, 0.12, 0.05, GOLD); // chimney
        K.circle(q, -0.02, -0.3, 0.16);
        q.fillStyle = GOLD;
        q.fill();
        rect(-0.2, -0.3, 0.36, 0.1, 0.03, '#c96a10'); // steam dome
        rect(-0.78, -0.28, 1.05, 0.74, 0.2, RED); // boiler
        rect(-0.84, -0.3, 0.26, 0.78, 0.12, '#3b5bdb');
        for (const x of [-0.42, -0.08]) rect(x, -0.28, 0.07, 0.74, 0.02, GOLD);
        const d = q.createLinearGradient(0, -0.3, 0, 0.48);
        d.addColorStop(0, 'rgba(255,255,255,.15)');
        d.addColorStop(0.2, 'rgba(255,255,255,.6)');
        d.addColorStop(0.42, 'rgba(255,255,255,0)');
        d.addColorStop(1, 'rgba(70,0,60,.42)');
        q.fillStyle = d;
        K.box(q, -0.84, -0.3, 1.11, 0.78, 0.14);
        q.fill();
        K.ball(q, -0.88, 0.02, 0.13, '#ffd23f'); // lamp
        rect(0.22, -0.62, 0.66, 1.1, 0.06, '#3f8cff');
        rect(0.22, 0.2, 0.66, 0.1, 0.02, GOLD); // cab
        shine(q, 0.8, -0.9, -0.2, 0.9, 0.22, 0.3);
        q.globalCompositeOperation = 'destination-out';
        q.fillStyle = '#000';
        K.box(q, 0.31, -0.52, 0.48, 0.6, 0.1);
        q.fill();
        q.globalCompositeOperation = 'source-over';
        q.strokeStyle = CREAM;
        q.lineWidth = 0.05;
        K.box(q, 0.31, -0.52, 0.48, 0.6, 0.1);
        q.stroke();
        rect(0.12, -0.74, 0.86, 0.17, 0.08, RED);
        rect(0.14, -0.73, 0.8, 0.05, 0.03, 'rgba(255,255,255,.4)'); // roof
      },
      512
    );
  const wagon = (color) =>
    art(
      'wagon' + color,
      (q) => {
        q.fillStyle = PLUM;
        K.box(q, -0.9, 0.36, 1.8, 0.14, 0.05);
        q.fill();
        q.fillStyle = color;
        q.beginPath();
        q.moveTo(-0.94, -0.5);
        q.lineTo(0.94, -0.5);
        q.lineTo(0.8, 0.42);
        q.lineTo(-0.8, 0.42);
        q.closePath();
        q.fill();
        q.strokeStyle = K.shade(color, -0.25);
        q.lineWidth = 0.03;
        q.beginPath();
        for (const x of [-0.7, 0.7]) {
          q.moveTo(x * 1.08, -0.4);
          q.lineTo(x * 0.95, 0.4);
        }
        q.stroke();
        shine(q, 0.5, -0.6, -0.4, 0.6, 0.35, 0.34);
        q.fillStyle = GOLD;
        K.box(q, -0.99, -0.6, 1.98, 0.17, 0.07);
        q.fill();
        q.fillStyle = 'rgba(255,255,255,.55)';
        K.box(q, -0.94, -0.585, 1.88, 0.05, 0.025);
        q.fill();
        q.fillStyle = GOLD;
        K.box(q, -0.56, -0.38, 1.12, 0.78, 0.22);
        q.fill();
        q.fillStyle = '#fffaf0';
        K.box(q, -0.5, -0.33, 1, 0.68, 0.18);
        q.fill(); // the sign for the letter
      },
      256
    );

  /* A toy steam train climbs a big roller coaster hill over the picture: one wagon with a passenger for every letter. On the top it whistles, then it rushes down to the left and everybody flies out of his seat. */
  FX.addShow({
    name: 'train-ride',
    sfx: 'engine',
    time: 5,
    make(c) {
      const s = c.s,
        who = cast(c),
        word = [...c.word].slice(0, 6),
        n = word.length,
        tall = c.W < 1.7 * s,
        TOP = 2.5,
        GO = 3.02,
        OUT = 4.5; // TOP: it arrives on the hill, GO: down it goes
      const k = Math.min(1, (tall ? 1.35 : 2.1) / (0.36 + n * 0.305)),
        L = 0.36 * s * k,
        w = 0.27 * s * k,
        gap = 0.305 * s * k,
        m = 0.25 * s * k,
        train = L + n * gap; // long words get a smaller train
      c.sound('horn', TOP + 0.05);
      c.sound('whoosh', GO + 0.1);
      c.sound('pops', GO + 0.5);

      // the hill: a bell that leaves the big picture free. `way` holds points at equal distances on it, from the right to the left
      const top = c.y - clamp((c.y - 0.02 * c.H) / s - 0.33, 0.4, 0.7) * s,
        foot = c.floor - 0.1 * s,
        wide = (tall ? 0.6 : 0.84) * s;
      const hill = (x) => foot - (foot - top) / (1 + ((x - c.x) / wide) ** 4),
        STEP = 0.02 * s,
        way = [];
      for (let x = c.W + train + 0.3 * s; x > -train - 0.6 * s; ) {
        const slope = (hill(x + 1) - hill(x - 1)) / 2;
        way.push({ x, y: hill(x), a: Math.atan(slope) });
        x -= STEP / Math.hypot(1, slope);
      }
      const at = (d) => {
        const f = clamp(d / STEP, 0, way.length - 1.001),
          i = Math.floor(f),
          p = way[i],
          q = way[i + 1];
        return { x: lerp(p.x, q.x, f - i), y: lerp(p.y, q.y, f - i), a: lerp(p.a, q.a, f - i) };
      };
      const reach = (x) => way.findIndex((p) => p.x <= x) * STEP; // how far it is to the place x
      const on = (p, x, y) => [p.x + Math.cos(p.a) * x - Math.sin(p.a) * y, p.y + Math.sin(p.a) * x + Math.cos(p.a) * y]; // a point that is fixed to something on the track

      const start = reach(c.W - 0.08 * s),
        stop = reach(c.x) + train / 2,
        end = reach(-0.1 * s) + train;
      const nose = (t) => {
        // slower and slower up the hill, a moment of balance, then faster and faster
        if (t < TOP) return lerp(start, stop, 1 - (1 - t / TOP) ** 1.75) + Math.sin(t * 15) * 0.009 * s * (1 - t / TOP);
        return (
          stop +
          0.05 * s * ease.sine(span(t, TOP + 0.2, GO)) -
          0.05 * s * Math.sin(span(t, TOP + 0.1, GO) * Math.PI) +
          (Math.max(0, t - GO) ** 2.1 / (OUT - GO) ** 2.1) * (end - stop)
        );
      };
      const COLORS = ['#a974ff', '#ff8c1a', '#2fd3e8', '#ff4d6d', '#5fd968', '#4f9dff'],
        edge = reach(c.x - 0.6 * wide);
      const wagons = word.map((ch, i) => {
        const back = L + (i + 0.5) * gap;
        let fly = GO;
        while (fly < OUT && nose(fly) - back < edge) fly += 0.01; // fly: the second when it tips over the edge
        return { ch, back, fly, color: LETTERS[i % 5], paint: COLORS[i % 6], who: who(i + 1), beat: rand(0, 1), turn: pick([-1, 1]) };
      });
      const smoke = [],
        CLOUDS = [
          ['#fffaf4', '#dcc8f2'],
          ['#ffe3ef', '#f2a9cc'],
          ['#dff5ff', '#9fcdf0'],
          ['#fff3c9', '#f3c987'],
        ];
      for (let t = 0; t < 4; t += t < TOP ? 0.15 : 0.11) smoke.push({ at: t, r: rand(0.8, 1.2), color: pick(CLOUDS), wild: rand(0, TAU) });
      const posts = [];
      for (let x = 0.62 * s; x < c.W / 2; x += 0.24 * s) posts.push(c.x + x, c.x - x); // beside the picture the hill stands on striped posts
      const sparks = c.many(26, (i) => ({
        at: GO + 0.3 + i * 0.045,
        vx: rand(0.1, 0.7) * s,
        vy: rand(-0.9, -0.2) * s,
        r: rand(0.03, 0.055) * s,
        color: pick(TOY),
        wild: rand(0, TAU),
      }));
      const paper = [-1, 1].flatMap((side) =>
        [0, 1].flatMap((again) =>
          toss(c, again && side < 0 ? 8 : 26, c.x + side * (tall ? 0.6 : 1.15) * s, c.floor - 0.35 * s, {
            a: -Math.PI / 2 - side * 0.12,
            wide: 0.45,
            far: 1.3 * s,
            wait: again ? GO + 0.35 : TOP + 0.05,
            size: 3.4,
          })
        )
      );
      const people = crowd(c, who, tall ? 4 : 5, GO + 0.1, 4.9, true);

      return (g, t) => {
        const d0 = nose(t),
          v = (nose(t + 0.02) - nose(t - 0.02)) / 0.04 / s,
          chug = clamp(v * 1.5) * (t < TOP ? 1 : 0.4);
        // the hill grows from the right to the left, and is rolled up behind the train
        const a = lerp(0, way.length - 1, ease.out(span(t, -0.12, 0.6))),
          b = lerp(0, way.length - 1, ease.sine(span(t, 3.75, 4.75)));
        for (const x of posts) {
          const i = reach(x) / STEP,
            up = ease.back(clamp((a - i) / 14)) * clamp((i - b) / 8);
          if (up <= 0) continue;
          const y = lerp(c.floor, hill(x), up);
          shadow(g, x, c.floor, 0.06 * s, 0, 0.25);
          g.lineCap = 'butt';
          g.lineWidth = 0.042 * s;
          g.strokeStyle = CREAM;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, c.floor);
          g.stroke();
          g.setLineDash([0.05 * s, 0.05 * s]);
          g.strokeStyle = RED;
          g.stroke();
          g.setLineDash([]);
          g.lineWidth = 0.011 * s;
          g.strokeStyle = 'rgba(70,0,60,.3)';
          g.beginPath();
          g.moveTo(x - 0.016 * s, y);
          g.lineTo(x - 0.016 * s, c.floor);
          g.stroke();
          g.lineCap = 'round';
        }
        const from = Math.max(
            Math.ceil(b),
            way.findIndex((p) => p.x < c.W + 0.1 * s)
          ),
          to = Math.min(
            Math.floor(a),
            way.findIndex((p) => p.x < -0.1 * s)
          );
        if (to > from + 1) {
          const line = (down, width, color) => {
            g.lineWidth = width * s;
            g.strokeStyle = color;
            g.beginPath();
            for (let i = from; i <= to; i++) {
              const [x, y] = on(way[i], 0, down * s);
              g.lineTo(x, y);
            }
            g.stroke();
          };
          line(0.045, 0.026, '#2b62c9');
          g.lineWidth = 0.022 * s;
          g.strokeStyle = GOLD;
          g.beginPath();
          for (let i = Math.ceil(from / 3) * 3; i <= to; i += 3) {
            g.moveTo(...on(way[i], 0, 0.042 * s));
            g.lineTo(...on(way[i], 0, 0.008 * s));
          }
          g.stroke();
          line(0.008, 0.026, '#3f8cff');
          line(0.003, 0.009, '#cfe6ff');
          if (b > 1) {
            const p = way[from];
            K.glow(g, p.x, p.y, 0.16 * s, '#ffe28a', 0.8);
            g.fillStyle = '#fff3bd';
            K.star(g, p.x, p.y, 0.07 * s, 5, 0.5, t * 9);
            g.fill();
          }
        }
        for (const o of smoke) {
          const p = (t - o.at) / 1.05;
          if (p <= 0 || p >= 1) continue;
          const [x, y] = on(at(nose(o.at) - 0.26 * L), 0, -0.98 * L),
            r = 0.085 * s * o.r * k;
          K.pic(
            g,
            puff(...o.color),
            x + p * p * 0.2 * s,
            y - ease.out(p) * 0.34 * s,
            2.3 * r * Math.min(1, 0.35 + p * 2.2) * Math.min(1, (1 - p) * 3.5),
            { rot: o.wild + p }
          );
        }
        for (const o of sparks) {
          // golden stars spray from the wheels of the last wagon
          const p = (t - o.at) / 0.7;
          if (p <= 0 || p >= 1) continue;
          const q = at(nose(o.at) - train),
            u = p * 0.7;
          g.fillStyle = o.color;
          K.star(g, q.x + o.vx * u, q.y + o.vy * u + 1.6 * s * u * u, o.r * Math.min(1, (1 - p) * 3), 5, 0.5, o.wild + p * 5);
          g.fill();
        }
        for (let i = n - 1; i >= 0; i--) {
          // the wagons, the last one first
          const o = wagons[i],
            p = at(d0 - o.back),
            shake = Math.sin(d0 / (0.05 * s) + i * 1.7) * 0.03 * chug;
          if (p.x < -gap || p.x > c.W + gap) continue;
          const bob = Math.abs(Math.sin((t * 1.6 + o.beat) * Math.PI)),
            j = (t - o.fly) / 0.62,
            cheer = span(t, TOP + 0.05 + i * 0.05, TOP + 0.45 + i * 0.05);
          let lift = bob * 0.02 * s,
            sq = 0.1 * (0.5 - bob),
            spin = 0;
          if (cheer > 0 && cheer < 1) {
            lift = Math.sin(cheer * Math.PI) * 0.07 * s;
            sq = 0.16 * Math.cos(cheer * TAU);
          } // hooray, we are on the top!
          if (j > 0 && j < 1) {
            lift = 4 * j * (1 - j) * 0.4 * s;
            sq = -0.12;
            spin = o.turn * TAU * ease.sine(j);
          } else if (j >= 1) {
            lift = 0;
            sq = 0.3 * Math.exp(-(j - 1) * 5) * Math.cos((j - 1) * 12);
          }
          const [x, y] = on(p, 0, -0.5 * w),
            hook = on(p, -0.62 * w, -0.17 * w),
            box = on(p, 0, -0.4 * w);
          g.lineWidth = 0.02 * s;
          g.strokeStyle = PLUM;
          g.beginPath();
          g.moveTo(...hook);
          g.lineTo(...on(p, -0.4 * w, -0.17 * w));
          g.stroke();
          body(g, o.who, x, y - lift, m, { sq, spin, lean: p.a + shake + Math.sin(t * 7 + o.beat * 6) * 0.06 });
          K.pic(g, wagon(o.paint), ...box, w * 1.04, { rot: p.a + shake });
          K.letter(g, o.ch, ...box, w * 0.46, o.color, { rot: p.a + shake });
          for (const q of [-0.27, 0.27]) K.pic(g, wheel(), ...on(p, q * w, -0.14 * w), 0.29 * w, { rot: -d0 / (0.145 * w) });
        }
        // the engine: it stretches when it whistles, and leans back before it rushes down
        const p = at(d0 - L / 2),
          toot = Math.sin(span(t, TOP - 0.02, TOP + 0.4) * Math.PI) * 0.1,
          puffed = Math.sin(d0 / (0.035 * s)) * 0.025 * chug;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a + 0.1 * Math.sin(span(t, TOP + 0.15, GO + 0.1) * Math.PI));
        g.scale(1 - toot * 0.4 - puffed, 1 + toot + puffed);
        K.pic(g, bigWindow(), 0, -0.47 * L, L);
        body(g, who(0), 0.275 * L, -0.4 * L + Math.sin(t * 9) * 0.02 * L, 0.36 * L, { lean: Math.sin(t * 6) * 0.08 });
        K.pic(g, engine(), 0, -0.47 * L, L);
        for (const [d, r] of [
          [-0.27, 0.13],
          [0.0, 0.13],
          [0.3, 0.18],
        ])
          K.pic(g, wheel(), d * L, -r * L, r * 2 * L, { rot: -d0 / (r * L) });
        const f = -d0 / (0.13 * L),
          rx = Math.cos(f) * 0.06 * L,
          ry = Math.sin(f) * 0.06 * L;
        g.lineWidth = 0.035 * L;
        g.strokeStyle = CREAM;
        g.beginPath();
        g.moveTo(-0.27 * L + rx, -0.13 * L + ry);
        g.lineTo(rx, -0.13 * L + ry);
        g.lineTo(0.3 * L + rx, -0.16 * L + ry);
        g.stroke();
        g.restore();
        dust(g, p.x, p.y, 0.24 * s, (t - TOP - 0.02) / 0.45, 5);
        dust(g, p.x + 0.1 * s, p.y, 0.24 * s, (t - GO) / 0.4, 5);
        bits(g, paper, t, 4.9);
        people(g, t);
      };
    },
  });
  const bigWindow = () =>
    art(
      'bigWindow',
      (q) => {
        q.fillStyle = '#0f4d7a';
        K.box(q, 0.3, -0.54, 0.5, 0.64, 0.1);
        q.fill();
      },
      128
    ); // the dark inside of the cab

  /* The striped barrel of a circus cannon (it points to the right and turns around the middle of its thick end) and its carriage. */
  const barrel = (color) =>
    art(
      'barrel' + color,
      (q) => {
        const shape = () => {
          q.beginPath();
          q.moveTo(-0.45, -0.36);
          q.bezierCurveTo(-0.95, -0.38, -0.95, 0.38, -0.45, 0.36);
          q.lineTo(0.72, 0.29);
          q.lineTo(0.72, -0.29);
          q.closePath();
        };
        q.save();
        shape();
        q.fillStyle = color;
        q.fill();
        q.clip();
        q.fillStyle = CREAM;
        for (const x of [-0.62, -0.22, 0.18, 0.58]) {
          q.beginPath();
          q.moveTo(x, -0.5);
          q.lineTo(x + 0.19, -0.5);
          q.lineTo(x + 0.09, 0.5);
          q.lineTo(x - 0.1, 0.5);
          q.fill();
        }
        q.restore();
        q.fillStyle = GOLD;
        for (const [x, h] of [
          [-0.46, 0.4],
          [0.7, 0.38],
        ]) {
          K.box(q, x - 0.075, -h, 0.15, h * 2, 0.06);
          q.fill();
        }
        K.ball(q, -0.86, 0, 0.1, GOLD);
        const d = q.createLinearGradient(0, -0.4, 0, 0.4);
        d.addColorStop(0, 'rgba(255,255,255,.1)');
        d.addColorStop(0.2, 'rgba(255,255,255,.7)');
        d.addColorStop(0.42, 'rgba(255,255,255,0)');
        d.addColorStop(0.6, 'rgba(90,0,60,.08)');
        d.addColorStop(1, 'rgba(70,0,60,.55)');
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = d;
        q.fillRect(-1, -1, 2, 2);
        q.globalCompositeOperation = 'source-over';
        q.fillStyle = '#ffe08a';
        q.beginPath();
        q.ellipse(0.79, 0, 0.13, 0.4, 0, 0, TAU);
        q.fill();
        q.fillStyle = '#4b1240';
        q.beginPath();
        q.ellipse(0.805, 0, 0.09, 0.31, 0, 0, TAU);
        q.fill();
      },
      384
    );

  /* Two striped circus cannons roll in and shoot the pictures in high arcs over the stage. They land in a row, take a bow all together under a rain of confetti, and leap away. */
  FX.addShow({
    name: 'cannon-finale',
    sfx: 'squeaks',
    time: 5,
    make(c) {
      const s = c.s,
        who = cast(c),
        tall = c.W < 1.7 * s,
        wide = c.W > 3.4 * s,
        near = nearFloor(c),
        BOW = 3.12,
        floor = c.floor + 0.035 * s;
      c.sound('booms', 0.42);
      c.sound('boom', BOW + 0.1);
      c.sound('claps', BOW + 0.35);
      const size = (tall ? 0.4 : 0.56) * s,
        m = 0.27 * s,
        top = tall ? c.y - 0.78 * s : Math.max(0.03 * c.H + m * 0.5, c.y - 0.66 * s);
      const guns = [1, -1].map((dir, i) => ({
        dir,
        x: c.x - dir * (tall ? 0.5 : wide ? 1.42 : 1.14) * s,
        y: floor - 0.2 * size,
        color: i ? '#3f8cff' : '#f0304f',
        bangs: [],
      }));
      // where they land: a row in front of the podium; on upright phones most of them on the near floor below the word
      const spots = near
        ? [
            [0.14, 1],
            [-0.14, 1],
            [0.42, 1],
            [-0.42, 1],
            [0.12, 0],
            [-0.12, 0],
            [0.37, 0],
            [-0.37, 0],
          ]
        : (wide ? [0.14, -0.14, 0.42, -0.42, 0.7, -0.7, 0.98, -0.98] : [0.13, -0.13, 0.39, -0.39, 0.65, -0.65, 0.9, -0.9]).map((x) => [x, 0]);
      const GAP = 1.75 / spots.length,
        men = spots.map(([q, front], i) => {
          const gun = guns[q > 0 ? 0 : 1],
            at = 0.45 + i * GAP,
            x = c.x + q * s,
            y = front ? near : floor,
            high = top + rand(0, 0.1) * s;
          gun.bangs.push(at);
          const tilt = 1.02 + rand(-0.06, 0.06),
            mx = gun.x + gun.dir * Math.cos(tilt) * 0.42 * size,
            my = gun.y - Math.sin(tilt) * 0.42 * size;
          return {
            who: who(i),
            gun,
            at,
            x,
            y,
            mx,
            my,
            front,
            size: m * (front ? 1.22 : tall ? 0.86 : 1),
            rise: (my + y) / 2 - high,
            air: 0.95,
            turns: pick([1, 2]) * gun.dir,
            color: TOY[(i * 3) % 8],
            beat: rand(0, 1),
            out: q > 0 ? 1 : -1,
            gone: 3.95 + Math.abs(q) * -0.12 + rand(0, 0.12),
          };
        });
      const paper = guns.flatMap((o) => [
        ...toss(c, 14, o.x + o.dir * 0.25 * size, o.y - 0.4 * size, { a: o.dir > 0 ? -1.05 : -2.09, wide: 0.35, far: 1.5 * s, wait: o.bangs[0] }),
        ...toss(c, 52, o.x + o.dir * 0.25 * size, o.y - 0.4 * size, {
          a: -Math.PI / 2 + o.dir * (tall ? 0.2 : 0.52),
          wide: tall ? 0.24 : 0.34,
          far: (tall ? 2.5 : 1.95) * s,
          wait: BOW + 0.12,
          size: 3.7,
          fall: 30,
        }),
      ]);
      guns.forEach((o) => o.bangs.push(BOW + 0.12));
      const at = (o, u) => [lerp(o.mx, o.x, u), lerp(o.my, o.y, u) - 4 * o.rise * u * (1 - u)]; // his way through the air, u = 0..1

      const drawGun = (g, o, t) => {
        const come = ease.out(span(t, 0, 0.38)),
          away = ease.in(span(t, 4, 4.65)),
          x = o.x - o.dir * ((1 - come) * 0.42 + away) * 1.1 * s;
        if (away >= 1) return;
        let kick = 0,
          load = 0,
          bang = -9;
        for (const b of o.bangs) {
          if (t >= b) {
            kick = Math.exp(-(t - b) * 9);
            bang = b;
          } else if (b - t < 0.16) load = 1 - (b - t) / 0.16;
        }
        const tilt = (1.02 - kick * 0.12) * ease.back(span(t, 0.05, 0.42)),
          swell = load * 0.12 - kick * 0.1;
        shadow(g, x, floor, 0.42 * size);
        g.save();
        g.translate(x - o.dir * kick * 0.07 * s, o.y);
        g.scale(o.dir, 1);
        g.fillStyle = '#c96a10';
        g.beginPath();
        g.moveTo(0, -0.1 * size);
        g.lineTo(-0.52 * size, 0.2 * size);
        g.lineTo(-0.36 * size, 0.2 * size);
        g.lineTo(0.08 * size, 0.06 * size);
        g.closePath();
        g.fill();
        g.save();
        g.rotate(-tilt);
        K.pic(g, barrel(o.color), 0.12 * size, 0, 0.98 * size, { sx: 1 - swell, sy: 1 + swell * 1.3 });
        g.restore();
        K.pic(g, wheel(o.dir > 0 ? '#2fd3e8' : '#ff8c1a'), 0, 0, 0.42 * size, { rot: (x * o.dir) / (0.2 * size) });
        g.restore();
        const p = (t - bang) / 0.5,
          mx = x + o.dir * 0.3 * size,
          my = o.y - 0.52 * size; // smoke and a cartoon bang at the mouth
        pow(g, mx, my, (tall ? 0.24 : 0.34) * s, p * 1.5, '#fff3bd', 10, 0.2);
        if (p > 0 && p < 1)
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i - 2) * 0.55 + o.dir * 0.3,
              k = ease.out(p);
            K.pic(
              g,
              puff(),
              mx + Math.cos(a) * k * 0.2 * size,
              my + Math.sin(a) * k * 0.24 * size,
              Math.sin(Math.PI * Math.sqrt(p)) * size * (0.2 + 0.05 * (i % 2))
            );
          }
      };
      const flying = (o, t) => t < o.at + o.air;

      return (g, t) => {
        const drawMan = (o) => {
          const u = (t - o.at) / o.air,
            z = o.size;
          if (u <= 0) return;
          if (u < 1) {
            // in the air: a tail of stars, a somersault, stretched at the start
            const [x, y] = at(o, u);
            for (let i = 1; i <= 5; i++) {
              const v = u - i * 0.055;
              if (v <= 0) break;
              const [a, b] = at(o, v),
                r = z * 0.2 * (1 - i / 6.5);
              g.fillStyle = i % 2 ? o.color : '#fff3bd';
              K.star(g, a, b - z * 0.4, r, 5, 0.5, i + t * 5);
              g.fill();
            }
            shadow(g, lerp(o.mx, o.x, u), o.y, 0.4 * z, o.y - y, 0.3 * u);
            body(g, o.who, x, y, z * Math.min(1, 0.55 + u * 2.4), { spin: -(1 - ease.sine(u)) * o.turns * TAU, sq: -0.2 * Math.abs(1 - 2 * u) ** 3 });
            return;
          }
          const s1 = t - o.at - o.air,
            go = span(t, o.gone, o.gone + 0.62);
          if (go >= 1) return;
          let [up, sq] = hop((s1 * 1.9 + 0.1) % 1, 0.12),
            lift = up * 0.12 * z,
            lean = 0,
            x = o.x,
            spin = 0;
          if (s1 < 0.55) {
            lift = 0;
            sq = 0.42 * Math.exp(-s1 * 7) * Math.cos(s1 * 19);
          } // the landing: flat like a pancake, then it wobbles back
          const bow = Math.sin(clamp((t - BOW - 0.02) / 0.72) * Math.PI); // the bow: all lean over together
          if (bow > 0) {
            const k = clamp(bow * 1.7);
            lift *= 1 - k;
            sq = lerp(sq, 0.16, k);
            lean = -0.42 * k;
            x += 0.05 * z * k;
          }
          if (go > 0) {
            const v = go;
            lift = v < 0.16 ? 0 : ((4 * (v - 0.16)) / 0.84) * (1.05 - v) * 1.0 * s;
            sq = v < 0.16 ? 0.3 * Math.sin((v / 0.16) * Math.PI) : -0.12;
            x += ((o.out * Math.max(0, v - 0.16)) / 0.84) * (c.W / 2 - Math.abs(o.x - c.x) + z);
            spin = o.out * Math.max(0, v - 0.16) * TAU;
          }
          shadow(g, x, o.y, 0.42 * z, lift);
          body(g, o.who, x, o.y - lift, z, { sq, lean, spin });
          dust(g, o.x, o.y, 0.55 * z, s1 / 0.42);
          pow(g, o.x, o.y - z * 0.1, z * 0.8, s1 / 0.3, '#fff3bd', 8, 0.4);
        };
        for (const o of men) if (flying(o, t)) drawMan(o); // who comes out of the barrel is drawn before the cannon
        for (const o of guns) drawGun(g, o, t);
        for (const front of [0, 1]) for (const o of men) if (!flying(o, t) && o.front === front) drawMan(o);
        bits(g, paper, t, 4.95);
      };
    },
  });

  /* The round pedestal the towers stand on. */
  const pedestal = (color) =>
    art('pedestal' + color, (q) => {
      const side = () => {
        q.beginPath();
        q.moveTo(-0.76, -0.3);
        q.lineTo(-0.94, 0.34);
        q.quadraticCurveTo(0, 0.56, 0.94, 0.34);
        q.lineTo(0.76, -0.3);
        q.closePath();
      };
      q.save();
      side();
      q.fillStyle = color;
      q.fill();
      q.clip();
      q.fillStyle = CREAM;
      for (let i = -3; i <= 3; i += 2) {
        q.beginPath();
        q.moveTo(i * 0.2 - 0.1, -0.4);
        q.lineTo(i * 0.2 + 0.1, -0.4);
        q.lineTo(i * 0.25 + 0.125, 0.6);
        q.lineTo(i * 0.25 - 0.125, 0.6);
        q.fill();
      }
      q.restore();
      q.strokeStyle = GOLD;
      q.lineWidth = 0.1;
      q.beginPath();
      q.moveTo(-0.93, 0.34);
      q.quadraticCurveTo(0, 0.56, 0.93, 0.34);
      q.stroke();
      q.fillStyle = GOLD;
      q.beginPath();
      q.ellipse(0, -0.28, 0.84, 0.2, 0, 0, TAU);
      q.fill();
      shine(q, 0.8, -0.4, -0.8, 0.4, 0.3, 0.36);
      q.fillStyle = K.shade(color, 0.12);
      q.beginPath();
      q.ellipse(0, -0.31, 0.74, 0.15, 0, 0, TAU);
      q.fill();
    });

  /* The pictures jump on top of each other and build two high towers beside the podium. The towers sway more and more ... and everybody tumbles down and shakes with laughter. */
  FX.addShow({
    name: 'circus-tower',
    sfx: 'pops',
    time: 5,
    make(c) {
      const s = c.s,
        who = cast(c),
        tall = c.W < 1.7 * s,
        m = (tall ? 0.27 : 0.29) * s,
        floor = c.floor + 0.035 * s,
        near = nearFloor(c),
        BASE = (tall ? 0.3 : 0.38) * s,
        y0 = floor - 0.34 * BASE,
        FALL = 2.86,
        G = 6.4 * s;
      c.sound('boings', 0.7);
      c.sound('slidedown', FALL - 0.35);
      c.sound('squeaks', FALL + 0.75);
      const towers = [-1, 1].map((side, i) => {
        const men = [];
        let y = 0; // stacked from the bottom: everybody stands a little inside the one below him
        for (let k = 0; k < 9 && y0 - y - m * 0.8 > 0.05 * c.H; k++) {
          const w = who(k + i);
          men.push({ who: w, y });
          y += w.h * m * 0.86;
        }
        const x = c.x + side * (tall ? 0.52 : c.W > 3.4 * s ? 1.08 : 1.0) * s,
          n = men.length;
        men.forEach((o, k) => {
          o.k = (k + 1) / n;
          o.at = 0.42 + (k + i * 0.5) * (1.75 / n);
          o.spin = pick([-1, 1]);
          o.dx = rand(-0.035, 0.035) * m * k;
          o.color = TOY[(k * 3 + i) % 8];
          o.turns = pick([-1, 1]) * Math.max(1, Math.round(o.k * 2));
          o.late = (1 - o.k) * 0.12;
          o.shake = rand(0, 6);
          o.gone = 4.12 + rand(0, 0.18);
        });
        // where they will lie at the end: spread over the whole floor, on upright phones half of them on the near strip
        const row = K.shuffle(men),
          reach = Math.min(1.24 * s, c.W / 2 - 0.45 * m);
        row.forEach((o, k) => {
          o.goal = c.x + (side * reach * (k + 0.5)) / n;
          o.floor = near && k % 2 ? near : floor;
        });
        return { side, x, men, h: y, color: i ? '#3f8cff' : RED, phase: i * 1.9 };
      });
      const paper = towers.flatMap((o) => [
        ...toss(c, 34, o.x, y0 - o.h * 0.8, { wide: 1.3, far: 0.9 * s, wait: FALL + 0.08, size: 3.5 }),
        ...toss(c, 14, o.x, y0, { wide: 0.7, far: 0.7 * s, wait: 0.03 }),
      ]);
      const people = crowd(c, who, 4, FALL - 0.6, FALL + 0.75); // the audience runs away in time

      /** how far the tower leans at the height k = 0..1: [sideways in pixels, angle] */
      const sway = (o, k, t) => {
        const wild = 0.02 + 0.07 * span(t, 0.8, 1.9) + 0.17 * ease.sine(span(t, 1.8, 2.5)),
          hold = ease.sine(span(t, 2.46, FALL));
        const w = (q) => lerp(Math.sin(t * 7.2 + o.phase - q * 1.5), o.side * -1.4, hold) * wild * q ** 1.7 * Math.min(o.h, 1.1 * s);
        return [w(k), (w(k + 0.02) - w(k - 0.02)) / (0.04 * o.h)];
      };
      const standing = (o, q, t) => {
        const [dx, a] = sway(o, q.k - 1 / o.men.length, t);
        let sink = 0,
          sq = 0;
        for (const p of o.men) {
          const d = t - p.at - (p.k - q.k) * 0.12;
          if (d > 0 && p.k >= q.k) {
            const z = Math.exp(-d * 8) * Math.sin(d * 21) * (p === q ? 0.34 : 0.13);
            sq += z;
          }
          if (d > 0 && p.k < q.k) sink += Math.exp(-d * 8) * Math.sin(d * 21) * 0.02 * m;
        }
        return {
          x: o.x + dx + q.dx,
          y: y0 - q.y * (1 - (Math.abs(dx) / o.h) * 0.25) + sink,
          lean: a,
          sq: clamp(sq, -0.2, 0.4) + 0.03 * Math.sin(t * 9 + q.k * 5),
        };
      };

      return (g, t) => {
        for (const o of towers) {
          const pop = ease.elastic(span(t, 0.0, 0.6)),
            out = ease.in(span(t, 4.05, 4.6)),
            px = o.x + o.side * out * 1.0 * s;
          if (out < 1) {
            shadow(g, px, floor, 0.55 * BASE * pop);
            g.save();
            g.translate(px, floor);
            g.scale(1, pop);
            K.pic(g, pedestal(o.color), 0, -0.19 * BASE, BASE);
            g.restore();
          }
          for (const q of o.men) {
            const z = m;
            if (t < q.at) {
              // he jumps up from the wings in a high arc
              const u = (t - q.at + 0.5) / 0.5;
              if (u <= 0) continue;
              const goal = standing(o, q, q.at),
                from = o.side < 0 ? -z : c.W + z,
                y1 = floor,
                high = 0.3 * s;
              const y = lerp(y1, goal.y, u) - 4 * u * (1 - u) * high - Math.sin(u * Math.PI) * q.y * 0.25;
              shadow(g, lerp(from, goal.x, u), floor, 0.35 * z, floor - y, 0.3);
              body(g, q.who, lerp(from, goal.x, u), y, z, { sq: -0.14, spin: (1 - u) * TAU * -o.side });
              continue;
            }
            const f = t - FALL - q.late;
            if (f < 0) {
              const p = standing(o, q, t);
              if (q.k * o.men.length < 1.5) shadow(g, o.x, y0, 0.32 * z);
              body(g, q.who, p.x, p.y, z, p);
              pow(g, p.x, p.y, z * 0.75, (t - q.at) / 0.3, '#fff3bd', 8, 0.3);
              continue;
            }
            // the tumble: free fall, two bounces, then laughing on the floor, then away
            const p = standing(o, q, FALL + q.late),
              ground = q.floor,
              deep = ground - p.y,
              T1 = Math.sqrt((2 * deep) / G),
              hb = Math.min(0.2 * s, deep * 0.22),
              T2 = 2 * Math.sqrt((2 * hb) / G),
              tb = f - T1;
            const u = clamp(f / (T1 + T2)),
              x = lerp(p.x, q.goal, u * (1.5 - 0.5 * u));
            let y = ground,
              sq = 0,
              lean = p.lean,
              spin = ease.sine(u) * q.turns * TAU;
            if (tb < 0) {
              y = p.y + (G * f * f) / 2;
              sq = -0.12 * clamp(f / T1);
            } else if (tb < T2) {
              const v = tb / T2;
              y = ground - 4 * v * (1 - v) * hb;
              sq = 0.25 * Math.exp(-tb * 16);
            }
            lean *= 1 - clamp(f / T1);
            const lie = tb - T2,
              go = span(t, q.gone, q.gone + 0.55);
            if (go >= 1) continue;
            let X = x;
            if (lie > 0) {
              const fun = clamp(lie * 6);
              sq = 0.3 * Math.exp(-lie * 9) + fun * 0.09 * Math.sin(lie * 34 + q.shake);
              y -= fun * Math.abs(Math.sin(lie * 17 + q.shake)) * 0.05 * z;
              lean = fun * 0.16 * Math.sin(lie * 11 + q.shake);
            } // ha ha ha!
            if (go > 0) {
              const v = go,
                d = x < c.x ? -1 : 1;
              X = x + d * v * (c.W / 2 - Math.abs(x - c.x) + z) * 1.05;
              y = ground - Math.abs(Math.sin(v * Math.PI * 2)) * 0.3 * s * (1 - v * 0.4);
              sq = 0.2 * Math.max(0, Math.cos(v * Math.PI * 4)) - 0.05;
              lean = d * 0.15;
              spin = d * ease.inOut(v) * TAU;
            }
            shadow(g, X, ground, 0.4 * z, ground - y);
            body(g, q.who, X, y, z, { sq, lean, spin });
            dust(g, x, ground, 0.55 * z, tb / 0.4);
            pow(g, x, ground - 0.1 * z, 0.8 * z, tb / 0.3, '#fff3bd', 8, 0.4);
            if (lie > 0.05 && go === 0 && lie < 0.6) {
              // little laughing lines above his head
              g.lineWidth = 0.05 * z;
              g.strokeStyle = q.color;
              g.beginPath();
              const r = z * (0.62 + 0.08 * Math.sin(lie * 34));
              for (const a of [-2.2, -1.85, -1.29, -0.94]) {
                g.moveTo(X + Math.cos(a) * r, y - 0.42 * z + Math.sin(a) * r);
                g.lineTo(X + Math.cos(a) * r * 1.24, y - 0.42 * z + Math.sin(a) * r * 1.24);
              }
              g.stroke();
            }
          }
        }
        bits(g, paper, t, 4.95);
        people(g, t);
      };
    },
  });
})();

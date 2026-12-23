/*
 * Animals and toys: ducks, penguins, monkeys and all their friends come by.
 *
 * The pictures from img/fx/ are the actors. The helpers at the top give them body
 * language: they stand on their feet, squash when they land, throw a shadow and
 * kick up dust. Most of them face left, so whoever walks to the right is flipped.
 */
(function () {
  'use strict';

  const { TAU, rand, pick, clamp, lerp, span, ease } = K;

  /* --------------------------------------------------------------- helpers */
  /** how far the feet are below the middle of each picture (1 = the size of the picture) */
  const FEET = {
    duck: 0.43,
    'baby-chick': 0.43,
    penguin: 0.42,
    monkey: 0.42,
    kangaroo: 0.4,
    turtle: 0.43,
    snail: 0.43,
    't-rex': 0.43,
    sauropod: 0.43,
    'teddy-bear': 0.42,
    'hatching-chick': 0.43,
  };

  /** paints something once and keeps it as a picture for K.pic (gradients are slow, pictures are fast) */
  const kept = {};
  function painted(name, w, h, paint) {
    if (!kept[name]) {
      const im = (kept[name] = document.createElement('canvas'));
      im.width = w;
      im.height = h;
      im.naturalWidth = w;
      paint(im.getContext('2d'), w, h);
    }
    return kept[name];
  }

  /** a sprite in other colours: steps = [how, colour] go over it one after the other, extra(q, im) may repair details */
  function dyed(name, key, steps, extra) {
    const im = FX.sprites[name];
    if (!im || !im.naturalWidth) return im;
    return painted(name + key, 256, 256, (q) => {
      q.drawImage(im, 0, 0, 256, 256);
      for (const [how, col] of steps) {
        q.globalCompositeOperation = how;
        q.fillStyle = col;
        q.fillRect(0, 0, 256, 256);
      }
      q.globalCompositeOperation = 'destination-in';
      q.drawImage(im, 0, 0, 256, 256);
      q.globalCompositeOperation = 'source-over';
      if (extra) extra(q, im);
    });
  }

  /**
   * An animal with its feet on x, y. It leans (rot) and squashes (q > 0 flat, q < 0 long) around its feet.
   * wear(size) may draw a hat or something else on it; there 0, 0 is the feet and the animal always faces left. im = a dyed picture.
   */
  function stand(g, name, x, y, size, { q = 0, rot = 0, flip = false, im = FX.sprites[name], wear } = {}) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale((flip ? -1 : 1) * (1 + q), 1 - q);
    K.pic(g, im, 0, -size * (FEET[name] || 0.43), size);
    if (wear) wear(size);
    g.restore();
  }

  /** soft shadow on the floor; up (0..1) = how high the thing is above it */
  function shadow(g, x, y, w, up = 0) {
    const im = painted('shadow', 128, 32, (q) => {
        const d = q.createRadialGradient(64, 64, 8, 64, 64, 64);
        d.addColorStop(0, 'rgba(45,10,25,.62)');
        d.addColorStop(0.55, 'rgba(45,10,25,.36)');
        d.addColorStop(1, 'rgba(45,10,25,0)');
        q.scale(1, 0.25);
        q.fillStyle = d;
        q.fillRect(0, 0, 128, 128);
      }),
      k = w * (1 - clamp(up) * 0.4);
    g.globalAlpha = 1 - clamp(up) * 0.7;
    g.drawImage(im, x - k / 2, y - k / 8, k, k / 4);
    g.globalAlpha = 1;
  }

  /** round things [x, y, r] filled in one go, so that they melt together */
  function blobs(g, list, color) {
    g.fillStyle = color;
    g.beginPath();
    for (const [x, y, r] of list)
      if (r > 0) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
    g.fill();
  }

  /** two little clouds of dust that roll to both sides after a landing; age = seconds since the landing */
  function dust(g, age, x, y, r, color = '#fff0d6', dark = '#d9ad84') {
    const k = age / 0.42;
    if (k <= 0 || k >= 1) return;
    const far = r * (0.3 + 1.15 * ease.out(k)),
      w = r * (1 - k * k),
      puffs = [];
    for (const side of [-1, 1])
      for (const [a, b, q] of [
        [0, 0.24, 0.3],
        [-0.3, 0.16, 0.22],
        [0.3, 0.12, 0.19],
        [0.06, 0.5, 0.2],
        [0.56, 0.06, 0.1],
      ])
        puffs.push([x + side * (far + a * w), y - b * w - r * 0.12 * k, q * w]);
    blobs(
      g,
      puffs.map(([m, n, q]) => [m - r * 0.05, n + r * 0.06, q]),
      dark
    );
    blobs(g, puffs, color);
  }

  /** a splash like a paper crown: soft spikes shoot up out of the water and sink back; k = 0..1 */
  function crown(g, k, x, y, w, h) {
    if (k <= 0 || k >= 1) return;
    const up = Math.sin(Math.PI * k ** 0.6),
      wide = w * (0.5 + 0.5 * ease.out(k)),
      tips = [0.55, 0.86, 1, 0.78, 0.5].map((v, i) => [x + (i - 2) * wide * (0.42 + 0.16 * k), y - h * v * up]);
    for (const [m, col] of [
      [1, '#6fcdf5'],
      [0.68, '#e6faff'],
    ]) {
      g.fillStyle = g.strokeStyle = col;
      g.lineWidth = w * 0.15 * m;
      g.beginPath();
      g.ellipse(x, y, wide * 0.95 * m, h * 0.12 * m, 0, 0, TAU);
      tips.forEach(([tx, ty], i) => {
        const a = x + (i - 2) * wide * 0.36 * m,
          b = wide * 0.25 * m,
          px = lerp(x, tx, m),
          py = lerp(y, ty, m),
          my = lerp(y, py, 0.4);
        g.moveTo(a - b, y);
        g.quadraticCurveTo(a - b * 0.5, my, px, py);
        g.quadraticCurveTo(a + b * 0.5, my, a + b, y);
      });
      g.fill();
      g.stroke();
    }
    blobs(
      g,
      tips.map(([tx, ty], i) => [lerp(x, tx, 1.22), ty - h * (0.16 + 0.1 * (i % 2)) * up, w * 0.075 * (1 - k)]),
      '#e6faff'
    );
  }

  /** the wobble of something soft that was hit: starts at 1 and swings out */
  const jelly = (age, speed = 22, calm = 7) => (age < 0 ? 0 : Math.exp(-age * calm) * Math.cos(age * speed));

  /** a colour between two others */
  const mix = (a, b, k) => {
    const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return `rgb(${[1, 3, 5].map((i) => Math.round(lerp(p(a, i), p(b, i), clamp(k)))).join()})`;
  };

  /** little stars that burst out of x, y; list = someStars() */
  function starBurst(g, age, x, y, list, life = 0.7, fall = 0) {
    const k = age / life;
    if (k <= 0 || k >= 1) return;
    for (const o of list) {
      const d = o.v * ease.out(k);
      g.fillStyle = o.col;
      K.star(g, x + Math.cos(o.a) * d, y + Math.sin(o.a) * d + fall * k * k, o.r * Math.min(1, k * 8) * (1 - k * k), 5, 0.5, o.a + k * 3);
      g.fill();
    }
  }
  const someStars = (c, n, v, r) =>
    c.many(n, (i) => ({
      a: (i / n) * TAU + rand(-0.2, 0.2),
      v: rand(0.6, 1) * v,
      r: rand(0.6, 1) * r,
      col: pick(['#ffd23f', '#fff3b0', '#ff9ad5', '#7fe3ff']),
    }));

  /* ---------------------------------------------------------- the effects */

  // a mother duck waddles off, her children jump from the letter into line; the last one hatches late and has to run
  FX.add({
    name: 'duck-parade',
    sfx: 'quacks',
    time: 2.6,
    make(c) {
      const u = c.u * 1.3,
        dir = c.x < c.W / 2 ? 1 : -1,
        y = c.floor + c.s * 0.09,
        top = c.y - c.s * 0.33;
      const big = 26 * u,
        small = 14 * u,
        gap = 11.5 * u,
        kids = 5,
        late = 1.1,
        hats = K.shuffle(['#ff4d6d', '#4f9dff', '#6be36b', '#ff7ac6', '#a47bff']);
      const way = (dir > 0 ? c.W - c.x : c.x) + small,
        speed = (way + gap * (kids + 0.5)) / 2.5; // fast enough for the last one to leave in time
      const place = (i, t) => speed * t - (i ? gap * (i + 0.6) : 0); // how far number i has walked (0 = mother)
      c.sound('pop', late);
      const hat = (i) => (s) => {
        // party hats, and an egg shell for the last one
        g2.save();
        g2.translate(-s * 0.07, -s * 0.78);
        g2.rotate(-0.16);
        if (i === kids) {
          g2.fillStyle = '#d9c9f2';
          g2.beginPath();
          g2.arc(0, s * 0.04, s * 0.22, Math.PI, 0);
          for (let j = 3; j >= -3; j--) g2.lineTo(j * s * 0.073, s * (j % 2 ? 0.1 : 0.03));
          g2.fill();
          g2.fillStyle = '#fff';
          g2.beginPath();
          g2.ellipse(s * 0.06, -s * 0.05, s * 0.1, s * 0.07, 0.5, 0, TAU);
          g2.fill();
        } else {
          g2.fillStyle = hats[i];
          g2.beginPath();
          g2.moveTo(-s * 0.15, s * 0.05);
          g2.lineTo(0, -s * 0.3);
          g2.lineTo(s * 0.15, s * 0.05);
          g2.quadraticCurveTo(0, s * 0.1, -s * 0.15, s * 0.05);
          g2.fill();
          g2.fillStyle = 'rgba(255,255,255,.45)';
          g2.beginPath();
          g2.moveTo(s * 0.02, s * 0.075);
          g2.lineTo(0, -s * 0.3);
          g2.lineTo(s * 0.09, s * 0.065);
          g2.fill();
          K.ball(g2, 0, -s * 0.3, s * 0.065, '#ffd23f');
        }
        g2.restore();
      };
      let g2 = null;
      function waddle(g, name, x, size, t, i, o = {}) {
        const a = t * 7.5 + i * 0.9,
          up = Math.abs(Math.sin(a)) * size * 0.05;
        shadow(g, x, y, size * 0.95);
        if (name === 'duck')
          for (const k of [1, -1]) {
            // the picture has no feet: draw them
            const b = a + (k > 0 ? 0 : Math.PI),
              fx = x + dir * Math.cos(b) * size * 0.17,
              fy = y - Math.max(0, Math.sin(b)) * size * 0.12;
            g.strokeStyle = g.fillStyle = k > 0 ? '#e06a12' : '#ff9a2b';
            g.lineWidth = size * 0.05;
            g.beginPath();
            g.moveTo(x, y - size * 0.18);
            g.lineTo(fx, fy - size * 0.02);
            g.stroke();
            g.beginPath();
            g.ellipse(fx + dir * size * 0.05, fy, size * 0.105, size * 0.04, 0, 0, TAU);
            g.fill();
          }
        stand(g, name, x, y - up - (name === 'duck' ? size * 0.07 : 0), size, {
          flip: dir > 0,
          rot: Math.sin(a) * 0.13 + dir * (o.lean || 0),
          q: o.q || 0,
          wear: i && hat(i),
        });
      }
      return (g, t) => {
        g2 = g;
        for (let i = kids; i >= 1; i--) {
          const last = i === kids,
            land = last ? late + 0.38 : (6 * u + gap * (i + 0.6)) / speed,
            jump = Math.max(land - 0.36, 0);
          const wait = place(i, land) - 6 * u,
            catchUp = last ? wait * (1 - ease.inOut(span(t, land + 0.08, land + 0.7))) : 0;
          const x1 = c.x + dir * 6 * u; // everybody lands right in front of the letter
          if (t < jump) {
            // waiting on top of the letter
            const up = ease.back(span(t, last ? 0.55 : jump - 0.12, last ? 0.75 : jump - 0.02));
            if (last && up > 0)
              stand(g, 'hatching-chick', c.x, top, small * 1.2 * up, {
                rot: Math.sin(t * 26) * 0.16 * span(t, 0.7, 1),
                flip: dir > 0,
                q: 0.25 * span(t, jump - 0.12, jump),
              });
            else if (up > 0)
              stand(g, 'baby-chick', c.x - dir * 6 * u * (1 - span(t, jump - 0.07, jump)), top, small * up, {
                flip: dir > 0,
                q: 0.3 * span(t, jump - 0.05, jump),
                wear: hat(i),
              });
          } else if (t < land) {
            // the jump
            const k = span(t, jump, land),
              x = lerp(c.x, x1, k);
            shadow(g, x, y, small, 1 - k);
            stand(g, 'baby-chick', x, lerp(top, y, k) - 4 * 9 * u * k * (1 - k), small, {
              flip: dir > 0,
              q: -0.16,
              rot: dir * lerp(-0.5, 0.35, k),
              wear: hat(i),
            });
          } else {
            const x = c.x + dir * (place(i, t) - catchUp),
              run = last ? span(t, land + 0.05, land + 0.2) * (1 - span(t, land + 0.55, land + 0.75)) : 0;
            if (run > 0)
              for (let j = 1; j < 7; j++) {
                const a = (t * 6 + j / 6) % 1;
                blobs(g, [[x - dir * (small * 0.3 + a * 17 * u), y - a * 4 * u - u, (1 - a) * 2.6 * u * run]], '#ffeccb');
              }
            waddle(g, 'baby-chick', x, small, t * (1 + run * 1.4), i, { q: 0.34 * jelly(t - land), lean: run * 0.34 });
          }
          dust(g, t - land, x1, y, small * (last ? 0.7 : 0.45));
        }
        const e = t - late; // the lower half of the egg falls apart
        if (e > 0 && e < 0.6)
          for (const q of [-1, 1]) {
            g.save();
            g.translate(c.x + q * (2 + e * 34) * u, top - 3 * u - 34 * e * u + 150 * e * e * u);
            g.rotate(q * e * 9);
            g.fillStyle = q > 0 ? '#f3ecff' : '#cdbbee';
            g.beginPath();
            g.moveTo(0, -small * 0.12);
            g.lineTo(q * small * 0.14, -small * 0.02);
            g.lineTo(q * small * 0.34, -small * 0.14);
            g.quadraticCurveTo(q * small * 0.34, small * 0.3, 0, small * 0.34);
            g.closePath();
            g.fill();
            g.restore();
          }
        const x = c.x + dir * place(0, t);
        waddle(g, 'duck', x, big * (0.55 + 0.45 * ease.back(span(t, 0, 0.22))), t, 0, { q: 0.2 * jelly(t - 0.1) });
        const quack = (t * 1.9) % 1; // quack, quack!
        if (quack < 0.4) {
          g.strokeStyle = '#fff6d0';
          g.lineWidth = u;
          g.beginPath();
          for (const a of [-0.55, 0, 0.55]) {
            const r = (4 + quack * 14) * u,
              q = r + (1 - quack / 0.4) * 4.5 * u,
              hx = x + dir * big * 0.42,
              hy = y - big * 0.72;
            g.moveTo(hx + dir * Math.cos(a) * r, hy + Math.sin(a) * r);
            g.lineTo(hx + dir * Math.cos(a) * q, hy + Math.sin(a) * q);
          }
          g.stroke();
        }
      };
    },
  });

  // the sea rises in front of the stage and three dolphins leap through a striped hoop on top of the letter
  FX.add({
    name: 'dolphin-jump',
    sfx: 'splash',
    time: 2.6,
    make(c) {
      const u = c.u,
        dir = c.x < c.W / 2 ? 1 : -1,
        sea = c.floor + c.s * 0.17,
        R = 14 * u,
        ringY = c.y - c.s * 0.33 - R * 0.95;
      const deep = sea + 12 * u,
        wide = 33 * u,
        fly = 0.98;
      const jumps = [27, 25, 19].map((size, i) => ({
        t0: 0.02 + i * 0.47,
        size: size * u,
        spin: i === 2 ? 1 : 0,
        stars: someStars(c, 9, 24 * u, 3.4 * u),
        drops: [0, 1].map(() =>
          c.many(9, (j) => ({
            x: (j / 8 - 0.5) * 9 * u,
            vx: (j / 8 - 0.5) * 58 * u + rand(-5, 5) * u,
            vy: rand(62, 100) * u * (1.2 - Math.abs(j / 8 - 0.5)),
            r: rand(0.9, 1.9) * u,
          }))
        ),
      }));
      const at = (k) => [c.x + dir * lerp(-wide, wide, k), deep - (deep - ringY) * 4 * k * (1 - k)];
      const wave = (x, t) => Math.sin(x / (9 * u) + t * 5) * 0.9 * u + Math.sin(x / (4.3 * u) - t * 7) * 0.45 * u;
      const surface = (g, y, t, off) => {
        g.beginPath();
        for (let x = -2 * u; x <= c.W + 5 * u; x += 3.5 * u) g.lineTo(x, y + wave(x + off, t));
      };
      let paint = null;
      function hoop(g, near, k) {
        // one half behind the dolphins, one half in front
        const a0 = near === dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.lineCap = 'butt';
        for (const [w, col, dash] of [
          [3.8, '#b3123f'],
          [3.1, '#ff3d63'],
          [3.1, '#fff6e2', 1],
          [0.7, 'rgba(255,255,255,.75)'],
        ]) {
          const thin = w < 1 ? 0.5 * u : 0;
          g.lineWidth = w * u;
          g.strokeStyle = col;
          g.setLineDash(dash ? [3.7 * u, 3.7 * u] : []);
          g.beginPath();
          g.ellipse(c.x + thin, ringY - thin, 6.4 * u * k, R * k, 0, a0, a0 + Math.PI);
          g.stroke();
        }
        g.setLineDash([]);
        g.lineCap = 'round';
      }
      return (g, t) => {
        if (!paint) {
          paint = g.createLinearGradient(0, sea, 0, c.H);
          for (const [k, col] of [
            [0, 'rgba(40,196,245,.95)'],
            [0.16, 'rgba(24,146,232,.8)'],
            [1, 'rgba(12,70,190,.5)'],
          ])
            paint.addColorStop(k, col);
        }
        const level = sea + (c.H - sea + 6 * u) * (1 - ease.out(span(t, -0.04, 0.2)) + ease.in(span(t, 2.05, 2.55))),
          pop = ease.back(span(t, 0, 0.25)) * (1 - ease.in(span(t, 2.05, 2.35)));
        g.strokeStyle = '#7fe0f7';
        g.lineWidth = 5 * u;
        surface(g, level + 0.4 * u, -t, 40 * u);
        g.stroke();
        for (const d of jumps) {
          const past = t - d.t0 - fly * 0.5;
          if (past > 0 && past < 0.35) K.glow(g, c.x, ringY, R * 2.2, '#ffe27a', 0.6 * (1 - past / 0.35));
        } // the hoop lights up behind the dolphin that goes through
        hoop(g, false, pop);
        for (const d of jumps) {
          const k = (t - d.t0) / fly;
          if (k <= 0 || k >= 1) continue;
          const [x, y] = at(k),
            [x2, y2] = at(k + 0.01),
            head = Math.atan2(y2 - y, x2 - x) + (dir > 0 ? Math.PI / 4 : Math.PI * 0.75) + dir * d.spin * TAU * ease.inOut(span(k, 0.5, 0.86));
          K.sprite(g, 'dolphin', x, y, d.size, { flip: dir > 0, rot: head, sx: 0.96, sy: 1.04 });
        }
        hoop(g, true, pop);
        crown(g, t / 0.5, c.x, level, 17 * u, 15 * u); // the first wave splashes against the letter
        for (const d of jumps) {
          const past = t - d.t0 - fly * 0.5;
          starBurst(g, past, c.x, ringY, d.stars, 0.6);
          for (const q of [0, 1]) {
            const age = t - d.t0 - fly * (q ? 0.88 : 0.1),
              x = c.x + dir * wide * (q ? 0.76 : -0.8);
            if (age < 0 || age > 0.8) continue;
            crown(g, age / 0.6, x, level, d.size * 0.52, d.size * (q ? 0.75 : 0.6));
            for (const o of d.drops[q]) {
              const vy = -o.vy + 250 * u * age;
              g.fillStyle = o.r > 1.4 * u ? '#e6fbff' : '#8fe3fb';
              K.drop(g, x + o.x + o.vx * age, level - o.vy * age + 125 * u * age * age, o.r * (1 - age * 0.6), Math.atan2(vy, o.vx) - Math.PI / 2);
              g.fill();
            }
          }
        }
        g.fillStyle = paint;
        surface(g, level, t, 0);
        g.lineTo(c.W, c.H);
        g.lineTo(0, c.H);
        g.fill();
        g.strokeStyle = '#f2fdff';
        g.lineWidth = 0.9 * u;
        surface(g, level, t, 0);
        g.stroke();
        g.strokeStyle = 'rgba(190,240,255,.55)';
        g.lineWidth = 0.7 * u;
        surface(g, level + 3.4 * u, t * 0.8, 15 * u);
        g.stroke();
      };
    },
  });

  // a merry-go-round unfolds around the letter: painted horses go up and down under a striped roof, then it lifts off
  FX.add({
    name: 'carousel',
    sfx: 'musicbox',
    time: 2.6,
    hide: 2.48,
    make(c) {
      const u = c.u,
        s = c.s,
        R = s * 0.86,
        tilt = 0.25,
        n = 6,
        stripes = 14,
        wide = TAU / stripes,
        dir = pick([1, -1]),
        start = rand(0, TAU);
      const roofY = c.y - s * 0.64,
        roofH = s * 0.36,
        base = c.floor + s * 0.03,
        size = s * 0.55;
      const horses = ['#ffffff', '#ff86c8', '#ffd93d', '#6fd3ff', '#bd9bff', '#86ee98'].map((col) =>
        dyed(
          'carousel-horse',
          col,
          [
            ['saturation', '#808080'],
            ['screen', '#a8a8a8'],
            ['multiply', col],
            ['color-dodge', '#262626'],
          ],
          (q, im) => {
            for (const [x, y, w, h] of [
              [95, 87, 66, 42],
              [118, 0, 20, 88],
              [118, 159, 20, 97],
            ])
              q.drawImage(im, x, y, w, h, x, y, w, h); // saddle and pole stay as they are
          }
        )
      );
      return (g, t) => {
        const open = ease.back(span(t, 0, 0.38)),
          away = ease.in(span(t, 1.95, 2.48)),
          up = -(c.floor + size * 0.7) * away;
        const turn = start + dir * (t * 2.5 + 0.8 * ease.in(span(t, 1.8, 2.5))),
          r = R * open,
          ry = lerp(c.y - s * 0.2, roofY, open) + up,
          rh = roofH * (0.6 + 0.4 * open);
        const rim = (a, k = 1.12) => [c.x + Math.cos(a) * r * k, ry + Math.sin(a) * r * k * tilt];
        const fr = R * 1.2 * open * (1 - away); // the round floor
        if (fr > 0)
          for (const [k, y, col] of [
            [1, 0.055, '#a8440f'],
            [1, 0, '#ffb03b'],
            [0.93, 0, '#fff1d6'],
            [0.66, 0, '#ff8fb1'],
          ]) {
            g.fillStyle = col;
            g.beginPath();
            g.ellipse(c.x, base + y * s, fr * k, fr * k * tilt, 0, 0, TAU);
            g.fill();
          }
        g.fillStyle = '#7d1838';
        g.beginPath();
        g.ellipse(c.x, ry, r * 1.12, r * 1.12 * tilt, 0, 0, TAU);
        g.fill(); // the inside of the roof
        K.glow(g, c.x, lerp(c.y, ry, 0.5), R * 1.2 * open, '#ffb347', 0.5 * (1 - away));
        let letterDrawn = false;
        const drawLetter = () => {
          letterDrawn = true;
          const q = 0.07 * jelly(t, 20, 5);
          K.letter(g, c.ch, c.x, c.y + s * 0.35 * q, s, c.color, { sx: 1 + q, sy: 1 - q });
        };
        const list = horses.map((im, i) => ({ im, i, a: turn + (i / n) * TAU })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
        for (const h of list) {
          // from the back to the front, the letter in the middle
          const z = Math.sin(h.a),
            k = (1 + 0.16 * z) * open,
            bob = t * 7 + h.i * Math.PI + h.i;
          if (z > 0 && !letterDrawn) drawLetter();
          const [x, y1] = rim(h.a, 1),
            y2 = base + z * r * tilt + up;
          for (const [w, col, dx] of [
            [0.034, '#b56a12', 0],
            [0.024, '#ffc23d', 0.004],
            [0.007, '#fff3b8', 0.007],
          ]) {
            g.strokeStyle = col;
            g.lineWidth = w * s * k;
            g.beginPath();
            g.moveTo(x + dx * s, y1);
            g.lineTo(x + dx * s, y2);
            g.stroke();
          }
          K.pic(g, h.im, x, lerp(y1, y2, 0.57) + Math.sin(bob) * s * 0.085, size * k, {
            flip: z * dir < 0,
            sx: 0.4 + 0.6 * Math.abs(z),
            sy: 1,
            rot: Math.cos(bob) * 0.07,
          });
        }
        if (!letterDrawn) drawLetter();
        // the roof: stripes from the back to the front, then the scalloped edge
        const parts = Array.from({ length: stripes }, (_, i) => ({ i, a: turn + (i + 0.5) * wide })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
        const col = (i, a) => {
          const k = 0.5 - 0.5 * Math.cos(a - 0.5);
          return i % 2 ? mix('#ff4a6e', '#c01443', k) : mix('#fff4dd', '#f3bd94', k);
        };
        for (const o of parts) {
          const [x0, y0] = rim(o.a - wide / 2),
            [x1, y1] = rim(o.a + wide / 2),
            [mx, my] = rim(o.a, 1.14),
            top = ry - rh;
          g.fillStyle = col(o.i, o.a);
          g.beginPath();
          g.moveTo(c.x, top);
          g.quadraticCurveTo(lerp(c.x, x0, 0.42), lerp(top, y0, 0.72), x0, y0);
          g.quadraticCurveTo(mx, my, x1, y1);
          g.quadraticCurveTo(lerp(c.x, x1, 0.42), lerp(top, y1, 0.72), c.x, top);
          g.fill();
        }
        for (const o of parts)
          if (Math.sin(o.a) > -0.05) {
            const [x0, y0] = rim(o.a - wide / 2),
              [x1, y1] = rim(o.a + wide / 2),
              [mx, my] = rim(o.a);
            g.fillStyle = col(o.i + 1, o.a);
            g.beginPath();
            g.moveTo(x0, y0);
            g.quadraticCurveTo(mx, my + s * 0.17 * open, x1, y1);
            g.fill();
          }
        g.strokeStyle = '#ffc23d';
        g.lineWidth = 1.1 * u;
        g.beginPath();
        g.ellipse(c.x, ry, r * 1.12, r * 1.12 * tilt, 0, 0, Math.PI);
        g.stroke();
        for (const o of parts)
          if (Math.sin(o.a - wide / 2) > -0.05) {
            const [x, y] = rim(o.a - wide / 2);
            K.glow(g, x, y, 4 * u, '#ffd23f', 0.8);
            K.ball(g, x, y, 1.1 * u, '#fff3b0');
          }
        const fy = ry - rh,
          h = 6 * u * open,
          w = (a) => Math.sin(t * 12 + a) * u; // a flag on top
        g.strokeStyle = '#ffc23d';
        g.lineWidth = 0.8 * u;
        g.beginPath();
        g.moveTo(c.x, fy);
        g.lineTo(c.x, fy - h);
        g.stroke();
        g.fillStyle = '#4f9dff';
        g.beginPath();
        g.moveTo(c.x, fy - h);
        g.quadraticCurveTo(c.x + h * 0.5, fy - h + w(0), c.x + h, fy - h * 0.72 + w(1));
        g.lineTo(c.x, fy - h * 0.42);
        g.fill();
        K.ball(g, c.x, fy, 1.6 * u, '#ffd23f');
      };
    },
  });

  // penguins slide on their bellies down an ice slide that grows from the top of the letter, and shoot off through the snow
  FX.add({
    name: 'penguin-slide',
    sfx: 'whooshes',
    time: 2.6,
    make(c) {
      const u = c.u,
        dir = c.x < c.W / 2 ? 1 : -1,
        top = c.y - c.s * 0.38,
        low = c.floor + c.s * 0.08,
        long = 52 * u,
        lip = 11 * u,
        size = 24 * u,
        ride = 0.72;
      /** a point on the slide, q = 0 (on the letter) .. 1 (the end that points up) */
      const slide = (q) => [
        c.x + dir * long * q,
        q < 0.76 ? lerp(top, low, 1 - (0.5 + 0.5 * Math.cos(Math.PI * clamp(q / 0.76)))) : low - lip * ((q - 0.76) / 0.24) ** 2,
      ];
      const [ex, ey] = slide(1),
        way = (dir > 0 ? c.W - ex : ex) + size * 0.6,
        vx = Math.max(110 * u, way / 0.62);
      const birds = [0, 1, 2, 3, 4].map((i) => ({
        t0: i * 0.27 - 0.04,
        size: size * [1, 0.9, 1.05, 0.88, 0.66][i],
        spin: i === 3 ? 1 : 0,
        snow: c.many(16, () => ({ a: rand(-0.2, 1.5), v: rand(25, 85) * u, r: rand(0.8, 2.4) * u })),
      }));
      const flakes = c.many(26, () => ({ x: rand(0, c.W), y: rand(-0.3, 0.7) * c.H, v: rand(16, 34) * u, r: rand(0.5, 1.1) * u, q: rand(0, TAU) }));
      const bird = painted('belly-penguin', 256, 256, (q) => {
        // a penguin on its belly, seen from the side
        const fill = (col, path) => {
            q.fillStyle = col;
            q.beginPath();
            path();
            q.fill();
          },
          oval = (x, y, a, b, r = 0) => q.ellipse(x, y, a, b, r, 0, TAU);
        const back = q.createLinearGradient(150, 60, 110, 190);
        back.addColorStop(0, '#8d4fb5');
        back.addColorStop(0.5, '#622c96');
        back.addColorStop(1, '#3f1d78');
        const front = q.createLinearGradient(0, 110, 0, 192);
        front.addColorStop(0, '#fdf7ff');
        front.addColorStop(1, '#d9c3f4');
        const beak = q.createLinearGradient(0, 104, 0, 134);
        beak.addColorStop(0, '#ffb648');
        beak.addColorStop(1, '#f0602a');
        fill('#e8572f', () => oval(228, 174, 25, 10, 0.1));
        fill('#ff8f3f', () => oval(231, 160, 25, 10, -0.25));
        fill(back, () => {
          q.moveTo(214, 122);
          q.lineTo(253, 112);
          q.lineTo(232, 150);
        });
        fill(back, () => {
          q.moveTo(62, 62);
          q.bezierCurveTo(96, 54, 116, 82, 138, 86);
          q.bezierCurveTo(194, 88, 240, 108, 238, 146);
          q.bezierCurveTo(234, 180, 196, 192, 140, 192);
          q.bezierCurveTo(84, 192, 40, 178, 24, 148);
          q.bezierCurveTo(8, 112, 26, 70, 62, 62);
        });
        fill(front, () => {
          q.moveTo(24, 132);
          q.bezierCurveTo(30, 180, 90, 192, 140, 192);
          q.bezierCurveTo(190, 192, 226, 184, 236, 156);
          q.bezierCurveTo(200, 170, 142, 170, 112, 156);
          q.bezierCurveTo(92, 146, 86, 134, 84, 112);
          q.bezierCurveTo(82, 84, 58, 78, 42, 86);
          q.bezierCurveTo(26, 94, 20, 114, 24, 132);
        });
        fill(beak, () => {
          q.moveTo(34, 104);
          q.bezierCurveTo(14, 104, 0, 116, 3, 122);
          q.bezierCurveTo(8, 131, 26, 134, 38, 128);
          q.bezierCurveTo(46, 120, 44, 106, 34, 104);
        });
        fill('#3a2340', () => K.box(q, 50, 94, 9, 18, 4.5));
        fill('#fff', () => oval(56, 98, 2, 3));
        fill('rgba(255,120,150,.5)', () => oval(68, 126, 10, 7));
        q.strokeStyle = 'rgba(255,255,255,.28)';
        q.lineWidth = 7;
        q.lineCap = 'round';
        q.beginPath();
        q.moveTo(138, 97);
        q.quadraticCurveTo(190, 99, 218, 124);
        q.stroke();
      });
      function penguin(g, x, y, s, rot, flap) {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale((-dir * s) / 256, s / 256);
        g.drawImage(bird, -128, -190);
        g.translate(2, -62);
        g.rotate(flap);
        g.fillStyle = '#3f1d78';
        g.beginPath();
        g.ellipse(36, 2, 42, 14, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#7a41a8';
        g.beginPath();
        g.ellipse(36, -2, 38, 11, 0, 0, TAU);
        g.fill();
        g.restore();
      }
      return (g, t) => {
        const show = ease.out(span(t, 0, 0.24)),
          gone = ease.in(span(t, 1.45, 2.05)),
          sink = ease.in(span(t, 1.95, 2.4)) * 16 * u;
        g.fillStyle = '#fff';
        for (const f of flakes) {
          g.globalAlpha = Math.min(1, t * 4, (2.6 - t) * 3) * 0.9;
          K.circle(g, f.x + Math.sin(t * 2 + f.q) * 2 * u, f.y + f.v * t, f.r);
          g.fill();
        }
        g.globalAlpha = 1;
        if (gone < 0.98) {
          // the slide: thick ice with snow on it
          const pts = [];
          for (let i = 0; i <= 26; i++) {
            const [x, y] = slide(lerp(gone, show, i / 26));
            pts.push([x, y + sink]);
          }
          const band = (a, b, col) => {
            g.fillStyle = col;
            g.beginPath();
            pts.forEach(([x, y]) => g.lineTo(x, y + a));
            for (let i = pts.length - 1; i >= 0; i--) {
              const q = lerp(gone, show, i / 26);
              g.lineTo(
                pts[i][0] - dir * (q > 0.99 ? 2 * u : 0),
                Math.min(low + 3 * u, pts[i][1] + b + (q > 0.6 ? (q - 0.6) * 40 * u : 0)) + (b > 6 * u ? Math.abs(Math.sin(i * 1.9)) * 2.2 * u : 0)
              );
            }
            g.fill();
          };
          shadow(g, lerp(pts[8][0], pts[26][0], 0.6), low + 2.6 * u, long * 0.8 * show);
          band(0, 7.4 * u, '#3f9fe0');
          band(0, 5 * u, '#86d3fb');
          band(0.6 * u, 2.6 * u, '#c9efff');
          g.strokeStyle = '#ffffff';
          g.lineWidth = 2 * u;
          g.beginPath();
          pts.forEach(([x, y]) => g.lineTo(x, y + 0.3 * u));
          g.stroke();
          if (gone < 0.05)
            blobs(
              g,
              [
                [-7, 1.5, 3.4],
                [-3.4, 0.4, 4.4],
                [1.5, 0.6, 4.6],
                [6, 1.8, 3.6],
              ].map(([x, y, r]) => [c.x + x * u, top + y * u, r * u * show]),
              '#fff'
            );
        }
        for (const b of birds) {
          const k = t - b.t0;
          if (k < 0) continue;
          const fly = k - ride;
          if (fly < 0) {
            const at = (s) => slide(clamp(s / ride) ** 1.7),
              [x, y] = at(k),
              [x2, y2] = at(k + 0.02),
              pop = ease.back(span(k, 0, 0.14));
            if (k > 0.2)
              blobs(
                g,
                b.snow.slice(0, 11).map((o, j) => {
                  const w = (t * 5 + j / 11) % 1,
                    [a, d] = at(k - w * 0.2);
                  return [a - dir * (4 + w * 5) * u, d - (0.4 + (w * o.v * 0.09) / u) * u, o.r * 0.95 * (1 - w)];
                }),
                '#fff'
              );
            penguin(g, x, y - u, b.size * pop, Math.atan2(y2 - y, x2 - x) - (dir > 0 ? 0 : Math.PI), 0.15 + Math.sin(t * 20) * 0.1);
          } else {
            const x = ex + dir * vx * fly,
              y = ey - 66 * u * fly + 56 * u * fly * fly,
              up = Math.atan2(-66 * u + 112 * u * fly, vx) * dir;
            if (Math.abs(x - c.W / 2) < c.W / 2 + size)
              penguin(g, x, y, b.size, up + dir * b.spin * TAU * ease.inOut(span(fly, 0.05, 0.5)), -0.9 + Math.sin(t * 34) * 0.55);
            if (fly < 0.6) {
              const a = fly / 0.6,
                far = ease.out(a);
              const cloud = [
                [2, 2, 3],
                [5, 6, 3.4],
                [9, 9, 2.8],
                [8, 3, 2.4],
                [13, 11, 2],
              ].map(([q, r, w]) => [ex + dir * q * far * u, ey - r * far * u + 6 * a * u, w * u * (1 - a * a)]);
              blobs(
                g,
                cloud.map(([x1, y1, r]) => [x1 - 0.5 * u, y1 + 0.7 * u, r]),
                '#a9dbf7'
              );
              blobs(g, cloud, '#ffffff');
              blobs(
                g,
                b.snow.map((o) => [ex + dir * Math.cos(o.a) * o.v * fly, ey - Math.sin(o.a) * o.v * fly + 90 * u * fly * fly, o.r * (1 - a)]),
                '#fff'
              );
            }
          }
        }
      };
    },
  });

  // two monkeys do a trapeze act on jungle vines over the letter: twice they let go, turn a somersault and swap vines
  FX.add({
    name: 'monkey-swing',
    sfx: 'whooshes',
    time: 2.6,
    make(c) {
      const u = c.u,
        size = 25 * u,
        away = 29 * u,
        inside = 14 * u,
        outside = 21 * u,
        top = -5 * u,
        low = Math.max(17 * u, c.y - c.s * 0.36 - size * 0.55),
        L = low - top;
      const T = [0, 0.56, 0.96, 1.34, 1.72, 2.12, 2.56]; // swing in, swap, swing out and in, swap, swing out
      const leaves = c.many(22, () => ({
        a: rand(-Math.PI, 0),
        v: rand(18, 50) * u,
        r: rand(2.4, 4.6) * u,
        q: rand(0, TAU),
        s: pick([-1, 1]) * rand(3, 7),
        col: pick(['#3fbf4f', '#7ddc4a', '#1f9a5a', '#b6e84f']),
      }));
      const stars = [0, 1].map(() => someStars(c, 9, 22 * u, 3 * u));
      const ape = dyed('monkey', '-round', [], (q) => {
        // the picture sits on the floor with a flat bottom: make it round for flying
        q.globalCompositeOperation = 'destination-over';
        for (const [x, y, a, b, col] of [
          [45, 235, 19, 17, '#cf86ae'],
          [154, 235, 20, 17, '#cf86ae'],
          [138, 230, 56, 17, '#6d374a'],
        ]) {
          q.fillStyle = col;
          q.beginPath();
          q.ellipse(x, y, a, b, 0, 0, TAU);
          q.fill();
        }
      });
      c.sound('twirl', T[1]);
      c.sound('twirl', T[4]);
      /** where the end of a vine is: side -1 = the left one, 1 = the right one */
      function hand(side, t) {
        const edge = (side > 0 ? c.W - c.x : c.x) - away + size,
          end = Math.min(edge, L * 0.8),
          turn = (i, a, b) => lerp(a, b, ease.sine(span(t, T[i], T[i + 1])));
        const d =
          t < T[1]
            ? turn(0, -outside, inside)
            : t < T[2]
              ? inside - 4 * u * Math.sin(Math.PI * span(t, T[1], T[2]))
              : t < T[3]
                ? turn(2, inside, -outside)
                : t < T[4]
                  ? turn(3, -outside, inside)
                  : t < T[5]
                    ? inside - 4 * u * Math.sin(Math.PI * span(t, T[4], T[5]))
                    : lerp(inside, -end, ease.in(span(t, T[5], T[6])));
        const up = 52 * u * ease.in(span(t, T[5] + 0.06, T[6])),
          drop = 24 * u * (1 - ease.back(span(t, 0, 0.3))),
          len = L - drop;
        return {
          px: c.x + side * away,
          py: top - up,
          x: c.x + side * (away - d),
          y: top - up + Math.sqrt(Math.max(1, len * len - d * d)),
          tilt: (side * d) / len,
        };
      }
      function vine(g, h, bend) {
        const mx = (h.px + h.x) / 2 + bend,
          my = (h.py + h.y) / 2,
          n = Math.max(2, Math.floor(L / (7 * u)));
        for (const [w, col, d] of [
          [2.4, '#1c6b3a', 0],
          [1.6, '#4cb74b', 0.15],
          [0.5, '#c4f07a', 0.5],
        ]) {
          g.strokeStyle = col;
          g.lineWidth = w * u;
          g.beginPath();
          g.moveTo(h.px + d * u, h.py);
          g.quadraticCurveTo(mx + d * u, my, h.x + d * u, h.y + 5 * u);
          g.stroke();
        }
        for (let i = 1; i < n; i++) {
          const k = 1 - i / n,
            a = (1 - k) ** 2 * h.px + 2 * k * (1 - k) * mx + k * k * h.x,
            b = (1 - k) ** 2 * h.py + 2 * k * (1 - k) * my + k * k * h.y,
            s = i % 2 ? 1 : -1;
          g.fillStyle = i % 2 ? '#6ad455' : '#2f9a4a';
          K.leaf(g, a + s * 3.4 * u, b + u, 3.7 * u, s * 0.45 + (s < 0 ? Math.PI : 0));
          g.fill();
        }
      }
      return (g, t, p) => {
        const L1 = hand(-1, t),
          R1 = hand(1, t),
          L0 = hand(-1, t - 0.08),
          R0 = hand(1, t - 0.08);
        vine(g, L1, (L0.x - L1.x) * 0.5);
        vine(g, R1, (R0.x - R1.x) * 0.5);
        [T[1], T[4]].forEach((q, i) => starBurst(g, t - q - 0.14, c.x, low + size * 0.35, stars[i], 0.6));
        for (const me of [-1, 1]) {
          // me = the side where this monkey starts
          const swap = t < T[1] ? -1 : t < T[2] ? 0 : t < T[4] ? -1 : t < T[5] ? 1 : -1,
            side = t < T[1] || t >= T[5] ? me : t < T[4] ? -me : me;
          if (swap < 0) {
            const h = side < 0 ? L1 : R1,
              h0 = side < 0 ? L0 : R0,
              look = t < T[1] ? -me : t < T[4] ? lerp(-me, me, span(t, T[3] - 0.07, T[3] + 0.07)) : me,
              s = size;
            g.save();
            g.translate(h.x, h.y);
            g.rotate(h.tilt * 0.9 + ((h.x - h0.x) / L) * 1.3);
            g.scale(-look || 0.01, 1);
            for (const [w, col, d] of [
              [0.13, '#6b3843', 0],
              [0.06, '#9a5f69', 0.015],
            ]) {
              g.strokeStyle = col;
              g.lineWidth = s * w;
              g.beginPath();
              g.moveTo(s * d, 0);
              g.quadraticCurveTo(s * (0.2 + d), s * 0.12, s * (0.12 + d), s * 0.42);
              g.stroke();
            } // the arm that holds the vine
            K.pic(g, ape, s * 0.02, s * 0.52, s, { rot: Math.sin(t * 9 + me) * 0.06 });
            g.fillStyle = '#d98bb0';
            K.circle(g, 0, 0, s * 0.085);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,.4)';
            K.circle(g, s * 0.025, -s * 0.025, s * 0.035);
            g.fill();
            g.restore();
          } else {
            // the somersault: one flies high, one low
            const from = swap ? 4 : 1,
              k = span(t, T[from], T[from + 1]),
              v = swap ? -me : me,
              a = hand(v, T[from]),
              b = hand(-v, T[from + 1]),
              high = v < 0 ? 19 * u : 0;
            K.pic(g, ape, lerp(a.x, b.x, k), lerp(a.y, b.y, k) + size * 0.5 - high * 4 * k * (1 - k), size, {
              flip: v < 0,
              rot: -v * TAU * ease.inOut(k),
              sx: 0.96,
              sy: 1.04,
            });
          }
        }
        for (const o of leaves) {
          // the letter shakes the leaves off
          const out = ease.out(span(t, 0, 0.5)),
            a = o.q + o.s * t * 0.8,
            r = o.r * Math.min(1, t * 9),
            x = c.x + Math.cos(o.a) * o.v * out + Math.sin(t * 3 + o.q) * 3 * u,
            y = c.y + Math.sin(o.a) * o.v * out * 0.8 + 20 * u * Math.max(0, t - 0.3) ** 1.5;
          g.globalAlpha = clamp((1 - p) * 4);
          g.fillStyle = o.col;
          K.leaf(g, x, y, r, a);
          g.fill();
          g.strokeStyle = 'rgba(255,255,255,.4)';
          g.lineWidth = 0.35 * u;
          g.beginPath();
          g.moveTo(x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7);
          g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
          g.stroke();
        }
      };
    },
  });

  // a kangaroo leaps right over the letter and off in big arcs; two little ones hop behind it, one of them over the top of the letter
  FX.add({
    name: 'kangaroo-hop',
    sfx: 'boings',
    time: 2.45,
    hide: 2.3,
    make(c) {
      const u = c.u,
        s = c.s,
        dir = c.x < c.W / 2 ? 1 : -1,
        y = c.floor + s * 0.09,
        top = c.y - s * 0.35,
        way = dir > 0 ? c.W - c.x : c.x;
      /** a list of hops: [start time, end time, from x, to x, from y, to y, height]; the first hop ends at x1, all others are equally long */
      function plan(t0, x0, x1, size, air, wait, long, high, over) {
        const hops = [];
        let t = t0,
          x = x0,
          h = y,
          n = 0;
        while (x < way + size && t < 2.6) {
          const land = over && n === 1,
            x2 = n ? x + long : x1,
            h2 = over && n === 0 ? top : y;
          hops.push([t, t + air, x, x2, h, h2, over && land ? high * 0.6 : high]);
          t += air + wait;
          x = x2;
          h = h2;
          n++;
        }
        return hops;
      }
      const jump = Math.max(26 * u, (way + 6 * u) / 2.75); // the first leap goes over the letter, the others just reach the edge in time
      const family = [
        { size: 34 * u, hops: plan(0.04, -21 * u, 17 * u, 34 * u, 0.47, 0.1, jump, 30 * u) },
        { size: 19 * u, hops: plan(0.2, -22 * u, 0, 19 * u, 0.34, 0.07, jump * 0.74, 15 * u, true) },
        { size: 14 * u, hops: plan(0.62, -20 * u, -20 * u + jump * 0.62, 14 * u, 0.25, 0.05, jump * 0.62, 12 * u) },
      ];
      const thumps = family.flatMap((f, i) => f.hops.map((h) => ({ t: h[1], x: h[3], m: [1, 0.35, 0.2][i] })));
      return (g, t) => {
        // the letter jumps for joy whenever somebody lands
        let q = 0.16 * jelly(t, 20, 8),
          up = 0;
        for (const h of thumps) {
          const age = t - h.t;
          if (age > 0 && age < 0.5) {
            up += (Math.max(0, Math.sin(age * 12)) * Math.exp(-age * 5) * 8 * u * h.m) / (1 + Math.abs(h.x) / (50 * u));
            q += (0.1 * h.m * jelly(age, 22, 9)) / (1 + Math.abs(h.x) / (50 * u));
          }
        }
        if (t < 2.3) {
          const e = clamp((2.3 - t) * 5);
          q *= e;
          up *= e;
          shadow(g, c.x, c.floor + s * 0.02, s * 0.62, up / (12 * u));
          K.letter(g, c.ch, c.x, c.y - up + s * 0.35 * q, s, c.color, { sx: 1 + q, sy: 1 - q });
        }
        const now = (f) => f.hops.find((o) => t < o[1]) || f.hops[f.hops.length - 1];
        for (const f of family) {
          const h = now(f),
            k = span(t, h[0], h[1]),
            hy = lerp(h[4], h[5], k) - 4 * h[6] * k * (1 - k);
          if (t > f.hops[0][0] - 0.1) shadow(g, c.x + dir * lerp(h[2], h[3], k), y, f.size * 0.85, (y - hy) / (40 * u));
        }
        for (const f of family.slice().reverse()) {
          for (const h of f.hops) {
            // dotted arcs show the way, dust shows the landings
            const n = Math.round(f.size / (3.2 * u));
            g.fillStyle = '#fff4d6';
            for (let i = 1; i < n; i++) {
              const k = i / n,
                age = t - lerp(h[0], h[1], k) - 0.06,
                r = 1.05 * u * (f.size / (34 * u)) ** 0.5 * clamp(age * 14) * (1 - clamp((age - 0.25) * 3));
              if (r > 0) {
                K.circle(g, c.x + dir * lerp(h[2], h[3], k), lerp(h[4], h[5], k) - f.size * 0.3 - 4 * h[6] * k * (1 - k), r);
                g.fill();
              }
            }
            if (h[5] === y) dust(g, t - h[1], c.x + dir * h[3], y + u, f.size * 0.36);
            if (h === f.hops[0]) dust(g, t - h[0], c.x + dir * h[2], y + u, f.size * 0.36);
          }
          const h = now(f);
          if (t < h[0] && h === f.hops[0]) {
            const k = ease.back(span(t, h[0] - 0.16, h[0]));
            if (k > 0) stand(g, 'kangaroo', c.x + dir * h[2], y, f.size * k, { flip: dir > 0, q: 0.22 * span(t, h[0] - 0.1, h[0]) });
            continue;
          }
          if (t < h[0]) {
            const k = span(t, h[0] - 0.1, h[0]);
            stand(g, 'kangaroo', c.x + dir * h[2], h[4], f.size, { flip: dir > 0, q: 0.3 * Math.sin(Math.PI * k), rot: dir * lerp(0.2, -0.2, k) });
            continue;
          }
          const k = span(t, h[0], h[1]),
            x = c.x + dir * lerp(h[2], h[3], k),
            hy = lerp(h[4], h[5], k) - 4 * h[6] * k * (1 - k);
          stand(g, 'kangaroo', x, hy, f.size, { flip: dir > 0, q: -0.14 * Math.cos(TAU * k), rot: dir * lerp(-0.42, 0.36, k) });
        }
      };
    },
  });

  // a unicorn gallops in a high arc over the whole word, a rainbow grows behind it and stars rain down on the letters
  FX.add({
    name: 'unicorn-rainbow',
    sfx: 'magic',
    time: 2.4,
    make(c) {
      const u = c.u,
        dir = c.x < c.W / 2 ? 1 : -1,
        size = 26 * u,
        band = 1.4 * u,
        colors = ['#ff4d6d', '#ff8c1a', '#ffd23f', '#5fdc6b', '#3fb2ff', '#a47bff'];
      const base = c.floor + c.s * 0.1,
        cx = c.W / 2,
        rx = Math.min(c.W * 0.44, 78 * u),
        ry = base - Math.max(size * 1.04, Math.min(base - rx, c.y - c.s * 0.36 - 10 * u));
      const run = 1.55,
        q = (t) => {
          const k = span(t, 0, run);
          return k + 0.06 * Math.sin(TAU * k);
        }; // how far it is on the arc
      const at = (k, d = 0) => [cx - dir * Math.cos(Math.PI * k) * (rx - d), base - Math.sin(Math.PI * k) * (ry - d)];
      const stars = c.many(34, (i) => {
        const k = (i + rand(0, 0.8)) / 35;
        return {
          k,
          t0: k * run + 0.05,
          d: rand(0, 9) * u,
          vx: rand(-9, 9) * u,
          vy: rand(-22, -4) * u,
          r: rand(1.7, 3.7) * u,
          spin: rand(-5, 5),
          col: pick(['#ffd23f', '#fff3b0', '#ff9ad5', '#8fe8ff', '#ffffff']),
        };
      });
      const burst = someStars(c, 12, 30 * u, 4 * u),
        im = FX.sprites.unicorn;
      const head =
        !im || !im.naturalWidth
          ? im
          : painted('unicorn-head', 256, 256, (g) => {
              // the picture is only a head: cut the mane into curls ...
              g.drawImage(im, 0, 0, 256, 256);
              g.globalCompositeOperation = 'destination-out';
              for (const [x, y, r] of [
                [134, 250, 17],
                [165, 252, 21],
                [199, 250, 20],
                [236, 244, 23],
              ]) {
                K.circle(g, x, y, r);
                g.fill();
              }
              const d = g.createLinearGradient(0, 190, 0, 236);
              d.addColorStop(0, 'rgba(0,0,0,0)');
              d.addColorStop(1, '#000');
              g.fillStyle = d;
              g.fillRect(60, 190, 64, 60);
            });
      const body = painted('unicorn-body', 256, 256, (g) => {
        // ... and paint a body in the same colours
        const P = (x, y) => [128 + x * 256, 128 + y * 256],
          d = g.createLinearGradient(...P(0.1, -0.13), ...P(-0.05, 0.25));
        d.addColorStop(0, '#fffaff');
        d.addColorStop(0.45, '#ead5fc');
        d.addColorStop(1, '#b98be8');
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(...P(-0.35, -0.04));
        g.bezierCurveTo(...P(-0.38, 0.14), ...P(-0.27, 0.24), ...P(-0.12, 0.23));
        g.bezierCurveTo(...P(0, 0.24), ...P(0.1, 0.19), ...P(0.2, 0.21));
        g.bezierCurveTo(...P(0.37, 0.22), ...P(0.44, 0.08), ...P(0.4, -0.02));
        g.bezierCurveTo(...P(0.36, -0.14), ...P(0.2, -0.13), ...P(0.12, -0.09));
        g.bezierCurveTo(...P(0.02, -0.05), ...P(-0.08, -0.1), ...P(-0.14, -0.2));
        g.lineTo(...P(-0.3, -0.2));
        g.closePath();
        g.fill();
        g.fillStyle = '#ffd23f';
        K.star(g, ...P(0.24, 0.03), 17);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)';
        K.star(g, ...P(0.248, 0.02), 9);
        g.fill();
      });
      function unicorn(g, x, y, s, rot, beat) {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale(-dir * s, s);
        const leg = (hx, hy, a, fold, col, hoof) => {
          const len = 0.33 * (1 - 0.22 * fold),
            fx = hx - Math.sin(a) * len,
            fy = hy + Math.cos(a) * len,
            kx = hx - Math.sin(a + 0.75 * fold) * len * 0.7,
            ky = hy + Math.cos(a + 0.75 * fold) * len * 0.62;
          g.strokeStyle = col;
          g.lineWidth = 0.095;
          g.beginPath();
          g.moveTo(hx, hy);
          g.quadraticCurveTo(kx, ky, fx, fy);
          g.stroke();
          g.strokeStyle = hoof;
          g.lineWidth = 0.1;
          g.beginPath();
          g.moveTo(fx, fy);
          g.lineTo(fx - Math.sin(a - 0.3 * fold) * 0.03, fy + Math.cos(a - 0.3 * fold) * 0.03);
          g.stroke();
        };
        const front = Math.sin(beat),
          back = -Math.sin(beat + 0.35),
          gather = 0.5 - 0.5 * front;
        [
          ['#5d8cf2', 0.1],
          ['#a27af0', 0],
          ['#f27ae6', -0.1],
        ].forEach(([col, d], i) => {
          g.strokeStyle = col;
          g.lineWidth = 0.085;
          g.beginPath();
          g.moveTo(0.37, 0);
          g.bezierCurveTo(0.5, -0.12 - d * 0.6, 0.56, 0.02 - d, 0.7 + 0.02 * i, -0.02 - d * 1.3 + Math.sin(beat + i * 0.7) * 0.06);
          g.stroke();
        });
        leg(-0.13, 0.14, 0.95 * front - 0.05, gather, '#a883dc', '#d98a2b');
        leg(0.3, 0.11, 0.85 * back, 1 - gather, '#a883dc', '#d98a2b');
        g.drawImage(body, -0.5, -0.5, 1, 1);
        leg(-0.21, 0.14, 0.95 * Math.sin(beat - 0.45), gather, '#ead9fb', '#ffbe4d');
        leg(0.23, 0.11, -0.85 * Math.sin(beat - 0.1), 1 - gather, '#ead9fb', '#ffbe4d');
        g.translate(-0.24, -0.2);
        g.rotate(Math.sin(beat + 0.8) * 0.07);
        K.pic(g, head, 0, -0.06, 0.68);
        g.restore();
      }
      return (g, t) => {
        const k = q(t),
          tail = ease.sine(span(t, 1.2, 2.15)),
          a = (v) => (dir > 0 ? Math.PI * (1 + v) : -Math.PI * v),
          near = k * 0.985;
        starBurst(g, t, c.x, c.y, burst, 0.65);
        if (near > tail)
          colors.forEach((col, i) => {
            // the rainbow, from the tail of the unicorn back to the floor
            const d = size * 0.44 + i * band;
            g.strokeStyle = col;
            g.lineWidth = band * 1.06;
            g.lineCap = 'butt';
            g.beginPath();
            g.ellipse(cx, base, rx - d + size * 0.44, ry - d + size * 0.44, 0, a(tail), a(near), dir < 0);
            g.stroke();
          });
        if (near > tail) {
          g.strokeStyle = 'rgba(255,255,255,.55)';
          g.lineWidth = 0.35 * u;
          g.beginPath();
          g.ellipse(cx, base, rx - band * 0.25, ry - band * 0.25, 0, a(tail), a(near), dir < 0);
          g.stroke();
        }
        g.lineCap = 'round';
        for (const o of stars) {
          const age = t - o.t0;
          if (age < 0 || age > 1) continue;
          const [x, y] = at(o.k, o.d);
          g.fillStyle = o.col;
          K.star(g, x + o.vx * age, y + o.vy * age + 62 * u * age * age, o.r * Math.min(1, age * 7) * (1 - age ** 3), 5, 0.5, o.spin * age);
          g.fill();
        }
        if (k < 1) {
          const [x, y] = at(k),
            [x2, y2] = at(k + 0.01),
            beat = t * 21,
            pop = ease.back(span(t, 0, 0.2)) * (1 - ease.in(span(t, run - 0.16, run))),
            rot = Math.atan2(y2 - y, x2 - x) - (dir > 0 ? 0 : Math.PI);
          const lift = size * (0.46 + 0.03 * Math.sin(beat + 1));
          unicorn(g, x + Math.sin(rot) * lift, y - Math.cos(rot) * lift, size * pop, rot * 0.85 + dir * Math.sin(beat + 0.6) * 0.1, beat);
        }
        starBurst(g, t - run + 0.1, ...at(0.98), burst, 0.6);
      };
    },
  });

  // a turtle on a skateboard races up from behind, scoops up the slow snail, and both roll through the finish between chequered flags
  FX.add({
    name: 'turtle-race',
    sfx: 'whoosh',
    time: 2.5,
    make(c) {
      const u = c.u,
        s = c.s,
        dir = c.x < c.W / 2 ? 1 : -1,
        y = c.floor + s * 0.11,
        big = 29 * u,
        small = 17 * u,
        near = dir > 0 ? c.x : c.W - c.x,
        way = dir > 0 ? c.W - c.x : c.x;
      const meet = 0.72,
        snailX = -Math.min(25 * u, near - 9 * u),
        gate = 1.02,
        ride = 6.2 * u; // when and where the two meet, when they pass the finish
      const x = (t) =>
        t < meet
          ? lerp(-near - big, snailX, t / meet)
          : t < gate
            ? lerp(snailX, 0, (t - meet) / (gate - meet))
            : (way + big) * ((t - gate) / 1.32) ** 1.15;
      const confetti = c.many(44, (i) => ({
        side: i % 2 ? 1 : -1,
        vx: rand(-30, 34) * u,
        vy: rand(-95, -45) * u,
        r: rand(1.1, 2) * u,
        q: rand(0, TAU),
        s: rand(5, 11),
        col: pick(K.colors.slice(0, 7)),
      }));
      const lines = c.many(7, () => ({ y: rand(-0.95, -0.05) * big * 0.8, v: rand(0.7, 1.3), q: rand(0, 1), l: rand(9, 20) * u }));
      c.sound('boing', meet - 0.05);
      c.sound('claps', gate);
      function flag(g, side, t, k) {
        // a chequered cloth that waves from its pole
        const px = c.x + side * s * 0.4,
          foot = c.floor + s * 0.03,
          top = foot - s * 1.06 * k,
          w = 21 * u * k,
          h = 14 * u * k,
          n = 6,
          m = 4;
        const P = (a, b) => [
          px + side * (a * w - Math.sin(t * 9 - a * 5) * a * 0.9 * u),
          top + 1.5 * u + b * h + Math.sin(t * 11 - a * 5.5) * a * 2.2 * u + a * a * 1.5 * u,
        ];
        for (const [lw, col, d] of [
          [1.7, '#a8641a', 0],
          [1.1, '#ffc23d', 0.15],
          [0.35, '#fff0b0', 0.35],
        ]) {
          g.strokeStyle = col;
          g.lineWidth = lw * u;
          g.beginPath();
          g.moveTo(px + d * u, foot);
          g.lineTo(px + d * u, top);
          g.stroke();
        }
        g.fillStyle = '#ffffff';
        g.beginPath();
        for (let i = 0; i <= 12; i++) g.lineTo(...P(i / 12, 0));
        for (let i = 12; i >= 0; i--) g.lineTo(...P(i / 12, 1));
        g.fill();
        g.fillStyle = '#2b2140';
        g.beginPath();
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++)
            if ((i + j) % 2) {
              g.moveTo(...P(i / n, j / m));
              g.lineTo(...P((i + 1) / n, j / m));
              g.lineTo(...P((i + 1) / n, (j + 1) / m));
              g.lineTo(...P(i / n, (j + 1) / m));
              g.closePath();
            }
        g.fill();
        for (let i = 0; i < n; i++) {
          const dark = Math.cos(t * 9 - ((i + 0.5) / n) * 5) * side;
          g.fillStyle = dark > 0 ? `rgba(60,20,90,${0.22 * dark})` : `rgba(255,255,255,${-0.2 * dark})`;
          g.beginPath();
          g.moveTo(...P(i / n, 0));
          g.lineTo(...P((i + 1) / n, 0));
          g.lineTo(...P((i + 1) / n, 1));
          g.lineTo(...P(i / n, 1));
          g.fill();
        }
        K.ball(g, px, top, 1.7 * u * k, '#ffd23f');
      }
      return (g, t, p) => {
        const k = ease.back(span(t, 0, 0.26)) * (1 - ease.in(span(t, 2.1, 2.42))),
          X = c.x + dir * x(t),
          hopT = clamp((t - gate - 0.1) / 0.5),
          hop = 13 * u * 4 * hopT * (1 - hopT),
          by = y - hop;
        // the finish line on the floor
        if (k > 0.02)
          for (let i = 0; i < 6; i++)
            for (let j = 0; j < 2; j++) {
              const y0 = c.floor - s * 0.02 + i * s * 0.036,
                sl = (v) => (v - c.floor) * 0.25 * dir;
              g.fillStyle = (i + j) % 2 ? '#2b2140' : '#ffffff';
              g.beginPath();
              g.moveTo(c.x + (j - 1) * 4 * u * k + sl(y0), y0);
              g.lineTo(c.x + j * 4 * u * k + sl(y0), y0);
              g.lineTo(c.x + j * 4 * u * k + sl(y0 + s * 0.036), y0 + s * 0.036);
              g.lineTo(c.x + (j - 1) * 4 * u * k + sl(y0 + s * 0.036), y0 + s * 0.036);
              g.fill();
            }
        if (k > 0.02) {
          flag(g, -1, t, k);
          flag(g, 1, t + 0.2, k);
        }
        // wind and dust behind the turtle
        g.strokeStyle = 'rgba(255,255,255,.75)';
        g.lineWidth = 0.8 * u;
        g.beginPath();
        for (const o of lines) {
          const a = (t * 2.6 * o.v + o.q) % 1,
            lx = X - dir * (big * 0.5 + a * 26 * u);
          g.moveTo(lx, by + o.y);
          g.lineTo(lx - dir * o.l * Math.sin(Math.PI * a), by + o.y);
        }
        g.stroke();
        blobs(
          g,
          [0, 1, 2, 3, 4, 5, 6].map((j) => {
            const a = (t * 3.4 + j / 7) % 1;
            return [X - dir * (big * 0.3 + a * 24 * u), y - a * 5 * u, (1 - a) * 2.3 * u * (hop > u ? 0 : 1)];
          }),
          '#ffeccb'
        );
        shadow(g, X, y + 0.6 * u, big * 1.05, hop / (20 * u));
        // the snail creeps, jumps when the turtle comes and lands on its back
        const jump = span(t, meet - 0.16, meet + 0.2),
          sit = by - ride - big * 0.5,
          creep = snailX - 5 * u + t * 6 * u;
        const snail = (sx, sy, o) => stand(g, 'snail', sx, sy, small, { flip: dir > 0, ...o });
        if (jump <= 0) {
          g.strokeStyle = 'rgba(200,255,190,.6)';
          g.lineWidth = 1.5 * u;
          g.beginPath();
          g.moveTo(c.x + dir * (creep - small * 0.3), y);
          g.lineTo(c.x + dir * (creep - small * 0.3 - (5 + t * 12) * u), y);
          g.stroke();
          shadow(g, c.x + dir * creep, y, small);
          snail(c.x + dir * creep, y, { q: 0.08 * Math.sin(t * 16) - 0.3 * (1 - ease.back(span(t, 0, 0.2))) });
        }
        // the skateboard: wheels that turn, a deck with turned-up ends
        g.save();
        g.translate(X, by);
        g.rotate(-dir * 0.34 * Math.sin(Math.PI * hopT) * (hopT < 0.5 ? 1 : 0.4));
        g.scale(dir, 1);
        for (const wx of [-0.29, 0.29]) {
          const a = x(t) / (2.3 * u);
          K.ball(g, wx * big, -2.3 * u, 2.4 * u, '#ffd23f');
          g.strokeStyle = '#b5560f';
          g.lineWidth = 0.6 * u;
          g.beginPath();
          for (const q of [0, Math.PI / 2]) {
            g.moveTo(wx * big - Math.cos(a + q) * 1.3 * u, -2.3 * u - Math.sin(a + q) * 1.3 * u);
            g.lineTo(wx * big + Math.cos(a + q) * 1.3 * u, -2.3 * u + Math.sin(a + q) * 1.3 * u);
          }
          g.stroke();
        }
        for (const [lw, col, d] of [
          [2.6, '#b3123f', 0.5],
          [2.1, '#ff3d63', 0],
          [0.6, '#ffb3c4', -0.6],
        ]) {
          g.strokeStyle = col;
          g.lineWidth = lw * u;
          g.beginPath();
          g.moveTo(-big * 0.55, -ride - 1.6 * u + d * u);
          g.quadraticCurveTo(-big * 0.47, -ride + 1.3 * u + d * u, -big * 0.34, -ride + 1.3 * u + d * u);
          g.lineTo(big * 0.34, -ride + 1.3 * u + d * u);
          g.quadraticCurveTo(big * 0.47, -ride + 1.3 * u + d * u, big * 0.55, -ride - 1.6 * u + d * u);
          g.stroke();
        }
        g.scale(-1, 1);
        const bump = t - meet - 0.2,
          q = 0.12 * jelly(bump, 24, 8) + 0.12 * jelly(t - gate - 0.6, 24, 8);
        stand(g, 'turtle', 0, -ride + 0.6 * u, big, { q: q + 0.02 * Math.sin(t * 40), rot: -0.05 + 0.03 * Math.sin(t * 13) });
        if (jump >= 1)
          stand(g, 'snail', big * 0.05, -ride - big * 0.5 * (1 - q), small, {
            q: q * 1.6,
            rot: -0.06 + 0.1 * Math.sin(t * 15) * Math.exp(-bump * 2),
          });
        g.restore();
        if (jump > 0 && jump < 1) {
          const sx = lerp(c.x + dir * creep, X - dir * big * 0.05, ease.out(jump)),
            sy = lerp(y, sit, jump) - 13 * u * 4 * jump * (1 - jump);
          snail(sx, sy, { q: -0.16, rot: dir * 0.5 * Math.sin(jump * TAU) });
        }
        // confetti when they roll through
        const age = t - gate + 0.04;
        if (age > 0)
          for (const o of confetti) {
            const px = c.x + o.side * s * 0.4 + o.vx * age,
              py = c.y - s * 0.3 + o.vy * age + 78 * u * age * age,
              w = Math.cos(o.q + o.s * age),
              a = clamp((1.4 - age) * 4);
            if (a <= 0) continue;
            g.save();
            g.translate(px, py);
            g.rotate(o.q + age * 3);
            g.scale(1, w);
            g.globalAlpha = a;
            g.fillStyle = o.col;
            g.fillRect(-o.r, -o.r * 0.7, o.r * 2, o.r * 1.4);
            g.restore();
          }
      };
    },
  });

  // a locomotive puffs along the stage with three wagons full of animals
  FX.add({
    name: 'steam-train',
    sfx: 'engine',
    time: 2.6,
    make(c) {
      const u = c.u,
        dir = c.x < c.W / 2 ? 1 : -1,
        y = c.floor + c.s * 0.14,
        loco = 29 * u,
        wagon = 19 * u,
        gap = 2.6 * u,
        foot = 0.4 * loco;
      const long = loco * 0.9 + 3 * (wagon + gap),
        start = dir > 0 ? -loco * 0.35 : c.W + loco * 0.35,
        speed = (c.W + long + loco * 0.2) / 2.5;
      const nose = (t) => start + dir * (speed * t + Math.sin(t * 38) * 0.25 * u); // the middle of the locomotive
      const riders = K.shuffle([
          'lion',
          'panda',
          'elephant',
          'giraffe',
          'rabbit-face',
          'tiger-face',
          'teddy-bear',
          'koala',
          'penguin',
          'owl',
          'cat-face',
          'dog-face',
        ]).slice(0, 6),
        paint = K.shuffle([
          ['#ff5470', '#c01f4a'],
          ['#ffc93c', '#dd8a12'],
          ['#4fb2ff', '#1f6fd1'],
          ['#6bd96b', '#2c9a4e'],
          ['#b98bff', '#7646cf'],
        ]);
      const puffs = c.many(24, (i) => ({
        t0: i * 0.105 - 0.1,
        r: rand(3, 4.7) * u,
        dx: rand(-1, 1) * u,
        up: rand(24, 36) * u,
        big: i % 3 === 0 ? 1.3 : 1,
      }));
      const smokeY = y - foot - loco * 0.42;
      c.sound('horn', 0.12);
      function wheel(g, x, r, a) {
        K.ball(g, x, -r, r, '#4b3f63');
        K.circle(g, x, -r, r * 0.62);
        g.fillStyle = '#e9e2f5';
        g.fill();
        g.strokeStyle = '#7d6d9c';
        g.lineWidth = r * 0.17;
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          const b = a + (i * Math.PI) / 3;
          g.moveTo(x - Math.cos(b) * r * 0.6, -r - Math.sin(b) * r * 0.6);
          g.lineTo(x + Math.cos(b) * r * 0.6, -r + Math.sin(b) * r * 0.6);
        }
        g.stroke();
        K.circle(g, x, -r, r * 0.18);
        g.fillStyle = '#ffc23d';
        g.fill();
      }
      return (g, t) => {
        // the rails roll out from the letter to both sides, and roll up again behind the train
        const out = ease.out(span(t, 0, 0.22)),
          last = nose(t) - dir * long,
          gone = t > 1 ? last : dir > 0 ? -9 * u : c.W + 9 * u;
        let a = lerp(c.x, -2 * u, out),
          b = lerp(c.x, c.W + 2 * u, out);
        if (dir > 0) a = Math.max(a, gone);
        else b = Math.min(b, gone);
        if (b > a) {
          g.fillStyle = '#7a3d1c';
          g.beginPath();
          for (let x = Math.ceil(a / (5 * u)) * 5 * u; x < b; x += 5 * u) g.rect(x, y - 0.2 * u, 2.2 * u, 2.4 * u);
          g.fill();
          for (const [w, col, d] of [
            [1.5, '#5b5470', 0.5],
            [0.7, '#d7d3ea', 0.1],
          ]) {
            g.strokeStyle = col;
            g.lineWidth = w * u;
            g.beginPath();
            g.moveTo(a, y + d * u);
            g.lineTo(b, y + d * u);
            g.stroke();
          }
        }
        dust(g, t, c.x, y - u, c.s * 0.42, '#ffffff', '#a9b4d6'); // steam hisses out from under the letter
        const turn = (dir * (nose(t) - start)) / (2.7 * u),
          X = nose(t);
        // three wagons with two animals each; they look out over the edge and bob with the rails
        for (let i = 2; i >= 0; i--) {
          const wx = X - dir * (loco * 0.46 + gap + wagon * 0.5 + i * (wagon + gap)),
            rock = Math.sin(t * 19 + i * 1.4);
          if (wx < -wagon || wx > c.W + wagon) continue;
          const [light, dark] = paint[i],
            w = wagon,
            top = -11.4 * u,
            h = 7.4 * u;
          g.save();
          g.translate(wx, y - Math.abs(rock) * 0.5 * u);
          g.rotate(rock * 0.012);
          g.strokeStyle = '#4b3f63';
          g.lineWidth = 1.1 * u;
          g.beginPath();
          g.moveTo(dir * w * 0.4, -3.6 * u);
          g.lineTo(dir * (w * 0.5 + gap), -3.6 * u);
          g.stroke();
          for (const k of [1, -1]) {
            const r = riders[i * 2 + (k > 0 ? 1 : 0)],
              sz = (r === 'giraffe' ? 16 : r === 'elephant' ? 14.5 : 12.5) * u,
              b2 = Math.sin(t * 9 + i * 2 + k);
            K.sprite(g, r, k * dir * w * 0.225, top - sz * (r === 'giraffe' ? 0.3 : 0.22) - Math.max(0, b2) * 1.6 * u, sz, {
              flip: dir > 0,
              rot: b2 * 0.09 - dir * 0.05,
              sx: 1,
              sy: 1,
            });
          }
          g.fillStyle = dark;
          K.box(g, -w / 2, top, w, h + 1.2 * u, 1.8 * u);
          g.fill();
          g.fillStyle = light;
          K.box(g, -w / 2, top, w, h, 1.8 * u);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,.4)';
          K.box(g, -w / 2 + 0.8 * u, top + 0.7 * u, w - 1.6 * u, 1.3 * u, 0.6 * u);
          g.fill();
          g.fillStyle = '#fff6df';
          K.star(g, 0, top + h * 0.58, 2.5 * u);
          g.fill();
          wheel(g, -w * 0.29, 2.7 * u, turn);
          wheel(g, w * 0.29, 2.7 * u, turn);
          g.restore();
        }
        // the locomotive, with wheels that really turn and a rod between them
        g.save();
        g.translate(X, y - Math.abs(Math.sin(t * 19)) * 0.6 * u);
        g.rotate(Math.sin(t * 19) * 0.012);
        g.scale(-dir, 1);
        K.sprite(g, 'locomotive', 0, -foot, loco);
        for (const [wx, r] of [
          [0.157, 0.092],
          [0.343, 0.092],
        ]) {
          g.save();
          g.translate(0, loco * 0.004);
          wheel(g, wx * loco, r * loco, -turn * 0.9 * dir * dir);
          g.restore();
        }
        const rx = Math.cos(-turn * 0.9) * loco * 0.045,
          ry = Math.sin(-turn * 0.9) * loco * 0.045;
        g.strokeStyle = '#ff3d63';
        g.lineWidth = 1.2 * u;
        g.beginPath();
        g.moveTo(loco * 0.157 + rx, -loco * 0.09 + ry);
        g.lineTo(loco * 0.343 + rx, -loco * 0.09 + ry);
        g.stroke();
        g.restore();
        // smoke: every puff stays where it left the chimney, grows and rises
        const shade = [],
          light = [];
        for (const o of puffs) {
          const age = t - o.t0,
            k = age / 1.05;
          if (k < 0 || k > 1) continue;
          const px = nose(o.t0) + dir * loco * 0.126 + o.dx - dir * age * 3 * u,
            py = smokeY - o.up * ease.out(k),
            r = o.r * o.big * (0.35 + 0.9 * ease.out(Math.min(1, k * 1.6))) * (1 - span(k, 0.55, 1) ** 2);
          for (const [q, w, e] of [
            [0, 0, 1],
            [-0.75, 0.28, 0.66],
            [0.72, 0.22, 0.7],
            [0.1, -0.55, 0.66],
          ]) {
            light.push([px + q * r, py + w * r, r * e]);
            shade.push([px + q * r - 0.16 * r, py + w * r + 0.26 * r, r * e]);
          }
        }
        blobs(g, shade, '#a9b4d6');
        blobs(g, light, '#ffffff');
        blobs(
          g,
          [0, 1, 2, 3].map((j) => {
            const k = (t * 3 + j / 4) % 1;
            return [X + dir * (loco * 0.3 - k * 9 * u), y - (0.8 + k * 1.5) * u, (1 - k) * 2.2 * u];
          }),
          '#ffffff'
        );
      };
    },
  });

  // a friendly dragon slips out from behind the letter, winds around it once, blows hearts and bubbles and whirls away
  FX.add({
    name: 'dragon-fly',
    sfx: 'whooshes',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const u = c.u,
        s = c.s,
        dir = c.x < c.W / 2 ? -1 : 1,
        N = 34,
        step = 1.75 * u,
        size = 42 * u; // N round pieces make the body
      // the way it flies: x, y, z in letter sizes; z > 0 is in front of the letter
      const way = [
        [0.1, 0.1, -0.5],
        [0.05, 0.12, -0.5],
        [0.5, 0.16, -0.25],
        [0.64, 0.24, 0.15],
        [0.3, 0.32, 0.55],
        [-0.25, 0.28, 0.6],
        [-0.66, 0.14, 0.2],
        [-0.62, -0.02, -0.25],
        [-0.15, -0.13, -0.6],
        [0.36, -0.22, -0.5],
        [0.7, -0.36, -0.1],
        [0.54, -0.5, 0.35],
        [0.14, -0.55, 0.5],
        [-0.5, -0.5, 0.5],
        [-1.2, -0.62, 0.4],
        [-2.2, -1, 0.3],
        [-3.4, -1.9, 0.2],
        [-5, -3.4, 0],
        [-7, -5.5, 0],
        [-9, -8, 0],
      ];
      const pts = [];
      let len = 0,
        rest = 0;
      for (let i = 1; i < way.length - 2; i++)
        for (let j = 0; j < 14; j++) {
          // a smooth curve through these points, measured in pixels
          const k = j / 14,
            p = [0, 1, 2].map((n) => {
              const [a, b, e, f] = [way[i - 1][n], way[i][n], way[i + 1][n], way[i + 2][n]];
              return 0.5 * (2 * b + (e - a) * k + (2 * a - 5 * b + 4 * e - f) * k * k + (3 * b - a - 3 * e + f) * k ** 3);
            });
          const q = { x: c.x + dir * p[0] * s, y: c.y + p[1] * s, z: p[2] },
            last = pts[pts.length - 1];
          if (last) len += Math.hypot(q.x - last.x, q.y - last.y);
          q.d = len;
          pts.push(q);
          if (i === 12 && j === 0) rest = len;
        }
      const at = (d) => {
        let i = 1;
        while (i < pts.length - 1 && pts[i].d < d) i++;
        const a = pts[i - 1],
          b = pts[i],
          k = (d - a.d) / (b.d - a.d || 1);
        return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
      };
      const gone = N * step + Math.hypot(c.W, c.y),
        front = (t) =>
          t < 1.2 ? rest * (1 - (1 - t / 1.2) ** 1.5) : rest + (Math.min(t, 1.9) - 1.2) * 6 * u + (t > 1.9 ? gone * ((t - 1.9) / 0.68) ** 2.2 : 0);
      const breath = c.many(22, (i) => ({
        t0: 1.18 + i * 0.034,
        heart: i % 2,
        vx: rand(30, 78) * u,
        vy: rand(-16, 40) * u,
        r: rand(3, 5.6) * u,
        q: rand(0, TAU),
        col: pick(['#ff3d63', '#ff3d63', '#ff6fc0', '#ff9a3c']),
      }));
      const im = FX.sprites.dragon,
        head =
          !im || !im.naturalWidth
            ? im
            : painted('dragon-head', 256, 256, (g) => {
                // only the head of the picture
                g.beginPath();
                g.rect(26, 10, 124, 92);
                g.rect(119, 100, 31, 32);
                g.moveTo(122, 106);
                g.arc(100, 104, 22, 0, Math.PI);
                g.clip();
                g.drawImage(im, 0, 0, 256, 256);
                g.globalCompositeOperation = 'color-dodge';
                g.fillStyle = '#262626';
                g.fillRect(0, 0, 256, 256);
                g.globalCompositeOperation = 'destination-in';
                g.drawImage(im, 0, 0, 256, 256);
                g.globalCompositeOperation = 'source-over';
                for (const [x, y, r, col] of [
                  [86, 65, 12, '#ffffff'],
                  [83, 66, 8, '#33202c'],
                  [86, 62, 3, '#ffffff'],
                  [92, 86, 7, '#ff9db0'],
                ]) {
                  g.fillStyle = col;
                  K.circle(g, x, y, r);
                  g.fill();
                } // a friendly eye and a pink cheek
              });
      c.sound('bubbles', 1.15);
      return (g, t) => {
        const S = front(t),
          body = [];
        for (let j = 0; j < N; j++) {
          const d = S - j * step - 2 * u;
          if (d < 0) break;
          const p = at(d),
            neck = (1 - ease.sine(clamp(j / 7))) * 8 * u,
            wave = Math.sin(j * 0.45 - t * 11) * 1.5 * u * clamp(j / 9);
          body.push({
            x: p.x,
            y: p.y - neck + wave,
            z: p.z,
            r: (j < 5 ? lerp(3.4, 4.4, j / 5) : lerp(4.4, 0.9, ((j - 5) / (N - 6)) ** 1.5)) * u * (1 + 0.12 * p.z),
            j,
          });
        }
        body.forEach((b, i) => {
          const a = body[Math.max(0, i - 1)],
            e = body[Math.min(body.length - 1, i + 1)],
            l = Math.hypot(a.x - e.x, a.y - e.y) || 1;
          b.tx = (a.x - e.x) / l;
          b.ty = (a.y - e.y) / l;
          const w = Math.sqrt(Math.abs(b.tx));
          b.nx = -b.ty * Math.sign(b.tx) * w;
          b.ny = Math.abs(b.tx) * w;
        });
        const smooth = (list, side, r) =>
          list.flatMap((b, i) => {
            const e = list[i + 1] || b;
            return [0, 0.5].map((k) => [
              lerp(b.x + b.nx * b.r * side, e.x + e.nx * e.r * side, k),
              lerp(b.y + b.ny * b.r * side, e.y + e.ny * e.r * side, k),
              lerp(b.r, e.r, k) * r,
            ]);
          });
        const draw = (list) => {
          // back fins, body with a shade side, yellow belly, light
          blobs(
            g,
            list.filter((b) => b.j % 2 === 0 && b.j > 0).map((b) => [b.x - b.nx * b.r * 1.02, b.y - b.ny * b.r * 1.02, b.r * 0.52]),
            '#e2388e'
          );
          blobs(
            g,
            list.map((b) => [b.x - b.r * 0.12, b.y + b.r * 0.14, b.r * 1.02]),
            '#1c7568'
          );
          blobs(
            g,
            list.map((b) => [b.x, b.y, b.r * 0.93]),
            '#5bd6a0'
          );
          blobs(
            g,
            smooth(
              list.filter((b) => b.j < N - 6),
              0.6,
              0.36
            ),
            '#ffcf57'
          );
          blobs(g, smooth(list, -0.42, 0.2), '#a6f7c8');
          const e = list[list.length - 1];
          if (e && e.j === N - 1)
            for (const [a, q] of [
              [-0.5, '#c22a78'],
              [0.5, '#c22a78'],
              [0, '#ff5fab'],
            ]) {
              const r = Math.atan2(-e.ty, -e.tx) + a + Math.sin(t * 12) * 0.2;
              g.fillStyle = q;
              K.leaf(g, e.x + Math.cos(r) * 3 * u, e.y + Math.sin(r) * 3 * u, 3.4 * u, r);
              g.fill();
            }
        };
        const drawHead = () => {
          const b = body[0];
          if (!b) return;
          const breathing = span(t, 1.15, 1.25) * (1 - span(t, 1.85, 1.95)),
            f = -b.tx * 2.4,
            look = Math.sign(f || 1) * clamp(Math.abs(f), 0.4, 1);
          g.save();
          g.translate(b.x, b.y);
          g.rotate(clamp(b.ty * -b.tx * 0.55, -0.4, 0.4) + Math.sin(t * 30) * 0.03 * breathing);
          g.scale(look, 1);
          K.pic(g, head, size * 0.109, size * 0.075, size * (1 + 0.05 * breathing * Math.sin(t * 24)));
          g.restore();
        };
        draw(body.filter((b) => b.z < 0));
        if (body[0] && body[0].z < 0) drawHead();
        if (t < 2.5) {
          const q = 0.09 * jelly(t, 18, 5),
            tilt = Math.sin(t * 15) * 0.05 * Math.sin(Math.PI * span(t, 0.1, 1.3));
          g.save();
          g.translate(c.x, c.floor);
          g.rotate(tilt);
          K.letter(g, c.ch, 0, c.y - c.floor + s * 0.35 * q, s, c.color, { sx: 1 + q, sy: 1 - q });
          g.restore();
        }
        draw(body.filter((b) => b.z >= 0));
        if (body[0] && body[0].z >= 0) drawHead();
        const mouth = at(rest + 2 * u);
        mouth.x -= dir * size * 0.27;
        mouth.y -= 8 * u + size * 0.07;
        for (const o of breath) {
          const age = t - o.t0,
            k = age / 1.25;
          if (k < 0 || k > 1) continue;
          const x = mouth.x - dir * o.vx * ease.out(k) * 1.1,
            y = mouth.y + o.vy * k - 7 * u * k * k + Math.sin(age * 6 + o.q) * 1.4 * u,
            r = o.r * ease.back(clamp(k * 3.5)) * (1 - span(k, 0.8, 1) ** 2) * clamp((2.58 - t) * 5);
          if (o.heart) {
            const w = Math.sin(age * 7 + o.q) * 0.25;
            g.fillStyle = K.shade(o.col, -0.28);
            K.heart(g, x - 0.3 * u, y + 0.4 * u, r, w);
            g.fill();
            g.fillStyle = o.col;
            K.heart(g, x, y, r, w);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,.7)';
            K.circle(g, x + r * 0.42, y - r * 0.42, r * 0.17);
            g.fill();
          } else {
            K.circle(g, x, y, r);
            g.fillStyle = 'rgba(190,240,255,.28)';
            g.fill();
            g.strokeStyle = 'rgba(255,255,255,.9)';
            g.lineWidth = 0.4 * u;
            g.stroke();
            g.fillStyle = '#fff';
            g.beginPath();
            g.ellipse(x + r * 0.4, y - r * 0.45, r * 0.24, r * 0.14, 0.7, 0, TAU);
            g.fill();
          }
        }
      };
    },
  });

  // a trampoline pops up under the letter; the letter and two teddy bears bounce on it, it sags under them and they turn somersaults
  FX.add({
    name: 'teddy-trampoline',
    sfx: 'boings',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const u = c.u,
        s = c.s,
        R = 37 * u,
        ry = 4.8 * u,
        high = 9 * u,
        ground = c.floor + s * 0.1,
        size = 23 * u,
        air = 0.6,
        touch = 0.13;
      const left = clamp(c.x - 11 * u, 14 * u, 24 * u),
        right = clamp(c.W - c.x - 11 * u, 14 * u, 24 * u),
        out = (ground + size) / 0.46;
      const roof = Math.min(34 * u, ground - high - size),
        room = Math.min(1, (ground - high - s * 0.8) / (27 * u)); // nobody jumps out of a low screen: the teddies' height, and how much of its height the letter may use
      // who jumps: first = moment of the first landing, spins = turns in every flight
      const team = [
        { x: -left, first: 0.26, spins: [0, 1, -1, 1], jump: roof },
        { x: right, first: 0.46, spins: [0, -1, 1, -1], jump: roof * 0.9 },
      ];
      const letterHits = [0.6, 1.33],
        stars = [0, 1, 2, 3, 4, 5].map(() => someStars(c, 9, 19 * u, 2.8 * u));
      function where(o, t) {
        // { h: height above the mat (below 0: it sags), rot, q }
        const i = Math.min(2, Math.floor((t - o.first) / (air + touch)));
        if (t < o.first) {
          const f = (o.first - t) / (air / 2);
          return { h: o.jump * (1 - (1 - f) ** 2), rot: 0, q: -0.06 };
        }
        const f = t - o.first - i * (air + touch);
        if (f < touch) return { h: -5.6 * u * Math.sin((Math.PI * f) / touch), rot: 0, q: 0.2 * Math.sin((Math.PI * f) / touch), hit: 1 };
        const a = (f - touch) / air;
        if (i >= 2) return { h: out * (f - touch), rot: o.spins[3] * TAU * (f - touch) * 1.3, q: -0.12 };
        return { h: o.jump * 4 * a * (1 - a), rot: o.spins[i + 1] * TAU * ease.inOut(clamp((a - 0.08) / 0.84)), q: -0.14 * Math.cos(TAU * a) };
      }
      function letter(t) {
        const [a, b] = letterHits,
          f = (t0, t1, h, h0, h1) => {
            const k = span(t, t0, t1);
            return lerp(h0, h1, k) + h * 4 * k * (1 - k);
          },
          base = c.floor - (ground - high); // base: how far the mat lies above the floor of the letters
        if (t < a) return { h: f(0, a, 17 * u * room, -base, 0), rot: 0, q: t < 0.12 ? -0.2 * Math.sin((Math.PI * t) / 0.12) : 0 };
        for (const h of letterHits)
          if (t >= h && t < h + touch)
            return { h: -6 * u * Math.sin((Math.PI * (t - h)) / touch), rot: 0, q: 0.2 * Math.sin((Math.PI * (t - h)) / touch), hit: 1 };
        if (t < b) return { h: f(a + touch, b, 21 * u * room, 0, 0), rot: 0.16 * Math.sin(Math.PI * 2 * span(t, a + touch, b)), q: 0 };
        if (t < 2.26)
          return {
            h: f(b + touch, 2.26, 27 * u * room, 0, -base),
            rot: (c.x < c.W / 2 ? 1 : -1) * TAU * ease.inOut(span(t, b + touch + 0.05, 2.16)),
            q: 0,
          };
        return { h: -base, rot: 0, q: 0.2 * jelly(t - 2.26, 26, 13) * clamp((2.5 - t) * 12) };
      }
      return (g, t) => {
        const k = ease.back(span(t, 0, 0.16)) * (1 - ease.in(span(t, 2.02, 2.24))),
          y = ground - high * k,
          r = R * (0.5 + 0.5 * k),
          e = ry * (0.5 + 0.5 * k);
        const actors = [{ ...letter(t), x: 0, letter: 1 }, ...team.map((o) => ({ ...where(o, t), x: o.x }))];
        const sag = (x) =>
          actors.reduce((n, o) => n + Math.max(0, -o.h) * (o.hit ? 1 : 0) * Math.exp(-(((x - o.x) / (10 * u)) ** 2)), 0) *
          Math.max(0, 1 - (x / r) ** 4);
        if (k > 0.02) {
          shadow(g, c.x, ground + 1.5 * u, r * 2.2);
          const legs = (list, dark) => {
            for (const [a, b] of list)
              for (const [w, col, d] of [
                [2.2, dark ? '#4b3a8c' : '#5a46a8', 0],
                [1, dark ? '#6d59bd' : '#a08cf0', 0.35],
              ]) {
                g.strokeStyle = col;
                g.lineWidth = w * u;
                g.beginPath();
                g.moveTo(c.x + a * r + d * u, y + (dark ? -e * 0.5 : e * 0.6));
                g.lineTo(c.x + b * r + d * u, ground + (dark ? 0 : 2.4 * u));
                g.stroke();
              }
          };
          const ring = (a0) => {
            const n = 9;
            g.lineCap = 'butt';
            g.lineWidth = 3 * u;
            g.strokeStyle = 'rgba(70,20,80,.5)';
            g.beginPath();
            g.ellipse(c.x, y + 0.7 * u, r, e, 0, a0, a0 + Math.PI);
            g.stroke();
            for (let i = 0; i < n; i++) {
              g.strokeStyle = ['#ff4d6d', '#ffd23f', '#4fd0f5', '#6be36b'][(i + (a0 ? 1 : 0)) % 4];
              g.beginPath();
              g.ellipse(c.x, y, r, e, 0, a0 + (i / n) * Math.PI, a0 + ((i + 1.04) / n) * Math.PI);
              g.stroke();
            }
            g.strokeStyle = 'rgba(255,255,255,.55)';
            g.lineWidth = 0.6 * u;
            g.beginPath();
            g.ellipse(c.x, y - 0.7 * u, r, e, 0, a0, a0 + Math.PI);
            g.stroke();
            g.lineCap = 'round';
          };
          legs(
            [
              [-0.62, -0.68],
              [0.62, 0.68],
            ],
            true
          );
          ring(Math.PI);
          g.fillStyle = '#3f55b5';
          g.beginPath();
          g.ellipse(c.x, y, r * 0.97, e * 0.96, 0, 0, TAU);
          g.fill();
          g.fillStyle = '#3347a0';
          g.beginPath();
          g.ellipse(c.x, y + 0.3 * u, r * 0.8, e * 0.74, 0, 0, TAU);
          g.fill();
          for (const o of actors) {
            const up = clamp(o.h / (30 * u));
            g.fillStyle = `rgba(16,20,70,${0.5 - 0.35 * up})`;
            g.beginPath();
            g.ellipse(c.x + o.x, y + sag(o.x) * 0.7, (9 - 3 * up) * u, (2 - 0.7 * up) * u, 0, 0, TAU);
            g.fill();
          }
          team.forEach((o, i) =>
            [0, 1, 2].forEach((n) => starBurst(g, t - o.first - n * (air + touch), c.x + o.x, y - 5 * u, stars[(i * 3 + n) % 6], 0.45))
          );
          drawActors(g, y);
          g.fillStyle = '#2b3b8c';
          g.beginPath();
          for (let i = 0; i <= 24; i++) {
            const a = Math.PI - (i / 24) * Math.PI;
            g.lineTo(c.x + Math.cos(a) * r, y + Math.sin(a) * e);
          }
          for (let i = 24; i >= 0; i--) {
            const x = (i / 12 - 1) * r;
            g.lineTo(c.x + x, y + Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * e + sag(x));
          }
          g.fill();
          ring(0);
          legs(
            [
              [-0.8, -0.86],
              [0.8, 0.86],
            ],
            false
          );
        } else drawActors(g, ground - high);
        function drawActors(g, mat) {
          for (const o of actors) {
            if (o.letter) {
              if (t < 2.5) {
                const cy = mat - o.h - (c.floor - c.y),
                  half = s * 0.35;
                g.save();
                g.translate(c.x, cy + half * o.q);
                g.rotate(o.rot);
                K.letter(g, c.ch, 0, 0, s, c.color, { sx: 1 + o.q, sy: 1 - o.q });
                g.restore();
              }
              continue;
            }
            const pop = ease.back(span(t, 0, 0.16));
            g.save();
            g.translate(c.x + o.x, mat - o.h - size * 0.42 * (1 - o.q));
            g.rotate(o.rot);
            K.sprite(g, 'teddy-bear', 0, 0, size * pop, { sx: 1 + o.q, sy: 1 - o.q });
            g.restore();
          }
        }
      };
    },
  });

  // the letter stands in a pond; frogs leap from lily pad to lily pad around it, every landing makes rings and drops
  FX.add({
    name: 'frog-leap',
    sfx: 'boings',
    time: 2.6,
    hide: 2.56,
    make(c) {
      const u = c.u,
        s = c.s,
        R = 39 * u,
        tilt = 0.24,
        cy = c.floor + s * 0.03,
        n = 6,
        turn = pick([1, -1]),
        shift = rand(0, 1),
        green = '#4bd091',
        dark = '#279a6c';
      const pads = Array.from({ length: n }, (_, i) => {
        const a = ((i + shift) / n) * TAU;
        return {
          x: c.x + Math.cos(a) * R * 0.76,
          y: cy + Math.sin(a) * R * 0.76 * tilt,
          z: Math.sin(a),
          k: 1 + 0.12 * Math.sin(a),
          rot: rand(-0.5, 0.5),
          flower: i % 2,
        };
      });
      const frogs = [0, 1, 2].map((i) => ({ size: [19, 16, 13.5][i] * u, at: i * 2, t0: 0.14 + i * 0.1 }));
      const air = 0.34,
        wait = 0.15,
        hops = 3,
        drops = [0, 1, 2].map(() => c.many(7, (j) => ({ vx: (j / 6 - 0.5) * 44 * u, vy: rand(34, 56) * u, r: rand(0.7, 1.4) * u })));
      const landings = frogs.flatMap((f, i) =>
        Array.from({ length: hops }, (_, j) => ({ pad: pads[(((f.at + turn * (j + 1)) % n) + n) % n], t: f.t0 + j * (air + wait) + air, i }))
      );
      c.sound('bubbles', 0.5);
      c.sound('splash', 1.95);
      function pad(g, spot, t, open) {
        const p = { ...spot, x: lerp(c.x, spot.x, open), y: lerp(cy, spot.y, open) },
          hit = landings.reduce((m, l) => m + (l.pad === spot && t > l.t ? jelly(t - l.t, 17, 5) : 0), 0),
          y = p.y + hit * 1.2 * u,
          rx = 9.2 * u * p.k * open,
          ry = rx * 0.36;
        for (const [d, col, k] of [
          [0.9, '#12707f', 1.04],
          [0.45, '#1f8a45', 1],
          [0, '#4fc653', 1],
          [-0.1, '#7fe06a', 0.74],
        ]) {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(p.x, y + d * u);
          g.ellipse(p.x, y + d * u, rx * k, ry * k, 0, p.rot + 0.28, p.rot + TAU - 0.28);
          g.closePath();
          g.fill();
        }
        if (p.flower && open > 0.1) {
          const fx = p.x + rx * 0.62,
            fy = y - ry * 0.3,
            r = 2.7 * u * p.k * open;
          for (const [q, col] of [
            [1, '#ff7ab8'],
            [0.66, '#ffd0e6'],
          ]) {
            g.fillStyle = col;
            g.beginPath();
            for (let i = -2; i <= 2; i++)
              g.ellipse(fx + i * r * 0.42 * q, fy - r * (0.55 - Math.abs(i) * 0.14) * q, r * 0.34 * q, r * 0.8 * q, i * 0.42, 0, TAU);
            g.fill();
          }
          g.fillStyle = '#ffd23f';
          K.circle(g, fx, fy - r * 0.35, r * 0.26);
          g.fill();
        }
      }
      function frog(g, x, y, size, up, q, side) {
        // the picture is only a face: add legs; up = 1 in the middle of a leap
        g.save();
        g.translate(x, y);
        g.rotate(side * 0.3 * up);
        g.scale(1 + q, 1 - q);
        for (const [w, col, d] of [
          [0.15, dark, 0],
          [0.09, green, -0.015],
        ])
          for (const e of [-1, 1]) {
            g.strokeStyle = g.fillStyle = col;
            g.lineWidth = w * size;
            const kx = e * lerp(0.56, 0.5, up) * size,
              ky = lerp(-0.3, 0.02, up) * size,
              fx = e * lerp(0.44, 0.4, up) * size,
              fy = lerp(-0.03, 0.34, up) * size;
            g.beginPath();
            g.moveTo(e * 0.28 * size, (-0.2 + d) * size);
            g.quadraticCurveTo(kx * 1.15, ky + d * size, fx, fy + d * size);
            g.stroke();
            g.beginPath();
            for (let i = -1; i <= 1; i++) {
              const a = lerp(i * 0.5, Math.PI / 2 - e * i * 0.6, up),
                l = w * size * 1.3;
              g.moveTo(fx, fy + d * size);
              g.lineTo(fx + e * Math.cos(a) * l, fy + d * size + Math.sin(a) * l * (up > 0.5 ? 1 : 0.35));
            }
            g.lineWidth = w * size * 0.62;
            g.stroke();
          }
        K.sprite(g, 'frog', 0, -size * 0.43, size);
        g.strokeStyle = green;
        g.lineWidth = 0.085 * size;
        g.beginPath();
        for (const e of [-1, 1]) {
          g.moveTo(e * 0.2 * size, -0.1 * size);
          g.lineTo(e * lerp(0.2, 0.62, up) * size, lerp(-0.005, -0.5, up) * size);
        }
        g.stroke();
        g.restore();
      }
      return (g, t) => {
        const open = ease.back(span(t, 0, 0.26)) * (1 - ease.in(span(t, 2.3, 2.54))),
          rx = R * 1.12 * open;
        if (open > 0.01) {
          // the pond
          for (const [k, y, col] of [
            [1.04, 0.5, '#0d6c8c'],
            [1.02, 0, '#bff2ff'],
            [0.985, 0.25, '#2fb4e6'],
            [0.8, 0.1, '#4cc9f2'],
          ]) {
            g.fillStyle = col;
            g.beginPath();
            g.ellipse(c.x, cy + y * u, rx * k, rx * k * tilt, 0, 0, TAU);
            g.fill();
          }
          g.save();
          g.beginPath();
          g.ellipse(c.x, cy, rx * 0.985, rx * 0.985 * tilt, 0, 0, TAU);
          g.clip();
          g.strokeStyle = 'rgba(255,255,255,.75)';
          for (const l of landings.concat({ pad: { x: c.x, y: cy, k: 1.6 }, t: 0 }, { pad: { x: c.x, y: cy, k: 1.9 }, t: 0.14 }))
            for (const d of [0, 0.12]) {
              const a = (t - l.t - d) / 0.6;
              if (a > 0 && a < 1) {
                const r = (8 + 11 * ease.out(a)) * u * l.pad.k;
                g.lineWidth = (1 - a) * 1.1 * u;
                g.beginPath();
                g.ellipse(l.pad.x, l.pad.y + 0.6 * u, r, r * tilt * 1.2, 0, 0, TAU);
                g.stroke();
              }
            }
          g.restore();
          pad(g, { x: c.x, y: cy + 0.6 * u, k: 1.55, rot: 0.4 }, t, open);
        }
        const things = [
          {
            z: 0,
            draw() {
              if (t < 2.56) {
                const q = 0.08 * jelly(t, 20, 5),
                  b = Math.sin(t * 7) * 0.4 * u * open;
                K.letter(g, c.ch, c.x, c.y + b + s * 0.35 * q, s, c.color, { sx: 1 + q, sy: 1 - q });
              }
            },
          },
        ];
        if (open > 0.05) for (const p of pads) things.push({ z: p.z - 0.05, draw: () => pad(g, p, t, open) });
        frogs.forEach((f, i) => {
          const j = Math.floor((t - f.t0) / (air + wait)),
            k = t - f.t0 - j * (air + wait),
            P = (m) => pads[(((f.at + turn * m) % n) + n) % n];
          if (j < 0)
            things.push({
              z: P(0).z,
              draw: () =>
                frog(
                  g,
                  lerp(c.x, P(0).x, open),
                  lerp(cy, P(0).y, open),
                  f.size * P(0).k * ease.back(span(t, 0, 0.16)),
                  0,
                  0.24 * span(t, f.t0 - 0.08, f.t0),
                  0
                ),
            });
          else if (j < hops) {
            const a = P(j),
              b = P(j + 1),
              m = clamp(k / air),
              side = Math.sign(b.x - a.x),
              age = k - air,
              q = age < 0 ? -0.12 * Math.sin(Math.PI * m) : 0.26 * jelly(age, 24, 10) + (j < hops - 1 ? 0.2 * span(age, wait - 0.06, wait) : 0);
            things.push({
              z: lerp(a.z, b.z, m),
              draw() {
                frog(g, lerp(a.x, b.x, m), lerp(a.y, b.y, m) - 15 * u * 4 * m * (1 - m), f.size * lerp(a.k, b.k, m), Math.sin(Math.PI * m), q, side);
              },
            });
          } else {
            // the last leap goes head over heels into the water
            const a = P(hops),
              m = (t - f.t0 - hops * (air + wait)) / 0.4,
              out = Math.sign(a.x - c.x) || 1,
              x = a.x + out * 9 * u * m,
              y = a.y - 14 * u * 4 * m * (1 - m) + 3 * u * m;
            things.push({
              z: a.z + 0.1,
              draw() {
                if (m < 1) {
                  g.save();
                  g.beginPath();
                  g.rect(0, -50 * u, c.W, a.y + 53 * u);
                  g.clip();
                  frog(g, x, y, f.size * a.k * (1 - 0.3 * m), Math.sin(Math.PI * m), -0.1, out * m * 4);
                  g.restore();
                }
                crown(g, (m - 0.85) / 0.7, a.x + out * 8 * u, a.y + 2 * u, 9 * u, 13 * u);
              },
            });
          }
        });
        for (const l of landings)
          things.push({
            z: l.pad.z - 0.02,
            draw() {
              const age = t - l.t;
              if (age < 0 || age > 0.45) return;
              blobs(
                g,
                drops[l.i].map((d) => [
                  l.pad.x + d.vx * age + Math.sign(d.vx) * 6 * u,
                  l.pad.y - d.vy * age + 120 * u * age * age,
                  d.r * (1 - age / 0.45),
                ]),
                '#dff8ff'
              );
            },
          });
        things.sort((a, b) => a.z - b.z).forEach((o) => o.draw());
      };
    },
  });

  // a rainbow caterpillar winds its way up around the letter, smiles from the top, and every piece of it turns into a butterfly
  FX.add({
    name: 'caterpillar',
    sfx: 'squeaks',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const { u, s } = c;
      const side = c.x < c.W / 2 ? 1 : -1; // it comes from the nearer side of the stage
      const colors = ['#ff4d6d', '#ff8a3d', '#ffd23f', '#6be36b', '#35c8f5', '#a47bff', '#ff7ac6'];
      const pieces = 21; // number 0 is the head
      const r = s * 0.1;
      const climbed = 1.3; // the head is on top of the letter
      const change = 1.62; // the first piece becomes a butterfly
      c.sound('pops', change);
      c.sound('harp', change + 0.1);

      // The way: along the floor, once around the letter and up. path[i] = a point every `step` pixels, z > 0 is in front of the letter.
      const step = s * 0.02;
      const path = [];
      let last = null;
      let begin = 0; // where the climb begins
      for (let k = -0.9; k <= 1; k += 0.002) {
        const turn = Math.PI / 2 + side * (1 - k) * 1.25 * TAU;
        const wide = s * 0.43 * (1 - Math.max(0, k) ** 7);
        const x = k < 0 ? c.x - side * (wide - k * s * 3.4) : c.x + Math.cos(turn) * wide;
        const z = k < 0 ? 0 : Math.sin(turn);
        const y = lerp(c.floor - s * 0.02, c.y - s * 0.44, Math.max(0, k)) + z * s * 0.06 * (1 - Math.max(0, k));
        if (!last || Math.hypot(x - last.x, y - last.y, (z - last.z) * wide) >= step) path.push((last = { x, y, z: k > 0.9 ? 1 : z }));
        if (k <= 0) begin = path.length;
      }
      const at = (d) => {
        const i = clamp(d / step, 0, path.length - 1.001);
        const a = path[Math.floor(i)];
        const b = path[Math.floor(i) + 1];
        const k = i % 1;
        return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: a.z };
      };
      const from = begin * step + s * 0.35;
      const to = (path.length - 1) * step;

      const flies = c.many(pieces, (i) => ({
        away: rand(0.75, 1.25), // how far it flies
        out: (((i * 0.618) % 1) - 0.5) * 5 - Math.PI / 2, // the direction: up and to all sides
        beat: rand(20, 27),
        turn: rand(0, TAU),
        stars: someStars(c, 5, s * 0.3, s * 0.035),
      }));

      /** the right wings of a butterfly in one colour, hinge at the left edge */
      const wings = (col) =>
        painted('wings' + col, 128, 160, (q) => {
          const upper = new Path2D('M4 84C10 20 76 -8 114 14C134 40 104 92 4 90Z');
          const lower = new Path2D('M4 86C60 84 104 98 96 130C80 164 24 154 4 92Z');
          q.fillStyle = col;
          q.fill(lower);
          q.fill(upper);
          q.save();
          q.clip(upper);
          q.fillStyle = 'rgba(255,255,255,.45)';
          q.fill(new Path2D('M10 78C24 36 66 14 96 26C104 46 74 76 10 78Z'));
          q.restore();
          q.fillStyle = 'rgba(255,255,255,.75)';
          for (const [x, y, d] of [
            [106, 26, 7],
            [114, 46, 5],
            [84, 132, 8],
            [64, 142, 5],
          ]) {
            K.circle(q, x, y, d);
            q.fill();
          }
          q.strokeStyle = 'rgba(70,10,60,.55)';
          q.lineWidth = 6;
          q.stroke(lower);
          q.stroke(upper);
        });

      function butterfly(g, x, y, size, col, flap, rot) {
        const im = wings(col);
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        for (const half of [-1, 1]) {
          g.save();
          g.scale(half * lerp(0.3, 1, flap), 1);
          g.drawImage(im, 0, -size * 0.55, size * 0.8, size);
          g.restore();
        }
        g.fillStyle = '#4a2348';
        g.beginPath();
        g.ellipse(0, 0, size * 0.06, size * 0.27, 0, 0, TAU);
        g.fill();
        g.restore();
      }

      /** the head: it looks where it is going (look = -1..1), or at the child (0) */
      function head(g, x, y, size, look, smile, t) {
        g.strokeStyle = '#4a2348';
        g.lineWidth = size * 0.09;
        g.lineCap = 'round';
        for (const half of [-1, 1]) {
          const tipX = x + half * size * 0.62 + Math.sin(t * 17 + half) * size * 0.08;
          const tipY = y - size * 1.5;
          g.beginPath();
          g.moveTo(x + half * size * 0.3, y - size * 0.8);
          g.quadraticCurveTo(x + half * size * 0.32, y - size * 1.3, tipX, tipY);
          g.stroke();
          K.ball(g, tipX, tipY, size * 0.2, '#ffd23f');
        }
        K.ball(g, x, y, size, colors[0]);
        const fx = x + look * size * 0.3;
        const blink = t % 1.1 > 1 ? 0.15 : 1;
        for (const half of [-1, 1]) {
          const ex = fx + half * size * 0.33;
          g.fillStyle = '#fff';
          g.beginPath();
          g.ellipse(ex, y - size * 0.18, size * 0.25, size * 0.33 * blink, 0, 0, TAU);
          g.fill();
          if (blink === 1) {
            g.fillStyle = '#3a1838';
            K.circle(g, ex + look * size * 0.08, y - size * 0.13, size * 0.15);
            g.fill();
            g.fillStyle = '#fff';
            K.circle(g, ex + look * size * 0.08 + size * 0.05, y - size * 0.2, size * 0.055);
            g.fill();
          }
          g.fillStyle = 'rgba(255,190,210,.8)';
          g.beginPath();
          g.ellipse(fx + half * size * 0.62, y + size * 0.2, size * 0.15, size * 0.1, 0, 0, TAU);
          g.fill();
        }
        g.strokeStyle = '#3a1838';
        g.lineWidth = size * 0.1;
        g.beginPath();
        g.arc(fx, y + size * 0.12, size * lerp(0.26, 0.38, smile), 0.35, Math.PI - 0.35);
        g.stroke();
      }

      return (g, t) => {
        const crawl = ease.inOut(span(t, 0, climbed)) * 0.55 + span(t, 0, climbed) * 0.45;
        const jump = t > climbed && t < change ? Math.abs(Math.sin(((t - climbed) / (change - climbed)) * TAU)) : 0;
        const list = [];
        for (let i = 0; i < pieces; i++) {
          const wave = Math.sin(t * 24 - i * 1.1) * (1 - span(t, climbed - 0.1, climbed + 0.1));
          const d = lerp(from, to, crawl) - (i ? s * (0.09 + i * 0.128) : 0) + wave * s * 0.022;
          const p = at(d);
          const size = (i ? r * (1 - 0.018 * i) : r * 1.7) * Math.max(0, ease.back(span(t, i * 0.012, 0.12 + i * 0.012)));
          const gone = change + (pieces - 1 - i) * 0.016; // the tail changes first
          if (t < gone)
            list.push({
              i,
              x: p.x,
              y: p.y - size * 0.55 - Math.max(0, wave) * s * 0.03 - jump * s * (i ? 0.012 : 0.07),
              z: p.z,
              size,
              look: clamp((at(d + step * 3).x - p.x) / step, -1, 1),
            });
        }
        const draw = (o) => {
          const col = colors[o.i % colors.length];
          if (!o.i) return head(g, o.x, o.y, o.size, t < climbed - 0.05 ? o.look : 0, span(t, climbed, climbed + 0.15), t);
          g.fillStyle = '#7a2f6b'; // two little shoes
          for (const half of [-1, 1]) {
            g.beginPath();
            g.ellipse(
              o.x + half * o.size * 0.42,
              o.y + o.size * (0.95 + 0.14 * Math.sin(t * 24 - o.i * 1.1 + half)),
              o.size * 0.3,
              o.size * 0.2,
              0,
              0,
              TAU
            );
            g.fill();
          }
          K.ball(g, o.x, o.y, o.size, col);
        };
        list.sort((a, b) => b.i - a.i);

        // the pieces behind the letter, the letter, the pieces in front of it
        for (const o of list) if (o.z < 0) draw(o);
        if (t < 2.5) {
          const calm = 1 - span(t, 2, 2.45);
          const q = 0.1 * jelly(t - change, 18, 5) * calm;
          g.save();
          g.translate(c.x, c.floor);
          g.rotate(Math.sin(t * 13) * 0.035 * span(t, 0.1, 0.3) * (1 - span(t, climbed, change)) * calm); // it tickles
          g.scale(1 - q, 1 + q);
          K.letter(g, c.ch, 0, c.y - c.floor, s, c.color);
          g.restore();
        }
        for (const o of list) if (o.z >= 0) draw(o);

        // the butterflies
        for (let i = pieces - 1; i >= 0; i--) {
          const f = flies[i % flies.length];
          const age = t - change - (pieces - 1 - i) * 0.016;
          if (age < 0) continue;
          const p = at(to - (i ? s * (0.09 + i * 0.128) : 0));
          const k = age / (2.58 - change - (pieces - 1 - i) * 0.016);
          if (k >= 1) continue;
          starBurst(g, age, p.x, p.y, f.stars, 0.35);
          const far = s * 1.5 * f.away * ease.out(k) * (i ? 1 : 0.25);
          const x = p.x + Math.cos(f.out) * far + Math.sin(age * 5 + f.turn) * s * 0.12;
          const y = p.y + Math.sin(f.out) * far * 0.7 - s * 1.1 * k * k - Math.abs(Math.sin(age * f.beat * 0.5)) * s * 0.05;
          const size = s * (i ? 0.36 : 0.75) * Math.max(0, ease.back(span(age, 0, 0.16))) * (1 - span(k, 0.86, 1));
          butterfly(g, x, y, size, colors[i % colors.length], 0.5 + 0.5 * Math.cos(age * f.beat), Math.sin(age * 4 + f.turn) * 0.35);
        }
      };
    },
  });

  // a clown shoots up behind the letter like a jack-in-the-box and juggles over it; he throws everything very high, ducks, and it plops down onto the letter
  FX.add({
    name: 'juggling-clown',
    sfx: 'horn',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const u = c.u,
        s = c.s,
        beat = 0.15,
        first = 0.3,
        top = c.y - s * 0.34,
        floor = c.floor + s * 0.03,
        size = 24 * u,
        headY = top - size * 0.27;
      const handX = 17.5 * u,
        handY = c.y - s * 0.04,
        high = Math.max(6 * u, top - 32 * u),
        H = handY - high,
        side0 = pick([1, -1]);
      const ball = painted('toy-ball', 128, 128, (g) => {
        // a beach ball
        K.circle(g, 64, 64, 60);
        g.clip();
        ['#ff3d63', '#fff4dc', '#3fa7ff', '#fff4dc', '#ffc93c', '#fff4dc'].forEach((col, i) => {
          const P = (a, r) => [78 + Math.cos(a) * r, 46 + Math.sin(a) * r],
            a = (i / 6) * TAU,
            b = ((i + 1) / 6) * TAU;
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(78, 46);
          g.quadraticCurveTo(...P(a - 0.4, 50), ...P(a, 130));
          g.lineTo(...P(b, 130));
          g.quadraticCurveTo(...P(b - 0.4, 50), 78, 46);
          g.fill();
        });
        g.fillStyle = '#fff';
        K.circle(g, 78, 46, 9);
        g.fill();
        const d = g.createRadialGradient(86, 36, 6, 64, 64, 68);
        d.addColorStop(0, 'rgba(255,255,255,.55)');
        d.addColorStop(0.4, 'rgba(255,255,255,0)');
        d.addColorStop(1, 'rgba(60,10,80,.45)');
        g.fillStyle = d;
        g.fillRect(0, 0, 128, 128);
      });
      const suit = painted('clown-suit', 200, 200, (g) => {
        // a cream-coloured suit with dots and two pompons
        g.beginPath();
        g.moveTo(62, 4);
        g.bezierCurveTo(26, 26, 10, 100, 6, 198);
        g.lineTo(194, 198);
        g.bezierCurveTo(190, 100, 174, 26, 138, 4);
        g.closePath();
        g.clip();
        g.fillStyle = '#fff3da';
        g.fillRect(0, 0, 200, 200);
        [
          ['#ff7a8f', 30, 60],
          ['#5cc3ff', 66, 100],
          ['#ffc93c', 28, 140],
          ['#7ddc6a', 70, 178],
          ['#ffc93c', 136, 62],
          ['#ff7a8f', 170, 100],
          ['#7ddc6a', 132, 140],
          ['#5cc3ff', 172, 178],
          ['#5cc3ff', 60, 26],
        ].forEach(([col, x, y]) => {
          g.fillStyle = col;
          K.circle(g, x, y, 15);
          g.fill();
        });
        const d = g.createLinearGradient(20, 0, 180, 0);
        d.addColorStop(0, 'rgba(120,50,90,.42)');
        d.addColorStop(0.6, 'rgba(120,50,90,0)');
        g.fillStyle = d;
        g.fillRect(0, 0, 200, 200);
        K.ball(g, 100, 52, 14, '#ff3d63');
        K.ball(g, 100, 100, 14, '#ff3d63');
      });
      const im = FX.sprites['clown-face'],
        face =
          !im || !im.naturalWidth
            ? null
            : painted('clown-head', 256, 340, (g) => {
                // the picture with a hat and with empty eyes
                g.fillStyle = '#ffc93c';
                g.beginPath();
                g.moveTo(80, 118);
                g.quadraticCurveTo(112, 62, 124, 16);
                g.quadraticCurveTo(132, 8, 140, 16);
                g.quadraticCurveTo(152, 66, 182, 112);
                g.quadraticCurveTo(128, 138, 80, 118);
                g.save();
                g.fill();
                g.clip();
                g.strokeStyle = '#ff5a7d';
                g.lineWidth = 13;
                for (const y of [40, 74, 108]) {
                  g.beginPath();
                  g.moveTo(70, y + 14);
                  g.quadraticCurveTo(130, y + 22, 196, y - 8);
                  g.stroke();
                }
                const d = g.createLinearGradient(90, 0, 176, 0);
                d.addColorStop(0, 'rgba(150,40,20,.4)');
                d.addColorStop(0.6, 'rgba(255,255,255,.12)');
                g.fillStyle = d;
                g.fillRect(60, 0, 140, 140);
                g.restore();
                g.drawImage(im, 0, 84, 256, 256);
                g.fillStyle = '#fff';
                for (const x of [97, 159]) {
                  K.circle(g, x, 189, 21);
                  g.fill();
                }
                K.ball(g, 132, 16, 16, '#4fb2ff');
              });
      const things = K.shuffle(['toy-ball', 'banana', 'glowing-star', 'red-apple', 'strawberry']).map((name, i) => ({
        name,
        i,
        size: (name === 'glowing-star' ? 12.5 : name === 'toy-ball' ? 9.5 : 11) * u,
        spin: pick([-1, 1]) * rand(4, 7),
        side: i % 2 ? -side0 : side0,
        end: 2 + i * 0.075,
        x: c.x + [0, -0.12, 0.13, -0.05, 0.07][i] * s,
        col: { banana: '#ffd23f', 'glowing-star': '#ffe27a', 'red-apple': '#ff5a5a', strawberry: '#ff4d6d', 'toy-ball': '#8fd6ff' }[name],
        stars: someStars(c, 8, 17 * u, 3 * u),
      }));
      const burst = someStars(c, 14, 34 * u, 3.6 * u);
      things.forEach((o) => c.sound('pop', o.end));
      /** a hand catches far outside, swings down and throws near the letter; b = time in beats */
      const hand = (side, b) => {
        const a = (b - (side === side0 ? 0 : 1)) * Math.PI;
        return [c.x + side * (handX + 2.8 * u * Math.cos(a)), handY + 3 * u * Math.sin(a)];
      };
      const fly = ([x0, y0], [x1, y1], h, k) => [lerp(x0, x1, k), lerp(y0, y1, k) - 4 * h * k * (1 - k), 4 * k * (1 - k)];
      /** where a thing is: out of the box, one beat in a hand, over the letter, one beat in the other hand, and very high up */
      function where(o, t) {
        const b = (t - first) / beat,
          i = o.i;
        if (b < i)
          return fly(
            [c.x + [9, -9, 13, -13, 5][i] * (o.side > 0 === i % 2 > 0 ? -1 : 1) * u, top + 8 * u],
            hand(o.side, i),
            H * lerp(0.42, 0.9, i / 4),
            t / (first + i * beat)
          );
        if (b < i + 1) return hand(o.side, b);
        if (b < i + 5) return fly(hand(o.side, i + 1), hand(-o.side, i + 5), H, (b - i - 1) / 4);
        if (b < i + 6) return hand(-o.side, b);
        const t0 = first + (i + 6) * beat;
        return fly(hand(-o.side, i + 6), [o.x, top - o.size * 0.1], H * lerp(1.5, 0.85, i / 4), (t - t0) / (o.end - t0));
      }
      return (g, t) => {
        const b = (t - first) / beat,
          up = ease.back(span(t, 0, 0.24)) * (1 - ease.in(span(t, 1.88, 2.04))) + 0.05 * Math.sin(Math.PI * span(t, 1.78, 1.92)),
          now = things.filter((o) => t < o.end).map((o) => ({ o, p: where(o, t) }));
        if (t < 0.6) K.glow(g, c.x, top, 34 * u * (0.6 + t), '#ffc24d', 0.7 * (1 - t / 0.6));
        starBurst(g, t, c.x, top + 4 * u, burst, 0.55);
        if (up > 0.02) {
          g.save();
          g.translate(c.x, floor);
          g.scale(0.55 + 0.45 * up, up);
          g.translate(-c.x, -floor);
          shadow(g, c.x, floor, 30 * u);
          for (const e of [-1, 1]) {
            g.fillStyle = '#a3123c';
            g.beginPath();
            g.ellipse(c.x + e * 10.5 * u, floor - 1.6 * u, 6.4 * u, 2.9 * u, 0, 0, TAU);
            g.fill();
            g.fillStyle = '#ff3d63';
            g.beginPath();
            g.ellipse(c.x + e * 10.8 * u, floor - 2 * u, 5.9 * u, 2.4 * u, 0, 0, TAU);
            g.fill();
          }
          const neck = headY + size * 0.4;
          g.drawImage(suit, c.x - 12 * u, neck, 24 * u, floor - 2 * u - neck);
          for (const e of [-1, 1]) {
            // rubber arms with striped sleeves and white gloves
            const [hx, hy] = hand(e, Math.max(0, b)),
              y = hy + 3.6 * u,
              arm = () => {
                g.beginPath();
                g.moveTo(c.x + e * 7 * u, neck + 5 * u);
                g.quadraticCurveTo(c.x + e * 17 * u, handY + 17 * u, hx, y + 2 * u);
                g.stroke();
              };
            g.lineWidth = 6 * u;
            g.strokeStyle = e > 0 ? '#1f73cf' : '#c71f4c';
            arm();
            g.lineWidth = 5 * u;
            g.strokeStyle = e > 0 ? '#4fb2ff' : '#ff5a7d';
            arm();
            g.lineCap = 'butt';
            g.setLineDash([1.9 * u, 3 * u]);
            g.strokeStyle = '#fff6e2';
            arm();
            g.setLineDash([]);
            g.lineCap = 'round';
            g.fillStyle = '#ffc93c';
            g.beginPath();
            g.ellipse(hx, y + 2.2 * u, 3.7 * u, 1.6 * u, 0, 0, TAU);
            g.fill();
            for (const [col, d] of [
              ['#b9a8dc', 0.45],
              ['#ffffff', 0],
            ]) {
              blobs(g, [[hx - d * u, y + d * u, 2.9 * u]], col);
              g.strokeStyle = col;
              g.lineWidth = 2 * u;
              g.beginPath();
              for (const [p, q] of [
                [-3, -3.6],
                [0, -4.9],
                [3, -3.6],
                [-e * 4.4, -0.6],
              ]) {
                g.moveTo(hx - d * u, y + d * u);
                g.lineTo(hx + (p - d) * u, y + (q + d) * u);
              }
              g.stroke();
            }
          }
          blobs(
            g,
            [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => [c.x + i * 2.5 * u, neck + (4.6 - i * i * 0.17) * u, 2.5 * u]),
            '#ff8fc4'
          );
          blobs(
            g,
            [-3, -2, -1, 0, 1, 2, 3].map((i) => [c.x + i * 2.6 * u, neck + (3 - i * i * 0.17) * u, 2.3 * u]),
            '#ffffff'
          );
          let lx = 0,
            ly = -0.2;
          for (const { p } of now)
            if (p[2]) {
              lx += ((p[0] - c.x) / (26 * u)) * p[2];
              ly -= p[2] * 0.4;
            } // he looks at whatever flies highest
          const d = Math.max(1, Math.hypot(lx, ly)),
            bounce = Math.abs(Math.sin((b * Math.PI) / 2)) * u,
            q = 0.12 * jelly(t - 0.2, 20, 7),
            e = size / 256;
          g.translate(c.x, headY + bounce + size * 0.4);
          g.rotate(Math.sin((b * Math.PI) / 2) * 0.07 * clamp(t * 4));
          g.scale(1 + q, 1 - q);
          g.translate(0, -size * 0.4);
          if (face) {
            g.drawImage(face, -size / 2, -size / 2 - 84 * e, size, 340 * e);
            const eyes = [-37, 37].map((x) => [(x + (lx / d) * 10) * e, (-23 + (ly / d) * 11) * e]);
            blobs(
              g,
              eyes.map(([x, y]) => [x, y, 17 * e]),
              '#3a2430'
            );
            blobs(
              g,
              eyes.map(([x, y]) => [x + 6 * e, y - 6 * e, 5.5 * e]),
              '#fff'
            );
          }
          g.restore();
        }
        if (t < 2.5) {
          let q = 0.12 * jelly(t, 20, 7);
          for (const o of things) q += 0.08 * jelly(t - o.end, 26, 12);
          q *= clamp((2.5 - t) * 8);
          K.letter(g, c.ch, c.x, c.y + s * 0.35 * q, s, c.color, { sx: 1 + q, sy: 1 - q });
        }
        for (const { o, p } of now) {
          if (p[2])
            blobs(
              g,
              [1, 2, 3, 4].map((j) => {
                const w = t - 0.02 - j * 0.034,
                  [x, y, a] = w > 0 ? where(o, w) : [0, 0, 0];
                return [x, y, a ? o.size * (0.16 - j * 0.027) : 0];
              }),
              o.col
            );
          if (o.name === 'glowing-star') K.glow(g, p[0], p[1], o.size * 1.1, '#ffd23f', 0.6);
          const pop = ease.back(clamp(t * 7));
          if (o.name === 'toy-ball') K.pic(g, ball, p[0], p[1], o.size * pop, { rot: t * o.spin });
          else K.sprite(g, o.name, p[0], p[1], o.size * pop, { rot: t * o.spin });
        }
        for (const o of things) starBurst(g, t - o.end, o.x, top - o.size * 0.1, o.stars, 0.28);
      };
    },
  });

  // a big dinosaur stomps past: the stage trembles, the letter and all the small toys hop at every step; its child tries to stomp just as hard
  FX.add({
    name: 'dino-stomp',
    sfx: 'boom',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const u = c.u,
        s = c.s,
        dir = c.x < c.W / 2 ? 1 : -1,
        y = c.floor + s * 0.1,
        beat = 0.43,
        big = 50 * u,
        kid = 23 * u,
        behind = 35 * u,
        ground = 0.36;
      const far = (c.W + behind + big * 0.6) / 6,
        edge = dir > 0 ? 0 : c.W;
      const dinos = [
        { size: big, start: -big * 0.4, step: far, beat, mum: 1 },
        { size: kid, start: -big * 0.4 - behind, step: far / 2, beat: beat / 2 },
      ];
      const spot = (d, n) => edge + dir * (d.start + (n + 0.1) * d.step + d.size * (n % 2 ? 0.14 : -0.05)); // where foot number n comes down
      const steps = Array.from({ length: 6 }, (_, n) => ({ t: n * beat, x: spot(dinos[0], n), near: n % 2 === 0 }));
      const n = clamp(Math.round(c.W / (19 * u)), 5, 9),
        names = K.shuffle([
          'soccer-ball',
          'cupcake',
          'mushroom',
          'red-apple',
          'crab',
          'drum',
          'wrapped-gift',
          'teddy-bear',
          'doughnut',
          'strawberry',
          'automobile',
          'yo-yo',
        ]);
      const toys = names
        .slice(0, n)
        .map((name, i) => ({ name, x: (c.W * (i + 0.5)) / n + rand(-3, 3) * u, front: i % 2, size: rand(10.5, 13) * u, turn: pick([-1, 1]) }));
      steps.forEach((o, i) => {
        if (i && i < 5) c.sound('boom', o.t);
      });
      const art = [
        ['', []],
        [
          '-kid',
          [
            ['hue', '#ff9a2e'],
            ['color-dodge', '#3a2a10'],
          ],
        ],
      ].map(([key, dye]) => dino(key, dye));
      /** the picture cut into pieces, because these dinosaurs can really walk: left the body with a friendlier face, right the two feet */
      function dino(key, dye) {
        const im = dyed('t-rex', key, dye);
        if (!im || !im.naturalWidth) return null;
        return painted('dino' + key, 512, 256, (g) => {
          g.save();
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(256, 0);
          g.lineTo(256, 191);
          g.lineTo(126, 191);
          g.quadraticCurveTo(98, 189, 78, 176);
          g.lineTo(0, 176);
          g.clip();
          g.drawImage(im, 0, 0);
          g.restore();
          for (const [x, w] of [
            [126, 43],
            [78, 42],
          ])
            g.drawImage(im, x, 204, w, 36, 256 + x, 204, w, 36);
          g.drawImage(im, 84, 58, 18, 18, 60, 34, 24, 26);
          g.fillStyle = '#fff';
          K.circle(g, 71, 50, 12);
          g.fill();
          g.fillStyle = '#33202c';
          K.circle(g, 68, 51, 8);
          g.fill();
          g.fillStyle = '#fff';
          K.circle(g, 71, 47, 3);
          g.fill();
          g.fillStyle = key ? '#ff7f6b' : '#ff9db0';
          g.beginPath();
          g.ellipse(68, 74, 8, 5.5, 0, 0, TAU);
          g.fill();
          g.strokeStyle = key ? '#a5521a' : '#157a45';
          g.lineWidth = 4;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(19, 66);
          g.quadraticCurveTo(36, 80, 54, 66);
          g.stroke();
        });
      }
      /** a leg: the outline around a thick hip and a thin ankle */
      function limb(g, x0, y0, r0, x1, y1, r1, col) {
        const a = Math.atan2(y1 - y0, x1 - x0),
          b = Math.acos(clamp((r0 - r1) / Math.max(1, Math.hypot(x1 - x0, y1 - y0)), -1, 1));
        g.fillStyle = col;
        g.beginPath();
        g.arc(x0, y0, r0, a + b, a - b + TAU);
        g.arc(x1, y1, r1, a - b, a + b);
        g.fill();
      }
      const along = (v, list) => {
        let i = 1;
        while (i < list.length - 1 && list[i][0] < v) i++;
        const [a, b] = [list[i - 1], list[i]];
        return lerp(a[1], b[1], ease.sine(span(v, a[0], b[0])));
      };
      function walk(g, d, t, pic, colors) {
        const q = t / d.beat,
          i = Math.floor(q),
          k = q - i,
          m = (k - ground) / (1 - ground),
          e = d.size / 256,
          reach = d.step * 0.1;
        const x = edge + dir * (d.start + (i + (m < 0 ? (0.2 * k) / ground : 0.2 + 0.8 * m)) * d.step),
          hop = m < 0 ? -0.06 * Math.sin((Math.PI * k) / ground) : 0.13 * 4 * m * (1 - m),
          rot = 0.1 * Math.cos(TAU * (k - 0.45));
        if (x < -d.size || x > c.W + d.size) return;
        shadow(g, x, y + 0.5 * u, d.size * 0.95, hop * 4);
        const foot = (j) => {
          // j = 0 the near foot, 1 the far one: [forwards, height, angle] seen from the hip
          const v = (((q - j) % 2) + 2) % 2,
            flying = [[ground, 0]];
          if (v < ground) return [reach * (1 - (2 * v) / ground), 0, 0];
          return [
            along(v, [
              [ground, -reach],
              [0.75, -0.19 * d.size],
              [1.25, 0],
              [1.72, 0.22 * d.size],
              [2, reach],
            ]),
            (Math.max(0, hop) + 0.1 * Math.sin(Math.PI * span(v, ground, 2))) * d.size,
            along(v, [...flying, [0.75, -0.9], [1.3, -0.2], [1.75, 0.45], [2, 0]]),
          ];
        };
        g.save();
        g.translate(x, y - (66 / 256 + hop) * d.size);
        g.scale(-dir, 1);
        const floor = (66 / 256 + hop) * d.size;
        const leg = (j, hx, hy, ax, dark, col, light) => {
          const [f, h, a] = foot(j),
            fx = ax * e - f,
            fy = floor - h - 32 * e;
          limb(g, hx * e, hy * e, 27 * e, fx, fy, 9 * e, dark);
          if (col) {
            limb(g, (hx + 1.5) * e, (hy - 1.5) * e, 25 * e, fx + e, fy, 7.5 * e, col);
            limb(g, (hx + 7) * e, (hy - 8) * e, 11 * e, lerp(hx, fx / e, 0.45) * e + 5 * e, lerp(hy, fy / e, 0.45) * e, 6 * e, light);
          }
          g.save();
          g.translate(fx, fy);
          g.rotate(a);
          g.drawImage(pic, j ? 256 + 78 : 256 + 126, 204, 43, 36, (j ? -34 : -35) * e, -2 * e, 43 * e, 36 * e);
          g.restore();
        };
        leg(1, -20, 2, -21, colors[0]);
        g.save();
        g.rotate(rot);
        g.scale(1 - hop * 0.5, 1 + hop * 0.5);
        g.drawImage(pic, 0, 0, 256, 256, -133 * e, -172 * e, d.size, d.size);
        g.restore();
        leg(0, 21, -2, 28, colors[1], colors[2], colors[3]);
        g.restore();
      }
      let done = 0;
      return (g, t) => {
        while (done < steps.length && t >= steps[done].t) {
          K.shake(0.7 * u, 0.28);
          done++;
        }
        const leap = (x, high) => {
          // how high something at x flies after the last step, and how far it is on its way
          const o = steps[Math.max(0, done - 1)],
            a = Math.max(3.5, high * (1 - Math.abs(x - o.x) / (90 * u))) * u,
            v = Math.sqrt(1120 * u * a),
            age = t - o.t,
            k = age / (v / 280 / u);
          return k < 1 ? [v * age - 280 * u * age * age, k, a / u] : [0, 1, 0, 0.16 * jelly(age - v / 280 / u, 26, 14)];
        };
        for (const o of steps) {
          // footprints
          const a = clamp((t - o.t) * 12) * clamp((o.t + 1.3 - t) * 2);
          if (a <= 0) continue;
          g.fillStyle = `rgba(80,25,20,${0.4 * a})`;
          g.beginPath();
          const px = o.x,
            py = y + (o.near ? 1.4 : -1.4) * u;
          g.ellipse(px, py, 3.6 * u, 1.7 * u, 0, 0, TAU);
          for (const [m, w] of [
            [4.6, -1.7],
            [5.6, 0],
            [4.6, 1.7],
          ]) {
            g.moveTo(px + dir * (m + 2.2) * u, py + w * u);
            g.ellipse(px + dir * m * u, py + w * u, 2.2 * u, 0.75 * u, dir * w * 0.12, 0, TAU);
          }
          g.fill();
        }
        const out = (i) => (t < 0.3 ? ease.back(span(t, i * 0.008, 0.14 + i * 0.008)) : 1 - ease.in(span(t, 2.2 + i * 0.03, 2.38 + i * 0.03)));
        const toy = (o, i) => {
          const [h, k, a, q = 0] = leap(o.x, 13),
            fy = c.floor + (o.front ? 0.17 : 0.035) * s,
            w = o.size * out(i);
          if (w <= 0) return;
          shadow(g, o.x, fy, w * 0.95, h / (16 * u));
          g.save();
          g.translate(o.x, fy - h - w * 0.44);
          g.rotate(o.turn * (a > 10 ? TAU * ease.sine(k) : 0.35 * Math.sin(TAU * k)));
          K.sprite(g, o.name, 0, w * 0.4 * q, w, {
            sx: 1 + q - (k < 1 ? 0.12 * Math.cos(Math.PI * k) ** 2 : 0),
            sy: 1 - q + (k < 1 ? 0.12 * Math.cos(Math.PI * k) ** 2 : 0),
          });
          g.restore();
        };
        toys.forEach((o, i) => {
          if (!o.front) toy(o, i);
        });
        if (t < 2.5) {
          const [h, k, , q = 0] = leap(c.x, 10),
            e = clamp((2.5 - t) * 6),
            z = (q + 0.1 * jelly(t, 22, 9)) * e;
          shadow(g, c.x, c.floor + s * 0.02, s * 0.62, h / (14 * u));
          g.save();
          g.translate(c.x, c.floor - h * e);
          g.rotate((done % 2 ? 0.13 : -0.13) * Math.sin(Math.PI * k) * e);
          K.letter(g, c.ch, 0, c.y - c.floor + s * 0.35 * z, s, c.color, { sx: 1 + z, sy: 1 - z });
          g.restore();
        }
        if (art[1]) walk(g, dinos[1], t, art[1], ['#b8622a', '#e58a38', '#ffb050', '#ffc474']);
        if (art[0]) walk(g, dinos[0], t, art[0], ['#3f7699', '#2fbf70', '#43e484', '#66f09e']);
        for (const o of steps) {
          // every step raises dust and throws off a few short lines
          const age = t - o.t;
          dust(g, age, o.x, y + 1.5 * u, 11 * u);
          if (age > 0.18 || age < 0) continue;
          const k = age / 0.18;
          g.strokeStyle = '#fff3c4';
          g.lineWidth = 1.1 * u * (1 - k * 0.6);
          g.beginPath();
          for (const a of [-2.75, -2.35, -0.8, -0.4]) {
            const r0 = (9 + 9 * k) * u,
              r1 = r0 + 6 * u * (1 - k);
            g.moveTo(o.x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.7);
            g.lineTo(o.x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.7);
          }
          g.stroke();
        }
        for (let i = 0; i < 13; i++) if (dinos[1].beat * i < t) dust(g, t - dinos[1].beat * i, spot(dinos[1], i), y + u, 4.5 * u);
        toys.forEach((o, i) => {
          if (o.front) toy(o, i);
        });
      };
    },
  });
})();

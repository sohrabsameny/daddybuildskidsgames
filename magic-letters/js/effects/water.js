/*
 * Effects: water, air and space.
 *
 * Things that need a lot of paint (a whale, a bubble, a flying saucer ...) are
 * painted once into a small picture by painted() and then only stamped onto the
 * stage. Inside such a picture everything is measured from -1 to 1.
 */
(function () {
  'use strict';
  const { TAU, rand, int, pick, clamp, span, lerp, ease, shade, hsl } = K;

  /* ------------------------------------------------ small helpers for this file */
  const album = {};
  /** paints a picture on its first use and remembers it */
  function painted(name, px, paint) {
    if (!album[name]) {
      const im = (album[name] = document.createElement('canvas')),
        q = im.getContext('2d');
      im.width = im.height = px;
      q.scale(px / 2, px / 2);
      q.translate(1, 1);
      q.lineCap = q.lineJoin = 'round';
      paint(q);
    }
    return album[name];
  }
  /** puts a painted picture on the stage, r = half its size */
  function stamp(g, im, x, y, r, { rot = 0, sx = 1, sy = 1, alpha = 1 } = {}) {
    if (r <= 0 || alpha <= 0) return;
    g.save();
    g.globalAlpha *= clamp(alpha);
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.scale(sx, sy);
    g.drawImage(im, -r, -r, r * 2, r * 2);
    g.restore();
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
    return s;
  }
  function oval(g, x, y, rx, ry, rot = 0) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
  }
  /** goes on with the path along a soft line near these points */
  function flow(g, list) {
    list.forEach(([x, y], i) => {
      const n = list[i + 1];
      if (n) g.quadraticCurveTo(x, y, (x + n[0]) / 2, (y + n[1]) / 2);
      else g.lineTo(x, y);
    });
  }
  /** the outline of a curved stripe with round ends through pts = [[x, y], ...]; wide(k) = half its width, k runs 0..1 */
  function ribbon(g, pts, wide) {
    const n = pts.length - 1,
      half = Math.PI / 2,
      dir = [],
      w = pts.map((_, i) => Math.max(0, wide(i / n)));
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(n, i + 1)];
      dir.push(Math.atan2(b[1] - a[1], b[0] - a[0]));
    }
    const side = (k) => pts.map(([x, y], i) => [x + Math.sin(dir[i]) * w[i] * k, y - Math.cos(dir[i]) * w[i] * k]);
    g.beginPath();
    g.arc(pts[0][0], pts[0][1], w[0], dir[0] + half, dir[0] + 3 * half);
    flow(g, side(1));
    g.arc(pts[n][0], pts[n][1], w[n], dir[n] - half, dir[n] + half);
    flow(g, side(-1).reverse());
    g.closePath();
  }
  /** draw() seems to come up out of a pool or hole: what is below its front edge stays hidden */
  function risingFrom(g, x, y, rx, ry, draw) {
    g.save();
    g.beginPath();
    g.rect(x - 9999, y - 9999, 19998, 9999);
    g.moveTo(x + rx, y);
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI);
    g.clip();
    draw();
    g.restore();
  }
  /** the typed letter as an actor, for effects with `hide`. In the word party there is no real letter: then it pops in and shrinks away */
  function actor(c, until) {
    return (g, t, x = c.x, y = c.y, o = {}) => {
      if (c.el ? t >= until : t >= until + 0.25) return;
      const k = c.el ? 1 : ease.back(span(t, 0, 0.2)) * (1 - span(t, until, until + 0.25));
      K.letter(g, c.ch, x, y, c.s * k, c.color, o);
    };
  }

  /** do these two hex colours look alike? */
  const alike = (a, b) => [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) <= 170;

  /* ------------------------------------------------ water */
  const drop = (light = '#c4f3ff', deep = '#2b98f0') =>
    painted('drop' + light + deep, 96, (q) => {
      K.drop(q, 0, 0.14, 0.6);
      q.fillStyle = blend(q, [0.25, -0.7, -0.2, 0.8], [light, light, deep, shade(deep, -0.15)]);
      q.fill();
      oval(q, 0.24, 0.16, 0.12, 0.24, -0.35);
      q.fillStyle = '#fff';
      q.fill();
      paint(q, 'M-.36.44C-.26.62-.1.7.08.7', 'rgba(255,255,255,.55)', 0.09);
    });
  /** seconds until a thrown drop reaches the floor */
  const lands = (o, pull, floor) => (Math.sqrt(o.vy * o.vy + 2 * pull * Math.max(0, floor + (o.deep || 0) - o.y)) - o.vy) / pull;
  /** drops thrown at time d from x y with speed vx vy; where they hit the floor a little ring spreads */
  function flyDrops(g, list, t, pull, floor, im) {
    for (const o of list) {
      const k = t - o.d;
      if (k < 0) continue;
      const low = floor + (o.deep || 0),
        hit = lands(o, pull, floor);
      if (k < hit)
        stamp(g, im, o.x + o.vx * k, o.y + o.vy * k + (pull * k * k) / 2, o.r * Math.min(1, k * 14), {
          rot: Math.atan2(o.vx, -(o.vy + pull * k)) + Math.PI,
        });
      else if (k < hit + 0.3) {
        const e = (k - hit) / 0.3;
        g.globalAlpha = 1 - e;
        g.strokeStyle = '#dff8ff';
        g.lineWidth = o.r * 0.26 * (1 - e) + 0.5;
        oval(g, o.x + o.vx * hit, low, o.r * (0.6 + 3 * e), o.r * (0.15 + 0.7 * e));
        g.stroke();
        g.globalAlpha = 1;
      }
    }
  }

  /** running water along pts: a blue edge, a light side towards the lamp and glints that run with the stream */
  function stream(g, t, pts, wide, deep = '#3aa5f5', light = '#c2f1ff') {
    const w = wide(0.2);
    ribbon(g, pts, (k) => wide(k) * (1 + 0.1 * Math.sin(k * 14 - t * 26)));
    g.fillStyle = deep;
    g.fill();
    g.save();
    g.translate(w * 0.2, -w * 0.1);
    ribbon(g, pts, (k) => wide(k) * (0.56 + 0.1 * Math.sin(k * 14 - t * 26 + 0.7)));
    g.fillStyle = light;
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = w * 0.3;
    g.setLineDash([w * 2.6, w * 5, w * 0.8, w * 7]);
    g.lineDashOffset = -t * w * 32;
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x + w * 0.1, y));
    g.stroke();
    g.restore();
  }
  /** a round pool with running rings; poolFront() lays its water over everything that stands in it */
  function pool(g, t, x, y, rx, ry, u) {
    if (rx < 1) return;
    g.fillStyle = '#0f6fc4';
    oval(g, x, y, rx, ry);
    g.fill();
    g.fillStyle = '#35b4f4';
    oval(g, x, y + ry * 0.08, rx * 0.96, ry * 0.88);
    g.fill();
    g.lineWidth = 0.6 * u;
    g.strokeStyle = '#e4fbff';
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.1 + i / 3) % 1;
      g.globalAlpha = 1 - k;
      oval(g, x, y, rx * (0.6 + 0.5 * k), ry * (0.6 + 0.5 * k));
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  function poolFront(g, t, x, y, rx, ry, u) {
    if (rx < 1) return;
    g.save();
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI);
    g.clip();
    g.globalAlpha = 0.62;
    g.fillStyle = '#2fa8ee';
    g.fillRect(x - rx, y, rx * 2, ry);
    g.restore();
    g.strokeStyle = '#f2fdff';
    g.lineWidth = Math.min(1.1 * u, ry * 0.2);
    g.beginPath();
    g.ellipse(x, y, rx * 0.68, ry * 0.42, 0, 0.1 + Math.sin(t * 6) * 0.06, Math.PI - 0.1 + Math.sin(t * 6) * 0.06);
    g.stroke();
  }
  /** water flying in an arc from x0 y0 to x1 y1, h high, that breaks up into drops. k0..k1 (0..1) is the part of the way where there is water right now */
  function waterArc(g, t, x0, y0, x1, y1, h, k0, k1, w, deep, light) {
    if (k1 - k0 < 0.02) return;
    const D = y1 - y0,
      V = 2 * h + 2 * Math.sqrt(Math.max(0, h * h + h * D)),
      at = (k) => [lerp(x0, x1, k), y0 - V * k + (V + D) * k * k],
      pts = [];
    if (k0 < 0.8) {
      for (let i = 0; i <= 14; i++) pts.push(at(lerp(k0, Math.min(k1, 0.84), i / 14)));
      stream(g, t, pts, (k) => w * (1.12 - 1.05 * (lerp(k0, Math.min(k1, 0.84), k) / 0.84) ** 3) * (k0 > 0 ? clamp(0.1 + k * 3) : 1), deep, light);
    }
    for (let i = 0; i < 9; i++) {
      // the end of the arc is made of drops
      const k = (i / 9 + t * 1.5) % 1;
      if (k < Math.max(0.74, k0) || k > k1) continue;
      const [x, y] = at(k);
      stamp(g, drop(light, deep), x + Math.sin(i * 5) * w * 0.6, y, w * (1.1 + 0.4 * Math.sin(i * 3)), {
        rot: Math.atan2(x0 - x1, -V + 2 * (V + D) * k),
        sy: 1.25,
      });
    }
    if (k1 > 0.98)
      for (let i = 0; i < 3; i++) {
        const q = Math.sin(t * 19 + i * 2.1 + x1);
        K.ball(g, x1 + (i - 1) * w * 1.1, y1 - w * (0.3 + 0.5 * q), w * (0.75 + 0.25 * q), '#f4fdff');
      }
  }

  /** the stage gets a little darker, so that light looks brighter */
  function dusk(g, c, alpha, color = '#06142e') {
    if (alpha > 0) {
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.fillRect(0, 0, c.W, c.H);
      g.globalAlpha = 1;
    }
  }
  /** half of a splash crown: a round wall of liquid with points. side -1 = the far half, 1 = the near half; spikes = the length of each point */
  function crown(g, x, y, r, high, side, spikes, fill, rim) {
    const n = spikes.length,
      h = high / r,
      m = n / 2,
      from = side < 0 ? m : 0,
      P = (a, q, k) => [Math.cos(a) * q, Math.sin(a) * q * 0.27 - h * k],
      step = TAU / n;
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    g.beginPath();
    for (let i = 0; i <= 12; i++) g.lineTo(...P((from + (i / 12) * m) * step, 0.86, 0));
    for (let i = from + m - 1; i >= from; i--) {
      const a = (i + 0.5) * step,
        k = spikes[i];
      if (i === from + m - 1) g.lineTo(...P(a + step / 2, 1.06, 0.5));
      g.bezierCurveTo(...P(a + step * 0.2, 1.1, 0.5), ...P(a + step * 0.12, 1.14, 0.72 * k), ...P(a + step * 0.035, 1.24, k));
      g.lineTo(...P(a - step * 0.035, 1.24, k));
      g.bezierCurveTo(...P(a - step * 0.12, 1.14, 0.72 * k), ...P(a - step * 0.2, 1.1, 0.5), ...P(a - step / 2, 1.06, 0.5));
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (rim) {
      g.strokeStyle = rim;
      g.lineWidth = 0.022;
      g.stroke();
    }
    g.restore();
  }

  const soap = (n) =>
    painted('soap' + n, 256, (q) => {
      // the thin skin: clear in the middle, all colours of the rainbow along the rim (many weak strokes, so that no seams show)
      q.lineCap = 'butt';
      q.lineWidth = 0.08;
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * TAU,
          hue = 200 + n * 70 + 150 * Math.sin(a + n) + 40 * Math.sin(a * 3 + n * 2);
        for (let k = 0; k < 11; k++) {
          q.beginPath();
          q.arc(0, 0, 0.935 - k * 0.04, a, a + 0.21);
          q.strokeStyle = hsl(hue + k * 24, 100, 72, 0.17 * (1 - k / 11) ** 1.7);
          q.stroke();
        }
      }
      q.lineCap = 'round';
      q.beginPath();
      q.arc(0, 0, 0.96, 0, TAU);
      q.fillStyle = blend(
        q,
        [0.3, -0.3, 0.1, 0, 0, 0.96],
        ['rgba(255,255,255,.16)', 'rgba(200,240,255,.05)', 'rgba(170,220,255,.12)', 'rgba(255,255,255,.3)']
      );
      q.fill();
      q.strokeStyle = 'rgba(255,255,255,.9)';
      q.lineWidth = 0.022;
      q.stroke();
      // the shining window, and its reflection on the other side
      paint(q, 'M.3-.76C.55-.68.74-.48.79-.22C.7-.24.62-.26.55-.24C.5-.4.4-.5.26-.56C.25-.64.26-.7.3-.76Z', 'rgba(255,255,255,.95)');
      paint(q, 'M.82-.1C.83 0 .82.08.8.16L.62.1C.63.03.63-.03.61-.1Z', 'rgba(255,255,255,.75)');
      paint(q, 'M-.72.3C-.62.54-.46.68-.24.76', 'rgba(255,255,255,.55)', 0.07);
    });

  // Big soap bubbles wobble out of the letter, shimmer in all colours and pop into droplets
  FX.add({
    name: 'soap-bubbles',
    sfx: 'bubbles',
    time: 2.5,
    make(c) {
      const { x, y, s, u } = c,
        foam = ['#ffffff', '#bff4ff', '#ffc9ef', '#fff0a8', '#c8ffd6'];
      const list = c.many(22, (i) => {
        const a = (i % 2 ? 1 : -1) * rand(0.1, 1.5),
          born = i < 7 ? i * 0.02 : lerp(0.15, 0.95, (i - 7) / 15);
        return {
          x: x + rand(-0.2, 0.2) * s,
          y: y + rand(-0.2, 0.2) * s,
          dx: Math.sin(a) * rand(30, 70) * u,
          dy: -Math.cos(a) * rand(18, 36) * u,
          up: rand(5, 11) * u,
          r: (i < 5 ? rand(9, 12.5) : rand(3.5, 8.5)) * u,
          skin: i % 4,
          born,
          pop: Math.min(2.15, born + rand(1, 1.45)),
          q: rand(0, TAU),
          w: rand(11, 16),
        };
      });
      // the biggest one is blown around the letter itself and then floats off
      list.unshift({ x, y, dx: rand(-8, 8) * u, dy: -s * 0.35, up: 6 * u, r: s * 0.62, skin: 0, born: 0, pop: 1.7, q: 0, w: 13, wait: 0.7 });
      list.slice(0, 7).forEach((o) => c.sound('pop', o.pop));
      return (g, t) => {
        K.glow(g, x, y, s * 0.9, '#bff4ff', 0.5 * (1 - span(t, 0, 0.4)));
        for (const o of list) {
          const k = t - o.born;
          if (k < 0) continue;
          const life = Math.min(k, o.pop - o.born),
            go = ease.out(span(life, o.wait || 0, 1.8)),
            still = Math.exp(-life * 1.8),
            r = o.r * ease.elastic(span(k, -0.05, 0.8));
          const px = o.x + o.dx * go + Math.sin(life * 2.6 + o.q) * 2 * u * go,
            py = o.y + o.dy * go - o.up * life * life * 0.6;
          if (t < o.pop) {
            const w = Math.sin(k * o.w + o.q) * (0.045 + 0.11 * still) + 0.22 * span(t, o.pop - 0.08, o.pop);
            stamp(g, soap(o.skin), px, py, r, { rot: Math.sin(k * 2 + o.q) * 0.2, sx: 1 + w, sy: 1 - w * 0.8 });
          } else if (t < o.pop + 0.4) {
            // pop: the skin tears into pieces, drops fly on
            const e = (t - o.pop) / 0.4,
              f = ease.out(e),
              n = o.r > 9 * u ? 16 : 9;
            g.globalAlpha = (1 - e) * 0.9;
            g.strokeStyle = foam[o.skin + 1];
            g.lineWidth = o.r * 0.09 * (1 - f) + 0.5;
            g.setLineDash([o.r * 0.42, o.r * 0.3]);
            g.lineDashOffset = o.q * o.r;
            K.circle(g, px, py, o.r * (0.98 + 0.3 * f));
            g.stroke();
            g.setLineDash([]);
            g.globalAlpha = 1;
            for (let j = 0; j < n; j++) {
              const a = (j / n) * TAU + o.q,
                far = o.r * (0.9 + (0.45 + 0.4 * Math.sin(j * 7)) * f);
              K.ball(
                g,
                px + Math.cos(a) * far,
                py + Math.sin(a) * far + 12 * u * e * e,
                (0.4 * u + o.r * (0.06 + 0.03 * Math.sin(j * 5))) * (1 - e * e),
                foam[j % 5]
              );
            }
          }
        }
      };
    },
  });

  const whaleTail = (d) =>
    painted('whale-tail' + d, 384, (q) => {
      q.scale(0.86 * d, 0.86);
      const blue = blend(q, [0, -0.6, 0, 0.6], ['#7fdcff', '#38a0f6', '#1b5fd0']);
      paint(
        q,
        'M.2.5C.5.46.72.2.78-.16C.7-.3.56-.37.38-.4C.42-.6.68-.68.82-.48C.88-.72 1.02-.84 1.15-.76C1.14-.54 1-.34.88-.18C.98.1.94.4.6.54Z',
        blue
      );
      paint(q, 'M.5-.47C.6-.54.7-.52.77-.44M.93-.6C.98-.68 1.03-.71 1.08-.69', 'rgba(255,255,255,.65)', 0.045);
    });
  const whale = (d) =>
    painted('whale' + d, 512, (q) => {
      q.scale(0.86 * d, 0.86);
      const body = paint(
        q,
        'M-.92.1C-.94-.36-.58-.64-.14-.62C.28-.6.44-.2.66-.04C.82.06.82.28.62.44C.38.68-.02.78-.36.74C-.74.7-.9.46-.92.1Z',
        blend(q, [0, -0.62, 0, 0.7], ['#86e0ff', '#3ba6f8', '#1d66d6'])
      );
      q.save();
      q.clip(body);
      paint(q, 'M-1 .14C-.72.32-.44.32-.2.2C.1.24.34.42.7.4L.6 1L-1 1Z', blend(q, [0, 0.1, 0, 0.8], ['#fff8e6', '#ffe9d2', '#b9a4e6']));
      for (let i = 0; i < 5; i++)
        paint(q, `M${-0.86 + i * 0.05}.${36 + i * 8}C-.5.${50 + i * 9} 0.${50 + i * 9} .56.${46 + i * 7}`, 'rgba(120,110,200,.35)', 0.022);
      q.fillStyle = 'rgba(20,50,150,.28)';
      q.beginPath();
      q.ellipse(-0.1 * d - 0.02, 0.1, 1.3, 1, 0, 0, TAU);
      q.ellipse(0.06 + 0.16 * d, -0.06, 1.15, 0.92, 0, 0, TAU, true);
      q.fill(); // shade side
      for (const [a, b, r] of [
        [0.1, -0.3, 0.05],
        [0.24, -0.18, 0.035],
        [0.06, -0.16, 0.03],
        [0.34, -0.02, 0.04],
      ]) {
        K.circle(q, a, b, r);
        q.fillStyle = 'rgba(200,245,255,.5)';
        q.fill();
      }
      q.restore();
      paint(q, 'M-.6-.34C-.42-.58-.06-.62.2-.38C-.04-.5-.36-.5-.6-.34Z', 'rgba(255,255,255,.8)');
      paint(q, 'M-.9.15C-.7.33-.44.33-.24.19C-.2.15-.18.11-.18.06', '#174a9e', 0.034);
      paint(q, 'M-.02.36C.04.6.2.72.42.72C.42.54.26.36-.02.36Z', blend(q, [0, 0.3, 0, 0.75], ['#4db4fb', '#1a5ccb']));
      K.circle(q, -0.1, 0.12, 0.085);
      q.fillStyle = 'rgba(255,130,180,.55)';
      q.fill();
    });

  // A whale lifts the letter out of the sea and spouts: the letter dances on top of the fountain while it rains down
  FX.add({
    name: 'whale-spout',
    sfx: 'splash',
    time: 2.5,
    hide: 2.4,
    make(c) {
      const { x, s, u } = c,
        d = -1,
        R = s * 0.7,
        sea = c.floor + s * 0.03,
        high = Math.min(c.y - s * 0.45, s * 1.6),
        letter = actor(c, 2.4),
        blue = drop();
      const T = 0.6,
        END = 1.7,
        pull = 200 * u; // the spout runs from T to END
      const rain = c.many(64, (i) => ({
        d: T + 0.12,
        x: x + rand(-0.3, 0.3) * s,
        y: c.y - high + s * 0.3,
        vx: (i % 2 ? 1 : -1) * rand(22, 90) * u,
        vy: -rand(10, 65) * u,
        r: rand(1.8, 3.4) * u,
        deep: rand(-3, 6) * u,
      }));
      const spray = c.many(18, () => ({
        d: rand(0.04, 0.12),
        x: x + rand(-0.7, 0.7) * s,
        y: sea,
        vx: rand(-45, 45) * u,
        vy: -rand(45, 100) * u,
        r: rand(1.5, 3) * u,
        deep: rand(-2, 5) * u,
      }));
      rain.forEach((o, i) => {
        o.d += (Math.max(0, 2.2 - lands(o, pull, sea) - o.d) * i) / rain.length;
      }); // the last drops land in time
      c.sound('whoosh', T - 0.1);
      c.sound('rain', T + 0.4);
      return (g, t) => {
        const rise = ease.back(span(t, 0.03, 0.42)) - ease.in(span(t, END, 2.1)) * 1.1,
          puff = Math.sin(span(t, 0.4, T) * Math.PI);
        const jet = t < T ? 0 : t < END ? ease.back(span(t, T, T + 0.42)) + 0.03 * Math.sin((t - T) * 11) : 1 - ease.inOut(span(t, END, 2.08));
        const open = ease.out(span(t, 0, 0.2)) * (1 - ease.inOut(span(t, 2.05, 2.38))),
          rx = s * 0.95 * open,
          ry = s * 0.18 * open;
        const sx = 1 + puff * 0.1 - 0.05 * jet,
          sy = 1 - puff * 0.14 + 0.06 * jet + Math.sin(t * 9) * 0.015;
        const wx = x + d * R * 0.12,
          wy = sea - R * 0.27 + (1 - rise) * R * 1.1,
          hole = wy - R * 0.52 * sy + (1 - sy) * R * 0.5,
          top = lerp(hole, c.y - high + s * 0.27, jet);
        pool(g, t, x, sea, rx, ry, u); // the sea opens
        risingFrom(g, x, sea, rx, ry, () => {
          g.save();
          g.translate(wx + d * R * 0.6, wy + R * 0.2);
          g.rotate(d * Math.sin(t * 8) * 0.14);
          stamp(g, whaleTail(d), -d * R * 0.6, -R * 0.2, R);
          g.restore();
          stamp(g, whale(d), wx, wy + (1 - sy) * R * 0.5, R, { sx, sy });
          const ex = wx - d * R * 0.33 * sx,
            ey = wy - R * 0.02;
          g.strokeStyle = g.fillStyle = '#12255c';
          g.lineWidth = R * 0.036; // it shuts its eye while it blows
          if (puff > 0.1 || jet > 0.3) {
            g.beginPath();
            g.arc(ex, ey + R * 0.05, R * 0.075, Math.PI * 1.12, Math.PI * 1.88);
            g.stroke();
          } else {
            oval(g, ex, ey, R * 0.062, R * 0.078);
            g.fill();
            g.fillStyle = '#fff';
            K.circle(g, ex + R * 0.02, ey - R * 0.03, R * 0.026);
            g.fill();
          }
        });
        poolFront(g, t, x, sea, rx, ry, u);
        flyDrops(g, spray, t, pull, sea, blue);
        // the spout: a column that opens like an umbrella
        const falls = span(t, T + 0.1, T + 0.55),
          ends = span(t, END, END + 0.4);
        if (jet > 0.03) {
          for (const far of [-0.95, 0.95, -0.66, 0.66, -0.34, 0.34])
            waterArc(g, t + far, x, top + 1.5 * u, x + far * s, sea + (1 - Math.abs(far)) * s * 0.15, s * 0.16, 0, ease.in(falls), 1.9 * u);
          const mid = [];
          for (let i = 0; i <= 12; i++) mid.push([x + Math.sin(i * 0.7 - t * 18) * 0.3 * u, lerp(hole, top, i / 12)]);
          stream(g, t, mid, (k) => (2.8 + 1.4 * k * k) * u);
          for (let i = 0; i < 9; i++) {
            const a = (i / 8) * Math.PI,
              r = (2.6 + 0.8 * Math.sin(t * 17 + i * 2)) * u;
            K.ball(g, x - Math.cos(a) * s * 0.24, top - Math.sin(a) * 1.4 * u, r * Math.min(1, jet * 2), i % 2 ? '#ffffff' : '#c9f1ff');
          }
        } else if (ends > 0 && ends < 1)
          for (const far of [-0.95, 0.95, -0.66, 0.66]) waterArc(g, t + far, x, top, x + far * s, sea, s * 0.16, ease.in(ends), 1, 1.9 * u);
        flyDrops(g, rain, t, pull, sea, blue);
        const land = Math.sin(span(t, 1.96, 2.12) * Math.PI) * 0.14,
          size = 1 - 0.2 * clamp(jet);
        letter(g, t, x, Math.min(c.y, top - s * 0.35 * size + Math.sin(t * 15) * 0.8 * u * clamp(jet)), {
          rot: Math.sin(t * 7.5) * 0.17 * clamp(jet) + ease.inOut(span(t, T, T + 0.55)) * TAU,
          sx: size * (1 + land),
          sy: size * (1 - land),
        });
      };
    },
  });

  const saucer = () =>
    painted('saucer', 512, (q) => {
      // the dome with a friendly driver
      paint(q, 'M-.46-.1C-.46-.72.46-.72.46-.1Z', blend(q, [0, -0.6, 0, 0], ['rgba(170,240,255,.75)', 'rgba(110,200,255,.55)']));
      paint(
        q,
        'M-.2-.06C-.22-.14-.3-.18-.3-.3C-.3-.5.3-.5.3-.3C.3-.18.22-.14.2-.06Z',
        blend(q, [0.1, -0.36, 0.03, 0, -0.26, 0.36], ['#c9ff8a', '#7ee04a', '#3da63e'])
      );
      for (const k of [-1, 1]) {
        oval(q, k * 0.13, -0.29, 0.085, 0.105, k * 0.3);
        q.fillStyle = '#1b2350';
        q.fill();
        K.circle(q, k * 0.13 + 0.03, -0.33, 0.032);
        q.fillStyle = '#fff';
        q.fill();
      }
      paint(q, 'M-.07-.17C-.04-.13.04-.13.07-.17', '#1f6b2c', 0.022);
      paint(q, 'M-.06-.45L-.12-.56M.06-.45L.12-.56', '#5fc93f', 0.025);
      for (const k of [-1, 1]) K.ball(q, k * 0.125, -0.57, 0.035, '#ff7ac6');
      paint(q, 'M.18-.52C.34-.46.41-.3.42-.14L.34-.14C.33-.28.28-.4.16-.46Z', 'rgba(255,255,255,.8)');
      paint(q, 'M-.4-.2C-.38-.34-.32-.42-.24-.48', 'rgba(255,255,255,.5)', 0.03);
      // the hull: upper shell, coloured belt, lower shell
      paint(q, 'M-.55.36C-.4.5.4.5.55.36L.5.2L-.5.2Z', blend(q, [0, 0.2, 0, 0.48], ['#5b54b8', '#352e86']));
      paint(
        q,
        'M-.97.12C-.8-.02-.62-.18-.42-.2C-.2-.1.2-.1.42-.2C.62-.18.8-.02.97.12C.8.34.4.4 0 .4C-.4.4-.8.34-.97.12Z',
        blend(q, [0.5, -0.2, -0.5, 0.42], ['#ffffff', '#d3d8ff', '#9a9fea', '#5a56bd'])
      );
      paint(
        q,
        'M-.97.12C-.6.3.6.3.97.12C.99.2.9.27.8.3C.4.42-.4.42-.8.3C-.9.27-.99.2-.97.12Z',
        blend(q, [0.8, 0, -0.8, 0], ['#ff8fd0', '#f0479f', '#a92a8f'])
      );
      paint(q, 'M.3-.1C.5-.1.68-.02.8.06', 'rgba(255,255,255,.95)', 0.04);
    });

  // A flying saucer slides in, beams the letter up in a cone of light, turns it around and puts it back
  FX.add({
    name: 'ufo-beam',
    sfx: 'whoosh',
    time: 2.5,
    hide: 1.98,
    make(c) {
      const { x, s, u } = c,
        d = x < c.W / 2 ? -1 : 1,
        R = s * 0.58,
        hover = Math.max(R * 0.62, c.y - s * 0.98),
        letter = actor(c, 1.98),
        floor = c.floor;
      const dust = c.many(26, () => ({
        q: rand(-1, 1),
        v: rand(0.7, 1.6),
        k: rand(0, 1),
        r: rand(1.6, 3.6) * u,
        col: pick(['#fff', '#fff3a0', '#9dffcf', '#a8f0ff']),
      }));
      c.sound('magic', 0.4);
      c.sound('whoosh', 1.95);
      let light;
      return (g, t) => {
        const come = ease.back(span(t, 0, 0.4)),
          leave = ease.in(span(t, 1.95, 2.45)),
          out = (d < 0 ? c.W - x : x) + R * 1.4;
        const ux = x + d * (1 - come) * (d < 0 ? x + R : c.W - x + R) - d * leave * out,
          uy = hover + Math.sin(t * 5) * 1 * u - Math.sin(come * Math.PI) * 6 * u - leave * 22 * u;
        const tilt = -d * Math.cos(come * Math.PI * 0.5) * 0.5 * (1 - span(t, 0.3, 0.55)) - d * leave * 0.5 + Math.sin(t * 4) * 0.04;
        const beam = ease.out(span(t, 0.36, 0.52)) * (1 - ease.inOut(span(t, 1.82, 1.98))),
          y0 = uy + R * 0.3,
          wide = s * 0.62;
        // the letter stands still, is lifted, turns twice around itself and comes down again
        const lift = ease.inOut(span(t, 0.5, 1.0)) - ease.inOut(span(t, 1.42, 1.86)),
          turn = ease.inOut(span(t, 0.62, 1.74)) * TAU * 2;
        const land = Math.sin(span(t, 1.78, 1.96) * Math.PI) * 0.14,
          size = 1 - 0.28 * lift,
          ly = lerp(c.y, y0 + (c.y - y0) * 0.62, lift),
          wob = Math.sin(t * 9) * 0.05 * lift;
        if (beam > 0) {
          g.save();
          g.translate(x, y0);
          g.globalAlpha = beam;
          const h = floor - y0;
          light = light || blend(g, [0, 0, 0, h], ['rgba(255,255,225,.92)', 'rgba(170,255,200,.62)', 'rgba(110,240,230,.34)']);
          g.fillStyle = light;
          g.beginPath();
          g.moveTo(-R * 0.3, 0);
          g.lineTo(-wide * beam, h);
          g.ellipse(0, h, wide * beam, wide * 0.2, 0, Math.PI, 0, true);
          g.lineTo(R * 0.3, 0);
          g.closePath();
          g.fill();
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = 'rgba(150,255,190,.5)';
          oval(g, 0, h, wide * beam, wide * 0.2);
          g.fill();
          g.strokeStyle = '#c9ffe0';
          for (let i = 0; i < 6; i++) {
            const k = (i / 6 + t * 0.9) % 1,
              q = lerp(wide, R * 0.3, k);
            g.globalAlpha = beam * 0.75 * Math.sin(k * Math.PI);
            g.lineWidth = lerp(1.1, 0.5, k) * u;
            oval(g, 0, h * (1 - k), q * 0.98, q * 0.2);
            g.stroke();
          }
          g.restore();
          K.glow(g, x, floor, wide * 1.3, '#7dffc0', beam * 0.45);
        }
        letter(g, t, x, ly, { sx: Math.cos(turn) * size * (1 + land), sy: size * (1 - land), rot: wob });
        if (beam > 0)
          for (const o of dust) {
            const k = (o.k + t * o.v) % 1,
              q = lerp(wide, R * 0.25, k);
            K.glow(g, x + o.q * q, lerp(floor, y0, k), o.r, o.col, beam * Math.sin(k * Math.PI));
          }
        if (leave > 0)
          for (let i = 1; i < 9; i++)
            K.glow(
              g,
              ux + d * (R * 0.5 + i * 7 * u * leave),
              uy + R * 0.15 + i * 2.4 * u * leave,
              (6 - i * 0.55) * u,
              i % 2 ? '#8ff7ff' : '#fff3a0',
              (1 - i / 9) * Math.min(1, leave * 4) * (1 - span(t, 2.3, 2.46))
            );
        // the saucer with running lights
        K.glow(g, ux, uy + R * 0.32, R * 0.7, '#eaffb0', beam * 0.9);
        stamp(g, saucer(), ux, uy, R, { rot: tilt });
        g.save();
        g.translate(ux, uy);
        g.rotate(tilt);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU + t * 3,
            z = Math.sin(a);
          if (z < -0.15) continue;
          const col = ['#ffe14d', '#59f0ff', '#8dff6a'][i % 3],
            lx = Math.cos(a) * R * 0.86,
            lz = R * (0.17 + z * 0.15);
          K.glow(g, lx, lz, R * 0.15, col, 0.7);
          K.ball(g, lx, lz, R * (0.03 + 0.022 * z), col);
        }
        g.restore();
      };
    },
  });

  const lily = (kind) =>
    painted('lily' + kind, 384, (q) => {
      for (const [dy, fill] of [
        [0.07, '#0f5a3c'],
        [0, blend(q, [0.5, 0, -0.4, 0.75], ['#d3f56b', '#6fd046', '#23924a'])],
      ]) {
        q.beginPath();
        q.moveTo(-0.05, 0.42 + dy);
        q.ellipse(0, 0.42 + dy, 0.94, 0.38, 0, 2.5, 2.05 + TAU);
        q.closePath();
        q.fillStyle = fill;
        q.fill();
      }
      for (let i = 0; i < 9; i++) {
        const a = 2.9 + i * 0.6;
        q.beginPath();
        q.moveTo(-0.05, 0.42);
        q.lineTo(Math.cos(a) * 0.8, 0.42 + Math.sin(a) * 0.31);
        q.strokeStyle = 'rgba(240,255,190,.4)';
        q.lineWidth = 0.022;
        q.stroke();
      }
      if (!kind) return;
      const petal = (rot, len, w, top, low) => {
        q.save();
        q.translate(0.02, 0.4);
        q.rotate(rot);
        q.scale(w, len);
        paint(q, 'M0 .05C-1-.2-.9-.7 0-1C.9-.7 1-.2 0 .05Z', blend(q, [0, -1, 0, 0], [top, low]));
        q.restore();
      };
      for (const a of [-0.5, 0.5, 0, -1.05, 1.05]) petal(a, 0.86 - Math.abs(a) * 0.14, 0.2, '#ffd3ec', kind === 1 ? '#ff5fb0' : '#ffb43d');
      for (const a of [-1.4, 1.4, -0.78, 0.78, -0.26, 0.26]) petal(a, 0.6 - Math.abs(a) * 0.05, 0.17, '#fff3fa', kind === 1 ? '#ff7fc2' : '#ffcf6b');
      for (let i = 0; i < 5; i++) {
        K.circle(q, 0.02 + (i - 2) * 0.05, 0.1 + Math.abs(i - 2) * 0.03, 0.036);
        q.fillStyle = i % 2 ? '#ffd23f' : '#ffb01f';
        q.fill();
      }
    });

  // The letter jumps into a pond: wide ripples run over the stage and rock the water lilies
  FX.add({
    name: 'pond-ripples',
    sfx: 'boing',
    time: 2.5,
    hide: 2.4,
    make(c) {
      const { x, s, u } = c,
        y0 = c.y + s * 0.37,
        RX = Math.max(s * 1.9, 68 * u),
        RY = RX * 0.118,
        letter = actor(c, 2.4),
        T = 0.52,
        pull = 230 * u,
        blue = drop();
      const pads = [
        [-0.36, -0.62, 0.065, 0],
        [-0.74, 0.05, 0.1, 1],
        [0.76, 0.1, 0.095, 2],
        [-0.38, 0.66, 0.125, 0],
        [0.4, 0.7, 0.12, 1],
      ].map(([a, b, r, kind], i) => ({
        x: x + a * RX,
        y: y0 + b * RY,
        r: r * RX,
        far: Math.hypot(a, b),
        kind,
        born: 0.08 + i * 0.05,
        q: rand(-0.4, 0.4),
      }));
      const spray = c
        .many(34, () => {
          const a = rand(-1, 1);
          return {
            d: T + rand(0.04, 0.26),
            x: x + a * s * 0.75,
            y: y0 - s * 0.4,
            vx: (a * 80 + rand(-10, 10)) * u,
            vy: -rand(30, 115) * u,
            r: rand(1.6, 3.6) * u,
            deep: rand(-0.6, 0.9) * RY,
          };
        })
        .sort((a, b) => a.deep - b.deep);
      const spikes = Array.from({ length: 12 }, () => rand(0.8, 1.15));
      c.sound('splash', T);
      let water, wall;
      return (g, t) => {
        const open = ease.back(span(t, 0, 0.3)) * (1 - ease.in(span(t, 2.02, 2.4))),
          k = t - T,
          rx = RX * open,
          ry = RY * open;
        if (open <= 0) return;
        water = water || blend(g, [0, -1, 0, 1], ['#0c5fb4', '#2aa2ea', '#4cc6f7', '#1b86dc']);
        g.save();
        g.translate(x, y0);
        g.scale(rx, ry);
        g.fillStyle = water;
        K.circle(g, 0, 0, 1);
        g.globalAlpha = 0.86;
        g.fill();
        g.restore();
        g.strokeStyle = '#d9f6ff';
        g.lineWidth = 0.7 * u;
        oval(g, x, y0, rx, ry);
        g.stroke();
        // the mirror image of the letter
        const dive = k < 0 ? 0 : Math.exp(-k * 3) * Math.sin(k * 10.5) * 0.44,
          jump = Math.sin(clamp((t - 0.12) / (T - 0.12)) * Math.PI) * 0.62,
          y = c.y + (dive - jump) * s;
        g.save();
        oval(g, x, y0, rx, ry);
        g.clip();
        K.letter(g, c.ch, x + Math.sin(t * 9) * 0.6 * u, y0 + (y0 - y) * 0.5 + jump * s * 0.1, s, c.color, { sy: -0.5, alpha: 0.32 * open });
        g.restore();
        // rings: a light and a dark line, thicker in front than far away
        for (const b of [-0.05, 0.1, T, T + 0.13, T + 0.27, T + 0.45, T + 0.7, T + 1]) {
          const q = (t - b) * (b < T ? 1.6 : 1.05);
          if (q <= 0.03 || q >= 1) continue;
          for (const [d, col] of [
            [0.9, '#0b56a8'],
            [0, '#e6fbff'],
          ])
            for (const [from, w] of [
              [0, 1.7],
              [Math.PI, 0.9],
            ]) {
              g.globalAlpha = Math.sqrt(1 - q) * open;
              g.strokeStyle = col;
              g.lineWidth = w * u * (1.2 - q * 0.5);
              g.beginPath();
              g.ellipse(x, y0 + d * u, rx * q, ry * q, 0, from, from + Math.PI);
              g.stroke();
            }
        }
        g.globalAlpha = 1;
        g.fillStyle = '#fff';
        for (let i = 0; i < 7; i++) {
          const q = Math.max(0, Math.sin(t * 3.4 + i * 2.3));
          K.star(g, x + Math.sin(i * 2.4 + 1) * rx * 0.8, y0 + Math.cos(i * 4.1) * ry * 0.7, 1.5 * u * q * open, 4, 0.22);
          g.fill();
        } // the lamp glitters on the water
        const lie = (o) => {
          const wave = k - o.far * 0.85,
            amp = wave > 0 ? Math.exp(-wave * 2.6) : 0,
            r = o.r * ease.back(span(t, o.born, o.born + 0.3)) * open;
          stamp(g, lily(o.kind), lerp(x, o.x, open), lerp(y0, o.y, open) - r * 0.4 - Math.sin(wave * 13) * amp * 2.6 * u, r, {
            rot: Math.sin(wave * 13 + 1.2) * amp * 0.42 + Math.sin(t * 2.4 + o.q * 9) * 0.04,
          });
        };
        pads.filter((o) => o.y < y0).forEach(lie);
        // the letter, with its feet in the water
        const land = k < 0 ? -0.24 * Math.sin(span(t, 0, 0.14) * Math.PI) + 0.12 * jump : -0.22 * Math.exp(-k * 7) * Math.cos(k * 16),
          o = { sx: 1 - land * 0.8, sy: 1 + land, rot: Math.sin(clamp(k, 0, 2) * 8) * 0.12 * Math.exp(-Math.max(0, k) * 2.4) * (k > 0 ? 1 : 0) };
        const high = k > 0 ? Math.sin(span(k, 0, 0.42) * Math.PI) * s * 0.42 : 0,
          big = s * (0.34 + 0.5 * ease.out(span(k, 0, 0.42)));
        wall = wall || blend(g, [0.5, -0.62, -0.5, 0.25], ['#f4fdff', '#a9e6ff', '#4db8f7', '#2589e4']);
        if (high > 1) crown(g, x, y0, big, high, -1, spikes, '#2f95e8', '#8fdcff');
        if (dive > 0.02) {
          g.save();
          oval(g, x, y0, rx, ry);
          g.clip();
          g.globalAlpha = 0.35;
          letter(g, t, x, y - land * s * 0.3, o);
          g.restore();
          g.save();
          g.beginPath();
          g.rect(0, -s, c.W, y0 + s + ry * 0.12);
          g.clip();
          letter(g, t, x, y - land * s * 0.3, o);
          g.restore();
        } else letter(g, t, x, y - land * s * 0.3, o);
        if (high > 1) crown(g, x, y0, big, high, 1, spikes, wall, '#f4fdff');
        pads.filter((o) => o.y >= y0).forEach(lie);
        flyDrops(g, spray, t, pull, y0, blue);
      };
    },
  });

  const basin = () =>
    painted('basin', 512, (q) => {
      const gold = blend(q, [0.9, 0, -0.9, 0], ['#fff0a6', '#ffcf4a', '#f39a1f', '#b9601a']);
      paint(q, 'M-.98 0C-.95.22-.6.36 0 .36C.6.36.95.22.98 0Z', gold); // the bowl, with grooves like a shell
      for (let i = -4; i <= 4; i++) {
        const a = i / 4.6;
        paint(q, `M${a * 0.98} ${0.24 * Math.sqrt(1 - a * a) - 0.02}Q${a * 0.9} .3 ${a * 0.66} ${0.35 - a * a * 0.05}`, 'rgba(150,70,10,.38)', 0.028);
      }
      oval(q, 0, 0, 0.99, 0.25);
      q.fillStyle = blend(q, [0.8, -0.2, -0.8, 0.2], ['#fff6c4', '#ffd75e', '#e58a1c']);
      q.fill();
      oval(q, 0, 0.005, 0.9, 0.2);
      q.fillStyle = blend(q, [0, -0.2, 0, 0.2], ['#0d63ba', '#2ea9ee', '#7fdcff']);
      q.fill();
    });

  // The letter stands in a golden fountain: jets in coloured light rise like a peacock's tail and fall in wide arcs
  FX.add({
    name: 'fountain',
    sfx: 'whoosh',
    time: 2.5,
    hide: 2.42,
    make(c) {
      const { x, s, u } = c,
        R = s * 0.86,
        y0 = c.floor - s * 0.02,
        letter = actor(c, 2.42),
        tall = Math.min((c.y - 2 * u) / s, 1.9),
        first = int(0, 6);
      const jets = []; // from the outside in: every arc has a thinner sister
      [
        [1.85, 0.5],
        [1.35, 0.72],
        [0.82, 0.9],
        [0.3, 1],
      ].forEach(([far, high], n) =>
        [-1, 1].forEach((side) =>
          [
            [1, 1, 1],
            [0.8, 0.86, 0.6],
          ].forEach(([a, b, w]) => {
            const i = 3 - n;
            jets.push({
              side,
              x1: side * far * a * s,
              x0: side * (0.03 + i * 0.085) * s,
              h: (tall + 0.32) * high * b * s,
              w: (2.1 - i * 0.2) * w * u,
              on: 0.02 + i * 0.09,
              off: 1.62 - i * 0.12,
              col: K.colors[(first + i * 2) % 7],
              q: i * 1.7 + w,
            });
          })
        )
      );
      const low = [-0.62, -0.32, 0, 0.32, 0.62].map((a, i) => ({ x: a * R * 1.15, col: K.colors[(first + i) % 7] }));
      const mist = c.many(26, (i) => {
        const j = jets[i % jets.length];
        return {
          d: 1.0 + rand(0, 0.8),
          x: x + j.x1 + rand(-2, 2) * u,
          y: c.floor + s * 0.05,
          vx: rand(-22, 22) * u,
          vy: -rand(25, 60) * u,
          r: rand(1, 2) * u,
          deep: rand(-2, 4) * u,
        };
      });
      c.sound('splash', 0.15);
      c.sound('rain', 0.9);
      c.sound('sparkle', 0.5);
      return (g, t) => {
        const up = ease.back(span(t, 0, 0.26)) * (1 - ease.in(span(t, 2.16, 2.42))),
          shine = clamp(t / 0.25) * clamp((2.3 - t) / 0.4);
        dusk(g, c, 0.4 * shine);
        const jet = (o) => {
          const T = Math.sqrt(o.h / (62 * u)) * 0.62,
            sway = Math.sin(t * 5 + o.q) * 0.05 * s * o.side;
          waterArc(
            g,
            t * 0.8 + o.q,
            x + o.x0,
            y0,
            x + o.x1 + sway,
            c.floor + s * 0.05,
            o.h * (1 + 0.04 * Math.sin(t * 6 + o.q)),
            clamp((t - o.off) / T),
            clamp((t - o.on) / T),
            o.w,
            o.col,
            shade(o.col, 0.72)
          );
        };
        jets.forEach((o, i) => {
          if (i % 2 === 0) K.glow(g, x + o.x1 * 0.6, y0 - o.h * 0.55, s * 0.45, o.col, 0.34 * shine);
        });
        stamp(g, basin(), x, y0 + (1 - up) * R * 0.3, R, { sx: 0.6 + 0.4 * up, sy: up });
        jets.forEach(jet);
        jets.forEach((o, i) => {
          if (i % 2 === 0) K.glow(g, x + o.x0 * 1.6, y0, 9 * u, o.col, 0.7 * shine);
        });
        const hop = Math.abs(Math.sin(t * 6.3)) * 0.05 * shine,
          press = Math.sin(span(t, 0, 0.3) * Math.PI) * 0.12;
        letter(g, t, x, c.y - (hop + 0.03 * up) * s, { sx: 1 + press - hop * 0.4, sy: 1 - press + hop * 0.6, rot: Math.sin(t * 6.3) * 0.03 * shine });
        // small jets and foam in front of the letter
        for (const [i, o] of low.entries()) {
          const on = ease.back(span(t, 0.12 + Math.abs(i - 2) * 0.06, 0.42 + Math.abs(i - 2) * 0.06)) * (1 - ease.in(span(t, 1.8, 2.1))),
            h = s * (0.2 + 0.07 * Math.sin(t * 8 + i * 1.3)) * on,
            fy = y0 + Math.sqrt(1 - (o.x / R) ** 2 * 0.98) * R * 0.17;
          if (on <= 0.02) continue;
          stream(
            g,
            t + i,
            [0, 1, 2, 3, 4].map((k) => [x + o.x, fy - (h * k) / 4]),
            (k) => (1.5 - 0.7 * k) * u,
            o.col,
            shade(o.col, 0.75)
          );
          for (let j = 0; j < 4; j++) {
            const q = (t * 2.6 + j / 4 + i * 0.2) % 1;
            K.ball(g, x + o.x + (j % 2 ? 1 : -1) * q * 3.4 * u, fy - h - (q - q * q * 2.4) * 5 * u, 0.95 * u * on * (1 - q * 0.6), '#ffffff');
          }
          for (let j = -1; j < 2; j++)
            K.ball(g, x + o.x + j * 1.9 * u, fy, (1.5 + 0.4 * Math.sin(t * 15 + j + i)) * u * on, j ? '#dff6ff' : '#ffffff');
        }
        flyDrops(g, mist, t, 210 * u, c.floor + s * 0.05, drop());
      };
    },
  });

  // A big drop falls on the letter: milk splashes up in a perfect crown, the letter bounces and makes a second, smaller one
  FX.add({
    name: 'milk-crown',
    sfx: 'slidedown',
    time: 2.3,
    hide: 2.2,
    make(c) {
      const { x, s, u } = c,
        [light, mid, deep] = pick([
          ['#ffffff', '#eef2ff', '#a9b8ee'],
          ['#ffffff', '#eef2ff', '#a9b8ee'],
          ['#fff2f8', '#ffc4de', '#f07fb2'],
        ]); // milk, now and then strawberry milk
      const y0 = c.floor,
        letter = actor(c, 2.2),
        T = 0.2,
        T2 = 1.12,
        pull = 260 * u,
        milk = drop(light, mid === '#eef2ff' ? '#c3cff7' : mid);
      const splash = [
        [T, 1, 18],
        [T2, 0.62, 14],
      ].map(([at, k, n]) => ({ at, k, spikes: Array.from({ length: n }, () => rand(0.86, 1.14)) }));
      const spray = c.many(30, (i) => ({
        d: i < 20 ? T + rand(0, 0.05) : T2,
        x: x + rand(-0.3, 0.3) * s,
        y: i < 20 ? c.y - s * 0.3 : y0,
        vx: (i % 2 ? 1 : -1) * rand(15, 75) * u,
        vy: -rand(20, 95) * u,
        r: rand(1.3, 3) * u,
        deep: rand(-3, 6) * u,
      }));
      c.sound('splash', T);
      c.sound('boing', T + 0.24);
      c.sound('splash', T2);
      let wall;
      return (g, t) => {
        const pool = (ease.out(span(t, T - 0.02, T + 0.5)) + 0.12 * ease.out(span(t, T2, T2 + 0.4))) * (1 - ease.inOut(span(t, 1.72, 2.2))),
          rx = s * 0.95 * pool;
        if (pool > 0) {
          // the puddle: a dark edge, a bright top
          g.fillStyle = deep;
          oval(g, x, y0 + 0.9 * u * pool, rx, rx * 0.235);
          g.fill();
          g.fillStyle = mid;
          oval(g, x, y0, rx, rx * 0.225);
          g.fill();
          g.strokeStyle = light;
          g.lineWidth = 0.9 * u * pool;
          g.beginPath();
          g.ellipse(x, y0, rx * 0.86, rx * 0.17, 0, -1.1, 0.5);
          g.stroke();
        }
        wall = wall || blend(g, [0.9, -0.9, -0.8, 0.5], [light, light, mid, deep]);
        const act = splash.map((o) => {
          const k = t - o.at,
            e = span(k, 0, 0.78);
          return {
            ...o,
            e,
            r: s * o.k * (0.42 + 0.52 * ease.out(e)),
            high: k <= 0 || e >= 1 ? 0 : s * o.k * 0.92 * Math.sin(Math.PI * e ** 0.72),
            k: o.k,
          };
        });
        const ring = (o, side) => {
          if (o.high < 1) return;
          crown(g, x, y0, o.r, o.high, side, o.spikes, side < 0 ? deep : wall, light);
          const n = o.spikes.length,
            fly = 1.04 + 0.5 * ease.in(o.e) + 0.3 * o.e; // a pearl on every point; pearls fly a little longer
          for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) / n) * TAU;
            if (Math.sign(Math.sin(a)) === side)
              K.ball(
                g,
                x + Math.cos(a) * o.r * (1.24 + 0.14 * o.e),
                y0 + Math.sin(a) * o.r * 0.335 - o.high * o.spikes[i] * fly,
                s * o.k * 0.052 * (1 + 0.25 * Math.sin(i * 5)) * (1 - ease.in(o.e)),
                side < 0 ? mid : light
              );
          }
        };
        act.forEach((o) => ring(o, -1));
        // the letter: flattened by the drop, thrown up, landing again
        const hit = Math.sin(span(t, T, T + 0.3) * Math.PI) * 0.5 + 0.12 * ease.out(span(t, 0, 0.1)) * (t < T ? 1 : 0),
          air = span(t, T + 0.26, T2),
          jump = 4 * air * (1 - air) * 0.62,
          land = t > T2 ? Math.exp(-(t - T2) * 6) * Math.cos((t - T2) * 17) * 0.3 : 0,
          sq = hit + land - (air > 0 && air < 1 ? 0.12 * Math.cos(air * Math.PI) ** 2 : 0);
        letter(g, t, x, c.y + sq * s * 0.34 - jump * s, { sx: 1 + sq * 0.62, sy: 1 - sq, rot: Math.sin(air * TAU) * 0.16 });
        act.forEach((o) => ring(o, 1));
        // the falling drop, longer and longer
        if (t < T) {
          const k = t / T;
          stamp(g, milk, x, lerp(c.y - s * 1.1, c.y - s * 0.45, k * k * 0.8 + k * 0.2), s * 0.34 * clamp(0.6 + k * 2), {
            sx: 1 - 0.18 * k,
            sy: 1 + 0.35 * k,
          });
        }
        flyDrops(g, spray, t, pull, y0, milk);
      };
    },
  });

  const jelly = (color) =>
    painted('jelly' + color, 320, (q) => {
      const bell =
        'M-.84.16C-.92-.98.92-.98.84.16C.78.34.62.34.55.18C.47.36.32.38.26.22C.18.4-.02.4-.07.23C-.13.4-.32.38-.36.2C-.44.36-.6.34-.65.18C-.7.32-.8.3-.84.16Z';
      oval(q, 0, 0.14, 0.76, 0.16);
      q.fillStyle = shade(color, -0.35);
      q.fill();
      paint(q, bell, blend(q, [0.25, -0.5, 0.05, 0, -0.1, 0.95], [shade(color, 0.8), shade(color, 0.35), color, shade(color, -0.25)]));
      for (const [a, b, r] of [
        [-0.5, -0.32, 0.09],
        [-0.28, -0.5, 0.06],
        [-0.62, -0.08, 0.05],
        [0.02, -0.58, 0.045],
      ]) {
        K.circle(q, a, b, r);
        q.fillStyle = 'rgba(255,255,255,.42)';
        q.fill();
      }
      paint(q, 'M.3-.6C.54-.5.7-.3.72-.06C.62-.2.46-.36.24-.46C.2-.52.22-.6.3-.6Z', 'rgba(255,255,255,.88)');
      for (const k of [-1, 1]) {
        oval(q, k * 0.24, -0.07, 0.07, 0.095);
        q.fillStyle = '#22285e';
        q.fill();
        K.circle(q, k * 0.24 + 0.025, -0.11, 0.028);
        q.fillStyle = '#fff';
        q.fill();
        oval(q, k * 0.4, 0.03, 0.075, 0.045);
        q.fillStyle = 'rgba(255,90,150,.5)';
        q.fill();
      }
      paint(q, 'M-.07.0C-.04.06.04.06.07.0', '#22285e', 0.03);
    });

  // Glowing jellyfish drift out of the letter and pulse upwards in deep blue light
  FX.add({
    name: 'jellyfish-drift',
    sfx: 'bubbles',
    time: 2.6,
    make(c) {
      const { x, y, s, u } = c,
        colors = K.shuffle(['#ff6fd0', '#9a7bff', '#4fd8ff', '#ffa35c', '#6fe8a8']),
        room = y / u;
      const list = [
        [0, 0, 15, 0],
        [-34, 6, 10.5, 0.05],
        [35, 2, 11, 0.1],
        [-60, 16, 7, 0.2],
        [61, 14, 7.5, 0.26],
        [-17, 14, 6.5, 0.42],
        [19, 18, 6, 0.55],
      ].map(([dx, dy, r, born], i) => ({
        x: x + clamp(dx * u, r * u - x, c.W - x - r * u),
        y: y + dy * u,
        r: r * u,
        born,
        color: colors[i % 5],
        far: (room + dy + r * 2) * u,
        beat: rand(1.5, 1.75),
        q: rand(0, 1),
        arms: Array.from({ length: 7 }, (_, j) => ({ at: (j / 6 - 0.5) * 1.15, len: rand(1.5, 2.3), q: rand(0, 6), wide: j === 2 || j === 4 })),
      }));
      const dots = c.many(30, () => ({
        x: rand(0, c.W),
        y: rand(0, c.H * 0.75),
        v: rand(3, 10) * u,
        r: rand(1, 2.6) * u,
        q: rand(0, TAU),
        col: pick(['#8fe9ff', '#c9b8ff', '#ffffff']),
      }));
      let ray;
      c.sound('magic', 0.15);
      return (g, t, p) => {
        const dim = clamp(t / 0.25) * clamp((2.48 - t) / 0.4);
        dusk(g, c, 0.4 * dim, '#03205c');
        ray = ray || blend(g, [0, 0, 0, c.H * 0.75], ['rgba(120,220,255,.5)', 'rgba(80,180,255,.16)', 'rgba(60,160,255,0)']);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = ray;
        g.globalAlpha = dim; // light falls in from above
        for (let i = 0; i < 4; i++) {
          const a = c.W * (0.18 + i * 0.22) + Math.sin(t * 1.1 + i * 2) * 5 * u,
            w = (4 + (i % 2) * 4) * u;
          g.beginPath();
          g.moveTo(a, 0);
          g.lineTo(a + w, 0);
          g.lineTo(a + w * 3.4 - 16 * u, c.H * 0.75);
          g.lineTo(a - 26 * u, c.H * 0.75);
          g.closePath();
          g.fill();
        }
        g.restore();
        for (const o of dots) K.glow(g, o.x + Math.sin(t * 2 + o.q) * 2 * u, o.y - o.v * t, o.r, o.col, dim * (0.5 + 0.4 * Math.sin(t * 4 + o.q)));
        K.glow(g, x, y, s * 1.1, '#7fd8ff', 0.7 * (1 - span(t, 0, 0.6)));
        for (const o of list) {
          const k = t - o.born;
          if (k < 0) continue;
          // every beat squeezes the bell and pushes it up, then it glides
          const n = k * o.beat,
            f = n % 1,
            squeeze = f < 0.28 ? ease.out(f / 0.28) : 1 - ease.sine((f - 0.28) / 0.72),
            rise = (Math.floor(n) + ease.out(f)) / ((2.45 - o.born) * o.beat),
            grow = ease.back(span(k, 0, 0.4)),
            r = o.r * grow * (1 - span(p, 0.93, 1));
          const px = lerp(x, o.x, ease.out(span(k, 0, 0.9))) + Math.sin(k * 2 + o.q * 6) * 2 * u,
            py = lerp(y, o.y, ease.out(span(k, 0, 0.5))) - o.far * rise * rise ** 0.25,
            tilt = Math.cos(k * 2 + o.q * 6) * 0.13;
          K.glow(g, px, py, r * 1.8, o.color, 0.6 + 0.4 * squeeze);
          g.save();
          g.translate(px, py);
          g.rotate(tilt);
          for (const a of o.arms) {
            const pts = [],
              len = r * a.len * (1 + 0.16 * squeeze),
              wide = a.wide ? r * 0.13 : r * 0.055;
            for (let i = 0; i <= 8; i++) {
              const m = i / 8;
              pts.push([a.at * r * (1 - 0.24 * squeeze) * (1 + 0.25 * m) + Math.sin(m * 5.4 - t * 7.5 + a.q) * r * 0.17 * m, r * 0.12 + m * len]);
            }
            ribbon(g, pts, (m) => wide * (1 - 0.75 * m) * (a.wide ? 1 + 0.35 * Math.sin(m * 24 - t * 9) : 1));
            g.fillStyle = a.wide ? shade(o.color, 0.55) : shade(o.color, 0.12);
            g.fill();
          }
          stamp(g, jelly(o.color), 0, 0, r, { sx: 1.05 - 0.24 * squeeze, sy: 0.92 + 0.22 * squeeze });
          g.restore();
        }
      };
    },
  });

  const FISH = [
    ['#ff8a1e', '#ffc13d', '#ffffff'],
    ['#2f7df6', '#59c9ff', '#ffe14d'],
    ['#ff4f8b', '#ff9cc4', '#fff0a8'],
    ['#ffc21f', '#fff07a', '#ff7a3d'],
    ['#8a5cf6', '#c9a4ff', '#7ff0ff'],
    ['#19b98f', '#7df0b8', '#fff3a0'],
  ];
  const fishTail = (n) =>
    painted('fish-tail' + n, 128, (q) => {
      paint(
        q,
        'M.98 0C.6-.14.1-.8-.66-.78C-.4-.3-.4.3-.66.78C.1.8.6.14.98 0Z',
        blend(q, [0.4, -0.8, -0.4, 0.8], [FISH[n][1], FISH[n][0], shade(FISH[n][0], -0.25)])
      );
      paint(q, 'M.5-.12C.2-.3-.1-.5-.36-.56M.45 0L-.3 0M.5.12C.2.3-.1.5-.36.56', 'rgba(255,255,255,.4)', 0.07);
    });
  /** a glossy fish that looks to the right */
  const fish = (n) =>
    painted('fish' + n, 256, (q) => {
      const [col, light, stripe] = FISH[n],
        fin = blend(q, [0, -0.9, 0, 0.7], [light, col]);
      paint(q, 'M.42-.42C.2-.86-.24-.92-.52-.62C-.5-.5-.4-.4-.26-.34Z', fin);
      paint(q, 'M.1.46C-.04.76-.26.84-.46.72C-.42.56-.34.44-.2.36Z', fin);
      const body = paint(
        q,
        'M.94.06C.84-.32.4-.56-.06-.5C-.4-.46-.64-.22-.82 0C-.64.24-.4.48-.06.52C.4.58.84.42.94.06Z',
        blend(q, [0.25, -0.55, -0.1, 0.6], [light, col, shade(col, -0.22)])
      );
      q.save();
      q.clip(body);
      paint(q, 'M.36-.7C.22-.3.22.3.36.7L.14.7C.0.3.0-.3.14-.7ZM-.22-.7C-.34-.3-.34.3-.22.7L-.42.7C-.54.3-.54-.3-.42-.7Z', stripe);
      q.globalAlpha = 0.25;
      paint(q, 'M-1 .2C-.3.5.5.46 1 .1L1 1L-1 1Z', '#3a1060');
      q.restore();
      paint(q, 'M-.4-.3C-.1-.46.3-.46.6-.26C.3-.34-.1-.34-.4-.3Z', 'rgba(255,255,255,.75)');
      paint(q, 'M.16.08C-.02.02-.2.1-.26.26C-.08.34.1.28.16.08Z', blend(q, [0, 0, 0, 0.35], [light, shade(col, -0.1)]));
      K.circle(q, 0.56, -0.08, 0.19);
      q.fillStyle = '#fff';
      q.fill();
      K.circle(q, 0.6, -0.07, 0.12);
      q.fillStyle = '#1c2350';
      q.fill();
      K.circle(q, 0.65, -0.13, 0.045);
      q.fillStyle = '#fff';
      q.fill();
      paint(q, 'M.88.14C.8.24.68.26.6.22', '#7a2350', 0.035);
    });

  // A school of fish pours out of the letter, circles around it, turns together and swims away
  FX.add({
    name: 'fish-school',
    sfx: 'bubbles',
    time: 2.35,
    hide: 2.15,
    make(c) {
      const { x, y, s, u } = c,
        dir = x < c.W * 0.6 ? 1 : -1,
        letter = actor(c, 2.15),
        kinds = K.shuffle([0, 1, 2, 3, 4, 5].filter((n) => !alike(FISH[n][0], c.color))).slice(0, 3),
        R = s * 0.98;
      const list = c.many(32, (i) => ({
        d: i < 7 ? i * 0.012 : 0.08 + (i - 7) * 0.024,
        up: rand(-1, 1) * s * 0.27,
        out: rand(0.82, 1.2),
        r: rand(4.8, 7.2) * u,
        kind: kinds[i % 3],
        q: rand(0, TAU),
        exit: rand(-34, 12) * u,
      }));
      const air = c.many(26, (i) => ({
        x: x + rand(-1, 1) * s * (i < 10 ? 0.35 : 1.3),
        y: (i < 10 ? y : c.floor) + rand(-0.2, 0.3) * s,
        v: rand(30, 62) * u,
        r: rand(1, 2.6) * u,
        d: i < 10 ? 0 : rand(0.1, 1.4),
        q: rand(0, TAU),
      }));
      const SPIN = -6.1,
        LAP = 1.15; // radians per second, seconds in the ring
      /** where a fish is, k seconds after it left the letter: x, y, depth (-1 far .. 1 near) */
      const place = (o, k) => {
        const a = 2.3 + SPIN * Math.min(k, LAP),
          grow = ease.out(span(k, -0.04, 0.42)),
          r = R * o.out * grow,
          z = Math.sin(a),
          out = Math.max(0, k - LAP);
        return [
          x + dir * (Math.cos(a) * r + out * s * (6 + out * 9)),
          y + z * s * 0.2 * grow + o.up * grow + Math.sin(k * 7 + o.q) * 1.2 * u + o.exit * ease.inOut(clamp(out * 2)),
          z,
        ];
      };
      c.sound('whoosh', 1.3);
      return (g, t) => {
        const wet = clamp(t / 0.25) * clamp((2.2 - t) / 0.35),
          all = [];
        dusk(g, c, 0.34 * wet, '#063a86');
        for (const o of list) {
          const k = t - o.d;
          if (k < 0) continue;
          const a = place(o, k),
            b = place(o, k + 0.03),
            dx = b[0] - a[0],
            dy = b[1] - a[1];
          if (Math.abs(a[0] - c.W / 2) > c.W / 2 + 12 * u) continue;
          all.push({ o, k, x: a[0], y: a[1], z: a[2], turn: clamp(dx / (R * 0.11), -1, 1), rot: Math.atan2(dy, Math.abs(dx) + R * 0.05) });
        }
        all.sort((a, b) => a.z - b.z);
        const swim = ({ o, k, x: px, y: py, z, turn, rot }) => {
          const r = o.r * (1 + 0.34 * z) * ease.back(span(k, -0.05, 0.2)),
            wag = Math.sin(t * 26 + o.q);
          g.save();
          g.translate(px, py);
          g.scale(Math.abs(turn) < 0.18 ? 0.18 * (turn < 0 ? -1 : 1) : turn, 1);
          g.rotate(rot + wag * 0.05);
          stamp(g, fishTail(o.kind), -r * 1.1, 0, r * 0.5, { sx: 0.82 + 0.3 * wag, sy: 1 - 0.1 * wag });
          stamp(g, fish(o.kind), 0, 0, r);
          g.restore();
        };
        for (const f of all) if (f.z < 0) swim(f);
        const sway = clamp(t / 0.25) * clamp((2.1 - t) / 0.35);
        letter(g, t, x, y + Math.sin(t * 5) * 1 * u * sway, { rot: Math.sin(t * 5.4) * 0.07 * sway });
        for (const f of all) if (f.z >= 0) swim(f);
        for (const o of air) {
          const k = t - o.d;
          if (k < 0) continue;
          stamp(g, soap(1), o.x + Math.sin(k * 6 + o.q) * 1.4 * u, o.y - o.v * k, o.r * Math.min(1, 0.4 + k * 6), { alpha: clamp((2.25 - t) * 3) });
        }
      };
    },
  });

  const cup = () =>
    painted('cup', 64, (q) => {
      K.circle(q, 0, 0, 0.9);
      q.fillStyle = '#ffd9ec';
      q.fill();
      K.circle(q, 0.06, 0.06, 0.52);
      q.fillStyle = '#e86aa6';
      q.fill();
      K.circle(q, 0.1, 0.12, 0.38);
      q.fillStyle = '#c94a8c';
      q.fill();
    });
  const octopus = (color) =>
    painted('octopus' + color, 512, (q) => {
      paint(
        q,
        'M-.62.98C-.7.6-.92.32-.9-.12C-.88-.66-.5-.96 0-.96C.5-.96.88-.66.9-.12C.92.32.7.6.62.98Z',
        blend(q, [0.35, -0.55, 0.05, 0, 0, 1.25], [shade(color, 0.6), shade(color, 0.12), color, shade(color, -0.35)])
      );
      for (const [a, b, r] of [
        [-0.5, -0.6, 0.1],
        [-0.68, -0.36, 0.065],
        [-0.32, -0.76, 0.055],
        [-0.62, 0.42, 0.06],
      ]) {
        oval(q, a, b, r, r * 0.85, -0.5);
        q.fillStyle = shade(color, -0.2);
        q.fill();
      }
      paint(q, 'M.3-.84C.6-.76.78-.5.8-.2C.7-.4.52-.6.22-.7C.18-.78.22-.86.3-.84Z', 'rgba(255,255,255,.72)');
      for (const k of [-1, 1]) {
        oval(q, k * 0.62, 0.2, 0.15, 0.09);
        q.fillStyle = 'rgba(255,95,140,.6)';
        q.fill();
      }
      paint(q, 'M-.24.2C-.14.42.14.42.24.2C.1.27-.1.27-.24.2Z', '#6b1746');
      paint(q, 'M-.12.31C-.05.27.05.27.12.31C.06.37-.06.37-.12.31Z', '#ff8fb0');
    });
  /** a tentacle that grows from x y: a = direction at the root, bend = how much it turns along its way, curl = how much the tip rolls up, side = where the suckers are */
  function tentacle(g, x, y, len, w, a, bend, curl, side, color) {
    if (len < 2) return;
    const pts = [[x, y]],
      N = 22,
      turn = [];
    for (let i = 0; i < N; i++) {
      const k = i / N,
        h = a + bend * k + curl * k ** 5;
      turn.push(h);
      x += ((Math.cos(h) * len) / N) * (1.2 - 0.4 * k);
      y += ((Math.sin(h) * len) / N) * (1.2 - 0.4 * k);
      pts.push([x, y]);
    }
    const wide = (k) => w * (1 - 0.8 * k ** 1.2);
    ribbon(g, pts, wide);
    g.fillStyle = shade(color, -0.26);
    g.fill();
    g.save();
    g.translate(w * 0.1, -w * 0.12);
    ribbon(g, pts, (k) => wide(k) * 0.82);
    g.fillStyle = color;
    g.fill();
    g.restore();
    for (let i = 2; i < N; i += 2) {
      const q = wide(i / N),
        [px, py] = pts[i];
      stamp(g, cup(), px - Math.sin(turn[i]) * q * 0.48 * side, py + Math.cos(turn[i]) * q * 0.48 * side, q * 0.42);
    }
    g.beginPath();
    pts
      .slice(1, 14)
      .forEach(([px, py], i) =>
        g.lineTo(px + Math.sin(turn[i + 1]) * wide(i / N) * 0.5 * side, py - Math.cos(turn[i + 1]) * wide(i / N) * 0.5 * side)
      );
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = w * 0.17;
    g.stroke();
  }

  // A friendly octopus comes up behind the letter, hugs it with its arms, sways with it and waves goodbye
  FX.add({
    name: 'octopus-hug',
    sfx: 'bubbles',
    time: 2.6,
    hide: 2.5,
    make(c) {
      const { x, y, s, u } = c,
        color = pick(['#ff7a5c', '#b06bff', '#ff6fae', '#ff9a3d', '#28c4b4'].filter((o) => !alike(o, c.color))),
        y0 = c.floor + s * 0.02,
        letter = actor(c, 2.5),
        H = Math.min(s * 0.5, (y - s * 0.1) * 0.62);
      const hearts = c.many(8, (i) => ({
        d: 0.62 + i * 0.12,
        x: (i % 2 ? 1 : -1) * rand(0.3, 0.75) * s,
        r: rand(2.6, 4.4) * u,
        v: rand(26, 40) * u,
        q: rand(0, 6),
        col: pick(['#ff4d6d', '#ff7ac6', '#ff8fb0']),
      }));
      c.sound('squeaks', 0.55);
      c.sound('splash', 2.05);
      return (g, t) => {
        const open = ease.out(span(t, 0, 0.18)) * (1 - ease.inOut(span(t, 2.2, 2.5))),
          rx = s * 0.98 * open,
          ry = s * 0.17 * open;
        const up = ease.back(span(t, 0, 0.42)) - ease.in(span(t, 2.0, 2.4)),
          hug = ease.back(span(t, 0.4, 0.7)) * (1 - ease.inOut(span(t, 1.5, 1.8))),
          wave = ease.sine(span(t, 1.5, 1.8)) * (1 - span(t, 2.1, 2.3)),
          sway = Math.sin((t - 0.7) * 6.2) * hug;
        /** one arm. dx = where it leaves the water, len, w = thickness, a bend curl as in tentacle(), all for the right side */
        const arm = (side, dx, len, w, a, bend, curl, wait, q) => {
          const grown = ease.back(span(t, wait, wait + 0.4)) - ease.in(span(t, 1.95 + wait, 2.32 + wait * 0.5)),
            wig = (n, f = 5) => Math.sin(t * f + q + n);
          tentacle(
            g,
            x + side * dx * s,
            y0 + 0.03 * s,
            len * s * Math.max(0, grown),
            w * s,
            -Math.PI / 2 + side * (a + wig(0) * 0.06) + sway * 0.05,
            side * (bend + wig(1.4) * 0.14 + wave * wig(0, 13) * 0.3),
            side * (curl + wig(2.6, 6) * 0.5),
            side,
            color
          );
        };
        pool(g, t, x, y0, rx, ry, u);
        risingFrom(g, x, y0, rx, ry, () => {
          for (const k of [-1, 1]) {
            arm(k, 0.4, 1.4, 0.105, 0.95, -0.75, -5.6, 0.05, k + 2);
            arm(k, 0.3, 1.25, 0.095, 0.62, 0.35, 6, 0.09, k * 2);
          }
          const hx = x + sway * 3 * u,
            hy = lerp(y0 + H * 1.1, y - s * 0.34 - H * 0.42, up),
            happy = hug > 0.5 || t > 1.9,
            breath = Math.sin(t * 9) * 0.04;
          g.beginPath();
          g.moveTo(hx - H * 0.6, hy + H * 0.6);
          g.lineTo(x - H * 0.74, y0);
          g.ellipse(x, y0, H * 0.74, H * 0.16, 0, Math.PI, 0, true);
          g.lineTo(hx + H * 0.6, hy + H * 0.6);
          g.closePath();
          g.fillStyle = shade(color, -0.2);
          g.fill();
          g.save();
          g.translate(hx, hy);
          g.rotate(sway * 0.09);
          stamp(g, octopus(color), 0, 0, H, { sx: 1 + breath, sy: 1 - breath });
          for (const k of [-1, 1]) {
            const ex = k * H * 0.34;
            if (happy) {
              g.strokeStyle = '#3a1440';
              g.lineWidth = H * 0.06;
              g.beginPath();
              g.arc(ex, 0.06 * H, H * 0.13, Math.PI * 1.1, Math.PI * 1.9);
              g.stroke();
            } else {
              g.fillStyle = '#fff';
              oval(g, ex, -0.02 * H, H * 0.2, H * 0.24);
              g.fill();
              g.fillStyle = '#2a1440';
              oval(g, ex * 0.94, 0.03 * H, H * 0.12, H * 0.15);
              g.fill();
              g.fillStyle = '#fff';
              K.circle(g, ex * 0.94 + H * 0.05, -H * 0.05, H * 0.05);
              g.fill();
            }
          }
          g.restore();
        });
        letter(g, t, x + sway * 2 * u, y, { sx: 1 - 0.1 * hug, sy: 1 + 0.06 * hug, rot: sway * 0.09 });
        // the four arms in front: stretched out, then folded across the letter
        for (const k of [1, -1]) {
          arm(k, 0.62, 1.15, 0.1, lerp(0.5, 0.3, hug), lerp(0.55, -4.4, hug), lerp(3.4, 4, hug), 0, k * 3);
          arm(k, 0.5, 1.36, 0.11, lerp(0.28, 0.5, hug), lerp(-0.3, -4.1, hug), lerp(-4.6, 3.6, hug), 0.03, k + 4);
        }
        poolFront(g, t, x, y0, rx, ry, u);
        for (const o of hearts) {
          const k = t - o.d;
          if (k < 0 || k > 1) continue;
          K.heart(
            g,
            x + o.x + Math.sin(k * 6 + o.q) * 2 * u,
            y - s * 0.2 - o.v * k,
            o.r * ease.back(clamp(k * 4)) * (1 - ease.in(k)),
            Math.sin(k * 5 + o.q) * 0.25
          );
          g.fillStyle = o.col;
          g.fill();
        }
      };
    },
  });

  /* ------------------------------------------------ air */
  const TOYS = ['teddy-bear', 'panda', 'penguin', 'rabbit-face', 'koala', 'hamster', 'cat-face', 'dog-face', 'tiger-face', 'owl', 'monkey', 'frog'];
  /** a striped parachute with its strings: the canopy fills the upper half, the strings meet at the bottom */
  const chute = (a, b) =>
    painted('chute' + a + b, 384, (q) => {
      const X = [-0.95, -0.6, -0.2, 0.2, 0.6, 0.95];
      q.strokeStyle = '#fff4dc';
      q.lineWidth = 0.022;
      X.forEach((x) => {
        q.beginPath();
        q.moveTo(x, -0.08);
        q.quadraticCurveTo(x * 0.55, 0.5, 0, 0.97);
        q.stroke();
      });
      oval(q, 0, -0.09, 0.93, 0.12);
      q.fillStyle = shade(a, -0.55);
      q.fill();
      for (let i = 0; i < 5; i++) {
        const l = X[i],
          r = X[i + 1];
        q.beginPath();
        q.moveTo(0, -0.97);
        q.bezierCurveTo(l * 0.75, -0.97, l * 1.04, -0.55, l, -0.07);
        q.quadraticCurveTo((l + r) / 2, -0.24, r, -0.07);
        q.bezierCurveTo(r * 1.04, -0.55, r * 0.75, -0.97, 0, -0.97);
        q.fillStyle = i % 2 ? b : a;
        q.fill();
      }
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = blend(q, [0.75, -0.9, -0.85, -0.05], ['rgba(255,255,255,.5)', 'rgba(255,255,255,0)', 'rgba(60,0,80,.06)', 'rgba(60,0,80,.4)']);
      q.fillRect(-1, -1, 2, 0.94);
      q.globalCompositeOperation = 'source-over';
      paint(q, 'M.36-.84C.58-.76.74-.58.79-.36C.66-.52.5-.66.3-.74Z', 'rgba(255,255,255,.75)');
      K.circle(q, 0, -0.95, 0.045);
      q.fillStyle = '#ffd23f';
      q.fill();
    });

  // The letter and a crew of toys jump into the air, their striped parachutes pop open and all sail down
  FX.add({
    name: 'parachutes',
    sfx: 'boing',
    time: 2.6,
    hide: 2.3,
    make(c) {
      const { x, y, s, u } = c,
        letter = actor(c, 2.3),
        floor = c.floor + s * 0.04,
        toys = K.shuffle(TOYS),
        first = int(0, 6),
        n = Math.min(6, Math.max(4, Math.round(c.W / (24 * u))));
      // the toys spread over the width of the stage and leave a place for the letter
      const wide = Math.min(c.W * 0.46, 74 * u),
        list = c.many(n, (i) => {
          const k = (i + 0.5) / n,
            px = clamp(x, c.W * 0.3, c.W * 0.7) + (k < 0.5 ? -1 : 1) * lerp(s * 0.5, wide, Math.abs(k - 0.5) * 2) + rand(-3, 3) * u,
            top = clamp(floor - rand(35, 50) * u, 10 * u, floor),
            d = rand(0, 0.12);
          return {
            x: clamp(px, 8 * u, c.W - 8 * u),
            top,
            d,
            open: 0.42 + d + rand(0, 0.16),
            land: rand(1.72, 2.02),
            r: rand(8.5, 11) * u,
            toy: i % 3 === 1 ? 'wrapped-gift' : toys[i],
            a: K.colors[(first + i * 2) % 7],
            b: i % 2 ? '#fff6e0' : '#ffe27a',
            q: rand(0, TAU),
            spin: rand(-1.5, 1.5),
            low: rand(-0.02, 0.1) * s,
          };
        });
      const up = Math.min(y - s * 0.3, s * 0.95, Math.max(s * 0.6, y - s * 0.95)),
        OPEN = 0.46,
        LAND = 2.0;
      list.slice(0, 4).forEach((o) => c.sound('pop', o.open));
      c.sound('wind', 0.6);
      return (g, t) => {
        /** draws a jumper: hangs from its parachute (big = 0..1), swings, folds the canopy after landing */
        const under = (px, py, r, open, land, a, b, q, load) => {
          const k = t - open,
            big = ease.elastic(span(k, 0, 0.7)),
            swing = k < 0 ? 0 : Math.sin(k * 4.2 + q) * 0.24 * (1 - span(t, land - 0.25, land)),
            fold = ease.out(span(t, land, land + 0.3));
          if (k > 0 && fold < 1) {
            g.save();
            g.translate(px, py);
            g.rotate(swing);
            stamp(g, chute(a, b), fold * r * 0.5, -r * 0.93 + fold * r * 0.5, r, {
              sx: big * (1 + 0.04 * Math.sin(t * 13 + q)) * (1 + fold * 0.3),
              sy: big * (1 - fold * 0.75),
              alpha: 1 - fold,
            });
            g.restore();
          }
          load(px, py, swing * 0.7);
        };
        const press = (at) => {
          const k = span(t, at, at + 0.28);
          return Math.sin(k * TAU) * (1 - k) ** 1.5 * 0.4;
        };
        for (const o of list) {
          const k = t - o.d;
          if (k < 0) continue;
          const fly = span(k, 0, o.open - o.d),
            size = o.r * 1.15,
            low = floor + o.low - size * 0.42,
            gone = span(t, o.land + 0.3, o.land + 0.48);
          const px =
              lerp(x, o.x, ease.out(fly)) + (t > o.open ? Math.sin((t - o.open) * 4.2 + o.q) * 1.6 * u * (1 - span(t, o.land - 0.25, o.land)) : 0),
            py = t < o.open ? lerp(y, o.top, ease.out(fly)) : lerp(o.top, low, span(t, o.open, o.land) ** 1.15),
            sq = press(o.land);
          oval(g, px, floor + o.low, size * 0.42 * span(py, o.top, low), size * 0.09 * span(py, o.top, low));
          g.fillStyle = 'rgba(40,10,20,.28)';
          if (gone < 1) g.fill();
          under(px, py - size * 0.36, o.r, o.open, o.land, o.a, o.b, o.q, (lx, ly, rot) =>
            K.sprite(
              g,
              o.toy,
              lx - Math.sin(rot) * size * 0.4,
              ly + size * 0.36 + sq * size * 0.4,
              size * (0.35 + 0.65 * ease.out(span(k, 0, 0.3))) * (1 + Math.sin(gone * Math.PI) * 0.25) * (1 - ease.in(gone)),
              { rot: rot + (1 - fly) * o.spin * 5, sx: 1 + sq * 0.7, sy: 1 - sq }
            )
          );
          if (gone > 0 && gone < 1) {
            g.globalAlpha = 1 - gone;
            g.strokeStyle = o.a;
            g.lineWidth = 1 * u * (1 - gone);
            K.circle(g, px, py, size * (0.35 + 0.35 * gone));
            g.stroke();
            g.globalAlpha = 1;
          }
        }
        // the letter
        const crouch = Math.sin(span(t, 0, 0.13) * Math.PI) * 0.32,
          go = span(t, 0.07, OPEN),
          size = 1 - 0.18 * Math.sin(span(t, 0.1, LAND) * Math.PI),
          sq = crouch + press(LAND),
          swing = t > OPEN ? Math.sin((t - OPEN) * 4.2) * (1 - span(t, LAND - 0.3, LAND)) : 0;
        const ly = t < OPEN ? y - up * ease.out(go) : lerp(y - up, y, span(t, OPEN, LAND) ** 1.15),
          lx = x + swing * 2.5 * u,
          tall = s * 0.33 * size;
        under(lx, ly - tall, s * 0.4, OPEN, LAND, c.color, '#ffffff', 0, (px, py, rot) =>
          letter(g, t, px - Math.sin(rot) * tall, py + tall + sq * s * 0.34, {
            rot,
            sx: size * (1 + sq * 0.6 - 0.1 * Math.sin(go * Math.PI)),
            sy: size * (1 - sq + 0.14 * Math.sin(go * Math.PI)),
          })
        );
      };
    },
  });

  const BALLOONS = [
    ['#ff4d5e', '#ffd84a', 0],
    ['#2f8dff', '#ffffff', 1],
    ['#ff8a1e', '#fff1c4', 2],
    ['#8a5cf6', '#ff9ad5', 0],
    ['#1fb98a', '#ffe45c', 3],
    ['#ff5fa8', '#fff3fa', 1],
  ];
  const envelope = (n) =>
    painted('envelope' + n, 512, (q) => {
      const [a, b, kind] = BALLOONS[n],
        skin = 'M0 .5C-.16.5-.22.44-.34.28C-.5.06-.78-.1-.78-.44C-.78-.8-.42-.98 0-.98C.42-.98.78-.8.78-.44C.78-.1.5.06.34.28C.22.44.16.5 0 .5Z';
      q.strokeStyle = '#7a4a22';
      q.lineWidth = 0.018;
      for (const k of [-1, -0.4, 0.4, 1]) {
        q.beginPath();
        q.moveTo(k * 0.17, 0.42);
        q.lineTo(k * 0.13, 0.76);
        q.stroke();
      }
      paint(q, 'M-.17.4L.17.4L.12.56L-.12.56Z', shade(a, -0.3));
      q.save();
      q.clip(paint(q, skin, a));
      if (kind === 1)
        [
          [-0.78, 0.16],
          [-0.42, 0.2],
          [0.0, 0.2],
        ].forEach(([y, h]) => paint(q, `M-1 ${y}Q0 ${y + 0.2} 1 ${y}L1 ${y + h}Q0 ${y + h + 0.2} -1 ${y + h}Z`, b));
      else {
        for (const [w, col] of [
          [0.8, b],
          [0.54, a],
          [0.2, b],
        ]) {
          q.save();
          q.scale(w, 1);
          paint(q, skin, col);
          q.restore();
        }
      }
      if (kind === 2) {
        q.beginPath();
        for (let i = 0; i <= 12; i++) q.lineTo(-0.9 + i * 0.15, (i % 2 ? -0.5 : -0.32) + 0.1 * (1 - ((i - 6) / 6) ** 2));
        for (let i = 12; i >= 0; i--) q.lineTo(-0.9 + i * 0.15, (i % 2 ? -0.24 : -0.06) + 0.1 * (1 - ((i - 6) / 6) ** 2));
        q.closePath();
        q.fillStyle = '#e63946';
        q.fill();
      }
      if (kind === 3)
        for (const [x, y, r] of [
          [0, -0.42, 0.17],
          [0.5, -0.5, 0.1],
          [-0.5, -0.5, 0.1],
          [0.27, -0.14, 0.08],
          [-0.27, -0.14, 0.08],
          [0.25, -0.76, 0.08],
          [-0.25, -0.76, 0.08],
        ]) {
          K.star(q, x, y, r);
          q.fillStyle = '#ffffff';
          q.fill();
        }
      q.fillStyle = blend(
        q,
        [0.34, -0.62, 0.05, 0.02, -0.4, 1.0],
        ['rgba(255,255,255,.5)', 'rgba(255,255,255,.1)', 'rgba(60,0,80,0)', 'rgba(60,0,80,.16)', 'rgba(50,0,80,.5)']
      );
      q.fillRect(-1, -1, 2, 2);
      q.restore();
      paint(q, 'M.34-.84C.54-.76.66-.6.67-.4C.58-.56.44-.7.28-.76Z', 'rgba(255,255,255,.8)');
    });
  const basket = () =>
    painted('basket', 160, (q) => {
      paint(q, 'M-.8-.7L.8-.7L.62.8Q0 1-.62.8Z', blend(q, [0.8, -0.5, -0.8, 0.5], ['#e9a95a', '#c67c33', '#8a4a1c']));
      q.strokeStyle = 'rgba(90,40,10,.45)';
      q.lineWidth = 0.07;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 6; i++) {
          const w = 0.72 - j * 0.05,
            x = -w + ((i + (j % 2) * 0.5) * w) / 3;
          q.beginPath();
          q.moveTo(x, -0.38 + j * 0.32);
          q.lineTo(x + w / 5, -0.38 + j * 0.32);
          q.stroke();
        }
      q.strokeStyle = '#7d3f17';
      q.lineWidth = 0.26;
      q.beginPath();
      q.moveTo(-0.8, -0.72);
      q.lineTo(0.8, -0.72);
      q.stroke();
      q.strokeStyle = '#f2bd72';
      q.lineWidth = 0.09;
      q.beginPath();
      q.moveTo(-0.76, -0.78);
      q.lineTo(0.8, -0.78);
      q.stroke();
    });

  /** a cloud made of round lobes, n = 0..2; tint = the colour of its shade */
  const cloud = (n, tint = '#8a9be8') =>
    painted('cloud' + n + tint, 384, (q) => {
      // round lobes from back to front, each with its own light from the upper right
      const lobes = [
        [
          [-0.42, -0.12, 0.34],
          [0.36, -0.16, 0.36],
          [-0.04, -0.34, 0.42],
          [-0.66, 0.16, 0.28],
          [0.68, 0.14, 0.29],
          [-0.3, 0.16, 0.33],
          [0.26, 0.16, 0.36],
        ],
        [
          [0.1, -0.3, 0.44],
          [-0.36, -0.2, 0.36],
          [0.5, -0.04, 0.34],
          [-0.64, 0.14, 0.3],
          [-0.12, 0.12, 0.38],
          [0.72, 0.2, 0.24],
          [0.36, 0.2, 0.3],
        ],
        [
          [-0.2, -0.28, 0.4],
          [0.24, -0.22, 0.38],
          [-0.56, 0.06, 0.34],
          [0.58, 0.08, 0.34],
          [0.02, 0.14, 0.4],
        ],
      ][n];
      q.beginPath();
      K.box(q, -0.9, 0.04, 1.8, 0.42, 0.21);
      q.fillStyle = shade(tint, 0.2);
      q.fill();
      for (const [x, y, r] of lobes) {
        K.circle(q, x, y, r);
        q.fillStyle = blend(q, [x + r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.02], ['#ffffff', '#ffffff', shade(tint, 0.88), shade(tint, 0.6)]);
        q.fill();
      }
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = blend(q, [0.1, -0.3, 0, 0.5], [tint + '00', tint + '1a', tint + 'b3']);
      q.fillRect(-1, -1, 2, 2);
    });

  // Hot-air balloons in all patterns blow up behind the letter and lift off with little passengers
  FX.add({
    name: 'hot-air-balloons',
    sfx: 'wind',
    time: 2.6,
    hide: 2.3,
    make(c) {
      const { x, y, s, u } = c,
        letter = actor(c, 2.3),
        kinds = K.shuffle([0, 1, 2, 3, 4, 5]),
        who = K.shuffle(TOYS),
        base = c.floor - s * 0.02,
        climb = base / (60 * u); // on tall screens they rise faster
      const list = [
        [0, 25, 0],
        [-0.62, 18, 0.1],
        [0.6, 19, 0.16],
        [-1.0, 14, 0.36],
        [1.0, 14.5, 0.44],
        [-0.2, 12.5, 0.72],
      ]
        .map(([dx, r, d], i) => ({
          r: r * u,
          d,
          x: clamp(x + dx * Math.min(46 * u, c.W * 0.42), r * u * 0.7, c.W - r * u * 0.7),
          kind: kinds[i],
          pal: who[i],
          q: rand(0, TAU),
          v: rand(0.94, 1.08),
        }))
        .reverse();
      const dust = c.many(20, (i) => ({ a: (i % 2 ? 1 : -1) * rand(0.2, 1), r: rand(4, 7.5) * u, kind: i % 3, d: rand(0, 0.5), up: rand(1, 6) * u }));
      c.sound('whoosh', 0.35);
      c.sound('chime', 0.8);
      return (g, t) => {
        for (const o of list) {
          const k = t - o.d;
          if (k < 0) continue;
          const air = ease.back(span(k, 0, 0.36)),
            fly = Math.max(0, k - 0.26),
            h = (15 * fly + 17 * fly * fly * o.v) * u * climb,
            r = o.r,
            sway = Math.sin(k * 2.4 + o.q);
          const px = lerp(x + (o.x - x) * 0.3, o.x, ease.inOut(span(k, 0.1, 1.5))) + sway * 1.6 * u * Math.min(1, fly),
            py = base - r * (0.2 + 0.8 * air) - h;
          if (py < -r * 1.1) continue;
          const fire = clamp(Math.sin(k * 7 + o.q) * 1.6 - 0.2);
          g.save();
          g.translate(px, py);
          g.rotate(sway * 0.07);
          g.scale(air * (1 + 0.02 * Math.sin(k * 12)), 0.25 + 0.75 * air);
          stamp(g, envelope(o.kind), 0, 0, r);
          K.glow(g, 0, r * 0.1, r * 0.7, '#ff9a3d', 0.45 * fire);
          K.glow(g, 0, r * 0.6, r * 0.16, '#ffe08a', 0.5 + 0.5 * fire);
          K.sprite(g, o.pal, 0, r * 0.67, r * 0.36, { rot: Math.sin(k * 6 + o.q) * 0.12 });
          stamp(g, basket(), 0, r * 0.88, r * 0.16);
          g.restore();
        }
        for (const o of dust) {
          const k = (t - o.d) / 0.8;
          if (k < 0 || k > 1) continue;
          stamp(g, cloud(o.kind), x + o.a * s * (0.3 + 0.75 * ease.out(k)), base + s * 0.05 - o.up * k, o.r * Math.sin(Math.PI * k ** 0.6));
        }
        const hop = Math.abs(Math.sin(span(t, 0.3, 1.5) * TAU * 1.5)) * (1 - span(t, 0.3, 1.5)) * 0.12,
          pop = Math.sin(span(t, 0, 0.3) * Math.PI) * 0.14;
        letter(g, t, x, y - hop * s + pop * s * 0.3, { sx: 1 + pop * 0.8, sy: 1 - pop, rot: Math.sin(t * 6) * 0.05 * (1 - span(t, 1.4, 2)) });
      };
    },
  });

  // Soft clouds puff out of the letter and pile up behind it, until a laughing sun looks over the top
  FX.add({
    name: 'cloud-puffs',
    sfx: 'pops',
    time: 2.5,
    hide: 2.3,
    make(c) {
      const { x, y, s, u } = c,
        letter = actor(c, 2.3),
        top = Math.min(s * 1.12, y - s * 0.38),
        WIND = 1.5;
      const at = [
        [-0.36, 0.08, 0.3],
        [0.34, 0.1, 0.3],
        [-0.3, -0.2, 0.36],
        [0.28, -0.18, 0.35],
        [0, -0.32, 0.38],
        [-0.46, -0.4, 0.26],
        [0.45, -0.38, 0.25],
        [-0.15, -0.5, 0.31],
        [0.17, -0.54, 0.28],
      ];
      const list = at.map(([dx, dy, r], i) => ({
        x: x + dx * s,
        y: y + dy * s,
        r: r * s,
        d: i * 0.045,
        kind: i % 3,
        side: i % 2 ? 1 : -1,
        q: rand(0, TAU),
        far: rand(0.5, 1.1),
      }));
      const bits = c.many(16, (i) => ({
        a: rand(0, TAU),
        v: rand(34, 74) * u,
        r: rand(3, 5.5) * u,
        kind: i % 3,
        d: i < 9 ? 0 : WIND + rand(0, 0.35),
      }));
      c.sound('chime', 0.75);
      c.sound('wind', WIND - 0.15);
      return (g, t) => {
        // the sun with turning rays
        const sun = ease.back(span(t, 0.42, 0.85)) * (1 - ease.in(span(t, 1.75, 2.25))),
          laugh = Math.sin(t * 15) * 0.05 * span(t, 0.8, 1) * (1 - span(t, 1.5, 1.7)),
          sy = y - top * sun,
          r = s * 0.34 * Math.min(1, sun * 1.6) * (1 + laugh);
        if (sun > 0.02) {
          K.glow(g, x, sy, s * 1.15, '#ffd76a', 0.8 * sun);
          g.save();
          g.translate(x, sy);
          g.rotate(t * 0.9);
          for (let i = 0; i < 12; i++) {
            g.rotate(TAU / 12);
            g.beginPath();
            g.moveTo(-r * 0.17, -r * 1.06);
            g.quadraticCurveTo(0, -r * (i % 2 ? 1.75 : 2.05 + 0.12 * Math.sin(t * 9)), r * 0.17, -r * 1.06);
            g.closePath();
            g.fillStyle = i % 2 ? '#ffb627' : '#ffe15a';
            g.fill();
          }
          g.restore();
          K.sprite(g, 'sun-with-face', x, sy, r * 2.35, { rot: Math.sin(t * 5) * 0.12 });
        }
        const breath = (o) => Math.sin(t * 5 + o.q) * 0.025;
        for (const o of list.slice().sort((a, b) => a.y - b.y)) {
          const k = t - o.d;
          if (k < 0) continue;
          const go = ease.back(span(k, 0, 0.42)),
            blow = ease.in(span(t, WIND + o.far * 0.12, 2.42)),
            size = ease.elastic(span(k, -0.03, 0.75)) * (1 - ease.inOut(span(t, 1.95 + o.far * 0.1, 2.42)));
          stamp(
            g,
            cloud(o.kind),
            lerp(x, o.x, go) + o.side * blow * 58 * u * o.far,
            lerp(y, o.y, go) + Math.sin(t * 5 + o.q) * 0.8 * u - blow * 4 * u,
            o.r * size,
            { sx: 1 + breath(o) + blow * 0.35, sy: 1 - breath(o) - blow * 0.12 }
          );
        }
        for (const o of bits) {
          const k = (t - o.d) / 0.7;
          if (k < 0 || k > 1) continue;
          stamp(
            g,
            cloud(o.kind),
            x + Math.cos(o.a) * o.v * ease.out(k) * 0.8,
            y + Math.sin(o.a) * o.v * ease.out(k) * 0.6 - 4 * u * k,
            o.r * (1 - k) * 1.3
          );
        }
        const pop = Math.exp(-t * 5) * Math.sin(t * 24) * 0.2;
        letter(g, t, x, y, { sx: 1 + pop, sy: 1 - pop });
      };
    },
  });

  /* ------------------------------------------------ space */
  const rocket = () =>
    painted('rocket', 512, (q) => {
      const red = blend(q, [0.5, -0.4, -0.5, 0.5], ['#ff8f7a', '#f2384f', '#a5173f']);
      paint(q, 'M-.3.12C-.62.26-.76.58-.72.94C-.58.74-.42.66-.22.64Z', red);
      paint(q, 'M.3.12C.62.26.76.58.72.94C.58.74.42.66.22.64Z', red);
      paint(q, 'M-.17.6L.17.6L.23.78Q0 .84-.23.78Z', blend(q, [0.2, 0.6, -0.2, 0.8], ['#b9b4dd', '#4d4683']));
      q.save();
      q.clip(
        paint(
          q,
          'M0-.97C.3-.74.41-.4.39.02C.38.32.3.52.24.64L-.24.64C-.3.52-.38.32-.39.02C-.41-.4-.3-.74 0-.97Z',
          blend(q, [0.4, -0.2, -0.42, 0.1], ['#ffffff', '#ffffff', '#ded9f6', '#a49bd6'])
        )
      );
      paint(q, 'M-.5-1L.5-1L.5-.5Q0-.36-.5-.5Z', red);
      paint(q, 'M-.5.34Q0 .46.5.34L.5.48Q0 .6-.5.48Z', blend(q, [0.4, 0, -0.4, 0], ['#ffe68a', '#ffc22e', '#d97d12']));
      q.restore();
      paint(q, 'M.1-.86C.22-.74.29-.6.31-.5L.22-.47C.2-.6.15-.72.08-.8Z', 'rgba(255,255,255,.75)');
      paint(q, 'M.3-.34C.33-.14.32.1.28.28', 'rgba(255,255,255,.95)', 0.045);
      K.circle(q, 0, -0.12, 0.235);
      q.fillStyle = blend(q, [0.2, -0.3, -0.2, 0.1], ['#ffe98f', '#ffbd2b', '#c9700f']);
      q.fill();
      K.circle(q, 0, -0.12, 0.18);
      q.fillStyle = blend(q, [0, -0.3, 0, 0.06], ['#1f5fc4', '#6fd3ff']);
      q.fill();
      paint(q, 'M-.07.5Q0 .52.07.5L.09.9Q0 1-.09.9Z', red);
    });

  const FLAME = 'M-.7-.1C-1.05.3-.95.55-.6.86C-.52.66-.42.6-.32.62C-.26.82-.14 1 .02 1.12C.14.98.24.8.3.6C.42.58.52.66.6.84C.95.5 1.05.3.7-.1Z';

  // A rocket stands behind the letter: three lamps count down, it shakes, lifts off on rolling smoke and leaves stars behind
  FX.add({
    name: 'rocket-launch',
    sfx: 'tiles',
    time: 2.5,
    hide: 2.3,
    make(c) {
      const { x, y, s, u } = c,
        letter = actor(c, 2.3),
        R = Math.min(s * 0.86, (c.floor - 2 * u) / 1.92),
        floor = c.floor + s * 0.03,
        T = 0.6,
        pilot = pick(TOYS),
        flight = (k) => (30 * k + 150 * k * k) * u;
      const top = floor / u - 5,
        when = (h) => (Math.sqrt(900 + 600 * h) - 30) / 300; // the moment when the tail is h units high
      const smoke = c.many(40, (i) => ({
        d: i < 8 ? rand(0.05, 0.5) : T + ((i - 8) / 32) * 0.55 + rand(0, 0.05),
        side: i % 2 ? 1 : -1,
        far: i < 8 ? rand(0.25, 0.5) * s : rand(0.35, 1.5) * s,
        r: i < 8 ? rand(2.4, 4) * u : rand(5.5, 9.5) * u,
        up: rand(0, 5) * u,
        life: rand(0.8, 1.25),
        kind: i % 3,
        tint: pick(['#a58be0', '#c08be0', '#ee93a8']),
      }));
      const puffs = Math.round(clamp(top / 4, 8, 30)),
        trail = c.many(puffs, (i) => {
          const h = lerp(8, top, i / puffs);
          return { h, k: when(h), dx: rand(-2, 2) * u, r: rand(4, 6.5) * u };
        });
      const stars = c.many(28, (i) => {
        const h = lerp(6, top, i / 28);
        return {
          h,
          k: when(h) + 0.03,
          dx: (i % 2 ? 1 : -1) * rand(4, 30) * u,
          r: rand(1.9, 4) * u,
          q: rand(0, 6),
          col: pick(['#ffe14d', '#fff6c2', '#ff9ad5', '#8ff0ff']),
          fall: rand(6, 26) * u,
        };
      });
      c.sound('rocket', T - 0.05);
      c.sound('sparkle', T + 0.7);
      let shaken = false;
      return (g, t) => {
        const k = Math.max(0, t - T),
          rise = ease.back(span(t, 0, 0.26)),
          rumble = span(t, 0.1, T) * (1 - span(k, 0.2, 0.5)),
          jit = Math.sin(t * 95) * 0.7 * u * rumble,
          crouch = Math.sin(span(t, T - 0.16, T + 0.06) * Math.PI) * 0.09;
        if (k > 0 && !shaken) {
          shaken = true;
          K.shake(0.7 * u, 0.5);
        }
        const ry = floor - R * 0.93 + (1 - rise) * R * 1.4 - flight(k) + crouch * R,
          flame = k > 0 ? ease.out(span(k, 0, 0.12)) : 0.25 * span(t, 0.4, T);
        K.glow(g, x, floor - s * 0.1, s * 1.2, '#ffb14a', 0.75 * flame * (1 - span(k, 0.2, 0.7)));
        for (const o of trail) {
          const a = (k - o.k) / 0.75;
          if (a > 0 && a < 1) stamp(g, cloud(1, '#a58be0'), x + o.dx * (1 + a * 2), floor - o.h * u + 4 * u * a, o.r * Math.sin(Math.PI * a ** 0.55));
        }
        if (ry > -R * 1.3) {
          g.save();
          if (k === 0) {
            g.beginPath();
            g.rect(0, -s, c.W, floor + s * 1.0 + 1);
            g.clip();
          }
          const low = ry + R * 0.72;
          if (flame > 0.05)
            for (const [w, h, col] of [
              [0.3, 0.8, '#ff8a1e'],
              [0.21, 0.6, '#ffcf3d'],
              [0.11, 0.38, '#fffbe0'],
            ]) {
              g.save();
              g.translate(x + jit, low);
              g.scale(w * R, Math.min(floor - low, R * flame) * h * (1 + 0.14 * Math.sin(t * 40 + w * 40)));
              paint(g, FLAME, col);
              g.restore();
            }
          stamp(g, rocket(), x + jit, ry, R, {
            rot: Math.sin(t * 60) * 0.012 * rumble,
            sx: 1 + crouch * 0.8 - 0.08 * span(k, 0, 0.3),
            sy: 1 - crouch + 0.1 * span(k, 0, 0.3),
          });
          K.sprite(g, pilot, x + jit, ry - R * 0.115, R * 0.29);
          g.beginPath();
          g.arc(x + jit, ry - R * 0.12, R * 0.145, -1.25, -0.2);
          g.strokeStyle = 'rgba(255,255,255,.85)';
          g.lineWidth = R * 0.03;
          g.stroke();
          ['#ff4d5e', '#ffd23f', '#58e06a'].forEach((col, i) => {
            const on = t > 0.14 + i * 0.15,
              lx = x + jit + (i - 1) * R * 0.17,
              ly = ry - R * 0.4 + Math.abs(i - 1) * -R * 0.015;
            K.ball(g, lx, ly, R * 0.052, on ? col : '#6b6590');
            if (on) K.glow(g, lx, ly, R * 0.15, col, 0.5);
          });
          g.restore();
        }
        for (const o of stars) {
          const a = k - o.k;
          if (a < 0) continue;
          const e = a / 1.05;
          if (e > 1) continue;
          g.fillStyle = o.col;
          K.star(
            g,
            x + o.dx * ease.out(clamp(a * 2)),
            floor - o.h * u + o.fall * a * a,
            o.r * ease.back(clamp(a * 5)) * (1 - ease.in(e)),
            5,
            0.46,
            o.q + a * 3
          );
          g.fill();
        }
        const shy = rumble * 0.03 * Math.sin(t * 80),
          press = Math.sin(span(k, 0, 0.35) * Math.PI) * 0.16 * (k > 0 ? 1 : 0);
        letter(g, t, x + shy * s, y + press * s * 0.33, { sx: 1 + press * 0.7, sy: 1 - press, rot: shy });
        // rolling smoke in front of everything
        for (const o of smoke) {
          const a = (t - o.d) / o.life;
          if (a < 0 || a > 1) continue;
          const e = ease.out(a),
            size = o.r * Math.sin(Math.PI * a ** 0.5);
          stamp(g, cloud(o.kind, o.tint), x + o.side * (s * 0.12 + o.far * e), floor - size * 0.3 - o.up * a, size * 1.25, {
            rot: o.side * (e * 0.7 - 0.3),
          });
        }
      };
    },
  });

  const planet = (kind) =>
    painted('planet' + kind, 256, (q) => {
      const base = [
        ['#ffb27a', '#e2562f'],
        ['#7fe0ff', '#1f7fe0'],
        ['#ffe9b8', '#e8a04c'],
        ['#ffd0ea', '#d8488f'],
        ['#b7fff0', '#3aa9c9'],
        ['#e3c7ff', '#8b5be0'],
      ][kind];
      q.save();
      if (kind === 3) q.scale(0.66, 0.66);
      K.circle(q, 0, 0, 0.96);
      q.fillStyle = blend(q, [0.3, -0.3, 0.1, 0, 0, 1], base);
      q.fill();
      q.save();
      q.clip();
      if (kind === 0)
        for (const [a, b, r] of [
          [-0.35, -0.3, 0.22],
          [0.3, 0.25, 0.28],
          [0.45, -0.45, 0.14],
          [-0.3, 0.45, 0.17],
          [-0.7, 0.1, 0.12],
          [0.02, -0.7, 0.12],
        ]) {
          K.circle(q, a, b, r);
          q.fillStyle = '#b93d22';
          q.fill();
          K.circle(q, a - r * 0.12, b + r * 0.16, r * 0.84);
          q.fillStyle = '#f08a58';
          q.fill();
        }
      if (kind === 1) {
        q.fillStyle = '#5fd35b';
        for (const d of [
          'M-.8-.5C-.4-.9.1-.7.0-.4C-.1-.1-.5-.2-.5.1C-.6.4-.9.1-.8-.5Z',
          'M.2-.1C.6-.4 1-.1.9.3C.7.7.4.7.3.4C.3.2 0 .1.2-.1Z',
          'M-.4.5C-.2.4.1.6 0 .8C-.2 1-.5.8-.4.5Z',
          'M.3-.9C.6-.9.8-.6.6-.5C.4-.4.2-.7.3-.9Z',
        ])
          q.fill(new Path2D(d));
        paint(q, 'M-.9-.1C-.5-.2-.3 0 .1-.08M-.1.35C.2.25.5.4.8.32M-.4-.62C-.1-.7.2-.55.5-.66', 'rgba(255,255,255,.85)', 0.09);
      }
      if (kind === 2 || kind === 3) {
        const [a, b, d] = kind === 2 ? ['#d9853a', '#fff4d6', '#c96a2c'] : ['#e86fb0', '#fff0f8', '#c23a86'];
        for (const [y, h, col] of [
          [-0.75, 0.16, a],
          [-0.38, 0.12, b],
          [-0.12, 0.2, d],
          [0.28, 0.1, b],
          [0.52, 0.2, a],
        ])
          paint(q, `M-1 ${y}Q0 ${y + 0.18} 1 ${y}L1 ${y + h}Q0 ${y + h + 0.18} -1 ${y + h}Z`, col);
        if (kind === 2) {
          oval(q, 0.3, 0.2, 0.24, 0.15);
          q.fillStyle = '#f04f3a';
          q.fill();
          oval(q, 0.28, 0.18, 0.13, 0.07);
          q.fillStyle = '#ff9a78';
          q.fill();
        }
      }
      if (kind === 4) paint(q, 'M-1-.4C-.4-.6.2-.2 1-.5M-1 .1C-.3-.1.3.3 1 0M-1 .55C-.4.4.3.75 1 .5', 'rgba(255,255,255,.5)', 0.13);
      if (kind === 5)
        for (const [a, b, r] of [
          [-0.3, -0.35, 0.16],
          [0.35, 0.1, 0.2],
          [-0.25, 0.4, 0.13],
          [0.2, -0.6, 0.1],
          [0.1, 0.65, 0.1],
        ]) {
          K.star(q, a, b, r, 5, 0.5, a);
          q.fillStyle = '#fff3a0';
          q.fill();
        }
      q.restore();
      q.restore();
    });
  const sunDisc = () =>
    painted('sun', 256, (q) => {
      K.circle(q, 0, 0, 0.97);
      q.fillStyle = blend(q, [0.25, -0.3, 0.05, 0, 0, 1], ['#fffdf0', '#fff3a6', '#ffd843', '#ffa81f', '#f5820f']);
      q.fill();
    });
  const night = () =>
    painted('night', 128, (q) => {
      K.circle(q, 0, 0, 0.97);
      q.fillStyle = blend(q, [0.62, 0, 0.25, 0.25, 0, 1.35], ['rgba(20,0,60,0)', 'rgba(20,0,60,.1)', 'rgba(16,0,60,.78)']);
      q.fill();
      oval(q, 0.62, 0, 0.12, 0.26);
      q.fillStyle = 'rgba(255,255,255,.6)';
      q.fill();
    });

  // The letter is the sun: planets of all kinds shoot out, circle it on their orbits and fly back into it
  FX.add({
    name: 'planet-orbits',
    sfx: 'magic',
    time: 2.6,
    hide: 2.4,
    make(c) {
      const { x, y, s, u } = c,
        letter = actor(c, 2.4),
        TILT = -0.16,
        FLAT = 0.3,
        HOME = 1.95,
        far = clamp((c.W * 0.5) / s, 1.3, 1.95),
        kinds = [5, ...K.shuffle([0, 1, 4]), 2].slice(0, 5);
      const list = [
        [0.5, 0.1, 5],
        [0.72, 0.13, kinds[1]],
        [0.95, 0.15, kinds[2]],
        [1.22, 0.24, 3],
        [1.5, 0.2, 2],
      ].map(([r, size, kind], i) => ({
        r: ((r * far) / 1.5) * s,
        size: size * s,
        kind,
        a: rand(0, TAU) + i * 2,
        w: 4.6 / (1 + i * 0.42),
        col: ['#ffd76a', '#8ff0ff', '#ff9ad5', '#b9a6ff', '#9dffcf'][i],
        d: i * 0.05,
      }));
      const sky = c.many(46, () => ({
        x: rand(0, c.W),
        y: rand(0, c.H * 0.8),
        r: rand(0.8, 2.6) * u,
        q: rand(0, TAU),
        w: rand(2, 5),
        col: pick(['#ffffff', '#ffe9a8', '#a8e6ff', '#ffc4ec']),
      }));
      c.sound('chime', 0.5);
      c.sound('pop', 2.2);
      return (g, t) => {
        const dark = clamp(t / 0.25) * clamp((2.45 - t) / 0.35),
          sun = ease.back(span(t, 0, 0.3)) * (1 - ease.inOut(span(t, 2.12, 2.36))),
          flash = Math.sin(span(t, HOME + 0.12, 2.38) * Math.PI);
        dusk(g, c, 0.44 * dark, '#0a0634');
        for (const o of sky) {
          const q = 0.55 + 0.45 * Math.sin(t * o.w + o.q);
          g.globalAlpha = dark * q;
          g.fillStyle = o.col;
          K.star(g, o.x, o.y, o.r * (0.5 + 0.5 * q), 4, 0.24);
          g.fill();
        }
        g.globalAlpha = 1;
        // the glow of the sun
        K.glow(g, x, y, s * (1.25 + 0.3 * flash), '#ffb52e', 0.9 * sun);
        K.glow(g, x, y, s * (0.7 + 0.5 * flash), '#fff2a8', 0.75 * sun);
        g.save();
        g.translate(x, y);
        g.rotate(t * 0.5);
        g.scale(sun, sun);
        for (let i = 0; i < 16; i++) {
          g.rotate(TAU / 16);
          const l = s * (i % 2 ? 0.62 : 0.76 + 0.05 * Math.sin(t * 8 + i));
          g.beginPath();
          g.moveTo(-s * 0.055, -s * 0.38);
          g.lineTo(0, -l);
          g.lineTo(s * 0.055, -s * 0.38);
          g.closePath();
          g.fillStyle = i % 2 ? 'rgba(255,190,60,.75)' : 'rgba(255,226,110,.85)';
          g.fill();
        }
        g.restore();
        stamp(g, sunDisc(), x, y, s * 0.42 * sun);
        const all = list.map((o) => {
          const out = ease.back(span(t, o.d, o.d + 0.5)) * (1 - ease.inOut(span(t, HOME - o.d * 0.6, 2.38 - o.d * 0.4))),
            a = o.a + o.w * t + 5 * ease.in(span(t, HOME, 2.4)),
            r = o.r * out,
            px = Math.cos(a) * r,
            pz = Math.sin(a) * r;
          return {
            ...o,
            out,
            r,
            z: Math.sin(a),
            x: x + px * Math.cos(TILT) - pz * FLAT * Math.sin(TILT),
            y: y + px * Math.sin(TILT) + pz * FLAT * Math.cos(TILT),
          };
        });
        const line = (o, front) => {
          if (o.r < 1) return;
          g.beginPath();
          const grown = Math.PI * ease.inOut(span(t, o.d, o.d + 0.5));
          g.ellipse(x, y, o.r, o.r * FLAT, TILT, front ? 0 : Math.PI, (front ? 0 : Math.PI) + grown);
          g.strokeStyle = o.col;
          g.lineWidth = (front ? 0.62 : 0.34) * u;
          g.globalAlpha = clamp(o.out) * (front ? 0.95 : 0.5) * dark;
          g.stroke();
          g.globalAlpha = 1;
        };
        const ball = (o) => {
          const r = o.size * (1 + 0.28 * o.z) * clamp(o.out * 1.3),
            sunward = Math.atan2(y - o.y, x - o.x);
          if (o.kind === 3) ring(o, r, false);
          stamp(g, planet(o.kind), o.x, o.y, r, { rot: -0.3 + t * 0.3 });
          stamp(g, night(), o.x, o.y, o.kind === 3 ? r * 0.66 : r, { rot: sunward });
          if (o.kind === 3) ring(o, r, true);
          if (o.kind === 1) {
            const a = t * 6;
            K.ball(g, o.x + Math.cos(a) * r * 1.6, o.y + Math.sin(a) * r * 0.6, r * 0.26, '#e9e6f5');
          }
        };
        const ring = (o, r, front) => {
          for (const [q, w, col] of [
            [0.92, 0.17, '#ffe08a'],
            [1.13, 0.1, '#ffb03d'],
          ]) {
            g.beginPath();
            g.ellipse(o.x, o.y, r * q, r * q * 0.3, -0.35, front ? 0 : Math.PI, front ? Math.PI : TAU);
            g.strokeStyle = col;
            g.lineWidth = r * w;
            g.stroke();
          }
        };
        all.forEach((o) => line(o, false));
        all
          .filter((o) => o.z < 0)
          .sort((a, b) => a.z - b.z)
          .forEach(ball);
        letter(g, t, x, y, {
          sx: 1 + 0.05 * Math.sin(t * 6) * sun + 0.14 * flash,
          sy: 1 + 0.05 * Math.sin(t * 6 + 1) * sun + 0.14 * flash,
          rot: Math.sin(t * 3) * 0.05 * sun,
        });
        all.forEach((o) => line(o, true));
        all
          .filter((o) => o.z >= 0)
          .sort((a, b) => a.z - b.z)
          .forEach(ball);
      };
    },
  });

  /** a puff of coloured smoke, n = 0..2 */
  const smoke = (color, n) =>
    painted('smoke' + color + n, 128, (q) => {
      const lobes = [
        [
          [-0.42, 0.3, 0.5],
          [0.44, 0.34, 0.46],
          [-0.3, -0.36, 0.52],
          [0.34, -0.3, 0.56],
        ],
        [
          [0, 0.46, 0.5],
          [-0.5, 0, 0.46],
          [0.5, 0.1, 0.46],
          [0.06, -0.38, 0.58],
        ],
        [
          [0.4, 0.4, 0.44],
          [-0.36, 0.34, 0.54],
          [0.44, -0.24, 0.5],
          [-0.2, -0.4, 0.54],
        ],
      ][n];
      for (const [x, y, r] of lobes) {
        K.circle(q, x, y, r);
        q.fillStyle = blend(
          q,
          [x + r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05],
          [shade(color, 0.62), shade(color, 0.4), shade(color, 0.12), color]
        );
        q.fill();
      }
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = blend(q, [0.3, -0.5, -0.4, 0.9], ['rgba(70,0,110,0)', 'rgba(70,0,110,0)', 'rgba(70,0,110,.4)']);
      q.fillRect(-1, -1, 2, 2);
    });
  const plane = (a, b) =>
    painted('plane' + a, 256, (q) => {
      paint(q, 'M-.5-.1L-.72-.52C-.84-.58-.94-.54-.96-.46L-.86-.06Z', b);
      paint(q, 'M.28.2L.36.46M.02.24L-.04.46', '#5a4a6a', 0.05);
      for (const w of [0.37, -0.05]) {
        K.circle(q, w, 0.5, 0.11);
        q.fillStyle = '#2f2a4a';
        q.fill();
        K.circle(q, w, 0.5, 0.045);
        q.fillStyle = '#fff';
        q.fill();
      }
      K.circle(q, 0.12, -0.33, 0.13);
      q.fillStyle = '#ffd9b8';
      q.fill();
      paint(q, 'M0-.36C.02-.52.24-.5.25-.34Z', '#7a3f22');
      paint(q, 'M.1-.33L.26-.33', '#2f2a4a', 0.06);
      paint(q, 'M.02-.24C-.16-.3-.3-.42-.44-.38', '#ff4d5e', 0.07);
      paint(
        q,
        'M.8 0C.78-.2.5-.28.1-.26C-.3-.24-.66-.2-.94-.14C-.98-.02-.92.08-.8.1C-.4.26.2.34.54.28C.74.24.82.12.8 0Z',
        blend(q, [0.1, -0.28, 0, 0.32], [shade(a, 0.55), a, shade(a, -0.32)])
      );
      paint(q, 'M.7.17C.4.32-.3.22-.86.06C-.4.12.3.16.74.06Z', '#fff4dc');
      paint(q, 'M.3-.24C.4-.36.5-.34.52-.22Z', 'rgba(190,240,255,.9)');
      paint(q, 'M-.1-.2C.2-.23.46-.2.62-.12', 'rgba(255,255,255,.7)', 0.05);
      paint(
        q,
        'M-.12.02C.06-.06.34-.04.42.02C.36.24.1.42-.2.44C-.32.42-.26.14-.12.02Z',
        blend(q, [0.2, -0.1, 0, 0.45], [shade(b, 0.4), b, shade(b, -0.25)])
      );
      paint(q, 'M-.94-.1L-.62-.1', shade(b, -0.1), 0.09);
      paint(q, 'M.78-.1C.94-.08.94.12.78.13Z', '#ffd23f');
    });

  // Three toy planes shoot out of the letter: two draw a big heart of smoke around it, the third one flies a loop
  FX.add({
    name: 'air-show',
    sfx: 'engine',
    time: 2.6,
    make(c) {
      const { x, y, s, u } = c,
        dir = x < c.W * 0.55 ? 1 : -1,
        r = Math.min(s * 0.9, (y - 2 * u) / 1.18),
        hx = clamp(x, r + 2 * u, c.W - r - 2 * u),
        hy = y + s * 0.44 - r * 0.95,
        UP = 0.24,
        MEET = 1.22,
        LR = Math.min(s * 0.42, c.W * 0.16),
        colors = K.shuffle(['#ff4f8b', '#ff8a1e', '#36c3f0', '#8a5cf6', '#3ccf6e']);
      const bez = (a, b, d, e, k) => {
        const m = 1 - k;
        return a * m * m * m + 3 * b * m * m * k + 3 * d * m * k * k + e * k * k * k;
      };
      /** the place of the plane on one half of the heart (side = -1 or 1) */
      const heart = (side) => (t) => {
        if (t < UP) return [lerp(x + side * 6 * u, hx, t / UP), lerp(y, hy - r * 0.45, ease.out(t / UP) * 0.6 + (t / UP) * 0.4)];
        if (t < MEET) {
          const q = (t - UP) / (MEET - UP),
            k = q * 0.8 + 0.2 * ease.sine(q);
          return [hx + side * r * bez(0, 0.85, 1.5, 0, k), hy + r * bez(-0.45, -1.25, -0.1, 0.95, k)];
        }
        const k = t - MEET;
        return [hx - side * (0.75 * k + 1.5 * k * k) * r * 2.2, hy + r * 0.95 + r * (1.1 * k - 5.2 * k * k)];
      };
      const tall = y > s * 2.6; // on a phone held upright the loop goes above the heart, else beside it
      const lx = clamp(x + dir * s * (tall ? 0.5 : 1.5), LR + 6 * u, c.W - LR - 6 * u),
        ly = tall ? hy - r * 0.8 - LR - 4 * u : y - s * 0.32,
        L1 = 0.42,
        L2 = 1.28;
      const loop = (t) => {
        if (t < L1) {
          const k = t / L1;
          return [lerp(x, lx, k), lerp(y, ly + LR, ease.sine(k))];
        }
        if (t < L2) {
          const a = Math.PI / 2 - ((t - L1) / (L2 - L1)) * TAU;
          return [lx + dir * Math.cos(a) * LR, ly + Math.sin(a) * LR];
        }
        const k = t - L2;
        return [lx + dir * (k * 7.3 * LR + k * k * 9 * LR), ly + LR - k * k * 16 * LR];
      };
      const team = [
        { at: heart(-1), from: UP, to: MEET, smoke: '#ff4f8b', skin: ['#f2384f', '#ffd23f'] },
        { at: heart(1), from: UP, to: MEET, smoke: '#ff4f8b', skin: ['#2f8dff', '#ffffff'] },
        { at: loop, from: 0.12, to: L2 + 0.2, smoke: colors[0] === '#ff4f8b' ? colors[1] : colors[0], skin: ['#ffb01f', '#e63946'], loop: true },
      ];
      for (const o of team) {
        const n = Math.round((o.loop ? 50 : 38) * (0.5 + 0.5 * FX.quality));
        o.puffs = Array.from({ length: n }, (_, i) => {
          const at = lerp(o.from, o.to, i / (n - 1)),
            a = rand(0, TAU),
            [px, py] = o.at(at);
          return { at, x: px + rand(-0.7, 0.7) * u, y: py + rand(-0.7, 0.7) * u, a, v: rand(4, 16) * u, r: rand(0.8, 1.25), kind: i % 3 };
        });
      }
      c.sound('whoosh', 0.1);
      c.sound('chime', MEET);
      return (g, t) => {
        const beat = Math.sin(span(t, MEET, MEET + 0.4) * Math.PI) * 0.07;
        for (const o of team)
          for (const q of o.puffs) {
            const k = t - q.at;
            if (k < 0) continue;
            const end = o.loop ? span(t, 1.55, 2.25) : span(t, 1.85, 2.5),
              size = (o.loop ? 2.3 : 3.1) * u * q.r * (0.45 + 0.75 * ease.out(clamp(k * 2.6))) * (1 + 0.5 * end);
            if (end === 1) continue;
            const b = o.loop ? 0 : beat;
            stamp(
              g,
              smoke(o.smoke, q.kind),
              q.x + (q.x - hx) * b + Math.cos(q.a) * q.v * end,
              q.y + (q.y - hy) * b + Math.sin(q.a) * q.v * end - 3 * u * end,
              size,
              { alpha: (1 - end) ** 1.5 }
            );
          }
        K.glow(g, x, y, s * 0.8, '#fff3c2', 0.7 * (1 - span(t, 0, 0.35)));
        for (const o of team) {
          const [px, py] = o.at(t),
            [qx, qy] = o.at(t + 0.012),
            a = Math.atan2(qy - py, qx - px);
          if (px < -12 * u || px > c.W + 12 * u || py < -14 * u) continue;
          const flip = o.loop ? dir : clamp(Math.cos(a) * 3.5, -1, 1),
            sy = Math.abs(flip) < 0.3 ? 0.3 * (flip < 0 ? -1 : 1) : flip,
            size = 7.4 * u * ease.back(span(t, 0, 0.18));
          g.save();
          g.translate(px, py);
          g.rotate(a);
          g.scale(1, sy);
          stamp(g, plane(...o.skin), 0, 0, size);
          g.fillStyle = 'rgba(255,255,255,.55)';
          oval(g, size * 0.92, 0, size * 0.06, size * (0.36 + 0.1 * Math.sin(t * 90)));
          g.fill();
          g.restore();
        }
      };
    },
  });
})();

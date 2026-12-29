/* The sea: a lighthouse with a seal, a sailing boat with the child's own picture on its sail, a treasure island, a whale. */
(function (PW) {
  'use strict';
  const { dot, limb, puff } = PW.paths;
  /** a row of waves from -w to w, n crests, h high at the lowest point */
  const waves = (w, n, h, a) => { let d = `M${-w} 0V${h}`; const s = (2 * w) / n; for (let i = 0; i < n; i++) { const x = -w + i * s; d += `C${x + s * 0.3} ${h + a} ${x + s * 0.55} ${h + a} ${x + s * 0.62} ${h + a * 0.25}C${x + s * 0.72} ${h - a * 0.1} ${x + s * 0.9} ${h - a * 0.1} ${x + s} ${h}`; } return d + 'V0Z'; };
  const CLOUD = 'M-.3 0C-.42 0 -.42 .15 -.3 .15C-.3 .27 -.12 .3 -.07 .2C0 .3 .2 .28 .2 .15C.32 .17 .34 0 .22 0Z';

  PW.worlds.sea = {
    desk: '#0f5a68', nightDesk: '#1c4a66', cover: '#c4472f',
    ground: '#1d7f8c', sky: '#c9e8e0', nightSky: '#27426f',
    printGround(g, w, h, c) {
      g.strokeStyle = c('#2f99a3'); g.lineWidth = 0.016; g.lineCap = 'round';
      for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { g.beginPath(); g.arc(i * 0.36 + (j % 2) * 0.18, j * 0.13 + 0.03, 0.09, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    },
    printSky(g, w, h, c) { g.fillStyle = c('#d9f0e8'); for (const [x, y, r] of [[0.5, 1.2, 0.5], [1.6, 1.35, 0.62], [2.6, 1.15, 0.5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } },
    pieces: [
      /* 1 clouds on the horizon; a little steam ship far away puffs */
      (k) => {
        k.pop(k.cut('M-1.36 0V.62C-1.2 .8 -.98 .8 -.84 .66C-.68 .96 -.32 .98 -.18 .72C0 .9 .3 .88 .42 .66C.62 .86 .95 .84 1.06 .64C1.2 .74 1.36 .66 1.36 .54V0Z', '#f2b9a0'), 0, -0.86, { to: 0.6 });
        k.pop(k.cut('M-1.36 0V.32C-1.1 .46 -.9 .44 -.7 .33C-.5 .52 -.1 .54 .1 .35C.35 .49 .7 .5 .9 .33C1.1 .44 1.36 .4 1.36 .28V0Z', '#f9d9c4'), 0, -0.76, { from: 0.2, to: 0.8 });
        const c = k.cutter(), ship = k.group(k.glue(c('M-15 7H15L11 0H-11Z', '#b93a25', 0, { thick: 0.03 }), c('M-14 7.4H14L13.4 6H-13.4Z', '#fbf6ea', 0.03, { thick: 0.004 }), c('M-8 7H8V11.5H-8Z', '#fbf6ea', 0.004, { thick: 0.022 }), c([-5, -1.7, 1.7, 5].map((x) => dot(x, 9.3, 0.9, 0.9, 8)), '#2b3a44', 0.027, { thick: 0.003 }), c('M-3.4 11.5H-.4V18.5H-3.4Z', '#2b3a44', 0.006, { thick: 0.018 }), c('M-3.4 15H-.4V17H-3.4Z', '#f8c545', 0.024, { thick: 0.003 }), c('M3 11.5H7V14.5H3Z', '#e9c79b', 0.006, { thick: 0.018 })));
        const smoke = [[-1.5, 23, 2.6], [1.5, 28, 3.6], [6, 33.5, 4.6]].map(([x, y, r]) => { const q = k.group(c(puff(0, 0, r * 1.25, r, 7), '#ffffff', 0, { thick: 0.006 })); q.position.set(x / 100, y / 100, 0.01); ship.add(q); return q; });
        const g = k.pop(ship, -0.1, -0.56, { y: 0.07, from: 0.45 }); k.act((t) => { const s = Math.sin(t * Math.PI); g.position.x = -0.1 - 0.16 * s; ship.rotation.z = 0.05 * Math.sin(t * Math.PI * 6) * s; smoke.forEach((q, i) => q.scale.setScalar(1 + 0.55 * Math.abs(Math.sin(t * Math.PI * 4 - i * 0.5)) * s)); }, 2.6);
      },
      /* 2 the sun, in the evening it turns round and is a moon */
      (k) => { k.sunmoon(0.3, 1.2, -0.68); },
      /* 3 the first waves, every row of two papers */
      (k) => {
        const row = (w, n, h, a, deep, light) => k.glue(k.cut(waves(w, n, h, a), deep), k.at(k.cut(waves(w, n, h - 0.034, a), light, { thick: 0.008 }), 0, 0, 0.014));
        const a = k.pop(row(1.24, 7, 0.1, 0.11, '#4bb0b3', '#2b95a0'), 0.08, -0.34, { turn: 0.02, to: 0.7 }), b = k.pop(row(1.3, 8, 0.09, 0.1, '#74c9c5', '#41abb0'), -0.06, 0.12, { turn: -0.015, from: 0.3 }); k.act((t) => { const q = Math.sin(t * Math.PI * 4) * 0.05 * Math.sin(t * Math.PI); a.position.x = 0.08 + q; b.position.x = -0.06 - q; }, 2.4);
      },
      /* 4 the lighthouse on its rock, and a seal that plays with a ball */
      (k) => {
        const c = k.cutter(), body = k.lathe([[0.135, 0], [0.122, 0.16], [0.112, 0.32], [0.101, 0.48], [0.09, 0.64], [0.083, 0.74]], 8, ['#f8f4ea', '#d9482f'], { rings: 1 });
        const light = k.lathe([[0.058, 0], [0.058, 0.115]], 8, '#ffe59a', { glow: '#ffc24a' }), roof = k.lathe([[0.105, 0], [0.012, 0.11], [0.012, 0.135], [0.001, 0.16]], 8, '#d9482f'), deck = k.lathe([[0.001, 0], [0.128, 0], [0.128, 0.02], [0.001, 0.02]], 14, '#2b3a44');
        const rail = PW.range(10, (i) => { const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2, q = 0.12, y = 0.8; return [k.stick(Math.cos(a) * q, 0.75, Math.sin(a) * q, Math.cos(a) * q, y, Math.sin(a) * q, 0.004, '#2b3a44'), k.stick(Math.cos(a) * q, y, Math.sin(a) * q, Math.cos(b) * q, y, Math.sin(b) * q, 0.004, '#2b3a44')]; });
        const pane = (y, r) => k.at(c('M-2.2 0V5.5Q0 8.4 2.2 5.5V0Z', '#2b3a44', 0, { thick: 0.006, glow: '#ffc24a' }), 0, y, r), door = [k.at(c('M-4 0V9Q0 13 4 9V0Z', '#8b5a3a', 0, { thick: 0.008 }), 0, 0, 0.127), k.at(c(dot(2.2, 5, 0.6, 0.6, 7), '#f8c545', 0, { thick: 0.004 }), 0, 0, 0.135)];
        const tower = k.group(k.glue(body, k.at(deck, 0, 0.735, 0), k.at(light, 0, 0.755, 0), k.at(roof, 0, 0.868, 0), rail, door, pane(0.21, 0.116), pane(0.41, 0.105), pane(0.6, 0.094)));
        const stone = (r, h, n, cols) => k.lathe([[r, 0], [r * 0.82, h * 0.5], [r * 0.6, h * 0.94], [0.001, h]], n, cols), grey = ['#5a7080', '#6b8292', '#4c6270'];
        k.pop(k.glue(stone(0.41, 0.14, 7, grey), k.at(stone(0.2, 0.25, 6, grey), 0.36, 0, 0.06, 0.5), k.at(stone(0.1, 0.09, 5, grey), -0.38, 0, 0.12, 0.3), k.at(stone(0.07, 0.04, 5, grey), 0.18, 0, 0.36)), -0.92, -0.36, { to: 0.5 });
        k.pop(tower, -0.92, -0.36, { y: 0.13, from: 0.2, to: 0.85 }); k.lamp(-0.92, 1.07, -0.3, { size: 0.9, color: '#ffc24a', light: 0.9 });
        // the seal sits on the small rock and holds its nose up
        const F = '#b98a63', S = '#93694a', seal = k.group(k.glue(c(limb([[-15, 3, 1], [-9, 4, 3.6], [0, 5, 5], [7, 8, 4.6], [10, 14, 3.4], [11, 18, 3.3]]), F, 0, { thick: 0.045, side: S }), c(['M-15 3C-19 7 -23 8 -24 6C-22 4 -21 3 -24 1C-21 -.4 -17 .4 -14 2Z'], S, 0.012, { thick: 0.02 }), c(limb([[1, 3.4, 1.4], [6, 5.4, 2], [9, 10, 1.6]]), '#e3c3a0', 0.045, { thick: 0.004 })));
        const head = k.group(k.glue(c([dot(0, 0, 4.4, 4.2, 18), dot(3.2, 1.4, 2.6, 2.3, 14)], F, 0.004, { thick: 0.044, side: S }), c(dot(5.2, 2.6, 1, 0.9, 10), '#2b3a44', 0.01, { thick: 0.034 }), c(dot(0.6, 1.2, 0.95, 1.05, 10), '#1d2a33', 0.048, { thick: 0.003 }), c(dot(0.9, 1.6, 0.32, 0.32, 7), '#ffffff', 0.051, { thick: 0.002 }), c([limb([[3, 0.6, 0.12], [1.4, -1, 0.16], [0.4, -2.6, 0.1]]), limb([[3.6, 0.2, 0.12], [2.6, -1.6, 0.16], [2.2, -3.2, 0.1]])], '#eef3f6', 0.048, { thick: 0.002 }))); head.position.set(0.115, 0.19, 0); seal.add(head);
        const flap = k.group(c('M0 0C3 -2 7 -6 7 -9C3 -9 -2 -6 -3.4 -2Z', S, 0.046, { thick: 0.012 })); flap.position.set(0.03, 0.075, 0); seal.add(flap);
        const ball = k.group(k.lathe([[0.001, -0.04], [0.026, -0.03], [0.038, 0], [0.026, 0.03], [0.001, 0.04]], 8, ['#e5573c', '#fbf6ea', '#f8c545', '#fbf6ea'])); ball.position.set(0.178, 0.268, 0.025); seal.add(ball);
        k.pop(seal, -0.58, -0.29, { y: 0.245, turn: 0.12, from: 0.55 }); k.act((t) => { const s = Math.sin(t * Math.PI), up = Math.abs(Math.sin(t * Math.PI * 3)); ball.position.y = 0.268 + 0.17 * up * s; ball.rotation.y = t * Math.PI * 4; head.rotation.z = 0.16 * (1 - up) * s; flap.rotation.z = 0.35 * Math.sin(t * Math.PI * 12) * s; }, 2.4);
      },
      /* 5 the sailing boat with a cat as its captain; the child's picture is on the sail */
      (k) => {
        const c = k.cutter(), hull = (z, a, b) => [c('M-42 15.5L44 17.5C39 6 31 0 23 0H-25C-33 2 -40 8 -42 15.5Z', a, z), c('M-41.4 12.4L43 14.2L44 17.5L-42 15.5Z', b, z + 0.012, { thick: 0.006 })];
        const sail = k.drawing(0.42, 0.42); k.at(sail, 0.255, 0.3, 0.012);
        const wood = k.glue(hull(0.1, '#d9482f', '#fbf6ea'), hull(-0.1, '#b93a25', '#e8dfcc'), c([-14, 0, 14].map((x) => dot(x, 7.4, 2.3)), '#fbf6ea', 0.112, { thick: 0.004 }), c([-14, 0, 14].map((x) => dot(x, 7.4, 1.5)), '#2b5f86', 0.116, { thick: 0.003 }), k.at(k.box(0.66, 0.008, 0.19, '#e9c79b'), 0, 0.128, 0.005), k.stick(0, 0.1, 0, 0, 1.0, 0, 0.011, '#8b5a3a'), k.stick(0, 0.75, 0.008, 0.5, 0.75, 0.008, 0.007, '#8b5a3a'), k.stick(0, 0.28, 0.008, 0.5, 0.28, 0.008, 0.007, '#8b5a3a'), k.at(k.lathe([[0.001, -0.016], [0.016, 0], [0.001, 0.016]], 6, '#f8c545'), 0, 1.005, 0));
        const jib = k.glue(c('M-4 22L-32 25C-30 46 -18 70 -4 90Z', '#f8c545', 0, { thick: 0.009 }), c('M-4 30L-31.6 33.4C-31.2 37 -30 41 -28.4 45L-4 41ZM-4 52L-24.4 54C-22.6 58 -20.6 61.6 -18.2 65.4L-4 63Z', '#ef8b36', 0.009, { thick: 0.004 })), flag = k.group(c('M0 0L15 3.6L0 8Z', '#d9482f', 0, { thick: 0.006 })); flag.position.set(0.008, 0.91, 0);
        // the captain looks through a telescope
        const G = '#f0a04b', cat = k.group(k.glue(c('M-5.4 0C-6.6 6 -5.4 12 -3 14H3C5.4 12 6.6 6 5.4 0Z', '#fbf6ea', 0, { thick: 0.02 }), c([2, 5.4, 8.8].map((y) => `M-5.9 ${y}H5.9V${y + 1.6}H-5.9Z`), '#2f63b0', 0.02, { thick: 0.003 }), c(['M-6.4 19L-6.8 26.6L-1.6 23.6Z', 'M6.4 19L6.8 26.6L1.6 23.6Z', dot(0, 18.6, 6.8, 5.9, 20)], G, 0.014, { thick: 0.02 }), c('M-7.2 22C-7 27.4 7 27.4 7.2 22C3 23.6 -3 23.6 -7.2 22Z', '#fbf6ea', 0.03, { thick: 0.012 }), c('M-7.4 21.4C-3 23.4 3 23.4 7.4 21.4L6.8 23.4C3 25 -3 25 -6.8 23.4Z', '#2f63b0', 0.043, { thick: 0.004 }), c([dot(-2.4, 19, 0.75, 0.95, 9), dot(2.4, 19, 0.75, 0.95, 9)], '#2f1f19', 0.035, { thick: 0.003 }), c(['M-.9 17.4H.9L0 16.3Z', limb([[-1.8, 15.9, 0.16], [-0.8, 15.3, 0.22], [0, 16.2, 0.2], [0.8, 15.3, 0.22], [1.8, 15.9, 0.16]])], '#8a3f2a', 0.035, { thick: 0.003 }), c([limb([[-3.4, 17, 0.1], [-6, 17.3, 0.14], [-8.6, 18, 0.08]]), limb([[-3.4, 16.2, 0.1], [-6, 16, 0.14], [-8.4, 16, 0.08]]), limb([[3.4, 17, 0.1], [6, 17.3, 0.14], [8.6, 18, 0.08]]), limb([[3.4, 16.2, 0.1], [6, 16, 0.14], [8.4, 16, 0.08]])], '#fbf6ea', 0.035, { thick: 0.002 })));
        const arm = k.group(k.glue(c(limb([[0, 0, 1.6], [-4, 1.6, 1.7], [-7.4, 4.4, 1.6]]), '#fbf6ea', 0.026, { thick: 0.01 }), c(dot(-8, 5.2, 1.9), G, 0.03, { thick: 0.012 }), k.stick(-0.02, 0.062, 0.05, -0.115, 0.079, 0.05, 0.011, '#8b5a3a'), k.stick(-0.112, 0.0785, 0.05, -0.175, 0.09, 0.05, 0.015, '#f8c545'))); arm.position.set(-0.03, 0.105, 0); cat.add(arm); cat.position.set(-0.27, 0.135, 0.045);
        const boat = k.group(wood, sail, jib, flag, cat), rock = k.group(boat); k.pop(rock, 0.42, -0.1, { y: 0.05, turn: -0.14 });
        k.act((t) => { const s = Math.sin(t * Math.PI); rock.rotation.z = Math.sin(t * Math.PI * 4) * 0.12 * (1 - t); rock.position.x = s * 0.1; flag.rotation.y = 0.7 * Math.sin(t * Math.PI * 7) * s; arm.rotation.z = 0.4 * s; cat.rotation.z = -0.06 * Math.sin(t * Math.PI * 4) * s; }, 2.6);
      },
      /* 6 gulls and clouds on threads */
      (k) => {
        const c = k.hang(k.glue(k.cut(CLOUD, '#ffffff'), k.at(k.cut(CLOUD, '#dcebf0'), 0.1, -0.05, -0.02)), -0.42, 1.26, -0.5, { top: 0.18, to: 0.6 });
        const gull = (s) => {
          const wing = (q) => { const w = k.glue(k.cut('M0 0C.05 .07 .13 .1 .22 .05C.14 .06 .07 .03 .015 -.03Z', '#ffffff', { thick: 0.006 }), k.at(k.cut('M.165 .078C.19 .072 .21 .06 .22 .05C.2 .052 .18 .053 .162 .053Z', '#5b6d78', { thick: 0.004 }), 0, 0, 0.005)); w.scale.x = q; return w; };
          const a = k.group(wing(1)), b = k.group(wing(-1)); a.rotation.y = -0.45; b.rotation.y = 0.45;
          const g = k.group(a, b, k.glue(k.at(k.cut(dot(0, 0, 0.026, 0.03, 12), '#ffffff', { thick: 0.012 }), 0, -0.002, 0.004), k.at(k.cut('M-.011 -.004L.011 -.004L0 -.034Z', '#f2a035', { thick: 0.008 }), 0, -0.002, 0.016), k.at(k.cut(dot(-0.011, 0.008, 0.0045, 0.0045, 7) + dot(0.011, 0.008, 0.0045, 0.0045, 7), '#17323c', { thick: 0.003 }), 0, 0, 0.016))); g.scale.setScalar(s); g.userData.w = [a, b]; return g;
        };
        const list = [[1.05, 1.32, -0.3, 1.1], [0.78, 1.5, -0.52, 0.85], [-0.95, 1.5, -0.2, 0.95]].map(([x, y, z, s], i) => { const g = gull(s); k.hang(g, x, y, z, { from: 0.25 + i * 0.12, to: 0.76 + i * 0.12 }); return g; });
        k.act((t) => { const q = Math.sin(t * Math.PI * 8) * Math.sin(t * Math.PI) * 0.5; for (const g of list) { g.userData.w[0].rotation.z = q; g.userData.w[1].rotation.z = -q; } c.position.x = -0.42 + Math.sin(t * Math.PI) * 0.12; }, 2.2);
      },
      /* 7 a small island with a palm, a treasure chest and a crab */
      (k) => {
        const c = k.cutter(); k.pop(k.glue(k.lathe([[0.4, 0], [0.33, 0.05], [0.18, 0.085], [0.001, 0.095]], 12, ['#f0cf8e', '#e8c27c']), k.at(k.lathe([[0.05, 0], [0.036, 0.03], [0.001, 0.04]], 5, ['#8a99a3', '#9caab3']), -0.27, 0.03, 0.16)), 1.0, -0.52, { to: 0.45 });
        const palm = k.group(k.sheet(1, 8, (u, v) => [0.13 * v * v + (u - 0.5) * (0.06 - 0.025 * v + (Math.round(v * 8) % 2) * 0.008), v * 0.6, 0.012 * Math.sin(v * 9)], '#a9713f', { folded: 1 })), top = k.group(), leaves = [];
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3, leaf = k.sheet(2, 8, (u, v) => { const w = 0.058 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) * (1 - 0.32 * (Math.round(v * 8) % 2)); return [v * 0.32, 0.08 * Math.sin(v * 2.4) - 0.19 * v * v - Math.abs(u - 0.5) * 0.05, (u - 0.5) * 2 * w]; }, ['#3f9b57', '#57b06a', '#358a4c'][i % 3], { folded: 1 }); leaf.rotation.y = a; leaves.push(leaf); }
        top.add(k.glue(leaves, [[0.035, 0.035], [-0.035, 0.03], [0, -0.03]].map(([x, z]) => k.at(k.lathe([[0.001, -0.03], [0.026, -0.012], [0.026, 0.012], [0.001, 0.03]], 6, '#7a4a2a'), x, -0.035, z)))); top.position.set(0.13, 0.59, 0); palm.add(top); k.pop(palm, 0.97, -0.55, { y: 0.08, from: 0.3, to: 0.85 });
        const wood = '#9a5f35', chest = k.group(k.glue(k.box(0.17, 0.075, 0.1, wood, { side: '#7d4a28' }), [-0.06, 0.06].map((x) => k.at(k.box(0.018, 0.078, 0.104, '#f8c545'), x, 0, 0)), k.at(k.lathe([[0.066, 0], [0.05, 0.02], [0.001, 0.03]], 9, '#ffd45e', { glow: '#ffb52e' }), 0, 0.07, 0))), lid = k.group(k.glue(k.box(0.176, 0.026, 0.106, '#b0713f', { side: '#8a5430' }), [-0.06, 0.06].map((x) => k.at(k.box(0.018, 0.029, 0.11, '#f8c545'), x, 0, 0)), k.at(k.box(0.026, 0.03, 0.01, '#f8c545'), 0, -0.012, 0.055)));
        for (const m of lid.children) m.position.z += 0.053; lid.position.set(0, 0.076, -0.053); lid.rotation.x = -0.42; chest.add(lid); k.pop(chest, 1.17, -0.34, { y: 0.045, turn: -0.35, from: 0.5 });
        const R = '#e5573c', crab = k.group(k.glue(c(dot(0, 4, 5.6, 3.7, 18), R, 0, { thick: 0.022, side: '#b93a25' }), [-1, 1].flatMap((s) => [c([limb([[s * 4, 3, 0.6], [s * 7.4, 3.6, 0.6], [s * 8.8, 0, 0.3]]), limb([[s * 3.6, 2, 0.6], [s * 6, 2.2, 0.6], [s * 7, -0.4, 0.3]])], '#c9432b', 0.004, { thick: 0.008 }), c(`M${s * 1.4} 7L${s * 1.8} 10H${s * 2.4}L${s * 2.4} 7Z`, R, 0.006, { thick: 0.008 }), c(dot(s * 2.1, 10.6, 1.4), '#ffffff', 0.006, { thick: 0.01 }), c(dot(s * 1.9, 10.7, 0.7, 0.7, 9), '#17323c', 0.016, { thick: 0.003 })]), c(limb([[-1.8, 3.6, 0.2], [0, 2.8, 0.34], [1.8, 3.6, 0.2]]), '#7d2416', 0.022, { thick: 0.003 })));
        const claws = [-1, 1].map((s) => { const q = k.group(k.glue(c(limb([[0, 0, 0.8], [s * 2.6, 1.6, 0.8], [s * 3.4, 4, 0.7]]), '#c9432b', 0.01, { thick: 0.008 }), c(`M${s * 1} 6C${s * 0.4} 9.6 ${s * 3} 11.4 ${s * 5.2} 11L${s * 3.6} 8.6L${s * 6.6} 9.4C${s * 7.4} 7 ${s * 6.4} 4 ${s * 3.4} 3.6C${s * 2} 3.6 ${s * 1.2} 4.8 ${s * 1} 6Z`, R, 0.014, { thick: 0.012 }))); q.position.set(s * 0.05, 0.045, 0.004); crab.add(q); return q; });
        const walk = k.pop(crab, 1.34, -0.5, { y: 0.045, turn: -0.12, from: 0.6 });
        k.act((t) => { const s = Math.sin(t * Math.PI); palm.rotation.z = Math.sin(t * Math.PI * 5) * 0.09 * (1 - t); lid.rotation.x = -0.42 - 0.95 * s; walk.position.x = 1.34 + 0.05 * Math.sin(t * Math.PI * 4) * s; crab.rotation.z = 0.1 * Math.sin(t * Math.PI * 14) * s; claws.forEach((q, i) => { q.rotation.z = (i ? -1 : 1) * 0.5 * Math.sin(t * Math.PI * 8) * s; }); }, 2.4);
      },
      /* 8 the whale */
      (k) => {
        const c = k.cutter(), B = '#2f63b0', body = k.group(k.glue(k.at(c('M-42 0C-46.5 13 -40 31 -17 34C5 36.5 23 27 34 14C38 9.6 41 4 45 0Z', B, 0, { thick: 0.17, side: '#4a83d0' }), 0, 0, -0.085), c('M-42 .5C-44 8 -41.6 12.6 -35.4 12.2C-21 11.4 -3 10.6 16 .5Z', '#e3eef3', 0.085, { thick: 0.008 }),
          c([limb([[-33, 9.2, 0.15], [-22, 8.4, 0.38], [-8, 6.8, 0.15]]), limb([[-36, 6, 0.15], [-22, 5.4, 0.38], [-3, 3.4, 0.15]]), limb([[-37, 2.8, 0.15], [-24, 2.6, 0.38], [-6, 1.8, 0.15]])], '#a9c7d6', 0.093, { thick: 0.003 }), c(limb([[-43, 12.6, 0.3], [-37, 11.4, 0.75], [-30.6, 12.4, 0.75], [-26.6, 15.4, 0.35]]), '#173b73', 0.093, { thick: 0.004 }),
          c(dot(-25, 19.8, 3.1), '#ffffff', 0.086, { thick: 0.006 }), c(dot(-25.6, 19.6, 1.95), '#17323c', 0.092, { thick: 0.003 }), c(dot(-26.3, 20.5, 0.65, 0.65, 8), '#ffffff', 0.095, { thick: 0.002 }), c(dot(-21.4, 14.9, 1.9, 1.4), '#f0a08a', 0.086, { thick: 0.003 }), c([dot(-6, 27, 1.5, 1.1, 10), dot(0, 28.2, 1.1, 0.8, 9), dot(4.6, 25.4, 1.5, 1.1, 10), dot(11, 23.4, 1, 0.8, 9), dot(-1, 23.8, 0.9, 0.7, 9)], '#6b9fe0', 0.085, { thick: 0.003 })));
        const fin = k.group(k.glue(c('M-5 0C-6 8 -1 16 9 19C11 11 9 4 4 -1C1 -2 -3 -2 -5 0Z', '#25508f', 0, { thick: 0.012 }))); fin.position.set(-0.08, 0.085, 0.1); fin.rotation.z = -0.7; body.add(fin);
        const tail = k.group(k.cut('M-.024 0C.004 .1 .004 .16 -.03 .21C-.1 .2 -.19 .25 -.21 .35C-.12 .35 -.04 .31 0 .265C.04 .31 .12 .35 .21 .35C.19 .25 .1 .2 .03 .21C.02 .16 .044 .1 .07 0Z', B, { thick: 0.03, side: '#4a83d0' })); tail.rotation.y = -0.5;
        const drops = c([[-13, 17, 1.3], [13, 17, 1.3], [-6, 22, 1], [7, 23, 1.2]].map(([x, y, r]) => dot(x, y, r, r * 1.3, 10)), '#bfe6ee', 0.004, { thick: 0.004 }), spout = k.group(k.glue([-0.7, -0.35, 0, 0.35, 0.7].map((a) => k.sheet(1, 7, (u, v) => [Math.sin(a) * v * 0.17 + (u - 0.5) * 0.024 * (1 - 0.4 * v), 0.24 * v - 0.17 * v * v * Math.abs(a) * 1.9, 0], a ? '#e9f7f8' : '#bfe6ee', { folded: 1 })), drops));
        k.pop(body, -0.36, 0.4, { turn: 0.12, to: 0.7 }); k.pop(tail, 0.15, 0.36, { turn: 0.1, from: 0.3, to: 0.85 }); k.pop(spout, -0.46, 0.45, { y: 0.33, from: 0.62 });
        k.act((t) => { const s = Math.sin(t * Math.PI); tail.rotation.z = Math.sin(t * Math.PI * 4) * 0.25 * s; fin.rotation.z = -0.7 + 0.5 * Math.sin(t * Math.PI * 6) * s; spout.scale.setScalar(1 + 0.5 * s); body.rotation.z = 0.03 * Math.sin(t * Math.PI * 4) * s; }, 2.2);
      },
      /* 9 fish that jump, and an octopus that waves */
      (k) => {
        const c = k.cutter(), fish = (a, b) => k.glue(c('M-12 0C-8 6.6 3 7.4 9.6 1.4C12 4.6 15 6.6 17.4 6.4C16 3 16 -3 17.4 -6.4C15 -6.6 12 -4.6 9.6 -1.4C3 -7.4 -8 -6.6 -12 0Z', a, 0, { thick: 0.012 }), c(['M-1.6 6C2 11 6 10.6 8 9C6 7.4 5.6 5.4 5.4 4.2Z', 'M0 -5.8C2.4 -9.4 5 -9.2 6.4 -8C5 -7 4.8 -5.6 4.6 -4.6Z'], b, -0.004, { thick: 0.01 }), c(['M-3.4 5.2C-1.4 2 -1.4 -2 -3.4 -5.2C-1.6 -5.4 0 -5.4 1.2 -5.2C3 -2 3 2 1.2 5.2C0 5.4 -1.6 5.4 -3.4 5.2Z', 'M4.6 4.3C6 1.6 6 -1.6 4.6 -4.3C5.8 -3.9 6.8 -3.4 7.6 -2.9C8.6 -1 8.6 1 7.6 2.9C6.8 3.4 5.8 3.9 4.6 4.3Z'], b, 0.012, { thick: 0.005 }), c(dot(-7.6, 1.5, 1.7), '#ffffff', 0.012, { thick: 0.004 }), c(dot(-7.9, 1.5, 0.95, 0.95, 9), '#17323c', 0.016, { thick: 0.003 }), c(limb([[-11.4, -1.4, 0.15], [-9.4, -2.2, 0.32], [-7.8, -1.6, 0.15]]), '#17323c', 0.012, { thick: 0.003 }));
        const list = [[0.72, 0.25, '#e5573c', '#f8c545', -0.5], [0.98, 0.16, '#f8c545', '#e5573c', 0], [1.22, 0.23, '#46b29d', '#dff3ea', 0.5]].map(([x, y, a, b, r], i) => { const f = k.group(fish(a, b)), g = k.group(f, k.stick(0, -0.02, 0, 0, -y - 0.02, 0, 0.004, '#dff3f2')); f.rotation.z = r; g.position.y = y; const h = k.group(g); k.pop(h, x, 0.44 + (i % 2) * 0.12, { from: i * 0.15, to: 0.5 + i * 0.15 }); return [g, y, f, r]; });
        const P = '#9a5fb0', D = '#7d4794', octo = k.group(k.glue(c(['M-11 6C-14 20 -9 29 0 29C9 29 14 20 11 6C8 2 -8 2 -11 6Z'], P, 0, { thick: 0.05, side: D }), c([limb([[-7, 6, 2.6], [-13, 3, 2.3], [-17, 5, 1.7], [-19, 9, 1]]), limb([[7, 6, 2.6], [12, 2.6, 2.3], [16, 4, 1.7], [18, 8, 1]]), limb([[-3, 5, 2.4], [-6, 0.4, 2], [-9, -1, 1]]), limb([[3, 5, 2.4], [6, 0.4, 2], [9, -1, 1]])], P, 0.052, { thick: 0.014 }), c([dot(-4.2, 16.4, 2.9, 3.2), dot(4.2, 16.4, 2.9, 3.2)], '#ffffff', 0.05, { thick: 0.006 }), c([dot(-3.7, 16.2, 1.6, 1.9), dot(3.7, 16.2, 1.6, 1.9)], '#2a1838', 0.056, { thick: 0.003 }), c([dot(-3.1, 17.2, 0.55, 0.55, 8), dot(4.3, 17.2, 0.55, 0.55, 8)], '#ffffff', 0.059, { thick: 0.002 }), c(limb([[-3, 11, 0.25], [0, 9.6, 0.55], [3, 11, 0.25]]), '#4a2560', 0.05, { thick: 0.004 }), c([dot(-7.4, 11.8, 1.5, 1.1, 10), dot(7.4, 11.8, 1.5, 1.1, 10)], '#e58fae', 0.05, { thick: 0.003 }), c([dot(-4, 25, 1.3, 1, 9), dot(0.6, 26, 0.9, 0.7, 9), dot(4.6, 24.2, 1.3, 1, 9)], '#c08fd3', 0.05, { thick: 0.003 })));
        const arms = [-1, 1].map((s) => { const q = k.group(k.glue(c(limb([[0, 0, 2.6], [s * 6, 2, 2.4], [s * 9, 9, 1.9], [s * 7.4, 15, 1.4], [s * 9.4, 18.6, 0.8]]), P, 0.012, { thick: 0.014 }), c([dot(s * 7.8, 5.4, 0.75, 0.75, 8), dot(s * 8.9, 8.4, 0.7, 0.7, 8), dot(s * 8.5, 11.4, 0.6, 0.6, 8)], '#e0bfec', 0.026, { thick: 0.003 }))); q.position.set(s * 0.085, 0.07, 0); octo.add(q); return q; });
        k.pop(octo, -1.06, 0.34, { y: 0.02, turn: 0.16, from: 0.5 });
        k.act((t) => { const s = Math.sin(t * Math.PI); list.forEach(([g, y, f, r], i) => { const q = Math.sin(Math.PI * PW.clamp(t * 1.6 - i * 0.3, 0, 1)); g.position.y = y + q * 0.16; f.rotation.z = r - q * 0.4; }); arms.forEach((q, i) => { q.rotation.z = (i ? 1 : -1) * 0.34 * Math.sin(t * Math.PI * 7) * s; }); octo.position.y = 0.035 * Math.abs(Math.sin(t * Math.PI * 3)) * s; }, 2.2);
      },
      /* 10 the last waves with little paper lantern boats */
      (k) => {
        k.pop(k.glue(k.cut(waves(1.4, 9, 0.07, 0.08), '#c3ece4'), k.at(k.cut(waves(1.4, 9, 0.044, 0.08), '#8fd3cc', { thick: 0.008 }), 0, 0, 0.014)), 0.02, 0.74, { turn: 0.012, to: 0.6 });
        const boats = [[-1.2, 0.6, '#ffe9b8'], [-0.05, 0.64, '#ffd2a1'], [0.5, 0.62, '#ffe9b8'], [-0.7, 0.03, '#ffd2a1']].map(([x, z, c], i) => {
          const b = k.group(k.glue(k.lathe([[0.034, 0], [0.092, 0.05]], 4, '#e5573c'), k.at(k.lathe([[0.045, 0], [0.054, 0.09]], 4, c, { glow: '#ffae45' }), 0, 0.03, 0), k.at(k.lathe([[0.06, 0], [0.046, 0.012], [0.001, 0.012]], 4, '#e5573c'), 0, 0.12, 0))), s = k.lamp(x, 0.12, z, { size: 0.42, light: i < 3 ? 0.35 : 0 });
          k.pop(b, x, z, { y: 0.03, from: 0.3 + i * 0.12, to: 0.72 + i * 0.09, turn: 0.4 * i }); return [b, s, i];
        });
        k.act((t) => { for (const [b, s, i] of boats) { const q = Math.sin(t * Math.PI * 4 + i) * Math.sin(t * Math.PI); b.rotation.z = 0.2 * q; b.position.y = 0.02 * Math.abs(q); s.position.y = 0.12 + 0.02 * Math.abs(q); } }, 2.4);
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

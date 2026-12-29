/* The sea: a lighthouse, a sailing boat with the child's own picture on its sail, a whale. */
(function (PW) {
  'use strict';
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
      /* 1 clouds on the horizon */
      (k) => {
        k.pop(k.cut('M-1.36 0V.62C-1.2 .8 -.98 .8 -.84 .66C-.68 .96 -.32 .98 -.18 .72C0 .9 .3 .88 .42 .66C.62 .86 .95 .84 1.06 .64C1.2 .74 1.36 .66 1.36 .54V0Z', '#f2b9a0'), 0, -0.86, { to: 0.75 });
        k.pop(k.cut('M-1.36 0V.32C-1.1 .46 -.9 .44 -.7 .33C-.5 .52 -.1 .54 .1 .35C.35 .49 .7 .5 .9 .33C1.1 .44 1.36 .4 1.36 .28V0Z', '#f9d9c4'), 0, -0.76, { from: 0.25 });
      },
      /* 2 the sun, in the evening it turns round and is a moon */
      (k) => { k.sunmoon(0.3, 1.2, -0.68); },
      /* 3 the first waves */
      (k) => { const a = k.pop(k.cut(waves(1.24, 7, 0.1, 0.11), '#2b95a0'), 0.08, -0.34, { turn: 0.02, to: 0.7 }), b = k.pop(k.cut(waves(1.3, 8, 0.09, 0.1), '#41abb0'), -0.06, 0.12, { turn: -0.015, from: 0.3 }); k.act((t) => { const q = Math.sin(t * Math.PI * 4) * 0.05 * Math.sin(t * Math.PI); a.position.x = 0.08 + q; b.position.x = -0.06 - q; }, 2.4); },
      /* 4 the lighthouse on its rock */
      (k) => {
        const body = k.lathe([[0.135, 0], [0.122, 0.16], [0.112, 0.32], [0.101, 0.48], [0.09, 0.64], [0.083, 0.74]], 8, ['#f8f4ea', '#d9482f'], { rings: 1 });
        const light = k.lathe([[0.058, 0], [0.058, 0.115]], 8, '#ffe59a', { glow: '#ffc24a' }), roof = k.lathe([[0.105, 0], [0.001, 0.12]], 8, '#d9482f');
        const deck = k.lathe([[0.001, 0], [0.128, 0], [0.128, 0.02], [0.001, 0.02]], 14, '#2b3a44');
        const tower = k.group(body, k.at(deck, 0, 0.735, 0), k.at(light, 0, 0.755, 0), k.at(roof, 0, 0.868, 0));
        for (const [y, r] of [[0.2, 0.118], [0.5, 0.099]]) tower.add(k.at(k.cut('M-.02 0V.055Q0 .082 .02 .055V0Z', '#2b3a44', { thick: 0.006, glow: '#ffc24a' }), 0, y, r - 0.002));
        k.pop(k.lathe([[0.4, 0], [0.33, 0.07], [0.25, 0.13], [0.001, 0.135]], 7, ['#3c4f5c', '#4c6270', '#445864']), -0.92, -0.36, { to: 0.5 });
        k.pop(tower, -0.92, -0.36, { y: 0.13, from: 0.25 }); k.lamp(-0.92, 1.07, -0.3, { size: 0.9, color: '#ffc24a', light: 0.9 });
      },
      /* 5 the sailing boat; the child's picture is on the sail */
      (k) => {
        const hull = (z, c) => k.at(k.cut('M-.4 .15L.42 .17C.37 .06 .3 0 .22 0H-.24C-.32 .02 -.38 .08 -.4 .15Z', c), 0, 0, z);
        const deck = k.at(k.box(0.66, 0.008, 0.19, '#e9c79b'), 0, 0.128, 0.005), sail = k.drawing(0.42, 0.42); k.at(sail, 0.255, 0.3, 0.012);
        const jib = k.cut('M-.04 .22L-.32 .25C-.3 .46 -.18 .7 -.04 .9Z', '#f8c545', { thick: 0.009 }), flag = k.cut('M0 0L.14 .035L0 .075Z', '#d9482f', { thick: 0.006 });
        const boat = k.group(hull(0.1, '#d9482f'), hull(-0.1, '#b93a25'), deck, k.stick(0, 0.1, 0, 0, 0.98, 0, 0.011, '#8b5a3a'), k.stick(0, 0.75, 0.008, 0.5, 0.75, 0.008, 0.007, '#8b5a3a'), k.stick(0, 0.28, 0.008, 0.5, 0.28, 0.008, 0.007, '#8b5a3a'), sail, jib, k.at(flag, 0.008, 0.92, 0));
        const rock = k.group(boat); k.pop(rock, 0.42, -0.1, { y: 0.05, turn: -0.14 }); k.act((t) => { rock.rotation.z = Math.sin(t * Math.PI * 4) * 0.12 * (1 - t); rock.position.x = Math.sin(t * Math.PI) * 0.1; }, 2.6);
      },
      /* 6 gulls and a cloud on threads */
      (k) => {
        const c = k.hang(k.cut(CLOUD, '#ffffff'), -0.42, 1.26, -0.5, { top: 0.18, to: 0.6 });
        const gull = (s) => { const wing = (q) => { const w = k.cut('M0 0C.05 .07 .13 .1 .22 .05C.14 .06 .07 .03 .015 -.03Z', '#ffffff', { thick: 0.006 }); w.scale.x = q; return w; }; const a = k.group(wing(1)), b = k.group(wing(-1)); a.rotation.y = -0.45; b.rotation.y = 0.45; const g = k.group(a, b, k.at(k.cut('M-.03 -.02L.0 .03L.03 -.02L0 -.06Z', '#f8c545', { thick: 0.006 }), 0, -0.005, 0.012)); g.scale.setScalar(s); g.userData.w = [a, b]; return g; };
        const list = [[1.05, 1.32, -0.3, 1], [0.78, 1.5, -0.52, 0.75], [-0.95, 1.5, -0.2, 0.85]].map(([x, y, z, s], i) => { const g = gull(s); k.hang(g, x, y, z, { from: 0.25 + i * 0.12, to: 0.76 + i * 0.12 }); return g; });
        k.act((t) => { const q = Math.sin(t * Math.PI * 8) * Math.sin(t * Math.PI) * 0.5; for (const g of list) { g.userData.w[0].rotation.z = q; g.userData.w[1].rotation.z = -q; } c.position.x = -0.42 + Math.sin(t * Math.PI) * 0.12; }, 2.2);
      },
      /* 7 a small island with a palm */
      (k) => {
        k.pop(k.lathe([[0.36, 0], [0.3, 0.05], [0.16, 0.085], [0.001, 0.095]], 10, ['#f0cf8e', '#e8c27c']), 1.0, -0.52, { to: 0.45 });
        const palm = k.group(k.sheet(1, 7, (u, v) => [0.13 * v * v + (u - 0.5) * (0.06 - 0.025 * v), v * 0.6, 0.012 * Math.sin(v * 9)], '#a9713f', { folded: 1 })), top = k.group(); top.position.set(0.13, 0.59, 0);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3, leaf = k.sheet(2, 6, (u, v) => { const w = 0.055 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)); return [v * 0.3, 0.07 * Math.sin(v * 2.4) - 0.17 * v * v - Math.abs(u - 0.5) * 0.05, (u - 0.5) * 2 * w]; }, i % 2 ? '#3f9b57' : '#57b06a', { folded: 1 }); leaf.rotation.y = a; top.add(leaf); }
        for (const [x, z] of [[0.03, 0.03], [-0.03, 0.025], [0, -0.03]]) top.add(k.at(k.lathe([[0.001, -0.03], [0.026, -0.012], [0.026, 0.012], [0.001, 0.03]], 6, '#7a4a2a'), x, -0.035, z)); palm.add(top);
        k.pop(palm, 0.97, -0.52, { y: 0.08, from: 0.3 }); k.act((t) => { palm.rotation.z = Math.sin(t * Math.PI * 5) * 0.09 * (1 - t); }, 2);
      },
      /* 8 the whale */
      (k) => {
        const body = k.group(k.at(k.cut('M-.42 0C-.44 .2 -.26 .33 0 .32C.2 .31 .32 .2 .4 .08L.44 0Z', '#2f63b0', { thick: 0.17, side: '#3f78c8' }), 0, 0, -0.085));
        body.add(k.at(k.cut('M-.41 .005C-.42 .1 -.38 .14 -.3 .12C-.18 .08 -.05 .06 .12 .005Z', '#dbe9f0', { thick: 0.008 }), 0, 0, 0.087), k.at(k.cut('M.016 0A.016 .016 0 1 1 -.016 0A.016 .016 0 1 1 .016 0Z', '#17323c', { thick: 0.006 }), -0.26, 0.165, 0.088));
        const tail = k.group(k.cut('M-.02 0C0 .1 0 .16 -.03 .21C-.1 .2 -.17 .25 -.18 .33C-.1 .33 -.03 .3 0 .26C.03 .3 .1 .33 .18 .33C.17 .25 .1 .2 .03 .21C.02 .16 .04 .1 .06 0Z', '#2f63b0')); tail.rotation.y = -0.5;
        const spout = k.group(...[-0.5, -0.17, 0.17, 0.5].map((a) => k.sheet(1, 5, (u, v) => [Math.sin(a) * v * 0.16 + (u - 0.5) * 0.022, 0.2 * v - 0.12 * v * v * Math.abs(a) * 2, 0], '#e9f7f8', { folded: 1 })));
        k.pop(body, -0.36, 0.4, { turn: 0.12, y: 0.0, to: 0.7 }); k.pop(tail, 0.14, 0.36, { turn: 0.1, from: 0.3, to: 0.85 }); k.pop(spout, -0.46, 0.45, { y: 0.31, from: 0.62 });
        k.act((t) => { tail.rotation.z = Math.sin(t * Math.PI * 4) * 0.25 * Math.sin(t * Math.PI); spout.scale.setScalar(1 + 0.5 * Math.sin(t * Math.PI)); }, 2.2);
      },
      /* 9 fish that jump */
      (k) => {
        const fish = (c, c2) => k.group(k.cut('M-.11 0C-.06 .07 .05 .07 .1 .01L.16 .06V-.06L.1 -.01C.05 -.07 -.06 -.07 -.11 0Z', c, { thick: 0.01 }), k.at(k.cut('M-.02 .0C0 .05 .03 .05 .06 .03C.03 .01 .03 -.01 .06 -.03C.03 -.05 0 -.05 -.02 0Z', c2, { thick: 0.006 }), 0.0, 0, 0.012), k.at(k.cut('M.011 0A.011 .011 0 1 1 -.011 0A.011 .011 0 1 1 .011 0Z', '#17323c', { thick: 0.005 }), -0.065, 0.012, 0.012));
        const list = [[0.72, 0.3, '#e5573c', '#f8c545', -0.5], [0.98, 0.2, '#f8c545', '#e5573c', 0], [1.22, 0.3, '#46b29d', '#dff3ea', 0.5]].map(([x, y, a, b, r], i) => { const f = fish(a, b), g = k.group(f, k.stick(0, -0.02, 0, 0, -y - 0.02, 0, 0.004, '#dff3f2')); f.rotation.z = r; g.position.y = y; const h = k.group(g); k.pop(h, x, 0.44 + (i % 2) * 0.12, { from: i * 0.2, to: 0.6 + i * 0.2 }); return [g, y, f, r]; });
        k.act((t) => list.forEach(([g, y, f, r], i) => { const q = Math.sin(Math.PI * PW.clamp(t * 1.6 - i * 0.3, 0, 1)); g.position.y = y + q * 0.16; f.rotation.z = r - q * 0.4; }), 2);
      },
      /* 10 the last waves with little paper lantern boats */
      (k) => {
        k.pop(k.cut(waves(1.4, 9, 0.07, 0.08), '#8fd3cc'), 0.02, 0.72, { turn: 0.012, to: 0.6 });
        [[-1.12, 0.56, '#ffe9b8'], [-0.05, 0.62, '#ffd2a1'], [0.5, 0.6, '#ffe9b8'], [-0.72, 0.03, '#ffd2a1']].forEach(([x, z, c], i) => {
          const b = k.group(k.lathe([[0.03, 0], [0.085, 0.045]], 4, '#e5573c'), k.at(k.lathe([[0.045, 0], [0.052, 0.09]], 4, c, { glow: '#ffae45' }), 0, 0.03, 0)); k.pop(b, x, z, { y: 0.03, from: 0.3 + i * 0.12, to: 0.72 + i * 0.09, turn: 0.4 * i }); k.lamp(x, 0.12, z, { size: 0.42, light: i < 3 ? 0.35 : 0 });
        });
      },
    ],
  };
}(globalThis.PW = globalThis.PW || {}));

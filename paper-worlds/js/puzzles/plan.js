/*
 * Planning: think first, then move.
 *   tower  carry the balls from peg to peg until it looks like the picture   (like the "Tower of London")
 *   cars   push the cars and lorries aside so that the red car can drive out
 *   robot  lay arrows in a row; the robot walks them one after the other
 *   maze   draw the way from the mouse to its cheese
 *
 * There is always a way from where the child has got to: next() searches the shortest one from there.
 * The stage of these puzzles is as big as the sheet in pixels: what is 60 wide here is 60 wide on the screen.
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW;
  /** the stage; a pressed thing gets no frame from the browser, only one that was reached with the keyboard does */
  const room = (ui) => ui.stage(ui.room.w || 900, ui.room.h || 560);
  /** the biggest size for which everything has room */
  const biggest = (from, to, fits) => { let k = from; while (k >= to && !fits(k)) k -= 1; return k >= to ? k : 0; };
  const HALO = '#f0a51e';

  /* ================================================================== the tower */
  /* pegs: how many balls have room on each peg; moves: how many are needed at least */
  const TSTEPS = [
    null, { pegs: [3, 2, 1], balls: 3, moves: [1, 2] }, { pegs: [3, 2, 1], balls: 3, moves: [2, 3] }, { pegs: [3, 2, 1], balls: 3, moves: [3, 4] }, { pegs: [3, 2, 1], balls: 3, moves: [4, 5] }, { pegs: [3, 2, 1], balls: 3, moves: [5, 6] },
    { pegs: [3, 2, 1], balls: 3, moves: [6, 7] }, { pegs: [3, 2, 2], balls: 4, moves: [7, 8] }, { pegs: [3, 2, 2], balls: 4, moves: [8, 9] }, { pegs: [4, 3, 2], balls: 5, moves: [9, 10] }, { pegs: [4, 3, 2], balls: 5, moves: [11, 13] },
  ];
  /* a position is written like '02|1|': balls 0 and 2 (on top) on the first peg, ball 1 on the second one */
  const carried = (at, i, j) => { const q = at.split('|'); q[j] += q[i].slice(-1); q[i] = q[i].slice(0, -1); return q.join('|'); };
  const carries = (at, pegs) => { const q = at.split('|'), out = []; for (const i of range(3)) for (const j of range(3)) if (i !== j && q[i] && q[j].length < pegs[j]) out.push([i, j]); return out; };
  /** how many moves every position is away from this one */
  function away(at, pegs) { const far = new Map([[at, 0]]), list = [at]; for (const a of list) for (const [i, j] of carries(a, pegs)) { const b = carried(a, i, j); if (!far.has(b)) { far.set(b, far.get(a) + 1); list.push(b); } } return far; }
  PW.kind({
    id: 'tower', area: 'plan', from: 5, name: 'Make it look like the picture', line: 'tower', test: 'Tower of London', trains: 'thinking some steps ahead, doing things in the right order',
    icon: () => [PW.rect(7, 81, 86, 10, 4, 'wood'), ...[[23, 24], [50, 42], [77, 60]].map(([x, y]) => PW.rect(x - 3.5, y, 7, 84 - y, 3.5, 'wood')), PW.shape('circle', 'red', 23, 68, 29), PW.shape('circle', 'yellow', 23, 43, 29), PW.shape('circle', 'blue', 50, 68, 29)],
    make: (level, R) => PW.until(() => {
      const L = TSTEPS[level], pegs = R.chance(0.5) ? L.pegs : L.pegs.slice().reverse(), q = ['', '', '']; for (const b of R.shuffle(range(L.balls))) q[R.pick(range(3).filter((i) => q[i].length < pegs[i]))] += b;
      const goal = q.join('|'), moves = R.int(...L.moves), there = [...away(goal, pegs)].filter(([, d]) => d === moves).map(([a]) => a);
      return there.length ? { pegs, start: R.pick(there), goal, moves, colors: R.sample(Object.keys(PW.COLORS), L.balls) } : null;
    }),
    /** counts the moves once more, forwards and with another bookkeeping: for every ball its peg and how high it lies */
    check(p) {
      const read = (t) => { const o = []; t.split('|').forEach((q, i) => [...q].forEach((b, k) => { o[b] = [i, k]; })); return o; }, name = (o) => o.map((q) => q.join('')).join(' '), goal = name(read(p.goal)); let layer = [read(p.start)], n = 0; const seen = new Set([name(layer[0])]);
      for (const t of [p.start, p.goal]) if (t.split('|').some((q, i) => q.length > p.pegs[i]) || t.replace(/\|/g, '').split('').sort().join('') !== range(p.colors.length).join('')) return 'a ball is in the wrong place';
      for (; layer.length; n++) {
        if (layer.some((o) => name(o) === goal)) return n === p.moves ? '' : `${n} moves are enough`;
        const more = []; for (const o of layer) o.forEach(([i, k], b) => { if (o.some(([a, c]) => a === i && c > k)) return; p.pegs.forEach((most, j) => { const c = o.filter(([a]) => a === j).length; if (j === i || c >= most) return; const q = o.slice(); q[b] = [j, c]; if (!seen.has(name(q))) { seen.add(name(q)); more.push(q); } }); }); layer = more;
      }
      return 'no way';
    },
    view(p, ui) {
      const wide = ui.wide, high = Math.max(...p.pegs), M = 14, K = wide ? 0.58 : 0.6;
      /* everything is measured in balls: a peg is a little higher than its balls, above it there is room for a lifted ball */
      const TIP = 0.3, FOOT = 0.3, UP = 1.2, col = (d) => d * (wide ? 1.62 : 1.5), tall = (d) => (high + TIP + FOOT) * d, cardW = (d) => 3 * col(d * K) + 2 * M, cardH = (d) => tall(d * K) + 2 * M;
      const { W, H, D, between } = ui.fitted((W, H) => {
        const between = PW.clamp(Math.min(W, H) * 0.09, 14, 70), D = biggest(112, 30, (d) => (wide ? cardW(d) + between + 3 * col(d) <= W && tall(d) + UP * d <= H : 3 * col(d) <= W && cardH(d) + between + tall(d) + UP * d <= H)); return D && { D, between };
      }), svg = ui.stage(W, H), C = col(D);
      const left = wide ? (W - cardW(D) - between - 3 * C) / 2 : (W - 3 * C) / 2, x0 = wide ? left + cardW(D) + between : left, y1 = wide ? (H + tall(D) + UP * D) / 2 : (H + cardH(D) + between + tall(D) + UP * D) / 2, gx = wide ? left : (W - cardW(D)) / 2, gy = wide ? (H - cardH(D)) / 2 : y1 - tall(D) - UP * D - between - cardH(D);
      /** the empty wooden stand; x, y is its lower left corner */
      const stand = (x, y, d) => [...p.pegs.map((n, i) => PW.rect(x + (i + 0.5) * col(d) - d * 0.09, y - (n + TIP + FOOT) * d, d * 0.18, (n + TIP + FOOT * 0.5) * d, d * 0.09, 'wood')), g(x, y - FOOT * d, 1, 0, PW.rect(1.5, 2.6, 3 * col(d), FOOT * d, d * 0.09, '#17323c', { opacity: 0.17 }), PW.rect(0, 0, 3 * col(d), FOOT * d, d * 0.09, 'wood'))];
      const spot = (x, y, d, i, k) => [x + (i + 0.5) * col(d), y - (FOOT + k + 0.5) * d], art = (b, d) => PW.cut(`M${d * 0.485} 0A${d * 0.485} ${d * 0.485} 0 1 1 ${-d * 0.485} 0A${d * 0.485} ${d * 0.485} 0 1 1 ${d * 0.485} 0Z`, p.colors[b]);

      const wish = []; svg.append(PW.field(gx, gy, cardW(D), cardH(D)), ...stand(gx + M, gy + cardH(D) - M, D * K));
      p.goal.split('|').forEach((q, i) => [...q].forEach((b, k) => { const [x, y] = spot(gx + M, gy + cardH(D) - M, D * K, i, k); svg.append((wish[b] = g(x, y, 1, 0, art(b, D * K)))); }));
      const lane = range(3, (i) => PW.rect(x0 + i * C + 3, y1 - tall(D) - UP * D, C - 6, tall(D) + UP * D, 14, 'transparent')), mark = (i) => lane.forEach((e, k) => e.setAttribute('fill', k === i ? '#e3eae9' : 'transparent'));
      svg.append(...lane, ...stand(x0, y1, D).map((e) => { e.setAttribute('pointer-events', 'none'); return e; }));
      const keep = ui.anew(); let at = keep.was || p.start, lifted = null, held = null, busy = 0, over = false; keep.tell = () => at; keep.busy = () => over || busy; const far = away(p.goal, p.pegs), balls = [], on = (i) => at.split('|')[i], home = (i, k) => spot(x0, y1, D, i, k), air = y1 - tall(D) - UP * D * 0.42;
      const place = (b, x, y) => { b.x = x; b.y = y; b.el.setAttribute('transform', PW.move(x, y)); };
      at.split('|').forEach((q, i) => [...q].forEach((c, k) => { const b = { el: g(0, 0, 1, 0, art(c, D)), trip: 0 }; b.el.setAttribute('pointer-events', 'none'); place(b, ...home(i, k)); svg.append(b.el); balls[c] = b; }));
      const top = (i) => (on(i) ? balls[on(i).slice(-1)] : null);
      /** a ball moves from point to point; a new order replaces the old one */
      async function fly(b, points) {
        const trip = ++b.trip; busy++;
        for (const [x, y] of points) { const a = b.x, c = b.y, way = Math.hypot(x - a, y - c); if (way > 1) await ui.tween(PW.clamp(way * 1.3, 110, 300), (t) => { if (trip === b.trip) place(b, PW.lerp(a, x, t), PW.lerp(c, y, t)); }); }
        busy--; return trip === b.trip;
      }
      const back = (i) => { const b = top(i); lifted = null; return fly(b, [home(i, on(i).length - 1)]).then((ok) => { if (ok) ui.snd('put'); }); };
      const full = (i) => i < 0 || on(i).length >= p.pegs[i];
      /** the top ball of peg i goes to peg j */
      async function carry(i, j, points) {
        const b = top(i); lifted = null; at = carried(at, i, j); if (at === p.goal) over = true; const [x, y] = home(j, on(j).length - 1); svg.append(b.el);
        if (await fly(b, [...points, [x, Math.min(points.length ? points[points.length - 1][1] : b.y, y - D * 0.4)], [x, y]])) ui.snd('put'); if (!over) return;
        // it looks like the picture: one quiet wave through all balls
        const all = at.split('|').flatMap((q) => [...q].map((c, k) => [balls[c], k])); await ui.tween(620, (t) => all.forEach(([q, k]) => q.el.setAttribute('transform', PW.move(q.x, q.y, 1 + 0.1 * Math.sin(Math.PI * PW.clamp(t * 1.8 - k * 0.27, 0, 1))))), PW.ease.line); ui.done();
      }
      function press(i) {
        if (over || held) return;
        if (lifted === null) { const b = top(i); if (!b) return; lifted = i; ui.snd('take'); svg.append(b.el); fly(b, [[home(i, 0)[0], air]]); } else if (lifted === i) back(i);
        else if (full(i)) { ui.snd('tock'); ui.flash(top(lifted).el, 'oops'); } else carry(lifted, i, [[top(lifted).x, air]]);
      }
      const under = (q) => (q.x > x0 - C * 0.5 && q.x < x0 + 3.5 * C && q.y > y1 - tall(D) - UP * D * 2 ? PW.clamp(Math.floor((q.x - x0) / C), 0, 2) : -1);
      lane.forEach((e, i) => {
        ui.tap(e, () => press(i));
        ui.drag(e, {
          start(q) { if (over) return; if (lifted !== null && lifted !== i) back(lifted); const b = top(i); if (!b) return; b.trip++; held = { b, q, far: 0, was: lifted === i, dx: b.x - q.x, dy: b.y - q.y }; lifted = null; svg.append(b.el); ui.snd('take'); },
          // the ball comes to the finger, wherever on the peg the finger began
          move(q) { if (!held) return; held.far = Math.max(held.far, Math.hypot(q.x - held.q.x, q.y - held.q.y)); const k = Math.max(0, 1 - held.far / D); place(held.b, q.x + held.dx * k, q.y + held.dy * k - D * 0.3 * (1 - k)); const j = under(q); mark(j >= 0 && (j === i || !full(j)) ? j : -1); },
          end(q) {
            if (!held) return; const { b, far: way, was } = held, j = q ? under(q) : -1; held = null; mark(-1);
            if (way < D * 0.35 && q && !was) { lifted = i; fly(b, [[home(i, 0)[0], air]]); } else if (j >= 0 && j !== i && !full(j)) carry(i, j, []); else { if (j >= 0 && j !== i) ui.snd('tock'); back(i); }
          },
        });
      });
      /** the best move: a step nearer to the goal */
      const best = (from) => carries(at, p.pegs).filter(([i]) => from === null || i === from).find(([i, j]) => far.get(carried(at, i, j)) < far.get(at));
      return {
        next() {
          if (over || busy || held) return { wait: true }; const [i, j] = best(lifted) || [lifted, lifted]; if (lifted !== null) return { tap: lane[j] };
          const b = top(i), [x, y] = home(j, on(j).length); return { drag: lane[i], at: { x: b.x, y: b.y }, to: { x, y: y - D * 0.3 } };
        },
        clue(n) {
          if (busy || held) return false;
          if (n === 1) {
            // build from below: the lowest ball that is not where it belongs, in the picture and on the pegs
            const goal = p.goal.split('|'); for (const k of range(high)) for (const i of range(3)) if (goal[i][k] !== undefined && on(i)[k] !== goal[i][k]) { const b = goal[i][k]; ui.ring(wish[b], { pad: 3, r: 99, ms: 3200 }); ui.ring(balls[b].el, { pad: 4, r: 99, ms: 3200 }); return true; } return false;
          }
          const [i, j] = best(null), [x, y] = home(j, on(j).length), e = s('circle', { cx: x, cy: y, r: D * 0.44, fill: '#fff', 'fill-opacity': 0.6, stroke: PW.TINT.grey, 'stroke-width': 3.5, 'stroke-dasharray': '9 8', 'pointer-events': 'none' });
          ui.ring(top(i).el, { pad: 4, r: 99, ms: 3200 }); svg.append(e); ui.wait(3200).then(() => e.remove()); return true;
        },
      };
    },
  });

  /* ================================================================== the car park */
  /*
   * Start positions, found once by a long search (a random car park, all positions that can be reached from it, and of these one from which the red car
   * needs exactly so many moves), one line for every level: 2, 3, 4, 5, 6, 8, 10, 12, 14 and 17 moves, the last one is the drive out.
   * Two characters are one car: a to f = lies in this row, A to F = stands in this column; 0 to 4 = a car that begins there, 5 to 8 = a lorry that begins at 0 to 3.
   * The first one is the red car. Four parks of 5 x 5 fields, then 6 x 6.
   */
  const PARKS = [null,
    'c0D3D1 c0C1a5 c0E1d5 c0b0C2 c0a2C2 c2d0E1 c1E1d3d5 c0d5D2D0 c0e5D1D3 c0d0C2b6 c2b5E2E0 c1e0e2D2 c1D0D2A3 c0d2E2d0 c1E2E0b2 c1E2A0A3 c0b5C2B3 c0e3b6C2 c1a5D2B3 c1d1A6D2 c0d5D1A0 c1B0d0D1 c1D1a2A5 c1A6C0E2 c0d5E3D2 c2a7B0E1 c0e6d2C1 c1d6D1e0 c0a5E0D1 c0d7e6E1 c1E1d0B0 c1e2A5E1 c1D2A2C3 c0E3C2e0 c1a0A1D1 c2A1E1C3 c2b0E2e7 c1D1E0a0 c2A3a1E2 c2e1a0E1',
    'c0D2C2 c0C2E1 c1E1D2 c0e6D2D0 c0C3a2C1 c0D2D0e2 c1D3a2D1 c0C2e1C0 c1E2e7E0 c0a7E1E3 c2E3a3E1 c1D1d7a7 c0D2b7e6 c0C1d6a1 c0b5e1C2 c0d1a5C1 c1D1a6e6 c1b6e3D2 c1D1d7a2 c0C1e1a6 c0C1e6a2 c0b2D2e6 c0d2D1a7 c0e6D1a3 c1E1a7d7 c0b7e7E2 c2e7E1a7 c1D2e3b2 c0d1C1a1 c0b2e1C2 c1a2e3D2 c2a3d7E1 c0C1a2e2 c1E2b7e3 c1e7E2b3 c0a7E1d3 c2a7E1e3 c0b3e3E2 c2E1a3d3 c1E1e3a3',
    'c0E1C1D2 c1E0e3E2e1 c0e7E0C2E2 c2E2e7B3E0 c0D3a3D1C1 c1a7D1E1E3 c0a3C0E3E1 c0E3D2a3E1 c0D1e1C2a5 c1a7E1D1d6 c0a5d2C1e1 c1E1D2b6e3 c0D1a2e3C2 c1D1a6E2e3 c2d7B0a7E1d0 c1e5E2b3e3b1 c1D2a0a7e6A3 c1d2D1e6a5a3 c1b3e6b0D2A3 c1a3e7b6D2B3 c0b7a7E2e0e7 c1a3B0A3D1d6 c2e7e0E2b7a3 c1e1D2b6a6e3 c1D2a3e7b3B3 c2e7a3E1B3a1 c0d3C3D1a3B0 c0E3e2C0C2B3 c1D1e7a3A3B0 c0C0A3E3e1C2 c0e3C0a3B3D1 c0D2e3b6C3a6 c0A3a7b7e6D2 c0A0C2e5E0b1 c1D2e7b2a2A7 c1e6A3D2b6a3 c2e3a7b3e1E2 c1a7A3b3e6D2 c0D2a3e7b2A3 c0b3e3a2D2C3',
    'c0D3A0a7D1 c2B3E0e7E2B1 c0d5D3a3C0D1 c0D3C3C0a3D1 c0C2E2e1E0e3 c0D2e7D0C1a1 c0C1E2a7d2d0 c0d6B0a2D1A3 c0d3D1A0a6B3 c0a2C2D1a0d3 c1C0B3d7E1a3 c1C0B3e7b3E2 c0D0e3C1D2E1 c1E1C3a7e3B0 c0e6E1C1a3D2 c1a6A0e7D2B3A2 c1d3d1e7a5a3E1 c1b3e7a3e0E2b1 c1a0e6A3E1a7D1 c0a3C2E2e5e3b2 c0C1d5B0D2a2e3 c1e3b6D2A1a6e0 c1D1E2A7e6a0a2 c1e7D1a6A3E1A0 c1b7E2B3a1a3e7 c0a2e5D2B0E0C1 c1e7A7E1a2B0D1 c1E2e6A7b6D2a6 c0C1a1e2d2D1a3 c1e3d7C0e1a3E1 c0A3E2D2b2E0e7 c0b1e2E1C2a3E3 c1a7D2E1e3A0B3 c2e3a3E2b3C3b1 c0B3b2E1a3D2e2 c0a6d7e6D1E1A0 c0C1d5A0a2E0e3 c0e2d3b1a2D1C2 c1e3A7b3E2a1a3e1 c0e1E1a2C2A3D3b1',
    'c0e8F0C5F2 c3e4D0D4F6 c1e8E6F5B3 c1E5D6a2d4 c0D8E5d4F1 c0E2D8e4F6 c2e4E5F2D3 c1E2b2B0E4b4 c1b4E2D1D3E4 c1f4f2d4F5d2 c1b8E2C0E4D2 c1D6E0e3C3E2 c0B0E4a8C2E1 c0d8B3E5D1C2 c1a4C0E4D5E2 c1d4D3E1F5D1 c0d4f2D2F5f4 c0F6e1D7C5f2 c3F2F4D0b4B1 c0C6e6f1E1F1 c2B3e7F6E6f4 c1E1F7e2d2D5 c0C5e2d2E2F2 c0A4f6F5D6E2 c1e4f8F2B4E6 c0C5D1E1e2F1 c1f4E1F6d7D4 c0e4D2E2C1F5 c1D6f2E2e2F1 c0a4F1F8E6a2f3 c0F0C2b5D2C4d4 c0E1d4D5a4C0d1 c0d8a6A0C2e8D1 c0b7e7B0E2C2a2 c0C6D1e2F1F3a4 c0C2F2b2D4E5D2 c0a2b3C2D2F2D4 c1b4D1E2a4F2E4 c1a2F6a4d5d3E1f4 c0e6F4d4b1A0C2b4',
    'c0E1F5f1C6f8 c0E7B4D8C8f4 c2E6C4d1f4D8 c2f3F6A2E5C8 c2F2E7C8A1f3 c0e7a0a4F3C1a2 c1D5b5f7d2A4A2 c0F8C2e5A0a1a8 c0e4B4F6a2D1e2 c0a6D6E0b1e8C4 c0f4E5C2F6D8D1 c0f1A8D2E6e4f3 c2d1d3D4E1e4F5 c0d6e7C1f3D5A4 c1D6C3a6e8F2f2 c0E5B3d4f7e7F5 c2a1C4e3E6A2d2 c0F1e3C4E5d5f3 c3D4e4a3B1F5C2 c1a4B0F1e2D2e0a2 c0a8e6E6F1F8D1C0 c0E2D1e1e3F5E0A4 c1A1E4b3E2C0d1A3 c2D0E8B0D4a4F2E1 c1a8d1b8D4C0F2D2 c1A4E7f8A2D5d2F5 c0E8D0D2F1C2E1a4 c0D1F4D3f2E7F2b4 c1a4E4B0b8E2D2d1 c0a4C2F3b4B8e2D6 c3d3a4F4F1e6D0B1 c1e4E2F1b1A1E0C4 c1D4d6f4F7A2E1D1 c0D1d4e2a2F5C2e4 c1b8E2C0D2F2D4a3 c1F7E4a8E2A1D7C0 c1E2A0b8F2D7F4a8b1 c0e0F2C1D1a8e7d1E1 c2b3a4F6E4B5E2A0a2 c0e1E7C2f2f4D3a3D1a1',
    'c2a3C0E1e8C4F6 c0C1C3F2F0E0a5 c0F5D0e4C3D2B3 c2E1B4e2d2e4d0F5 c2E7f7a4D0F8B7F1 c2E7A4f4b5A2C8B2 c0D7e1F2E3b3A8C5 c1e4D4E0a0D2F0a2 c0E1C2A0a3E4D2C0 c2F2e3d2f7B4E5d0 c2D4E1b2d0F6e4d2 c2a2b2e4D3F6E5B1B8 c0D4C2e4b5D1b4d3F2 c2b4F4D4C0D0B5F2C3 c0a6F4B8b5E5F2C2e2 c0e7B8F0a0a2D1C1E0 c1e4C0b8E2A1F2D3C3 c0D5C3d8E1A8B3C1F1 c2e3B1A2B3E6b2C4a6 c0a2B8D1F7C4f8E7C2 c1C0F1e1E8D2E1D0a4 c1d4F5B8b2f4f2D2a3 c0A3b6D2e3E6F0C2F3 c0f5a7F1B0E1C7E4D1 c0A0E6C4B4f4b1D5C2 c0D2e2E2e4F2b4b2B3A3 c0D7E4a4A3A0E2b1f2b3 c0f0F0f8d5a7C1e6d4D2 c0D1e2F2F4e0C0C2f2b4 c1f1f3d4F4A4A1D7C3F1 c1b8d1C4F7E7D2D4A0f4 c1E5d7e3A4a0D1A2f3e1 c1f4A4F2e8b5f1d7E5A2 c0D7E1E4d4f0f2F4a7C1 c0F3d6E2F0e3C4f4a0a7 c0E4A0b1b3a7C7D2E2F2 c0E4E1a7f6A0d5D2F2A4C1 c2E2b3F0d2A8B2e4D4A0b1 c2E4b7a1e0F1A0a3A2B1E2 c1d4e6f8F5a3D2E1A4b2B0d0',
    'c1a2D1B0D8F1E0d4 c1d7D1a2A6E0a0E4 c0d1F6f2B4d3E1f4 c1D2E6B3F6D0f8e2 c1D1E0E3F2a2D4B0 c2E2F4a8B7e7B0b3C0 c0d3e6F3d5D1F0a7C1 c0E5D2C4f4d4b6A8D4 c0e7C1A0a4F4A8F1D0 c2F4E7f6D3a4F1D0B5 c1B0D2B4e2C0a8E3F4 c0E1D1F4e7F1C2a4b5 c0D2E6F2D0f2e4f4B3 c2e0C4D0E4F4B5b4F2 c0D1C4B3e3f3C1d3E5 c0E1D6d1A8f7F3E3B4 c1E1F5d8D4A3D1e4B3 c0e3b4A3F4A0E2C7b1D0 c1E4f0f2E2F2D7F4a4D0 c1b0b7e3C3D2F4F2E2A2 c1e3b7d1A0F0B4D2F2A8 c0D3d4E5C3b2b0f4e4f2 c0d0C2A4e8E5f1f4a1d3 c1f2B4F2D5a0f4b4d2a4 c0D6f7b1E3a3b4e2A0B4 c1C3b3D2A6F0C0e3F4B0 c1C0A1f1d0F1f8a4D0F3d7 c1b4b6e2D2d5F4e0f3A5a4 c0E1A4E3F2f4a4f1C1d5a2 c0d2F3a2F1E2e7a4B0A8D1 c1D7d1f6A1C0E1F7a4E4D0 c2a1a4F3B7D0A0d2E2F1E4 c1B3A1b4a8D1C0E4d2E2B0 c1E1D2E8a4C0D0b0F6e0A2 c1B0B4D6a2E1F4f7F2A2A4a4 c1F5D2b6a2A3A1f4d4C3D4E1 c1E3D2e6A4f4f6d0F6a4E1D0 c0E2F4d2d0b6F2A0b4a8f7e3 c0e3D6f7a2F2E2b4B0F4a4C2',
    'c0D6f3F4F1e2C1B4 c1e3B3f3D6F4E2F1 c1e7F5E1b0e0a3A2C0 c1a0a2E2E0d6D1A6F2 c0F7d5f1a2d3A4a4E1f8 c1E6d0F6a0D4f4D0d2a4 c2E1D0d0F8A5a1a4d2E4 c2f0b4f2B2E4d2D0E2a1 c1C3E2b3a8b1d0D2e8A1 c2D8B1a0C0A8f4d1F7C4 c3a1d2F2f3B1F4D0b4f1 c0C2D7F3a1C4E1D0A0F1 c0f3a2b6F2C2C4D7F4E7a4 c1a2E7C8D8a0A4A2f4b0b2 c0C2e2b4F2e0f5D1C0E4F4 c3d2b0E3F6a3B2f4B4C1f2 c1b4C3D6B0B3e3d4F4f2a3 c1b5C8a0E7A2F7f3A4a2D6 c0F1E1F4A4e3b2e1B0a7C2 c0B0f3D2a4F2C0E3D0E1d5 c1E0b2D4E4A6D2F0A4a2B0 c1b7E2A5B0d1D2C4e3F0F2 c0F1E1d0a5f7b1A4F8C3D5 c2d4a4D0e1A7A0E1a1F4e3d2 c0C2F7b4B0a2b2B3E4e2a4f1 c2F2E2b4A4a1E4b0D0d6A2a4 c1b0e2A2a7d3a0E1e4F0b2A4 c0f4F0f1D2e3b6C7F2E1d0A0 c0F1a3b1e4e1D4a1A4b3C2E2 c0F4e2a3d1a5A3f3F0D6E1d4 c1B0E1a4D4d2F3E4F1d0C0D0 c1F2E4f2D7E1A1F4f0a4D0C0 c0E4a7A3C1B0f2d1b3E2F1f0 c2e2C0d7A2a4D0F2b0e0F4E4 c0B0F2b2E3b4A0C2e1A3a4a2 c0a6e7A4E6B4d1D2f2A0F6f4 c0A0B0D7B4a4E2F2F4d1a2f2E4 c0d7E1f6B3a3C0e2A4F6a0f4b0 c0d2a4f3B0F2A8b4e6a2F4D1E7 c0F7e2B3b4a2C1B0a4E2A0f6d2',
    'c2a4F8d3D0E1A0d5C0 c0E4d3C2a5b0a4A3e2 c1B0B8C0e7E2b3F1a8F3 c0d5B4D2F3b4e3C1a1D0 c0F6f0a8d3C0f4C2B3D1 c0F2a6d5C1A4F0E2e2e4 c0e7B8C2b1D1a3E1a1A0 c0a3C5F0D3d1e4D1F2A3 c0D1E3C7d0F8A4f3f1D3 c1D5f2E3a4e2F2B4f4E1 c0F2C4f3A0a3B4E7d6C0 c1E1a4e8D2f5A6C0F6C3f3 c1F6b3e4b5B3a4d2D4f1a6 c0B8A4b7E7F1F3C4f3C2a2 c0D2F0E0D0C1d5a1E2F7A0 c0D7D0F7E0f2a1C3A0E7C1 c0D0F1d5e2C1E0d3a1F3A0 c0E6b5a4d6F3f4e3C4D5F1 c2B0E5C4B2e8A7d2F2f0f4 c0E3a2D8F2D1B0C3E0F0C1 c2D8f5C0E4B2F1E2A7a4D0 c0a0f4B3C3F5D1D3C0E6e4 c0E5f4C3a6A4f2F2F0D2B8C1 c0C7f7A0A4D1F4E2b4a7D3F2 c0a3D1C7E1F2d3F0e3C0B0f1 c0E5D0D2f0d4f3e3C4C2A3B3 c1E3E1C0D4D0F6f4B0A7a4f5 c0A0d3a3F2e2E4a1F0b7A3C2 c3b1d3C2a4e2E4A2e0D0F1F8 c0f4d0f2D7B4A0a1a3b6F0E2 c1E5f3D3d4B3f1D1A2A4F5e4 c0A0f8B0F7a3d1D1b4C4E2A8 c2e4e2A1a4E6A4f2a0d6f4b1B4 c0f2e2D2f4a0e4E0F5B3a2d4C2 c1F4b8E3d1D2B0a8A3e2A1B4C0 c2a2A0f0E1a4F6d1f4D4A2d3e5 c1E4A5E2f2F4a4D0D7f0C0F1B0 c0a2e4a0e2f4F5C2A3d4D2B3E0 c0a7C3F7A4f8E2e3f1B0d0b2F0 c2e2a4E1F2a0A7C0f2b0e4f0D0',
  ], SLIDES = [0, 2, 3, 4, 5, 6, 8, 10, 12, 14, 17];
  /** reads such a line, turns the car park upside down by chance and gives the cars their colours */
  function park(text, n, moves, R) {
    const flip = R.chance(0.5), papers = ['yellow', 'green', 'blue', 'plum'], cars = [];
    for (const [a, b] of text.match(/../g)) {
      const up = a < 'a', line = 'abcdef'.indexOf(a.toLowerCase()), len = b > 4 ? 3 : 2, at = b > 4 ? b - 5 : +b, turn = (up ? 90 : 0) + (cars.length && R.chance(0.5) ? 180 : 0);
      const v = up ? { x: line, y: flip ? n - len - at : at, len, turn } : { x: at, y: flip ? n - 1 - line : line, len, turn }, beside = cars.filter((u) => fieldsOf(u).some(([x, y]) => fieldsOf(v).some(([k, l]) => Math.abs(x - k) + Math.abs(y - l) === 1))).map((u) => u.color);
      const free = papers.filter((q) => !beside.includes(q)); v.color = cars.length ? R.pick(free.length ? free : papers) : 'red'; cars.push(v);
    }
    return { n, moves, cars };
  }
  const upright = (v) => v.turn % 180 === 90, fieldsOf = (v) => range(v.len, (k) => (upright(v) ? [v.x, v.y + k] : [v.x + k, v.y]));
  /** all positions that can be reached, and how many moves each one is away from freedom. A position is written as one digit for every car: how far it is from the left or from the top */
  function everywhere(n, cars, first) {
    const list = [first], no = new Map([[first, 0]]), near = [], full = new Uint8Array(n * n), up = cars.map(upright);
    for (let k = 0; k < list.length; k++) {
      const at = list[k], mine = (near[k] = []); full.fill(0); cars.forEach((v, i) => { for (let j = 0; j < v.len; j++) full[up[i] ? (+at[i] + j) * n + v.x : v.y * n + +at[i] + j] = 1; });
      cars.forEach((v, i) => { for (const d of [-1, 1]) for (let q = +at[i] + d; ; q += d) { const e = d < 0 ? q : q + v.len - 1; if (e < 0 || e >= n || full[up[i] ? e * n + v.x : v.y * n + e]) break; const to = at.slice(0, i) + q + at.slice(i + 1); let t = no.get(to); if (t === undefined) { no.set(to, (t = list.length)); list.push(to); } mine.push(t); } });
    }
    const far = new Int16Array(list.length).fill(-1), queue = []; list.forEach((at, k) => { if (+at[0] === n - 2) { far[k] = 0; queue.push(k); } });
    for (const k of queue) for (const t of near[k]) if (far[t] < 0) { far[t] = far[k] + 1; queue.push(t); }
    return { list, no, near, far };
  }
  const PROVED = new Map();
  /** a car (2 fields) or a lorry (3), seen from above, c = one field; it lies around 0,0 and looks to the right */
  function vehicle(v, c) {
    const L = v.len * c - c * 0.14, B = c * 0.8, cut = (d, color) => PW.cut(d, color, PW.light(v.turn, { sx: c * 0.03, sy: c * 0.05 })), flat = (x, w, h, r, color) => PW.rect(x, -h / 2, w, h, r, color), lamps = [-1, 1].map((k) => PW.rect(L / 2 - c * 0.13, k * B * 0.32 - c * 0.08, c * 0.09, c * 0.16, c * 0.04, '#fff1bd'));
    const box = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
    if (v.len === 2) return [cut(box(-L / 2, -B / 2, L, B, c * 0.2), v.color), flat(-L * 0.36, L * 0.63, B * 0.8, c * 0.13, 'ink'), flat(-L * 0.26, L * 0.35, B * 0.84, c * 0.06, v.color), ...lamps, v.color === 'red' ? PW.shape('star', 'white', -L * 0.085, 0, c * 0.42, -v.turn, { flat: true }) : null];
    const cab = c * 0.72; return [cut(box(L / 2 - cab, -B / 2, cab, B, c * 0.17), v.color), flat(L / 2 - cab * 0.62, cab * 0.3, B * 0.8, c * 0.06, 'ink'), ...lamps, cut(box(-L / 2, -B / 2, L - cab - c * 0.07, B, c * 0.07), v.color), PW.line(range(3, (k) => `M${-L / 2 + ((L - cab - c * 0.07) * (k + 1)) / 4} ${-B * 0.36}V${B * 0.36}`).join(''), 'white', c * 0.045, { opacity: 0.45 })];
  }
  PW.kind({
    id: 'cars', area: 'plan', from: 5, name: 'Help the red car out', line: 'cars', test: '', trains: 'planning ahead, thinking backwards from the goal',
    icon: () => [PW.rect(6, 6, 88, 88, 8, 'shade'), PW.line('M94 34V8Q94 6 92 6H8Q6 6 6 8V92Q6 94 8 94H92Q94 94 94 92V64', 'grey', 6), g(31, 49, 1, 0, vehicle({ len: 2, turn: 0, color: 'red' }, 25)), g(70, 37, 1, 90, vehicle({ len: 2, turn: 90, color: 'blue' }, 25)), g(36, 78, 1, 0, vehicle({ len: 2, turn: 0, color: 'yellow' }, 25))],
    demo: (R) => park(R.pick(PARKS[1].split(' ').slice(0, 12)), 5, 2, R),
    make: (level, R) => park(R.pick(PARKS[level].split(' ')), level < 5 ? 5 : 6, SLIDES[level], R),
    /** drives through all positions once more, forwards, layer by layer, until the red car stands at the way out */
    check(p) {
      const { n, cars } = p, [red] = cars, name = JSON.stringify([n, cars.map((v) => [v.x, v.y, v.len, v.turn % 180])]); if (PROVED.has(name)) return PROVED.get(name) === p.moves ? '' : 'another number of moves';
      if (PARKS.some((l) => l && new Set(l.split(' ')).size < 25)) return 'too few car parks'; if (red.color !== 'red' || red.len !== 2 || upright(red) || cars.some((v, i) => i && !upright(v) && v.y === red.y)) return 'the red car is not right';
      const all = cars.flatMap(fieldsOf); if (new Set(all.map(String)).size !== all.length || all.some(([x, y]) => x < 0 || y < 0 || x >= n || y >= n)) return 'two cars in one place';
      const fixed = cars.map((v) => (upright(v) ? v.x : v.y)), step = cars.map((v) => (upright(v) ? n : 1)), base = cars.map((v, i) => (upright(v) ? fixed[i] : fixed[i] * n)), code = (q) => q.reduce((a, b) => a * 6 + b, 0), full = new Uint8Array(n * n);
      let layer = [cars.map((v) => (upright(v) ? v.y : v.x))], moves = 0; const seen = new Set([code(layer[0])]);
      while (layer.length && !layer.some((q) => q[0] === n - 2)) {
        const more = []; for (const q of layer) {
          full.fill(0); for (let i = 0; i < q.length; i++) for (let j = 0; j < cars[i].len; j++) full[base[i] + (q[i] + j) * step[i]] = 1;
          for (let i = 0; i < q.length; i++) { const go = (t) => { const r = q.slice(); r[i] = t; const k = code(r); if (!seen.has(k)) { seen.add(k); more.push(r); } }; for (let t = q[i] - 1; t >= 0 && !full[base[i] + t * step[i]]; t--) go(t); for (let t = q[i] + 1; t + cars[i].len <= n && !full[base[i] + (t + cars[i].len - 1) * step[i]]; t++) go(t); }
        }
        layer = more; moves++;
      }
      if (!layer.length) moves = -1; PROVED.set(name, moves); return moves < 0 ? 'the red car cannot get out' : moves === p.moves ? '' : `${moves} moves are enough`;
    },
    view(p, ui) {
      const svg = room(ui), { w: W, h: H } = svg, n = p.n, WALL = 0.18, OUT = ui.wide ? 2.25 : 0.42, c = Math.min(112, W / (n + OUT + WALL), H / (n + 2 * WALL)), t = c * WALL, x0 = (W - (n + OUT - WALL) * c) / 2, y0 = (H - n * c) / 2, x1 = x0 + n * c, y1 = y0 + n * c, gate = y0 + p.cars[0].y * c;
      // the ground with its fields, the way out with its arrows, and a low wall around it
      const wall = `M${x1 + t / 2} ${gate - t / 2}V${y0 - t / 2}H${x0 - t / 2}V${y1 + t / 2}H${x1 + t / 2}V${gate + c + t / 2}`, lines = range(n - 1, (i) => `M${x0 + (i + 1) * c} ${y0 + 6}V${y1 - 6}M${x0 + 6} ${y0 + (i + 1) * c}H${x1 - 6}`).join(''), arrow = (k) => `M${x1 + t + k * c * 0.34 + c * 0.02} ${gate + c * 0.3}l${c * 0.16} ${c * 0.2}l${-c * 0.16} ${c * 0.2}`;
      svg.append(PW.rect(x0 - 1, y0 - 1, n * c + 2, n * c + 2, 0, 'shade'), PW.rect(x1 - 1, gate, OUT * c + (ui.wide ? 0 : 8), c, 0, 'shade'), PW.line(lines, 'white', 3), PW.line(ui.wide ? arrow(0) + arrow(1) + arrow(2) : arrow(-0.15), 'grey', c * 0.07), g(1.6, 3, 1, 0, PW.line(wall, '#17323c', t, { opacity: 0.14 })), PW.line(wall, 'grey', t));
      let over = false, busy = 0, held = null, picked = null, map = null;
      const K = ui.anew(), cars = p.cars.map((v, i) => ({ ...v, up: upright(v), at: K.was ? K.was[i] : upright(v) ? v.y : v.x })), red = cars[0], spot = (v, at = v.at) => (v.up ? [x0 + (v.x + 0.5) * c, y0 + (at + v.len / 2) * c] : [x0 + (at + v.len / 2) * c, y0 + (v.y + 0.5) * c]);
      const place = (v, pos) => { v.pos = pos; const [x, y] = spot(v, pos); v.el.setAttribute('transform', PW.move(x, y, 1, v.turn)); }, state = () => cars.map((v) => v.at).join('');
      K.tell = () => cars.map((v) => v.at); K.busy = () => over || busy;
      /** how far a car can go to both sides */
      function free(v) {
        const full = new Set(cars.filter((u) => u !== v).flatMap((u) => range(u.len, (k) => (u.up ? `${u.x} ${u.at + k}` : `${u.at + k} ${u.y}`)))), empty = (q) => q >= 0 && q < n && !full.has(v.up ? `${v.x} ${q}` : `${q} ${v.y}`); let lo = v.at, hi = v.at;
        while (empty(lo - 1)) lo--; while (empty(hi + v.len)) hi++; return [lo, hi];
      }
      async function roll(v, to, ms = 150) { const from = v.pos, trip = (v.trip = (v.trip || 0) + 1); busy++; await ui.tween(ms, (k) => { if (trip === v.trip) place(v, PW.lerp(from, to, k)); }); busy--; return trip === v.trip; }
      /** the car stops in field `to`; at the way out the red car drives on by itself */
      function halt(v, to) { if (to !== v.at) ui.snd('step'); v.at = to; if (v === red && to === n - 2) leave(); else roll(v, to); }
      async function leave() { over = true; pick(null); ui.snd('take'); await roll(red, ui.wide ? n + 0.18 : n + 1.5, 1000); ui.done(ui.wide ? 900 : 500); }
      function pick(v) { if (picked) picked.el.classList.remove('picked'); picked = v; if (v) { v.el.classList.add('picked'); ui.snd('take'); } }
      cars.forEach((v) => {
        v.el = g(0, 0, 1, 0, g(0, 0, 1, 0, vehicle(v, c))); place(v, v.at); svg.append(v.el); ui.tap(v.el, () => { if (!over) pick(picked === v ? null : v); });
        ui.drag(v.el, {
          start(q) { if (over || held) return; pick(null); v.trip = (v.trip || 0) + 1; held = { v, from: v.up ? q.y : q.x, base: v.pos, far: 0, room: free(v) }; },
          move(q) {
            if (!held || held.v !== v) return; const d = (v.up ? q.y : q.x) - held.from, [lo, hi] = held.room; held.far = Math.max(held.far, Math.abs(d)); const more = v === red && hi === n - 2 ? 0.7 : 0;
            place(v, PW.clamp(held.base + d / c, lo, hi + more)); if (more && v.pos > hi + 0.4) { held = null; v.at = hi; leave(); }
          },
          end() {
            if (!held || held.v !== v) return; const { far, room: [lo, hi] } = held; held = null; if (far >= 5) { halt(v, PW.clamp(Math.round(v.pos), lo, hi)); return; }
            // only pressed: the car shows where it could go; the red car drives out when nothing is in its way
            place(v, v.at); if (v === red && hi === n - 2) { v.at = hi; leave(); return; } if (lo === hi) { ui.snd('tock'); ui.flash(v.el, 'oops'); return; } const trip = ++v.trip; busy++;
            ui.tween(520, (k) => { if (trip === v.trip) place(v, v.at + (hi > v.at && lo < v.at ? 0.16 * Math.sin(k * 2 * Math.PI) : (hi > v.at ? 0.2 : -0.2) * Math.sin(k * Math.PI))); }).then(() => { busy--; });
          },
        }, { now: true });
      });
      ui.arrows((dx, dy) => { if (!picked || over) return false; const v = picked, d = v.up ? dy : dx, [lo, hi] = free(v); if (!d) { pick(null); return false; } if (v.at + d < lo || v.at + d > hi) ui.snd('tock'); else halt(v, v.at + d); return true; });
      /** the next move on a shortest way: which car, and to which field */
      function best() { map = map || everywhere(n, cars, state()); const k = map.no.get(state()), to = map.list[map.near[k].find((q) => map.far[q] < map.far[k])], i = range(cars.length).find((j) => +to[j] !== cars[j].at); return { v: cars[i], to: +to[i] }; }
      return {
        next() { if (over || busy || held) return { wait: true }; const { v, to } = best(), [x, y] = spot(v), [a, b] = spot(v, to); return { drag: v.el, at: { x, y }, to: { x: a + (v === red && to === n - 2 ? c * 0.2 : 0), y: b } }; },
        clue(no) {
          if (over || busy || held) return false;
          if (no === 1) { const way = cars.filter((v) => v !== red && (v.up ? v.x > red.at && v.at <= red.y && v.at + v.len > red.y : false)); (way.length ? way : [red]).forEach((v) => ui.ring(v.el, { pad: 3, r: c * 0.22, ms: 3200 })); return true; }
          const { v, to } = best(), [x, y] = spot(v, to), w = v.len * c - 10, h = c - 10, e = PW.rect(x - (v.up ? h : w) / 2, y - (v.up ? w : h) / 2, v.up ? h : w, v.up ? w : h, c * 0.2, 'none', { stroke: 'ink', width: 3.5, dash: '9 8' }); e.setAttribute('pointer-events', 'none');
          ui.ring(v.el, { pad: 3, r: c * 0.22, ms: 3200 }); svg.append(e); ui.wait(3200).then(() => e.remove()); return true;
        },
      };
    },
  });

  /* ================================================================== the robot */
  /*
   * need: how many cards the shortest plan has; ways: at most so many shortest ways; bend: the way is so much longer than it would be without stones;
   * spare: more places than needed; rows: from level 8 on the row has frames: '1 3x2' = one place and then a frame with three places that is walked twice
   */
  const RSTEPS = [
    null, { w: 3, h: 3, need: 2, stones: [1, 2], spare: 1, ways: 2 }, { w: 3, h: 3, need: 3, stones: [1, 2], spare: 2, ways: 2 }, { w: 4, h: 3, need: 4, stones: [2, 3], spare: 2, ways: 2 }, { w: 4, h: 4, need: 5, stones: [3, 5], spare: 2, ways: 2 }, { w: 5, h: 4, need: 6, stones: [4, 6], spare: 2, ways: 2, bend: 2 },
    { w: 5, h: 5, need: 7, stones: [5, 8], drops: 1, spare: 1, ways: 2 }, { w: 5, h: 5, need: 9, stones: [6, 9], drops: 2, spare: 1, ways: 2 }, { w: 5, h: 5, rows: ['1 3x2', '3x2 1', '1 2x3', '2x3 1'], stones: [6, 10], drops: 0 },
    { w: 6, h: 5, rows: ['1 2x3 1', '1 3x2 1', '2 2x3', '2x3 2', '2 3x2', '3x2 2'], stones: [7, 11], drops: 1 }, { w: 6, h: 6, rows: ['2x2 1 2x3', '2x3 1 2x2', '2x3 3x2', '3x2 2x3', '3x2 1 2x2', '2x2 1 3x2'], stones: [9, 14], drops: 1 },
  ];
  const WALK = [[0, -1], [1, 0], [0, 1], [-1, 0]];                          // the four arrows: up, right, down, left
  /** the field to the side of `at` in direction d; -1 when a stone or the edge is in the way */
  const beside = (p, at, d) => { const x = (at % p.w) + WALK[d][0], y = Math.floor(at / p.w) + WALK[d][1], to = y * p.w + x; return x < 0 || y < 0 || x >= p.w || y >= p.h || p.stones.includes(to) ? -1 : to; };
  /** the robot walks some cards from a place; got = which drops it has (as bits). null = it bumps */
  function follow(p, at, got, cards, times) {
    const all = (1 << p.drops.length) - 1;
    for (let k = 0; k < times; k++) for (const c of cards) if (c !== null) { at = beside(p, at, c); if (at < 0) return null; const d = p.drops.indexOf(at); if (d >= 0) got |= 1 << d; if (at === p.to && got === all) return { at, got, there: true }; }
    return { at, got };
  }
  /** the whole plan step by step: which card, from where to where, in which frame and round */
  function walk(p, cards) {
    const way = [], all = (1 << p.drops.length) - 1; let at = p.from, got = 0, first = 0;
    for (const [box, { n, times }] of p.row.entries()) {
      for (let round = 0; round < times; round++) for (let i = first; i < first + n; i++) if (cards[i] !== null) { const to = beside(p, at, cards[i]), drop = p.drops.indexOf(to); way.push({ i, box, round, from: at, to, drop }); if (to < 0) return { way, ok: false }; at = to; if (drop >= 0) got |= 1 << drop; if (at === p.to && got === all) return { way, ok: true }; }
      first += n;
    }
    return { way, ok: false };
  }
  /** the shortest way without any frames, and how many such ways there are */
  function shortest(p) {
    const all = (1 << p.drops.length) - 1; let layer = new Map([[p.from * 8, 1]]); const seen = new Set(layer.keys());
    for (let moves = 0; layer.size; moves++) {
      if (layer.has(p.to * 8 + all)) return { moves, ways: layer.get(p.to * 8 + all) };
      const more = new Map(); for (const [k, n] of layer) for (const d of range(4)) { const to = beside(p, k >> 3, d); if (to < 0) continue; const i = p.drops.indexOf(to), q = to * 8 + ((k & 7) | (i < 0 ? 0 : 1 << i)); if (!seen.has(q)) more.set(q, (more.get(q) || 0) + n); } for (const k of more.keys()) seen.add(k); layer = more;
    }
    return { moves: Infinity, ways: 0 };
  }
  /**
   * The plan that works and is nearest to the cards that lie there already (null = empty place). Place by place, a frame at once: for every field where the robot
   * could be by then, the cheapest cards that bring it there; taking a card away and laying one cost 1 each.
   */
  function mend(p, cards) {
    let layer = new Map([[p.from * 8, { cost: 0, plan: [] }]]), best = null, first = 0; const fill = (n) => (n ? fill(n - 1).flatMap((l) => [null, 0, 1, 2, 3].map((c) => [...l, c])) : [[]]);
    for (const { n, times } of p.row.flatMap((b) => (b.times > 1 ? [b] : range(b.n, () => ({ n: 1, times: 1 }))))) {
      const more = new Map(), now = cards.slice(first, first + n);
      for (const l of fill(n)) {
        let price = 0; l.forEach((c, i) => { if (c !== now[i]) price += (c !== null) + (now[i] !== null); if (c !== null) price += (first + i) * 0.001; });
        for (const [k, { cost, plan }] of layer) {
          if (best && cost + price >= best.cost) continue; const q = follow(p, k >> 3, k & 7, l, times); if (!q) continue; const to = { cost: cost + price, plan: [...plan, ...l] };
          if (q.there) best = { cost: to.cost, plan: [...to.plan, ...cards.slice(first + n)] }; else { const key = q.at * 8 + q.got; if (!more.has(key) || more.get(key).cost > to.cost) more.set(key, to); }
        }
      }
      layer = more; first += n;
    }
    return best && best.plan;
  }
  const FLOWERS = ['tulip', 'sunflower', 'hibiscus', 'cherry-blossom', 'rose'], FRESH = ['wilted-flower', 'rose'];
  const garden = (L, R) => PW.until(() => {
    const { w, h } = L, n = w * h; let p;
    if (L.rows) {
      // first the plan and the walk, then stones beside it
      const row = R.pick(L.rows).split(' ').map((q) => ({ n: +q[0], times: +(q[2] || 1) })), cards = row.flatMap((b) => range(b.n, () => R.int(0, 3))), need = cards.length; let first = 0;
      for (const b of row) { if (b.times > 1 && new Set(cards.slice(first, first + b.n)).size < 2) return null; first += b.n; }
      const path = [[0, 0]]; first = 0; for (const b of row) { for (let k = 0; k < b.times; k++) for (const d of cards.slice(first, first + b.n)) { const [x, y] = path[path.length - 1]; path.push([x + WALK[d][0], y + WALK[d][1]]); } first += b.n; }
      const [x0, y0, x1, y1] = [Math.min, Math.max].flatMap((f) => [0, 1].map((k) => f(...path.map((q) => q[k])))); if (x1 - x0 >= w || y1 - y0 >= h || new Set(path.map(String)).size < path.length) return null;
      const dx = R.int(-x0, w - 1 - x1), dy = R.int(-y0, h - 1 - y1), trail = path.map(([x, y]) => (y + dy) * w + x + dx); p = { w, h, from: trail[0], to: -1, stones: [], drops: [], row, need };
      p.to = trail.pop(); p.drops = R.sample(trail.slice(2), L.drops); p.stones = R.sample(range(n).filter((i) => i !== p.to && !trail.includes(i)), R.int(...L.stones));
      // every place is needed, and there are hardly any other plans
      const plain = shortest(p); if (plain.moves <= need || p.drops.some((d) => shortest({ ...p, drops: p.drops.filter((q) => q !== d) }).moves > plain.moves - 1)) return null;
      let good = 0; const tries = (l) => { if (good > 1) return; if (l.length < need) { for (const c of [0, 1, 2, 3, null]) tries([...l, c]); return; } if (walk(p, l).ok) good += l.includes(null) ? 9 : 1; }; tries([]); if (good !== 1) return null;
    } else {
      const free = R.shuffle(range(n)), stones = R.int(...L.stones), [from, to] = free; p = { w, h, from, to, stones: free.slice(2, 2 + stones), drops: free.slice(2 + stones, 2 + stones + (L.drops || 0)), row: [{ n: L.need + L.spare, times: 1 }], need: L.need };
      const { moves, ways } = shortest(p); if (moves !== L.need || ways > L.ways) return null;
      if (L.bend && Math.abs((from % w) - (to % w)) + Math.abs(Math.floor(from / w) - Math.floor(to / w)) > moves - L.bend) return null;
      if (p.drops.some((d) => shortest({ ...p, drops: p.drops.filter((q) => q !== d) }).moves > moves - 2)) return null;
    }
    p.stones.sort((a, b) => a - b); p.water = !p.drops.length && R.chance(0.4); p.flower = p.drops.length ? FRESH[0] : R.pick(FLOWERS); return p;
  });
  PW.kind({
    id: 'robot', area: 'plan', chapter: PW.since(6, 8), from: 5, name: 'Show the robot the way', line: 'robot', test: '', trains: 'planning step by step, finding what went wrong and mending it; the beginning of programming',
    icon: () => [PW.pic('robot', 32, 38, 56), PW.pic('tulip', 76, 34, 34), ...[90, 90, 0].map((t, i) => g(20 + i * 30, 82, 1, 0, PW.rect(-13, -13, 26, 26, 6, 'white', { stroke: 'line', width: 2 }), PW.shape('arrow', 'blue', 0, 0, 19, t, { flat: true })))],
    make: (level, R) => garden(RSTEPS[level], R),
    // small gardens for the hand: 6 = first fetch the water, 8 = two cards in a frame that is walked twice
    demo: (R, chapter) => garden({ 6: { w: 3, h: 3, need: 4, stones: [1, 2], drops: 1, spare: 1, ways: 1 }, 8: { w: 3, h: 3, rows: ['2x2'], stones: [2, 3], drops: 0 } }[chapter] || RSTEPS[1], R),
    /** looks for the plan with the fewest cards in another way (place by place) and walks it */
    check(p) {
      const places = p.row.reduce((a, b) => a + b.n, 0), all = [p.from, p.to, ...p.stones, ...p.drops]; if (new Set(all).size < all.length || all.some((i) => i < 0 || i >= p.w * p.h)) return 'two things on one field';
      const plan = mend(p, Array(places).fill(null)); if (!plan) return 'no plan fits into the row'; if (!walk(p, plan).ok) return 'the plan does not work'; const cards = plan.filter((c) => c !== null).length; if (cards !== p.need) return `${cards} cards are enough`;
      return p.row.some((b) => b.times > 1) && shortest(p).moves <= places ? 'the frames are not needed' : '';
    },
    view(p, ui) {
      const wide = ui.wide, places = p.row.reduce((a, b) => a + b.n, 0), framed = p.row.some((b) => b.times > 1), G = 8, EDGE = framed ? 9 : 0, TRAY = 9;
      /* the row of places: broken into lines when it is too long, a frame stays in one piece. q = the size of a card */
      function line(q, most) {
        const slots = [], boxes = [], parts = p.row.flatMap((b, k) => (b.times > 1 ? [{ k, n: b.n, w: b.n * (q + G) - G + 2 * EDGE + q * 0.74 }] : range(b.n, () => ({ n: 1, w: q })))), long = parts.reduce((a, b) => a + b.w + G, -G), per = framed ? most : Math.ceil(places / Math.ceil(long / most)) * (q + G) - G + 1; let x = 0, y = 0, w = 0;
        for (const b of parts) { if (x && x + b.w > per) { x = 0; y += q + 2 * EDGE + G; } if (b.k !== undefined) boxes[b.k] = { x, y, w: b.w, h: q + 2 * EDGE }; range(b.n, (i) => slots.push([x + (b.k !== undefined ? EDGE : 0) + i * (q + G) + q / 2, y + EDGE + q / 2])); x += b.w; w = Math.max(w, x); x += G; }
        return { slots, boxes, w, h: y + q + 2 * EDGE };
      }
      /* the arrows lie like on a keyboard, the round button starts the robot */
      const key = (q) => q * 1.1, padW = (q) => 3 * key(q) + 2 * G + q * 0.45 + key(q) * 1.5, padH = (q) => 2 * key(q) + G, fw = (c) => p.w * c + 2 * TRAY, fh = (c) => p.h * c + 2 * TRAY;
      const { W, H, between, c, q, row } = ui.fitted((W, H) => {
        const between = PW.clamp(Math.min(W, H) * 0.05, 14, 44), least = Math.min(W, H) < 480 ? 48 : 70, beside = (c) => (wide ? W - fw(c) - between : W);
        const fits = (c, q) => { const most = beside(c), r = line(q, most); return padW(q) <= most && r.w <= most && (wide ? Math.max(fh(c), r.h + between + padH(q)) <= H : fh(c) + r.h + padH(q) + 2 * between <= H && fw(c) <= W); };
        // a row with frames is easier to read in one line, so the field may be a little smaller
        const single = (k, z) => fits(k, z) && line(z, beside(k)).h < z * 1.6, most = biggest(wide ? 150 : 112, 36, (k) => fits(k, least)), less = framed && biggest(most, Math.max(36, Math.floor(most * 0.74)), (k) => single(k, least)), c = less || most;
        if (!c) return null; const q = biggest(84, 40, (k) => (less ? single : fits)(c, k)); return { between, c, q, row: line(q, beside(c)) };
      }), svg = ui.stage(W, H), sw = Math.max(row.w, padW(q)), total = fh(c) + row.h + padH(q) + 2 * between;
      const fx = wide ? (W - fw(c) - between - sw) / 2 : (W - fw(c)) / 2, fy = wide ? (H - fh(c)) / 2 : (H - total) / 2, rx = wide ? fx + fw(c) + between + (sw - row.w) / 2 : (W - row.w) / 2, gap = wide ? Math.min(between * 1.6, H - row.h - padH(q)) : between, ry = wide ? (H - row.h - gap - padH(q)) / 2 : fy + fh(c) + gap, px = wide ? fx + fw(c) + between + (sw - padW(q)) / 2 : (W - padW(q)) / 2, py = ry + row.h + gap;
      const at = (i) => [fx + TRAY + ((i % p.w) + 0.5) * c, fy + TRAY + (Math.floor(i / p.w) + 0.5) * c];

      /* the field */
      svg.append(PW.rect(fx, fy, fw(c), fh(c), 14, 'shade')); for (let i = 0; i < p.w * p.h; i++) { const [x, y] = at(i), wet = p.water && p.stones.includes(i); svg.append(PW.rect(x - c / 2 + 2.5, y - c / 2 + 2.5, c - 5, c - 5, c * 0.12, wet ? 'sky' : 'white')); if (wet) svg.append(PW.line([-0.14, 0.12].map((k) => `M${x - c * 0.26} ${y + k * c}q${c * 0.13} ${-c * 0.11} ${c * 0.26} 0t${c * 0.26} 0`).join(''), 'white', c * 0.05)); }
      if (!p.water) p.stones.forEach((i) => svg.append(PW.pic('rock', ...at(i), c * 0.76)));
      const [hx, hy] = at(p.from), trail = PW.line('', 'grey', 4.5, { dash: '0.1 11' }), drops = p.drops.map((i) => g(...at(i), 1, 0, PW.pic('droplet', 0, 0, c * 0.52))), flower = g(...at(p.to), 1, 0, PW.pic(p.flower, 0, 0, c * 0.74)), fresh = p.flower === FRESH[0] ? g(...at(p.to), 1, 0, PW.pic(FRESH[1], 0, 0, c * 0.74)) : null, robot = g(hx, hy, 1, 0, PW.pic('robot', 0, 0, c * 0.78));
      if (fresh) fresh.setAttribute('opacity', 0); svg.append(s('circle', { cx: hx, cy: hy, r: c * 0.41, fill: PW.TINT.shade }), trail, ...drops, flower, ...(fresh ? [fresh] : []), robot);

      /* the row */
      const frames = p.row.map((b, k) => {
        if (b.times < 2) return null; const { x, y, w, h } = row.boxes[k], cx = rx + x + w - EDGE - q * 0.3, cy = ry + y + h / 2, r = q * 0.27, n = PW.text(b.times, cx, cy, q * 0.36, 'white');
        // an arrow that goes round, and in it how many times
        const round = `M${cx + r * Math.cos(-0.5)} ${cy + r * Math.sin(-0.5)}A${r} ${r} 0 1 1 ${cx + r * Math.cos(-1.35)} ${cy + r * Math.sin(-1.35)}l${-q * 0.07} ${-q * 0.07}m${q * 0.07} ${q * 0.07}l${-q * 0.085} ${q * 0.05}`;
        svg.append(PW.rect(rx + x + 2, ry + y + 2, w - 4, h - 4, 15, '#e7e0e8', { stroke: 'plum', width: 4 }), s('circle', { cx, cy, r: q * 0.21, fill: PW.COLORS.plum }), PW.line(round, 'plum', q * 0.045), n); return { n, times: b.times };
      });
      const cards = Array(places).fill(null), art = (d, k = q) => [PW.rect(-k / 2 + 1, -k / 2 + 3.5, k, k, k * 0.16, '#17323c', { opacity: 0.15 }), PW.rect(-k / 2, -k / 2, k, k, k * 0.16, 'white', { stroke: 'line', width: 2 }), PW.shape('arrow', 'blue', 0, 0, k * 0.66, d * 90, { flat: true })];
      let chosen = null, running = false, over = false, plan = null, bad = null;
      const next = () => (chosen !== null ? chosen : cards.indexOf(null)), within = (x, y) => p.row.some((b, k) => { const o = row.boxes[k]; return b.times > 1 && y > o.y && y < o.y + o.h && x > o.x && x < o.x + o.w; });
      const slots = row.slots.map(([x, y], i) => {
        const hole = PW.rect(-q / 2 + 2, -q / 2 + 2, q - 4, q - 4, q * 0.15, framed && within(x, y) ? '#f6f3f6' : '#fafbf9', { stroke: 'grey', width: 3, dash: '8 7' }), e = g(rx + x, ry + y, 1, 0, hole); svg.append(e); ui.tap(e, () => press(i));
        ui.drag(e, { start: (a) => { if (cards[i] === null || running) return; const d = cards[i]; set(i, null); choose(null); lift(d, a); }, move: carry, end: lay }); return { i, e, hole, x: rx + x, y: ry + y, card: null };
      });
      const pad = range(4, (d) => { const b = key(q), [cx, cy] = [[1, 0], [2, 1], [1, 1], [0, 1]][d], e = g(px + cx * (b + G) + b / 2, py + cy * (b + G) + b / 2, 1, 0, art(d, b)); svg.append(e); ui.tap(e, () => add(d)); ui.drag(e, { start: (a) => { if (!running) lift(d, a); }, move: carry, end: lay }); return e; });
      const gr = key(q) * 0.75, go = g(px + padW(q) - gr, py + padH(q) / 2, 1, 0, PW.cut(`M${gr} 0A${gr} ${gr} 0 1 1 ${-gr} 0A${gr} ${gr} 0 1 1 ${gr} 0Z`, 'green'), s('path', { d: `M${-gr * 0.28} ${-gr * 0.42}L${gr * 0.46} 0L${-gr * 0.28} ${gr * 0.42}Z`, fill: '#fff', stroke: '#fff', 'stroke-width': gr * 0.16, 'stroke-linejoin': 'round' })); svg.append(go); ui.tap(go, start);
      const above = g(); above.setAttribute('pointer-events', 'none'); svg.append(above);

      function look() { const n = running || over ? -1 : next(); slots.forEach((o) => { o.hole.setAttribute('stroke', o.i === n ? HALO : PW.TINT.grey); o.hole.setAttribute('stroke-dasharray', o.i === n ? 'none' : '8 7'); }); go.setAttribute('opacity', cards.some((d) => d !== null) ? 1 : 0.35); }
      const choose = (i) => { chosen = i; look(); };
      /** lays a card into a place or takes it away; the plan has changed, so the traces of the last walk go */
      function set(i, d) { const o = slots[i]; o.card?.remove(); o.card = d === null ? null : g(0, 0, 1, 0, art(d)); if (o.card) o.e.append(o.card); cards[i] = d; plan = null; trail.setAttribute('d', ''); light(null); }
      function light(i, color = HALO) { if (bad !== null) slots[bad].card?.children[1].setAttribute('stroke', PW.TINT.line), slots[bad].card?.children[1].setAttribute('stroke-width', 2); bad = i; if (i !== null) { const r = slots[i].card.children[1]; r.setAttribute('stroke', color); r.setAttribute('stroke-width', 6); } }
      function add(d) { if (running || over) return; const i = next(); if (i < 0) { ui.snd('tock'); ui.flash(pad[d], 'oops'); return; } set(i, d); ui.snd('put'); choose(null); }
      function press(i) { if (running || over) return; if (cards[i] !== null) { set(i, null); ui.snd('take'); choose(i); } else { ui.snd('take'); choose(chosen === i ? null : i); } }
      let ghost = null; const under = (a) => { let best = -1, far = q * 0.8; slots.forEach((o) => { const e = Math.hypot(a.x - o.x, a.y - o.y); if (e < far) { far = e; best = o.i; } }); return best; };
      function lift(d, a) { ghost?.e.remove(); ghost = { d, e: g(a.x, a.y, 1.06, 0, art(d)) }; above.append(ghost.e); ui.snd('take'); }
      function carry(a) { if (!ghost) return; ghost.e.setAttribute('transform', PW.move(a.x, a.y, 1.06)); const i = under(a); slots.forEach((o) => o.hole.setAttribute('stroke', o.i === i ? HALO : PW.TINT.grey)); }
      function lay(a) { if (!ghost) return; const { d, e } = ghost, i = a ? under(a) : -1; ghost = null; e.remove(); if (i >= 0) set(i, d); ui.snd('put'); choose(null); }
      ui.arrows((dx, dy) => { add(WALK.findIndex(([x, y]) => x === dx && y === dy)); if (document.activeElement !== go) go.focus(); return true; });
      ui.keys((k) => { if (k !== 'BACK' || running || over) return; const i = chosen !== null && cards[chosen] !== null ? chosen : cards.map((d) => d !== null).lastIndexOf(true); if (i >= 0) { set(i, null); ui.snd('take'); choose(null); } });

      async function start() {
        if (running || over) return; if (cards.every((d) => d === null)) { ui.flash(slots[next()].e, 'yes'); return; }
        running = true; ui.lock(true); choose(null); light(null); const { way, ok } = walk(p, cards), points = [at(p.from)], draw = (x, y) => trail.setAttribute('d', 'M' + [...points, [x, y]].map((a) => a.join(' ')).join('L')); await ui.wait(160);
        for (const [k, { i, box, round, from, to, drop }] of way.entries()) {
          light(i); if (frames[box]) frames[box].n.textContent = frames[box].times - round; const [x, y] = at(from), last = ok && k === way.length - 1;
          if (to < 0) { const [dx, dy] = WALK[cards[i]]; await ui.tween(170, (t) => robot.setAttribute('transform', PW.move(x + dx * c * 0.2 * t, y + dy * c * 0.2 * t))); ui.wrong(slots[i].card); await ui.tween(240, (t) => robot.setAttribute('transform', PW.move(x + dx * c * 0.2 * (1 - t), y + dy * c * 0.2 * (1 - t)))); await ui.wait(900); return home(i); }
          const [a, b] = at(to), [u, v] = last ? [a - c * 0.15, b + c * 0.07] : [a, b]; ui.snd('step');
          await ui.tween(340, (t) => { const e = PW.lerp(x, u, t), f = PW.lerp(y, v, t); robot.setAttribute('transform', PW.move(e, f - Math.sin(Math.PI * t) * c * 0.07, last ? PW.lerp(1, 0.84, t) : 1)); draw(PW.lerp(x, a, t), PW.lerp(y, b, t)); if (last) for (const q of [flower, fresh]) q?.setAttribute('transform', PW.move(PW.lerp(a, a + c * 0.22, t), PW.lerp(b, b - c * 0.12, t), PW.lerp(1, 0.78, t))); }); points.push([a, b]);
          if (drop >= 0 && !drops[drop].got) { drops[drop].got = true; ui.snd('note', 4); await ui.tween(200, (t) => drops[drop].setAttribute('opacity', 1 - t)); }
        }
        if (ok) { over = true; if (fresh) await ui.tween(500, (t) => { fresh.setAttribute('opacity', t); flower.setAttribute('opacity', 1 - t); }); light(null); frames.forEach((f) => { if (f) f.n.textContent = f.times; }); ui.lock(false); look(); ui.done(1100); return; }
        // the plan is at its end, but the robot is not where it should be: what is missing?
        light(null); const lost = drops.findIndex((d) => !d.got), end = way.length ? way[way.length - 1].to : p.from; ui.wrong(end === p.to && lost >= 0 ? drops[lost] : flower); await ui.wait(1000); return home(null);
      }
      /** the robot goes back to its place; the cards and the dotted trace stay, so that the plan can be mended */
      async function home(i) {
        const [, x, y] = robot.getAttribute('transform').match(/([-\d.]+) ([-\d.]+)/).map(Number); await ui.tween(420, (t) => { robot.setAttribute('transform', PW.move(PW.lerp(x, hx, t), PW.lerp(y, hy, t))); drops.forEach((d) => { if (d.got) d.setAttribute('opacity', t); }); });
        drops.forEach((d) => { d.got = false; }); frames.forEach((f) => { if (f) f.n.textContent = f.times; }); running = false; ui.lock(false); look(); light(i);
      }
      const K = ui.anew(); K.tell = () => cards; K.busy = () => running || over; if (K.was) K.was.forEach((d, i) => { if (d !== null) set(i, d); });
      look();
      const wanted = () => (plan = plan || mend(p, cards));
      return {
        next() {
          if (running || over || ghost) return { wait: true }; const t = wanted(), i = range(places).find((k) => t[k] !== cards[k]); if (i === undefined) return { tap: go };
          return cards[i] !== null ? { tap: slots[i].e } : next() === i ? { tap: pad[t[i]] } : { tap: slots[i].e };
        },
        clue(n) {
          if (running || over) return false; const t = wanted(), wrong = range(places).filter((k) => cards[k] !== null && cards[k] !== t[k]);
          if (n === 1) {
            // a way that leads there; the parts that a frame walks have the colour of the frame, and a point shows where each round begins
            const e = g(); for (const { box, round, i, from, to } of walk(p, t).way) { const [x, y] = at(from), [a, b] = at(to), f = frames[box], first = f && walk(p, t).way.find((o) => o.box === box && o.round === round).i === i; e.append(PW.line(`M${x} ${y}L${a} ${b}`, f ? 'plum' : HALO, 6, { dash: '0.1 12' })); if (first) e.append(s('circle', { cx: x, cy: y, r: 7, fill: PW.COLORS.plum })); }
            e.setAttribute('pointer-events', 'none'); svg.insertBefore(e, robot); ui.ring([flower], { pad: 2, ms: 3600 }); ui.wait(3600).then(() => e.remove()); return true;
          }
          if (wrong.length) { wrong.forEach((k) => set(k, null)); ui.snd('take'); choose(null); return true; }
          const i = range(places).find((k) => t[k] !== cards[k]); ui.ring(i === undefined ? go : pad[t[i]], { pad: 4, ms: 3200 }); if (i !== undefined) { choose(i); } return true;
        },
      };
    },
  });

  /* ================================================================== the maze */
  /* way: how long the right way is; forks: how many places on it have a wrong way too (one that is at least two fields long) */
  const MSTEPS = [
    null, { w: 4, h: 4, way: [5, 8], forks: 1 }, { w: 5, h: 4, way: [7, 11], forks: 2 }, { w: 6, h: 5, way: [10, 16], forks: 3 }, { w: 7, h: 5, way: [12, 20], forks: 4 }, { w: 8, h: 6, way: [16, 26], forks: 5 },
    { w: 9, h: 6, way: [19, 30], forks: 6 }, { w: 10, h: 7, way: [24, 38], forks: 7 }, { w: 11, h: 8, way: [30, 46], forks: 9 }, { w: 12, h: 8, way: [34, 52], forks: 10 }, { w: 13, h: 9, way: [42, 64], forks: 12 },
  ];
  const HUNGRY = [['mouse', 'cheese-wedge'], ['mouse', 'cheese-wedge'], ['rabbit', 'carrot'], ['monkey', 'banana'], ['honeybee', 'sunflower'], ['penguin', 'fish'], ['bear', 'honey-pot'], ['hedgehog', 'red-apple'], ['chipmunk', 'chestnut'], ['cat', 'fish']];
  /* doors: one digit for every field: 1 = open to the right, 2 = open downwards, 3 = both */
  const open = (p, a, d) => { const to = beside({ w: p.w, h: p.h, stones: [] }, a, d); return to >= 0 && +p.doors[Math.min(a, to)] & (d % 2 ? 1 : 2) ? to : -1; };
  /** seen from the start: for every field the one before it, how far away it is, and all fields in the order in which they are reached */
  function paths(p) { const before = Array(p.w * p.h).fill(-1), far = Array(p.w * p.h).fill(-1), list = [p.from]; far[p.from] = 0; for (const a of list) for (const d of range(4)) { const b = open(p, a, d); if (b >= 0 && far[b] < 0) { far[b] = far[a] + 1; before[b] = a; list.push(b); } } return { before, far, list }; }
  const back = (before, a) => { const l = [a]; while (before[l[0]] >= 0) l.unshift(before[l[0]]); return l; };
  /** the wrong ways: for every field beside the right way, all fields that lie behind it */
  function traps(p, { before, list }) { const right = new Set(back(before, p.to)), at = {}, out = []; for (const a of list) { if (right.has(a)) continue; if (right.has(before[a])) { at[a] = out.length; out.push([a]); } else { at[a] = at[before[a]]; out[at[a]].push(a); } } return out; }
  PW.kind({
    id: 'maze', area: 'plan', from: 4, name: 'Find the way', line: 'maze', test: 'Mazes', trains: 'looking ahead, trying another way, guiding the finger carefully',
    icon: () => [PW.rect(8, 8, 84, 84, 6, 'white'), PW.line('M14 8H86Q92 8 92 14V86Q92 92 86 92H14Q8 92 8 86V14Q8 8 14 8ZM8 36H36M36 92V64H64V36', 'ink', 6), PW.line('M22 78V50H50V22H78', 'blue', 7), PW.pic('mouse', 22, 77, 27), PW.pic('cheese-wedge', 78, 22, 22)],
    make: (level, R) => PW.until(() => {
      const L = MSTEPS[level], { w, h } = L, n = w * h, doors = Array(n).fill(0), seen = new Set([R.int(0, n - 1)]), list = [...seen], p = { w, h };
      // digging: mostly on from the last field, now and then from an older one, so that there are long corridors and many forks
      while (list.length) { const k = R.chance(0.25) ? R.int(0, list.length - 1) : list.length - 1, a = list[k], free = range(4).map((d) => [d, beside({ w, h, stones: [] }, a, d)]).filter(([, b]) => b >= 0 && !seen.has(b)); if (!free.length) { list.splice(k, 1); continue; } const [d, b] = R.pick(free); doors[Math.min(a, b)] |= d % 2 ? 1 : 2; seen.add(b); list.push(b); }
      p.doors = doors.join(''); const rim = R.shuffle(range(n).filter((i) => i % w === 0 || i % w === w - 1 || i < w || i >= n - w)), end = (i) => range(4).filter((d) => open(p, i, d) >= 0).length === 1, apart = (a, b) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
      for (const from of rim.slice(0, 8)) {
        p.from = from; const t = paths(p); p.to = rim.find((i) => t.far[i] >= L.way[0] && t.far[i] <= L.way[1] && end(i) && apart(i, from) >= (w + h) / 2 - 1);
        if (p.to !== undefined && traps(p, t).filter((q) => q.length > 1).length >= L.forks) { [p.who, p.food] = R.pick(HUNGRY); return p; }
      }
      return null;
    }),
    /** joins the fields door by door: when a door joins two fields that hang together already, there are two ways; when something stays alone, there may be none */
    check(p) {
      const n = p.w * p.h, group = range(n), root = (i) => (group[i] === i ? i : root(group[i])); let doors = 0;
      for (let i = 0; i < n; i++) for (const [bit, to] of [[1, i + 1], [2, i + p.w]]) if (+p.doors[i] & bit) { if (bit === 1 ? to % p.w === 0 : to >= n) return 'a door in the outer wall'; const a = root(i), b = root(to); if (a === b) return 'there are two ways'; group[a] = b; doors++; }
      return doors !== n - 1 || root(p.from) !== root(p.to) ? 'a field cannot be reached' : p.from === p.to ? 'nothing to do' : '';
    },
    view(p, ui) {
      const svg = room(ui), { w: W, h: H } = svg, turned = !ui.wide && p.w > p.h, gw = turned ? p.h : p.w, gh = turned ? p.w : p.h, t = paths(p), wayTo = (a) => back(t.before, a);
      const c = Math.min(124, (W - 6) / (gw + 0.1), (H - 6) / (gh + 0.1)), WALL = PW.clamp(c * 0.13, 5, 10), x0 = (W - gw * c) / 2, y0 = (H - gh * c) / 2, xy = (i) => (turned ? [Math.floor(i / p.w), i % p.w] : [i % p.w, Math.floor(i / p.w)]), mid = (i) => { const [x, y] = xy(i); return [x0 + (x + 0.5) * c, y0 + (y + 0.5) * c]; };
      const cell = (q) => { const x = Math.floor((q.x - x0) / c), y = Math.floor((q.y - y0) / c); return x < 0 || y < 0 || x >= gw || y >= gh ? -1 : turned ? x * p.w + y : y * p.w + x; };
      // a wall stands between two fields when there is no door
      const d = [`M${x0} ${y0}H${x0 + gw * c}V${y0 + gh * c}H${x0}Z`]; for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = turned ? x * p.w + y : y * p.w + x, right = +p.doors[i] & (turned ? 2 : 1), down = +p.doors[i] & (turned ? 1 : 2); if (x < gw - 1 && !right) d.push(`M${x0 + (x + 1) * c} ${y0 + y * c}v${c}`); if (y < gh - 1 && !down) d.push(`M${x0 + x * c} ${y0 + (y + 1) * c}h${c}`); }
      const ground = PW.rect(x0, y0, gw * c, gh * c, 4, 'white'), shut = g(), line = PW.line('', 'blue', c * 0.2), food = g(...mid(p.to), 1, 0, PW.pic(p.food, 0, 0, c * 0.62)), who = g(...mid(p.from), 1, 0, PW.pic(p.who, 0, 0, c * 0.74)), area = PW.rect(x0 - WALL, y0 - WALL, gw * c + 2 * WALL, gh * c + 2 * WALL, 0, 'transparent');
      svg.append(ground, shut, line, g(1.4, 2.4, 1, 0, PW.line(d.join(''), '#17323c', WALL, { opacity: 0.13 })), PW.line(d.join(''), 'ink', WALL), food, who, area);
      const K = ui.anew(), closed = new Set(), shutWays = []; let now = K.was ? K.was.now : p.from, pos = mid(now), over = false, mode = null, grip = null, last = null, trip = 0, busy = 0;
      K.tell = () => ({ now, ways: shutWays }); K.busy = () => over || busy;
      /** a wrong way (its fields, the first one lies behind the door) gets dark, and its door is closed with a wall */
      function close(q) {
        shutWays.push(q); q.forEach((i) => { closed.add(i); const [x, y] = mid(i); shut.append(PW.rect(x - c / 2 - 0.4, y - c / 2 - 0.4, c + 0.8, c + 0.8, 0, '#cfdbda')); });
        const [a, b] = mid(q[0]), [x, y] = mid(t.before[q[0]]), k = (a + x) / 2, m = (b + y) / 2; svg.insertBefore(PW.line(a === x ? `M${k - c / 2} ${m}h${c}` : `M${k} ${m - c / 2}v${c}`, 'ink', WALL), food);
      }
      if (K.was) K.was.ways.forEach(close);
      function draw() { who.setAttribute('transform', PW.move(...pos)); const l = wayTo(now).map(mid), a = l[l.length - 2]; if (a && Math.hypot(pos[0] - a[0], pos[1] - a[1]) < c - 0.5) l.pop(); line.setAttribute('d', 'M' + [...l, pos].map((q) => q.map((v) => +v.toFixed(1)).join(' ')).join('L')); }
      /** the fields between two fields, both included */
      function between(a, b) { const l = wayTo(a), m = wayTo(b); let k = 0; while (k < l.length && l[k] === m[k]) k++; return [...l.slice(k - 1).reverse(), ...m.slice(k)]; }
      /** the finger may cut a corner or run along a straight corridor, but it cannot go through a wall */
      const near = (a, b) => { if (b < 0 || closed.has(b)) return false; if (a === b) return true; const l = between(a, b), [x, y] = xy(a), [u, v] = xy(b); return !l.some((i) => closed.has(i)) && (l.length <= 3 || ((x === u || y === v) && l.length === Math.abs(x - u) + Math.abs(y - v) + 1)); };
      async function glide(to, ms = 130) { const me = ++trip, [x, y] = pos; busy++; await ui.tween(ms, (k) => { if (me === trip) { pos = [PW.lerp(x, to[0], k), PW.lerp(y, to[1], k)]; draw(); } }); busy--; return me === trip; }
      async function arrive() { over = true; mode = null; ui.snd('step'); const [x, y] = mid(p.to), k = c * 0.17; await glide([x, y], 160); await ui.tween(260, (q) => { who.setAttribute('transform', PW.move(x - k * q, y + k * 0.5 * q, PW.lerp(1, 0.85, q))); food.setAttribute('transform', PW.move(x + k * 1.35 * q, y - k * 0.7 * q, PW.lerp(1, 0.85, q))); }); ui.done(); }
      function go(i) { if (i === now) return; now = i; if (now === p.to) arrive(); }
      /** the finger is at q: the mouse follows it along the middle of the corridor */
      function follow(q) {
        const i = cell(q); if (mode === null) { const [x, y] = pos; if (near(now, i) || Math.hypot(q.x - x, q.y - y) < c) mode = 'draw'; else if (wayTo(now).includes(i)) { mode = 'look'; grip = i; } else return; ui.snd('take'); }
        if (mode === 'look') { if (i === grip || !near(grip, i)) return; grip = i; if (wayTo(now).includes(i) && i !== now) return; mode = 'draw'; if (i !== now) { go(i); if (over) return; } }
        if (near(now, i)) go(i); if (over) return; trip++;
        const [x, y] = mid(now); let best = 0, dir = null; for (const k of range(4)) { const to = open(p, now, k); if (to < 0 || closed.has(to)) continue; const [a, b] = mid(to), far = ((q.x - x) * (a - x) + (q.y - y) * (b - y)) / c; if (far > best) { best = far; dir = [(a - x) / c, (b - y) / c]; } }
        best = Math.min(best, c * 0.5); pos = dir ? [x + dir[0] * best, y + dir[1] * best] : [x, y]; draw();
      }
      ui.drag(area, {
        start(q) { if (over) return; mode = null; last = q; follow(q); },
        move(q) { if (over || !last) return; const far = Math.hypot(q.x - last.x, q.y - last.y), n = Math.max(1, Math.ceil(far / (c * 0.3))), a = last; for (let k = 1; k <= n && !over; k++) follow({ x: PW.lerp(a.x, q.x, k / n), y: PW.lerp(a.y, q.y, k / n) }); last = q; },
        end() { last = null; if (over) return; mode = null; glide(mid(now)); },
      }, { now: true, fine: true });
      ui.tap(area, () => {}, { label: 'maze' });
      ui.arrows((dx, dy) => { if (over || mode) return true; const k = WALK.findIndex(([x, y]) => (turned ? x === dy && y === dx : x === dx && y === dy)), to = open(p, now, k); if (to < 0 || closed.has(to)) { ui.snd('tock'); return true; } go(to); if (!over) glide(mid(now), 110); return true; });
      draw();
      return {
        next() { if (over || busy || mode) return { wait: true }; const l = between(now, p.to), most = ui.demo ? l.length : Math.max(4, Math.ceil(t.far[p.to] / 3) + 1); return { path: l.slice(0, most).map(mid), on: area }; },
        clue(n) {
          if (over || busy || mode) return false;
          if (n === 1) { const l = between(now, p.to).slice(0, Math.max(4, Math.ceil(t.far[p.to] / 3) + 1)).map(mid), e = PW.line('M' + l.map((q) => q.join(' ')).join('L'), HALO, Math.max(6, c * 0.1), { dash: `0.1 ${Math.max(11, c * 0.2)}` }); svg.insertBefore(e, who); ui.wait(3600).then(() => e.remove()); return true; }
          // the biggest wrong ways are closed, but never the one in which the mouse sits
          const l = traps(p, t).filter((q) => !q.includes(now) && !closed.has(q[0])).sort((a, b) => b.length - a.length); if (!l.length) return false;
          l.slice(0, Math.ceil(l.length * 0.6)).forEach(close); ui.snd('put'); return true;
        },
      };
    },
  });

  PW.lines({ tower: 'Make it look like the picture.', cars: 'Help the red car out.', robot: 'Show the robot the way.', maze: 'Find the way.' });
}(globalThis.PW = globalThis.PW || {}));

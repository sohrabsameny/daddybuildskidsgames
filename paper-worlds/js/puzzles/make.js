/*
 * Making something new. Here nothing is right or wrong: the child decides when the picture is ready.
 *   draw     a few lines are given, what can they become?
 *   mosaic   every paper shape is repeated in a ring, like in a kaleidoscope
 *   shapes   build anything you like from ten shapes
 *
 * The picture is kept as a short list of marks and stands in the paper world afterwards:
 *   ['b', i]                                   the given lines number i
 *   ['l', color, width, [x, y, x, y, ...]]     a line of the finger
 *   ['s', shape, color, x, y, size, turn]      a paper shape
 *   ['k', n, shape, color, x, y, size]         a paper shape, n times around the middle
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW, P = 400;                                           // the paper is 400 x 400
  const COLORS = ['red', 'yellow', 'green', 'blue', 'plum', 'ink'], STAMPS = ['circle', 'drop', 'triangle', 'diamond', 'leaf', 'star', 'heart', 'half'];
  /* the beginnings of a drawing, and some ideas what they could become (the lamp shows them) */
  const START = [
    ['M140 200A60 60 0 1 0 260 200A60 60 0 1 0 140 200Z', 'sun lion sunflower'], ['M70 230A50 50 0 1 0 170 230A50 50 0 1 0 70 230ZM230 230A50 50 0 1 0 330 230A50 50 0 1 0 230 230Z', 'bicycle owl glasses'],
    ['M80 260Q200 60 320 260', 'umbrella turtle rainbow'], ['M200 90L110 240H290Z', 'christmas-tree tent sailboat'], ['M60 250Q105 190 150 250T240 250T330 250', 'snake fish sailboat'], ['M130 130H270V270H130Z', 'house robot wrapped-gift'],
    ['M200 340V190', 'tulip deciduous-tree lollipop'], ['M120 120L160 200L200 120L240 200L280 120', 'crown mountain dragon'], ['M110 200C110 110 290 110 290 200C290 290 110 290 110 200Z', 'fish pig spouting-whale'], ['M90 300H310M130 300V240M270 300V240', 'chair elephant bed'],
    ['M150 110Q100 200 150 290M250 110Q300 200 250 290', 'butterfly face-with-tongue honeybee'], ['M200 200m-16 0a16 16 0 1 1 32 0a30 30 0 1 1 -60 0a46 46 0 1 1 92 0', 'snail lollipop cyclone'], ['M110 270L200 160L290 270', 'house bird mountain'], ['M160 90V150M240 90V150', 'rabbit giraffe snail'],
    ['M90 210H310L270 280H130Z', 'sailboat bowl-with-spoon basket'], ['M200 110C150 60 70 120 200 230C330 120 250 60 200 110Z', 'butterfly balloon mouse-face'],
  ];
  const clampP = (v) => PW.clamp(Math.round(v), 4, P - 4);
  /** a soft line through the points */
  const soft = (q) => { if (q.length < 3) return `M${q[0]} ${q[1]}h0.1`; let d = `M${q[0]} ${q[1]}`; for (let i = 2; i < q.length - 2; i += 2) d += `Q${q[i]} ${q[i + 1]} ${(q[i] + q[i + 2]) / 2} ${(q[i + 1] + q[i + 3]) / 2}`; return d + `L${q[q.length - 2]} ${q[q.length - 1]}`; };
  /** all single shapes of a mark, with their place: used by the screen and by the picture in the book */
  const copies = ([, n, shape, color, x, y, size]) => range(n, (i) => { const a = (i * 2 * Math.PI) / n, u = x - P / 2, v = y - P / 2; return [shape, color, P / 2 + u * Math.cos(a) - v * Math.sin(a), P / 2 + u * Math.sin(a) + v * Math.cos(a), size, (Math.atan2(v, u) * 180) / Math.PI + 90 + (i * 360) / n]; });
  const draw1 = (m) => (m[0] === 'b' ? PW.line(START[m[1]][0], 'ink', 9) : m[0] === 'l' ? PW.line(soft(m[3]), m[1], m[2]) : m[0] === 's' ? PW.shape(m[1], m[2], m[3], m[4], m[5], m[6]) : s('g', {}, copies(m).map((c) => PW.shape(...c))));

  /** only marks that can be drawn; what was saved could be damaged */
  PW.goodArt = (a) => {
    if (!a || !Array.isArray(a.marks)) return null; const num = (...l) => l.every((v) => Number.isFinite(v) && Math.abs(v) < 2000), col = (c) => COLORS.includes(c), shp = (q) => typeof q === 'string' && !!PW.SHAPES[q];
    const marks = a.marks.slice(0, 600).filter((m) => Array.isArray(m) && ((m[0] === 'b' && START[m[1]]) || (m[0] === 'l' && col(m[1]) && num(m[2]) && Array.isArray(m[3]) && m[3].length > 1 && m[3].length < 4000 && num(...m[3])) || (m[0] === 's' && shp(m[1]) && col(m[2]) && num(m[3], m[4], m[5], m[6])) || (m[0] === 'k' && Number.isInteger(m[1]) && m[1] > 0 && m[1] < 13 && shp(m[2]) && col(m[3]) && num(m[4], m[5], m[6]))));
    return marks.length ? { marks } : null;
  };
  /** the picture on a canvas, for the paper world */
  PW.artCanvas = (art, size = 512) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), k = size / P; c.width = c.height = size; x.scale(k, k); x.fillStyle = '#fffdf6'; x.fillRect(0, 0, P, P); x.lineCap = x.lineJoin = 'round';
    const shape = ([name, color, a, b, q, turn]) => { x.save(); x.translate(a, b); x.rotate((turn * Math.PI) / 180); x.scale(q / 100, q / 100); x.fillStyle = PW.color(color); x.fill(new Path2D(PW.SHAPES[name])); x.restore(); };
    for (const m of (PW.goodArt(art) || { marks: [] }).marks) { if (m[0] === 'b' || m[0] === 'l') { x.strokeStyle = PW.color(m[0] === 'b' ? 'ink' : m[1]); x.lineWidth = m[0] === 'b' ? 9 : m[2]; x.stroke(new Path2D(m[0] === 'b' ? START[m[1]][0] : soft(m[3]))); } else if (m[0] === 's') shape(m.slice(1)); else copies(m).forEach(shape); }
    return c;
  };

  /* ------------------------------------------- the table: paper, tools, "I am ready" */
  /** cells: how many tools fit beside (wide) or below the paper; tool(i) gives the middle of a tool */
  function table(ui, count, cell) {
    const wide = ui.wide, cols = wide ? Math.max(2, Math.ceil((count * cell) / P)) : Math.floor(P / cell), rows = Math.ceil(count / cols), st = ui.stage(wide ? P + 26 + cols * cell : P + 8, wide ? P + 8 : P + 26 + rows * cell), cw = wide ? cell : P / cols, ch = wide ? Math.min(P / rows, cell * 1.25) : cell;
    const at = (i) => (wide ? [P + 26 + ((i % cols) + 0.5) * cw, 4 + (P - rows * ch) / 2 + (Math.floor(i / cols) + 0.5) * ch] : [4 + ((i % cols) + 0.5) * cw, P + 22 + (Math.floor(i / cols) + 0.5) * ch]);
    const id = 'paper', paper = g(4, 4, 1, 0, s('clipPath', { id }, s('rect', { width: P, height: P, rx: 10 })), PW.rect(0, 0, P, P, 10, '#fffdf6', { class: 'lay' })), inner = s('g', { 'clip-path': `url(#${id})`, 'pointer-events': 'none' }); paper.append(inner); st.append(paper); return { st, at, paper, inner, off: 4 };
  }
  function button(ui, t, i, art, fn, label) { const [x, y] = t.at(i), e = g(x, y, 1, 0, s('circle', { r: 25, fill: '#fff', class: 'lay' }), art); t.st.append(e); ui.tap(e, fn, { label }); return e; }
  const sign = (name) => { const e = s('svg', { x: -14, y: -14, width: 28, height: 28, viewBox: '0 0 32 32', color: PW.INK }); e.innerHTML = PW.ICONS[name]; return e; };
  /** the three helpers that all kinds need: taking back, ready, ideas */
  function finish(ui, t, i, marks, own, redraw) {
    const undo = button(ui, t, i, sign('back'), () => { if (marks.length > own) { marks.pop(); ui.snd('take'); redraw(); } }, 'back'), ready = g(...t.at(i + 1), 1, 0, s('circle', { r: 26, fill: PW.COLORS.green }), sign('check')); ready.lastChild.setAttribute('color', '#fff'); t.st.append(ready);
    ui.tap(ready, () => { if (marks.length > own) ui.done(1100, { marks: marks.map((m) => m.slice()) }); }, { label: 'ready' }); const look = () => { undo.classList.toggle('dim', marks.length <= own); ready.classList.toggle('dim', marks.length <= own); }; look(); return { undo, ready, look };
  }
  function ideas(ui, t, names) { const e = g(P / 2 + 4, 66, 1, 0, PW.rect(-128, -48, 256, 96, 22, '#fff', { class: 'lay' }), names.map((n, i) => PW.pic(n, (i - (names.length - 1) / 2) * 80, 0, 64))); e.setAttribute('pointer-events', 'none'); t.st.append(e); ui.wait(4200).then(() => e.remove()); return true; }

  /* ================================================================== finish the drawing */
  PW.kind({
    id: 'draw', area: 'make', from: 4, name: 'Finish the drawing', line: 'draw', test: '', trains: 'having ideas, seeing one thing in another', few: 6, steps: 9,
    icon: () => [PW.line('M22 50A20 20 0 1 0 62 50A20 20 0 1 0 22 50Z', 'ink', 6), PW.line('M42 20V12M42 88V80M10 50H4M80 50H74M20 28L14 22M64 72L70 78', 'yellow', 6), PW.cut('M60 76L84 40L94 47L70 83L58 88Z', 'red')],
    make: (level, R) => ({ start: R.int(0, START.length - 1) }), check: (p) => (START[p.start] ? '' : 'no beginning'), demo: () => ({ start: 0, plan: range(6, (i) => { const a = (i * Math.PI) / 3 - Math.PI / 2; return [[200 + Math.cos(a) * 76, 200 + Math.sin(a) * 76], [200 + Math.cos(a) * 128, 200 + Math.sin(a) * 128]]; }) }),
    view(p, ui) {
      const K = ui.anew(), was = K.was || {}, t = table(ui, 10, 66), marks = was.marks || [['b', p.start]], lines = s('g', {}); let color = was.color || (p.plan ? 'yellow' : 'red'), width = was.width || 11, now = null, path = null; K.tell = () => ({ marks, color, width }); t.inner.append(draw1(marks[0]), lines);
      const redraw = () => { lines.replaceChildren(...marks.slice(1).map(draw1)); end.look(); }, pots = COLORS.map((c, i) => button(ui, t, i, s('circle', { r: 17, fill: PW.color(c) }), () => { color = c; ui.snd('take'); pick(); }, c)), pens = [11, 24].map((w, i) => button(ui, t, 6 + i, s('circle', { r: w * 0.55, fill: PW.INK }), () => { width = w; ui.snd('take'); pick(); }, w > 11 ? 'thick' : 'thin'));
      const pick = () => { pots.forEach((e, i) => e.classList.toggle('chosen', COLORS[i] === color)); pens.forEach((e, i) => { e.classList.toggle('chosen', [11, 24][i] === width); e.lastChild.setAttribute('fill', PW.color(color)); }); }; const end = finish(ui, t, 8, marks, 1, redraw); pick(); redraw();
      const total = () => marks.reduce((n, m) => n + (m[3] ? m[3].length : 0), 0);
      ui.drag(t.paper, {
        start(q) { now = [clampP(q.x - t.off), clampP(q.y - t.off)]; path = PW.line(soft(now), color, width); lines.append(path); },
        // long pictures are kept with fewer points, so that a whole shelf of books fits into the memory
        move(q) { if (!now) return; const x = clampP(q.x - t.off), y = clampP(q.y - t.off), n = now.length; if (Math.hypot(x - now[n - 2], y - now[n - 1]) < (total() > 1600 ? 14 : 6) || now.length > 1200) return; now.push(x, y); path.setAttribute('d', soft(now)); },
        end() { if (!now) return; if (marks.length < 400) { marks.push(['l', color, width, now]); } else path.remove(); now = null; end.look(); ui.snd('step'); },
      }, { now: true, fine: true });
      let k = 0; const at = ([x, y]) => [x + t.off, y + t.off];
      return { next: () => { const plan = p.plan || [[[120, 330], [200, 300], [280, 330]]]; return k < plan.length && (p.plan || marks.length < 2) ? { path: plan[k++].map(at), on: t.paper } : { tap: end.ready }; }, clue: () => ideas(ui, t, START[p.start][1].split(' ')) };
    },
  });

  /* ================================================================== the kaleidoscope */
  PW.kind({
    id: 'mosaic', area: 'make', from: 4, name: 'Make a pattern', line: 'mosaic', test: '', trains: 'inventing, feeling for order and symmetry', few: 4, steps: 8,
    icon: () => [range(6, (i) => PW.shape('drop', ['red', 'yellow'][i % 2], 50 + Math.sin((i * Math.PI) / 3) * 26, 50 - Math.cos((i * Math.PI) / 3) * 26, 38, i * 60)), PW.shape('circle', 'blue', 50, 50, 20)],
    make: (level, R) => ({ n: R.pick(level < 4 ? [4, 5, 6] : [5, 6, 8, 10]), first: R.pick(['red', 'blue', 'green']) }), check: (p) => (p.n > 2 && p.n < 13 ? '' : 'no ring'), demo: () => ({ n: 6, first: 'red', plan: [[200, 110], [200, 40], [250, 130]] }),
    view(p, ui) {
      const K = ui.anew(), was = K.was || {}, t = table(ui, 16, 57), marks = was.marks || [], put = s('g', {}), guide = s('g', { opacity: 0.5 }, range(p.n, (i) => PW.line(`M200 200L${200 + 280 * Math.sin((i * 2 * Math.PI) / p.n)} ${200 - 280 * Math.cos((i * 2 * Math.PI) / p.n)}`, 'line', 1.6))); let color = was.color || p.first, shape = was.shape || 'drop', size = was.size || 66; K.tell = () => ({ marks, color, shape, size }); t.inner.append(guide, put);
      const redraw = () => { put.replaceChildren(...marks.map(draw1)); end.look(); }, shapes = STAMPS.map((n, i) => button(ui, t, i, g(0, 0, 0.36, 0, PW.cut(PW.SHAPES[n], color)), () => { shape = n; ui.snd('take'); pick(); }, n)), pots = COLORS.slice(0, 5).map((c, i) => button(ui, t, 8 + i, s('circle', { r: 17, fill: PW.color(c) }), () => { color = c; ui.snd('take'); pick(); }, c));
      const big = button(ui, t, 13, s('g', {}, s('circle', { cx: -7, cy: 5, r: 5.5, fill: PW.INK }), s('circle', { cx: 6, cy: -3, r: 10, fill: 'none', stroke: PW.INK, 'stroke-width': 3 })), () => { size = size === 66 ? 40 : size === 40 ? 100 : 66; ui.snd('take'); pick(); }, 'size');
      const pick = () => { shapes.forEach((e, i) => { e.classList.toggle('chosen', STAMPS[i] === shape); e.querySelectorAll('path')[1].setAttribute('fill', PW.color(color)); }); pots.forEach((e, i) => e.classList.toggle('chosen', COLORS[i] === color)); big.lastChild.setAttribute('transform', `scale(${{ 40: 0.75, 66: 1, 100: 1.35 }[size]})`); }; const end = finish(ui, t, 14, marks, 0, redraw); pick(); redraw();
      ui.drag(t.paper, { start(q) { if (marks.length >= 60) return; const x = clampP(q.x - t.off), y = clampP(q.y - t.off), mid = Math.hypot(x - P / 2, y - P / 2) < 22; marks.push(mid ? ['s', shape, color, P / 2, P / 2, size, 0] : ['k', p.n, shape, color, x, y, size]); redraw(); ui.snd('note', 62 + [0, 2, 4, 7, 9, 12][marks.length % 6]); } }, { now: true });
      let k = 0;
      return { next: () => { const plan = p.plan || [[200, 90], [260, 160]]; if (p.plan && k === 1 && shape !== 'circle') return { tap: shapes[0] }; if (p.plan && k === 2 && color !== 'yellow') return { tap: pots[1] }; return k < plan.length && (p.plan || marks.length < 2) ? { path: [plan[k], plan[k++]].map(([x, y]) => [x + t.off, y + t.off]), on: t.paper } : { tap: end.ready }; }, clue: () => ideas(ui, t, ['snowflake', 'sunflower', 'butterfly']) };
    },
  });

  /* ================================================================== build anything from shapes */
  PW.kind({
    id: 'shapes', area: 'make', from: 4, name: 'Build something from shapes', line: 'shapes', test: '', trains: 'inventing, planning a picture, turning shapes', few: 12, steps: 8,
    icon: () => [PW.shape('square', 'yellow', 50, 64, 56), PW.shape('triangle', 'red', 50, 26, 62), PW.shape('circle', 'blue', 50, 64, 20)],
    make: (level, R) => { const big = R.sample(['square', 'triangle', 'circle', 'half', 'square', 'pill', 'triangle'], 5), small = R.sample(['circle', 'circle', 'triangle', 'diamond', 'star', 'leaf', 'half', 'heart', 'drop', 'pill'], 5); return { set: [...big.map((n) => [n, R.pick(COLORS.slice(0, 5)), R.pick([110, 130, 150])]), ...small.map((n) => [n, R.pick(COLORS), R.pick([44, 56, 68])])] }; },
    check: (p) => (p.set.length === 10 && p.set.every(([n]) => PW.SHAPES[n]) ? '' : 'shapes are missing'), demo: () => ({ set: [['square', 'yellow', 150], ['triangle', 'red', 170], ['circle', 'blue', 50], ['star', 'yellow', 60], ['half', 'green', 110], ['pill', 'plum', 60], ['circle', 'red', 60], ['drop', 'blue', 60], ['leaf', 'green', 68], ['heart', 'red', 56]], plan: [[0, 200, 250], [1, 200, 130], [2, 200, 240]] }),
    view(p, ui) {
      const wide = ui.wide, TW = 210, st = ui.stage(wide ? P + 26 + TW : P + 8, wide ? P + 8 : P + 20 + 232), t = { st, off: 4 }, paper = PW.rect(4, 4, P, P, 10, '#fffdf6', { class: 'lay' }), all = s('g', {}), top = s('g', {}); st.append(paper, all, top);
      t.at = (i) => (wide ? [P + 26 + TW / 2 + (i ? 38 : -38), P - 26] : [P / 2 + (i ? 36 : -36) + 4, P + 222]); const cell = (i) => (wide ? [P + 26 + TW * (0.18 + 0.32 * (i % 3)), 44 + Math.floor(i / 3) * 78] : [36 + (i % 5) * 84, P + 56 + Math.floor(i / 5) * 72]);
      const on = []; let end;
      const list = p.set.map(([n, c, size], i) => {
        const [hx, hy] = cell(i), q = { n, c, size, x: hx, y: hy, hx, hy, k: Math.min(1, 62 / size), turn: 0, out: false }, e = q.e = s('g', {}, s('circle', { r: Math.max(33, size * 0.4), fill: 'transparent' }), PW.shape(n, c, 0, 0, size)); const place = () => e.setAttribute('transform', PW.move(q.x, q.y, q.k, q.turn)); q.place = place; place(); all.append(e); let off = null;
        // a press turns a shape that lies on the paper, a drag carries it
        ui.tap(e, () => { if (!q.out) { put(q, P / 2 + ((on.length * 37) % 120) - 60, P / 2 + ((on.length * 53) % 120) - 60); return; } const a = q.turn; ui.snd('fold'); q.goal = (q.goal ?? a) + 45; ui.tween(200, (u) => { q.turn = PW.lerp(a, q.goal, u); place(); }); }, { label: n });
        ui.drag(e, { start(m) { off = [q.x - m.x, q.y - m.y]; ui.snd('take'); all.append(e); q.k = 1; }, move(m) { if (!off) return; q.x = m.x + off[0]; q.y = m.y + off[1]; place(); }, end(m) { if (!off) return; off = null; if (m && q.x > 0 && q.x < P + 8 && q.y > 0 && q.y < P + 8) put(q, q.x, q.y); else home(q); } }); return q;
      });
      function put(q, x, y) { const a = [q.x, q.y, q.k]; q.out = true; const i = on.indexOf(q); if (i >= 0) on.splice(i, 1); on.push(q); all.append(q.e); ui.tween(160, (u) => { q.x = PW.lerp(a[0], x, u); q.y = PW.lerp(a[1], y, u); q.k = PW.lerp(a[2], 1, u); q.place(); }); ui.snd('put'); end.look(); }
      function home(q) { const a = [q.x, q.y, q.k, q.turn]; q.out = false; q.goal = 0; const i = on.indexOf(q); if (i >= 0) on.splice(i, 1); ui.tween(260, (u) => { q.x = PW.lerp(a[0], q.hx, u); q.y = PW.lerp(a[1], q.hy, u); q.k = PW.lerp(a[2], Math.min(1, 62 / q.size), u); q.turn = a[3] * (1 - u); q.place(); }); ui.snd('put'); end.look(); }
      const back = g(...t.at(0), 1, 0, s('circle', { r: 25, fill: '#fff', class: 'lay' }), sign('back')), ready = g(...t.at(1), 1, 0, s('circle', { r: 26, fill: PW.COLORS.green }), sign('check')); ready.lastChild.setAttribute('color', '#fff'); top.append(back, ready);
      ui.tap(back, () => { if (on.length) home(on[on.length - 1]); }, { label: 'back' }); ui.tap(ready, () => { if (on.length > 2) ui.done(1100, { marks: on.map((q) => ['s', q.n, q.c, Math.round(q.x - 4), Math.round(q.y - 4), q.size, Math.round(q.goal ?? q.turn)]) }); }, { label: 'ready' });
      end = { look() { back.classList.toggle('dim', !on.length); ready.classList.toggle('dim', on.length < 3); } }; end.look(); let k = 0;
      const K = ui.anew(); K.tell = () => on.map((q) => [list.indexOf(q), q.x, q.y, q.goal ?? q.turn]);
      if (K.was) { K.was.forEach(([i, x, y, turn]) => { const q = list[i]; Object.assign(q, { x, y, turn, goal: turn, k: 1, out: true }); on.push(q); all.append(q.e); q.place(); }); end.look(); }
      return { next: () => { const plan = p.plan || [[0, 150, 200], [1, 250, 200], [2, 200, 120]]; if (k < plan.length && (p.plan || on.length < 3)) { const [i, x, y] = plan[k++]; return { drag: list[i].e, to: { x: x + 4, y: y + 4 } }; } return on.length < 3 ? { drag: list.find((q) => !q.out).e, to: { x: 200, y: 260 } } : { tap: ready }; }, clue: () => ideas(ui, { st }, ['house', 'fish', 'rocket']) };
    },
  });

  PW.lines({ draw: 'What can this be? Finish the drawing!', mosaic: 'Make a beautiful pattern!', shapes: 'Build something from these shapes!' });
}(globalThis.PW = globalThis.PW || {}));

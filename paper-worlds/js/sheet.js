/*
 * The puzzle sheet. It opens one puzzle, gives it a set of helpers (called "ui" in the puzzle files),
 * listens to fingers, mouse and keyboard, and tells the game when the puzzle is solved.
 *
 * A puzzle kind has a function view(puzzle, ui). It draws the puzzle and returns
 *   { next(), clue(n) }
 * next() names the next right action. The paper hand uses it to show how the puzzle works and to help
 * with the last hint, and the automatic tests use it to solve every puzzle through the real screen:
 *   { tap: element }                  press it
 *   { drag: element, to: {x, y} }     carry it to a place on the stage (or to: element)
 *   { path: [[x, y], ...] }           draw a line on the stage
 *   { wait: true }                    nothing to do yet, something is being shown
 *   null                              solved
 * clue(n) shows the n-th hint (1: where to look, 2: the rule) and returns true when it did.
 */
(function (PW) {
  'use strict';
  const { s, h, g } = PW;
  const $ = (q) => document.querySelector(q);
  const kept = new WeakMap();                       // what a view wants to remember when it is laid out anew
  let sheet, field, hand, V = null, waiting = null;                // the open puzzle; one that waits while an example is shown

  /* ------------------------------------------- time: everything stops when the sheet is closed */
  const frame = (fn) => (document.hidden || PW.speed > 5 ? setTimeout(() => fn(performance.now()), 16) : requestAnimationFrame(fn));
  function wait(v, ms) { return new Promise((ok) => setTimeout(() => { if (v.alive) ok(); }, ms / PW.speed)); }
  function tween(v, ms, fn, ease = PW.ease.inOut) {
    // who does not want much movement gets a short one; when something is shown, the rest of the time passes quietly, so that nothing has to be remembered faster
    const rest = PW.calm && (v.locked || v.demo) ? Math.max(0, ms - 160) / PW.speed : 0; ms = Math.max(1, (PW.calm ? Math.min(ms, 160) : ms) / PW.speed);
    return new Promise((ok) => {
      const t0 = performance.now();
      const step = (now) => {
        if (!v.alive) return;
        const t = PW.clamp((now - t0) / ms, 0, 1);
        fn(ease(t), t);
        if (t < 1) frame(step); else if (rest) setTimeout(ok, rest); else ok();
      };
      step(t0);
    });
  }

  /* ------------------------------------------- places on the screen */
  const mid = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
  /** from the screen into the drawing of an svg, and back */
  const inside = (svg, x, y) => { const m = svg.getScreenCTM(); return m ? new DOMPoint(x, y).matrixTransform(m.inverse()) : { x: 0, y: 0 }; };
  const outside = (svg, x, y) => { const m = svg.getScreenCTM(); return m ? new DOMPoint(x, y).matrixTransform(m) : { x: 0, y: 0 }; };

  /* ------------------------------------------- fingers, mouse and keyboard */
  let active = null;                                  // the finger that is down: { id, el, reg, x, y, moved }
  const find = (v, el) => { while (el && el !== field) { const r = v.targets.get(el); if (r) return [el, r]; el = el.parentNode; } return null; };
  const open = (byHand) => V && V.alive && (byHand || (!V.locked && !V.demo && !V.over));

  /** a finger is taken away in the middle: what it carried goes back */
  const letGo = () => { if (active && !active.byHand) up({ pointerId: active.id }, true); active = null; };
  function down(e, byHand) {
    // the end of an old press can get lost (the mouse left the window): the first finger of a new touch ends it
    if (active && !byHand && active.type === e.pointerType && (e.isPrimary || active.id === e.pointerId)) letGo();
    if (!open(byHand) || active || e.button > 0) return;
    const f = find(V, e.target); if (!f) return;
    const [el, reg] = f;
    active = { id: e.pointerId, type: e.pointerType, el, reg, x: e.clientX, y: e.clientY, moved: false, byHand, v: V };
    el.classList.add('down');
    if (reg.drag && reg.now) begin(e);
  }
  function begin() {
    const a = active; a.moved = true;
    a.reg.drag.start?.(inside(a.reg.svg, a.x, a.y), a);
  }
  function move(e) {
    const a = active; if (!a || e.pointerId !== a.id) return;
    if (a.v !== V || !V.alive) { active = null; return; }
    if (e.pointerType === 'mouse' && !e.buttons) { letGo(); return; }
    if (!a.moved && a.reg.drag && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 7) begin();
    if (a.moved) {
      const list = e.getCoalescedEvents && a.reg.fine ? e.getCoalescedEvents() : null;
      for (const q of list && list.length ? list : [e]) a.reg.drag.move?.(inside(a.reg.svg, q.clientX, q.clientY), a);
    }
  }
  function up(e, lost) {
    const a = active; if (!a || e.pointerId !== a.id) return;
    active = null; a.el.classList.remove('down');
    if (a.v !== V || !V.alive) return;
    if (a.moved) { a.reg.drag.end?.(lost ? null : inside(a.reg.svg, e.clientX, e.clientY), a); return; }
    if (lost || !a.reg.tap) return;
    // a tap counts when the finger is still on the same thing, or did not move far
    const over = document.elementFromPoint(e.clientX, e.clientY);
    if (a.byHand || (over && a.el.contains(over)) || Math.hypot(e.clientX - a.x, e.clientY - a.y) < 24) tap(a.el, a.reg);
  }
  function tap(el, reg) { reg.tap(el); }

  function key(e) {
    if (!open() || e.ctrlKey || e.metaKey || e.altKey) return;
    // a chosen button beside the sheet (the lamp) keeps Enter and the arrows for itself
    const at = document.activeElement, away = at && at !== document.body && !field.contains(at); if (away && e.key.length > 1) return; if (away && e.key === ' ') return;
    const f = find(V, at);
    if ((e.key === 'Enter' || e.key === ' ') && f && f[1].tap && !e.repeat) { e.preventDefault(); tap(f[0], f[1]); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      e.preventDefault();
      if (V.arrows && V.arrows(d[0], d[1])) return;
      const all = [...V.targets].filter(([el, r]) => r.tap && el.isConnected && !el.classList.contains('no') && el.getAttribute('tabindex') === '0').map(([el]) => ({ el, ...mid(el) }));
      const now = f ? { el: f[0], ...mid(f[0]) } : null;
      if (!now) { all[0]?.el.focus(); return; }
      let best = null, score = Infinity;
      for (const o of all) {
        const dx = o.x - now.x, dy = o.y - now.y, along = dx * d[0] + dy * d[1], side = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
        if (o.el !== now.el && along > 4 && along + side * 2.2 < score) { score = along + side * 2.2; best = o; }
      }
      best?.el.focus();
    } else if (/^[0-9a-zA-Z]$/.test(e.key) && V.keys && !e.repeat) V.keys(e.key.toUpperCase());
    else if (e.key === 'Backspace' && V.keys) { e.preventDefault(); V.keys('BACK'); }
  }

  /* ------------------------------------------- the helpers for the puzzles */
  function helpers(v) {
    const ui = {
      /** true when there is more room beside than below */
      wide: field.clientWidth > field.clientHeight * 1.08,
      /** the size of the sheet in pixels, to choose between arrangements */
      room: { w: field.clientWidth, h: field.clientHeight },
      demo: v.demo, level: v.puzzle.level, calm: PW.calm,
      alive: () => v.alive,
      wait: (ms) => wait(v, ms),
      tween: (ms, fn, ease) => tween(v, ms, fn, ease),
      /** while something is shown (a row of numbers, a jumping frog) the sheet does not listen, and what a finger holds goes back */
      lock(on) { if (on && active && !active.byHand && active.v === v) letGo(); v.locked = Math.max(0, v.locked + (on ? 1 : -1)); field.classList.toggle('locked', v.locked > 0); },
      say: (...ids) => (v.demo && !v.voiced ? Promise.resolve() : PW.audio.say(ids.flat())),
      hush: () => PW.audio.hush(),
      snd: (name, x) => PW.audio.play(name, x),

      /** the drawing, w x h units, always as big as the sheet allows */
      stage(w, h2) {
        const e = s('svg', { class: 'stage', viewBox: `0 0 ${w} ${h2}`, preserveAspectRatio: 'xMidYMid meet' });
        e.w = w; e.h = h2; field.append(e); v.stage = e; return e;
      },
      /** looks for an arrangement: find(w, h) gives it, or nothing when there is no room for it. Then it is made for a bigger sheet and everything is drawn a little smaller */
      fitted(find) { const w = ui.room.w || 900, h = ui.room.h || 560; for (let k = 1; k < 9; k *= 1.08) { const found = find(w * k, h * k); if (found) return { ...found, W: w * k, H: h * k }; } return null; },
      /** makes an element react to a tap (and to Enter / Space) */
      tap(el, fn, o = {}) {
        const r = v.targets.get(el) || {}; r.tap = () => { if (!v.over) fn(el); }; r.svg = r.svg || el.ownerSVGElement || v.stage;
        v.targets.set(el, r); el.classList.add('press');
        if (o.focus !== false) { el.setAttribute('tabindex', '0'); if (el.tagName !== 'BUTTON') el.setAttribute('role', 'button'); }
        if (o.label) el.setAttribute('aria-label', o.label);
        return el;
      },
      /** makes an element react to a dragging finger: { start(p), move(p), end(p or null) }, p in units of the stage */
      drag(el, fns, o = {}) {
        const r = v.targets.get(el) || {}; r.drag = fns; r.svg = o.svg || el.ownerSVGElement || v.stage; r.now = o.now; r.fine = o.fine;
        v.targets.set(el, r); el.classList.add('press'); return el;
      },
      off(el) { v.targets.delete(el); el.classList.remove('press'); el.removeAttribute('tabindex'); if (document.activeElement === el) el.blur(); },
      /** typed letters and digits: fn('7'), fn('A'), fn('BACK') */
      keys(fn) { v.keys = fn; },
      /** arrow keys: fn(dx, dy) returns true when it used the key */
      arrows(fn) { v.arrows = fn; },

      /** a small right step inside a longer puzzle */
      right(el) { PW.audio.play('good', v.steps = (v.steps || 0) + 1); if (el) flash(el, 'yes'); if (!v.demo) field.dispatchEvent(new CustomEvent('good')); },
      /** a mistake: a soft wooden sound, the thing shakes its head once */
      wrong(el) {
        if (v.over) return;
        if (!v.demo) { v.mistakes++; field.dispatchEvent(new CustomEvent('miss', { detail: v.mistakes })); }
        PW.audio.play('tock');
        if (el) flash(el, 'oops');
      },
      /** the puzzle is solved: everything rests for a moment, then the gift comes. art: what the child has drawn */
      done(ms = 900, art) {
        if (v.over) return; v.over = true; v.art = art; PW.audio.play('right'); v.solved?.(result(v));
        field.classList.add('solved');
        setTimeout(() => { if (v.alive) finish(v); }, (v.demo ? ms + 700 : ms) / PW.speed);
      },
      /** a quiet ring around one or more elements of the stage, for clues */
      ring(els, o = {}) {
        els = [els].flat().filter(Boolean); if (!els.length) return null;
        const svg = o.svg || els[0].ownerSVGElement || v.stage; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const e of els) { const r = e.getBoundingClientRect(), a = inside(svg, r.left, r.top), b = inside(svg, r.right, r.bottom); x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, b.x); y1 = Math.max(y1, b.y); }
        const p = o.pad ?? 7, e = s('rect', { x: x0 - p, y: y0 - p, width: x1 - x0 + 2 * p, height: y1 - y0 + 2 * p, rx: o.r ?? 14, class: 'ring', 'pointer-events': 'none' });
        svg.append(e); if (o.ms !== 0) setTimeout(() => e.remove(), (o.ms || 2600) / PW.speed); return e;
      },
      /**
       * When the device is turned, the sheet gets another form, and things that were big enough for a finger would shrink. So the
       * puzzle is laid out anew as soon as nothing is being shown and no finger holds anything. The returned object belongs to the
       * puzzle: what a view writes into it (which bugs are found) is still there afterwards. Or the view gives it two functions:
       * tell() says how far the child has come, and the next view finds that in `was`; busy() is true while something still moves.
       */
      anew() {
        const p = v.puzzle, form = () => Math.log((field.clientWidth || 1) / (field.clientHeight || 1)), then = form(), K = kept.get(p) || {}; let waits = false; kept.set(p, K);
        const same = () => { const now = form(); return !field.clientWidth || !field.clientHeight || ((now < 0) === (then < 0) && Math.abs(now - then) < 0.5); };
        v.fit = async () => {
          if (waits || v.over || same()) return; waits = true; while (!v.over && (v.locked || (active && active.v === v) || (K.busy && K.busy()))) await wait(v, 120); waits = false;
          if (v.over || same() || V !== v) return;                                  // an example lies on top: aside() calls again when it is over
          ui.room = { w: field.clientWidth, h: field.clientHeight }; ui.wide = ui.room.w > ui.room.h * 1.08; v.targets.clear(); field.replaceChildren(); v.keys = v.arrows = null;
          K.was = K.tell && K.tell(); K.tell = K.busy = null; v.face = v.kind.view(p, ui) || {};
        };
        return K;
      },
      flash,
      mid: (el, svg = v.stage) => { const m = mid(el), p = inside(svg, m.x, m.y); return { x: p.x, y: p.y }; },
    };
    ui.choice = (o) => choice(v, ui, o);
    ui.pieces = (o) => pieces(v, ui, o);
    return ui;
  }
  function flash(el, name) { clearTimeout(el[name]); el.classList.remove(name); void el.getBoundingClientRect(); el.classList.add(name); el[name] = setTimeout(() => el.classList.remove(name), 700); }

  /* ------------------------------------------- "which one fits?": a question and some cards */
  /*
   * o.ask    { w, h, draw() }          the question; draw() returns svg nodes
   * o.card   { w, h }                  the size of a card, o.cards = [draw(), ...]
   * o.answer index of the right card
   * o.gap    { x, y, scale }           the place in the question where the right card belongs (optional)
   * o.ratio  how big a card is drawn compared with the question (1 = same size of the figures)
   * o.after(ask, card)  something nice to see when the answer is in its place; may return a promise
   * o.miss(i, ask) shows what a wrong card would do; may return a promise
   * o.turns  the question is drawn in another way on an upright sheet, so all is laid out anew when the device is turned
   */
  function choice(v, ui, o) {
    const ask = s('svg', { class: 'ask', viewBox: `0 0 ${o.ask.w} ${o.ask.h}` }, o.ask.draw());
    const cards = o.cards.map((draw, i) => {
      const b = h('button', { class: 'card', type: 'button', 'data-i': i }, s('svg', { viewBox: `0 0 ${o.card.w} ${o.card.h}` }, draw()));
      ui.tap(b, () => press(i), { label: o.names ? o.names[i] : `${i + 1}` });
      return b;
    });
    const K = o.turns ? ui.anew() : {}, again = o.turns ? v.fit : () => {}; K.tell = () => cards.map((c) => c.disabled);
    if (K.was) K.was.forEach((x, i) => { if (x) { cards[i].disabled = true; cards[i].classList.add('no'); } });
    field.append(ask, ...cards); v.stage = ask;
    v.fit = () => { layout(ask, cards, o); again(); }; v.fit();
    ui.keys((k) => { const i = +k - 1; if (cards[i] && !cards[i].disabled) press(i); });

    async function press(i) {
      const c = cards[i]; if (v.over || c.disabled) return;
      if (i === o.answer) {
        ui.lock(true); PW.audio.play('put'); for (const q of cards) if (q !== c) q.classList.add('rest');
        if (o.gap) await fly(c); else flash(c, 'yes');
        if (o.after) await o.after(ask, c);
        ui.lock(false); ui.done(o.rest);
      } else {
        c.disabled = true; c.classList.add('no'); ui.wrong(c);
        if (document.activeElement === c) c.blur();
        if (o.miss) { ui.lock(true); await o.miss(i, ask); ui.lock(false); }
      }
    }
    async function fly(c) {
      const a = mid(c.firstChild), p = outside(ask, o.gap.x, o.gap.y), m = ask.getScreenCTM();
      const unit = c.firstChild.getScreenCTM(), k = ((m ? m.a : 1) / (unit ? unit.a : 1)) * (o.gap.scale || 1);
      c.classList.add('fly');
      await ui.tween(520, (t) => { c.style.transform = `translate(${(p.x - a.x) * t}px,${(p.y - a.y) * t}px) scale(${PW.lerp(1, k, t)})`; });
    }
    let faded = false;
    return {
      cards, ask, press,
      next: () => (v.over || cards[o.answer].classList.contains('fly') ? null : v.locked ? { wait: true } : { tap: cards[o.answer] }),
      clue(n) {
        if (n === 1 && o.clue) { o.clue(ask, 1); return true; }
        if (n <= 2 && o.clue2 && !faded) { o.clue2(ask); }
        // half of the wrong cards are laid aside
        const left = cards.filter((c, i) => i !== o.answer && !c.disabled);
        if (!left.length || (n === 2 && left.length < 2 && !o.clue2)) return false;
        faded = true;
        for (const c of left.slice(0, Math.max(1, Math.floor(left.length / 2)))) { c.disabled = true; c.classList.add('no'); }
        return true;
      },
    };
  }
  /** finds the arrangement (cards below or beside, how many in a row) that shows everything as big as possible */
  function layout(ask, cards, o) {
    const W = field.clientWidth, H = field.clientHeight, n = cards.length, r = o.ratio || 1, pad = 9;
    if (!W || !H) return;
    const gap = PW.clamp(Math.min(W, H) * 0.028, 8, 20), big = gap * 1.7;
    let best = null;
    for (const side of o.side === undefined ? [false, true] : [o.side]) {
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols), cw = o.card.w * r, ch = o.card.h * r;
        const wCards = cols * cw, hCards = rows * ch, gw = (cols - 1) * gap + cols * pad * 2, gh = (rows - 1) * gap + rows * pad * 2;
        const k = side
          ? Math.min((W - big - gw) / (o.ask.w + wCards), H / o.ask.h, (H - gh) / hCards)
          : Math.min((H - big - gh) / (o.ask.h + hCards), W / o.ask.w, (W - gw) / wCards);
        const lonely = cols * rows - n, list = !side && cols === 1 && n > 3 ? 1 : 0;      // an uneven last row looks poor, one long column too
        const v = k * (1 - 0.06 * lonely - 0.05 * list - 0.02 * ((side ? cols : rows) - 1)) * (side ? 1 : 1.02);
        if (k > 0 && (!best || v > best.v)) best = { v, k, side, cols, rows, cw, ch };
      }
    }
    if (!best) return;
    const { side, cols, rows } = best, k = Math.min(best.k, o.max || 3.2);
    // small cards may use the room that is left over
    let cw = best.cw * k + pad * 2, ch = best.ch * k + pad * 2;
    const aw = o.ask.w * k, ah = o.ask.h * k;
    const roomW = side ? W - big - aw : W, roomH = side ? H : H - big - ah;
    const grow = Math.min((roomW - (cols - 1) * gap) / (cols * cw), (roomH - (rows - 1) * gap) / (rows * ch), (o.most || 176) / cw);
    if (grow > 1) { cw *= grow; ch *= grow; }
    const bw = cols * cw + (cols - 1) * gap, bh = rows * ch + (rows - 1) * gap;
    const x0 = side ? (W - aw - big - bw) / 2 : (W - aw) / 2, y0 = side ? (H - ah) / 2 : (H - ah - big - bh) / 2;
    ask.style.cssText = `left:${x0}px;top:${y0}px;width:${aw}px;height:${ah}px`;
    const cx = side ? x0 + aw + big : (W - bw) / 2, cy = side ? (H - bh) / 2 : y0 + ah + big;
    cards.forEach((c, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
      const x = cx + (i % cols) * (cw + gap) + ((cols - inRow) * (cw + gap)) / 2, y = cy + row * (ch + gap);
      const t = c.classList.contains('fly') ? c.style.transform : '';
      c.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${ch}px;padding:${pad}px${t ? `;transform:${t}` : ''}`;
    });
  }

  /* ------------------------------------------- things that are carried from a tray to a place */
  /*
   * o.list  [{ el, x, y, scale, turn }]     the pieces; el is drawn around 0,0; x, y is the place in the tray
   * o.slots [{ x, y, scale, r }]            the places; r = how near is near enough
   * o.can(piece, slot)   true: it stays there, false: a mistake, null: goes back quietly
   * o.put(piece, slot)   called when it has arrived
   * o.out(piece, slot)   called when a piece leaves a place again
   * Works by dragging, and by tapping the piece and then the place.
   * Returns { put(piece, slot), home(piece), fix(piece), at(slot), pick(piece) }
   */
  function pieces(v, ui, o) {
    const svg = o.svg || v.stage, top = s('g', { class: 'lifted', 'pointer-events': 'none' });
    const zoom = o.lift || 1.08; let picked = null;
    o.list.forEach((p, i) => {
      p.i = i; p.slot = null; p.scale = p.scale || 1; p.turn = p.turn || 0; p.now = { x: p.x, y: p.y, scale: p.scale }; place(p);
      p.el.classList.add('piece'); svg.append(p.el);
      ui.tap(p.el, () => tapped(p)); ui.drag(p.el, { start: (q) => start(p, q), move: (q) => drag(p, q), end: (q) => drop(p, q) }, { svg });
    });
    svg.append(top);
    const at = (slot) => o.list.find((p) => p.slot === slot) || null;
    function place(p, to = p.now) { p.now = to; p.el.setAttribute('transform', PW.move(to.x, to.y, to.scale, p.turn)); }
    function goal(p) { return p.slot === null ? { x: p.x, y: p.y, scale: p.scale } : { x: o.slots[p.slot].x, y: o.slots[p.slot].y, scale: o.slots[p.slot].scale || 1 }; }
    /** the piece itself waits invisibly while a copy of it moves on top of everything */
    function lift(p) { if (p.ghost) return; p.ghost = p.el.cloneNode(true); p.ghost.classList.remove('down', 'press'); p.ghost.removeAttribute('tabindex'); top.append(p.ghost); p.el.classList.add('away'); }
    function land(p) { p.ghost?.remove(); p.ghost = null; p.el.classList.remove('away'); }
    async function glide(p, ms = 300) {
      const a = p.now, b = goal(p); lift(p); p.gliding = (p.gliding || 0) + 1; const mine = p.gliding;
      await ui.tween(ms, (t) => { if (mine === p.gliding) { p.now = { x: PW.lerp(a.x, b.x, t), y: PW.lerp(a.y, b.y, t), scale: PW.lerp(a.scale, b.scale, t) }; p.ghost.setAttribute('transform', PW.move(p.now.x, p.now.y, p.now.scale, p.turn)); } });
      if (mine !== p.gliding) return; place(p, b); land(p);
    }
    function mark(p) { if (picked) picked.el.classList.remove('picked'); picked = p; if (p) { p.el.classList.add('picked'); PW.audio.play('take'); } svg.classList.toggle('carrying', !!p); }
    function tapped(p) {
      if (p.fixed) { if (picked && p.slot !== null) send(picked, p.slot); return; }
      if (picked === p) { if (p.slot !== null) { mark(null); home(p); } else mark(null); return; }
      if (picked && p.slot !== null) { send(picked, p.slot); return; }
      mark(p);
    }
    function start(p, q) { if (p.fixed) return; mark(null); p.gliding = (p.gliding || 0) + 1; p.off = { x: p.now.x - q.x, y: p.now.y - q.y }; p.held = true; lift(p); PW.audio.play('take'); drag(p, q); }
    function drag(p, q) { if (!p.held) return; p.now = { x: q.x + p.off.x, y: q.y + p.off.y, scale: p.now.scale }; p.ghost.setAttribute('transform', PW.move(p.now.x, p.now.y, p.now.scale * zoom, p.turn)); }
    function drop(p, q) {
      if (!p.held) return; p.held = false;
      if (!q) { glide(p); return; }
      let best = null, d = Infinity;
      o.slots.forEach((sl, i) => { const e = Math.min(Math.hypot(sl.x - p.now.x, sl.y - p.now.y), Math.hypot(sl.x - q.x, sl.y - q.y)); if (e < (sl.r || 60) && e < d) { d = e; best = i; } });
      if (best === null) { if (p.slot !== null && !o.keep) leave(p); glide(p); PW.audio.play('put'); } else send(p, best);
    }
    function leave(p) { const was = p.slot; p.slot = null; if (was !== null) o.out?.(p, was); }
    async function send(p, slot) {
      mark(null);
      if (p.slot === slot) { glide(p); return; }
      const there = at(slot); if (there && there.fixed) { glide(p); return; }
      const ok = o.can ? o.can(p, slot) : true;
      if (ok !== true) { if (ok === false) ui.wrong(p.el); glide(p, 420); return; }
      const was = p.slot;
      if (there) { if (was !== null && !o.noswap) { there.slot = was; } else { leave(there); } glide(there); }
      if (was !== null && !(there && there.slot === was)) o.out?.(p, was);
      p.slot = slot; PW.audio.play('put');
      await glide(p, 220); o.put?.(p, slot);
      if (there && there.slot === was && was !== null) o.put?.(there, was);
    }
    async function home(p, ms) { leave(p); await glide(p, ms); }
    if (!o.noslots) (o.slots || []).forEach((sl, i) => { if (sl.el) ui.tap(sl.el, () => { if (picked) send(picked, i); else { const p = at(i); if (p && !p.fixed) mark(p); } }); });
    return {
      put: send, home, at, place, glide,
      fix(p) { if (p.held && !(active && active.byHand)) letGo(); p.fixed = true; p.el.classList.add('fixed'); p.el.classList.remove('press', 'picked'); p.el.removeAttribute('tabindex'); },
      get picked() { return picked; },
    };
  }

  /* ------------------------------------------- the paper hand */
  let busy = 0;
  async function perform(v, a) {
    if (!a || a.wait || !v.alive) return;
    const mine = ++busy, svg = a.svg || v.stage;
    const go = async (x, y, ms) => { const from = { x: hand.x ?? innerWidth * 0.7, y: hand.y ?? innerHeight + 60 }; await tween(v, ms, (t) => put(PW.lerp(from.x, x, t), PW.lerp(from.y, y, t))); };
    const put = (x, y) => { hand.x = x; hand.y = y; hand.style.transform = `translate(${x}px,${y}px)`; };
    const fake = (x, y, target) => ({ pointerId: -7, clientX: x, clientY: y, target, button: 0 });
    letGo(); hand.classList.add('on');
    const el = a.tap || a.drag, p = a.path ? outside(svg, a.path[0][0], a.path[0][1]) : a.at ? outside(svg, a.at.x, a.at.y) : mid(el);
    await go(p.x, p.y, 620); if (mine !== busy) return;
    hand.classList.add('press');
    const target = a.path ? a.on || v.stage : el;
    down(fake(p.x, p.y, target), true); await wait(v, 200);
    if (a.tap) { up(fake(p.x, p.y, target)); hand.classList.remove('press'); await wait(v, 260); return; }
    const pts = a.path ? a.path.slice(1) : [a.to.nodeType ? null : [a.to.x, a.to.y]];
    for (const q of pts) {
      const e = q ? outside(svg, q[0], q[1]) : mid(a.to), from = { x: hand.x, y: hand.y }, len = Math.hypot(e.x - from.x, e.y - from.y);
      await tween(v, a.path ? Math.max(60, len * 3.2) : 700, (t) => { const x = PW.lerp(from.x, e.x, t), y = PW.lerp(from.y, e.y, t); put(x, y); move(fake(x, y, target)); }, a.path ? PW.ease.line : PW.ease.inOut);
    }
    up(fake(hand.x, hand.y, target)); hand.classList.remove('press'); await wait(v, 320);
  }
  function rest() { busy++; hand.classList.remove('on', 'press'); hand.x = hand.y = undefined; }

  /** the hand solves a small example, so nobody has to understand the words */
  async function show(v) {
    await wait(v, 1400);                                // first there is time to look
    for (let i = 0; i < 60 && !v.over; i++) {
      const a = v.face.next?.(); if (!a) { await wait(v, 120); if (v.over) break; continue; }
      if (a.wait) { await wait(v, 120); i -= 0.8; continue; }
      if (v.max && v.count >= v.max) break;
      v.count = (v.count || 0) + 1; await perform(v, a);
    }
    rest();
    if (!v.over && v.alive) { v.over = true; await wait(v, 500); finish(v); }
  }

  /* ------------------------------------------- opening, hints, closing */
  const result = (v) => ({ mistakes: v.mistakes, hints: v.hints, helped: v.helped || 0, art: v.art, made: !!v.art, seconds: (performance.now() - v.t0) / 1000 });
  function finish(v) { const f = v.resolve; v.resolve = null; f?.(result(v)); }
  function shut() { if (V) { V.alive = false; V = null; active = null; rest(); field?.classList.remove('locked', 'solved'); PW.audio.hush(); } }
  PW.sheet = {
    init() {
      sheet = $('#sheet'); field = $('#field'); hand = $('#hand');
      field.addEventListener('pointerdown', (e) => down(e));
      addEventListener('pointermove', (e) => move(e)); addEventListener('pointerup', (e) => up(e)); addEventListener('pointercancel', (e) => up(e, true));
      addEventListener('blur', () => { if (active && !active.byHand) letGo(); });                    // the paper hand holds on when the window loses the focus
      addEventListener('keydown', key);
      // presses that come from a screen reader or a switch: a click without a finger
      field.addEventListener('click', (e) => { if (e.detail === 0 && open()) { const f = find(V, e.target); if (f && f[1].tap) tap(f[0], f[1]); } });
      if (typeof ResizeObserver === 'function') new ResizeObserver(() => V?.fit?.()).observe(field); else addEventListener('resize', () => V?.fit?.());
    },
    get current() { return V; },
    /** opens a puzzle; the promise is kept when it is solved (or, for an example, when the hand is ready). o.solved(result) is called at once, before the little rest at the end */
    open(kind, puzzle, o = {}) {
      shut();
      field.className = `k-${kind.id}`; field.replaceChildren(); kept.delete(puzzle);
      return new Promise((resolve) => {
        const v = V = { kind, puzzle, resolve, alive: true, over: false, locked: 0, demo: !!o.demo, voiced: o.voiced !== false, max: o.max, solved: o.solved, mistakes: 0, hints: 0, targets: new Map(), t0: performance.now() };
        v.ui = helpers(v); v.face = kind.view(puzzle, v.ui) || {};
        if (v.demo) show(v);
      });
    },
    /** the lamp: 1 where to look, 2 the rule, 3 the hand does the next step */
    async hint() {
      const v = V, now = performance.now(); if (!v || v.over || v.demo || v.locked || now - (v.asked || -1e9) < 2200 / PW.speed) return 0;
      v.asked = now; const n = Math.min(3, (v.clues = (v.clues || 0) + 1)); v.hints++;
      // when something is invented, the lamp gives ideas but never finishes the picture
      if ((n < 3 || v.kind.area === 'make') && v.face.clue?.(n)) return n;
      const a = v.face.next?.(); if (!a || a.wait) return n;
      v.helped = (v.helped || 0) + 1; v.locked++;
      await perform(v, a); if (v !== V) return n;
      v.locked = Math.max(0, v.locked - 1); rest(); return 3;
    },
    /** puts the open puzzle aside for an example; the returned function lays it back as it was */
    aside() {
      letGo(); const v = V, all = document.createDocumentFragment(), look = field.className; all.append(...field.childNodes); V = null; PW.audio.hush(); waiting = v;
      return () => { waiting = null; shut(); field.className = look; field.replaceChildren(all); V = v; v.fit?.(); };
    },
    skip() { if (V && V.demo) { const v = V; v.alive = false; rest(); finish(v); } },
    close() { if (waiting) { waiting.alive = false; waiting = null; } shut(); },
    perform, mid, inside, outside,
  };
}(globalThis.PW = globalThis.PW || {}));

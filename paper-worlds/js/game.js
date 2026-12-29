/*
 * The game: one page of the book is ten puzzles, and every solved puzzle folds a piece out of it.
 *
 *   home -> puzzle -> gift -> puzzle -> gift ... -> evening -> home with a new, empty page
 *
 * There are no points, no timer and no losing. Every kind of puzzle has its own level that follows
 * the child: clean answers make it harder, many mistakes make it easier.
 */
(function (PW) {
  'use strict';
  const { s, h } = PW, $ = (q) => document.querySelector(q);
  const app = $('#app'), go = $('#go'), sheet = $('#sheet'), canvas = $('#world');
  const PAGE = 10;                                 // pieces on a page; the 5th puzzle is something to invent
  let step = 0, onGo = null, looking = null, night = false, shown = null, idle = 0;
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms / PW.speed));

  /* ------------------------------------------- buttons */
  const icon = (name) => { const e = s('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' }); e.innerHTML = PW.ICONS[name] || ''; return e; };
  /** a press: the finger goes down and comes up again on the same button, however long it takes */
  function press(el, fn) {
    let id = null;
    el.addEventListener('pointerdown', (e) => { if (e.button <= 0) { id = e.pointerId; PW.audio.unlock(); } });
    el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; const r = el.getBoundingClientRect(); if (e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12) { el.blur(); fn(); } });
    for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { id = null; });                                  // let go somewhere else: the press is over
    el.addEventListener('click', (e) => { if (e.detail === 0) { PW.audio.unlock(); fn(); } });        // keyboard, screen reader, switch
  }
  /** changes the screen. Everything that was waiting for the old screen stops, because its number is over. */
  function show(name) {
    step++; onGo = null; go.classList.remove('on'); clearTimeout(idle); app.classList.remove('example', 'offer');
    if (name !== 'puzzle') PW.sheet.close(); PW.audio.still(); PW.audio.hush();
    app.dataset.screen = name; document.activeElement?.blur?.();
    const seen = ['home', 'gift', 'look'].includes(name); PW.world.sleep(!seen); if (seen) PW.world.resize();
    return step;
  }
  const arrow = () => new Promise((ok) => { onGo = ok; go.classList.add('on'); });
  function pressGo() { if (!onGo || !go.classList.contains('on')) return; const f = onGo; onGo = null; go.classList.remove('on'); PW.audio.play('press'); f(); }

  /* ------------------------------------------- the page: which puzzles, which level */
  const kinds = (area) => Object.values(PW.kinds).filter((k) => k.area === area && k.from <= PW.save.age && (PW.save.voice || !k.ears));
  /** the listening kind begins with the easiest English words at every age, because many children who play this know none yet */
  const first = (k) => (k.ears ? 1 : 1 + PW.save.age - k.from);
  /** how a child stands in one kind. A new kind begins where the age says, a little higher or lower if the other kinds went so */
  function record(id) {
    const all = PW.save.kinds; if (all[id]) return all[id];
    const known = Object.keys(all).filter((i) => all[i].n > 1 && PW.kinds[i] && PW.kinds[i].area !== 'make' && !PW.kinds[i].ears).map((i) => all[i].at - first(PW.kinds[i]));
    const more = known.length > 2 && !PW.kinds[id].ears ? PW.clamp((known.reduce((a, b) => a + b, 0) / known.length) * 0.8, -3, 4) : 0;
    return { at: PW.clamp(first(PW.kinds[id]) + more, 1, 8), best: 0, n: 0, last: 0, seen: 0 };
  }
  /** ten puzzles from different areas; what was played longest ago comes first */
  function plan() {
    const R = PW.random(Math.random() * 1e9), taken = new Set();
    const take = (...areas) => {
      let list = []; for (const a of areas) { list = kinds(a).filter((k) => !taken.has(k.id)); if (list.length) break; }
      if (!list.length) list = Object.values(PW.kinds).filter((k) => k.from <= PW.save.age && k.area !== 'make' && !taken.has(k.id));
      const age = (k) => (PW.save.kinds[k.id]?.last || 0) + R.f() * 3.5; const best = list.sort((a, b) => age(a) - age(b))[0]; taken.add(best.id); return best.id;
    };
    const mid = R.shuffle(['think', 'see', 'remember']), late = R.shuffle(['plan', 'words', 'think', 'see']);
    return [take('look', 'see'), ...mid.map((a) => take(a, 'think')), take('make'), ...late.map((a) => take(a, 'look')), take(...R.shuffle(['think', 'plan', 'see']))];
  }
  function page() {
    const S = PW.save; let p = S.page;
    if (p && p.got.length >= PAGE) { S.shelf.push(p); S.pages++; p = null; }
    if (!p || !PW.worlds[p.world]) { p = { world: PW.worldOrder[S.pages % PW.worldOrder.length], book: Math.floor(S.pages / PW.worldOrder.length), got: [], plan: [], art: null }; }
    if (p.plan.length !== PAGE || p.plan.some((id) => !PW.kinds[id] || (PW.kinds[id].ears && !PW.save.voice))) p.plan = plan();
    S.page = p; PW.keep(); return p;
  }
  /**
   * The level follows the child. "at" is a number between 1 and 10; at this level about four of five puzzles
   * should go well at the first try. It rises a little when a puzzle went better than expected, and falls when
   * it went worse. When many go well (or badly) one after the other, the levels are far away from this child, and
   * the steps get bigger. What was learned in one kind helps a little in the other kinds too.
   * Tells whether this was the hardest one so far.
   */
  function learn(id, level, r) {
    const S = PW.save, kind = PW.kinds[id], k = S.kinds[id] = record(id), slips = r.mistakes / (kind.long ? 2 : 1) + r.hints, more = level > k.best;
    const score = r.helped ? 0 : slips < 0.6 ? 1 : slips < 1.6 ? 0.65 : slips < 2.6 ? 0.3 : 0, hoped = 1 / (1 + Math.exp((level - k.at - 2.3) * 1.1));
    const counts = (i) => PW.kinds[i] && PW.kinds[i].area !== 'make' && !PW.kinds[i].ears;        // nothing goes wrong when a child invents, and English words are learned for themselves
    let by = (k.n < 3 ? 2.4 : 1.2) * (kind.area === 'make' ? 0.25 : score - hoped);
    if (counts(id)) {
      S.run = score === 1 ? Math.max(0, S.run) + 1 : Math.min(0, S.run) - 1;                        // how many went well (or, below 0, badly) one after the other
      by = PW.clamp(by * (1 + PW.clamp((S.run > 0 ? S.run - 6 : -S.run - 1) / 2, 0, 5)), -1.5, 1.5);
      for (const i in S.kinds) if (i !== id && counts(i)) S.kinds[i].at = PW.clamp(S.kinds[i].at + by * 0.1, 1, 10);
    }
    k.at = PW.clamp(k.at + by, 1, 10); k.n++; k.seen |= 1 << PW.chapter(kind, level); k.last = 1 + Math.max(0, ...Object.values(S.kinds).map((x) => x.last)); if (!r.helped) k.best = Math.max(k.best, level);
    return more && !r.helped && k.n > 1;
  }

  /* ------------------------------------------- the row of little papers */
  function row() {
    const p = PW.save.page, box = $('#row'); box.replaceChildren(...PW.range(PAGE, (i) => h('i', { class: i < p.got.length ? (p.got[i] ? 'gold' : 'got') : i === p.got.length ? 'now' : '' })));
  }

  /* ------------------------------------------- the book */
  function book(p, got, evening) {
    const now = PW.world.book;
    if (shown && now && shown.p === p && shown.got === got && !evening && !now.night) return;
    PW.world.open({ world: p.world, no: p.book, got, gold: p.got, art: p.art && PW.artCanvas(p.art), evening }); shown = { p, got };
  }

  /* ------------------------------------------- screens */
  async function home() {
    if (!PW.save.age) return askAge();
    const old = PW.save.page; if (old && old.got.length >= PAGE && !old.pic) { book(old, PAGE, true); old.pic = PW.world.photo(300, 200); }          // the last gift was left before the photo was taken
    const p = page(), t = show('home'); app.classList.toggle('empty-shelf', !PW.save.shelf.length); book(p, p.got.length);
    await arrow(); if (t === step) play();
  }

  function askAge() {
    show('age');
    if (!$('#age').firstChild) for (let a = 4; a <= 10; a++) {
      const b = h('button', { type: 'button', 'aria-label': a === 10 ? '10 or older' : String(a) }, cake(a)); $('#age').append(b);
      press(b, () => { PW.save.age = a; PW.keep(); PW.audio.play('good', a - 3); home(); });
    }
  }
  function cake(n) {
    const g = s('svg', { viewBox: '0 0 100 112' }), w = Math.min(9, 62 / n);
    for (let i = 0; i < n; i++) { const x = 50 + (i - (n - 1) / 2) * w; g.append(PW.rect(x - 1.9, 25, 3.8, 20, 1.5, ['blue', 'red', 'green'][i % 3]), PW.s('path', { d: `M${x} 12C${x + 4} 18 ${x + 3} 23 ${x} 23C${x - 3} 23 ${x - 4} 18 ${x} 12Z`, fill: '#f8b12f' })); }
    g.append(PW.rect(14, 44, 72, 30, 6, '#f3b9a5'), PW.s('path', { d: 'M14 52V50Q14 44 20 44H80Q86 44 86 50V56Q80 64 74 56Q68 66 62 57Q56 66 50 57Q44 66 38 57Q32 66 26 56Q20 64 14 56Z', fill: '#fff' }), PW.rect(8, 73, 84, 5, 2.5, 'line'), PW.text(n === 10 ? '10+' : n, 50, 95, 25));
    return g;
  }

  /** the paper hand solves a small example first */
  async function example(kind, t, level) {
    app.classList.add('example'); const p = PW.example(kind, level, PW.random(3));
    const over = PW.sheet.open(kind, p, { demo: true, max: kind.steps }); onGo = () => PW.sheet.skip(); go.classList.add('on');
    if (kind.line) PW.audio.say(kind.say ? kind.say(p) : kind.line); await over; if (t !== step) return;
    onGo = null; go.classList.remove('on'); app.classList.remove('example');
  }
  function slide(name) { sheet.classList.remove('in', 'out'); void sheet.offsetWidth; sheet.classList.add(name); }

  /** if a device cannot show a puzzle, another kind takes its place: there is always a way on */
  async function play(chosen, tries = 0) {
    const t = step + 1;
    try { await puzzle(chosen); } catch (e) {
      console.error(e); if (t !== step) return; const p = page(), left = Object.values(PW.kinds).filter((k) => k.from <= PW.save.age && k.area !== 'make' && !k.ears && !p.plan.includes(k.id));
      if (tries > 5) return home(); p.plan[p.got.length] = left[Math.floor(Math.random() * left.length)].id; play(undefined, tries + 1);
    }
  }
  async function puzzle(chosen) {
    const p = page(), slot = p.got.length, id = chosen && PW.kinds[chosen] ? chosen : p.plan[slot], kind = PW.kinds[id], k = record(id);
    const level = PW.clamp(Math.round(k.at) + (chosen ? 0 : slot === 0 ? -1 : slot === PAGE - 1 ? 1 : 0), 1, 10);
    const t = show('puzzle'); row(); slide('in'); PW.audio.play('page');
    // the first puzzle of its kind, or of a new chapter: the hand shows how it goes
    if (!((k.seen >> PW.chapter(kind, level)) & 1)) { await example(kind, t, level); if (t !== step) return; slide('in'); PW.audio.play('page'); }
    const task = kind.make(level, PW.random(Math.random() * 4e9)); task.level = level;
    let gold = 0;
    const solving = PW.sheet.open(kind, task, {
      // it counts from the moment it is solved, even if the child goes home at once. A golden one was the last of its page or harder than ever before (at most two of these on a page)
      solved(r) { const better = learn(id, level, r); gold = kind.area !== 'make' && !r.helped && (slot === PAGE - 1 || (better && p.got.filter(Boolean).length < 2)) ? 1 : 0; p.got.push(gold); if (r.art) p.art = r.art; PW.keep(); },
    });
    if (!kind.quiet) PW.audio.say(kind.say ? kind.say(task) : kind.line);
    offer(false);
    const r = await solving; if (t !== step) return;
    clearTimeout(idle); app.classList.remove('offer');
    const words = praise(r, gold); if (words) await Promise.race([PW.audio.say(words), sleep(2600)]);
    if (t !== step) return;
    slide('out'); PW.audio.play('page'); await sleep(PW.calm ? 60 : 480); if (t === step) gift(p, slot, gold);
  }
  /** not every time, and never "clever": it says what the child did well */
  function praise(r, gold) {
    const any = (...l) => l[Math.floor(Math.random() * l.length)];
    if (r.made) return any('p-made1', 'p-made2');
    if (gold) return any('p-hard1', 'p-hard2');
    if (r.mistakes || r.hints) return any('p-try1', 'p-try2', 'p-try3');
    return Math.random() < 0.3 ? any('p-good1', 'p-good2', 'p-good3') : null;
  }
  PW.lines({
    'p-good1': 'You looked very carefully.', 'p-good2': 'You thought about it well.', 'p-good3': 'You found the way.',
    'p-try1': 'You did not give up!', 'p-try2': 'You tried again, and it worked!', 'p-try3': 'You kept on thinking!',
    'p-hard1': 'That was a hard one, and you did it!', 'p-hard2': 'Wow, that was really difficult!',
    'p-made1': 'You made something new!', 'p-made2': 'What a lovely idea!',
  });

  async function gift(p, slot, gold) {
    const t = show('gift');
    if (shown && shown.p === p && shown.got === slot && PW.world.book) { if (p.art) PW.world.art(PW.artCanvas(p.art)); } else book(p, slot);
    // the way goes on even if a device loses its 3-D
    PW.audio.phrase(p.world, slot, gold); await Promise.race([PW.world.rise(slot, gold), sleep(16000)]); if (t !== step) return;
    shown = { p, got: slot + 1 };
    if (slot < PAGE - 1) { await arrow(); if (t === step) play(); return; }
    // the page is full: evening comes, the lamps shine and the whole melody is heard
    await sleep(900); if (t !== step) return;
    PW.audio.whole(p.world); await Promise.race([PW.world.evening(1), sleep(9000)]); if (t !== step) return;
    await Promise.race([PW.world.done(), sleep(4000)]); if (t !== step) return;
    p.pic = PW.world.photo(300, 200); page(); row();
    await arrow(); if (t === step) home();
  }

  function shelf() {
    show('shelf'); const box = $('#shelf'), all = PW.save.shelf;
    box.replaceChildren(...all.map((p, i) => { const b = h('button', { type: 'button', 'aria-label': `Book ${i + 1}: ${p.world}` }, p.pic ? h('img', { src: p.pic, alt: '' }) : PW.flatBook(p)); b.addEventListener('click', () => look(p)); return b; }).reverse());
  }
  function look(p) {
    show('look'); looking = p; night = true; $('#b-night').replaceChildren(icon('sun')); book(p, PAGE, true); PW.audio.whole(p.world);
    if (!p.pic) { const t = step; sleep(1200).then(() => { if (t === step) { p.pic = PW.world.photo(300, 200); PW.keep(); } }); }
  }
  function cards() {
    show('cards'); const box = $('#cards'), old = box.scrollTop; box.replaceChildren();
    for (const a of ['think', 'see', 'look', 'remember', 'plan', 'words', 'make']) {
      for (const k of Object.values(PW.kinds)) if (k.area === a && (PW.save.voice || !k.ears)) { const b = h('button', { type: 'button', 'aria-label': k.name }, PW.kindIcon(k)); b.addEventListener('click', () => play(k.id)); box.append(b); }
      box.append(h('div', { class: 'area' }));
    }
    box.scrollTop = old;
  }
  PW.kindIcon = (k) => s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, k.icon());

  /* ------------------------------------------- help */
  /** the lamp turns warm after two mistakes or after a long time without a right step */
  function offer(yes) { clearTimeout(idle); app.classList.toggle('offer', yes); if (!yes) idle = setTimeout(() => { if (app.dataset.screen === 'puzzle') app.classList.add('offer'); }, 75000); }
  $('#field').addEventListener('miss', (e) => { if (e.detail >= 2) app.classList.add('offer'); }); $('#field').addEventListener('good', () => { if (!app.classList.contains('offer')) offer(false); });
  async function lamp() { if (app.classList.contains('example')) return; PW.audio.play('press'); if (await PW.sheet.hint()) offer(false); }
  async function again() {
    const v = PW.sheet.current; if (!v || v.demo || v.over || v.locked) return;
    const t = step, back = PW.sheet.aside(); await example(v.kind, t, v.puzzle.level); if (t !== step) return; back(); const line = v.kind.say ? v.kind.say(v.puzzle) : v.kind.line; if (line) PW.audio.say(line);
  }

  /* ------------------------------------------- starting */
  PW.load(); PW.sheet.init(); $('#hand').append(PW.pic('backhand-index-pointing-up', 16, 16, 32)); $('#hand').firstChild.setAttribute('viewBox', '0 0 32 32');
  document.querySelectorAll('[data-icon]').forEach((b) => b.append(icon(b.dataset.icon)));
  press(go, pressGo); press($('#b-home'), home); press($('#b-back'), () => (app.dataset.screen === 'look' ? shelf() : home())); press($('#b-shelf'), shelf); press($('#b-cards'), cards);
  press($('#b-lamp'), lamp); press($('#b-show'), again);
  press($('#b-night'), () => { night = !night; $('#b-night').replaceChildren(icon(night ? 'sun' : 'moon')); PW.world.evening(night, 1800); });
  press($('#b-tune'), () => PW.audio.whole(looking.world));
  const full = $('#b-full'), can = app.requestFullscreen || app.webkitRequestFullscreen; if (!can) full.hidden = true;
  press(full, () => { try { const on = document.fullscreenElement || document.webkitFullscreenElement; const r = on ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : can.call(app); r?.catch?.(() => {}); } catch (e) { /* not allowed here */ } });
  // the page for parents opens when the wheel is held for a moment, or with the keyboard
  const gear = $('#b-gear'); let hold = 0; const letGo = () => { clearTimeout(hold); gear.classList.remove('hold'); }, parents = () => { letGo(); show('parents'); PW.parents($('#parents'), home); $('#parents').scrollTop = 0; };
  gear.addEventListener('pointerdown', () => { PW.audio.unlock(); gear.classList.add('hold'); hold = setTimeout(() => { if (app.dataset.screen === 'home') parents(); }, 1200); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) gear.addEventListener(e, letGo); gear.addEventListener('click', (e) => { if (e.detail === 0) parents(); });

  // the book can be turned with a finger, and every piece can be touched
  let turn = null;
  app.addEventListener('pointerdown', (e) => { if (turn || !PW.world.book || !e.target.closest('#world')) return; PW.audio.unlock(); turn = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false }; });
  addEventListener('pointermove', (e) => { if (!turn || e.pointerId !== turn.id) return; if (!turn.far && Math.hypot(e.clientX - turn.x0, e.clientY - turn.y0) < 9) return; turn.far = true; PW.world.turn((e.clientX - turn.x) / innerWidth, (e.clientY - turn.y) / innerHeight); turn.x = e.clientX; turn.y = e.clientY; });
  addEventListener('pointerup', (e) => { if (!turn || e.pointerId !== turn.id) return; const q = turn; turn = null; if (!q.far) PW.world.act(PW.world.pick(e.clientX, e.clientY)); }); addEventListener('pointercancel', () => { turn = null; });

  addEventListener('keydown', (e) => { PW.audio.unlock(); if (e.repeat) return; if ((e.key === 'Enter' || e.key === ' ') && onGo && (document.activeElement === document.body || !document.activeElement)) { e.preventDefault(); pressGo(); } else if (e.key === 'Escape' && PW.save.age && app.dataset.screen !== 'home') home(); });
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(e, () => PW.audio.unlock(), { capture: true, passive: true });
  for (const e of ['contextmenu', 'gesturestart', 'dragstart']) addEventListener(e, (q) => q.preventDefault());
  addEventListener('resize', () => PW.world.resize());
  PW.world.start(canvas);
  PW.game = { home, play, cards, shelf, get step() { return step; }, record, page };
  home();
}(globalThis.PW = globalThis.PW || {}));

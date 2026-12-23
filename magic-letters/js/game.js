/*
 * The game: picks the words, listens to the keyboard and moves between the
 * three screens:  start -> play -> reveal -> play -> reveal ...
 */
(function () {
  'use strict';

  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const game = $('#game'), wordBox = $('#word'), picture = $('#picture'), keyboard = $('#keys');
  const { pick, rand, shuffle } = FX.K;

  let word = null;                 // { text: 'CAT', sounds: ['K', 'AE', 'T'], pics: ['cat-face', ...] }
  let letters = [];                // the buttons in #word
  let at = 0;                      // the letter we are waiting for
  let misses = 0, notes = 0, round = 0;

  /* ------------------------------------------- timers: they all stop when the screen changes */
  const timers = new Set();
  function later(sec, fn) { const id = setTimeout(() => { timers.delete(id); fn(); }, sec * 1000); timers.add(id); return id; }
  function cancel(...ids) { ids.forEach((id) => { clearTimeout(id); timers.delete(id); }); }
  function show(screen) { cancel(...timers); Voice.stop(); game.dataset.screen = screen; document.activeElement.blur(); }
  /** plays a short css animation (a class of css/game.css), again from the start when it is still running */
  function replay(el, name) {
    clearTimeout(el[name]); el.classList.remove(name); void el.offsetWidth; el.classList.add(name);
    el[name] = setTimeout(() => el.classList.remove(name), 650);
  }

  /* ------------------------------------------- what the child has played, kept on this computer only */
  const saved = { level: 3, plays: {} };
  try { Object.assign(saved, JSON.parse(localStorage.getItem('magic-letters') || '{}')); } catch (e) { /* private window */ }
  if (!Array.isArray(WORDS[saved.level])) saved.level = 3;
  if (!saved.plays || typeof saved.plays !== 'object') saved.plays = {};
  const save = () => { try { localStorage.setItem('magic-letters', JSON.stringify(saved)); } catch (e) { /* private window */ } };

  /** starts with the 12 easiest words of the level; every finished word lets a new one in */
  const recent = [];
  function chooseWord() {
    const all = WORDS[saved.level], plays = (w) => +saved.plays[w[0]] || 0;
    const known = all.filter((w) => plays(w) > 0), open = all.slice(0, 12 + known.length);
    while (recent.length > Math.min(8, open.length - 1)) recent.shift();        // the last 8 words do not come back (fewer when the list is short)
    const fresh = open.filter((w) => !recent.includes(w[0])), old = fresh.filter((w) => plays(w) > 0);
    let list = fresh;
    if (!known.length) list = [all[0]];                                        // the very first word: CAT
    else if (old.length > 3 && FX.K.chance(0.25)) list = old;                  // now and then an old friend
    else { const least = Math.min(...fresh.map(plays)); list = fresh.filter((w) => plays(w) === least); }
    const [text, sounds, pics] = pick(list);
    recent.push(text);
    return { text, sounds: sounds.split(' '), pics: pics.split(' ') };
  }

  /* ------------------------------------------- pictures */
  const images = new Map();
  function loadPicture(name) {                                                 // 'cat' is img/cat.webp, 'my-cat.png' is img/my-cat.png
    if (!images.has(name)) { const i = new Image(); i.src = 'img/' + name + (/\.\w+$/.test(name) ? '' : '.webp'); images.set(name, i); }
    return images.get(name);
  }

  /* ------------------------------------------- play: one word */
  function play() {
    show('play'); game.classList.remove('is-leaving'); FX.hurry(); picture.replaceChildren();
    word = chooseWord(); word.pics.forEach(loadPicture); Voice.prepare(word.sounds, word.text);
    game.dataset.mood = round++ % 6; at = 0;
    letters = [...word.text].map((ch, i) => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'letter is-next'; el.tabIndex = -1;
      el.style.setProperty('--i', i); el.setAttribute('aria-label', ch);
      const b = document.createElement('b'); b.textContent = ch; el.append(b);
      el.addEventListener('pointerdown', () => { if (at < letters.length) { if (i === at) call(0); else speak(i); } else speak(i); });
      return el;
    });
    wordBox.style.setProperty('--n', letters.length); wordBox.replaceChildren(...letters);
    waitFor(0.7);
  }

  /** the letter at `at` is the one to type: show it, say it, and help more the longer it takes */
  let help = [];
  function waitFor(delay) {
    cancel(...help); clearHelp(); misses = 0;
    letters[at].classList.remove('is-next'); letters[at].classList.add('is-now');
    help = [later(delay + 1.2, () => helpKey('is-target')), later(delay + 6, () => helpKey('is-hint'))];
    call(delay);
  }
  function helpKey(name) { const k = keyOf(word.text[at]); if (k) k.classList.add('is-target', name); }
  function clearHelp() { $$('.is-target', keyboard).forEach((k) => k.classList.remove('is-target', 'is-hint')); }

  /** says the sound of the letter we wait for, again and again, slowly less often */
  const GAPS = [2.3, 2.5, 2.8, 3.4, 4.2, 5.2, 6.5, 8];
  let callId = 0, callDue = 0;
  function call(delay, n = 0) {
    cancel(callId); callDue = performance.now() + delay * 1000;
    callId = later(delay, () => {
      speak(at);
      if (n < 30) call(GAPS[Math.min(n, GAPS.length - 1)], n + 1);             // nobody there any more? then be quiet
    });
  }
  function speak(i, once) {
    if (document.hidden) return;                                               // another window or tab is in front: be quiet
    const el = letters[i];
    Voice.say('letters', word.sounds[i], { once, start: () => el.classList.add('is-speaking'), end: () => el.classList.remove('is-speaking') });
  }

  function hit() {
    const i = at++, el = letters[i];
    cancel(callId, ...help); clearHelp();
    el.classList.remove('is-now', 'is-no'); el.classList.add('is-done'); replay(el, 'is-cheer');
    speak(i, true); SFX.play('hit', notes++);
    FX.play(null, { ...middle(el), ch: word.text[i], color: colorOf(el), el: el.firstElementChild });
    if (at < letters.length) waitFor(1.2); else finish();
  }
  function miss(key) {
    misses++; SFX.play('miss'); replay(letters[at], 'is-no'); if (key) replay(key, 'is-wrong');
    const soon = callDue - performance.now(); if (soon > 500 || soon < 0) call(0.45);       // hear it again, also when the voice has gone quiet
    if (misses >= 2) helpKey('is-hint'); else helpKey('is-target');
  }
  /** where a typed letter comes to rest and how tall it is there (now it is still big and on its way) */
  const DONE = 0.94;                                                           // its size, see .is-done in css/game.css
  function middle(el) {
    const s = parseFloat(getComputedStyle(el).fontSize) * DONE, h = el.offsetHeight * DONE, foot = wordBox.offsetTop + el.offsetTop + el.offsetHeight;
    return { x: wordBox.offsetLeft + el.offsetLeft + el.offsetWidth / 2, y: foot - h / 2, s, floor: foot };
  }
  const colorOf = (el) => getComputedStyle(el).getPropertyValue('--f1').trim();

  /* ------------------------------------------- reveal: the pictures and the whole word */
  const ENTER = ['drop', 'zoom', 'spin', 'roll', 'peek', 'swing', 'flip', 'bounce', 'fly', 'unfold'];
  const ONE_WAY = /medal|globe|map|clock|watch/;                               // pictures that look wrong in a mirror
  const DANCE = ['sway', 'hop', 'wiggle', 'breathe', 'float', 'twist', 'nod', 'jelly'];

  function finish() {
    saved.plays[word.text] = (+saved.plays[word.text] || 0) + 1; save();
    letters.forEach((el, i) => later(0.75 + i * 0.09, () => replay(el, 'is-hop')));
    later(1.6, reveal);
  }
  let opened = 0;                                                              // when this party began
  function reveal() {
    show('reveal'); FX.hurry(5); opened = performance.now();
    const main = loadPicture(word.pics[0]), names = word.pics.slice(1);
    while (names.length < 6) names.push(...word.pics);
    const pals = names.slice(0, 6);
    picture.dataset.enter = pick(ENTER); picture.dataset.dance = pick(DANCE);
    picture.replaceChildren(copy(main, 'main'), ...pals.map((name, i) => {
      const el = copy(loadPicture(name), 'pal'), mirror = i % 2 === 0 && !ONE_WAY.test(name);     // all animals look to the left: turn those on the left side
      el.style.setProperty('--i', i); el.style.setProperty('--turn', rand(-14, 14).toFixed(1) + 'deg'); el.style.setProperty('--flip', mirror ? -1 : 1);
      return el;
    }));
    const x = picture.offsetLeft + picture.offsetWidth / 2, y = picture.offsetTop + picture.offsetHeight / 2;
    const s = picture.offsetHeight, pics = word.pics.map(loadPicture);
    SFX.play('tada'); const act = FX.show(null, { x, y, s, floor: y + s * 0.62, word: word.text, ch: word.text[0], pics });
    picture.style.setProperty('--late', (act ? act.time - 1 : 0) + 's');   // the friends come when the show is nearly over

    later(0.7, sayWord);
    let t = 2.3;                                                               // C ... A ... T ... CAT!
    for (let i = 0; i < letters.length;) {
      let end = i + 1; while (end < letters.length && word.sounds[end] === word.sounds[i]) end++;       // SH is one sound
      const from = i, to = end; later(t, () => { speak(from, true); for (let k = from; k < to; k++) replay(letters[k], 'is-hop'); });
      t += 0.8; i = end;
    }
    later(t + 0.25, sayWord);
    later(t + 4.5, next);
  }
  function copy(img, cls) {
    const box = document.createElement('span'), el = img.cloneNode(); box.className = cls; box.append(el);
    el.alt = cls === 'main' ? word.text : ''; el.draggable = false; return box;
  }
  function sayWord() {
    if (document.hidden) return;
    Voice.say('words', word.text, { start: () => { replay(picture, 'is-said'); letters.forEach((el, i) => later(i * 0.06, () => replay(el, 'is-hop'))); } });
  }
  /** typing or tapping during the party makes more party */
  let lastParty = 0;
  function party(x, y) {
    if (game.classList.contains('is-leaving')) return;
    if (performance.now() - lastParty < 180) return; lastParty = performance.now();
    const W = game.clientWidth, H = game.clientHeight;
    replay(picture, 'is-poked'); SFX.play('hit', notes++);
    FX.play(null, { x: x || rand(W * 0.15, W * 0.85), y: y || rand(H * 0.2, H * 0.7), s: Math.min(W, H) * 0.22, ch: pick([...word.text]) });
  }

  /* ------------------------------------------- the keyboard on the screen */
  const spots = {};                                                            // KeyQ -> the button at that place
  let latin = null;                                                            // does the real keyboard write A to Z? null: not known yet
  ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].forEach((row) => {
    const line = document.createElement('div'); line.className = 'row';
    [...row].forEach((ch) => {
      const k = document.createElement('button'); k.type = 'button'; k.className = 'key'; k.tabIndex = -1; label(k, ch); spots['Key' + ch] = k;
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); k.classList.add('is-down'); press(k.dataset.key); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => k.addEventListener(t, () => k.classList.remove('is-down')));
      line.append(k);
    });
    keyboard.append(line);
  });
  function label(k, ch) { k.dataset.key = ch; k.textContent = ch; }
  function keyOf(ch) { return $(`.key[data-key="${ch}"]`, keyboard); }
  /** French, German ... keyboards have some letters in other places: show them where they really are */
  function learn(code, ch) {
    if (code === 'Semicolon' && ch === 'M' && !spots.Semicolon) {              // French: the M is on the right of the L
      spots.Semicolon = keyOf('M'); spots.KeyM = null; keyboard.children[1].append(spots.Semicolon);
    }
    const here = spots[code], there = keyOf(ch); if (!here || !there || here === there) return;
    const old = here.dataset.key; label(here, ch); label(there, old);
  }
  if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
    navigator.keyboard.getLayoutMap().then((map) => {
      for (const code of ['Semicolon', ...Object.keys(spots)]) { const ch = (map.get(code) || '').toUpperCase(); if (/^[A-Z]$/.test(ch)) { latin = true; learn(code, ch); } }
    }).catch(() => {});
  }

  /* ------------------------------------------- the real keyboard */
  /** the letter a key stands for, or '' */
  function letterOf(e) {
    const k = e.key || '', place = /^Key([A-Z])$/.exec(e.code || '');
    const ch = k === 'İ' || k === 'ı' ? 'I' : k.length === 1 ? k.toUpperCase() : '';
    if (/^[A-Z]$/.test(ch)) { latin = true; learn(e.code, ch); return ch; }
    if (!place) return '';
    if (/^[ -~]$/.test(k)) return latin ? '' : place[1];                       // a comma or a quote where English has a letter
    if (k !== 'Dead' && k !== 'Process' && k !== 'Unidentified') latin = false;
    return place[1];                                                           // Persian, Arabic, Russian ...: the key at the same place
  }
  function press(ch) {
    const screen = game.dataset.screen;
    if (screen === 'start') return play();
    if (screen === 'reveal' || at >= letters.length) { if (screen === 'reveal') party(); return; }
    if (ch === word.text[at]) hit(); else miss(ch && keyOf(ch));
  }

  addEventListener('keydown', (e) => {
    if (!e.key || e.ctrlKey || e.metaKey || e.altKey && !e.getModifierState('AltGraph') || /^F\d+$/.test(e.key)) return;
    const screen = game.dataset.screen, onButton = e.target.closest && e.target.closest('#start button, #tools button');
    if (e.key === 'Escape') { if (!document.fullscreenElement && screen !== 'start') home(); return; }
    if (screen === 'start' && /^Arrow/.test(e.key)) { e.preventDefault(); const n = +saved.level + (/Right|Down/.test(e.key) ? 1 : -1); if (WORDS[n]) setLevel(n, true); return; }
    if ((e.key === 'Enter' || e.key === ' ') && onButton || e.key === 'Tab' && screen === 'start') return;           // the browser presses the button
    const ch = letterOf(e), k = ch && keyOf(ch);
    if (k) k.classList.add('is-down');
    if (e.key.length === 1 || /^(Tab|Backspace|Enter|Arrow|Page|Home|End)/.test(e.key)) e.preventDefault();          // no scrolling, no going back
    if (e.repeat) return;
    if (ch) press(ch);
    else if (e.key === ' ' || e.key === 'Enter') {
      if (screen === 'start') play();
      else if (screen === 'play') { if (at < letters.length) call(0); }
      else if (performance.now() - opened > 2500) next(); else party();         // little hands hit the space bar all the time: do not skip the picture
    } else if (e.key.length === 1 && screen === 'play' && at < letters.length) miss();
  });
  addEventListener('keyup', (e) => { const k = keyOf(letterOf(e) || '-'); if (k) k.classList.remove('is-down'); });
  addEventListener('blur', () => $$('.is-down', keyboard).forEach((k) => k.classList.remove('is-down')));

  /* ------------------------------------------- buttons */
  function home() { show('start'); game.classList.remove('is-leaving'); FX.hurry(); letters = []; wordBox.replaceChildren(); picture.replaceChildren(); clearHelp(); }
  /** the curtain falls, everybody jumps off the stage, and it opens again for the next word */
  function next() {
    if (game.dataset.screen !== 'reveal' || game.classList.contains('is-leaving')) return;
    cancel(...timers); Voice.stop(); FX.hurry(5); game.classList.add('is-leaving'); SFX.play('whoosh');
    const curtain = $('.house'), closed = (e) => { if (e && e.target !== curtain) return; curtain.removeEventListener('transitionend', closed); if (game.classList.contains('is-leaving')) play(); };
    curtain.addEventListener('transitionend', closed); later(1, closed);       // a slow computer needs a little longer to close it
  }
  function setLevel(n, sound) {
    saved.level = n; save();
    $$('#levels button').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.level === +n)));
    if (sound) for (let i = 0; i < n; i++) SFX.play('hit', i, i * 0.1);
  }
  $('#home').addEventListener('click', home);
  /* Small hands slap, slide or use two fingers, and the browser does not call that a click. So these buttons answer as soon as they are touched. */
  const start = () => { if (game.dataset.screen === 'start') play(); };
  ['pointerdown', 'click'].forEach((t) => {
    $('#play').addEventListener(t, start);
    $('#next').addEventListener(t, next);
    $$('#levels button').forEach((b) => b.addEventListener(t, () => { if (t !== 'click' || +saved.level !== +b.dataset.level) setLevel(+b.dataset.level, true); }));
  });
  game.addEventListener('pointerdown', (e) => { if (game.dataset.screen === 'reveal' && !e.target.closest('button')) party(e.clientX, e.clientY); });
  const full = $('#full');
  if (!document.fullscreenEnabled) full.hidden = true;
  full.addEventListener('click', () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    document.documentElement.requestFullscreen().then(() => { if (navigator.keyboard && navigator.keyboard.lock) return navigator.keyboard.lock(); }).catch(() => {});
  });
  $$('#tools button, #next, #play, #levels button').forEach((b) => ['pointerup', 'click'].forEach((t) => b.addEventListener(t, () => b.blur())));     // so the space bar does not press it again

  /* ------------------------------------------- the browser */
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((t) => addEventListener(t, Voice.unlock, true));     // sound is only allowed after a press
  ['contextmenu', 'dragstart', 'selectstart', 'gesturestart'].forEach((t) => addEventListener(t, (e) => e.preventDefault()));
  addEventListener('touchend', (e) => { if (e.cancelable && e.target.closest && !e.target.closest('#start, #next, #tools')) e.preventDefault(); }, { passive: false });      // iPad: fast tapping must not zoom
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Voice.stop();
    else if (game.dataset.screen === 'play' && at < letters.length) call(0.6);
  });

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  FX.calm = calm.matches; calm.addEventListener('change', () => { FX.calm = calm.matches; });
  FX.onSound = (name, delay) => SFX.play(name, undefined, delay);
  FX.onBusy = (busy) => game.classList.toggle('is-busy', busy);                // the awaited letter stays in front of the effects
  FX.init($('#fx')); FX.loadSprites('img/fx/');
  setLevel(saved.level);
  if (document.fonts && window.CSS && CSS.supports('font-tech(color-COLRv1)')) {
    document.fonts.load('700 100px "Letters Toy"').then((f) => { FX.toy = f.length > 0; }).catch(() => {});
    document.fonts.forEach((f) => f.load().catch(() => {}));                   // all colours of the letters, before they are needed
  }
  game.dataset.screen = 'start';
})();

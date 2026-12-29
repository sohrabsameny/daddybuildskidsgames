/*
 * The page for parents: what the puzzles are good for, how hard they are now, and the few switches.
 * It opens when the wheel is held for a moment, so a child does not get here by accident.
 */
(function (PW) {
  'use strict';
  const { h } = PW;
  const AREAS = [
    ['think', 'Thinking', 'Find the rule, compare, draw a conclusion.'], ['see', 'Seeing', 'Turn, fold and put together in the head.'], ['plan', 'Planning', 'Think first, then move.'],
    ['remember', 'Remembering', 'Keep something in mind for a moment and work with it.'], ['look', 'Looking closely', 'Stay with one thing and look exactly. There is no clock.'], ['words', 'Words and knowledge', 'What things are called and what belongs together.'], ['make', 'Making', 'Nothing is right or wrong here. What your child makes stands in the paper world afterwards.'],
  ];
  const p = (...text) => h('p', {}, text);

  PW.parents = (box, leave) => {
    const S = PW.save;
    const press = (label, on, fn) => { const b = h('button', { type: 'button', 'aria-pressed': on === undefined ? undefined : String(on) }, label); b.addEventListener('click', () => fn(b)); return b; };
    /** builds the page again; the place and the button that has the keyboard stay */
    const again = () => { const all = () => [...box.querySelectorAll('button')], y = box.scrollTop, i = all().indexOf(document.activeElement); PW.keep(); PW.parents(box, leave); box.scrollTop = y; if (i >= 0) all()[i]?.focus({ preventScroll: true }); };
    /** another age: what has hardly been played moves with it, and the rest of the open page is chosen anew */
    const grow = (age) => { const more = age - S.age; S.age = age; S.run = 0; for (const id in S.kinds) { const k = S.kinds[id]; if (!k.n) delete S.kinds[id]; else if (k.n < 4 && !PW.kinds[id]?.ears) k.at = PW.clamp(k.at + more, 1, 10); } if (S.page) S.page.plan = []; again(); };
    const level = (k) => {
      const r = PW.game.record(k.id), now = Math.round(r.at), step = (d) => { r.at = PW.clamp(now + d, 1, 10); S.kinds[k.id] = r; S.run = 0; again(); };
      return h('span', { class: 'level' }, press('−', undefined, () => step(-1)), h('span', { class: 'bar', role: 'img', 'aria-label': `level ${now} of 10` }, PW.range(10, (i) => h('i', { class: i < now ? 'on' : '' }))), h('b', { class: 'n', 'aria-hidden': 'true' }, String(now)), press('+', undefined, () => step(1)));
    };
    const table = AREAS.flatMap(([a, title, text]) => {
      const list = Object.values(PW.kinds).filter((k) => k.area === a); if (!list.length) return [];
      return [h('h3', {}, title), p(text), h('table', {}, h('tbody', {}, list.map((k) => h('tr', { class: k.from > S.age ? 'later' : '' }, h('td', {}, PW.kindIcon(k)),
        h('td', {}, h('b', {}, k.name), h('small', {}, `${k.trains}${k.test ? ` · related to “${k.test}”` : ''}${k.from > S.age ? ` · from ${k.from} years` : ''}`)), h('td', { class: 'num' }, a === 'make' ? null : level(k), h('small', {}, S.kinds[k.id]?.n ? `solved ${S.kinds[k.id].n} time${S.kinds[k.id].n > 1 ? 's' : ''}` : 'not played yet'))))))];
    });
    let sure = false;
    box.replaceChildren(
      h('h1', {}, 'For parents'),
      p('Ten puzzles make one page of the book, about 10 to 15 minutes. Every solved puzzle folds a new piece out of the paper. Then the page is full, evening comes, and that is a good moment to stop.'),
      h('h2', {}, 'How old is your child?'),
      p('The age sets where each kind of puzzle starts and which kinds come: some begin at 5, so change it on the birthday. After that the puzzles follow your child: clean answers make them harder, many mistakes make them easier.'),
      h('div', { class: 'set' }, PW.range(7, (i) => press(i === 6 ? '10+' : String(i + 4), S.age === i + 4, () => grow(i + 4)))),
      h('h2', {}, 'Voice and sound'),
      h('div', { class: 'set' }, press(`Voice: ${S.voice ? 'on' : 'off'}`, S.voice, () => { S.voice = !S.voice; if (!S.voice) PW.audio.hush(); again(); }), press(`Music and sounds: ${S.sound ? 'on' : 'off'}`, S.sound, () => { S.sound = !S.sound; if (!S.sound) PW.audio.still(); again(); })),
      p('“Listen and find the picture” teaches English words. It begins with the easiest ones at every age, and it is left out when the voice is off. All other puzzles explain themselves: the paper hand solves an example the first time, and again when a new rule begins.'),
      h('h2', {}, 'The puzzles and their levels'),
      p('Each kind has ten levels. The first suits the youngest age of that kind, and each further one is roughly a year harder. You can change a level here with − and +.'),
      ...table,
      h('h2', {}, 'How to help'),
      h('ul', {}, ['One page a day is plenty. Little and often is better than long.', 'Sit next to your child if you can, and wait. Thinking looks like doing nothing.', 'Ask “How did you find that out?” instead of saying “right” or “wrong”. Explaining is where most of the learning happens.', 'Praise the effort and the way (“You looked very carefully”), not being clever.', 'The hand shows the example again. The lamp helps in three steps: where to look, a smaller task, and at last the next step.', 'Build it for real: blocks, jigsaws, folding paper and drawing train the same things, and they are even better with real hands.'].map((t) => h('li', {}, t))),
      h('h2', {}, 'This is not a test'),
      p('The puzzles use the same kinds of tasks as well-known tests for children, for example the Wechsler tests, but every puzzle here is our own. The levels say nothing about intelligence, and no program can measure it like this. If your child will take a real test, tell the psychologist that your child has practised such tasks: practice can change the result.'),
      h('h2', {}, 'Start again'),
      h('div', { class: 'set' }, press('Delete all books and levels', undefined, (b) => { if (!sure) { sure = true; b.textContent = 'Really delete everything? Press again.'; b.classList.add('sure'); return; } PW.forget(); leave(); })),
      p('Everything is kept only on this device. Nothing is sent anywhere.'),
    );
  };
}(globalThis.PW = globalThis.PW || {}));

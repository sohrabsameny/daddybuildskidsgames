/*
 * Invents thousands of puzzles of every kind and every level and solves them again in another way:
 *
 *     node tools/check-puzzles.js              all kinds, 150 puzzles per level
 *     node tools/check-puzzles.js matrix 2000  one kind, 2000 puzzles per level
 *
 * It complains when a puzzle has no answer or more than one, when a level cannot be made, and when a
 * level always gives the same few puzzles.
 */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
require(path.join(root, 'js/kit.js'));
let bad = 0;
for (const f of fs.readdirSync(path.join(root, 'js/puzzles')).sort((a, b) => (b === 'think.js') - (a === 'think.js'))) { try { require(path.join(root, 'js/puzzles', f)); } catch (e) { bad++; console.log(`BAD  ${f}: ${e.message}`); } }
const [want, times = 150] = process.argv.slice(2);
if (want && want !== 'all' && !PW.kinds[want]) { console.log(`there is no kind "${want}", only: ${Object.keys(PW.kinds).join(' ')}`); process.exit(1); }
for (const k of Object.values(PW.kinds)) {
  if (want && want !== k.id && want !== 'all') continue;
  const t0 = Date.now(), notes = [];
  for (let level = 1; level <= 10; level++) {
    const seen = new Set(), wrong = {};
    for (let i = 0; i < times; i++) {
      try {
        const p = k.make(level, PW.random(i * 7919 + level * 104729 + k.id.length * 31)); if (JSON.stringify(JSON.parse(JSON.stringify(p))) !== JSON.stringify(p)) wrong['is not plain data'] = 1;
        seen.add(JSON.stringify(p)); const c = k.check ? k.check(p) : 'has no check()'; if (c) wrong[c] = (wrong[c] || 0) + 1;
      } catch (e) { wrong[e.message] = (wrong[e.message] || 0) + 1; }
    }
    for (const w in wrong) { bad++; notes.push(`level ${level}: ${w} (${wrong[w]}x)`); }
    if (seen.size < Math.min(Math.ceil(times / 3), k.few || 12)) { bad++; notes.push(`level ${level}: only ${seen.size} different puzzles`); }
  }
  console.log(`${notes.length ? 'BAD' : 'ok '} ${k.id.padEnd(12)} ${((Date.now() - t0) / 10 / times).toFixed(1)} ms per puzzle`); notes.forEach((n) => console.log('      ' + n));
}
console.log(bad ? `${bad} problems` : 'no problems: every puzzle can be solved, and where one answer has to be picked only one is right'); process.exit(bad ? 1 : 0);

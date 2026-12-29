/*
 * The melodies for the music box, one for every paper world. All of them are old and free for everybody.
 * A melody has ten phrases: every solved puzzle plays the next one, and in the evening of a world the
 * whole melody is heard.
 *
 *   [ 'e5 e5 f5:.5 -:1', 'C G7,C', 1 ]
 *     notes with their octave and length in beats (1 when nothing is written), "-" is a rest,
 *     chords for the quiet accompaniment: one per bar, "G7,C" shares a bar,
 *     the number of beats before the first full bar (left out when there are none)
 */
(function (PW) {
  'use strict';
  PW.TUNES = {
    /* Ludwig van Beethoven, Ode to Joy, 1824 */
    meadow: { beats: 4, bpm: 112, key: 0, phrases: [
      ['e5 e5 f5 g5 g5 f5 e5 d5', 'C G'], ['c5 c5 d5 e5 e5:1.5 d5:.5 d5:2', 'C G'],
      ['e5 e5 f5 g5 g5 f5 e5 d5', 'C G'], ['c5 c5 d5 e5 d5:1.5 c5:.5 c5:2', 'C G7,C'],
      ['d5 d5 e5 c5 d5 e5:.5 f5:.5 e5 c5', 'G,C G,C'], ['d5 e5:.5 f5:.5 e5 d5 c5 d5 g4:2', 'G,E Am,G'],
      ['e5 e5 f5 g5 g5 f5 e5 d5', 'C G'], ['c5 c5 d5 e5 d5:1.5 c5:.5 c5:2', 'C G7,C'],
      ['e6 e6 f6 g6 g6 f6 e6 d6', 'C G'], ['c6 c6 d6 e6 d6:1.5 c6:.5 c6:2', 'C G7,C']] },
    /* My Bonnie lies over the ocean, Scottish folk song */
    sea: { beats: 3, bpm: 150, key: 2, phrases: [
      ['g4 e5 d5 c5 d5 c5 a4 g4 e4:4', 'C F C C', 1], ['g4 e5 d5 c5 c5 b4 c5 d5:5', 'C D7 G G7', 1],
      ['g4 e5 d5 c5 d5 c5 a4 g4 e4:4', 'C F C C', 1], ['g4 a4 d5 c5 b4 a4 b4 c5:6', 'F G7 C C', 1],
      ['g4:3 c5:3 a4:3 d5:3', 'C C F Dm'], ['b4 b4 b4 b4 a4 b4 c5:2 d5 e5:3', 'G G7 C C'],
      ['g4:3 c5:3 a4:3 d5:3', 'C C F Dm'], ['b4 b4 b4 b4 a4 b4 c5:5', 'G G7 C C'],
      ['g5 e6 d6 c6 d6 c6 a5 g5 e5:4', 'C F C C', 1], ['g5 a5 d6 c6 b5 a5 b5 c6:6', 'F G7 C C', 1]] },
    /* Johannes Brahms, Lullaby, 1868 */
    forest: { beats: 3, bpm: 88, key: 5, phrases: [
      ['e4:.5 e4:.5 g4:1.5 e4:.5 e4 g4:2', 'C C', 1], ['e4:.5 g4:.5 c5 b4:1.5 a4:.5 a4 g4', 'C C', 1],
      ['d4:.5 e4:.5 f4 d4 d4:.5 e4:.5 f4:2', 'G7 G7', 1], ['d4:.5 f4:.5 b4:.5 a4:.5 g4 b4 c5:2', 'G7 C', 1],
      ['c4:.5 c4:.5 c5:2 a4:.5 f4:.5 g4:2', 'F C', 1], ['e4:.5 c4:.5 f4 g4 a4 g4:2', 'G7 C', 1],
      ['c4:.5 c4:.5 c5:2 a4:.5 f4:.5 g4:2', 'F C', 1], ['e4:.5 c4:.5 f4 e4 d4 c4:2', 'G7 C', 1],
      ['c5:.5 c5:.5 c6:2 a5:.5 f5:.5 g5:2', 'F C', 1], ['e5:.5 c5:.5 f5 e5 d5 c5:3', 'G7 C', 1]] },
    /* Johann Pachelbel, Canon in D, about 1690 */
    snow: { beats: 4, bpm: 112, key: 0, phrases: [
      ['f#5:2 e5:2 d5:2 c#5:2', 'D,A Bm,F#m'], ['b4:2 a4:2 b4:2 c#5:2', 'G,D G,A'],
      ['d5 f#5 a5 g5 f#5 d5 f#5 e5', 'D,A Bm,F#m'], ['d5 b4 d5 a5 g5 b5 a5 g5', 'G,D G,A'],
      ['f#5 d5 e5 c#6 d6 f#6 a6 a5', 'D,A Bm,F#m'], ['b5 g5 a5 f#5 d5 d6 d6:1.5 c#6:.5', 'G,D G,A'],
      ['a5 f#5:.5 g5:.5 a5 f#5:.5 g5:.5 a5:.5 a4:.5 b4:.5 c#5:.5 d5:.5 e5:.5 f#5:.5 g5:.5', 'D,A Bm,F#m'],
      ['f#5 d5:.5 e5:.5 f#5 f#4:.5 g4:.5 a4:.5 b4:.5 a4:.5 g4:.5 a4:.5 f#4:.5 g4:.5 a4:.5', 'G,D G,A'],
      ['d6:2 c#6:2 b5:2 a5:2', 'D,A Bm,F#m'], ['g5:2 f#5:2 e5:2 c#5:2 d5:4', 'G,D G,A D']] },
    /* Christian Petzold, Minuet in G, before 1725 (long believed to be by Bach) */
    town: { beats: 3, bpm: 126, key: 0, phrases: [
      ['d5 g4:.5 a4:.5 b4:.5 c5:.5 d5 g4 g4', 'G G'], ['e5 c5:.5 d5:.5 e5:.5 f#5:.5 g5 g4 g4', 'C G'],
      ['c5 d5:.5 c5:.5 b4:.5 a4:.5 b4 c5:.5 b4:.5 a4:.5 g4:.5', 'Am G'], ['f#4 g4:.5 a4:.5 b4:.5 g4:.5 a4:3', 'D7 D7'],
      ['d5 g4:.5 a4:.5 b4:.5 c5:.5 d5 g4 g4', 'G G'], ['e5 c5:.5 d5:.5 e5:.5 f#5:.5 g5 g4 g4', 'C G'],
      ['c5 d5:.5 c5:.5 b4:.5 a4:.5 b4 c5:.5 b4:.5 a4:.5 g4:.5', 'Am G'], ['a4 b4:.5 a4:.5 g4:.5 f#4:.5 g4:3', 'D7 G'],
      ['c6 d6:.5 c6:.5 b5:.5 a5:.5 b5 c6:.5 b5:.5 a5:.5 g5:.5', 'Am G'], ['a5 b5:.5 a5:.5 g5:.5 f#5:.5 g5:3', 'D7 G']] },
    /* Ah! vous dirai-je, maman (Twinkle, twinkle, little star), French folk song, 1761 */
    space: { beats: 4, bpm: 108, key: 0, phrases: [
      ['c5 c5 g5 g5 a5 a5 g5:2', 'C F,C'], ['f5 f5 e5 e5 d5 d5 c5:2', 'F,C G7,C'],
      ['g5 g5 f5 f5 e5 e5 d5:2', 'C,F C,G'], ['g5 g5 f5 f5 e5 e5 d5:2', 'C,F C,G7'],
      ['c5 c5 g5 g5 a5 a5 g5:2', 'C F,C'], ['f5 f5 e5 e5 d5 d5 c5:2', 'F,C G7,C'],
      ['c6:.5 b5:.5 c6:.5 e6:.5 g5:.5 f#5:.5 g5:.5 e5:.5 a5:.5 c6:.5 b5:.5 a5:.5 g5:2', 'C F,C'],
      ['f5:.5 a5:.5 g5:.5 f5:.5 e5:.5 g5:.5 f5:.5 e5:.5 d5:.5 f5:.5 e5:.5 d5:.5 c5:2', 'F,C G7,C'],
      ['c6 c6 g6 g6 a6 a6 g6:2', 'C F,C'], ['f6 f6 e6 e6 d6 d6 c6:2', 'F,C G7,C']] },
    /* Edvard Grieg, Morning Mood, 1875 */
    savanna: { beats: 6, bpm: 178, key: 4, phrases: [
      ['g5 e5 d5 c5 d5 e5 g5 e5 d5 c5 d5:.5 e5:.5 d5:.5 e5:.5', 'C Am'], ['g5 e5 g5 a5 e5 a5 g5 e5 d5 c5:3', 'C,Am C'],
      ['b5 g#5 f#5 e5 f#5 g#5 b5 g#5 f#5 e5 f#5:.5 g#5:.5 f#5:.5 g#5:.5', 'E C#m'], ['b5 g#5 b5 c#6 g#5 c#6 b5 g#5 f#5 e5:3', 'E,C#m E'],
      ['c6 a5 g5 f5 g5 a5 c6 a5 g5 f5 g5:.5 a5:.5 g5:.5 a5:.5', 'F Dm'], ['c6 a5 c6 d6 a5 d6 c6 a5 g5 f5:3', 'F,Dm F'],
      ['g5:3 f5:3 e5:3 d5:3', 'C,G C,G7'], ['g5 e5 d5 c5 d5 e5 g5 e5 d5 c5 d5:.5 e5:.5 d5:.5 e5:.5', 'C Am'],
      ['g5 e5 g5 a5 e5 a5 g5 e5 a5 c6:3', 'C,Am C'], ['g6 e6 d6 c6 d6 e6 c6:6', 'C C']] },
    /* Greensleeves, English song, 1580 */
    castle: { beats: 6, bpm: 172, key: 0, phrases: [
      ['a4 c5:2 d5 e5:1.5 f5:.5 e5 d5:2 b4 g4:1.5 a4:.5 b4', 'Am G', 1], ['c5:2 a4 a4:1.5 g#4:.5 a4 b4:2 g#4 e4:2', 'Am E'],
      ['a4 c5:2 d5 e5:1.5 f5:.5 e5 d5:2 b4 g4:1.5 a4:.5 b4', 'Am G', 1], ['c5:1.5 b4:.5 a4 g#4:1.5 f#4:.5 g#4 a4:6', 'Am,E Am'],
      ['g5:3 g5:1.5 f#5:.5 e5 d5:2 b4 g4:1.5 a4:.5 b4', 'C G'], ['c5:2 a4 a4:1.5 g#4:.5 a4 b4:2 g#4 e4:3', 'Am E'],
      ['g5:3 g5:1.5 f#5:.5 e5 d5:2 b4 g4:1.5 a4:.5 b4', 'C G'], ['c5:1.5 b4:.5 a4 g#4:1.5 f#4:.5 g#4 a4:6', 'Am,E Am'],
      ['g6:3 g6:1.5 f#6:.5 e6 d6:2 b5 g5:1.5 a5:.5 b5', 'C G'], ['c6:1.5 b5:.5 a5 g#5:1.5 f#5:.5 g#5 a5:6', 'Am,E Am']] },
  };

  /* ------------------------------------------- reading the notes */
  const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  /** 'f#5' -> 78, the number of the key on a piano */
  PW.pitch = (n) => 12 * (+n.slice(-1) + 1) + STEP[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' && n.length > 2 ? -1 : 0);
  function chord(name) {
    const m = /^([A-G])([#b]?)(m?)(7?)$/.exec(name); if (!m) throw new Error('chord ' + name);
    const root = STEP[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return [0, m[3] ? 3 : 4, 7, m[4] ? 10 : 12].map((i) => root + i);
  }
  /** one phrase as a list of { t, d, p, v }: start and length in beats, pitch, loudness */
  PW.readPhrase = (tune, i) => {
    const [notes, chords, before = 0] = tune.phrases[i], out = [];
    let t = 0;
    for (const n of notes.split(/\s+/)) { const [p, d] = n.split(':'), len = d === undefined ? 1 : +d; if (p !== '-') out.push({ t, d: len, p: PW.pitch(p) + tune.key, v: 1 }); t += len; }
    const length = t, bar = tune.beats, way = bar === 4 ? [0, 2, 1, 2] : bar === 3 ? [0, 2, 1] : [0, 2, 3, 1, 3, 2];
    chords.split(' ').forEach((c, k) => c.split(',').forEach((name, half, all) => {
      const q = chord(name), from = before + k * bar + (half * bar) / all.length, n = bar / all.length;
      for (let b = 0; b < n; b++) { const at = from + b; if (at < length - 0.01) out.push({ t: at, d: 1, p: 48 + tune.key + q[way[b % way.length]] + (b % way.length ? 12 : 0), v: b ? 0.3 : 0.42 }); }
    }));
    return { notes: out.sort((a, b) => a.t - b.t), beats: length };
  };
}(globalThis.PW = globalThis.PW || {}));

/*
 * All sound of the game.
 *
 *   Voice  plays the recorded letter sounds and words from js/sounds.js
 *   SFX    makes every other sound (pops, chimes, whooshes ...) on the fly
 */
(function () {
  'use strict';

  let ctx, out, voiceBus, sfxBus, noiseBuf, playing = null;
  const buffers = new Map();

  /** must be called from a key press, click or tap: browsers stay silent until then */
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) { /* old */ }     // iPad, iPhone: also with the switch on "silent"
      out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 6; out.connect(ctx.destination);
      voiceBus = ctx.createGain(); voiceBus.gain.value = 1.5; voiceBus.connect(out);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(out);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  /* ----------------------------------------------------------------- voice */
  function load(kind, key) {
    const id = kind + ':' + key;
    if (!buffers.has(id)) {
      const text = window.SOUNDS && SOUNDS[kind] && SOUNDS[kind][key];
      buffers.set(id, !text || !ctx ? Promise.resolve(null) : new Promise((ok) => {
        const raw = atob(text), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const p = ctx.decodeAudioData(bytes.buffer, ok, () => ok(null)); if (p && p.catch) p.catch(() => ok(null));
      }));
      if (!ctx) buffers.delete(id);
    }
    return buffers.get(id) || Promise.resolve(null);
  }

  const Voice = {
    unlock,
    prepare(codes, word) { codes.forEach((c) => load('letters', c)); if (word) load('words', word); },

    /**
     * Says a letter sound ('letters', 'AE') or a word ('words', 'CAT'). Very short sounds
     * (k, t, p ...) are said twice so that they can be heard well; on.once says them once.
     * on.start(seconds) and on.end() let the letter on the screen move with the voice.
     */
    async say(kind, key, on = {}) {
      const mine = {}; Voice.stop(); playing = mine; mine.end = on.end;
      const buf = await load(kind, key);
      if (playing !== mine) return;                          // something newer was said meanwhile
      if (!buf || ctx.state !== 'running') return buf ? done(mine) : speakFallback(kind, key, on, mine);
      const times = kind === 'letters' && buf.duration < 0.3 && !on.once ? [0, buf.duration + 0.3] : [0], length = times[times.length - 1] + buf.duration;
      mine.src = times.map((t) => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(voiceBus); s.start(ctx.currentTime + t); return s; });
      mine.src[mine.src.length - 1].onended = () => done(mine);
      duck(length); if (on.start) on.start(length);
    },
    stop() {
      if (!playing) return;
      const old = playing; if (old.src) old.src.forEach((s) => { s.onended = null; s.stop(); });
      if (old.tts) speechSynthesis.cancel(); done(old);
    },
  };
  function done(it) { if (playing === it) playing = null; const end = it.end; it.end = null; if (end) end(); }
  /** a word that was added to words.js without a recording is read by the computer's own voice */
  function speakFallback(kind, key, on, mine) {
    if (kind !== 'words' || !window.speechSynthesis) return done(mine);
    const u = new SpeechSynthesisUtterance(key.toLowerCase()); u.lang = 'en-US'; u.rate = 0.7; mine.tts = true;
    u.onend = u.onerror = () => done(mine);
    speechSynthesis.speak(u); if (on.start) on.start(0.8);
  }
  function duck(sec) {                                       // effects step back while the voice speaks
    const t = ctx.currentTime, q = sfxBus.gain;
    q.cancelScheduledValues(t); q.setTargetAtTime(0.16, t, 0.01); q.setTargetAtTime(0.5, t + sec, 0.15);
  }

  /* --------------------------------------------------------------- effects */
  /** one tone: f start pitch, to end pitch, t delay, d length, v volume */
  function tone({ f = 440, to = f, type = 'sine', t = 0, d = 0.2, v = 0.3, a = 0.004, vib = 0 }) {
    const s = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, s); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + d);
    if (vib) { const l = ctx.createOscillator(), q = ctx.createGain(); l.frequency.value = 7; q.gain.value = vib; l.connect(q); q.connect(o.frequency); l.start(s); l.stop(s + d); }
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    o.connect(g); g.connect(sfxBus); o.start(s); o.stop(s + d + 0.02);
  }
  /** filtered noise: wind, splashes, booms */
  function noise({ f = 1000, to = f, q = 1, kind = 'bandpass', t = 0, d = 0.3, v = 0.3, a = 0.005 }) {
    const s = ctx.currentTime + t, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; n.loop = true; b.type = kind; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to !== f) b.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + d);
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    n.connect(b); b.connect(g); g.connect(sfxBus); n.start(s, Math.random()); n.stop(s + d + 0.02);
  }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093];     // C major pentatonic
  const note = (i) => SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length];
  const r = (a, b) => a + (b - a) * Math.random();
  const bell = (f, t = 0, v = 0.22, d = 0.9) => { tone({ f, t, v, d }); tone({ f: f * 2.76, t, v: v * 0.25, d: d * 0.4 }); tone({ f: f * 2, t, v: v * 0.3, d: d * 0.7 }); };
  const some = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };

  const SFX = {
    /* the game's own sounds */
    hit: (i = 0) => { bell(note(i), 0, 0.3, 0.7); tone({ f: note(i) / 2, type: 'triangle', d: 0.18, v: 0.2 }); },
    miss: () => { tone({ f: 210, to: 150, type: 'triangle', d: 0.16, v: 0.28 }); tone({ f: 170, to: 125, type: 'triangle', t: 0.14, d: 0.2, v: 0.24 }); },
    tada: () => { [0, 2, 3, 5].forEach((n, i) => { bell(note(n), i * 0.09, 0.24, 1.1); tone({ f: note(n) / 2, type: 'triangle', t: i * 0.09, d: 0.4, v: 0.14 }); }); [0, 2, 3, 5, 7].forEach((n) => bell(note(n), 0.42, 0.13, 1.8)); noise({ f: 7000, kind: 'highpass', t: 0.42, d: 1.1, v: 0.1 }); },
    /* sounds for the effects */
    pop: () => tone({ f: 320, to: 900, d: 0.09, v: 0.4 }),
    pops: () => some(9, (i) => tone({ f: r(260, 520), to: r(800, 1300), t: i * 0.07 + r(0, 0.04), d: 0.07, v: 0.26 })),
    sparkle: () => some(10, (i) => tone({ f: note(5 + ((i * 3) % 6)) * 2, t: i * 0.055, d: 0.28, v: 0.09 })),
    chime: () => [0, 2, 4, 5].forEach((n, i) => bell(note(n), i * 0.1, 0.18, 1)),
    bell: () => bell(note(3), 0, 0.3, 1.4),
    boom: () => { tone({ f: 150, to: 42, d: 0.5, v: 0.5 }); noise({ f: 900, to: 160, q: 0.6, kind: 'lowpass', d: 0.5, v: 0.4 }); some(8, () => noise({ f: r(3000, 7000), q: 4, t: r(0.15, 0.7), d: 0.05, v: 0.13 })); },
    booms: () => [0, 0.35, 0.75].forEach((t, i) => { tone({ f: 170 - i * 20, to: 45, t, d: 0.4, v: 0.36 }); noise({ f: 1000, to: 200, kind: 'lowpass', t, d: 0.4, v: 0.3 }); some(5, () => noise({ f: r(3000, 7000), q: 4, t: t + r(0.1, 0.4), d: 0.05, v: 0.1 })); }),
    whoosh: () => noise({ f: 300, to: 2600, q: 1.4, d: 0.5, v: 0.5, a: 0.18 }),
    whooshes: () => [0, 0.28, 0.56].forEach((t) => noise({ f: r(300, 600), to: r(1800, 3000), q: 1.6, t, d: 0.4, v: 0.32, a: 0.14 })),
    boing: () => { tone({ f: 160, to: 420, type: 'triangle', d: 0.4, v: 0.4, vib: 45 }); tone({ f: 320, to: 840, d: 0.35, v: 0.12, vib: 60 }); },
    boings: () => [0, 0.32, 0.6, 0.82].forEach((t, i) => tone({ f: 170 + i * 40, to: 380 + i * 80, type: 'triangle', t, d: 0.26, v: 0.3, vib: 40 })),
    bubbles: () => some(12, (i) => { const f = r(300, 700); tone({ f, to: f * 1.9, t: i * 0.09 + r(0, 0.05), d: 0.08, v: 0.22 }); }),
    splash: () => { noise({ f: 1400, to: 500, q: 0.7, d: 0.7, v: 0.4 }); some(7, () => { const f = r(500, 1200); tone({ f, to: f * 1.6, t: r(0.1, 0.7), d: 0.06, v: 0.13 }); }); },
    rain: () => some(26, () => noise({ f: r(2000, 6000), q: 7, t: r(0, 1.3), d: 0.05, v: 0.16 })),
    wind: () => { noise({ f: 400, to: 900, q: 2.5, d: 1.5, v: 0.4, a: 0.6 }); noise({ f: 900, to: 500, q: 4, t: 0.3, d: 1.3, v: 0.2, a: 0.5 }); },
    zap: () => { tone({ f: 1500, to: 180, type: 'sawtooth', d: 0.22, v: 0.11 }); tone({ f: 700, to: 1900, t: 0.12, d: 0.2, v: 0.12 }); },
    lasers: () => [0, 0.17, 0.34, 0.51].forEach((t, i) => tone({ f: 1400 + i * 200, to: 340, type: 'triangle', t, d: 0.18, v: 0.16 })),
    slideup: () => tone({ f: 260, to: 1300, d: 0.6, v: 0.26, a: 0.03 }),
    slidedown: () => tone({ f: 1200, to: 240, d: 0.6, v: 0.24, a: 0.03 }),
    drums: () => [0, 0.14, 0.28, 0.42, 0.62].forEach((t, i) => { tone({ f: i === 4 ? 110 : 190 - i * 14, to: 60, t, d: 0.2, v: 0.42 }); noise({ f: 1800, t, d: 0.05, v: 0.13 }); }),
    march: () => some(6, (i) => { tone({ f: i % 2 ? 150 : 110, to: 60, t: i * 0.25, d: 0.12, v: 0.35 }); tone({ f: note([0, 2, 3, 2, 0, 3][i]) / 2, type: 'square', t: i * 0.25, d: 0.14, v: 0.05 }); }),
    coins: () => some(6, (i) => { const t = i * 0.12 + r(0, 0.03); tone({ f: 1975, type: 'square', t, d: 0.06, v: 0.05 }); tone({ f: 2637, type: 'square', t: t + 0.05, d: 0.2, v: 0.05 }); }),
    magic: () => { some(14, (i) => tone({ f: note(i) * 1.5, t: i * 0.04, d: 0.4, v: 0.07 })); noise({ f: 5000, kind: 'highpass', d: 0.9, v: 0.05, a: 0.3 }); },
    harp: () => some(11, (i) => tone({ f: note(i), type: 'triangle', t: i * 0.05, d: 0.6, v: 0.11 })),
    twirl: () => some(8, (i) => tone({ f: 420 + 200 * Math.sin(i), to: 720 + 200 * Math.cos(i), t: i * 0.09, d: 0.1, v: 0.15 })),
    rocket: () => { noise({ f: 200, to: 1500, q: 0.6, kind: 'lowpass', d: 1.4, v: 0.55, a: 0.15 }); tone({ f: 90, to: 500, type: 'sawtooth', d: 1.3, v: 0.05, a: 0.2 }); },
    engine: () => some(8, (i) => noise({ f: 480, to: 260, q: 1.5, t: i * 0.16, d: 0.12, v: 0.5 })),
    horn: () => { [392, 493.9].forEach((f) => tone({ f, type: 'square', d: 0.22, v: 0.055, a: 0.02 })); [392, 493.9].forEach((f) => tone({ f, type: 'square', t: 0.28, d: 0.4, v: 0.055, a: 0.02 })); },
    claps: () => some(16, () => noise({ f: r(1000, 1900), q: 1.6, t: r(0, 1), d: 0.06, v: 0.26 })),
    crunch: () => some(6, (i) => noise({ f: r(1500, 3500), q: 1.3, t: i * 0.08, d: 0.06, v: 0.36 })),
    squeaks: () => some(4, (i) => tone({ f: r(900, 1300), to: r(1500, 2000), t: i * 0.17, d: 0.1, v: 0.14 })),
    quacks: () => some(4, (i) => tone({ f: 420, to: 300, type: 'sawtooth', t: i * 0.24, d: 0.12, v: 0.1, vib: 50 })),
    birds: () => some(7, () => { const f = r(1800, 2800), t = r(0, 1.1); tone({ f, to: f * 1.35, t, d: 0.07, v: 0.09 }); tone({ f: f * 1.3, to: f, t: t + 0.08, d: 0.08, v: 0.08 }); }),
    tiles: () => some(12, (i) => tone({ f: note(i % 6), type: 'triangle', t: i * 0.06, d: 0.07, v: 0.15 })),
    stamp: () => [0, 0.2, 0.4, 0.6].forEach((t, i) => { tone({ f: 140 + i * 15, to: 60, t, d: 0.12, v: 0.4 }); noise({ f: 700, t, d: 0.05, v: 0.2 }); }),
    musicbox: () => [0, 2, 3, 5, 3, 2, 5, 7].forEach((n, i) => bell(note(n) * 2, i * 0.13, 0.1, 0.7)),
  };

  window.Voice = Voice;
  window.SFX = {
    names: Object.keys(SFX),
    play(name, arg, delay = 0) {
      if (!ctx || ctx.state !== 'running' || !SFX[name]) return;
      if (delay > 0) setTimeout(() => SFX[name](arg), delay * 1000); else SFX[name](arg);
    },
  };
})();

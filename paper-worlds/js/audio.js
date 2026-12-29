/*
 * All sound of the game: a music box, a few quiet sounds of paper and wood, and the voice.
 * Nothing is louder than a spoken word, and nothing sounds while the child is thinking.
 */
(function (PW) {
  'use strict';
  let ctx, out, music, small, voice, noise, tines = null, room, speaking = null, tune = null;
  const clips = new Map();
  const on = () => ctx && ctx.state === 'running' && PW.save.sound;

  /** must be called from a press: browsers stay silent until then */
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) { /* old */ }     // iPad: also with the switch on "silent"
      out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(ctx.destination);
      const bus = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g; };
      music = bus(0.62); small = bus(0.5); voice = bus(1.9);
      // the wooden box around the music box: a short, soft echo
      const n = Math.floor(ctx.sampleRate * 1.7), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let last = 0; for (let i = 0; i < n; i++) { last += (Math.random() * 2 - 1 - last) * 0.35; d[i] = last * (1 - i / n) ** 3.2; } }
      room = ctx.createConvolver(); room.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.32; music.connect(room); room.connect(wet); wet.connect(out);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  /* ------------------------------------------- the music box: one plucked metal tine per octave, played faster or slower */
  function tine(f) {
    const sr = ctx.sampleRate, n = Math.floor(sr * 2.6), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const parts = [[1, 0.62, 2.1], [2.002, 0.16, 3.6], [3.01, 0.05, 6], [5.43, 0.07, 19], [8.9, 0.025, 42]];
    for (const [m, v, fall] of parts) { const w = (2 * Math.PI * f * m) / sr; if (f * m > sr * 0.45) continue; for (let i = 0; i < n; i++) d[i] += Math.sin(w * i) * v * Math.exp((-fall * i) / sr); }
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / (sr * 0.0018)) * Math.min(1, (n - i) / (sr * 0.2));
    return b;
  }
  function pluck(p, when, v = 1, to = music) {
    if (!tines) tines = new Map();
    const base = PW.clamp(Math.round(p / 12) * 12, 48, 96); if (!tines.has(base)) tines.set(base, tine(440 * 2 ** ((base - 69) / 12)));
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = tines.get(base); s.playbackRate.value = 2 ** ((p - base) / 12);
    g.gain.value = v * 0.34 * (p > 84 ? 0.75 : 1); s.connect(g); g.connect(to); s.start(when); return s;
  }

  /* ------------------------------------------- paper and wood */
  function tone(f, to, t, d, v, type = 'sine') {
    const s = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + d);
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    o.connect(g); g.connect(small); o.start(s); o.stop(s + d + 0.02);
  }
  function rustle(f, to, t, d, v, q = 0.9, a = 0.02) {
    const s = ctx.currentTime + t, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + d);
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    n.connect(b); b.connect(g); g.connect(small); n.start(s, Math.random() * 0.8); n.stop(s + d + 0.02);
  }
  const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91];
  const SOUNDS = {
    take: () => { rustle(2600, 3400, 0, 0.06, 0.4, 1.2, 0.004); tone(520, 640, 0, 0.04, 0.05); },
    put: () => { tone(230, 170, 0, 0.08, 0.42); rustle(1500, 900, 0, 0.05, 0.3, 1, 0.003); },
    tock: () => { tone(196, 150, 0, 0.13, 0.34, 'triangle'); tone(392, 300, 0, 0.05, 0.1); },
    good: (i = 1) => pluck(SCALE[(i - 1) % SCALE.length], ctx.currentTime, 0.62),
    right: () => { const t = ctx.currentTime; pluck(79, t, 0.7); pluck(84, t + 0.13, 0.8); },
    page: () => { rustle(900, 2600, 0, 0.32, 0.46, 0.7, 0.1); rustle(2400, 1300, 0.2, 0.24, 0.22, 0.9, 0.05); },
    fold: (x = 0) => { rustle(1300 + 500 * x, 2300, 0, 0.16, 0.34, 1.1, 0.03); tone(180, 150, 0.13, 0.06, 0.22); },
    note: (p = 72) => pluck(p, ctx.currentTime, 0.8),
    hop: (p = 72) => { pluck(p, ctx.currentTime, 0.75); tone(300, 420, 0, 0.06, 0.12); },
    step: () => tone(260, 210, 0, 0.06, 0.36, 'triangle'),
    press: () => { rustle(1900, 1300, 0, 0.05, 0.36, 1.1, 0.003); tone(300, 240, 0, 0.05, 0.14); },
  };

  /* ------------------------------------------- music */
  function play(notes, spb, start, v, list) { for (const n of notes) list.push(pluck(n.p, start + n.t * spb, n.v * v)); }
  /** one phrase of a world's melody; "grand" adds a second voice above it. Returns its length in seconds. */
  function phrase(world, i, grand) {
    const T = PW.TUNES[world], P = PW.readPhrase(T, i), spb = 60 / T.bpm;
    if (on()) {
      still(); const t = ctx.currentTime + 0.06, src = []; tune = { src, off() {} };
      play(P.notes, spb, t, 0.9, src);
      if (grand) { play(P.notes.filter((n) => n.v === 1).map((n) => ({ ...n, p: n.p + 12 })), spb, t + 0.012, 0.36, src); const e = t + P.beats * spb; [0, 4, 7, 12].forEach((k, j) => src.push(pluck(72 + T.key + k, e + j * 0.09, 0.4))); }
    }
    return P.beats * spb;
  }
  /** the whole melody, ten phrases; onPhrase(i) is called when each begins. Returns its length in seconds. */
  function whole(world, onPhrase) {
    const T = PW.TUNES[world], spb = 60 / T.bpm, all = T.phrases.map((_, i) => PW.readPhrase(T, i)); let sum = 0; const at = all.map((p) => { const t = sum; sum += p.beats * spb; return t; });
    still(); const me = tune = { src: [], timers: [], off() { this.timers.forEach(clearTimeout); } };
    // the sound may still be waking up (the first press after a break): then everything begins a little later
    const late = ctx && !on() && PW.save.sound ? 350 : 0; let t0 = null;
    all.forEach((p, i) => me.timers.push(setTimeout(() => {
      if (tune !== me) return; if (on()) { if (t0 === null) t0 = ctx.currentTime + (i ? 0.25 : 0.1) - at[i]; play(p.notes, spb, t0 + at[i], 0.85, me.src); } onPhrase?.(i);
    }, late + Math.max(0, (at[i] * 1000 - 250) / PW.speed))));
    return sum;
  }
  /** stops the music softly */
  function still() {
    if (!tune) return; const old = tune; tune = null; old.off();
    if (!ctx) return; const t = ctx.currentTime;
    for (const s of old.src) try { s.stop(t + 0.12); } catch (e) { /* not started yet */ }
  }

  /* ------------------------------------------- the voice (recordings in js/voice.js, otherwise the voice of the device) */
  function clip(id) {
    if (!clips.has(id)) {
      if (clips.size > 60) clips.delete(clips.keys().next().value);              // the oldest one goes, so that a long afternoon does not fill the memory
      const text = PW.VOICE && PW.VOICE[id];
      clips.set(id, !text ? Promise.resolve(null) : new Promise((ok) => {
        const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const p = ctx.decodeAudioData(bytes.buffer, ok, () => ok(null)); if (p && p.catch) p.catch(() => ok(null));
      }));
    }
    return clips.get(id);
  }
  function hush() {
    const old = speaking; speaking = null; if (!old) return; duck(false);
    if (old.src) try { old.src.stop(); } catch (e) { /* over */ }
    if (old.tts) speechSynthesis.cancel(); old.end();
  }
  /** says one or more lines one after the other; the promise is kept when it is quiet again */
  async function say(ids) {
    ids = [ids].flat().filter(Boolean); hush();
    if (!ids.length || !ctx || ctx.state !== 'running' || !PW.save.voice || document.hidden) return;
    const me = speaking = { end() {} };
    duck(true);
    for (const id of ids) {
      const buf = await clip(id); if (speaking !== me) return;
      await new Promise((ok) => {
        me.end = ok;
        try {
          if (buf) { const s = me.src = ctx.createBufferSource(); s.buffer = buf; s.connect(voice); s.onended = ok; s.start(); setTimeout(ok, buf.duration * 1000 + 400); }
          else if (window.speechSynthesis && PW.LINES[id]) { const u = new SpeechSynthesisUtterance(PW.LINES[id]); u.lang = 'en-US'; u.rate = 0.8; me.tts = true; u.onend = u.onerror = ok; speechSynthesis.speak(u); setTimeout(ok, 6000); }
          else ok();
        } catch (e) { console.error(e); ok(); }
      });
      if (speaking !== me) return;
    }
    speaking = null; duck(false);
  }
  function duck(yes) { if (!ctx) return; const t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(yes ? 0.3 : 0.62, t, yes ? 0.05 : 0.3); }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hush(); still(); if (ctx) ctx.suspend().catch(() => {}); } else if (ctx) ctx.resume().catch(() => {});
  });

  /** the game never stops because a device cannot make a sound: the error is only reported */
  const safe = (fn) => (...a) => { try { const r = fn(...a); return r && r.catch ? r.catch((e) => console.error(e)) : r; } catch (e) { console.error(e); return undefined; } };
  PW.audio = {
    unlock: safe(unlock), say: safe(say), hush: safe(hush), phrase: safe(phrase), whole: safe(whole), still: safe(still),
    play: safe((name, x) => { if (on() && SOUNDS[name]) SOUNDS[name](x); }),
    get talking() { return !!speaking; },
    get state() { return ctx ? ctx.state : 'none'; },
  };
}(globalThis.PW = globalThis.PW || {}));

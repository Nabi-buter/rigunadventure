'use strict';
// ---------------------------------------------------------------------------
// Audio: hand-written chiptune tracker + synthesized sound effects (WebAudio)
// ---------------------------------------------------------------------------
const Audio_ = (() => {
  let ctx = null, master, musicBus, sfxBus, noiseBuf, verb;
  let unlocked = false;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    // small feedback echo, gives the music a cold, roomy feel
    verb = ctx.createDelay(1); verb.delayTime.value = 0.27;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    verb.connect(lp); lp.connect(fb); fb.connect(verb); lp.connect(wet); wet.connect(musicBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
  }
  function applyVolumes() {
    if (!ctx) return;
    musicBus.gain.value = Save.d.settings.music * 0.55;
    sfxBus.gain.value = Save.d.settings.sfx * 0.8;
  }
  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (!unlocked && ctx) { unlocked = true; if (pendingSong) playMusic(pendingSong, true); }
  }

  // ---------------------------------------------------------------- voices
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function freq(n) {
    const m = /^([A-G][#b]?)(-?\d)$/.exec(n);
    if (!m) return 0;
    return 440 * Math.pow(2, (NOTE[m[1]] + (parseInt(m[2]) + 1) * 12 - 69) / 12);
  }
  function tone(dest, type, f, t, dur, vol, opt = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * opt.slide), t + dur);
    if (opt.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.5; lg.gain.value = f * 0.012;
      l.connect(lg); lg.connect(o.frequency); l.start(t + 0.12); l.stop(t + dur + 0.1);
    }
    const a = opt.a || 0.005, r = opt.r || 0.05;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (opt.decay) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * opt.decay), t + Math.max(a + 0.01, dur));
    else g.gain.setValueAtTime(vol, t + Math.max(a, dur - r));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + r);
    let node = o;
    if (opt.lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = opt.lp; o.connect(f2); node = f2; }
    node.connect(g); g.connect(dest);
    if (opt.send) g.connect(verb);
    o.start(t); o.stop(t + dur + r + 0.02);
  }
  function noise(dest, t, dur, vol, opt = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = opt.type || 'bandpass';
    f.frequency.setValueAtTime(opt.f || 3000, t);
    if (opt.f2) f.frequency.exponentialRampToValueAtTime(opt.f2, t + dur);
    f.Q.value = opt.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + (opt.a || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- sfx
  const lastPlay = {};
  const SFX = {
    step(t) { noise(sfxBus, t, 0.07, 0.10, { f: rr(900, 1500), q: 0.8, type: 'lowpass' }); },
    stepIce(t) { tone(sfxBus, 'triangle', rr(1800, 2200), t, 0.03, 0.03, { decay: 0.1 }); },
    dash(t) { noise(sfxBus, t, 0.22, 0.25, { f: 600, f2: 3000, q: 0.7 }); tone(sfxBus, 'square', 180, t, 0.08, 0.06, { slide: 0.5, lp: 900 }); },
    bump(t) { tone(sfxBus, 'square', 140, t, 0.1, 0.18, { slide: 0.4, lp: 1200 }); noise(sfxBus, t, 0.12, 0.25, { f: 500, q: 0.6, type: 'lowpass' }); },
    hurt(t) { tone(sfxBus, 'square', 420, t, 0.18, 0.15, { slide: 0.35 }); noise(sfxBus, t, 0.15, 0.2, { f: 1800 }); },
    crack(t) {
      noise(sfxBus, t, 0.35, 0.35, { f: 4000, f2: 900, q: 0.6 });
      for (let i = 0; i < 5; i++) tone(sfxBus, 'triangle', rr(1800, 3600), t + i * 0.025, 0.08, 0.05, { decay: 0.05 });
    },
    poof(t) { noise(sfxBus, t, 0.25, 0.3, { f: 1200, f2: 300, q: 0.5, type: 'lowpass' }); },
    pickup(t) { [0, 4, 7, 12].forEach((n, i) => tone(sfxBus, 'square', 660 * Math.pow(2, n / 12), t + i * 0.045, 0.06, 0.07, { decay: 0.3 })); },
    fish(t) { [0, 7, 12, 16, 19].forEach((n, i) => tone(sfxBus, 'triangle', 784 * Math.pow(2, n / 12), t + i * 0.05, 0.1, 0.12, { decay: 0.3 })); },
    warm(t) { tone(sfxBus, 'sine', 330, t, 0.4, 0.06, { slide: 1.5, a: 0.1 }); },
    ember(t) { noise(sfxBus, t, 0.5, 0.25, { f: 400, f2: 2400, q: 0.5, a: 0.1 }); tone(sfxBus, 'triangle', 523, t, 0.15, 0.08, { decay: 0.3 }); tone(sfxBus, 'triangle', 784, t + 0.08, 0.2, 0.08, { decay: 0.3 }); },
    ignite(t) {
      noise(sfxBus, t, 0.8, 0.4, { f: 300, f2: 1800, q: 0.4, a: 0.05 });
      [0, 3, 7, 10, 15].forEach((n, i) => tone(sfxBus, 'square', 392 * Math.pow(2, n / 12), t + 0.05 + i * 0.06, 0.12, 0.06, { decay: 0.3, lp: 3000 }));
    },
    gate(t) { for (let i = 0; i < 6; i++) tone(sfxBus, 'square', 90 + i * 8, t + i * 0.07, 0.08, 0.1, { lp: 700 }); noise(sfxBus, t, 0.6, 0.15, { f: 300, q: 0.5 }); },
    splash(t) { noise(sfxBus, t, 0.5, 0.4, { f: 1500, f2: 300, q: 0.5 }); tone(sfxBus, 'sine', 600, t, 0.2, 0.1, { slide: 0.3 }); },
    slide(t) { noise(sfxBus, t, 0.4, 0.12, { f: 2500, f2: 1200, q: 2 }); },
    freeze(t) { [12, 7, 3, 0, -5].forEach((n, i) => tone(sfxBus, 'triangle', 880 * Math.pow(2, n / 12), t + i * 0.12, 0.3, 0.1, { decay: 0.2 })); noise(sfxBus, t, 1.2, 0.2, { f: 5000, q: 3 }); },
    throw(t) { noise(sfxBus, t, 0.12, 0.12, { f: 2000, f2: 800 }); },
    vend(t) { tone(sfxBus, 'square', 1200, t, 0.05, 0.05); tone(sfxBus, 'square', 900, t + 0.08, 0.05, 0.05); noise(sfxBus, t + 0.25, 0.15, 0.3, { f: 400, type: 'lowpass' }); tone(sfxBus, 'triangle', 220, t + 0.25, 0.1, 0.15, { slide: 0.5 }); },
    checkpoint(t) { [0, 4, 7, 12, 16].forEach((n, i) => tone(sfxBus, 'triangle', 523 * Math.pow(2, n / 12), t + i * 0.07, 0.25, 0.09, { decay: 0.2, send: true })); },
    menu(t) { tone(sfxBus, 'square', 880, t, 0.03, 0.05, { lp: 4000 }); },
    select(t) { tone(sfxBus, 'square', 660, t, 0.05, 0.06); tone(sfxBus, 'square', 990, t + 0.05, 0.08, 0.06); },
    blip(t) { tone(sfxBus, 'square', rr(500, 560), t, 0.02, 0.025, { lp: 3000 }); },
    blipDg(t) { tone(sfxBus, 'square', rr(170, 210), t, 0.03, 0.05, { lp: 1600 }); },
    slam(t) { tone(sfxBus, 'sine', 90, t, 0.35, 0.5, { slide: 0.4 }); noise(sfxBus, t, 0.5, 0.45, { f: 400, q: 0.5, type: 'lowpass' }); },
    flick(t) { tone(sfxBus, 'square', 1400, t, 0.04, 0.08, { slide: 0.5 }); noise(sfxBus, t, 0.06, 0.2, { f: 3000 }); },
    roar(t) { for (let i = 0; i < 3; i++) tone(sfxBus, 'sawtooth', 110 - i * 15, t + i * 0.02, 0.9, 0.08, { vib: true, lp: 900 }); noise(sfxBus, t, 1, 0.2, { f: 700, q: 0.4 }); },
    bossHit(t) { tone(sfxBus, 'square', 200, t, 0.25, 0.2, { slide: 0.3 }); noise(sfxBus, t, 0.3, 0.35, { f: 2500, f2: 400 }); },
    inhale(t) { noise(sfxBus, t, 0.9, 0.2, { f: 400, f2: 3000, q: 1, a: 0.6 }); },
    blow(t) { noise(sfxBus, t, 1.0, 0.3, { f: 3000, f2: 500, q: 0.4 }); },
    boil(t) { for (let i = 0; i < 8; i++) tone(sfxBus, 'sine', rr(200, 500), t + i * 0.08, 0.06, 0.08, { slide: 1.6 }); },
    win(t) { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => tone(sfxBus, 'square', 392 * Math.pow(2, n / 12), t + i * 0.09, 0.14, 0.07, { decay: 0.4, send: true })); },
    heartbeat(t) { tone(sfxBus, 'sine', 70, t, 0.12, 0.25, { slide: 0.6 }); tone(sfxBus, 'sine', 60, t + 0.18, 0.12, 0.18, { slide: 0.6 }); },
    wind(t) { noise(sfxBus, t, 2.2, 0.18, { f: 500, f2: 1400, q: 1.5, a: 0.6 }); },
  };
  function sfx(name, minGap = 0.03) {
    if (!ctx || !unlocked || !SFX[name]) return;
    const now = ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < minGap) return;
    lastPlay[name] = now;
    SFX[name](now + 0.005);
  }

  // ---------------------------------------------------------------- music
  // A song is a set of channels; each channel is a list of bars, each bar 16
  // steps of 'note', '-' (hold) or '.' (rest). Drums use k/s/h letters.
  let song = null, pendingSong = null, step = 0, nextTime = 0, timer = null, songName = '';
  function parseChannel(str) {
    return str.trim().split(/\s+/).filter((x) => x !== '|');
  }
  function playMusic(name, force) {
    if (!force && name === songName) return;
    songName = name;
    pendingSong = name;
    if (!ctx || !unlocked) return;
    stopMusic(true);
    songName = name;
    const def = SONGS[name];
    if (!def) return;
    song = { bpm: def.bpm, ch: def.ch.map((c) => Object.assign({}, c, { seq: parseChannel(c.n) })) };
    song.len = Math.max(...song.ch.map((c) => c.seq.length));
    step = 0;
    nextTime = ctx.currentTime + 0.08;
    fade(1, 0.3);
    timer = setInterval(sched, 25);
  }
  function fade(to, time) {
    if (!ctx) return;
    const g = musicBus.gain, target = Save.d.settings.music * 0.55 * to;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(target, ctx.currentTime + time);
  }
  function stopMusic(quiet) {
    if (timer) clearInterval(timer);
    timer = null; song = null;
    if (!quiet) songName = '';
  }
  function sched() {
    if (!song) return;
    const spb = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.15) {
      for (const c of song.ch) {
        const i = step % c.seq.length;
        const tok = c.seq[i];
        if (tok === '-' || tok === '.') continue;
        let len = 1;
        while (c.seq[(i + len) % c.seq.length] === '-' && len < 32) len++;
        const dur = len * spb;
        if (c.w === 'drum') {
          for (const ch of tok) {
            if (ch === 'k') { tone(musicBus, 'sine', 120, nextTime, 0.15, c.v * 1.6, { slide: 0.35, decay: 0.05 }); }
            else if (ch === 's') { noise(musicBus, nextTime, 0.16, c.v, { f: 1800, q: 0.6 }); }
            else if (ch === 'h') { noise(musicBus, nextTime, 0.04, c.v * 0.5, { f: 8000, q: 1, type: 'highpass' }); }
            else if (ch === 'b') { noise(musicBus, nextTime, 0.35, c.v * 0.6, { f: 9000, q: 4 }); }
          }
        } else {
          for (const n of tok.split('+')) {
            const f = freq(n);
            if (f) tone(musicBus, c.w, f, nextTime, dur * (c.gate || 0.85), c.v, { a: c.a || 0.006, r: c.r || 0.04, decay: c.decay, vib: c.vib, lp: c.lp, send: c.send });
          }
        }
      }
      step = (step + 1) % song.len;
      nextTime += spb;
    }
  }

  return {
    unlock, applyVolumes, sfx, playMusic, stopMusic, fade,
    get ready() { return !!ctx && unlocked; },
    get song() { return songName; },
  };
})();

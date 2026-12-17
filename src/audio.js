// =============================================================
//  Chiptune synth + original soundtrack (all WebAudio, no files)
// =============================================================
'use strict';

const NOTE_IDX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function midiOf(n) { const m = /^([A-G][#b]?)(-?\d)$/.exec(n); return 12 * (+m[2] + 1) + NOTE_IDX[m[1]]; }
const freqOf = m => 440 * Math.pow(2, (m - 69) / 12);

function chordTones(name, oct) {
  const m = /^([A-G][#b]?)(m7|m|7|M7|dim|sus4)?$/.exec(name);
  const root = 12 * (oct + 1) + NOTE_IDX[m[1]];
  const q = m[2] || '';
  const iv = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], dim: [0, 3, 6], sus4: [0, 5, 7] }[q];
  return iv.map(i => root + i);
}

// ------------------------------ SONGS ------------------------------
const SONGS = {
  title: {
    bpm: 96, lead: 'pulse25', leadVol: 0.12, arp: 'bell', bass: 'walk', drums: 'k.......s.......',
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'],
    melody: `A4:4 E5:4 D5:2 C5:2 B4:4 | C5:6 A4:2 F4:8 | G4:4 C5:4 E5:4 G5:4 | F5:4 E5:2 D5:2 D5:8 |
             A4:4 E5:4 A5:6 G5:2 | F5:4 E5:4 C5:4 A4:4 | B4:4 D5:4 G5:4 F5:2 E5:2 | E5:12 -:4`,
  },
  forest: {
    bpm: 138, lead: 'pulse25', leadVol: 0.11, arp: 'up16', bass: 'walk', drums: 'k.h.s.h.k.k.s.hh',
    chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D', 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'D', 'D'],
    melody: `D5:2 G5:2 B5:2 A5:2 G5:4 D5:4 | E5:2 G5:2 B5:4 A5:4 G5:4 | E5:4 G5:2 E5:2 C5:4 E5:4 | F#5:4 E5:2 D5:2 A4:8 |
             D5:2 G5:2 B5:2 D6:2 C6:4 B5:4 | B5:2 A5:2 G5:2 E5:2 G5:8 | A5:4 C6:2 A5:2 E5:4 C5:4 | D5:4 F#5:4 A5:4 -:4 |
             E5:2 G5:2 C6:4 B5:2 A5:2 G5:4 | F#5:2 A5:2 D6:4 C6:2 B5:2 A5:4 | B5:4 A5:2 F#5:2 D5:4 F#5:4 | G5:6 E5:2 B4:8 |
             C5:2 E5:2 G5:2 C6:2 B5:4 G5:4 | A5:4 E5:4 C5:4 E5:4 | D5:2 F#5:2 A5:2 D6:2 C6:2 A5:2 F#5:4 | G5:8 D5:4 -:4`,
  },
  cave: {
    bpm: 100, lead: 'pulse50', leadVol: 0.09, arp: 'bell', bass: 'walk', drums: 'k.......h...s...',
    chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Gm', 'Bb', 'A'],
    melody: `D5:6 F5:2 A5:8 | Bb5:4 A5:4 F5:8 | G5:6 E5:2 C5:8 | E5:4 C#5:4 A4:8 |
             D5:4 A5:4 G5:2 F5:2 E5:4 | D5:6 Bb4:2 G4:8 | F5:4 D5:4 Bb4:4 F5:4 | E5:8 C#5:4 A4:4`,
  },
  castle: {
    bpm: 150, lead: 'pulse25', leadVol: 0.1, arp: 'up16', bass: 'drive', drums: 'k.h.s.hkk.h.s.hh',
    chords: ['Em', 'C', 'D', 'B', 'Em', 'Am', 'B', 'B'],
    melody: `E5:2 -:1 E5:1 B5:2 E5:2 C6:2 B5:2 A5:2 G5:2 | A5:2 -:1 A5:1 G5:2 E5:2 C5:4 E5:4 |
             F#5:2 -:1 F#5:1 A5:2 D6:2 C6:2 A5:2 F#5:4 | D#5:4 F#5:4 B5:6 A5:2 |
             G5:2 -:1 G5:1 B5:2 E6:2 D6:2 B5:2 G5:2 E5:2 | C6:4 A5:2 E5:2 C5:4 A4:4 |
             B4:2 D#5:2 F#5:2 B5:2 A5:2 F#5:2 D#5:4 | B4:8 -:8`,
  },
  throne: {
    bpm: 72, lead: 'pulse50', leadVol: 0.08, arp: 'bell', bass: 'walk', drums: '................',
    chords: ['Am', 'Dm', 'E', 'Am'],
    melody: `A4:8 C5:4 B4:4 | D5:8 F5:4 E5:4 | G#4:8 B4:4 E5:4 | A4:16`,
  },
  boss: {
    bpm: 168, lead: 'pulse25', leadVol: 0.11, arp: 'up16', bass: 'drive', drums: 'k.hsk.hsk.hsk.ss',
    chords: ['Cm', 'Ab', 'Bb', 'G', 'Cm', 'Ab', 'Fm', 'G'],
    melody: `C5:2 C5:2 Eb5:2 G5:2 C6:4 Bb5:2 G5:2 | Ab5:4 G5:2 Eb5:2 C5:4 Eb5:4 | Bb5:2 Bb5:2 D6:2 F6:2 D6:4 Bb5:4 | B5:4 G5:4 D5:4 B4:4 |
             C6:2 G5:2 Eb5:2 C5:2 G5:2 Eb5:2 C5:2 G4:2 | Ab4:4 C5:4 Eb5:4 Ab5:4 | F5:4 Ab5:4 C6:4 Ab5:4 | G5:4 F5:2 Eb5:2 D5:4 B4:4`,
  },
  ending: {
    bpm: 100, lead: 'pulse50', leadVol: 0.11, arp: 'bell', bass: 'walk', drums: 'k...h...s...h...',
    chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'],
    melody: `A5:4 G5:2 F5:2 E5:4 C5:4 | D5:4 E5:2 F5:2 G5:8 | G5:4 F5:2 E5:2 D5:4 B4:4 | C5:4 E5:4 A5:8 |
             A5:4 G5:2 F5:2 F5:4 A5:4 | G5:4 F5:2 D5:2 B4:8 | C5:4 E5:2 G5:2 C6:8 | -:16`,
  },
};

function compileSong(s) {
  const lead = [];
  let step = 0;
  for (const tok of s.melody.replace(/\|/g, ' ').split(/\s+/).filter(Boolean)) {
    const [n, d] = tok.split(':');
    const dur = +d || 1;
    if (n !== '-') lead.push({ step, midi: midiOf(n), dur });
    step += dur;
  }
  const bars = s.chords.length;
  const total = bars * 16;
  const arp = [], bass = [];
  s.chords.forEach((c, b) => {
    const base = b * 16;
    const tones = chordTones(c, 4);
    if (s.arp === 'up16') {
      const seq = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1]];
      for (let i = 0; i < 16; i++) arp.push({ step: base + i, midi: seq[i % seq.length], dur: 1 });
    } else if (s.arp === 'bell') {
      const seq = [tones[0] + 12, tones[2], tones[1], tones[2]];
      for (let i = 0; i < 16; i += 2) arp.push({ step: base + i, midi: seq[(i / 2) % 4], dur: 2 });
    }
    const r = chordTones(c, 2)[0], fifth = r + 7;
    if (s.bass === 'walk') {
      [[0, r], [4, fifth], [8, r + 12], [12, fifth]].forEach(([o, m]) => bass.push({ step: base + o, midi: m, dur: 3 }));
    } else if (s.bass === 'drive') {
      for (let i = 0; i < 16; i += 2) bass.push({ step: base + i, midi: i % 4 === 0 ? r : r + 12, dur: 1.6 });
    }
  });
  return { lead, arp, bass, total, stepDur: 60 / s.bpm / 4, s };
}

// ------------------------------ ENGINE ------------------------------
const Audio2 = {
  ctx: null, master: null, music: null, sfx: null, waves: {}, noise: null,
  song: null, songName: null, songStart: 0, nextStep: 0, timer: null, unlocked: false,
  unlock() {
    if (this.unlocked) { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (e) { return; }
    this.unlocked = true;
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.music = c.createGain(); this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.applyVolume();
    // pulse waves
    const mk = (duty) => {
      const n = 64, re = new Float32Array(n), im = new Float32Array(n);
      for (let i = 1; i < n; i++) im[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty) * 1; // pulse series (cos form)
      for (let i = 1; i < n; i++) { re[i] = (2 / (i * Math.PI)) * Math.sin(2 * i * Math.PI * duty); im[i] = (2 / (i * Math.PI)) * (1 - Math.cos(2 * i * Math.PI * duty)); }
      return c.createPeriodicWave(re, im);
    };
    this.waves.pulse12 = mk(0.125); this.waves.pulse25 = mk(0.25); this.waves.pulse50 = mk(0.5);
    const len = c.sampleRate * 1;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (this.pending) { const p = this.pending; this.pending = null; this.play(p); }
  },
  applyVolume() {
    if (!this.ctx) return;
    const s = Save.data.settings;
    this.music.gain.value = s.music * 0.9;
    this.sfx.gain.value = s.sfx;
  },
  // --- low-level voices
  tone(dest, wave, freq, t, dur, vol, opts = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    if (this.waves[wave]) o.setPeriodicWave(this.waves[wave]); else o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t + (opts.slideT || dur));
    if (opts.vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.5; lg.gain.value = freq * 0.012;
      l.connect(lg); lg.connect(o.frequency); l.start(t + 0.12); l.stop(t + dur + 0.1);
    }
    const g = c.createGain();
    const a = opts.attack ?? 0.004, rel = opts.release ?? 0.04;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setTargetAtTime(vol * (opts.sustain ?? 0.7), t + a, opts.decay ?? 0.08);
    g.gain.setValueAtTime(vol * (opts.sustain ?? 0.7), t + Math.max(a, dur - rel));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noiseHit(dest, t, dur, vol, type = 'highpass', freq = 6000, q = 1) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.2);
  },
  // --- music
  play(name) {
    if (!this.ctx) { this.pending = name; return; }
    if (this.songName === name) return;
    this.stop();
    this.songName = name;
    if (!name) return;
    this.song = compileSong(SONGS[name]);
    this.songStart = this.ctx.currentTime + 0.08;
    this.nextStep = 0;
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  },
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.song = null; this.songName = null;
  },
  schedule() {
    const S = this.song; if (!S) return;
    const now = this.ctx.currentTime;
    while (this.songStart + this.nextStep * S.stepDur < now + 0.15) {
      const step = this.nextStep, t = this.songStart + step * S.stepDur;
      const ls = step % S.total;
      for (const n of S.lead) if (n.step === ls) this.tone(this.music, S.s.lead, freqOf(n.midi), t, n.dur * S.stepDur * 0.95, S.s.leadVol, { vib: n.dur >= 4, sustain: 0.65 });
      for (const n of S.arp) if (n.step === ls) this.tone(this.music, 'pulse12', freqOf(n.midi), t, n.dur * S.stepDur * (S.s.arp === 'bell' ? 1.6 : 0.8), S.s.arp === 'bell' ? 0.045 : 0.035, { sustain: 0.2, decay: 0.06 });
      for (const n of S.bass) if (n.step === ls) this.tone(this.music, 'triangle', freqOf(n.midi), t, n.dur * S.stepDur, 0.3, { sustain: 0.85 });
      const dc = S.s.drums[ls % 16];
      if (dc === 'k') this.kick(t);
      else if (dc === 's') { this.noiseHit(this.music, t, 0.13, 0.22, 'bandpass', 1800, 0.7); this.tone(this.music, 'triangle', 190, t, 0.06, 0.15, { slide: 120 }); }
      else if (dc === 'h') this.noiseHit(this.music, t, 0.035, 0.06, 'highpass', 7000);
      this.nextStep++;
    }
  },
  // --- jingles (one-shots through music bus; stop song first)
  jingle(seq, wave = 'pulse25', stepT = 0.09) {
    if (!this.ctx) return;
    this.stop();
    let t = this.ctx.currentTime + 0.05;
    for (const [n, d] of seq) {
      if (n !== '-') {
        this.tone(this.music, wave, freqOf(midiOf(n)), t, d * stepT * 0.95, 0.14, { vib: d > 3 });
        this.tone(this.music, 'triangle', freqOf(midiOf(n) - 12), t, d * stepT * 0.95, 0.2);
      }
      t += d * stepT;
    }
  },
  // --- SFX
  sfxPlay(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, d = this.sfx;
    switch (name) {
      case 'jump': this.tone(d, 'pulse25', 300, t, 0.13, 0.16, { slide: 640, slideT: 0.11 }); break;
      case 'djump': this.tone(d, 'pulse12', 420, t, 0.12, 0.14, { slide: 900 }); break;
      case 'land': this.noiseHit(d, t, 0.06, 0.15, 'lowpass', 900); break;
      case 'step': this.noiseHit(d, t, 0.025, 0.05, 'bandpass', 2500, 2); break;
      case 'dash': this.noiseHit(d, t, 0.18, 0.25, 'bandpass', 1200, 0.8); this.tone(d, 'pulse50', 180, t, 0.12, 0.1, { slide: 90 }); break;
      case 'bonk': this.tone(d, 'square', 140, t, 0.12, 0.2, { slide: 60 }); this.noiseHit(d, t, 0.1, 0.25, 'lowpass', 1200); break;
      case 'pound': this.tone(d, 'pulse50', 500, t, 0.12, 0.1, { slide: 120 }); break;
      case 'impact': this.kick(t); this.noiseHit(d, t, 0.25, 0.35, 'lowpass', 700); this.tone(d, 'triangle', 90, t, 0.25, 0.4, { slide: 35 }); break;
      case 'coin': this.tone(d, 'pulse25', 988, t, 0.06, 0.12); this.tone(d, 'pulse25', 1319, t + 0.06, 0.16, 0.12, { sustain: 0.5 }); break;
      case 'gold': [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(d, 'pulse25', freqOf(76 + s), t + i * 0.05, 0.14, 0.12)); break;
      case 'heal': [0, 7, 12].forEach((s, i) => this.tone(d, 'pulse50', freqOf(67 + s), t + i * 0.07, 0.15, 0.1)); break;
      case 'stomp': this.tone(d, 'square', 520, t, 0.1, 0.16, { slide: 1040 }); this.noiseHit(d, t, 0.06, 0.15, 'lowpass', 2000); break;
      case 'hurt': this.tone(d, 'square', 520, t, 0.3, 0.18, { slide: 110 }); this.noiseHit(d, t, 0.15, 0.2, 'bandpass', 1500); break;
      case 'break': this.noiseHit(d, t, 0.22, 0.35, 'bandpass', 900, 0.6); this.noiseHit(d, t + 0.05, 0.15, 0.2, 'highpass', 3000); break;
      case 'checkpoint': [0, 4, 7, 12].forEach((s, i) => this.tone(d, 'pulse25', freqOf(72 + s), t + i * 0.08, 0.2, 0.11)); break;
      case 'spring': this.tone(d, 'pulse25', 200, t, 0.35, 0.15, { slide: 1200, slideT: 0.3, vib: true }); break;
      case 'blip': this.tone(d, 'pulse50', 660 + Math.random() * 60, t, 0.03, 0.05); break;
      case 'select': this.tone(d, 'pulse25', 880, t, 0.05, 0.1); this.tone(d, 'pulse25', 1320, t + 0.05, 0.07, 0.1); break;
      case 'move': this.tone(d, 'pulse12', 660, t, 0.04, 0.08); break;
      case 'back': this.tone(d, 'pulse25', 660, t, 0.05, 0.1); this.tone(d, 'pulse25', 440, t + 0.05, 0.07, 0.1); break;
      case 'pause': this.tone(d, 'pulse50', 990, t, 0.06, 0.1); this.tone(d, 'pulse50', 740, t + 0.07, 0.06, 0.1); this.tone(d, 'pulse50', 990, t + 0.14, 0.1, 0.1); break;
      case 'throw': this.noiseHit(d, t, 0.12, 0.12, 'highpass', 2500); break;
      case 'shatter': this.noiseHit(d, t, 0.25, 0.2, 'highpass', 4000); [0, 3, 7].forEach((s, i) => this.tone(d, 'pulse12', freqOf(90 - s), t + i * 0.03, 0.08, 0.05)); break;
      case 'crack': this.noiseHit(d, t, 0.12, 0.18, 'bandpass', 3000, 2); break;
      case 'coo': this.tone(d, 'sine', 380, t, 0.12, 0.12, { slide: 300 }); this.tone(d, 'sine', 400, t + 0.15, 0.15, 0.12, { slide: 310 }); break;
      case 'flap': this.noiseHit(d, t, 0.08, 0.15, 'bandpass', 800, 1); this.noiseHit(d, t + 0.1, 0.08, 0.12, 'bandpass', 800, 1); break;
      case 'bosshit': this.tone(d, 'square', 220, t, 0.3, 0.22, { slide: 55 }); this.noiseHit(d, t, 0.3, 0.35, 'lowpass', 1500); this.kick(t); break;
      case 'laugh': for (let i = 0; i < 4; i++) this.tone(d, 'pulse25', 300 - i * 15, t + i * 0.1, 0.07, 0.1, { slide: 240 - i * 15 }); break;
      case 'roar': this.tone(d, 'sawtooth', 130, t, 0.6, 0.15, { slide: 70, vib: true }); this.noiseHit(d, t, 0.6, 0.15, 'lowpass', 600); break;
      case 'whoosh': this.noiseHit(d, t, 0.3, 0.18, 'bandpass', 600, 0.5); break;
      case 'door': [0, 4, 7, 11, 12].forEach((s, i) => this.tone(d, 'pulse50', freqOf(67 + s), t + i * 0.06, 0.18, 0.09)); break;
      case 'freeze': this.tone(d, 'pulse12', 1600, t, 0.6, 0.1, { slide: 200 }); this.noiseHit(d, t, 0.5, 0.15, 'highpass', 5000); break;
      case 'die': [0, -3, -7, -12].forEach((st, i) => this.tone(d, 'pulse25', freqOf(72 + st), t + i * 0.12, 0.14, 0.13)); this.noiseHit(d, t, 0.4, 0.2, 'lowpass', 900); break;
      case 'spin': this.tone(d, 'pulse12', 300, t, 0.16, 0.1, { slide: 900 }); this.noiseHit(d, t, 0.12, 0.08, 'bandpass', 2000, 1); break;
      case 'smack': this.noiseHit(d, t, 0.12, 0.3, 'bandpass', 1400, 0.7); this.tone(d, 'square', 300, t, 0.08, 0.14, { slide: 90 }); break;
      case 'clang': this.tone(d, 'square', 1200, t, 0.12, 0.08, { slide: 900 }); this.tone(d, 'triangle', 1800, t, 0.2, 0.08); this.noiseHit(d, t, 0.06, 0.15, 'highpass', 5000); break;
      case 'reflect': this.tone(d, 'pulse25', 600, t, 0.2, 0.13, { slide: 1800 }); this.tone(d, 'pulse12', 1200, t + 0.05, 0.15, 0.08, { slide: 2400 }); break;
      case 'zap': this.tone(d, 'sawtooth', 900, t, 0.18, 0.06, { slide: 200 }); this.tone(d, 'pulse12', 1400, t, 0.12, 0.05, { slide: 300 }); break;
      case 'boom': this.kick(t); this.noiseHit(d, t, 1.2, 0.5, 'lowpass', 500); this.tone(d, 'triangle', 70, t, 1, 0.5, { slide: 30 }); break;
      case 'puff': this.noiseHit(d, t, 0.15, 0.1, 'lowpass', 1600); break;
    }
  },
};
const sfx = (n) => Audio2.sfxPlay(n);

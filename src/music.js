'use strict';
// ---------------------------------------------------------------------------
// Soundtrack. Written by hand as step sequences (16 steps per bar).
// ---------------------------------------------------------------------------
const CHORDS = {
  Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], E: ['E', 'G#', 'B'],
  Dm: ['D', 'F', 'A'], Bb: ['Bb', 'D', 'F'], Gm: ['G', 'Bb', 'D'], A: ['A', 'C#', 'E'],
  Em: ['E', 'G', 'B'], D: ['D', 'F#', 'A'], B: ['B', 'D#', 'F#'],
  Cm: ['C', 'Eb', 'G'], Ab: ['Ab', 'C', 'Eb'], Fm: ['F', 'Ab', 'C'], Eb: ['Eb', 'G', 'Bb'],
};
// arpeggio pattern: digits index chord tones (0..2 = root, third, fifth; 3 = root up an octave)
function arp(chords, oct, pat) {
  const out = [];
  for (const c of chords) {
    const tones = CHORDS[c];
    for (const p of pat) {
      if (p === '.' || p === '-') { out.push(p); continue; }
      const i = +p;
      const n = tones[i % 3];
      let o = oct + (i >= 3 ? 1 : 0);
      // keep tones above the root
      const order = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];
      if (i % 3 !== 0 && order.indexOf(n) < order.indexOf(tones[0])) o++;
      out.push(n + o);
    }
  }
  return out.join(' ');
}
function bass(chords, oct, pat) {
  const out = [];
  for (const c of chords) {
    const r = CHORDS[c][0], f = CHORDS[c][2];
    const order = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];
    const fo = order.indexOf(f) < order.indexOf(r) ? oct + 1 : oct;
    for (const p of pat) out.push(p === 'r' ? r + oct : p === 'R' ? r + (oct + 1) : p === 'f' ? f + fo : p);
  }
  return out.join(' ');
}
const rep = (s, n) => Array(n).fill(s).join(' ');

const SONGS = {
  title: {
    bpm: 80,
    ch: [
      { w: 'triangle', v: 0.16, send: true, gate: 0.95, n: `
        E5 - - - A5 - - - G5 - E5 - D5 - - -   C5 - - - D5 - E5 - F5 - - - E5 - - -
        G4 - - - C5 - - - E5 - D5 - C5 - - -   D5 - - - - - - - B4 - - - - - - -
        E5 - - - A5 - - - B5 - C6 - B5 - A5 -   A5 - - - G5 - F5 - E5 - - - C5 - - -
        B4 - - - C5 - D5 - E5 - - - G#4 - - -  A4 - - - - - - - . . . . . . . .` },
      { w: 'square', v: 0.035, lp: 1800, send: true, decay: 0.3, n: arp(['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'E'], 4, '0.2.1.2.0.2.1.2.') },
      { w: 'triangle', v: 0.2, gate: 1, n: bass(['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'E'], 2, 'r-------f-------') },
    ],
  },
  alley: {
    bpm: 96,
    ch: [
      { w: 'square', v: 0.05, lp: 2600, send: true, vib: true, n: `
        D5 - - - F5 - A5 - G5 - F5 - E5 - D5 -   F5 - - - - - D5 - C5 - - - - - - -
        A4 - - - C5 - F5 - E5 - D5 - C5 - A4 -   G4 - - - - - - - E5 - - - - - - -
        D5 - - - F5 - A5 - Bb5 - A5 - G5 - F5 -  D5 - - - - - F5 - G5 - - - A5 - - -
        Bb5 - A5 - G5 - - - F5 - E5 - D5 - - -   E5 - - - C#5 - - - A4 - - - - - - -` },
      { w: 'triangle', v: 0.06, send: true, decay: 0.25, n: arp(['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'], 4, '0120312031203120') },
      { w: 'triangle', v: 0.22, gate: 0.7, n: bass(['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'], 2, 'r-.rR-.rf-.rR-.r') },
      { w: 'drum', v: 0.12, n: rep('k . h . s . h . k . k h s . h h', 8) },
    ],
  },
  park: {
    bpm: 112,
    ch: [
      { w: 'square', v: 0.05, lp: 3000, send: true, n: `
        B4 - D5 - G5 - - - F#5 - G5 - A5 - - -   G5 - - - E5 - - - B4 - - - - - - -
        C5 - E5 - G5 - - - A5 - G5 - E5 - C5 -   D5 - - - - - - - F#5 - - - A5 - - -
        B5 - - - A5 - G5 - F#5 - G5 - A5 - B5 -   G5 - - - E5 - - - - - - - G5 - - -
        A5 - G5 - E5 - C5 - A4 - C5 - E5 - - -   D5 - - - F#5 - - - G5 - - - - - - -` },
      { w: 'square', v: 0.03, lp: 1500, decay: 0.2, n: arp(['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D'], 4, '0.12.0.12.0.12.12') },
      { w: 'triangle', v: 0.22, gate: 0.6, n: bass(['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D'], 2, 'r.f.R.f.r.f.R.fR') },
      { w: 'drum', v: 0.11, n: rep('k . h h s . h . k h k . s . h h', 8) },
    ],
  },
  blizzard: {
    bpm: 124,
    ch: [
      { w: 'sawtooth', v: 0.03, lp: 1800, send: true, vib: true, n: `
        E5 - - - - - - - G5 - - - F#5 - E5 -   E5 - - - - - - - . . . . . . . .
        E5 - - - - - - - B5 - - - A5 - G5 -   G5 - - - - - - - . . . . . . . .
        A5 - - - G5 - - - F#5 - - - E5 - - -   D#5 - - - - - - - F#5 - - - B4 - - -
        E5 - - - G5 - - - B5 - - - A5 - G5 -   F#5 - - - - - - - D#5 - - - - - - -` },
      { w: 'square', v: 0.035, lp: 1400, n: arp(['Em', 'C', 'Em', 'C', 'Am', 'B', 'Em', 'B'], 4, '0102010201020102') },
      { w: 'triangle', v: 0.24, gate: 0.5, n: bass(['Em', 'C', 'Em', 'C', 'Am', 'B', 'Em', 'B'], 2, 'rrRrrrRrrrRrrrRr') },
      { w: 'drum', v: 0.12, n: rep('k . h . s . h k k . h . s . b .', 8) },
    ],
  },
  boss: {
    bpm: 152,
    ch: [
      { w: 'square', v: 0.05, lp: 3200, n: `
        C5 - C5 - Eb5 - C5 - G5 - - - F5 - Eb5 -   C5 - C5 - Eb5 - F5 - G5 - - - Bb5 - - -
        Ab5 - - - G5 - - - F5 - Eb5 - F5 - G5 -   Bb5 - - - Ab5 - G5 - F5 - - - D5 - - -
        C5 - C5 - Eb5 - C5 - G5 - - - F5 - Eb5 -   C5 - C5 - Eb5 - F5 - G5 - - - C6 - - -
        Ab5 - - - C6 - - - Bb5 - Ab5 - G5 - - -   B4 - D5 - F5 - G5 - B5 - - - - - - -` },
      { w: 'square', v: 0.03, lp: 1500, n: arp(['Cm', 'Cm', 'Ab', 'Bb', 'Cm', 'Cm', 'Ab', 'G'], 3, '0123012301230123') },
      { w: 'sawtooth', v: 0.08, lp: 600, gate: 0.6, n: bass(['Cm', 'Cm', 'Ab', 'Bb', 'Cm', 'Cm', 'Ab', 'G'], 2, 'rrRrrrRrrrRrfRrR') },
      { w: 'drum', v: 0.14, n: rep('k h h k s h k h k h k h s h s s', 8) },
    ],
  },
  boiler: {
    bpm: 70,
    ch: [
      { w: 'triangle', v: 0.1, send: true, n: `
        C5 - - - - - - - Eb5 - - - D5 - - -   C5 - - - - - - - G4 - - - - - - -
        Ab4 - - - - - - - C5 - - - Bb4 - - -   B4 - - - - - - - - - - - - - - -` },
      { w: 'sine', v: 0.18, gate: 1, n: bass(['Cm', 'Cm', 'Ab', 'G'], 2, 'r---------------') },
    ],
  },
  ending: {
    bpm: 84,
    ch: [
      { w: 'triangle', v: 0.16, send: true, n: `
        E5 - - - G5 - - - C6 - - - B5 - G5 -   D5 - - - G5 - - - B5 - A5 - G5 - - -
        A5 - - - C6 - - - E6 - - - D6 - C6 -   C6 - - - A5 - - - F5 - - - - - - -
        E5 - - - G5 - - - C6 - - - B5 - G5 -   D5 - - - G5 - - - B5 - C6 - D6 - - -
        C6 - - - B5 - A5 - G5 - - - F5 - - -   E5 - - - - - - - C5 - - - - - - -` },
      { w: 'square', v: 0.03, lp: 2200, send: true, decay: 0.3, n: arp(['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], 4, '0.1.2.3.2.1.0.1.') },
      { w: 'triangle', v: 0.2, gate: 1, n: bass(['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], 2, 'r-------f-------') },
      { w: 'drum', v: 0.06, n: rep('k . . . h . . . s . . . h . . .', 8) },
    ],
  },
};

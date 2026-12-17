'use strict';
// ---------------------------------------------------------------------------
// Stage definitions (maps are painted in tools/design_levels.py -> maps.js)
// ---------------------------------------------------------------------------
const LEVELS = [
  {
    id: 'alley', name: 'st1', map: MAPS.alley, music: 'alley',
    cold: 1.35, dark: 0.42, snow: 80, bg: '#1b1d2e',
    ambient: 'rgb(18,20,60)',
    theme: { lit: 0.4 },
    signs: [['sign1a', 'sign1b'], ['sign2a', 'sign2b'], ['sign3a', 'sign3b', 'sign3c']],
    intro: [['rigun', 'i1a'], ['rigun', 'i1b']],
  },
  {
    id: 'park', name: 'st2', map: MAPS.park, music: 'park',
    cold: 1.5, dark: 0.3, snow: 90, bg: '#1b1d2e',
    ambient: 'rgb(16,24,64)',
    theme: { lit: 0.3 },
    signs: [['sign4a', 'sign4b', 'sign4c'], ['sign5a', 'sign5b'], ['sign6a']],
    preStory: [['rigun', 'pre2a'], ['rigun', 'pre2b']],
    intro: [['rigun', 'i2a']],
  },
  {
    id: 'blizzard', name: 'st3', map: MAPS.blizzard, music: 'blizzard',
    cold: 1.6, dark: 0.72, snow: 160, bg: '#10142c',
    ambient: 'rgb(8,10,34)',
    theme: { lit: 0.15, snow2: '#cfdcf0' },
    wind: { x: 1, y: 0, every: 6.5, dur: 3 },
    signs: [['sign7a', 'sign7b', 'sign7c']],
    preStory: [['rigun', 'pre3a'], ['rigun', 'pre3b']],
    intro: [['rigun', 'i3a']],
  },
  {
    id: 'boiler', name: 'st4', map: MAPS.boiler, music: 'boiler',
    cold: 1.4, dark: 0.5, snow: 30, bg: '#16182a',
    ambient: 'rgb(10,10,30)', boss: true,
    theme: {},
    preStory: [['rigun', 'pre4a'], ['dg', 'pre4b'], ['rigun', 'pre4c']],
  },
];

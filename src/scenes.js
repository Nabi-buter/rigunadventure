// =============================================================
//  SCENES: boot, title, story, world map, game, results, ending
// =============================================================
'use strict';

// ---------------- UI helpers ----------------
const UI = {
  panel(ctx, x, y, w, h, fill = '#f6ecd2', edge = '#d9c59c') {
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 1, w + 4, h + 2); ctx.fillRect(x - 1, y - 2, w + 2, h + 4);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = edge; ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x + w - 2, y, 2, h);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h); ctx.globalAlpha = 1;
  },
  darkPanel(ctx, x, y, w, h) { this.panel(ctx, x, y, w, h, '#2a1f3a', '#1b1424'); },
  cursor(ctx, x, y) { const b = (Engine.frame >> 3) % 2; ctx.drawImage(SPR.gemIcon, x - 12 + b, y + 2); },
  menu(ctx, items, sel, x, y, o = {}) {
    items.forEach((it, i) => {
      const on = i === sel, col = it.disabled ? '#8b8396' : on ? (o.on || '#ffe36b') : (o.off || '#f6ecd2');
      Text.draw(ctx, L(it.label), x, y + i * (o.gap || 16), { color: col, outline: INK, align: o.align });
      if (on) UI.cursor(ctx, o.align === 'center' ? x - Text.width(L(it.label)) / 2 : x, y + i * (o.gap || 16));
    });
  },
  bigTitle(ctx, str, x, y, cols = ['#ffe36b', '#ff9a3c', '#8e1e33']) {
    // chunky outlined logo text
    const sz = 33;
    for (const [ox, oy] of [[0, 6], [3, 6], [-3, 6]]) Text.draw(ctx, str, x + ox, y + oy, { size: sz, color: INK, align: 'center' });
    Text.draw(ctx, str, x, y + 3, { size: sz, color: cols[2], outline: INK, align: 'center' });
    Text.draw(ctx, str, x, y, { size: sz, color: cols[0], outline: INK, align: 'center' });
    // highlight band
    const w = Text.width(str, sz);
    ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y + 20, w, 14); ctx.clip();
    Text.draw(ctx, str, x, y, { size: sz, color: cols[1], align: 'center' });
    ctx.restore();
  },
};

function drawSun(ctx, x, y, r, t) {
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + t * 0.005, d = r + 8 + (i % 2) * 5; fillDisc(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, i % 2 ? 2 : 3, '#ffe68a'); }
  fillDisc(ctx, x, y, r + 4, '#ffd84d'); fillDisc(ctx, x, y, r, '#ffc23a'); fillDisc(ctx, x - 2, y - 2, r - 4, '#ffe68a'); fillDisc(ctx, x - r * 0.35, y - r * 0.35, r * 0.3 | 0, '#fff6c0');
}
function drawCH(ctx, key, x, y, o = {}) {
  // draws an original-character image anchored at its feet (x,y)
  const c = CH[key]; if (!c) return;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y));
  if (o.rot) ctx.rotate(o.rot);
  if (o.sx || o.sy) ctx.scale(o.sx || 1, o.sy || 1);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.drawImage(o.white ? c.white : o.dark ? c.dark : c.img, -Math.round(c.ax), -Math.round(c.ay));
  ctx.restore();
}

// ---------------- Settings overlay ----------------
class SettingsMenu {
  constructor(onClose) { this.sel = 0; this.onClose = onClose; }
  items() {
    const s = Save.data.settings, onoff = v => v ? 'ON' : 'OFF', bar = v => '■'.repeat(Math.round(v * 10)) + '□'.repeat(10 - Math.round(v * 10));
    return [
      { label: { ko: '음악      ' + bar(s.music), en: 'Music     ' + bar(s.music) }, k: 'music' },
      { label: { ko: '효과음    ' + bar(s.sfx), en: 'Sound     ' + bar(s.sfx) }, k: 'sfx' },
      { label: { ko: '화면 흔들림   ' + onoff(s.shake), en: 'Screen shake  ' + onoff(s.shake) }, k: 'shake' },
      { label: { ko: '언어          한국어', en: 'Language      English' }, k: 'lang' },
      { label: { ko: '쉬움 모드(하트 5)  ' + onoff(s.assist), en: 'Assist (5 hearts) ' + onoff(s.assist) }, k: 'assist' },
      { label: { ko: '돌아가기', en: 'Back' }, k: 'back' },
    ];
  }
  update() {
    const its = this.items(), s = Save.data.settings;
    if (Input.pressed('up')) { this.sel = (this.sel + its.length - 1) % its.length; sfx('move'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % its.length; sfx('move'); }
    const k = its[this.sel].k, dx = (Input.pressed('right') ? 1 : 0) - (Input.pressed('left') ? 1 : 0);
    const act = Input.pressed('jump') || (Input.pressed('ok') && !Input.pressed('pause'));
    if (k === 'music' || k === 'sfx') { if (dx) { s[k] = clamp(Math.round((s[k] + dx * 0.1) * 10) / 10, 0, 1); Audio2.applyVolume(); sfx('move'); } }
    else if ((dx || act) && k === 'shake') { s.shake = !s.shake; sfx('select'); }
    else if ((dx || act) && k === 'lang') { s.lang = s.lang === 'ko' ? 'en' : 'ko'; sfx('select'); }
    else if ((dx || act) && k === 'assist') { s.assist = !s.assist; sfx('select'); }
    else if (act && k === 'back') { Save.write(); sfx('back'); this.onClose(); return; }
    if (Input.pressed('back') && !Input.pressed('jump')) { Save.write(); sfx('back'); this.onClose(); }
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(11,9,16,0.7)'; ctx.fillRect(0, 0, VW, VH);
    const w = 260, h = 130, x = (VW - w) >> 1, y = (VH - h) >> 1;
    UI.darkPanel(ctx, x, y, w, h);
    Text.draw(ctx, L({ ko: '설정', en: 'Settings' }), VW / 2, y + 6, { color: '#ffe36b', outline: INK, align: 'center' });
    UI.menu(ctx, this.items(), this.sel, x + 26, y + 26, { gap: 16 });
  }
}

// ---------------- Dialogue box with portraits ----------------
class Dialogue {
  constructor(lines, onDone) { this.lines = lines; this.i = 0; this.c = 0; this.onDone = onDone; this.done = false; this.t = 0; }
  get line() { return this.lines[this.i]; }
  update() {
    this.t++;
    const full = L(this.line.text);
    if (this.c < full.length) { this.c += 0.8; if (this.t % 3 === 0) sfx('blip'); }
    if (Input.pressed('jump') || Input.pressed('ok') || Input.pressed('dash')) {
      if (this.c < full.length) this.c = full.length;
      else { this.i++; this.c = 0; sfx('move'); if (this.i >= this.lines.length) { this.done = true; this.onDone && this.onDone(); } }
    }
  }
  draw(ctx) {
    if (this.done) return;
    const ln = this.line, full = L(ln.text), shown = full.slice(0, Math.floor(this.c));
    const bx = 10, bw = VW - 20, bh = 62, by = VH - bh - 8;
    UI.panel(ctx, bx, by, bw, bh);
    let tx = bx + 10;
    if (ln.who !== 'narr') {
      const pw = 54, ph = bh - 10;
      ctx.fillStyle = ln.who === 'rigun' ? '#bcd3ee' : '#f2c0c8'; ctx.fillRect(bx + 5, by + 5, pw, ph);
      ctx.save(); ctx.beginPath(); ctx.rect(bx + 5, by + 5, pw, ph); ctx.clip();
      if (ln.who === 'rigun') drawCH(ctx, 'rigun_front_p', bx + 5 + pw / 2 - 1, by + 5 + 84 + (ln.mood === 'shiver' && (this.t >> 1) % 2 ? 1 : 0));
      else { const c = CH.dg_head_p; ctx.drawImage(c.img, bx + 5 + (pw - c.w) / 2 | 0, by + 6 + (ln.mood === 'laugh' ? ((this.t >> 3) % 2) : 0)); }
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(bx + 4.5, by + 4.5, pw + 1, ph + 1);
      tx = bx + pw + 14;
      const name = ln.who === 'rigun' ? L({ ko: '리건', en: 'Rigun' }) : L({ ko: '마왕 동규', en: 'Dounggyu' });
      Text.draw(ctx, name, tx, by + 5, { color: ln.who === 'rigun' ? '#2c5a9a' : '#b82e45' });
    }
    const lines = Text.wrap(shown, bx + bw - tx - 10, 11);
    lines.forEach((l, i) => Text.draw(ctx, l, tx, by + (ln.who === 'narr' ? 8 : 21) + i * 13, { color: '#3a2a24' }));
    if (this.c >= full.length && (this.t >> 4) % 2) { ctx.fillStyle = '#3a2a24'; ctx.fillRect(bx + bw - 14, by + bh - 10, 6, 3); ctx.fillRect(bx + bw - 13, by + bh - 7, 4, 1); }
  }
}

// =============================================================
//  BOOT
// =============================================================
class BootScene {
  constructor() { this.t = 0; this.ready = false; }
  enter() { const go = () => { Text.cache.clear(); this.ready = true; }; Promise.all([document.fonts.load('12px Galmuri11'), document.fonts.load('10px Galmuri9')]).then(go, go); }
  update() {
    this.t++;
    if (this.ready && this.t > 40) setScene(new TitleScene(), true);
  }
  draw(ctx) {
    ctx.fillStyle = '#0b0910'; ctx.fillRect(0, 0, VW, VH);
    if (this.ready) Text.draw(ctx, 'Rigun Adventure', VW / 2, VH / 2 - 6, { color: '#5d566a', align: 'center' });
  }
}

// =============================================================
//  TITLE
// =============================================================
class TitleScene {
  constructor() { this.t = 0; this.stage = 'press'; this.sel = 0; this.bg = buildBackground('forest'); this.settings = null; this.snow = []; }
  enter() { Audio2.play('title'); }
  items() {
    const started = Save.data.introSeen;
    return [
      { label: started ? { ko: '이어하기', en: 'Continue' } : { ko: '모험 시작', en: 'Start Adventure' }, k: 'start' },
      { label: { ko: '처음부터', en: 'New Game' }, k: 'new', disabled: !started },
      { label: { ko: '설정', en: 'Settings' }, k: 'settings' },
    ];
  }
  update() {
    this.t++;
    if (this.t % 4 === 0) this.snow.push({ x: rnd(0, VW + 60), y: -4, vx: -rnd(0.2, 0.6), vy: rnd(0.4, 0.9), s: Math.random() < 0.3 ? 2 : 1 });
    for (const f of this.snow) { f.x += f.vx + Math.sin((this.t + f.y) * 0.03) * 0.2; f.y += f.vy; }
    this.snow = this.snow.filter(f => f.y < VH);
    if (this.settings) { this.settings.update(); return; }
    if (Transition.active) return;
    if (this.stage === 'press') { if (Input.anyPressed && this.t > 30) { this.stage = 'menu'; sfx('select'); } return; }
    const its = this.items();
    if (Input.pressed('up')) { do { this.sel = (this.sel + its.length - 1) % its.length; } while (its[this.sel].disabled); sfx('move'); }
    if (Input.pressed('down')) { do { this.sel = (this.sel + 1) % its.length; } while (its[this.sel].disabled); sfx('move'); }
    if (Input.pressed('ok') || Input.pressed('jump')) {
      const k = its[this.sel].k; sfx('select');
      if (k === 'start') setScene(Save.data.introSeen ? new MapScene() : new StoryScene(STORY_INTRO, () => { Save.data.introSeen = true; Save.write(); setScene(new MapScene()); }));
      else if (k === 'new') { Save.reset(); setScene(new StoryScene(STORY_INTRO, () => { Save.data.introSeen = true; Save.write(); setScene(new MapScene()); })); }
      else if (k === 'settings') this.settings = new SettingsMenu(() => { this.settings = null; });
    }
  }
  draw(ctx) {
    const t = this.t;
    for (const l of this.bg) { const w = l.img.width, ox = -Math.round((t * 0.6 * l.f) % w); for (let x = ox; x < VW; x += w) ctx.drawImage(l.img, x, 0); }
    // cold tint: the sun has been stolen
    ctx.fillStyle = 'rgba(40,60,120,0.28)'; ctx.fillRect(0, 0, VW, VH);
    // ground strip
    ctx.fillStyle = '#2b6038'; ctx.fillRect(0, 238, VW, 32);
    ctx.fillStyle = '#e8f1ff'; ctx.fillRect(0, 236, VW, 3);
    ctx.fillStyle = '#c3d3ea'; ctx.fillRect(0, 239, VW, 1);
    ctx.fillStyle = '#3c8233'; for (let x = 0; x < VW; x += 3) ctx.fillRect(x, 240 + ((x * 7) % 5), 2, 1);
    // Dounggyu looming in the sky
    const dy = Math.sin(t * 0.03) * 4;
    ctx.globalAlpha = 0.9; drawCH(ctx, 'dg_full', 92, 128 + dy); ctx.globalAlpha = 1;
    // Rigun, shivering
    const shiv = (t % 120 > 90) ? ((t >> 1) % 2 ? 1 : -1) : 0;
    drawCH(ctx, 'rigun_front_t', 378 + shiv, 242 + ((t >> 5) % 2));
    // snow
    ctx.fillStyle = '#ffffff';
    for (const f of this.snow) ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
    // logo
    UI.bigTitle(ctx, 'RIGUN', 240, 24 + Math.round(Math.sin(t * 0.05) * 2));
    Text.draw(ctx, 'ADVENTURE', 240, 66, { size: 22, color: '#bfe9ff', outline: INK, align: 'center' });
    Text.draw(ctx, L({ ko: '- 리건의 모험 -', en: '- The Arms-Crossed Hero -' }), 240, 94, { color: '#ffffff', outline: INK, align: 'center' });
    if (this.stage === 'press') {
      if ((t >> 5) % 2 === 0) Text.draw(ctx, L({ ko: '아무 키나 누르세요', en: 'Press any key' }), 240, 196, { color: '#ffe36b', outline: INK, align: 'center' });
    } else UI.menu(ctx, this.items(), this.sel, 240, 168, { align: 'center', gap: 17 });
    Text.draw(ctx, 'v1.0', VW - 4, VH - 12, { size: 9, color: '#9fb0c8', align: 'right' });
    if (this.settings) this.settings.draw(ctx);
  }
}

// =============================================================
//  STORY (illustrated panels with typewriter captions)
// =============================================================
const PANEL_ART = {
  kingdom(ctx, t) {
    // a bright kingdom under a golden sun
    const g = ctx; g.fillStyle = '#7cc6f0'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#a9dcf5'; g.fillRect(0, 90, VW, 80);
    g.fillStyle = '#d7f0fa'; g.fillRect(0, 140, VW, 40);
    drawSun(g, 240, 70, 30, t);
    // hills & castle
    g.fillStyle = '#5fae3c'; for (let x = 0; x < VW; x++) g.fillRect(x, 170 + Math.sin(x * 0.02) * 10 | 0, 1, 100);
    g.fillStyle = '#3c8233'; for (let x = 0; x < VW; x++) g.fillRect(x, 200 + Math.sin(x * 0.03 + 2) * 8 | 0, 1, 70);
    g.fillStyle = '#e8e2d0'; g.fillRect(300, 120, 60, 60); g.fillRect(292, 100, 16, 80); g.fillRect(352, 100, 16, 80); g.fillRect(320, 86, 20, 40);
    g.fillStyle = '#c94a5a'; g.fillRect(290, 92, 20, 8); g.fillRect(350, 92, 20, 8); g.fillRect(318, 78, 24, 8);
    g.fillStyle = '#3a2a24'; g.fillRect(324, 150, 12, 30);
  },
  theft(ctx, t) {
    const g = ctx; g.fillStyle = '#1a0f2e'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#2a1640'; for (let y = 0; y < VH; y += 4) if ((y >> 2) % 3 === 0) g.fillRect(0, y, VW, 2);
    const s = 1 + Math.sin(t * 0.1) * 0.02;
    drawCH(ctx, 'dg_full', 240, 190 + Math.sin(t * 0.08) * 3, { sx: s * 1.4, sy: s * 1.4 });
    // the stolen sun ember in his grip
    drawFlame(ctx, 152, 176, t, 2.2, ['#ffffff', '#fff3b0', '#ffcf3f', '#ff8a2e']);
    if ((t >> 4) % 2) Text.draw(ctx, L({ ko: '크크크...', en: 'Hehehe...' }), 330, 60, { color: '#ff8090', outline: INK });
  },
  winter(ctx, t) {
    const g = ctx; g.fillStyle = '#5a6f9a'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#7c90b8'; g.fillRect(0, 120, VW, 150);
    g.fillStyle = '#dfe8f7'; for (let x = 0; x < VW; x++) g.fillRect(x, 190 + Math.sin(x * 0.02) * 8 | 0, 1, 90);
    g.fillStyle = '#b9c7e2'; g.fillRect(300, 130, 60, 60); g.fillRect(292, 110, 16, 80); g.fillRect(352, 110, 16, 80);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 120; i++) { const x = (i * 97 + t * (0.5 + (i % 3) * 0.3)) % VW, y = (i * 53 + t * (0.8 + (i % 4) * 0.2)) % VH; g.fillRect(x | 0, y | 0, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
  },
  rigun(ctx, t) {
    const g = ctx; g.fillStyle = '#28324d'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#323e5e'; g.fillRect(0, 200, VW, 70);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 60; i++) { const x = (i * 97 + t * 0.4) % VW, y = (i * 53 + t * 0.9) % VH; g.fillRect(x | 0, y | 0, 1, 1); }
    const shiv = (t >> 1) % 2 ? 1 : 0;
    drawCH(ctx, 'rigun_front_t', 240 + shiv, 194);
    for (let i = 0; i < 3; i++) { const k = ((t + i * 20) % 60) / 60; g.globalAlpha = 1 - k; g.fillStyle = '#ffffff'; g.fillRect(262 + k * 14 | 0, 118 - k * 16 | 0, 2 + k * 3 | 0, 2 + k * 3 | 0); g.globalAlpha = 1; }
  },
  depart(ctx, t) {
    const g = ctx; g.fillStyle = '#f2b36a'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#e48a5a'; g.fillRect(0, 90, VW, 60); g.fillStyle = '#b95f58'; g.fillRect(0, 150, VW, 40);
    g.fillStyle = '#4a2c3a'; for (let x = 0; x < VW; x++) g.fillRect(x, 182 + Math.sin(x * 0.05) * 6 | 0, 1, 90);
    // far castle silhouette
    g.fillStyle = '#2a1830'; g.fillRect(380, 120, 40, 62); g.fillRect(372, 100, 12, 82); g.fillRect(416, 104, 12, 78); g.fillRect(392, 88, 16, 40);
    drawCH(ctx, 'rigun_back_t', 170 + Math.min(60, t * 0.3), 236 + ((t >> 4) % 2), { sx: 0.8, sy: 0.8 });
  },
  sunrise(ctx, t) {
    const g = ctx; const k = Math.min(1, t / 120);
    g.fillStyle = mixHex('#5a6f9a', '#8fd0f5', k); g.fillRect(0, 0, VW, VH);
    g.fillStyle = mixHex('#9fb3d6', '#c8ecfa', k); g.fillRect(0, 100, VW, 100);
    drawSun(g, 240, 160 - k * 90, 32, t);
    g.fillStyle = mixHex('#c9d6ee', '#5fae3c', k); for (let x = 0; x < VW; x++) g.fillRect(x, 170 + Math.sin(x * 0.02) * 10 | 0, 1, 100);
    g.fillStyle = mixHex('#dfe8f7', '#7fd35b', k); for (let x = 0; x < VW; x++) g.fillRect(x, 190 + Math.sin(x * 0.03 + 2) * 8 | 0, 1, 90);
    g.fillStyle = mixHex('#b9c7e2', '#e8e2d0', k); g.fillRect(330, 130, 50, 50); g.fillRect(322, 112, 14, 68); g.fillRect(374, 112, 14, 68); g.fillRect(345, 100, 20, 40);
    g.fillStyle = mixHex('#8a9cc0', '#c94a5a', k); g.fillRect(320, 105, 18, 7); g.fillRect(372, 105, 18, 7); g.fillRect(343, 93, 24, 7);
    if (k >= 1) for (let i = 0; i < 20; i++) { const x = (i * 41) % VW, y = 200 + (i * 13) % 50; g.fillStyle = ['#ff8fb0', '#ffe36b', '#ffffff'][i % 3]; g.fillRect(x, y, 2, 2); }
  },
  warm(ctx, t) {
    PANEL_ART.sunrise(ctx, 200);
    drawCH(ctx, 'rigun_front_t', 240, 232 + ((t >> 5) % 2));
  },
  flee(ctx, t) {
    PANEL_ART.sunrise(ctx, 200);
    const k = Math.min(1, t / 160);
    drawCH(ctx, 'dg_head_g', 120 + k * 300, 150 - k * 120, { rot: t * 0.15, sx: 1 - k * 0.8, sy: 1 - k * 0.8 });
    if (k >= 1 && (t >> 3) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(420, 30, 3, 3); ctx.fillRect(418, 31, 7, 1); ctx.fillRect(421, 28, 1, 7); }
    drawCH(ctx, 'rigun_right_t', 110, 236);
  },
};

const STORY_INTRO = [
  { art: 'kingdom', text: { ko: '햇살 가득한 마법의 왕국, 루미나.\n하늘엔 언제나 "태양의 불씨"가 빛나고 있었다.', en: 'Lumina, a magical kingdom full of sunshine.\nThe "Sun Ember" always shone in its sky.' } },
  { art: 'theft', text: { ko: '그러던 어느 날, 장난꾸러기 마왕 동규가\n태양의 불씨를 몽땅 훔쳐 가 버렸다!', en: 'Then one day, the prankster Demon King Dounggyu\nstole the Sun Ember!' } },
  { art: 'winter', text: { ko: '태양을 잃은 왕국은 꽁꽁 얼어붙었다.\n영원한 겨울의 시작이었다.', en: 'Without its sun, the kingdom froze solid.\nAn eternal winter began.' } },
  { art: 'rigun', text: { ko: '그리고 여기, 너무 추워서\n팔짱을 풀 수 없게 된 남자가 있었으니...', en: 'And here stands a man so cold\nhe can no longer uncross his arms...' } },
  { art: 'rigun', who: 'rigun', text: { ko: '...추워.\n동규 이 자식, 가만 안 둔다.', en: '...Cold.\nDounggyu, you\'re gonna get it.' } },
  { art: 'depart', text: { ko: '용사 리건. 머리 하나, 엉덩이 하나로\n태양을 되찾으러 떠난다!', en: 'Rigun the hero. Armed with one head and one butt,\nhe sets out to take back the sun!' } },
];
const STORY_END = [
  { art: 'sunrise', text: { ko: '태양의 불씨가 하늘로 돌아가자\n루미나 왕국에 다시 봄이 찾아왔다.', en: 'The Sun Ember returned to the sky,\nand spring came back to Lumina.' } },
  { art: 'warm', who: 'rigun', text: { ko: '...따뜻하다.', en: '...Warm.' } },
  { art: 'warm', text: { ko: '하지만 리건은 여전히 팔짱을 풀지 않았다.\n이젠 그냥 이게 편하다고 한다.', en: 'But Rigun still didn\'t uncross his arms.\nApparently it\'s just comfy now.' } },
  { art: 'flee', who: 'dg', text: { ko: '두고 보자, 리건~! 다음엔 네 핫팩을 훔쳐 주마~!!', en: 'You haven\'t seen the last of me, Rigun~! Next time I\'ll steal your hand warmers~!!' } },
];

class StoryScene {
  constructor(pages, onDone) { this.pages = pages; this.i = 0; this.t = 0; this.c = 0; this.onDone = onDone; this.done = false; }
  enter() { Audio2.play(this.pages === STORY_END ? 'ending' : 'title'); }
  update() {
    if (this.done || Transition.active) return;
    this.t++;
    const full = L(this.pages[this.i].text);
    if (this.c < full.length) { this.c += 0.55; if (this.t % 4 === 0) sfx('blip'); }
    if (Input.pressed('back') && !Input.pressed('jump')) { this.done = true; this.onDone(); return; }
    if (Input.pressed('jump') || Input.pressed('ok')) {
      if (this.c < full.length) this.c = full.length;
      else if (this.i < this.pages.length - 1) { sfx('move'); this.i++; this.c = 0; if (this.pages[this.i].art !== this.pages[this.i - 1].art) this.t = 0; }
      else { this.done = true; this.onDone(); }
    }
  }
  draw(ctx) {
    const pg = this.pages[this.i];
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, 196); ctx.clip();
    PANEL_ART[pg.art](ctx, this.t);
    ctx.restore();
    ctx.fillStyle = '#0b0910'; ctx.fillRect(0, 196, VW, VH - 196);
    ctx.fillStyle = INK; ctx.fillRect(0, 196, VW, 2);
    const full = L(pg.text), shown = full.slice(0, Math.floor(this.c));
    let tx = 24;
    if (pg.who) {
      Text.draw(ctx, pg.who === 'rigun' ? L({ ko: '리건', en: 'Rigun' }) : L({ ko: '마왕 동규', en: 'Dounggyu' }), 24, 204, { color: pg.who === 'rigun' ? '#9cc4ff' : '#ff8090' });
    }
    shown.split('\n').forEach((l, i) => Text.draw(ctx, l, tx, (pg.who ? 220 : 210) + i * 15, { color: '#f6ecd2' }));
    Text.draw(ctx, L({ ko: 'Z: 다음   X: 건너뛰기', en: 'Z: Next   X: Skip' }), VW - 6, VH - 12, { size: 9, color: '#5d566a', align: 'right' });
  }
}

// =============================================================
//  WORLD MAP
// =============================================================
const MAP_NODES = [{ x: 74, y: 170 }, { x: 178, y: 118 }, { x: 300, y: 150 }, { x: 402, y: 84 }];
function buildWorldMap() {
  const P = new Pix(VW, VH);
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const n = fbm(x / 40, y / 40, 5, 3);
    let col = n > 0.62 ? '#8fb56a' : n > 0.45 ? '#a9c97a' : n > 0.3 ? '#c7d996' : '#6fa6c8';
    if (n <= 0.3 && n > 0.27) col = '#e9e2b8';
    // regions: cave (dark hills) & castle (scorched)
    const dc = Math.hypot(x - MAP_NODES[1].x, y - MAP_NODES[1].y), dk = Math.hypot(x - 360, y - 110);
    if (n > 0.3 && dc < 60) col = n > 0.55 ? '#6a6390' : '#857ea8';
    if (n > 0.3 && dk < 90) col = n > 0.55 ? '#6a4a52' : '#8a6a6a';
    if (bayer(x, y) < 0.1 && n > 0.3) col = mixHex(col, '#ffffff', 0.15);
    P.set(x, y, col);
  }
  // waves on water
  for (let i = 0; i < 160; i++) { const x = (i * 131) % VW, y = (i * 71) % VH; if (fbm(x / 40, y / 40, 5, 3) < 0.27) { P.set(x, y, '#cfe8f5'); P.set(x + 1, y, '#cfe8f5'); P.set(x + 2, y + 1, '#cfe8f5'); } }
  // forest trees near node 0
  const R = mulberry32(3);
  for (let i = 0; i < 70; i++) {
    const x = 20 + R() * 130, y = 130 + R() * 120;
    if (fbm(x / 40, y / 40, 5, 3) < 0.33 || Math.hypot(x - MAP_NODES[0].x, y - MAP_NODES[0].y) < 16) continue;
    P.disc(x, y, 5, INK); P.disc(x, y - 1, 4, null, (px, py, dx, dy) => dy < 0 && dx < 0 ? '#7fd35b' : '#3c8233'); P.set(x, y + 5, '#45291f'); P.set(x, y + 6, INK);
  }
  // mountains / crystals near node 1
  for (let i = 0; i < 10; i++) {
    const x = 130 + R() * 100, y = 70 + R() * 70; if (Math.hypot(x - MAP_NODES[1].x, y - MAP_NODES[1].y) < 22) continue;
    for (let k = 0; k < 10; k++) for (let d = -k; d <= k; d++) P.set(x + d, y - 10 + k, d < 0 ? '#a69fd0' : '#5d567f');
  }
  // castle walls & lava near node 2/3
  for (let i = 0; i < 14; i++) { const x = 290 + R() * 160, y = 40 + R() * 150; if (Math.hypot(x - 300, y - 150) < 22 || Math.hypot(x - 402, y - 84) < 26) continue; P.disc(x, y, 2 + R() * 3, '#ff7a2e'); }
  // parchment border
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const e = Math.min(x, y, VW - 1 - x, VH - 1 - y);
    if (e < 6) P.set(x, y, e < 2 ? INK : e < 4 ? '#7a5338' : '#c98f52');
  }
  return P.done();
}

class MapScene {
  constructor(sel) {
    this.sel = sel ?? Math.min(Save.data.unlocked - 1, LEVELS.length - 1);
    this.pos = { x: MAP_NODES[this.sel].x, y: MAP_NODES[this.sel].y }; this.t = 0; this.img = buildWorldMap(); this.walking = false; this.face = 1;
    this.menu = null;
  }
  enter() { Audio2.play('title'); }
  update() {
    this.t++;
    if (Transition.active) return;
    if (this.menu) { this.menu.update(); return; }
    const tgt = MAP_NODES[this.sel];
    const dx = tgt.x - this.pos.x, dy = tgt.y - this.pos.y, d = Math.hypot(dx, dy);
    if (d > 1.5) { this.pos.x += dx / d * 2.2; this.pos.y += dy / d * 2.2; this.walking = true; this.face = Math.sign(dx) || this.face; return; }
    this.pos.x = tgt.x; this.pos.y = tgt.y; this.walking = false;
    if (Input.pressed('right') || Input.pressed('up')) { if (this.sel < Save.data.unlocked - 1 && this.sel < LEVELS.length - 1) { this.sel++; sfx('move'); } else sfx('bonk'); }
    if (Input.pressed('left') || Input.pressed('down')) { if (this.sel > 0) { this.sel--; sfx('move'); } }
    if (Input.pressed('jump') || (Input.pressed('ok') && !Input.pressed('pause'))) { sfx('select'); const s = this.sel; setScene(new GameScene(s), true, this.pos.x, this.pos.y); }
    if (Input.pressed('back') && !Input.pressed('jump')) { sfx('back'); setScene(new TitleScene()); }
  }
  draw(ctx) {
    ctx.drawImage(this.img, 0, 0);
    // path between nodes (dotted)
    for (let i = 0; i < MAP_NODES.length - 1; i++) {
      const a = MAP_NODES[i], b = MAP_NODES[i + 1], n = Math.hypot(b.x - a.x, b.y - a.y) / 6 | 0;
      const open = i + 1 < Save.data.unlocked;
      for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n + Math.sin(k / n * Math.PI) * -8; ctx.fillStyle = INK; ctx.fillRect(x - 2 | 0, y - 2 | 0, 4, 4); ctx.fillStyle = open ? '#fff3d8' : '#8b8396'; ctx.fillRect(x - 1 | 0, y - 1 | 0, 2, 2); }
    }
    MAP_NODES.forEach((n, i) => {
      const open = i < Save.data.unlocked, best = Save.data.best[i];
      ctx.fillStyle = INK; ctx.fillRect(n.x - 9, n.y - 5, 18, 10); ctx.fillRect(n.x - 7, n.y - 7, 14, 14);
      ctx.fillStyle = !open ? '#5d566a' : best ? '#ffcf3f' : '#ff6b5e'; ctx.fillRect(n.x - 8, n.y - 4, 16, 8); ctx.fillRect(n.x - 6, n.y - 6, 12, 12);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5; ctx.fillRect(n.x - 6, n.y - 6, 12, 2); ctx.globalAlpha = 1;
      Text.draw(ctx, String(i + 1), n.x, n.y - 6, { size: 9, color: INK, align: 'center' });
      if (!open) Text.draw(ctx, '×', n.x + 10, n.y - 14, { size: 9, color: INK });
      if (i === 3) { // throne icon: a tiny Dounggyu head
        ctx.drawImage(CH.dg_head_p.img, n.x - 16, n.y - 50 + Math.round(Math.sin(this.t * 0.05) * 2), 32, 31);
      }
    });
    // Rigun
    const bob = this.walking ? -Math.abs(Math.round(Math.sin(this.t * 0.4) * 2)) : 0;
    drawCH(ctx, this.walking ? (this.face > 0 ? 'rigun_right_g' : 'rigun_left_g') : 'rigun_front_g', this.pos.x, this.pos.y + 2 + bob);
    // info panel
    const lv = LEVELS[this.sel], best = Save.data.best[this.sel];
    UI.panel(ctx, 12, 12, 210, 64);
    Text.draw(ctx, `${L({ ko: '스테이지', en: 'Stage' })} ${this.sel + 1}`, 20, 16, { size: 9, color: '#8b6a4a' });
    Text.draw(ctx, L(lv.name), 20, 27, { color: '#3a2a24' });
    Text.draw(ctx, L(lv.blurb), 20, 42, { size: 9, color: '#6b4a3a' });
    if (best) {
      ctx.drawImage(SPR.gemIcon, 20, 57); Text.draw(ctx, `${best.gems}/${best.gemsTotal}`, 32, 56, { size: 9, color: '#3a2a24' });
      for (let k = 0; k < 3; k++) ctx.drawImage(best.shards[k] ? SPR.shard : SPR.shardEmpty, 80 + k * 15, 55);
      Text.draw(ctx, best.rank, 206, 52, { size: 22, color: rankColor(best.rank), outline: INK, align: 'right' });
    } else if (lv.boss) Text.draw(ctx, L({ ko: '보스 스테이지', en: 'Boss stage' }), 20, 56, { size: 9, color: '#b82e45' });
    Text.draw(ctx, L({ ko: '←→ 선택   Z 출발   X 타이틀', en: '←→ Select   Z Go   X Title' }), VW - 14, VH - 20, { size: 9, color: INK, align: 'right' });
  }
}
const rankColor = r => ({ S: '#ffcf3f', A: '#36b5e0', B: '#5fae3c', C: '#b0876a' }[r] || '#fff');

// =============================================================
//  GAME SCENE
// =============================================================
class GameScene {
  constructor(index) {
    this.index = index; Game.load(index); this.t = 0; this.paused = false; this.psel = 0; this.dialog = null; this.results = null; this.settings = null;
    this.card = 170; this.bossPhase = 'none'; this.endT = 0;
    Game.onEmber = () => { this.endT = 1; };
  }
  enter() { Audio2.play(LEVELS[this.index].music); }
  pauseItems() {
    return [
      { label: { ko: '계속하기', en: 'Resume' }, k: 'resume' },
      { label: { ko: '체크포인트에서 다시', en: 'Retry from checkpoint' }, k: 'retry' },
      { label: { ko: '설정', en: 'Settings' }, k: 'settings' },
      { label: { ko: '지도로 나가기', en: 'Quit to map' }, k: 'quit' },
    ];
  }
  update() {
    this.t++;
    if (Transition.active && this.t < 5) return;
    if (this.results) { this.results.update(); Game.fx.update(); return; }
    if (this.settings) { this.settings.update(); return; }
    if (this.paused) {
      const its = this.pauseItems();
      if (Input.pressed('up')) { this.psel = (this.psel + its.length - 1) % its.length; sfx('move'); }
      if (Input.pressed('down')) { this.psel = (this.psel + 1) % its.length; sfx('move'); }
      if (Input.pressed('back') && !Input.pressed('jump') || Input.pressed('pause') && !Input.pressed('ok')) { this.paused = false; sfx('back'); return; }
      if (Input.pressed('jump') || Input.pressed('ok')) {
        const k = its[this.psel].k; sfx('select');
        if (k === 'resume') this.paused = false;
        else if (k === 'retry') { this.paused = false; const p = Game.player; if (p.state !== 'dead') { p.hp = Math.max(1, p.hp - 1); p.respawn(Game.checkpoint); } }
        else if (k === 'settings') this.settings = new SettingsMenu(() => { this.settings = null; });
        else if (k === 'quit') { this.paused = false; setScene(new MapScene(this.index)); }
      }
      return;
    }
    if (this.dialog) { this.dialog.update(); Game.fx.update(); if (Game.boss) Game.boss.update(Game.level); if (this.dialog && this.dialog.done) this.dialog = null; return; }
    if (Input.pressed('pause') && !Transition.active && !Game.cleared) { this.paused = true; this.psel = 0; sfx('pause'); return; }
    if (this.card > 0) this.card--;
    Game.update();
    this.updateBoss();
    // stage clear
    if (Game.cleared && Game.player.st === 80) this.showResults();
    if (this.endT > 0 && ++this.endT === 120) this.finishGame();
  }
  updateBoss() {
    const B = Game.boss, p = Game.player; if (!B) return;
    if (this.bossPhase === 'none' && p.x > B.arena.x + 70 && p.onGround && p.state === 'normal') {
      this.bossPhase = 'intro';
      const lv = Game.level, gx = Math.round(B.arena.x / TS);
      for (let ty = 1; ty < 14; ty++) lv.rows[ty][gx] = '#';
      Game.tiles = bakeLevelTiles(lv);
      sfx('impact'); addShake(6); Audio2.stop();
      Game.cutscene = true; p.vx = 0; p.face = 1;
      Game.checkpoint = { x: B.arena.x + 56, y: B.floorY - p.h }; // falls during the fight respawn inside the arena
      B.setState('intro');
      this.bossT = 0;
    }
    if (this.bossPhase === 'intro') {
      if (++this.bossT === 110) {
        this.dialog = new Dialogue([
          { who: 'dg', mood: 'laugh', text: { ko: '크크크... 왔구나, 리건!\n여기까지 팔짱 끼고 오다니, 대단한데?', en: 'Hehehe... So you came, Rigun!\nAll this way with your arms crossed? Impressive.' } },
          { who: 'rigun', mood: 'shiver', text: { ko: '...불씨 내놔. 추워 죽겠으니까.', en: '...Give back the ember. I\'m freezing.' } },
          { who: 'dg', text: { ko: '싫은데~? 이 불씨로 내 라면 끓여 먹을 거거든!', en: 'Nope~! I\'m using it to cook my ramen!' } },
          { who: 'rigun', text: { ko: '......', en: '......' } },
          { who: 'dg', mood: 'laugh', text: { ko: '덤벼라! 마왕 동규님의 주먹 맛을 보여주마!', en: 'Bring it! Taste the fists of the great Demon King Dounggyu!' } },
        ], () => { this.bossPhase = 'fight'; Game.cutscene = false; B.setState('idle'); Audio2.play('boss'); sfx('roar'); addShake(8); });
      }
    }
  }
  showResults() {
    const st = Game.stats, i = this.index;
    const gemPct = st.gemsTotal ? st.gems / st.gemsTotal : 1, nsh = st.shards.filter(Boolean).length;
    const score = gemPct * 40 + nsh * 15 + Math.max(0, 15 - st.deaths * 5);
    const rank = score >= 90 ? 'S' : score >= 70 ? 'A' : score >= 50 ? 'B' : 'C';
    const prev = Save.data.best[i];
    const ord = r => 'CBAS'.indexOf(r);
    const best = {
      gems: Math.max(st.gems, prev ? prev.gems : 0), gemsTotal: st.gemsTotal,
      shards: [0, 1, 2].map(k => st.shards[k] || (prev ? prev.shards[k] : false)),
      time: prev ? Math.min(prev.time, st.time) : st.time,
      rank: prev && ord(prev.rank) > ord(rank) ? prev.rank : rank,
    };
    Save.data.best[i] = best;
    Save.data.unlocked = Math.max(Save.data.unlocked, Math.min(LEVELS.length, i + 2));
    Save.write();
    this.results = new Results(st, rank, () => setScene(new MapScene(Math.min(LEVELS.length - 1, i + 1))));
  }
  finishGame() {
    const st = Game.stats;
    Save.data.best[this.index] = { gems: 0, gemsTotal: 0, shards: [true, true, true], time: st.time, rank: st.deaths === 0 ? 'S' : st.deaths < 3 ? 'A' : 'B' };
    Save.data.cleared = true; Save.write();
    setScene(new StoryScene(STORY_END, () => setScene(new CreditsScene())));
  }
  draw(ctx) {
    Game.draw(ctx);
    this.drawHUD(ctx);
    if (Game.boss && this.bossPhase === 'fight') Game.boss.drawHUD(ctx);
    if (this.card > 0 && this.card < 165) {
      const lv = LEVELS[this.index];
      const k = this.card > 140 ? (165 - this.card) / 25 : this.card < 30 ? this.card / 30 : 1;
      const y = Math.round(lerp(-40, 70, ease.outCubic(k)));
      ctx.fillStyle = 'rgba(11,9,16,0.6)'; ctx.fillRect(0, y - 6, VW, 44);
      ctx.fillStyle = '#ffe36b'; ctx.fillRect(0, y - 6, VW, 1); ctx.fillRect(0, y + 37, VW, 1);
      Text.draw(ctx, `STAGE ${this.index + 1}`, VW / 2, y - 1, { size: 9, color: '#ffcf8a', align: 'center' });
      Text.draw(ctx, L(lv.name), VW / 2, y + 9, { size: 22, color: '#ffffff', outline: INK, align: 'center' });
    }
    if (this.dialog) this.dialog.draw(ctx);
    if (this.results) this.results.draw(ctx);
    if (this.paused) {
      ctx.fillStyle = 'rgba(11,9,16,0.65)'; ctx.fillRect(0, 0, VW, VH);
      UI.darkPanel(ctx, VW / 2 - 90, 70, 180, 100);
      Text.draw(ctx, L({ ko: '일시정지', en: 'Paused' }), VW / 2, 78, { color: '#ffe36b', outline: INK, align: 'center' });
      UI.menu(ctx, this.pauseItems(), this.psel, VW / 2 - 66, 100, { gap: 16 });
      Text.draw(ctx, L({ ko: '←→ 이동  Z 점프  X 박치기  공중↓ 엉덩이 찍기', en: '←→ Move  Z Jump  X Headbutt  Air↓ Butt-stomp' }), VW / 2, 200, { size: 9, color: '#c3bcc7', outline: INK, align: 'center' });
    }
    if (this.settings) this.settings.draw(ctx);
  }
  drawHUD(ctx) {
    const p = Game.player, st = Game.stats;
    // hearts
    ctx.fillStyle = 'rgba(11,9,16,0.35)'; ctx.fillRect(4, 4, 14 + p.maxHp * 11, 15);
    for (let i = 0; i < p.maxHp; i++) {
      const full = i < p.hp, beat = full && i === p.hp - 1 && p.hp === 1 && (Engine.frame >> 4) % 2;
      ctx.drawImage(full ? SPR.heart : SPR.heartEmpty, 9 + i * 11, 8 - (beat ? 1 : 0));
    }
    // gems
    ctx.fillStyle = 'rgba(11,9,16,0.35)'; ctx.fillRect(4, 21, 50, 14);
    ctx.drawImage(SPR.gemIcon, 8, 24);
    Text.draw(ctx, String(st.gems).padStart(3, '0'), 20, 22, { size: 9, color: '#ffffff', outline: INK });
    // shards
    if (!LEVELS[this.index].boss) {
      ctx.fillStyle = 'rgba(11,9,16,0.35)'; ctx.fillRect(VW - 56, 4, 52, 19);
      for (let k = 0; k < 3; k++) ctx.drawImage(st.shards[k] ? SPR.shard : SPR.shardEmpty, VW - 52 + k * 16, 7);
    }
  }
}

class Results {
  constructor(st, rank, onDone) { this.st = st; this.rank = rank; this.onDone = onDone; this.t = 0; }
  update() {
    this.t++;
    if ([40, 60, 80, 100].includes(this.t)) sfx('coin');
    if (this.t === 130) { sfx(this.rank === 'S' ? 'gold' : 'checkpoint'); addShake(3); }
    if (this.t > 140 && (Input.pressed('jump') || Input.pressed('ok'))) { sfx('select'); this.onDone(); this.t = -9999; }
  }
  draw(ctx) {
    const k = Math.min(1, this.t / 25);
    ctx.fillStyle = `rgba(11,9,16,${0.6 * k})`; ctx.fillRect(0, 0, VW, VH);
    if (this.t < 10) return;
    const w = 240, h = 150, x = (VW - w) >> 1, y = Math.round(lerp(VH, (VH - h) / 2, ease.outBack(Math.min(1, (this.t - 10) / 30))));
    UI.panel(ctx, x, y, w, h);
    Text.draw(ctx, L({ ko: '스테이지 클리어!', en: 'Stage Clear!' }), VW / 2, y + 8, { color: '#b82e45', align: 'center' });
    const st = this.st, rows = [
      [40, L({ ko: '보석', en: 'Gems' }), `${st.gems} / ${st.gemsTotal}`],
      [60, L({ ko: '태양 조각', en: 'Sun Shards' }), null],
      [80, L({ ko: '시간', en: 'Time' }), fmtTime(st.time)],
      [100, L({ ko: '쓰러짐', en: 'Falls' }), String(st.deaths)],
    ];
    rows.forEach(([at, label, val], i) => {
      if (this.t < at) return;
      const yy = y + 30 + i * 18;
      Text.draw(ctx, label, x + 18, yy, { color: '#6b4a3a' });
      if (val) Text.draw(ctx, val, x + 150, yy, { color: '#3a2a24', align: 'right' });
      else for (let s = 0; s < 3; s++) ctx.drawImage(st.shards[s] ? SPR.shard : SPR.shardEmpty, x + 104 + s * 16, yy);
    });
    if (this.t >= 130) {
      const s = this.t < 140 ? 1 + (140 - this.t) * 0.1 : 1;
      ctx.save(); ctx.translate(x + 200, y + 70); ctx.scale(s, s);
      Text.draw(ctx, this.rank, 0, -16, { size: 33, color: rankColor(this.rank), outline: INK, align: 'center' });
      ctx.restore();
      Text.draw(ctx, L({ ko: '랭크', en: 'Rank' }), x + 200, y + 34, { size: 9, color: '#8b6a4a', align: 'center' });
    }
    if (this.t > 140 && (this.t >> 4) % 2) Text.draw(ctx, L({ ko: 'Z  계속', en: 'Z  Continue' }), VW / 2, y + h - 18, { color: '#3a2a24', align: 'center' });
  }
}
function fmtTime(f) { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

// =============================================================
//  CREDITS
// =============================================================
class CreditsScene {
  constructor() { this.t = 0; }
  enter() { Audio2.play('ending'); }
  update() {
    this.t++;
    if (this.t > 120 && (Input.pressed('jump') || Input.pressed('ok')) && this.y() < -this.lines().length * 16 + 120) setScene(new TitleScene());
    else if (this.t > 120 && Input.pressed('back')) setScene(new TitleScene());
  }
  lines() {
    let gems = 0, total = 0, shards = 0;
    for (const k in Save.data.best) { const b = Save.data.best[k]; gems += b.gems; total += b.gemsTotal; shards += b.shards.filter(Boolean).length; }
    return [
      ['RIGUN ADVENTURE', '#ffe36b', 22], [L({ ko: '리건의 모험', en: 'The Arms-Crossed Hero' }), '#ffffff'], ['', ''],
      [L({ ko: '주인공 리건 & 마왕 동규', en: 'Rigun & Dounggyu' }), '#9cc4ff'], [L({ ko: '원작 캐릭터 디자인 — 만든이', en: 'Original character art — the creator' }), '#f6ecd2'], ['', ''],
      [L({ ko: '게임 디자인 · 레벨 · 픽셀 아트 · 음악', en: 'Game design · Levels · Pixel art · Music' }), '#9cc4ff'], ['Rigun Adventure Team', '#f6ecd2'], ['', ''],
      [L({ ko: '폰트', en: 'Font' }), '#9cc4ff'], ['Galmuri by Lee Minseo (SIL OFL 1.1)', '#f6ecd2'], ['', ''],
      [L({ ko: '모은 보석', en: 'Gems collected' }) + `  ${gems} / ${total}`, '#7ef0ff'], [L({ ko: '태양 조각', en: 'Sun Shards' }) + `  ${shards} / 9`, '#ffcf3f'], ['', ''], ['', ''],
      ['THE END', '#ffffff', 22], [L({ ko: '플레이해 주셔서 감사합니다!', en: 'Thank you for playing!' }), '#ffe36b'],
    ];
  }
  y() { return VH - this.t * 0.4; }
  draw(ctx) {
    ctx.fillStyle = '#0b0910'; ctx.fillRect(0, 0, VW, VH);
    const ls = this.lines(); let y = Math.max(this.y(), 40 - (ls.length - 2) * 16);
    for (const [s, c, sz] of ls) { if (s) Text.draw(ctx, s, VW / 2, Math.round(y), { size: sz || 11, color: c, outline: INK, align: 'center' }); y += sz ? 30 : 16; }
    // little Rigun walking along the bottom
    const x = (this.t * 0.6) % (VW + 60) - 30;
    drawCH(ctx, 'rigun_right_g', x, VH - 6 - Math.abs(Math.round(Math.sin(this.t * 0.25) * 2)));
  }
}

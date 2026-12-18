// DOM heads-up display: objective, compass, phone (clock, battery, messages), inventory,
// prompts, subtitles, plaques, the phone map of the real temple grounds, and all screens.
import { S, PLAQUES } from './strings.js';
import { PLAY, UBOSOT_DECK, CENTENNIAL_PODIUM, ISLAND, stadiumPoly } from './world/config.js';
import { DINING_ROUND } from './world/dining.js';
import { WARPS, SPEEDS } from './explore.js';
import { SCULPTURE } from './world/plaza.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// bilingual span pair; CSS hides one side when a single language is chosen
export const bi = (o, tag = 'span', cls = '') => `<${tag} class="bi ${cls}"><span class="th">${esc(o.th)}</span><span class="en">${esc(o.en)}</span></${tag}>`;
const inl = (o) => `<span class="th">${esc(o.th)}</span> <span class="en">${esc(o.en)}</span>`;

const G = 'stroke="#d9a441" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  lotus: `<svg viewBox="0 0 32 32"><path ${G} d="M16 26c-5-3-7-8-6-14 3 2 5 5 6 9 1-4 3-7 6-9 1 6-1 11-6 14z"/><path ${G} d="M16 21c-2-4-2-9 0-14 2 5 2 10 0 14z"/><path ${G} d="M10 16c-3-1-5-1-7 0 2 5 7 9 13 10M22 16c3-1 5-1 7 0-2 5-7 9-13 10"/></svg>`,
  incense: `<svg viewBox="0 0 32 32"><path ${G} d="M12 29V12M16 29V10M20 29V12"/><path ${G} d="M12 9c-2-2 1-3-1-6M16 7c-2-2 1-3-1-5M20 9c2-2-1-3 1-6" opacity=".6"/><path ${G} d="M9 29h14"/></svg>`,
  candle: `<svg viewBox="0 0 32 32"><path ${G} d="M12 13h8v15h-8z"/><path ${G} d="M16 13v-2"/><path stroke="none" fill="#d9a441" d="M16 3c2 3 3 5 0 8-3-3-2-5 0-8z"/></svg>`,
  chat: `<svg viewBox="0 0 32 32"><path ${G} d="M7 7h18a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H14l-6 5v-5H7a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z"/><path ${G} d="M10 13h12M10 17h8" opacity=".7"/></svg>`,
  water: `<svg viewBox="0 0 32 32"><path ${G} d="M11 28h10c3-2 4-6 2-10l-2-3V9h1V7h-12v2h1v6l-2 3c-2 4-1 8 2 10z"/><path ${G} d="M22 17l6-4"/><path ${G} d="M8 20c3 1 13 1 16 0" opacity=".5"/></svg>`,
};
const ORDER = ['lotus', 'incense', 'candle', 'water'];

// map labels: real names from the map data
const MAP_LABELS = [
  { k: 'cetiya', th: 'มหาธรรมกายเจดีย์', en: 'Maha Dhammakaya Cetiya', at: [0, 0], big: true },
  { th: 'ลานธรรม', en: 'Meditation plaza', at: [0, 245] },
  { th: 'มหารัตนวิหารคด', en: 'Grand amphitheatre (ring)', at: [0, -418] },
  { k: 'wdc', th: 'สภาธรรมกายสากล', en: 'World Dhammakaya Centre', at: [0, 960], big: true },
  { k: 'mongkol', th: 'มหาวิหารพระมงคลเทพมุนี', en: 'Phramongkolthepmuni Hall', at: [6, 1585] },
  { k: 'khunyay', th: 'มหาวิหารคุณยายอาจารย์ฯ', en: 'Khun Yay Memorial Hall', at: [1206, 1172] },
  { k: 'ubosot', th: 'อุโบสถ', en: 'Ubosot', at: [1383, 1302] },
  { k: 'dining', th: 'หอฉันคุณยายอาจารย์ฯ', en: 'Dining hall (start)', at: [719, 1380] },
  { k: 'centennial', th: 'อาคาร 100 ปีฯ', en: 'Centennial Building', at: [941, 1566] },
  { th: 'ประตู 5', en: 'Gate 5', at: [606, 1590], small: true },
  { th: 'ประตู 7', en: 'Gate 7', at: [8, 1790], small: true },
  { th: 'คอร์ 11', en: 'Core 11', at: [-425, -212], small: true },
  { th: 'คอร์ 26', en: 'Core 26', at: [452, 137], small: true },
];
const MB = { x0: -620, x1: 1740, z0: -660, z1: 1900 };

export class HUD {
  constructor(input) {
    this.input = input;
    this.lang = 'both';
    try { this.lang = localStorage.getItem('preta.lang') || 'both'; } catch (e) {}
    this.setLang(this.lang);
    this.onAction = () => {};
    this.log = [];
    this.unread = 0;
    this.toastEls = [];
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.subT = 0; this.warnT = 0;
    this.screenName = null;
    // inventory slots
    $('inventory').innerHTML = ORDER.map((k) => `<div class="slot" data-k="${k}">${ICONS[k]}<b>${inl(S.items[k])}</b></div>`).join('');
    // compass labels
    const strip = $('compass-strip');
    const cards = { 0: ['N', 'น.'], 45: ['NE', ''], 90: ['E', 'ออ.'], 135: ['SE', ''], 180: ['S', 'ต.'], 225: ['SW', ''], 270: ['W', 'ตก.'], 315: ['NW', ''] };
    this.cEls = [];
    for (let d = 0; d < 360; d += 15) {
      const el = document.createElement('span');
      const c = cards[d];
      if (c) { el.className = d % 90 === 0 ? 'card' : ''; el.textContent = c[0]; }
      else { el.className = 'minor'; el.textContent = '|'; }
      strip.appendChild(el); this.cEls.push({ el, a: (d * Math.PI) / 180 });
    }
    this.marks = [];
    // delegate all screen buttons
    $('screen').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b) { e.stopImmediatePropagation(); this.onAction(b.dataset.act, b.dataset.v, b); }
    });
    $('screen').addEventListener('input', (e) => { if (e.target.dataset.act) this.onAction(e.target.dataset.act, e.target.value, e.target); });
    $('plaque').addEventListener('click', () => this.onAction('closePlaque'));
    $('map').addEventListener('click', (e) => {
      const c = $('mapc');
      if (this.mapWarp && e.target === c) {
        const r = c.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
        this.onAction('mapWarp', [MB.x0 + u * (MB.x1 - MB.x0), MB.z0 + v * (MB.z1 - MB.z0)]);
      } else this.onAction('closeMap');
    });
    // phone: a notification or the message icon opens it; the close button or a tap outside closes it
    $('msg-btn').insertAdjacentHTML('afterbegin', ICONS.chat);
    $('msg-btn').addEventListener('click', (e) => { e.stopPropagation(); this.onAction('phone'); });
    $('toasts').addEventListener('click', (e) => { if (e.target.closest('.notif')) this.onAction('phone'); });
    $('phone').addEventListener('click', (e) => { if (e.target.closest('.close') || !e.target.closest('.device')) this.onAction('closePhone'); });
    // the mouse wheel still scrolls the messages while the pointer is locked
    addEventListener('wheel', (e) => { if (this.phoneOpen && !e.target.closest?.('#phone-msgs')) $('phone-msgs').scrollTop += e.deltaY; }, { passive: true });
    this.touchSetup();
  }
  setLang(l) {
    this.lang = l;
    document.body.classList.remove('lang-both', 'lang-th', 'lang-en');
    document.body.classList.add('lang-' + l);
    try { localStorage.setItem('preta.lang', l); } catch (e) {}
  }
  touchSetup() {
    if (!this.isTouch) return;
    $('touch').classList.remove('hidden');
    // A tap on these buttons acts on pointerdown. The browser then also turns the same tap into a
    // click wherever the finger is when it lifts, and by then the button may have opened the
    // explore page, the map, a plaque or the pause screen right under it: that click would press
    // whatever is there (a warp, a point on the map, close). Cancel the tap's click, and swallow
    // one that still arrives soon after, unless a new touch began somewhere else in between.
    this.ghost = 0;
    addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#touch')) this.ghost = 0; }, true);
    addEventListener('click', (e) => {
      if (this.ghost && performance.now() - this.ghost < 1000 && !e.target.closest?.('#touch')) {
        e.stopImmediatePropagation(); e.preventDefault();
      }
      this.ghost = 0;
    }, true);
    for (const b of $('touch').querySelectorAll('button')) {
      const k = b.dataset.k, toggle = k === 'ShiftLeft';
      for (const ev of ['touchstart', 'touchend']) b.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.ghost = performance.now();
        const V = this.input.virtual;
        if (toggle) { if (V.has(k)) V.delete(k); else V.add(k); b.classList.toggle('on', V.has(k)); return; }
        this.input.press(k); V.add(k); b.classList.add('on');
      });
      const up = () => { if (!toggle) { this.input.virtual.delete(k); b.classList.remove('on'); } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    }
  }

  // ---------------- in-game HUD ----------------
  setPlaying(v) { $('hud').classList.toggle('hidden', !v); }
  // explore mode: a badge on screen, an extra touch button, and the map becomes a warp map
  exploreBadge(E) {
    const b = $('xbadge');
    this.mapWarp = !!E;
    if (!E) { b.classList.add('hidden'); return; }
    b.innerHTML = `${inl({ th: 'โหมดสำรวจ', en: 'Explore' })} · ${E.speed}×${E.ghosts ? '' : ' · ' + inl({ th: 'ไม่มีผี', en: 'no ghosts' })}${E.day ? ' · ' + inl({ th: 'กลางวัน', en: 'day' }) : ''}`;
    b.classList.remove('hidden');
  }
  exploreButton(unlocked) { const b = $('touch').querySelector('[data-k="KeyX"]'); if (b) b.classList.toggle('hidden', !unlocked); }
  showSecret() {
    const el = $('secret'); if (!el) return;
    el.innerHTML = `<input id="code" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="32" placeholder="${esc(this.lang === 'en' ? 'code' : 'รหัสลับ')}"><button data-act="code">OK</button>`;
    const i = $('code');
    // typing here must not walk the player or trigger shortcuts
    for (const ev of ['keydown', 'keyup']) i.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') this.onAction('code', i.value); });
    i.focus();
  }
  secretWrong() {
    const i = $('code'); if (!i) return;
    i.value = ''; i.placeholder = this.lang === 'en' ? 'wrong code' : 'รหัสไม่ถูกต้อง';
    i.classList.remove('bad'); void i.offsetWidth; i.classList.add('bad'); i.focus();
  }
  objective(o, list = null) {
    let h = `<span class="label">${this.lang === 'en' ? 'Objective' : this.lang === 'th' ? 'เป้าหมาย' : 'เป้าหมาย · Objective'}</span>${bi(o, 'div')}`;
    if (list) h += '<ul>' + list.map((it) => `<li class="${it.done ? 'done' : ''}">${inl(it)}</li>`).join('') + '</ul>';
    if (h !== this._obj) { $('objective').innerHTML = h; this._obj = h; }
  }
  inventory(has) { for (const el of $('inventory').children) el.classList.toggle('have', !!has[el.dataset.k]); }
  clock(str, battery) {
    $('clock').textContent = str;
    if (this.phoneOpen) { const d = $('phone'); d.querySelector('.pclock').textContent = str; d.querySelector('.pbatt').textContent = Math.max(0, Math.round(battery)) + '%'; }
    const b = $('batt');
    b.querySelector('b').textContent = Math.max(0, Math.round(battery)) + '%';
    b.querySelector('i').style.setProperty('--lvl', Math.max(0, battery) * 0.92 + '%');
    b.classList.toggle('low', battery < 15);
  }
  // heading: radians clockwise from north. marks: [{bearing, label, dist}]
  compass(heading, marks) {
    const W = $('compass').clientWidth || 440, pxr = W / 2.6;
    for (const c of this.cEls) {
      let d = c.a - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      const show = Math.abs(d) < 1.45;
      c.el.style.display = show ? '' : 'none';
      if (show) c.el.style.left = W / 2 + d * pxr + 'px';
    }
    while (this.marks.length < marks.length) { const el = document.createElement('span'); el.className = 'mark'; $('compass-strip').appendChild(el); this.marks.push(el); }
    this.marks.forEach((el, i) => {
      const m = marks[i];
      if (!m) { el.style.display = 'none'; return; }
      let d = m.bearing - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      const cl = Math.max(-1.3, Math.min(1.3, d));
      el.style.display = '';
      el.style.left = W / 2 + cl * pxr + 'px';
      const t = `◆<small>${m.dist < 1000 ? Math.round(m.dist) + ' m' : (m.dist / 1000).toFixed(1) + ' km'}</small>`;
      if (el._t !== t) { el.innerHTML = t; el._t = t; }
      el.style.opacity = Math.abs(d) > 1.3 ? 0.5 : 1;
    });
  }
  stamina(v, exhausted, show) {
    const s = $('stamina');
    s.classList.toggle('on', show);
    s.classList.toggle('ex', exhausted);
    s.firstChild.style.width = v * 100 + '%';
  }
  prompt(o, progress = -1, key = 'E') {
    const p = $('prompt');
    if (!o) { p.classList.add('hidden'); this._prompt = null; return; }
    p.classList.remove('hidden');
    if (this._prompt !== o) { p.querySelector('.txt').innerHTML = inl(o); this._prompt = o; }
    p.querySelector('.key').textContent = key;
    p.classList.toggle('hold', progress >= 0);
    if (progress >= 0) p.querySelector('circle').style.strokeDashoffset = 94.25 * (1 - progress);
  }
  warn(o, dur = 2.5) { const w = $('warn'); w.innerHTML = bi(o, 'div'); w.classList.add('on'); this.warnT = dur; }
  subtitle(o, dur = 5) { const s = $('subtitle'); s.innerHTML = bi(o, 'div'); s.classList.add('on'); this.subT = dur; }
  // a new phone message: kept in the log, announced only by a banner; the text is read on the phone
  message(from, o, time, cls = '') {
    this.log.push({ from, o, time, cls });
    this.setUnread(this.unread + 1);
    const n = this.unread;
    $('toasts').innerHTML = `<div class="notif ${cls}"><i class="ico">${ICONS.chat}${n > 1 ? `<em>${n}</em>` : ''}</i><div class="txt"><header><b>${inl(from)}</b><span>${esc(time)}</span></header>${bi(this.isTouch ? S.notif.tap : S.notif.key, 'div')}</div></div>`;
    this.toastEls = [{ el: $('toasts').firstElementChild, t: 7 }];
    if (this.isTouch) try { navigator.vibrate?.(70); } catch (e) {}
  }
  setUnread(n) {
    this.unread = n;
    const u = $('unread');
    u.textContent = n;
    u.classList.toggle('hidden', !n);
    $('msg-btn').classList.toggle('new', n > 0);
  }
  update(dt) {
    // on-screen move stick where the left thumb is
    const T = this.input.touch, st = $('stick');
    if (T.moveId != null) {
      st.style.display = 'block'; st.style.left = T.ox + 'px'; st.style.top = T.oy + 'px';
      st.firstElementChild.style.transform = `translate(${T.mx * 38}px, ${T.my * 38}px)`;
    } else if (st.style.display !== 'none') st.style.display = 'none';
    if (this.subT > 0 && (this.subT -= dt) <= 0) $('subtitle').classList.remove('on');
    if (this.warnT > 0 && (this.warnT -= dt) <= 0) $('warn').classList.remove('on');
    for (const t of this.toastEls) {
      t.t -= dt;
      if (t.t < 0.8 && !t.out) { t.out = true; t.el.classList.add('out'); }
      if (t.t < 0) t.el.remove();
    }
    this.toastEls = this.toastEls.filter((t) => t.t >= 0);
  }
  clearTransient() {
    $('toasts').innerHTML = ''; this.toastEls = [];
    $('subtitle').classList.remove('on'); $('warn').classList.remove('on'); this.prompt(null);
  }

  // ---------------- plaque ----------------
  plaque(id) {
    const p = PLAQUES.find((q) => q.id === id);
    if (!p) { $('plaque').classList.add('hidden'); return; }
    $('plaque').querySelector('.body').innerHTML = `<div class="th">${esc(p.th)}</div><span class="en">${esc(p.en)}</span>`;
    $('plaque').querySelector('.hint').innerHTML = inl({ th: 'กด E หรือคลิกเพื่อปิด', en: 'E or click to close' });
    $('plaque').classList.remove('hidden');
  }
  get plaqueOpen() { return !$('plaque').classList.contains('hidden'); }

  // ---------------- phone map ----------------
  buildMap(data) {
    const s = 0.5, W = Math.round((MB.x1 - MB.x0) * s), H = Math.round((MB.z1 - MB.z0) * s);
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
    const g = cv.getContext('2d'); g.scale(2, 2);
    const X = (x) => (x - MB.x0) * s, Z = (z) => (z - MB.z0) * s;
    const poly = (pts, close = true) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); if (close) g.closePath(); };
    const fillRings = (o, holes = []) => { g.beginPath(); for (const r of [o, ...holes]) { r.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); } g.fill('evenodd'); };
    g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#10141b'; poly(PLAY); g.fill();
    g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#16314c'; for (const w of data.water) fillRings(w.o, w.h);
    g.strokeStyle = '#16314c'; for (const c of data.canals) { g.lineWidth = Math.max(1.5, c.w * s); poly(c.l, false); g.stroke(); }
    g.strokeStyle = '#272b33'; for (const r of data.roads) { g.lineWidth = Math.max(0.8, r.w * s); poly(r.l, false); g.stroke(); }
    const L = data.landmarks;
    g.fillStyle = '#26251f'; fillRings(L.plaza.o, L.plaza.h || []);
    g.fillStyle = '#3a3830'; fillRings(L.ring.o, L.ring.h || []);
    g.fillStyle = '#2b3039'; for (const b of data.buildings) fillRings(b.o, b.h);
    const disc = (x, z, r, fill) => { g.beginPath(); g.arc(X(x), Z(z), r * s, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    // platforms the buildings stand on: the ubosot's balustraded deck, the centennial podium, the island
    g.fillStyle = '#3a3830'; poly(stadiumPoly(UBOSOT_DECK, 32)); g.fill();
    { const P = CENTENNIAL_PODIUM; g.fillStyle = '#353228'; g.fillRect(X(P.x0), Z(P.z0), (P.x1 - P.x0) * s, (P.z1 - P.z0) * s); }
    disc(ISLAND.x, ISLAND.z, ISLAND.r, '#2e5a5a');
    g.fillStyle = '#4b4232'; g.strokeStyle = '#8a6a2c'; g.lineWidth = 1;
    for (const k of ['wdc', 'khunyay', 'ubosot', 'dining', 'sixty']) if (L[k]) { fillRings(L[k].o, L[k].h || []); poly(L[k].o); g.stroke(); }
    // the WDC's central barrel vault
    g.fillStyle = '#5b5a55'; g.fillRect(X(-75.6), Z(680), 150.8 * s, 584 * s);
    // the 100-year building's sphere on its podium
    if (L.centennial) disc(L.centennial.c[0], L.centennial.c[1], L.centennial.r, '#7d8a96');
    // Khun Yay's glass pyramid
    if (L.khunyay) { const [cx, cz] = L.khunyay.c; const hx = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; hx.push([cx + 17 * Math.cos(a), cz + 17 * Math.sin(a)]); } g.fillStyle = '#c7a066'; poly(hx); g.fill(); }
    disc(ISLAND.x, ISLAND.z, 5, '#d9a441');
    // Mongkol memorial hall: meditation platform, round hall, gold saucer and dome
    if (L.mongkol) { const [mx, mz] = L.mongkol.c; disc(mx, mz, L.mongkol.r, '#3c3628'); disc(mx, mz, 54, '#cfccc2'); disc(mx, mz, 27, '#b8902f'); disc(mx, mz, 10.5, '#e0b04c'); }
    // dining hall: terracotta ring, gold band, white stepped centre
    { const D = DINING_ROUND; disc(D.x, D.z, 61.4, '#8a4a30'); disc(D.x, D.z, 45.5, '#c9a040'); disc(D.x, D.z, 42, '#5d6052'); disc(D.x, D.z, 30, '#d8d5cc'); }
    disc(SCULPTURE.x, SCULPTURE.z, 3, '#c8ccd0');
    // the cetiya: steps, white ring, gold dome
    for (const [r, c] of [[123, '#6d6a62'], [96, '#d8d4c8'], [80, '#a77c22'], [54, '#d9a441']]) { g.beginPath(); g.arc(X(0), Z(0), r * s, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
    // play boundary
    g.strokeStyle = 'rgba(217,164,65,0.35)'; g.setLineDash([4, 4]); g.lineWidth = 1; poly(PLAY); g.stroke(); g.setLineDash([]);
    // labels
    g.textAlign = 'center';
    for (const l of MAP_LABELS) {
      const x = X(l.at[0]), y = Z(l.at[1]);
      const fs = l.big ? 27 : l.small ? 17 : 22;
      g.font = `700 ${fs}px Sarabun, "Noto Sans Thai", sans-serif`;
      g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.85)';
      const th = this.lang !== 'en', en = this.lang !== 'th';
      let yy = y;
      if (th) { g.strokeText(l.th, x, yy); g.fillStyle = l.small ? '#a9a497' : '#efe8d6'; g.fillText(l.th, x, yy); yy += fs * 0.95; }
      if (en) { g.font = `400 ${fs * 0.72}px Sarabun, sans-serif`; g.strokeText(l.en, x, yy); g.fillStyle = '#8f8b81'; g.fillText(l.en, x, yy); }
    }
    // north arrow + scale bar
    g.fillStyle = '#d9a441'; g.font = '700 24px Sarabun, sans-serif'; g.fillText('N', W - 40, 40);
    g.beginPath(); g.moveTo(W - 40, 48); g.lineTo(W - 50, 74); g.lineTo(W - 40, 67); g.lineTo(W - 30, 74); g.closePath(); g.fill();
    g.fillRect(24, H - 30, 200 * s, 3); g.font = '400 18px Sarabun, sans-serif'; g.textAlign = 'left'; g.fillText('200 m', 24, H - 40);
    g.fillStyle = '#6b685f'; g.textAlign = 'right'; g.font = '400 15px Sarabun, sans-serif'; g.fillText('© OpenStreetMap contributors · Overture Maps (ODbL)', W - 10, H - 10);
    this.mapBase = cv; this.mapS = s; this.mapW = W; this.mapH = H; this._mapLang = this.lang; this._data = data;
  }
  drawMap(player, marks) {
    if (!this.mapBase || this._mapLang !== this.lang) this.buildMap(this._data);
    const c = $('mapc');
    if (c.width !== this.mapBase.width) { c.width = this.mapBase.width; c.height = this.mapBase.height; }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.mapBase, 0, 0);
    g.scale(2, 2);
    const s = this.mapS, X = (x) => (x - MB.x0) * s, Z = (z) => (z - MB.z0) * s;
    const t = performance.now() / 1000;
    for (const m of marks) {
      const x = X(m.x), y = Z(m.z);
      g.beginPath(); g.arc(x, y, 12 + Math.sin(t * 4) * 2.5, 0, Math.PI * 2); g.strokeStyle = m.color || '#d9a441'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fillStyle = m.color || '#d9a441'; g.fill();
      if (m.label) { g.font = '700 20px Sarabun, sans-serif'; g.textAlign = 'left'; g.lineWidth = 5; g.strokeStyle = '#000'; const lb = this.lang === 'en' ? m.label.en : m.label.th; g.strokeText(lb, x + 17, y + 7); g.fillStyle = m.color || '#d9a441'; g.fillText(lb, x + 17, y + 7); }
    }
    // player arrow (yaw 0 = north)
    g.save(); g.translate(X(player.pos.x), Z(player.pos.z)); g.rotate(-player.yaw);
    g.beginPath(); g.moveTo(0, -18); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2.5; g.stroke(); g.restore();
  }
  openMap(open) {
    $('map').classList.toggle('hidden', !open);
    if (open) {
      this.openPhone(false);
      $('map-side').innerHTML = `<h3>${inl({ th: 'แผนที่วัด', en: 'Temple map' })}</h3>
        <div class="legend"><i style="background:#fff"></i>${inl({ th: 'คุณ', en: 'You' })}<br><i style="background:#d9a441"></i>${inl({ th: 'เครื่องสักการะ / จุดหมาย', en: 'Offering / goal' })}<br><i style="background:#8fd0ff"></i>${inl({ th: 'พาวเวอร์แบงก์', en: 'Power bank' })}<br>${inl({ th: 'M หรือคลิกเพื่อปิด', en: 'M or click to close' })}</div>${this.mapWarp ? `<p class="warphint">${inl({ th: 'โหมดสำรวจ: แตะจุดบนแผนที่เพื่อวาปไปที่นั่น · แตะนอกแผนที่เพื่อปิด', en: 'Explore mode: tap a point on the map to warp there · tap outside to close' })}</p>` : ''}`;
    }
  }
  get mapOpen() { return !$('map').classList.contains('hidden'); }

  // ---------------- phone: the message thread ----------------
  openPhone(open) {
    const ph = $('phone');
    ph.classList.toggle('hidden', !open);
    if (!open) return;
    $('map').classList.add('hidden'); $('plaque').classList.add('hidden');
    $('toasts').innerHTML = ''; this.toastEls = [];
    ph.querySelector('.who').innerHTML = `<b>${inl(S.grandma)}</b><small>${inl(S.notif.seen)}</small>`;
    ph.querySelector('.pclock').textContent = $('clock').textContent;
    ph.querySelector('.pbatt').textContent = $('batt').querySelector('b').textContent;
    const first = this.log.length - this.unread;
    let h = '';
    this.log.forEach((m, i) => {
      if (this.unread && i === first) h += `<div class="divider">${inl(S.notif.unread)}</div>`;
      if (typeof m === 'string') { h += m; return; } // saves from older versions kept the bubble HTML
      h += `<div class="msg ${m.cls}">${m.from !== S.grandma && m.from.th !== S.grandma.th ? `<b>${inl(m.from)}</b>` : ''}<div class="bubble">${bi(m.o, 'div')}</div><time>${esc(m.time)}</time></div>`;
    });
    const box = $('phone-msgs');
    box.innerHTML = h || `<p class="empty">${inl(S.notif.empty)}</p>`;
    ph.querySelector('footer').innerHTML = `<button class="close" type="button">${inl(S.notif.close)}</button><span class="kbhint">${inl(S.notif.closeKey)}</span>`;
    const div = box.querySelector('.divider');
    box.scrollTop = div ? div.offsetTop - box.offsetTop - 10 : box.scrollHeight;
  }
  get phoneOpen() { return !$('phone').classList.contains('hidden'); }

  // ---------------- screens ----------------
  fade(v, white = false, sec = 1.2) { const f = $('fade'); f.style.transition = `opacity ${sec}s`; f.classList.toggle('white', white); f.style.opacity = v; }
  screen(name, opt = {}) {
    const el = $('screen');
    this.screenName = name;
    el.className = 'overlay' + (opt.cls ? ' ' + opt.cls : '');
    if (!name) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    el.innerHTML = this['scr_' + name](opt);
  }
  langOpts() {
    const b = (v, label) => `<button data-act="lang" data-v="${v}" class="${this.lang === v ? 'on' : ''}">${label}</button>`;
    return `<span class="grp"><span>ภาษา</span>${b('both', 'ไทย + EN')}${b('th', 'ไทย')}${b('en', 'EN')}</span>`;
  }
  commonOpts(o) {
    const q = (v, label) => `<button data-act="quality" data-v="${v}" class="${o.quality === v ? 'on' : ''}">${label}</button>`;
    return `<div class="opts">${this.langOpts()}<span class="grp"><span>${inl({ th: 'ภาพ', en: 'Graphics' })}</span>${q(0, 'Low')}${q(1, 'High')}</span>
      <span class="grp"><span>${inl({ th: 'เสียง', en: 'Volume' })}</span><input type="range" min="0" max="1" step="0.05" value="${o.volume}" data-act="volume"></span>
      ${o.fsSupported ? `<span class="grp"><span>${inl({ th: 'เต็มจอ', en: 'Fullscreen' })}</span><button data-act="fs" data-v="1" class="${o.fullscreen ? 'on' : ''}">${inl({ th: 'เปิด', en: 'On' })}</button><button data-act="fs" data-v="0" class="${o.fullscreen ? '' : 'on'}">${inl({ th: 'ปิด', en: 'Off' })}</button></span>` : ''}
      <span class="grp"><span>${inl({ th: 'ความไวการมอง', en: 'Look speed' })}</span><input type="range" min="0.3" max="2.5" step="0.1" value="${o.sens}" data-act="sens"></span></div>`;
  }
  scr_loading(o) {
    return `<div class="wrap loading"><div class="kicker">Wat Phra Dhammakaya · Pathum Thani</div><h1 class="title">เปรต</h1>
      <div class="bar"><i id="loadbar"></i></div><div class="lbl" id="loadlbl">${inl(S.loading)}</div><div class="err" id="loaderr"></div></div>`;
  }
  loading(p, label) { const b = $('loadbar'); if (b) b.style.width = p * 100 + '%'; if (label && $('loadlbl')) $('loadlbl').innerHTML = inl(label); }
  loadError(msg) { const e = $('loaderr'); if (e) e.textContent = msg; }
  scr_title(o) {
    return `<div class="wrap"><div class="kicker">วัดพระธรรมกาย · ปทุมธานี</div>
      <h1 class="title">${esc(S.title.th)}</h1><div class="title-en">${esc(S.title.en)}</div>
      <p class="sub">${inl(S.subtitle)}</p>
      <div class="menu">
        <button class="primary" data-act="start">${inl(S.start)}</button>
        ${o.hasSave ? `<button data-act="continue">${inl(S.cont)}</button>` : ''}
        <button data-act="about">${inl(S.about)}</button>
      </div>
      ${this.commonOpts(o)}
      <p class="controls kb">${bi(S.controls)}</p><p class="controls touch">${bi(S.controlsTouch)}</p>
      <p class="disclaimer">${bi(S.disclaimer)}</p></div>`;
  }
  scr_about() {
    const facts = PLAQUES.map((p) => `<div class="fact">${bi(p, 'div')}</div>`).join('');
    return `<div class="wrap about"><h2>${inl({ th: 'วัดพระธรรมกายในเกมนี้', en: 'The temple in this game' })}</h2>
      <p>${inl({ th: 'แผนที่ทั้งหมดสร้างจากข้อมูลจริงขนาด 1:1 — รูปอาคาร สระน้ำ คลอง ถนน และสะพาน มาจาก OpenStreetMap ผ่านชุดข้อมูล Overture Maps ตำแหน่ง "คอร์" ของมหารัตนวิหารคด ประตู 5 และ ประตู 7 ก็มาจากข้อมูลเดียวกัน ส่วนรูปทรงของอาคารสำคัญจำลองจากข้อมูลที่เผยแพร่และภาพถ่าย', en: 'The whole map is built 1:1 from real data: building footprints, ponds, canals, roads and bridges come from OpenStreetMap via the Overture Maps dataset, as do the positions of the amphitheatre "cores", Gate 5 and Gate 7. The shapes of the main monuments are modelled from published figures and photographs.' })}</p>
      <h3>${inl({ th: 'ข้อเท็จจริง', en: 'Facts' })}</h3>${facts}
      <h3>${inl({ th: 'ความเชื่อในเกม', en: 'Beliefs in the story' })}</h3>
      <p>${inl({ th: 'วันสารทไทย (แรม ๑๕ ค่ำ เดือน ๑๐) เชื่อกันว่าเปรตขึ้นมารับส่วนบุญจากญาติ การกรวดน้ำ "อิทัง โว ญาตีนัง โหตุ" มาจากติโรกุฑฑสูตร การเวียนเทียนเดินเวียนขวา (ประทักษิณ) ให้ปูชนียสถานอยู่ทางขวามือ คำภาวนา "สัมมาอะระหัง" และการนึกถึงดวงแก้วใส เป็นวิธีปฏิบัติของสายวิชชาธรรมกาย', en: 'On Sat Thai (the 15th waning day of the 10th lunar month) the pretas are believed to come for merit from their relatives. The dedication verse "Idaṃ vo ñātīnaṃ hotu" is from the Tirokuḍḍa Sutta. Candle-lit circumambulation goes clockwise (pradakshina), keeping the shrine on your right. The mantra "Samma Arahang" and the visualised crystal sphere come from Dhammakaya meditation.' })}</p>
      <h3>${inl({ th: 'แหล่งข้อมูล', en: 'Sources' })}</h3>
      <ul><li>OpenStreetMap contributors, via Overture Maps Foundation (release 2026-12-16) — ODbL</li><li>dhammakaya.or.th; kalyanamitra.org (temple history, building figures)</li><li>Smithsonian Magazine; The Nation Thailand; Amusing Planet; IBTimes; Silpa-Mag; Sanook (cetiya, buildings, ceremonies)</li><li>ไตรภูมิพระร่วง (Traiphum), ติโรกุฑฑสูตร (Tirokuḍḍa Sutta, Khuddakapāṭha 7)</li><li>three.js (MIT) — rendering; Sarabun & Srisakdi (SIL OFL) — fonts</li></ul>
      <p class="disclaimer">${bi(S.disclaimer)}</p>
      <div class="back"><button class="btn" data-act="back">${inl(S.quit)}</button></div></div>`;
  }
  scr_intro(o) {
    const lines = S.intro.slice(0, o.n);
    return `<div class="wrap intro">${lines.map((l, i) => `<p style="animation-delay:${i === lines.length - 1 ? 0 : -9}s">${bi(l)}</p>`).join('')}
      <div class="cont">${inl({ th: 'คลิกเพื่อดำเนินต่อ', en: 'click to continue' })}</div></div>`;
  }
  scr_pause(o) {
    return `<div class="wrap"><div class="kicker">${inl(S.paused)}</div><h1 class="title small">${esc(S.title.th)}</h1>
      <div class="menu"><button class="primary" data-act="resume">${inl(S.resume)}</button>
      <button data-act="map">${inl({ th: 'แผนที่', en: 'Map' })}</button>
      ${o.xUnlocked ? `<button data-act="explore">${inl({ th: 'โหมดสำรวจ', en: 'Explore mode' })}</button>` : ''}
      <button data-act="quit">${inl(S.quit)}</button></div>
      ${this.commonOpts(o)}<p class="controls kb">${bi(S.controls)}</p><p class="controls touch">${bi(S.controlsTouch)}</p>
      ${o.lockFailed ? `<p class="controls">${inl(S.clickToLook)}</p>` : ''}
      ${o.xUnlocked ? '' : '<div class="secret" id="secret"><button class="lockbtn" data-act="secret" aria-label="ช่องลับ · secret">⋯</button></div>'}</div>`;
  }
  scr_explore(o) {
    const E = o.E;
    const two = (act, on, a, b) => `<button data-act="${act}" data-v="1" class="${on ? 'on' : ''}">${inl(a)}</button><button data-act="${act}" data-v="0" class="${on ? '' : 'on'}">${inl(b)}</button>`;
    const sp = SPEEDS.map((v) => `<button data-act="xspeed" data-v="${v}" class="${E.on && E.speed === v ? 'on' : ''}">${v}×</button>`).join('');
    const warps = WARPS.map((w, i) => `<button data-act="warp" data-v="${i}">${inl(w)}</button>`).join('');
    return `<div class="wrap explore"><div class="kicker">${inl({ th: 'ช่องลับ', en: 'Secret' })}</div><h2>${inl({ th: 'โหมดสำรวจ', en: 'Explore mode' })}</h2>
      <div class="opts">
        <span class="grp"><span>${inl({ th: 'โหมดสำรวจ', en: 'Explore' })}</span>${two('xon', E.on, { th: 'เปิด', en: 'On' }, { th: 'ปิด', en: 'Off' })}</span>
        <span class="grp"><span>${inl({ th: 'ความเร็ว', en: 'Speed' })}</span>${sp}</span>
        <span class="grp"><span>${inl({ th: 'ผี', en: 'Ghosts' })}</span>${two('xghosts', !E.on || E.ghosts, { th: 'มี', en: 'On' }, { th: 'ไม่มี', en: 'Off' })}</span>
        <span class="grp"><span>${inl({ th: 'แสง', en: 'Light' })}</span>${two('xday', E.on && E.day, { th: 'กลางวัน', en: 'Day' }, { th: 'กลางคืน', en: 'Night' })}</span>
      </div>
      <div class="menu row"><button class="primary" data-act="resume">${inl(S.resume)}</button><button data-act="map">${inl({ th: 'แผนที่ (แตะเพื่อวาป)', en: 'Map (tap to warp)' })}</button></div>
      <h3>${inl({ th: 'วาปไปที่', en: 'Warp to' })}</h3><div class="warps">${warps}</div>
      <p class="controls">${inl({ th: 'หรือเปิดแผนที่แล้วแตะจุดที่อยากไป · ในเกมกด X (หรือปุ่ม "สำรวจ") เพื่อเปิดหน้านี้ · โหมดสำรวจหยุดเวลาและแบตไม่ลด', en: 'Or open the map and tap where you want to go · in the game, X (or the Explore button) opens this page · explore mode stops the clock and the battery' })}</p></div>`;
  }
  scr_dead() {
    return `<div class="wrap dead"><h2>${bi(S.caught)}</h2><p>${bi(S.caughtSub)}</p>
      <div class="menu"><button class="primary" data-act="retry">${inl(S.retry)}</button><button data-act="quit">${inl(S.quit)}</button></div></div>`;
  }
  scr_end(o) {
    const good = o.good;
    return `<div class="wrap ending"><h2>${good ? 'รุ่งอรุณ' : 'ฟ้าสาง'}</h2>
      <p class="big">${bi(good ? S.endGood : S.endBad)}</p>
      ${o.phone ? `<div class="phone">${o.phone}</div><p class="twist">${bi(S.twist)}</p>` : ''}
      <div class="stats">${inl({ th: `เวลาในเกม ${o.time} · ถูกจับ ${o.deaths} ครั้ง · ระยะทาง ${(o.dist / 1000).toFixed(2)} กม.`, en: `Finished at ${o.time} · caught ${o.deaths}× · walked ${(o.dist / 1000).toFixed(2)} km` })}</div>
      <div class="menu"><button class="primary" data-act="quit">${inl(S.quit)}</button><button data-act="about">${inl(S.about)}</button></div></div>`;
  }
  messageHTML(from, o, time, cls = '') { return `<div class="toast ${cls}" style="animation:none"><header><b>${inl(from)}</b><span>${esc(time)}</span></header><div class="bubble">${bi(o, 'div')}</div></div>`; }
}

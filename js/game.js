// The night itself: story beats, offerings, the pretas, meditation, the candle-lit
// circumambulation of the Maha Dhammakaya Cetiya, the dedication of merit and the dawn.
import * as THREE from 'three';
import { S } from './strings.js';
import { Player } from './player.js';
import { Preta, Spirits } from './preta.js';
import { clamp, damp, lerp, wrapAngle, rng, pointInPoly } from './util.js';
import { lotusBud, incenseBundle, candle as candleGeo, waterVessel } from './world/figures.js';
import { CandleField } from './world/props.js';
import { SPAWN, PLAY } from './world/config.js';
import { CETIYA } from './world/cetiya.js';
import { M } from './world/mask.js';
import { OPAQUE } from './collision.js';
import { bi } from './hud.js';
import { checkCode, exploreUnlocked, rememberUnlock, findSpot, WARPS } from './explore.js';

const CLOCK0 = 2 * 60 + 13, CLOCK_END = 5 * 60 + 59, CLOCK_RATE = 6.5; // game seconds per real second
const ITEMS = ['lotus', 'incense', 'candle', 'water'];
const AGGR = [0.3, 0.42, 0.56, 0.7, 0.85], CHASE = [5.6, 5.6, 6.1, 6.5, 6.9];
const ALTAR = { x: 0, z: 86 };
const fmt = (min) => { const m = Math.floor(min) % (24 * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export class Game {
  constructor(ctx, hud, audio, post, input, opts) {
    this.ctx = ctx; this.hud = hud; this.audio = audio; this.post = post; this.input = input; this.opts = opts;
    const { scene, camera, T } = ctx;
    this.cam = camera;
    this.player = new Player(ctx, input);
    this.player.onStep = (surf, run) => this.audio.step(surf, run);
    this.state = 'title';
    this.time = 0;
    this.lamps = ctx.lamps;
    this.r = rng(4242);

    // ---- phone flashlight ----
    const fl = new THREE.SpotLight(0xfff0da, 0, 75, 0.46, 0.6, 1.5);
    fl.castShadow = true; fl.shadow.mapSize.set(1024, 1024); fl.shadow.camera.near = 0.3; fl.shadow.camera.far = 75; fl.shadow.bias = -0.0004;
    fl.position.set(0.18, -0.15, 0); fl.target.position.set(0.05, -0.6, -10);
    camera.add(fl, fl.target);
    this.flash = fl;
    this.flashlightOn = false;
    this.flashLevel = 0;

    // ---- held candle, lotus and incense (for the circumambulation) ----
    const held = new THREE.Group();
    const cdl = new THREE.Mesh(candleGeo().scale(1.4, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0xf4ecd0, roughness: 0.5 }));
    const lot = new THREE.Mesh(lotusBud().translate(-0.045, 0.1, -0.01), new THREE.MeshStandardMaterial({ color: 0xe48fae, roughness: 0.55 }));
    const inc = new THREE.Mesh(incenseBundle().translate(0.038, -0.03, -0.005), new THREE.MeshStandardMaterial({ color: 0x8e4426, roughness: 0.8 }));
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flame, color: 0xffd2a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flame.scale.set(0.05, 0.09, 1); flame.position.set(0, 0.28, 0);
    held.add(cdl, lot, inc, flame);
    held.position.set(0.19, -0.23, -0.48); held.rotation.set(0.12, -0.15, -0.06); held.scale.setScalar(0.75);
    held.visible = false;
    this.heldLight = new THREE.PointLight(0xffa860, 0, 16, 1.6); this.heldLight.position.set(0.1, 0.5, -1.6);
    camera.add(held, this.heldLight);
    this.held = held; this.heldFlame = flame;

    // ---- interior lights of the halls ----
    this.hallLights = ctx.hallLights.map((h) => { const l = new THREE.PointLight(h.color, h.power * 22, h.range, 1.7); l.position.set(h.x, h.y, h.z); scene.add(l); return l; });
    const mk = ctx.mongkol; const ml = new THREE.PointLight(0xffa040, 10, 20, 1.7); ml.position.set(mk.x, mk.PY + 3.2, mk.z + 6.5); scene.add(ml); this.hallLights.push(ml);
    // two lights that follow you indoors and light whichever hall you are in (the lamps there glow)
    this.zones = ctx.interiorZones || [];
    this.rig = [0, 1].map(() => { const l = new THREE.PointLight(0xffd7a0, 0, 20, 1.6); scene.add(l); return l; });
    this.rigZone = null; this.rigLevel = 0;
    // candle flames that someone has lit in the halls tonight
    const fm = new THREE.SpriteMaterial({ map: T.flame, color: 0xffc890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (const p of [...(ctx.mongkolCandles || []), ...(ctx.ubosotCandles || [])]) { const s = new THREE.Sprite(fm); s.scale.set(0.12, 0.22, 1); s.position.copy(p).add(new THREE.Vector3(0, 0.12, 0)); scene.add(s); }

    // ---- the four offerings + power banks ----
    const glowMat = new THREE.SpriteMaterial({ map: T.glow, color: 0xffd9a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 });
    const itemGeo = { lotus: lotusBud().scale(2.2, 2.2, 2.2).rotateZ(1.45).translate(0, 0.04, 0), incense: incenseBundle().scale(1.6, 1.6, 1.6), candle: candleGeo().scale(1.8, 1.6, 1.8), water: waterVessel().scale(1.7, 1.7, 1.7) };
    const itemMat = { lotus: new THREE.MeshStandardMaterial({ color: 0xe9a7bb, roughness: 0.6, emissive: 0x3a1420 }), incense: new THREE.MeshStandardMaterial({ color: 0x9a4b2a, roughness: 0.8, emissive: 0x220a04 }), candle: new THREE.MeshStandardMaterial({ color: 0xf4ecd0, roughness: 0.5, emissive: 0x2a2418 }), water: new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 0.9 }) };
    this.items = {};
    for (const k of ITEMS) {
      const p = ctx.items[k];
      const g = new THREE.Group(); g.position.copy(p);
      const m = new THREE.Mesh(itemGeo[k], itemMat[k]); m.castShadow = true; g.add(m);
      const gl = new THREE.Sprite(glowMat); gl.scale.setScalar(1.6); gl.position.y = 0.2; g.add(gl);
      scene.add(g);
      this.items[k] = { key: k, pos: p, obj: g, mesh: m };
    }
    const pbGeo = new THREE.BoxGeometry(0.08, 0.025, 0.15).translate(0, 0.013, 0);
    const pbMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.4, emissive: 0x0a2a44, emissiveIntensity: 1 });
    const kh = ctx.khunyay, st = ctx.wdcStage, ub = ctx.ubosot;
    const pbSpots = [[699.0, 1470.2], [mk.x - 7, mk.z + 10], [st.x + 9, st.z + 16], [kh.x + 4.2, kh.z + 31.5], [ub.door[0] - 6, ub.door[1] + 2]];
    this.banks = pbSpots.map(([x, z]) => {
      const y = ctx.col.floorAt(x, z);
      const g = new THREE.Group(); g.position.set(x, y, z);
      g.add(new THREE.Mesh(pbGeo, pbMat));
      const led = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x58b8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
      led.scale.setScalar(0.45); led.position.y = 0.05; g.add(led);
      scene.add(g);
      return { pos: new THREE.Vector3(x, y, z), obj: g, taken: false };
    });

    // ---- plaques: the signboards can be read ----
    this.plaques = (ctx.signs || []).filter((s) => s.plaque).map((s) => ({ id: s.plaque, x: s.x, z: s.z }));

    // ---- the pouring altar on the white Dhamma ring ----
    const altar = new THREE.Group();
    const wood = ctx.mats.wood, red = ctx.mats.red;
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.7).translate(0, 0.275, 0), red);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.08, 16).translate(0, 0.59, 0), new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.9, roughness: 0.3 }));
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 0.8).translate(0, 0.56, 0), new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.9 }));
    altar.add(tbl, cloth, bowl);
    altar.position.set(ALTAR.x, ctx.col.floorAt(ALTAR.x, ALTAR.z), ALTAR.z + 0.9);
    altar.visible = false; tbl.castShadow = true;
    scene.add(altar);
    this.altar = altar;
    void wood;

    // ---- the candle field for เวียนเทียน ----
    this.candles = new CandleField(ctx, T);

    // ---- pretas ----
    this.pretas = [new Preta(ctx, T, 1, 11), new Preta(ctx, T, 0.62, 23), new Preta(ctx, T, 0.62, 37)];
    for (const p of this.pretas) p.audio = audio;

    // ---- white-clad watchers (สัมภเวสี) ----
    const spots = [];
    const sr = rng(99);
    const wm = (ctx.wdcMats || []).filter(([x, z]) => z < st.z + 18 + 2.4 * 12);
    for (let i = 0; i < 46 && wm.length; i++) { const [x, z] = wm[Math.floor(sr() * wm.length)]; spots.push({ x, z, sit: true, near: 9, far: 75, grp: 'wdc' }); }
    const roads = ctx.data.roads.filter((r) => r.w >= 6);
    for (let i = 0, tries = 0; i < 22 && tries < 2000; tries++) {
      const rd = roads[Math.floor(sr() * roads.length)]; const k = Math.floor(sr() * rd.l.length); const [x, z] = rd.l[k];
      const ox = x + (sr() - 0.5) * 14, oz = z + (sr() - 0.5) * 14;
      if (!pointInPoly(ox, oz, PLAY) || ctx.mask.has(ox, oz, M.BUILDING | M.WATER | M.STRUCT)) continue;
      if (Math.hypot(ox - SPAWN.x, oz - SPAWN.z) < 120) continue;
      spots.push({ x: ox, z: oz, sit: false, near: 18, far: 110, grp: 'roam', face: sr() * 6.28 }); i++;
    }
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2 + sr() * 0.05, rr = 190 + sr() * 120; spots.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, sit: sr() < 0.5, near: 12, far: 160, grp: 'ritual', face: Math.atan2(-Math.cos(a), -Math.sin(a)) }); }
    this.spirits = new Spirits(ctx, T, spots);

    // explore mode (secret code): warp, speed, no ghosts, daylight
    this.explore = { on: false, speed: 3, ghosts: true, day: false };
    this.exploreUnlocked = exploreUnlocked();
    hud.exploreButton(this.exploreUnlocked);

    this.resetRun();
  }

  // ------------------------------------------------------------------ run state
  resetRun() {
    this.has = { lotus: false, incense: false, candle: false, water: false };
    this.known = { lotus: false, incense: false, candle: false, water: false };
    this.clock = CLOCK0; this.battery = 64; this.deaths = 0; this.dist = 0;
    this.flags = {};
    this.unread = []; this.hud.setUnread(0); this.hud.openPhone(false);
    this.playT = 0;
    this.ritual = { phase: 0, start: 0, progress: 0, theta: 0, stopT: 0, pourT: 0, endT: 0 };
    this.fear = 0; this.medT = 0; this.meditating = false; this.safe = false; this.inLight = false;
    this.caught = null; this.damage = 0; this.white = 0;
    this.wake = 0; this._revTry = 0; this.graceT = 0;
    for (const k of ITEMS) this.items[k].obj.visible = true;
    for (const b of this.banks) { b.taken = false; b.obj.visible = true; }
    for (const p of this.pretas) { p.setState('dormant'); p.fade = p.fadeTarget = 0; p.root.visible = false; p.procession = null; }
    this.held.visible = false; this.heldLight.intensity = 0;
    this.altar.visible = false;
    this.candles.show(false);
    this.checkpoint = null;
    this.flashlightOn = false;
    this.setDawn(this.explore?.on && this.explore.day ? 0.9 : 0, !!(this.explore?.on && this.explore.day));
  }
  itemCount() { return ITEMS.filter((k) => this.has[k]).length; }
  save() {
    const p = this.player;
    this.checkpoint = { has: { ...this.has }, known: { ...this.known }, x: p.pos.x, z: p.pos.z, yaw: p.yaw, clock: this.clock, battery: Math.max(this.battery, 25), flags: { ...this.flags }, banks: this.banks.map((b) => b.taken), deaths: this.deaths, dist: this.dist, log: this.hud.log.slice(), unread: this.unread.slice() };
    try { localStorage.setItem('preta.save', JSON.stringify(this.checkpoint)); } catch (e) {}
  }
  static loadSaved() { try { const s = JSON.parse(localStorage.getItem('preta.save') || 'null'); if (s && s.has) return s; } catch (e) {} return Game.hotSave || null; }
  restore(cp) {
    this.resetRun();
    Object.assign(this.has, cp.has); Object.assign(this.known, cp.known);
    this.clock = cp.clock; this.battery = cp.battery; this.flags = { ...cp.flags }; this.deaths = cp.deaths || 0; this.dist = cp.dist || 0;
    cp.banks?.forEach((t, i) => { if (t) { this.banks[i].taken = true; this.banks[i].obj.visible = false; } });
    for (const k of ITEMS) this.items[k].obj.visible = !this.has[k];
    if (cp.log) this.hud.log = cp.log.slice();
    // unread messages stay unread; saves from before the phone counted everything as read
    if (cp.unread) this.unread = cp.unread.slice();
    else for (const k of Object.keys(this.flags)) if (/^m\d+$/.test(k)) this.flags['read_' + k] = true;
    this.hud.setUnread(this.unread.length);
    this.player.place(cp.x, cp.z, cp.yaw);
    this.checkpoint = cp;
    this.playT = 100; this.wake = 1;
    // the pretas wait a little before they find you again
    const n = this.itemCount();
    if (this.flags.revealDone) this.flags.stalkAt = 0;
    this.graceT = 9;
    this.pretas.forEach((p, i) => { p.setState('dormant'); p.fade = p.fadeTarget = 0; p.active = i === 0 ? !!this.flags.revealDone : (i === 1 ? n >= 3 : n >= 4); });
    this.applyAggression();
  }
  applyAggression() {
    const n = this.itemCount();
    for (const p of this.pretas) { p.aggression = AGGR[n] * (p.scale < 1 ? 0.85 : 1); p.chaseSpeed = CHASE[n] * (p.scale < 1 ? 0.92 : 1); }
  }

  // ------------------------------------------------------------------ flow
  startNew() {
    this.resetRun();
    this.hud.log = [];
    this.player.place(SPAWN.x, SPAWN.z, SPAWN.yaw);
    this.wake = 0;
    this.graceT = 0;
    this.enterPlay();
    this.hud.fade(0, false, 3);
    this.save();
  }
  continueFrom(cp) { this.restore(cp); this.enterPlay(); this.hud.fade(0, false, 1.5); }
  enterPlay() {
    this.state = 'play';
    this.hud.screen(null);
    this.hud.setPlaying(true);
    this.hud.clearTransient();
    this.input.enabled = true;
    this.candles.show(false);
    this.updateObjective();
  }
  pause() {
    if (this.state !== 'play') return;
    this.state = 'pause';
    this.input.enabled = false;
    this.hud.openMap(false); this.hud.plaque(null); this.hud.openPhone(false);
    this.hud.setPlaying(false);
    this.hud.screen('pause', { ...this.opts, isFS: !!(document.fullscreenElement || document.webkitFullscreenElement), xUnlocked: this.exploreUnlocked });
  }
  resume() {
    if (this.state !== 'pause') return;
    this.state = 'play';
    this.hud.screen(null);
    this.hud.setPlaying(true);
    this.input.enabled = true;
  }
  die() {
    this.state = 'dead';
    this.deaths++;
    this.input.enabled = false; this.input.unlock();
    this.hud.setPlaying(false); this.hud.openPhone(false);
    this.hud.screen('dead', { cls: 'solid' });
    this.hud.fade(0, false, 0.4);
  }
  retry() {
    const cp = this.checkpoint;
    const deaths = this.deaths;
    if (cp) this.restore({ ...cp, deaths }); else { this.startNew(); return; }
    this.enterPlay();
    this.hud.fade(1, false, 0); requestAnimationFrame(() => this.hud.fade(0, false, 1.5));
  }
  toTitle() {
    this.state = 'title';
    this.input.enabled = false; this.input.unlock();
    this.hud.setPlaying(false);
    this.hud.openMap(false); this.hud.plaque(null); this.hud.openPhone(false);
    this.resetRun();
    this.candles.show(true);
    this.post.u.uWhite.value = 0;
    this.hud.fade(0, false, 1);
    this.hud.screen('title', { ...this.opts, hasSave: !!Game.loadSaved() });
  }

  // a message arrives: only a notification; what it says counts once the player reads it
  message(id, from = S.grandma, cls = '') {
    if (id === 'm9') this.ritual.m9time = fmt(this.clock);
    this.unread.push(id);
    this.hud.message(from, S.msgs[id], fmt(this.clock), cls);
    this.audio.ping();
  }
  openPhone(open) {
    if (!open) { this.hud.openPhone(false); return; }
    this.hud.openPhone(true);
    const ids = this.unread; this.unread = [];
    this.hud.setUnread(0);
    for (const id of ids) this.onRead(id);
  }
  onRead(id) {
    this.flags['read_' + id] = true;
    if (id === 'm4') this.known.lotus = this.known.water = true;
    if (id === 'm5') this.known.incense = this.known.candle = true;
    this.updateObjective();
  }
  updateObjective() {
    const n = this.itemCount();
    const R = this.ritual;
    if (R.phase === 1) this.hud.objective(S.obj.walk);
    else if (R.phase === 2) this.hud.objective(S.obj.pour);
    else if (R.phase >= 3) this.hud.objective({ th: 'อุทิศส่วนกุศล', en: 'Dedicate the merit' });
    else if (n === 4) this.hud.objective(S.obj.go);
    else if (this.flags.read_m3 || n > 0) this.hud.objective(S.obj.find, ITEMS.map((k) => ({ ...S.items[k], done: this.has[k] })));
    else this.hud.objective({ th: 'ตามหายาย', en: 'Find Grandma' });
    this.hud.inventory(this.has);
  }

  // ------------------------------------------------------------------ per-frame
  update(dt, t) {
    this.time = t;
    if (this.state === 'title') return this.updateTitle(dt, t);
    if (this.state !== 'play') { this.renderFX(dt, t, true); return; }
    const inp = this.input, hud = this.hud, P = this.player;
    this.playT += dt;

    // ---- toggles ----
    if (inp.hit('Escape', 'KeyP')) {
      if (hud.phoneOpen) this.openPhone(false); else if (hud.mapOpen) hud.openMap(false); else if (hud.plaqueOpen) hud.plaque(null); else { this.pause(); return; }
    }
    if (inp.hit('KeyX') && this.exploreUnlocked && !this.caught) { this.pause(); hud.onAction('explore'); return; }
    if (inp.hit('KeyM', 'Tab') && !this.caught) {
      hud.openMap(!hud.mapOpen);
      // in explore mode the map is a warp map: free the mouse pointer so a point can be clicked
      if (hud.mapOpen && this.explore.on) this.input.unlock();
    }
    if (inp.hit('KeyT') && !this.caught) this.openPhone(!hud.phoneOpen);
    if (hud.plaqueOpen && inp.hit('KeyE', 'Space', 'Mouse0')) { hud.plaque(null); inp.pressed.delete('KeyE'); }
    else if (hud.mapOpen && inp.hit('Mouse0')) hud.openMap(false);
    else if (hud.phoneOpen && inp.hit('Mouse0')) this.openPhone(false);
    if (inp.hit('KeyF') && !this.caught) {
      if (this.battery > 0) { this.flashlightOn = !this.flashlightOn; this.audio.click?.(); }
      else hud.warn({ th: 'แบตหมด', en: 'Battery is dead' });
    }

    // ---- meditation (hold Q) ----
    const wantMed = inp.down('KeyQ', 'KeyC') && !this.caught && this.ritual.phase !== 2 && !hud.mapOpen && !hud.phoneOpen;
    const wasMed = this.meditating;
    this.medT = clamp(this.medT + (wantMed ? dt / 1.3 : -dt / 0.45), 0, 1);
    this.meditating = this.medT > 0.65;
    if (this.meditating && !wasMed) { hud.subtitle(S.meditate, 3); this.flashlightOn = false; }
    if (this.meditating && this.pretas.some((p) => p.state === 'chase' && p.seesPlayer)) { if (!this._calmT || t - this._calmT > 3) { hud.warn(S.notCalm); this._calmT = t; } }

    // ---- wake-up (first seconds) ----
    this.wake = Math.min(1, this.wake + dt / 4.5);
    const E = this.explore;
    P.speedMul = E.on ? E.speed : 1;
    if (E.on) { P.stamina = 1; P.exhausted = false; }
    P.frozen = this.wake < 0.7 || this.medT > 0.05 || hud.mapOpen || hud.phoneOpen || hud.plaqueOpen || !!this.caught || this.ritual.pouring || this.ritual.phase >= 3;
    P.update(dt);
    this.dist += P.moved;
    P.eye = lerp(0.35, 1.62, clamp((this.wake - 0.25) / 0.6, 0, 1)) - this.medT * 0.68;
    if (this.wake < 0.7) P.pitch = lerp(1.1, 0, clamp(this.wake / 0.7, 0, 1) ** 0.7);

    // ---- clock and phone battery ----
    // explore mode stops the clock (no dawn deadline) and keeps the phone charged
    if (!E.on) this.clock += (dt * CLOCK_RATE) / 60;
    const drain = this.flashlightOn ? 1 / 12 : hud.mapOpen || hud.phoneOpen ? 1 / 25 : 1 / 70;
    this.battery = E.on ? 100 : Math.max(0, this.battery - dt * drain);
    if (this.battery <= 0 && this.flashlightOn) { this.flashlightOn = false; hud.warn({ th: 'แบตหมด — ไฟฉายดับ', en: 'Battery dead — the light is gone' }); }
    if (this.clock >= CLOCK_END && this.ritual.phase < 3) { this.ending(false); return; }
    if (this.clock >= 5 * 60 + 30 && !this.flags.dawnSoon) { this.flags.dawnSoon = true; this.message('dawnSoon'); }

    // ---- surroundings ----
    const ub = this.ctx.ubosot;
    this.safe = Math.abs(P.pos.x - ub.x) < 31 && Math.abs(P.pos.z - ub.z) < 21;
    this._lightT = (this._lightT || 0) - dt;
    if (this._lightT <= 0) {
      this._lightT = 0.25;
      const L = this.lamps; let lit = false;
      L.list.forEach((l, i) => { if (!lit && L.level[i] > 0.5 && (l.hx - P.pos.x) ** 2 + (l.hz - P.pos.z) ** 2 < 64) lit = true; });
      this.inLight = lit;
      this.nearWater = this.ctx.mask.near(P.pos.x, P.pos.z, 14, M.WATER) ? 1 : 0;
    }

    this.story(dt, t);
    this.interact(dt);
    this.updatePretas(dt, t);
    this.updateRitual(dt, t);
    if (this.state !== 'play') return;

    // ---- HUD ----
    this.hudFrame(dt);
    this.renderFX(dt, t, false);
  }

  hudFrame(dt) {
    const P = this.player, hud = this.hud;
    hud.update(dt);
    hud.clock(fmt(this.clock), this.battery);
    const marks = this.targets().map((m) => { const dx = m.x - P.pos.x, dz = m.z - P.pos.z; return { bearing: Math.atan2(dx, -dz), dist: Math.hypot(dx, dz) }; });
    hud.compass(-P.yaw, marks);
    hud.stamina(P.stamina, P.exhausted, P.stamina < 0.98);
    if (hud.mapOpen) {
      const mk = this.targets().map((m) => ({ ...m }));
      for (const b of this.banks) if (!b.taken && this.flags.read_m3) mk.push({ x: b.pos.x, z: b.pos.z, color: '#8fd0ff' });
      hud.drawMap(P, mk);
    }
  }
  targets() {
    const R = this.ritual;
    if (R.phase === 2) return [{ ...ALTAR, label: { th: 'กรวดน้ำ', en: 'Pour' } }];
    if (R.phase === 1) return [];
    if (this.itemCount() === 4) return [{ x: 0, z: 0, label: { th: 'พระมหาธรรมกายเจดีย์', en: 'Cetiya' } }];
    return ITEMS.filter((k) => this.known[k] && !this.has[k]).map((k) => ({ x: this.items[k].pos.x, z: this.items[k].pos.z, label: S.items[k] }));
  }

  // ------------------------------------------------------------------ story beats
  story(dt, t) {
    const F = this.flags, T = this.playT, P = this.player;
    const at = (key, cond, fn) => { if (!F[key] && cond) { F[key] = true; fn(); } };
    at('m1', T > 4.5, () => this.message('m1'));
    at('m2', T > 15, () => this.message('m2'));
    at('m3', T > 27, () => this.message('m3'));
    at('m4', T > 41, () => this.message('m4'));
    at('m5', T > 54, () => this.message('m5'));
    // stepping out of the dining hall: a lamp outside bursts
    const dd = Math.hypot(P.pos.x - 715, P.pos.z - 1460);
    at('burst', (dd > 52 && T > 8) || T > 80, () => {
      this.lamps.burst('burst'); this.audio.glass();
      setTimeout(() => this.audio.howl(-0.6, 0.12), 2200);
      this.hud.subtitle(S.whispers[0], 3);
    });
    // after the first offering, it shows itself
    if (this.ritual.phase === 0 && !F.reveal && this.itemCount() >= 1 && !this.safe && !this.ctx.mask.has(P.pos.x, P.pos.z, M.STRUCT | M.BUILDING)) {
      this._revTry = (this._revTry || 0) + dt;
      if (this.reveal(this._revTry > 40)) F.reveal = true;
    }
    if (F.reveal && !F.revealDone && this.ritual.phase === 0) {
      const p = this.pretas[0];
      this.revealT += dt;
      const d = Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z);
      if ((this.revealT > 7 || d < 22) && p.scriptFade !== 0) { p.scriptFade = 0; this.lamps.killNear(p.pos.x, p.pos.z, 30); }
      if (this.revealT > 9) { F.revealDone = true; this.message('m6'); F.stalkAt = this.playT + 18; p.setState('dormant'); p.active = true; }
    }
    if (F.revealDone && F.stalkAt && this.playT > F.stalkAt && this.ritual.phase === 0) { F.stalkAt = 0; this.wakePreta(this.pretas[0], 80, 120); }
    // the night thickens with every offering
    const n = this.itemCount();
    if (this.ritual.phase === 0 && n >= 3 && !this.pretas[1].active) { this.pretas[1].active = true; this.wakePreta(this.pretas[1], 90, 140); }
    if (this.ritual.phase === 0 && n >= 4 && !this.pretas[2].active) { this.pretas[2].active = true; this.wakePreta(this.pretas[2], 100, 150); }
    // chanting drifts out of the Phramongkolthepmuni hall; a bell somewhere
    this._chantT = (this._chantT || 6) - dt;
    const mk = this.ctx.mongkol, dm = Math.hypot(P.pos.x - mk.x, P.pos.z - mk.z);
    if (this._chantT <= 0) { this._chantT = 13; if (dm < 160) this.audio.chant(0.09 * (1 - dm / 160) + 0.01, clamp((mk.x - P.pos.x) / 60, -1, 1)); }
    this._bellT = (this._bellT ?? 25) - dt;
    if (this._bellT <= 0) { this._bellT = 40 + this.r() * 50; this.audio.bell((this.r() - 0.5) * 1.6, 0.18, 150 + this.r() * 60); }
    // whispers when afraid
    this._whT = (this._whT ?? 20) - dt;
    if (this._whT <= 0 && this.fear > 0.35) { this._whT = 25 + this.r() * 20; this.hud.subtitle(S.whispers[Math.floor(this.r() * S.whispers.length)], 3); }
  }
  reveal(force) {
    const P = this.player, p = this.pretas[0], nav = this.ctx.nav;
    this.revealT = 0;
    let ok = false;
    for (let i = 0; i < 40 && !ok; i++) {
      const a = P.yaw + (this.r() - 0.5) * 1.1, d = 38 + this.r() * 22;
      const x = P.pos.x - Math.sin(a) * d, z = P.pos.z - Math.cos(a) * d;
      if (!pointInPoly(x, z, PLAY) || nav.blocked(x, z) || this.ctx.mask.has(x, z, M.WATER | M.BUILDING)) continue;
      if (this.ctx.col.blocked(P.pos.x, P.pos.z, x, z, OPAQUE)) continue;
      p.placeAt(x, z, Math.atan2(P.pos.x - x, P.pos.z - z)); ok = true;
    }
    if (!ok && !force) return false;
    if (!ok) p.relocate(P, this.cam, 40, 60);
    p.fade = 0; p.setState('scripted'); p.scriptFade = 1; p.scriptLook = true; p.scriptTarget = null;
    this.audio.sting();
    setTimeout(() => this.audio.whistle(p), 900);
    return true;
  }
  wakePreta(p, dmin, dmax) {
    p.fade = 0; p.relocate(this.player, this.cam, dmin, dmax); p.setState('stalk');
  }

  // ------------------------------------------------------------------ interaction
  interact(dt) {
    const P = this.player, hud = this.hud, inp = this.input;
    this.ritual.pouring = false;
    if (hud.mapOpen || hud.phoneOpen || hud.plaqueOpen || this.caught || this.ritual.phase >= 3) { hud.prompt(null); return; }
    const fwd = P.forward(this._fv || (this._fv = new THREE.Vector3()));
    const eye = new THREE.Vector3(P.pos.x, P.y + P.eye, P.pos.z);
    let best = null, bd = 1e9;
    const consider = (kind, ref, pos, range, label) => {
      const dx = pos.x - eye.x, dy = pos.y - eye.y, dz = pos.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > range) return;
      const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / Math.max(d, 0.01);
      if (dot < (d < 1.2 ? 0.2 : 0.72)) return;
      const score = d * (2 - dot);
      if (score < bd) { bd = score; best = { kind, ref, label }; }
    };
    const lb = this._labels || (this._labels = Object.fromEntries([...ITEMS, 'battery'].map((k) => [k, { th: `${S.take.th}${S.items[k].th}`, en: `${S.take.en} the ${S.items[k].en.toLowerCase()}` }])));
    for (const k of ITEMS) if (!this.has[k]) consider('item', k, this.items[k].pos, 2.8, lb[k]);
    for (const b of this.banks) if (!b.taken) consider('bank', b, b.pos, 2.4, lb.battery);
    const v = new THREE.Vector3();
    for (const q of this.plaques) consider('plaque', q, v.set(q.x, this.ctx.col.floorAt(q.x, q.z) + 2.3, q.z), 4.2, S.read);
    if (this.ritual.phase === 2) consider('altar', null, v.set(ALTAR.x, this.altar.position.y + 0.6, ALTAR.z + 0.9), 3.4, S.pour);
    if (!best) { hud.prompt(null); return; }
    if (best.kind === 'altar') {
      const holding = inp.down('KeyE');
      this.ritual.pouring = holding;
      hud.prompt(best.label, this.ritual.pourT / 9);
      return;
    }
    hud.prompt(best.label);
    if (!inp.hit('KeyE')) return;
    if (best.kind === 'item') this.take(best.ref);
    else if (best.kind === 'bank') { best.ref.taken = true; best.ref.obj.visible = false; this.battery = Math.min(100, this.battery + 45); this.audio.pickup(); hud.warn({ th: 'ชาร์จแบตแล้ว +45%', en: 'Phone charged +45%' }, 2); }
    else if (best.kind === 'plaque') { hud.plaque(best.ref.id); this.audio.pickup(); }
  }
  take(k) {
    this.has[k] = true; this.known[k] = true;
    this.items[k].obj.visible = false;
    this.audio.pickup();
    this.hud.warn({ th: `ได้${S.items[k].th}แล้ว`, en: `${S.items[k].en} taken` }, 2.2);
    this.applyAggression();
    this.updateObjective();
    if (this.itemCount() === 4) setTimeout(() => { if (this.state === 'play') this.message('m7'); }, 2500);
    this.save();
  }

  // ------------------------------------------------------------------ pretas
  updatePretas(dt, t) {
    const P = this.player;
    if (this.explore.on && !this.explore.ghosts) {
      for (const p of this.pretas) { if (p.state !== 'dormant') p.setState('dormant'); p.fade = p.fadeTarget = 0; p.root.visible = false; }
      this.fear = damp(this.fear, 0, 2, dt);
      return;
    }
    if (this.graceT > 0) {
      this.graceT -= dt;
      if (this.graceT <= 0) for (const p of this.pretas) if (p.active && p.state === 'dormant') this.wakePreta(p, 90, 140);
    }
    let fear = 0;
    for (const p of this.pretas) {
      p.update(dt, t, P, this);
      if (p.state === 'dormant' || p.fade < 0.05) continue;
      const d = Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z);
      const w = p.state === 'chase' ? 1 : p.state === 'notice' ? 0.85 : p.state === 'procession' ? 0.45 : p.state === 'scripted' ? 0.7 : 0.4;
      fear = Math.max(fear, w * clamp(1 - d / (p.state === 'chase' ? 70 : 50), 0, 1) * p.fade);
      // caught
      if (!this.caught && (p.state === 'chase') && d < 1.0 + 1.3 * p.scale) this.catchBy(p);
    }
    if (this.ritual.phase === 1) fear = Math.max(fear, 0.3);
    this.fear = damp(this.fear, fear, fear > this.fear ? 3 : 0.8, dt);
    if (this.caught) this.updateCaught(dt);
  }
  catchBy(p) {
    this.caught = { p, t: 0 };
    this.flashlightOn = true;
    this.audio.scream();
    this.hud.prompt(null);
    this.hud.openMap(false); this.hud.openPhone(false);
    p.setState('scripted'); p.scriptFade = 1; p.scriptLook = true; p.scriptTarget = null;
  }
  updateCaught(dt) {
    const c = this.caught, p = c.p, P = this.player;
    c.t += dt;
    // it bends down to your face
    const yaw = Math.atan2(p.pos.x - P.pos.x, p.pos.z - P.pos.z);
    const want = Math.atan2(-(p.pos.x - P.pos.x), -(p.pos.z - P.pos.z));
    P.yaw += wrapAngle(want - P.yaw) * Math.min(1, dt * 10);
    const dx = P.pos.x - p.pos.x, dz = P.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > 2.3) { p.pos.x += (dx / d) * dt * 6; p.pos.z += (dz / d) * dt * 6; }
    p.heading = Math.atan2(dx, dz);
    p.spine.rotation.x = Math.min(1.15, 0.25 + c.t * 2.2);
    p.neck.rotation.x = Math.min(1.1, 0.35 + c.t * 2);
    p.arms.forEach(({ sh, el }) => { sh.rotation.x = -1.7; el.rotation.x = -0.6; });
    p.root.updateMatrixWorld(true);
    const hp = p.head.getWorldPosition(this._hv || (this._hv = new THREE.Vector3()));
    const hd = Math.hypot(hp.x - P.pos.x, hp.z - P.pos.z);
    P.pitch = damp(P.pitch, Math.atan2(hp.y - (P.y + P.eye), Math.max(hd, 0.3)), 9, dt);
    void yaw;
    this.damage = Math.min(1, c.t * 1.5);
    if (c.t > 1.7) { this.hud.fade(1, false, 0.15); }
    if (c.t > 2.0) { this.caught = null; this.damage = 0; this.die(); }
  }

  // ------------------------------------------------------------------ ritual
  updateRitual(dt, t) {
    const R = this.ritual, P = this.player, hud = this.hud;
    const r = Math.hypot(P.pos.x, P.pos.z), th = Math.atan2(P.pos.z, P.pos.x);
    if (R.phase === 0) {
      if (this.itemCount() === 4 && r < 165) this.beginRitual(th);
      return;
    }
    if (R.phase === 1) {
      const d = wrapAngle(th - R.theta); R.theta = th;
      const inBand = r > 80 && r < 215;
      if (inBand && d > 0) R.progress += d;
      const v = (d / Math.max(dt, 1e-4)) * r; // tangential speed, + is clockwise
      if (inBand && v > 0.9) R.stopT = Math.max(0, R.stopT - dt * 2);
      else R.stopT += dt;
      if (inBand && v < -0.5) { if (!this._wwT || t - this._wwT > 3) { hud.warn(S.wrongWay); this._wwT = t; } }
      else if (!inBand && r >= 215) { if (!this._wwT || t - this._wwT > 3) { hud.warn({ th: 'กลับไปที่องค์เจดีย์...', en: 'Go back to the cetiya...' }); this._wwT = t; } }
      if (R.stopT > 2.2 && (!this._dsT || t - this._dsT > 3)) { hud.warn(S.dontStop); this._dsT = t; }
      // the procession closes in when you stop
      const close = clamp(R.stopT / 6, 0, 1);
      this.pretas.forEach((p, i) => { if (p.procession) { p.procession.lag = (0.16 + i * 0.07) * (1 - close * 0.85); p.procession.radius = clamp(r, 100, 200) + 4 + i * 3; } });
      if (R.stopT > 7.5) { const p = this.pretas[0]; p.lastKnown.copy(P.pos); p.setState('chase'); p.chaseSpeed = 9; R.stopT = 0; }
      if (this.pretas[0].state === 'chase' && R.stopT === 0 && !this.caught && Math.hypot(this.pretas[0].pos.x - P.pos.x, this.pretas[0].pos.z - P.pos.z) > 30) this.toProcession(this.pretas[0], 0);
      this.candles.update(t, R.start, R.progress, 0, innerHeight);
      this.budGlow(0.22 + (R.progress / (Math.PI * 2)) * 0.4);
      if (R.progress >= Math.PI * 2) {
        R.phase = 2; R.allT = 0;
        this.audio.bell(0, 0.6, 196); this.audio.chant(0.12, 0);
        this.altar.visible = true;
        hud.warn({ th: 'ครบหนึ่งรอบ', en: 'One full circle' }, 3);
        this.updateObjective();
        this.pretas.forEach((p) => { if (p.procession) { p.procession.lag = 0.5; } });
      }
      return;
    }
    if (R.phase === 2) {
      R.allT += dt;
      this.candles.update(t, R.start, Math.PI * 2, clamp(R.allT / 2, 0, 1) > 0.5 ? 1 : 0, innerHeight);
      // the pretas stop and wait on the plaza
      this.pretas.forEach((p) => { if (p.state === 'procession' && Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z) < 26) p.setState('kneel'); });
      if (R.pouring) {
        R.pourT += dt;
        const k = Math.floor(R.pourT / 3);
        if (k !== R.verseK && k < 3) { R.verseK = k; hud.subtitle(S.verse[k], 3.4); if (k === 0) { this.pretas.forEach((p) => p.setState('kneel')); this.audio.chant(0.14, 0); } }
        if (R.pourT >= 9) this.dawnSequence();
      }
      return;
    }
    if (R.phase === 3) {
      R.endT += dt;
      this.candles.update(t, R.start, Math.PI * 2, 1, innerHeight);
      const e = R.endT;
      if (e > 2 && !R.rel) { R.rel = true; this.pretas.forEach((p) => p.setState('release')); }
      this.setDawn(clamp((e - 3) / 22, 0, 1));
      if (e > 7 && !R.m9) { R.m9 = true; this.message('m9'); }
      if (e > 22 && !R.white) { R.white = true; hud.fade(1, true, 4); }
      if (e > 27) this.ending(true);
    }
  }
  beginRitual(th) {
    const R = this.ritual, P = this.player;
    this.save();
    R.phase = 1; R.start = th; R.theta = th; R.progress = 0; R.stopT = 0; R.pourT = 0;
    Object.assign(this.flags, { reveal: true, revealDone: true, stalkAt: 0 });
    this.candles.show(true);
    this.held.visible = true; this.heldLight.intensity = 6;
    this.audio.bell(0, 0.5, 220);
    this.message('m8');
    this.pretas.forEach((p, i) => this.toProcession(p, i));
    this.updateObjective();
    void P;
  }
  toProcession(p, i) {
    const R = this.ritual, P = this.player;
    const lag = 0.16 + i * 0.07, rr = clamp(Math.hypot(P.pos.x, P.pos.z), 100, 200) + 4 + i * 3;
    p.procession = { angle: () => R.theta, lag, radius: rr };
    if (p.state === 'dormant' || p.fade < 0.2) { p.placeAt(Math.cos(R.theta - lag - 0.3) * rr, Math.sin(R.theta - lag - 0.3) * rr, 0); p.fade = 0; }
    p.active = true;
    p.chaseSpeed = CHASE[4];
    p.setState('procession');
  }
  dawnSequence() {
    const R = this.ritual;
    R.phase = 3; R.endT = 0; R.pouring = false;
    this.hud.prompt(null);
    this.player.frozen = true;
    this.audio.dawn();
    this.updateObjective();
  }
  // ------------------------------------------------------------------ explore mode
  tryCode(s) {
    if (!checkCode(s)) return false;
    this.exploreUnlocked = true; rememberUnlock();
    this.hud.exploreButton(true);
    this.setExplore({ on: true });
    this.hud.warn({ th: 'ปลดล็อกโหมดสำรวจแล้ว · กด X หรือปุ่มสำรวจ', en: 'Explore mode unlocked · press X or the Explore button' }, 4);
    return true;
  }
  setExplore(patch) {
    const E = this.explore;
    const ghostsWere = !E.on || E.ghosts, dayWas = E.on && E.day;
    Object.assign(E, patch);
    const ghosts = !E.on || E.ghosts, day = E.on && E.day;
    if (ghosts && !ghostsWere) this.ghostsBack();
    if (day !== dayWas && this.ritual.phase < 3) this.setDawn(day ? 0.9 : 0, day);
    this.player.speedMul = E.on ? E.speed : 1;
    this.hud.exploreBadge(E.on ? E : null);
  }
  // the ghosts return after explore mode had them switched off
  ghostsBack() {
    if (this.ritual.phase === 1 || this.ritual.phase === 2) { this.pretas.forEach((p, i) => this.toProcession(p, i)); return; }
    const n = this.itemCount();
    this.pretas.forEach((p, i) => { p.setState('dormant'); p.fade = p.fadeTarget = 0; p.active = i === 0 ? !!this.flags.revealDone : (i === 1 ? n >= 3 : n >= 4); });
    this.graceT = 6;
  }
  warp(i) { const w = WARPS[i]; return w ? this.warpTo(w.at[0], w.at[1], w.look) : false; }
  warpTo(x, z, look = null) {
    const hud = this.hud;
    if (this.ritual.phase === 1 || this.ritual.phase === 2) { hud.warn({ th: 'ระหว่างเวียนเทียนวาปไม่ได้', en: 'No warping during the circumambulation' }); return false; }
    const spot = findSpot(this.ctx, x, z);
    if (!spot) { hud.warn({ th: 'ไปตรงนั้นไม่ได้', en: "You can't go there" }); return false; }
    const P = this.player;
    P.place(spot.x, spot.z, look ? Math.atan2(spot.x - look[0], spot.z - look[1]) : P.yaw);
    hud.openMap(false); hud.plaque(null);
    hud.fade(1, false, 0); requestAnimationFrame(() => requestAnimationFrame(() => hud.fade(0, false, 0.7)));
    for (const p of this.pretas) if (p.state === 'chase' || p.state === 'notice' || p.state === 'search') p.setState('vanish');
    this.rigLevel = 0; // the hall you arrive in lights up at once
    this.audio.pickup();
    return true;
  }
  // v: 0 night .. 1 dawn. clear: explore-mode daylight, with a crisper sun and far less haze
  setDawn(v, clear = false) {
    const sky = this.ctx.sky;
    if (!sky) return;
    sky.uniforms.uDawn.value = v;
    sky.hemi.intensity = 1.05 + v * 1.3;
    sky.hemi.color.setRGB(0.26 + v * 0.42, 0.31 + v * 0.38, 0.45 + v * 0.33);
    this.budGlow(0.22 + v * 0.3);
    sky.sun.intensity = v * 1.8;
    const f = this.ctx.scene.fog;
    if (f) { f.color.setRGB(0.04 + v * 0.3, 0.045 + v * 0.32, 0.06 + v * 0.4); f.density = lerp(this.ctx.fogDensity, 0.0018, v); }
    sky.uniforms.uDay.value = clear ? 1 : 0;
    // daylight wants a lower exposure and only the brightest lamps blooming
    this.ctx.renderer.toneMappingExposure = clear ? 0.95 : 1.3;
    if (this.post) { this.post.bloom.threshold = clear ? 1.6 : 0.85; this.post.bloom.strength = clear ? 0.25 : 0.55; }
    if (clear) {
      sky.hemi.intensity = 1.25; sky.hemi.color.setRGB(0.62, 0.7, 0.82); sky.hemi.groundColor.setRGB(0.32, 0.27, 0.2);
      sky.sun.intensity = 2.6; sky.sun.color.setRGB(1, 0.95, 0.86); sky.sun.position.set(330, 850, 420);
      if (f) { f.color.setRGB(0.6, 0.68, 0.8); f.density = 0.0007; }
    } else {
      sky.hemi.groundColor.setHex(0x16120e); sky.sun.color.setHex(0xffb070); sky.sun.position.set(1000, 60, 200);
    }
    if ((v > 0 && (!this._envT || this.time - this._envT > 1.2)) || clear !== !!this._clearWas) { this._envT = this.time; sky.updateEnv(); }
    this._clearWas = clear;
    if (v === 0 && this._dawnWas) sky.updateEnv();
    this._dawnWas = v > 0;
  }
  budGlow(v) { for (const m of this.ctx.cetiyaMats || []) m.userData.uniforms.budGlow.value = v; }
  ending(good) {
    if (this.state === 'end') return;
    this.state = 'end';
    this.input.enabled = false; this.input.unlock();
    this.hud.setPlaying(false);
    this.hud.openMap(false); this.hud.openPhone(false);
    if (!good) this.setDawn(0.8);
    // the phone at the end: Grandma's last message, then the one from Mom
    const phone = good ? this.hud.messageHTML(S.grandma, S.msgs.m9, this.ritual.m9time || fmt(this.clock - 2)) + this.hud.messageHTML(S.mom, S.msgs.m10, fmt(this.clock + 3), 'mom') : '';
    try { localStorage.removeItem('preta.save'); } catch (e) {}
    setTimeout(() => {
      this.hud.fade(0, false, 2);
      this.hud.screen('end', { good, phone, time: fmt(this.clock), deaths: this.deaths, dist: this.dist, cls: 'solid' });
      if (good) this.audio.ping();
    }, good ? 600 : 2500);
    if (!good) this.hud.fade(1, false, 2.2);
  }

  // ------------------------------------------------------------------ title
  updateTitle(dt, t) {
    const a = t * 0.035 + 2.2, R = 300;
    this.cam.position.set(Math.cos(a) * R, 36 + Math.sin(t * 0.05) * 6, Math.sin(a) * R);
    this.cam.lookAt(0, 14, 0);
    this.candles.update(t, 0, 0, 1, innerHeight);
    this.lamps.update(dt, t, this.cam.position.x, this.cam.position.z);
    for (const f of this.ctx.spinners || []) f(dt, this.cam.position.x, this.cam.position.z);
    this.flash.intensity = 0; this.heldLight.intensity = 0;
    this.post.u.uFear.value = 0.05; this.post.u.uMed.value = 0; this.post.u.uDamage.value = 0;
    this.audio.updateListener(this.cam);
  }

  // interior light rig: the zone you stand in (by plan distance and floor level) gets the two lights
  updateRig(dt, P) {
    let z = null;
    for (const q of this.zones) {
      const d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z);
      if (d < q.r && (!q.inside || q.inside(P.pos.x, P.pos.z))) { z = q; break; }
    }
    if (z !== this.rigZone) {
      // fade out, then move to the new hall
      this.rigLevel = damp(this.rigLevel, 0, 10, dt);
      if (this.rigLevel < 0.03) {
        this.rigZone = z;
        if (z) z.lights.forEach((L, i) => { const l = this.rig[i]; if (!l) return; l.position.set(L.x, L.y, L.z); l.color.setHex(L.color); l.distance = L.range; l.userData.k = L.power * 22; });
      }
    } else this.rigLevel = damp(this.rigLevel, z ? 1 : 0, 3, dt);
    this.rig.forEach((l, i) => { l.intensity = this.rigZone && this.rigZone.lights[i] ? (l.userData.k || 0) * this.rigLevel : 0; });
  }

  // ------------------------------------------------------------------ camera, lights, post, sound
  renderFX(dt, t, frozen) {
    const P = this.player, cam = this.cam;
    if (this.state === 'play' || this.state === 'pause' || this.state === 'dead') {
      if (!this.caught) P.applyCamera(cam, this.fear * 0.02); else P.applyCamera(cam, 0.06);
    }
    if (frozen) return;
    // flashlight flicker when they are near
    const want = this.flashlightOn ? 1 : 0;
    this.flashLevel = damp(this.flashLevel, want, 18, dt);
    let fl = this.flashLevel;
    if (this.fear > 0.45 && this.flashlightOn && Math.sin(t * 37) * Math.sin(t * 13.7) > 0.86 - this.fear * 0.2) fl *= 0.15;
    this.flash.intensity = fl * 140;
    // held candle flame
    if (this.held.visible) {
      const f = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3);
      this.heldLight.intensity = 4 * f; this.heldFlame.scale.set(0.05, 0.09 * f, 1);
      this.held.position.y = -0.23 + Math.sin(P.bobPhase * 2) * 0.006;
    }
    // items bob gently
    for (const k of ITEMS) { const o = this.items[k].obj; if (o.visible) o.children[0].rotation.y = t * 0.6; }
    this.lamps.update(dt, t, P.pos.x, P.pos.z);
    for (const f of this.ctx.spinners || []) f(dt, P.pos.x, P.pos.z);
    this.updateRig(dt, P);
    this.spirits.update(dt, t, P, cam, this.flashlightOn, (s) => (s.grp === 'wdc' ? this.itemCount() >= 1 && this.ritual.phase === 0 : s.grp === 'roam' ? this.itemCount() >= 2 && this.ritual.phase === 0 : this.ritual.phase === 1 || this.ritual.phase === 2));
    const u = this.post.u;
    u.uFear.value = this.fear;
    u.uMed.value = damp(u.uMed.value, this.medT, 8, dt);
    u.uDamage.value = this.damage;
    this.audio.update(dt, this.fear, this.nearWater || 0, this.meditating, this.ritual.phase >= 3 ? 0.2 : 1);
    this.audio.updateListener(cam);
  }
}

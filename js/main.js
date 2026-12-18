// Boot: fonts → real map data → world → title. Then the frame loop.
import * as THREE from 'three';
import { HUD } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Post } from './post.js';
import { Game } from './game.js';
import { Collision } from './collision.js';
import { Nav } from './nav.js';
import { makeTextures } from './textures.js';
import { buildMask, buildGround } from './world/ground.js';
import { buildBuildings } from './world/buildings.js';
import { buildRing } from './world/ring.js';
import { buildCetiya } from './world/cetiya.js';
import { buildHalls } from './world/halls.js';
import { buildTrees, Lamps, buildLotus } from './world/props.js';
import { buildSky } from './world/sky.js';
import { MASK_BOUNDS } from './world/config.js';

const canvas = document.getElementById('gl');
const mobile = matchMedia('(pointer: coarse)').matches;
const opts = { quality: mobile ? 0 : 1, volume: 0.85, sens: 1, fullscreen: true };
try { Object.assign(opts, JSON.parse(localStorage.getItem('preta.opts') || '{}')); } catch (e) {}
const saveOpts = () => { try { localStorage.setItem('preta.opts', JSON.stringify(opts)); } catch (e) {} };
const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  const input = new Input(canvas);
  input.sens = opts.sens;
  const hud = new HUD(input);
  hud.screen('loading', { cls: 'solid' });
  hud.fade(0, false, 0.5);
  const step = async (p, th, en) => { hud.loading(p, { th, en }); await tick(); };

  await step(0.03, 'กำลังโหลดฟอนต์', 'Loading fonts');
  try { await Promise.race([Promise.all([document.fonts.load('700 40px Sarabun'), document.fonts.load('400 20px Sarabun'), document.fonts.load('700 60px Srisakdi')]), wait(3000)]); } catch (e) {}

  await step(0.08, 'กำลังโหลดแผนที่วัด (OpenStreetMap)', 'Loading the temple map (OpenStreetMap)');
  const res = await fetch('data/map.json');
  if (!res.ok) throw new Error('map.json: HTTP ' + res.status);
  const data = await res.json();

  await step(0.16, 'เตรียมกราฟิก', 'Preparing graphics');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, opts.quality > 0 ? 1.5 : 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const fogDensity = 0.0024;
  scene.fog = new THREE.FogExp2(0x0a0b10, fogDensity);
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 4200);
  scene.add(camera);
  const ctx = { scene, renderer, camera, data, quality: opts.quality, fogDensity };

  await step(0.2, 'สร้างพื้นผิว', 'Painting textures');
  ctx.T = makeTextures(1);
  const B = MASK_BOUNDS;
  ctx.mask = buildMask(data);
  ctx.col = new Collision(B.x0, B.z0, B.x1, B.z1, 8);
  ctx.sky = buildSky(ctx);
  await step(0.3, 'พื้นดิน สระน้ำ และคลอง', 'Ground, ponds and canals');
  buildGround(ctx);
  await step(0.42, 'อาคาร ' + data.buildings.length.toLocaleString() + ' หลัง', data.buildings.length.toLocaleString() + ' buildings');
  buildBuildings(ctx);
  await step(0.52, 'มหารัตนวิหารคด', 'The grand amphitheatre');
  buildRing(ctx);
  await step(0.6, 'มหาธรรมกายเจดีย์ และพระพุทธรูปนับแสนองค์', 'The Maha Dhammakaya Cetiya and its images');
  buildCetiya(ctx);
  await step(0.68, 'สภาธรรมกายสากล มหาวิหาร อุโบสถ', 'Halls, memorials and the ubosot');
  buildHalls(ctx);
  await step(0.76, 'ต้นไม้ โคมไฟ บัว', 'Trees, lamps and lotus');
  buildTrees(ctx, opts.quality > 0 ? 1 : 0.6);
  buildLotus(ctx);
  ctx.lamps = new Lamps(ctx, ctx.T);
  await step(0.84, 'เส้นทางของเปรต', 'Paths of the hungry ghosts');
  ctx.nav = new Nav(ctx.col, 2.5);
  hud._data = data;
  hud.buildMap(data);

  const audio = new Audio();
  const post = new Post(renderer, scene, camera, opts.quality);
  post.setSize(innerWidth, innerHeight);
  const game = new Game(ctx, hud, audio, post, input, opts);
  const applyQuality = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, opts.quality > 0 ? 1.5 : 1));
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
    post.bloom.enabled = opts.quality > 0;
    game.flash.castShadow = opts.quality > 0;
  };
  applyQuality();

  await step(0.92, 'คอมไพล์เชดเดอร์', 'Compiling shaders');
  camera.position.set(300, 40, 0); camera.lookAt(0, 14, 0);
  try { if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), wait(15000)]); } catch (e) { console.warn(e); }
  await step(1, 'พร้อม', 'Ready');

  // ---------------- fullscreen + landscape ----------------
  // requested from a click (Start, Continue, Resume...); the page may refuse it, which is fine
  const root = document.documentElement;
  const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  opts.fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const lockLandscape = () => { try { const p = screen.orientation?.lock?.('landscape'); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
  const enterFS = () => {
    if (!opts.fullscreen) return;
    if (!fsOn()) {
      try {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        const p = req && req.call(root, { navigationUI: 'hide' });
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    }
    lockLandscape();
  };
  const exitFS = () => {
    try { screen.orientation?.unlock?.(); } catch (e) {}
    if (!fsOn()) return;
    try { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (fsOn()) lockLandscape(); rerender(); });
  // phones held upright: the game waits behind a "turn your phone" screen
  const portrait = () => mobile && innerHeight > innerWidth;
  const checkOrientation = () => { if (portrait() && game.state === 'play') game.pause(); };

  // ---------------- UI actions ----------------
  let introN = 0;
  let lockFailed = false;
  const tryLock = () => {
    input.lock();
    setTimeout(() => { if (!input.locked && game.state === 'play') { lockFailed = true; hud.warn({ th: 'กดเมาส์ค้างแล้วลากเพื่อมอง', en: 'Hold the mouse button and drag to look' }, 4); } }, 600);
  };
  const rerender = () => {
    const n = hud.screenName;
    if (n === 'title') hud.screen('title', { ...opts, isFS: fsOn(), hasSave: !!Game.loadSaved() });
    else if (n === 'pause') hud.screen('pause', { ...opts, isFS: fsOn(), lockFailed, xUnlocked: game.exploreUnlocked });
    else if (n === 'explore') hud.screen('explore', { E: game.explore });
  };
  hud.onAction = (act, v) => {
    audio.resume(); // every button press is a tap or click, which lets the browser play sound again
    switch (act) {
      case 'start': enterFS(); audio.start(); audio.setVolume(opts.volume); introN = 1; hud.screen('intro', { n: 1, cls: 'solid' }); break;
      case 'introNext':
        if (introN < 4) { introN++; hud.screen('intro', { n: introN, cls: 'solid' }); }
        else { enterFS(); hud.fade(1, false, 0); hud.screen(null); tryLock(); game.startNew(); }
        break;
      case 'continue': { enterFS(); const s = Game.loadSaved(); audio.start(); audio.setVolume(opts.volume); tryLock(); if (s) game.continueFrom(s); else game.startNew(); break; }
      case 'about': hud.screen('about', { cls: game.state === 'end' ? 'solid' : '' }); break;
      case 'back': game.toTitle(); break;
      case 'lang': hud.setLang(v); rerender(); break;
      case 'quality': opts.quality = +v; saveOpts(); applyQuality(); rerender(); break;
      case 'volume': opts.volume = +v; saveOpts(); audio.setVolume(opts.volume); break;
      case 'sens': opts.sens = +v; input.sens = +v; saveOpts(); break;
      case 'resume': enterFS(); tryLock(); game.resume(); break;
      case 'map': enterFS(); if (!game.explore.on) tryLock(); game.resume(); hud.openMap(true); break;
      // ---- the secret slot and explore mode ----
      case 'secret': hud.showSecret(); break;
      case 'code': { const val = v ?? document.getElementById('code')?.value; if (game.tryCode(val)) hud.screen('explore', { E: game.explore }); else hud.secretWrong(); break; }
      case 'explore': hud.screen('explore', { E: game.explore }); break;
      case 'xon': game.setExplore({ on: v === '1' }); rerender(); break;
      case 'xspeed': game.setExplore({ on: true, speed: +v }); rerender(); break;
      case 'xghosts': game.setExplore(v === '1' ? { ghosts: true } : { on: true, ghosts: false }); rerender(); break;
      case 'xday': game.setExplore(v === '1' ? { on: true, day: true } : { day: false }); rerender(); break;
      case 'warp': enterFS(); tryLock(); game.resume(); game.warp(+v); break;
      case 'mapWarp': if (game.warpTo(v[0], v[1])) tryLock(); break;
      case 'fs': opts.fullscreen = v === '1'; saveOpts(); if (opts.fullscreen) enterFS(); else exitFS(); rerender(); break;
      case 'quit': game.toTitle(); break;
      case 'retry': enterFS(); audio.start(); tryLock(); game.retry(); break;
      case 'closePlaque': hud.plaque(null); break;
      case 'closeMap': hud.openMap(false); break;
      case 'phone': if (game.state === 'play' && !game.caught) game.openPhone(!hud.phoneOpen); break;
      case 'closePhone': game.openPhone(false); break;
    }
  };
  // the intro advances on any click
  document.getElementById('screen').addEventListener('click', () => { if (hud.screenName === 'intro') hud.onAction('introNext'); });
  addEventListener('keydown', (e) => { if (hud.screenName === 'intro' && (e.code === 'Space' || e.code === 'Enter')) hud.onAction('introNext'); });
  // the secret code can also just be typed during the game
  let typed = '';
  addEventListener('keydown', (e) => {
    if (game.state !== 'play' || !e.key || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-24);
    if (typed.endsWith('tatakantapong')) { typed = ''; game.tryCode('Tatakantapong'); }
  });
  // losing pointer lock (Esc) pauses the game
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    // (the warp map in explore mode frees the pointer on purpose)
    if (wasLocked && !locked && game.state === 'play' && !hud.mapOpen) game.pause();
    if (locked) lockFailed = false;
    wasLocked = locked;
  });
  canvas.addEventListener('click', () => { if (game.state === 'play' && !input.locked && !lockFailed) tryLock(); });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && game.state === 'pause' && !input.locked) { /* Esc again in pause does nothing */ } });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); checkOrientation(); });
  screen.orientation?.addEventListener?.('change', checkOrientation);
  // leaving the game (another app, home screen, screen locked, another window): pause and go quiet;
  // the sound comes back when the player returns
  const quiet = () => { audio.suspend(); if (game.state === 'play') game.pause(); };
  const back = () => { if (!document.hidden) audio.resume(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); else if (document.hasFocus()) back(); });
  addEventListener('pagehide', quiet);
  addEventListener('blur', quiet);
  addEventListener('focus', back);
  addEventListener('pageshow', () => { if (document.hasFocus()) back(); });

  // ---------------- frame loop ----------------
  let last = performance.now(), t = 0;
  const water = ctx.waterMat;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
    game.update(dt, t);
    input.endFrame();
    ctx.sky.sky.position.copy(camera.position);
    ctx.sky.uniforms.uTime.value = t;
    if (water && water.normalMap) { water.normalMap.offset.x = t * 0.004; water.normalMap.offset.y = t * 0.0025; }
    post.u.uTime.value = t;
    post.render();
  };
  game.toTitle();
  hud.fade(0, false, 1.5);
  // keep the checkpoint across a republish of the page (claude.hot), as well as in localStorage
  const hot = window.claude?.hot;
  const applyHot = (d) => { if (d && d.cp && d.cp.has) { Game.hotSave = d.cp; if (hud.screenName === 'title') rerender(); } };
  try {
    hot?.snapshot?.(() => ({ cp: game.checkpoint || null }));
    if (hot?.ready) hot.ready(applyHot); else applyHot(hot?.data);
  } catch (e) { /* not hosted */ }
  requestAnimationFrame(frame);
  window.__preta = { game, ctx, hud, input };
}

boot().catch((e) => {
  console.error(e);
  const el = document.getElementById('loaderr');
  if (el) el.textContent = 'Error: ' + (e && e.message ? e.message : e) + '\n' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : '');
});

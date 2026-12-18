// Procedural sound: night insects, frogs, wind, temple bell, distant chanting, footsteps,
// heartbeat and the preta's needle-thin whistle. No audio files are shipped.
export class Audio {
  constructor() {
    this.ok = false;
  }
  start() {
    if (this.ok) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    // reverb
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(3.2, 2.4);
    this.verbIn = c.createGain(); this.verbIn.gain.value = 0.5;
    this.verbIn.connect(this.verb); this.verb.connect(this.master);
    this.noiseBuf = this.makeNoise(4);
    this.brownBuf = this.makeBrown(6);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.sfx.connect(this.verbIn);
    this.amb = c.createGain(); this.amb.gain.value = 0.0; this.amb.connect(this.master);
    this.ambience();
    this.heart = { t: 0, rate: 1.1, vol: 0 };
    this.ok = true;
    this.amb.gain.setTargetAtTime(1, c.currentTime, 2);
  }
  setVolume(v) { if (this.ok) this.master.gain.value = v; }
  // silence everything while the page is in the background (another app, screen locked, tab hidden)
  suspend() { if (this.ok && this.ctx.state === 'running') { try { this.ctx.suspend().catch(() => {}); } catch (e) {} } }
  resume() { if (this.ok && this.ctx.state !== 'running' && this.ctx.state !== 'closed') { try { this.ctx.resume().catch(() => {}); } catch (e) {} } }
  impulse(sec, decay) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  makeNoise(sec) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  makeBrown(sec) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } return b; }
  src(buf, loop = true) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; return s; }
  ambience() {
    const c = this.ctx;
    // wind
    const w = this.src(this.brownBuf), wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380;
    const wg = c.createGain(); wg.gain.value = 0.25;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.15; lfo.connect(lg); lg.connect(wg.gain);
    w.connect(wf); wf.connect(wg); wg.connect(this.amb); w.start(); lfo.start();
    this.wind = wg;
    // crickets: band-passed noise chopped by fast pulse trains
    this.crickets = c.createGain(); this.crickets.gain.value = 0.12; this.crickets.connect(this.amb);
    for (const [f, rate, pan] of [[4700, 28, -0.6], [5300, 33, 0.5], [6100, 22, 0.1]]) {
      const n = this.src(this.noiseBuf), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 18;
      const g = c.createGain(); g.gain.value = 0;
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = rate;
      const og = c.createGain(); og.gain.value = 0.5; o.connect(og); og.connect(g.gain);
      const slow = c.createOscillator(); slow.frequency.value = 0.3 + Math.random() * 0.3; const sg = c.createGain(); sg.gain.value = 0.5; slow.connect(sg); sg.connect(g.gain);
      const p = c.createStereoPanner(); p.pan.value = pan;
      n.connect(bp); bp.connect(g); g.connect(p); p.connect(this.crickets);
      n.start(); o.start(); slow.start();
    }
    // frogs near water (volume driven by game)
    this.frogs = c.createGain(); this.frogs.gain.value = 0; this.frogs.connect(this.amb);
    this.frogT = 0;
    // low drone (unease)
    const d1 = c.createOscillator(), d2 = c.createOscillator(); d1.type = 'sawtooth'; d2.type = 'sawtooth'; d1.frequency.value = 55; d2.frequency.value = 55.7;
    const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 160;
    this.drone = c.createGain(); this.drone.gain.value = 0.0;
    d1.connect(df); d2.connect(df); df.connect(this.drone); this.drone.connect(this.master); d1.start(); d2.start();
    // dread bed (rises with fear)
    const n = this.src(this.noiseBuf), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.7;
    this.dread = c.createGain(); this.dread.gain.value = 0; n.connect(nf); nf.connect(this.dread); this.dread.connect(this.master); n.start();
  }
  // ---- one-shots ----
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  panNode(pan = 0) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); return p; }
  step(surface, run, vol = 1) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const s = this.src(this.noiseBuf, false), f = c.createBiquadFilter(), g = c.createGain();
    const cfg = { grass: ['lowpass', 900, 0.08, 0.12], concrete: ['bandpass', 1800, 0.05, 0.09], stone: ['bandpass', 2400, 0.05, 0.1], tile: ['bandpass', 3000, 0.04, 0.1] }[surface] || ['lowpass', 1000, 0.06, 0.1];
    f.type = cfg[0]; f.frequency.value = cfg[1] * (0.85 + Math.random() * 0.3); f.Q.value = 1.2;
    s.connect(f); f.connect(g); g.connect(this.sfx);
    this.env(g, t, 0.005, cfg[3] * (run ? 1.6 : 1) * vol, cfg[2] * (run ? 1.4 : 1));
    s.start(t, Math.random() * 3, 0.3);
  }
  bell(pan = 0, vol = 0.5, base = 220) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime, out = c.createGain(); out.gain.value = vol;
    const p = this.panNode(pan); out.connect(p); p.connect(this.master); p.connect(this.verbIn);
    for (const [r, a, d] of [[0.5, 0.5, 7], [1, 1, 6], [1.183, 0.6, 4], [1.506, 0.5, 3.5], [2, 0.4, 3], [2.514, 0.3, 2.4], [2.662, 0.25, 2], [3.011, 0.2, 1.6]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = base * r * (1 + (Math.random() - 0.5) * 0.004);
      o.connect(g); g.connect(out); this.env(g, t, 0.004, a * 0.25, d); o.start(t); o.stop(t + d + 0.1);
    }
  }
  ping() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    for (const [f, dt] of [[1318, 0], [1760, 0.09]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(this.master); this.env(g, t + dt, 0.005, 0.12, 0.25); o.start(t + dt); o.stop(t + dt + 0.3); }
  }
  pickup() { this.bell(0, 0.35, 440); }
  // distant dog howl
  howl(pan = 0, vol = 0.15) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = this.panNode(pan);
    o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6;
    o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(760, t + 0.6); o.frequency.linearRampToValueAtTime(700, t + 2.0); o.frequency.linearRampToValueAtTime(380, t + 3.0);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.5; vg.gain.value = 12; vib.connect(vg); vg.connect(o.frequency);
    o.connect(f); f.connect(g); g.connect(p); p.connect(this.verbIn); p.connect(this.master);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.4); g.gain.setValueAtTime(vol, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.1);
    o.start(t); vib.start(t); o.stop(t + 3.2); vib.stop(t + 3.2);
  }
  // monks' chant heard from far away: formant-filtered voices on "sam-ma a-ra-hang"
  chant(vol = 0.08, pan = 0) {
    if (!this.ok) return;
    const c = this.ctx, t0 = c.currentTime;
    const sylls = [[0.0, 'a', 0.38], [0.42, 'a', 0.5], [1.0, 'a', 0.3], [1.34, 'a', 0.3], [1.68, 'a', 0.9]];
    const out = c.createGain(); out.gain.value = vol; const p = this.panNode(pan); out.connect(p); p.connect(this.verbIn); p.connect(this.master);
    for (const base of [98, 98.6, 147]) {
      for (const [st, v, dur] of sylls) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = base * (st > 1.6 ? 0.94 : 1);
        const g = c.createGain();
        const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.frequency.value = 700; f2.frequency.value = 1150; f1.Q.value = f2.Q.value = 8;
        o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(out);
        g.gain.setValueAtTime(0.0001, t0 + st); g.gain.exponentialRampToValueAtTime(0.5, t0 + st + 0.06); g.gain.setValueAtTime(0.5, t0 + st + dur - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + dur);
        o.start(t0 + st); o.stop(t0 + st + dur + 0.05);
      }
    }
  }
  whistle(preta) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), o2 = c.createOscillator(), g2 = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(3900, t + 0.5); o.frequency.exponentialRampToValueAtTime(3300, t + 1.6);
    o2.type = 'sine'; o2.frequency.value = 7; g2.gain.value = 140; o2.connect(g2); g2.connect(o.frequency);
    const p = preta.panner || this.panNode(0);
    o.connect(g); g.connect(p);
    if (!preta.panner) { p.connect(this.master); p.connect(this.verbIn); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.start(t); o2.start(t); o.stop(t + 1.9); o2.stop(t + 1.9);
    this.sting();
  }
  sting() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    for (const f of [110, 116.5, 155.6, 233]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g); g.connect(this.verbIn); g.connect(this.master); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5); o.start(t); o.stop(t + 2.6); }
  }
  scream() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.src(this.noiseBuf, false), nf = c.createBiquadFilter(), ng = c.createGain(); nf.type = 'bandpass'; nf.frequency.value = 2500; nf.Q.value = 0.8;
    n.connect(nf); nf.connect(ng); ng.connect(this.master); this.env(ng, t, 0.01, 0.9, 1.2); n.start(t, 0, 1.4);
    for (const f of [520, 553, 790, 1180]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 1.2); o.connect(g); g.connect(this.master); this.env(g, t, 0.01, 0.18, 1.2); o.start(t); o.stop(t + 1.3); }
  }
  glass() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    for (let i = 0; i < 9; i++) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 2500 + Math.random() * 4000; o.connect(g); g.connect(this.sfx); this.env(g, t + i * 0.025, 0.002, 0.05, 0.25); o.start(t + i * 0.025); o.stop(t + 0.6); }
    const n = this.src(this.noiseBuf, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 3000; n.connect(f); f.connect(g); g.connect(this.sfx); this.env(g, t, 0.003, 0.25, 0.4); n.start(t, 0, 0.5);
  }
  // spatial voice for a preta (groan + heavy steps) through a panner
  attachPreta(preta) {
    if (!this.ok || preta.panner) return;
    const c = this.ctx;
    const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 6; p.rolloffFactor = 1.2; p.maxDistance = 300;
    p.connect(this.master); p.connect(this.verbIn);
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62 * (1 / preta.scale);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 3;
    const n = this.src(this.noiseBuf), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1200; nf.Q.value = 2;
    const g = c.createGain(); g.gain.value = 0;
    o.connect(f); f.connect(g); n.connect(nf); nf.connect(g); g.connect(p);
    o.start(); n.start();
    preta.panner = p; preta.voice = g; preta.voiceF = f; preta.stepT = 0;
  }
  updatePreta(preta, dist) {
    if (!this.ok) return;
    if (!preta.panner) this.attachPreta(preta);
    const c = this.ctx, t = c.currentTime;
    const p = preta.panner;
    if (p.positionX) { p.positionX.setTargetAtTime(preta.pos.x, t, 0.05); p.positionY.setTargetAtTime(preta.pos.y + 5 * preta.scale, t, 0.05); p.positionZ.setTargetAtTime(preta.pos.z, t, 0.05); }
    else p.setPosition(preta.pos.x, preta.pos.y + 5, preta.pos.z);
    const breathe = 0.5 + 0.5 * Math.sin(t * (preta.state === 'chase' ? 3.5 : 0.9));
    const v = preta.fade * (preta.state === 'chase' ? 0.5 : 0.18) * breathe;
    preta.voice.gain.setTargetAtTime(v, t, 0.1);
    preta.voiceF.frequency.setTargetAtTime(300 + breathe * 400, t, 0.1);
    // footsteps
    preta.stepT -= 1 / 60;
    if (preta.speed > 0.5 && preta.fade > 0.3 && preta.stepT <= 0) {
      preta.stepT = 1.4 / (0.6 + preta.speed * 0.55) * preta.scale * 1.6;
      const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.25);
      o.connect(g); g.connect(p); this.env(g, t, 0.01, 0.5 * preta.scale, 0.3); o.start(t); o.stop(t + 0.4);
    }
  }
  updateListener(cam) {
    if (!this.ok) return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    const f = cam.getWorldDirection(this._v || (this._v = cam.position.clone()));
    if (L.positionX) {
      L.positionX.setTargetAtTime(cam.position.x, t, 0.02); L.positionY.setTargetAtTime(cam.position.y, t, 0.02); L.positionZ.setTargetAtTime(cam.position.z, t, 0.02);
      L.forwardX.setTargetAtTime(f.x, t, 0.02); L.forwardY.setTargetAtTime(f.y, t, 0.02); L.forwardZ.setTargetAtTime(f.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(cam.position.x, cam.position.y, cam.position.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }
  // per-frame: heartbeat, dread, frogs
  update(dt, fear, nearWater, meditating, insects = 1) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    this.dread.gain.setTargetAtTime(fear * 0.07, t, 0.4);
    this.drone.gain.setTargetAtTime(0.02 + fear * 0.1, t, 0.6);
    this.crickets.gain.setTargetAtTime(0.12 * insects * (1 - fear * 0.85) * (meditating ? 0.4 : 1), t, 0.8);
    this.frogs.gain.setTargetAtTime(nearWater * 0.25 * (1 - fear), t, 1);
    // heartbeat
    const H = this.heart;
    H.rate = meditating ? 0.9 : 1.0 + fear * 1.4;
    H.t -= dt * H.rate;
    if (H.t <= 0 && fear > 0.15) {
      H.t = 1;
      for (const [dly, amp] of [[0, 1], [0.16, 0.7]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(58, t + dly); o.frequency.exponentialRampToValueAtTime(38, t + dly + 0.12); o.connect(g); g.connect(this.master); this.env(g, t + dly, 0.008, 0.5 * fear * amp, 0.16); o.start(t + dly); o.stop(t + dly + 0.25); }
    }
    // frog croaks
    this.frogT -= dt;
    if (this.frogT < 0 && nearWater > 0.05) {
      this.frogT = 0.25 + Math.random() * 0.9;
      const o = c.createOscillator(), g = c.createGain(), am = c.createOscillator(), amg = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 150 + Math.random() * 160; am.frequency.value = 30 + Math.random() * 20; amg.gain.value = 0.5;
      am.connect(amg); amg.connect(g.gain); o.connect(g); const p = this.panNode((Math.random() - 0.5) * 1.6); g.connect(p); p.connect(this.frogs);
      this.env(g, t, 0.01, 0.3, 0.18 + Math.random() * 0.2); o.start(t); am.start(t); o.stop(t + 0.5); am.stop(t + 0.5);
    }
  }
  dawn() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    for (const f of [196, 246.9, 293.7, 392]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(this.verbIn); g.connect(this.master); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 3); g.gain.exponentialRampToValueAtTime(0.0001, t + 14); o.start(t); o.stop(t + 14.5); }
    this.bell(0, 0.5, 196);
  }
}

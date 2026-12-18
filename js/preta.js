// เปรต (preta) — hungry ghost of Thai Buddhist cosmology (Traiphum): as tall as a sugar palm,
// emaciated, long-necked, with a mouth no bigger than the eye of a needle and hands as
// large as palm leaves. Plus สัมภเวสี: white-clad wandering spirits who only watch.
import * as THREE from 'three';
import { clamp, damp, wrapAngle, rng } from './util.js';
import { OPAQUE } from './collision.js';
import { merge } from './world/geom.js';
import { M } from './world/mask.js';
import { PLAY } from './world/config.js';
import { pointInPoly } from './util.js';

function cap(len, r) { const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, -len / 2, 0); return g; }

function makeSkinMaterial(T, tint = 0x6d655c) {
  const m = new THREE.MeshStandardMaterial({ map: T.skin, normalMap: T.skinN, color: tint, roughness: 0.92, metalness: 0, transparent: true });
  m.userData.u = { uFade: { value: 1 }, uRim: { value: 1.3 }, uTime: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uFade, uRim, uTime; varying vec3 vWP;
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  float nz = hh(floor(vWP * 6.0 + vec3(0.0, uTime * 2.0, 0.0)));
  if (nz > uFade) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float fres = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);
  totalEmissiveRadiance += vec3(0.32, 0.38, 0.5) * fres * uRim;`);
  };
  return m;
}

export class Preta {
  constructor(ctx, T, scale = 1, seed = 1) {
    this.ctx = ctx;
    this.scale = scale;
    this.r = rng(seed);
    this.mat = makeSkinMaterial(T, scale < 0.8 ? 0x5e5850 : 0x6d655c);
    const mat = this.mat;
    const dark = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.55, 0.45) });
    const root = new THREE.Group();
    const body = new THREE.Group(); root.add(body);
    const S = scale;
    // proportions (metres at scale 1 → ~6.5 m tall)
    const thigh = 1.9, shin = 2.1, torsoH = 1.25, neckL = 0.95, upperArm = 1.45, foreArm = 1.6;
    const hipY = thigh + shin + 0.1;
    const hips = new THREE.Group(); hips.position.y = hipY; body.add(hips);
    const mk = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
    // legs
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(0.22 * s, 0, 0); hips.add(hip);
      hip.add(mk(cap(thigh, 0.11)));
      const knee = new THREE.Group(); knee.position.y = -thigh; hip.add(knee);
      knee.add(mk(new THREE.SphereGeometry(0.15, 10, 8)));
      knee.add(mk(cap(shin, 0.085)));
      const foot = mk(new THREE.BoxGeometry(0.16, 0.08, 0.55)); foot.position.set(0, -shin - 0.04, 0.15); knee.add(foot);
      this.legs.push({ hip, knee });
    }
    // pelvis + torso (ribcage, swollen belly)
    hips.add(mk(new THREE.SphereGeometry(0.28, 12, 8).scale(1, 0.6, 0.7)));
    const spine = new THREE.Group(); spine.position.y = 0.1; hips.add(spine);
    this.spine = spine;
    const torso = new THREE.LatheGeometry([[0.01, 0], [0.24, 0.05], [0.3, 0.22], [0.26, 0.45], [0.2, 0.62], [0.27, 0.85], [0.3, 1.05], [0.22, 1.2], [0.08, 1.27], [0.01, 1.28]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
    torso.scale(1, torsoH / 1.28, 0.7);
    spine.add(mk(torso));
    // long neck + head
    const neck = new THREE.Group(); neck.position.y = torsoH - 0.05; neck.rotation.x = 0.35; spine.add(neck);
    neck.add(mk(cap(neckL, 0.06).rotateX(Math.PI)));
    const head = new THREE.Group(); head.position.y = neckL; neck.add(head);
    this.head = head; this.neck = neck;
    const skull = new THREE.SphereGeometry(0.23, 16, 12); skull.scale(0.85, 1.25, 0.95);
    head.add(mk(skull));
    // hollow eye sockets with a faint glint deep inside
    for (const s of [-1, 1]) {
      const sock = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark); sock.position.set(0.075 * s, 0.05, 0.19); sock.scale.set(1, 1.3, 0.6); head.add(sock);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), this.eyeMat); eye.position.set(0.075 * s, 0.05, 0.215); head.add(eye);
    }
    // the needle-eye mouth
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), dark); mouth.position.set(0, -0.17, 0.2); head.add(mouth);
    // sparse long hair
    const hair = [];
    const hr = rng(seed * 7);
    for (let i = 0; i < 26; i++) {
      const a = hr() * Math.PI * 2, rr = 0.15 + hr() * 0.05;
      const p0 = new THREE.Vector3(Math.cos(a) * rr, 0.18 + hr() * 0.08, Math.sin(a) * rr - 0.03);
      const len = 0.9 + hr() * 1.4;
      const pts = [p0, p0.clone().add(new THREE.Vector3(Math.cos(a) * 0.12, -0.2, Math.sin(a) * 0.12)), p0.clone().add(new THREE.Vector3(Math.cos(a) * 0.16, -len * 0.6, Math.sin(a) * 0.16 - 0.05)), p0.clone().add(new THREE.Vector3(Math.cos(a) * 0.14, -len, Math.sin(a) * 0.14 - 0.08))];
      hair.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.008, 3));
    }
    head.add(new THREE.Mesh(merge(hair), new THREE.MeshBasicMaterial({ color: 0x050505 })));
    // arms with palm-leaf hands
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(0.3 * s, torsoH - 0.15, 0); spine.add(sh);
      sh.add(mk(new THREE.SphereGeometry(0.1, 8, 6)));
      sh.add(mk(cap(upperArm, 0.065)));
      const el = new THREE.Group(); el.position.y = -upperArm; sh.add(el);
      el.add(mk(new THREE.SphereGeometry(0.085, 8, 6)));
      el.add(mk(cap(foreArm, 0.055)));
      const hand = new THREE.Group(); hand.position.y = -foreArm; el.add(hand);
      const palm = new THREE.SphereGeometry(0.2, 10, 8); palm.scale(0.95, 1.6, 0.25); palm.translate(0, -0.3, 0);
      hand.add(mk(palm));
      for (let f = 0; f < 5; f++) {
        const fg = cap(f === 0 ? 0.4 : 0.75 - Math.abs(f - 2.5) * 0.08, 0.028);
        const fm = mk(fg); fm.position.set((f - 2) * 0.07 * s + (f === 0 ? 0.12 * s : 0), -0.58, 0); fm.rotation.z = (f - 2) * 0.06 * s; fm.rotation.x = 0.15;
        hand.add(fm);
      }
      this.arms.push({ sh, el, hand, s });
    }
    root.scale.setScalar(S);
    root.visible = false;
    ctx.scene.add(root);
    this.root = root; this.body = body;
    this.height = (hipY + torsoH + neckL + 0.4) * S;

    // state
    this.pos = new THREE.Vector3(9999, 0, 9999);
    this.heading = 0;
    this.state = 'dormant';
    this.stateT = 0;
    this.fade = 0; this.fadeTarget = 0;
    this.walkPhase = 0;
    this.speed = 0;
    this.path = null; this.pathI = 0; this.pathT = 0;
    this.lastKnown = new THREE.Vector3();
    this.aggression = 0.3; this.chaseSpeed = 6; this.stalkSpeed = 2.4;
    this.seesPlayer = false; this.lostT = 0; this.alert = 0;
    this.spotCooldown = 0;
    this.procession = null;
    this.audio = null;
    this.twitch = 0;
  }
  setVisible(v) { this.root.visible = v; }
  placeAt(x, z, heading = 0) { this.pos.set(x, this.ctx.col.floorAt(x, z), z); this.heading = heading; this.path = null; }
  // pick a hidden spot at distance d from the player, behind or beside them
  relocate(player, cam, dmin = 70, dmax = 120) {
    const nav = this.ctx.nav;
    for (let i = 0; i < 60; i++) {
      const a = player.yaw + Math.PI + (this.r() - 0.5) * Math.PI * 1.4;
      const d = dmin + this.r() * (dmax - dmin);
      const x = player.pos.x - Math.sin(a) * d, z = player.pos.z - Math.cos(a) * d;
      if (!pointInPoly(x, z, PLAY) || nav.blocked(x, z) || this.ctx.mask.has(x, z, M.BUILDING)) continue;
      this.placeAt(x, z, Math.atan2(player.pos.x - x, player.pos.z - z));
      return true;
    }
    return false;
  }
  canSee(player, flashlightOn) {
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    let range = 34 + 30 * this.aggression;
    if (flashlightOn) range *= 1.8;
    if (player.sprinting) range *= 1.15;
    if (d > range) return false;
    // field of view ~200°, but always notices within 9 m
    const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.heading));
    if (d > 9 && ang > 1.75) return false;
    const eyeY = this.pos.y + this.height * 0.9;
    return !this.ctx.col.blocked(this.pos.x, this.pos.z, player.pos.x, player.pos.z, OPAQUE);
  }
  hears(player) {
    const d = this.pos.distanceTo(player.pos);
    return d < 6 + player.noise * 42;
  }
  setState(s) { if (this.state !== s) { this.state = s; this.stateT = 0; this.path = null; } }
  moveToward(tx, tz, speed, dt) {
    const nav = this.ctx.nav;
    this.pathT -= dt;
    let gx = tx, gz = tz;
    if (!nav.clear(this.pos.x, this.pos.z, tx, tz)) {
      if (!this.path || this.pathT <= 0) { this.path = nav.find(this.pos.x, this.pos.z, tx, tz, 30000); this.pathI = 1; this.pathT = 0.8; }
      if (this.path && this.pathI < this.path.length) {
        const [px, pz] = this.path[this.pathI];
        if (Math.hypot(px - this.pos.x, pz - this.pos.z) < 2) this.pathI++;
        gx = px; gz = pz;
      }
    } else this.path = null;
    const dx = gx - this.pos.x, dz = gz - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const want = Math.atan2(dx, dz);
      this.heading += clamp(wrapAngle(want - this.heading), -3.5 * dt, 3.5 * dt);
      this.speed = damp(this.speed, speed, 3, dt);
      const step = Math.min(d, this.speed * dt);
      this.pos.x += Math.sin(this.heading) * step; this.pos.z += Math.cos(this.heading) * step;
    } else this.speed = damp(this.speed, 0, 5, dt);
  }
  update(dt, t, player, game) {
    this.mat.userData.u.uTime.value = t;
    this.fade = damp(this.fade, this.fadeTarget, 2.5, dt);
    this.mat.userData.u.uFade.value = this.fade;
    this.root.visible = this.fade > 0.01;
    if (this.state === 'dormant') return;
    this.stateT += dt;
    this.spotCooldown -= dt;
    const flash = game.flashlightOn;
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    // meditation hides you, but not from a chaser already close behind you, nor from
    // something that blunders within arm's reach while it searches
    const hideR = this.state === 'chase' ? 11 : 4;
    const sees = !game.safe && !(game.meditating && dist > hideR) && this.canSee(player, flash && !game.meditating);
    this.seesPlayer = sees;
    if (sees) { this.lastKnown.copy(player.pos); this.lostT = 0; }
    else this.lostT += dt;

    switch (this.state) {
      case 'stalk': {
        // circle at a distance, drift closer with aggression; reveal itself now and then
        this.fadeTarget = 1;
        const want = 38 - this.aggression * 18;
        const ang = Math.atan2(this.pos.x - player.pos.x, this.pos.z - player.pos.z) + dt * 0.08;
        const tx = player.pos.x + Math.sin(ang) * want, tz = player.pos.z + Math.cos(ang) * want;
        this.moveToward(tx, tz, this.stalkSpeed, dt);
        if (sees && (dist < 26 || this.r() < dt * this.aggression * 0.5)) { this.setState('notice'); }
        else if (!game.meditating && this.hears(player) && this.r() < dt * (0.5 + this.aggression)) { this.lastKnown.copy(player.pos); this.setState('search'); }
        if (dist > 200) this.relocate(player, null, 70, 110);
        break;
      }
      case 'notice': {
        // freeze, stare, whistle — then charge
        this.fadeTarget = 1;
        this.speed = damp(this.speed, 0, 6, dt);
        const want = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
        this.heading += clamp(wrapAngle(want - this.heading), -2 * dt, 2 * dt);
        if (this.stateT < dt * 1.5) this.audio?.whistle(this);
        if (this.stateT > 1.6 - this.aggression * 0.8) this.setState('chase');
        break;
      }
      case 'chase': {
        this.fadeTarget = 1;
        const sp = this.chaseSpeed * (dist < 12 ? 1.08 : 1) * (game.inLight ? 0.92 : 1);
        this.moveToward(this.lastKnown.x, this.lastKnown.z, sp, dt);
        if (!sees && this.lostT > 3.5 + this.aggression * 2) this.setState('search');
        if (game.meditating && !sees) this.setState('search');
        break;
      }
      case 'search': {
        this.fadeTarget = 1;
        if (!this.searchPt || this.stateT < dt * 1.5 || Math.hypot(this.searchPt[0] - this.pos.x, this.searchPt[1] - this.pos.z) < 2) {
          const a = this.r() * Math.PI * 2, rr = (game.meditating ? 9 : 6) + this.r() * 18;
          this.searchPt = [this.lastKnown.x + Math.sin(a) * rr, this.lastKnown.z + Math.cos(a) * rr];
        }
        this.moveToward(this.searchPt[0], this.searchPt[1], this.stalkSpeed * 1.4, dt);
        if (sees) this.setState(dist < 20 ? 'chase' : 'notice');
        else if (!game.meditating && this.hears(player)) this.lastKnown.copy(player.pos);
        if (this.stateT > 14 + this.aggression * 6) { this.setState('vanish'); }
        break;
      }
      case 'vanish': {
        this.fadeTarget = 0;
        this.speed = damp(this.speed, 0, 3, dt);
        if (this.fade < 0.03) { this.relocate(player, null, 80, 130); this.setState('stalk'); }
        break;
      }
      case 'procession': {
        // follows the player at a set distance during the circumambulation
        this.fadeTarget = 1;
        const P = this.procession;
        const ang = P.angle() - P.lag;
        const r = P.radius;
        const tx = Math.cos(ang) * r, tz = Math.sin(ang) * r;
        const d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
        this.moveToward(tx, tz, Math.min(9, 1.5 + d * 1.2), dt);
        break;
      }
      case 'kneel': {
        this.fadeTarget = 1; this.speed = damp(this.speed, 0, 3, dt);
        const want = Math.atan2(-this.pos.x, -this.pos.z);
        this.heading += clamp(wrapAngle(want - this.heading), -1 * dt, 1 * dt);
        break;
      }
      case 'release': {
        this.fadeTarget = 0; this.speed = 0;
        this.pos.y += dt * 1.5;
        break;
      }
      case 'scripted': {
        this.fadeTarget = this.scriptFade ?? 1;
        if (this.scriptLook) { const want = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z); this.heading += clamp(wrapAngle(want - this.heading), -1.5 * dt, 1.5 * dt); }
        if (this.scriptTarget) this.moveToward(this.scriptTarget[0], this.scriptTarget[1], this.scriptSpeed || 2, dt); else this.speed = damp(this.speed, 0, 4, dt);
        break;
      }
    }
    if (this.state !== 'release') this.pos.y = damp(this.pos.y, this.ctx.col.floorAt(this.pos.x, this.pos.z), 6, dt);
    // presence: lamps die around it
    if (this.fade > 0.5 && (this.state === 'chase' || this.state === 'notice')) game.lamps.killNear(this.pos.x, this.pos.z, 18);
    this.animate(dt, t, player);
    // audio
    if (this.audio) this.audio.updatePreta(this, dist);
  }
  animate(dt, t, player) {
    const sp = this.speed;
    this.walkPhase += dt * (0.6 + sp * 0.55) / this.scale;
    const ph = this.walkPhase;
    const stride = clamp(sp / 4, 0, 1);
    const chasing = this.state === 'chase';
    this.root.position.set(this.pos.x, this.pos.y + Math.abs(Math.sin(ph)) * 0.12 * stride * this.scale, this.pos.z);
    this.root.rotation.y = this.heading;
    this.legs.forEach(({ hip, knee }, i) => {
      const s = i ? Math.PI : 0;
      hip.rotation.x = Math.sin(ph + s) * 0.55 * stride;
      knee.rotation.x = Math.max(0, -Math.sin(ph + s + 0.9)) * 0.9 * stride + 0.05;
    });
    const kneel = this.state === 'kneel';
    this.spine.rotation.x = (chasing ? 0.55 : 0.2) + Math.sin(ph * 2) * 0.03 + (kneel ? 0.4 : 0);
    this.twitch -= dt;
    if (this.twitch < -this.r() * 6) this.twitch = 0.25;
    const tw = this.twitch > 0 ? Math.sin(t * 60) * 0.25 : 0;
    // head looks at the player
    const want = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.heading;
    this.neck.rotation.y = clamp(wrapAngle(want), -1.0, 1.0) * 0.8;
    this.neck.rotation.x = 0.35 + (chasing ? -0.5 : 0) + tw;
    this.head.rotation.z = Math.sin(t * 0.7) * 0.15 + tw * 0.5;
    this.arms.forEach(({ sh, el, s }, i) => {
      const swing = Math.sin(ph + (i ? 0 : Math.PI)) * 0.35 * stride;
      sh.rotation.x = chasing ? -1.15 + swing * 0.4 : swing + 0.05;
      sh.rotation.z = s * (0.12 + Math.sin(t * 1.3 + i) * 0.03);
      el.rotation.x = chasing ? -0.35 : -0.15 - Math.abs(swing) * 0.3;
    });
    const glow = this.state === 'chase' || this.state === 'notice' ? 1.6 : 0.5;
    this.eyeMat.color.setRGB(0.5 * glow, 0.45 * glow, 0.38 * glow);
  }
}

// ---------------- สัมภเวสี: watchers in white ----------------
export class Spirits {
  constructor(ctx, T, spots) {
    this.ctx = ctx;
    const robe = new THREE.LatheGeometry([[0.01, 0], [0.34, 0], [0.3, 0.5], [0.25, 1.0], [0.22, 1.35], [0.15, 1.45], [0.06, 1.5], [0.01, 1.52]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
    const head = new THREE.SphereGeometry(0.11, 10, 8).translate(0, 1.64, 0);
    const g = merge([robe, head]);
    this.mats = [];
    this.list = spots.map((s, i) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.78, 0.82), transparent: true, opacity: 0, depthWrite: false, fog: true });
      const o = new THREE.Mesh(s.sit ? merge([new THREE.SphereGeometry(0.4, 10, 6).scale(1, 0.4, 0.8).translate(0, 0.15, 0), new THREE.LatheGeometry([[0.01, 0], [0.26, 0], [0.22, 0.5], [0.12, 0.66], [0.01, 0.68]].map(([a, b]) => new THREE.Vector2(a, b)), 10).translate(0, 0.2, 0), new THREE.SphereGeometry(0.1, 8, 6).translate(0, 0.98, 0)]) : g, m);
      o.position.set(s.x, ctx.col.floorAt(s.x, s.z), s.z);
      o.rotation.y = s.face ?? 0;
      o.visible = false;
      ctx.scene.add(o);
      return { ...s, o, m, a: 0, gone: false, lit: 0, phase: i * 1.7 };
    });
  }
  update(dt, t, player, cam, flashOn, phaseOK) {
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    for (const s of this.list) {
      if (s.gone || !phaseOK(s)) { s.a = damp(s.a, 0, 3, dt); }
      else {
        const dx = s.x - player.pos.x, dz = s.z - player.pos.z, d = Math.hypot(dx, dz);
        let target = d < (s.near ?? 16) ? 0 : d < (s.far ?? 95) ? 1 : 0;
        // the flashlight makes them vanish
        const dot = (dx * fwd.x + dz * fwd.z) / Math.max(d, 0.01);
        if (flashOn && dot > 0.94 && d < 60) { s.lit += dt; if (s.lit > 0.5) { s.gone = true; s.respawnT = 25; } }
        if (d < (s.near ?? 16) && s.a > 0.2) { s.gone = true; s.respawnT = 40; }
        s.a = damp(s.a, target * (0.55 + 0.1 * Math.sin(t * 3 + s.phase)), 2.5, dt);
      }
      if (s.gone) { s.respawnT -= dt; if (s.respawnT < 0 && Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > 60) { s.gone = false; s.lit = 0; } }
      s.m.opacity = s.a;
      s.o.visible = s.a > 0.01;
    }
  }
}

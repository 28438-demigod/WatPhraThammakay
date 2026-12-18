// First-person walker: capsule vs 2D collision world, stamina, head bob, footsteps.
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { M } from './world/mask.js';

export class Player {
  constructor(ctx, input) {
    this.ctx = ctx; this.input = input;
    this.pos = new THREE.Vector3();
    this.y = 0; this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.vx = 0; this.vz = 0;
    this.radius = 0.38; this.eye = 1.62;
    this.stamina = 1; this.exhausted = false; this.sprinting = false; this.restT = 0;
    this.noise = 0; this.bobPhase = 0; this.bobAmp = 0; this.stepAcc = 0;
    this.frozen = false; this.speedMul = 1;
    this.onStep = null;
    this.moved = 0;
  }
  place(x, z, yaw = 0) { this.pos.set(x, 0, z); this.y = this.ctx.col.floorAt(x, z); this.yaw = yaw; this.pitch = 0; this.vx = this.vz = 0; }
  surface() {
    const m = this.ctx.mask.get(this.pos.x, this.pos.z);
    if (Math.hypot(this.pos.x, this.pos.z) < 124) return 'stone';
    if (this.y > 0.2) return 'tile';
    if (m & M.PLAZA) return 'stone';
    if (m & (M.ROAD | M.PAVED)) return 'concrete';
    return 'grass';
  }
  update(dt) {
    const inp = this.input;
    const [dx, dy] = inp.look();
    this.yaw -= dx * 0.0022; this.pitch = clamp(this.pitch - dy * 0.0022, -1.45, 1.45);
    let [ax, ay] = this.frozen ? [0, 0] : inp.axis();
    const want = !this.frozen && inp.down('ShiftLeft', 'ShiftRight', 'Sprint') && ay > 0.3 && !this.exhausted;
    this.sprinting = want && this.stamina > 0;
    const base = 4.0 * this.speedMul, run = 7.4 * this.speedMul;
    let speed = this.sprinting ? run : base;
    if (ay < 0) speed *= 0.7;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const fx = -sy, fz = -cy, rx = cy, rz = -sy;
    const tx = (rx * ax + fx * ay) * speed, tz = (rz * ax + fz * ay) * speed;
    this.vx = damp(this.vx, tx, 9, dt); this.vz = damp(this.vz, tz, 9, dt);
    // move in substeps against the collision world
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.2));
    const ox = this.pos.x, oz = this.pos.z;
    for (let i = 0; i < steps; i++) {
      this.pos.x += (this.vx * dt) / steps; this.pos.z += (this.vz * dt) / steps;
      this.ctx.col.resolve(this.pos, this.radius);
    }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    this.moved = moved;
    const floor = this.ctx.col.floorAt(this.pos.x, this.pos.z);
    this.y = floor > this.y ? damp(this.y, floor, 14, dt) : damp(this.y, floor, 20, dt);
    // stamina
    if (this.sprinting && moved > 0.001) { this.stamina -= dt / 9; this.restT = 0; if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; } }
    else { this.restT += dt; if (this.restT > 0.8) this.stamina = Math.min(1, this.stamina + dt / 7); }
    if (this.exhausted && this.stamina > 0.35) this.exhausted = false;
    // head bob + footsteps
    const sp = moved / Math.max(dt, 1e-4);
    this.bobAmp = damp(this.bobAmp, clamp(sp / 7, 0, 1), 8, dt);
    // at explore speeds the stride lengthens instead of the steps turning into a drum roll
    const fast = Math.max(1, this.speedMul);
    this.bobPhase += (sp / fast) * dt * 1.15;
    this.stepAcc += moved;
    const stride = (this.sprinting ? 1.9 : 1.4) * fast;
    if (this.stepAcc > stride) { this.stepAcc = 0; this.onStep && this.onStep(this.surface(), this.sprinting); }
    const n = sp < 0.3 ? 0 : this.sprinting ? 1 : 0.3;
    this.noise = damp(this.noise, n, 4, dt);
    this.roll = damp(this.roll, -ax * 0.012 * (this.sprinting ? 2 : 1), 6, dt);
  }
  forward(v = new THREE.Vector3()) { return v.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  applyCamera(cam, extraShake = 0) {
    const b = this.bobAmp;
    const bobY = Math.sin(this.bobPhase * 2) * 0.045 * b, bobX = Math.cos(this.bobPhase) * 0.03 * b;
    const sh = extraShake;
    cam.position.set(this.pos.x + Math.cos(this.yaw) * bobX + (Math.random() - 0.5) * sh, this.y + this.eye + bobY + (Math.random() - 0.5) * sh, this.pos.z - Math.sin(this.yaw) * bobX);
    cam.rotation.set(this.pitch + (Math.random() - 0.5) * sh * 0.3, this.yaw, this.roll, 'YXZ');
  }
}

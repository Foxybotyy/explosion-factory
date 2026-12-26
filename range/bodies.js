import * as T from 'three';

const M = new T.Matrix4(), Q = new T.Quaternion(), A = new T.Vector3(), B = new T.Vector3(), S = new T.Vector3(1, 1, 1);
const down = new T.Vector3(0, -1, 0);

export class Bodies {
  constructor() {
    this.list = [];
    this.pending = [];
    this.cells = new Map();
  }
  add(body) {
    const b = {
      position: new T.Vector3(), quaternion: new T.Quaternion(), velocity: new T.Vector3(), spin: new T.Vector3(),
      half: new T.Vector3(0.1, 0.1, 0.1), mass: 1, bounce: 0.24, awake: false, idle: 0, round: false, onHit: null, resist: 0, floor: 0, ...body
    };
    b.home = [b.position.clone(), b.quaternion.clone()];
    b.radius = b.radius ?? 0.82 * Math.cbrt(b.half.x * b.half.y * b.half.z);
    this.list.push(b);
    this.write(b);
    return b;
  }
  write(b) {
    if (b.mesh.isInstancedMesh) {
      b.mesh.setMatrixAt(b.index, M.compose(b.position, b.quaternion, S));
      b.mesh.instanceMatrix.needsUpdate = true;
    } else {
      b.mesh.position.copy(b.position);
      b.mesh.quaternion.copy(b.quaternion);
    }
  }
  wake(b) {
    b.awake = true;
    b.idle = 0;
  }
  blast(x, y, z, force, reach) {
    this.pending.push({ at: new T.Vector3(x, y, z), force, reach, front: 0 });
  }
  hit(b, wave, distance) {
    const push = wave.force * Math.exp(-2.1 * distance / wave.reach) / (0.55 + 0.16 * distance);
    if (push < 0.16 + b.resist) return;
    if (b.onHit?.(push, wave) === false) return;
    const area = Math.cbrt(b.half.x * b.half.y * b.half.z) ** 2;
    const v = push * 5.2 * area / b.mass;
    A.copy(b.position).sub(wave.at).normalize();
    A.y = Math.max(A.y, 0.1) + 0.34 + 0.3 * Math.random();
    b.velocity.addScaledVector(A, Math.min(26, v) * (0.72 + 0.56 * Math.random()));
    b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(Math.min(26, 2.6 * v / (0.2 + b.radius)));
    this.wake(b);
  }
  step(dt) {
    for (const wave of this.pending) {
      const last = wave.front;
      wave.front += 170 * dt;
      for (const b of this.list) {
        if (b.gone) continue;
        const d = b.position.distanceTo(wave.at);
        if (d >= last && d < wave.front && d < wave.reach * 2.4) this.hit(b, wave, d);
      }
    }
    this.pending = this.pending.filter(w => w.front < w.reach * 2.4);
    this.cells.clear();
    let moving = 0;
    const size = 0.8, key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
    for (const b of this.list) {
      if (b.gone) continue;
      if (b.awake) moving++;
      const k = key(Math.floor(b.position.x / size), Math.floor(b.position.y / size), Math.floor(b.position.z / size));
      const cell = this.cells.get(k);
      if (cell) cell.push(b); else this.cells.set(k, [b]);
    }
    if (!moving) return;
    for (const b of this.list) {
      if (!b.awake || b.gone) continue;
      const { position: p, velocity: v, spin: w } = b;
      const wet = p.y < -0.16 && b.floor < -1;
      v.y -= (wet ? 2.2 : 9.81) * dt;
      v.multiplyScalar(Math.exp(-(wet ? 2.6 : 0.09) * dt));
      p.addScaledVector(v, dt);
      const rate = w.length();
      if (rate > 0.001) b.quaternion.premultiply(Q.setFromAxisAngle(A.copy(w).divideScalar(rate), rate * dt)).normalize();
      b.floor = this.floorAt ? this.floorAt(p.x, p.z) : 0;
      const cx = Math.floor(p.x / size), cy = Math.floor(p.y / size), cz = Math.floor(p.z / size);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
        const cell = this.cells.get(key(cx + i, cy + j, cz + k));
        if (cell) for (const o of cell) {
          if (o === b) continue;
          A.copy(p).sub(o.position);
          const reach = b.radius + o.radius, d2 = A.lengthSq();
          if (d2 > reach * reach || d2 < 1e-8) continue;
          const d = Math.sqrt(d2);
          A.divideScalar(d);
          const share = o.mass / (o.mass + b.mass);
          p.addScaledVector(A, (reach - d) * 0.35 * share);
          const closing = B.copy(v).sub(o.velocity).dot(A);
          if (closing < 0) {
            v.addScaledVector(A, -closing * 1.18 * share);
            if (-closing > 0.9) {
              o.velocity.addScaledVector(A, closing * 0.9 * (1 - share));
              if (!o.awake) o.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(-closing);
              this.wake(o);
            }
          }
        }
      }
      const e = M.makeRotationFromQuaternion(b.quaternion).elements, h = b.half;
      const sink = b.round
        ? Math.abs(e[5]) * h.y + Math.sqrt(Math.max(0, 1 - e[5] * e[5])) * h.x
        : Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z;
      if (p.y - sink < b.floor) {
        p.y = b.floor + sink;
        const fall = -v.y;
        if (fall > 0) v.y = fall > 0.7 ? fall * b.bounce : 0;
        const grip = Math.exp(-(b.round && Math.abs(e[5]) < 0.3 ? 0.9 : 6.5) * dt);
        v.x *= grip; v.z *= grip;
        if (b.round && Math.abs(e[5]) < 0.3) w.set(v.z / h.x, 0, -v.x / h.x);
        else {
          w.multiplyScalar(Math.exp(-7.5 * dt));
          let best = 0;
          for (let axis = 0; axis < 3; axis++) {
            const y = e[axis * 4 + 1], flat = Math.abs(y) * (1.25 - h.getComponent(axis) / Math.max(h.x, h.y, h.z));
            if (flat > best) { best = flat; A.set(e[axis * 4], y, e[axis * 4 + 2]).multiplyScalar(-Math.sign(y)); }
          }
          b.quaternion.premultiply(Q.setFromUnitVectors(A.normalize(), down).slerp(B4, 1 - Math.min(1, 8 * dt))).normalize();
        }
        b.idle = v.lengthSq() < 0.012 && w.lengthSq() < 0.05 ? b.idle + dt : 0;
        if (b.idle > 0.45) { b.awake = false; v.set(0, 0, 0); w.set(0, 0, 0); }
      }
      this.write(b);
    }
  }
  settleAbove(test) {
    for (const b of this.list) if (!b.awake && !b.gone && test(b)) this.wake(b);
  }
  reset() {
    this.pending = [];
    for (const b of this.list) {
      b.position.copy(b.home[0]);
      b.quaternion.copy(b.home[1]);
      b.velocity.set(0, 0, 0);
      b.spin.set(0, 0, 0);
      b.awake = false;
      this.write(b);
    }
  }
}
const B4 = new T.Quaternion();

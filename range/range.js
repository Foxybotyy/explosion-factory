import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { create, catalog, qualities } from '../engine/effect.js';
import { CinderStage } from '../engine/stage.js';
import { Sky, times } from './sky.js';
import { Ground, surfaceAt, heightAt, pool } from './ground.js';
import { Bodies } from './bodies.js';
import { looks, bevel, drum, shards, stone, sign, grass, rainfall, random } from './props.js';

export const steady = new Set(['Campfire', 'Candle', 'Wildfire', 'Afterburner', 'Spectral']);
export const punch = {
  HighExplosive: [15, 11, 2.7], Explosion: [7, 7, 1.7], FuelTanker: [11, 10, 2.8], VehicleExplosion: [8, 8, 2.1],
  MeteorImpact: [17, 13, 2.6], Nuclear: [26, 30, 5.5], Lightning: [2.4, 2.6, 0.9], FireTornado: [0, 0, 1.7],
  Campfire: [0, 0, 0.8], Candle: [0, 0, 0], Wildfire: [0, 0, 2.6], Afterburner: [0, 0, 0], Spectral: [0, 0, 0]
};
export const views = {
  Wide: [[7.5, 4.2, 17], [0, 1.9, 0]], Close: [[2.8, 1.5, 7.6], [0, 1.2, 0]], Low: [[-4.4, 0.42, 10.5], [0, 2.2, 0]],
  Side: [[14.5, 2.4, 0.6], [0, 2, 0]], Above: [[0.4, 21, 9], [0, 0, 0]], Far: [[17, 5.6, 42], [0, 5, 0]]
};
const lowered = new T.Color();

export class Range {
  constructor(canvas, { blades = 26000 } = {}) {
    this.renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(42, 1, 0.05, 900);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, maxDistance: 90, minDistance: 1.2, maxPolarAngle: 1.56, screenSpacePanning: false });
    this.stage = new CinderStage(this.renderer, this.scene, this.camera);
    this.stage.samples = 4;
    this.sky = new Sky(this.renderer, this.scene);
    this.ground = new Ground();
    this.scene.add(this.ground.root);
    this.grass = grass(this.ground.uniforms, blades);
    this.scene.add(this.grass);
    this.shower = rainfall();
    this.scene.add(this.shower.mesh);
    this.bodies = new Bodies();
    this.bodies.floorAt = (x, z) => x > pool.x0 && x < pool.x1 && z > pool.z0 && z < pool.z1 ? -2.5 : heightAt(x, z);
    this.lamps = Array.from({ length: 4 }, () => {
      const l = new T.PointLight(0xffffff, 0, 60, 2);
      this.scene.add(l);
      return l;
    });
    this.active = [];
    this.spare = new Map();
    this.wind = 0.3;
    this.rain = 0;
    this.clock = 0;
    this.targets = new T.Group();
    this.scene.add(this.targets);
    this.furnish();
    this.setTime('Noon');
    this.view('Wide');
  }
  mesh(geometry, material, parent = this.targets) {
    const m = new T.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  furnish() {
    const wood = looks.wood(), concrete = looks.concrete(), steel = looks.steel();
    const size = new T.Vector3(0.42, 0.14, 0.2), wall = [];
    const rows = 15, cols = 9;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) wall.push([-7.4 + (i - (cols - 1) / 2) * 0.432 + (j % 2 ? 0.216 : 0), 0.072 + j * 0.146, -5.2]);
    const bricks = new T.InstancedMesh(bevel(size.x, size.y, size.z, 0.012), looks.brick(), wall.length);
    bricks.castShadow = bricks.receiveShadow = true;
    bricks.frustumCulled = false;
    this.targets.add(bricks);
    this.wall = wall.map(([x, y, z], index) => this.bodies.add({ mesh: bricks, index, position: new T.Vector3(x, y, z), half: size.clone().multiplyScalar(0.5), radius: 0.1, mass: 0.032, bounce: 0.18, resist: 0.32 }));
    const box = bevel(0.78, 0.78, 0.78, 0.018);
    for (const [x, y, z, a] of [[5.2, 0, -4.8, 0.1], [6.1, 0, -5.2, -0.22], [5.6, 0.78, -5, 0.35], [7.4, 0, -3.4, 0.6], [6.95, 0, -5.8, 0.05]])
      this.bodies.add({ mesh: this.mesh(box, wood), position: new T.Vector3(x, y + 0.39, z), quaternion: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), half: new T.Vector3(0.39, 0.39, 0.39), mass: 0.2, bounce: 0.22 });
    const barrel = drum();
    this.barrels = [[-4.2, 6.2, 0x7c1c12], [-4.9, 6.6, 0x7c1c12], [-4.3, 7, 0x7c1c12], [8, 5.4, 0x1c3d52], [8.7, 5.9, 0x1c3d52]].map(([x, z, tint]) => {
      const fuel = tint === 0x7c1c12, b = this.bodies.add({ mesh: this.mesh(barrel, looks.drum(tint)), position: new T.Vector3(x, 0.44, z), half: new T.Vector3(0.29, 0.44, 0.29), radius: 0.3, mass: 0.17, round: true, bounce: 0.32 });
      if (fuel) b.onHit = push => {
        if (push < 0.75 || b.spent) return true;
        b.spent = true;
        this.later(0.12 + 0.35 * random(), () => this.fire('Explosion', b.position.x, b.position.z, { size: 0.55 }));
        return true;
      };
      return b;
    });
    for (const [x, z, a] of [[-9.4, 2, 1.4], [-9.6, -0.4, 1.62], [9.8, 0.4, 1.5]]) {
      const shape = new T.Shape([[-0.32, 0], [0.32, 0], [0.32, 0.09], [0.14, 0.3], [0.09, 0.86], [-0.09, 0.86], [-0.14, 0.3], [-0.32, 0.09]].map(p => new T.Vector2(...p)));
      const g = new T.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(0, -0.43, -1);
      this.bodies.add({ mesh: this.mesh(g, concrete), position: new T.Vector3(x, 0.43, z), quaternion: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a + Math.PI / 2), half: new T.Vector3(0.32, 0.43, 1), radius: 0.4, mass: 1.6, resist: 0.4 });
    }
    const glass = new T.MeshPhysicalMaterial({ color: 0xd5e5df, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.23, side: T.DoubleSide, envMapIntensity: 2.2 });
    const frame = new T.Group();
    for (const [x, y, w, h] of [[-1.05, 1.1, 0.09, 2.2], [1.05, 1.1, 0.09, 2.2], [0, 2.2, 2.19, 0.09], [0, 0.3, 2.19, 0.09]]) this.mesh(new T.BoxGeometry(w, h, 0.09), steel, frame).position.set(x, y, 0);
    frame.position.set(1.2, 0, -7.4);
    this.targets.add(frame);
    this.panes = shards(2.02, 1.82, 110).map(s => {
      const m = this.mesh(s.geometry, glass);
      m.castShadow = false;
      return this.bodies.add({ mesh: m, position: new T.Vector3(1.2 + s.x, 1.25 + s.y, -7.4), half: new T.Vector3(0.09, 0.09, 0.006), radius: 0.035, mass: 0.02, bounce: 0.12, resist: 0.1 });
    });
    for (const [text, x, z] of [['5', 5, 1.2], ['10', 10, 1.9], ['20', 14.6, 13.7], ['40', 25, 31.2]]) {
      const post = new T.Group();
      this.mesh(new T.CylinderGeometry(0.025, 0.025, 0.9, 12), steel, post).position.y = 0.45;
      const plate = this.mesh(new T.BoxGeometry(0.46, 0.29, 0.02), [steel, steel, steel, steel, sign(text), steel], post);
      plate.position.set(0, 0.9, 0.03);
      post.position.set(x, 0, z);
      post.lookAt(x + 0.2, 0, z + 10);
      this.scene.add(post);
    }
    const roof = this.roof = new T.Group();
    const metal = looks.steel();
    this.mesh(new T.BoxGeometry(6, 0.16, 5), concrete, roof).position.set(0, 3.2, 0);
    for (const x of [-2.8, 2.8]) for (const z of [-2.3, 2.3]) this.mesh(new T.BoxGeometry(0.2, 3.12, 0.2), metal, roof).position.set(x, 1.56, z);
    this.mesh(new T.BoxGeometry(6, 3.12, 0.18), concrete, roof).position.set(0, 1.56, -2.4);
    roof.position.set(-5.5, 0, -27);
    this.scene.add(roof);
    roof.updateMatrixWorld(true);
    this.solids = [roof.children[0], roof.children.at(-1)].map(m => new T.Box3().setFromObject(m));
    this.wallBox = new T.Box3();
    this.stage.obstacles = [];
  }
  holder(name) {
    const g = new T.Group();
    if (name === 'Campfire') {
      const bark = looks.bark(), rock = looks.concrete();
      for (const [x, z, a, tilt, l] of [[-0.12, 0.05, 0.4, 0.22, 1.25], [0.14, -0.05, -0.75, 0.25, 1.2], [0, 0.12, 1.55, 0.18, 1.1], [0.05, -0.16, 2.5, 0.3, 1]]) {
        const m = this.mesh(new T.CylinderGeometry(0.095, 0.115, l, 14, 6), bark, g);
        m.position.set(x, 0.15, z);
        m.rotation.set(Math.PI / 2 - tilt, 0, a, 'YXZ');
        m.rotation.y = a;
      }
      for (let i = 0; i < 13; i++) {
        const a = i / 13 * 6.283 + 0.2 * random(), m = this.mesh(stone(0.14 + 0.07 * random()), rock, g);
        m.position.set(Math.cos(a) * 0.86, 0.07, Math.sin(a) * 0.86);
        m.rotation.y = random() * 6;
      }
    } else if (name === 'Candle') {
      const wax = this.mesh(new T.LatheGeometry([[0, 0], [0.27, 0], [0.275, 0.5], [0.268, 0.86], [0.245, 0.885], [0.2, 0.86], [0, 0.845]].map(p => new T.Vector2(...p)), 40), looks.wax(), g);
      wax.position.y = 0;
      const wick = this.mesh(new T.CylinderGeometry(0.009, 0.012, 0.12, 8), new T.MeshStandardMaterial({ color: 0x0b0908, roughness: 1 }), g);
      wick.position.y = 0.9;
      g.userData.lift = 0.875;
    } else if (name === 'Spectral') {
      const bowl = this.mesh(new T.LatheGeometry([[0, 0], [0.42, 0], [0.45, 0.06], [0.2, 0.14], [0.14, 0.42], [0.2, 0.52], [0.7, 0.74], [0.82, 0.92], [0.78, 0.94], [0.62, 0.8], [0, 0.72]].map(p => new T.Vector2(...p)), 56), looks.drum(0x2c3328), g);
      bowl.position.y = 0;
      g.userData.lift = 0.76;
    } else if (name === 'Afterburner') {
      const steel = looks.steel();
      for (const x of [0.75, 1.9]) for (const z of [-0.42, 0.42]) {
        const leg = this.mesh(new T.BoxGeometry(0.11, 1.1, 0.11), steel, g);
        leg.position.set(x, 0.55, z);
      }
      for (const z of [-0.42, 0.42]) this.mesh(new T.BoxGeometry(1.6, 0.12, 0.16), steel, g).position.set(1.32, 0.06, z);
      for (const x of [0.75, 1.9]) this.mesh(new T.BoxGeometry(0.12, 0.12, 1), steel, g).position.set(x, 1.04, 0);
      g.userData.lift = 1.42;
    }
    return g;
  }
  later(delay, run) {
    (this.queue ??= []).push({ at: this.clock + delay, run });
  }
  make(name) {
    const e = create(name);
    e.holder = this.holder(name);
    e.lights = [];
    e.traverse(o => { if (o.isLight) { o.layers.set(31); e.lights.push(o); } });
    e.traverse(o => { if (o.isMesh && o.material?.isMeshStandardMaterial) o.castShadow = o.receiveShadow = true; });
    e.addEventListener('impact', event => this.impact(e, event.point));
    this.scene.add(e.holder, e);
    this.stage.add(e);
    return e;
  }
  async prepare(name) {
    this.ready ??= new Map();
    if (!this.ready.has(name)) this.ready.set(name, (async () => {
      const e = this.make(name);
      e.visible = e.holder.visible = false;
      await this.stage.prepare(e);
      await this.stage.prepare(e.holder);
      const list = this.spare.get(name) ?? [];
      this.spare.set(name, list);
      list.push(e);
    })());
    await this.ready.get(name);
    this.loaded ??= new Set();
    this.loaded.add(name);
  }
  fire(name, x = 0, z = 0, settings = {}) {
    const list = this.spare.get(name) ?? [];
    this.spare.set(name, list);
    if (steady.has(name) || name === 'FireTornado') for (const old of this.active.filter(e => e.preset === name)) this.retire(old);
    if (this.active.length > 4) this.retire(this.active.find(e => !steady.has(e.preset)) ?? this.active[0]);
    const e = list.pop() ?? this.make(name), lift = e.holder.userData.lift ?? 0;
    const surface = surfaceAt(x, z), y = heightAt(x, z);
    e.spot = { x, z, surface };
    e.position.set(x, y + lift, z);
    e.holder.position.set(x, y, z);
    e.holder.visible = e.visible = true;
    e.setQuality(this.quality ?? 'auto');
    e.configure({ ...this.settings, ...settings, wind: this.wind, rain: this.rain, loop: steady.has(name), surface: surface === 'concrete' && this.rain > 0.3 ? 'wet' : surface, shake: this.shake ?? 0.6 });
    this.active.push(e);
    this.setup?.(e);
    if (this.sound) e.enableSound(true, this.camera);
    e.play();
    return e;
  }
  impact(e, point) {
    const [force, reach, burn] = punch[e.preset], size = e.settings.size, k = e.settings.power;
    if (force) this.bodies.blast(point.x, 0.3 * size, point.z, force * k * size ** 0.7, reach * size);
    if (burn) this.ground.mark(point.x, point.z, burn * size, e.preset === 'Wildfire' ? 0.9 : 1);
  }
  retire(e) {
    const i = this.active.indexOf(e);
    if (i < 0) return;
    this.active.splice(i, 1);
    e.stop();
    e.visible = e.holder.visible = false;
    this.spare.get(e.preset).push(e);
  }
  clear() {
    for (const e of [...this.active]) this.retire(e);
    this.queue = [];
    this.ground.clear();
    this.bodies.reset();
    for (const b of this.barrels) b.spent = false;
    this.stage.resetHistory();
  }
  setTime(name) {
    this.sky.set(name);
    this.stage.exposure = this.sky.exposure;
    this.stage.resetHistory();
  }
  setWeather({ wind = this.wind, rain = this.rain } = {}) {
    this.wind = wind;
    this.rain = rain;
    this.ground.uniforms.wet.value = rain;
    this.ground.uniforms.flow.value = wind;
    for (const e of this.active) e.configure({ wind, rain });
  }
  view(name, around = { x: 0, z: 0 }) {
    const [eye, aim] = views[name];
    this.camera.position.set(eye[0] + around.x, eye[1], eye[2] + around.z);
    this.controls.target.set(aim[0] + around.x, aim[1], aim[2] + around.z);
    this.controls.update();
    this.stage.resetHistory();
  }
  size(w, h, scale = 1) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)), false);
    this.camera.aspect = w / h;
    this.camera.fov = Math.min(68, Math.max(42, 2 * T.MathUtils.radToDeg(Math.atan(0.52 / this.camera.aspect))));
    this.camera.updateProjectionMatrix();
    this.stage.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
  }
  update(dt) {
    this.clock += dt;
    this.ground.uniforms.time.value = this.clock;
    this.sky.update(this.clock);
    this.shower.uniforms.time.value = this.clock;
    const due = (this.queue ?? []).filter(q => q.at <= this.clock);
    if (due.length) {
      this.queue = this.queue.filter(q => q.at > this.clock);
      for (const q of due) q.run();
    }
    for (const e of [...this.active]) {
      e.update(dt, this.camera);
      if (!e.playing) this.retire(e);
    }
    const step = 1 / 90;
    this.lag = Math.min(0.1, (this.lag ?? 0) + dt);
    while (this.lag >= step) {
      this.bodies.step(step);
      this.lag -= step;
    }
    if (this.wall.some(b => b.awake)) this.bodies.settleAbove(b => b.mesh === this.wall[0].mesh && b.position.y > 0.1 && b.position.equals(b.home[0]) &&
      !this.wall.some(o => o !== b && !o.awake && o.position.y < b.position.y - 0.1 && o.position.y > b.position.y - 0.2 && Math.abs(o.position.x - b.position.x) < 0.3 && Math.abs(o.position.z - b.position.z) < 0.1));
  }
  solidsNow() {
    const list = this.stage.obstacles;
    list.length = 0;
    list.push(...this.solids);
    this.wallBox.makeEmpty();
    for (const b of this.wall) if (!b.awake && b.position.equals(b.home[0])) this.wallBox.expandByPoint(b.position);
    if (!this.wallBox.isEmpty()) list.push(this.wallBox.expandByScalar(0.1));
    for (const b of this.bodies.list) if (b.half.y > 0.3 && b.mesh.visible) list.push(b.mesh);
  }
  share() {
    const found = [];
    for (const e of this.active) {
      if (!e.visible) continue;
      for (const l of e.lights) {
        let on = l.intensity > 0.01;
        for (let o = l; on && o; o = o.parent) on = o.visible;
        if (on) found.push(l);
      }
    }
    found.sort((a, b) => b.intensity - a.intensity);
    this.lamps.forEach((lamp, i) => {
      const l = found[i];
      lamp.intensity = l ? l.intensity : 0;
      if (!l) return;
      l.updateWorldMatrix(true, false);
      lamp.position.setFromMatrixPosition(l.matrixWorld);
      lamp.position.y = Math.max(0.25, lamp.position.y);
      lamp.color.copy(l.color);
      lamp.distance = l.distance;
      lamp.decay = l.decay;
    });
  }
  render(dt = 1 / 60) {
    this.controls.update();
    this.camera.position.y = Math.max(heightAt(this.camera.position.x, this.camera.position.z) + 0.18, this.camera.position.y);
    this.share();
    this.solidsNow();
    Object.assign(this.shower.uniforms.amount, { value: this.rain });
    this.shower.uniforms.wind.value = this.wind;
    this.shower.uniforms.light.value.copy(this.scene.fog.color).multiplyScalar(1.25);
    this.shower.mesh.visible = this.rain > 0.02;
    this.stage.render(null, dt);
  }
}
export { catalog, qualities, times, surfaceAt };

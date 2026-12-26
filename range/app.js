import * as T from 'three';
import { Range, steady, times, views } from './range.js';
import { heightAt, surfaceAt } from './ground.js';
import { defaults } from '../engine/effect.js';

const $ = id => document.getElementById(id);
const labels = {
  HighExplosive: 'High explosive', FuelTanker: 'Fuel tanker', VehicleExplosion: 'Car explosion', Explosion: 'Fuel blast',
  MeteorImpact: 'Meteor impact', Nuclear: 'Mushroom cloud', Lightning: 'Lightning', FireTornado: 'Fire tornado',
  Wildfire: 'Wildfire', Campfire: 'Campfire', Candle: 'Candle', Afterburner: 'Afterburner', Spectral: 'Spectral flame'
};
const spots = { Wildfire: [32, 0], Lightning: [0, 0] };
const framing = { Campfire: 'Close', Candle: 'Close', Spectral: 'Close', Afterburner: 'Close' };
const sliders = {
  wind: ['Wind', -1, 1, 0.3], rain: ['Rain', 0, 1, 0], size: ['Size', 0.4, 2, 1], power: ['Fire', 0, 2, 1],
  smoke: ['Smoke', 0, 2, 1], shake: ['Camera shake', 0, 1.5, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 0.6]
};
const values = Object.fromEntries(Object.entries(sliders).map(([key, s]) => [key, s[3]]));
let range, chosen = 'FuelTanker', spot = { x: 0, z: 0 }, paused = false, speed = 1, last = 0, quiet = 0, resolution = 1, view = 'Wide', time = 'Noon';
const small = matchMedia('(max-width:760px),(max-height:520px)').matches;

function say(text, seconds = 4) {
  $('hint').textContent = text;
  $('hint').classList.remove('gone');
  clearTimeout(quiet);
  quiet = setTimeout(() => $('hint').classList.add('gone'), seconds * 1000);
}
function own() {
  return { size: values.size, power: values.power, smoke: values.smoke, flash: $('soft').checked ? 0.15 : 1, blur: $('soft').checked ? 0 : 0.13 };
}
async function fire(at = spot) {
  spot = at;
  const name = chosen;
  if (!range.loaded?.has(name)) {
    say(`Loading ${labels[name].toLowerCase()}`, 60);
    await range.prepare(name);
    if (name !== chosen) return;
    $('hint').classList.add('gone');
  }
  range.shake = $('soft').checked ? 0 : values.shake;
  range.fire(chosen, at.x, at.z, own());
  if (paused) pause(false);
}
function pause(value = !paused) {
  paused = value;
  $('pause').textContent = paused ? 'Play' : 'Pause';
  $('step').disabled = !paused;
  for (const e of range.active) {
    if (!range.sound) continue;
    if (paused) e.audio.stop();
    else e.audio.start(e.time);
  }
}
function look(name = view) {
  view = name;
  range.view(name, spot);
  press('views', name);
}
function press(group, name) {
  for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset.name === name);
}
function choose(name) {
  chosen = name;
  for (const b of $('list').children) {
    const on = b.dataset.name === name;
    b.setAttribute('aria-checked', on);
    b.tabIndex = on ? 0 : -1;
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  range.clear();
  const [x, z] = spots[name] ?? [0, 0];
  spot = { x, z };
  look(framing[name] ?? 'Wide');
  document.body.classList.remove('open');
  fire();
}
function setTime(name) {
  time = name;
  range.setTime(name);
  press('times', name);
}
function show(key) {
  $(key).value = values[key];
  $(key + 'Value').textContent = values[key].toFixed(2);
}
function apply(key) {
  if (key === 'wind' || key === 'rain') return range.setWeather({ [key]: values[key] });
  for (const e of range.active) if (e.preset === chosen) e.configure(key === 'shake' ? { shake: values.shake } : own());
}
function resize() {
  const ratio = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
  range.size(innerWidth, innerHeight, ratio * resolution);
}
function code() {
  const base = defaults(chosen), wanted = { ...own(), wind: values.wind, rain: values.rain, shake: values.shake, loop: steady.has(chosen), surface: surfaceAt(spot.x, spot.z) };
  if (!$('soft').checked) delete wanted.blur;
  const changed = Object.entries(wanted).filter(([key, value]) => base[key] !== value).map(([key, value]) => `  ${key}: ${JSON.stringify(value)}`);
  return `import { create, CinderStage } from 'cinder-fire';

const stage = new CinderStage(renderer, scene, camera);
stage.setSize(renderer.domElement.width, renderer.domElement.height);
stage.obstacles = []; // add walls and roofs, and smoke flows around them

const effect = create('${chosen}', {
${changed.join(',\n')}
});
scene.add(effect);
stage.add(effect);
await stage.prepare(effect);
effect.play();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  effect.update(dt, camera);
  stage.render(null, dt);
});
`;
}
async function copy() {
  const text = code();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    if (!done) return say('Copying was blocked by the browser.');
  }
  say(`Code for ${labels[chosen].toLowerCase()} copied.`);
}
function build() {
  for (const [name, label] of Object.entries(labels)) {
    const b = document.createElement('button');
    b.dataset.name = name;
    b.setAttribute('role', 'radio');
    const image = new Image();
    image.src = THUMBS[name];
    image.alt = '';
    b.append(image, label);
    b.onclick = () => choose(name);
    $('list').append(b);
  }
  $('list').onkeydown = event => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const names = Object.keys(labels), next = names[(names.indexOf(chosen) + move + names.length) % names.length];
    choose(next);
    $('list').querySelector('[aria-checked=true]').focus();
  };
  for (const [group, names, run] of [['times', Object.keys(times), setTime], ['views', Object.keys(views), look]]) for (const name of names) {
    const b = document.createElement('button');
    b.dataset.name = b.textContent = name;
    b.onclick = () => run(name);
    $(group).append(b);
  }
  for (const [key, [label, low, high]] of Object.entries(sliders)) {
    const row = document.createElement('label');
    row.className = 'slide';
    row.innerHTML = `<span>${label}</span><output id="${key}Value"></output><input type="range" id="${key}" min="${low}" max="${high}" step="0.05">`;
    $('sliders').append(row);
    $(key).oninput = event => {
      values[key] = +event.target.value;
      show(key);
      apply(key);
    };
    show(key);
  }
  $('fire').onclick = () => fire();
  $('pause').onclick = () => pause();
  $('step').onclick = () => range.update(1 / 60);
  $('speed').onchange = event => { speed = +event.target.value; };
  $('reset').onclick = () => { range.clear(); say('Range reset.'); };
  $('copy').onclick = copy;
  $('more').onclick = () => {
    $('more').setAttribute('aria-expanded', document.body.classList.toggle('open'));
    $('hint').classList.add('gone');
  };
  $('soft').onchange = () => apply('power');
  $('sound').onchange = event => {
    range.sound = event.target.checked;
    for (const e of range.active) e.enableSound(range.sound, range.camera);
  };
  $('defaults').onclick = () => {
    for (const [key, s] of Object.entries(sliders)) { values[key] = s[3]; show(key); apply(key); }
  };
}
function aim() {
  const canvas = $('view'), ray = new T.Raycaster(), at = new T.Vector2();
  const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff874f, transparent: true, opacity: 0.9, depthWrite: false }));
  ring.visible = false;
  range.scene.add(ring);
  const find = event => {
    at.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
    ray.setFromCamera(at, range.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -0.004) return null;
    let k = -o.y / d.y;
    for (let i = 0; i < 6; i++) k = (heightAt(o.x + d.x * k, o.z + d.z * k) - o.y) / d.y;
    const x = o.x + d.x * k, z = o.z + d.z * k;
    return Math.hypot(x, z) < 70 ? { x, z } : null;
  };
  let down = null;
  canvas.addEventListener('pointerdown', event => { down = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null; ring.visible = false; });
  canvas.addEventListener('pointermove', event => {
    const p = event.pointerType === 'mouse' && !event.buttons ? find(event) : null;
    ring.visible = !!p;
    if (p) ring.position.set(p.x, heightAt(p.x, p.z) + 0.04, p.z);
  });
  canvas.addEventListener('pointerleave', () => { ring.visible = false; });
  canvas.addEventListener('pointerup', event => {
    if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6) return;
    const p = find(event);
    if (p) fire(p);
  });
}
function keys(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
  const run = { r: () => fire(), ' ': () => pause(), '.': () => paused && range.update(1 / 60), x: () => $('reset').click(), h: () => document.body.classList.toggle('bare') }[event.key.toLowerCase()];
  if (!run || (event.key === ' ' && event.target.tagName === 'BUTTON')) return;
  event.preventDefault();
  run();
}
let frames = 0, since = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!paused) range.update(Math.min(0.05, real) * speed);
  range.render(real);
  range.stage.adapt(real);
  if (range.stage.autoScale !== resolution) {
    resolution = range.stage.autoScale;
    resize();
  }
  frames++;
  since += real;
  if (since > 0.5) {
    $('fps').textContent = Math.round(frames / since) + ' fps';
    frames = since = 0;
  }
}
function start() {
  range = new Range($('view'), { blades: small ? 9000 : 26000 });
  range.quality = 'auto';
  build();
  aim();
  resize();
  setTime('Noon');
  look('Wide');
  addEventListener('resize', resize);
  addEventListener('keydown', keys);
  $('view').addEventListener('webglcontextlost', () => { $('fault').hidden = false; $('fault').textContent = 'The graphics card stopped responding. Reload the page to continue.'; });
  for (const b of $('list').children) { b.setAttribute('aria-checked', b.dataset.name === chosen); b.tabIndex = b.dataset.name === chosen ? 0 : -1; }
  say(small ? 'Tap the ground to set it off. Contains bright flashes.' : 'Click the ground to set it off. Drag to look around. Contains bright flashes.', 9);
  if (location.hash === '#test') Object.assign(globalThis, { testRange: range, testCode: code });
  requestAnimationFrame(now => { last = now; frame(now); });
  (async () => {
    for (const name of [chosen, 'Explosion', ...Object.keys(labels)]) await range.prepare(name);
    document.body.dataset.ready = 'true';
  })();
}
try {
  start();
} catch (error) {
  console.error(error);
  $('fault').hidden = false;
  $('fault').textContent = 'This page needs WebGL 2. Try a recent version of Chrome, Edge, Firefox or Safari.';
}

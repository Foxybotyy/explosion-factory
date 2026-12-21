import * as THREE from 'three';
import { Cinder, CinderStage, FireWorld } from 'cinder-fire';

// Call mount(document.querySelector('canvas')) from a bundled ES module.
// The canvas should have a CSS size. Click or tap to replay with sound.
export function mount(canvas, preset = 'MeteorImpact') {
  const car = preset === 'VehicleExplosion';
  const renderer = new THREE.WebGLRenderer({ canvas });
  const camera = new THREE.PerspectiveCamera(39, 1, 0.03, 160);
  camera.position.set(2, 2.1, 11.2);
  if (car) camera.position.set(4.5, 2.02, 9.3);
  camera.lookAt(0, 1.84, 0);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141822');
  scene.fog = new THREE.FogExp2('#242738', 0.025);
  const rim = new THREE.DirectionalLight(0xffaa73, 2.2);
  rim.position.set(-6, 4, -2);
  scene.add(new THREE.HemisphereLight(0xadcaff, 0x645046, 0.94), rim);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60, 10, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x53443d, roughness: 0.82 })
  );
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.72, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x907969 })
  );
  wall.position.set(0, 0.86, 1.3);
  scene.add(floor);
  if (!car) scene.add(wall);

  const world = new FireWorld({ seed: 9, maxChunks: 32 });
  world.addSurface(floor);
  if (!car) world.addSurface(wall);
  scene.add(world);

  const effect = Cinder.create(preset);
  effect.position.set(0, 0, 0);
  effect.setQuality('auto').enableDebris(true);
  scene.add(effect);
  const stage = new CinderStage(renderer, scene, camera);
  stage.add(effect);
  effect.addEventListener('impact', ({ point }) => {
    if (!car) world.fracture(wall, point, 1.15);
    world.scorch(point, 1.64);
    world.ignite(point, 0.78);
  });

  function resize() {
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight);
    const scale = Math.min(1.5, window.devicePixelRatio) * stage.autoScale;
    const width = Math.floor(w * scale), height = Math.floor(h * scale);
    renderer.setSize(width, height, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    stage.setSize(width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function replay() {
    world.reset();
    stage.resetHistory();
    effect.enableSound(true, camera).play();
  }
  canvas.addEventListener('click', replay);
  effect.play();
  let last;
  renderer.setAnimationLoop(now => {
    const dt = last == null ? 0 : Math.min(0.25, (now - last) / 1000);
    last = now;
    effect.update(dt, camera);
    world.setWeather(effect.current).update(dt);
    const scale = stage.autoScale;
    stage.adapt(dt);
    if (scale !== stage.autoScale) resize();
    stage.render(null, dt);
  });

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    canvas.removeEventListener('click', replay);
    effect.dispose();
    world.dispose();
    stage.dispose();
    for (const obj of [floor, wall]) {
      obj.material.dispose();
      obj.geometry.dispose();
    }
    renderer.dispose();
  };
}

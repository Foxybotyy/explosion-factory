# Explosion Factory

**Cinder 1.2** is a library of 13 reusable Three.js effects with an offline visual editor and a test range. The smoke and fire are real volumes that take light, wind, fog and shadows from your own scene.

[How each effect was studied and rebuilt](docs/case-studies/README.md)

**Playback warning**  The films contain bright flashes, strong camera shake and loud impacts. The studio starts paused. Lower **Camera → Lens → Shake** before pressing play to reduce motion.

[![Watch the silent vehicle explosion preview](docs/vehicle.jpg)](https://raw.githubusercontent.com/Foxybotyy/explosion-factory/main/docs/vehicle.webp)

| Film | Play in your browser · silent | Download MP4 with sound | 4K original |
| --- | --- | --- | --- |
| Vehicle explosion · 7.5 s | [Watch car](https://raw.githubusercontent.com/Foxybotyy/explosion-factory/main/docs/vehicle.webp) | [720p · 6.2 MB](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Vehicle-Explosion-720p.mp4) | [4K · 44 MB](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Vehicle-Explosion-4K.mp4) |
| The 12 effects of version 1.1 · 53.5 s | [Watch reel](https://raw.githubusercontent.com/Foxybotyy/explosion-factory/main/docs/reel.webp) | [720p · 9.5 MB](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Explosion-Factory-720p.mp4) | [4K · 423 MB](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Explosion-Factory-4K.mp4) |

The silent previews play once. Refresh to replay. GitHub downloads the MP4 files. Open the saved file in your video player. For a single file with both films, [download the offline player](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Watch-Explosion-Factory.html) and open it in Chrome or Edge. It includes MP4 and WebM playback, scene selection and both stereo tracks.

The films, studio, sprites and sounds in the downloads are from version 1.1. They show the effects before this upgrade, including a volcano that is no longer in the library.

[Smaller 4K file](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Explosion-Factory-4K-Share.mp4) · [Offline studio](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Cinder-1.1.html) · [Sprites and sounds](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Explosion-Factory-Assets.zip) · [Visual references](REFERENCES.md)

| Meteor impact | Rocket engine | Wildfire |
| --- | --- | --- |
| ![Meteor](thumbs/MeteorImpact.jpg) | ![Engine](thumbs/Afterburner.jpg) | ![Wildfire](thumbs/Wildfire.jpg) |
| Vehicle | Campfire | Nuclear cloud |
| ![Vehicle](thumbs/VehicleExplosion.jpg) | ![Campfire](thumbs/Campfire.jpg) | ![Cloud](thumbs/Nuclear.jpg) |

## Try the studio

Run `npm install` and `npm run build`, then open **Cinder-1.2.html** in desktop Chrome or Edge. It includes Three.js, all locations, and the editor in one file. No network connection is required once it is built. Use a WebGL 2 device with floating-point color buffers. The launch frame is paused on the main event. Several presets feature bright flashes.

1. Choose **Meteor Impact**, then press **R** to see the entry, impact and cooling crater. Use **Space** to pause and **Home** to reframe. Drag to orbit, scroll to zoom, or press **F** to expand the scene. Sound starts muted. Enable it using the speaker next to the play button.
2. Open **World**. Enable **Test wall** or drop the supplied `examples/Barricade.glb` onto the canvas. Check **Damage on impact**, then press **R**. The impact breaks nearby static meshes and ignites compatible ground. **Reset damage** restores the mesh and clears the burn history.
3. Use **Ignite**, **Scorch** or **Fracture** and click the ground or the model. Press **Esc** to return to orbit. The simulation runs during playback. **Simulate while paused** lets it continue while the effect clock is stopped. Raise rain and play to cool the fire. Marks survive cooling. Seeking the effect leaves the world state intact.
4. In **Effect**, change the gradient stops and raise **Ramp mix**. Temperature shifts the emission balance. Intensity, volume and particle controls act on the layers present in each preset. For instance, the lightning branches use geometry and the strike vapor uses a volume.
5. Click the diamond by a control to create a track. Scrub to another point, then change that control to record a key. Drag keys in time. Choose a key to edit its outgoing interpolation or delete it. Color keys blend in linear RGB. Speed is a playback multiplier. The ruler and baked assets use the effect's local seconds.
6. **Nodes** opens the shader graph alongside the live render. Turn on **Shader** for a connected example. Click an output on the right of a node, then an input on the left of another. Click an input alone to unplug it. Drag headers to move nodes. Connect a scalar to emission, opacity or the gradient coordinate. Raise **Ramp mix** to see changes to the gradient coordinate. The graph runs per ray sample on volume materials. Geometry, independent particles and postprocessing retain their own shaders.
7. **Save** writes one effect's parameters, quality, enabled graph and tracks as JSON. **Open** and file drop restore them. **Code** copies a Three.js setup. The model, physical simulation, preview camera, location switch and sound permission are session state. Save individual effects before closing the tab. Undo and redo cover effect edits within the current selection.
8. **Export** renders an isolated transparent PNG, a square sprite atlas, silent alpha WebM, or a PNG of the full viewport. Include built-in props for the vehicle or rocket engine. Imported GLBs, lighting from the location, and interactive damage appear only in the scene PNG. If an extreme scale, trajectory or wind clips the image, increase framing distance.

GLB import accepts self-contained, uncompressed glTF 2.0 binaries. Supply embedded textures and static mesh leaves. The editor centers and fits the model. It has no Draco, KTX2, Meshopt or external resource decoder. Skinning and animation playback are outside the damage system. The supplied location plates are still panoramic backgrounds made with ImageGen. Geometry, flames, clouds, shockwaves, rain, lighting and particles run in Three.js. Moving far outside the designed framing can reveal transitions between the terrain and distant plates.

## Try the test range

[![The fuel tanker in the test range](docs/test-range.jpg)](https://foxybotyy.github.io/explosion-factory/)

**[Open the test range](https://foxybotyy.github.io/explosion-factory/)** in a browser with WebGL 2. To use it offline, save [Test-Range.html](https://raw.githubusercontent.com/Foxybotyy/explosion-factory/main/Test-Range.html) (right-click, then save) and open it. It is one file.

- Pick any of the 13 effects and click the ground to set it off there. Up to five can run together.
- Brick wall, barrels, crates and glass react to the blasts. **Reset range** puts them back.
- Switch between noon, sunset, overcast and night. Set wind, rain, size, fire and smoke.
- Slow down, pause, or go one frame at a time to inspect a blast.
- **Copy code** gives you the chosen effect with your settings, ready for your project.

| Key | Action |
| --- | --- |
| R | Fire again |
| Space | Pause or play |
| . | Next frame while paused |
| X | Reset range |
| H | Hide the controls |

The blasts contain bright flashes. **Softer flashes** turns down the flash, blur and camera shake.

## Install the game library

Run this in your game directory to install the current version from GitHub.

```sh
npm install three@0.180.0 github:Foxybotyy/explosion-factory
```

```js
import { Cinder, CinderStage } from 'cinder-fire';

// Use an existing WebGLRenderer, Scene and Camera.
const stage = new CinderStage(renderer, scene, camera);
const effect = Cinder.create('VehicleExplosion');
effect.position.set(0, 0, 0);
effect.setQuality('cinematic');
effect.enableDebris(true);
scene.add(effect);
stage.add(effect);

// Call from a button or other user gesture to unlock audio.
function launch() {
  effect.enableSound(true);
  effect.play();
}

function draw(deltaSeconds) {
  effect.update(deltaSeconds, camera);
  stage.adapt(deltaSeconds);
  stage.render(null, deltaSeconds);
}
```

Call `launch()` when the event begins, then call `draw` once per frame. For silent autoplay, call `effect.play()` directly. On resize, update the renderer and camera and pass the drawing buffer width and height in pixels to `stage.setSize(w, h)`. At teardown, call `effect.dispose()` and `stage.dispose()`. See [examples/vanilla.js](examples/vanilla.js) for a complete mount function with a destructible wall, resize handling and cleanup. Call `mount(canvas, 'VehicleExplosion')` to load the car in that example.

### Effects

| Name | Animation |
| --- | --- |
| FuelTanker | Road tanker that burns, ruptures and throws its plates, with a rolling fireball, black smoke and a burning fuel spill |
| HighExplosive | Field charge with a split-second flash, hard shockwave, fingers of grey-brown smoke, dust surge and falling soil |
| MeteorImpact | Stone arriving at 400 km/h with a standing trail, contact flash, ballistic cone of soil, dust plume and crater |
| Lightning | Forked bolts, repeated illumination, ground sparks and delayed thunder |
| FireTornado | Fire whirl with ground inflow, a tight spinning flame core, a banded funnel of ash and circling embers |
| VehicleExplosion | Two ignitions, folding hood, independently tumbling vehicle parts and fires in the wreckage |
| Campfire, Candle, Wildfire | Local, small-scale and broad-front flame volumes |
| Afterburner, Spectral | Rocket engine with a directional exhaust plume and a separate spectral flame effect |
| Explosion, Nuclear | Short blast and large cinematic mushroom cloud |

The effects are art-directed game simulations. Shapes, timing and particle response are visual approximations. The volume shaders integrate emission and extinction through animated 3D fields. Smoke shading samples the field toward a light direction. The scene postprocess uses temporal accumulation and short distortion-aligned samples for blur.

### Make it belong in your scene

If an effect looks flat or pasted on, check these five things.

1. **Use `CinderStage`.** It gives the smoke your scene's depth, so it can sit behind objects, meet the ground softly and cast real shadows.
2. **Light the scene.** Smoke has no colour of its own. The strongest `DirectionalLight` is the sun, and hemisphere and ambient lights are the sky. With no lights, it uses `scene.environment`.
3. **Add fog.** `scene.fog` also covers the smoke, which gives distant blasts their depth.
4. **Name the ground.** `surface` can be `soil`, `sand`, `gravel`, `concrete`, `grass`, `wet` or `water`. It sets how much dust goes up and its colour.
5. **List nearby walls and roofs.** Smoke flows around them and spreads out under a roof.

```js
stage.obstacles = [wall, roof];                 // meshes, groups or Box3
effect.configure({ surface: 'concrete', wind: 0.4, windDirection: Math.PI / 2 });
await stage.prepare(effect);                    // no stutter on the first blast
```

`windDirection` is a world heading in radians: 0 blows along +X and π/2 along +Z. Turning an effect does not turn its wind. Each solid counts as its bounding box, and the nearest six are used. Set `castShadow` on the sun to darken smoke that stands in the shade of a building. Set `stage.smokeShadows = false` to save time on slow devices.

### Smoke lighting

The smoke shades itself and is lit by the sun, the sky, the ground and the fire inside it. If your scene uses custom shaders for its light, set the lighting yourself.

```js
stage.lighting = {                              // every effect on this stage
  direction: new THREE.Vector3(-5, 6, -2).normalize(), // toward the sun
  sun: new THREE.Color(0.9, 0.8, 0.65),         // linear radiance
  sky: new THREE.Color(0.25, 0.32, 0.42),
  ground: new THREE.Color(0.1, 0.09, 0.07)
};
effect.setLighting(null);                       // one effect; null is automatic
```

`shade` sets the strength of self-shadowing. The ground shadow assumes flat ground at the effect's local origin. Turn it off with `new FireEffect({ preset: 'Explosion', shadow: false })` for a blast in the air, and set `dust: 0` there too. `style: 'impact'` replaces the fuel fireball with a curtain of soil, `style: 'charge'` with a detonation, `style: 'tank'` with a larger mass of fuel that climbs and burns for seconds, and `life` sets how many seconds the smoke lasts.

### Vehicle and rocket controls

`VehicleExplosion` includes a fictional coupe. The first ignition starts at 0.96 seconds and the second at 1.35 seconds. The folded hood, 82 other assemblies, and smaller fragments follow time-based trajectories. They can be scrubbed or replayed with a fixed seed. They settle on the local ground plane and do not collide with arbitrary level geometry. The car stays dismantled until the effect ends at 7.2 seconds. Use `FireWorld` for persistent marks on game surfaces.

```js
effect.configure({ shake: 0, distortion: 0, flash: 0, blur: 0 });
effect.pause().seek(1.54); // Inspect the second blast.
```

These settings suppress the camera kick and lens flash. The fire and lightning can still be bright. The full camera treatment requires `CinderStage`. To hide flying parts, use `enableDebris(false)`.

The **Rocket engine** tile keeps the API key `Afterburner`. Use `Cinder.create('Afterburner')` for the assembled engine and plume. It points along local −X with the nozzle exit at the origin. Import `createRocketEngine` for a standalone Three.js group, or use `new FireEffect({ preset: 'Afterburner' })` for the plume alone along local +Y. Rotate that plume by π/2 around Z to align it with the engine. Supply lights for the metal parts.

### API and timing

- An effect is a `THREE.Group`. Use normal position, rotation and scale. `Cinder.catalog[name]` includes duration, impact time `hit` and suggested still time `at`. The six non-classic effects also provide `eye` and `aim` camera coordinates.
- `play()` restarts. `pause()`, `resume()`, `stop()`, `seek(seconds)` and `update(deltaSeconds, camera)` use seconds. A non-looping effect hides at the end. Use `configure({ loop: true })` for repeated playback. World damage belongs to a separate simulation so it persists across loops.
- `configure({ wind: 0.35, rain: 0.8, seed: 17 })` patches settings. `settings` holds the base values. `current` contains evaluated tracks. Changing the seed can rebuild procedural geometry. Use `enableDebris(false)` for the optional debris layers.
- `effect.keyframe('power', 0, 0.3, 'smooth').keyframe('power', 1.8, 1.6)` sets an animated track. Use `setGraph(defaultGraph())` from the named graph export to try a volume graph. Use `setGraph(null)` to disable it. Graphs accept up to 48 nodes with validated scalar operations.
- Use `Cinder.restore(json)` and `effect.exportPreset()` to interchange presets. The saved object should be parsed JSON. Legacy flat presets are converted to relative values where possible. The original `FireEffect`, `FireStage` and `bakeSprites` exports remain available for exact legacy settings.
- Sound uses synthesized mono buffers, a camera-relative HRTF panner and inverse distance attenuation. Supply a camera to `enableSound(true, camera)` when using the default renderer. An optional third argument accepts an AudioContext with a listener at the default origin. The game owns any supplied context.
- `CinderStage` takes over the render call. It reserves layer 29 by default for volumes and supplies depth, distortion, bloom, adaptive exposure and camera shake. Register each effect with both the scene and stage. When using a custom pipeline, omit the stage and render the scene normally for basic direct rendering. Call `stage.resetHistory()` after hard cuts or seeks.
- `setQuality` accepts draft, balanced, high, cinematic or auto. Auto adapts ray samples to observed frame time when `stage.adapt(dt)` runs. The studio and vanilla example also consume `stage.autoScale` to adjust resolution. Profile on target hardware. Use baked sprites for many small or distant simultaneous effects.

### Interactive damage

```js
import { FireWorld } from 'cinder-fire';

const world = new FireWorld({ seed: 7 });
scene.add(world);
world.addSurface(floor).addSurface(wall);
effect.addEventListener('impact', ({ point }) => {
  world.fracture(wall, point);
  world.ignite(point, 0.8);
});
// In draw(), before rendering
world.setWeather(effect.current).update(deltaSeconds);
```

Play emits the impact cue at the main event, including immediately for zero-time cues. Seeking never fires it. Choose targets in your gameplay code. See **engine/world.md** for the static-mesh requirements and cleanup. Use closed, modest-size triangle meshes. The ground collider is horizontal and fragment contacts are approximate. This layer does not replace a general rigid-body engine.

WebGL 2 draws the scene. The heat solver and fracture run on the CPU. Optional `await world.enableWebGPU()` accelerates rain advection and splashes with a WGSL compute shader. It returns false if the adapter or context is unavailable. CPU rain works by default. GPU readback may add latency.

### React Three Fiber

Install React 19, React DOM 19 and @react-three/fiber 9 for the optional entry point. See **examples/Fiber.jsx**.

```jsx
import { CinderComposer, CinderEffect } from 'cinder-fire/react';

// Inside a Canvas
<CinderComposer>
  <CinderEffect preset="MeteorImpact" quality="auto" loop settings={{ wind: 0.18 }} />
</CinderComposer>
```

The composer owns the final render at priority 1. Use one composer per canvas. Omit it if another component owns rendering. Forward a ref to control the effect, pass a stable preset object or a name, or set `time` to scrub. TypeScript declarations are included. With Three.js r180 typings, include `@webgpu/types` in projects that lack GPU declarations.

### Baking for games

```js
import { bake } from 'cinder-fire';
const sheet = await bake(renderer, effect, {
  kind: 'sheet', size: 256, columns: 8,
  onProgress(done, total) { console.log(done / total); }
});
// sheet.blob is a PNG. sheet.pivot is normalized from the top left.
```

Use `kind: 'png'` for the current time or `kind: 'webm', fps: 24` for a full clip. Pass an AbortSignal as `signal` to cancel. Alpha WebM needs VP8 WebCodecs and lossy WebP in a secure context. Chrome and Edge are recommended. Some players ignore the alpha plane. Use FFmpeg's libvpx decoder when inspecting transparency. Clips use one square camera with fixed bounds and can include empty frames before ignition and after fade. Long travel paths have extra space around the subject.

The [asset pack](https://github.com/Foxybotyy/explosion-factory/releases/download/v1.1.0/Explosion-Factory-Assets.zip) includes one transparent 8 × 8 PNG atlas and one mono WAV for each effect, plus a MeteorImpact alpha video. Each tile is 256 × 256. Play frames from left to right and top to bottom. Divide the duration by 64 for the frame interval. Read `manifest.json` for the per-take pivot and duration.

## Build from the full source folder

Use Node 22 or newer. Run `npm install`, `npm test` and `npm run build` in the source folder. The build writes **Cinder-1.2.html** and **Test-Range.html** there. Run `npm pack` to make a local game package. The runtime tarball excludes the studio and ImageGen locations. The public API and optional React component have declarations in `index.d.ts` and `react.d.ts`. The shader modules are under `legacy/src`, `fx` and `engine`. Location credit and prompt records are in `art/credits.md` and `legacy/art/Prompts.md`.

[licenses/three.js.txt](licenses/three.js.txt) is the license of the Three.js library and covers Three.js only.

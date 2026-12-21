# FireWorld

Place a single `FireWorld` at the root of each scene, with an identity transform. Its inputs are Three.js meshes, world-space positions and elapsed seconds. Add the layer once and advance it once per game frame. The layer keeps its own clock for persistent state. Seeking a separate effect does not rewind the world.

## Add a destructible wall

The following example expects a Three.js scene with lights and a renderer. Import from the source module shown here or use the library's public FireWorld export.

```js
import * as THREE from 'three';
import { FireWorld } from 'cinder-fire';

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x44454b })
);
const wall = new THREE.Mesh(
  new THREE.BoxGeometry(4, 2, 0.45),
  new THREE.MeshStandardMaterial({ color: 0x866552 })
);
wall.position.set(0, 1, -1);

const world = new FireWorld({ seed: 83, cellSize: 0.34, groundY: 0 });
scene.add(ground, wall, world);
world.addSurface(ground).addSurface(wall, { fuel: 0.65 });
world.ignite(new THREE.Vector3(0, 0, 0.8), 0.7);
world.setWeather({ wind: -0.36 });

function advance(deltaSeconds) {
  world.update(deltaSeconds);
}

// Use the result of a Three.js raycast, for example.
function onImpact(hit) {
  world.fracture(hit.object, hit.point, 1.15);
  world.scorch(new THREE.Vector3(hit.point.x, 0, hit.point.z), 1.25);
}
```

Keep the wall illuminated while it breaks. Shards inherit the original exterior materials. Fracture cuts actual source triangles with seeded planes and closes individual cut loops. Cross-sections start hot and fade to a rough interior. Small secondary chips, dust, gravity, rebounds and soft ground shadows accompany the larger pieces. Intensity zero skips the effect. At strength 1 the target is 26 large pieces, subject to geometry and `maxChunks`. The source mesh is hidden until reset or disposal.

### Supported geometry

- Use static triangle meshes with a position attribute. Indexed meshes, non-indexed meshes and multiple material groups are supported. For a GLB, register individual mesh leaves after positioning the model. Keep them and their ancestors stationary. To move a surface, remove it, position it, then add it again.
- Use closed solids for fracture. Thin open planes, nested cavities and non-manifold edges may give incomplete or overlapping caps. Branches containing their own children should use leaf meshes as fracture targets. Split instanced or batched models into separate static meshes first.
- The floor collider is horizontal at `groundY`. Fragment contact with the ground uses rotated mesh vertices. Contact between large pieces of one break uses bounding spheres and an impulse approximation. Separate fracture events and other world objects do not have mutual collision detection. Disable `contactShadows` for scenes with no visible floor.
- The default spatial grid suits a 2-unit wall and a 20-unit floor. Limit expensive fracture to modest triangle counts. For elaborate models or large landscapes, use smaller, simpler matching surfaces as burn receivers. A receiver can be a hidden helper mesh. Each registered surface can use up to 320,000 tessellated vertices. A single source edge is split at most 256 ways. Use a larger `cellSize` or split long, thin triangles if the front skips across a giant mesh.

## Heat, damage and rain

| Call | Result |
| --- | --- |
| `addSurface(mesh, { fuel: 1 })` | Register a surface. Fuel ranges from 0 to 8. Zero permits only damage marks. |
| `ignite(point, radius)` | Heat nearby registered cells and begin spreading to neighboring fuel. Default radius 1. |
| `scorch(point, radius)` | Leave a charred mark and cooling cracks without starting a fire. |
| `setWeather({ rain, wind })` | Change rainfall from 0 to 1 and drift along world X from −1 to 1. |
| `removeSurface(mesh)` | Release that mesh's burn overlay and stop its propagation. |
| `update(dt)` | Advance contacts at 60 Hz and heat transfer at 30 Hz using elapsed seconds. |
| `reset()` | Remove chips, restore intact meshes and clear damage. Retain registered meshes, seed and weather settings. |
| `dispose()` | Restore source visibility, detach the layer and release generated assets. Caller-owned geometry and materials remain available. |

Heat crosses neighboring cells, including touching tagged meshes. A gap smaller than the sample spacing can conduct. Wind favors downwind cells and bends the flame tips. Fuel burns down locally. Rain cools hot cells and wetness suppresses reignition until the surface dries. The char layer survives extinguishing. A batch of up to 4,096 camera-facing flame and smoke instances renders the front. The simulation can track more cells than this display budget.

After ignition or scorching, inspect `lastAffected` to detect a missed surface. The layer exposes `burningCount`, `scorchCount`, `chunkCount`, `wet`, `time` and a `ruptures` map keyed by original mesh. For deterministic replay, call `reset()`, then repeat the same timed controls and events. Reset clears accumulated wetness. Weather starts again from the current rain and wind settings.

## Optional WebGPU rain computation

```js
const enabled = await world.enableWebGPU();
world.setWeather({ rain: 0.85, wind: 0.4 });
world.update(1 / 60);

// For offline capture only. The normal game loop can keep running.
await world.ready();
console.log(enabled, world.backend, world.gpuError);
```

The default CPU path is available immediately. On a supported secure origin, `enableWebGPU()` compiles a WGSL compute kernel for wind, turbulence, rain trajectories and ground splashes. It returns false if the browser cannot supply an adapter or compilation fails. The Three.js WebGL renderer draws the resulting stream. Rendering, fracture and heat transfer keep their original backends. The GPU path asynchronously copies positions back to WebGL and retains only the newest queued request. A live viewport can trail by a frame. Device loss returns the field to CPU operation.

There are 6,144 drops by default over a 22 × 22 scene-unit region centered on the origin. Set `rainDrops` and `rainSpan` to suit the shot. Profile on your target hardware. Transfer overhead can make CPU evaluation preferable for small fields.

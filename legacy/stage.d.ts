import type { OrthographicCamera, PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { FireEffect, Lighting, Obstacle } from './fire.js';

export class FireStage {
  constructor(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera | OrthographicCamera, layer?: number);
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera | OrthographicCamera;
  readonly layer: number;
  readonly effects: ReadonlySet<FireEffect>;
  readonly opaque: WebGLRenderTarget;
  readonly composite: WebGLRenderTarget;
  readonly mirror: WebGLRenderTarget;
  readonly shine: UnrealBloomPass;
  readonly virtual: PerspectiveCamera | OrthographicCamera;
  bloom: boolean;
  exposure: number;
  vignette: number;
  reflection: boolean;
  /** Smoke lighting for every effect. Null reads the scene's lights. */
  lighting: Lighting | null;
  /** Walls and roofs which smoke flows around. Null switches this off. */
  obstacles: readonly Obstacle[] | null;
  /** Smoke dims the sun and sky on everything behind it. */
  smokeShadows: boolean;
  /** Opaque-pass MSAA. Requests round down to a supported count up to 4. */
  samples: number;
  add(effect: FireEffect): this;
  remove(effect: FireEffect): this;
  /** Set the drawing buffer dimensions in physical pixels. */
  setSize(width: number, height: number): void;
  render(output?: WebGLRenderTarget | null): void;
  /** Releases the stage and detaches its effects. Dispose each effect separately. */
  dispose(): void;
}

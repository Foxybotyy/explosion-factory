import type { BoxGeometry, Data3DTexture, IUniform, InstancedBufferGeometry, Mesh, Object3DEventMap,
  PlaneGeometry, PointLight, ShaderMaterial, Texture } from 'three';
import { Group, type Box3, type Color, type Object3D, type Vector3 } from 'three';

export type Preset = 'Campfire' | 'Explosion' | 'Candle' | 'Afterburner' | 'Spectral' | 'Wildfire' | 'Nuclear';
export interface Settings {
  /** Local emitter diameter in world units at unit group scale. */
  width: number;
  /** Reference length along local +Y. Smoke and sparks can extend farther. */
  height: number;
  power: number;
  /** Signed bend along local X, from -1 to +1. */
  wind: number;
  speed: number;
  turbulence: number;
  smoke: number;
  /** Integer particle count, up to 768 per effect. */
  sparks: number;
  /** Maximum ray samples per pixel, from 12 through 160. */
  steps: number;
  /** Six hexadecimal digits in sRGB, prefixed with #. */
  color: string;
  light: boolean;
  /** Applies to Explosion and Nuclear. */
  loop: boolean;
  /** Integer variation from 0 through 65535. */
  seed: number;
  /** Heat refraction strength. Requires a linear scene texture. */
  haze: number;
  /** Applies to Explosion and Nuclear. */
  shockwave: boolean;
  /** Explosion only. Seconds until the smoke has cleared, 1–60. Defaults to 7. */
  life?: number;
  /** Explosion only. Dust lifted from the ground, 0–2. Use 0 above the ground. */
  dust?: number;
  /** Explosion and Nuclear. Smoke shadow on the emitter's local ground plane. */
  shadow?: boolean;
  /** Nuclear only. Width multiplier for the rolling cap, 0.60–1.28. */
  capWidth?: number;
  /** Nuclear only. Width multiplier for the column, 0.55–1.65. */
  stemWidth?: number;
  /** Nuclear only. Rise height multiplier, 0.60–1.21. */
  lift?: number;
  /** Nuclear only. Opening flash strength from 0 to 1. */
  flash?: number;
  /** Nuclear only. Show the pale collar of vapour under the cap. */
  condensation?: boolean;
}
/**
 * Fuel burns in the air. Impact throws a curtain of soil from the ground.
 * Charge is a detonation with a brief flash, fast smoke and a dust surge.
 * Tank is a large mass of fuel that climbs, rolls and burns for seconds.
 */
export type BlastStyle = 'fuel' | 'impact' | 'charge' | 'tank';
export const blastStyles: readonly BlastStyle[];
export type Surface = 'soil' | 'sand' | 'gravel' | 'concrete' | 'grass' | 'wet' | 'water';
export const surfaces: Readonly<Record<Surface, Readonly<{dust: number; color: readonly number[]}>>>;
/** Smoke treats each solid as its world-space bounding box. The nearest six are used. */
export type Obstacle = Box3 | Object3D;
/** World-space smoke lighting. Colors are linear radiance. */
export interface Lighting {
  /** Points toward the sun. */
  direction: Vector3;
  sun: Color;
  sky: Color;
  ground?: Color;
}
/** Collect smoke lighting from a scene's lights, or null when it has none. */
export function readLights(scene: Object3D): Lighting | null;
export type EffectOptions = Partial<Settings> & {preset?: Preset; style?: BlastStyle};
export type SavedPreset = Settings & {preset: Preset; style?: BlastStyle};
export type PresetSettings = Pick<Settings, 'width'|'height'|'wind'|'turbulence'|'speed'|'smoke'|'sparks'|'color'|'capWidth'|'stemWidth'|'lift'|'flash'|'condensation'>;
export const presets: Readonly<Record<Preset, Readonly<PresetSettings>>>;
export const vertexShader: string;
export const fragmentShader: string;
export const burstDuration: 7;
export const nuclearDuration: 10;
/** Returns seconds for one-shot presets and Infinity for continuous effects. */
export function effectDuration(preset: Preset): number;
export class FireEffect extends Group<Object3DEventMap & { dispose: {} }> {
  constructor(options?: EffectOptions);
  readonly preset: Preset;
  readonly style: BlastStyle;
  /** True for effects with lit smoke. */
  readonly lit: boolean;
  readonly settings: Readonly<Settings>;
  readonly time: number;
  readonly duration: number;
  readonly disposed: boolean;
  readonly light: PointLight;
  readonly volume: Mesh<BoxGeometry, ShaderMaterial>;
  readonly particles: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly ring?: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly uniforms: Record<string, IUniform> & {
    t: IUniform<number>;
    flow: IUniform<Data3DTexture>;
    cells: IUniform<Data3DTexture | null>;
    sceneDepth: IUniform<Texture | null>;
    sceneColor: IUniform<Texture | null>;
  };
  configure(patch?: Partial<Settings>): this;
  /** Override smoke lighting. Null follows the stage, then the scene's lights. */
  setLighting(lighting?: Lighting | null): this;
  setObstacles(list?: readonly Obstacle[] | null): this;
  setSurface(surface?: Surface): this;
  /** World heading of the wind in radians. */
  windDirection: number;
  /** Seek in simulation seconds, independent of playback speed. */
  seek(seconds: number): this;
  /** Advance by real elapsed seconds multiplied by settings.speed. */
  update(deltaSeconds: number): this;
  trigger(): this;
  exportPreset(): SavedPreset;
  setSceneTextures(depth?: Texture | null, color?: Texture | null): this;
  dispose(): void;
}

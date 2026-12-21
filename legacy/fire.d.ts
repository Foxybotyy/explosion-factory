import type { BoxGeometry, Data3DTexture, IUniform, InstancedBufferGeometry, Mesh, Object3DEventMap,
  PlaneGeometry, PointLight, ShaderMaterial, Texture } from 'three';
import { Group } from 'three';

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
export type EffectOptions = Partial<Settings> & {preset?: Preset};
export type SavedPreset = Settings & {preset: Preset};
export type PresetSettings = Pick<Settings, 'width'|'height'|'wind'|'turbulence'|'speed'|'smoke'|'sparks'|'color'|'capWidth'|'stemWidth'|'lift'|'flash'|'condensation'>;
export const presets: Readonly<Record<Preset, Readonly<PresetSettings>>>;
export const vertexShader: string;
export const fragmentShader: string;
export const burstDuration: 3.6;
export const nuclearDuration: 10;
/** Returns seconds for one-shot presets and Infinity for continuous effects. */
export function effectDuration(preset: Preset): number;
export class FireEffect extends Group<Object3DEventMap & { dispose: {} }> {
  constructor(options?: EffectOptions);
  readonly preset: Preset;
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
  /** Seek in simulation seconds, independent of playback speed. */
  seek(seconds: number): this;
  /** Advance by real elapsed seconds multiplied by settings.speed. */
  update(deltaSeconds: number): this;
  trigger(): this;
  exportPreset(): SavedPreset;
  setSceneTextures(depth?: Texture | null, color?: Texture | null): this;
  dispose(): void;
}

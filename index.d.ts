import { Group, type Camera, type Object3D, type Object3DEventMap, type Texture, type Vector3,
  type WebGLRenderer, type WebGLRenderTarget } from 'three';
import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { EffectOptions, FireEffect, Lighting, Obstacle, Surface, Preset as ClassicName, SavedPreset } from './legacy/fire.js';
import { FireStage } from './legacy/stage.js';

export * from './engine/world.js';
export * from './legacy/fire.js';
export type { Preset as ClassicName, Settings as ClassicSettings } from './legacy/fire.js';
export * from './legacy/sprites.js';
export { FireStage };
export function finish(texture: Texture, second: Texture, exposure: number): FullScreenQuad;

export type EffectName = ClassicName
  | 'MeteorImpact' | 'Lightning' | 'FireTornado'
  | 'VehicleExplosion' | 'HighExplosive' | 'FuelTanker';
export type Quality = 'draft' | 'balanced' | 'high' | 'cinematic' | 'auto';

export interface Settings {
  power: number;
  smoke: number;
  /** Horizontal drift in [-1, 1]. */
  wind: number;
  /** World heading of the wind in radians. 0 blows along +X, π/2 along +Z. */
  windDirection: number;
  /** Rain strength in [0, 1]. FireWorld renders precipitation separately. */
  rain: number;
  speed: number;
  /** Multiplier for the original spark count. */
  sparks: number;
  turbulence: number;
  size: number;
  height: number;
  /** Normalized temperature. 0.5 keeps the preset white balance. */
  temperature: number;
  /** Blend between the original colors and the three-stop gradient. */
  ramp: number;
  shade: number;
  shake: number;
  distortion: number;
  exposure: number;
  blur: number;
  haze: number;
  capWidth: number;
  stemWidth: number;
  lift: number;
  flash: number;
  seed: number;
  /** Maximum samples per ray, from 12 through 160. */
  steps: number;
  /** sRGB color in #rrggbb form. Also sets the middle gradient stop. */
  color: string;
  low: string;
  high: string;
  light: boolean;
  debris: boolean;
  loop: boolean;
  condensation: boolean;
  shockwave: boolean;
  autoExposure: boolean;
  /** What the blast stands on. It sets the amount and color of the dust. */
  surface: Surface | 'auto';
}

type KeysOfType<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];
export type Channel = Exclude<KeysOfType<number | string>, 'seed' | 'steps'>;
export type Ease = 'smooth' | 'linear' | 'hold';
export interface Keyframe<K extends Channel = Channel> {
  time: number;
  value: Settings[K];
  ease: Ease;
}
export type Tracks = { [K in Channel]?: Keyframe<K>[] };

export type Operator = 'Noise' | 'Height' | 'Density' | 'Radius' | 'Pulse' | 'Constant'
  | 'Multiply' | 'Add' | 'Invert' | 'Threshold' | 'Gain' | 'Output';
export interface ShaderNode {
  id: number;
  type: Operator;
  x: number;
  y: number;
  value: number;
  /** Upstream node IDs, one for each input socket. Null selects the socket default. */
  inputs: (number | null)[];
}
export type ShaderGraph = ShaderNode[];
export const operators: Readonly<Record<Operator, readonly string[]>>;
export function defaultGraph(): ShaderGraph;
export function compileGraph(nodes: ShaderGraph): string;

/** Serializable effect, animation and shader graph. */
export interface Preset {
  version: 1;
  preset: EffectName;
  quality: Quality;
  settings: Settings;
  tracks: Tracks;
  graph: ShaderGraph | null;
}
export interface EffectContext {
  root: Group;
  debris: Group;
  props: Group;
  impact: Vector3;
  shake: number;
  warp: number;
  random(): number;
  fire(options: EffectOptions): FireEffect;
  dispose?(): void;
}
export interface EffectDefinition {
  classic?: boolean;
  duration: number;
  /** Recommended time for a still. */
  at: number;
  /** Principal impact cue in seconds. */
  hit: number;
  color: string;
  eye?: [number, number, number];
  aim?: [number, number, number];
  build(context: EffectContext): (seconds: number, settings: Settings) => void;
}
export const catalog: Readonly<Record<EffectName, EffectDefinition>>;
export const qualities: Readonly<Record<Quality, number>>;
export const limits: Readonly<Record<KeysOfType<number>, readonly [number, number]>>;
export function defaults(name: EffectName): Settings;
export function create(name: EffectName, settings?: Partial<Settings>): Effect;
export function restore(data: Preset | SavedPreset): Effect;
export const Cinder: {
  create: typeof create;
  restore: typeof restore;
  catalog: typeof catalog;
  qualities: typeof qualities;
};
export default Cinder;

export class Effect extends Group<Object3DEventMap & { dispose: {}, impact: {point:Vector3} }> {
  constructor(name: EffectName, options?: Partial<Settings>);
  readonly preset: EffectName;
  readonly duration: number;
  readonly time: number;
  readonly disposed: boolean;
  readonly playing: boolean;
  readonly definition: EffectDefinition;
  readonly settings: Readonly<Settings>;
  readonly current: Readonly<Settings & { wet: number }>;
  readonly ctx: EffectContext;
  readonly quality: Quality;
  readonly hasAudio: boolean;
  readonly emitters: readonly FireEffect[];
  readonly stage?: CinderStage | null;
  tracks: Tracks;
  readonly graph: ShaderGraph | null;
  bind(stage: CinderStage): this;
  unbind(): this;
  configure(patch?: Partial<Settings>): this;
  setQuality(label: Quality): this;
  enableDebris(enabled?: boolean): this;
  /** Override smoke lighting. Null follows the stage, then the scene's lights. */
  setLighting(lighting?: Lighting | null): this;
  /** Solids which this effect's smoke flows around. Null follows the stage. */
  setObstacles(list?: readonly Obstacle[] | null): this;
  /** Call from a user gesture when required by the browser. */
  enableSound(enabled?: boolean, camera?: Camera | null, context?: AudioContext): this;
  setGraph(graph: ShaderGraph | null): this;
  keyframe<K extends Channel>(key: K, seconds: number, value: Settings[K], ease?: Ease): this;
  /** Restart from the beginning. */
  play(): this;
  pause(): this;
  resume(): this;
  stop(): this;
  seek(seconds: number): this;
  update(deltaSeconds: number, camera?: Camera | null): this;
  exportPreset(): Preset;
  dispose(): void;
}

export class CinderStage extends FireStage {
  readonly rigs: ReadonlySet<Effect>;
  readonly autoScale: number;
  add(effect: Effect | FireEffect): this;
  remove(effect: Effect | FireEffect): this;
  /** Call once per displayed frame to tune rigs using automatic quality. */
  adapt(deltaSeconds: number): void;
  resetHistory(): void;
  /** Compile an effect's shaders ahead of time so its first use does not stutter. */
  prepare(effect: Object3D): Promise<this>;
  render(output?: WebGLRenderTarget | null, deltaSeconds?: number): void;
}

export interface BakeOptions {
  kind?: 'sheet' | 'png' | 'webm';
  size?: 128 | 256 | 512 | 1024 | 2048;
  /** Number of tiles across a square sheet. Maximum side length is 4096 px. */
  columns?: 2 | 4 | 6 | 8 | 16;
  fps?: number;
  /** Camera framing multiplier from 0.25 through 4. */
  scale?: number;
  includeProps?: boolean;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}
export interface BakeResult {
  blob: Blob;
  /** Emitter origin relative to the upper-left corner of each tile. */
  pivot: { x: number; y: number };
  count: number;
  size: number;
  columns: number;
  duration: number;
}
export function bake(renderer: WebGLRenderer, source: Effect, options?: BakeOptions): Promise<BakeResult>;
export function synthesize(name: EffectName, duration: number, hit?: number, rate?: number): Float32Array;

export function createRocketEngine(): import('three').Group;

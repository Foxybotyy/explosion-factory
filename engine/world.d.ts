import { Group, type Mesh, type Vector3 } from 'three';

export interface FireWorldOptions {
  /** Reproducible fragmentation and weather. Defaults to 1. */
  seed?: number;
  /** Approximate surface sample spacing. Defaults to 0.34 scene units. */
  cellSize?: number;
  /** Height of the horizontal ground for rubble, shadowing and rain. */
  groundY?: number;
  /** Number of shell fragments per source mesh, from 2 through 128. */
  maxChunks?: number;
  /** Number of simulated drops at full rain. Defaults to 6144. */
  rainDrops?: number;
  /** Width and depth of the rain volume. Defaults to 22 scene units. */
  rainSpan?: number;
  /** Ground contact darkening below large fragments. Defaults to true. */
  contactShadows?: boolean;
}

export interface WeatherOptions {
  /** 0 is dry, 1 is heavy rain. */
  rain?: number;
  /** Signed drift along world X, from -1 to 1. */
  wind?: number;
}

export interface SurfaceOptions {
  /** Fuel multiplier from 0 to 8. Zero permits scorch marks only. */
  fuel?: number;
}

/** Attach at the scene root with identity transforms. All positions are world-space. */
export class FireWorld extends Group {
  constructor(options?: FireWorldOptions);
  readonly backend: 'cpu' | 'webgpu';
  readonly gpuError: string | null;
  readonly time: number;
  readonly seed: number;
  readonly groundY: number;
  readonly cellSize: number;
  readonly maxChunks: number;
  readonly rainDrops: number;
  readonly rainSpan: number;
  readonly contactShadows: boolean;
  readonly disposed: boolean;
  readonly rain: number;
  readonly wind: number;
  readonly wet: number;
  readonly lastAffected: number;
  readonly burningCount: number;
  readonly scorchCount: number;
  readonly chunkCount: number;
  readonly ruptures: ReadonlyMap<Mesh, Group>;
  addSurface(mesh: Mesh, options?: SurfaceOptions): this;
  removeSurface(mesh: Mesh): this;
  ignite(worldPosition: Vector3, radius?: number): this;
  scorch(worldPosition: Vector3, radius?: number): this;
  fracture(mesh: Mesh, worldPosition: Vector3, strength?: number): this;
  setWeather(options?: WeatherOptions): this;
  /** Set up optional WebGPU computation for drops and splashes. Resolves false on CPU fallback. */
  enableWebGPU(): Promise<boolean>;
  /** Wait for queued WebGPU updates. Useful before a deterministic screenshot. */
  ready(): Promise<void>;
  update(deltaSeconds: number): this;
  /** Restore source meshes and clear damage. Retains surface registration and weather settings. */
  reset(): this;
  dispose(): void;
}

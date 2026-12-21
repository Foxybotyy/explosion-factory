import type { WebGLRenderer } from 'three';
import type { FireEffect } from './fire.js';

export interface SpriteOptions {
  /** Use one for a still, or create a square sheet. Maximum side is 4096 px. */
  columns?: 1 | 4 | 6 | 8 | 16;
  size?: 128 | 256 | 512 | 1024 | 2048;
  exposure?: number;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}
export interface SpriteSheet {
  canvas: HTMLCanvasElement;
  columns: number;
  rows: number;
  count: number;
  /** Square tile size in pixels. */
  size: number;
  /** Seconds per cycle. Zero for a still. */
  duration: number;
  /** Emitter origin relative to the top-left corner of one tile. */
  pivot: {x: number; y: number};
}
export function bakeSprites(renderer: WebGLRenderer, source: FireEffect, options?: SpriteOptions): Promise<SpriteSheet>;

import type { ForwardRefExoticComponent, RefAttributes, ReactNode, ReactElement } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import type { Effect, Settings, Quality, EffectName, Preset } from './index.js';

export type CinderEffectProps = Omit<ThreeElements['group'], 'ref' | 'children' | 'onComplete'> & {
  /** Named effect or a memoized preset from the studio. Changing this recreates the rig. */
  preset: EffectName | Preset;
  settings?: Partial<Settings>;
  /** Overrides settings.steps. Automatic sampling requires a CinderComposer. */
  quality?: Quality;
  /** Overrides settings.loop. */
  loop?: boolean;
  /** Starts automatically. Setting this to false pauses at the current frame. */
  playing?: boolean;
  /** An absolute time in seconds pauses playback for scrubbing. */
  time?: number;
  /** Enable in response to a user gesture if the browser restricts audio. */
  sound?: boolean;
  audioContext?: AudioContext;
  /** Fires once on natural completion of a non-looping effect. */
  onComplete?: (effect: Effect) => void;
};

export const CinderEffect: ForwardRefExoticComponent<CinderEffectProps & RefAttributes<Effect>>;

export interface CinderComposerProps {
  children?: ReactNode;
  /** Layer 1–31 reserved for Cinder's volume pass. Defaults to 29. */
  layer?: number;
  bloom?: boolean;
  /** Adjust ray march steps for rigs with automatic quality. */
  adapt?: boolean;
}

/** Optional HDR compositor. Mount once in a WebGL Canvas without another final render pass. */
export function CinderComposer(props: CinderComposerProps): ReactElement;

import {
  createContext, createElement, forwardRef, useContext, useImperativeHandle,
  useLayoutEffect, useRef, useState
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector2 } from 'three';
import { create, restore, qualities } from './engine/effect.js';
import { CinderStage } from './engine/stage.js';

const Composition = createContext(null);

// A regular effect fits into an existing Canvas and render pipeline. Allocate in
// a commit hook so discarded renders, StrictMode and Suspense cannot leak noise
// textures, audio nodes or stage registrations.
export const CinderEffect = forwardRef(function CinderEffect({
  preset, settings, quality, loop, playing = true, time,
  sound = false, audioContext, onComplete, ...transform
}, ref) {
  const container = useRef(null);
  const live = useRef(null);
  const composition = useContext(Composition);
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);

  useLayoutEffect(() => {
    const fx = typeof preset === 'string' ? create(preset) : restore(preset);
    live.current = { fx, initial: { ...fx.settings }, quality: fx.quality, patch: {} };
    container.current.add(fx);
    return () => {
      live.current = null;
      fx.dispose();
    };
  }, [preset]);

  useLayoutEffect(() => {
    if (!composition) return;
    const { fx } = live.current;
    composition.rigs.add(fx);
    if (composition.stage) fx.bind(composition.stage);
    return () => {
      composition.rigs.delete(fx);
      fx.unbind();
    };
  }, [composition, preset]);

  // Only patch changed props. Inline object literals should neither restart
  // playback nor clobber adaptive quality and imperative updates on the ref.
  useLayoutEffect(() => {
    const state = live.current, { fx, initial, patch } = state;
    const next = { ...settings };
    if (loop !== undefined) next.loop = loop;
    if (quality !== undefined) {
      if (!Object.hasOwn(qualities, quality)) throw Error('Unknown quality ' + quality);
      next.steps = qualities[quality];
    }
    const dirty = {};
    for (const key of Object.keys(patch)) {
      if (!Object.hasOwn(next, key)) dirty[key] = initial[key];
    }
    for (const key of Object.keys(next)) {
      if (next[key] !== patch[key]) dirty[key] = next[key];
    }
    if (quality !== state.lastQuality) {
      fx.quality = quality ?? state.quality;
      state.lastQuality = quality;
    }
    if (Object.keys(dirty).length) {
      fx.configure(dirty);
      invalidate();
    }
    state.patch = next;
  }, [preset, settings, quality, loop, invalidate]);

  useLayoutEffect(() => {
    live.current.fx.enableSound(sound, camera, audioContext);
  }, [preset, sound, camera, audioContext]);

  useLayoutEffect(() => {
    const { fx } = live.current;
    if (time !== undefined) fx.pause().seek(time);
    else if (playing) fx.resume();
    else fx.pause();
    invalidate();
  }, [preset, time, playing, invalidate]);

  useImperativeHandle(ref, () => live.current.fx, [preset]);
  useFrame((state, dt) => {
    if (!live.current) return;
    const { fx } = live.current;
    const running = fx.playing;
    fx.update(dt, state.camera);
    if (running && !fx.playing && fx.time >= fx.duration) onComplete?.(fx);
    if (fx.playing && fx.current.speed > 0) state.invalidate();
  });

  return createElement('group', { ...transform, ref: container });
});

// Optional single owner of the final render (priority 1). Bind a shared stage
// to every descendant CinderEffect, including effects loaded after a Suspense.
export function CinderComposer({ children, layer = 29, bloom = true, adapt = true }) {
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);
  const [ctx] = useState(() => ({ rigs: new Set(), stage: null, size: new Vector2() }));

  useLayoutEffect(() => {
    const stage = new CinderStage(gl, scene, camera, layer);
    ctx.stage = stage;
    for (const fx of ctx.rigs) fx.bind(stage);
    invalidate();
    return () => {
      ctx.stage = null;
      stage.dispose();
    };
  }, [gl, scene, camera, layer, ctx, invalidate]);

  useLayoutEffect(() => { invalidate(); }, [bloom, adapt, invalidate]);
  useFrame((state, dt) => {
    const { stage, size } = ctx;
    if (!stage) return;
    gl.getDrawingBufferSize(size);
    if (size.x < 1 || size.y < 1) return;
    if (size.x !== stage.composite.width || size.y !== stage.composite.height) {
      stage.setSize(size.x, size.y);
    }
    stage.bloom = bloom;
    if (adapt) stage.adapt(dt);
    stage.render(null, dt);
  }, 1);

  return createElement(Composition.Provider, { value: ctx }, children);
}

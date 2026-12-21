import React, { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { BufferAttribute, Color, MathUtils } from 'three';
import { CinderComposer, CinderEffect } from 'cinder-fire/react';

// A static basalt basin. Keep the contact area flat for the crater.
function shapeTerrain(geometry) {
  const p = geometry.attributes.position;
  const albedo = new Float32Array(p.count * 3);
  const stone = new Color('#5e534c');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i);
    const distance = Math.hypot(x, z);
    let ridge = 0, grain = 0;
    for (let octave = 0; octave < 6; octave++) {
      const f = 0.23 * 2.13 ** octave;
      grain = Math.sin(x * f + Math.cos(z * f * 0.7)) * Math.cos(z * f * 1.2 + x * f * 0.4);
      ridge += (1 - Math.abs(grain)) ** 2 * 0.5 ** octave;
    }
    const height = MathUtils.smoothstep(distance, 3, 9) * (0.16 * ridge + grain * 0.05)
      + MathUtils.smoothstep(-z, 10, 23) * (2.8 * ridge + 0.7 * Math.cos(0.1 * x));
    p.setZ(i, height);
    stone.toArray(albedo, i * 3);
    for (let j = 0; j < 3; j++) albedo[i * 3 + j] *= 0.25 + 0.51 * ridge + 0.19 * grain;
  }
  geometry.setAttribute('color', new BufferAttribute(albedo, 3));
  geometry.computeVertexNormals();
}

// Render <MeteorDemo /> in a React 19 app with Three.js and Fiber 9 installed.
// You can replace the preset name with a stable object imported from JSON.
// Remove CinderComposer when your game already owns the postprocessing pass.
export default function MeteorDemo() {
  const impact = useRef(null);
  function replay() {
    // Audio is opt-in and starts on a user gesture.
    impact.current?.enableSound(true).play();
  }

  return (
    <div style={{ position: 'relative', height: '100dvh', background: '#05070d' }}>
      <Canvas dpr={[1, 1.5]} camera={{ position: [2, 2.1, 11.2], fov: 37, near: 0.07, far: 110 }}
        onCreated={({ camera }) => camera.lookAt(0, 1.84, 0)}>
        <color attach="background" args={['#121b2b']} />
        <fog attach="fog" args={['#22304a', 12, 55]} />
        <hemisphereLight args={['#cfdeff', '#252334', 0.62]} />
        <directionalLight position={[-7, 2, -5]} color="#8aaaff" intensity={2.4} />
        <mesh rotation-x={-Math.PI / 2} position-y={-0.025}>
          <planeGeometry args={[82, 82, 360, 360]} onUpdate={shapeTerrain} />
          <meshStandardMaterial vertexColors roughness={0.92} />
        </mesh>
        <CinderComposer>
          <CinderEffect ref={impact} preset="MeteorImpact" quality="auto" loop
            position={[0, 0, 0]} settings={{ wind: 0.14, debris: true }} />
        </CinderComposer>
      </Canvas>
      <button onClick={replay} style={{
        position: 'absolute', bottom: 24, left: 24, border: '1px solid #ffffff36',
        background: '#11131adb', color: '#fff', borderRadius: 8, padding: '12px 18px',
        cursor: 'pointer'
      }}>Replay with sound</button>
    </div>
  );
}

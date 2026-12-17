import * as T from 'three';
import art from './aurora.webp';

function ember(note: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const c = canvas.getContext('2d')!;
  const glow = c.createRadialGradient(48, 44, 0, 48, 44, 44);
  glow.addColorStop(0, note ? '#ffa12488' : '#fff5baff');
  glow.addColorStop(0.25, note ? '#f176004a' : '#fc800074');
  glow.addColorStop(1, '#fb660000');
  c.fillStyle = glow;
  c.fillRect(0, 0, 96, 96);
  const tail = c.createLinearGradient(48, 44, 48, 90);
  tail.addColorStop(0, '#ffe99a');
  tail.addColorStop(0.33, '#ffbf4f99');
  tail.addColorStop(1, '#ff9a1c00');
  c.fillStyle = note ? '#ffe288' : tail;
  c.shadowColor = '#ff930a';
  c.shadowBlur = 5;
  c.fill(
    new Path2D(
      note
        ? 'M45 55V17Q48 14 51 18C51 29 75 31 64 48Q65 38 52 36V60C52 74 24 76 29 64Q33 53 45 55Z'
        : 'M48 18L51 40L62 44L51 47L47 90L45 47L33 44L45 41Z',
    ),
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function aurora(scene: T.Scene, sky: T.MeshBasicMaterial, invalidate: () => void) {
  // Settle even if only this optional file is unavailable. The shutter and
  // the rest of Nightfall must remain usable with the unlit panorama.
  let loaded = false;
  function settled() {
    loaded = true;
    invalidate();
  }
  const map = new T.TextureLoader().load(art, settled, undefined, settled);
  map.colorSpace = T.SRGBColorSpace;
  const clock = { value: 0 };
  // Shade the existing city texture. Its distant blues carry the light
  // while nearer trees, tower windows and every 3D subject occlude it.
  sky.onBeforeCompile = (shader) => {
    shader.uniforms.curtain = { value: map };
    shader.uniforms.hour = clock;
    shader.fragmentShader =
      'uniform sampler2D curtain; uniform float hour;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec2 st = (vMapUv-vec2(.19,.57))/vec2(.62,.43);
      if (st.y > 0. && st.x>0. && st.x<1.) {
        // The city's blue glass shares the hue of the sky. Keep the
        // spires fixed in panorama coordinates while the light moves.
        vec2 p = vec2(st.x*1152., (1.-st.y)*384.);
        vec4 step1 = max(abs(p.x-vec4(407.,537.,722.,782.))-vec4(20.,12.,15.,13.),
                         vec4(226.,142.,78.,224.)-p.y);
        vec4 step2 = max(abs(p.x-vec4(244.,519.,701.,952.))-vec4(27.,9.,10.,27.),
                         vec4(180.,166.,166.,201.)-p.y);
        vec4 towers = min(step1,step2);
        vec2 gap = min(towers.xy,towers.zw);
        float glass = smoothstep(-2.,5.,min(gap.x,gap.y));
        float air = smoothstep(.005,.049,diffuseColor.b-max(diffuseColor.r,diffuseColor.g));
        float sway = smoothstep(.04,.16,distance(st,vec2(.5,.26)));
        // Let the filaments diffuse to blue above the normal gate in
        // tall photographs, with a wider swirl near the canopy.
        float top = smoothstep(.53,.82,st.y);
        st.x += sway * ((.012+.018*top)*sin(st.y*9.+hour*.22+st.x*10.)+.005*sin(st.y*13.-hour*.31));
        st.y += sway * (.012*sin(st.x*19.+hour*.42) + .006*sin(st.x*33.-hour*.62));
        vec3 rays = texture2D(curtain,st).rgb;
        rays *= mix(vec3(1.),vec3(.10,.14,.46),top);
        diffuseColor.rgb += rays * glass * (.045+.955*air);
      }`,
      );
  };

  // Two small batches, animated by the same clock as the park. A still
  // frame or a paused camera does not schedule any additional work.
  const dust = [false, true].map((note) => {
    const mat = new T.MeshBasicMaterial({
      map: ember(note),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(), mat, note ? 13 : 88);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const mote = new T.Object3D();
  return {
    ready: () => loaded,
    animate(t: number) {
      clock.value = t;
      dust.forEach((mesh, k) => {
        for (let i = 0; i < mesh.count; i++) {
          const seed = i + 97 * k,
            speed = 0.074 + 0.011 * (i % 5),
            phase = (seed * 0.618 + t * speed) % 1;
          const a = seed * 35.7 + t * 0.37;
          const spread = k ? 1.6 + 1.85 * ((seed * 0.73) % 1) : 1.1 + 4.4 * ((seed * 0.73) % 1);
          // Curl behind the birds as the notes rise. Their eyes stay clear.
          const z = T.MathUtils.lerp(
            spread * 0.55 * Math.cos(a),
            -1.8,
            T.MathUtils.smoothstep(phase, 0.18, 0.48),
          );
          mote.position.set(spread * Math.sin(a), 0.1 + phase * 5.4, z);
          // The long point trails the tangent of the particle's path.
          mote.rotation.z = k
            ? 0.36 * Math.sin(a * 1.6)
            : -Math.atan2(0.37 * spread * Math.cos(a), 5.4 * speed);
          const scale = (k ? 0.44 : 0.22 + 0.075 * (i % 3)) * Math.sin(phase * Math.PI) ** 0.53;
          mote.scale.setScalar(scale);
          mote.updateMatrix();
          mesh.setMatrixAt(i, mote.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
    dispose() {
      map.dispose();
      for (const mesh of dust) mesh.material.map?.dispose();
    },
  };
}

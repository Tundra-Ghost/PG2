import {
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  type BufferGeometry,
} from 'three';
import { breadDial, grains, wheelBank } from './BreadDial';

const { sin, cos, PI } = Math;

// A small reflected studio for the brass. Everything shares a single
// program, including the baked enamel and the moving grain train. Colour
// ramps are already in display RGB for this transparent canvas.
function lightBox() {
  return new ShaderMaterial({
    uniforms: { seconds: { value: 0 }, sun: { value: new Vector2() }, glide: { value: 0 } },
    vertexShader: `
     attribute vec4 finish;
     attribute vec2 heating;
     varying vec4 alloy;
     varying vec3 at, tilt;
     varying vec2 fire;
     uniform float seconds;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       at=p.xyz;
       tilt=normalMatrix*normal;
       alloy=finish;
       float age=seconds-heating.x;
       fire=vec2(heating.y,smoothstep(0.,.34,age));
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader: `
     varying vec4 alloy;
     varying vec3 at, tilt;
     varying vec2 fire;
     uniform vec2 sun;
     uniform float glide;

     float ribbon(float x,float w){
       return 1.-smoothstep(.0,w,abs(x));
     }

     void main(){
       vec2 xy=at.xy*.01;
       float radius=length(xy);
       vec3 core=mix(vec3(.022,.032,.081),vec3(.060,.095,.188),smoothstep(.11,.44,radius));
       if(radius<.438){gl_FragColor=vec4(core,1.);return;}
       vec3 n=normalize(tilt);
       vec3 ray=reflect(normalize(vec3(xy*.53,-1.)),n);
       float metal=alloy.a;

       float horizon=ray.x+ray.y*.63+glide;
       float key=max(0.,dot(n,vec3(-.48,.59,.64)));
       float mirror=.46*ribbon(horizon+.36,.26)+.42*ribbon(horizon-.77,.33);
       float seam=ribbon(horizon+.318,.072)+.61*ribbon(horizon-.735,.108);
       float flame=ribbon(ray.y-.25*ray.x+.92,.23);
       float vault=ribbon(ray.y-.96,.26);
       vec3 colour=alloy.rgb*(.39+.52*key+.123*xy.y);
       colour+=metal*(mirror*alloy.rgb+.44*seam*vec3(1.,.927,.72));
       colour+=metal*(vault*vec3(.28,.36,.55)+flame*vec3(.38,.20,.036));
       float heat=fire.y;
       vec3 lit=mix(colour*vec3(.75,.73,.7),colour*vec3(1.13,1.12,.98)+vec3(.48,.266,.102),heat);
       colour=mix(colour,lit,fire.x);
       // A single steady reflection follows the whole track. There is no
       // tick flash or burst between neighbouring grains.
       vec2 offset=xy-sun;
       float falloff=1.-smoothstep(.0,.034,dot(offset,offset));
       colour+=falloff*falloff*vec3(.44,.25,.077);
       gl_FragColor=vec4(colour,1.);
     }`,
  });
}

export function breadClock(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    // The caller downsamples the larger buffers for the phone overlay.
    // Reserve multisampling for the small buffers that need edge smoothing.
    antialias: canvas.width < 540,
    powerPreference: 'low-power',
  });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-109, 109, 109, -109, 0.1, 400);
  camera.position.z = 170;
  const material = lightBox();
  const parts = breadDial();
  function place(geometry: BufferGeometry, x = 0, y = 0) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, 0);
    scene.add(mesh);
    return mesh;
  }
  place(parts.casework);
  place(parts.bridge);
  const crest = place(parts.crest, 0, 62);
  const ring = place(parts.ring);
  const grainTrain = place(parts.sheaf);
  const balance = place(parts.balance, 0, -63);
  const wheels = wheelBank.map(({ x, y, origin, ratio, satellite }) => ({
    wheel: place(satellite ? parts.satellite : parts.wheel, x, y),
    origin,
    ratio,
  }));
  let live = true;
  return {
    render(elapsedMs: number) {
      if (!live) return;
      const t = Math.max(0, Math.min(5.4, elapsedMs * 0.001));
      const beat = Math.floor(t),
        within = t - beat;
      // The escapement releases two teeth at a time. Let the train coast
      // through the remainder of the second, then lock on the fifth beat.
      const u = Math.min(1, within / 0.53);
      const wind = Math.min(5, beat + 0.85 * (3 - 2 * u) * u * u + 0.15 * within);
      material.uniforms.seconds.value = t;
      ring.rotation.z = (wind * PI) / 15;
      grainTrain.rotation.z = (-PI * wind) / grains;
      const heading = (Math.min(5, t) * 0.4 - 0.032) * PI - grainTrain.rotation.z;
      material.uniforms.sun.value.set(0.846 * sin(heading), 0.846 * cos(heading));
      material.uniforms.glide.value = 0.18 * sin(t * 1.13 - 0.74);
      balance.rotation.z = 0.61 * sin(t * PI * 2 - 0.49);
      for (const { wheel, origin, ratio } of wheels) {
        wheel.rotation.z = origin + (ratio * wind * PI * 2) / 9;
      }
      crest.rotation.x = 0.034 * sin(PI * 2 * t);
      renderer.render(scene, camera);
    },
    dispose() {
      if (!live) return;
      live = false;
      for (const geometry of Object.values(parts)) geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

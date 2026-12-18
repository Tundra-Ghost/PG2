import * as T from 'three';

import type { TideFrame } from './tideRenderer';

// Orthographic projection shortens a floor step by sin(elevation).
// Stretch only the river bed and cell spacing, never the turned pieces.
const elevation = 0.53;
export const depth = 1 / elevation;
export const worldX = (at: number) => (at % 6) - 2.5;
export const worldZ = (at: number) => (Math.floor(at / 6) - 2.5) * depth;

export function tideCamera() {
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 45);
  camera.position.set(0, 15 * elevation, 15 * Math.sqrt(1 - elevation * elevation));
  camera.lookAt(0, 0, 0);
  return camera;
}

// A tiny repeatable source of mineral grain. Bilinear samples at several
// scales give the graphite and salt veins without a texture download.
function speckles() {
  const side = 128;
  const data = new Uint8Array(side * side * 4);
  let x = 2937;
  for (let i = 0; i < data.length; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    data[i] = x & 255;
  }
  const map = new T.DataTexture(data, side, side);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

const vertexShader = `
 attribute vec4 tile;
 varying vec4 face;
 varying vec2 uvCell,uvBed;
 varying vec3 N;
 void main(){
   face=tile;
   vec4 p=instanceMatrix*vec4(position,1.);
   uvCell=position.xz*vec2(1.,.53);
   uvBed=p.xz*vec2(1.,.53);
   N=normal;
   gl_Position=projectionMatrix*modelViewMatrix*p;
 }
`;

const fragmentShader = `
 uniform sampler2D rock;
 uniform float swell;
 varying vec4 face;
 varying vec2 uvCell,uvBed;
 varying vec3 N;
 float line(float x,float w) {
   float aa=max(.002,fwidth(x)*.62);
   return 1.-smoothstep(max(0.,w-aa),w+aa,abs(x));
 }
 float plume(vec2 p,float r){
   float f=(p.y+.164)/.325;
   float curve=sin(f*6.06+r)*.032;
   float end=smoothstep(.0,.224,f)*(1.-smoothstep(.78,1.,f));
   return line(p.x+curve,.011+.016*end)*end;
 }
 void main(){
   vec2 u=uvCell;
   vec2 v=abs(u);
   vec2 p=uvBed;
   float flow=face.x, occupied=face.y;
   float rim=min(.5-max(v.x,v.y),(.948-v.x-v.y)*.707);
   vec2 uv=mix(p,p.yx,face.z)*vec2(1.26,1.)+face.w;
   vec4 fog=texture2D(rock,uv*.021);
   vec4 stratum=texture2D(rock,uv*.061);
   vec4 grit=texture2D(rock,uv*.431);
   float grains=texture2D(rock,p*1.21).g;
   float trace=uv.y+uv.x*.52+fog.g*.433+stratum.r*.124+grit.g*.041;
   float mineral=sin(trace*11.4)+.73*fog.r;
   float vein=pow(max(0.,1.-abs(mineral)),14.);
   float vignette=clamp(dot(p,p)*.044,0.,.9);
   vec3 warm=vec3(1.,.748,.415);
   vec3 cool=vec3(.476,.785,1.);
   vec3 stone=mix(vec3(.078,.134,.228),vec3(.205,.307,.412),face.z);
   float grain=(grains-.5)*.043+(grit.g-.5)*.05+(fog.b+stratum.g-1.)*.076;
   stone+=vec3(grain)+cool*(vein*.154+.088*pow(fog.r,3.));
   stone*=1.-.471*vignette;
   stone+=vec3(.093,.076,.142)*(.5+.5*cos(p.x+1.+p.y*1.27))*smoothstep(.53,2.7,p.y);
   stone+=vec3(.096,.055,.024)*pow(max(0.,1.-abs(p.x+p.y*.53+2.44)*.58),2.);
   stone*=.721+.279*smoothstep(.01,.22,rim);
   // Etched corners, stepped brass lip and a burnished stud.
   float etch=line(rim-.056,.0043)*(.19+.69*smoothstep(.23,.47,min(v.x,v.y)));
   float gold=.49+.253*fog.r+.131*cos(p.x*5.-p.y*2.4)+.17*grains;
   vec3 bronze=warm*gold;
   vec3 color=mix(stone,bronze,.55*etch);
   if(flow>.001) {
     // A tide square remains bright at the edges under a pawn. The
     // engraved pair of swells and rising wisps also read in greyscale.
     float phase=p.x*7.57+swell+sin(p.y*3.82+fog.r*3.);
     float channel=sin(phase+sin(p.y*10.9+swell*.9)*.396);
     float web=sin(phase*.59+p.y*8.97+swell*.86);
     float net=pow(max(0.,1.-abs(channel-web)*.824),9.);
     vec3 water=mix(vec3(.037,.246,.376),vec3(.047,.627,.721),.47+.25*channel+.26*web);
     water+=vec3(.163,.321,.326)*(net+.194*stratum.g+.312*grit.b);
     water+=grain+.27*cool*(1.-smoothstep(.021,.185,rim));
     vec3 foam=vec3(.653,1.,.987);
     float glyph=max(plume(u*vec2(1.,-1.),.514),max(plume(vec2(u.x-.119,-u.y*1.14),.027),plume(vec2(u.x+.119,-u.y*1.14),1.121)));
     float wave=line(length(vec2(u.x*.455,(u.y-.159)*1.66))-.116,.01)*smoothstep(.141,.171,u.y);
     float strokes=max(glyph,wave);
     float lip=line(rim-.045,.013);
     water=mix(water,foam,.826*lip);
     water=mix(water,foam,strokes*(1.-occupied));
     color=mix(color,water,flow);
   }
   float edge=1.-smoothstep(.025,.046,rim);
   vec3 n=normalize(N);
   float light=clamp(dot(n,vec3(-.544,.37,-.745)),.028,1.);
   vec3 metal=mix(bronze,vec3(.481,.962,1.),flow);
   vec3 side=metal*(.182+.92*light);
   color=mix(color,side,edge);
   color+=metal*.328*line(rim-.031,.005);
   float rivet=length(v-.407);
   color=mix(color,bronze*.411,1.-smoothstep(.028,.038,rivet));
   color=mix(color,metal*.993,1.-smoothstep(.013,.023,length(v-.412)));
   gl_FragColor=vec4(color,1.);
 }`;

/** Thirty-six bevelled quay blocks in a single indexed draw. The narrow
 * channel between stones is cleared to the renderer's waterline colour. */
export function tideStage(scene: T.Scene) {
  const shape = new T.Shape();
  const limit = 0.461,
    cut = 0.414;
  shape.moveTo(-limit, -cut);
  for (const [x, z] of [
    [-cut, -limit],
    [cut, -limit],
    [limit, -cut],
    [limit, cut],
    [cut, limit],
    [-cut, limit],
    [-limit, cut],
  ])
    shape.lineTo(x, z);
  shape.closePath();
  const slab = new T.ExtrudeGeometry(shape, {
    depth: 0.051,
    bevelSegments: 1,
    bevelThickness: 0.038,
    bevelSize: 0.027,
    bevelEnabled: true,
  });
  slab
    .rotateX(-Math.PI / 2)
    .scale(1, 1, depth)
    .translate(0, -0.089, 0);
  const slots = new T.InstancedBufferAttribute(new Float32Array(36 * 4), 4);
  slab.setAttribute('tile', slots);
  const map = speckles();
  const glaze = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { rock: { value: map }, swell: { value: 0 } },
  });
  const floor = new T.InstancedMesh(slab, glaze, 36);
  floor.frustumCulled = false;
  const matrix = new T.Matrix4();
  for (let i = 0; i < 36; i++) floor.setMatrixAt(i, matrix.makeTranslation(worldX(i), 0, worldZ(i)));
  scene.add(floor);
  function lay(frame: TideFrame, from?: TideFrame, blend = 1) {
    const wet = frame.steam;
    const first = from?.steam ?? wet;
    for (let i = 0; i < 36; i++) {
      const now = Number(wet.includes(i));
      const before = Number(first.includes(i));
      const busy =
        frame.coats.some((coat) => coat.at === i) ||
        frame.helpers.some((h) => h.at === i) ||
        frame.rags.includes(i);
      slots.setXYZW(
        i,
        before + (now - before) * blend,
        Number(busy),
        1 - ((i + Math.floor(i / 6)) % 2),
        i * 1.733,
      );
    }
    slots.needsUpdate = true;
  }
  return {
    lay,
    glaze,
    dispose() {
      floor.dispose();
      slab.dispose();
      glaze.dispose();
      map.dispose();
    },
  };
}

import * as T from 'three';
import { bishop, coat, knight, rags, rook } from './tideCourt';
import { depth } from './tideStage';

export type Figure = 'rook' | 'bishop' | 'knight' | 'coat' | 'rags';

function finish() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
   attribute vec4 finish;
   attribute vec4 tale;
   varying vec4 polish,role;
   varying vec3 normalV,pos;
   void main(){
     polish=finish;role=tale;
     vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
     normalV=normalMatrix*mat3(instanceMatrix)*normal;
     pos=position;
     gl_Position=projectionMatrix*p;
   }
  `,
    fragmentShader: `
    varying vec4 polish,role;
    varying vec3 normalV,pos;
    void main(){
      vec3 N=normalize(normalV);
      if(N.z<0.)N=-N;
      vec3 ray=reflect(vec3(0.,0.,-1.),N);
      float lip=pow(max(0.,1.-N.z),2.);
      float key=dot(N,vec3(-.65,.46,.59));
      float bright=max(key,0.);
      float glint=pow(max(0.,dot(ray,vec3(-.59,.563,.58))),8.);
      float slot=1.-smoothstep(0.,.216,abs(ray.x-ray.y*.29+.51));
      float strip=1.-smoothstep(0.,.115,abs(ray.x-ray.y*.23-.56));
      float rim=1.-smoothstep(0.,.194,abs(ray.y+.684));
      vec3 bronze=vec3(1.,.702,.323),aqua=vec3(.381,.892,1.);
      vec3 c=polish.rgb;
      float alloy=min(1.,polish.a);
      float ink=role.x;
      float help=1.-step(.5,role.w);
      float enemy=step(.51,role.w)*(1.-step(1.51,role.w));
      vec3 magic=mix(vec3(.754,.47,1.),vec3(1.,.437,.162),ink*.476);
      float wet=role.z;
      if(alloy<0.) {
        if(alloy < -3.5)c=ink>=-alloy-3.5?vec3(1.,.686,.239):vec3(.163,.076,.166);
        else if(alloy < -1.5 && alloy > -2.5)c=mix(vec3(.075,.318,.364),aqua,role.y);
        else c=magic*(.74+.43*glint+.36*bright);
      } else {
        c*=.537+.463*bright+.121*key;
        c+=alloy*(glint*vec3(.731,.712,.578)+slot*vec3(.328,.27,.21)+strip*aqua*.277+rim*bronze*.221);
        if(enemy>.1){
          float shell=pow(max(0.,1.-N.z),1.5);
          c*=.61; c+=magic*(shell*.718+slot*.103+glint*.263);
          c+=vec3(.176,.148,.245)*bright*(.78+.22*ray.x);
          c*=.923-.044*ink;
        } else if(help>.1) {
          c=mix(c,c*vec3(1.,.77,.396)+vec3(.21,.089,.011),role.y*.442);
          c+=vec3(.091,.081,.072)*slot;
          if(polish.a>1.){
            vec2 mitre=vec2(pos.x,.781*pos.y-.53*pos.z)-vec2(-.086,.317);
            float run=dot(mitre,vec2(.672,.741));
            float seam=dot(mitre,vec2(.741,-.672));
            float edge=max(abs(seam),.027-run);
            float blur=max(.003,fwidth(edge)*.62);
            c+=bronze*.189*(1.-smoothstep(.035,.048,edge));
            c=mix(c,vec3(.14,.06,.035),1.-smoothstep(.023-blur,.023+blur,edge));
          }
          c+=role.y*(.205*bronze+.379*glint);
        }
        c+=aqua*lip*(.21+.353*wet);
        c+=vec3(.04,.132,.177)*wet*(1.-smoothstep(.07,.329,pos.y));
        c*=.926+.074*smoothstep(.04,.369,pos.y);
      }
      gl_FragColor=vec4(c,1.);
    }
  `,
  });
}

function shade() {
  const quad = new T.PlaneGeometry(1.26, 1.09);
  quad.rotateX(-Math.PI / 2);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
     attribute vec4 tone;
     varying vec4 mood;
     varying vec2 at;
     void main(){
       mood=tone;at=(uv-.5)*2.;
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec4 mood;
     varying vec2 at;
     void main(){
       vec2 p=at;
       float d=length(p);
       float fall=length(p-vec2(.224,.082));
       float point=1.-smoothstep(.265,.485,d);
       float contact=1.-smoothstep(.18,.768,fall);
       float steam=smoothstep(.253,.418,d)*(1.-smoothstep(.442,.928,d));
       vec3 ink=mix(vec3(.461,.15,1.),vec3(.95,.29,.16),mood.x*.499);
       vec3 halo=mix(ink,vec3(1.,.81,.346),mood.z);
       float a=mix(.054,.439,max(mood.y,mood.z))*(1.-mood.w);
       gl_FragColor=vec4(mix(vec3(.014,.021,.074),halo,steam*a),max(point*.995,contact*.753)+steam*a*.461);
     }`,
  });
  const shadow = new T.InstancedMesh(quad, mat, 64);
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const tone = new T.InstancedBufferAttribute(new Float32Array(64 * 4), 4);
  quad.setAttribute('tone', tone);
  shadow.frustumCulled = false;
  shadow.renderOrder = 1;
  return { shadow, tone };
}

export function court(scene: T.Scene) {
  const forms = { rook: rook(), bishop: bishop(), knight: knight(), coat: coat(), rags: rags() };
  const varnish = finish();
  const groups = {} as Record<Figure, { mesh: T.InstancedMesh; attribute: T.InstancedBufferAttribute }>;
  for (const kind of Object.keys(forms) as Figure[]) {
    const geometry = forms[kind];
    const mesh = new T.InstancedMesh(geometry, varnish, 40);
    const attribute = new T.InstancedBufferAttribute(new Float32Array(40 * 4), 4);
    attribute.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('tale', attribute);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    groups[kind] = { mesh, attribute };
    scene.add(mesh);
  }
  const list = Object.values(groups);
  const { shadow, tone } = shade();
  scene.add(shadow);
  const matrix = new T.Object3D();
  function begin() {
    for (const { mesh } of list) mesh.count = 0;
    shadow.count = 0;
  }
  function place(
    kind: Figure,
    x: number,
    z: number,
    lift: number,
    scale: number,
    turn: number,
    ink: number,
    selected: number,
    wet: boolean,
  ) {
    if (scale <= 0.002) return;
    const { mesh, attribute } = groups[kind];
    const y = kind === 'rags' ? 0.087 : 0.185;
    const at = mesh.count++;
    const width = scale * (1 + 0.035 * selected);
    matrix.position.set(x, lift + 0.01, z + y * depth);
    matrix.rotation.set(0, turn, 0);
    matrix.scale.set(width, width * 0.92, width);
    matrix.updateMatrix();
    mesh.setMatrixAt(at, matrix.matrix);
    attribute.setXYZW(at, ink, selected, Number(wet), kind === 'coat' ? 1 : kind === 'rags' ? 2 : 0);
    matrix.position.y = 0.009;
    matrix.rotation.y = 0;
    const size = width * (1 - lift * 0.75);
    matrix.scale.set(size, size, size * depth * 0.751);
    matrix.updateMatrix();
    shadow.setMatrixAt(shadow.count, matrix.matrix);
    tone.setXYZW(shadow.count++, ink, Number(kind === 'coat'), selected, Number(kind === 'rags'));
  }
  function finishFrame() {
    for (const { mesh, attribute } of list) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      attribute.needsUpdate = true;
    }
    shadow.instanceMatrix.needsUpdate = true;
    tone.needsUpdate = true;
  }
  function dispose() {
    for (const { mesh } of list) {
      mesh.dispose();
      mesh.geometry.dispose();
    }
    varnish.dispose();
    shadow.material.dispose();
    shadow.geometry.dispose();
    shadow.dispose();
  }
  return { begin, place, finishFrame, dispose };
}

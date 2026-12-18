import * as T from 'three';
import { dove, wing } from './ManglePaper';
import { lifetime, type Passage } from './tideMotion';
import { worldX } from './tideStage';

const capacity = 37; // Up to a full tide of interceptions, plus a direct capture.
const drops = 18;
const { smoothstep } = T.MathUtils;

function spray() {
  const geom = new T.PlaneGeometry(1, 1);
  const data = new T.InstancedBufferAttribute(new Float32Array(capacity * drops * 3), 3);
  geom.setAttribute('drop', data);
  data.setUsage(T.DynamicDrawUsage);
  const mist = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec3 drop;
    varying vec3 ink;
    varying vec2 p;
    void main(){
      ink=drop;
      p=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec3 ink;
    varying vec2 p;
    void main(){
      vec3 tone=ink.x<.5?vec3(.47,.977,1.):ink.x<1.5?vec3(.783,.347,1.):vec3(1.,.543,.153);
      float d=length(p);
      float body=pow(max(0.,1.-d*d),3.);
      if(ink.y>.5){
        vec2 q=abs(p);
        float star=max(0.,1.-q.x-q.y-q.x*q.y*16.);
        tone=mix(tone,vec3(1.,1.,.96),sqrt(star));
        body=min(1.,star*3.+body*.37);
      }else if(ink.x>1.5){
        // Flakes of gilding for a lost white piece, deep ink for a return.
        vec2 point=abs(p);
        tone=mix(tone,vec3(1.,.97,.61),step(0.,p.x));
        body=1.-smoothstep(.61,.94,point.x*1.68+point.y);
      }else if(ink.x>.5){
        tone=mix(vec3(.113,.036,.189),tone,smoothstep(.38,.699,d));
        body=1.-smoothstep(.63,.96,d);
      }
      gl_FragColor=vec4(tone,ink.z*body);
    }`,
  });
  const mesh = new T.InstancedMesh(geom, mist, capacity * drops);
  mesh.renderOrder = 2;
  return { mesh, data };
}

/** Folded passengers and mist travel in a camera-aligned plane, in front
 * of the board. Each rescued coat gets independent creases and a flight. */
export function tideWake(scene: T.Scene, camera: T.Camera) {
  const ribbon = new T.Group();
  ribbon.quaternion.copy(camera.quaternion);
  scene.add(ribbon);
  const paper = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute vec4 finish;
      varying vec3 colorV;
      void main(){
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        float glint=abs(dot(n,vec3(-.37,.54,.756)));
        colorV=finish.rgb*(.874+.207*glint);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 colorV;
      void main(){gl_FragColor=vec4(colorV,1.);}`,
  });
  const body = new T.InstancedMesh(dove(), paper, capacity);
  const fore = new T.InstancedMesh(wing(false), paper, capacity);
  const rear = new T.InstancedMesh(wing(true), paper, capacity);
  const { mesh: mist, data } = spray();
  const all = [body, fore, rear, mist];
  for (const mesh of all) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    ribbon.add(mesh);
  }
  const pose = new T.Object3D(),
    hinge = new T.Object3D(),
    m = new T.Matrix4();

  function release(x: number, y: number, t: number, index: number, follow: boolean) {
    const size = 0.43 * smoothstep(t, 0, 0.23) * (1 - smoothstep(t, 0.614, 1));
    const ascent = 0.048 + 1.24 * t;
    // A second passenger at the same crossing banks off the first flight path.
    const turn = x < -2 ? 0.071 : follow ? 0.191 : -1.073;
    const bank = follow && x < 2 ? 0.212 * Math.sin(t * Math.PI) : 0;
    pose.position.set(x + turn * t * t + bank, y + ascent, 8 + index * 0.033);
    pose.scale.setScalar(size);
    pose.rotation.set(0, follow ? 0.213 : -0.071, (follow ? -0.353 : -0.116) - 0.133 * t);
    pose.updateMatrix();
    body.setMatrixAt(body.count++, pose.matrix);
    const flap = 0.593 - 0.566 * Math.sin(t * 16.12 + (follow ? 1.39 : -0.941));
    hinge.position.set(-0.237, 0.042, 0.256);
    hinge.rotation.x = flap;
    hinge.scale.y = 1;
    hinge.updateMatrix();
    fore.setMatrixAt(fore.count++, m.multiplyMatrices(pose.matrix, hinge.matrix));
    hinge.position.set(-0.174, 0.095, -0.231);
    hinge.rotation.x = -0.134 - flap * 0.72;
    hinge.scale.y = 0.876;
    hinge.updateMatrix();
    rear.setMatrixAt(rear.count++, m.multiplyMatrices(pose.matrix, hinge.matrix));
  }
  function show(move: Passage | undefined, elapsed: number) {
    for (const mesh of all) mesh.count = 0;
    if (move)
      for (const b of move.bursts) {
        const t = (elapsed - b.delay) / lifetime(b);
        if (t <= 0 || t >= 1) continue;
        const x = worldX(b.at),
          y = 2.5 - Math.floor(b.at / 6);
        const style = b.kind === 'wash' ? 0 : b.kind === 'ink' ? 1 : 2;
        if (style === 0)
          release(
            x,
            y,
            t,
            body.count,
            move.bursts.some((a) => a.at === b.at && a.delay < b.delay),
          );
        for (let i = 0; i < drops; i++) {
          const a = i * 2.4 + b.at;
          const spark = i % 2;
          const u = Math.min(1, t * (1.13 + (i % 4) * 0.15));
          const speed = (0.287 + 0.069 * (i % 6)) * (1 - (1 - u) ** 3);
          const size = (spark ? 0.197 : style ? 0.124 : 0.582) * (1 - u * u);
          const alpha = (1 - u) * smoothstep(u, 0, 0.09) * (spark ? 1.81 : style ? 1.19 : 0.52);
          if (alpha <= 0.002) continue;
          m.makeScale(size, size * (style ? 0.98 : 1.29), 1);
          m.setPosition(x + speed * Math.cos(a), y + speed * Math.sin(a) + (style ? -0.215 : 0.27) * u, 7);
          mist.setMatrixAt(mist.count, m);
          data.setXYZ(mist.count++, style, spark, alpha);
        }
      }
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    if (mist.visible) data.needsUpdate = true;
  }
  function dispose() {
    for (const mesh of all) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    mist.material.dispose();
    paper.dispose();
  }
  return { show, dispose };
}

import * as T from 'three';

/** Two low wisps, a few thin-film bubbles and a brief spray of paper
 * fibres when the ticket folds. One draw. Never allocate in the frame loop. */
export function steam() {
  const geometry = new T.BufferGeometry();
  const position: number[] = [],
    index: number[] = [],
    particle: number[] = [];
  for (let i = 0; i < 36; i++) {
    const n = position.length / 3;
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        position.push(x, y, 0);
        particle.push(i);
      }
    index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('particle', new T.Float32BufferAttribute(particle, 1));
  geometry.setIndex(index);
  geometry.boundingBox = new T.Box3(new T.Vector3(-1.64, -0.9, 0.4), new T.Vector3(1.64, 1.78, 1.41));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { seconds: { value: 0 }, progress: { value: 0 }, ripple: { value: 1 } },
    vertexShader: `
      uniform float seconds,progress,ripple;
      attribute float particle;
      varying vec2 at;
      varying float age,kind,pulse;
      void main(){
        float i=particle;
        at=position.xy;
        float side=mod(i,2.)*2.-1.;
        float q=fract(i*.61803);
        float rate=(.168+q*.187)*seconds;
        age=fract(rate+i*.7123);
        kind=i;
        pulse=1.;
        vec3 center;
        if(i<12.){
          float t=age*3.14159;
          center=vec3(side*(.92+.24*cos(.92*i+t*.85)+.21*sin(4.*t+i)),.22+1.207*age,.418+.17*q);
          center.xy+=at*vec2(.123+.12*age,.19+.16*age);
        } else if(i<25.){
          center=vec3(side*(.925+.47*q+.154*sin(age*4.+i)),-.593+age*1.513,.662);
          center.xy+=at*(.019+.049*q)*(.6+.66*age);
        } else {
          float launch=smoothstep(.61+q*.11,.954+q*.04,progress);
          center=vec3(side*(.22+1.226*launch),-.79+(.68+q*1.41)*launch,1.405);
          center.xy+=at*(.031+.066*q);
          pulse=max(0.,sin(launch*3.14159265))*ripple;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center,1.);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying float age,kind,pulse;
      void main(){
        float radius=length(at);
        float alpha=sin(age*3.14159);
        vec3 color;
        if(kind<12.){
          float curl=at.x+.27*sin(age*6.+at.y*4.+kind);
          float dist=dot(vec2(curl,at.y),vec2(curl,at.y));
          alpha*=.177*pow(max(0.,1.-dist),2.);
          color=vec3(.75,.887,1.);
        } else if(kind<25.) {
          alpha*=.71*(1.-smoothstep(.795,1.,radius))*(.15+.85*smoothstep(.315,.86,radius));
          float glint=length(at-vec2(-.491,.475));
          alpha+=.421*alpha*(1.-smoothstep(.08,.342,glint));
          color=mix(vec3(.926,.667,1.),vec3(.521,1.,.987),.5+.5*at.y);
          color+=vec3(.59)*(1.-smoothstep(.121,.3,glint));
        } else {
          alpha=pulse*(1.-smoothstep(.58,1.,sqrt(abs(at.x))+sqrt(abs(at.y))));
          color=vec3(1.,.849,.538);
        }
        gl_FragColor=vec4(color,alpha);
      }`,
  });
  const cloud = new T.Mesh(geometry, material);
  cloud.frustumCulled = false;
  return cloud;
}

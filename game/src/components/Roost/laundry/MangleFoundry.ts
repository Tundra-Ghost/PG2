import * as T from 'three';

export type Point = [number, number, number];
export type Outline = [number, number][];
export type Finish = readonly [number, number];

// Base lacquer in display RGB, followed by the strength of the metal
// reflection. The rollers, jewels and vellum use their own responses.
export const iron = [0x293454, 0.46] as const,
  enamel = [0x142341, 0.49] as const,
  recess = [0x090f20, 0.17] as const,
  brass = [0xb96b35, 0.79] as const,
  shade = [0x7c4932, 0.55] as const,
  coin = [0xebb467, 0.9] as const,
  bright = [0xf6dea5, 0.86] as const,
  teal = [0x206c78, 0.57] as const,
  opal = [0xa8fff6, -1] as const,
  lilac = [0xc892ff, -1] as const,
  glass = [0x54becb, 2] as const;
export const tau = Math.PI * 2;
const v = (p: Point) => new T.Vector3(...p);
const vertical = new T.Vector3(0, 1, 0);
const front: Point = [Math.PI / 2, 0, 0];

// All fixed parts share one indexed buffer. A separate batch is only
// needed where the assembly physically moves, e.g. one per geared shaft.
export class Casting {
  private xyz: number[] = [];
  private normals: number[] = [];
  private finish: number[] = [];
  private indices: number[] = [];
  private tint([rgb, polish]: Finish) {
    this.finish.push((rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, polish);
  }
  add(g: T.BufferGeometry, material: Finish, at: Point, rotation?: Point | T.Quaternion, scale?: Point) {
    if (scale) g.scale(...scale);
    if (rotation)
      g.applyQuaternion(
        rotation instanceof T.Quaternion
          ? rotation
          : new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
      );
    const start = this.xyz.length / 3;
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      this.xyz.push(p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]);
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.tint(material);
    }
    const index = g.index;
    for (let i = 0; i < (index?.count ?? p.count); i++)
      this.indices.push(start + (index ? index.getX(i) : i));
    g.dispose();
  }
  facet(material: Finish, a: Point, b: Point, c: Point) {
    const n = v(b)
      .sub(v(a))
      .cross(v(c).sub(v(a)))
      .normalize();
    const start = this.xyz.length / 3;
    for (const p of [a, b, c]) {
      this.xyz.push(...p);
      this.normals.push(n.x, n.y, n.z);
      this.tint(material);
    }
    this.indices.push(start, start + 1, start + 2);
  }
  lathe(material: Finish, at: Point, outline: Outline, aroundX = false, segments = 24) {
    this.add(
      new T.LatheGeometry(
        outline.map((p) => new T.Vector2(...p)),
        segments,
      ),
      material,
      at,
      aroundX ? [0, 0, -Math.PI / 2] : undefined,
    );
  }
  link(material: Finish, a: Point, b: Point, r: number, segments = 10) {
    const d = v(b).sub(v(a));
    this.add(
      new T.CylinderGeometry(r, r, d.length(), segments),
      material,
      v(a).lerp(v(b), 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(vertical, d.normalize()),
    );
  }
  disk(material: Finish, at: Point, r: number, depth: number, segments = 24) {
    this.add(new T.CylinderGeometry(r, r, depth, segments), material, at, front);
  }
  bead(material: Finish, at: Point, r: number, scale: Point = [1, 1, 1], segments = 10) {
    this.add(new T.SphereGeometry(r, segments, 6), material, at, undefined, scale);
  }
  rim(material: Finish, at: Point, r: number, thick: number, segments = 32) {
    this.add(new T.TorusGeometry(r, thick, 6, segments), material, at);
  }
  wire(material: Finish, points: Point[], radius: number, steps = points.length * 2) {
    this.add(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)), steps, radius, 5),
      material,
      [0, 0, 0],
    );
  }
  plate(material: Finish, at: Point, outline: Outline, depth: number, edge = 0.012, holes: Outline[] = []) {
    const shape = new T.Shape(outline.map((p) => new T.Vector2(...p)));
    for (const hole of holes) shape.holes.push(new T.Path(hole.map((p) => new T.Vector2(...p))));
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: edge > 0,
      bevelThickness: edge,
      bevelSize: edge,
      bevelSegments: 1,
    });
    this.add(g, material, at);
  }
  bar(material: Finish, at: Point, width: number, height: number, depth: number, edge = 0.015) {
    const a = width / 2,
      b = height / 2;
    this.plate(
      material,
      at,
      [
        [-a, -b],
        [a, -b],
        [a, b],
        [-a, b],
      ],
      depth,
      edge,
    );
  }
  buffer() {
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geom.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geom.setAttribute('finish', new T.Float32BufferAttribute(this.finish, 4));
    geom.setIndex(this.indices);
    return geom;
  }
}
/** A compact reflected lighting tent. The metal picks up elongated
 * highlights as the carriage turns, without a network HDR dependency. */
export function lightBox() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      seconds: { value: 0 },
      life: { value: 0 },
      feed: { value: 0 },
      pins: { value: 0 },
      fold: { value: 0 },
    },
    vertexShader: `
      attribute vec4 finish;
      varying vec4 pigment;
      varying vec3 pos,local,N;
      uniform float feed,fold;
      void main(){
        pigment=finish;
        local=position;
        vec3 p=position;
        vec3 dir=normal;
        if(finish.w>2.5){
          float s=p.y*feed;
          float a=min(1.,s/.52)*1.48;
          p.z=.34+.33*sin(a)+.11*max(0.,s-.52)+.074*s*s;
          p.y=.045-.33*(1.-cos(a))-max(0.,s-.52);
          dir=vec3(0.,cos(a)+.21*s,sin(a));
          local.y=feed-s;
          // Tuck the top and bottom hems under. Fold the wings on
          // scored lines just clear of the rook stamp.
          float upper=smoothstep(.04,.82,fold);
          float hinge=p.y+.671;
          float h=max(0.,abs(hinge)-.327);
          p.y-=sign(hinge)*h*(1.-cos(3.018*upper));
          p.z=mix(p.z,.818-.018*abs(hinge),upper)-h*sin(2.982*upper);
          float flap=max(0.,abs(p.x)-.346);
          p.z-=flap*sin(3.051*fold);
          p.x-=sign(p.x)*flap*(1.-cos(3.051*fold));
          dir=mix(dir,vec3(0.,0.,1.),upper);
          if(flap>0.)dir=vec3(sign(p.x)*sin(fold*3.051),dir.y,dir.z*cos(fold*3.051));
        }
        pos=(modelViewMatrix*vec4(p,1.)).xyz;
        N=normalMatrix*dir;
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      uniform float seconds;
      uniform float life,pins,feed;
      varying vec4 pigment;
      varying vec3 pos,local,N;
      float band(float x,float w) {return 1.-smoothstep(0.,w,abs(x));}
      float speckle(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float grain(vec3 p) {
        vec3 u=fract(p);
        p=floor(p);
        u*=u*(3.-2.*u);
        return mix(mix(speckle(p),speckle(p+vec3(1.,0.,0.)),u.x),
                   mix(speckle(p+vec3(0.,1.,0.)),speckle(p+vec3(1.,1.,0.)),u.x),u.y);
      }
      void main(){
        vec3 n=normalize(N);
        if(n.z<0.)n=-n;
        float polish=pigment.w;
        vec3 base=pigment.rgb;
        vec3 ray=reflect(normalize(vec3(pos.xy*.17,-1.)),n);
        vec3 top=vec3(.57,.78,1.), sun=vec3(1.,.89,.6);
        float key=max(0.,dot(n,vec3(-.51,.59,.62)));
        float bounce=max(0.,dot(n,vec3(.66,-.45,.6)));
        float side=ray.x+ray.y*.38;
        float light=.54*band(side+.48,.52)+.26*band(side-.64,.28);
        float line=.5*band(side+.521,.058)+.67*band(side-.603,.1);
        float wash=.89*band(ray.y-.28,.26)+.38*band(ray.y-.253,.04);
        float gold=band(ray.x*.23+ray.y+.69,.34);
        float lip=pow(max(0.,1.-n.z),2.6);
        float stain=speckle(floor(local*95.));
        float night=smoothstep(.61,.91,life);
        float castShadow=(1.-smoothstep(.41,1.45,length((pos.xy-vec2(.044,-.034))*vec2(.861,1.12))))*night;
        vec3 color;
        if(polish>2.5){
          // Embroidered edge and an ink rook on the hand-fed ticket.
          float edge=.65-abs(local.x);
          float d=min(edge,local.y);
          vec3 ink=vec3(.25,.108,.292);
          float hem=max(band(d-.054,.018),band(d-.105,.012));
          float stitch=band(d-.078,.018)*smoothstep(-.24,.15,cos((local.x+local.y)*77.));
          vec2 q=vec2(local.x,local.y-.561);
          float r=length(q);
          float stroke=band(r-.344,.017)+band(r-.304,.022);
          vec2 k=abs(q);
          float wall=step(k.x,.107+max(0.,-q.y)*.2)*step(k.y,.19);
          float baseLine=step(k.x,.159)*step(q.y,-.109)*step(-.19,q.y);
          float crown=step(k.x,.154)*step(.055,q.y)*step(q.y,.181)*max(step(q.y,.114),step(.0,cos(k.x*52.)));
          wall*=step(q.y,.09);
          float rook=max(max(wall,baseLine),crown);
          float door=step(k.x,.036)*step(-.14,q.y)*step(q.y,-.038);
          float mark=clamp(hem+stitch+(stroke+rook-door)*smoothstep(.327,.513,feed),0.,1.);
          color=mix(base,ink,mark)*(.57+.49*n.z);
        } else if(polish>1.5){
          // Wet glass and strands of glowing dye in the drum.
          float a=atan(local.z,local.y);
          float t=local.x;
          float caustic=sin(a*5.+t*2.+sin(t*5.+a*4.));
          float sheen=pow(max(caustic,0.),4.);
          float salt=band(ray.y-.292,.11)+.39*band(ray.y+.041,.06);
          float depth=1.-smoothstep(.89,1.395,abs(t));
          vec3 glaze=mix(vec3(.335,.234,.607),base,smoothstep(-.81,.9,sin(a+t+caustic*.32)));
          color=glaze*(.53+.435*n.y+.247*n.z+.16*sheen)+top*(.2*light+.28*lip+.041*caustic)+vec3(.85,1.,1.)*(.38*salt+.19*sheen*salt);
          color*=.53+.53*depth;
          color+=.08*life*base;
          float stack=smoothstep(.49,.8,abs(t));
          color*=1.-.246*(1.-stack)*smoothstep(.315,.951,feed)*(1.-night)*step(pos.y,.03);
          color*=1.-.49*castShadow;
        } else if(polish>1.1) {
          // Mahogany skirting. Bent grain lines and quarter-sawn flecks.
          vec3 p=vec3(local.xy,0.);
          float wide=grain(p*vec3(1.8,7.,1.));
          float swirl=sin(p.y*104.+wide*7.+sin(p.x*3.+wide)*1.81);
          float fibre=grain(p*vec3(16.,187.,1.));
          color=base*(.55+.23*key+.16*wide+.13*swirl+.28*fibre)+vec3(.16,.106,.073)*lip;
        } else if(polish < -3.) {
          float lit=step(-3.5-polish,pins);
          vec3 dark=vec3(.201,.135,.339);
          color=mix(dark,base*(.76+.31*key),lit)*(.341+.74*n.z);
          color+=top*(.109*wash+.23*line);
          color+=vec3(.606,.67,.92)*pow(max(dot(n,vec3(-.391,.392,.831)),0.),28.);
        } else if(polish<-.5){
          color=base*(.50+.587*key+.26*bounce)+.105*top*lip;
          if(polish> -1.5)color+=base*(.29+.054*sin(4.*seconds)+life*.12);
        } else {
          vec3 dry=vec3(local.xy+local.z*.37,0.);
          float age=grain(dry*12.);
          float bloom=grain(dry*64.+age);
          float patina=smoothstep(.684,.94,age*.723+bloom*.277);
          float grainLine=grain(dry*vec3(9.,133.,1.))-.50;
          float iron=step(polish,.599);
          base=mix(base,vec3(.132,.344,.298),patina*mix(.536,.12,iron));
          color=base*(.309+.453*key+.091*bounce+.118*grainLine);
          polish*=.72+.317*bloom-.178*patina;
          vec3 mirror=base*(.68*light+.58*line+.38*wash+.62*gold);
          color+=polish*(mirror+sun*(.125*wash+.184*line)+top*(.041*light+.579*lip));
          color+=vec3(.121,.268,.478)*iron*(.218*wash+.194*line+.454*lip);
          color=mix(color,vec3(.085,.113,.211),.2*patina*iron);
          float brace=smoothstep(1.28,1.77,abs(local.x));
          color*=.829+.171*smoothstep(-.177,.422,local.z)-.084*brace;
          color*=1.-.33*castShadow;
          color+=vec3(.34,.82,.87)*.183*max(0.,1.-length(pos.xy*vec2(.48,1.06)))*max(.07,-n.y);
        }
        gl_FragColor=vec4(color*(.971+.059*stain),1.);
      }`,
  });
}

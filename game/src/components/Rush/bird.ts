import * as T from 'three';
import atlas from '../../assets/parkday/plumage.webp';

// Horizontal lofts from crest to toes. Atlas row, spine x, radius, half-breadth.
// The two skins occupy opposite halves of the same side-view texture.
const sections = [
  [0, 668, 130, 50],
  [85, 681, 127, 77],
  [135, 691, 115, 91],
  [182, 677, 112, 99],
  [221, 658, 109, 97],
  [265, 635, 137, 113],
  [320, 606, 180, 146],
  [380, 576, 228, 175],
  [425, 553, 258, 195],
  [500, 511, 293, 205],
  [555, 482, 309, 193],
  [624, 437, 312, 160],
  [690, 384, 328, 115],
  [733, 341, 318, 74],
  [780, 303, 318, 58],
  [887, 303, 329, 38],
];

// One continuous skin facing the park's camera arc. Each atlas coordinate belongs
// to exactly one triangle interior. Overlapping bill, throat and wing meshes
// would each project a second copy of the same markings when seen obliquely.
const steps = 80;
export function pigeonSkin(dark: boolean) {
  const positions: number[] = [],
    uv: number[] = [],
    bones: number[] = [],
    weights: number[] = [],
    faces: number[] = [];
  const sign = dark ? -1 : 1;
  const { smoothstep, lerp } = T.MathUtils;

  for (let j = 0; j <= steps; j++) {
    const y = (j * 887) / steps;
    const row = Math.max(
      1,
      sections.findIndex(([v]) => v >= y),
    );
    const a = sections[row - 1],
      b = sections[row];
    const at = (i: number) => lerp(a[i], b[i], (y - a[0]) / (b[0] - a[0]));
    const spine = at(1),
      radius = at(2),
      breadth = at(3);
    for (let i = 0; i <= steps; i++) {
      const x = (882 * i) / steps;
      const neck = 1 - smoothstep(y, 213, 365);
      const jaw = neck * smoothstep(x, 761, 805) * smoothstep(y, 175, 201) * (1 - smoothstep(y, 222, 250));
      const wing = (1 - smoothstep(x, 470, 648)) * smoothstep(y, 365, 502) * (1 - smoothstep(y, 690, 796));
      const foot = smoothstep(y, 718, 791) * smoothstep(x, 315, 400);
      const toes = 63 - 114 * smoothstep(x, dark ? 479 : 449, dark ? 579 : 549);
      const r = (x - spine) / radius;
      const plumage = breadth * Math.exp(-0.88 * r * r) + wing * 31;
      const z = lerp(plumage, toes, foot);
      positions.push((sign * (x - 500)) / 230, (620 - y) / 230, z / 230);
      uv.push(dark ? 1 - x / 1774 : x / 1774, 1 - y / 887);
      bones.push(0, 1, 2, 3);
      weights.push(1 - neck - wing, neck - jaw, jaw, wing);
      if (i && j) {
        const n = j * (steps + 1) + i,
          prev = n - steps - 1;
        if (dark) faces.push(prev - 1, prev, n, prev - 1, n, n - 1);
        else faces.push(prev - 1, n, prev, prev - 1, n - 1, n);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// Barycentric location of a clasp on the original chest triangles. This
// part of the skin is bound entirely to the base, away from the wing.
export function claspAt(skin: T.BufferGeometry, dark: boolean) {
  const u = ((dark ? 712 : 699) * steps) / 882;
  const v = ((dark ? 387 : 401) * steps) / 887;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const stride = steps + 1,
    k = i + j * stride;
  const position = skin.getAttribute('position');
  const at = (index: number) => new T.Vector3().fromBufferAttribute(position, index);
  return at(k)
    .multiplyScalar(1 - Math.max(a, b))
    .addScaledVector(at(k + (a > b ? 1 : stride)), Math.abs(a - b))
    .addScaledVector(at(k + stride + 1), Math.min(a, b));
}

export function bird(world: T.Scene, dark: boolean, invalidate: () => void) {
  const body = new T.Group();
  const sign = dark ? -1 : 1;
  let hitMask: ImageData | undefined;
  const tex = new T.TextureLoader().load(atlas, invalidate);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const coat = new T.MeshPhongMaterial({
    map: tex,
    shininess: 16,
    specular: 0x17121a,
    emissive: 0xaaaaaa,
  });
  coat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
 #include <map_fragment>
 if(diffuseColor.g>max(diffuseColor.r,diffuseColor.b)*1.65+.045)discard;
 diffuseColor.g=min(diffuseColor.g,max(diffuseColor.r,diffuseColor.b)*1.05+.025);
 totalEmissiveRadiance *= diffuseColor.rgb;
 `,
    );
  };
  const mesh = new T.SkinnedMesh(pigeonSkin(dark), coat);
  const base = new T.Bone(),
    head = new T.Bone(),
    bill = new T.Bone(),
    wing = new T.Bone();
  const headX = dark ? 675 : 689;
  head.position.set((sign * (headX - 500)) / 230, (620 - 235) / 230, 0.22);
  bill.position.set((sign * (778 - headX)) / 230, (235 - 184) / 230, -0.08);
  wing.position.set(-sign * 0.24, 0.9, 0.71);
  head.add(bill);
  const clasp = new T.Object3D();
  clasp.position.copy(claspAt(mesh.geometry, dark));
  clasp.position.z += 0.026;
  base.add(head, wing, clasp);
  mesh.add(base);
  mesh.bind(new T.Skeleton([base, head, bill, wing]));
  body.add(mesh);
  world.add(body);
  return {
    ready: () => Boolean(tex.image),
    // A triangle can include keyed sky beside a feather. Check only on tap.
    hit(ray: T.Raycaster) {
      const uv = ray.intersectObject(mesh)[0]?.uv;
      if (!uv || !tex.image) return false;
      if (!hitMask) {
        const mask = document.createElement('canvas');
        mask.width = 444;
        mask.height = 222;
        const ctx = mask.getContext('2d');
        if (!ctx) return true;
        ctx.drawImage(tex.image, 0, 0, mask.width, mask.height);
        hitMask = ctx.getImageData(0, 0, mask.width, mask.height);
      }
      const { width, height, data } = hitMask;
      const pixel = (Math.floor(uv.x * width) + width * Math.floor((1 - uv.y) * height)) * 4;
      return data[pixel + 1] < Math.max(data[pixel], data[pixel + 2]) * 1.25 + 45;
    },
    body,
    clasp,
    animate(t: number, calm: boolean, angle = 0, glance = 0, pitch = 0) {
      const talk = calm || t > 0.82 ? 0 : Math.abs(Math.sin((t * Math.PI) / 0.205));
      body.rotation.y = sign * angle;
      base.scale.y = 1 + 0.009 * Math.sin(3 * t);
      head.rotation.set(
        0.035 * Math.cos(2 * t),
        sign * 0.093 * Math.sin(t * 1.6) + glance,
        sign * (0.048 * Math.sin(2.5 * t) - talk * 0.07 + pitch),
      );
      head.position.y = (620 - 235) / 230 + 0.024 * Math.sin(t * 3) - talk * 0.038;
      bill.rotation.z = -sign * 0.25 * talk;
      wing.rotation.x = -(0.024 + 0.023 * Math.sin(2 * t) + talk * 0.14);
    },
    dispose() {
      mesh.skeleton.dispose();
      mesh.geometry.dispose();
      tex.dispose();
      coat.dispose();
    },
  };
}

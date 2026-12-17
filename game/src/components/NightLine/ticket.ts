import * as T from 'three';

// A conductor's brass transfer caught in the table rail. Its face, punched
// return stub and two unlit windows share the same perspective as the board.
export function nightTicket(scene: T.Scene) {
  const body = new T.Group();
  const brass = new T.MeshStandardMaterial({
    color: 0xffc87a,
    metalness: 0.58,
    roughness: 0.32,
    emissive: 0x482307,
  });
  const paper = new T.MeshStandardMaterial({ color: 0xffde98, emissive: 0x723913, roughness: 0.82 });
  const ink = new T.MeshStandardMaterial({ color: 0x311028 });
  const glow = new T.MeshBasicMaterial({ color: 0x96fcff });
  function place(geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    body.add(m);
    return m;
  }
  const rim = new T.Shape();
  rim.moveTo(-0.56, -0.28);
  rim.lineTo(0.56, -0.28);
  rim.lineTo(0.56, -0.072);
  rim.absarc(0.56, 0, 0.072, -Math.PI / 2, Math.PI / 2, true);
  rim.lineTo(0.56, 0.28);
  rim.lineTo(-0.56, 0.28);
  rim.lineTo(-0.56, 0.072);
  rim.absarc(-0.56, 0, 0.072, Math.PI / 2, -Math.PI / 2, true);
  rim.closePath();
  place(
    new T.ExtrudeGeometry(rim, {
      depth: 0.025,
      bevelThickness: 0.01,
      bevelSize: 0.009,
      bevelSegments: 1,
      curveSegments: 4,
    }),
    brass,
    0,
    0,
    0,
  );
  place(new T.ShapeGeometry(rim, 4), paper, 0, 0, 0.037).scale.set(0.94, 0.9, 1);
  place(new T.BoxGeometry(0.65, 0.39, 0.01), ink, -0.096, 0, 0.041);
  for (const x of [-0.21, 0.02])
    place(new T.TorusGeometry(0.1, 0.026, 5, 18), glow, x, 0, 0.054).scale.x = 0.77;
  for (let i = -2; i <= 2; i++) place(new T.BoxGeometry(0.024, 0.055, 0.01), ink, 0.307, i * 0.098, 0.045);
  place(new T.SphereGeometry(0.055, 10, 6), glow, 0, 0.208, 0.066);
  body.position.set(-3.64, -0.4, 3.352);
  body.rotation.set(-0.13, 0, 0.085);
  scene.add(body);
  return body.position;
}

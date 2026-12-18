import * as T from 'three';
import { frame, axle, gearX, crankX, roller, cog, crank, pitch } from './MangleCasting';
import { lightBox, tau } from './MangleFoundry';
import { dove, wing, voucher } from './ManglePaper';
import { steam } from './MangleSteam';

/**
 * Cast-iron laundry press. Positive spin is clockwise in complete turns.
 * Progress feeds the ticket (0–.62), creases and flips it (.62–.8),
 * then opens the wing hinges (.8–1). Every pose can be sought in either
 * direction. Still freezes the ambient steam and wing movement.
 * Local crank centre (2.018, .035, .606), throw radius .517.
 */
export function mangle() {
  const group = new T.Group(),
    casting = new T.Group(),
    bird = new T.Group();
  group.add(casting);
  casting.add(bird);
  casting.position.x = -0.088;
  const shader = lightBox(),
    cloud = steam();
  casting.add(cloud);
  const parts = new Set<T.BufferGeometry>();
  function mesh(geometry: T.BufferGeometry, x = 0, y = 0, z = 0, parent = casting) {
    parts.add(geometry);
    const m = new T.Mesh(geometry, shader);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  mesh(frame());
  const drum = roller();
  const upper = mesh(drum, 0, axle + 0.353),
    lower = mesh(drum, 0, axle - 0.353);
  const main = mesh(cog(20), -gearX, axle, 0.554);
  const drive = mesh(cog(12), -gearX, axle - pitch * 1.6, 0.554);
  const wheel = mesh(crank(), crankX, axle, 0.565);
  const coupon = mesh(voucher());
  coupon.geometry.boundingBox = new T.Box3(
    new T.Vector3(-0.65, -1.26, 0.34),
    new T.Vector3(0.65, 0.05, 0.955),
  );
  coupon.frustumCulled = false;
  mesh(dove(), 0, 0, 0, bird);
  const front = mesh(wing(false), -0.237, 0.042, 0.256, bird),
    back = mesh(wing(true), -0.174, 0.095, -0.231, bird);
  function animate(time: number, spin: number, progress: number, still: boolean) {
    progress = T.MathUtils.clamp(progress, 0, 1);
    wheel.rotation.z = 0.46 - spin * tau;
    main.rotation.z = -spin * tau;
    drive.rotation.z = ((spin * 20 + 0.5) * tau) / 12;
    upper.rotation.x = -spin * tau;
    lower.rotation.x = spin * tau;
    shader.uniforms.seconds.value = still ? 0 : time;
    const crease = T.MathUtils.smoothstep(progress, 0.62, 0.758);
    const rise = T.MathUtils.smoothstep(progress, 0.782, 1);
    const reverse = T.MathUtils.smoothstep(progress, 0.699, 0.89);
    const arc = still ? 0 : Math.sin(time * 2.7) * rise;
    coupon.visible = reverse < 0.525;
    shader.uniforms.feed.value = 0.313 + 1.187 * T.MathUtils.smoothstep(progress, 0, 0.62);
    shader.uniforms.fold.value = crease;
    // Turn the sealed ticket edge-on before revealing its other side.
    // Both faces pivot about the same stamp, independent of frame rate.
    coupon.rotation.y = reverse * Math.PI;
    coupon.position.set(
      -0.818 * Math.sin(coupon.rotation.y),
      0.082 * crease,
      0.818 * (1 - Math.cos(coupon.rotation.y)) + 0.57 * crease,
    );
    bird.visible = reverse >= 0.525;
    const open = T.MathUtils.smoothstep(reverse, 0.525, 1);
    bird.scale.set(0.608 + 0.295 * rise, 0.608 + 0.295 * rise, 0.037 + 0.832 * open);
    bird.position.set(0.026 - 0.073 * rise, -0.434 + 0.248 * rise + 0.022 * arc, 1.388 + 0.136 * rise);
    bird.rotation.set(0.074, (reverse - 1) * Math.PI - 0.113 * rise, -0.076 * rise + 0.023 * arc);
    front.rotation.set(
      0.511 * (1 - rise) + 0.189 * arc,
      0.094 + 0.119 * arc,
      -0.762 * (1 - rise) + 0.054 * arc,
    );
    back.rotation.set(-0.513 * (1 - rise) - 0.123 * arc, 0.083, -1.049 * (1 - rise) - 0.091 * arc);
    back.scale.y = 0.876;
    cloud.material.uniforms.seconds.value = still ? 0 : time;
    cloud.material.uniforms.progress.value = progress;
    cloud.material.uniforms.ripple.value = still ? 0 : 1;
    shader.uniforms.life.value = progress;
  }
  animate(0, 0, 0, true);
  function setPins(count: number) {
    shader.uniforms.pins.value = Math.floor(T.MathUtils.clamp(count, 0, 4));
  }
  let disposed = false;
  return {
    group,
    animate,
    setPins,
    dispose() {
      if (disposed) return;
      disposed = true;
      cloud.geometry.dispose();
      cloud.material.dispose();
      for (const geometry of parts) geometry.dispose();
      shader.dispose();
    },
  };
}

import { flashTrails } from './ArenaFlash';
import * as T from 'three';
import { sigils, type Sigil } from './sigils';
import type { Battle } from './types';
import { squareAt } from './ArenaProjection';

const tints: Record<string, number> = {
  strike: 0xffc46e,
  block: 0x87dcff,
  boom: 0xff5730,
  shift: 0xd754ff,
  heal: 0x46ffb4,
  spawn: 0x93ffda,
  power: 0xb989ff,
  mayhem: 0xff286b,
};
type Pulse = {
  center: T.Vector3;
  start: number;
  span: number;
  tint: number;
  scale: number;
  link?: T.Vector3;
  finish: boolean;
  ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
};

/** Pool the shockwaves and feather fragments so a chain of captures costs
 * a bounded number of draw calls, even on a crowded table. */
export function arenaFx(scene: T.Scene) {
  const shape = new T.Shape();
  shape.moveTo(0, -0.49);
  shape.quadraticCurveTo(0.24, -0.1, 0.035, 0.5);
  shape.quadraticCurveTo(-0.12, 0.37, -0.114, 0.131);
  shape.lineTo(-0.028, 0.147);
  shape.lineTo(-0.126, 0.065);
  shape.quadraticCurveTo(-0.135, -0.25, 0, -0.49);
  const plume = new T.ShapeGeometry(shape, 4);
  const shards = new T.InstancedMesh(plume, new T.MeshBasicMaterial({ side: T.DoubleSide }), 160);
  shards.count = 0;
  shards.frustumCulled = false;
  const flash = new T.PointLight(0xffdc7a, 0, 4);
  const ringForm = new T.RingGeometry(0.895, 1, 54);
  const waves = Array.from({ length: 8 }, () => {
    const m = new T.Mesh(
      ringForm,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    return m;
  });
  scene.add(shards, flash, ...waves);
  const trails = flashTrails(scene);
  let active: Pulse[] = [];
  const dummy = new T.Object3D(),
    color = new T.Color();
  function begin(b: Battle) {
    const hits = b.fx
      .filter((f) => f.type in tints || (f.cue && f.cue in sigils))
      .sort((a, b) => Number(b.type === 'mayhem') - Number(a.type === 'mayhem'));
    const victory = b.phase === 'won';
    const finalAt =
      b.fx.find((f) => f.type === 'strike')?.at ??
      b.fx.find((f) => f.type === 'move')?.at ??
      b.units?.find((u) => u.id === b.leader)?.at;
    if (victory && finalAt !== undefined) hits.unshift({ type: 'finish', at: finalAt });
    let previous: T.Vector3 | undefined;
    for (const m of waves) m.visible = false;
    const delay = b.fx.some((f) => f.type === 'move') ? 135 : 0;
    active = hits.slice(0, waves.length).map((f, i) => {
      const ring = waves[i],
        center = squareAt(f.at, b.w, b.h);
      ring.position.copy(center);
      ring.position.y = 0.077;
      const sigil = f.cue && sigils[f.cue as Sigil];
      const finish = f.type === 'finish';
      const tint = finish ? 0xffbd37 : sigil ? Number.parseInt(sigil.color.slice(1), 16) : tints[f.type];
      ring.material.color.setHex(tint);
      const grand = finish || f.type === 'mayhem' || f.cue === 'bossPhase';
      const impact = f.type === 'strike' || f.type === 'boom';
      const link = impact && previous && !previous.equals(center) ? previous : undefined;
      if (impact) previous = center;
      return {
        center,
        ring,
        tint,
        link,
        finish,
        start: finish ? 162 : delay + i * (impact ? 26 : 17),
        span: finish ? 735 : grand ? 598 : 391,
        scale: grand ? 4.1 : f.type === 'boom' ? 1.63 : 0.89,
      };
    });
    flash.intensity = 0;
    shards.count = 0;
  }
  function tick(ms: number) {
    let pending = false,
      count = 0;
    flash.intensity = 0;
    for (const pulse of active) {
      const t = (ms - pulse.start) / pulse.span;
      if (t < 1) pending = true;
      const { center, ring, scale, tint } = pulse;
      ring.visible = t >= 0 && t < 1;
      if (!ring.visible) continue;
      trails.burst(center, t, tint, scale, pulse.link);
      ring.scale.setScalar(scale * (0.22 + 1.11 * (1 - (1 - t) ** 2)));
      ring.material.opacity = 0.96 * (1 - t);
      if (flash.intensity < 6 * (1 - t)) {
        flash.position.copy(center);
        flash.position.y = 0.51;
        flash.color.setHex(tint);
        flash.intensity = 6 * (1 - t);
      }
      // The final strike unfurls two fans of gilt feathers above the board.
      for (let j = 0; j < 20; j++) {
        if (pulse.finish) {
          const k = Math.floor(j / 2) / 9,
            side = j % 2 ? 1 : -1;
          const spread = 1 - (1 - t) ** 4;
          dummy.position.set(
            center.x + side * (0.29 + 2.1 * k) * spread,
            0.29 + spread * (0.31 + 1.14 * k) + t * 0.54,
            center.z + 0.057 * Math.sin(j + t * 7) - k * 0.59 * spread,
          );
          dummy.rotation.set(-0.8, 0.04, -side * (0.05 + 0.94 * k));
          dummy.scale.setScalar((0.81 + 0.53 * k) * Math.min(1, t * 9, (1 - t) * 4));
          dummy.updateMatrix();
          shards.setMatrixAt(count, dummy.matrix);
          shards.setColorAt(count++, color.setHex(j % 4 < 2 ? 0xffc959 : 0xffffcf));
          continue;
        }
        const phi = j * 2.399;
        const range = Math.min(2.6, scale) * (0.11 + (0.76 + (j % 5) * 0.18) * t);
        const lift = (j % 4) * 0.65 + 1.92;
        dummy.position.set(
          center.x + Math.cos(phi) * range,
          0.13 + lift * t - 3.26 * t * t,
          center.z + Math.sin(phi) * range,
        );
        dummy.rotation.set(phi + 2 * t, phi + 6 * t, 0.47 * phi + 5 * t);
        dummy.scale.setScalar((0.162 + (j % 3) * 0.121) * (1 - t * t));
        dummy.updateMatrix();
        shards.setMatrixAt(count, dummy.matrix);
        shards.setColorAt(count++, color.setHex(j % 3 === 0 ? 0xfff4db : j % 3 === 1 ? tint : 0xc98d52));
      }
    }
    trails.show();
    shards.count = count;
    shards.instanceMatrix.needsUpdate = true;
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
    return pending;
  }
  return {
    begin,
    tick,
    dispose() {
      trails.dispose();
      shards.dispose();
      plume.dispose();
      shards.material.dispose();
      ringForm.dispose();
      waves.forEach((m) => m.material.dispose());
      scene.remove(shards, flash, ...waves);
    },
  };
}

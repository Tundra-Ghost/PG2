import { expect, it } from 'vitest';
import { Group, InstancedMesh, Mesh, PerspectiveCamera, Vector3, Matrix4 } from 'three';
import { blocking } from './CinemaCues';
import { frameShot } from './CinemaStage';
import { miniature } from './Miniature';
import { belfry } from './BelfryMiniatures';
import {
  belfryScore,
  drumStart,
  drumStep,
  keys,
  lights,
  peal,
  shotLength,
  type BelfryMoment,
} from './BelfryCues';
import { HERO, INSERT, scene, type Shot } from './winter/direction';

const props: Record<BelfryMoment, Shot['prop']> = {
  hatBox: 'letter',
  chimeDrum: 'key',
  fourCandles: 'lantern',
  skySong: 'bell',
};
function rehearsal(moment: BelfryMoment) {
  const seq = scene('Rehearsal', 4, [
    [HERO, 'pair', 'speak', 'Ready?', undefined, 4],
    [INSERT, 'prop', 'speak', moment, props[moment], undefined, shotLength[moment], moment],
    [4, 'close', 'nod', 'Yes.'],
  ]);
  return blocking(seq, 0)[1];
}

function state(group: Group) {
  const values: number[] = [];
  group.updateMatrixWorld(true);
  group.traverseVisible((o) => {
    values.push(...o.matrixWorld.elements);
    if (o instanceof InstancedMesh) {
      // The city's pane locations stay fixed. Only sample the moving particles.
      if (o.count < 1000) values.push(...o.instanceMatrix.array);
    }
    if (o instanceof Mesh) {
      values.push(o.geometry.drawRange.start, o.material.opacity);
      if (o.material.uniforms)
        for (const u of Object.values(o.material.uniforms)) values.push((u as { value: number }).value);
    }
  });
  expect(values.every(Number.isFinite)).toBe(true);
  return values;
}

for (const id of Object.keys(props) as BelfryMoment[]) {
  it('can replay ' + id + ' after a scrub or calm frame without carrying the previous cast', () => {
    const cut = rehearsal(id);
    expect(cut.visible).toEqual([]);
    expect(cut.marks).toEqual([0, 4]);
    expect(cut.shot.seconds).toBe(shotLength[id]);
    const { group, seek, tableau } = miniature(id, belfry);
    seek(tableau);
    const still = state(group);
    seek(0.97);
    const end = state(group);
    seek(0.036);
    expect(state(group)).not.toEqual(end);
    seek(tableau);
    expect(state(group)).toEqual(still);
    for (const [time, , hz, to, length, gain] of belfryScore[id]) {
      expect(time >= 0 && time < 1).toBe(true);
      expect(hz > 0 && to > 0 && length > 0 && gain > 0 && gain < 0.4).toBe(true);
    }
  });

  it('keeps the solid model of ' + id + ' in frame across the camera move', () => {
    const { group, seek } = miniature(id, belfry);
    const cut = rehearsal(id);
    const camera = new PerspectiveCamera(24, 1, 10, 13000);
    const projection = new Matrix4(),
      point = new Vector3();
    // In the final shot the cable and city continue out of frame.
    const subject = id === 'skySong' ? group.getObjectByName('XIII')! : group;
    for (const aspect of [0.57, 0.97, 1.34, 2.7]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      for (const p of [0, 0.182, 0.38, 0.55, 0.652, 0.825, 1]) {
        seek(p);
        group.updateMatrixWorld(true);
        frameShot(camera, cut, p * cut.shot.seconds, aspect, false);
        camera.updateMatrixWorld();
        let edge = 0;
        subject.traverseVisible((o) => {
          if (!(o instanceof Mesh) || o instanceof InstancedMesh || o.material.transparent) return;
          projection
            .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            .multiply(o.matrixWorld);
          const verts = o.geometry.getAttribute('position');
          for (let i = 0; i < verts.count; i++) {
            point.fromBufferAttribute(verts, i).applyMatrix4(projection);
            edge = Math.max(edge, Math.abs(point.x), Math.abs(point.y));
          }
        });
        expect(edge, id + ' / ' + aspect + ' / ' + p).toBeLessThan(1);
      }
    }
  });
}

it('aligns each crown of pins to the right jack at the sounding pitch', () => {
  const { group, seek } = belfry.chimeDrum();
  const cylinder = group.getObjectByName('cylinder')!;
  for (let i = 0; i < 12; i++) {
    const p = drumStart + drumStep * i;
    seek(p);
    expect(cylinder.rotation.x).toBeCloseTo((i * Math.PI) / 6);
    const key = i % 3;
    for (let j = 0; j < 3; j++)
      expect(group.getObjectByName('jack-' + j)!.rotation.x).toBeCloseTo(key === j ? -0.152 : 0);
    expect(
      belfryScore.chimeDrum.some(([t, voice, hz]) => t === p && voice === 'sine' && hz === keys[key]),
    ).toBe(true);
  }
});

it('leaves the wicks unlit until the four rising tones', () => {
  const { group, seek } = belfry.fourCandles();
  for (let i = 3; i >= 0; i--) {
    const p = lights[i];
    seek(p + 0.012);
    for (let j = 0; j < 4; j++) expect(group.getObjectByName('wick-' + j)!.visible).toBe(j <= i);
    expect(
      belfryScore.fourCandles.some(
        ([t, v, hz]) => t === p && v === 'sine' && hz === [293.66, 349.23, 440, 523.25][i],
      ),
    ).toBe(true);
  }
});

it('alternates the side of the lip struck on each peal', () => {
  const { group, seek } = belfry.skySong();
  for (const [i, p] of peal.entries()) {
    seek(p);
    expect(group.getObjectByName('striker')!.rotation.z).toBeCloseTo(i === 1 ? 0.536 : -0.536);
    expect(
      belfryScore.skySong.some(([t, v, hz]) => t === p && v === 'sine' && hz === [146.83, 220, 174.61][i]),
    ).toBe(true);
  }
});

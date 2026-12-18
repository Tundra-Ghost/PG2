import { frameShot, moveProp } from './CinemaStage';
import { invitations } from '../Belfry/invitations';
import { screenplay } from './Screenplay';
import { expect, it } from 'vitest';
import { blocking, gesture, type Prop } from './CinemaCues';
import { cast } from './CastData';
import { dialogue, mouth } from './CastVoice';
import { scene, HERO, PIP, INSERT, GARDENER } from './winter/direction';
import { stageProp } from './CinemaSet';
import { Box3, Mesh, Vector3, PerspectiveCamera } from 'three';

it('retains perspective on an insert, ties both versions of Pip to one mark and keeps the prop in continuity', () => {
  const script = scene('Test', 0, [
    [HERO, 'pair', 'land', 'Where is it?', 'letter', GARDENER],
    [INSERT, 'prop', 'speak', 'There is a click.'],
    [GARDENER, 'reverse', 'point', 'In your hand.', undefined, PIP],
    [PIP, 'pair', 'laugh', 'So it is.', 'key', GARDENER],
  ]);
  const cuts = blocking(script, PIP);
  for (const cut of cuts) expect(cut.marks).toEqual([PIP, GARDENER]);
  expect(cuts.map((c) => c.side)).toEqual([-1, -1, 1, -1]);
  expect(cuts.map((c) => c.prop)).toEqual(['letter', 'letter', 'letter', 'key']);
  expect(cuts.map((c) => c.projection)).toEqual(['letter', 'letter', undefined, 'key']);
  expect(cuts[1].notes).toHaveLength(0);
  expect(cuts[3].start).toBe(script.beats.slice(0, 3).reduce((s, b) => s + b.seconds, 0));
});

it('animates distinct syllables within each line and leaves space for a breath', () => {
  for (let id = 0; id <= 17; id++) {
    const notes = dialogue(cast(id), 'Birds of a feather, in this weather?', 3.45, 'speak');
    expect(notes.length).toBeGreaterThan(3);
    expect(mouth(notes, 0)).toBe(0);
    for (const n of notes) {
      expect(mouth(notes, n.at + n.length * 0.5)).toBeGreaterThan(0.5);
      expect(n.at + n.length).toBeLessThan(3.45);
    }
    expect(mouth(notes, 3.45)).toBe(0);
  }
});

it('cues an answering recoil later than the blow and suppresses both under reduced motion', () => {
  const hit = gesture('strike', 3, 0.42, true, false);
  const listen = gesture('strike', 3, 0.8, false, false);
  expect(hit.x).toBeGreaterThan(40);
  expect(listen.x).toBeLessThan(-20);
  expect(gesture('strike', 3, 0.42, true, true)).toEqual(gesture('land', 3, 0.22, false, true));
});

it('constructs every insert prop within its focus envelope using solid geometry', () => {
  const props: Prop[] = [
    'crown',
    'bell',
    'feather',
    'key',
    'letter',
    'clock',
    'glass',
    'chess',
    'lantern',
    'crumb',
    'pawn',
    'rook',
    'pear',
    'mirror',
    'tea',
    'glassRook',
    'broom',
    'sack',
  ];
  for (const id of props) {
    const piece = stageProp(id);
    const size = new Box3().setFromObject(piece).getSize(new Vector3());
    expect(size.z).toBeGreaterThan(10);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(280);
    piece.traverse((node) => {
      if (node instanceof Mesh) {
        node.material.dispose();
        node.geometry.dispose();
      }
    });
  }
});

it('can stage the entire archive for any of the eight captains, with one rig per visible part', () => {
  const scripts = Object.values(screenplay);
  expect(scripts).toHaveLength(57);
  for (const sequence of [...scripts, ...invitations])
    for (let hero = 0; hero < 8; hero++) {
      const cuts = blocking(sequence, hero);
      const placement = new Map<number, number>();
      for (const cut of cuts) {
        if (
          cut.marks.length > 3 ||
          new Set(cut.marks).size !== cut.marks.length ||
          cut.marks.some((id) => id < 0 || id > 17)
        )
          throw new Error('Bad cast for ' + sequence.title);
        const { shot, projection } = cut;
        if (shot.moment && projection) throw new Error('Two objects in one insert in ' + sequence.title);
        if (cut.speaker >= 0 && ['reverse', 'close'].includes(shot.camera)) {
          if (projection && !shot.prop) throw new Error('Crowded close-up in ' + sequence.title);
          if (!projection && shot.prop && !shot.moment)
            throw new Error('Missing handoff in ' + sequence.title);
        }
        // Speaking or turning toward a different listener is not an entrance.
        // The actors must not exchange places or mirror their skin on the cut.
        for (const id of cut.visible) {
          const mark = cut.marks.indexOf(id);
          if (placement.has(id) && placement.get(id) !== mark)
            throw new Error('Crossed camera axis for ' + id + ' in ' + sequence.title);
          placement.set(id, mark);
        }
        const skins = cut.visible.map((id) => cast(id).slot);
        if (new Set(skins).size !== skins.length) throw new Error('Duplicate bird in ' + sequence.title);
        if (cut.speaker >= 0 && !cut.visible.includes(cut.speaker))
          throw new Error('Missing speaking role in ' + sequence.title);
        if (cut.marks.some((id) => !cast(id).map) || !Number.isFinite(cut.start))
          throw new Error('Unplayable cut ' + cut.index + ' in ' + sequence.title);
      }
    }
});

it('waits for entrances, clears exits and keeps close-ups on the speaker', () => {
  const cuts = blocking(screenplay['hero-0'], PIP);
  expect(cuts[0].visible).not.toContain(PIP);
  expect(cuts[1].visible).toContain(PIP);
  expect(cuts[2].visible).toEqual([cuts[2].speaker]);
  const farewell = blocking(
    scene('Test', 0, [
      [PIP, 'wide', 'leave', 'Bye.'],
      [GARDENER, 'pair', 'speak', 'Alone again.'],
    ]),
    PIP,
  );
  expect(farewell[1].visible).toEqual([GARDENER]);
});

it('keeps the base of the costume behind the table through landings and exits', () => {
  for (let i = 0; i <= 90; i++) {
    for (const action of ['land', 'leave'] as const) {
      const { y } = gesture(action, 3, i / 30, true, false);
      // The back rank is lifted 32 units. The table surface sits at -202.
      expect(-260 + 32 + y).toBeLessThan(-202);
    }
  }
  expect(gesture('land', 3, 0, true, false).y).toBeLessThan(-520);
  expect(gesture('leave', 3, 3, true, false).y).toBeLessThan(-520);
});

it('frames a selected captain holding an object like the same named speaker, not a silent insert', () => {
  const shot = (speaker: number) =>
    blocking(scene('Test', 0, [[speaker, 'prop', 'take', 'Here.', 'letter', GARDENER]]), PIP)[0];
  for (const aspect of [0.57, 1.55, 4.1]) {
    const cameras = [HERO, PIP, INSERT].map((id) => {
      const camera = new PerspectiveCamera(24, aspect, 10, 13000);
      frameShot(camera, shot(id), 1, aspect, false);
      return camera.position;
    });
    expect(cameras[0]).toEqual(cameras[1]);
    expect(cameras[0]).not.toEqual(cameras[2]);
  }
});

it('hands over the named rook and widens a reverse on a deliberate prop cue only', () => {
  const rook = invitations
    .flatMap((sequence) => blocking(sequence, PIP))
    .find((cut) => cut.shot.line.includes('black rook'));
  expect(rook?.projection).toBe('rook');
  const setup = (camera: 'prop' | 'reverse', prop?: 'letter') =>
    blocking(
      scene('Test', 0, [
        [PIP, 'pair', 'land', 'What’s this?', 'letter', GARDENER],
        [GARDENER, camera, 'take', 'For you.', prop, PIP],
      ]),
      PIP,
    )[1];
  for (const aspect of [0.57, 1.55, 4.1]) {
    const [handoff, insert, face] = [
      setup('reverse', 'letter'),
      setup('prop', 'letter'),
      setup('reverse'),
    ].map((cut) => {
      const camera = new PerspectiveCamera(24, aspect, 10, 13000);
      frameShot(camera, cut, 1, aspect, true);
      return camera.position;
    });
    expect(handoff).toEqual(insert);
    expect(handoff).not.toEqual(face);
  }
});

it('keeps the exchanged rook below the beaks and restores its full insert size after a seek', () => {
  const [handoff, insert] = blocking(
    scene('Test', 4, [
      [PIP, 'pair', 'take', 'Pass me the black rook.', 'chess', GARDENER],
      [INSERT, 'prop', 'speak', 'The rook strikes the first note.'],
    ]),
    PIP,
  );
  const rook = stageProp('rook');
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    moveProp(rook, handoff, t * handoff.shot.seconds, false);
    const bounds = new Box3().setFromObject(rook);
    expect(bounds.min.y).toBeGreaterThan(-127);
    expect(bounds.max.y).toBeLessThan(50);
  }
  moveProp(rook, insert, 0, true);
  expect(rook.scale.toArray()).toEqual([1, 1, 1]);
  moveProp(rook, handoff, 0, true);
  expect(rook.position.x).toBeCloseTo(0);
  expect(rook.scale.x).toBeLessThan(1);
  rook.traverse((node) => {
    if (node instanceof Mesh) {
      node.material.dispose();
      node.geometry.dispose();
    }
  });
});

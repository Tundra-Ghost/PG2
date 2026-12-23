const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine.js');
const { playRun } = require('./bot.cjs');

function board(pieces, extra) {
  let id = 1;
  return Object.assign({
    seed: 5, pieces: pieces.map(([t, x, y, stuck]) => ({ id: id++, t, x, y, stuck: stuck || 0 })), nextId: 50, pig: { x: 3, y: 5 },
    goo: [], bread: [], hp: 3, maxHp: 3, power: 2, strut: 0, slots: 2, moves: [], poop: 2, trinkets: [], crumbs: 0, toppled: 0, pawns: 0, hits: 0,
    turn: 1, skip: 0, over: null, crowns: 1, boss: null, sweep: null, iq: 2, noise: 0, tempo: 1,
  }, extra);
}
const ids = b => b.pieces.map(p => p.id);

test('a knock topples as many pieces in line as your power', () => {
  const b = board([['k', 0, 0], ['p', 3, 4], ['p', 3, 3], ['p', 3, 2]]);
  const p = E.preview(b, { k: 'walk', x: 3, y: 4 });
  assert.deepEqual(p.hits, [2, 3]);
  assert.equal(b.pieces.length, 4, 'preview leaves the board alone');
});

test('a gap stops the line, unless you have the Marble', () => {
  const b = board([['k', 0, 0], ['p', 3, 4], ['p', 3, 2]]);
  assert.deepEqual(E.preview(b, { k: 'walk', x: 3, y: 4 }).hits, [2]);
  b.trinkets = ['marble'];
  assert.deepEqual(E.preview(b, { k: 'walk', x: 3, y: 4 }).hits, [2, 3]);
});

test('toppling the king through another piece wins', () => {
  const b = board([['k', 3, 3], ['p', 3, 4]]);
  E.act(b, { k: 'walk', x: 3, y: 4 });
  assert.equal(b.over, 'win');
});

test('strutting adds power until the next knock', () => {
  const b = board([['k', 0, 0], ['p', 3, 4], ['p', 3, 3], ['p', 3, 2]], { skip: 9 });
  E.act(b, { k: 'strut' });
  assert.equal(E.preview(b, { k: 'walk', x: 3, y: 4 }).hits.length, 3);
  E.act(b, { k: 'walk', x: 3, y: 4 });
  assert.equal(b.strut, 0);
});

test('toppled pieces hand over their move, and it is used up', () => {
  const b = board([['k', 0, 0], ['n', 3, 4]], { skip: 9 });
  E.act(b, { k: 'walk', x: 3, y: 4 });
  assert.deepEqual(b.moves, ['n']);
  E.act(b, { k: 'steal', slot: 0, x: 4, y: 2 });
  assert.deepEqual(b.moves, []);
  assert.deepEqual([b.pig.x, b.pig.y], [4, 2]);
});

test('poop does not end the turn, sticks a piece, and removes its threat', () => {
  const b = board([['k', 0, 0], ['r', 3, 3]]);
  assert.ok(E.inDanger(b));
  E.act(b, { k: 'poop', x: 3, y: 3 });
  assert.equal(b.turn, 1);
  assert.ok(!E.inDanger(b));
  E.act(b, { k: 'strut' });
  assert.equal(b.hits, 0);
});

test('poop on an empty square blocks a sliding piece', () => {
  const b = board([['k', 0, 0], ['r', 3, 2]]);
  E.act(b, { k: 'poop', x: 3, y: 4 });
  assert.ok(!E.inDanger(b));
});

test('ending a turn on a watched square costs 1 feather and shoos you away', () => {
  const b = board([['k', 0, 0], ['r', 3, 0]]);
  E.act(b, { k: 'strut' });
  assert.equal(b.hp, 2);
  assert.ok(!E.at(b, b.pig.x, b.pig.y));
});

test('a king with crowns gets back up', () => {
  const b = board([['k', 3, 3], ['p', 3, 4]], { crowns: 2, skip: 9 });
  E.act(b, { k: 'walk', x: 3, y: 4 });
  assert.equal(b.over, null);
  assert.equal(b.crowns, 1);
  assert.equal(b.pieces.filter(p => p.t === 'k').length, 1);
});

test('the cane hits its line and topples pieces, but not the king', () => {
  const b = board([['k', 0, 5], ['p', 6, 5], ['p', 6, 1]], { sweep: { axis: 'row', i: 5 }, boss: 'morris' });
  assert.ok(E.inDanger(b));
  E.act(b, { k: 'walk', x: 3, y: 6 });
  assert.equal(b.hits, 0);
  assert.deepEqual(ids(b), [1, 3]);
});

test('the warning is never wrong: safe turns never cost a feather, danger always does', () => {
  let safe = 0, bad = 0;
  for (let s = 1; s <= 60; s++) {
    const run = E.newRun(Object.keys(E.BIRDS)[s % 4], s, 0);
    run.act = s % 3; run.depth = s % 6; run.map = E.makeMap(run);
    const b = E.makeBattle(run, run.map[run.depth][0]);
    b.hp = b.maxHp = 99;
    for (let t = 0; t < 40 && !b.over; t++) {
      const l = E.legal(b), a = l[E.rnd(run) * l.length | 0], p = E.preview(b, a), h = b.hits;
      E.act(b, a);
      if (a.k === 'poop' || p.win) continue;
      assert.equal(b.hits > h, p.danger, `seed ${s} turn ${t} ${JSON.stringify(a)}`);
      p.danger ? bad++ : safe++;
      const seen = new Set(b.pieces.map(q => q.y * 8 + q.x));
      assert.equal(seen.size, b.pieces.length, 'two pieces share a square');
      assert.ok(!seen.has(b.pig.y * 8 + b.pig.x), 'the pigeon shares a square');
    }
  }
  assert.ok(safe > 200 && bad > 200);
});

test('every map node can be reached and leads on', () => {
  for (let s = 0; s < 50; s++) {
    const run = E.newRun('gary', s, 0);
    run.map.forEach((layer, d) => {
      if (d < run.map.length - 1) layer.forEach(n => assert.ok(n.to.length));
      if (d) layer.forEach((n, i) => assert.ok(run.map[d - 1].some(m => m.to.includes(i))));
    });
  }
});

test('boards start fair: nobody watches the pigeon, and no two pieces overlap', () => {
  for (let s = 0; s < 80; s++) for (const depth of [0, 2, 5]) for (const act of [0, 1, 2]) {
    const run = E.newRun('gary', s, 5); run.act = act; run.depth = depth; run.map = E.makeMap(run);
    for (const n of run.map[depth]) if (n.foe) {
      const b = E.makeBattle(run, n);
      assert.equal(new Set(b.pieces.map(p => p.y * 8 + p.x)).size, b.pieces.length);
      assert.ok(E.legal(b).some(a => a.k === 'walk' && !E.preview(b, a).danger));
    }
  }
});

test('events never kill you', () => {
  for (const ev of E.EVENTS) for (const o of ev.opts) {
    const run = E.newRun('gary', 3, 0); run.hp = 1; run.crumbs = 50; run.trinkets = ['cap'];
    if (E.optOpen(run, o)) E.applyFx(run, o);
    assert.ok(run.hp >= 1 && run.crumbs >= 0);
  }
});

test('whole runs finish and repeat exactly from the same seed', () => {
  const a = playRun('gary', 42, 0), b = playRun('gary', 42, 0);
  assert.ok(a.over);
  assert.deepEqual(a, b);
});

test('the Bike Bell keeps the king from moving or hitting', () => {
  const b = board([['k', 3, 4]], { trinkets: ['bell'] });
  assert.ok(!E.inDanger(b));
  E.act(b, { k: 'strut' });
  assert.equal(b.hits, 0);
  assert.deepEqual([b.pieces[0].x, b.pieces[0].y], [3, 4]);
});

test('starting moves keep the strongest when they do not all fit', () => {
  const run = E.newRun('tank', 1, 0); run.trinkets = ['shoe', 'key'];
  assert.deepEqual(E.makeBattle(run, run.map[0][0]).moves, ['r']);
});

test('coffee mugs do not count as a combo', () => {
  const b = board([['k', 0, 0], ['m', 3, 4], ['m', 3, 3], ['m', 3, 2]], { power: 3, trinkets: ['magnet'], skip: 9 });
  E.act(b, { k: 'walk', x: 3, y: 4 });
  assert.deepEqual(b.moves, []);
  assert.equal(b.crumbs, 0);
});

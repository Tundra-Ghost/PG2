// Pigeon Chess (roguelike): all the rules, with no drawing and no browser code.
// Every random choice comes from a seed stored in the state, so a run can be
// saved, replayed and tested. The page reads the event list to animate.
(function (root) {
  'use strict';

  const W = 8, H = 8;
  const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const DIAG = DIRS.filter(d => d[0] && d[1]);
  const ORTH = DIRS.filter(d => !d[0] || !d[1]);
  const JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const VALUE = { m: 0, p: 1, n: 3, b: 3, r: 5, q: 9, k: 30 };
  const RANK = { n: 1, b: 2, r: 3, q: 4 };
  const NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King', m: 'Coffee mug' };
  const LATE = 24;          // turn when extra pawns start to arrive
  const LATE_EVERY = 4;

  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const clone = o => JSON.parse(JSON.stringify(o));

  // mulberry32, with the state kept on the object that owns it
  function rnd(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rint = (s, n) => Math.floor(rnd(s) * n);
  const pick = (s, a) => a[rint(s, a.length)];
  function shuffle(s, a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rint(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------------------------------------------------------------- content

  const BIRDS = {
    gary: { name: 'Gary', kind: 'Street pigeon', hp: 3, power: 2, poop: 2, slots: 2, start: [],
      text: 'Knows every bench in town. Good at everything.' },
    duchess: { name: 'Duchess', kind: 'Fantail', hp: 2, power: 2, poop: 1, slots: 2, start: ['q'],
      text: 'Starts every board with a stolen Queen move. Bruises easily.' },
    tank: { name: 'Tank', kind: 'Wood pigeon', hp: 4, power: 3, poop: 1, slots: 1, start: [],
      text: 'Hits like a brick. Can only carry one stolen move.' },
    speckles: { name: 'Speckles', kind: 'Rooftop racer', hp: 3, power: 1, poop: 4, slots: 3, start: ['n'],
      text: 'Weak knock, but loads of poop and room for stolen moves.' },
  };

  // rarity: 1 common, 2 uncommon, 3 rare. max: how many copies help.
  const TRINKETS = {
    cap: { name: 'Bottle Cap', r: 1, max: 3, text: 'Your knocks topple 1 more piece in the line.' },
    bag: { name: 'Paper Bag', r: 1, max: 2, text: 'Carry 1 more stolen move.' },
    bran: { name: 'Bran Muffin', r: 1, max: 3, text: 'Start each board with 2 more poops.' },
    band: { name: 'Rubber Band', r: 1, max: 1, text: 'Poop reaches 2 squares farther.' },
    penny: { name: 'Lucky Penny', r: 1, max: 1, text: 'Every piece you topple drops 1 more crumb.' },
    gum: { name: 'Chewing Gum', r: 1, max: 2, text: 'Poop keeps pieces stuck 1 turn longer.' },
    shoe: { name: 'Baby Shoe', r: 1, max: 1, text: 'Start each board with a Knight move.' },
    straw: { name: 'Drinking Straw', r: 1, max: 1, text: 'Start each board with a Bishop move.' },
    down: { name: 'Down Pillow', r: 1, max: 3, text: 'Heal, and have 1 more feather from now on.' },
    mirror: { name: 'Mirror Shard', r: 1, max: 1, text: 'Diagonal knocks topple 2 more pieces.' },
    tummy: { name: 'Upset Tummy', r: 1, max: 1, text: 'Using a stolen move leaves poop on the square you left.' },
    sock: { name: 'Lost Sock', r: 1, max: 1, text: 'Strutting adds 2 power instead of 1.' },
    ring: { name: 'Shiny Ring', r: 1, max: 1, text: 'Bread on the board is also worth 4 crumbs.' },
    key: { name: 'House Key', r: 2, max: 1, text: 'Start each board with a Rook move.' },
    sauce: { name: 'Hot Sauce', r: 2, max: 1, text: 'Poop that lands on a pawn topples it.' },
    marble: { name: 'Marble', r: 2, max: 1, text: 'Falling pieces can jump 1 empty square to hit the next.' },
    whistle: { name: 'Tin Whistle', r: 2, max: 1, text: 'Strutting stuns every piece next to you for a turn.' },
    boomer: { name: 'Boomerang', r: 2, max: 1, text: 'A stolen move that topples 2 or more pieces is not used up.' },
    coffee: { name: 'Espresso', r: 2, max: 1, text: 'After your first knock on each board, go again.' },
    clock: { name: 'Stopped Clock', r: 2, max: 1, text: 'Your opponent misses their first 2 turns.' },
    news: { name: 'Newspaper', r: 2, max: 1, text: 'Heal 1 feather for every 12 pieces you topple.' },
    ticket: { name: 'Pawn Ticket', r: 2, max: 1, text: 'Every 3rd pawn you topple gives you a random stolen move.' },
    magnet: { name: 'Fridge Magnet', r: 2, max: 1, text: 'Topple 3 or more pieces at once to steal a Queen move.' },
    bell: { name: 'Bike Bell', r: 2, max: 1, text: 'The king cannot move or hit you for the first 8 turns.' },
    brolly: { name: 'Tiny Umbrella', r: 3, max: 1, text: 'The first hit on each board does nothing.' },
    skate: { name: 'Roller Skate', r: 3, max: 1, text: 'Walk up to 2 squares in a straight line.' },
    bone: { name: 'Wishbone', r: 3, max: 1, text: 'Once: when you would lose, stay in with 1 feather. Then it snaps.' },
    pin: { name: 'Bowling Pin', r: 3, max: 1, text: 'Knocks also topple pawns on both sides of the first piece.' },
  };

  const ACTS = [
    { name: 'The Park', time: 'Morning', foes: ['timmy', 'nana', 'jo'], elite: 'vinnie', boss: 'morris' },
    { name: 'The Old Town', time: 'Sunset', foes: ['dave', 'quill', 'nana'], elite: 'vinnie', boss: 'rita' },
    { name: 'The Plaza', time: 'Midnight', foes: ['quill', 'jo', 'dave'], elite: 'vinnie', boss: 'bronze' },
  ];

  const FOES = {
    timmy: { name: 'Little Timmy', say: ['Mom! A bird!', 'Hey, that is mine!', 'No fair!'], win: 'I beat a pigeon!', lose: 'I want to go home.' },
    nana: { name: 'Nana Pearl', say: ['Shoo, dear.', 'Oh, my hip.', 'Such a rude bird.'], win: 'Fly along now.', lose: 'Have some bread, then.' },
    jo: { name: 'Backpack Jo', say: ['Is this normal here?', 'I am filming this.', 'Not my knight!'], win: 'What a trip.', lose: 'Zero stars.' },
    dave: { name: 'Office Dave', say: ['I am on lunch!', 'I went to college.', 'Not on the tie!'], win: 'Back to work.', lose: 'I need a day off.' },
    quill: { name: 'Professor Quill', say: ['Unsound!', 'That is not theory.', 'Fascinating.'], win: 'As I calculated.', lose: 'It is not in any book.' },
    vinnie: { name: 'Slick Vinnie', say: ['Five bucks a game.', 'You hustling me?', 'Watch the coat!'], win: 'Pay up, bird.', lose: 'Double or nothing?' },
    morris: { name: 'Old Morris', say: ['Forty years I sit here!', 'Where is my cane?', 'Get off my board!'], win: 'And stay off!', lose: 'Best game in years.',
      rule: 'He swings his cane. When a line lights up, get out of it. It topples his own pieces too.' },
    rita: { name: 'Speedy Rita', say: ['Tick tock, bird.', 'Too slow!', 'Hit the clock!'], win: 'Time!', lose: 'I had time left!',
      rule: 'She gets 1 extra move every turn. Only her first move can hit you.' },
    bronze: { name: 'Bronze Master', say: ['...', 'YOU SAT ON MY HEAD.', 'FOR YEARS.'], win: 'SILENCE. AT LAST.', lose: 'SIT, THEN, BIRD.',
      rule: 'Every time his king gets up, he calls in more pieces.' },
  };

  const EVENTS = [
    { id: 'lady', title: 'The bread lady', text: 'She has a whole loaf and nobody to talk to.', opts: [
      { label: 'Eat politely', note: '+8 crumbs', fx: { crumbs: 8 } },
      { label: 'Eat the lot', note: '+18 crumbs, lose 1 feather', fx: { crumbs: 18, hp: -1 } }] },
    { id: 'cat', title: 'The cat under the van', text: 'It is asleep. Its collar is very, very shiny.', opts: [
      { label: 'Tiptoe past', note: '+4 crumbs', fx: { crumbs: 4 } },
      { label: 'Take the collar', note: 'A rare trinket, lose 1 feather', fx: { hp: -1, trinket: 3 } }] },
    { id: 'fountain', title: 'The old fountain', text: 'Coins glitter at the bottom. The water looks lovely.', opts: [
      { label: 'Take a bath', note: 'Heal 1 feather', fx: { hp: 1 } },
      { label: 'Make a wish', note: 'Pay 10 crumbs, gain a Down Pillow', cost: 10, fx: { give: 'down' } }] },
    { id: 'steve', title: 'Big Steve', text: '"Nice stuff you got there," says the largest pigeon you have ever met.', opts: [
      { label: 'Swap with Steve', note: 'Lose a random trinket, gain 2 commons', needs: 'trinket', fx: { lose: 1, trinket: 1, trinket2: 1 } },
      { label: 'Puff up at him', note: '+5 crumbs', fx: { crumbs: 5 } }] },
    { id: 'cart', title: 'The hot dog cart', text: 'The seller has turned around. This is your moment.', opts: [
      { label: 'Eat the bun', note: 'Gain a Bran Muffin', fx: { give: 'bran' } },
      { label: 'Eat the sausage', note: 'Gain Hot Sauce, lose 1 feather', fx: { give: 'sauce', hp: -1 } }] },
    { id: 'book', title: 'A chess book', text: 'Someone left it open on the grass at chapter one.', opts: [
      { label: 'Read it', note: 'Pay 12 crumbs, gain an uncommon trinket', cost: 12, fx: { trinket: 2 } },
      { label: 'Poop on it', note: '+6 crumbs. The crowd loves it', fx: { crumbs: 6 } }] },
  ];

  // ---------------------------------------------------------------- board

  const count = (b, id) => (b.trinkets || []).filter(t => t === id).length;
  const has = (b, id) => count(b, id) > 0;
  const at = (b, x, y) => b.pieces.find(p => p.x === x && p.y === y);
  const isGoo = (b, x, y) => b.goo.some(g => g[0] === x && g[1] === y);
  const foes = b => b.pieces.filter(p => p.t !== 'm');

  function grid(b) {
    const g = new Array(W * H).fill(null);
    for (const p of b.pieces) g[p.y * W + p.x] = p;
    return g;
  }

  // Squares a piece could hit. Slides stop on (and include) the first piece,
  // so the map also shows which pieces are guarded. The pigeon never blocks.
  function reach(b, p, g) {
    if (p.stuck > 0 || p.t === 'm' || (p.t === 'k' && has(b, 'bell') && b.turn <= 8)) return [];
    const out = [];
    if (p.t === 'p') { for (const dx of [-1, 1]) if (inside(p.x + dx, p.y + 1)) out.push([p.x + dx, p.y + 1]); return out; }
    if (p.t === 'n') { for (const [dx, dy] of JUMPS) if (inside(p.x + dx, p.y + dy)) out.push([p.x + dx, p.y + dy]); return out; }
    if (p.t === 'k') { for (const [dx, dy] of DIRS) if (inside(p.x + dx, p.y + dy)) out.push([p.x + dx, p.y + dy]); return out; }
    const ds = p.t === 'b' ? DIAG : p.t === 'r' ? ORTH : DIRS;
    for (const [dx, dy] of ds) {
      let x = p.x + dx, y = p.y + dy;
      while (inside(x, y)) {
        out.push([x, y]);
        if (g[y * W + x] || isGoo(b, x, y)) break;
        x += dx; y += dy;
      }
    }
    return out;
  }

  function threatMap(b) {
    const g = grid(b), m = new Array(W * H).fill(0);
    for (const p of b.pieces) for (const [x, y] of reach(b, p, g)) m[y * W + x]++;
    return m;
  }

  // Would the pigeon be hit if the turn ended now? Includes a cane swing that
  // clears pieces and opens a line.
  function inDanger(b) {
    if (b.skip > 0) return false;
    let s = b;
    if (b.sweep) {
      if (onLine(b.sweep, b.pig.x, b.pig.y)) return true;
      s = Object.assign({}, b, { pieces: b.pieces.filter(p => p.t === 'k' || !onLine(b.sweep, p.x, p.y)) });
    }
    return threatMap(s)[b.pig.y * W + b.pig.x] > 0;
  }
  const onLine = (s, x, y) => (s.axis === 'row' ? y : x) === s.i;

  function power(b, dx, dy) {
    return b.power + count(b, 'cap') + b.strut + (dx && dy && has(b, 'mirror') ? 2 : 0);
  }
  const slots = b => b.slots + count(b, 'bag');
  const poopRange = b => 2 + 2 * count(b, 'band');
  const stickTime = b => 2 + count(b, 'gum');

  // The pieces a knock would topple, nearest first.
  function chain(b, x, y, dx, dy) {
    const out = [], g = grid(b);
    let n = power(b, dx, dy), gap = has(b, 'marble') ? 1 : 0;
    while (n > 0 && inside(x, y)) {
      const p = g[y * W + x];
      if (p) { out.push(p); n--; gap = has(b, 'marble') ? 1 : 0; }
      else if (gap > 0) gap--;
      else break;
      x += dx; y += dy;
    }
    if (out.length && has(b, 'pin')) {
      const f = out[0];
      for (const [sx, sy] of [[-dy, dx], [dy, -dx]]) {
        const q = inside(f.x + sx, f.y + sy) && g[(f.y + sy) * W + f.x + sx];
        if (q && q.t === 'p' && !out.includes(q)) out.push(q);
      }
    }
    return out;
  }

  function walkMoves(b) {
    const out = [], far = has(b, 'skate') ? 2 : 1;
    for (const [dx, dy] of DIRS) for (let i = 1; i <= far; i++) {
      const x = b.pig.x + dx * i, y = b.pig.y + dy * i;
      if (!inside(x, y)) break;
      out.push({ k: 'walk', x, y, dx, dy });
      if (at(b, x, y)) break;
    }
    return out;
  }

  function stealMoves(b, slot) {
    const t = b.moves[slot], out = [];
    if (!t) return out;
    if (t === 'n') {
      for (const [jx, jy] of JUMPS) {
        const x = b.pig.x + jx, y = b.pig.y + jy;
        // a knight lands along the long side of its jump
        if (inside(x, y)) out.push({ k: 'steal', slot, x, y, dx: Math.abs(jx) === 2 ? Math.sign(jx) : 0, dy: Math.abs(jy) === 2 ? Math.sign(jy) : 0 });
      }
      return out;
    }
    for (const [dx, dy] of t === 'b' ? DIAG : t === 'r' ? ORTH : DIRS) {
      let x = b.pig.x + dx, y = b.pig.y + dy;
      while (inside(x, y)) {
        out.push({ k: 'steal', slot, x, y, dx, dy });
        if (at(b, x, y)) break;
        x += dx; y += dy;
      }
    }
    return out;
  }

  function poopMoves(b) {
    if (b.poop < 1) return [];
    const out = [], r = poopRange(b);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.max(Math.abs(x - b.pig.x), Math.abs(y - b.pig.y)) > r) continue;
      if (x === b.pig.x && y === b.pig.y) continue;
      const p = at(b, x, y);
      if (isGoo(b, x, y) || (p && p.t === 'm')) continue;
      out.push({ k: 'poop', x, y });
    }
    return out;
  }

  function gainMove(b, t, ev) {
    if (b.moves.length < slots(b)) b.moves.push(t);
    else {
      let low = 0;
      for (let i = 1; i < b.moves.length; i++) if (RANK[b.moves[i]] < RANK[b.moves[low]]) low = i;
      if (RANK[b.moves[low]] < RANK[t]) b.moves[low] = t;
      else { b.crumbs += 2; ev.push({ e: 'crumbs', n: 2, x: b.pig.x, y: b.pig.y }); return; }
    }
    ev.push({ e: 'gain', t });
  }

  // Take one toppled piece off the board and pay out for it.
  function topple(b, p, dx, dy, i, ev, byCane) {
    if (p.t === 'k' && b.crowns > 1) {
      b.crowns--;
      ev.push({ e: 'topple', id: p.id, t: 'k', x: p.x, y: p.y, dx, dy, i, crown: true });
      const free = [];
      for (let y = 0; y < 3; y++) for (let x = 0; x < W; x++)
        if (!at(b, x, y) && Math.max(Math.abs(x - b.pig.x), Math.abs(y - b.pig.y)) > 2) free.push([x, y]);
      const [x, y] = free.length ? pick(b, free) : [p.x, p.y];
      p.x = x; p.y = y; p.stuck = 0;
      ev.push({ e: 'rise', id: p.id, x, y, left: b.crowns });
      // the first knock-down brings one pawn; the statue calls for much more
      spawn(b, 'p', ev);
      if (b.boss === 'bronze') { spawn(b, b.crowns === 2 ? 'n' : 'r', ev); spawn(b, 'p', ev); }
      return;
    }
    b.pieces.splice(b.pieces.indexOf(p), 1);
    ev.push({ e: 'topple', id: p.id, t: p.t, x: p.x, y: p.y, dx, dy, i });
    if (p.t === 'm') return;
    let c = p.t === 'p' ? 1 : p.t === 'k' ? 5 : 2;
    if (has(b, 'penny')) c++;
    b.crumbs += c; b.toppled++;
    ev.push({ e: 'crumbs', n: c, x: p.x, y: p.y });
    if (has(b, 'news') && b.toppled % 12 === 0 && b.hp < b.maxHp) { b.hp++; ev.push({ e: 'heal', n: 1 }); }
    if (byCane) return;
    if (p.t === 'p') {
      b.pawns++;
      if (has(b, 'ticket') && b.pawns % 3 === 0) gainMove(b, pick(b, ['n', 'b', 'r', 'n', 'b', 'q']), ev);
    } else if (p.t !== 'k') gainMove(b, p.t, ev);
  }

  function spawn(b, t, ev) {
    for (let y = 0; y < 3; y++) {
      const free = [];
      for (let x = 0; x < W; x++) {
        if (at(b, x, y) || (b.pig.x === x && b.pig.y === y)) continue;
        if (Math.max(Math.abs(x - b.pig.x), Math.abs(y - b.pig.y)) > 1) free.push(x);
      }
      if (!free.length) continue;
      const p = { id: b.nextId++, t, x: pick(b, free), y, stuck: 1 };
      b.pieces.push(p);
      ev.push({ e: 'spawn', id: p.id, t, x: p.x, y });
      return p;
    }
  }

  // The pigeon's half of a turn. Returns true when the turn is used up.
  function playerPart(b, a, ev) {
    if (a.k === 'poop') {
      b.poop--;
      ev.push({ e: 'poop', x: a.x, y: a.y, fx: b.pig.x, fy: b.pig.y });
      const p = at(b, a.x, a.y);
      if (p && p.t === 'p' && has(b, 'sauce')) topple(b, p, Math.sign(a.x - b.pig.x), Math.sign(a.y - b.pig.y), 0, ev);
      else if (p) { p.stuck = stickTime(b); ev.push({ e: 'stuck', id: p.id, n: p.stuck }); }
      else { b.goo.push([a.x, a.y]); ev.push({ e: 'goo', x: a.x, y: a.y }); }
      return false;
    }
    if (a.k === 'strut') {
      b.strut = Math.min(b.strut + (has(b, 'sock') ? 2 : 1), has(b, 'sock') ? 4 : 2);
      ev.push({ e: 'strut', n: b.strut });
      if (has(b, 'whistle')) for (const p of foes(b))
        if (Math.max(Math.abs(p.x - b.pig.x), Math.abs(p.y - b.pig.y)) === 1) { p.stuck = Math.max(p.stuck, 1); ev.push({ e: 'stuck', id: p.id, n: p.stuck }); }
      return true;
    }
    const from = { x: b.pig.x, y: b.pig.y };
    const hit = at(b, a.x, a.y) ? chain(b, a.x, a.y, a.dx, a.dy) : [];
    const used = a.k === 'steal' ? b.moves[a.slot] : null;
    const keep = used && has(b, 'boomer') && hit.filter(p => p.t !== 'm').length >= 2;
    if (used && !keep) b.moves.splice(a.slot, 1);
    b.pig.x = a.x; b.pig.y = a.y;
    ev.push({ e: 'move', fx: from.x, fy: from.y, x: a.x, y: a.y, how: used || 'walk', hit: hit.length });
    if (used && has(b, 'tummy') && !isGoo(b, from.x, from.y)) { b.goo.push([from.x, from.y]); ev.push({ e: 'goo', x: from.x, y: from.y }); }
    if (hit.length) {
      b.strut = 0;
      hit.forEach((p, i) => topple(b, p, a.dx, a.dy, i, ev));
      const n = hit.filter(p => p.t !== 'm').length;
      if (n >= 3) {
        b.crumbs += n - 2;
        ev.push({ e: 'combo', n });
        if (has(b, 'magnet')) gainMove(b, 'q', ev);
      }
    }
    const bi = b.bread.findIndex(c => c[0] === a.x && c[1] === a.y);
    if (bi >= 0) {
      b.bread.splice(bi, 1); b.poop++;
      ev.push({ e: 'eat', x: a.x, y: a.y });
      if (has(b, 'ring')) { b.crumbs += 4; ev.push({ e: 'crumbs', n: 4, x: a.x, y: a.y }); }
    }
    if (!foes(b).some(p => p.t === 'k')) { b.over = 'win'; ev.push({ e: 'win' }); return true; }
    if (hit.length && has(b, 'coffee') && !b.coffee) { b.coffee = true; ev.push({ e: 'again' }); return false; }
    return true;
  }

  function hurt(b, ev, by) {
    if (has(b, 'brolly') && !b.brolly) { b.brolly = true; ev.push({ e: 'block' }); }
    else {
      b.hp--; b.hits++;
      ev.push({ e: 'hit', by, x: b.pig.x, y: b.pig.y });
      if (b.hp <= 0 && has(b, 'bone')) {
        b.trinkets.splice(b.trinkets.indexOf('bone'), 1);
        b.hp = 1; ev.push({ e: 'bone' });
      }
      if (b.hp <= 0) { b.over = 'lose'; ev.push({ e: 'lose' }); }
    }
  }

  // Shooed away: flutter to the nearest empty square nobody is watching.
  function flee(b, ev) {
    const m = threatMap(b), best = [];
    let low = 1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (at(b, x, y)) continue;
      const s = m[y * W + x] * 20 + Math.hypot(x - b.pig.x, y - b.pig.y) - y * 0.6;
      if (s < low - 0.01) { low = s; best.length = 0; }
      if (s < low + 0.01) best.push([x, y]);
    }
    if (!best.length) return;
    const [x, y] = pick(b, best);
    ev.push({ e: 'flee', fx: b.pig.x, fy: b.pig.y, x, y });
    b.pig.x = x; b.pig.y = y;
  }

  function foeMoves(b, p, g) {
    if (p.stuck > 0 || p.t === 'm') return [];
    const free = (x, y) => inside(x, y) && !g[y * W + x] && !(b.pig.x === x && b.pig.y === y);
    if (p.t === 'p') {
      const out = [];
      if (free(p.x, p.y + 1)) {
        out.push([p.x, p.y + 1]);
        if (p.y === 1 && !isGoo(b, p.x, 2) && free(p.x, 3)) out.push([p.x, 3]);
      }
      return out;
    }
    if (p.t === 'n' || p.t === 'k') return reach(b, p, g).filter(([x, y]) => free(x, y));
    const out = [];
    for (const [dx, dy] of p.t === 'b' ? DIAG : p.t === 'r' ? ORTH : DIRS) {
      let x = p.x + dx, y = p.y + dy;
      while (free(x, y)) { out.push([x, y]); if (isGoo(b, x, y)) break; x += dx; y += dy; }
    }
    return out;
  }

  // How good the board is for the opponent, with the pigeon to move.
  function judge(b) {
    const m = threatMap(b), px = b.pig.x, py = b.pig.y;
    let s = 0, safe = 0;
    const check = m[py * W + px] > 0;
    if (!check) safe++;
    const acts = walkMoves(b);
    if (b.iq > 1) b.moves.forEach((t, i) => acts.push(...stealMoves(b, i)));
    let loss = 0;
    for (const a of acts) {
      const p = at(b, a.x, a.y);
      const guarded = m[a.y * W + a.x] > 0;
      if (a.k === 'walk' && !guarded) safe++;
      if (!p) continue;
      const hit = chain(b, a.x, a.y, a.dx, a.dy);
      let v = 0;
      for (const q of hit) v += q.t === 'k' ? 60 : VALUE[q.t];
      if (guarded && !hit.some(q => q.t === 'k')) v = Math.max(0, v - 7);
      if (v > loss) loss = v;
    }
    s -= safe * 1.1 + loss * 1.3;
    if (check) s += safe === 0 ? 14 : 2.5;
    return s;
  }

  function foeAct(b, ev, second) {
    const g = grid(b);
    if (!second && !b.calm) {
      const hitters = b.pieces.filter(p => reach(b, p, g).some(([x, y]) => x === b.pig.x && y === b.pig.y));
      if (hitters.length) {
        const p = hitters.sort((a, c) => VALUE[a.t] - VALUE[c.t])[0];
        ev.push({ e: 'attack', id: p.id, fx: p.x, fy: p.y, x: b.pig.x, y: b.pig.y });
        p.x = b.pig.x; p.y = b.pig.y;
        settle(b, p, ev);
        hurt(b, ev, p.t);
        if (!b.over) flee(b, ev);
        return;
      }
    }
    let best = null, top = -1e9;
    for (const p of b.pieces) {
      const ox = p.x, oy = p.y, dist = Math.hypot(ox - b.pig.x, oy - b.pig.y);
      for (const [x, y] of foeMoves(b, p, g)) {
        p.x = x; p.y = y;
        let s = judge(b) + rnd(b) * b.noise;
        const d = Math.hypot(x - b.pig.x, y - b.pig.y);
        if (p.t === 'k') s -= 0.8 + (d < dist ? 1 : 0);
        else s += (dist - d) * 0.25;
        if (p.t === 'p') s += 0.25 + (y === 7 ? 6 : y * 0.12);
        if (isGoo(b, x, y)) s -= 4;
        if (s > top) { top = s; best = [p, x, y]; }
      }
      p.x = ox; p.y = oy;
    }
    if (!best) { ev.push({ e: 'pass' }); return; }
    const [p, x, y] = best;
    ev.push({ e: 'foe', id: p.id, fx: p.x, fy: p.y, x, y });
    p.x = x; p.y = y;
    settle(b, p, ev);
  }

  function settle(b, p, ev) {
    const gi = b.goo.findIndex(c => c[0] === p.x && c[1] === p.y);
    if (gi >= 0) { b.goo.splice(gi, 1); p.stuck = stickTime(b) + 1; ev.push({ e: 'stuck', id: p.id, n: p.stuck - 1 }); }
    const bi = b.bread.findIndex(c => c[0] === p.x && c[1] === p.y);
    if (bi >= 0) { b.bread.splice(bi, 1); ev.push({ e: 'crush', x: p.x, y: p.y }); }
    if (p.t === 'p' && p.y === H - 1) { p.t = 'q'; ev.push({ e: 'promote', id: p.id }); }
  }

  function foeTurn(b, ev) {
    ev.push({ e: 'foeturn' });
    b.calm = false;
    if (b.sweep) {
      const s = b.sweep; b.sweep = null;
      ev.push({ e: 'sweep', axis: s.axis, i: s.i });
      b.pieces.filter(p => p.t !== 'k' && onLine(s, p.x, p.y))
        .forEach((p, i) => topple(b, p, s.axis === 'row' ? 1 : 0, s.axis === 'row' ? 0 : 1, i, ev, true));
      if (onLine(s, b.pig.x, b.pig.y)) { hurt(b, ev, 'cane'); if (b.over) return; flee(b, ev); b.calm = true; }
    }
    if (b.skip > 0) { b.skip--; ev.push({ e: 'skip' }); }
    else {
      foeAct(b, ev, false);
      if (b.over) return;
      for (let i = 1; i < b.tempo && !b.over; i++) foeAct(b, ev, true);
    }
    for (const p of b.pieces) if (p.stuck > 0) { p.stuck--; if (!p.stuck) ev.push({ e: 'free', id: p.id }); }
    b.turn++;
    if (b.boss === 'morris' && b.turn % 3 === 0) {
      b.sweep = rnd(b) < 0.5 ? { axis: 'row', i: b.pig.y } : { axis: 'col', i: b.pig.x };
      ev.push({ e: 'warn', axis: b.sweep.axis, i: b.sweep.i });
    }
    if (b.turn >= LATE && (b.turn - LATE) % LATE_EVERY === 0 && foes(b).length < 24) { ev.push({ e: 'late' }); spawn(b, 'p', ev); }
    if (b.turn % 6 === 0 && b.bread.length < 2) dropBread(b, ev);
  }

  function dropBread(b, ev) {
    for (let i = 0; i < 30; i++) {
      const x = rint(b, W), y = 2 + rint(b, 5);
      if (at(b, x, y) || isGoo(b, x, y) || (b.pig.x === x && b.pig.y === y) || b.bread.some(c => c[0] === x && c[1] === y)) continue;
      b.bread.push([x, y]);
      if (ev) ev.push({ e: 'bread', x, y });
      return;
    }
  }

  function legal(b) {
    if (b.over) return [];
    const out = walkMoves(b);
    b.moves.forEach((t, i) => out.push(...stealMoves(b, i)));
    out.push(...poopMoves(b), { k: 'strut' });
    return out;
  }
  function find(b, a) {
    return legal(b).find(m => m.k === a.k && (a.k === 'strut' || (m.x === a.x && m.y === a.y && (a.k !== 'steal' || m.slot === a.slot))));
  }

  // Play one action. Changes b, returns the events to show.
  function act(b, a) {
    const m = find(b, a), ev = [];
    if (!m) return null;
    if (playerPart(b, m, ev) && !b.over) foeTurn(b, ev);
    return ev;
  }

  // What would happen before the opponent replies.
  function preview(b, a) {
    const c = clone(b), m = find(c, a), ev = [];
    if (!m) return null;
    const ends = playerPart(c, m, ev);
    return { win: c.over === 'win', danger: !c.over && ends && inDanger(c), hits: ev.filter(e => e.e === 'topple').map(e => e.id), after: c };
  }

  // ---------------------------------------------------------------- run

  const TUNE = { iq: s => 2, noise: 3, tempo: act => [2, 2, 3][act], pts: s => 4 + s * 1.5, pawns: s => 4 + s / 3,
    crowns: (act, elite, boss) => [1, 2, 3][act] + (elite || boss ? 1 : 0) };
  const COST = { n: 3, b: 3, r: 5, q: 8 };

  function makeBattle(run, node) {
    const act = run.act, elite = node.t === 'elite', boss = node.t === 'boss';
    const s = { seed: (run.seed ^ Math.imul(run.act * 16 + run.depth + 1, 0x9E3779B1) ^ (node.i * 7919)) | 0 };
    const step = act * 5 + run.depth;                       // 0 to 15
    let pts = TUNE.pts(step) + run.level * 1.6 + (elite ? 5 : 0) + (boss ? 3 : 0);
    const pawns = Math.min(8, Math.floor(TUNE.pawns(step)) + (elite ? 1 : 0) + (run.level > 2 ? 1 : 0));
    const team = [];
    const pool = step < 2 ? ['n', 'b'] : step < 5 ? ['n', 'b', 'b', 'r', 'n'] : ['n', 'b', 'r', 'n', 'b', 'r', 'q'];
    while (pts >= 3 && team.length < 9) {
      const can = pool.filter(t => COST[t] <= pts && !(t === 'q' && team.includes('q')));
      const t = pick(s, can); team.push(t); pts -= COST[t];
    }
    const pieces = []; let id = 1;
    const put = (t, x, y) => pieces.push({ id: id++, t, x, y, stuck: 0 });
    const kx = 2 + rint(s, 4);
    put('k', kx, 0);
    const cols = shuffle(s, [0, 1, 2, 3, 4, 5, 6, 7].filter(x => x !== kx));
    const spare = [];
    for (const t of team) cols.length ? put(t, cols.pop(), 0) : spare.push(t);
    // pawns stand in front of the king first, then fill in
    const pcols = [0, 1, 2, 3, 4, 5, 6, 7].map(x => [x, Math.abs(x - kx) + rnd(s) * 4]).sort((a, c) => a[1] - c[1]).map(a => a[0]);
    pcols.slice(0, pawns).forEach(x => put('p', x, 1));
    const row2 = shuffle(s, pcols.slice(pawns));
    for (const t of spare) row2.length ? put(t, row2.pop(), 1) : put(t, pick(s, [0, 1, 2, 3, 4, 5, 6, 7].filter(x => !pieces.some(p => p.x === x && p.y === 2))), 2);
    const bird = BIRDS[run.bird];
    const b = {
      seed: s.seed, pieces, nextId: id, pig: { x: 3 + rint(s, 2), y: 7 }, goo: [], bread: [],
      hp: run.hp, maxHp: run.maxHp, power: bird.power, strut: 0, slots: bird.slots, moves: [],
      poop: bird.poop + 2 * run.trinkets.filter(t => t === 'bran').length,
      trinkets: run.trinkets.slice(), crumbs: run.crumbs, toppled: run.toppled, start: run.toppled, pawns: run.pawns, hits: 0,
      turn: 1, skip: run.trinkets.includes('clock') ? 2 : 0, over: null, crowns: TUNE.crowns(act, elite, boss),
      boss: boss ? node.foe : null, sweep: null, twist: node.twist || null,
      iq: TUNE.iq(step), noise: Math.max(0.3, TUNE.noise - step * 0.3 - run.level * 0.3), tempo: TUNE.tempo(act) + (node.foe === 'rita' && boss ? 1 : 0),
      coffee: false, brolly: false, calm: false,
    };
    // if they do not all fit, keep the strongest
    b.moves = bird.start.concat([['shoe', 'n'], ['straw', 'b'], ['key', 'r']].filter(a => run.trinkets.includes(a[0])).map(a => a[1]))
      .sort((a, c) => RANK[c] - RANK[a]).slice(0, slots(b));
    dropBread(b);
    if (node.twist === 'picnic') { dropBread(b); dropBread(b); dropBread(b); }
    if (node.twist === 'mugs') for (let i = 0; i < 4; i++) {
      const x = rint(b, W), y = 3 + rint(b, 3);
      if (!at(b, x, y) && !b.bread.some(c => c[0] === x && c[1] === y)) b.pieces.push({ id: b.nextId++, t: 'm', x, y, stuck: 0 });
    }
    return b;
  }

  // Each act is a row of telephone poles. Nodes link to their near neighbours.
  function makeMap(run) {
    const a = ACTS[run.act], s = run;
    const foe = () => pick(s, a.foes);
    const tw = () => pick(s, [null, null, 'mugs', 'picnic']);
    const F = () => ({ t: 'fight', foe: foe(), twist: tw() });
    const X = () => ({ t: 'elite', foe: a.elite, twist: tw() });
    const make = { F, X, E: () => ({ t: 'event', id: null }), S: () => ({ t: 'shop' }), N: () => ({ t: 'nest' }), B: () => ({ t: 'boss', foe: a.boss }) };
    const plan = [['F', 'F'], shuffle(s, ['F', 'E', 'F']), shuffle(s, ['X', 'F', 'S']), shuffle(s, ['F', 'E', 'F']), shuffle(s, ['N', 'S']), ['B']];
    const evs = shuffle(s, EVENTS.map(e => e.id));
    const map = plan.map(l => l.map((c, i) => { const n = make[c](); n.i = i; if (n.t === 'event') n.id = evs.pop(); return n; }));
    for (let d = 0; d + 1 < map.length; d++) {
      const A = map[d], B = map[d + 1];
      A.forEach((n, i) => { n.to = B.map((_, j) => j).filter(j => Math.abs((i + 0.5) / A.length - (j + 0.5) / B.length) < 0.34); });
    }
    return map;
  }

  function newRun(bird, seed, level) {
    const B = BIRDS[bird];
    const run = { v: 1, bird, seed: seed | 0, level: level || 0, act: 0, depth: 0, at: null, hp: B.hp, maxHp: B.hp, crumbs: 0,
      trinkets: [], toppled: 0, pawns: 0, boards: 0, turns: 0, path: [], over: null };
    run.map = makeMap(run);
    return run;
  }

  function choices(run) {
    if (run.at === null) return run.map[0].map((_, i) => i);
    return run.map[run.depth - 1][run.at].to;
  }
  function enter(run, i) {
    const node = run.map[run.depth][i];
    run.at = i; run.path.push(i);
    return node;
  }
  function leave(run) { run.depth++; }

  function finishBattle(run, b, node) {
    run.crumbs = b.crumbs; run.hp = b.hp; run.toppled = b.toppled; run.pawns = b.pawns;
    run.trinkets = b.trinkets.slice(); run.turns += b.turn; run.boards += b.over === 'win' ? 1 : 0;
    if (b.over === 'lose') { run.over = 'lose'; return; }
    if (node.t === 'boss') {
      if (run.act === ACTS.length - 1) { run.over = 'win'; return; }
      run.hp = Math.min(run.maxHp, run.hp + 2);
    }
  }
  function nextAct(run) { run.act++; run.depth = 0; run.at = null; run.path = []; run.map = makeMap(run); }

  const canTake = (run, id) => run.trinkets.filter(t => t === id).length < TRINKETS[id].max;

  function offer(run, n, min) {
    const out = [];
    for (let guard = 0; out.length < n && guard < 200; guard++) {
      const x = rnd(run) + run.act * 0.05;
      let r = x > 0.93 ? 3 : x > 0.6 ? 2 : 1;
      if (min) r = Math.max(r, min);
      if (guard > 100) r = 0;
      const pool = Object.keys(TRINKETS).filter(id => (!r || TRINKETS[id].r === r) && canTake(run, id) && !out.includes(id));
      if (pool.length) out.push(pick(run, pool));
    }
    return out;
  }

  function addTrinket(run, id) {
    run.trinkets.push(id);
    if (id === 'down') { run.maxHp++; run.hp = Math.min(run.maxHp, run.hp + 1); }
  }

  const price = id => [0, 10, 16, 24][TRINKETS[id].r];
  function makeShop(run) {
    return { items: offer(run, 3).map(id => ({ id, cost: price(id), sold: false })), heal: { cost: 7, sold: false } };
  }

  // Apply an event choice. Returns the trinkets gained and lost.
  function applyFx(run, opt) {
    const fx = opt.fx, got = [], lost = [];
    if (opt.cost) run.crumbs -= opt.cost;
    if (fx.crumbs) run.crumbs += fx.crumbs;
    if (fx.hp) run.hp = Math.max(1, Math.min(run.maxHp, run.hp + fx.hp));
    if (fx.lose && run.trinkets.length) {
      const id = run.trinkets.splice(rint(run, run.trinkets.length), 1)[0];
      if (id === 'down') { run.maxHp--; run.hp = Math.min(run.hp, run.maxHp); }
      lost.push(id);
    }
    const gain = id => { addTrinket(run, id); got.push(id); };
    for (const k of ['trinket', 'trinket2']) if (fx[k]) {
      const pool = Object.keys(TRINKETS).filter(id => TRINKETS[id].r === fx[k] && canTake(run, id) && !lost.includes(id));
      if (pool.length) gain(pick(run, pool));
    }
    if (fx.give) { if (canTake(run, fx.give)) gain(fx.give); else run.crumbs += 10; }
    return { got, lost };
  }
  function optOpen(run, opt) {
    if (opt.cost && run.crumbs < opt.cost) return false;
    if (opt.fx.hp < 0 && run.hp <= 1) return false;
    if (opt.needs === 'trinket' && !run.trinkets.length) return false;
    return true;
  }

  const api = { TUNE, W, H, DIRS, VALUE, NAMES, LATE, LATE_EVERY, BIRDS, TRINKETS, ACTS, FOES, EVENTS, clone, rnd, pick, count, has, at, isGoo, foes, grid, reach,
    threatMap, inDanger, onLine, power, slots, poopRange, chain, walkMoves, stealMoves, poopMoves, legal, act, preview, judge, foeTurn, makeBattle, makeMap,
    newRun, choices, enter, leave, finishBattle, nextAct, offer, addTrinket, canTake, price, makeShop, applyFx, optOpen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);

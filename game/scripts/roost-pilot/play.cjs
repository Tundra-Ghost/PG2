const assert = require('node:assert/strict');
const path = require('node:path');
const policy = require('./policy.cjs');
const { stage, fields } = require('./trace.cjs');

module.exports = async function pilot({ page: p, g, t, origin, output, pace, raw }) {
  const bytes = () => p.evaluate((key) => localStorage.getItem(key), g.archiveKey);
  async function read() {
    t.check();
    const { slots, meta } = g.restoreArchive(await bytes());
    return { r: slots.campaign, meta };
  }
  const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const cell = (n) => p.locator('[data-square="' + n + '"]');
  const visible = (phase) => p.locator('[data-phase="' + phase + '"]').waitFor();
  async function tap(target) {
    t.check();
    const control = typeof target === 'string' || target instanceof RegExp ? button(target) : target;
    await control.tap();
    t.stats.inputs++;
  }
  async function think(seconds) {
    if (!pace) return;
    const ms = Math.round(seconds * 1000 * pace);
    t.stats.pausesMs += ms;
    await p.waitForTimeout(ms);
  }
  const shots = new Set();
  async function snap(label) {
    if (shots.has(label)) return;
    shots.add(label);
    const bounds = await p.evaluate(() => {
      const root = document.documentElement;
      const view = window.visualViewport;
      const rect = (node) => {
        const r = node.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(Math.round);
      };
      const boards = [...document.querySelectorAll('canvas')]
        .filter((e) => e.getBoundingClientRect().width > 0)
        .map(rect);
      return {
        width: root.clientWidth,
        content: root.scrollWidth,
        view: view ? [Math.round(view.width), Math.round(view.height)] : null,
        boards,
      };
    });
    t.log('viewport', { label, ...bounds });
    assert.ok(bounds.content <= bounds.width + 1, 'Page overflows at ' + label);
    await p.screenshot({ path: path.join(output, label + '.jpg'), quality: 87, timeout: 15000 });
  }
  async function open(expected) {
    await button('Rule the Roost').waitFor({ timeout: 90000 });
    await tap('Rule the Roost');
    await visible('hub');
    assert.equal(await bytes(), expected, 'Save changed on load');
    await snap('resume');
    await tap('Continue run');
    await visible(stage(JSON.parse(expected).slots.campaign));
    assert.equal(await bytes(), expected, 'Save changed on resume');
  }
  async function resume() {
    const archive = await bytes();
    t.action('resume', { hash: t.hash(archive) });
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
    await open(archive);
    t.stats.reloads++;
  }
  async function upgrades(r, meta) {
    if (!r.squad.some(g.canUpgrade)) return;
    await tap('Your flock');
    const sheet = p.getByRole('dialog', { name: 'Flock' });
    await sheet.waitFor();
    await snap('upgrade');
    for (const [i, piece] of r.squad.entries()) {
      const key = policy.upgrade(g, piece, meta);
      if (!key) continue;
      t.action('upgrade', { piece: piece.id, key });
      await tap(sheet.locator('button[data-member]').nth(i));
      const option = sheet.locator('[data-trait="' + key + '"]');
      await think(12);
      await tap(option);
      await tap(sheet.locator('[data-commit-trait]'));
      const unit = (await read()).r.squad[i];
      assert.equal(unit.mutation ?? unit.evo, key);
    }
    await tap('Done');
  }

  const invest = t.stats.invest;
  let retries = 0;
  async function map(r, meta) {
    if (!shots.has('map-' + r.chapter)) await t.sample(r);
    await upgrades(r, meta);
    const lane = policy.lane(g, r, retries);
    const node = g.route(r)[r.step][lane];
    t.action('route', { lane, id: node.id, kind: node.kind });
    await think(6);
    if (lane !== r.choice) await tap(p.locator('[data-current="true"] button[data-kind]').nth(lane));
    const chosen = (await read()).r;
    assert.equal(chosen.choice, lane, 'Wrong sector selected');
    const offer = g.courierOffer(chosen);
    if (invest && offer?.affordable && !offer.reserved) {
      await tap(p.getByRole('checkbox', { name: /Bell courier/ }));
      const current = (await read()).r;
      assert.equal(current.crumbs, chosen.crumbs);
      assert.ok(g.courierOffer(current)?.reserved, 'Courier did not reserve a charge');
      t.action('courier', { cost: offer.price, ...fields(current) });
      await snap('courier-' + r.chapter);
    }
    await think(4);
    await snap('map-' + r.chapter);
    await tap(/^(Visit|Face the boss( · Pay [0-9]+)?|Start battle)$/);
  }
  async function draft(r) {
    const hand = policy.draft(g, r.battle, retries);
    t.action('draft', { ...fields(r), hand });
    assert.equal(await p.locator('[data-rule]').count(), 5);
    assert.deepEqual(r.draft, hand.slice(0, r.draft.length));
    for (const id of hand.slice(r.draft.length)) {
      await think(5);
      await tap(p.locator('[data-rule="' + id + '"]'));
      const saved = (await read()).r;
      assert.deepEqual(saved.draft, hand.slice(0, hand.indexOf(id) + 1));
      if (!t.stats.reloads && saved.draft.length === 2) await resume();
    }
    await snap('draft-' + r.chapter);
    await think(3);
    await tap('Lock hand');
    const start = (await read()).r;
    t.compareBattle(start.battle, g.lockHand({ ...r, draft: hand }).battle);
    await visible('fight');
    const arena = p.locator('[data-arena-grid] canvas[data-arena-renderer]');
    await arena.waitFor();
    t.log('arena', { renderer: await arena.getAttribute('data-arena-renderer') });
    await snap((start.battle.spec.goal === 'boss' ? 'boss-' : 'opening-') + r.chapter);
  }

  async function confirm() {
    const dialog = p.locator('dialog[open]');
    await dialog.waitFor();
    await think(3);
    await tap(dialog.getByRole('button').last());
    await dialog.waitFor({ state: 'hidden' });
  }
  async function visit(r, meta) {
    const focus = r.squad[1].id;
    const project = g.projectOffer(r);
    if (invest && project && !project.paid && project.after >= 0) {
      await tap(/Light the table/);
      await snap('project-' + r.chapter);
      await think(8);
      await tap('Send ' + project.cost + ' crumbs');
      const paid = await read();
      const [expected] = g.lightDistrict(r, meta);
      assert.deepEqual(paid.r, JSON.parse(JSON.stringify({ ...expected, elapsed: paid.r.elapsed })));
      assert.ok(paid.meta.letters.includes(project.id), 'Letter was not delivered');
      t.stats.verified++;
      t.action('project', { cost: project.cost, id: project.id, ...fields(paid.r) });
      r = paid.r;
      meta = paid.meta;
    }
    let id = policy.buy(g, r, invest);
    const phase = r.phase;
    t.action(phase, { id: id ?? 'skip', ...fields(r) });
    await snap(phase + '-' + r.chapter);
    await think(8);
    let purchases = 0;
    while (id) {
      assert.ok(++purchases <= 12, 'Unexpected number of purchases at one counter');
      const deals = g.deals(r, focus);
      const index = deals.findIndex((d) => d.id === id);
      const offer = p.locator('button[data-risk][aria-haspopup="dialog"]').nth(index);
      assert.ok(
        (await offer.innerText()).toLowerCase().includes(deals[index].title.toLowerCase()),
        'Wrong deal: ' + deals[index].title,
      );
      await tap(offer);
      await confirm();
      const updated = await read();
      const current = updated.r;
      const [expected] = g.trade(r, meta, focus, id);
      assert.deepEqual(current, JSON.parse(JSON.stringify({ ...expected, elapsed: current.elapsed })));
      t.stats.verified++;
      if (invest && phase === 'shop')
        t.action('purchase', { id, cost: deals[index].cost, ...fields(current) });
      r = current;
      meta = updated.meta;
      id = invest && r.phase === 'shop' ? policy.buy(g, r, true) : undefined;
      if (id) await think(5);
    }
    if (r.phase === 'shop' || r.phase === 'loot') {
      await tap(phase === 'loot' ? /^(Skip reward|Take the keys)$/ : /^(Leave|Finish here)$/);
      if (await p.locator('dialog[open]').count()) await confirm();
    }
  }
  async function scene(r, name) {
    t.action('scene', { scene: name });
    const screen = p.locator('[data-cinema]:not([data-cinema=waiting])');
    await screen.waitFor();
    await snap('scene-' + name);
    if (!pace) await tap('Skip scene');
    else {
      // Watch natural automatic playback, including shots with no dialogue.
      await p.waitForFunction(
        ({ key, phase, index }) => {
          const r = JSON.parse(localStorage.getItem(key)).slots.campaign;
          return r.phase !== phase || (r.cinema?.index ?? 0) !== index;
        },
        { key: g.archiveKey, phase: r.phase, index: r.cinema?.index ?? 0 },
        { timeout: 240000, polling: 300 },
      );
    }
  }
  async function decide(r) {
    const choice = policy.gate(g, r);
    t.action('gate', { id: choice.id });
    await snap('gate-' + choice.id);
    await think(14);
    const i = g.choices(r).findIndex((c) => c.id === choice.id);
    await tap(p.locator('[data-phase=decision] section button[aria-pressed]').nth(i));
    await think(4);
    await tap(/^(Seal|Enter) · /);
  }
  async function move(r) {
    const b = r.battle;
    const preview = t.stats.preview && b.spec.goal === 'boss' && !b.spec.blitz;
    const x = policy.play(g, r, preview);
    const action = x.card ? 'card' : x.power !== undefined ? 'power' : x.pass ? 'pass' : 'move';
    t.action(action, { ...fields(r), ...x });
    await think(x.card || x.power !== undefined ? 4 : 11);
    let expected;
    if (x.card) {
      const target = x.card === 'blast' ? g.stormPick(b) : undefined;
      expected = g.useCard(b, x.card, target);
      if (target !== undefined) {
        await tap(/^Thunderclap · /);
        await tap(cell(target));
        await p.getByText(/again to strike/).waitFor();
        assert.deepEqual((await read()).r.hand, r.hand);
        await tap(cell(target));
      } else {
        const label = g.cards[x.card].join(' · ');
        const wager = button(label + ' · Costs the bonus');
        await tap((await wager.isVisible()) ? wager : label);
      }
      if (await button('Use ' + g.cards[x.card][0]).isVisible()) {
        const held = (await read()).r;
        assert.equal(held.battle.seq, b.seq);
        assert.deepEqual(held.hand, r.hand);
        await tap('Use ' + g.cards[x.card][0]);
      }
    } else if (x.power !== undefined) {
      expected = g.usePower(b, x.power);
      await tap(g.heroes[b.spec.hero][1] + ' · ' + b.power);
      await tap(cell(x.power));
      if ([3, 5, 6].includes(b.spec.hero) && !b.spec.blitz) {
        await p.getByText(/again to cast/).waitFor();
        assert.equal((await read()).r.battle.power, b.power);
        await tap(cell(x.power));
      }
    } else if (x.pass) {
      expected = g.tickTimeout(b);
      await think(3);
      await tap('Pass');
    } else {
      expected = g.act(b, x.from, x.to);
      await tap(cell(x.from));
      if (preview) {
        await tap('Preview');
        await tap(cell(x.to));
        await p.getByText(/again to play/).waitFor();
        assert.equal((await read()).r.battle.seq, b.seq);
        assert.equal(await cell(x.to).getAttribute('data-preview'), 'true');
      }
      await think(3);
      await tap(cell(x.to));
    }
    // A policy may deliberately pick a losing move. Exercise the same
    // explicit confirmation as a player, checking that nothing was spent.
    if (await button('Play anyway').isVisible()) {
      const before = (await read()).r;
      assert.equal(before.battle.seq, b.seq);
      assert.equal(before.hand.length, r.hand.length);
      await tap('Play anyway');
    }
    const result = (await read()).r;
    // A slow machine can show the enemy reply before the round trip returns.
    if (expected.phase === 'enemy' && result.battle.seq > expected.seq) expected = g.enemyTurn(expected);
    t.compareBattle(result.battle, expected);
    if (x.card) assert.equal(result.hand.length, r.hand.length - 1);
  }

  async function fight(r) {
    const b = r.battle;
    const modal = p.locator('dialog[open]');
    if (await modal.count()) {
      await think(8);
      if (await button('Back to fight').count()) {
        t.action('tutorial');
        await snap('tutorial-' + r.chapter);
        await tap('Back to fight');
      } else {
        t.action('accept-loss');
        await snap('minute');
        await tap(/^Accept loss/);
      }
      return;
    }
    if (b.phase === 'player') {
      if (t.stats.reloads === 1 && r.wins >= 20 && b.seq > 0) await resume();
      return move(r);
    }
    await p.waitForFunction(
      ({ key, seq }) => {
        const r = JSON.parse(localStorage.getItem(key)).slots.campaign;
        return r.phase !== 'fight' || r.battle.seq !== seq || document.querySelector('dialog[open]');
      },
      { key: g.archiveKey, seq: b.seq },
      { polling: 80 },
    );
  }

  await p.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await open(raw);
  const start = JSON.parse(raw).slots.campaign;
  const claimed = start.wins - Number(start.phase === 'loot');
  for (let i = 0; i < 3500; i++) {
    const { r, meta } = await read();
    const phase = stage(r);
    // A reply or a final blow can settle between read() and the locator.
    // fight() already waits for that exact sequence to advance or open a modal.
    if (phase !== 'fight' || r.battle.phase === 'player') await visible(phase);
    const name = g.sequence(r)[r.cinema?.index ?? 0];
    if (name) {
      await scene(r, name);
      continue;
    }
    switch (phase) {
      case 'map':
        await map(r, meta);
        break;
      case 'draft':
        await draft(r);
        break;
      case 'fight':
        await fight(r);
        break;
      case 'shop':
      case 'loot':
        retries = 0;
        await visit(r, meta);
        break;
      case 'decision':
        await decide(r);
        break;
      case 'lost':
        retries++;
        t.action('loss', fields(r));
        await p.locator('[data-arena-grid] canvas[data-arena-renderer]').waitFor();
        await p.locator('#loss-heading').waitFor();
        await snap('loss-' + r.chapter);
        await think(12);
        await tap(/^(Change route|Review approach)$/);
        break;
      case 'victory':
        await snap('victory');
        await t.sample(r);
        assert.equal(r.wins, 60);
        assert.equal(meta.clears, 1);
        assert.equal(t.stats.actions.loot, 60 - claimed);
        assert.equal(t.stats.reloads, 2);
        return;
      default:
        throw Error('Unexpected campaign stage: ' + phase + ' after ' + r.wins + ' wins');
    }
  }
  throw Error('Too many transitions');
};

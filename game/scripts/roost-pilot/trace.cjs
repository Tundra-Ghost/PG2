const pacing = require('./pacing.cjs');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { appendFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const stage = (r) => (r.draft ? 'draft' : r.phase);
const fields = (r) => ({
  chapter: r.chapter + 1,
  sector: r.step + 1,
  phase: stage(r),
  wins: r.wins,
  life: r.life,
  crumbs: r.crumbs,
  elapsed: r.elapsed,
  goal: r.battle?.spec.goal,
  turn: r.battle?.turn,
  seq: r.battle?.seq,
  side: r.battle?.phase,
});
function trace(output, seed, pace, webgl) {
  const snapshots = process.env.PILOT_SAVES === '1' ? join(output, 'saves.jsonl') : null;
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  const stats = {
    seed,
    pace,
    webgl,
    commits: 0,
    verified: 0,
    inputs: 0,
    reloads: 0,
    pausesMs: 0,
    actions: {},
    phasesMs: {},
    samples: [],
    errors: [],
  };
  let cdp,
    previous,
    priorMs = 0,
    violation;
  const hash = (raw) => createHash('sha256').update(raw).digest('hex').slice(0, 16);
  function log(event, data = {}) {
    const row = { ms: elapsed(), event, ...data };
    appendFileSync(join(output, 'events.jsonl'), JSON.stringify(row) + '\n');
  }
  function summary(status) {
    const current = previous?.slots.campaign;
    const result = {
      status,
      ...stats,
      wallMs: elapsed(),
      last: current && fields(current),
      route: current?.winter.route,
      pacing: status === 'victory' ? pacing(output) : undefined,
    };
    writeFileSync(join(output, 'summary.json'), JSON.stringify(result, null, 2) + '\n');
    return result;
  }
  function error(message) {
    stats.errors.push(message);
    log('error', { message });
  }
  function action(name, data = {}) {
    stats.actions[name] = (stats.actions[name] || 0) + 1;
    log('action', { name, ...data });
  }
  // CDP observes the actual synchronous localStorage commits, including those
  // made by NPC replies while a Playwright locator is waiting on animations.
  async function watch(page, g, initial) {
    previous = initial;
    if (snapshots) writeFileSync(snapshots, JSON.stringify(initial) + '\n', { mode: 0o600 });
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('DOMStorage.enable');
    cdp.on('DOMStorage.domStorageItemUpdated', ({ storageId, key, newValue, oldValue }) => {
      if (key !== g.archiveKey || !storageId.isLocalStorage || violation) return;
      try {
        // Preserve the exact browser serialization, before schema conversion.
        if (snapshots) appendFileSync(snapshots, newValue + '\n');
        const a = g.restoreArchive(newValue);
        const r = a.slots.campaign;
        const old = previous.slots.campaign;
        const now = elapsed();
        const phase = stage(old);
        stats.phasesMs[phase] = (stats.phasesMs[phase] || 0) + now - priorMs;
        priorMs = now;
        stats.commits++;
        log('save', { ...fields(r), hash: hash(newValue), bytes: Buffer.byteLength(newValue) });
        assert.deepEqual(JSON.parse(oldValue), previous, 'Save changed outside normal play');
        assert.equal(r.mode, 'campaign');
        assert.equal(r.seed, seed);
        assert.equal(r.hero, initial.slots.campaign.hero);
        assert.ok(r.wins === old.wins || r.wins === old.wins + 1, 'Skipped or lost a win');
        assert.ok(r.elapsed >= old.elapsed, 'Clock regressed');
        assert.ok(a.meta.wins === r.wins, 'Guest career and run wins diverged');
        assert.equal(a.checkpoint.seed, seed);
        assert.ok(a.checkpoint.wins <= r.wins);
        if (old.battle?.phase === 'enemy' && phase === 'fight') {
          compareBattle(r.battle, g.enemyTurn(old.battle));
        }
        if (r.wins !== old.wins || r.life < old.life) {
          const [settled, meta] = g.settle(old, previous.meta);
          assert.deepEqual(a.meta, JSON.parse(JSON.stringify(meta)));
          assert.deepEqual(r, JSON.parse(JSON.stringify({ ...settled, elapsed: r.elapsed })));
          stats.verified++;
          console.log(
            new Date().toISOString(),
            r.wins + '/60',
            r.phase,
            old.battle.spec.goal,
            'T' + old.battle.turn,
            r.life + ' lives',
            r.crumbs + ' crumbs',
            r.elapsed + 's saved',
          );
        }
        previous = a;
        if (stage(r) !== phase) summary('running');
      } catch (e) {
        violation = e;
        error(e.message.slice(0, 3000));
      }
    });
  }
  // Heap samples are observations, not leak assertions. V8 can collect at
  // different times, and the two reloads each start a new page lifetime.
  async function sample(r) {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const data = Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
    const entry = {
      ms: elapsed(),
      wins: r.wins,
      reloads: stats.reloads,
      heapMiB: Math.round(data.JSHeapUsedSize / 1048576),
      nodes: data.Nodes,
      listeners: data.JSEventListeners,
    };
    stats.samples.push(entry);
    log('sample', entry);
  }
  function compareBattle(actual, expected) {
    // Combat appends localized activation names to the log before saving.
    const board = ({ log, ...state }) => JSON.parse(JSON.stringify(state));
    assert.deepEqual(board(actual), board(expected));
    stats.verified++;
  }
  function check() {
    if (violation) throw violation;
  }
  return { watch, sample, stats, summary, check, log, action, error, compareBattle, hash };
}
module.exports = { trace, stage, fields };

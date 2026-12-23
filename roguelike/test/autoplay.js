// Paste into the browser console (or load it) to have a bot play through the
// real buttons at high speed: await autoplay(3)
self.autoplay = async function (runs, opts) {
  opts = opts || {};
  const src = await (await fetch('test/bot.cjs')).text(), m = { exports: {} };
  new Function('module', 'require', 'process', src)(m, () => Engine, { argv: [] });
  let clock = performance.now(); performance.now = () => clock;
  const st = () => PigeonChess.state, log = [], seen = {};
  const step = async n => { for (let i = 0; i < (n || 1); i++) { clock += 50; PigeonChess.frame(); await Promise.resolve(); await Promise.resolve(); } };
  const tap = id => {
    const s = st(), z = s.zones.find(q => q.id === id); if (!z) throw new Error('no button ' + id + ' on ' + s.scr + '/' + s.modal + ': ' + s.zones.map(q => q.id).join(' '));
    if (z.x < -14 || z.y < 0 || z.x + z.w > s.VW + 14 || z.y + z.h > s.VH + 1) log.push('off screen: ' + id + ' on ' + s.scr);
    const c = document.getElementById('game'), r = c.getBoundingClientRect(), o = { clientX: r.left + (z.x + z.w / 2) / s.VW * r.width, clientY: r.top + (z.y + z.h / 2) / s.VH * r.height, bubbles: true, cancelable: true, pointerType: 'touch' };
    c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o));
  };
  const has = id => st().zones.some(z => z.id === id);
  addEventListener('error', e => log.push(e.message)); addEventListener('unhandledrejection', e => log.push(String(e.reason && e.reason.stack)));
  let done = 0, guard = 0; const ids = ['gary', 'duchess', 'tank', 'speckles'];
  while (done < runs && guard++ < 6000) {
    await step(2); const s = st(), k = s.scr + '/' + (s.modal || ''); seen[k] = (seen[k] || 0) + 1;
    if (opts.stop && opts.stop(s)) break;
    if (s.scr === 'title') tap('new');
    else if (s.scr === 'birds') { tap('bird' + ids[done % 4]); await step(); tap('go'); }
    else if (s.scr === 'map') { const c = Engine.choices(s.run), i = c[guard % c.length]; tap('n' + i); await step(); if (st().scr === 'map') tap('enter'); }
    else if (s.scr === 'battle') {
      if (s.modal) await step(); if (s.modal === 'intro') { tap('all'); continue; }
      if (s.modal === 'over') { tap('ok'); continue; }
      if (s.busy || s.b.over) continue; await step();
      if (opts.hp) s.b.hp = s.b.maxHp;
      const a = m.exports.choose(s.b), before = s.b.turn + ':' + s.b.poop;
      if (a.k === 'strut') { tap('strut'); await step(); if (!st().busy && !st().b.over && s.b.turn + ':' + s.b.poop === before) tap('strut'); }
      else {
        const sel = a.k === 'poop' ? 'poop' : a.k === 'steal' ? 'slot' + a.slot : null; if (sel) { tap(sel); await step(); }
        tap('t' + a.x + a.y); await step(); if (!st().busy && !st().b.over && s.b.turn + ':' + s.b.poop === before) tap('t' + a.x + a.y);
        await step(); if (!st().busy && !st().b.over && s.b.turn + ':' + s.b.poop === before) log.push('tap did nothing ' + JSON.stringify(a));
      }
    }
    else if (s.scr === 'reward') { const c = s.zones.find(z => z.id[0] === 'c'); tap(c ? c.id : 'skip'); }
    else if (s.scr === 'shop') { const c = s.D.shop.items.findIndex(i => !i.sold && i.cost <= s.run.crumbs && Engine.canTake(s.run, i.id)); tap(c >= 0 ? 'c' + s.D.shop.items[c].id + c : 'leave'); }
    else if (s.scr === 'nest' || s.scr === 'event') tap(has('on') ? 'on' : guard % 2 ? 'o0' : 'o1');
    else if (s.scr === 'end') { log.push(`${s.run.bird}: ${s.run.over}, act ${s.run.act + 1}, ${s.run.boards} boards, ${s.run.trinkets.length} trinkets`); done++; if (done < runs) tap('home'); }
  }
  delete performance.now;
  return { done, guard, log, seen };
};

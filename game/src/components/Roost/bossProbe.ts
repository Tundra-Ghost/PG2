import type { Battle, Fighter } from './types';
import type { simulate, Style } from './balancePlayer';

function fresh() {
  return {
    ai: 0,
    boss: 0,
    personal2: 0,
    hits: 0,
    hits2: 0,
    enter: 0,
    enteredAt: 0,
    reply2: 0,
    answer: 0,
    forecast: 0,
    cast: 0,
    rivalCalls: 0,
    scripted: 0,
    firstHit: 0,
    warning: '',
    opening: [] as string[],
    damageLog: [] as string[],
    onTurn1: 0,
    hitSeq: 0,
    closingAction: 0,
    shifted: 0,
    canStep: 0,
  };
}
let state: ReturnType<typeof fresh> | undefined;

export const summary: Record<string, Record<string, number>> = {};

export const probe = {
  difficulty: 0,
  courier: true,
  focusBoss: false,
  score: 0,
  tag: '',
  campaignSeed: 0,
  compare: false,
  dodge: false,
  // Diagnostic variant. After a direct crossing hit only, break that
  // piece's line if there is a legal clear square. No attack or RNG use.
  step(old: Battle, b: Battle, from: number, to: number, moves: (b: Battle, at: number) => number[]) {
    if (!state || b.phase !== 'player' || old.bossPhase !== 1 || b.bossPhase !== 2) return;
    const target = b.units.find((p) => p.boss);
    const actor = b.units.find((p) => p.id === old.units.find((q) => q.at === from)?.id);
    if (!target || target.at !== to || !actor || !moves(b, actor.at).includes(to)) return;
    state.canStep++;
    if (!this.dodge) return;
    const d = (a: number, c: number) =>
      Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(Math.floor(a / b.w) - Math.floor(c / b.w)));
    for (let at = 0; at < b.w * b.h; at++) {
      if (
        d(at, to) !== 1 ||
        b.terrain[at] ||
        b.targets.includes(at) ||
        b.bread.includes(at) ||
        b.holes.includes(at) ||
        b.danger.includes(at) ||
        b.units.some((q) => q.at === at)
      )
        continue;
      target.at = at;
      if (!moves(b, actor.at).includes(at)) {
        state.shifted++;
        b.targets = target.hidden ? [] : [at];
        return;
      }
      target.at = to;
    }
  },
  ratSquare(b: Battle, at: number) {
    return !state || this.tag !== 'rats' || at >= b.w;
  },
  reply(b: Battle) {
    if (!state) return;
    state.ai++;
    if (b.bossPhase === 2) state.reply2++;
  },
  bias(b: Battle) {
    if (!state) return 0;
    return b.bossPhase === 2 ? this.score : 0;
  },
  focus(b: Battle, to: number) {
    return !!state && this.focusBoss && b.units.some((p) => p.boss && !p.hidden && p.at === to);
  },
  move(b: Battle, p: Fighter, to: number) {
    if (!state) return;
    if (!p.enemy && b.turn === 1) {
      const target = b.units.find((u) => u.at === to);
      state.opening.push([p.evo ?? p.kind, p.at, to, target?.boss ? 'boss' : (target?.kind ?? '-')].join('/'));
    }
    if (!p.boss) return;
    state.boss++;
    const hit = Number(b.units.some((u) => !u.enemy && u.at === to));
    state.hits += hit;
    if (b.bossPhase === 2) {
      state.personal2++;
      state.hits2 += hit;
    }
  },
  damage(b: Battle, p: Fighter, n: number, source: string, reason: string) {
    if (!state) return;
    if (!state.firstHit) state.firstHit = b.turn;
    if (b.turn === 1) state.onTurn1++;
    state.hitSeq = b.seq;
    state.closingAction = Number(b.phase === 'player');
    state.damageLog.push([b.turn, b.seq, p.hp, n, source, reason].join('/'));
  },
  phase(b: Battle) {
    if (!state) return;
    state.enter = b.turn;
    state.enteredAt = b.seq;
  },
  warning(b: Battle, tag: string) {
    if (!state || b.bossPhase !== 2) return;
    const signature = ['sweep', '', 'tax', '', '', '', 'roots', 'flood', 'abandoned', 'rewind'][b.spec.district];
    if (signature === tag) {
      state.forecast++;
      state.warning = tag;
    }
  },
  environment(b: Battle) {
    if (!state || b.bossPhase !== 2) return;
    if (state.warning && state.warning === b.hazard && !b.storm) state.cast++;
    state.warning = '';
  },
  rivals(b: Battle) {
    if (!state) return;
    state.rivalCalls++;
    if (b.bossPhase === 2) state.answer++;
  },
  summons(b: Battle) {
    if (!state || b.bossPhase !== 2) return;
    if (b.fx.some((e) => ['rats', 'bell', 'trick'].includes(e.cue ?? ''))) state.scripted++;
  },
  play(b: Battle, style: Style, retry: number, run: typeof simulate) {
    const control = this.fight(b, style, retry, run);
    if (!retry && this.compare) {
      const old = this.tag;
      for (const [tag, score, dodge] of [
        ['neutral', 2, false],
        ['bold', 4, false],
        ['step', 0, true],
        ['both', 2, true],
      ] as const) {
        this.tag = tag;
        this.score = score;
        this.dodge = dodge;
        this.fight(b, style, retry, run);
      }
      this.score = 0;
      this.dodge = false;
      for (const tag of ['rats', 'fang', 'haste', 'courier']) {
        let variant = b;
        if (tag === 'rats' && b.spec.hero !== 3) continue;
        if (tag === 'fang') {
          if (!b.spec.relics.includes('fang')) continue;
          variant = { ...b, spec: { ...b.spec, relics: b.spec.relics.filter((r) => r !== 'fang') } };
        }
        if (tag === 'haste') {
          if (!b.spec.relics.includes('haste')) continue;
          variant = { ...b, bonus: b.bonus - 1 };
        }
        if (tag === 'courier') {
          if (!b.spec.courierCharge) continue;
          variant = { ...b, power: b.power - 1, spec: { ...b.spec, courierCharge: false } };
        }
        this.tag = tag;
        this.fight(variant, style, retry, run);
      }
      this.tag = old;
    }
    return control;
  },
  fight(b: Battle, style: Style, retry: number, run: typeof simulate) {
    if (state) throw Error('Nested observation');
    state = fresh();
    const start = b.units.find((p) => p.boss);
    if (!start) throw Error('Missing boss');
    const result = run(b, style, style === 'direct' ? 'first' : 'aim');
    const { actions, powers, replies, win } = result;
    const d = b.spec.district;
    const effect = !!(state.cast || state.scripted || (d === 5 && state.personal2));
    if (win && !state.enter) throw Error('Boss died without a phase transition');
    if (state.boss > state.ai || state.personal2 > state.reply2) throw Error('Impossible move count');
    const row = {
      tag: this.tag,
      seed: this.campaignSeed,
      table: b.spec.seed,
      retry,
      d,
      diff: b.spec.difficulty,
      hero: b.spec.hero,
      level: b.spec.level,
      hp: start.maxHp,
      unitCount: b.spec.units.length,
      gear: b.spec.relics,
      rules: b.rules,
      cards: b.usedCards ?? [],
      courier: Number(!!b.spec.courierCharge),
      bonus: b.bonus,
      power: b.power,
      actions,
      powers,
      replies,
      win,
      turn: result.b.turn,
      effect: Number(effect),
      sameAction: Number(!!win && state.enteredAt === state.hitSeq),
      ...state,
    };
    if (import.meta.env.ROOST_RAW !== '0') console.log('BOSS', JSON.stringify(row));
    // First attempts only, with wins as the denominator for exposure.
    if (!retry)
      for (const group of ['all', 'd' + d]) {
        const key = [this.tag, row.diff, group].join('/');
        const stats = (summary[key] ??= {
          attempts: 0,
          wins: 0,
          opening: 0,
          boss: 0,
          phaseAI: 0,
          phaseBoss: 0,
          signature: 0,
          sameAction: 0,
          replies: 0,
        });
        stats.attempts++;
        stats.wins += win;
        if (!win) continue;
        stats.opening += Number(!replies);
        stats.boss += Number(!!state.boss);
        stats.phaseAI += Number(!!state.reply2);
        stats.phaseBoss += Number(!!state.personal2);
        stats.signature += row.effect;
        stats.sameAction += row.sameAction;
        stats.replies += replies;
      }
    state = undefined;
    return result;
  },
};

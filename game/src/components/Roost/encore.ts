import { district, launch, stop, type Run } from './campaign';
import { offer } from './hand';

/** A boss is a single route. After a loss the dealer can offer a second
 * packet. The first retry stays free. A purchase unlocks both deals here,
 * including any further retries or return visits from the map. */
export function encoreOffer(run: Run) {
  if (
    run.phase !== 'lost' ||
    run.life < 1 ||
    run.mode !== 'campaign' ||
    run.winter?.marketVersion !== 2 ||
    run.battle?.phase !== 'lost' ||
    run.battle.spec.goal !== 'boss' ||
    stop(run).kind !== 'boss' ||
    run.battle.spec.district !== district(run)
  )
    return;

  const start = launch(run).battle!;
  const original = offer(start);
  const alternate = offer({ ...start, encore: true });
  if (!alternate.some((id) => !original.includes(id))) return;
  const paid = !!run.winter.encores?.includes(district(run));
  const price = paid ? 0 : 50 + run.chapter * 10;
  return { original, alternate, paid, price, affordable: run.crumbs >= price };
}

export function buyEncore(run: Run): Run {
  const deal = encoreOffer(run);
  if (!run.winter || !deal?.affordable) return run;
  const next = launch(run);
  return {
    ...next,
    battle: { ...next.battle!, encore: true },
    crumbs: run.crumbs - deal.price,
    winter: deal.paid
      ? next.winter
      : {
          ...next.winter!,
          encores: [...(run.winter.encores ?? []), district(run)],
        },
  };
}

export function canChangeDeal(r: Run) {
  const b = r.battle;
  return (
    r.phase === 'fight' &&
    !!r.draft &&
    r.mode === 'campaign' &&
    !!b &&
    !b.seq &&
    !b.rules &&
    !b.restitch &&
    b.handVersion === 2 &&
    b.spec.goal === 'boss' &&
    !!r.winter?.encores?.includes(b.spec.district)
  );
}

export function changeDeal(r: Run): Run {
  if (!canChangeDeal(r) || !r.battle || r.draft?.length) return r;
  return { ...r, battle: { ...r.battle, encore: r.battle.encore ? undefined : true } };
}

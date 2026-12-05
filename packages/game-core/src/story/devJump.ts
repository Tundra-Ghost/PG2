import { canMoveTo, findNode } from './map';
import { newSession, recordContext, stepRun, type RunAction, type RunRecord, type RunSession } from './session';

/** Shop screens a dev jump can stop on (version 3 runs with the shop on). */
export type DevShopStop = 'roost' | 'cart';

/**
 * A playtest shortcut (dev builds only, never the server): plays a fresh run
 * forward to a floor by taking the simplest choice everywhere and winning
 * every match without moves. It stops on the map with the target floor's
 * nodes next, so the tester picks the node. `'boss'` stops before the boss.
 */
export function fastForwardRun(record: RunRecord, target: number | 'boss' | DevShopStop): { record: RunRecord; session: RunSession } {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  // A shop stop plays on until that screen is waiting, steering towards its node type.
  const stop = target === 'roost' || target === 'cart' ? target : null;
  const want = stop === 'roost' ? 'roost' : stop === 'cart' ? 'tough' : null;
  const floor = stop ? Infinity : target === 'boss' ? session.map.floors.length : Math.max(1, Math.min(target as number, session.map.floors.length));
  const actions: RunAction[] = [];
  const tryStep = (action: RunAction): boolean => {
    const step = stepRun(session, action, ctx);
    if (step.error) return false;
    session = step.session;
    actions.push(action);
    return true;
  };
  const here = () => (session.at ? findNode(session.map, session.at)?.floor ?? 0 : 0);
  for (let guard = 0; guard < 400 && session.pending.t !== 'over'; guard++) {
    const p = session.pending;
    if (stop && p.t === stop) break;
    if (p.t === 'map' && here() + 1 >= floor) break;
    let moved = false;
    switch (p.t) {
      case 'startPick':
        moved = tryStep({ t: 'start', cardId: p.offer[0] });
        break;
      case 'map': {
        // The plain next floor, never a skip ahead.
        const options = (session.map.floors[here()] ?? []).filter(n => canMoveTo(session.map, session.at, n.id));
        const next = options.find(n => want !== null && leadsTo(session, n.id, want)) ?? options[0];
        moved = next ? tryStep({ t: 'go', nodeId: next.id }) : false;
        break;
      }
      case 'match':
        moved = tryStep({ t: 'match', result: 'win' });
        break;
      case 'reward':
        moved = tryStep({ t: 'reward', cardId: null }) || tryStep({ t: 'reward', cardId: p.offer[0] ?? null });
        break;
      case 'relic':
        moved = tryStep({ t: 'relic', relicId: null });
        break;
      case 'event':
        moved = p.event.choices.some(c => tryStep({ t: 'choose', choiceId: c.id }));
        break;
      case 'roost':
        moved = tryStep({ t: 'leave' });
        break;
      case 'napkinPick':
        moved = tryStep({ t: 'pickNapkin', napkinId: null });
        break;
      case 'cart':
        moved = tryStep({ t: 'leave' });
        break;
      case 'discard':
        moved = tryStep({ t: 'discard', napkinId: p.incoming });
        break;
      case 'perch':
        moved = tryStep({ t: 'perch', choice: 'recover' }) || tryStep({ t: 'perch', choice: 'scout' });
        break;
    }
    if (!moved) break;
  }
  return { record: { ...record, actions }, session };
}

/** True when the node is of `type`, or some path up the map from it reaches one. */
function leadsTo(session: RunSession, nodeId: string, type: string, seen = new Map<string, boolean>()): boolean {
  const known = seen.get(nodeId);
  if (known !== undefined) return known;
  const node = findNode(session.map, nodeId);
  if (!node) return false;
  let found = node.type === type;
  if (!found) {
    for (const up of session.map.floors[node.floor] ?? []) {
      if (canMoveTo(session.map, nodeId, up.id) && leadsTo(session, up.id, type, seen)) {
        found = true;
        break;
      }
    }
  }
  seen.set(nodeId, found);
  return found;
}

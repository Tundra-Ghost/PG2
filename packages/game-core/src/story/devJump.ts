import { canMoveTo, findNode } from './map';
import { newSession, recordContext, stepRun, type RunAction, type RunRecord, type RunSession } from './session';

/**
 * A playtest shortcut (dev builds only, never the server): plays a fresh run
 * forward to a floor by taking the simplest choice everywhere and winning
 * every match without moves. It stops on the map with the target floor's
 * nodes next, so the tester picks the node. `'boss'` stops before the boss.
 */
export function fastForwardRun(record: RunRecord, target: number | 'boss'): { record: RunRecord; session: RunSession } {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  const floor = target === 'boss' ? session.map.floors.length : Math.max(1, Math.min(target, session.map.floors.length));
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
    if (p.t === 'map' && here() + 1 >= floor) break;
    let moved = false;
    switch (p.t) {
      case 'startPick':
        moved = tryStep({ t: 'start', cardId: p.offer[0] });
        break;
      case 'map': {
        // The plain next floor, never a skip ahead.
        const next = session.map.floors[here()]?.find(n => canMoveTo(session.map, session.at, n.id));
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

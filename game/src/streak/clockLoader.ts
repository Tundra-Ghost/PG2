import { webglAvailable } from '../components/Board3D/webgl';
import { loadSettings, prefersCalm } from '../settings';

export function warmClock() {
  if (prefersCalm() || !loadSettings().board3d || !webglAvailable()) return;
  return import('./BreadClock').catch(() => undefined);
}

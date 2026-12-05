// Hash router helpers (kept separate to avoid import cycles).
import { closeAll } from './ui/core.js';

let cur = 0;          // index of the current entry within this app session
let replacing = false;

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs = ''] = raw.split('?');
  const [name, ...params] = path.split('/').map(decodeURIComponent);
  return { name: name || 'home', params, query: new URLSearchParams(qs) };
}
/** Called by the app on start and on every hashchange: tags history entries with an index. */
export function noteNav() {
  const s = history.state;
  if (s && s.idx && !replacing) { cur = s.idx; return; }
  if (!replacing || !cur) cur = cur + 1;
  replacing = false;
  history.replaceState({ ...(s || {}), idx: cur }, '', location.href);
}

export async function go(path, { replace = false } = {}) {
  await closeAll();
  const h = '#/' + path;
  if (location.hash === h) { window.dispatchEvent(new Event('ll:rerender')); return; }
  if (replace) { replacing = true; location.replace(h); return; }
  location.hash = h;
}
export async function back(fallback = 'home') {
  await closeAll();
  if (cur > 1) history.back(); else go(fallback, { replace: true });
}

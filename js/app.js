// App shell: boot, routing, tab bar, banners, focus-refresh.
import * as S from './state.js';
import { icon } from './ui/icons.js';
import { skeleton } from './ui/components.js';
import { toast, confirm, overlayOpen } from './ui/core.js';
import { parseHash, noteNav, go } from './router.js';
import { registerSW, notifyIfNeeded, bindInstallHint, onInstallChange, onUpdateReady, updateReady, applyUpdate, protectStorage } from './pwa.js';
import { applyTheme } from './theme.js';

applyTheme();
import { openQuickAdd } from './actions.js';
import { openItemForm } from './screens/itemForm.js';
import * as home from './screens/home.js';
import * as items from './screens/items.js';
import * as itemDetail from './screens/itemDetail.js';
import * as lending from './screens/lending.js';
import * as services from './screens/services.js';
import * as broke from './screens/broke.js';
import * as search from './screens/search.js';
import * as settings from './screens/settings.js';
import * as insights from './screens/insights.js';
import * as onboarding from './screens/onboarding.js';

const ROUTES = { home, items, item: itemDetail, lending, services, broke, search, settings, insights, onboarding };
const TABS = [['home', 'Home', 'home'], ['items', 'Items', 'items'], ['lending', 'Lending', 'arrowLR'], ['services', 'Services', 'calClock']];
const TAB_OF = { home: 'home', items: 'items', item: 'items', lending: 'lending', services: 'services', broke: 'home', search: 'home', settings: 'home', insights: 'home' };

const view = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
const fab = document.getElementById('fab');
const banners = document.getElementById('banners');
let lastKey = '';
let cleanups = [];

function renderTabbar(active) {
  const att = S.attention();
  const n = att.length;
  tabbar.innerHTML = TABS.map(([k, label, ic], i) => `${i === 2 ? '<span class="tab-gap" aria-hidden="true"></span>' : ''}<a class="tab ${active === k ? 'on' : ''}" href="#/${k}" ${active === k ? 'aria-current="page"' : ''}>
    <span class="tab-ic">${icon(ic, 22)}${k === 'home' && n ? `<span class="badge ${att.some((a) => a.tone === 'red') ? 'red' : ''}" aria-label="${n} need attention">${n > 9 ? '9+' : n}</span>` : ''}</span><span>${label}</span></a>`).join('');
}

function renderBanners() {
  const parts = [];
  if (updateReady()) parts.push(`<div class="banner update">${icon('download', 16)}<span>A new version of LifeLedger is ready</span><button data-update>Update</button></div>`);
  if (!navigator.onLine) parts.push(`<div class="banner offline">${icon('wifiOff', 16)}You’re offline — everything still works, it’s all on your phone.</div>`);
  if (S.isSample() && S.data.items.some((i) => i.sample)) parts.push(`<div class="banner sample">${icon('info', 16)}<span>Sample data</span><button data-clear-sample>Clear</button></div>`);
  banners.innerHTML = parts.join('');
  banners.querySelector('[data-update]')?.addEventListener('click', applyUpdate);
  banners.querySelector('[data-clear-sample]')?.addEventListener('click', async () => {
    if (!(await confirm({ title: 'Remove sample data?', message: 'The sample items and everything attached to them are removed. Items you added yourself stay.', confirmLabel: 'Remove samples', danger: true }))) return;
    await S.clearSample();
    toast('Sample data removed');
    go('home');
  });
}

function render({ keepScroll = false } = {}) {
  const r = parseHash();
  if (!S.meta('onboarded', false) && r.name !== 'onboarding') { go('onboarding', { replace: true }); return; }
  if (r.name === 'onboarding' && S.meta('onboarded', false)) { go('home', { replace: true }); return; }
  const screen = ROUTES[r.name];
  if (!screen) { go('home', { replace: true }); return; }
  const key = r.name + '/' + r.params.join('/');
  const first = key !== lastKey;
  lastKey = key;
  const y = window.scrollY;
  cleanups.forEach((f) => f()); cleanups = [];
  const ob = r.name === 'onboarding';
  document.body.classList.toggle('onboarding', ob);
  tabbar.hidden = ob; fab.hidden = ob || !['home', 'items', 'lending', 'services'].includes(r.name);
  if (!ob) renderTabbar(TAB_OF[r.name]);
  renderBanners();
  view.className = `view screen-${r.name}` + (first ? ' enter' : '');
  try {
    screen.render(view, r.params, { first, query: r.query, cleanup: (f) => cleanups.push(f) });
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="pad"><div class="empty"><h3>Something went wrong</h3><p>${String(e.message || e)}</p><a class="btn primary" href="#/home">Go home</a></div></div>`;
  }
  if (r.name === 'home') bindInstallHint(view);
  if (first && !keepScroll) window.scrollTo(0, 0);
  else if (keepScroll) window.scrollTo(0, y);
}

// Re-render on data changes, keeping the scroll position.
S.subscribe(() => { if (parseHash().name !== 'onboarding') render({ keepScroll: true }); });
window.addEventListener('hashchange', () => { noteNav(); render(); });
window.addEventListener('ll:rerender', () => render({ keepScroll: true }));
window.addEventListener('online', renderBanners);
onUpdateReady(renderBanners);
window.addEventListener('offline', renderBanners);
onInstallChange(() => { if (parseHash().name === 'home' || parseHash().name === 'settings') render({ keepScroll: true }); });

// Attention is recalculated whenever the app regains focus (dates may have rolled over).
let lastRefresh = 0;
async function refresh() {
  if (Date.now() - lastRefresh < 1500) return;
  lastRefresh = Date.now();
  try { await S.load(); } catch { return; }
  if (!overlayOpen() && parseHash().name !== 'onboarding') render({ keepScroll: true });
  notifyIfNeeded(S.attention());
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
window.addEventListener('focus', refresh);

fab.innerHTML = icon('plus', 26);
fab.addEventListener('click', () => openQuickAdd(openItemForm));

async function boot() {
  view.innerHTML = `<div class="pad">${skeleton(5)}</div>`;
  try {
    await S.load();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="pad"><div class="empty"><h3>Storage unavailable</h3><p>LifeLedger keeps data on your device, but this browser blocked storage (private mode?). Try a normal window.</p></div></div>`;
    return;
  }
  noteNav();
  lastRefresh = Date.now();
  render();
  notifyIfNeeded(S.attention());
  registerSW();
  if (S.meta('onboarded', false)) protectStorage();
}
boot();

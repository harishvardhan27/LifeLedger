// Service worker, install prompt, and honest in-app notifications.
import { icon } from './ui/icons.js';

let deferred = null;
const listeners = new Set();
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; listeners.forEach((f) => f()); });
window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()); });
export const onInstallChange = (f) => listeners.add(f);

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canInstall = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const r = await deferred.userChoice.catch(() => null);
  deferred = null;
  listeners.forEach((f) => f());
  return r && r.outcome === 'accepted';
}

const dismissed = () => { try { return localStorage.getItem('ll.installHint') === '1'; } catch { return false; } };
export function installHint() {
  if (isStandalone() || dismissed()) return '';
  if (!deferred && !isIOS()) return '';
  return `<div class="install-hint card" data-install-hint>
    <span class="ih-ic">${icon('smartphone', 20)}</span>
    <div><strong>Install LifeLedger</strong><small>${deferred ? 'Open it from your home screen, even offline.' : 'Tap Share → “Add to Home Screen”.'}</small></div>
    ${deferred ? '<button class="btn primary sm" data-install-go>Install</button>' : ''}
    <button class="icon-btn sm ghost" data-install-x aria-label="Dismiss">${icon('x', 16)}</button>
  </div>`;
}
export function bindInstallHint(root) {
  const el = root.querySelector('[data-install-hint]');
  if (!el) return;
  el.querySelector('[data-install-go]')?.addEventListener('click', async () => { await promptInstall(); el.remove(); });
  el.querySelector('[data-install-x]').addEventListener('click', () => { try { localStorage.setItem('ll.installHint', '1'); } catch { /* ignore */ } el.remove(); });
}

let waitingWorker = null;
const updateListeners = new Set();
export const onUpdateReady = (f) => updateListeners.add(f);
export const updateReady = () => !!waitingWorker;
/** Activate the downloaded update; the page reloads once the new worker takes over. */
export function applyUpdate() {
  if (!waitingWorker) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  if (location.hostname === '127.0.0.1' && !location.search.includes('sw')) return; // local dev: always fresh code
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const found = (w) => {
      if (!w) return;
      const ready = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { waitingWorker = w; updateListeners.forEach((f) => f()); } };
      ready();
      w.addEventListener('statechange', ready);
    };
    found(reg.waiting);
    reg.addEventListener('updatefound', () => found(reg.installing));
    // Look for a new version whenever the app comes back to the foreground.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch((e) => console.warn('Service worker registration failed', e));
}

/** Ask the browser not to evict our data under storage pressure (granted silently on most phones once installed/used). */
export async function protectStorage() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not supported */ }
}

/** Show ONE notification per app session, only while the app is open, only if the user enabled it. */
export async function notifyIfNeeded(att) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (sessionStorage.getItem('ll.notified')) return;
    const urgent = att.filter((a) => a.tone === 'red');
    if (!urgent.length) return;
    sessionStorage.setItem('ll.notified', '1');
    const body = urgent.slice(0, 3).map((a) => `${a.title} — ${a.sub}`).join('\n');
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'lifeledger-attention' };
    const title = `${urgent.length} thing${urgent.length > 1 ? 's' : ''} need${urgent.length > 1 ? '' : 's'} attention`;
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch (e) { console.warn('Notification failed', e); }
}

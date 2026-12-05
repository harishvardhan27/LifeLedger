// Overlays: bottom sheets (swipe to dismiss), dialogs, toasts, success animation, photo viewer.
import { icon } from './icons.js';
import { esc } from '../utils/format.js';

const layer = () => document.getElementById('layer');
const stack = [];
let ignorePop = 0;

// Android back button / browser back closes the top overlay instead of leaving the screen.
window.addEventListener('popstate', () => {
  if (ignorePop > 0) { ignorePop--; return; }
  const top = stack[stack.length - 1];
  if (top) top.close({ fromPop: true });
});
export const overlayOpen = () => stack.length > 0;

function push(entry) {
  stack.push(entry);
  history.pushState({ overlay: stack.length }, '', location.href);
  document.body.classList.add('modal-open');
}
function pop(entry, fromPop) {
  const i = stack.indexOf(entry);
  if (i >= 0) stack.splice(i, 1);
  if (!stack.length) document.body.classList.remove('modal-open');
  if (fromPop) return Promise.resolve();
  return new Promise((res) => {
    let finished = false;
    const done = () => { if (finished) return; finished = true; window.removeEventListener('popstate', done); res(); };
    ignorePop++;
    window.addEventListener('popstate', done);
    history.back();
    setTimeout(done, 450);
  });
}
/** Close every overlay (used before navigating). */
export async function closeAll() {
  while (stack.length) await stack[stack.length - 1].close();
}

export function openSheet({ title, subtitle = '', body = '', footer = '', size = '', onMount, onClose }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="sheet-backdrop"></div>
    <section class="sheet ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab" aria-hidden="true"><span></span></div>
      <header class="sheet-head">
        <div class="sheet-titles"><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>
        <button class="icon-btn ghost" data-close aria-label="Close">${icon('x')}</button>
      </header>
      <div class="sheet-body">${body}</div>
      ${footer ? `<footer class="sheet-foot">${footer}</footer>` : ''}
    </section>`;
  layer().appendChild(wrap);
  const sheet = wrap.querySelector('.sheet');
  let closed = false;
  const entry = {
    close(opts = {}) {
      if (closed) return Promise.resolve();
      closed = true;
      wrap.classList.remove('open');
      sheet.style.transform = '';
      setTimeout(() => wrap.remove(), 340);
      onClose && onClose();
      return pop(entry, opts.fromPop);
    },
  };
  push(entry);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  wrap.querySelector('.sheet-backdrop').addEventListener('click', () => entry.close());
  wrap.querySelector('[data-close]').addEventListener('click', () => entry.close());
  swipeToDismiss(sheet, entry);
  const api = { el: sheet, body: sheet.querySelector('.sheet-body'), foot: sheet.querySelector('.sheet-foot'), close: () => entry.close() };
  if (onMount) onMount(api);
  return api;
}

function swipeToDismiss(sheet, entry) {
  let startY = 0, dy = 0, t0 = 0, active = false, id = null;
  const body = sheet.querySelector('.sheet-body');
  const start = (e) => {
    if (e.button > 0 || e.target.closest('button, input, textarea, select, a, label, .chip')) return;
    const inBody = body.contains(e.target);
    if (inBody && body.scrollTop > 0) return;
    active = true; id = e.pointerId; startY = e.clientY; dy = 0; t0 = Date.now();
  };
  const move = (e) => {
    if (!active || e.pointerId !== id) return;
    dy = e.clientY - startY;
    if (dy <= 0) { sheet.style.transform = ''; return; }
    if (dy > 6) { sheet.style.transition = 'none'; sheet.style.transform = `translate(-50%, ${dy}px)`; }
  };
  const end = () => {
    if (!active) return;
    active = false;
    sheet.style.transition = '';
    const v = dy / Math.max(1, Date.now() - t0);
    if (dy > 120 || (dy > 40 && v > 0.6)) entry.close();
    else sheet.style.transform = '';
  };
  sheet.querySelector('.sheet-grab').addEventListener('pointerdown', start);
  sheet.querySelector('.sheet-head').addEventListener('pointerdown', start);
  body.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') start(e); });
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/** Centered dialog. Resolves with the chosen button's value (or false on cancel). */
export function dialog({ title, message = '', tone = '', iconName = '', buttons = [{ label: 'OK', value: true, kind: 'primary' }], html = '' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `
      <div class="dialog-backdrop"></div>
      <div class="dialog ${tone}" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
        ${iconName ? `<div class="dialog-icon ${tone}">${icon(iconName, 24)}</div>` : ''}
        <h3>${esc(title)}</h3>
        ${message ? `<p>${esc(message)}</p>` : ''}${html}
        <div class="dialog-actions">${buttons.map((b, i) => `<button class="btn ${b.kind || 'secondary'}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
      </div>`;
    layer().appendChild(wrap);
    let closed = false;
    let value = false;
    const entry = {
      close(opts = {}) {
        if (closed) return Promise.resolve();
        closed = true;
        wrap.classList.remove('open');
        setTimeout(() => wrap.remove(), 220);
        const p = pop(entry, opts.fromPop);
        p.then(() => resolve(value));
        return p;
      },
    };
    push(entry);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
    wrap.querySelector('.dialog-backdrop').addEventListener('click', () => entry.close());
    wrap.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      value = buttons[Number(b.dataset.i)].value;
      entry.close();
    }));
    setTimeout(() => wrap.querySelector('.dialog-actions .btn:last-child')?.focus(), 50);
  });
}
export const confirm = ({ title, message, confirmLabel = 'Confirm', danger = false }) =>
  dialog({ title, message, iconName: danger ? 'alert' : '', tone: danger ? 'danger' : '', buttons: [{ label: 'Cancel', value: false }, { label: confirmLabel, value: true, kind: danger ? 'danger' : 'primary' }] });

let toastTimer;
export function toast(msg, { tone = 'ok', iconName } = {}) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  const ic = iconName || (tone === 'error' ? 'alert' : tone === 'info' ? 'info' : 'checkCircle');
  el.className = `toast ${tone}`;
  el.innerHTML = `${icon(ic, 18)}<span>${esc(msg)}</span>`;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

/** Big animated check. Resolves when it has played. */
export function success(title, sub = '') {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'success-wrap';
    el.innerHTML = `<div class="success-card">
      <svg class="success-check" viewBox="0 0 52 52" width="72" height="72" aria-hidden="true"><circle class="sc-circle" cx="26" cy="26" r="24"/><path class="sc-tick" d="M15 27l7 7 15-15"/></svg>
      <h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
    layer().appendChild(el);
    if (navigator.vibrate) try { navigator.vibrate(18); } catch { /* ignore */ }
    requestAnimationFrame(() => el.classList.add('show'));
    const finish = () => { el.classList.remove('show'); setTimeout(() => { el.remove(); resolve(); }, 250); };
    const timer = setTimeout(finish, 1350);
    el.addEventListener('click', () => { clearTimeout(timer); finish(); });
  });
}

/** Full-screen photo viewer with pinch-zoom, double-tap zoom and pan. */
export function viewImage(src, caption = '') {
  const wrap = document.createElement('div');
  wrap.className = 'viewer';
  wrap.innerHTML = `<div class="viewer-top"><span>${esc(caption)}</span><button class="icon-btn on-dark" data-close aria-label="Close">${icon('x')}</button></div>
    <div class="viewer-stage"><img alt="${esc(caption)}" draggable="false"></div>
    <p class="viewer-hint">Pinch or double-tap to zoom</p>`;
  const img = wrap.querySelector('img');
  img.src = src;
  layer().appendChild(wrap);
  let closed = false;
  const entry = {
    close(opts = {}) {
      if (closed) return Promise.resolve();
      closed = true;
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 220);
      return pop(entry, opts.fromPop);
    },
  };
  push(entry);
  requestAnimationFrame(() => wrap.classList.add('open'));
  wrap.querySelector('[data-close]').addEventListener('click', () => entry.close());

  const stage = wrap.querySelector('.viewer-stage');
  let s = 1, x = 0, y = 0;
  const pts = new Map();
  let base = null, lastTap = 0;
  const apply = (anim) => { img.style.transition = anim ? 'transform .25s ease' : 'none'; img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  const clamp = () => { if (s <= 1) { s = 1; x = 0; y = 0; } s = Math.min(s, 5); };
  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 280) { if (s > 1) { s = 1; x = 0; y = 0; } else { s = 2.5; } apply(true); lastTap = 0; return; }
      lastTap = now;
    }
    base = snapshot();
  });
  const snapshot = () => {
    const p = [...pts.values()];
    if (p.length >= 2) return { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s, x, y, cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2 };
    return { px: p[0]?.x, py: p[0]?.y, x, y, s };
  };
  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !base) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pts.values()];
    if (p.length >= 2 && base.d) {
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      s = Math.max(0.8, Math.min(5, base.s * (d / base.d)));
      x = base.x + ((p[0].x + p[1].x) / 2 - base.cx);
      y = base.y + ((p[0].y + p[1].y) / 2 - base.cy);
      apply(false);
    } else if (p.length === 1 && s > 1 && base.px !== undefined) {
      x = base.x + (p[0].x - base.px);
      y = base.y + (p[0].y - base.py);
      apply(false);
    }
  });
  const up = (e) => { pts.delete(e.pointerId); clamp(); apply(true); base = pts.size ? snapshot() : null; };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); s = Math.max(1, Math.min(5, s * (e.deltaY < 0 ? 1.15 : 0.87))); clamp(); apply(true); }, { passive: false });
}

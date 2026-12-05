// Shared HTML building blocks.
import { icon, catIcon } from './icons.js';
import { esc } from '../utils/format.js';
import { fmtShort, span } from '../utils/dates.js';
import { warranty, activeLoanOf, openRepairOf } from '../state.js';
import { compressImage } from '../utils/media.js';
import { toast } from './core.js';

const STATUS_TONE = { Available: 'green', 'Lent out': 'amber', 'Under repair': 'red', 'In storage': 'neutral', Sold: 'muted', Disposed: 'muted' };
export const statusPill = (status, extra = '') =>
  `<span class="pill ${STATUS_TONE[status] || 'neutral'} ${extra}" data-status="${esc(status)}"><i></i>${esc(status)}</span>`;

export function warrantyPill(item, { long = false } = {}) {
  const w = warranty(item);
  if (w.state === 'none') return long ? '<span class="wpill none">No warranty info</span>' : '';
  if (w.state === 'expired') return `<span class="wpill red">${icon('shieldX', 13)}${long ? `Expired ${span(w.left)} ago` : 'Expired'}</span>`;
  if (w.state === 'soon') return `<span class="wpill amber">${icon('shield', 13)}${w.left === 0 ? 'Ends today' : `${w.left}d left`}</span>`;
  return `<span class="wpill green">${icon('shieldCheck', 13)}${long ? `${span(w.left)} left` : span(w.left)}</span>`;
}

export function thumb(item, size = 'md') {
  if (item.photo) return `<div class="thumb ${size}"><img src="${esc(item.photo)}" alt="" loading="lazy"></div>`;
  return `<div class="thumb ${size} cat">${icon(catIcon(item.category, item.name), size === 'lg' ? 30 : size === 'sm' ? 18 : 22)}</div>`;
}

/** "With Rahul since 3 Nov" / "At Sharma Electronics since …" / "With you · Bedroom" */
export function holderLine(item) {
  const loan = activeLoanOf(item.id);
  if (loan) return `With ${loan.borrowerName} since ${fmtShort(loan.lentDate)}`;
  const rep = openRepairOf(item.id);
  if (rep) return `At ${rep.serviceCentre || 'service centre'} since ${fmtShort(rep.reportedDate)}`;
  if (item.status === 'Sold') return `Sold ${item.disposedDate ? 'on ' + fmtShort(item.disposedDate) : ''}`;
  if (item.status === 'Disposed') return `Disposed ${item.disposedDate ? 'on ' + fmtShort(item.disposedDate) : ''}`;
  if (item.status === 'In storage') return `In storage${item.location ? ' · ' + item.location : ''}`;
  return `With you${item.location ? ' · ' + item.location : ''}`;
}

export function itemRow(item) {
  return `<a class="row item-row" href="#/item/${item.id}">
    ${thumb(item)}
    <div class="row-main">
      <div class="row-title">${esc(item.name)}</div>
      <div class="row-sub">${esc([item.brand, item.model].filter(Boolean).join(' · ') || item.category)}</div>
      <div class="row-pills">${statusPill(item.status)}${warrantyPill(item)}</div>
    </div>
    <span class="row-chev">${icon('right', 18)}</span>
  </a>`;
}

export function itemCard(item) {
  return `<a class="grid-card" href="#/item/${item.id}">
    ${thumb(item, 'lg')}
    <div class="gc-title">${esc(item.name)}</div>
    <div class="gc-sub">${esc(item.brand || item.category)}</div>
    <div class="row-pills">${statusPill(item.status)}${warrantyPill(item)}</div>
  </a>`;
}

export function empty({ art = 'box', title, text = '', action = '' }) {
  return `<div class="empty">
    <div class="empty-art">${emptyArt(art)}</div>
    <h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${action}
  </div>`;
}
function emptyArt(kind) {
  // Simple, calm line illustrations drawn with the theme colours.
  const ic = { box: 'items', lend: 'arrowLR', service: 'calClock', search: 'search', check: 'checkCircle', doc: 'file', repair: 'wrench', chart: 'chart' }[kind] || 'items';
  return `<svg viewBox="0 0 120 96" width="120" height="96" aria-hidden="true">
    <rect x="14" y="22" width="92" height="62" rx="12" class="ea-back"/>
    <rect x="26" y="12" width="68" height="62" rx="12" class="ea-front"/>
    <circle cx="94" cy="20" r="4" class="ea-dot"/><circle cx="20" cy="70" r="3" class="ea-dot"/>
    <g class="ea-ic">${icon(ic, 32).replace('<svg ', '<svg x="44" y="27" ')}</g>
  </svg>`;
}

export const skeleton = (n = 4) =>
  `<div class="skel-list">${Array.from({ length: n }, () => '<div class="skel-row"><div class="skel sq"></div><div class="skel-lines"><div class="skel l1"></div><div class="skel l2"></div></div></div>').join('')}</div>`;

export function topbar({ title, back = false, actions = '', sub = '' }) {
  return `<header class="topbar ${back ? 'with-back' : ''}">
    ${back ? `<button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>` : ''}
    <div class="topbar-titles"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
    <div class="topbar-actions">${actions}</div>
  </header>`;
}

// ---------- form helpers ----------
export function field({ label, name, type = 'text', value = '', placeholder = '', hint = '', attrs = '', prefix = '', optional = false }) {
  const v = value === null || value === undefined ? '' : value;
  const input = type === 'textarea'
    ? `<textarea name="${name}" id="f-${name}" placeholder="${esc(placeholder)}" rows="3" ${attrs}>${esc(v)}</textarea>`
    : `<input name="${name}" id="f-${name}" type="${type}" value="${esc(v)}" placeholder="${esc(placeholder)}" ${attrs}>`;
  return `<div class="field" data-field="${name}">
    <label for="f-${name}">${esc(label)}${optional ? ' <span class="opt">optional</span>' : ''}</label>
    ${prefix ? `<div class="input-prefix"><span>${esc(prefix)}</span>${input}</div>` : input}
    ${hint ? `<p class="hint">${hint}</p>` : ''}<p class="err" aria-live="polite"></p>
  </div>`;
}
export function chips(name, options, selected, { multi = false, cls = '' } = {}) {
  return `<div class="chips ${cls}" role="${multi ? 'group' : 'radiogroup'}" data-chips="${name}">${options.map((o) => {
    const [val, lab, ic] = Array.isArray(o) ? o : [o, o];
    const on = String(val) === String(selected);
    return `<button type="button" class="chip ${on ? 'on' : ''}" data-val="${esc(val)}" role="radio" aria-checked="${on}">${ic ? icon(ic, 16) : ''}${esc(lab)}</button>`;
  }).join('')}</div>`;
}
/** Wire single-select chip groups. onChange(name, value). Returns getter. */
export function bindChips(root, onChange) {
  root.querySelectorAll('[data-chips]').forEach((g) => {
    g.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      g.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-checked', c === b); });
      onChange && onChange(g.dataset.chips, b.dataset.val);
    });
  });
  return (name) => root.querySelector(`[data-chips="${name}"] .chip.on`)?.dataset.val ?? '';
}
export function setErr(root, name, msg) {
  const f = root.querySelector(`[data-field="${name}"]`);
  if (!f) { if (msg) toast(msg, { tone: 'error' }); return; }
  f.classList.toggle('invalid', !!msg);
  f.querySelector('.err').textContent = msg || '';
  if (msg) f.querySelector('input,textarea,select')?.focus();
}
export const clearErrs = (root) => root.querySelectorAll('.field.invalid').forEach((f) => { f.classList.remove('invalid'); f.querySelector('.err').textContent = ''; });
export const val = (root, name) => (root.querySelector(`[name="${name}"]`)?.value ?? '').trim();

/** Camera / gallery picker with preview. Returns { get() } giving the compressed data URL. */
export function photoField(label, name, current = null, { optional = true } = {}) {
  return `<div class="field photo-field" data-photo="${name}">
    <label>${esc(label)}${optional ? ' <span class="opt">optional</span>' : ''}</label>
    <div class="photo-box ${current ? 'has' : ''}">
      <div class="photo-preview">${current ? `<img src="${esc(current)}" alt="">` : ''}</div>
      <div class="photo-btns">
        <label class="btn secondary sm">${icon('camera', 18)}Camera<input type="file" accept="image/*" capture="environment" hidden></label>
        <label class="btn secondary sm">${icon('image', 18)}Gallery<input type="file" accept="image/*" hidden></label>
        <button type="button" class="btn ghost sm photo-remove" ${current ? '' : 'hidden'}>${icon('trash', 16)}Remove</button>
      </div>
    </div>
  </div>`;
}
export function bindPhoto(root, name, current = null) {
  const box = root.querySelector(`[data-photo="${name}"]`);
  let value = current;
  const preview = box.querySelector('.photo-preview');
  const rm = box.querySelector('.photo-remove');
  box.querySelectorAll('input[type=file]').forEach((inp) => inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.value = '';
    if (!f) return;
    preview.innerHTML = '<div class="spinner"></div>';
    box.querySelector('.photo-box').classList.add('has');
    try {
      value = await compressImage(f);
      preview.innerHTML = `<img src="${esc(value)}" alt="">`;
      rm.hidden = false;
    } catch (e) {
      preview.innerHTML = '';
      box.querySelector('.photo-box').classList.toggle('has', !!value);
      toast(e.message || 'Could not read that photo', { tone: 'error' });
    }
  }));
  rm.addEventListener('click', () => { value = null; preview.innerHTML = ''; rm.hidden = true; box.querySelector('.photo-box').classList.remove('has'); });
  return { get: () => value };
}

/** Animate numbers from 0 → value. */
export function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count) || 0;
    const fmt = el.dataset.fmt === 'inr' ? (n) => '₹' + Math.round(n).toLocaleString('en-IN') : (n) => String(Math.round(n));
    if (!end || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(end); return; }
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

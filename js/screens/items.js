import * as S from '../state.js';
import { icon, catIcon } from '../ui/icons.js';
import { itemRow, itemCard, empty, topbar } from '../ui/components.js';
import { esc } from '../utils/format.js';
import { openItemForm } from './itemForm.js';

const store = {
  get: (k, d) => { try { return localStorage.getItem('ll.' + k) || d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('ll.' + k, v); } catch { /* private mode */ } },
};
const ui = { q: '', cat: 'All', status: 'All', sort: store.get('sort', 'name'), view: store.get('view', 'list'), w: '' };
const STATUS_FILTERS = ['All', 'Available', 'Lent out', 'Under repair', 'In storage', 'Archived'];
const SORTS = [['name', 'Name'], ['warranty', 'Warranty expiry'], ['price', 'Price (high → low)'], ['purchase', 'Purchase date (newest)']];

export function render(view, params, ctx) {
  if (ctx.first) {
    const st = ctx.query.get('status');
    ui.status = st && STATUS_FILTERS.includes(st) ? st : 'All';
    ui.w = ctx.query.get('w') || '';
    if (st || ui.w) { ui.cat = 'All'; ui.q = ''; }
  }
  view.innerHTML = `
    ${topbar({ title: 'Items', sub: `${S.liveItems().length} owned`, actions: `<button class="icon-btn" data-toggle aria-label="Toggle grid or list">${icon(ui.view === 'list' ? 'grid' : 'list')}</button><button class="icon-btn primary" data-add aria-label="Add item">${icon('plus')}</button>` })}
    <div class="filters">
      <label class="searchbox">${icon('search', 18)}<input type="search" placeholder="Search name, brand, model, serial…" value="${esc(ui.q)}" aria-label="Search items"></label>
      <div class="chips scroll" data-f="cat">${['All', ...S.CATEGORIES].map((c) => `<button class="chip ${ui.cat === c ? 'on' : ''}" data-v="${esc(c)}">${c !== 'All' ? icon(catIcon(c), 15) : ''}${esc(c)}</button>`).join('')}</div>
      <div class="chips scroll" data-f="status">${STATUS_FILTERS.map((c) => `<button class="chip ${ui.status === c ? 'on' : ''}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="sort-row">
        <span class="result-count"></span>
        <label class="sort-sel">${icon('sort', 16)}<select aria-label="Sort by">${SORTS.map(([v, l]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      ${ui.w ? `<button class="chip on sm wfilter" data-clearw>${icon('shieldCheck', 14)}Under warranty ${icon('x', 14)}</button>` : ''}
    </div>
    <div id="item-results"></div>`;

  const list = () => {
    const box = view.querySelector('#item-results');
    let rows = S.data.items.filter((i) => (ui.status === 'Archived' ? i.archived : ui.status === 'All' ? !i.archived : i.status === ui.status && !i.archived));
    if (ui.cat !== 'All') rows = rows.filter((i) => i.category === ui.cat);
    if (ui.w === 'active') rows = rows.filter((i) => ['active', 'soon'].includes(S.warranty(i).state));
    const q = ui.q.trim().toLowerCase();
    if (q) rows = rows.filter((i) => [i.name, i.brand, i.model, i.serialNo, i.seller, i.location].some((x) => x && String(x).toLowerCase().includes(q)));
    const wEnd = (i) => S.warranty(i).end || '9999';
    rows.sort({
      name: (a, b) => a.name.localeCompare(b.name),
      warranty: (a, b) => { const wa = S.warranty(a), wb = S.warranty(b); const ka = wa.left >= 0 ? 0 : wa.state === 'none' ? 2 : 1; const kb = wb.left >= 0 ? 0 : wb.state === 'none' ? 2 : 1; return ka - kb || (ka === 1 ? wEnd(b).localeCompare(wEnd(a)) : wEnd(a).localeCompare(wEnd(b))); },
      price: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
      purchase: (a, b) => (b.purchaseDate || '').localeCompare(a.purchaseDate || ''),
    }[ui.sort]);
    view.querySelector('.result-count').textContent = `${rows.length} item${rows.length === 1 ? '' : 's'}`;
    if (!S.data.items.length) {
      box.innerHTML = empty({ art: 'box', title: 'Nothing here yet', text: 'Add the things you own. Name and category is enough to start.', action: `<button class="btn primary" data-add2>${icon('plus', 18)}Add item</button>` });
      box.querySelector('[data-add2]').addEventListener('click', () => openItemForm());
      return;
    }
    if (!rows.length) {
      box.innerHTML = empty({ art: 'search', title: 'No matches', text: 'Try a different search or clear the filters.', action: '<button class="btn secondary" data-reset>Clear filters</button>' });
      box.querySelector('[data-reset]').addEventListener('click', () => { Object.assign(ui, { q: '', cat: 'All', status: 'All', w: '' }); render(view, params, { ...ctx, first: false }); });
      return;
    }
    box.innerHTML = ui.view === 'grid' ? `<div class="item-grid">${rows.map(itemCard).join('')}</div>` : `<div class="list card">${rows.map(itemRow).join('')}</div>`;
  };
  list();

  const search = view.querySelector('input[type=search]');
  search.addEventListener('input', () => { ui.q = search.value; list(); });
  view.querySelectorAll('[data-f]').forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    ui[g.dataset.f] = b.dataset.v;
    g.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
    list();
  }));
  view.querySelector('select').addEventListener('change', (e) => { ui.sort = e.target.value; store.set('sort', ui.sort); list(); });
  view.querySelector('[data-toggle]').addEventListener('click', () => { ui.view = ui.view === 'list' ? 'grid' : 'list'; store.set('view', ui.view); render(view, params, { ...ctx, first: false }); });
  view.querySelector('[data-add]').addEventListener('click', () => openItemForm());
  view.querySelector('[data-clearw]')?.addEventListener('click', () => { ui.w = ''; render(view, params, { ...ctx, first: false }); });
}

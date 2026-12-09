// "Something broke" — the hero flow: pick an item, get an instant warranty verdict.
import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { thumb, empty, statusPill } from '../ui/components.js';
import { viewImage } from '../ui/core.js';
import { esc, money, telHref, firstName } from '../utils/format.js';
import { fmtDate, fmtShort, span } from '../utils/dates.js';
import * as A from '../actions.js';
import { back, go } from '../router.js';

let q = '';

export function render(view, params, ctx) {
  const id = params[0];
  if (id && S.getItem(id)) return verdict(view, S.getItem(id));
  picker(view, ctx);
}

function picker(view, ctx) {
  view.innerHTML = `
    <header class="topbar with-back">
      <button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>
      <div class="topbar-titles"><h1>Something broke?</h1><p>Pick the item — we’ll show warranty, bill and who to call.</p></div>
    </header>
    <label class="searchbox big">${icon('search', 20)}<input type="search" placeholder="Search your items" value="${esc(q)}" aria-label="Search items"></label>
    <div id="broke-list"></div>`;
  const list = () => {
    const ql = q.trim().toLowerCase();
    const rows = S.liveItems().filter((i) => !ql || [i.name, i.brand, i.model, i.category].some((x) => x && x.toLowerCase().includes(ql))).sort((a, b) => a.name.localeCompare(b.name));
    const box = view.querySelector('#broke-list');
    if (!S.liveItems().length) { box.innerHTML = empty({ art: 'box', title: 'No items yet', text: 'Add your things first — then this screen tells you instantly if a repair is covered.' }); return; }
    if (!rows.length) { box.innerHTML = empty({ art: 'search', title: 'No match', text: 'Try another name or brand.' }); return; }
    box.innerHTML = `<div class="list card">${rows.map((i) => {
      const w = S.warranty(i);
      const tag = w.state === 'none' ? '<span class="wpill none">No warranty info</span>' : w.left < 0 ? '<span class="wpill red">Expired</span>' : `<span class="wpill ${w.state === 'soon' ? 'amber' : 'green'}">Covered</span>`;
      return `<a class="row" href="#/broke/${i.id}">${thumb(i)}<div class="row-main"><div class="row-title">${esc(i.name)}</div><div class="row-sub">${esc(i.brand || i.category)}</div></div>${tag}</a>`;
    }).join('')}</div>`;
  };
  list();
  const inp = view.querySelector('input');
  inp.addEventListener('input', () => { q = inp.value; list(); });
  if (ctx.first && matchMedia('(hover: hover)').matches) inp.focus();
  view.querySelector('[data-back]').addEventListener('click', () => back('home'));
}

function verdict(view, it) {
  const w = S.warranty(it);
  const bill = S.billOf(it.id);
  const reps = S.repairsOf(it.id);
  const loan = S.activeLoanOf(it.id), rep = S.openRepairOf(it.id);
  let tone, title, line, ic;
  if (w.state === 'none') { tone = 'neutral'; ic = 'shield'; title = 'No warranty on record'; line = 'Add the purchase date and warranty to check cover.'; }
  else if (w.left < 0) { tone = 'red'; ic = 'shieldX'; title = 'Warranty expired'; line = `${span(w.left)} ago · ended ${fmtDate(w.end)}`; }
  else { tone = 'green'; ic = 'shieldCheck'; title = w.extended ? 'Under extended warranty' : 'Under warranty'; line = `${w.left === 0 ? 'Last day today' : `${span(w.left)} left`} ✓ · till ${fmtDate(w.end)}`; }
  const phone = it.serviceCentrePhone;
  const blocked = loan ? `${it.name} is with ${firstName(loan.borrowerName)} right now.` : rep ? `Already at ${rep.serviceCentre || 'the service centre'} since ${fmtShort(rep.reportedDate)}.` : '';

  view.innerHTML = `
    <header class="topbar with-back">
      <button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>
      <div class="topbar-titles"><p class="crumb">Something broke</p></div>
      <div class="topbar-actions"><a class="btn ghost sm" href="#/broke">Change item</a></div>
    </header>
    <div class="broke-item">${thumb(it)}<div><strong>${esc(it.name)}</strong><span>${esc([it.brand, it.model].filter(Boolean).join(' · ') || it.category)}</span></div>${statusPill(it.status)}</div>

    <section class="verdict tone-${tone}" aria-live="polite">
      <span class="verdict-ic">${icon(ic, 34)}</span>
      <h1>${title}</h1>
      <p>${esc(line)}</p>
      ${tone === 'green' ? '<small>A repair should be free under warranty terms. Carry the bill.</small>' : tone === 'red' ? '<small>Repairs will likely be paid. Ask for an estimate first.</small>' : ''}
    </section>

    ${phone ? `<a class="call-big" href="${telHref(phone)}"><span>${icon('phone', 22)}</span><div><strong>Call ${esc(it.serviceCentreName || 'service centre')}</strong><small>${esc(phone)}</small></div>${icon('right', 20)}</a>`
      : `<button class="call-big muted" data-edit><span>${icon('phone', 22)}</span><div><strong>No service centre number</strong><small>Tap to add it for next time</small></div>${icon('plus', 20)}</button>`}

    <div class="broke-grid">
      ${bill ? `<button class="bill-big card" data-bill><img src="${esc(bill.image)}" alt="Bill photo"><span>${icon('receipt', 16)}Bill · tap to zoom</span></button>`
        : `<button class="bill-big card none" data-doc><span class="bill-ph">${icon('receipt', 28)}</span><span>No bill saved · add one</span></button>`}
      <section class="card facts">
        <div><small>Bought</small><strong>${it.purchaseDate ? fmtDate(it.purchaseDate) : '—'}</strong></div>
        <div><small>From</small><strong>${esc(it.seller || '—')}</strong></div>
        <div><small>Paid</small><strong>${it.price ? money(it.price) : '—'}</strong></div>
        ${it.serialNo ? `<div><small>Serial</small><strong class="mono">${esc(it.serialNo)}</strong></div>` : ''}
      </section>
    </div>

    <section class="section">
      <div class="section-head"><h2>Past repairs</h2>${reps.length ? `<span class="count-badge">${reps.length}</span>` : ''}</div>
      ${reps.length ? `<div class="card list">${reps.map((r) => `<div class="row static"><span class="row-ic ${r.status === 'open' ? 'red' : ''}">${icon('wrench', 18)}</span><div class="row-main"><div class="row-title">${esc(r.issue)}</div><div class="row-sub">${fmtShort(r.reportedDate)} · ${esc(r.serviceCentre || '—')}${r.status === 'open' ? ' · in progress' : ''}</div></div><strong class="row-amt">${r.status === 'open' ? '—' : r.cost ? money(r.cost) : 'Free'}</strong></div>`).join('')}</div>` : '<p class="muted pad-x">No repairs so far.</p>'}
    </section>
    <div class="sticky-cta">
      ${blocked ? `<p class="note amber">${icon('info', 16)}${esc(blocked)}</p>` : ''}
      ${rep ? `<button class="btn primary block lg" data-repdone>${icon('check', 18)}Mark repair done</button>`
        : `<button class="btn ${loan ? 'secondary' : 'danger'} block lg" data-start>${icon('wrench', 18)}Start repair</button>`}
    </div>`;

  view.querySelector('[data-back]').addEventListener('click', () => back('home'));
  view.querySelector('[data-bill]')?.addEventListener('click', () => viewImage(bill.image, `Bill · ${it.name}`));
  view.querySelector('[data-doc]')?.addEventListener('click', () => A.openAddDocument(it.id));
  view.querySelector('[data-edit]')?.addEventListener('click', async () => { const { openItemForm } = await import('./itemForm.js'); openItemForm(it.id); });
  view.querySelector('[data-start]')?.addEventListener('click', () => A.openRepair(it.id, { fromBroke: true }));
  view.querySelector('[data-repdone]')?.addEventListener('click', () => A.openRepairDone(rep.id));
  void go;
}

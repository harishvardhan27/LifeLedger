import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { statusPill, thumb, holderLine, empty } from '../ui/components.js';
import { viewImage, confirm, toast } from '../ui/core.js';
import { esc, money, telHref, currentRegion } from '../utils/format.js';
import { fmtDate, fmtShort, span, daysFromToday, diffDays, today } from '../utils/dates.js';
import { addToCalendar } from '../utils/media.js';
import * as A from '../actions.js';
import { openItemForm } from './itemForm.js';
import { back, go } from '../router.js';

const tabState = new Map();
const lastStatus = new Map();
const TABS = [['overview', 'Overview'], ['docs', 'Documents'], ['services', 'Services'], ['repairs', 'Repairs'], ['lending', 'Lending'], ['timeline', 'Timeline']];
const ACT_ICON = { purchase: 'receipt', add: 'plus', edit: 'pencil', lend: 'send', return: 'undo', cancel: 'x', due: 'calendar', remind: 'message', repair: 'wrench', repairDone: 'checkCircle', schedule: 'calClock', serviceDone: 'check', doc: 'file', dispose: 'archive', status: 'storage' };

export function render(view, params, ctx) {
  const id = params[0];
  const it = S.getItem(id);
  if (!it) {
    view.innerHTML = `<div class="pad">${empty({ art: 'search', title: 'Item not found', text: 'It may have been removed by an import.', action: '<a class="btn primary" href="#/items">Go to items</a>' })}</div>`;
    return;
  }
  const tab = tabState.get(id) || 'overview';
  const w = S.warranty(it);
  const loan = S.activeLoanOf(id);
  const rep = S.openRepairOf(id);
  const bill = S.billOf(id);
  const morph = lastStatus.has(id) && lastStatus.get(id) !== it.status;
  lastStatus.set(id, it.status);

  // Primary action depends on where the item is right now.
  let primary;
  if (it.archived) primary = `<button class="btn primary block" data-a="restore">${icon('undo', 18)}Restore item</button>`;
  else if (loan) primary = `<div class="btn-row"><button class="btn primary" data-a="return">${icon('undo', 18)}Mark returned</button><button class="btn secondary" data-a="remind">${icon('message', 18)}Remind</button></div>`;
  else if (rep) primary = `<button class="btn primary block" data-a="repairDone">${icon('check', 18)}Repair done</button>`;
  else primary = `<div class="btn-row"><button class="btn primary" data-a="lend">${icon('send', 18)}Lend</button><button class="btn secondary" data-a="repair">${icon('wrench', 18)}Send for repair</button></div>`;

  const secondary = [
    !it.archived && (loan || rep) && ['repair', 'wrench', 'Repair'],
    !it.archived && loan && ['lend', 'send', 'Lend'],
    !it.archived && ['service', 'calClock', 'Add service'],
    ['doc', 'file', 'Add document'],
    ['edit', 'pencil', 'Edit'],
    !it.archived && w.end && w.left >= 0 && ['calWarranty', 'calPlus', 'Warranty to calendar'],
    !it.archived && ['dispose', 'archive', 'Sold / disposed'],
  ].filter(Boolean);

  view.innerHTML = `
    <header class="topbar with-back detail-bar">
      <button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>
      <div class="topbar-titles"><p class="crumb">${esc(it.category)}</p></div>
      <div class="topbar-actions"><button class="icon-btn ghost" data-a="edit" aria-label="Edit item">${icon('pencil')}</button></div>
    </header>

    <section class="detail-hero">
      <button class="hero-photo" ${it.photo ? 'data-a="photo"' : 'data-a="edit"'} aria-label="${it.photo ? 'View photo' : 'Add a photo'}">${thumb(it, 'xl')}</button>
      <div class="hero-text">
        <h1>${esc(it.name)}</h1>
        <p class="muted">${esc([it.brand, it.model].filter(Boolean).join(' · ') || it.category)}</p>
        <div class="hero-pills">${statusPill(it.status, morph ? 'morph' : '')}</div>
      </div>
    </section>

    <div class="holder card ${loan ? (S.loanState(loan).key === 'overdue' ? 'tone-red' : 'tone-amber') : rep ? 'tone-red' : ''}">
      <span class="holder-ic">${icon(loan ? 'user' : rep ? 'wrench' : it.archived ? 'archive' : 'pin', 18)}</span>
      <div><strong>${esc(holderLine(it))}</strong>
      ${loan ? `<small>${esc(A.dueText(loan))} · due ${fmtShort(loan.expectedReturn)}</small>` : rep ? `<small>${esc(rep.issue)}</small>` : '<small>Where it is right now</small>'}</div>
    </div>

    <div class="detail-actions">${primary}</div>
    <div class="action-strip">${secondary.map(([a, ic, l]) => `<button class="strip-btn" data-a="${a}"><span>${icon(ic, 20)}</span>${l}</button>`).join('')}</div>

    ${warrantyCard(it, w, ctx.first)}

    <nav class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" class="tab-btn ${tab === k ? 'on' : ''}" data-tab="${k}" aria-selected="${tab === k}">${l}${countFor(k, id)}</button>`).join('')}</nav>
    <div class="tab-panel">${panel(tab, it, bill)}</div>`;

  // animate warranty ring
  const ring = view.querySelector('.ring-fg');
  if (ring) {
    const target = ring.dataset.offset;
    if (ctx.first) requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = target; }));
    else { ring.style.transition = 'none'; ring.style.strokeDashoffset = target; }
  }
  view.querySelector('.tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  view.querySelector('[data-back]').addEventListener('click', () => back('items'));
  view.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    tabState.set(id, b.dataset.tab);
    view.querySelectorAll('[data-tab]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    view.querySelector('.tab-panel').innerHTML = panel(b.dataset.tab, it, bill);
    bindPanel(view, it);
  }));
  view.addEventListener('click', onAction);
  ctx.cleanup(() => view.removeEventListener('click', onAction));
  bindPanel(view, it);

  function onAction(e) {
    const el = e.target.closest('[data-a]');
    if (!el || !view.contains(el)) return;
    const a = el.dataset.a;
    const cur = S.getItem(id);
    const l = S.activeLoanOf(id), r = S.openRepairOf(id);
    switch (a) {
      case 'lend': return A.openLend(id);
      case 'return': return l && A.openReturn(l.id);
      case 'remind': return l && A.openRemind(l.id);
      case 'repair': return A.openRepair(id);
      case 'repairDone': return r && A.openRepairDone(r.id);
      case 'service': return A.openAddSchedule(id);
      case 'doc': return A.openAddDocument(id);
      case 'edit': return openItemForm(id);
      case 'dispose': return A.openDispose(id);
      case 'restore': return confirm({ title: `Restore ${cur.name}?`, message: 'It will be marked Available again.', confirmLabel: 'Restore' }).then((ok) => ok && S.restoreItem(id).then(() => toast('Restored')));
      case 'photo': return viewImage(cur.photo, cur.name);
      case 'bill': return bill && viewImage(bill.image, `Bill · ${cur.name}`);
      case 'calWarranty': { const ww = S.warranty(cur); return addToCalendar({ id: cur.id + '-w', title: `${cur.name} warranty ends`, date: ww.end, description: `${ww.extended ? 'Extended warranty' : 'Warranty'} ends. Service centre: ${cur.serviceCentreName || '—'} ${cur.serviceCentrePhone || ''}` }); }
      case 'broke': return go('broke/' + id);
      default:
    }
  }
}

function countFor(k, id) {
  const n = { docs: S.docsOf(id).length, services: S.schedulesOf(id).length, repairs: S.repairsOf(id).length, lending: S.loansOf(id).length }[k];
  return n ? `<span class="tab-count">${n}</span>` : '';
}

function warrantyCard(it, w, first) {
  const R = 26, C = 2 * Math.PI * R;
  if (w.state === 'none') {
    return `<section class="card warranty-card none"><div class="w-ring none">${icon('shield', 26)}</div>
      <div class="w-text"><strong>No warranty on record</strong><small>Add the purchase date and warranty length to track it.</small>
      <button class="link-btn" data-a="edit">Add warranty details</button></div></section>`;
  }
  const off = C * (1 - (w.left < 0 ? 0 : w.pct));
  const tone = w.state === 'expired' ? 'red' : w.state === 'soon' ? 'amber' : 'green';
  return `<section class="card warranty-card tone-${tone}">
    <div class="w-ring">
      <svg viewBox="0 0 64 64" width="72" height="72"><circle class="ring-bg" cx="32" cy="32" r="${R}"/>
      <circle class="ring-fg" cx="32" cy="32" r="${R}" stroke-dasharray="${C.toFixed(2)}" style="stroke-dashoffset:${first ? C.toFixed(2) : off.toFixed(2)}" data-offset="${off.toFixed(2)}"/></svg>
      <span class="ring-label">${w.left < 0 ? icon('shieldX', 22) : `<b>${w.left > 99 ? Math.round(w.left / 30.44) : w.left}</b><i>${w.left > 99 ? 'months' : w.left === 1 ? 'day' : 'days'}</i>`}</span>
    </div>
    <div class="w-text">
      <strong>${w.left < 0 ? `Warranty expired ${span(w.left)} ago` : `${w.extended ? 'Extended warranty' : 'Under warranty'} · ${span(w.left)} left`}</strong>
      <small>${w.left < 0 ? 'Ended' : 'Till'} ${fmtDate(w.end)}${w.extended && it.warrantyEnd ? ` · standard ended ${fmtShort(it.warrantyEnd)}` : ''}</small>
      ${it.serviceCentrePhone ? `<a class="call-chip" href="${telHref(it.serviceCentrePhone)}">${icon('phone', 15)}Call ${esc(it.serviceCentreName || 'service centre')}</a>` : ''}
    </div>
  </section>`;
}

function kv(rows) {
  return `<dl class="kv">${rows.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== '—').map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function panel(tab, it, bill) {
  const id = it.id;
  if (tab === 'overview') {
    const c = S.costOfOwnership(id);
    const yrs = it.purchaseDate ? Math.max(1 / 12, diffDays(it.archived && it.disposedDate ? it.disposedDate : today(), it.purchaseDate) / 365) : null;
    return `
      <section class="card tco">
        <p class="label">Total cost of ownership</p>
        <p class="big-num sm">${money(c.total)}</p>
        <div class="tco-bar">${c.total ? [['p', c.purchase], ['r', c.repairs], ['s', c.services]].map(([k, v]) => v ? `<span class="tb-${k}" style="flex:${v}"></span>` : '').join('') : '<span class="tb-empty"></span>'}</div>
        <div class="tco-legend">
          <span><i class="tb-p"></i>Purchase <b>${money(c.purchase)}</b></span>
          <span><i class="tb-r"></i>Repairs <b>${money(c.repairs)}</b></span>
          <span><i class="tb-s"></i>Services <b>${money(c.services)}</b></span>
        </div>
        ${yrs && c.total ? `<p class="hint">≈ ${money(c.total / yrs)} a year over ${span(diffDays(today(), it.purchaseDate))}${it.saleAmount ? ` · sold for ${money(it.saleAmount)}` : ''}</p>` : ''}
      </section>
      ${bill ? `<button class="bill-card card" data-a="bill"><img src="${esc(bill.image)}" alt="Bill"><span><strong>Bill</strong><small>${fmtDate(bill.issueDate)} · tap to zoom</small></span>${icon('right', 18)}</button>`
        : `<button class="bill-card card empty-bill" data-a="doc"><span class="bill-ph">${icon('receipt', 22)}</span><span><strong>No bill saved</strong><small>Snap it now so it’s here when you need it</small></span>${icon('plus', 18)}</button>`}
      <section class="card">
        <h3 class="card-h">Purchase</h3>
        ${kv([['Bought on', it.purchaseDate ? fmtDate(it.purchaseDate) : ''], ['Price', it.price ? money(it.price) : ''], ['Seller', esc(it.seller)], [currentRegion().tax, esc(it.gstNo)], ['Model', esc(it.model)], ['Serial no.', esc(it.serialNo)], ['Warranty', it.warrantyMonths ? `${it.warrantyMonths} months` : ''], ['Extended till', it.extendedWarrantyEnd ? fmtDate(it.extendedWarrantyEnd) : ''], ['Kept at', esc(it.location)]]) || '<p class="muted">No purchase details yet. <button class="link-btn" data-a="edit">Add them</button></p>'}
      </section>
      <section class="card">
        <h3 class="card-h">Service centre</h3>
        ${it.serviceCentreName || it.serviceCentrePhone ? `<div class="svc-row"><div><strong>${esc(it.serviceCentreName || 'Service centre')}</strong><small>${esc(it.serviceCentrePhone || 'No phone saved')}</small></div>
          ${it.serviceCentrePhone ? `<a class="btn primary sm" href="${telHref(it.serviceCentrePhone)}">${icon('phone', 16)}Call</a>` : ''}</div>` : '<p class="muted">Not added. <button class="link-btn" data-a="edit">Add service centre</button></p>'}
      </section>
      ${it.notes ? `<section class="card"><h3 class="card-h">Notes</h3><p class="pre">${esc(it.notes)}</p></section>` : ''}
      ${!it.archived ? `<button class="broke-inline" data-a="broke">${icon('zap', 18)}Something broke? Check warranty & call</button>` : ''}`;
  }
  if (tab === 'docs') {
    const docs = S.docsOf(id);
    if (!docs.length) return empty({ art: 'doc', title: 'No documents', text: 'Bills, warranty cards, insurance, RC, PUC — keep them with the item.', action: `<button class="btn primary" data-a="doc">${icon('plus', 18)}Add document</button>` });
    return `<div class="doc-grid">${docs.map((d) => {
      const exp = d.expiryDate ? daysFromToday(d.expiryDate) : null;
      return `<div class="doc-card card">
        <button class="doc-img" data-doc="${d.id}" ${d.image ? '' : 'disabled'}>${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.type)}" loading="lazy">` : icon('file', 28)}</button>
        <div class="doc-meta"><strong>${esc(d.type)}</strong><small>${fmtShort(d.issueDate)}${d.notes ? ' · ' + esc(d.notes) : ''}</small>
        ${d.expiryDate ? `<span class="wpill ${exp < 0 ? 'red' : exp <= 30 ? 'amber' : 'green'}">${exp < 0 ? `Expired ${fmtShort(d.expiryDate)}` : `Valid till ${fmtShort(d.expiryDate)}`}</span>` : ''}</div>
        <div class="doc-acts">${d.expiryDate && exp >= 0 ? `<button class="icon-btn sm ghost" data-doccal="${d.id}" aria-label="Add expiry to calendar">${icon('calPlus', 18)}</button>` : ''}<button class="icon-btn sm ghost" data-docdel="${d.id}" aria-label="Delete document">${icon('trash', 18)}</button></div>
      </div>`;
    }).join('')}</div><button class="btn secondary block mt16" data-a="doc">${icon('plus', 18)}Add document</button>`;
  }
  if (tab === 'services') {
    const sch = S.schedulesOf(id).sort((a, b) => (a.nextDue || '9').localeCompare(b.nextDue || '9'));
    const logs = S.logsOfItem(id).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
    if (!sch.length && !logs.length) return empty({ art: 'service', title: 'No services or renewals', text: 'Track AC service, RO filter, insurance, PUC and more. We’ll flag them when due.', action: `<button class="btn primary" data-a="service">${icon('plus', 18)}Add service</button>` });
    return `${sch.map((s) => schedCard(s)).join('')}
      ${logs.length ? `<h3 class="sub-h">History</h3><div class="card list">${logs.map((l) => { const s = S.data.schedules.find((x) => x.id === l.scheduleId); return `<div class="row static"><span class="row-ic">${icon('check', 18)}</span><div class="row-main"><div class="row-title">${esc(s?.title || 'Service')}</div><div class="row-sub">${fmtDate(l.doneDate)}${l.notes ? ' · ' + esc(l.notes) : ''}</div></div><strong class="row-amt">${l.cost ? money(l.cost) : '—'}</strong></div>`; }).join('')}</div>` : ''}
      <button class="btn secondary block mt16" data-a="service">${icon('plus', 18)}Add service or renewal</button>`;
  }
  if (tab === 'repairs') {
    const reps = S.repairsOf(id);
    if (!reps.length) return empty({ art: 'repair', title: 'No repairs', text: 'When something breaks, log it here and track it until it’s back.', action: !it.archived ? `<button class="btn primary" data-a="repair">${icon('wrench', 18)}Send for repair</button>` : '' });
    return `<div class="card list">${reps.map((r) => `<div class="row static"><span class="row-ic ${r.status === 'open' ? 'red' : ''}">${icon('wrench', 18)}</span>
      <div class="row-main"><div class="row-title">${esc(r.issue)}</div>
      <div class="row-sub">${esc(r.serviceCentre || 'Service centre')} · ${fmtShort(r.reportedDate)}${r.completedDate ? ` → ${fmtShort(r.completedDate)}` : ''}${r.underWarrantyClaim === 'yes' ? ' · warranty claim' : ''}${r.partsReplaced ? ' · ' + esc(r.partsReplaced) : ''}</div></div>
      ${r.status === 'open' ? `<button class="btn primary sm" data-a="repairDone">Done</button>` : `<strong class="row-amt">${r.cost ? money(r.cost) : 'Free'}</strong>`}</div>`).join('')}</div>`;
  }
  if (tab === 'lending') {
    const loans = S.loansOf(id);
    if (!loans.length) return empty({ art: 'lend', title: 'Never lent', text: 'Lend it to a friend and LifeLedger keeps track of who has it and when it’s due back.', action: !it.archived ? `<button class="btn primary" data-a="lend">${icon('send', 18)}Lend it</button>` : '' });
    return `<div class="card list">${loans.map((l) => {
      const st = S.loanState(l);
      const badge = l.status === 'active' ? `<span class="wpill ${st.key === 'overdue' ? 'red' : st.key === 'ok' ? 'green' : 'amber'}">${esc(A.dueText(l))}</span>` : l.status === 'returned' ? '<span class="wpill none">Returned</span>' : '<span class="wpill none">Cancelled</span>';
      const late = l.actualReturn ? diffDays(l.actualReturn, l.expectedReturn) : 0;
      return `<div class="row static"><span class="avatar">${esc(l.borrowerName[0] || '?')}</span>
        <div class="row-main"><div class="row-title">${esc(l.borrowerName)}</div>
        <div class="row-sub">${fmtShort(l.lentDate)} → ${l.actualReturn ? fmtShort(l.actualReturn) : `due ${fmtShort(l.expectedReturn)}`}${late > 0 ? ` · ${late}d late` : ''}${l.conditionAfter ? ' · ' + esc(l.conditionAfter) : ''}${l.cancelReason ? ' · ' + esc(l.cancelReason) : ''}${l.returnNotes ? ' · ' + esc(l.returnNotes) : ''}</div></div>${badge}</div>`;
    }).join('')}</div>`;
  }
  // timeline
  const acts = S.activityOf(id);
  return `<ol class="timeline">${acts.map((a) => `<li><span class="tl-dot">${icon(ACT_ICON[a.type] || 'clock', 14)}</span><div><p>${esc(a.text)}</p><time>${fmtDate(a.date)}</time></div></li>`).join('')}</ol>`;
}

function schedCard(s) {
  const d = s.nextDue ? daysFromToday(s.nextDue) : null;
  const tone = d === null ? 'muted' : d < 0 ? 'red' : d <= 7 ? 'amber' : 'green';
  const txt = d === null ? 'Completed' : d < 0 ? (s.type === 'renewal' ? `Expired ${-d}d ago` : `Overdue ${-d}d`) : d === 0 ? 'Due today' : `Due in ${span(d)}`;
  return `<div class="sched card" data-sched="${s.id}">
    <span class="row-ic">${icon(s.type === 'renewal' ? 'shield' : 'wrench', 18)}</span>
    <div class="row-main"><div class="row-title">${esc(s.title)}</div>
    <div class="row-sub">${s.nextDue ? fmtDate(s.nextDue) : '—'}${s.intervalMonths ? ` · every ${s.intervalMonths === 12 ? 'year' : s.intervalMonths + ' mo'}` : ''}${s.provider ? ' · ' + esc(s.provider) : ''}</div>
    <span class="wpill ${tone}">${txt}</span></div>
    ${s.nextDue ? `<button class="btn primary sm" data-done="${s.id}">${icon('check', 16)}Done</button>` : ''}
    <button class="icon-btn sm ghost" data-smenu="${s.id}" aria-label="More">${icon('more', 18)}</button>
  </div>`;
}

function bindPanel(view, it) {
  const p = view.querySelector('.tab-panel');
  p.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => { const d = S.data.documents.find((x) => x.id === b.dataset.doc); if (d?.image) viewImage(d.image, `${d.type} · ${it.name}`); }));
  p.querySelectorAll('[data-doccal]').forEach((b) => b.addEventListener('click', () => { const d = S.data.documents.find((x) => x.id === b.dataset.doccal); addToCalendar({ id: d.id, title: `${d.type} expires – ${it.name}`, date: d.expiryDate, description: d.notes }); }));
  p.querySelectorAll('[data-docdel]').forEach((b) => b.addEventListener('click', async () => {
    const d = S.data.documents.find((x) => x.id === b.dataset.docdel);
    if (await confirm({ title: `Delete this ${d.type.toLowerCase()}?`, message: 'The photo will be removed. The timeline keeps a note that it existed.', confirmLabel: 'Delete', danger: true })) { await S.deleteDocument(d.id); toast('Document deleted'); }
  }));
  p.querySelectorAll('[data-done]').forEach((b) => b.addEventListener('click', () => A.openMarkDone(b.dataset.done)));
  p.querySelectorAll('[data-smenu]').forEach((b) => b.addEventListener('click', () => A.openScheduleMenu(b.dataset.smenu)));
}

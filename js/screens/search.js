import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { itemRow, empty, thumb } from '../ui/components.js';
import { esc, fmtPhone, normPhone, money } from '../utils/format.js';
import { fmtShort } from '../utils/dates.js';
import * as A from '../actions.js';
import { back } from '../router.js';

let q = '';

export function render(view, params, ctx) {
  if (ctx.first && ctx.query.get('q')) q = ctx.query.get('q');
  view.innerHTML = `
    <header class="topbar with-back">
      <button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>
      <label class="searchbox grow">${icon('search', 18)}<input type="search" placeholder="Items, brands, serials, people, documents" value="${esc(q)}" aria-label="Search everything" enterkeyhint="search"></label>
    </header>
    <div id="search-results"></div>`;
  const inp = view.querySelector('input');
  const box = view.querySelector('#search-results');
  const draw = () => {
    const r = S.search(q);
    if (!r) {
      const people = S.borrowers().slice(0, 5);
      box.innerHTML = `<div class="search-hint">
        <p class="muted">Search across item names, brands, models, serial numbers, borrowers, documents and repairs.</p>
        ${people.length ? `<h3 class="sub-h">People you’ve lent to</h3><div class="chips">${people.map((p) => `<button class="chip" data-q="${esc(p.name.split(' ')[0])}">${icon('user', 14)}${esc(p.name)}</button>`).join('')}</div>` : ''}
        <h3 class="sub-h">Try</h3><div class="chips">${['Bill', 'Insurance', 'Samsung', 'Laptop'].map((x) => `<button class="chip" data-q="${x}">${x}</button>`).join('')}</div></div>`;
      box.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { q = b.dataset.q; inp.value = q; draw(); }));
      return;
    }
    if (!r.total) { box.innerHTML = empty({ art: 'search', title: `Nothing for “${q.trim()}”`, text: 'Check the spelling, or search a brand, serial number or person.' }); return; }
    box.innerHTML = `
      ${r.people.length ? `<h3 class="sub-h">People</h3>${r.people.map(person).join('')}` : ''}
      ${r.items.length ? `<h3 class="sub-h">Items <span class="muted">${r.items.length}</span></h3><div class="list card">${r.items.map(itemRow).join('')}</div>` : ''}
      ${r.docs.length ? `<h3 class="sub-h">Documents</h3><div class="list card">${r.docs.map((d) => { const it = S.getItem(d.itemId); return `<a class="row" href="#/item/${d.itemId}"><span class="row-ic">${icon('file', 18)}</span><div class="row-main"><div class="row-title">${esc(d.type)} · ${esc(it?.name || '')}</div><div class="row-sub">${fmtShort(d.issueDate)}${d.expiryDate ? ' · valid till ' + fmtShort(d.expiryDate) : ''}${d.notes ? ' · ' + esc(d.notes) : ''}</div></div>${icon('right', 18)}</a>`; }).join('')}</div>` : ''}
      ${r.repairs.length ? `<h3 class="sub-h">Repairs</h3><div class="list card">${r.repairs.map((x) => { const it = S.getItem(x.itemId); return `<a class="row" href="#/item/${x.itemId}"><span class="row-ic">${icon('wrench', 18)}</span><div class="row-main"><div class="row-title">${esc(x.issue)}</div><div class="row-sub">${esc(it?.name || '')} · ${esc(x.serviceCentre || '')} · ${fmtShort(x.reportedDate)}</div></div><strong class="row-amt">${x.status === 'open' ? 'Open' : money(x.cost)}</strong></a>`; }).join('')}</div>` : ''}
      ${r.schedules.length ? `<h3 class="sub-h">Services & renewals</h3><div class="list card">${r.schedules.map((s) => { const it = S.getItem(s.itemId); return `<a class="row" href="#/item/${s.itemId}"><span class="row-ic">${icon(s.type === 'renewal' ? 'shield' : 'wrench', 18)}</span><div class="row-main"><div class="row-title">${esc(s.title)}</div><div class="row-sub">${esc(it?.name || '')}${s.nextDue ? ' · due ' + fmtShort(s.nextDue) : ''}${s.policyNo ? ' · ' + esc(s.policyNo) : ''}</div></div>${icon('right', 18)}</a>`; }).join('')}</div>` : ''}`;
    box.querySelectorAll('[data-remind]').forEach((b) => b.addEventListener('click', () => A.openRemind(b.dataset.remind)));
    box.querySelectorAll('[data-return]').forEach((b) => b.addEventListener('click', () => A.openReturn(b.dataset.return)));
  };
  draw();
  inp.addEventListener('input', () => { q = inp.value; draw(); });
  if (ctx.first) setTimeout(() => inp.focus(), 60);
  view.querySelector('[data-back]').addEventListener('click', () => back('home'));
}

function person(p) {
  const phone = normPhone(p.phone);
  return `<section class="card person">
    <div class="person-head"><span class="avatar lg">${esc(p.name[0] || '?')}</span><div><strong>${esc(p.name)}</strong><small>${phone ? esc(fmtPhone(phone)) + ' · ' : ''}${p.now.length + p.past.length} loan${p.now.length + p.past.length > 1 ? 's' : ''} in total</small></div></div>
    ${p.now.length ? `<p class="person-label">Has now</p>${p.now.map((l) => { const it = S.getItem(l.itemId); const st = S.loanState(l); return `<div class="person-loan now tone-${st.key === 'overdue' ? 'red' : st.key === 'ok' ? 'green' : 'amber'}"><a href="#/item/${l.itemId}">${thumb(it, 'sm')}<div><strong>${esc(it?.name || '')}</strong><small>Since ${fmtShort(l.lentDate)} · ${esc(A.dueText(l))}</small></div></a><div class="pl-acts"><button class="btn secondary sm" data-remind="${l.id}">${icon('message', 15)}Remind</button><button class="btn primary sm" data-return="${l.id}">Returned</button></div></div>`; }).join('')}` : `<p class="person-label">Has nothing of yours right now</p>`}
    ${p.past.length ? `<p class="person-label">Borrowed before</p><ul class="person-past">${p.past.map((l) => { const it = S.getItem(l.itemId); return `<li><a href="#/item/${l.itemId}">${esc(it?.name || 'Item')}</a><span>${fmtShort(l.lentDate)} → ${l.actualReturn ? fmtShort(l.actualReturn) : l.status}</span></li>`; }).join('')}</ul>` : ''}
  </section>`;
}

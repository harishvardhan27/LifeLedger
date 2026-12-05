import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { thumb, empty, topbar } from '../ui/components.js';
import { esc, fmtPhone, normPhone } from '../utils/format.js';
import { fmtShort, daysFromToday, diffDays } from '../utils/dates.js';
import * as A from '../actions.js';

const TABS = [['active', 'Active'], ['soon', 'Due soon'], ['overdue', 'Overdue'], ['returned', 'Returned'], ['cancelled', 'Cancelled']];
let current = 'active';

export function render(view, params, ctx) {
  if (ctx.first && params[0] && TABS.some(([k]) => k === params[0])) current = params[0];
  const loans = S.data.loans;
  const groups = {
    active: loans.filter((l) => l.status === 'active').sort((a, b) => a.expectedReturn.localeCompare(b.expectedReturn)),
    soon: loans.filter((l) => l.status === 'active' && daysFromToday(l.expectedReturn) >= 0 && daysFromToday(l.expectedReturn) <= 3).sort((a, b) => a.expectedReturn.localeCompare(b.expectedReturn)),
    overdue: loans.filter((l) => l.status === 'active' && daysFromToday(l.expectedReturn) < 0).sort((a, b) => a.expectedReturn.localeCompare(b.expectedReturn)),
    returned: loans.filter((l) => l.status === 'returned').sort((a, b) => b.actualReturn.localeCompare(a.actualReturn)),
    cancelled: loans.filter((l) => l.status === 'cancelled').sort((a, b) => b.lentDate.localeCompare(a.lentDate)),
  };
  const rows = groups[current];
  view.innerHTML = `
    ${topbar({ title: 'Lending', sub: groups.active.length ? `${groups.active.length} item${groups.active.length > 1 ? 's' : ''} with other people` : 'Everything is with you', actions: `<button class="icon-btn primary" data-lend aria-label="Lend an item">${icon('plus')}</button>` })}
    <nav class="tabs pills-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" class="tab-btn ${current === k ? 'on' : ''} ${k === 'overdue' && groups.overdue.length ? 'has-red' : ''}" data-tab="${k}" aria-selected="${current === k}">${l}${groups[k].length ? `<span class="tab-count">${groups[k].length}</span>` : ''}</button>`).join('')}</nav>
    <div class="loan-list">${rows.length ? rows.map(card).join('') : emptyFor(current)}</div>`;
  view.querySelector('.tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  view.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { current = b.dataset.tab; render(view, [], { ...ctx, first: false }); }));
  view.querySelector('[data-lend]').addEventListener('click', () => A.openLend());
  view.querySelector('[data-lend2]')?.addEventListener('click', () => A.openLend());
  view.querySelectorAll('[data-l]').forEach((c) => {
    const id = c.dataset.l;
    c.querySelector('[data-remind]')?.addEventListener('click', () => A.openRemind(id));
    c.querySelector('[data-return]')?.addEventListener('click', () => A.openReturn(id));
    c.querySelector('[data-more]')?.addEventListener('click', () => A.openLoanMenu(id));
  });
}

function card(l) {
  const it = S.getItem(l.itemId);
  if (!it) return '';
  const st = S.loanState(l);
  if (l.status === 'active') {
    const d = st.days;
    const tone = st.key === 'overdue' ? 'red' : st.key === 'ok' ? 'green' : 'amber';
    const big = d < 0 ? `${-d}` : d === 0 ? '0' : `${d}`;
    const unit = d < 0 ? `day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'due today' : `day${d === 1 ? '' : 's'} left`;
    const phone = normPhone(l.borrowerPhone);
    return `<article class="loan card tone-${tone}" data-l="${l.id}">
      <div class="loan-top">
        <a href="#/item/${it.id}" class="loan-item">${thumb(it, 'sm')}<div><strong>${esc(it.name)}</strong>
          <span>with <b>${esc(l.borrowerName)}</b> since ${fmtShort(l.lentDate)}</span></div></a>
        <div class="days ${tone}"><b>${big}</b><small>${unit}</small></div>
      </div>
      <div class="loan-meta">${icon('calendar', 14)}Due ${fmtShort(l.expectedReturn)}${l.purpose ? ` · ${esc(l.purpose)}` : ''}${phone ? ` · ${esc(fmtPhone(phone))}` : ''}${l.lastReminder ? ` · reminded ${fmtShort(l.lastReminder)}` : ''}</div>
      <div class="loan-acts">
        <button class="btn ${tone === 'red' ? 'primary' : 'secondary'} sm" data-remind>${icon('message', 16)}Remind</button>
        <button class="btn ${tone === 'red' ? 'secondary' : 'primary'} sm" data-return>${icon('undo', 16)}Mark returned</button>
        <button class="icon-btn sm ghost" data-more aria-label="More options">${icon('more', 18)}</button>
      </div>
    </article>`;
  }
  const late = l.actualReturn ? diffDays(l.actualReturn, l.expectedReturn) : 0;
  return `<article class="loan card closed" data-l="${l.id}">
    <div class="loan-top">
      <a href="#/item/${it.id}" class="loan-item">${thumb(it, 'sm')}<div><strong>${esc(it.name)}</strong>
        <span>${esc(l.borrowerName)} · ${fmtShort(l.lentDate)} → ${l.actualReturn ? fmtShort(l.actualReturn) : '—'}</span></div></a>
      ${l.status === 'returned' ? `<span class="wpill ${late > 0 ? 'amber' : 'green'}">${late > 0 ? `${late}d late` : 'On time'}</span>` : '<span class="wpill none">Cancelled</span>'}
    </div>
    <div class="loan-meta">${l.status === 'returned' ? `${icon('checkCircle', 14)}${esc(l.conditionAfter || 'Returned')}${l.returnNotes ? ' · ' + esc(l.returnNotes) : ''}` : `${icon('info', 14)}${esc(l.cancelReason)}`}</div>
  </article>`;
}

function emptyFor(k) {
  const m = {
    active: ['Nothing lent out', 'When a friend borrows something, log it in 30 seconds. You’ll always know who has it.'],
    soon: ['Nothing due in the next 3 days', 'Loans due soon show up here.'],
    overdue: ['No overdue returns', 'Nice — everyone has returned things on time.'],
    returned: ['No returns yet', 'Returned loans are kept here as history.'],
    cancelled: ['No cancelled loans', ''],
  }[k];
  return empty({ art: k === 'overdue' ? 'check' : 'lend', title: m[0], text: m[1], action: k === 'active' ? `<button class="btn primary" data-lend2>${icon('send', 18)}Lend an item</button>` : '' });
}

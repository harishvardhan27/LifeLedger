import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { empty, topbar } from '../ui/components.js';
import { esc, money } from '../utils/format.js';
import { today, toISO, daysFromToday, fmtShort, fmtDate, monthName, span, parse } from '../utils/dates.js';
import * as A from '../actions.js';

const now = new Date();
const ui = { y: now.getFullYear(), m: now.getMonth(), day: null };

export function render(view, params, ctx) {
  const sch = S.data.schedules.filter((s) => s.nextDue && S.getItem(s.itemId) && !S.getItem(s.itemId).archived);
  const win = S.reminderWindow();
  view.innerHTML = `
    ${topbar({ title: 'Services & renewals', sub: 'Never auto-completed — you mark them done', actions: `<button class="icon-btn primary" data-add aria-label="Add service">${icon('plus')}</button>` })}
    ${calendar(sch)}
    <div id="svc-list">${list(sch, win)}</div>`;
  bind(view, params, ctx);
}

function calendar(sch) {
  const first = new Date(ui.y, ui.m, 1);
  const startPad = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(ui.y, ui.m + 1, 0).getDate();
  const t = today();
  const byDay = {};
  sch.forEach((s) => { (byDay[s.nextDue] = byDay[s.nextDue] || []).push(s); });
  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push('<span class="cal-cell pad"></span>');
  for (let d = 1; d <= days; d++) {
    const iso = toISO(new Date(ui.y, ui.m, d));
    const evs = byDay[iso] || [];
    const tone = evs.length ? (iso < t ? 'red' : daysFromToday(iso) <= 7 ? 'amber' : 'accent') : '';
    cells.push(`<button class="cal-cell ${iso === t ? 'today' : ''} ${ui.day === iso ? 'sel' : ''} ${evs.length ? 'has' : ''}" data-day="${iso}" aria-label="${fmtDate(iso)}${evs.length ? `, ${evs.length} due` : ''}"><span>${d}</span>${evs.length ? `<i class="dot ${tone}"></i>` : ''}</button>`);
  }
  const overdueCount = sch.filter((s) => s.nextDue < t).length;
  return `<section class="card cal">
    <div class="cal-head">
      <button class="icon-btn ghost sm" data-mon="-1" aria-label="Previous month">${icon('left', 18)}</button>
      <strong>${monthName(ui.m)} ${ui.y}</strong>
      <button class="icon-btn ghost sm" data-mon="1" aria-label="Next month">${icon('right', 18)}</button>
    </div>
    <div class="cal-grid wk">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal-grid">${cells.join('')}</div>
    ${overdueCount ? `<p class="cal-note red">${icon('alert', 14)}${overdueCount} overdue from earlier months</p>` : ''}
  </section>`;
}

function list(sch, win) {
  if (!S.data.schedules.length) {
    return empty({ art: 'service', title: 'No services or renewals yet', text: 'Add AC service, RO filter, bike service, insurance or PUC. Mark them done and the next date is set for you.', action: `<button class="btn primary" data-add2>${icon('plus', 18)}Add service</button>` });
  }
  if (ui.day) {
    const evs = sch.filter((s) => s.nextDue === ui.day);
    return `<div class="section-head"><h2>${fmtDate(ui.day)}</h2><button class="link-btn" data-clearday>Show all</button></div>
      ${evs.length ? evs.map(card).join('') : '<p class="muted pad-x">Nothing due this day.</p>'}`;
  }
  const t = today();
  const overdue = sch.filter((s) => s.nextDue < t).sort(by);
  const soon = sch.filter((s) => s.nextDue >= t && daysFromToday(s.nextDue) <= win).sort(by);
  const later = sch.filter((s) => daysFromToday(s.nextDue) > win).sort(by);
  const logs = [...S.data.scheduleLogs].sort((a, b) => b.doneDate.localeCompare(a.doneDate)).slice(0, 6);
  const yearSpend = S.data.scheduleLogs.filter((l) => l.doneDate.slice(0, 4) === t.slice(0, 4)).reduce((s, l) => s + (Number(l.cost) || 0), 0);
  const sec = (title, arr, cls = '') => arr.length ? `<div class="section-head"><h2 class="${cls}">${title}</h2><span class="count-badge ${cls}">${arr.length}</span></div>${arr.map(card).join('')}` : '';
  return `${sec('Overdue', overdue, 'red')}${sec(`Due in the next ${win} days`, soon)}${sec('Later', later)}
    ${logs.length ? `<div class="section-head"><h2>Recently done</h2><span class="muted sm">${money(yearSpend)} this year</span></div>
    <div class="card list">${logs.map((l) => { const s = S.data.schedules.find((x) => x.id === l.scheduleId); const it = S.getItem(l.itemId); return `<a class="row" href="#/item/${l.itemId}"><span class="row-ic">${icon('check', 18)}</span><div class="row-main"><div class="row-title">${esc(s?.title || 'Service')}</div><div class="row-sub">${esc(it?.name || '')} · ${fmtShort(l.doneDate)}</div></div><strong class="row-amt">${l.cost ? money(l.cost) : '—'}</strong></a>`; }).join('')}</div>` : ''}`;
}
const by = (a, b) => a.nextDue.localeCompare(b.nextDue);

function card(s) {
  const it = S.getItem(s.itemId);
  const d = daysFromToday(s.nextDue);
  const renewal = s.type === 'renewal';
  const tone = d < 0 ? 'red' : d <= 7 ? 'amber' : 'green';
  const txt = d < 0 ? (renewal ? `Expired ${span(d)} ago` : `Overdue by ${span(d)}`) : d === 0 ? (renewal ? 'Expires today' : 'Due today') : `${renewal ? 'Renew' : 'Due'} in ${span(d)}`;
  return `<article class="svc card tone-${tone}" data-s="${s.id}">
    <a class="svc-main" href="#/item/${s.itemId}">
      <span class="svc-ic ${renewal ? 'renewal' : ''}">${icon(renewal ? 'shield' : 'wrench', 20)}</span>
      <div><strong>${esc(s.title)}</strong><span>${esc(it?.name || '')}${s.provider ? ' · ' + esc(s.provider) : ''}</span>
      <small class="tone-text ${tone}">${txt} · ${fmtShort(s.nextDue)}</small></div>
    </a>
    <div class="svc-acts">
      <span class="svc-int">${s.intervalMonths ? `Every ${s.intervalMonths === 12 ? 'year' : s.intervalMonths + ' mo'}` : 'One-time'}${s.policyNo ? ` · ${esc(s.policyNo)}` : ''}</span>
      <button class="icon-btn sm ghost" data-menu aria-label="More options">${icon('more', 18)}</button>
      <button class="btn primary sm" data-done>${icon('check', 16)}${renewal ? 'Renewed' : 'Mark done'}</button>
    </div>
  </article>`;
}

function bind(view, params, ctx) {
  const rerender = () => render(view, params, { ...ctx, first: false });
  view.querySelectorAll('[data-mon]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date(ui.y, ui.m + Number(b.dataset.mon), 1);
    ui.y = d.getFullYear(); ui.m = d.getMonth(); ui.day = null; rerender();
  }));
  view.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { ui.day = ui.day === b.dataset.day ? null : b.dataset.day; rerender(); }));
  view.querySelector('[data-clearday]')?.addEventListener('click', () => { ui.day = null; rerender(); });
  view.querySelector('[data-add]').addEventListener('click', () => A.openAddSchedule());
  view.querySelector('[data-add2]')?.addEventListener('click', () => A.openAddSchedule());
  view.querySelectorAll('[data-s]').forEach((c) => {
    c.querySelector('[data-done]').addEventListener('click', () => A.openMarkDone(c.dataset.s));
    c.querySelector('[data-menu]').addEventListener('click', () => A.openScheduleMenu(c.dataset.s));
  });
  void parse;
}

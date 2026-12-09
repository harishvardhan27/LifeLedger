import * as S from '../state.js';
import { icon, catIcon } from '../ui/icons.js';
import { empty, thumb } from '../ui/components.js';
import { esc, money, moneyShort } from '../utils/format.js';
import { today } from '../utils/dates.js';
import { back } from '../router.js';

export function render(view) {
  const live = S.liveItems();
  const head = `<header class="topbar with-back"><button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button><div class="topbar-titles"><h1>Insights</h1><p>From your records only</p></div></header>`;
  if (!S.data.items.length) {
    view.innerHTML = head + empty({ art: 'chart', title: 'No insights yet', text: 'Add a few items with prices and they’ll show up here — real numbers only, no guesses.' });
    view.querySelector('[data-back]').addEventListener('click', () => back('settings'));
    return;
  }
  const yr = today().slice(0, 4);
  const repairsYr = S.data.repairs.filter((r) => r.status === 'done' && (r.completedDate || '').startsWith(yr)).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const servicesYr = S.data.scheduleLogs.filter((l) => l.doneDate.startsWith(yr)).reduce((s, l) => s + (Number(l.cost) || 0), 0);
  const byCat = S.CATEGORIES.map((c) => ({ c, v: live.filter((i) => i.category === c).reduce((s, i) => s + (Number(i.price) || 0), 0), n: live.filter((i) => i.category === c).length })).filter((x) => x.n).sort((a, b) => b.v - a.v);
  const maxCat = Math.max(1, ...byCat.map((x) => x.v));
  const lentCount = new Map();
  S.data.loans.filter((l) => l.status !== 'cancelled').forEach((l) => lentCount.set(l.itemId, (lentCount.get(l.itemId) || 0) + 1));
  const mostLent = [...lentCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ it: S.getItem(id), n })).filter((x) => x.it);
  const tco = S.data.items.map((i) => ({ it: i, c: S.costOfOwnership(i.id) })).filter((x) => x.c.repairs + x.c.services > 0).sort((a, b) => (b.c.repairs + b.c.services) - (a.c.repairs + a.c.services)).slice(0, 4);

  view.innerHTML = `${head}
    <section class="card spend">
      <p class="label">Spent on upkeep in ${yr}</p>
      <p class="big-num">${money(repairsYr + servicesYr)}</p>
      <div class="spend-split"><span><i class="tb-r"></i>Repairs <b>${money(repairsYr)}</b></span><span><i class="tb-s"></i>Services & renewals <b>${money(servicesYr)}</b></span></div>
    </section>

    <h3 class="sub-h">Purchase value by category</h3>
    <section class="card bars">${byCat.map((x) => `<div class="bar-row"><span class="bar-label">${icon(catIcon(x.c), 16)}${esc(x.c)}<small>${x.n}</small></span><div class="bar"><span style="width:${Math.max(3, (x.v / maxCat) * 100)}%"></span></div><b>${moneyShort(x.v)}</b></div>`).join('')}</section>

    <h3 class="sub-h">Most lent</h3>
    ${mostLent.length ? `<section class="card list">${mostLent.map(({ it, n }) => `<a class="row" href="#/item/${it.id}">${thumb(it, 'sm')}<div class="row-main"><div class="row-title">${esc(it.name)}</div><div class="row-sub">${[...new Set(S.loansOf(it.id).map((l) => l.borrowerName.split(' ')[0]))].join(', ')}</div></div><strong class="row-amt">${n}×</strong></a>`).join('')}</section>` : '<p class="muted pad-x">Nothing lent yet.</p>'}

    <h3 class="sub-h">Highest upkeep (total cost of ownership)</h3>
    ${tco.length ? `<section class="card list">${tco.map(({ it, c }) => `<a class="row" href="#/item/${it.id}">${thumb(it, 'sm')}<div class="row-main"><div class="row-title">${esc(it.name)}</div><div class="row-sub">Bought ${money(c.purchase)} + upkeep ${money(c.repairs + c.services)}</div></div><strong class="row-amt">${money(c.total)}</strong></a>`).join('')}</section>` : '<p class="muted pad-x">No repair or service costs recorded yet.</p>'}`;
  view.querySelector('[data-back]').addEventListener('click', () => back('settings'));
}

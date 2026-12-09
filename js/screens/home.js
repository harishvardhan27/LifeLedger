import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { empty, countUp, thumb } from '../ui/components.js';
import { esc, money } from '../utils/format.js';
import { fmtLongToday } from '../utils/dates.js';
import { openLend, pickReturn, openAddSchedule, openRemind, openMarkDone, openRepairDone } from '../actions.js';
import { openItemForm } from './itemForm.js';
import { go } from '../router.js';
import { installHint } from '../pwa.js';
import { downloadFile } from '../utils/media.js';
import { today, daysFromToday } from '../utils/dates.js';
import { toast } from '../ui/core.js';

/** Remind people to export a backup: their data lives only on this phone. */
function backupNudge() {
  const own = S.data.items.filter((i) => !i.sample);
  if (!own.length) return '';
  const last = S.meta('lastBackup', null);
  const oldest = Math.min(...own.map((i) => i.createdAt || Date.now()));
  const due = last ? daysFromToday(last) <= -30 : Date.now() - oldest > 7 * 864e5;
  if (!due) return '';
  return `<div class="backup-nudge card">
    <span class="ih-ic">${icon('download', 20)}</span>
    <div><strong>Back up your items</strong><small>${last ? `Last backup was ${-daysFromToday(last)} days ago.` : 'You haven’t saved a backup yet.'} Your data lives only on this phone.</small></div>
    <button class="btn primary sm" data-backup>Back up</button>
  </div>`;
}

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const ACTION_LABEL = { remind: ['Remind', 'message'], done: ['Done', 'check'], open: ['Open', 'right'], repairDone: ['Done', 'check'] };

export function render(view, params, ctx) {
  const s = S.stats();
  const att = S.attention();
  const hasItems = S.data.items.length > 0;
  const urgent = att.filter((a) => a.tone === 'red').length;

  view.innerHTML = `
  <header class="home-head">
    <div><p class="eyebrow">${fmtLongToday()}</p><h1>${greeting()}</h1></div>
    <div class="head-actions">
      <a class="icon-btn" href="#/search" aria-label="Search everything">${icon('search')}</a>
      <a class="icon-btn" href="#/settings" aria-label="Settings">${icon('settings')}</a>
    </div>
  </header>

  <section class="summary card">
    <div class="sum-top">
      <div>
        <p class="label">Total purchase value</p>
        <p class="big-num" data-count="${s.value}" data-fmt="money">${money(ctx.first ? 0 : s.value)}</p>
      </div>
      <a class="sum-owned" href="#/items"><strong data-count="${s.owned}">${ctx.first ? 0 : s.owned}</strong><span>items<br>owned</span></a>
    </div>
    <div class="sum-grid">
      <a class="sum-cell" href="#/items?w=active"><span class="sc-ic green">${icon('shieldCheck', 16)}</span><strong data-count="${s.activeWarranties}">${ctx.first ? 0 : s.activeWarranties}</strong><span>Warranty</span></a>
      <a class="sum-cell" href="#/lending"><span class="sc-ic amber">${icon('arrowLR', 16)}</span><strong data-count="${s.lent}">${ctx.first ? 0 : s.lent}</strong><span>Lent out</span></a>
      <a class="sum-cell ${s.overdue ? 'alert' : ''}" href="#/lending/overdue"><span class="sc-ic red">${icon('clock', 16)}</span><strong data-count="${s.overdue}">${ctx.first ? 0 : s.overdue}</strong><span>Overdue</span></a>
      <a class="sum-cell" href="#/items?status=Under%20repair"><span class="sc-ic neutral">${icon('wrench', 16)}</span><strong data-count="${s.repair}">${ctx.first ? 0 : s.repair}</strong><span>Repairing</span></a>
    </div>
  </section>

  <a class="broke-btn" href="#/broke">
    <span class="broke-ic">${icon('zap', 22)}</span>
    <span class="broke-txt"><strong>Something broke?</strong><small>Warranty, bill and who to call — in one tap</small></span>
    ${icon('right', 20)}
  </a>

  <div class="quick">
    <button class="qbtn" data-q="add"><span>${icon('plus', 20)}</span>Add item</button>
    <button class="qbtn" data-q="lend"><span>${icon('send', 20)}</span>Lend</button>
    <button class="qbtn" data-q="return"><span>${icon('undo', 20)}</span>Record return</button>
    <button class="qbtn" data-q="service"><span>${icon('calClock', 20)}</span>Add service</button>
  </div>

  ${backupNudge()}
  ${installHint()}

  <section class="section">
    <div class="section-head">
      <h2>Needs attention</h2>
      ${att.length ? `<span class="count-badge ${urgent ? 'red' : ''}">${att.length}</span>` : ''}
    </div>
    ${!hasItems ? empty({ art: 'box', title: 'Add your first item', text: 'Start with something valuable — your phone, laptop or bike. It takes under 20 seconds.', action: `<button class="btn primary" data-q="add">${icon('plus', 18)}Add an item</button>` })
      : !att.length ? empty({ art: 'check', title: 'All clear', text: 'No overdue returns, expiring warranties or services due. We’ll check again every time you open the app.' })
      : `<div class="att-list">${att.map((a, i) => attRow(a, i)).join('')}</div>`}
  </section>
  <p class="foot-note">${icon('lock', 14)}Your data stays on this phone</p>`;

  if (ctx.first) countUp(view);

  view.querySelector('[data-backup]')?.addEventListener('click', async () => {
    const json = S.exportData();
    downloadFile(`lifeledger-backup-${today()}.json`, JSON.stringify(json), 'application/json');
    await S.setMeta('lastBackup', today());
    toast('Backup saved — keep the file somewhere safe (Drive, email to yourself)');
  });
  view.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
    ({ add: () => openItemForm(), lend: () => openLend(), return: pickReturn, service: () => openAddSchedule() })[b.dataset.q]();
  }));
  view.querySelectorAll('[data-att]').forEach((row) => {
    const a = att[Number(row.dataset.att)];
    row.querySelector('.att-main').addEventListener('click', () => go('item/' + a.itemId));
    row.querySelector('.att-act').addEventListener('click', () => {
      if (a.action === 'remind') openRemind(a.loanId);
      else if (a.action === 'done') openMarkDone(a.scheduleId);
      else if (a.action === 'repairDone') openRepairDone(a.repairId);
      else go('item/' + a.itemId);
    });
  });
}

function attRow(a, i) {
  const it = S.getItem(a.itemId);
  const [lab, ic] = ACTION_LABEL[a.action];
  return `<div class="att-row tone-${a.tone}" data-att="${i}" style="--i:${i}">
    <button class="att-main" aria-label="Open ${esc(it?.name || '')}">
      <span class="att-thumb">${thumb(it, 'sm')}<span class="att-dot"></span></span>
      <span class="att-text"><strong>${esc(a.title)}</strong><small>${esc(a.sub)}</small></span>
    </button>
    <button class="att-act ${a.action === 'open' ? 'ghost' : ''}">${icon(ic, 16)}<span>${lab}</span></button>
  </div>`;
}

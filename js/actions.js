// Flows shared across screens: lend, return, remind, repair, services, documents, dispose, quick add.
import * as S from './state.js';
import { openSheet, dialog, toast, success, confirm } from './ui/core.js';
import { icon } from './ui/icons.js';
import { field, chips, bindChips, setErr, clearErrs, val, photoField, bindPhoto, thumb } from './ui/components.js';
import { samplePack } from './sampleLocales.js';
import { esc, normPhone, fmtPhone, firstName, money, currencySymbol, currentRegion, phoneInputValue, waDigits } from './utils/format.js';
import { today, addDays, addMonths, fmtShort, fmtDate, fmtWeekday, daysFromToday, span } from './utils/dates.js';
import { addToCalendar } from './utils/media.js';
import { go } from './router.js';

/** Show a clear, friendly message for a blocked/invalid action, with a shortcut when useful. */
export async function handleError(e, root) {
  if (!e || !e.user) { console.error(e); toast('Something went wrong. Please try again.', { tone: 'error' }); return; }
  if (e.code === 'lent' || e.code === 'repair' || e.code === 'archived') {
    const buttons = [{ label: 'OK', value: false }];
    if (e.code === 'lent') buttons.push({ label: 'Mark returned', value: 'return', kind: 'primary' });
    if (e.code === 'repair') buttons.push({ label: 'Repair done', value: 'repair', kind: 'primary' });
    const titles = { lent: 'It’s lent out right now', repair: 'It’s under repair', archived: 'This item is archived' };
    const v = await dialog({ title: titles[e.code], message: e.message, iconName: 'info', tone: 'warn', buttons });
    if (v === 'return') openReturn(e.loanId);
    if (v === 'repair') openRepairDone(e.repairId);
    return;
  }
  if (root) toast(e.message, { tone: 'error' }); else toast(e.message, { tone: 'error' });
}

const itemOptions = (filter) => S.liveItems().filter(filter).sort((a, b) => a.name.localeCompare(b.name))
  .map((i) => `<option value="${i.id}">${esc(i.name)}${i.status !== 'Available' ? ` — ${esc(i.status)}` : ''}</option>`).join('');

function itemHeader(it) {
  return `<div class="sheet-item">${thumb(it, 'sm')}<div><strong>${esc(it.name)}</strong><span>${esc([it.brand, it.model].filter(Boolean).join(' · ') || it.category)}</span></div></div>`;
}

function busy(btn, on) { if (!btn) return; btn.disabled = on; btn.classList.toggle('loading', on); }

// ---------------- LEND ----------------
export function openLend(itemId = null) {
  if (itemId) {
    const it = S.getItem(itemId);
    const loan = S.activeLoanOf(itemId), rep = S.openRepairOf(itemId);
    if (loan) return handleError(new S.UserError(`${it.name} is with ${firstName(loan.borrowerName)}. Mark it returned first.`, { code: 'lent', loanId: loan.id }));
    if (rep) return handleError(new S.UserError(`${it.name} is at ${rep.serviceCentre || 'the service centre'}. Mark the repair done first.`, { code: 'repair', repairId: rep.id }));
  }
  const avail = S.liveItems().filter((i) => !S.activeLoanOf(i.id) && !S.openRepairOf(i.id));
  if (!itemId && !avail.length) {
    toast(S.liveItems().length ? 'Everything is already lent out or under repair.' : 'Add an item first, then you can lend it.', { tone: 'info' });
    return;
  }
  const people = S.borrowers().slice(0, 6);
  const it = itemId ? S.getItem(itemId) : null;
  const t = today();
  openSheet({
    title: 'Lend item',
    subtitle: 'Know who has it and when it comes back',
    body: `
      ${it ? itemHeader(it) : `<div class="field" data-field="itemId"><label for="f-itemId">Item</label><select name="itemId" id="f-itemId"><option value="">Choose an item…</option>${itemOptions((i) => !S.activeLoanOf(i.id) && !S.openRepairOf(i.id))}</select><p class="err"></p></div>`}
      ${field({ label: 'Borrower’s name', name: 'borrowerName', placeholder: `e.g. ${firstName(samplePack(S.regionCode()).people[1])}`, attrs: 'autocomplete="off" autocapitalize="words" list="borrower-list" enterkeyhint="next"' })}
      <datalist id="borrower-list">${S.borrowers().map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
      ${people.length ? `<div class="suggest"><span>Lent before:</span>${people.map((p, i) => `<button type="button" class="chip sm" data-person="${i}">${icon('user', 14)}${esc(p.name)}</button>`).join('')}</div>` : ''}
      ${field({ label: 'Phone', name: 'borrowerPhone', type: 'tel', prefix: currentRegion().dial ? '+' + currentRegion().dial : '', placeholder: currentRegion().phonePh, optional: true, attrs: 'inputmode="tel" autocomplete="off" maxlength="20"', hint: 'Used only to open WhatsApp reminders. For another country, start with + and its code.' })}
      <div class="field" data-field="expectedReturn">
        <label>Expected back</label>
        ${chips('due', [['3', '3 days'], ['7', '1 week'], ['14', '2 weeks'], ['custom', 'Custom']], '7')}
        <input type="date" name="expectedReturn" min="${t}" value="${addDays(t, 7)}" class="mt8" hidden>
        <p class="hint due-hint">Due back ${fmtWeekday(addDays(t, 7))}</p><p class="err"></p>
      </div>
      ${field({ label: 'Purpose', name: 'purpose', placeholder: 'e.g. Wall mounting TV', optional: true })}
      <div class="field"><label>Condition when lent</label>${chips('cond', ['Like new', 'Good', 'Fair', 'Has wear'], 'Good')}</div>
      <details class="more"><summary>${icon('camera', 18)}Add a condition photo<span class="opt">optional</span></summary>${photoField('Photo before lending', 'photo')}</details>`,
    footer: `<button class="btn primary block lg" data-submit>${icon('send', 18)}<span>Lend item</span></button>`,
    onMount({ el, close }) {
      const photo = bindPhoto(el, 'photo');
      const dateIn = el.querySelector('[name=expectedReturn]');
      const hint = el.querySelector('.due-hint');
      const submitLabel = el.querySelector('[data-submit] span');
      const nameIn = el.querySelector('[name=borrowerName]');
      const phoneIn = el.querySelector('[name=borrowerPhone]');
      const updHint = () => { hint.textContent = dateIn.value ? `Due back ${fmtWeekday(dateIn.value)} · ${span(Math.max(0, daysFromToday(dateIn.value)))}` : ''; };
      const get = bindChips(el, (name, v) => {
        if (name !== 'due') return;
        if (v === 'custom') { dateIn.hidden = false; dateIn.focus(); try { dateIn.showPicker && dateIn.showPicker(); } catch { /* not allowed */ } }
        else { dateIn.hidden = true; dateIn.value = addDays(today(), Number(v)); }
        updHint();
      });
      dateIn.addEventListener('change', updHint);
      updHint();
      nameIn.addEventListener('input', () => {
        submitLabel.textContent = nameIn.value.trim() ? `Lend to ${firstName(nameIn.value.trim())}` : 'Lend item';
        const known = S.borrowers().find((p) => p.name.toLowerCase() === nameIn.value.trim().toLowerCase());
        if (known && known.phone && !phoneIn.value) phoneIn.value = phoneInputValue(known.phone);
      });
      el.querySelectorAll('[data-person]').forEach((b) => b.addEventListener('click', () => {
        const p = people[Number(b.dataset.person)];
        nameIn.value = p.name;
        phoneIn.value = p.phone ? phoneInputValue(p.phone) : '';
        nameIn.dispatchEvent(new Event('input'));
      }));
      setTimeout(() => (it ? nameIn : el.querySelector('[name=itemId]'))?.focus(), 350);
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        const id = it ? it.id : val(el, 'itemId');
        if (!id) return setErr(el, 'itemId', 'Choose what you’re lending.');
        if (!val(el, 'borrowerName')) return setErr(el, 'borrowerName', 'Who is borrowing it?');
        const rawPhone = val(el, 'borrowerPhone');
        const phone = rawPhone ? normPhone(rawPhone) : '';
        if (rawPhone && !phone) return setErr(el, 'borrowerPhone', currentRegion().dial ? `Enter a valid ${currentRegion().name} mobile number, or start with + and the country code.` : 'Start with + and the country code, like +44 7700 900123.');
        if (!dateIn.value) return setErr(el, 'expectedReturn', 'Pick a return date.');
        if (dateIn.value < today()) return setErr(el, 'expectedReturn', 'Return date can’t be in the past.');
        const btn = ev.currentTarget; busy(btn, true);
        try {
          await S.lendItem(id, { borrowerName: val(el, 'borrowerName'), borrowerPhone: phone, expectedReturn: dateIn.value, purpose: val(el, 'purpose'), conditionBefore: get('cond'), photo: photo.get() });
          await close();
          success(`Lent to ${firstName(val(el, 'borrowerName'))}`, `Due back ${fmtShort(dateIn.value)}`);
        } catch (e) { busy(btn, false); handleError(e, el); }
      });
    },
  });
}

// ---------------- RETURN ----------------
export function openReturn(loanId) {
  const loan = S.data.loans.find((l) => l.id === loanId);
  if (!loan || loan.status !== 'active') return toast('That loan is already closed.', { tone: 'info' });
  const it = S.getItem(loan.itemId);
  const t = today();
  const late = -daysFromToday(loan.expectedReturn);
  openSheet({
    title: 'Mark returned',
    subtitle: `${it.name} · with ${loan.borrowerName} since ${fmtShort(loan.lentDate)}`,
    body: `
      ${late > 0 ? `<div class="note red">${icon('clock', 16)}${late} day${late > 1 ? 's' : ''} past the due date — this is noted in its history.</div>` : ''}
      <div class="field" data-field="actualReturn"><label>Returned on</label>
        ${chips('when', [['0', 'Today'], ['1', 'Yesterday'], ['custom', 'Other day']], '0')}
        <input type="date" name="actualReturn" value="${t}" max="${t}" min="${loan.lentDate}" class="mt8" hidden><p class="err"></p></div>
      <div class="field"><label>Condition now${loan.conditionBefore ? ` <span class="opt">was “${esc(loan.conditionBefore)}”</span>` : ''}</label>
        ${chips('cond', ['Same as before', 'Good', 'Fair', 'Damaged'], 'Same as before')}</div>
      ${field({ label: 'Damage or missing accessories', name: 'returnNotes', type: 'textarea', placeholder: 'e.g. One drill bit missing', optional: true })}
      <details class="more"><summary>${icon('camera', 18)}Add a photo<span class="opt">optional</span></summary>${photoField('Photo on return', 'photo')}</details>`,
    footer: `<button class="btn primary block lg" data-submit>${icon('check', 18)}Confirm return</button>`,
    onMount({ el, close }) {
      const photo = bindPhoto(el, 'photo');
      const dateIn = el.querySelector('[name=actualReturn]');
      const get = bindChips(el, (name, v) => {
        if (name !== 'when') return;
        if (v === 'custom') { dateIn.hidden = false; dateIn.focus(); }
        else { dateIn.hidden = true; dateIn.value = addDays(today(), -Number(v)) < loan.lentDate ? loan.lentDate : addDays(today(), -Number(v)); }
      });
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        if (!dateIn.value) return setErr(el, 'actualReturn', 'Pick the return date.');
        const c = get('cond');
        const btn = ev.currentTarget; busy(btn, true);
        try {
          await S.returnLoan(loanId, { actualReturn: dateIn.value, conditionAfter: c === 'Same as before' ? (loan.conditionBefore || 'Good') : c, returnNotes: val(el, 'returnNotes'), photo: photo.get() });
          await close();
          success('Returned', `${it.name} is back with you`);
        } catch (e) { busy(btn, false); handleError(e, el); }
      });
    },
  });
}

/** "Record return" quick action: pick which active loan. */
export function pickReturn() {
  const active = S.data.loans.filter((l) => l.status === 'active').sort((a, b) => a.expectedReturn.localeCompare(b.expectedReturn));
  if (!active.length) return toast('Nothing is lent out right now.', { tone: 'info' });
  if (active.length === 1) return openReturn(active[0].id);
  openSheet({
    title: 'Record a return', subtitle: 'What came back?',
    body: `<div class="pick-list">${active.map((l) => { const it = S.getItem(l.itemId); const st = S.loanState(l); return `<button class="row pick" data-loan="${l.id}">${thumb(it, 'sm')}<div class="row-main"><div class="row-title">${esc(it.name)}</div><div class="row-sub">With ${esc(l.borrowerName)} · <span class="tone-${st.key === 'overdue' ? 'red' : st.key === 'ok' ? 'muted' : 'amber'}">${dueText(l)}</span></div></div>${icon('right', 18)}</button>`; }).join('')}</div>`,
    onMount({ el, close }) {
      el.querySelectorAll('[data-loan]').forEach((b) => b.addEventListener('click', async () => { await close(); openReturn(b.dataset.loan); }));
    },
  });
}

export function dueText(l) {
  const d = daysFromToday(l.expectedReturn);
  if (d < 0) return `${-d} day${d === -1 ? '' : 's'} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `Due in ${d} days`;
}

// ---------------- REMIND ----------------
export function reminderText(l) {
  const it = S.getItem(l.itemId);
  const d = daysFromToday(l.expectedReturn);
  const name = firstName(l.borrowerName);
  const what = it ? it.name.replace(/\b(power )\b/i, '').trim() : 'item';
  const due = d < 0 ? `It was due back on ${fmtShort(l.expectedReturn)}.` : d === 0 ? 'It’s due back today.' : `It’s due back on ${fmtShort(l.expectedReturn)}.`;
  return `Hi ${name}, just a reminder about the ${what} you borrowed on ${fmtShort(l.lentDate)}. ${due} Please let me know when you can return it. Thanks!`;
}
export function openRemind(loanId) {
  const l = S.data.loans.find((x) => x.id === loanId);
  if (!l) return;
  const phone = normPhone(l.borrowerPhone);
  const canShare = !!navigator.share;
  openSheet({
    title: `Remind ${firstName(l.borrowerName)}`,
    subtitle: 'Edit the message, then send it yourself',
    body: `
      <div class="field"><label for="f-msg">Message</label><textarea id="f-msg" name="msg" rows="5">${esc(reminderText(l))}</textarea></div>
      <p class="hint">${icon('info', 14)} LifeLedger opens WhatsApp or your share sheet with this text. ${phone ? `It goes to ${esc(fmtPhone(phone))}.` : 'No number saved — you’ll choose the contact.'} We can’t see whether it was delivered.</p>`,
    footer: `<div class="btn-stack">
      <a class="btn primary block lg" data-wa target="_blank" rel="noopener">${icon('message', 18)}Open in WhatsApp</a>
      <div class="btn-row"><button class="btn secondary" data-copy>${icon('copy', 18)}Copy</button>${canShare ? `<button class="btn secondary" data-share>${icon('share', 18)}Share…</button>` : ''}</div></div>`,
    onMount({ el, close }) {
      const ta = el.querySelector('textarea');
      const wa = el.querySelector('[data-wa]');
      const upd = () => { wa.href = `https://wa.me/${phone ? waDigits(phone) : ''}?text=${encodeURIComponent(ta.value)}`; };
      ta.addEventListener('input', upd); upd();
      wa.addEventListener('click', () => { S.logReminder(l.id, 'WhatsApp').catch(() => {}); setTimeout(() => close(), 300); });
      el.querySelector('[data-copy]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); }
        toast('Message copied');
        S.logReminder(l.id, 'copied').catch(() => {});
      });
      el.querySelector('[data-share]')?.addEventListener('click', async () => {
        try { await navigator.share({ text: ta.value }); S.logReminder(l.id, 'shared').catch(() => {}); close(); } catch { /* user cancelled */ }
      });
    },
  });
}

// ---------------- LOAN: change due / cancel / menu ----------------
export function openChangeDue(loanId) {
  const l = S.data.loans.find((x) => x.id === loanId);
  if (!l) return;
  openSheet({
    title: 'Change return date', subtitle: `${S.getItem(l.itemId)?.name} · with ${l.borrowerName}`,
    body: `${field({ label: 'New expected return', name: 'due', type: 'date', value: l.expectedReturn, attrs: `min="${l.lentDate}"`, hint: 'Overdue loans stay open until you mark them returned.' })}
      <div class="chips">${[['-7', '1 week ago'], ['-1', 'Yesterday'], ['3', 'In 3 days'], ['7', 'In 1 week']].map(([d, lab]) => `<button type="button" class="chip" data-d="${d}">${lab}</button>`).join('')}</div>`,
    footer: '<button class="btn primary block lg" data-submit>Save date</button>',
    onMount({ el, close }) {
      const inp = el.querySelector('[name=due]');
      el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { const d = addDays(today(), Number(b.dataset.d)); inp.value = d < l.lentDate ? l.lentDate : d; }));
      el.querySelector('[data-submit]').addEventListener('click', async () => {
        try { await S.changeLoanDue(l.id, inp.value); await close(); toast(`Due date set to ${fmtShort(inp.value)}`); } catch (e) { handleError(e, el); }
      });
    },
  });
}
export function openCancelLoan(loanId) {
  const l = S.data.loans.find((x) => x.id === loanId);
  if (!l) return;
  openSheet({
    title: 'Cancel this loan?', subtitle: `${S.getItem(l.itemId)?.name} · ${l.borrowerName}`,
    body: `<p class="muted mb16">Use this when the item never actually left, or the loan was entered by mistake. It stays in history as cancelled.</p>
      ${chips('reason', ['Plans changed', 'Entered by mistake', 'Didn’t need it'], '')}
      ${field({ label: 'Reason', name: 'reason', type: 'textarea', placeholder: 'Why is it cancelled?' })}`,
    footer: '<button class="btn danger block lg" data-submit>Cancel loan</button>',
    onMount({ el, close }) {
      bindChips(el, (n, v) => { el.querySelector('[name=reason]').value = v; });
      el.querySelector('[data-submit]').addEventListener('click', async () => {
        clearErrs(el);
        if (!val(el, 'reason')) return setErr(el, 'reason', 'Add a short reason.');
        try { await S.cancelLoan(l.id, val(el, 'reason')); await close(); toast('Loan cancelled · item is available'); } catch (e) { handleError(e, el); }
      });
    },
  });
}
export function openLoanMenu(loanId) {
  const l = S.data.loans.find((x) => x.id === loanId);
  if (!l) return;
  const it = S.getItem(l.itemId);
  menu(`${it?.name} · ${l.borrowerName}`, [
    ['calPlus', 'Add return date to calendar', () => addToCalendar({ id: l.id, title: `${it?.name} due back from ${l.borrowerName}`, date: l.expectedReturn, description: `Lent on ${fmtDate(l.lentDate)}${l.purpose ? ' for ' + l.purpose : ''}.` })],
    ['calendar', 'Change return date', () => openChangeDue(l.id)],
    ['items', 'Open item', () => go('item/' + l.itemId)],
    ['x', 'Cancel loan', () => openCancelLoan(l.id), 'danger'],
  ]);
}

/** Simple action menu sheet. entries: [icon, label, fn, tone] */
export function menu(title, entries) {
  openSheet({
    title,
    body: `<div class="menu">${entries.map(([ic, lab, , tone], i) => `<button class="menu-row ${tone || ''}" data-i="${i}">${icon(ic, 20)}<span>${esc(lab)}</span></button>`).join('')}</div>`,
    onMount({ el, close }) {
      el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', async () => { await close(); entries[Number(b.dataset.i)][2](); }));
    },
  });
}

// ---------------- REPAIR ----------------
export function openRepair(itemId, { fromBroke = false } = {}) {
  const it = S.getItem(itemId);
  if (!it) return;
  const loan = S.activeLoanOf(itemId), rep = S.openRepairOf(itemId);
  if (loan) return handleError(new S.UserError(`${it.name} is with ${firstName(loan.borrowerName)}. Mark it returned first.`, { code: 'lent', loanId: loan.id }));
  if (rep) return handleError(new S.UserError(`${it.name} is already at ${rep.serviceCentre || 'the service centre'}. Mark the repair done first.`, { code: 'repair', repairId: rep.id }));
  if (it.archived) return handleError(new S.UserError(`${it.name} is marked ${it.status.toLowerCase()}. Restore it first.`, { code: 'archived' }));
  const w = S.warranty(it);
  const covered = w.state === 'active' || w.state === 'soon';
  openSheet({
    title: 'Send for repair',
    subtitle: fromBroke ? 'We’ll track it until it’s back' : '',
    body: `${itemHeader(it)}
      <div class="field" data-field="issue"><label for="f-issue">What’s wrong?</label>
        ${chips('quick', ['Not turning on', 'Strange noise', 'Physical damage', 'Not working properly'], '', { cls: 'mb8' })}
        <textarea name="issue" id="f-issue" rows="2" placeholder="Describe the problem"></textarea><p class="err"></p></div>
      ${field({ label: 'Service centre', name: 'serviceCentre', value: it.serviceCentreName || '', placeholder: 'e.g. Sharma Electronics' })}
      ${field({ label: 'Given on', name: 'reportedDate', type: 'date', value: today(), attrs: `max="${today()}"` })}
      <label class="switch-row"><span><strong>Warranty claim</strong><small>${covered ? `Under warranty till ${fmtDate(w.end)}` : w.state === 'expired' ? `Warranty ended ${fmtDate(w.end)}` : 'No warranty on record'}</small></span>
        <input type="checkbox" name="claim" class="switch" ${covered ? 'checked' : ''}></label>
      ${field({ label: 'Notes', name: 'notes', placeholder: 'Job card number, promised date…', optional: true })}`,
    footer: `<button class="btn primary block lg" data-submit>${icon('wrench', 18)}Send for repair</button>`,
    onMount({ el, close }) {
      const ta = el.querySelector('[name=issue]');
      bindChips(el, (n, v) => { ta.value = v; });
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        if (!ta.value.trim()) return setErr(el, 'issue', 'Describe what went wrong.');
        const btn = ev.currentTarget; busy(btn, true);
        try {
          await S.startRepair(it.id, { issue: ta.value, serviceCentre: val(el, 'serviceCentre'), reportedDate: val(el, 'reportedDate'), underWarrantyClaim: el.querySelector('[name=claim]').checked, notes: val(el, 'notes') });
          await close();
          await success('Sent for repair', val(el, 'serviceCentre') ? `At ${val(el, 'serviceCentre')}` : 'We’ll keep track of it');
          if (fromBroke) go('item/' + it.id);
        } catch (e) { busy(btn, false); handleError(e, el); }
      });
    },
  });
}

export function openRepairDone(repairId) {
  const r = S.data.repairs.find((x) => x.id === repairId);
  if (!r || r.status !== 'open') return toast('That repair is already closed.', { tone: 'info' });
  const it = S.getItem(r.itemId);
  openSheet({
    title: 'Repair done', subtitle: `${it.name} · ${r.issue}`,
    body: `${r.underWarrantyClaim === 'yes' ? `<div class="note green">${icon('shieldCheck', 16)}Warranty claim — enter ${money(0)} if it was free.</div>` : ''}
      ${field({ label: 'Total cost', name: 'cost', type: 'number', prefix: currencySymbol(), placeholder: '0', attrs: 'inputmode="decimal" min="0"' })}
      ${field({ label: 'Collected on', name: 'completedDate', type: 'date', value: today(), attrs: `min="${r.reportedDate}" max="${today()}"` })}
      ${field({ label: 'Parts replaced', name: 'partsReplaced', placeholder: 'e.g. Jar coupler', optional: true })}
      ${field({ label: 'Notes', name: 'notes', optional: true, placeholder: 'Service warranty, bill no…' })}`,
    footer: `<button class="btn primary block lg" data-submit>${icon('check', 18)}Mark repair done</button>`,
    onMount({ el, close }) {
      setTimeout(() => el.querySelector('[name=cost]').focus(), 350);
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        const cost = val(el, 'cost');
        if (cost === '' || isNaN(Number(cost)) || Number(cost) < 0) return setErr(el, 'cost', `Enter the cost (${money(0)} if free).`);
        const btn = ev.currentTarget; busy(btn, true);
        try {
          await S.completeRepair(r.id, { cost, completedDate: val(el, 'completedDate'), partsReplaced: val(el, 'partsReplaced'), notes: val(el, 'notes') });
          await close();
          success('Repair done', `${it.name} is back${Number(cost) ? ` · ${money(cost)} added to its cost` : ''}`);
        } catch (e) { busy(btn, false); handleError(e, el); }
      });
    },
  });
}

// ---------------- SERVICES & RENEWALS ----------------
const SERVICE_TITLES = ['AC service', 'RO filter change', 'Washing machine service', 'Bike service', 'Car service', 'Chimney cleaning'];
const RENEWAL_TITLES = ['Vehicle insurance', 'PUC certificate', 'Extended warranty', 'Home insurance', 'AMC renewal'];

export function openAddSchedule(itemId = null) {
  if (!S.liveItems().length) return toast('Add an item first, then schedule its service.', { tone: 'info' });
  const it = itemId ? S.getItem(itemId) : null;
  openSheet({
    title: 'Add service or renewal', subtitle: 'Recurring care and expiring papers',
    body: `
      ${it ? itemHeader(it) : `<div class="field" data-field="itemId"><label for="f-itemId">For item</label><select name="itemId" id="f-itemId"><option value="">Choose an item…</option>${itemOptions(() => true)}</select><p class="err"></p></div>`}
      <div class="segmented" data-chips="type"><button type="button" class="chip on" data-val="service">${icon('wrench', 16)}Service</button><button type="button" class="chip" data-val="renewal">${icon('shield', 16)}Renewal</button></div>
      <div class="field" data-field="title"><label for="f-title">What is it?</label>
        <div class="title-sugg">${chips('sugg', SERVICE_TITLES, '', { cls: 'mb8' })}</div>
        <input name="title" id="f-title" placeholder="e.g. AC service"><p class="err"></p></div>
      <div class="field"><label>Repeats every</label>${chips('interval', [['1', '1 month'], ['3', '3 months'], ['6', '6 months'], ['12', '1 year'], ['0', 'Once']], '6')}</div>
      ${field({ label: 'Next due', name: 'nextDue', type: 'date', value: addMonths(today(), 6) })}
      ${field({ label: 'Provider', name: 'provider', placeholder: 'e.g. Voltas Service, ICICI Lombard', optional: true })}
      <div class="policy" hidden>${field({ label: 'Policy / certificate no.', name: 'policyNo', optional: true })}</div>
      ${field({ label: 'Notes', name: 'notes', optional: true })}`,
    footer: `<button class="btn primary block lg" data-submit>${icon('plus', 18)}Add to schedule</button>`,
    onMount({ el, close }) {
      const titleIn = el.querySelector('[name=title]');
      const due = el.querySelector('[name=nextDue]');
      let dueTouched = false;
      due.addEventListener('change', () => { dueTouched = true; });
      const get = bindChips(el, (name, v) => {
        if (name === 'sugg') titleIn.value = v;
        if (name === 'type') {
          el.querySelector('.title-sugg').innerHTML = chips('sugg', v === 'renewal' ? RENEWAL_TITLES : SERVICE_TITLES, '', { cls: 'mb8' });
          bindChips(el.querySelector('.title-sugg'), (n, x) => { titleIn.value = x; });
          el.querySelector('.policy').hidden = v !== 'renewal';
        }
        if (name === 'interval' && !dueTouched) due.value = addMonths(today(), Number(v) || 1);
      });
      el.querySelector('[data-submit]').addEventListener('click', async () => {
        clearErrs(el);
        const id = it ? it.id : val(el, 'itemId');
        if (!id) return setErr(el, 'itemId', 'Choose the item.');
        if (!titleIn.value.trim()) return setErr(el, 'title', 'Give it a name.');
        if (!due.value) return setErr(el, 'nextDue', 'Pick the next due date.');
        try {
          await S.addSchedule({ itemId: id, type: get('type'), title: titleIn.value, intervalMonths: get('interval'), nextDue: due.value, provider: val(el, 'provider'), policyNo: val(el, 'policyNo'), notes: val(el, 'notes') });
          await close();
          toast(`${titleIn.value.trim()} scheduled for ${fmtShort(due.value)}`);
        } catch (e) { handleError(e, el); }
      });
    },
  });
}

export function openMarkDone(scheduleId) {
  const s = S.data.schedules.find((x) => x.id === scheduleId);
  if (!s) return;
  const it = S.getItem(s.itemId);
  const renewal = s.type === 'renewal';
  openSheet({
    title: renewal ? 'Mark renewed' : 'Mark service done', subtitle: `${s.title} · ${it?.name}`,
    body: `${field({ label: renewal ? 'Renewed on' : 'Done on', name: 'doneDate', type: 'date', value: today(), attrs: `max="${today()}"` })}
      ${field({ label: 'Cost', name: 'cost', type: 'number', prefix: currencySymbol(), placeholder: '0', optional: true, attrs: 'inputmode="decimal" min="0"' })}
      ${field({ label: 'Notes', name: 'notes', optional: true, placeholder: renewal ? 'New policy number…' : 'What was done…' })}
      <div class="next-due note">${icon('calendar', 16)}<span></span></div>`,
    footer: `<button class="btn primary block lg" data-submit>${icon('check', 18)}${renewal ? 'Mark renewed' : 'Mark done'}</button>`,
    onMount({ el, close }) {
      const d = el.querySelector('[name=doneDate]');
      const nd = el.querySelector('.next-due span');
      const upd = () => { nd.textContent = s.intervalMonths ? `Next due ${fmtDate(addMonths(d.value || today(), s.intervalMonths))} (every ${s.intervalMonths === 12 ? 'year' : s.intervalMonths + ' month' + (s.intervalMonths > 1 ? 's' : '')})` : 'One-time — this will be closed.'; };
      d.addEventListener('change', upd); upd();
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        if (!d.value) return setErr(el, 'doneDate', 'Pick a date.');
        const c = val(el, 'cost');
        if (c && (isNaN(Number(c)) || Number(c) < 0)) return setErr(el, 'cost', 'Enter a valid amount.');
        const btn = ev.currentTarget; busy(btn, true);
        try {
          const next = await S.markScheduleDone(s.id, { doneDate: d.value, cost: c, notes: val(el, 'notes') });
          await close();
          success(renewal ? 'Renewed' : 'Service logged', next ? `Next due ${fmtShort(next)}` : '');
        } catch (e) { busy(btn, false); handleError(e, el); }
      });
    },
  });
}

export function openScheduleMenu(scheduleId) {
  const s = S.data.schedules.find((x) => x.id === scheduleId);
  if (!s) return;
  const it = S.getItem(s.itemId);
  menu(`${s.title} · ${it?.name}`, [
    ['check', s.type === 'renewal' ? 'Mark renewed' : 'Mark done', () => openMarkDone(s.id)],
    ['calPlus', 'Add to calendar', () => s.nextDue && addToCalendar({ id: s.id, title: `${s.title} – ${it?.name}`, date: s.nextDue, description: [s.provider, s.policyNo && 'Policy ' + s.policyNo].filter(Boolean).join(' · ') })],
    ['items', 'Open item', () => go('item/' + s.itemId)],
    ['trash', 'Stop tracking', async () => { if (await confirm({ title: `Stop tracking ${s.title}?`, message: 'Past service logs and costs stay in history.', confirmLabel: 'Stop tracking', danger: true })) { await S.deleteSchedule(s.id); toast('Removed from schedule'); } }, 'danger'],
  ]);
}

// ---------------- DOCUMENTS ----------------
export function openAddDocument(itemId) {
  const it = S.getItem(itemId);
  openSheet({
    title: 'Add document', subtitle: it?.name,
    body: `<div class="field"><label>Type</label>${chips('type', S.docTypesFor(S.regionCode()), 'Bill')}</div>
      ${photoField('Photo', 'image', null, { optional: false })}
      <div class="grid2">${field({ label: 'Issue date', name: 'issueDate', type: 'date', value: today() })}${field({ label: 'Expiry date', name: 'expiryDate', type: 'date', optional: true })}</div>
      ${field({ label: 'Notes', name: 'notes', optional: true, placeholder: 'Policy no, invoice no…' })}`,
    footer: `<button class="btn primary block lg" data-submit>${icon('file', 18)}Save document</button>`,
    onMount({ el, close }) {
      const photo = bindPhoto(el, 'image');
      const get = bindChips(el);
      el.querySelector('[data-submit]').addEventListener('click', async () => {
        clearErrs(el);
        if (!photo.get() && !val(el, 'notes')) return setErr(el, 'notes', 'Add a photo or a note.');
        if (val(el, 'expiryDate') && val(el, 'expiryDate') < val(el, 'issueDate')) return setErr(el, 'expiryDate', 'Expiry is before the issue date.');
        try {
          await S.addDocument({ itemId, type: get('type'), image: photo.get(), issueDate: val(el, 'issueDate'), expiryDate: val(el, 'expiryDate'), notes: val(el, 'notes') });
          await close();
          toast(`${get('type')} saved`);
        } catch (e) { handleError(e, el); }
      });
    },
  });
}

// ---------------- SOLD / DISPOSED ----------------
export function openDispose(itemId) {
  const it = S.getItem(itemId);
  const loan = S.activeLoanOf(itemId), rep = S.openRepairOf(itemId);
  if (loan) return handleError(new S.UserError(`${it.name} is with ${firstName(loan.borrowerName)}. Mark it returned first.`, { code: 'lent', loanId: loan.id }));
  if (rep) return handleError(new S.UserError(`${it.name} is at ${rep.serviceCentre || 'the service centre'}. Mark the repair done first.`, { code: 'repair', repairId: rep.id }));
  openSheet({
    title: 'Sold or disposed', subtitle: it.name,
    body: `<div class="segmented" data-chips="status"><button type="button" class="chip on" data-val="Sold">${icon('tag', 16)}Sold</button><button type="button" class="chip" data-val="Disposed">${icon('trash', 16)}Disposed</button></div>
      ${field({ label: 'Date', name: 'date', type: 'date', value: today(), attrs: `max="${today()}"` })}
      <div class="sold-amt">${field({ label: 'Sold for', name: 'amount', type: 'number', prefix: currencySymbol(), optional: true, attrs: 'inputmode="decimal" min="0"' })}</div>
      ${field({ label: 'Notes', name: 'notes', optional: true, placeholder: 'Sold on OLX, exchanged at store…' })}
      <p class="hint">${icon('archive', 14)} It moves to the archive. Its bills, repairs and history are kept.</p>`,
    footer: '<button class="btn primary block lg" data-submit>Confirm</button>',
    onMount({ el, close }) {
      const get = bindChips(el, (n, v) => { el.querySelector('.sold-amt').hidden = v !== 'Sold'; });
      el.querySelector('[data-submit]').addEventListener('click', async () => {
        try {
          const st = get('status');
          await S.disposeItem(itemId, { status: st, date: val(el, 'date'), amount: val(el, 'amount'), notes: val(el, 'notes') });
          await close();
          toast(`Marked ${st.toLowerCase()} · moved to archive`);
        } catch (e) { handleError(e, el); }
      });
    },
  });
}

// ---------------- QUICK ADD (FAB) ----------------
export function openQuickAdd(openItemForm) {
  openSheet({
    title: 'Quick add',
    body: `<div class="quick-grid">
      <button class="qa" data-a="item"><span class="qa-ic">${icon('plus', 22)}</span><strong>Add item</strong><small>Under 20 seconds</small></button>
      <button class="qa" data-a="lend"><span class="qa-ic">${icon('send', 22)}</span><strong>Lend</strong><small>Who has it, till when</small></button>
      <button class="qa" data-a="service"><span class="qa-ic">${icon('calClock', 22)}</span><strong>Add service</strong><small>Or a renewal</small></button>
      <button class="qa danger" data-a="broke"><span class="qa-ic">${icon('zap', 22)}</span><strong>Something broke</strong><small>Warranty + who to call</small></button>
    </div>`,
    onMount({ el, close }) {
      el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
        await close();
        ({ item: () => openItemForm(), lend: () => openLend(), service: () => openAddSchedule(), broke: () => go('broke') })[b.dataset.a]();
      }));
    },
  });
}

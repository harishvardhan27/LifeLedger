// Domain logic: every possession rule is enforced here, inside single IndexedDB transactions.
import * as db from './db.js';
import { today, addMonths, daysFromToday, diffDays, fmtShort, isValid } from './utils/dates.js';
import { uid, money, firstName, setRegion, legacyPhone } from './utils/format.js';
import { regionByCode, validCurrency, guessRegion } from './utils/region.js';

export const CATEGORIES = ['Electronics', 'Home appliances', 'Furniture', 'Vehicles', 'Personal accessories', 'Tools & equipment', 'Sports', 'Other'];
export const STATUSES = ['Available', 'Lent out', 'Under repair', 'In storage', 'Sold', 'Disposed'];
export const DOC_TYPES = ['Bill', 'Warranty card', 'Insurance', 'Manual', 'Service receipt', 'Registration', 'Inspection', 'RC', 'PUC'];
/** Document types offered when adding one: India uses RC/PUC, elsewhere Registration/Inspection. */
export const docTypesFor = (region) => DOC_TYPES.filter((d) => (region === 'IN' ? !['Registration', 'Inspection'].includes(d) : !['RC', 'PUC'].includes(d)));

export const data = { items: [], documents: [], loans: [], repairs: [], schedules: [], scheduleLogs: [], activity: [], meta: {} };

const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

export class UserError extends Error {
  constructor(message, extra = {}) { super(message); this.user = true; Object.assign(this, extra); }
}

export async function load() {
  let all = await db.readAll();
  if (!(all.meta || []).some((m) => m.key === 'phoneE164' && m.value)) { await migratePhones(); all = await db.readAll(); }
  for (const s of db.DATA_STORES) data[s] = all[s] || [];
  data.meta = Object.fromEntries((all.meta || []).map((m) => [m.key, m.value]));
  applyRegion();
}

/** v1.2: phone numbers are stored with their country code (+91…). Older data was Indian 10-digit only. */
function migratePhones() {
  return db.tx(['loans', 'meta'], 'readwrite', async (t) => {
    for (const l of await t.all('loans')) {
      const p = legacyPhone(l.borrowerPhone);
      if (p !== l.borrowerPhone) await t.put('loans', { ...l, borrowerPhone: p });
    }
    await t.put('meta', { key: 'phoneE164', value: true });
  });
}

// ---------- country & currency ----------
/** Country code in use. People who used LifeLedger before v1.2 keep India. */
export const regionCode = () => meta('region', meta('onboarded', false) ? 'IN' : guessRegion());
export const currencyCode = () => meta('currency', regionByCode(regionCode())?.currency || 'INR');
function applyRegion() {
  setRegion(regionCode(), currencyCode());
  if (typeof document !== 'undefined') document.documentElement.lang = regionByCode(regionCode())?.locale || 'en';
}
/** Save the country and currency; everything re-renders with the new formats. */
export async function setRegionPrefs(region, currency) {
  if (!regionByCode(region)) throw new UserError('Pick a country from the list.');
  const cur = validCurrency(currency) ? currency : regionByCode(region).currency;
  await db.tx(['meta'], 'readwrite', async (t) => {
    await t.put('meta', { key: 'region', value: region });
    await t.put('meta', { key: 'currency', value: cur });
  });
  data.meta.region = region; data.meta.currency = cur;
  applyRegion();
  emit();
}
async function commit() { await load(); emit(); }
async function run(stores, fn) { const r = await db.tx(stores, 'readwrite', fn); await commit(); return r; }

export const meta = (k, d) => (data.meta[k] === undefined ? d : data.meta[k]);
export async function setMeta(k, v, { silent = false } = {}) {
  await db.tx(['meta'], 'readwrite', (t) => t.put('meta', { key: k, value: v }));
  data.meta[k] = v;
  if (!silent) emit();
}
export const reminderWindow = () => Number(meta('reminderWindow', 30)) || 30;

// ---------- lookups ----------
export const getItem = (id) => data.items.find((i) => i.id === id);
export const activeLoanOf = (id) => data.loans.find((l) => l.itemId === id && l.status === 'active');
export const openRepairOf = (id) => data.repairs.find((r) => r.itemId === id && r.status === 'open');
export const docsOf = (id) => data.documents.filter((d) => d.itemId === id).sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
export const billOf = (id) => docsOf(id).find((d) => d.type === 'Bill' && d.image);
export const loansOf = (id) => data.loans.filter((l) => l.itemId === id).sort((a, b) => b.lentDate.localeCompare(a.lentDate));
export const repairsOf = (id) => data.repairs.filter((r) => r.itemId === id).sort((a, b) => b.reportedDate.localeCompare(a.reportedDate));
export const schedulesOf = (id) => data.schedules.filter((s) => s.itemId === id);
export const logsOf = (sid) => data.scheduleLogs.filter((l) => l.scheduleId === sid).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
export const logsOfItem = (id) => data.scheduleLogs.filter((l) => l.itemId === id);
export const activityOf = (id) => data.activity.filter((a) => a.itemId === id).sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
export const liveItems = () => data.items.filter((i) => !i.archived);
export const isSample = () => !!meta('sample', false);

/** Previous borrowers, most recent first, with their last known phone. */
export function borrowers() {
  const map = new Map();
  [...data.loans].sort((a, b) => b.lentDate.localeCompare(a.lentDate)).forEach((l) => {
    const k = l.borrowerName.trim().toLowerCase();
    if (!map.has(k)) map.set(k, { name: l.borrowerName.trim(), phone: l.borrowerPhone || '' });
    else if (!map.get(k).phone && l.borrowerPhone) map.get(k).phone = l.borrowerPhone;
  });
  return [...map.values()];
}

// ---------- derived ----------
export function warranty(item) {
  if (!item) return { state: 'none' };
  const std = item.warrantyEnd || null;
  const ext = item.extendedWarrantyEnd || null;
  const end = [std, ext].filter(Boolean).sort().pop();
  if (!end) return { state: 'none' };
  const left = daysFromToday(end);
  const start = item.purchaseDate;
  const total = start ? Math.max(1, diffDays(end, start)) : null;
  const extended = !!(ext && end === ext && (!std || ext > std));
  const state = left < 0 ? 'expired' : left <= 30 ? 'soon' : 'active';
  const pct = total ? Math.max(0, Math.min(1, left / total)) : left >= 0 ? 1 : 0;
  return { state, end, left, pct, extended };
}

export function costOfOwnership(id) {
  const it = getItem(id);
  const purchase = Number(it?.price) || 0;
  const repairs = repairsOf(id).reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const services = logsOfItem(id).reduce((s, l) => s + (Number(l.cost) || 0), 0);
  return { purchase, repairs, services, total: purchase + repairs + services };
}

export function loanState(l) {
  if (l.status !== 'active') return { key: l.status, days: null };
  const d = daysFromToday(l.expectedReturn);
  if (d < 0) return { key: 'overdue', days: d };
  if (d === 0) return { key: 'today', days: 0 };
  if (d <= 3) return { key: 'soon', days: d };
  return { key: 'ok', days: d };
}

export function stats() {
  const live = liveItems();
  const active = data.loans.filter((l) => l.status === 'active');
  return {
    owned: live.length,
    value: live.reduce((s, i) => s + (Number(i.price) || 0), 0),
    activeWarranties: live.filter((i) => { const w = warranty(i); return w.state === 'active' || w.state === 'soon'; }).length,
    lent: active.length,
    overdue: active.filter((l) => daysFromToday(l.expectedReturn) < 0).length,
    repair: data.repairs.filter((r) => r.status === 'open').length,
  };
}

/**
 * Needs-attention list, recalculated on every open/focus.
 * Priority: overdue returns → due today → warranties expiring → services/renewals → open repairs.
 */
export function attention() {
  const win = reminderWindow();
  const out = [];
  for (const l of data.loans.filter((x) => x.status === 'active')) {
    const it = getItem(l.itemId); if (!it) continue;
    const d = daysFromToday(l.expectedReturn);
    if (d < 0) out.push({ key: 'l' + l.id, group: 0, tone: 'red', kind: 'loan', loanId: l.id, itemId: it.id, icon: 'arrowLR', title: it.name, sub: `${-d} day${d === -1 ? '' : 's'} overdue · with ${firstName(l.borrowerName)}`, sort: l.expectedReturn, action: 'remind' });
    else if (d === 0) out.push({ key: 'l' + l.id, group: 1, tone: 'amber', kind: 'loan', loanId: l.id, itemId: it.id, icon: 'arrowLR', title: it.name, sub: `Due back today · with ${firstName(l.borrowerName)}`, sort: l.expectedReturn, action: 'remind' });
    else if (d <= 3) out.push({ key: 'l' + l.id, group: 1.5, tone: 'amber', kind: 'loan', loanId: l.id, itemId: it.id, icon: 'arrowLR', title: it.name, sub: `Due back in ${d} day${d > 1 ? 's' : ''} · with ${firstName(l.borrowerName)}`, sort: l.expectedReturn, action: 'remind' });
  }
  for (const s of data.schedules) {
    if (!s.nextDue) continue;
    const it = getItem(s.itemId); if (!it || it.archived) continue;
    const d = daysFromToday(s.nextDue);
    if (d > win) continue;
    const renewal = s.type === 'renewal';
    let sub;
    if (d < 0) sub = renewal ? `Expired ${-d} day${d === -1 ? '' : 's'} ago` : `Overdue by ${-d} day${d === -1 ? '' : 's'}`;
    else if (d === 0) sub = renewal ? 'Expires today' : 'Due today';
    else sub = `${renewal ? 'Renew' : 'Due'} in ${d} day${d > 1 ? 's' : ''} · ${fmtShort(s.nextDue)}`;
    sub += ` · ${it.name}`;
    out.push({ key: 's' + s.id, group: d === 0 ? 1 : 3, tone: d < 0 ? 'red' : d <= 7 ? 'amber' : 'neutral', kind: 'schedule', scheduleId: s.id, itemId: it.id, icon: renewal ? 'shield' : 'wrench', title: s.title, sub, sort: s.nextDue, action: 'done' });
  }
  for (const it of liveItems()) {
    const w = warranty(it);
    if (w.state === 'none' || w.left < 0 || w.left > win) continue;
    out.push({ key: 'w' + it.id, group: w.left === 0 ? 1 : 2, tone: w.left <= 14 ? 'red' : 'amber', kind: 'warranty', itemId: it.id, icon: 'shield', title: it.name, sub: w.left === 0 ? `${w.extended ? 'Extended warranty' : 'Warranty'} ends today` : `Warranty ends in ${w.left} day${w.left > 1 ? 's' : ''} · ${fmtShort(w.end)}`, sort: w.end, action: 'open' });
  }
  for (const r of data.repairs.filter((x) => x.status === 'open')) {
    const it = getItem(r.itemId); if (!it) continue;
    const d = -daysFromToday(r.reportedDate);
    out.push({ key: 'r' + r.id, group: 4, tone: 'neutral', kind: 'repair', repairId: r.id, itemId: it.id, icon: 'wrench', title: it.name, sub: `Under repair at ${r.serviceCentre || 'service centre'} · ${d === 0 ? 'since today' : `${d} day${d > 1 ? 's' : ''}`}`, sort: r.reportedDate, action: 'repairDone' });
  }
  return out.sort((a, b) => a.group - b.group || a.sort.localeCompare(b.sort));
}

// ---------- write helpers ----------
let seq = 0;
const act = (itemId, type, text, date = today()) => ({ id: uid(), itemId, type, text, date, ts: Date.now() + seq++ });

async function assertFree(t, it) {
  if (it.archived) throw new UserError(`${it.name} is marked ${String(it.status).toLowerCase()}. Restore it first.`, { code: 'archived', itemId: it.id });
  const loan = (await t.all('loans')).find((l) => l.itemId === it.id && l.status === 'active');
  if (loan) throw new UserError(`${it.name} is with ${firstName(loan.borrowerName)}. Mark it returned first.`, { code: 'lent', loanId: loan.id, itemId: it.id });
  const rep = (await t.all('repairs')).find((r) => r.itemId === it.id && r.status === 'open');
  if (rep) throw new UserError(`${it.name} is at ${rep.serviceCentre || 'the service centre'}. Mark the repair done first.`, { code: 'repair', repairId: rep.id, itemId: it.id });
}
const need = (cond, msg) => { if (!cond) throw new UserError(msg); };
const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

// ---------- items ----------
const EDITABLE = [
  ['name', 'name'], ['category', 'category'], ['brand', 'brand'], ['model', 'model'], ['serialNo', 'serial no'],
  ['purchaseDate', 'purchase date'], ['price', 'price'], ['seller', 'seller'], ['gstNo', 'tax number'],
  ['warrantyMonths', 'warranty'], ['extendedWarrantyEnd', 'extended warranty'], ['location', 'location'],
  ['serviceCentreName', 'service centre'], ['serviceCentrePhone', 'service phone'], ['photo', 'photo'], ['notes', 'notes'],
];

function normalizeItem(f) {
  const out = {};
  for (const [k] of EDITABLE) out[k] = typeof f[k] === 'string' ? f[k].trim() : f[k] ?? '';
  out.price = num(out.price);
  out.warrantyMonths = num(out.warrantyMonths);
  out.gstNo = (out.gstNo || '').toUpperCase();
  out.photo = f.photo || null;
  out.warrantyEnd = out.purchaseDate && out.warrantyMonths ? addMonths(out.purchaseDate, out.warrantyMonths) : null;
  out.extendedWarrantyEnd = isValid(out.extendedWarrantyEnd) ? out.extendedWarrantyEnd : null;
  return out;
}

export function saveItem(input, { billImage = null } = {}) {
  need(input.name && input.name.trim(), 'Give the item a name.');
  need(CATEGORIES.includes(input.category), 'Pick a category.');
  const clean = normalizeItem(input);
  return run(['items', 'documents', 'activity'], async (t) => {
    const now = Date.now();
    let rec;
    if (input.id) {
      const old = await t.get('items', input.id);
      need(old, 'That item no longer exists.');
      rec = { ...old, ...clean, updatedAt: now };
      const changed = EDITABLE.filter(([k]) => String(old[k] ?? '') !== String(rec[k] ?? '')).map(([, l]) => l);
      if (['Available', 'In storage'].includes(old.status) && ['Available', 'In storage'].includes(input.status) && input.status !== old.status) {
        rec.status = input.status;
        await t.put('activity', act(rec.id, 'status', input.status === 'In storage' ? 'Moved to storage' : 'Taken out of storage'));
      }
      if (changed.length) await t.put('activity', act(rec.id, 'edit', `Details updated: ${changed.slice(0, 4).join(', ')}${changed.length > 4 ? '…' : ''}`));
    } else {
      rec = { ...clean, id: uid(), status: input.status === 'In storage' ? 'In storage' : 'Available', holder: null, archived: false, createdAt: now, updatedAt: now };
      if (rec.purchaseDate) await t.put('activity', act(rec.id, 'purchase', `Bought${rec.seller ? ` from ${rec.seller}` : ''}${rec.price ? ` for ${money(rec.price)}` : ''}`, rec.purchaseDate));
      await t.put('activity', act(rec.id, 'add', 'Added to LifeLedger'));
    }
    await t.put('items', rec);
    if (billImage) {
      await t.put('documents', { id: uid(), itemId: rec.id, type: 'Bill', image: billImage, issueDate: rec.purchaseDate || today(), expiryDate: null, notes: rec.seller ? `From ${rec.seller}` : '', createdAt: now });
      await t.put('activity', act(rec.id, 'doc', 'Bill photo saved'));
    }
    return rec.id;
  });
}

export function disposeItem(itemId, { status, date, amount, notes }) {
  need(['Sold', 'Disposed'].includes(status), 'Choose sold or disposed.');
  return run(['items', 'loans', 'repairs', 'activity'], async (t) => {
    const it = await t.get('items', itemId);
    need(it, 'That item no longer exists.');
    await assertFree(t, it);
    const d = date || today();
    await t.put('items', { ...it, status, archived: true, holder: null, disposedDate: d, saleAmount: status === 'Sold' ? num(amount) : null, disposeNotes: notes || '', updatedAt: Date.now() });
    await t.put('activity', act(itemId, 'dispose', status === 'Sold' ? `Sold${num(amount) ? ` for ${money(amount)}` : ''}${notes ? ` · ${notes}` : ''}` : `Disposed${notes ? ` · ${notes}` : ''}`, d));
  });
}
export function restoreItem(itemId) {
  return run(['items', 'activity'], async (t) => {
    const it = await t.get('items', itemId);
    need(it, 'That item no longer exists.');
    await t.put('items', { ...it, status: 'Available', archived: false, holder: null, updatedAt: Date.now() });
    await t.put('activity', act(itemId, 'status', `Restored from ${String(it.status).toLowerCase()}`));
  });
}

// ---------- lending ----------
export function lendItem(itemId, f) {
  need(f.borrowerName && f.borrowerName.trim(), 'Add the borrower’s name.');
  need(isValid(f.expectedReturn), 'Choose when it should come back.');
  const lentDate = f.lentDate || today();
  need(f.expectedReturn >= lentDate, 'Return date can’t be before today.');
  return run(['items', 'loans', 'repairs', 'activity'], async (t) => {
    const it = await t.get('items', itemId);
    need(it, 'Choose an item to lend.');
    await assertFree(t, it);
    const loan = {
      id: uid(), itemId, borrowerName: f.borrowerName.trim(), borrowerPhone: f.borrowerPhone || '', lentDate, expectedReturn: f.expectedReturn,
      actualReturn: null, purpose: f.purpose || '', conditionBefore: f.conditionBefore || '', conditionAfter: '', photoBefore: f.photo || null,
      photoAfter: null, notes: '', status: 'active', cancelReason: '', createdAt: Date.now(),
    };
    await t.put('loans', loan);
    await t.put('items', { ...it, status: 'Lent out', holder: loan.borrowerName, updatedAt: Date.now() });
    await t.put('activity', act(itemId, 'lend', `Lent to ${loan.borrowerName} · due back ${fmtShort(loan.expectedReturn)}${loan.purpose ? ` · for ${loan.purpose}` : ''}`, lentDate));
    return loan.id;
  });
}

async function closeLoan(t, loanId) {
  const loan = await t.get('loans', loanId);
  need(loan && loan.status === 'active', 'This loan is already closed.');
  const it = await t.get('items', loan.itemId);
  if (it && it.status === 'Lent out') await t.put('items', { ...it, status: 'Available', holder: null, updatedAt: Date.now() });
  return loan;
}

export function returnLoan(loanId, f) {
  return run(['items', 'loans', 'activity'], async (t) => {
    const loan = await closeLoan(t, loanId);
    const ret = f.actualReturn || today();
    need(ret >= loan.lentDate, 'Return date can’t be before the day it was lent.');
    need(ret <= today(), 'Return date can’t be in the future.');
    Object.assign(loan, { status: 'returned', actualReturn: ret, conditionAfter: f.conditionAfter || '', returnNotes: f.returnNotes || '', photoAfter: f.photo || null });
    await t.put('loans', loan);
    const late = diffDays(ret, loan.expectedReturn);
    await t.put('activity', act(loan.itemId, 'return', `Returned by ${loan.borrowerName}${loan.conditionAfter ? ` · ${loan.conditionAfter.toLowerCase()}` : ''}${late > 0 ? ` · ${late} day${late > 1 ? 's' : ''} late` : ''}${f.returnNotes ? ` · ${f.returnNotes}` : ''}`, ret));
  });
}

export function cancelLoan(loanId, reason) {
  need(reason && reason.trim(), 'Add a short reason.');
  return run(['items', 'loans', 'activity'], async (t) => {
    const loan = await closeLoan(t, loanId);
    Object.assign(loan, { status: 'cancelled', cancelReason: reason.trim() });
    await t.put('loans', loan);
    await t.put('activity', act(loan.itemId, 'cancel', `Loan to ${loan.borrowerName} cancelled · ${reason.trim()}`));
  });
}

export function changeLoanDue(loanId, date) {
  need(isValid(date), 'Pick a date.');
  return run(['loans', 'activity'], async (t) => {
    const loan = await t.get('loans', loanId);
    need(loan && loan.status === 'active', 'This loan is already closed.');
    need(date >= loan.lentDate, 'Due date can’t be before the day it was lent.');
    const old = loan.expectedReturn;
    loan.expectedReturn = date;
    await t.put('loans', loan);
    await t.put('activity', act(loan.itemId, 'due', `Return date for ${loan.borrowerName} changed from ${fmtShort(old)} to ${fmtShort(date)}`));
  });
}

export function logReminder(loanId, channel) {
  return run(['loans', 'activity'], async (t) => {
    const loan = await t.get('loans', loanId);
    if (!loan) return;
    loan.lastReminder = today();
    await t.put('loans', loan);
    await t.put('activity', act(loan.itemId, 'remind', `Reminder for ${loan.borrowerName} prepared (${channel})`));
  });
}

// ---------- repairs ----------
export function startRepair(itemId, f) {
  need(f.issue && f.issue.trim(), 'Describe what went wrong.');
  const reported = f.reportedDate || today();
  need(reported <= today(), 'Reported date can’t be in the future.');
  return run(['items', 'loans', 'repairs', 'activity'], async (t) => {
    const it = await t.get('items', itemId);
    need(it, 'Choose an item.');
    await assertFree(t, it);
    const centre = (f.serviceCentre || it.serviceCentreName || '').trim();
    const r = {
      id: uid(), itemId, issue: f.issue.trim(), reportedDate: reported, serviceCentre: centre, cost: null, partsReplaced: '',
      underWarrantyClaim: f.underWarrantyClaim ? 'yes' : 'no', completedDate: null, notes: f.notes || '', status: 'open', createdAt: Date.now(),
    };
    await t.put('repairs', r);
    await t.put('items', { ...it, status: 'Under repair', holder: centre || 'Service centre', updatedAt: Date.now() });
    await t.put('activity', act(itemId, 'repair', `Sent for repair${centre ? ` to ${centre}` : ''} · ${r.issue}${r.underWarrantyClaim === 'yes' ? ' · warranty claim' : ''}`, reported));
    return r.id;
  });
}

export function completeRepair(repairId, f) {
  const cost = num(f.cost);
  need(cost !== null && cost >= 0, `Enter the repair cost (${money(0)} if it was free).`);
  return run(['items', 'repairs', 'activity'], async (t) => {
    const r = await t.get('repairs', repairId);
    need(r && r.status === 'open', 'This repair is already closed.');
    const done = f.completedDate || today();
    need(done >= r.reportedDate, 'Completed date can’t be before it was reported.');
    need(done <= today(), 'Completed date can’t be in the future.');
    Object.assign(r, { status: 'done', cost, completedDate: done, partsReplaced: f.partsReplaced || '', notes: [r.notes, f.notes].filter(Boolean).join(' · ') });
    await t.put('repairs', r);
    const it = await t.get('items', r.itemId);
    if (it && it.status === 'Under repair') await t.put('items', { ...it, status: 'Available', holder: null, updatedAt: Date.now() });
    await t.put('activity', act(r.itemId, 'repairDone', `Repair done${cost ? ` · ${money(cost)}` : ' · no charge'}${r.partsReplaced ? ` · ${r.partsReplaced} replaced` : ''}`, done));
  });
}

// ---------- services & renewals ----------
export function addSchedule(f) {
  need(f.itemId, 'Choose an item.');
  need(f.title && f.title.trim(), 'Give it a name, e.g. “AC service”.');
  need(isValid(f.nextDue), 'Pick the next due date.');
  return run(['schedules', 'activity', 'items'], async (t) => {
    const it = await t.get('items', f.itemId);
    need(it, 'Choose an item.');
    const s = { id: uid(), itemId: f.itemId, type: f.type === 'renewal' ? 'renewal' : 'service', title: f.title.trim(), intervalMonths: num(f.intervalMonths) || 0, nextDue: f.nextDue, provider: f.provider || '', policyNo: f.policyNo || '', notes: f.notes || '', createdAt: Date.now() };
    await t.put('schedules', s);
    await t.put('activity', act(f.itemId, 'schedule', `${s.type === 'renewal' ? 'Renewal' : 'Service'} added: ${s.title} · due ${fmtShort(s.nextDue)}`));
    return s.id;
  });
}

export function markScheduleDone(id, f) {
  const done = f.doneDate || today();
  need(done <= today(), 'Done date can’t be in the future.');
  const cost = num(f.cost);
  need(cost === null || cost >= 0, 'Cost can’t be negative.');
  return run(['schedules', 'scheduleLogs', 'activity'], async (t) => {
    const s = await t.get('schedules', id);
    need(s, 'That schedule no longer exists.');
    await t.put('scheduleLogs', { id: uid(), scheduleId: id, itemId: s.itemId, doneDate: done, cost, notes: f.notes || '' });
    s.lastDone = done;
    s.nextDue = s.intervalMonths ? addMonths(done, s.intervalMonths) : null;
    await t.put('schedules', s);
    await t.put('activity', act(s.itemId, 'serviceDone', `${s.title} ${s.type === 'renewal' ? 'renewed' : 'done'}${cost ? ` · ${money(cost)}` : ''}${s.nextDue ? ` · next ${fmtShort(s.nextDue)}` : ''}`, done));
    return s.nextDue;
  });
}

export function deleteSchedule(id) {
  return run(['schedules', 'activity'], async (t) => {
    const s = await t.get('schedules', id);
    if (!s) return;
    await t.del('schedules', id);
    await t.put('activity', act(s.itemId, 'schedule', `Stopped tracking ${s.title} (history kept)`));
  });
}

// ---------- documents ----------
export function addDocument(f) {
  need(DOC_TYPES.includes(f.type), 'Pick a document type.');
  need(f.image || (f.notes && f.notes.trim()), 'Add a photo or a note.');
  return run(['documents', 'activity'], async (t) => {
    const d = { id: uid(), itemId: f.itemId, type: f.type, image: f.image || null, issueDate: f.issueDate || today(), expiryDate: isValid(f.expiryDate) ? f.expiryDate : null, notes: f.notes || '', createdAt: Date.now() };
    await t.put('documents', d);
    await t.put('activity', act(f.itemId, 'doc', `${d.type} added${d.expiryDate ? ` · valid till ${fmtShort(d.expiryDate)}` : ''}`));
  });
}
export function deleteDocument(id) {
  return run(['documents', 'activity'], async (t) => {
    const d = await t.get('documents', id);
    if (!d) return;
    await t.del('documents', id);
    await t.put('activity', act(d.itemId, 'doc', `${d.type} removed`));
  });
}

// ---------- search ----------
export function search(q) {
  q = q.trim().toLowerCase();
  if (!q) return null;
  const has = (...v) => v.some((x) => x && String(x).toLowerCase().includes(q));
  const items = data.items.filter((i) => has(i.name, i.brand, i.model, i.serialNo, i.seller, i.location, i.category, i.notes, i.serviceCentreName));
  const peopleMap = new Map();
  data.loans.filter((l) => has(l.borrowerName, l.borrowerPhone)).forEach((l) => {
    const k = l.borrowerName.trim().toLowerCase();
    if (!peopleMap.has(k)) peopleMap.set(k, { name: l.borrowerName.trim(), phone: '', now: [], past: [] });
    const p = peopleMap.get(k);
    if (!p.phone && l.borrowerPhone) p.phone = l.borrowerPhone;
    (l.status === 'active' ? p.now : p.past).push(l);
  });
  const people = [...peopleMap.values()];
  people.forEach((p) => p.past.sort((a, b) => b.lentDate.localeCompare(a.lentDate)));
  const docs = data.documents.filter((d) => has(d.type, d.notes, getItem(d.itemId)?.name));
  const repairs = data.repairs.filter((r) => has(r.issue, r.serviceCentre, r.partsReplaced));
  const schedules = data.schedules.filter((s) => has(s.title, s.provider, s.policyNo));
  return { items, people, docs, repairs, schedules, total: items.length + people.length + docs.length + repairs.length + schedules.length };
}

// ---------- backup ----------
export function exportData(itemIds = null) {
  const pick = {};
  const set = itemIds ? new Set(itemIds) : null;
  for (const s of db.DATA_STORES) pick[s] = set ? data[s].filter((r) => set.has(s === 'items' ? r.id : r.itemId)) : data[s];
  return {
    app: 'LifeLedger', version: 1, kind: set ? 'family-share' : 'backup', exportedAt: new Date().toISOString(),
    counts: Object.fromEntries(db.DATA_STORES.map((s) => [s, pick[s].length])),
    data: pick, meta: set ? undefined : data.meta,
  };
}

// Imported files may come from someone else (family share), so every record is rebuilt
// field-by-field from a strict schema. Unknown fields are dropped; bad values are cleared.
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMG_RE = /^data:image\/(jpeg|png|webp|gif|svg\+xml)[;,]/;
const MAX_IMG = 12 * 1024 * 1024;
const S_ = 'str', N_ = 'num', D_ = 'date', I_ = 'id', IMG_ = 'img', B_ = 'bool';
const SCHEMA = {
  items: { id: I_, name: S_, category: ['enum', CATEGORIES, 'Other'], brand: S_, model: S_, serialNo: S_, purchaseDate: D_, price: N_, seller: S_, gstNo: S_, warrantyMonths: N_, warrantyEnd: D_, extendedWarrantyEnd: D_, location: S_, serviceCentreName: S_, serviceCentrePhone: S_, photo: IMG_, notes: S_, status: ['enum', STATUSES, 'Available'], holder: S_, createdAt: N_, updatedAt: N_, archived: B_, sample: B_, disposedDate: D_, saleAmount: N_, disposeNotes: S_ },
  documents: { id: I_, itemId: I_, type: ['enum', DOC_TYPES, 'Manual'], image: IMG_, issueDate: D_, expiryDate: D_, notes: S_, createdAt: N_, sample: B_ },
  loans: { id: I_, itemId: I_, borrowerName: S_, borrowerPhone: S_, lentDate: D_, expectedReturn: D_, actualReturn: D_, purpose: S_, conditionBefore: S_, conditionAfter: S_, photoBefore: IMG_, photoAfter: IMG_, notes: S_, status: ['enum', ['active', 'returned', 'cancelled'], 'cancelled'], cancelReason: S_, returnNotes: S_, lastReminder: D_, createdAt: N_, sample: B_ },
  repairs: { id: I_, itemId: I_, issue: S_, reportedDate: D_, serviceCentre: S_, cost: N_, partsReplaced: S_, underWarrantyClaim: ['enum', ['yes', 'no'], 'no'], completedDate: D_, notes: S_, status: ['enum', ['open', 'done'], 'done'], createdAt: N_, sample: B_ },
  schedules: { id: I_, itemId: I_, type: ['enum', ['service', 'renewal'], 'service'], title: S_, intervalMonths: N_, nextDue: D_, lastDone: D_, provider: S_, policyNo: S_, notes: S_, createdAt: N_, sample: B_ },
  scheduleLogs: { id: I_, scheduleId: I_, itemId: I_, doneDate: D_, cost: N_, notes: S_, sample: B_ },
  activity: { id: I_, itemId: I_, type: S_, text: S_, date: D_, ts: N_, sample: B_ },
};
const REQUIRED = {
  items: ['id', 'name'], documents: ['id', 'itemId'], loans: ['id', 'itemId', 'borrowerName', 'lentDate', 'expectedReturn'],
  repairs: ['id', 'itemId', 'issue', 'reportedDate'], schedules: ['id', 'itemId', 'title'], scheduleLogs: ['id', 'scheduleId', 'itemId', 'doneDate'],
  activity: ['id', 'itemId', 'text', 'date'],
};
function clean(kind, v) {
  if (v === undefined || v === null || v === '') return null;
  if (Array.isArray(kind)) return kind[1].includes(v) ? v : kind[2];
  switch (kind) {
    case I_: return typeof v === 'string' && ID_RE.test(v) ? v : null;
    case S_: return typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 4000) : null;
    case N_: { const n = Number(v); return Number.isFinite(n) && Math.abs(n) < 1e13 ? n : null; }
    case D_: return typeof v === 'string' && DATE_RE.test(v) && isValid(v) ? v : null;
    case B_: return v === true;
    case IMG_: return typeof v === 'string' && v.length < MAX_IMG && IMG_RE.test(v) && !/["'<>\s\\`]/.test(v) ? v : null;
    default: return null;
  }
}
export function sanitizeRecord(store, r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const out = {};
  for (const [k, kind] of Object.entries(SCHEMA[store])) out[k] = clean(kind, r[k]);
  if (REQUIRED[store].some((k) => out[k] === null || out[k] === '')) return null;
  if (store === 'loans' && out.status === 'returned' && !out.actualReturn) out.status = 'cancelled';
  if (store === 'loans' && out.borrowerPhone) out.borrowerPhone = legacyPhone(out.borrowerPhone);
  if (store === 'items' && !out.createdAt) out.createdAt = Date.now();
  if (store === 'activity' && !out.ts) out.ts = 0;
  return out;
}

export function validateBackup(json) {
  if (!json || typeof json !== 'object' || json.app !== 'LifeLedger' || !json.data || typeof json.data !== 'object') throw new UserError('That file isn’t a LifeLedger backup.');
  for (const s of db.DATA_STORES) {
    if (json.data[s] !== undefined && !Array.isArray(json.data[s])) throw new UserError('The backup file is damaged.');
  }
  return json;
}

/** mode 'replace' wipes then restores; 'merge' adds only records that don't exist yet. */
export function importData(json, mode = 'replace') {
  validateBackup(json);
  // Sanitise everything before touching the database.
  const incoming = {};
  let skipped = 0;
  for (const s of db.DATA_STORES) {
    incoming[s] = [];
    for (const r of json.data[s] || []) { const c = sanitizeRecord(s, r); if (c) incoming[s].push(c); else skipped++; }
  }
  return run(db.ALL_STORES, async (t) => {
    let added = 0;
    if (mode === 'replace') for (const s of db.DATA_STORES) await t.clear(s);
    // Item-linked records are only kept if their item exists after the import.
    const itemIds = new Set([...(mode === 'merge' ? (await t.all('items')).map((i) => i.id) : []), ...incoming.items.map((i) => i.id)]);
    for (const s of db.DATA_STORES) {
      const existing = mode === 'merge' ? new Set((await t.all(s)).map((r) => r.id)) : new Set();
      for (const r of incoming[s]) {
        if (existing.has(r.id)) continue;
        if (s !== 'items' && !itemIds.has(r.itemId)) { skipped++; continue; }
        await t.put(s, r); added++;
      }
    }
    if (mode === 'replace' && json.meta && typeof json.meta === 'object') {
      const w = Number(json.meta.reminderWindow);
      if ([7, 15, 30].includes(w)) await t.put('meta', { key: 'reminderWindow', value: w });
      if (regionByCode(json.meta.region)) await t.put('meta', { key: 'region', value: json.meta.region });
      if (validCurrency(json.meta.currency)) await t.put('meta', { key: 'currency', value: json.meta.currency });
      await t.put('meta', { key: 'sample', value: json.meta.sample === true });
    }
    await t.put('meta', { key: 'onboarded', value: true });
    return { added, skipped };
  });
}

/** Permanently remove an item and everything attached to it (for items added by mistake). */
export function deleteItem(itemId) {
  return run(db.DATA_STORES, async (t) => {
    for (const s of db.DATA_STORES) {
      for (const r of await t.all(s)) if ((s === 'items' ? r.id : r.itemId) === itemId) await t.del(s, r.id);
    }
  });
}

export function clearAll() {
  return run(db.ALL_STORES, async (t) => {
    for (const s of db.DATA_STORES) await t.clear(s);
    await t.put('meta', { key: 'sample', value: false });
  });
}

/** Remove the sample items plus anything the user attached to them; keep the user's own items. */
export function clearSample() {
  return run(db.ALL_STORES, async (t) => {
    const items = await t.all('items');
    const sampleIds = new Set(items.filter((i) => i.sample).map((i) => i.id));
    for (const s of db.DATA_STORES) {
      for (const r of await t.all(s)) if (r.sample || sampleIds.has(s === 'items' ? r.id : r.itemId)) await t.del(s, r.id);
    }
    await t.put('meta', { key: 'sample', value: false });
  });
}

export function loadRecords(records) {
  return run(db.ALL_STORES, async (t) => {
    for (const s of db.DATA_STORES) for (const r of records[s] || []) await t.put(s, r);
    await t.put('meta', { key: 'sample', value: true });
    await t.put('meta', { key: 'onboarded', value: true });
  });
}

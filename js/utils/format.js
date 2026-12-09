// Formatting + validation helpers. Money and phone numbers follow the chosen country/currency.
import { REGIONS, GST_RE, regionByCode, validCurrency } from './region.js';

export { GST_RE };

let region = regionByCode('IN');
let currency = 'INR';
const fmtCache = new Map();

/** Switch the active country (phone rules, number style, tax label) and currency. */
export function setRegion(code, cur) {
  region = regionByCode(code) || regionByCode('IN');
  currency = validCurrency(cur) ? cur : region.currency;
  fmtCache.clear();
}
export const currentRegion = () => region;
export const currentCurrency = () => currency;

function nf(frac, opts = {}) {
  const key = frac + JSON.stringify(opts);
  if (!fmtCache.has(key)) {
    const base = { style: 'currency', currency, minimumFractionDigits: frac, maximumFractionDigits: frac, ...opts };
    try { fmtCache.set(key, new Intl.NumberFormat(region.locale, { ...base, currencyDisplay: 'narrowSymbol' })); }
    catch { fmtCache.set(key, new Intl.NumberFormat(region.locale, base)); }
  }
  return fmtCache.get(key);
}

/** Format an amount in the chosen currency: ₹1,25,000 · $1,250 · 1.250 € · $19.99 */
export function money(n) {
  if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—';
  const v = Math.round(Number(n) * 100) / 100;
  return nf(Number.isInteger(v) ? 0 : 2).format(v);
}
/** Compact amount for tight spaces: ₹2.4L / ₹1.2Cr in India, $240K elsewhere. */
export function moneyShort(n) {
  n = Number(n) || 0;
  if (currency === 'INR' && region.locale === 'en-IN') {
    const sym = currencySymbol();
    if (n >= 1e7) return sym + (n / 1e7).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'Cr';
    if (n >= 1e5) return sym + (n / 1e5).toFixed(1).replace(/\.0$/, '') + 'L';
    return money(n);
  }
  if (n < 1e4) return money(n);
  try { return nf(0, { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(n); } catch { return money(n); }
}
/** The currency symbol alone, for input prefixes. */
export function currencySymbol() {
  return nf(0).formatToParts(0).find((p) => p.type === 'currency')?.value || currency;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

/** Region whose calling code is the longest prefix of these digits. */
function regionOfDigits(d) {
  let best = null;
  for (const r of REGIONS) if (r.dial && d.startsWith(r.dial) && (!best || r.dial.length > best.dial.length)) best = r;
  return best;
}

/**
 * Turn what the user typed into an international number (+<code><number>), or null if invalid.
 * National numbers are checked against the chosen country's mobile rules;
 * numbers starting with + or 00 are accepted for any country.
 */
export function normPhone(p, r = region) {
  const raw = String(p || '').trim();
  let d = raw.replace(/\D/g, '');
  if (!d) return null;
  if (raw.startsWith('+') || d.startsWith('00')) {
    if (d.startsWith('00')) d = d.slice(2);
    if (!/^[1-9]\d{7,14}$/.test(d)) return null;
    const known = regionOfDigits(d);
    if (known && known.mobile && known.code === r.code && !known.mobile.test(d.slice(known.dial.length))) return null;
    return '+' + d;
  }
  if (!r.dial) return null; // "Other country": must include the country code
  if (d.startsWith(r.dial) && r.mobile.test(d.slice(r.dial.length))) d = d.slice(r.dial.length);
  else if (r.trunk && d.startsWith(r.trunk) && r.mobile.test(d.slice(r.trunk.length))) d = d.slice(r.trunk.length);
  return r.mobile.test(d) ? `+${r.dial}${d}` : null;
}

/** Numbers saved before v1.2 were 10-digit Indian mobiles without a country code. */
export function legacyPhone(p) {
  if (!p || typeof p !== 'string' || p.startsWith('+')) return p || '';
  return normPhone(p, regionByCode('IN')) || p;
}

function group(d, sizes) {
  const out = [];
  let i = 0;
  for (const n of sizes) { if (i >= d.length) break; out.push(d.slice(i, i + n)); i += n; }
  if (i < d.length) out.push(d.slice(i));
  return out.join(' ');
}
/** +919876543210 → +91 98765 43210 */
export function fmtPhone(e164) {
  if (!e164 || !String(e164).startsWith('+')) return e164 || '';
  const d = String(e164).slice(1);
  const r = regionOfDigits(d);
  if (!r) return '+' + d;
  const nat = d.slice(r.dial.length);
  const sizes = r.mobile && r.mobile.test(nat) ? r.groups : [3, 3, 4];
  return `+${r.dial} ${group(nat, sizes)}`;
}
/** Text to pre-fill a phone input: national format for the chosen country, international otherwise. */
export function phoneInputValue(e164) {
  const f = fmtPhone(e164);
  return region.dial && f.startsWith(`+${region.dial} `) ? f.slice(region.dial.length + 2) : f;
}
/** Digits for wa.me links. */
export const waDigits = (e164) => String(e164 || '').replace(/\D/g, '');

/** Tax number on a bill: strict for India's GSTIN, a loose sanity check elsewhere. */
export function validTaxId(v, r = region) {
  if (!v) return true;
  return r.taxRe ? r.taxRe.test(v) : /^[A-Z0-9][A-Z0-9 .\/-]{2,24}$/i.test(v);
}

/** Service centre numbers may be landlines / toll free: digits, spaces, +, - only, 6–15 digits */
export function validLandline(p) {
  if (!p) return true;
  const digits = String(p).replace(/\D/g, '');
  return /^[\d\s+\-()]+$/.test(p) && digits.length >= 6 && digits.length <= 15;
}
export const telHref = (p) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');


export const initials = (name) =>
  String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || name;

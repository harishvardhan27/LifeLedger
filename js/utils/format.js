// Formatting + validation helpers (India-first).

export function inr(n) {
  if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—';
  return '₹' + Math.round(Number(n)).toLocaleString('en-IN');
}
/** Compact INR for tight spaces: ₹2.4L, ₹1.2Cr */
export function inrShort(n) {
  n = Number(n) || 0;
  if (n >= 1e7) return '₹' + (n / 1e7).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'Cr';
  if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + 'L';
  return inr(n);
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

/** Normalise an Indian mobile number to 10 digits, or null if invalid. Accepts +91, 91, 0 prefixes. */
export function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
export const fmtPhone = (d) => (d && d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : d || '');
/** Service centre numbers may be landlines / toll free: digits, spaces, +, - only, 6–15 digits */
export function validLandline(p) {
  if (!p) return true;
  const digits = String(p).replace(/\D/g, '');
  return /^[\d\s+\-()]+$/.test(p) && digits.length >= 6 && digits.length <= 15;
}
export const telHref = (p) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

export const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const initials = (name) =>
  String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || name;

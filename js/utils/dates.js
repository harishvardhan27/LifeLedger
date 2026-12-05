// Date helpers. All dates are stored as local 'YYYY-MM-DD' strings.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parse(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}
export const isValid = (iso) => !!parse(iso);
export const today = () => toISO(new Date());

export function addDays(iso, n) {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function addMonths(iso, n) {
  const d = parse(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + Number(n));
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISO(d);
}
/** a - b in whole days */
export const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
export const daysFromToday = (iso) => diffDays(iso, today());

export function fmtDate(iso) {
  const d = parse(iso);
  if (!d) return '—';
  return `${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtShort(iso) {
  const d = parse(iso);
  if (!d) return '—';
  const thisYear = new Date().getFullYear();
  return `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== thisYear ? ' ' + d.getFullYear() : ''}`;
}
export function fmtWeekday(iso) {
  const d = parse(iso);
  return d ? `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}` : '—';
}
export function fmtLongToday() {
  const d = new Date();
  return `${DAY_LONG[d.getDay()]}, ${d.getDate()} ${MON_LONG[d.getMonth()]}`;
}
export const monthName = (m) => MON_LONG[m];
export const monShort = (m) => MON[m];

export const plural = (n, w) => `${n} ${w}${Math.abs(n) === 1 ? '' : 's'}`;

/** Human span for a number of days: "12 days", "4 months", "1 year 2 months" */
export function span(days) {
  days = Math.abs(days);
  if (days < 45) return plural(days, 'day');
  const months = Math.round(days / 30.44);
  if (months < 12) return plural(months, 'month');
  const y = Math.floor(months / 12), m = months % 12;
  return plural(y, 'year') + (m ? ' ' + plural(m, 'month') : '');
}
/** "today", "tomorrow", "in 3 days", "5 days ago" */
export function rel(iso) {
  const n = daysFromToday(iso);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${plural(n, 'day')}` : `${plural(-n, 'day')} ago`;
}

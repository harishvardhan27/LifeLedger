// Unit tests for pure logic. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, addDays, diffDays, fmtDate, span } from '../js/utils/dates.js';
import { inr, normPhone, esc, GST_RE } from '../js/utils/format.js';
import { sanitizeRecord, validateBackup } from '../js/state.js';

test('addMonths clamps to the end of shorter months', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(addMonths('2026-11-10', 12), '2027-11-10');
  assert.equal(addMonths('2026-03-15', -6), '2025-09-15');
});

test('day maths', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(diffDays('2026-03-30', '2026-03-28'), 2); // across DST in many zones
  assert.equal(fmtDate('2026-11-03'), '03 Nov 2026');
  assert.equal(span(12), '12 days');
  assert.equal(span(61), '2 months');
  assert.equal(span(400), '1 year 1 month');
});

test('Indian formatting and validation', () => {
  assert.equal(inr(125000), '₹1,25,000');
  assert.equal(normPhone('+91 98765 43210'), '9876543210');
  assert.equal(normPhone('09876543210'), '9876543210');
  assert.equal(normPhone('12345'), null);
  assert.equal(normPhone('5876543210'), null);
  assert.ok(GST_RE.test('29ABCDE1234F1Z5'));
  assert.ok(!GST_RE.test('29ABCDE1234F1Z'));
  assert.equal(esc('<img src=x onerror="a">'), '&lt;img src=x onerror=&quot;a&quot;&gt;');
});

test('backup validation rejects non-LifeLedger files', () => {
  assert.throws(() => validateBackup({}), /isn’t a LifeLedger backup/);
  assert.throws(() => validateBackup({ app: 'LifeLedger', data: { items: 'nope' } }), /damaged/);
  assert.doesNotThrow(() => validateBackup({ app: 'LifeLedger', data: { items: [] } }));
});

test('sanitizer keeps good records', () => {
  const r = sanitizeRecord('items', { id: 'abc-123', name: 'Drill', category: 'Tools & equipment', price: '3299', purchaseDate: '2026-01-10', status: 'Available' });
  assert.equal(r.name, 'Drill');
  assert.equal(r.price, 3299);
  assert.equal(r.category, 'Tools & equipment');
});

test('sanitizer blocks injection through imported files', () => {
  // Attribute break-out in an image field
  const a = sanitizeRecord('items', { id: 'x1', name: 'A', photo: 'data:image/png;base64,AAA" onerror="alert(1)' });
  assert.equal(a.photo, null);
  // Non-image URL schemes
  assert.equal(sanitizeRecord('items', { id: 'x2', name: 'A', photo: 'javascript:alert(1)' }).photo, null);
  assert.equal(sanitizeRecord('items', { id: 'x3', name: 'A', photo: 'data:text/html,<script>' }).photo, null);
  // Ids are used in attributes and URLs, so only safe characters are allowed
  assert.equal(sanitizeRecord('items', { id: 'x"><script>', name: 'A' }), null);
  // Numbers that are actually HTML become null
  assert.equal(sanitizeRecord('schedules', { id: 's1', itemId: 'x1', title: 'AC', intervalMonths: '<b>6</b>' }).intervalMonths, null);
  // Enums fall back to safe defaults
  assert.equal(sanitizeRecord('items', { id: 'x4', name: 'A', status: '<i>hacked</i>', category: 'Spaceships' }).status, 'Available');
  // Unknown fields are dropped
  assert.equal('evil' in sanitizeRecord('items', { id: 'x5', name: 'A', evil: 1 }), false);
  // Bad dates are rejected; required dates make the record invalid
  assert.equal(sanitizeRecord('loans', { id: 'l1', itemId: 'x1', borrowerName: 'R', lentDate: 'yesterday', expectedReturn: '2026-01-01' }), null);
});

test('returned loans without a return date are downgraded, not crashed on', () => {
  const l = sanitizeRecord('loans', { id: 'l2', itemId: 'x1', borrowerName: 'Rahul', lentDate: '2026-01-01', expectedReturn: '2026-01-08', status: 'returned' });
  assert.equal(l.status, 'cancelled');
});

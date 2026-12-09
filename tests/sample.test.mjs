// The sample data must make sense in every country: local names, currency, valid phones and tax ids,
// and every record must survive the import sanitiser (so sample data can be backed up and restored).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setRegion, normPhone, validTaxId, currentRegion } from '../js/utils/format.js';
import { REGIONS } from '../js/utils/region.js';
import { sanitizeRecord } from '../js/state.js';
import { buildSampleData } from '../js/sample.js';

const cases = [...REGIONS.map((r) => [r.code, r.currency]), ['IN', 'USD'], ['AE', 'INR'], ['GB', 'EUR']];

for (const [code, cur] of cases) {
  test(`sample data for ${code} in ${cur}`, () => {
    setRegion(code, cur);
    const R = buildSampleData();
    const r = currentRegion();
    assert.equal(R.items.length, 10);
    assert.equal(R.loans.length, 3);

    // Every record is valid LifeLedger data.
    for (const [store, rows] of Object.entries(R)) {
      for (const row of rows) {
        const c = sanitizeRecord(store, row);
        assert.ok(c, `${store} record rejected: ${JSON.stringify(row).slice(0, 120)}`);
        if (row.image) assert.equal(c.image, row.image, 'bill image dropped by sanitiser');
      }
    }
    for (const it of R.items) {
      assert.ok(Number(it.price) > 0, `${it.name} has no price`);
      assert.ok(validTaxId(it.gstNo), `${it.name}: bad ${r.tax} ${it.gstNo}`);
    }
    for (const l of R.loans) {
      if (r.dial) assert.equal(normPhone(l.borrowerPhone), l.borrowerPhone, `bad phone ${l.borrowerPhone}`);
      else assert.equal(l.borrowerPhone, '');
    }

    // Matches the chosen country and currency.
    const text = JSON.stringify([R.items, R.loans, R.activity, R.repairs, R.schedules]);
    if (cur !== 'INR') assert.ok(!text.includes('₹'), 'rupee sign in non-INR sample');
    if (code !== 'IN') {
      for (const w of ['Rahul', 'Bengaluru', 'Koramangala', 'GSTIN', 'PUC', 'Croma']) assert.ok(!text.includes(w), `${w} in ${code} sample`);
      assert.ok(!R.documents.some((d) => d.type === 'RC' || d.type === 'PUC'));
    }
  });
}

test('India in rupees keeps the original sample', () => {
  setRegion('IN', 'INR');
  const R = buildSampleData();
  const iphone = R.items.find((i) => i.name === 'iPhone 15');
  assert.equal(iphone.price, 79900);
  assert.equal(iphone.seller, 'Croma, Koramangala');
  assert.ok(R.loans.some((l) => l.borrowerName === 'Rahul Sharma' && l.borrowerPhone === '+919876543210'));
  assert.ok(R.documents.some((d) => d.type === 'PUC'));
});

// Sample data that matches the chosen country and currency, with every date relative to today.
import { today, addDays, addMonths, fmtDate } from './utils/dates.js';
import { uid, money, fmtPhone, currentRegion, currentCurrency } from './utils/format.js';
import { loadRecords } from './state.js';
import { samplePack, convert } from './sampleLocales.js';

const escX = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, size, fill, text, extra = '') => `<text x="${x}" y="${y}" font-family="Helvetica,Arial,sans-serif" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

/** A clearly-fake drawn invoice (SVG) used as the placeholder bill photo. Amounts use the current currency. */
export function invoiceSVG({ seller, address, taxId, item, model, price, date, invoiceNo, tax = { rate: 0 }, pay = 'Paid by card', kind }) {
  const rate = Number(tax.rate) || 0;
  const base = rate ? Math.round((price / (1 + rate / 100)) * 100) / 100 : price;
  const taxAmt = Math.round((price - base) * 100) / 100;
  const lines = !rate ? [] : tax.split
    ? [[tax.split[0], Math.floor(taxAmt * 50) / 100], [tax.split[1], Math.round((taxAmt - Math.floor(taxAmt * 50) / 100) * 100) / 100]]
    : [[`${tax.label} ${rate}%`, taxAmt]];
  const title = kind || (rate ? 'TAX INVOICE' : 'INVOICE');
  let y = 318;
  const rows = [['Subtotal', base], ...lines].map(([l, v]) => {
    const r = T(380, y, 14, '#6b7280', escX(l)) + T(560, y, 14, '#374151', escX(money(v)), 'text-anchor="end"');
    y += 28; return r;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="820" viewBox="0 0 600 820">
  <rect width="600" height="820" fill="#fdfcf8"/><rect x="0" y="0" width="600" height="8" fill="#0F766E"/>
  ${T(40, 70, 26, '#111827', escX(seller), 'font-weight="700"')}
  ${T(40, 98, 14, '#6b7280', escX(address))}
  ${taxId ? T(40, 120, 14, '#6b7280', `${escX(currentRegion().tax)}: ${escX(taxId)}`) : ''}
  ${T(560, 70, 15, '#0F766E', title, 'text-anchor="end" font-weight="700"')}
  ${T(560, 98, 14, '#374151', `No. ${escX(invoiceNo)}`, 'text-anchor="end"')}
  ${T(560, 120, 14, '#374151', escX(fmtDate(date)), 'text-anchor="end"')}
  <line x1="40" y1="150" x2="560" y2="150" stroke="#e5e7eb" stroke-width="2"/>
  ${T(40, 185, 13, '#9ca3af', 'ITEM')}${T(430, 185, 13, '#9ca3af', 'QTY')}${T(560, 185, 13, '#9ca3af', 'AMOUNT', 'text-anchor="end"')}
  ${T(40, 222, 17, '#111827', escX(item), 'font-weight="600"')}
  ${T(40, 246, 13, '#6b7280', escX(model))}
  ${T(440, 222, 16, '#111827', '1')}${T(560, 222, 16, '#111827', escX(money(base)), 'text-anchor="end"')}
  <line x1="40" y1="280" x2="560" y2="280" stroke="#e5e7eb" stroke-width="1"/>
  ${rows}
  <rect x="360" y="${y - 6}" width="200" height="54" rx="8" fill="#ecf5f3"/>
  ${T(376, y + 28, 15, '#0F766E', 'TOTAL', 'font-weight="700"')}${T(548, y + 28, 19, '#0F766E', escX(money(price)), 'text-anchor="end" font-weight="700"')}
  ${T(40, 540, 13, '#6b7280', `${escX(pay)} · Thank you for shopping with us`)}
  ${T(40, 565, 13, '#6b7280', 'Warranty as per manufacturer terms. Keep this invoice for claims.')}
  <rect x="40" y="610" width="140" height="140" fill="none" stroke="#d1d5db" stroke-dasharray="6 6"/>
  ${T(110, 685, 12, '#9ca3af', 'QR', 'text-anchor="middle"')}
  ${T(560, 740, 13, '#9ca3af', 'Authorised signatory', 'text-anchor="end"')}
  ${T(300, 800, 12, '#c0c4cc', 'SAMPLE DOCUMENT · NOT A REAL INVOICE', 'text-anchor="middle"')}
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg).replace(/'/g, '%27');
}

/** Example mobile numbers that pass the country's own rules (none for "Other country"). */
function phones(r) {
  if (!r.dial) return ['', '', '', '', '', '', '', '', '', '', '', ''];
  const d = r.phonePh.replace(/\D/g, '');
  return Array.from({ length: 12 }, (_, i) => {
    const v = d.slice(0, -3) + String((345 + i * 137) % 1000).padStart(3, '0');
    return '+' + r.dial + (r.mobile.test(v) ? v : d);
  });
}

/** Build the sample records for the current country/currency (pure: nothing is saved). */
export function buildSampleData() {
  const t = today();
  const r = currentRegion();
  const cur = currentCurrency();
  const P = samplePack(r.code);
  const V = P.vehicle;
  const labourKeys = new Set(['service1', 'service2', 'service3', 'vehicleService', 'repair', 'ew']);
  const price = (k) => convert(Math.round(P.prices[k] * (labourKeys.has(k) ? P.labour : 1)), P.base, cur);
  const ph = P.phones || phones(r);
  const svc = (i) => (P.tolls ? P.tolls[i] : fmtPhone(ph[3 + i]));
  const area = (i) => P.areas[i % P.areas.length];
  const at = (store, i) => (/\.|online/i.test(store) ? store : `${store}, ${area(i)}`);
  const addr = (store, i) => (/\.|online/i.test(store) ? 'Online order' : `${area(i)}, ${P.city}`);
  const [pReturned, pOverdue, pSoon] = P.people;
  const shop = P.shop;
  let invNo = 10293;

  const R = { items: [], documents: [], loans: [], repairs: [], schedules: [], scheduleLogs: [], activity: [] };
  let ts = Date.now() - 1e7;
  const act = (itemId, type, text, date) => R.activity.push({ id: uid(), itemId, type, text, date, ts: ts++, sample: true });
  const add = (o) => {
    const id = uid();
    const warrantyEnd = o.purchaseDate && o.warrantyMonths ? addMonths(o.purchaseDate, o.warrantyMonths) : null;
    const it = {
      id, brand: '', model: '', serialNo: '', price: null, seller: '', gstNo: '', warrantyMonths: null, extendedWarrantyEnd: null,
      location: '', serviceCentreName: '', serviceCentrePhone: '', photo: null, notes: '', status: 'Available', holder: null,
      archived: false, createdAt: Date.now(), updatedAt: Date.now(), sample: true, ...o, warrantyEnd,
    };
    R.items.push(it);
    act(id, 'purchase', `Bought from ${it.seller} for ${money(it.price)}`, it.purchaseDate);
    act(id, 'add', 'Added to LifeLedger', addDays(it.purchaseDate, 1) > t ? t : addDays(it.purchaseDate, 1));
    return it;
  };
  let billN = 0;
  const bill = (it, storeKey, i) => {
    const taxId = P.taxId(billN++);
    if (taxId && !it.gstNo) it.gstNo = taxId;
    R.documents.push({
      id: uid(), itemId: it.id, type: 'Bill', issueDate: it.purchaseDate, expiryDate: null, notes: `From ${it.seller}`, sample: true, createdAt: Date.now(),
      image: invoiceSVG({ seller: P.stores[storeKey], address: addr(P.stores[storeKey], i), taxId, item: it.name, model: [it.brand, it.model].filter(Boolean).join(' '), price: it.price, date: it.purchaseDate, invoiceNo: `${P.stores[storeKey].slice(0, 3).toUpperCase()}/${invNo++}`, tax: P.tax, pay: P.pay }),
    });
  };
  const doc = (it, type, issueDate, expiryDate, notes, info) => R.documents.push({
    id: uid(), itemId: it.id, type, issueDate, expiryDate, notes, sample: true, createdAt: Date.now(),
    image: info ? invoiceSVG({ tax: P.tax, pay: P.pay, ...info, date: issueDate }) : null,
  });
  const schedule = (it, o) => { const s = { id: uid(), itemId: it.id, provider: '', policyNo: '', notes: '', createdAt: Date.now(), sample: true, ...o }; R.schedules.push(s); return s; };
  const log = (s, doneDate, cost, notes = '') => { R.scheduleLogs.push({ id: uid(), scheduleId: s.id, itemId: s.itemId, doneDate, cost, notes, sample: true }); act(s.itemId, 'serviceDone', `${s.title} done · ${money(cost)}`, doneDate); };

  // 1. iPhone — warranty active, ~4 months left
  const iphone = add({ name: 'iPhone 15', category: 'Electronics', brand: 'Apple', model: 'iPhone 15 · 128 GB · Black', serialNo: 'F2LXK9P1Q7', purchaseDate: addMonths(t, -8), price: price('phone'), seller: at(P.stores.phone, 0), warrantyMonths: 12, location: 'With me', serviceCentreName: `Apple Authorised Service, ${area(4)}`, serviceCentrePhone: svc(0) });
  bill(iphone, 'phone', 0);

  // 2. Dell laptop — warranty ends in 12 days
  const dell = add({ name: 'Dell Inspiron 15 laptop', category: 'Electronics', brand: 'Dell', model: 'Inspiron 3530 · i5 · 16 GB', serialNo: '7HXQ2T3', purchaseDate: addMonths(addDays(t, 12), -12), price: price('laptop'), seller: at(P.stores.laptop, 1), warrantyMonths: 12, location: 'Study table', serviceCentreName: 'Dell Care Service Centre', serviceCentrePhone: svc(1) });
  bill(dell, 'laptop', 1);

  // 3. LG washing machine — service due this week
  const lg = add({ name: 'LG washing machine', category: 'Home appliances', brand: 'LG', model: '7 kg front load · FHM1207', serialNo: '308KWAB2Q101', purchaseDate: addMonths(t, -14), price: price('washer'), seller: at(P.stores.washer, 2), warrantyMonths: 24, location: 'Utility area', serviceCentreName: `LG Service – ${area(2)}`, serviceCentrePhone: svc(2), notes: 'Motor has 10-year warranty.' });
  bill(lg, 'washer', 2);
  const lgS = schedule(lg, { type: 'service', title: 'Washing machine service', intervalMonths: 6, nextDue: addDays(t, 3), provider: `LG Service – ${area(2)}` });
  log(lgS, addMonths(addDays(t, 3), -6), price('service1'), 'Drum cleaning + filter');

  // 4. Air conditioner — 6-monthly service + extended warranty
  const acPurchase = addMonths(t, -20);
  const ac = add({ name: P.ac.name, category: 'Home appliances', brand: P.ac.brand, model: P.ac.model, serialNo: 'AC183V2209', purchaseDate: acPurchase, price: price('ac'), seller: at(P.stores.ac, 3), warrantyMonths: 12, extendedWarrantyEnd: addMonths(acPurchase, 60), location: 'Bedroom', serviceCentreName: `${P.ac.brand} Service – ${area(3)}`, serviceCentrePhone: svc(3), notes: 'Compressor covered for 5 years (extended warranty).' });
  bill(ac, 'ac', 3);
  doc(ac, 'Warranty card', acPurchase, addMonths(acPurchase, 60), 'Extended compressor warranty – 5 years', { seller: P.ac.brand, address: 'Extended warranty certificate', taxId: P.taxId(10), item: 'Compressor warranty – 5 yrs', model: 'Plan EW-5', price: price('ew'), invoiceNo: 'EW-55190', kind: 'WARRANTY' });
  const acS = schedule(ac, { type: 'service', title: 'AC service', intervalMonths: 6, nextDue: addDays(t, 38), provider: `${P.ac.brand} Service – ${area(3)}` });
  log(acS, addMonths(addDays(t, 38), -12), price('service2'), 'Gas top-up check');
  log(acS, addMonths(addDays(t, 38), -6), price('service3'), 'Wet service');

  // 5. Bosch drill — lent 19 days ago, due 5 days ago (OVERDUE). Earlier lent and returned.
  const drill = add({ name: 'Bosch power drill', category: 'Tools & equipment', brand: 'Bosch', model: 'GSB 500W Professional', serialNo: '3601A2C1F0', purchaseDate: addMonths(t, -10), price: price('drill'), seller: at(P.stores.online, 4), warrantyMonths: 12, location: 'Tool box, balcony', serviceCentreName: 'Bosch Power Tools Service', serviceCentrePhone: svc(4) });
  bill(drill, 'online', 4);
  const a1 = addDays(t, -120);
  R.loans.push({ id: uid(), itemId: drill.id, borrowerName: pReturned, borrowerPhone: ph[0], lentDate: a1, expectedReturn: addDays(a1, 7), actualReturn: addDays(a1, 6), purpose: 'Hanging shelves', conditionBefore: 'Good', conditionAfter: 'Good', returnNotes: '', status: 'returned', cancelReason: '', sample: true });
  act(drill.id, 'lend', `Lent to ${pReturned} · due back ${fmtDate(addDays(a1, 7)).slice(0, 6)}`, a1);
  act(drill.id, 'return', `Returned by ${pReturned} · good`, addDays(a1, 6));
  const r1 = addDays(t, -19);
  R.loans.push({ id: uid(), itemId: drill.id, borrowerName: pOverdue, borrowerPhone: ph[1], lentDate: r1, expectedReturn: addDays(t, -5), actualReturn: null, purpose: 'Wall mounting TV', conditionBefore: 'Good', conditionAfter: '', status: 'active', cancelReason: '', sample: true });
  drill.status = 'Lent out'; drill.holder = pOverdue;
  act(drill.id, 'lend', `Lent to ${pOverdue} · for wall mounting TV`, r1);

  // 6. Sony headphones — lent, due in 2 days
  const sony = add({ name: 'Sony WH-1000XM5 headphones', category: 'Electronics', brand: 'Sony', model: 'WH-1000XM5 · Silver', serialNo: '5521874', purchaseDate: addMonths(t, -5), price: price('audio'), seller: at(P.stores.audio, 4), warrantyMonths: 12, location: 'Desk drawer', serviceCentreName: 'Sony Service Centre', serviceCentrePhone: svc(5) });
  bill(sony, 'audio', 4);
  const p1 = addDays(t, -5);
  R.loans.push({ id: uid(), itemId: sony.id, borrowerName: pSoon, borrowerPhone: ph[2], lentDate: p1, expectedReturn: addDays(t, 2), actualReturn: null, purpose: `Flight to ${P.trip}`, conditionBefore: 'Like new', conditionAfter: '', status: 'active', cancelReason: '', sample: true });
  sony.status = 'Lent out'; sony.holder = pSoon;
  act(sony.id, 'lend', `Lent to ${pSoon} · for flight to ${P.trip}`, p1);

  // 7. Vehicle — insurance renewal in 9 days, roadworthiness check overdue
  const car = V.kind === 'car';
  const dealer = `${P.city} ${V.brand}`;
  const vehicle = add({ name: V.name, category: 'Vehicles', brand: V.brand, model: `${V.model} · ${V.plate}`, serialNo: 'ME4JF91XKN8012345', purchaseDate: addMonths(t, -26), price: price(car ? 'car' : 'scooter'), seller: `${dealer}, ${area(5)}`, warrantyMonths: 36, location: 'Parking B2', serviceCentreName: `${dealer} Service`, serviceCentrePhone: svc(6) });
  R.documents.push({ id: uid(), itemId: vehicle.id, type: 'Bill', issueDate: vehicle.purchaseDate, expiryDate: null, notes: `From ${dealer}`, sample: true, createdAt: Date.now(),
    image: invoiceSVG({ seller: dealer, address: `${area(5)}, ${P.city}`, taxId: P.taxId(6), item: V.name, model: V.model, price: vehicle.price, date: vehicle.purchaseDate, invoiceNo: `VS/${invNo++}`, tax: P.tax, pay: P.pay }) });
  if (V.checkDoc !== 'Registration') doc(vehicle, V.regDoc || 'Registration', vehicle.purchaseDate, addMonths(vehicle.purchaseDate, 180), `Registration certificate · ${V.plate}`);
  doc(vehicle, 'Insurance', addDays(addMonths(t, -12), 9), addDays(t, 9), `${V.insurer} ${car ? 'car' : 'two-wheeler'} policy`);
  doc(vehicle, V.checkDoc, addDays(addMonths(t, -6), -6), addDays(t, -6), V.check);
  schedule(vehicle, { type: 'renewal', title: 'Vehicle insurance', intervalMonths: 12, nextDue: addDays(t, 9), provider: V.insurer, policyNo: V.policyNo || `POL-${284471}` });
  schedule(vehicle, { type: 'renewal', title: V.check, intervalMonths: V.checkDoc === 'PUC' ? 6 : 12, nextDue: addDays(t, -6), provider: V.checkDoc === 'PUC' ? 'Any PUC centre' : '' });
  const vS = schedule(vehicle, { type: 'service', title: V.serviceTitle, intervalMonths: car ? 6 : 4, nextDue: addDays(t, 52), provider: `${dealer} Service` });
  log(vS, addDays(t, 52 - (car ? 183 : 122)), price('vehicleService'), car ? 'Oil change, brake check' : 'Oil change, brake pads');

  // 8. Kitchen appliance — under repair at the local shop, 3 days
  const mixer = add({ name: P.kitchen.name, category: 'Home appliances', brand: P.kitchen.brand, model: P.kitchen.model, serialNo: 'HL7756-22-0491', purchaseDate: addMonths(t, -16), price: price('kitchen'), seller: at(P.stores.kitchen, 6), warrantyMonths: 24, location: 'Kitchen', serviceCentreName: shop, serviceCentrePhone: svc(7) });
  bill(mixer, 'kitchen', 6);
  R.repairs.push({ id: uid(), itemId: mixer.id, issue: 'Jar coupler broken, motor making noise', reportedDate: addDays(t, -3), serviceCentre: shop, cost: null, partsReplaced: '', underWarrantyClaim: 'yes', completedDate: null, notes: 'Job card #4471', status: 'open', sample: true });
  mixer.status = 'Under repair'; mixer.holder = shop;
  act(mixer.id, 'repair', `Sent for repair to ${shop} · Jar coupler broken · warranty claim`, addDays(t, -3));

  // 9. Cooktop / air fryer — warranty expired 2 months ago, one past paid repair
  const ind = add({ name: P.cooktop.name, category: 'Home appliances', brand: P.cooktop.brand, model: P.cooktop.model, serialNo: 'PIC20-8891', purchaseDate: addMonths(t, -14), price: price('cooktop'), seller: at(P.stores.cookware, 7), warrantyMonths: 12, location: 'Kitchen', serviceCentreName: `${P.cooktop.brand} Service`, serviceCentrePhone: svc(8) });
  bill(ind, 'cookware', 7);
  const ir = addDays(t, -40);
  const repairCost = price('repair');
  R.repairs.push({ id: uid(), itemId: ind.id, issue: P.cooktop.issue, reportedDate: ir, serviceCentre: shop, cost: repairCost, partsReplaced: 'Sensor', underWarrantyClaim: 'no', completedDate: addDays(ir, 2), notes: '', status: 'done', sample: true });
  act(ind.id, 'repair', `Sent for repair to ${shop} · ${P.cooktop.issue}`, ir);
  act(ind.id, 'repairDone', `Repair done · ${money(repairCost)} · Sensor replaced`, addDays(ir, 2));

  // 10. Mattress — long warranty, furniture variety
  const bed = add({ name: `${P.mattress.brand} mattress`, category: 'Furniture', brand: P.mattress.brand, model: P.mattress.model, purchaseDate: addMonths(t, -30), price: price('mattress'), seller: at(P.stores.mattress, 8), warrantyMonths: 120, location: 'Bedroom' });
  bill(bed, 'mattress', 8);

  return R;
}

export function loadSampleData() {
  return loadRecords(buildSampleData());
}

// Realistic Indian sample data, with every date relative to today.
import { today, addDays, addMonths, fmtDate } from './utils/dates.js';
import { uid } from './utils/format.js';
import { loadRecords } from './state.js';

const escX = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** A clearly-fake drawn invoice (SVG) used as the placeholder bill photo. */
export function invoiceSVG({ seller, address, gst, item, model, price, date, invoiceNo, kind = 'TAX INVOICE' }) {
  const base = Math.round(price / 1.18);
  const tax = price - base;
  const f = (n) => '₹' + n.toLocaleString('en-IN');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="820" viewBox="0 0 600 820">
  <rect width="600" height="820" fill="#fdfcf8"/>
  <rect x="0" y="0" width="600" height="8" fill="#0F766E"/>
  <text x="40" y="70" font-family="Helvetica,Arial,sans-serif" font-size="26" font-weight="700" fill="#111827">${escX(seller)}</text>
  <text x="40" y="98" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#6b7280">${escX(address)}</text>
  <text x="40" y="120" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#6b7280">GSTIN: ${escX(gst)}</text>
  <text x="560" y="70" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="15" font-weight="700" fill="#0F766E">${kind}</text>
  <text x="560" y="98" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#374151">No. ${escX(invoiceNo)}</text>
  <text x="560" y="120" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#374151">${escX(fmtDate(date))}</text>
  <line x1="40" y1="150" x2="560" y2="150" stroke="#e5e7eb" stroke-width="2"/>
  <text x="40" y="185" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#9ca3af">ITEM</text>
  <text x="430" y="185" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#9ca3af">QTY</text>
  <text x="560" y="185" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#9ca3af">AMOUNT</text>
  <text x="40" y="222" font-family="Helvetica,Arial,sans-serif" font-size="17" font-weight="600" fill="#111827">${escX(item)}</text>
  <text x="40" y="246" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#6b7280">${escX(model)}</text>
  <text x="440" y="222" font-family="Helvetica,Arial,sans-serif" font-size="16" fill="#111827">1</text>
  <text x="560" y="222" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="16" fill="#111827">${f(base)}</text>
  <line x1="40" y1="280" x2="560" y2="280" stroke="#e5e7eb" stroke-width="1"/>
  <text x="380" y="318" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#6b7280">Taxable value</text>
  <text x="560" y="318" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#374151">${f(base)}</text>
  <text x="380" y="346" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#6b7280">CGST 9%</text>
  <text x="560" y="346" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#374151">${f(Math.floor(tax / 2))}</text>
  <text x="380" y="374" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#6b7280">SGST 9%</text>
  <text x="560" y="374" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="14" fill="#374151">${f(Math.ceil(tax / 2))}</text>
  <rect x="360" y="396" width="200" height="54" rx="8" fill="#ecf5f3"/>
  <text x="376" y="430" font-family="Helvetica,Arial,sans-serif" font-size="15" font-weight="700" fill="#0F766E">TOTAL</text>
  <text x="548" y="430" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="19" font-weight="700" fill="#0F766E">${f(price)}</text>
  <text x="40" y="520" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#6b7280">Paid by UPI · Thank you for shopping with us</text>
  <text x="40" y="545" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#6b7280">Warranty as per manufacturer terms. Keep this invoice for claims.</text>
  <rect x="40" y="600" width="150" height="150" fill="none" stroke="#d1d5db" stroke-dasharray="6 6"/>
  <text x="115" y="680" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="12" fill="#9ca3af">QR</text>
  <text x="560" y="740" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="13" fill="#9ca3af">Authorised signatory</text>
  <text x="300" y="800" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="12" fill="#c0c4cc">SAMPLE DOCUMENT · NOT A REAL INVOICE</text>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export async function loadSampleData() {
  const t = today();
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
    act(id, 'purchase', `Bought from ${it.seller} for ₹${Number(it.price).toLocaleString('en-IN')}`, it.purchaseDate);
    act(id, 'add', 'Added to LifeLedger', addDays(it.purchaseDate, 1) > t ? t : addDays(it.purchaseDate, 1));
    return it;
  };
  const bill = (it, sellerInfo) => {
    R.documents.push({
      id: uid(), itemId: it.id, type: 'Bill', issueDate: it.purchaseDate, expiryDate: null, notes: `From ${it.seller}`, sample: true, createdAt: Date.now(),
      image: invoiceSVG({ seller: it.seller, item: it.name, model: [it.brand, it.model].filter(Boolean).join(' '), price: it.price, date: it.purchaseDate, ...sellerInfo }),
    });
  };
  const doc = (it, type, issueDate, expiryDate, notes, info) => R.documents.push({
    id: uid(), itemId: it.id, type, issueDate, expiryDate, notes, sample: true, createdAt: Date.now(),
    image: info ? invoiceSVG({ ...info, date: issueDate }) : null,
  });
  const schedule = (it, o) => { const s = { id: uid(), itemId: it.id, provider: '', policyNo: '', notes: '', createdAt: Date.now(), sample: true, ...o }; R.schedules.push(s); return s; };
  const log = (s, doneDate, cost, notes = '') => { R.scheduleLogs.push({ id: uid(), scheduleId: s.id, itemId: s.itemId, doneDate, cost, notes, sample: true }); act(s.itemId, 'serviceDone', `${s.title} done · ₹${cost.toLocaleString('en-IN')}`, doneDate); };

  // 1. iPhone — warranty active, ~4 months left
  const iphone = add({ name: 'iPhone 15', category: 'Electronics', brand: 'Apple', model: 'iPhone 15 · 128 GB · Black', serialNo: 'F2LXK9P1Q7', purchaseDate: addMonths(t, -8), price: 79900, seller: 'Croma, Koramangala', gstNo: '29AABCI1234F1Z5', warrantyMonths: 12, location: 'With me', serviceCentreName: 'Unicorn Apple Service, Indiranagar', serviceCentrePhone: '080 4567 8901' });
  bill(iphone, { address: '80 Feet Road, Koramangala, Bengaluru', gst: '29AABCI1234F1Z5', invoiceNo: 'CRM/24/88213' });

  // 2. Dell laptop — warranty ends in 12 days
  const dell = add({ name: 'Dell Inspiron 15 laptop', category: 'Electronics', brand: 'Dell', model: 'Inspiron 3530 · i5 · 16 GB', serialNo: '7HXQ2T3', purchaseDate: addMonths(addDays(t, 12), -12), price: 62490, seller: 'Dell Exclusive Store, Jayanagar', gstNo: '29AAACD1234K1Z2', warrantyMonths: 12, location: 'Study table', serviceCentreName: 'Dell Care Service Centre', serviceCentrePhone: '1800 425 4026' });
  bill(dell, { address: '4th Block, Jayanagar, Bengaluru', gst: '29AAACD1234K1Z2', invoiceNo: 'DES/JN/4471' });

  // 3. LG washing machine — service due this week
  const lg = add({ name: 'LG washing machine', category: 'Home appliances', brand: 'LG', model: '7 kg front load · FHM1207', serialNo: '308KWAB2Q101', purchaseDate: addMonths(t, -14), price: 32990, seller: 'Reliance Digital, HSR Layout', warrantyMonths: 24, location: 'Utility area', serviceCentreName: 'LG Service – HSR', serviceCentrePhone: '1800 315 9999', notes: 'Motor has 10-year warranty.' });
  bill(lg, { address: '27th Main, HSR Layout, Bengaluru', gst: '29AABCR5678M1Z9', invoiceNo: 'RD/HSR/10293' });
  const lgS = schedule(lg, { type: 'service', title: 'Washing machine service', intervalMonths: 6, nextDue: addDays(t, 3), provider: 'LG Service – HSR' });
  log(lgS, addMonths(addDays(t, 3), -6), 650, 'Drum cleaning + filter');

  // 4. Voltas AC — 6-monthly service + extended warranty
  const acPurchase = addMonths(t, -20);
  const ac = add({ name: 'Voltas 1.5T split AC', category: 'Home appliances', brand: 'Voltas', model: '1.5 Ton 3 Star Inverter · 183V', serialNo: 'VOL183V2209', purchaseDate: acPurchase, price: 41990, seller: 'Vijay Sales, Whitefield', warrantyMonths: 12, extendedWarrantyEnd: addMonths(acPurchase, 60), location: 'Bedroom', serviceCentreName: 'Voltas Service – Whitefield', serviceCentrePhone: '1800 266 4555', notes: 'Compressor covered for 5 years (extended warranty).' });
  bill(ac, { address: 'ITPL Main Road, Whitefield, Bengaluru', gst: '29AAACV4321P1Z1', invoiceNo: 'VS/WF/77821' });
  doc(ac, 'Warranty card', acPurchase, addMonths(acPurchase, 60), 'Extended compressor warranty – 5 years', { seller: 'Voltas Ltd', address: 'Extended warranty certificate', gst: '27AAACV0001A1Z9', item: 'Compressor warranty – 5 yrs', model: 'Plan EW-5', price: 2499, invoiceNo: 'EW-55190', kind: 'WARRANTY' });
  const acS = schedule(ac, { type: 'service', title: 'AC service', intervalMonths: 6, nextDue: addDays(t, 38), provider: 'Voltas Service – Whitefield' });
  log(acS, addMonths(addDays(t, 38), -12), 1200, 'Gas top-up check');
  log(acS, addMonths(addDays(t, 38), -6), 799, 'Wet service');

  // 5. Bosch drill — lent to Rahul 19 days ago, due 5 days ago (OVERDUE). Earlier lent to Arjun and returned.
  const drill = add({ name: 'Bosch power drill', category: 'Tools & equipment', brand: 'Bosch', model: 'GSB 500W Professional', serialNo: '3601A2C1F0', purchaseDate: addMonths(t, -10), price: 3299, seller: 'Amazon.in', warrantyMonths: 12, location: 'Tool box, balcony', serviceCentreName: 'Bosch Power Tools Service', serviceCentrePhone: '1800 266 1400' });
  bill(drill, { address: 'Online order', gst: '29AAICA3918J1ZE', invoiceNo: '402-7723811-01' });
  const a1 = addDays(t, -120);
  R.loans.push({ id: uid(), itemId: drill.id, borrowerName: 'Arjun Mehta', borrowerPhone: '+919845012345', lentDate: a1, expectedReturn: addDays(a1, 7), actualReturn: addDays(a1, 6), purpose: 'Hanging shelves', conditionBefore: 'Good', conditionAfter: 'Good', returnNotes: '', status: 'returned', cancelReason: '', sample: true });
  act(drill.id, 'lend', `Lent to Arjun Mehta · due back ${fmtDate(addDays(a1, 7)).slice(0, 6)}`, a1);
  act(drill.id, 'return', 'Returned by Arjun Mehta · good', addDays(a1, 6));
  const r1 = addDays(t, -19);
  R.loans.push({ id: uid(), itemId: drill.id, borrowerName: 'Rahul Sharma', borrowerPhone: '+919876543210', lentDate: r1, expectedReturn: addDays(t, -5), actualReturn: null, purpose: 'Wall mounting TV', conditionBefore: 'Good', conditionAfter: '', status: 'active', cancelReason: '', sample: true });
  drill.status = 'Lent out'; drill.holder = 'Rahul Sharma';
  act(drill.id, 'lend', 'Lent to Rahul Sharma · for wall mounting TV', r1);

  // 6. Sony headphones — lent to Priya, due in 2 days
  const sony = add({ name: 'Sony WH-1000XM5 headphones', category: 'Electronics', brand: 'Sony', model: 'WH-1000XM5 · Silver', serialNo: '5521874', purchaseDate: addMonths(t, -5), price: 29990, seller: 'Sony Center, MG Road', warrantyMonths: 12, location: 'Desk drawer', serviceCentreName: 'Sony Service Centre', serviceCentrePhone: '1800 103 7799' });
  bill(sony, { address: 'MG Road, Bengaluru', gst: '29AAACS2468Q1Z3', invoiceNo: 'SC/MG/3390' });
  const p1 = addDays(t, -5);
  R.loans.push({ id: uid(), itemId: sony.id, borrowerName: 'Priya Nair', borrowerPhone: '+919812345678', lentDate: p1, expectedReturn: addDays(t, 2), actualReturn: null, purpose: 'Flight to Delhi', conditionBefore: 'Like new', conditionAfter: '', status: 'active', cancelReason: '', sample: true });
  sony.status = 'Lent out'; sony.holder = 'Priya Nair';
  act(sony.id, 'lend', 'Lent to Priya Nair · for flight to Delhi', p1);

  // 7. Honda Activa — insurance renewal in 9 days, PUC expired
  const activa = add({ name: 'Honda Activa 6G', category: 'Vehicles', brand: 'Honda', model: 'Activa 6G DLX · KA 03 MX 4821', serialNo: 'ME4JF91XKN8012345', purchaseDate: addMonths(t, -26), price: 82000, seller: 'Sri Krishna Honda, BTM', warrantyMonths: 36, location: 'Parking B2', serviceCentreName: 'Sri Krishna Honda Service', serviceCentrePhone: '080 2668 1122' });
  bill(activa, { address: 'BTM 2nd Stage, Bengaluru', gst: '29AAFFS7788L1Z6', invoiceNo: 'SKH/VS/1182' });
  doc(activa, 'RC', activa.purchaseDate, addMonths(activa.purchaseDate, 180), 'Registration certificate · KA 03 MX 4821');
  doc(activa, 'Insurance', addDays(addMonths(t, -12), 9), addDays(t, 9), 'ICICI Lombard two-wheeler policy');
  doc(activa, 'PUC', addDays(addMonths(t, -6), -6), addDays(t, -6), 'Pollution under control certificate');
  schedule(activa, { type: 'renewal', title: 'Vehicle insurance', intervalMonths: 12, nextDue: addDays(t, 9), provider: 'ICICI Lombard', policyNo: '3005/2W/284471' });
  schedule(activa, { type: 'renewal', title: 'PUC certificate', intervalMonths: 6, nextDue: addDays(t, -6), provider: 'Any PUC centre' });
  const bikeS = schedule(activa, { type: 'service', title: 'Scooter service', intervalMonths: 4, nextDue: addDays(t, 52), provider: 'Sri Krishna Honda Service' });
  log(bikeS, addDays(t, 52 - 122), 1450, 'Oil change, brake pads');

  // 8. Philips mixer — under repair at Sharma Electronics, 3 days
  const mixer = add({ name: 'Philips mixer grinder', category: 'Home appliances', brand: 'Philips', model: 'HL7756 · 750W', serialNo: 'HL7756-22-0491', purchaseDate: addMonths(t, -16), price: 4499, seller: 'More Megastore', warrantyMonths: 24, location: 'Kitchen', serviceCentreName: 'Sharma Electronics', serviceCentrePhone: '98450 22113' });
  bill(mixer, { address: 'Bannerghatta Road, Bengaluru', gst: '29AAECM5566R1Z2', invoiceNo: 'MM/BG/55120' });
  R.repairs.push({ id: uid(), itemId: mixer.id, issue: 'Jar coupler broken, motor making noise', reportedDate: addDays(t, -3), serviceCentre: 'Sharma Electronics', cost: null, partsReplaced: '', underWarrantyClaim: 'yes', completedDate: null, notes: 'Job card #4471', status: 'open', sample: true });
  mixer.status = 'Under repair'; mixer.holder = 'Sharma Electronics';
  act(mixer.id, 'repair', 'Sent for repair to Sharma Electronics · Jar coupler broken · warranty claim', addDays(t, -3));

  // 9. Prestige induction — warranty expired 2 months ago, one past paid repair
  const ind = add({ name: 'Prestige induction cooktop', category: 'Home appliances', brand: 'Prestige', model: 'PIC 20 · 1600W', serialNo: 'PIC20-8891', purchaseDate: addMonths(t, -14), price: 2799, seller: 'Prestige Xclusive', warrantyMonths: 12, location: 'Kitchen', serviceCentreName: 'Prestige Service', serviceCentrePhone: '1800 102 2122' });
  bill(ind, { address: 'Banashankari, Bengaluru', gst: '29AABCT2233H1Z4', invoiceNo: 'PX/BN/2290' });
  const ir = addDays(t, -40);
  R.repairs.push({ id: uid(), itemId: ind.id, issue: 'Not heating — error E1', reportedDate: ir, serviceCentre: 'Sharma Electronics', cost: 450, partsReplaced: 'Sensor', underWarrantyClaim: 'no', completedDate: addDays(ir, 2), notes: '', status: 'done', sample: true });
  act(ind.id, 'repair', 'Sent for repair to Sharma Electronics · Not heating — error E1', ir);
  act(ind.id, 'repairDone', 'Repair done · ₹450 · Sensor replaced', addDays(ir, 2));

  // 10. Mattress — long warranty, furniture variety
  const bed = add({ name: 'Wakefit orthopaedic mattress', category: 'Furniture', brand: 'Wakefit', model: 'Queen · 6 inch', purchaseDate: addMonths(t, -30), price: 12999, seller: 'Wakefit.co', warrantyMonths: 120, location: 'Bedroom' });
  bill(bed, { address: 'Online order', gst: '29AABCW1122N1Z8', invoiceNo: 'WF-1192034' });

  await loadRecords(R);
}

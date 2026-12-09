// Add / edit item: step 1 (name + category) is all that's required.
import * as S from '../state.js';
import { openSheet, toast, confirm } from '../ui/core.js';
import { icon, catIcon } from '../ui/icons.js';
import { field, chips, bindChips, setErr, clearErrs, val, photoField, bindPhoto } from '../ui/components.js';
import { esc, validLandline, validTaxId, currencySymbol, currentRegion } from '../utils/format.js';
import { today, addMonths, fmtDate, daysFromToday, span, isValid } from '../utils/dates.js';
import { handleError } from '../actions.js';
import { samplePack } from '../sampleLocales.js';
import { go } from '../router.js';

const GUESS = [
  [/phone|iphone|galaxy|pixel|oneplus|redmi|laptop|macbook|tv\b|television|tablet|ipad|headphone|earbud|speaker|camera|monitor|router|watch.*(smart)|kindle|console|playstation/i, 'Electronics'],
  [/fridge|refrigerator|washing|\bac\b|air ?condition|microwave|oven|mixer|grinder|induction|geyser|purifier|\bro\b|chimney|fan|cooler|iron|vacuum|dishwasher|kettle/i, 'Home appliances'],
  [/sofa|bed|mattress|table|chair|wardrobe|almirah|shelf|desk|cupboard/i, 'Furniture'],
  [/car|bike|scooter|activa|scooty|motorcycle|splendor|pulsar|bullet|cycle\b|swift|creta|nexon/i, 'Vehicles'],
  [/watch|wallet|bag|sunglass|spectacle|ring|jewel|belt|shoe/i, 'Personal accessories'],
  [/drill|hammer|ladder|toolkit|tool|spanner|saw|screwdriver/i, 'Tools & equipment'],
  [/bat|racket|cricket|football|treadmill|dumbbell|yoga|bicycle|helmet|skate/i, 'Sports'],
];
const guessCategory = (name) => (GUESS.find(([re]) => re.test(name)) || [])[1] || '';

export function openItemForm(itemId = null) {
  const it = itemId ? S.getItem(itemId) : null;
  const v = (k) => (it ? it[k] ?? '' : '');
  const wm = it?.warrantyMonths ? String(it.warrantyMonths) : '12';
  const presetW = ['0', '6', '12', '24', '36'].includes(wm) ? wm : 'custom';
  const canStore = !it || ['Available', 'In storage'].includes(it.status);
  openSheet({
    title: it ? 'Edit item' : 'Add item',
    subtitle: it ? 'Changes are noted in the timeline — history is never lost' : 'Just a name and category. Everything else is optional.',
    size: 'tall',
    body: `
      ${field({ label: 'What is it?', name: 'name', value: v('name'), placeholder: 'e.g. Dell Inspiron laptop', attrs: 'autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="80"' })}
      <div class="field" data-field="category"><label>Category</label>
        ${chips('category', S.CATEGORIES.map((c) => [c, c, catIcon(c)]), v('category'), { cls: 'cat-chips' })}<p class="err"></p></div>

      <div class="wpreview" aria-live="polite"></div>

      <details class="more" ${it ? 'open' : ''}>
        <summary>${icon('plus', 18)}More details<span class="opt">purchase, warranty, bill photo…</span></summary>
        <div class="more-body">
          <h4 class="form-h">Purchase</h4>
          <div class="grid2">${field({ label: 'Brand', name: 'brand', value: v('brand'), placeholder: 'Dell', optional: true })}${field({ label: 'Model', name: 'model', value: v('model'), placeholder: 'Inspiron 3530', optional: true })}</div>
          <div class="grid2">${field({ label: 'Purchase date', name: 'purchaseDate', type: 'date', value: v('purchaseDate'), attrs: `max="${today()}"` })}${field({ label: 'Price', name: 'price', type: 'number', value: v('price'), prefix: currencySymbol(), placeholder: '0', attrs: 'inputmode="decimal" min="0"' })}</div>
          ${field({ label: 'Seller', name: 'seller', value: v('seller'), placeholder: `${samplePack(S.regionCode()).stores.phone}, ${samplePack(S.regionCode()).stores.online}…`, optional: true })}
          ${field({ label: `${currentRegion().tax} on bill`, name: 'gstNo', value: v('gstNo'), placeholder: currentRegion().taxPh, optional: true, attrs: `autocapitalize="characters" maxlength="${currentRegion().taxRe ? 15 : 25}"` })}

          <h4 class="form-h">Warranty</h4>
          <div class="field" data-field="warrantyMonths"><label>Warranty length</label>
            ${chips('wm', [['0', 'None'], ['6', '6 mo'], ['12', '1 yr'], ['24', '2 yr'], ['36', '3 yr'], ['custom', 'Custom']], presetW)}
            <div class="input-prefix mt8 wm-custom" ${presetW === 'custom' ? '' : 'hidden'}><input name="warrantyMonths" type="number" inputmode="numeric" min="1" max="600" value="${presetW === 'custom' ? esc(wm) : ''}" placeholder="Months"><span class="suffix">months</span></div>
            <p class="err"></p></div>
          ${field({ label: 'Extended warranty ends', name: 'extendedWarrantyEnd', type: 'date', value: v('extendedWarrantyEnd'), optional: true, hint: 'If you bought extra cover or an AMC' })}

          <h4 class="form-h">Bill & photo</h4>
          ${it ? '' : photoField('Bill photo', 'bill')}
          ${photoField('Item photo', 'photo', it?.photo || null)}

          <h4 class="form-h">Service & location</h4>
          ${field({ label: 'Service centre', name: 'serviceCentreName', value: v('serviceCentreName'), placeholder: 'Dell Care, Koramangala', optional: true })}
          ${field({ label: 'Service centre phone', name: 'serviceCentrePhone', type: 'tel', value: v('serviceCentrePhone'), placeholder: currentRegion().tollPh || currentRegion().phonePh, optional: true })}
          ${field({ label: 'Where is it kept?', name: 'location', value: v('location'), placeholder: 'Study table, store room…', optional: true })}
          ${field({ label: 'Serial number', name: 'serialNo', value: v('serialNo'), optional: true, attrs: 'autocapitalize="characters"' })}
          ${canStore ? `<div class="field"><label>Status</label>${chips('status', [['Available', 'In use'], ['In storage', 'In storage']], it?.status === 'In storage' ? 'In storage' : 'Available')}</div>` : ''}
          ${field({ label: 'Notes', name: 'notes', type: 'textarea', value: v('notes'), optional: true })}
        </div>
      </details>
      ${it ? `<div class="danger-zone">
        <button type="button" class="danger-link" data-delete>${icon('trash', 18)}Delete this item permanently</button>
        <p class="hint">For items added by mistake. If you sold or threw it away, use “Sold / disposed” instead — that keeps its history and costs.</p>
      </div>` : ''}`,
    footer: `<button class="btn primary block lg" data-submit>${icon('check', 18)}${it ? 'Save changes' : 'Save item'}</button>`,
    onMount({ el, close }) {
      const bill = it ? null : bindPhoto(el, 'bill');
      const photo = bindPhoto(el, 'photo', it?.photo || null);
      const nameIn = el.querySelector('[name=name]');
      const wmCustom = el.querySelector('.wm-custom');
      const wmIn = el.querySelector('[name=warrantyMonths]');
      const preview = el.querySelector('.wpreview');
      let catTouched = !!it;
      const get = bindChips(el, (name, value) => {
        if (name === 'category') { catTouched = true; setErr(el, 'category', ''); }
        if (name === 'wm') { wmCustom.hidden = value !== 'custom'; if (value === 'custom') wmIn.focus(); }
        upd();
      });
      const months = () => { const w = get('wm'); return w === 'custom' ? Number(wmIn.value) || 0 : Number(w) || 0; };
      const upd = () => {
        const pd = val(el, 'purchaseDate');
        const ext = val(el, 'extendedWarrantyEnd');
        const m = months();
        let end = pd && m ? addMonths(pd, m) : null;
        let label = 'Warranty';
        if (isValid(ext) && (!end || ext > end)) { end = ext; label = 'Extended warranty'; }
        if (!end) {
          preview.innerHTML = m && !pd && el.querySelector('details.more').open ? `<span class="wp muted">${icon('shield', 16)}Add the purchase date to work out the warranty end</span>` : '';
          return;
        }
        const left = daysFromToday(end);
        preview.innerHTML = left >= 0
          ? `<span class="wp ${left <= 30 ? 'amber' : 'green'}">${icon('shieldCheck', 16)}${label} till <strong>${fmtDate(end)}</strong> · ${span(left)} left</span>`
          : `<span class="wp red">${icon('shieldX', 16)}${label} ended <strong>${fmtDate(end)}</strong> · ${span(left)} ago</span>`;
      };
      ['purchaseDate', 'extendedWarrantyEnd', 'warrantyMonths'].forEach((n) => el.querySelector(`[name=${n}]`).addEventListener('input', upd));
      el.querySelector('details.more').addEventListener('toggle', upd);
      upd();
      nameIn.addEventListener('input', () => {
        if (catTouched) return;
        const g = guessCategory(nameIn.value);
        el.querySelectorAll('[data-chips=category] .chip').forEach((c) => { c.classList.toggle('on', c.dataset.val === g); c.setAttribute('aria-checked', c.dataset.val === g); });
      });
      if (!it) setTimeout(() => nameIn.focus(), 350);
      el.querySelector('[data-delete]')?.addEventListener('click', async () => {
        const ok = await confirm({ title: `Delete ${it.name}?`, message: 'This removes the item with its bills, documents, loans, repairs, services and timeline. It cannot be undone.', confirmLabel: 'Delete forever', danger: true });
        if (!ok) return;
        try {
          await S.deleteItem(it.id);
          await close();
          toast(`${it.name} deleted`);
          go('items', { replace: true });
        } catch (e) { handleError(e, el); }
      });
      el.querySelector('[data-submit]').addEventListener('click', async (ev) => {
        clearErrs(el);
        const details = el.querySelector('details.more');
        const openDetails = () => { details.open = true; };
        if (!val(el, 'name')) return setErr(el, 'name', 'Give it a name.');
        if (!get('category')) return setErr(el, 'category', 'Pick a category.');
        const price = val(el, 'price');
        if (price && (isNaN(Number(price)) || Number(price) < 0)) { openDetails(); return setErr(el, 'price', 'Enter a valid price.'); }
        const pd = val(el, 'purchaseDate');
        if (pd && pd > today()) { openDetails(); return setErr(el, 'purchaseDate', 'Purchase date can’t be in the future.'); }
        const gst = val(el, 'gstNo').toUpperCase();
        if (!validTaxId(gst)) { openDetails(); return setErr(el, 'gstNo', currentRegion().taxRe ? 'GSTIN looks wrong — it has 15 characters, like 29ABCDE1234F1Z5.' : `That ${currentRegion().tax} looks wrong — use letters, digits, spaces or dashes.`); }
        if (get('wm') === 'custom' && !(Number(wmIn.value) > 0)) { openDetails(); return setErr(el, 'warrantyMonths', 'Enter the warranty in months.'); }
        if (!validLandline(val(el, 'serviceCentrePhone'))) { openDetails(); return setErr(el, 'serviceCentrePhone', 'Use digits only, with + for a country code.'); }
        const btn = ev.currentTarget; btn.disabled = true;
        try {
          const id = await S.saveItem({
            id: it?.id, name: val(el, 'name'), category: get('category'), brand: val(el, 'brand'), model: val(el, 'model'),
            purchaseDate: pd, price, seller: val(el, 'seller'), gstNo: gst, warrantyMonths: months() || null,
            extendedWarrantyEnd: val(el, 'extendedWarrantyEnd'), serviceCentreName: val(el, 'serviceCentreName'),
            serviceCentrePhone: val(el, 'serviceCentrePhone'), location: val(el, 'location'), serialNo: val(el, 'serialNo'),
            notes: val(el, 'notes'), photo: photo.get(), status: canStore ? get('status') : undefined,
          }, { billImage: bill ? bill.get() : null });
          await close();
          toast(it ? 'Changes saved' : `${val(el, 'name')} added`);
          if (!it) go('item/' + id);
        } catch (e) { btn.disabled = false; handleError(e, el); }
      });
    },
  });
}

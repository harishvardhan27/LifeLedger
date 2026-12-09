import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { loadSampleData } from '../sample.js';
import { go } from '../router.js';
import { toast } from '../ui/core.js';
import { protectStorage } from '../pwa.js';
import { money, esc, firstName, currentCurrency } from '../utils/format.js';
import { samplePack, convert } from '../sampleLocales.js';
import { REGIONS } from '../utils/region.js';

// Built at render time so amounts use the country chosen/guessed for this device.
const slides = (P = samplePack(S.regionCode()), who = firstName(P.people[1])) => [
  {
    title: 'Everything you own,<br>in one calm place',
    text: 'Bills, warranties, services and repairs for your phone, laptop, AC, bike — no more digging through WhatsApp and drawers.',
    art: `<div class="ob-art a1">
      <div class="ob-card c1"><span class="ob-ic">${icon('laptop', 20)}</span><div><b>Dell laptop</b><i>Warranty · 12 days left</i></div><em class="amber"></em></div>
      <div class="ob-card c2"><span class="ob-ic">${icon('fan', 20)}</span><div><b>${esc(P.ac.brand)} AC</b><i>Service due in 3 days</i></div><em class="green"></em></div>
      <div class="ob-card c3"><span class="ob-ic">${icon('receipt', 20)}</span><div><b>Bill saved</b><i>${money(convert(P.prices.laptop, P.base, currentCurrency()))} · ${esc(P.stores.phone)}</i></div><em class="green"></em></div>
    </div>`,
  },
  {
    title: 'Know where your<br>things are right now',
    text: 'Lend something in 30 seconds. See who has it, when it’s due back, and send a polite reminder when it’s late.',
    art: `<div class="ob-art a2">
      <div class="ob-lend"><span class="ob-ic big">${icon('drill', 28)}</span>
        <div class="ob-arrow">${icon('arrowLR', 22)}</div>
        <span class="ob-avatar">R</span></div>
      <div class="ob-pill red">${icon('clock', 14)}With ${esc(who)} · 4 days overdue</div>
      <div class="ob-pill ghost">${icon('message', 14)}“Hi ${esc(who)}, just a reminder…”</div>
    </div>`,
  },
  {
    title: 'Your data stays<br>on your phone',
    text: 'No account. No server. Works offline. Export a backup file any time — it’s yours.',
    art: `<div class="ob-art a3"><div class="ob-phone"><div class="ob-lock">${icon('lock', 34)}</div><span></span><span></span><span class="short"></span></div></div>`,
  },
];

export function render(view) {
  const SLIDES = slides();
  document.body.classList.add('onboarding');
  view.innerHTML = `
    <section class="ob">
      <div class="ob-top"><span class="brand">${logo()}LifeLedger</span><button class="link-btn" data-skip>Skip</button></div>
      <div class="ob-track" tabindex="0">${SLIDES.map((s, i) => `<article class="ob-slide" data-i="${i}">${s.art}<h1>${s.title}</h1><p>${s.text}</p></article>`).join('')}</div>
      <div class="ob-dots">${SLIDES.map((_, i) => `<button class="${i ? '' : 'on'}" data-dot="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
      <div class="ob-cta">
        <button class="btn primary block lg" data-next>Next</button>
        <div class="ob-final" hidden>
          <label class="ob-region"><span>Your country</span>
            <select data-region aria-label="Your country">${REGIONS.map((r) => `<option value="${r.code}" ${r.code === S.regionCode() ? 'selected' : ''}>${r.flag} ${esc(r.name)}</option>`).join('')}</select>
            <small>Sets currency and phone format. You can change it in Settings.</small></label>
          <button class="btn primary block lg" data-sample>${icon('items', 18)}Try with sample items</button>
          <button class="btn secondary block lg" data-empty>Start empty</button>
        </div>
      </div>
    </section>`;
  const track = view.querySelector('.ob-track');
  const dots = view.querySelectorAll('[data-dot]');
  let idx = 0;
  const set = (i) => {
    idx = i;
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    const last = i === SLIDES.length - 1;
    view.querySelector('[data-next]').hidden = last;
    view.querySelector('.ob-final').hidden = !last;
    view.querySelectorAll('.ob-slide').forEach((s, k) => s.classList.toggle('in', k === i));
  };
  set(0);
  track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / track.clientWidth); if (i !== idx) set(i); }, { passive: true });
  const to = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
  view.querySelector('[data-next]').addEventListener('click', () => to(Math.min(idx + 1, SLIDES.length - 1)));
  dots.forEach((d) => d.addEventListener('click', () => to(Number(d.dataset.dot))));
  view.querySelector('[data-skip]').addEventListener('click', () => to(SLIDES.length - 1));
  const finish = async (sample) => {
    const b = view.querySelector(sample ? '[data-sample]' : '[data-empty]');
    b.disabled = true;
    try {
      await S.setRegionPrefs(view.querySelector('[data-region]').value);
      if (sample) await loadSampleData();
      await S.setMeta('onboarded', true, { silent: true });
      protectStorage();
      document.body.classList.remove('onboarding');
      go('home', { replace: true });
    } catch (e) { console.error(e); b.disabled = false; toast('Could not save on this device. Is private browsing on?', { tone: 'error' }); }
  };
  view.querySelector('[data-sample]').addEventListener('click', () => finish(true));
  view.querySelector('[data-empty]').addEventListener('click', () => finish(false));
}

export const logo = () => `<svg class="logo" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><path d="M10 8v16h12" fill="none" stroke="var(--on-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="11" r="3" fill="var(--on-accent)"/></svg>`;

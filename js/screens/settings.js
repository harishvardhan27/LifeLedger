import * as S from '../state.js';
import { icon } from '../ui/icons.js';
import { chips, bindChips, thumb } from '../ui/components.js';
import { confirm, dialog, toast, openSheet } from '../ui/core.js';
import { esc, money } from '../utils/format.js';
import { downloadFile } from '../utils/media.js';
import { today } from '../utils/dates.js';
import { loadSampleData } from '../sample.js';
import { back, go } from '../router.js';
import { canInstall, promptInstall, isStandalone, isIOS } from '../pwa.js';
import { getTheme, setTheme } from '../theme.js';
import { REGIONS, CURRENCIES, regionByCode } from '../utils/region.js';
import { APP_VERSION } from '../version.js';
import { daysFromToday, fmtDate } from '../utils/dates.js';

const MAX_IMPORT_BYTES = 150 * 1024 * 1024;

export function render(view) {
  const notif = 'Notification' in window ? Notification.permission : 'unsupported';
  const lb = S.meta('lastBackup', null);
  const lbText = lb ? (daysFromToday(lb) === 0 ? 'Last backup: today' : `Last backup: ${fmtDate(lb)} (${-daysFromToday(lb)} days ago)`) : 'No backup yet — save one now and then';
  view.innerHTML = `
    <header class="topbar with-back">
      <button class="icon-btn ghost" data-back aria-label="Back">${icon('left', 22)}</button>
      <div class="topbar-titles"><h1>Settings</h1></div>
    </header>

    <h3 class="sub-h">Reminders</h3>
    <section class="card set-card">
      <div class="set-row col"><div><strong>Remind me before</strong><small>Warranties and services show in “Needs attention” this many days ahead</small></div>
        ${chips('window', [['7', '7 days'], ['15', '15 days'], ['30', '30 days']], String(S.reminderWindow()))}</div>
      <div class="set-row"><div><strong>Notifications while open</strong><small>${notif === 'unsupported' ? 'Not supported in this browser' : notif === 'denied' ? 'Blocked in browser settings' : 'A heads-up for overdue items when you open the app. No background alerts — use “Add to calendar” for those.'}</small></div>
        ${notif === 'unsupported' || notif === 'denied' ? '' : `<input type="checkbox" class="switch" data-notif ${notif === 'granted' && S.meta('notify', false) ? 'checked' : ''} aria-label="Notifications while open">`}</div>
    </section>

    <h3 class="sub-h">Country & currency</h3>
    <section class="card set-card">
      <div class="set-row col"><div><strong>Region</strong><small>Phone numbers, number style and the tax number label on bills</small></div>
        <div class="region-grid">
          <label>Country<select data-region>${REGIONS.map((r) => `<option value="${r.code}" ${r.code === S.regionCode() ? 'selected' : ''}>${r.flag} ${esc(r.name)}</option>`).join('')}</select></label>
          <label>Currency<select data-currency>${CURRENCIES.map((c) => `<option value="${c}" ${c === S.currencyCode() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        </div>
        <small class="hint">Example: ${esc(money(125000))}. Changing currency only changes the symbol — amounts you already saved aren’t converted.</small></div>
    </section>

    <h3 class="sub-h">Appearance</h3>
    <section class="card set-card">
      <div class="set-row col"><div><strong>Theme</strong><small>Follow your phone, or pick one</small></div>
        ${chips('theme', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], getTheme())}</div>
    </section>

    <h3 class="sub-h">Your data</h3>
    <section class="card set-card">
      <button class="set-row btnrow" data-export><span class="set-ic">${icon('download', 18)}</span><div><strong>Export backup</strong><small class="${lb && daysFromToday(lb) > -30 ? '' : 'tone-text amber'}">${lbText}</small></div>${icon('right', 18)}</button>
      <label class="set-row btnrow"><span class="set-ic">${icon('upload', 18)}</span><div><strong>Import backup</strong><small>Restore from a LifeLedger file</small></div>${icon('right', 18)}<input type="file" accept="application/json,.json" hidden data-import></label>
      <button class="set-row btnrow" data-share><span class="set-ic">${icon('users', 18)}</span><div><strong>Family share</strong><small>Send selected items to a family member’s LifeLedger</small></div>${icon('right', 18)}</button>
      <a class="set-row btnrow" href="#/insights"><span class="set-ic">${icon('chart', 18)}</span><div><strong>Insights</strong><small>Spend, value by category, most-lent items</small></div>${icon('right', 18)}</a>
      <button class="set-row btnrow" data-sample><span class="set-ic">${icon('items', 18)}</span><div><strong>Load sample data</strong><small>Ten realistic items to explore the app</small></div>${icon('right', 18)}</button>
      <button class="set-row btnrow danger" data-clear><span class="set-ic">${icon('trash', 18)}</span><div><strong>Clear all data</strong><small>Permanently delete everything on this device</small></div>${icon('right', 18)}</button>
    </section>
    <p class="hint pad-x storage-est"></p>

    <h3 class="sub-h">App</h3>
    <section class="card set-card">
      ${isStandalone() ? `<div class="set-row"><span class="set-ic">${icon('smartphone', 18)}</span><div><strong>Installed</strong><small>You’re using the installed app</small></div></div>`
        : `<button class="set-row btnrow" data-install><span class="set-ic">${icon('smartphone', 18)}</span><div><strong>Install app</strong><small>${canInstall() ? 'Add LifeLedger to your home screen — works offline' : isIOS() ? 'In Safari: tap Share, then “Add to Home Screen”' : 'Use your browser menu → “Install app” or “Add to Home screen”'}</small></div>${icon('right', 18)}</button>`}
    </section>

    <h3 class="sub-h">About & privacy</h3>
    <section class="card about">
      <p><strong>LifeLedger</strong> — know what you own, where it is, and what needs attention.</p>
      <ul>
        <li>${icon('lock', 15)}Your data stays on this device, in your browser’s storage. No account, no server, no tracking.</li>
        <li>${icon('bell', 15)}Reminders are honest: the app checks when you open it. For alerts on your phone, use “Add to calendar”.</li>
        <li>${icon('download', 15)}Clearing browser data deletes LifeLedger data too — export a backup now and then.</li>
      </ul>
      <p class="muted sm">Version ${APP_VERSION} · Free and open source (MIT licence) · Works offline · No account needed</p>
    </section>`;

  Promise.all([navigator.storage?.estimate?.().catch(() => null), navigator.storage?.persisted?.().catch(() => null)]).then(([e, persisted]) => {
    const el = view.querySelector('.storage-est');
    if (!el) return;
    const parts = [];
    if (e && e.usage) parts.push(`Using about ${(e.usage / 1048576).toFixed(1)} MB on this device`);
    parts.push(`${S.data.items.length} items, ${S.data.documents.length} documents`);
    if (persisted === true) parts.push('storage protected from automatic clean-up');
    else if (persisted === false) parts.push('the browser may clear storage when space runs low — install the app and keep backups');
    el.textContent = parts.join(' · ');
  });

  view.querySelector('[data-back]').addEventListener('click', () => back('home'));
  view.querySelector('[data-region]').addEventListener('change', async (e) => {
    const r = regionByCode(e.target.value);
    await S.setRegionPrefs(r.code, r.currency);
    toast(`${r.name} · ${r.currency}`);
  });
  view.querySelector('[data-currency]').addEventListener('change', async (e) => {
    await S.setRegionPrefs(S.regionCode(), e.target.value);
    toast(`Currency set to ${e.target.value}`);
  });
  bindChips(view, async (name, v) => {
    if (name === 'window') { await S.setMeta('reminderWindow', Number(v)); toast(`Reminding ${v} days ahead`); }
    if (name === 'theme') setTheme(v);
  });
  view.querySelector('[data-notif]')?.addEventListener('change', async (e) => {
    if (e.target.checked) {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { e.target.checked = false; toast('Notifications were not allowed', { tone: 'info' }); return; }
      await S.setMeta('notify', true, { silent: true });
      toast('You’ll get a heads-up while the app is open');
    } else await S.setMeta('notify', false, { silent: true });
  });

  view.querySelector('[data-export]').addEventListener('click', async () => {
    const json = S.exportData();
    downloadFile(`lifeledger-backup-${today()}.json`, JSON.stringify(json), 'application/json');
    await S.setMeta('lastBackup', today());
    toast(`Backup saved · ${json.counts.items} items`);
  });
  view.querySelector('[data-import]').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) { toast('That file is too large to be a LifeLedger backup.', { tone: 'error' }); return; }
    let json;
    try { json = S.validateBackup(JSON.parse(await f.text())); } catch (err) { toast(err.user ? err.message : 'That file isn’t a LifeLedger backup.', { tone: 'error' }); return; }
    const n = (json.data.items || []).length;
    const family = json.kind === 'family-share';
    const choice = await dialog({
      title: family ? `Add ${n} shared item${n === 1 ? '' : 's'}?` : `Restore backup with ${n} item${n === 1 ? '' : 's'}?`,
      message: family ? 'They’ll be added next to your items. Nothing of yours is changed.' : 'Replace removes what’s on this device first. Merge only adds what’s missing.',
      iconName: 'upload',
      buttons: family ? [{ label: 'Cancel', value: false }, { label: 'Add items', value: 'merge', kind: 'primary' }] : [{ label: 'Cancel', value: false }, { label: 'Merge', value: 'merge' }, { label: 'Replace', value: 'replace', kind: 'primary' }],
    });
    if (!choice) return;
    try {
      const { added, skipped } = await S.importData(json, choice);
      toast(`${choice === 'replace' ? 'Restored' : 'Added'} ${added} records${skipped ? ` · ${skipped} invalid entries skipped` : ''}`);
      go('home');
    } catch (err) { toast(err.user ? err.message : 'Import failed — the file may be damaged.', { tone: 'error' }); console.error(err); }
  });
  view.querySelector('[data-share]').addEventListener('click', familyShare);
  view.querySelector('[data-sample]').addEventListener('click', async () => {
    if (S.data.items.some((i) => i.sample)) { toast('Sample data is already loaded', { tone: 'info' }); return; }
    if (S.data.items.length && !(await confirm({ title: 'Add sample items?', message: 'Ten sample items are added next to yours. You can remove just the samples later.', confirmLabel: 'Add samples' }))) return;
    await loadSampleData();
    toast('Sample data loaded');
    go('home');
  });
  view.querySelector('[data-clear]').addEventListener('click', async () => {
    if (!(await confirm({ title: 'Delete everything?', message: `This permanently removes ${S.data.items.length} items with all bills, loans, repairs and history from this device. Export a backup first if you might need it.`, confirmLabel: 'Delete all', danger: true }))) return;
    await S.clearAll();
    toast('All data cleared');
    go('home');
  });
  view.querySelector('[data-install]')?.addEventListener('click', async () => {
    if (canInstall()) { await promptInstall(); return; }
    dialog({ title: 'Install LifeLedger', message: isIOS() ? 'In Safari, tap the Share button, then “Add to Home Screen”.' : 'Open your browser menu (⋮) and choose “Install app” or “Add to Home screen”.', iconName: 'smartphone' });
  });
}

function familyShare() {
  const items = S.liveItems().sort((a, b) => a.name.localeCompare(b.name));
  if (!items.length) { toast('Add items first', { tone: 'info' }); return; }
  openSheet({
    title: 'Family share', subtitle: 'Pick items to send. They import it in their LifeLedger → Settings → Import.',
    body: `<div class="pick-list">${items.map((i) => `<label class="row pick check-row"><input type="checkbox" value="${i.id}">${thumb(i, 'sm')}<div class="row-main"><div class="row-title">${esc(i.name)}</div><div class="row-sub">${esc(i.category)} · ${S.docsOf(i.id).length} docs</div></div></label>`).join('')}</div>`,
    footer: `<button class="btn primary block lg" data-go disabled>${icon('share', 18)}<span>Select items</span></button>`,
    onMount({ el, close }) {
      const btn = el.querySelector('[data-go]');
      const sel = () => [...el.querySelectorAll('input:checked')].map((c) => c.value);
      el.addEventListener('change', () => { const n = sel().length; btn.disabled = !n; btn.querySelector('span').textContent = n ? `Share ${n} item${n > 1 ? 's' : ''}` : 'Select items'; });
      btn.addEventListener('click', async () => {
        const json = S.exportData(sel());
        const name = `lifeledger-share-${today()}.json`;
        const file = new File([JSON.stringify(json)], name, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: 'LifeLedger items' }); close(); return; } catch { /* fall back to download */ }
        }
        downloadFile(name, file, 'application/json');
        close();
        toast('Share file saved — send it to your family member');
      });
    },
  });
}

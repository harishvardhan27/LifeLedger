# LifeLedger

**Know what you own. Know where it is. Never miss what needs attention.**

**Live app:** https://harishvardhan27.github.io/LifeLedger/

LifeLedger is a free, open-source, offline-first app for your phone. It keeps track of the things you own: their bills, warranties, services, repairs and renewals, and who you've lent them to. Your data stays on your phone. There is no account, no server, no tracking and no ads.

It's India-first but works anywhere. Pick your **country and currency** when you start, or later in Settings. That sets the currency (₹1,25,000 · $125,000 · 125.000 €), the phone format, and the tax-number label on bills (GSTIN, VAT, ABN…). About 30 countries are built in, and you can lend to people abroad by typing their number with + and the country code. The sample data matches your country too: local names, shops, prices in your currency, and the right vehicle checks (PUC in India, MOT in the UK, TÜV in Germany…).

## Features

- **Needs attention:** warranties ending soon, services and renewals due, overdue loans and open repairs, all in one list on Home.
- **Items:** name and category are all you need. You can also add the purchase date, price, seller, GSTIN, warranty, extended warranty or AMC, serial number, service centre, location and photos.
- **Bills & documents:** photograph bills, warranty cards, insurance, PUC and manuals. Photos are compressed on the device.
- **Lending:** lend an item in seconds and see who has it and when it's due back. Send a polite WhatsApp reminder, then record the return with its condition. An item can't be lent twice or sent for repair while it's lent out.
- **Something broke?:** one tap shows whether the item is under warranty, the bill, and the service centre's number to call.
- **Repairs:** log what happened, the cost and parts replaced. Repair costs count towards the total cost of owning the item.
- **Services & renewals:** recurring schedules with a calendar view, and *Add to calendar* (.ics) for real phone alerts.
- **Search** across items, people, sellers, serial numbers and notes.
- **Insights:** spending, value by category and the items you lend most.
- **Backup & family share:** export everything to a file and import it on another phone. You can also send selected items to a family member.
- **Country & currency:** about 30 countries, 32 currencies, and an "Other country" option.
- Light and dark themes, installable as an app, and works completely offline.

## Privacy & safety

- **All data stays on your device** in the browser's IndexedDB. Nothing is uploaded anywhere.
- **No third-party requests.** No analytics, fonts, CDNs or trackers, and a strict Content-Security-Policy blocks anything from other sites.
- **Imported files are treated as untrusted.** Every record in a backup or family-share file is rebuilt from a strict schema. Unknown fields are dropped and unsafe values are rejected.
- **No background tracking.** Reminders are checked when you open the app. For alerts, add the dates to your phone's calendar.
- **Updates never surprise you.** A new version waits until you tap *Update*.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

> **Important:** because nothing is stored online, uninstalling the app or clearing your browser data deletes your LifeLedger data too. Use **Settings → Export backup** regularly. The app reminds you every 30 days.

## Install on your phone

LifeLedger is a Progressive Web App (PWA). Open the hosted link once, then:

- **Android (Chrome):** tap *Install* in the app, or open the menu **⋮** and choose *Install app*.
- **iPhone (Safari):** tap **Share** and choose *Add to Home Screen*.

After the first visit it works without internet.

## Run it yourself

There's no build step. It's plain HTML, CSS and JavaScript modules.

```bash
git clone https://github.com/harishvardhan27/LifeLedger.git
cd lifeledger
python -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```

The service worker is skipped on `127.0.0.1` so you always see fresh code while developing. Add `?sw` to the URL to test offline mode locally.

### Checks & tests

```bash
npm test          # unit tests for dates, currency and phone formats per country, tax IDs, import sanitising
npm run check     # every import resolves, every module is in the offline cache, versions match
```

Both need Node.js 20 or newer. There are no dependencies to install.

## Hosting

Any static host that serves HTTPS works, for example GitHub Pages, Netlify, Cloudflare Pages or Vercel. A GitHub Actions workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs the checks and publishes to GitHub Pages on every push to `main`. To turn it on, go to **Settings → Pages → Source → GitHub Actions**.

## Releasing a new version

1. Bump `APP_VERSION` in `js/version.js` and `VERSION` in `sw.js`, and keep them the same.
2. If you added a JS file, add it to the `SHELL` list in `sw.js`. `npm run check` catches this.
3. Push. Installed apps show *"A new version is ready"* the next time they're opened.

## Project layout

```
index.html            app shell + CSP
manifest.json, sw.js  PWA manifest and offline service worker
css/styles.css        design system (light/dark tokens, components)
js/app.js             boot, routing, tab bar, banners
js/state.js           all data rules: possession, loans, repairs, schedules, backup/import
js/db.js              small IndexedDB wrapper (one transaction per action)
js/actions.js         bottom-sheet flows (lend, return, repair, schedule…)
js/screens/*.js       one file per screen
js/ui/*.js            sheets, dialogs, toasts, icons, components
js/utils/region.js    country table: calling code, mobile rule, currency, tax label
js/sampleLocales.js   per-country sample data (names, shops, cities, vehicles, prices)
js/utils/*.js         dates, money/phone formatting, image compression, .ics
tests/                node:test unit tests
scripts/              repository checks
```

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

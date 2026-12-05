# Privacy

LifeLedger is designed to know nothing about you.

## What is stored, and where

Everything you enter stays in your browser's storage (IndexedDB) **on your device only**. That includes items, bills, photos, loans, repairs, schedules and settings. The app has no server, accounts, login, analytics, crash reporting or ads.

The only other thing kept on the device is your theme choice (light, dark or system), stored in `localStorage`.

## Network requests

After the app is loaded, it makes **no network requests** apart from checking its own website for a newer version of the app. A Content-Security-Policy in `index.html` blocks requests to any other site.

Some actions open other apps, and only when you tap them:

- **WhatsApp reminder** opens `wa.me` with the message you see. Nothing is sent until you press send in WhatsApp.
- **Call** opens your phone's dialler.
- **Share / Add to calendar / Export** hand a file to your phone's share sheet or downloads.

## Backups and family share

Backup files are plain JSON and include your photos. **They are not encrypted.** Store them somewhere you trust and share them only with people you trust. When you import a file, LifeLedger checks every record and discards anything that isn't valid LifeLedger data.

## Deleting your data

- **Settings → Clear all data** deletes everything.
- **Edit item → Delete this item permanently** deletes one item and everything attached to it.
- Uninstalling the app or clearing site data in your browser also deletes everything.

## Notifications

If you turn them on, notifications are shown only while the app is open. Nothing runs in the background.

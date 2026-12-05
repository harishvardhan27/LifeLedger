# Security

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Use GitHub's **"Report a vulnerability"** button on this repository's *Security* tab (private vulnerability reporting). Include the steps to reproduce and, if possible, a sample file.

We aim to reply within 7 days.

## Threat model

LifeLedger has no backend, so the main risks are on the device:

| Risk | Mitigation |
|---|---|
| A malicious backup or family-share file injecting script | Every imported record is rebuilt from a strict schema (`sanitizeRecord` in `js/state.js`). IDs are limited to `[A-Za-z0-9_-]`, images must be `data:image/…` with no quotes or whitespace, dates must be `YYYY-MM-DD`, numbers must be finite, enums fall back to defaults and unknown fields are dropped. All user text is HTML-escaped when rendered (`esc`). Tests live in `tests/logic.test.mjs`. |
| Script injection in general | A strict CSP with `script-src 'self'`: no inline scripts, no `eval` and no third-party code. |
| Data leaking to third parties | No third-party requests (CSP `connect-src 'self'`), `no-referrer` policy, no analytics, and fonts are system fonts. |
| A stale or compromised cached app | The service worker only caches same-origin files, and a new version activates only when the user taps *Update*. |
| Data loss | Storage persistence is requested, the app reminds you to back up every 30 days, and destructive actions need confirmation. |

## Known limitations

- Backups are **not encrypted**.
- Anyone who can unlock your phone and open the browser can see your LifeLedger data. Use your phone's screen lock.
- Hosting the app on a domain you don't control means trusting that host to serve the real files. Self-host or use your own GitHub Pages fork if that matters to you.

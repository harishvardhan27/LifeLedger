# Contributing

Thanks for helping. LifeLedger stays deliberately simple:

- **No build step, no dependencies.** Plain HTML, CSS and ES modules served as-is.
- **No network calls, no third-party code.** Anything that sends data off the device won't be merged.
- **Mobile-first.** Test at 360–414px wide with large tap targets (44px or more), and check both light and dark themes.
- **Never hard-code ₹ or +91.** Use `money()` / `currencySymbol()` for amounts, `normPhone()` / `fmtPhone()` for phones and `currentRegion().tax` for the tax label. Use `fmtDate()` for dates.
- **Adding a country** is one line in `js/utils/region.js`. The tests check that its example number passes its own mobile rule.

## Workflow

1. Fork the repo and create a branch.
2. Run it locally with `python -m http.server 8080` and open http://localhost:8080.
3. Make your change. Data rules belong in `js/state.js`. Screens only render and call into it.
4. Run `npm test` and `npm run check`. Both must pass.
5. If you change any file the app ships, bump the version in **both** `js/version.js` and `sw.js`.
6. Open a pull request that describes what changed and how you tested it on a phone.

## Rules worth knowing

- **Escape every piece of user text** you put into HTML with `esc()`.
- **Store changes go through `run()`/`db.tx()`,** so each user action is a single transaction. Throw a `UserError` to abort with a friendly message.
- **New fields** must be added to `SCHEMA` in `js/state.js`, or they'll be dropped on import.
- **New JS files** must be added to `SHELL` in `sw.js`, or the app breaks offline. `npm run check` will tell you.

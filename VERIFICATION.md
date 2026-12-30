# Verifying Daymark

Use a fresh checkout for these checks. The browser tests use invented accounts and isolated Chrome profiles. The host tests create temporary SQLite databases and listen on temporary loopback ports. They do not need a Tailscale account or a running Daymark service.

## Automated tests

From a Git checkout, run `bash tests/install.sh` to check a fresh install, a failed download, and a repeat install. It uses a temporary home and a local archive of `HEAD` instead of downloading from GitHub.

Install Node.js 24 or newer. From the project root, run the 40 tests for dates, prices, account history, storage, the HTTP server, and startup.

```sh
node --test tests/*.test.cjs
```

The other 47 tests use Google Chrome and the Playwright library. If you already have Playwright on the Node module path, skip the installation command.

```sh
npm install --no-save --package-lock=false playwright
node --test --test-concurrency=1 --test-timeout=45000 tests/browser.cjs tests/host-browser.cjs
```

To run all 87 tests together, use the same setup and run this command.

```sh
node --test --test-concurrency=1 --test-timeout=45000 tests/*.test.cjs tests/browser.cjs tests/host-browser.cjs
```

|Suite|What it checks|
|---|---|
|[Account history](tests/accounts.test.cjs)|Grouping by email, aliases, distinct services, reactivation, independent claims, and overlapping withdrawal windows.|
|[Plans and recommendations](tests/plans.test.cjs)|Published rates by currency and billing interval, purchase channel persistence, repeated periods, expired access, ties, unknown dates, eligibility and range boundaries.|
|[Dates and totals](tests/model.test.cjs)|Calendar days, daylight saving time, month ends, leap years, paid-through access, and separate totals by currency.|
|[Browser storage](tests/storage.test.cjs)|First visit, empty lists, blocked or full storage, unreadable records, and conflicts between tabs.|
|[Standalone browser](tests/browser.cjs)|Account entry, dates, filters, pointer and emulated touch drag, keyboard navigation, Undo, privacy, calendar, and JSON backups.|
|[Mac host](tests/host.test.cjs)|Durability across restarts, device ownership, private address selection, request validation, compression, and competing writes.|
|[Mac startup](tests/command.test.cjs)|Immediate readiness, delayed readiness during a permission prompt, and timeout without a live service or a real wait.|
|[Shared browser](tests/host-browser.cjs)|Updates between two browsers, reconnecting with a draft, stale responses, concurrent edits, and importing a backup without restoring a record another device deleted during review.|

The [past subscription](README.md#add-a-past-subscription) checks cover a new email, an email with no services, multiple completed periods, and a past period for a currently active service. They verify the date range, claim history, active counts, spend, renewals, privacy, reloads, backup import, and visibility in a second browser.

The [email finder](README.md#choose-an-email-for-your-next-subscription) checks use two browsers with a temporary host. They verify that disconnecting hides the ranking, another purchase invalidates a recommendation without losing a draft, and ending access makes the email available again. The standalone tests also cover old custom values, manual prices, free plans, privacy and optional USD suggestions.

The [suspension checks](README.md#flag-a-suspended-login) exercise reports with no plan, multiple providers on one email, aliases, independent billing and past records, quick actions and Undo, privacy, filtering, deletion, backup import and restoring access. Two browsers also check a suspension arriving during a save, an open actions menu, a host restart and a live recommendation.

## Check a Mac installation

Use [the setup guide](README.md#share-one-list-across-devices) to start the host. These checks use the configured shared list. Use a disposable account for any edits.

1. Run `daymark status` on the Mac. Open the local address there and the private address on another device signed in to the same Tailscale account.
2. Add an email on one device. The other visible page should show it within a few seconds. Add a second service there and check the count on the Mac.
3. Edit the same record on both devices. Save one copy. Saving the second copy should show a conflict and keep the draft open.
4. Choose **Withdrawal claimed** on an active service. Its reminder should close on both devices while access stays active. Undo should restore the reminder.
5. Export a backup. Run `daymark stop` and check that an open page reports **Offline**. Run `daymark start` and check that the same entries return.

## Initial release checks

The original verification used macOS, Node.js 26, Chrome, and WebKit. It exercised the Mac host through loopback, its Tailscale name, and its private IP. Repeated starts kept one process. Stopping removed both listeners. A restart preserved the database. A temporary home directory isolated the optional login link.

The layout checks covered light and dark themes, keyboard focus, narrow screens, large text spacing, reduced motion, and the offline and import states. Browser touch input was emulated. Testing did not include a second physical device on another network, an actual logout, or a full assistive technology audit.

An early standalone test showed sample data on one reload. It did not recur in 92 follow-up attempts. The regression test now verifies the saved identity, status, and exact records across reloads.

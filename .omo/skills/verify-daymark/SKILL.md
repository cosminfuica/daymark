---
name: verify-daymark
description: Verify Daymark's offline browser UI in isolated Chrome. Use for manual regression checks, reproducing a user journey, or capturing proof of what survives a reload.
---

# Verify Daymark

Read the [feature map](features/README.md) and the selected recipe. Use only the bundled examples and invented accounts.

## Launch

Open the checkout's `index.html` directly. No build, server, port, credentials, migrations, or environment file are needed. A fresh browser generates the examples. **Do not serve this directory over HTTP.** That selects the shared Mac API instead of browser storage.

Use the **browser** skill's owned engine on macOS with Google Chrome. Run these blocks in one OmO JS kernel from the project root. For a separate worktree, set `root` to its absolute path and `proof` to a new directory in the main checkout's `.checks/verify-daymark/`. Keep proof outside all cleanup targets.

```js
const { join } = await import('node:path')
const { pathToFileURL } = await import('node:url')
const { existsSync, mkdirSync, readdirSync, statSync } = await import('node:fs')
const { loadOmowright } = await import(`${env('OMO_PACKAGE_DIR')}/plugin/skills/browser/scripts/omowright.mjs`)
const { omowright } = await loadOmowright()
const root = process.cwd()
const url = pathToFileURL(join(root, 'index.html')).href
const proof = join(root, '.checks', 'verify-daymark', crypto.randomUUID())
mkdirSync(proof, { recursive: true })
print(proof)
const browser = await omowright.connectPipe({
  browserPath: omowright.detectBrowsers().find(b => b.installed && b.id === 'chrome').binary,
  browserArgs: ['--headless']
})
```

Chrome runs over a pipe. OmO on macOS owns a fresh profile per connection. Never supply `--user-data-dir` or attach to another browser. Parallel runs need separate connections and evidence directories. Tabs on one connection share the book.

From here, run **Cleanup** on success or failure. Open the file and require the first-run state before driving:

```js
const page = await browser.newTab(url)
await omowright.emulate(page, 'desktop-1440')
const at = selector => page.locator(selector)
await at('#dashboard').waitFor({ state: 'visible', timeout: 5000 })
```

## Doctor

Run `await doctor(true)` on launch. Run `await doctor()` first after any unexpected result. This checks the live tab and exact checkout without resetting the page. A changed checkout needs a fresh launch.

```js
const doctor = async (fresh = false) => {
  const state = await page.evaluate(() => ({
    file: location.href.split('#')[0], title: document.title,
    ready: document.querySelector('#dashboard').checkVisibility()
      && document.querySelector('#failure').hidden && document.querySelector('#connection').hidden
      && !document.querySelector('#page-error').textContent,
    sample: !document.querySelector('#demo').hidden,
    count: document.querySelector('#result-count').textContent,
    saved: localStorage.getItem('daymark.book.v1') !== null
  }))
  print(state)
  await Bun.write(join(proof, `doctor-${Date.now()}.json`), JSON.stringify(state, null, 2))
  if (state.file !== url || !state.ready || !/^Daymark · (Email accounts|Calendar)$/.test(state.title)
      || (fresh && (!state.sample || state.saved || state.count !== '5 emails · 7 plans'))) {
    throw Error('Wrong or unavailable Daymark instance')
  }
}
await doctor(true)
```

Stop on failure. Record the URL, count and visible error. Never clear a profile to make the check pass.

## Drive

Use the selectors and expected results in the map. Start with **Find email** for a smoke check. Drive clicks, typing, selections and navigation through OmO. Use `evaluate` only for observations. Wait for the specified state, not a timer.

Run the matching [repository tests](../../../VERIFICATION.md#automated-tests) too. For the offline browser suite, use Node 24+, Chrome and Playwright on the Node module path:

```sh
node --test --test-concurrency=1 --test-timeout=45000 tests/browser.cjs
```

The optional `./daymark` CLI controls a real Mac service on port 4387. Leave it alone. For shared-mode regression tests use `tests/host-browser.cjs` with the same flags. It uses a temporary database and loopback port, not a physical second device.

## Evidence

Define `capture` before the first action. Call it for the initial screen, the action or filled form, and each outcome. Use unique names per feature and entry point.

```js
const capture = async (id, action) => {
  const path = join(proof, id)
  // The list starts at zero opacity. An early snapshot can omit the saved row.
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running'),
    undefined, { timeout: 5000 })
  const tree = omowright.compactSnapshot(await page.snapshot())
  await Bun.write(path + '.json', JSON.stringify({ action, tree }, null, 2))
  await Bun.write(path + '.png', await page.screenshot())
}
await capture('start', 'Open index.html in a fresh profile')
```

Inspect the screenshots and accessible text. After a save, reload and verify the same record in the UI. Save a read-only check of the stored data alongside it. For exports, inspect the downloaded file too. Never seed by writing storage, call internal setters, or use test endpoints. Mock only at an existing external boundary. For any test or dry-run mode, observe actual requests and file changes before claiming it skipped an effect.

## Cleanup

Close only the connection you created, even after a failed drive. `close()` reaps Chrome and removes its managed profile. Check the process, directory, and evidence:

```js
const child = browser.browserProcess
await browser.close()
const profile = child.spawnargs.find(a => a.startsWith('--user-data-dir=')).slice('--user-data-dir='.length)
const files = readdirSync(proof).filter(f => statSync(join(proof, f)).size > 0)
const receipt = { pid: child.pid, exited: child.exitCode !== null || child.signalCode !== null,
  profileGone: !existsSync(profile), files }
await Bun.write(join(proof, 'cleanup.json'), JSON.stringify(receipt, null, 2))
print(receipt)
```

Require `exited`, `profileGone`, and all expected files. Reopen the result screenshot and record after teardown. Report the evidence path, test exit status, and outcome per entry point. Keep incomplete attempts separate from passing runs.

## Helpers

No project helper to install. `at`, `doctor`, and `capture` live only in the kernel. Use a fresh launch for another sample book after the first save.

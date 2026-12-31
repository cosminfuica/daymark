# Find an email for a new subscription

Find a login whose access ended, review the suggested plan, and record a new subscription on that email.

## Sub-features

- `no-history` explains why a service has no recommendation.
- `idle` excludes emails with active plans.
- `reuse` opens a new draft and saves it without copying the sample book.

## How to get to it (user POV)

On **Overview**, choose **Find email** beside **Filter**. Select a service. Choose **Use email** on the recommendation.

## Driving it with OmO

Preconditions: fresh samples, visible emails, and the `at` and `capture` functions from the skill.

1. **Check a miss.** Require **No matching email**, **No past end dates recorded for this service**, and no **Use email**.

```js
await at('#find-email').click()
await at('#find-service').selectOption('GLM')
await capture('finder-miss', 'Find email: select GLM')
```

2. **Check eligibility.** Choose **Codex / ChatGPT** and **Only emails with no active plans**. Require `personal@example.com` as the sole candidate. `alex@work.example` still has access.

```js
await at('#find-service').selectOption('Codex')
await at('#idle-only').check()
await capture('finder-match', 'Select Codex and restrict to idle emails')
```

3. **Review the draft.** Expect `personal@example.com`, Codex, Plus, **Active**, and today's signup date. Check the warning about replacing examples. Stop if the draft differs.

```js
await at('#use-email').click()
await at('#editor[open]').waitFor()
await capture('finder-draft', 'Use email: review the new subscription')
```

4. **Save and reopen.** The list must show only `personal@example.com`, one active Codex Plus plan, `1 email · 1 plan`, and **Stored in this browser**. Compare the saved record with the UI.

```js
await at('#save').click()
await at('#editor').waitFor({ state: 'hidden' })
await page.reload()
await at('#rows [data-grab]').waitFor()
await capture('finder-saved', 'Add subscription and reload the file')
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('daymark.book.v1')))
await Bun.write(join(proof, 'finder-book.json'), JSON.stringify(saved, null, 2))
print(saved)
```

## Gotchas

The visible service label includes ChatGPT, but the option value is `Codex`. The idle checkbox alone cannot prove exclusion of a busy candidate on this seed. Use the `Find email` case in `tests/browser.cjs` for that comparison. Saving replaces all examples. A missing dated Codex login at launch fails this journey. Do not substitute another email or write a fixture into storage.

# Save an email without a plan

Keep a login for later without adding a subscription or increasing spend.

## Sub-features

- `empty-account` saves a login with no service.
- `duplicate` rejects another copy of the same email.

## How to get to it (user POV)

Choose **Add account** on Overview or Calendar. Select **Email only**. On a narrow screen the button reads **Add**.

## Driving it with OmO

Preconditions: fresh samples for each entry point. The first save replaces the examples.

1. **Enter.** Stay on Overview for one pass. For the other, run `await at('a[href="#calendar"]').click()` and `await at('#calendar-view').waitFor()`. Open the form with `await at('#add').click()`.
2. **Prepare.** Run `await at('#account').fill('qa@example.com')` and `await at('#email-only').check()`. Capture **Save email** and the absence of service and billing fields.
3. **Save.** `await at('#save').click()` closes the editor. Wait for `await at('#editor').waitFor({ state: 'hidden' })`. On Calendar, expect no events and return with `await at('a[href="#overview"]').click()`.
4. **Reopen.** `await page.reload()` shows `qa@example.com`, **No services yet**, `1 email · 0 plans`, and `$0.00`. Confirm one inactive account and one stored record with an empty `service`.
5. **Reject a duplicate.** Repeat steps 1–3 on Overview with `QA@example.com`, stopping at the save click. The editor must stay open with **That email is already listed** in `#edit-error`. Capture the error. Press `await page.keyboard.press('Escape')` and click `await at('#accept').click()` on **Discard changes**. Reload and verify only the original remains.

## Gotchas

**Add service** and **Add another account** start with a service, not an empty login. A plus alias is a separate address. Sample emails are not saved records and cannot prove duplicate detection.

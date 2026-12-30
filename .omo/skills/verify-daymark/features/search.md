# Search accounts

Find an email or a service without changing the account totals.

## Sub-features

- `email` matches a login across its plans.
- `service` limits the rows on a matching email.
- `clear` recovers the full list after a miss.

## How to get to it (user POV)

Choose **Overview**. Use **Search emails and services** above the list.

## Driving it with OmO

Preconditions: fresh samples, visible emails, **All**, no filter chips.

1. **Email.** `await at('#search').fill('alex@work.example')` shows `1 email · 2 plans`, Codex and Cursor.
2. **Service.** `await at('#search').fill('Cursor')` leaves `1 email · 1 plan`. The account still says `2 of 2 services active`. Capture both counts.
3. **Miss.** `await at('#search').fill('missing@example.invalid')` shows **No matching accounts** and **Clear filters**.
4. **Recover.** `await at('#reset').click()` clears the input, returns focus to it and restores `5 emails · 7 plans` in `#result-count`.

## Gotchas

The placeholder changes with screen width. Use `#search`. Masking clears the query and excludes email addresses from matches. **No subscriptions yet** means the book is empty, not that the search missed.

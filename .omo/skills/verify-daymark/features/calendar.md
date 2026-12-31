# Browse subscription dates

Browse the monthly agenda and narrow it to a day with a marked subscription event.

## Sub-features

- `month` moves between months and returns to today.
- `day` shows only events on a selected date.

## How to get to it (user POV)

Choose **Calendar** in the top navigation or open `index.html#calendar` directly. Select a marked day on a wide screen.

## Driving it with OmO

Preconditions: fresh samples at desktop width. Start each pass on Overview.

1. **Enter.** Run `await at('a[href="#calendar"]').click()`. For the direct-link pass, run `await page.goto(url + '#calendar')` followed by `await page.reload()` instead. Changing only the hash skips startup. Wait for `await at('#calendar-view .event').waitFor()`. Record the month in `#calendar-view h2` and the event count in `#result-count`.
2. **Navigate.** `await at('#next').click()` advances the month. `await at('#prev').click()` returns to the recorded month. Advance again and use `await at('#today').click()` to restore it.
3. **Select.** Run `const day = await page.evaluate(() => document.querySelector('#calendar-view button[data-date]').dataset.date)`. Click ``await at(`[data-date="${day}"]`).click()``. The button now has `aria-pressed="true"`. Capture the selected date and check that every `.agenda time` has `datetime` equal to `day`, with at least one result.
4. **Restore.** `await at('#whole-month').click()` restores the original event count. `await at('a[href="#overview"]').click()` returns to **Email accounts**.

## Gotchas

Sample dates move with the local day. Use the date on a marked button, not a hard-coded day number. The compact layout omits the grid. A desktop run with no marked date fails the day check. Record the month and missing data instead of passing on navigation alone.

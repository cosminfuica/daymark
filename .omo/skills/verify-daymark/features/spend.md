# Check recurring spend

Compare monthly and annual estimates for renewing plans, then see which plans have access.

## Sub-features

- `estimate` shows each currency separately.
- `access` opens the active plan list.

## How to get to it (user POV)

Choose **Monthly spend** in the top summary on **Overview** or **Calendar**. Choose **View active plans** in the estimate.

## Driving it with OmO

Preconditions: fresh samples with prices visible. Run the sequence once from each view.

1. **Enter.** Start on Overview. For the second pass, click `await at('a[href="#calendar"]').click()` and wait for `await at('#calendar-view').waitFor()`.
2. **Compare.** `await at('#spend').click()` opens **Estimated spend**. Capture `#panel .cost` showing USD, `$188.32` per month and `$2,259.88` per year. The panel identifies sample data.
3. **Inspect.** `await at('#cost-plans').click()` returns to Overview. Wait for `await at('#filter-tags [data-reset="filter"]').waitFor()`. Expect **Active plans**, `4 emails · 6 plans`, and no `personal@example.com` heading.
4. **Restore.** `await at('#filter-tags [data-reset="filter"]').click()` restores `5 emails · 7 plans`. The monthly total stays `$188.32`.

## Gotchas

Use the summary button, not the monthly amount on an email. The examples include a yearly charge. Multiplying the rounded monthly display by 12 gives the wrong annual amount. An ending plan can still have access without a recurring charge.

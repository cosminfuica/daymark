<div align="center">
  <a name="readme"></a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.svg">
    <img src=".github/readme/banner-light.svg" alt="Daymark - Which email did you subscribe with?" width="100%">
  </picture>

  <p>Daymark groups subscriptions by email. Check access, renewals, withdrawal windows, and spending by currency. Work offline or share one list across your devices through a Mac.</p>

  <p>
    <a href="https://github.com/cosminfuica/daymark/stargazers"><img src="https://img.shields.io/github/stars/cosminfuica/daymark?style=social" alt="GitHub stars"></a>
    &nbsp;
    <a href="#quick-start"><img src="https://img.shields.io/static/v1?label=browser&amp;message=offline&amp;color=176342" alt="Works offline in a browser"></a>
    &nbsp;
    <a href="#configuration"><img src="https://img.shields.io/static/v1?label=Mac%20host&amp;message=Node.js%2024%2B&amp;color=005f72" alt="Optional Mac host requires Node.js 24 or newer"></a>
  </p>

  <p>
    <a href="#quick-start"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/cta-start-dark.svg"><img src=".github/readme/cta-start-light.svg" alt="Get started" height="44"></picture></a>
    &nbsp;
    <a href="https://github.com/cosminfuica/daymark/archive/refs/heads/main.zip"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/cta-download-dark.svg"><img src=".github/readme/cta-download-light.svg" alt="Download ZIP" height="44"></picture></a>
  </p>

  <p>
    <a href="#how-it-works"><b>How it works</b></a> &middot;
    <a href="#quick-start"><b>Quick start</b></a> &middot;
    <a href="#usage"><b>Usage</b></a> &middot;
    <a href="#configuration"><b>Configuration</b></a> &middot;
    <a href="#contributing"><b>Contributing</b></a>
  </p>

https://github.com/user-attachments/assets/40114f31-82dc-452e-b429-0328b8ee287a

  <p align="center">
    <picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-1-dark.svg"><img src=".github/readme/spec-1-light.svg" alt="First run: Open index.html" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-2-dark.svg"><img src=".github/readme/spec-2-light.svg" alt="Offline storage: Browser profile" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-3-dark.svg"><img src=".github/readme/spec-3-light.svg" alt="Backup file: Plain-text JSON" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-4-dark.svg"><img src=".github/readme/spec-4-light.svg" alt="Service presets: 8 plus custom services" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-5-dark.svg"><img src=".github/readme/spec-5-light.svg" alt="Shared host: macOS" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-6-dark.svg"><img src=".github/readme/spec-6-light.svg" alt="Host runtime: Node.js 24+" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-7-dark.svg"><img src=".github/readme/spec-7-light.svg" alt="Private access: Tailscale" width="25%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/spec-8-dark.svg"><img src=".github/readme/spec-8-light.svg" alt="Shared storage: SQLite" width="25%"></picture>
  </p>
</div>

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg"><img src=".github/readme/rule-light.svg" alt="" width="100%"></picture>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-preview-dark.webp"><img src=".github/readme/tile-preview-light.webp" alt="Sample walkthrough: compare the plans on one email, find a login for Codex, check monthly and annual spend, then review the calendar." width="66%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-stack-1-2-dark.webp"><img src=".github/readme/tile-stack-1-2-light.webp" alt="Find a login to reuse: compare last end dates. Check the next deadline: track each signup separately." width="33%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-feature-3-dark.webp"><img src=".github/readme/tile-feature-3-light.webp" alt="Check your spending: total costs by currency." width="33%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-feature-4-dark.webp"><img src=".github/readme/tile-feature-4-light.webp" alt="Track access after canceling: record the last paid day." width="33%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-feature-5-dark.webp"><img src=".github/readme/tile-feature-5-light.webp" alt="Skip suspended logins: flag an email and service." width="33%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-code-dark.webp"><img src=".github/readme/tile-code-light.webp" alt="Share one list across devices: run ./daymark start on a Mac with Node.js 24+ and Tailscale." width="66%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/tile-list-dark.webp"><img src=".github/readme/tile-list-light.webp" alt="Purchased via: Official website, Apple App Store, Google Play or Other." width="33%"></picture>
</p>

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg"><img src=".github/readme/rule-light.svg" alt="" width="100%"></picture>

## How it works

```mermaid
flowchart LR
  A[Email or login] --> B[Service and plan] --> C[Dates and price]
  C --> D[Calendar and spending]
```

You enter the details from your receipt. Daymark keeps each signup period, even when you return to the same plan. **Daymark never buys, cancels, or files a withdrawal for you.** Make those changes with the provider, then record them here.

## Quick start

On macOS or Linux, run this command in Terminal to install Daymark in `~/Daymark`:

```sh
curl -fsSL https://raw.githubusercontent.com/cosminfuica/daymark/main/install.sh | bash
```

The [installer](install.sh) downloads the app from `main` and leaves any existing `~/Daymark` untouched. Prefer not to run a script? [Download the ZIP](https://github.com/cosminfuica/daymark/archive/refs/heads/main.zip) and unzip it instead.

Open `index.html` in the installed or unzipped folder with your browser. Keep the folder in place so the browser can find your saved list. Daymark works offline without Node.js or a server. On your first visit, the footer shows:

```text
5 emails · 7 plans
```

> [!TIP]
> Try **Find email** with **Codex**. The sample recommendation is `personal@example.com`. The work email still has access.

Choose **Add account** and enter an email or login name. Select **Email only** to save it without a service. Otherwise, choose a service and plan, check the purchase date and price, then save. Your first save replaces the examples. To start empty, dismiss **Sample data**.

## Usage

| To do this | In Daymark |
|---|---|
| Put another service on an email | Choose **Add service** or **+** beside the email. Daymark suggests an unused service. To reuse a plan on a different email, open **Subscription actions** and choose **Add another account**. |
| Record a purchase | Set **Purchased via**, **Billing cycle**, and **Currency**. Check the [suggested price](PRICING.md) against your receipt for the whole cycle. Override it or enter a missing price. Use **Other** and **Custom plan** for names outside the catalog. |
| Compare logins | Choose **Collapse all** to keep names and statuses visible. **Active** counts emails with access to at least one service. **Inactive** includes empty accounts. The top summary counts plans, even when two plans share a service. |
| Find an earlier end date | Open **Filter**, choose a service, and sort by **End date**. **Ended from** and **Ended through** include both days. The header shows the latest matching end. Undated emails sort last and disappear from date ranges. **Reset** clears the filters. |
| Add a past subscription | Open the email's history and choose **Add past subscription**. The same action on a service also fills in the plan. For a new email, choose **Ended**. Enter **Ended on** and choose **Save past subscription**. |
| Check upcoming dates | Choose **Calendar**. On wider screens, select a marked day to narrow the list. An earlier period opens history. A current entry opens its editor. |
| Reorder services | With the default sort, drag the six-dot handle above or below another service on the same email. You can also tap the handle and choose **Move up** or **Move down**. |
| Update a plan | Drag the handle sideways onto an action, or drag the service on a collapsed email. You can also tap the handle, press Enter, or open **Subscription actions**. Press Escape or release outside the targets to cancel. |
| Undo a quick update | While the confirmation is visible, check the email and choose **Undo**, `Cmd+Z` on Mac, or `Ctrl+Z` on Windows. |

For example, after you cancel with a provider, choose **Stop renewal**. The charge drops out of recurring spend, but the login stays active through **Access until**. Use **End now** only if access ended today.

## Configuration

<a name="share-one-list-across-devices"></a>
<details>
<summary><b>How do I share one list across devices?</b></summary>

Use an awake Mac signed in to macOS with Node.js 24 or newer and [Tailscale](https://tailscale.com/download) running. Daymark looks for `tailscale` in `/usr/local/bin` or `/opt/homebrew/bin`. No npm packages are required.

Run the host commands from the Daymark folder (`cd ~/Daymark` if you used the installer):

| Command | What it does |
|---|---|
| `./daymark start` | Starts the service and prints its addresses. It runs until you stop it or log out. You can close Terminal or lock the screen. |
| `./daymark status` | Shows the addresses and login setting. |
| `./daymark start --login` | Also starts the service at future macOS logins. Sign in after a reboot. |
| `./daymark restart` | Reloads code without changing records or the login setting. |
| `./daymark stop` | Stops both listeners and disables login startup. Keeps the database. |

Open **On this Mac** locally. On another untagged device signed in to the same Tailscale account, open **Your Tailscale devices**. Try the private IP if the name fails. The green **Mac mini** label identifies the shared list. It starts empty.

Daymark listens on loopback and the Mac's Tailscale IPv4 address on port `4387`. The private listener checks [device ownership](https://tailscale.com/docs/reference/tailscale-cli#whois). Anyone with local access to the Mac can open the loopback address. There is no Daymark password. The URLs use HTTP. [Tailscale encrypts traffic between devices](https://tailscale.com/docs/concepts/tailscale-encryption). **Never expose this port to the public internet.**

Visible tabs check for saves every three seconds. If **Offline** appears, the tab keeps the last saved view. Keep it open to retain your draft. Save again after reconnecting. If another device changed that record, review the newer version first.

To run `daymark` outside the project folder, use this optional link if `~/.local/bin` is on your `PATH`:

```sh
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/daymark" "$HOME/.local/bin/daymark"
```

</details>

<details>
<summary><b>How do I back up my list or move it to the Mac?</b></summary>

The local file saves to one browser profile. Moving the file or clearing site data can make that list unavailable. The shared list lives in `~/Library/Application Support/Daymark/book.sqlite` on the Mac. Keep the folder private.

1. Open the original file in the browser profile you used to save your records.
2. In **Settings and backups**, choose **Export backup**. Keep the JSON private. It contains emails, prices, notes, history, and suspension reports in plain text.
3. Open the destination list. Choose **Import backup** on the empty page or in settings and select the JSON file.
4. Review the counts and warnings. An older backup can include a suspension you cleared. Choose **Import accounts**.
5. Check the shared list on another device. Use the shared address for future edits.

Daymark imports only entries shown as new and skips duplicates added during review. It never uploads the browser copy automatically. Keep a separate backup of the shared list too.

</details>

<a name="choose-an-email-for-your-next-subscription"></a>
<details>
<summary><b>Which email does Daymark suggest?</b></summary>

Choose **Find email** and select a service. Daymark compares the most recent end date for each email and suggests the one that has gone longest without that service. If one login ended in October and another ended in March and again in December, October wins.

Daymark skips current access, scheduled plans, reported suspensions, and unknown latest ends for that service. **Access until** includes the selected day. Select **Only emails with no active plans** to exclude other active services too. **Use email** fills in the form. Review the details after you buy.

Daymark ignores case and surrounding spaces when grouping emails, but keeps plus aliases separate. Filters narrow service rows without changing the account totals or the overall summary.

</details>

<a name="flag-a-suspended-login"></a>
<details>
<summary><b>How do I flag a suspended login?</b></summary>

Choose **Mark suspended** in the service menu and confirm the email and service. Without a plan, use **Add account** or **Add service** and set **Status** to **Suspended**. After upgrading, refresh open tabs before your first report.

The red **Suspended** status covers every plan and store for that email and service. Codex and ChatGPT share one service, as do Antigravity and Gemini. Both names in each pair share suspension checks and **Find email** history. Reports sync on the shared list, travel with backups, and survive deletion of the last plan. Find reports under **Filter**, **Show**, **Suspended logins**.

Daymark blocks new starts, scheduled subscriptions, and resumed renewals for that login. Existing charges still count. You can record past periods, changes to billing, or claims. When access returns, select the red **Suspended** badge and confirm **Clear suspension**. Clearing a report never starts a plan.

</details>

<a name="add-a-past-subscription"></a>
<details>
<summary><b>How do I keep past periods, renewals, and claims separate?</b></summary>

Use **Ended** for a completed period. Enter the date access ended, no later than today. The price is optional. Daymark shows the end in history and on the calendar without adding recurring spend.

Use **Canceled** if renewal stopped. Enter the last paid day in **Access until**. Access includes that day. **Resume renewal** restores the recurring estimate without resetting the signup date. **Start today** keeps earlier dates, the current price, and notes for the new period.

Neither status needs a signup date. If you know it, open **Earlier dates and notes** to record it and any claim. Without a signup date, Daymark skips the withdrawal estimate. Update the Mac host and refresh older tabs before saving end-only records. Older versions cannot read them.

If two reminders overlap, check the start date under **Current** or **Earlier**. **Withdrawal claimed** records today and closes just that reminder. It does not change access or billing. **Clear claim** restores the reminder if the window is still open.

</details>

<details>
<summary><b>How does Daymark estimate deadlines and costs?</b></summary>

- **Withdrawal windows** lists open reminders in date order. The 14-day setting uses day 13 as a safety margin. Signup is day 1, so a March 1 signup shows **Ends today** on March 13. Renewals do not restart the clock. Choose **Custom date** or **Off** to override it. Check your purchase terms and [EU consumer guidance](https://europa.eu/youreurope/citizens/consumers/shopping/returns/) for eligibility and deadlines.
- **Latest start** means a new period. To correct the original signup or set a different renewal schedule, edit **First subscribed** or **First billing date after signup**. A monthly plan billed on January 31 returns to March 31 after February.
- **Monthly spend** shows monthly and annual estimates by currency. Daymark counts 52 weekly payments per year and never combines currencies. An asterisk means a price is missing. **Free** selects **No subscription** and adds no recurring cost.

</details>

<details>
<summary><b>How do I hide personal details or switch themes?</b></summary>

Use the eye button to mask emails and prices on the overview and calendar until you turn it off or reload. The editor reveals the account. Masking only changes the display. Never enter passwords, payment details, or access tokens.

Choose the system, light, or dark theme in settings. Each browser keeps its own preference. The sunrise and moonrise illustrations were made for Daymark with ImageGen. Interface icons come from [Lucide](https://lucide.dev/), service marks from [Lobe Icons](https://github.com/lobehub/lobe-icons), and the bundled typeface is [Geist](https://github.com/vercel/geist-font).

</details>

## Contributing

Clone the repository with Git:

```sh
git clone --quiet https://github.com/cosminfuica/daymark.git
cd daymark
```

Use Node.js 24 or newer. To run the same Oxlint checks as CI, install the development dependencies:

```sh
npm ci
npm run lint
```

The model, storage, and host tests need only Node.js:

```sh
node --test tests/*.test.cjs
```

For the browser tests, install Google Chrome and [set up Playwright](VERIFICATION.md#automated-tests). Then run:

```sh
node --test --test-concurrency=1 --test-timeout=45000 tests/browser.cjs tests/host-browser.cjs
```

[Open an issue](https://github.com/cosminfuica/daymark/issues) with steps to reproduce the problem and say whether you opened the file or the shared address. Use sample data instead of attaching a personal backup. See the [design notes](DESIGN.md) and [verification guide](VERIFICATION.md).

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/contribute-dark.svg"><img src=".github/readme/contribute-light.svg" alt="Contributions are open. Run the checks above before sending a pull request." width="100%"></picture>

## License

This repository does not specify a license for Daymark's code. The bundled assets have separate licenses for [Geist](assets/geist-OFL.txt), [Lucide](assets/lucide-LICENSE.txt), and [Lobe Icons](assets/lobe-icons-LICENSE.txt). Service names and marks identify the accounts you track.

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/outro-dark.svg">
    <img src=".github/readme/outro-light.svg" alt="Open index.html to try the sample accounts." width="100%">
  </picture>
  <p><a href="#readme">Back to top</a></p>
</div>

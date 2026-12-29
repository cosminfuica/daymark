# Daymark

Daymark tracks subscriptions by email address. See which services are active on each login, when you first subscribed, when you last started a plan, and how long you have left to record a withdrawal.

![Daymark showing sample accounts, renewal dates, and withdrawal countdowns](docs/overview.png)

## Use it on one device

Download or clone this repository. Open [index.html](index.html) from the project folder in your browser. Keep the assets and scripts beside it. The standalone page works offline and stores your records in that browser profile.

## Share one list across devices

Use a Mac that stays awake and signed in. The host needs Node.js 24 or newer and a running Tailscale client. Daymark looks for the Tailscale command in `/usr/local/bin` or `/opt/homebrew/bin`. The app uses built-in Node modules and needs no package installation.

```sh
git clone https://github.com/cosminfuica/daymark.git
cd daymark
./daymark start
```

Use `./daymark` from the project folder. To run `daymark` from any folder, add this link if `~/.local/bin` is on your PATH.

```sh
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/daymark" "$HOME/.local/bin/daymark"
```

### Host commands

|Command|What it does|
|---|---|
|`daymark start`|Start in the background. Closing Terminal leaves Daymark running.|
|`daymark status`|Print the addresses and the login setting.|
|`daymark restart`|Reload the app after a code change. Keep the records and login setting.|
|`daymark start --login`|Also start Daymark whenever you sign in to macOS.|
|`daymark stop`|Stop both addresses and turn off login startup. Keep the data.|

Without the login option, the app runs until you stop it or log out. Screen lock is fine. Keep the mini awake, signed in and connected to Tailscale. After a reboot, sign in to macOS first.

### Open it from another device

1. Connect the device to [Tailscale](https://tailscale.com/download) using the same account as the Mac mini.
2. Open the **Your Tailscale devices** address from `daymark status`. Bookmark it. Use the private IP address if the name does not resolve.
3. Use **On this Mac** in a browser on the mini. The green **Mac mini** label identifies the shared list. All three addresses use the same records.

Daymark listens on the mini's loopback address and its Tailscale IPv4 address on port 4387. The private listener uses [Tailscale identity](https://tailscale.com/docs/reference/tailscale-cli#whois) to allow untagged devices owned by the same Tailscale user. Anyone with local access to the mini can also open its loopback address. There is no separate Daymark password. The URL uses HTTP. [Tailscale encrypts traffic between devices](https://tailscale.com/docs/concepts/tailscale-encryption). Do not expose this port to the public internet.

Open tabs check for new saves every three seconds while visible. If the mini disconnects, an open tab keeps the last saved view and shows **Offline**. Keep the tab open to retain a draft. After it reconnects, save the draft again. If another device changed that same record, review the newer version before reapplying your edits.

### Bring over your current records

1. Open the [original local page](index.html) in the browser profile you used before. It still works offline.
2. In **Settings and backups**, choose **Export backup**.
3. Open the shared address. Choose **Import backup** on the empty page or in settings.
4. Choose the JSON file. Review the counts and select **Import accounts**.
5. Check the email list on another connected device. Use the shared address on every device for future edits.

The original browser copy stays separate. Daymark never uploads it automatically. The import adds only entries marked as new during review and skips any duplicates added in the meantime.

## Start with an email

Choose **Add account** and enter the address or login name. Select **Email only** if you have no services to add yet. The shared page starts empty. The standalone file shows examples until your first save or until you choose **Sample data ×**.

Use **Add service** or **+** on an email to reuse that address. The form suggests the next unused service. To use the same plan on a second address, choose **… → Add another account**.

1. Select **Service** and **Plan**. The list includes Codex, Claude Code, Antigravity, Cursor, Kimi, GLM, ChatGPT, Gemini, GitHub Copilot and Perplexity. Choose **Other** to type a service or **Custom plan** to type a tier. Daymark remembers saved names.
2. Set **Status** and **Purchased via**. Use **Google Play** for Android, **Apple App Store** for Apple purchases, or **Official website** for direct billing. Existing records without a store show **Not recorded**.
3. Check **Subscribed on**, **Billing cycle** and **Currency**. A matching [published rate](PRICING.md) fills in the price for the whole billing cycle. You can change it. For an unlisted store rate, select a previous price or enter the amount from your receipt.
4. Save the subscription. **Free** sets **No subscription** so a free login stays out of active plans and recurring spend.

- **All**, **Active** and **Inactive** count email addresses. If even one service has access, the email is active. **Inactive** includes saved emails without services.
- Each email shows its earliest recorded subscription, latest start, active service count and recurring monthly spend. Two plans for the same service count as one service. The banner counts individual plans. **Collapse all** keeps the service names and statuses in view.
- **Filter** narrows the service rows. For example, **Inactive services** can show a canceled plan on an otherwise active email. The email summary still covers the whole account. The banner covers your whole list.
- Addresses are grouped ignoring case and surrounding spaces. A plus alias stays separate. Never enter passwords, payment details or access tokens.

## Choose an email for your next subscription

1. Select **Find email** beside the filter on the overview.
2. Choose a service such as **Claude Code**. Daymark compares each email’s most recent end date for that service and recommends the one that has gone longest without it.
3. Check **Only emails with no active plans** to exclude addresses that still have access to another service.
4. Select **Use email** or an alternative address. Review the prefilled subscription and save it after you buy. Daymark never purchases a subscription.

Suppose one address last ended in October. Another ended in March and again in December. Daymark suggests the October address. The December return is the second address’s most recent end.

Current access, scheduled subscriptions, a reported suspension and an unknown latest end date exclude an email for that service. **Access until** includes the selected day. **End now** makes an otherwise eligible login available immediately. Emails without a known end date stay out of the ranking. The recommendation uses your saved records, so record any changes you made with the provider.

## Flag a suspended login

- On a saved service, choose **… → Mark suspended** and confirm the email and service. If you have no subscription to record, choose **Add account** or **Add service**, select the service and set **Status → Suspended**.
- The email keeps a warning even when collapsed or after you delete the last plan. **Filter → Show → Suspended logins** finds all reports. **Find email** lists affected logins separately. The email suggestions in an active subscription form also skip suspended logins for the selected service.
- Daymark warns you in the editor and blocks new starts, scheduled subscriptions and resumed renewals for that login. You can still add ended periods, update existing billing, stop renewal, end a plan or record a withdrawal claim.
- Once you can use the service again, select the warning and confirm **Clear suspension**. You can also clear it in the editor without losing the draft. Clearing a report never starts a plan.

A report covers all plans and purchase channels for that email and service. For example, **Claude** and **Claude Code** match. Separate service entries such as **Codex** and **ChatGPT** each need their own report. Other emails stay available.

Daymark only knows about suspensions you report. It cannot stop a purchase on a provider’s site or cancel an existing charge. An active plan still counts toward spend until you record a billing change. Reports sync on the shared list and travel with backups. After upgrading, refresh any open tabs before you add the first report.

## Filter by end date

Open **Filter** on the overview. On narrow screens use the sliders icon. Choose **Service** and set **Sort by** to **End date**, then choose **Oldest first** or **Newest first**. Use **Ended from** and **Ended through** to narrow the results. Both boundaries are inclusive.

The filter can match a period saved by **Start today**. The email header shows the latest matching end. Undated emails sort last and drop out when a date range is set. Use **Find email** for a ranking that also excludes current access. Remove an active filter with its ×, or use **Reset** to clear the filters.

## Add a past subscription

1. For a new email, choose **Add account** and set **Status** to **Ended**. For an existing email, open its history and choose **Add past subscription**. The same shortcut in a service's **…** menu also fills in its service and plan.
2. Enter **Subscribed on** and **Ended on**. Both dates can be today or earlier. The end must be on or after the start.
3. Optionally enter the price for that period. If you already made a withdrawal claim, record its date under **Earlier dates and notes**.
4. Choose **Save past subscription**.

Each past period has its own editable entry, even if you currently pay for the same service on the same email. It appears in the history and calendar without changing active access, recurring spend or renewals. A recent signup can still have an open withdrawal reminder.

Daymark warns you if you manually add the same email, service, plan and dates twice, including a period saved by **Start today**. Two existing plans can still end on the same day. Backups preserve each ended record by its ID.

Use **Canceled** with **Access until** when you stopped renewal but still have paid access. Leave that date blank if you do not know when access ended.

## Make a quick update

Drag the six dots next to a service onto an action and release. On a collapsed email, drag the service itself. Tap the same control or press Enter to choose an action without dragging. Press Escape or release outside the targets to cancel. The **…** menu offers the same actions.

|Action|What Daymark records|
|---|---|
|Start today|Starts a new period today. It keeps earlier dates, price and notes. A new withdrawal estimate starts unless tracking was explicitly turned off on the previous paid period.|
|Stop renewal|Removes the recurring charge from estimates. Access stays active through the date shown.|
|Resume renewal|Restores billing during the current period and keeps the original signup date.|
|End now|Marks the service as canceled and records today as the end of access.|
|Withdrawal claimed|Records today as the claim date and closes the countdown. Access and billing stay unchanged.|
|Clear claim|Removes the claim date and restores the reminder if the window is still open.|

If you restart while an earlier withdrawal window is still open, both reminders stay visible. Choose **Current** or **Earlier** by the start date under the action. Each claim closes only its own window.

Select **Undo**, press **⌘Z** on Mac or press **Ctrl+Z** on Windows to reverse the most recent quick update while the confirmation is visible. Check the email in the confirmation. Changes apply only to Daymark. Start or cancel subscriptions and submit withdrawal requests with the provider separately.

## Check dates and costs

- Select the history icon on an email to see recorded signups, endings and claims. **Latest start** means a new subscription period. Automatic renewals are estimates on the **Calendar**.
- Select a service to edit it. Set **Subscribed on** to the start of the period. Expand **Earlier dates** to backfill **First subscribed** or a claim date. A plan marked **Ending** counts as active through its **Access until** date.
- **Withdrawal windows** shows open estimates in deadline order. The countdown uses your computer’s local date. A March 1 signup gives a March 15 reminder with **Ends today** on March 15. Renewals do not restart it. Use **Custom date** for a confirmed deadline or **Off** to disable tracking. Check [EU consumer guidance](https://europa.eu/youreurope/citizens/consumers/shopping/returns/) and your purchase terms for eligibility and deadlines.
- Open **Calendar** to review events by month. On wider screens, choose a marked day to narrow the list. An earlier period opens the email history. A current entry opens its editor.
- If billing follows a different schedule, set **First billing date after signup**. Daymark projects renewals from that date. A monthly plan billed on January 31 returns to March 31 after February.
- Select **Monthly spend** to see monthly and annual estimates by currency. An asterisk means a price is missing. Daymark uses 52 weekly payments per year and keeps currencies separate.

## Protect your data

The eye button masks email addresses and prices on the overview and calendar until you turn it off or reload. The editor reveals the account. Masking only changes what appears on screen.

The shared list lives in `~/Library/Application Support/Daymark/book.sqlite` on the mini. Keep that folder private. Stopping Daymark and clearing browser data leave the shared database intact. The original file stores a separate list in its browser profile. Moving the file or clearing site data can make that list unavailable.

Keep a separate backup. Open **Settings and backups** and select **Export backup**. The JSON file contains emails, prices, suspension reports, subscription history and notes in plain text. Keep it private. When importing an older backup, check the number of warnings in the preview. It may include a suspension you have since cleared.

## Run the checks

Use Node.js 24 or newer for the date, host and persistence tests.

```sh
node --test tests/*.test.cjs
```

With Playwright on the Node module path and Google Chrome installed, run the browser tests in isolated profiles.

```sh
node --test --test-concurrency=1 --test-timeout=45000 tests/browser.cjs tests/host-browser.cjs
```

See [verification](VERIFICATION.md) for the test setup and coverage, and [design notes](DESIGN.md) for layout and interaction decisions.

## Credits

The two Daymark illustrations were created for this project with the built-in ImageGen tool. Interface icons come from [Lucide](https://lucide.dev/) and service marks from [Lobe Icons](https://github.com/lobehub/lobe-icons). [Geist](https://github.com/vercel/geist-font) is bundled locally. The license texts are in [assets](assets/). Service names and marks identify the accounts you track.

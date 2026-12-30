# Daymark design system

## 0. Research log

- The frontend index suggested Mastercard, Notion, and Revolut. Soft plus Mastercard informs the warm paper, geometric type, ink controls, and fine motion. The database typography check suggested round geometric forms. Geist has clear numbers and the variable weights we need.
- Two Lazyweb queries for subscription tracker dashboards and billing subscription lists returned four useful screens. [Nord](https://my.nordaccount.com/) aligns amount and status in billing history. [Workspace](https://admin.google.com/) pairs service marks with names. [Stripe](https://dashboard.stripe.com/subscriptions) keeps filters near the add action. [Polar](https://polar.sh/) splits start and renewal. Keep those conventions and omit the admin sidebars.
- [StyleGallery feed](https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/feed.md) informed row layout. [beui tabs](https://beui.dev/r/tabs/raw) informed the moving selection with a stable focus target. Use native controls, CSS and Web Animations.
- Built-in ImageGen produced two original print studies. Sunrise is the light theme, moonrise the dark. Use the landscape only as artwork behind live summary data. See the [sunrise](assets/sunrise.webp) and [moonrise](assets/moonrise.webp) illustrations. Keep service identification separate from the Daymark mark. Lobe Icons, Lucide, and Geist have license files in assets.

## 1. Identity

A desk calendar at dawn or night. Keep one broad view across the lake, an orange sunrise mark, clear numbers, and enough room to compare two similar logins without opening either one.

## 2. Color

|Role|Light|Dark|
|---|---|---|
|Canvas|#faf9f6|#101517|
|Panel|#ffffff|#191f22|
|Secondary fill|#f3f2ed|#252d30|
|Hover|#f8f7f3|#20282c|
|Hairline|#e6e5df|#30393d|
|Input edge|#8b8a83|#77868c|
|Ink|#1d211f|#f6f5f0|
|Secondary ink|#62655f|#b3bdbf|
|Button|#1e2421|#f4f4ef|
|Button label|#ffffff|#151b1c|
|Button hover|#313b37|#deded9|
|Banner paper, ink, and secondary ink|#fff1d9, #27251e, #584b38|#091218, #fff4dc, #dbd3bc|
|Focus and links|#005f72|#92deec|
|Success and fill|#176342, #e4f5ea|#8ae1b1, #143729|
|Warning and fill|#934014, #fff0dd|#ffc08b, #432d20|
|Danger and fill|#ab3125, #ffebe8|#ffb3aa, #502823|
|Daymark orange|#f26934|#ff9558|
|Initials|#ffebd2, #dfebe7, #e8e4f5, #dce9f8, #fbdfdc|same paper with dark ink|

Selection uses the focus hue at 18%. Use a toned ink for chips. Text must carry all status meaning. The grain and sun belong to the artwork. Provider colors stay in the local marks.

## 3. Typography

Geist, falling back to system UI. Headlines use 24 to 30px with -0.035em tracking and 1.18 line height. Dialog titles use 24px. Amounts use 20 to 42px and tabular digits. Wordmark 20 to 24px. Body 15 to 17px with 1.5 line height and weight 450. Controls and names 14 to 16px with weight 530 to 610. Compact labels 13 to 14px, 15px on phones for descriptive text. No all-caps headings. Keep text blocks under 70ch.

## 4. Spacing and layout

Use a 4px step and 2px optical adjustment for small details. Center the page in 1160px, with 16 to 48px gutters. Give the banner at least 168px and space to grow. Email headers use 12 to 24px insets and service rows are at least 76px high. Controls are at least 44px tall. Let tool groups wrap. Email statistics move below the address at 980px. Service rows and navigation stack at 760px. Keep keyboard sequence aligned with both changes. Use a single column on phones and wrap every account string in the overview.

Layout: Overview and calendar - compare related accounts by date -> feed (https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/feed.md); scroll owner: document; anti-patterns: fixed row heights, nested lists that scroll separately or controls reordered by styling.

Layout: Account and data dialogs - keep related fields in a readable order -> stack (https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/stack.md); scroll owner: dialog; anti-patterns: fixed dialog height, hidden actions or a scrolling page underneath.

Layout: Email overview - compare logins without losing access to each service -> feed (https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/feed.md); scroll owner: document; anti-patterns: independently scrolling groups, fixed row heights or hiding inactive addresses.

Layout: Quick actions - offer one release target per available change -> cluster (https://github.com/changeroa/StyleGallery/blob/main/patterns/in-line-grouping/cluster.md); scroll owner: document; anti-patterns: tiny targets, hover-only actions or covering the source while picking it up.

Layout: Service, plan and purchase controls - pair related choices and let the dialog grow for custom values -> stack (https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/stack.md). The editor owns scrolling. Keep form order when the columns wrap and keep the save action reachable.

Layout: Find email and end date filters - put the service above a ranked list or optional dates -> stack (https://github.com/changeroa/StyleGallery/blob/main/patterns/stacking/stack.md). Each dialog owns scrolling. Wrap addresses in full and avoid horizontal scrolling or a nested results pane.

Layout: Suspended logins use the existing service table and compact list. Put the red Suspended label in the status position. The document scrolls. Avoid full-width alerts and duplicate rows for the same report.

## 5. Components and behavior

**Email accounts** groups services by login. Start with the login, active service count and the first and most recent signup for that email. Next show spend by currency and each service's status and dates. Third, update a single service or see earlier periods. Use [expanded accounts](docs/overview.png) for direct access. Keep the service names in a [compact view](docs/compact.png) when collapsed. Choose Add account for a new email or Add service beside the right email. Do not copy the same address into every visible detail row. The filter for inactive emails finds addresses with no active service. Service-level filters preserve the overall email summary.

**Quick actions** use a visible grip, a pointer-following label, large labeled targets, a keyboard path and an undo button. Drag vertically to reorder services under one email. Highlight the destination and name the position before release. A sideways drag reveals billing actions. Tap or press Enter for the same choices. Starting again creates a fresh subscription period. A stopped renewal leaves paid access until the indicated day. Ending access changes the local status immediately. Recording a claim suppresses its reminder separately. No action sends a request to a provider. The history view shows recorded dates, including old starts and any known endings and claims.

**Overview** has one primary action, Add account. Show ongoing costs, how many plans are active and how many withdrawal windows are open. Groups stay in entry order during quick updates. The withdrawal summary sorts open estimates by deadline. Each email shows its service names, plans, prices and intervals, statuses, first and latest starts, withdrawal dates, days left and renewal or end dates. Calendar events open the current record or the email's history for a past period.

**Editor** saves an email on its own or a service under that email. Put the address first. Preselect an unused preset for a second service and allow a custom name. Keep the plan, price and currency, billing interval, start date, status, withdrawal period or specific date, and an optional billing anchor or access end. Show the resulting date beside the input. Additional fields allow earlier starts and claims. Protect unsaved edits and require confirmation to delete.

**Past subscriptions** use the same editor. Ask for **Ended on** for completed periods or **Access until** for canceled renewals. Keep the price and billing cycle available. Preserve known signups and claims. Never infer a signup or a withdrawal deadline from an end date. A history shortcut reuses the email. A service shortcut also reuses the selected service and plan. Both create separate records and leave the existing plan untouched.

**Plan selection** keeps the email first, then the service and plan, then the status and purchase channel. Use the existing native Select and Input controls. Keep the selected service mark. Offer custom names and saved custom plans. Show a suggested price for the selected channel, currency and billing interval next to the editable amount. Save stores the actual price, currency and purchase channel for this entry. Custom prices survive later changes and the catalog never rewrites saved prices. Keep unsupported combinations editable. Exclude exchange rates, payment credentials, automatic purchases and plan marketing.

**Find email** opens from the overview. Choose a service, see the recommended email with its last end date and elapsed time, then choose **Use email** to prepare a new entry. Rank the other eligible addresses below it using the same rule. An email with an older period and a recent return ranks by its most recent end. Exclude current access, scheduled periods and uncertain latest ends for that service. Offer to exclude emails busy with other services. Keep the date next to the address and allow the result to be checked in history. Do not rank emails with no known end as the oldest or change a subscription automatically.

**Filters** follow the same dialog pattern. Select a service, optional inclusive end date range and order, then **Apply filters**. Show active choices above the accounts as removable buttons. For end date order compare the latest known end per matching email, with undated entries last. Filters keep the rest of the account summary intact.

**Suspensions** apply to one email and service across plans, dates and stores. Use the existing status badge on each affected plan. Without a plan, show the service and report date in a normal row. Let people report it from subscription actions or add a suspended login directly. Keep billing, reminders, claims and historical entries independent. Skip the email for this service in Find email and explain the exclusion. Allow clearing the report after confirming access has returned.

**Data and appearance** provide backup and recovery and a choice of system, light or dark. A first visit to the standalone file uses labeled, disposable examples. One action hides them. The first personal save starts a separate list.

**Shared access** uses one book on the Mac mini for devices belonging to the same Tailscale user. Browsers keep their own appearance preferences. The hosted page begins with a real empty list and an import button. An address opened directly from the file system continues to use that browser's local records. The shared label sits beside the page title in the same position as the sample control. Opening a service or receiving a refresh must leave any unsaved form alone.

Use the anatomy of shadcn Button, Tabs, Input, Select, Table, Dialog, Dropdown Menu, Badge and Alert Dialog, rendered as plain HTML. Use labelled form fields, native validation, and an explicit close action. One set of Lucide line icons. Each icon button has a name and hint. Hover uses a wash, press scales the inner content, focus uses an offset 2px ring and disabled controls stay legible. The table stacks on compact screens with the same fields. Announce results and errors. A date bar visualizes remaining time alongside words.

Leave out sign-in, provider credentials, ads, fabricated spend trends, decorative counts, and always-on animation.

|State and cause|What appears|Next action|Work|Never|Exit|
|---|---|---|---|---|---|
|Unknown on open|Loading text|Wait|Read storage|Zeros|Read settles|
|Shared page connecting|Loading text, then the saved book or a retry|Retry if necessary|Read the Mac mini's revision and records|Samples or browser data on a failed connection|Connected or unavailable|
|Connected|Mac mini label and shared emails|Add or import into an empty book|Check for changes while visible|A second local copy|Remote edit or disconnect|
|Offline after first read|Last saved entries and a reconnection message|Keep a draft or retry|Check again on reconnect|False saved confirmation|Refresh succeeds|
|Concurrent edit|Specific conflict on the changed entry|Keep draft or reopen the record|Recheck and merge unrelated changes|Overwriting newer data|New edit or dismissal|
|Read failed|Cause and recovery|Retry|None|Demo or zero as truth|New read|
|Standalone file on first visit|Sample data label, example accounts|Add or start empty|Local preview|Merge fixtures with saved records|First save or dismissal|
|Empty|Instruction beside list|Add|None|Demo reappears|Save|
|Saved in this browser|Totals, accounts, calendar entries|Find, add, edit|Local only|Network sync|Action|
|No match|Filter and search state|Reset|None|Lost entries|Change filter|
|Editing|Pre-filled dates and live preview|Save or close|Calculate|Changing a provider|Save or discard|
|Selecting a known plan|Supported list amount and the billing interval|Keep or edit|Read bundled catalog|Online pricing request|Selection changes or save|
|Price missing or changed by hand|Editable value and any available suggestion|Type a price or use the suggested one|Local lookup|Silent currency conversion or overwriting an override|Choose a price or save|
|Custom service or plan|Relevant name field|Fill the name|None|A hidden required input|Choose a preset or save|
|Search for a new subscription|Service and the oldest qualifying latest end|Use email or change service|Rank current records|Stale recommendation after a sync|Open editor or dismiss|
|Suspension reported|Named service and accessible warning even when collapsed|Review or clear report|Save once for this email and service|Cancel billing or erase dates|Clear after access returns|
|Suspended email selected|Warning in editor and quick actions|Change email, record history or check access|Check again on save|Start, schedule, resume or recommend the affected login|New choice or report cleared|
|Report cleared|Usual account and eligible actions|Review the service|Remove the selected report|Start a plan or remove a newer report|Next action|
|No eligible email|Reason and way to add a record|Pick a different service or add an account|None|Invented end dates|New choice or dismiss|
|Privacy on|Masked names and amounts|Confirm opening the editor|None|Raw address in recommendations or attributes|Explicit reveal or dismiss|
|Date range reversed|Native date validation|Correct either date|None|A partial filter|Valid range or reset|
|Service or dates filtered|Matching rows and removable choices|Change or clear filters|Derive list|Changed global spend or account ownership|Reset or edit filters|
|Adding a past subscription|One required end date and optional price|Enter an end on or before today|Validate the date|A fabricated start, claim or renewal|Save or discard|
|Moving a service|Drop position within this email|Drop or cancel|Save the new order once|Run a billing action or change emails|Save, conflict or cancel|
|Past subscription saved|Ended row, history and calendar dates|Edit the entry or add another|Save a closed period|New renewal or recurring cost|Next action|
|Saving|Values remain, repeat blocked|Wait|One write|Duplicate save|Settles or times out|
|Invalid, stale or failed|Error and draft|Correct or reopen|None|Silent overwrite|Retry or dismiss|
|Saved|Updated list, summary and dates|Inspect|Read back|Stale totals|Next action|
|Confirm loss|Record or draft named|Keep or discard|None until explicit choice|Enter deletes by default|Confirm or cancel|
|Backup import|File result and counts|Confirm or go back|Validate locally|Overwrite different entries silently|Save or cancel|
|Email only|Address, zero active and Add service|Choose a service|None|Dummy subscription|Save a service|
|Service selected|Applicable quick actions and the selected service|Drop or choose an action|None|Mutation on pickup|Release, outside tap, Escape or cancellation|
|Action in progress|Selected service and busy state|Wait|Save to the active store|Repeat writes|Success or visible failure|
|Action saved|Updated service, dates, email totals and Undo|Undo or continue|None|Stale totals|Next change, undo or dismiss|
|Undo conflict|Newer saved record and conflict notice|Review latest list|Read and compare|Overwriting a newer edit|Dismiss|
|Claim recorded|Claim date instead of the countdown|Clear claim|None|Assume billing stopped or money returned|Clear or start a new period|
|Earlier deadline still open on restart|Separate counts, dates and claim targets for the current and earlier periods|Select the intended period|Save one period on release|Erase an outstanding deadline or affect the wrong period|Claim, clear or deadline passes|
|Quick update removes the current filtered row|Nearby control or Undo keeps visible focus|Undo or continue|None|Offscreen focused control|Undo restores the service or the next interaction continues|

## 6. Motion

The [beui select](https://beui.dev/r/select/raw) keeps the control anchored and swaps the selected content. Use native menus with the existing focus ring. Animate the updated price and results for 180ms with the existing easing. Use a 120ms fade with reduced motion.

The [beui swipeable list](https://beui.dev/r/swipeable-list/raw) keeps the action state local to one row, preserves page scrolling, and supplies a button path. Here a grip shows the targets after 6px of movement. A drop must land on a labeled action at least 24px from the starting point. The pointer label hides when the target highlights. The action panel and details use a short arrival or a fade with reduced motion.

Use a short press at 140ms, a 220 to 300ms change of selection, or a 440 to 600ms arrival, with cubic-bezier(.2,.8,.2,1) and a 32ms stagger. Restrict changes to transform and opacity. Move the selected background between destinations. Let a row move when sorted and fade in when new. A dialog rises a short distance and returns. Change the time of day with a crossfade. In reduced motion, keep only the quick fade. Never delay input.

## 7. Depth

A fine neutral hairline for the main table. Soft shadows at 1px and 12px offsets on paper, 24px on dialogs. Radius 10 to 12px for fields and marks, 16 to 24px for table, landscape and dialog. Round action groups and state labels.

## 8. Accessibility

Use keyboard-reachable controls and logical focus return. Check body contrast at 4.5 to 1, non-text controls at 3 to 1, targets at 44px, text spacing, reduced motion and wrap through 320px. No accepted debt.

## 9. Interaction checks

The frontend checklist, state and flow guide, and craft floor set the web checks. A person juggling several logins should immediately see the nearest withdrawal, add another login without retyping the service, and reopen it after reload. A keyboard user should reach the same actions and return without losing focus. A phone user should see paired names and dates without horizontal scrolling. An invalid backup should leave the current list intact. Check a fresh page, samples, first save, second login, canceled access, disabled withdrawal, errors, re-entry and very long names in both themes.

The [expanded layout](docs/overview.png) shows service details under each login. The [compact layout](docs/compact.png) keeps services actionable when comparing many logins. On phones, keep the art in a separate band so all three summary values stay legible.

For the table, use green #22a16f, amber #ce8619, and orange #ea692b for time remaining. Show the number of days beside the indicator. Ended windows use the secondary ink. The mark uses #ff8943 and #f04521. Use #1d211f at 2 to 10% for shadows and #101517 at 46% for the scrim. Use small images at 20 to 42px. Keep the table edges quieter than the controls. Inputs in dialogs use the full input edge color. The header uses a visible search glyph and an accessible name on the field. Full service names and dates can wrap.

|Observed problem|Design response|
|---|---|
|The original plan field required memorizing tier names and charges|Offer service-specific selections with an editable amount and explicit purchase channel|
|An early ended period could hide a recent return to the same service|Rank each email once using its latest applicable end and check active and scheduled service access|
|Adding a third toolbar action clipped the phone search field|Compact the filter button with an accessible label and leave room for the search text|
|Reactivating while editing could discard dates or replace a known signup|Archive the corrected period and keep earlier deadlines and claims separate|
|When a row stopped matching a filter, keyboard focus jumped above the viewport|Focus an adjacent service and bring the original control back on screen after Undo|
|The original priority sort moved the selected email after a claim|Preserve order during quick actions and put deadline sorting in the withdrawal filter|
|Long email addresses could collide with controls on narrow screens|Reserve space for tools, wrap addresses and move dates below them|
|A scrollbar in WebKit clipped the edge of quick actions|Use the available document width to place the panel|
|A failed Undo removed the retry button|Keep a reversible change until the write succeeds|
|Resuming after February shifted a custom billing date|Keep the billing anchor while renewals are stopped|
|Long strings pushed the page past 320px|Allow words to break in the grid, nav, and prices|
|A scrollable editor could receive focus without a ring|Show a ring inside its edges|
|A selected calendar day lost contrast under the cursor|Keep the selected color pair on hover|
|The last letter of Daymark wrapped with increased spacing|Shrink the mark and gap on the narrowest screens|
|The compact layout put controls out of keyboard order|Move them in the document when the layout changes|
|The help targets were small|Reserve 44px for the info button and the link|
|An activation path omitted the reminder, a future plan counted early, and moving an event hid the agenda|Use consistent defaults, check both access dates, and restore the active event|

See [verification](VERIFICATION.md) for automated tests and manual checks.

# Daymark README artwork

Use the Launch Bento layout. The first action is Get started. Show a real account list before the specifications and the walkthrough. Keep the two ways to store records distinct: open the file for a browser list, or run the Mac host for a shared list. Only a reviewed JSON import moves records between them.

## Direction

Daymark marks a day on a desk calendar. The question on the cover is "Which email did you subscribe with?" Use a direct voice ("Find email"), precise dates ("Access until") and cautious claims ("Estimated deadline"). These labels come from `index.html`.

The three studies used an account row, a timeline and a lake. Use the lake. It pairs the orange sun in the Daymark mark with the two landscapes in the app.

> Lakeside park poster in the style of a midcentury calendar print, with low light, paper grain and a still reflection. Keep the horizon on the right and leave space for type on the left. #fff1d9 #091218 #f26934 #fff4dc

- [Sunrise](../../assets/sunrise.webp): keep the small flock, orange sun and successive ridges.
- [Moonrise](../../assets/moonrise.webp): keep the gold reflection below the moon and the cabin at the right edge.
- [Overview](../../docs/overview.png): keep the paper, dark ink, rounded fields and aligned amounts. Capture new screens with the built-in samples, never a personal book.

Use bundled [Geist](../../assets/geist.woff2) under its [font license](../../assets/geist-OFL.txt). Set the display face at 760 and the text face at 400. Use the light and dark paper, ink and status colors in [DESIGN.md](../../DESIGN.md). The cover stays still. For a quiet product walkthrough, hold each screen for at least four seconds, crossfade without zooming and reveal related lines in reading order. Give every animation a complete text alternative.

## Sources

| What the reader can do | Evidence |
|---|---|
| Compare services under one email and keep plus aliases separate | [Account grouping](../../tests/accounts.test.cjs) |
| Find the longest unused eligible login, filter end dates and flag a suspension | [Plan tests](../../tests/plans.test.cjs) |
| Choose a preset or enter the price on a receipt | [Catalog](../../catalog.js) and [editor](../../index.html) |
| Estimate spend by currency and see renewals on a calendar | [Date and cost tests](../../tests/model.test.cjs) |
| Record a claim, keep earlier periods and undo a quick update | [Account tests](../../tests/accounts.test.cjs) |
| Use the offline file or refresh a shared list | [Storage](../../storage.js) |
| Run a background service on a Mac with a private device check | [Commands](../../host/command.cjs) and [Tailscale](../../host/tailnet.cjs) |
| Move records between lists without replacing matching entries | [Backup tests](../../tests/model.test.cjs) |

## Review

All assets use local composition and app captures. There are no generation endpoints, paid jobs or request IDs. Candidate letters refer to the layout variants below. Read scores as the number of generic design cues, where zero is best.

### Banner pair

Compose both illustrations on a 1600 by 686 canvas. Use the original proportions, align the image to the right and fade the paper into the scene between 35% and 60% of the width. Run `banner.py` at 1280 by 400 with a 96 px name. Embed Geist in both roles. Judge the result at 830 px wide.

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | 1, both themes | Fill the canvas | 0 | Oval sun and moon | Reject |
| 1 | 2, both themes | Narrow the scene | 0 | Stronger distortion | Reject |
| 1 | 3, both themes | Widen the scene | 0 | Distortion remains | Reject |
| 2 | 1, both themes | Keep the original aspect ratio | 0 | None | Use. Best view of the reflection and cabin. |
| 2 | 2, both themes | Enlarge to 106% | 0 | None | Pass. Fainter flock. |
| 2 | 3, both themes | Enlarge to 112% | 0 | None | Pass. Less water visible. |

### Social preview

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | 0 | Crop moonrise to 1280 by 640 | 0 | None | Pass. A ridge reaches the last word. |
| 1 | 1 | Extend the dark ground to 42% | 0 | None | Use. Clearer question. |

### Homepage pair

Open the standalone file in a clean Chrome profile at 1280 by 720. Use the default sample list and switch the system theme between captures.

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | A, both themes | Expanded accounts | 0 | None | Use. The first login shows two plans and the three-day countdown. |
| 1 | B, both themes | Collapse all | 1: wrong surface | Hides deadlines | Reject |

### Specification cards

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | A, cards 1 to 8, both themes | Left align with a position dot | 1: wrong surface | None | Reject. The dot suggests a progress reading. |
| 1 | B, cards 1 to 8, both themes | Center labels and values without a scale | 0 | None | Use. All values fit one line. |

### Buttons, rule and footer

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | A, buttons | Warm primary and paper secondary | 0 | None | Pass. The primary has less contrast. |
| 1 | B, buttons | Use the app's solid primary | 0 | None | Use with the ZIP link. |
| 1 | A, rule | Small sunset mark | 0 | None | Pass. Mark sits left of center. |
| 1 | B, rule | Center the 36 px project mark | 0 | None | Use in both positions. |
| 1 | A, contribution card | Request reproduction steps | 0 | None | Pass. Duplicates issue instructions. |
| 1 | B, contribution card | Point to the checks | 0 | None | Use. One contributor, no avatar wall. |
| 1 | A, outro | Explain what opening the file shows | 0 | None | Use. Names the sample accounts. |
| 1 | B, outro | File name and verb only | 0 | None | Pass. Less context. |

### Walkthrough

Capture at 736 by 674. Place each screen inside an 800 px square with its title and four position dots. Hold for 4.2 seconds. Crossfade in three 100 ms steps. The loop lasts 18 seconds. Use WebP quality 85 with independent keyframes.

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | A, both themes | Scroll to accounts and the month grid | 0 | Faint shapes after the dark transition | Repair the encoding. |
| 1 | B, both themes | Leave the page at the top | 1: wrong surface | Calendar mostly hidden | Reject |
| 2 | A, both themes | Replace delta frames with independent frames | 0 | None | Use. Check each pause after decoding. |

### Feature tiles

Use the December 30, 2026 sample session for the example dates and amounts. Step the text reveals at 100 ms intervals. Hold a complete frame at both ends. Use WebP quality 84. Each row covers both themes.

| Round | Candidate | Change | Score | Hard failure | Result |
|---|---|---|---|---|---|
| 1 | Stack A | Larger type and the segmented countdown | 0 | None | Use. Three orange segments match the sample. |
| 1 | Stack B | Smaller type without the countdown | 0 | None | Pass. Less legible. |
| 1 | Spending A | Use a renewal heading | 1: wrong surface | Title does not describe the totals | Revise |
| 1 | Spending B | Smaller renewal heading | 1: wrong surface | Same mismatch | Reject |
| 2 | Spending A | Name spending and currency totals | 0 | None | Use |
| 1 | Access A | Lead with keeping access | 1: wrong surface | Could imply an action at the provider | Revise |
| 1 | Access B | Smaller heading | 1: wrong surface | Same ambiguity | Reject |
| 2 | Access A | Say "Track access after canceling" | 0 | None | Use |
| 1 | Suspension A | Name one service per email | 1: wrong surface | Sounds like a limit | Revise |
| 1 | Suspension B | Smaller type | 1: wrong surface | Same ambiguity | Reject |
| 2 | Suspension A | Flag the email and service together | 0 | None | Use |
| 1 | Command A | Type the host command on warm paper | 0 | None | Use. The shell prompt stays visible. |
| 1 | Command B | Use a neutral command field | 0 | None | Pass. Less distinct from the card. |
| 1 | Purchase channels A | Reveal labels with orange markers | 0 | None | Use. Matches the progress dots. |
| 1 | Purchase channels B | Neutral markers | 0 | None | Pass. Less distinct from the labels. |

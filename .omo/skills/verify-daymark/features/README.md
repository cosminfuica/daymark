# Daymark verification map

Use this index to choose a journey. Follow [Launch, Doctor and Evidence](../SKILL.md) before the first action.

## Baseline preconditions

Open the offline file at desktop width. Require **Email accounts**, **Sample data**, and `5 emails · 7 plans` in a new Chrome profile. The samples come from the local date. No import is needed.

## Features

| Journey | Entry points | Proof |
|---|---|---|
| [Search accounts](search.md) | Overview search | Matching rows, empty result and reset |
| [Check recurring spend](spend.md) | Overview and Calendar summary | Monthly and yearly USD estimates, active list |
| [Browse subscription dates](calendar.md) | Calendar link and `#calendar` | Month, selected date and restored agenda |
| [Find an email](find-email.md) | Overview, Find email | No history, eligible login, draft and saved plan |
| [Save an email without a plan](email-only.md) | Add account on Overview and Calendar | Empty account after reload, duplicate rejected |

## Driving conventions

Run the first three recipes before saving anything. Return to unfiltered Overview between passes. A fresh launch means a new disposable profile, not a second tab. Run each first-save journey in its own fresh book. Use the [skill's cleanup](../SKILL.md#cleanup) after every attempt.

## Proof and failure reporting

Record each feature ID, entry point, input, observed result and proof path. Cover every listed entry point before calling a feature verified. Report a missing prerequisite as a failed journey with the action attempted. Record the reason under **Gotchas** in that feature file. Keep unrun paths separate from failures.

## Feature entry contract

Give each journey its own file. Start with a title and a user-visible goal. Use four sections in order: **Sub-features**, **How to get to it (user POV)**, **Driving it with OmO**, and **Gotchas**. Begin the drive with `Preconditions:`. Update this index when a path changes.

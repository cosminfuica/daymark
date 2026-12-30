---
name: verify-shared-saves
description: Check Daymark for lost updates when changing shared edits or deletes, StorageBook.write retries, Ledger.change conflict checks, or the Mac host's /api/book revision handling.
---

# Verify shared saves

A draft must preserve every confirmed change on another device or fail without changing the book.
Otherwise a stale save can erase a newer subscription edit or restore a deleted plan.

Run this from the checkout root with Node.js 24 or newer. The reference run used **Node.js 26.15.1**.

```sh
node --test tests/shared-saves.test.cjs
```

The [checker](../../../tests/shared-saves.test.cjs) starts its own loopback host and temporary SQLite book. It needs no packages, Tailscale, browser, or personal records.
Expect exit 0 and **255 histories each** for edit and delete. Each group has 39 saves, 210 stale drafts, and 6 retry limits.

## What the check covers

The bound is one draft on `sample-0` and up to three confirmed peer saves. Start with the first two `Ledger.samples('2026-03-26')` records. Either writer can edit notes or delete. A peer can target either remaining record.

The checker runs the real storage script in Node's VM. It inserts peer commits before each GET or PUT reached by the draft, including retries. Several commits can fall in one gap. Each replay extends a shorter history by one commit, never before the last one. This covers every placement within the bound without guessing network timings.

The shared steps are the host's read and conditional SQLite update, **not** the entire save. A peer read has no effect, so the checker sends its valid PUT with the latest known tag. Assume unique revisions, reliable responses, and one host. The checker compares a fresh GET and the caller's result with the intended edits. It does not cover polling, UI state, other operations such as import or Undo, standalone storage, crashes, or lost responses.

## Check for drift

Last confirmed against `a66b2a65838f69613fa84a8ce651cb39ca4d7a03`. Include uncommitted changes when comparing:

```sh
git diff a66b2a65838f69613fa84a8ce651cb39ca4d7a03 -- storage.js model.js host/server.cjs app.js
```

- [storage.js](../../../storage.js): `sharedBook` registers callbacks in `watch`. `write` gets a fresh `snapshot`, reapplies the callback, and sends `If-Match` through `request`. HTTP 412 allows another attempt, up to three total.
- [model.js](../../../model.js): `Ledger.change` compares the original record with the latest one. `parseBackup` validates the book. `samples` supplies the two starting records.
- [host/server.cjs](../../../host/server.cjs): `startServer` serves `bookRequest`. `openBook().read` reads the revision and data together. `openBook().save` updates both in one statement only if the revision matches.
- [app.js](../../../app.js): `form.onsubmit` and `removeRecord` supply the original record to `Ledger.change`. Review these callers for drift. The checker exercises their callback pattern, not the DOM.

## Judge a failure

1. Read the first failing trace in order. For example, `edit sample-0 → GET 200 → peer edit sample-0 → PUT 200` means the draft replaced a confirmed edit. The stale PUT should get 412. A fresh read should make `Ledger.change` reject the draft.
2. Compare the trace with the code above and the [concurrent edit rule](../../../DESIGN.md#5-components-and-behavior). A change to the other record should survive a retry. Three collisions should leave only the peer changes. Report a reachable violation with the trace and expected versus actual records. Keep the failing check intact.
3. If a step is impossible, the request order changed, or only the wording of a rejection changed, check for drift. A setup error or incomplete count proves nothing. For an intended change, cite the new contract, update the schedule, expected outcomes, bounds, and counts as needed, and rerun.
4. To check sensitivity in a disposable checkout, change only `AND revision=?` to `AND ? IS NOT NULL` in `openBook`'s UPDATE. Run `node --test tests/shared-saves.test.cjs`. Require a lost edit, not a SQL error. Reverse only that edit and confirm the original result returns.
5. Advance both sync references only after reviewing the covered code at the new commit and confirming the check still describes it. Use `/maintain-formal-verification-skill` for changes that skipped this review.

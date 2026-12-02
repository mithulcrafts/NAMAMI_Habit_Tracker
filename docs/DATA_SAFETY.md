# Data safety and scoring fixes

The fix branch preserves database `namami`, store `state`, current key `namami-state-v1`, fallback key `namami-state`, and schema version 6. Do not change the production origin or clear site data during this release.

## Preservation

- Failed reads, unsupported records, or failed migration backups stop loading and saving. Samples are created only after successful reads confirm no saved record exists.
- Before adding migration metadata, save and verify the original record under a separate `namami-recovery:` key. Keep raw habit history, numeric logs, freeze dates, reward claims and their historical costs, adjustments, quotes, and unknown fields.
- Each successful IndexedDB save commits both the primary state and `namami-state-v1-protected` in one transaction. An older version that writes only the primary key cannot overwrite the protected copy. If the copies disagree on load, stop and offer a recovery download containing both; do not merge or choose a history automatically.
- The owner requested removal of the single-tab restriction on 5 November 2026. There are no Web Locks, editing leases, renewal timers, or reload waiting periods. Old lease records are ignored and left untouched. Multiple copies may open and edit. IndexedDB saves compare the loaded version atomically before writing; a genuinely stale save shows the ordinary unsaved-changes banner and offers recovery download without hiding the app. The localStorage fallback checks for changes before saving but cannot guarantee atomic cross-tab comparison and writes. Opening IndexedDB reads primary/protected copies together to avoid false load conflicts during another tab’s save.
- Save errors are visible and retry the in-memory changes in order. Keep the app open while retrying. Browser/OS termination before a write completes cannot be made fully reliable by application code.
- Recovery copies are local to the same origin. They are not a cloud backup and do not survive the user or OS clearing all site data.

## Scoring rules

- Recorded completion booleans remain authoritative after goal edits. New logs use the current goal. Raw numeric values are retained.
- Daily schedules count consecutive days. Custom schedules skip off-days. Weekly frequency means one successful calendar week per streak step; weeks follow the existing Sunday–Saturday grouping. Additional recorded activity is retained.
- The all-tasks daily bonus considers tasks due that day, from their effective start. Weekly tasks are due on Saturday and can be satisfied earlier that week. Days with no due tasks do not create a bonus or streak step.
- New streak bonuses add the full configured amount at 3, 7, and 30 steps of each run. They remain earned when a run breaks. Milestone coverage prevents reloads, rechecking, or shifted backfilled dates from paying twice. Changing bonus rates does not reprice recorded bonus awards.
- On upgrade, retain at least the balance the released formula would display, using a protected opening amount. The old app did not store historical bonus payments, so the migration does not invent historical payment amounts or replay every past milestone. Base completion points and daily bonuses retain the app's existing current-configuration calculation; the new journal specifically persists streak earnings.
- MITHURA achievement badges use lifetime earnings, not the balance left after spending. Existing badges remain. Streak badges retain the existing repeated-milestone behavior, with durable identities for later runs.
- Ongoing habit progress uses completed scheduled periods among the most recent 30 eligible periods, excluding an unfinished current period. Target challenges retain completed-count / target progress. Both views use the same percentage, bounded at 100%.
- Rewards and freezes check the latest balance within the state update. Reward claims retain the price at purchase. Invalid numeric values are rejected without sanitizing old records.

## Offline updates

The generated service worker precaches the exact built JavaScript and CSS and uses a build-specific cache version. Failed or wrong-type network responses do not replace healthy cached assets. HTML fallback applies only to navigation. Updates wait for open copies to close, including when an older client asks the worker to skip waiting; no update forces a reload over an unfinished form or pending write.

## Verification and release

Run `npm ci`, `npm test`, `npm run lint`, and `npm run build`. CI repeats tests, lint, and build on Windows and Linux with Node 24. The regression suite covers schemas 1–6, unknown fields, exact pre-migration copies, load/save failures, edit races, unrestricted opening/reloading and stale-save checks, protected-copy conflicts, timezones, day rollover, schedules, goal edits, bonuses, spending, and offline workers.

Before merging a production release, validate an installed Android/iOS app update and offline reopen using synthetic data on a staging origin. This was not tested on a physical phone during the local fix pass. Review a close/reopen cycle, multiple open copies, and recovery/error behavior. Do not test by clearing an existing user's storage.

If recovery detects conflicting copies, retain the downloaded JSON and both original browser records. Recovery selection/import needs deliberate review; automatic merging can duplicate spending or resurrect deleted habits. A general backup/import interface and custom-quote editor belong to a later feature phase.

The owner confirmed that real usage started with the current storage layout. No discovery of the pre-release default localforage database is added.

CI action versions follow the official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) documentation and are pinned to verified commits.


## Manual-review fixes — 6 November 2026

- Goal edits preserve per-date goal snapshots and dated goal changes. Historical cards and heatmap tooltips use the original recorded target. New logs today use the current target; backfilled historical dates use the target in effect then. Targets overwritten by older builds before this metadata existed cannot be recovered reliably; raw values and completed/incomplete results remain intact.
- Explicitly correcting a qualifying completion reverses its dependent streak awards and badges. A later missed day does not revoke already earned awards. Original award/badge records remain stored; revocation metadata controls their active status. Rechecking restores the original award without paying twice.
- Missing historical streak badges, including the prechecked sample habit, are restored once without duplicate records. Earned badges display “Earned”, and newly received badges show a dismissible in-app notice.
- Daily bonuses require every task due on that date to be complete. Custom off-days do not count as missed tasks; weekly tasks are due on Saturday. The history identifies qualifying task names and distinguishes completion points, daily bonuses, and streak bonuses.
- The MITHURA balance opens transaction history. Each habit detail shows its own completion and streak earnings, excluding shared all-tasks bonuses. Earlier entries are reconstructed and labelled; new changes, reversals, spending, and adjustments are recorded individually. Unattributable legacy opening credit stays explicit and is not silently removed.
- No database/store/key names or schema version changed. Existing raw records are backed up before adding migration metadata. This work remains local and uncommitted pending manual testing.


## Habit deletion correction — 6 November 2026

Deleting a habit removes its completion earnings and deactivates its streak awards and active badges. Global streak awards that required the deleted habit are also deactivated. An already-empty account is repaired on load: orphaned awards and unapportioned opening bonus credit no longer contribute to its balance. Original award amounts, badge records, and correction history stay stored, with a verified pre-migration recovery copy.

Points badges use current earned points rather than spendable balance. Spending alone does not remove them, but reversing or deleting the underlying earnings can. No active badges remain when the habit list is empty. Creating a new habit does not reactivate old awards.

Deleting an unfinished task cannot create an all-tasks bonus for existing dates. Such exclusions apply only to the remaining qualifying habit IDs; later dates and a wholly new set of habits can earn normally. Already-earned daily bonuses remain where the remaining tasks still qualified. Purchases, reward definitions, freezes, manual credits/debits, settings, and quotes are not reset by deleting habits.

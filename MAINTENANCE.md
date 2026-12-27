# Home Rhythm maintenance log and changelog

## 28 December 2026 · Version 16 to 17

Reviewed main and gh-pages at 5d9effb. No open issues. In a second tab the restore preview reported zero completions and archives after the first tab had saved one of each. The final transaction already prevented replacement. Check just the saved revision before displaying totals and offer Reload if the tab is out of date. Keep the transaction check for changes during preview.

- Added regressions for both timings. All repository Node and Chromium scripts passed with synthetic data, including populated v11, v13 and v16 upgrades, v15 plan fixtures, rollover, deferrals, offline restart, tablet touch emulation and printing. Offline restores of v4, v5, v7 and v8 samples matched the expected exports. Malformed files were rejected. The external suite remained at 65/72 on both versions and 72/72 with its legacy weekly Health fixture.
- Reviewed validation, escaping, storage, dependencies, credentials, cache scope and touch controls. No new network calls, database changes or backup format changes. Physical Android behaviour remains untested. Backups are still readable JSON. Defer encryption pending a recovery decision and avoid automatic cache repair that could mix releases.

## 21 December 2026 · Version 15 to 16

Reviewed main and gh-pages at abc3547. The Health board used one plan group even though it stored independent checks. Group the display and print rows by the saved occasion key, retaining the original check index. Recognised names override the old whole-plan group. Other labels use that group if configured. Individual display overrides take priority. No dosage, schedule, history or database migration.

- Personal Health starts on All day. Auto is opt-in per person with editable household boundaries, local midnight, foreground refresh and a read-only earlier summary. All new fields are optional, validated and included in backups. Existing service worker scope and storage are unchanged.
- Tested synthetic populated v11 and v15 upgrades, current and old backup equality, offline reopening, time changes with a UTC device and Melbourne household, both daylight saving transitions, named checks, quantities, undo, overrides, hidden plans, cycle changes, print grouping, A4 PDFs and stale tabs. Preserved the earlier record note and fixed narrow-screen button sizing during testing. Updated regression selectors for the split cards and new period controls.
- Chromium touch emulation covered portrait and landscape. The older external suite returned the same 65/72 as v15, or 72/72 with its weekly Health fixture. Physical Android sleep and touch behaviour remain device checks. No real household data used.

## 21 December 2026 · Version 14 to 15

Reviewed both release branches at 1c5dcc1. Added **Settings → Print plan** with local preview and native printing. A4 sheets use measured page breaks and repeated headings. Health requires an explicit selection, with optional exclusions. Hidden plans stay out. No new runtime dependencies or database changes. The worker caches both new modules and the print stylesheet.

- Use the saved household snapshot and block stale tabs. Keep projected cycles, default responsibilities and conditional interval dates distinguishable. Fixed duplicate carried chores in the first rendering and replaced preview zoom that could shift line breaks.
- Passed Node calendar and schedule tests for 28–31 days, leap year, non-Monday cycles, target changes, interval dates, amounts, independent members and unchanged records. Chromium generated and checked A4 PDFs offline in both orientations. Tests covered individual, combined and separate sheets, progress, exclusions, large plans, long text, pagination and exact backup equality. Visually inspected rendered pages.
- Existing repository tests passed with synthetic data including v11 and v14 upgrades. Long-board touch and mouse tests passed at four tablet sizes. The older external suite passed 65 of 72 unmodified and all 72 with its legacy weekly Health fixture, as in v14.
- Chromium's PDF renderer was exercised and the print button was tested with a stub. The Android system print dialog and physical printer still need a device check. No real household data was used.

## 21 December 2026 · Version 13 to 14

Reviewed both release branches at 2e27564. Added one shared completed-card preference and a personal dashboard filter. The selected member and visibility preference are optional fields in the existing household record. The personal Health group starts unallocated. A schedule and its recorded checks stay independent of grouping. The existing IndexedDB identifier, backup format, reset rules and site address stay in place.

- Tapping the grip can reach an empty group. Dragging targets visible groups in the same column. A quick repeat tap after a card disappears is guarded against marking the next card.
- Tested with synthetic households in Chromium. Repository checks passed for populated v11 and v13 upgrades, daily routines, amounts, partial cards, corrections, member switching, offline reopening, cycle rollover, archive and backup equality, stale tabs and cache status. A separate v12 upgrade also passed.
- Fixed a bottom drop zone falling below the screen at 720 × 960. Long-board touch and mouse drag tests passed at 720 × 960, 800 × 1280, 1024 × 690 and 1280 × 800. Also checked the focus grid at 768 × 1024 and 1024 × 740.
- The older workspace suite passed 65 of 72 unmodified. As in v13, seven cases use retired Health writers. All 72 passed using the existing legacy fixture for those cases. Test scripts that inspect completed cards now reveal them first.
- No household records or physical device used. Check touch comfort on the household tablet. Focus is a visual filter. Use Household for administration. No changes to medical scheduling or recommendations.

## 21 December 2026 · Version 12 to 13

Health now supports an optional user-entered amount per check. A quantity does not increase the number of daily checks. A copy for a different person leaves the amount blank. History preserves the planned amount at the time of a tick. No retrospective inference, unit conversions, default doses or changes to the database identifier and backup envelope.

The repository model, maintenance and tablet browser tests passed, including populated v11 and v12 upgrades, decimal mL, quantities, undo, edits, restore and offline rollover. Seven old workspace tests used a retired weekly Health writer and failed on both the baseline and candidate. All 72 passed with legacy fixtures created using the earlier writer. No physical tablet or household records were used. Different amounts per occasion are outside this update.

## 21 December 2026 · Version 11 to 12

Health now uses household dates independently of the Chores and Exercise planning dates. Plans can use one check, numbered repetitions or named occasions, with weekdays or a specific date. Health history opens on a day with previous and next controls. Tapping a recorded check opens edit and undo options.

- Existing daily and weekday routines retain dated records. Weekly counts and untargeted plans await an explicit schedule. An earlier record cannot silently populate a new named occasion.
- Kept the existing database, backup envelope, member IDs and archive boundaries. Health checks carry their own dates, times and labels. Repetitions are unique by person, activity, day and check. Past records survive schedule changes.
- The [isolated Chromium run](https://github.com/michaelwalter89/home-rhythm/actions/runs/50767773895) passed the repository maintenance test and new model and browser tests. It exercised a populated Version 11 installation and restore, touch controls in tablet layouts, an offline midnight with different browser and household zones, a closed-app midnight, archived records and cycle changes. An earlier run caught a banner covering a checkbox. Visible ticks now give feedback directly.
- The separate legacy workspace suite was unavailable. No physical tablet or household records were used. Check custom labels, hand comfort and background resumption on the household tablet. Hiding a routine is visual only.

## 21 December 2026 · Version 10 to 11

Reviewed [Version 10](https://github.com/michaelwalter89/home-rhythm/commit/bda2c976c6c02d0f87a8fc343f0225e8705608f9) on both release branches, recent changes, documentation and local tests. No open GitHub issues or earlier repository maintenance log were found.

### Changes

- Reproduced an outdated export after a second tab saved changes. Both backup buttons now read the saved board and archived cycles in one read-only transaction. An older tab reports that the backup contains newer changes and offers a reload. Exporting never grants the older tab permission to overwrite those changes.
- Reproduced a false offline readiness message with a missing cached module. Settings now asks the worker to check its version and the presence of every required local file. A waiting update prompts the household to close all app windows and reopen. This check adds no downloads and does not force an update mid-edit.

### Decisions and checks

These two issues affected recovery and everyday offline use. No board redesign, new settings, runtime dependencies, database migration, data collection or backup format changes. Reviewed the storage and restore paths, text escaping, page policy, cache scope, asset URLs and possible credentials in application files. No new external data flow or exposed credentials identified in the reviewed files. This was a focused maintenance review.

- All 72 existing local Node checks passed before and after the changes. The broader legacy suite and its historical fixtures are in the maintenance workspace.
- Local Chromium runs covered populated upgrades from versions 4 through 10, old and current restores, malformed file rejection, offline restarts, cycle changes, rollover, chore discovery and distribution, people, Exercise, Health, and simulated touch dragging and scrolling at tablet sizes. A test wait was changed to a locator assertion to respect the page policy.
- Added a reproducible two-tab and offline browser test in [tests/maintenance.py](tests/maintenance.py). It passed with synthetic data. No household data or physical tablet was used.

### Follow-up

The cache check verifies file presence when Settings opens. It cannot certify file contents or guarantee future storage availability. Automatic cache repair is deferred to avoid mixing app versions. Backups remain unencrypted. Encrypted backups would require a decision on recovery if a password were lost. Continue to treat chore estimates as descriptive and keep difficulty scoring deferred.

## 20 December 2026 · Version 10

Added chore distribution using saved estimates, restore comparisons and a restrictive page security policy. Preserved the database and deployment address.

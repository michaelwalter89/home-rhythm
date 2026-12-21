# Home Rhythm maintenance log and changelog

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

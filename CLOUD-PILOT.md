# Home Rhythm | Private Firebase pilot

**27 December 2026 · 17-pilot.1 · Development only**

The unconfigured source works locally. No Firebase project, real household, deployment or billing is required to run the tests. Keep the public app on version 16 until Michael expressly approves a reviewed release. Do not point Pages at this branch. Do not enable Blaze.

## Recommendation

Use one Spark project, one Standard Firestore database, email and password accounts enrolled by the administrator, and one owner per household. This fits a small, trusted household without a server. Firebase handles sessions and delivery. Home Rhythm retains its own offline queue because [Firestore transactions need a connection](https://firebase.google.com/docs/firestore/manage-data/transactions). A lost connection must never turn a local check into a failed cloud-only write.

**Privacy decision before enrolment.** All authorised editors can read and change the entire household, including hidden routines, amounts, notes, history and previous values. Focus and hiding are display choices. There is no private Health partition. Anyone needing one should keep their board local. A later private mode would need separate restricted records covering history, backups and derived data as well. Never place client records here.

## How it works

| Path | Purpose and access |
| --- | --- |
| `pilots/{uid}` | Administrator-managed boolean `enabled`. No client writes. Every client request requires this gate and password authentication. |
| `homes/{id}` | Random ID, immutable owner, format, initial part count, ready flag, revision and latest operation ID. No global listing. |
| `homes/{id}/access/{uid}` | Owner writes a pending invitation bound to an account. Invitee can accept only their own within 48 hours of server time. Owner can withdraw or revoke. |
| `homes/{id}/parts/{000…255}` | Owner-only staging, verified against the exported JSON before sealing. Immutable. Authorised editors can read once ready. |
| `homes/{id}/changes/{operationId}` | Immutable record changes with revision, writer UID and server timestamp. Created atomically with the next head revision. |

The login identifies an editor. Board members remain independent people with permanent IDs. A child needs no login. Account revocation leaves board members and their history intact. Each approved account can own or join multiple households without per-household database setup. Keep the ID privately. There is no public directory.

### Local storage and reconciliation

- The original IndexedDB name, version, stores, backup format and website path stay unchanged. Local-only mode uses the existing board. A connected board uses a separate key per Firebase project, account and household in the same store. It never automatically merges with the original board.
- For connected boards, the server journal orders accepted changes. IndexedDB holds the last accepted base, editable working copy and any unacknowledged operation. Firestore uses an in-memory cache. Auth uses the SDK's persistent browser session. One foreground household has one head listener. The service worker caches application assets only.
- `cloud-records.mjs` separates household settings, people, definitions, plans, cycles, allocations, order and individual events using their stable IDs and cycle dates. Each operation contains only changed records, order lists and explicit removal markers. The household name is in the verified seed and settings changes. Personal focus, show-completed and Health view choices are copied initially, then stay device-local.
- Saves use an IndexedDB stamp to reject stale tabs. `cloud-sync.mjs` pulls missing revisions in pages of 100 and checks continuity. No historical download on every open. For pending local changes, replay each intervening operation against the common base. Independent edits merge. Conflicting changes, edit versus removal and ambiguous duplicate ticks stop for review. Two separate exercise sessions on the same day can require review. There is no arbitrary last-writer choice.
- A transaction checks the expected head, appends the uniquely identified change and advances the head together. Persisting the operation before sending lets a restarted device recognise an acknowledgement or retry. Stale transactions re-read and reconcile. Outages use bounded retries up to five minutes. A denied request returns to the separate local board. Cloud updates wait during form edits, dialogs and drags.
- The existing model uses the household timezone and cycle boundaries. Automatic rollover is normalised against the common cycle start. One committed revision wins the race, equivalent rollovers contribute no second change. Dates determine daily Health progress. Manual splits or incompatible timezone/reset edits require review. Keep device clocks accurate.
- A fresh install retrieves the verified seed and all later operations. This favours a small pilot. The current design rewrites local replica snapshots, scans history to compare records and retains immutable history in the cloud. The seed limit is 256 parts of 90,000 Unicode code points. A pending change over 190,000 JavaScript string units pauses for export and review. Large imports, multi-year histories and extended offline queues need measurements and a checkpoint/retention design before expansion.

## Operator setup after approval

1. In [Firebase Console](https://console.firebase.google.com/) create a separate project on Spark. Leave Analytics off and billing unlinked. Register a Web app without Hosting. Keep the GitHub Pages address. Select the default **Standard** Firestore database in production mode, preferably Melbourne (`australia-southeast2`), or Sydney (`australia-southeast1`). Confirm the location before creation.
2. Enable only Email/Password in Authentication. Under Settings disable end-user account creation and deletion. Verify a direct sign-up fails before enrolment. If unavailable, stop the pilot. Keep email enumeration protection on, use a strong password policy and authorise `michaelwalter89.github.io` for the eventual approved site. Verify password reset email and sender details. Protect administrator accounts with multi-factor authentication and restrict project roles.
3. In a reviewed checkout run `npm ci`. Use an authorised CLI login. Verify the exact dedicated project with `npx firebase projects:list`. Only after separate approval to configure that project run `npx firebase deploy --only firestore:rules,firestore:indexes --project PROJECT_ID`. Inspect the resulting rules and index exemptions. Never target another app's database or enable test mode. No Functions, Hosting, paid backup service or service account file is required.
4. Enrol fictional test accounts first. Authentication → Users → Add user, using an email controlled by the invited person and a unique random initial password. Discard the initial password. Set a Firestore document `pilots/ACCOUNT_UID` with boolean `enabled` set to true using the Console. Repeat once per login. Each person uses **Set or reset password** with their own email. Never share passwords. For a shared tablet consider a separate revocable editor login.
5. Put only the registered public web values `projectId`, `appId`, `apiKey` in a JSON object outside the checkout. Restrict the browser key to the intended site and required Firebase APIs, then verify token refresh and sign-in. These web values will be visible in the build. Access depends on Auth and the rules. Keep administrative keys, tokens, credentials and exports out of Git.
6. Run `npm run build:cloud -- /private/web-config.json` with a fresh output directory. The generated `pilot-dist/` contains the static app, locally bundled SDK, configuration and restricted connection destinations. The raw checkout has no live configuration. Serve an isolated test build over HTTPS or loopback and verify it with fictional data before proposing any Pages update. Never publish an emulator bundle. No external scripts, analytics or PDF services are added.

## Using the pilot

1. On the device with the authoritative local household, save a full JSON backup in Settings, check the file and secure a second copy. Verify it restores in a separate test browser profile. Do not restore over a working board. Close other tabs. Get consent from everyone whose information is included.
2. **Settings → Cloud synchronisation → Connect account** signs in without transferring a board. Choose **Create cloud household** once on the source device. Save the requested fresh backup, verify the download and explicitly confirm the full upload. A changed or stale source stops upload. Interrupted staging can resume from the unchanged board. If it differs, keep the backup and ask the operator to check the unfinished import before trying again.
3. Wait for **Up to date**. Export again and compare the JSON records with the original, including members, allocations, amounts, old dates and archives. The app verifies the seed against the exact exported JSON before opening it. Do this away from a reset boundary. Confirm the timezone.
4. On another device sign in and use **Open or join household** with the same ID. For a different account first privately verify its **account ID**. The owner selects **Manage access → Invite account**. The invitee opens the owner's household ID within 48 hours. Knowing the household ID alone grants no access. Never create a second copy to join. Switch by opening another authorised ID.
5. Check that independent changes appear, then test flight mode, offline restart, reconnect and a real date boundary on the tablet and phones with fictional data first. Wait for **Up to date** on every device. Use **Sync now** to retry.
6. **Needs attention** means keep both versions. Export local and cloud backups through **Review local changes**. Compare before choosing the cloud version, then manually re-enter missing corrections. If either export fails or a board cannot be validated, stop. Keep the original device and browser data intact. Colour, visual hiding and checkmarks are never proof that another person's records are complete.
7. **Disconnect** stops this board and returns to the original separate local board. Pending edits and the cached copy remain. Reopen the same ID with the same account to resume. **Sign out** also ends the session. **Remove offline copy** requires a backup and no waiting edits, and affects only this device's current cloud replica. It leaves exports, original local records, other accounts and the server intact. Sign out afterwards. Restores are local-only.

## Security, privacy and deletion

- [Firestore locations](https://firebase.google.com/docs/firestore/locations) apply to Firestore. [Firebase Authentication processes data in the US](https://firebase.google.com/support/privacy). Do not promise Australian-only processing. Firebase encryption is not end-to-end encryption. Administrators with sufficient permissions can read, export, change or delete records outside client rules. They can also see account details. Review consent, access, retention, cross-border handling and applicable privacy obligations before any family expansion.
- [Rules](firestore.rules) deny unmatched paths, constrain membership transitions, envelope size and types, server times and atomic revision linkage. They cannot validate all semantics inside JSON. Trusted participants can change or remove logical data, upload malformed operations, consume quota or block synchronisation. Client validation is an additional safeguard. Do not enable public registration. Require independent review before use with sensitive data.
- Browser data and downloads are unencrypted by the app. Use device locks, protected storage and dedicated browser profiles. Other scripts served on the same GitHub Pages origin could access browser storage, even at different paths. Audit all sibling sites, repository write permissions and deployment workflows before pilot approval. Stop if that origin cannot be trusted. Consider an isolated origin before wider use, subject to a separate migration decision.
- The owner removes an editor in **Manage access**. For lost devices disable the affected pilot gate immediately, disable its Auth user, revoke sessions via authorised admin tools and check other memberships. A shared login affects every device using it. There is no remote wipe. Revocation cannot claw back files, previous downloads or offline access to a cached board.
- Logical removals do not erase prior values from the seed and journal. For permanent deletion verify the owner's request and household ID out of band, agree retention/export, stop writers, remove access and disable relevant pilot gates. An authorised operator must delete the specific household document **and all descendant collections**, including staging, with a recursive deletion tool. Verify no descendants remain. Never delete the parent alone. Separately review offline copies, backups, other memberships and Auth account deletion. No client can destroy a whole cloud household.

## Cost and monitoring

As checked on 27 December 2026, the [Firestore free quota](https://firebase.google.com/docs/firestore/quotas) covers one database, 1 GiB stored, 50,000 reads, 20,000 writes and 20,000 deletes per day, plus 10 GiB outbound per month. Daily quotas refresh around midnight Pacific time. No payment system or paid upgrade is part of this branch.

Illustrative planning model, not measured usage. Each home has two people, three connected devices and 25 saved operations per day. Allow 36 reads per change across devices including head checks, listeners, queries, [rules lookups and retries](https://firebase.google.com/docs/firestore/pricing), plus 150 reads for about six opens per device each day. Each accepted edit writes two documents. Allow one extra write per day on average for rollover and administration. Assume 0.5 MiB outbound daily per home, 30 days per month, 0.25 MiB starting data, 2 KiB stored per change including overhead and 60 KiB per weekly rollover. Round first-year storage up to 22 MiB per home. Ordinary corrections append changes, with very few physical deletes.

| Homes | Reads/day | Writes/day | Outbound MiB/month | Stored MiB after year 1 | Spark assessment |
| ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 1,050 | 51 | 15 | 22 | $0 expected |
| 5 | 5,250 | 255 | 75 | 110 | $0 expected |
| 10 | 10,500 | 510 | 150 | 220 | $0 expected |
| 20 | 21,000 | 1,020 | 300 | 440 | $0 plausible, watch growth |
| 50 | 52,500 | 2,550 | 750 | 1,100 | Reads and storage exceed quota |
| 100 | 105,000 | 5,100 | 1,500 | 2,200 | Reads and storage exceed quota |

Spark stays free by limiting service. One new device after a year may read about 9,177 change documents plus seed parts and rule checks. Imports, retries, longer notes, account activity and reconnects can exceed this estimate. Storage accumulates each year. Avoid onboarding many devices at once. Inspect Firestore → Usage, Google Cloud → Quotas and [Authentication limits](https://firebase.google.com/docs/auth/limits) daily during the pilot, then weekly. Record aggregate counts only. Pause new enrolments at half the daily allowance or if growth threatens the storage limit. During an outage preserve browser data and export any pending edits. Avoid repeated imports. Resume after service recovers. Never enable paid billing automatically.

## Verification and release gates

Run on an isolated checkout with Node 24, Java 25, Python, Playwright Chromium and PyMuPDF. Use a separate checkout of version 16 for the migration fixture. Set CHROMIUM_PATH if needed. Use only fictional records.

```sh
npm ci
OLD_APP=/path/to/version16 npm run test:emulators
node tests/daily-health.mjs
node tests/health-focus.mjs
node tests/monthly.mjs
python tests/maintenance.py
python tests/health-amounts.py
OLD_APP=/path/to/version11 python tests/daily-health.py
OLD_APP=/path/to/version16 python tests/dashboard.py
OLD_APP=/path/to/version16 python tests/health-focus.py
python tests/printing.py
```

The emulator command uses only demo-rhythm on loopback. Test accounts and privileged fixture setup belong to disposable emulators only. The following checks passed during development.

- **Rules**. Unauthenticated, unenrolled and unrelated users denied, two independent homes, identifier-only access denied, invitation identity and expiry, owner controls, forged authorship, immutable records, atomic revisions and access revocation.
- **Engine**. Multipart migration, resume and verification, parallel chore and Health changes, duplicate occasion conflict, offline deletion versus edit, recurrence change and reallocation alongside member archival, Exercise event, lost acknowledgement and retry, two simultaneous resets producing one revision, five archived cycles, late checks, daily Health and deferrals. Quota exhaustion and temporary failures were injected at the transport boundary.
- **Browser**. Two touch-enabled Chromium profiles at 1024 × 740 and 768 × 1024, persistent emulator sign-in, synthetic populated v16 backup, explicit consent, invitation, exact second-device export, live changes, offline reload and automatic reconciliation, both exports and confirmation for a duplicate occasion, switching, sign-out, local isolation and scoped offline removal.
- **Existing repository**. All three Node and six browser scripts passed, including old database and file upgrades, daily Health, time changes, offline caches, settings, dashboard and A4 PDF tests. Extra long-board touch checks passed at four sizes. An older external suite reproduced the version 16 baseline of 65/72 unchanged. Seven obsolete weekly Health creation cases pass with the existing legacy fixture (72/72). Runtime npm audit reported zero vulnerabilities at review time. This is not an independent security audit.

**Outstanding before personal use.** Review same-origin trust, administrator access, rule semantics and browser storage. Recheck the latest main and maintenance work. Verify real Console restrictions, password delivery and reset, token refresh, revocation, billed reads, cache upgrades from production, a populated long-history import and outage recovery on actual Android devices. Chromium emulation cannot verify Android background suspension or physical storage pressure. The strict image policy can block an SDK network diagnostic during an outage. Reconnection worked in emulation. Require a separate approval for real pilot data and deployment. Do not enrol family until the personal pilot has passed and privacy, cost and retention decisions have been reviewed.

## Release and rollback

After explicit approval only, reconcile with the latest release, retest, assign a fresh matching app and service-worker version, preserve the reviewed production tree and ship the complete configured static build together through the existing Pages workflow at `https://michaelwalter89.github.io/home-rhythm/`. Keep the pathname unchanged. Verify HTTPS, asset versions, offline readiness, local mode and a fictional board before any transfer. Keep the original source and backups.

To pause, stop editing, let pending changes reconcile if safe, export and verify each distinct version, disconnect and sign out. For an incident disable affected pilot gates immediately. Preserve caches and server records. The original local board can be out of date. For a local fallback first export that board too, compare records, then restore the chosen verified export with explicit consent on one designated device. If a release needs reversal, publish the last reviewed local-only static files in a new commit with a fresh matching worker and application version. Verify after closing all tabs and reopening online. No force push, database clearing or automatic cloud deletion. Defer any further synchronisation until the operator has reconciled outstanding edits.

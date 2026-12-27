# Home Rhythm

**Development branch · 17-pilot.1**  See the [private Firebase pilot guide](CLOUD-PILOT.md) for setup, migration, security limits, costs, tests and rollback. The pilot is disabled by default. Keep real records local pending review and explicit approval. The installation instructions below describe the existing local release.

[Open Home Rhythm](https://michaelwalter89.github.io/home-rhythm/)

A household chore board with optional exercise and health plans for one shared device. Try the example board or choose **Set up my home** to start saving your own chores.

## Install on Android

1. Open the app in Chrome while online.
2. Open **Settings** in the app and wait for **Offline files are ready**.
3. In the Chrome menu, select **Add to Home screen** and then **Install**, or choose **Install app** if shown.
4. Open the app from its icon. Test offline access by switching on flight mode and reopening it.

## A quieter dashboard

Choose a name above any board for a personal checklist. Switch between Chores, Exercise and Health as available. Tap **Household** to get back to the full board, Settings, History, library and add controls. Both views use the same local records. Anyone using the tablet can change views.

- Completed cards disappear by default. **Show completed** counts finished cards on the current board for the selected person or household. Tap it to see crossed-out cards and tap a tick to correct it. **Hide completed** returns to the shorter list.
- Chores and Exercise use the full current cycle target, including any adjustments. A chore due again in this cycle stays visible. Exercise plans without a target stay visible too. Health hides a card once all its checks in that group are recorded. Other groups stay independent. A partial card stays on the board.
- The selected person and completed-card preference are shared across modules and saved on this device. They are included in new backups. Older backups open in Household with completed cards hidden. An unavailable person falls back to Household.

## Print a monthly plan or save a PDF

1. If you are in a personal view, tap **Household**. Open **Settings → Print plan**.
2. Pick the month, people and enabled sections. Chores start selected. Unallocated and Other are optional. If you include Health, untick any routines to leave off the page. Hidden and paused plans are excluded.
3. Pick **Blank** for empty boxes or **Current progress** for saved ticks. Choose A4 landscape for a whole month across the page or portrait for shorter date rows. You can include estimated minutes and plan notes. Choose a combined plan or start each person's modules on fresh pages.
4. Tap **Preview plan**. Review the pages and use **Edit choices** if needed. Tap **Print / Save PDF**, choose a printer or **Save as PDF** in the device print window and check A4 and orientation. If necessary, open the same site in Chrome using the same profile. Printing to a physical printer may need a connection.

Plans are generated locally from a read-only snapshot. Handwritten ticks stay on paper. A PDF can include personal information. Check the destination and keep copies private. Use a JSON backup to transfer or restore your household.

### Reading the sheet

- Date rows have a box on each scheduled day. Repetitions and named occasions each get a row. A recorded Health check uses its saved amount when present. A missing recorded quantity stays blank. The planner supplies no dosage or timing advice.
- Full-cycle boxes use the actual reset boundaries. A cycle spanning two months appears in both plans with its full target and, in progress mode, its full recorded count. Count that cycle once. Starred future cycles follow seven-day intervals from the next reset. Current target adjustments end at reset.
- Saved chore allocations apply to their own cycles. Future responsibilities show configured defaults only. A dashed box estimates a later interval date assuming the chore is done on time. The next known due date comes from the saved due date or last completion. Carried tasks keep their due date.
- The sheet covers active plans and saved schedules. Days before the household's first recorded cycle have no invented entries. Earlier weekly Health targets are shown only for saved cycles. Choose a daily schedule to print these routines for future cycles. For a complete record including retired activities, use History.

## Adding a chore

Start typing in **Add chore** to see up to three matches from the full library, including inactive, archived and future chores. Search runs on this device and works offline. Tap **Show more** for other matches.

- Tap a name to review the chore, or choose **Locate** to find its current card. Neither action changes the allocation.
- **Activate** or **Reactivate** keeps the original chore and history. **Bring forward** adds an upcoming chore to the current cycle.
- If a name closely matches an existing chore, choose **Use existing chore** or **Create new anyway**. **Back to new chore** returns to the draft. The app never automatically merges or deletes chores.

## The board and household members

- Drag a card by its six dots. Drop it anywhere in a column, including the blank space below the last card. Tap the dots for a list of destinations.
- In **Settings → People**, tap a person and choose **Remove from household**. Confirm to move their cards to Unallocated and clear default assignments. Completed cards stay ticked and past records keep their attribution. You can reactivate someone under **Inactive members**. At least one member must remain active.
- **Other (member)** identifies a previously added person named Other. You can remove this member independently of the built-in Other column. Choose a different name if you reactivate them.
- Choose **Show Other column** during setup or under **Settings → Household**. Tap **Save settings** after changing preferences. Existing households start with this column enabled. Hiding it returns its cards to Unallocated and clears its default assignments. Showing it again gives you an empty column. You can always select Other when recording who completed a chore.

## Planning cycles

Tap **Next reset** on the board to choose a date. The reset happens at the start of that date in the household time zone. To include Friday, choose Saturday. Changing this date preserves the current assignments, ticks and history. Each following cycle lasts seven calendar days unless you change it again.

- **Start a new cycle today** closes the previous board through yesterday. Today's completions stay with today. Other chores return to their default allocations. You can undo the change before your next edit. This option appears once the current cycle is at least a day old.
- Daily cards show the actual dates in the cycle. For cycles longer than 14 days, use the arrows to see more dates. Tap a chore name for larger controls.
- On a chore with a set number of repetitions, choose **Adjust target** to change this cycle only. Extra ticks stay recorded. Use **Edit** to change the usual target. Intervals measured in weeks still mean seven days per week.
- **History → Planning cycles** shows the active and archived boards with their original date ranges.

## Chore distribution

Open **History**, choose **Chores** if the tabs appear, then change **Completions** to **Chore distribution**. Tap a name to see the chores behind each total.

- **Completed** credits each tick to whoever did it, including helpers. It uses the estimate saved with that tick. You can look at the current cycle, an archived cycle or all cycles together.
- **Still planned** shows the remaining repetitions on the current board by allocation, including Unallocated. Daily targets follow the actual cycle length. Interval chores count the next occurrence currently on the board. Chores set aside in **Not this cycle** are listed separately as a total.
- Each bar shows a share of its column total. For example, four five-minute jobs and one twenty-minute job have the same estimated time. Missing estimates count towards the number of chores only. Set **Minutes (optional)** when editing a chore to include its time in future estimates.
- The figures describe recorded chores. They cannot capture actual time, difficulty, planning or unrecorded work. Exercise and Health stay separate.

## Exercise and Health

In **Settings → Household**, turn on **Show Exercise** or **Show Health**, then tap **Save settings**. The two boards work independently. Both start off for new households. Existing Exercise settings stay in place. Hiding a board keeps its plans and history, including in backups.

- Use **Add activity** in Exercise or **Add routine** in Health. The **+** beside a name opens that person's choices. The libraries include 42 exercise activities and 20 health routines. Health starts with names only. No routines are assigned and there are no suggested frequencies or doses.
- Type a new category when creating a custom entry. The pencil edits a shared library entry. Tap a card name to change a personal plan, add notes, pause it or copy it to another person. A copy has its own targets and starts without the original person's ticks or notes.
- In Exercise, tap a circle to record a completion. For a past day the initial time is the current household clock time on that day. Tap **Edit** or a tick to correct it. Exercise also has optional minutes and kilometres.
- Tap **+** on an Exercise card or **Record completion** in Health history to record for several people. Each gets a separate record. Joining once does not create a plan.
- Drag the six dots to reorder within a column or tap them for move controls. Expand **Paused** and tap a plan to resume it.
- Open **History → Health** or **History → Exercise** to filter by person, activity, cycle, month, year or date range. Tap a record to edit or remove it. You can also add a record in an earlier cycle. Shared activities count once per participant. Exercise totals use actual measurements only. **Plans for matching cycles** shows whole-cycle intentions, including plans with no completions.

### Daily Health

Health follows the household time zone in Settings. Each person sees today's scheduled routines. At local midnight the board starts a new day, even offline. If the app was closed, the board uses the new date when it opens. A Chores or Exercise reset does not restart Health.

1. Choose **Add routine**, select or create a routine and choose a person.
2. Pick **Once per day**, **Multiple times per day** (2 to 99 checks), or **Named occasions**. Choose your own labels from the list or add custom ones. No times or treatments are prescribed.
3. Select **Every day**, **Selected weekdays** or **One date** and save. **Other dates** keeps schedules accessible on days they are not due.
4. Tap each check independently. Tap a tick to undo or edit it. Tap the name to change the schedule. Previously recorded checks retain their original labels. Reducing a target or changing the tracking type keeps earlier records in History.
5. In **History → Health**, use the day arrows or choose a date. Other period filters and older records remain available. **Record completion** lets you add a previous entry. Choose each person's check when applicable.

### Health by time of day

Select a person and open **Health**. The view starts on **All day**. Select **Auto** to follow the household clock, or **Morning**, **Lunch** or **Evening** to stay on that period until you choose another. The app remembers each person's selection. **Household** always shows all groups with visible checks.

- Auto switches at 5 am, 11 am and 3 pm by default. Change the three start times under **Household → Settings → Personal Health display times** and tap **Save settings**. Evening continues to the morning boundary. At midnight the date and checks change to the new household day, even if Evening is still selected.
- Expand **Not allocated** for checks without a group. The earlier-routines list is a read-only summary of unrecorded occasions from earlier periods today. Nothing carries over or gets rescheduled. Use **All day** to review the full plan and **Show completed** to correct a tick.
- **Morning** and **Breakfast** appear under **Breakfast / morning**, **Lunch** under **Lunch**, and **Dinner** and **Bedtime** under **Dinner / evening**. Each occasion keeps its own check under the same routine. **Afternoon** and other unrecognised labels use the saved group if you set one, otherwise **Not allocated**. Routine names never determine display times.
- Tap a routine name and **Edit plan** to change a display group for an individual occasion, including moving it to **Not allocated**. Choose **Use occasion** to follow the label again. For once or repeated checks choose **Time of day**. Drag the six dots or tap them to move a displayed card's checks as a group. These are filters only. No instructions, amounts, weekdays or existing checks change. Printed plans use the same grouping and cover all periods.

**Amount per check** is optional. Enter your own quantity and unit (including mL) when adding or editing a Health routine. Each tick represents one occasion, even when the amount is greater than one. The same amount applies to each check on that personal plan. To remove it, clear the number and reset the unit to **Choose unit**.

History shows the planned amount saved with a tick. Changing the plan leaves existing ticks unchanged. Earlier dates entered retrospectively do not assume today's amount. A copy for another person starts with a blank amount. The app does not suggest doses or convert units.

On upgrade, daily and weekday plans retain their existing dates. For earlier weekly or untargeted plans choose **Choose daily schedule**. No weekly number is applied to a day. Earlier completions remain in History and are not assigned to new occasions. Check earlier records before recording again. Hidden plans can be edited through **Hidden plans**.

### Exercise weekly targets and flexible cycles

**Weekly count** is the usual target for a seven-day cycle. It stays fixed when the reset date changes. For example, a count of three stays at three in a five-day or ten-day cycle. Existing Exercise counts follow this same rule.

Tap a weekly card name and choose **Adjust target** to change just this cycle. The adjustment survives reset date edits and expires at the next reset. **Use weekly target** removes it early. To change the usual number, choose **Edit plan**. Already recorded completions stay saved.

**Every day** and **Selected weekdays** use the actual dates in the cycle. On these plans, each scheduled day counts once. Extra completions are kept. **No target** lets you record as you go. Clear **Repeat in future cycles** to make a one-off. A specific date is always a one-off.

Recurring plans start fresh at each household reset. One-offs stay in history. Incomplete routines create no backlog and have no effect on chore deferrals.

### Shared tablet visibility

Select **Hide from the shared board** in a plan to hide the card. Tap **Hidden plans** in the person's column to record or edit it. This is a display preference only. Anyone with the tablet can open hidden plans, browse the library or view History. Backups include these records and notes in plain text. Keep them somewhere private.

## Updating a previous installation

Save a backup first. Open the existing app online, then close every Home Rhythm window and browser tab and reopen it from the same icon. Check **Settings → Using Home Rhythm** for **Version 16**. Keep the same browser profile and site address. Clearing site data can delete your board.

Settings checks the installed version and the list of cached app files. If an update is waiting, close all Home Rhythm tabs and windows, then reopen the app. If files are incomplete, stay online and save a backup. Avoid clearing site data.

The update keeps the existing IndexedDB name, version and object stores. Older weekly boards keep their original start dates and reset seven days later. Existing households can change the next reset immediately. New households start on their setup date. Version 16 accepts original weekly backups and later cycle backups. Each optional module adds data only when first enabled. Backups include both modules, library changes, targets and history, even while hidden. Restoring a backup replaces all data, so save a current copy before restoring an older file.

## Your data

The app saves your household and history in this browser's local storage database (IndexedDB). Other devices have separate boards. Use **Settings → Save backup** before changing devices or clearing browser data. Both backup buttons take a snapshot of the latest saved household and archives in this browser profile. If another tab has saved changes, the file includes those changes. Reload the older tab before editing. Unsaved form entries are excluded. Keep the JSON file private and out of this public repository. To move to another device, use **Restore backup**. Before confirming, check the household name, cycle dates and record counts against the device. **Save current backup** downloads the existing household before you replace it. The preview shows the cycle in the file before any automatic rollover. Restoring replaces the board on that device.

The page restricts scripts, connections and fonts to the same origin, allows bundled images and blocks form submissions. This does not encrypt the database or the exported file. Anyone with access to the browser profile or a backup can read the records.

## Maintenance

See the [maintenance log and changelog](MAINTENANCE.md). To run the multi-tab and offline regression checks with Python and Playwright for Chromium installed, run `python tests/maintenance.py` from the repository root. Run `node tests/daily-health.mjs`, `python tests/daily-health.py` and `python tests/health-amounts.py` for daily schedules and browser checks. For `tests/daily-health.py`, set `OLD_APP` to a Version 11 checkout to test a populated upgrade. Run `python tests/dashboard.py` with Node available, optionally setting `OLD_APP` to a Version 13 checkout for a real worker and database upgrade. Set `CHROMIUM_PATH` if using a local Chromium executable. The test uses a temporary site on localhost and a fresh browser context. Playwright is only required for development.

For time-of-day groups, independent checks, daylight saving, offline transitions and custom settings, run `node tests/health-focus.mjs` and `python tests/health-focus.py`. The latter optionally accepts a Version 15 checkout in `OLD_APP` for the synthetic fixture.

For printable plans, run `node tests/monthly.mjs` and `python tests/printing.py`. The latter uses Node, Python Playwright with Chromium and PyMuPDF to check real PDF output, print controls, offline previews and backup equality. These are development tools only.

## Publishing

This repository contains the static app at the root. Local-only mode requires no build or dependencies. Only a separately configured pilot build can connect to Firebase. Do not publish the development branch. The release branch is `gh-pages`. To publish an update, keep the files together, update the cache version and any changed asset paths in `sw.js`, then advance the release branch to the tested commit. Reopen the app online after closing all its windows to activate an update.

DM Sans and Fraunces are bundled under the SIL Open Font Licence. Both licence files are included.

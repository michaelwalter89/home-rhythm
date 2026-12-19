# Home Rhythm

[Open Home Rhythm](https://michaelwalter89.github.io/home-rhythm/)

A household chore board with optional exercise plans for one shared device. Try the example board or choose **Set up my home** to start saving your own chores.

## Install on Android

1. Open the app in Chrome while online.
2. Open **Settings** in the app and wait for **Offline files are ready**.
3. In the Chrome menu, select **Add to Home screen** and then **Install**, or choose **Install app** if shown.
4. Open the app from its icon. Test offline access by switching on flight mode and reopening it.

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

## Exercise

Open **Settings → Household**, turn on **Show Exercise** and tap **Save settings**. Exercise starts off, with no activities assigned. Turn it off again to hide the board and exercise history while keeping your data.

- In **Exercise**, use **Add activity** or the **+** beside a person's name. Pick from 42 activities or create a custom one. Type a new category to add it. The pencil edits a shared library entry. Tap a card name to change only that person's plan, pause it or copy it to someone else. A copy has its own targets and starts without the original person's ticks or notes.
- Choose no target, a session count, every day, selected weekdays or a specific date. Planned minutes, kilometres and notes are optional. Clear **Repeat in future cycles** for this cycle only. A specific date is always a one-off.
- Tap a circle to save a session. For a past day the initial time is the current household clock time on that day. Tap **Edit** or a tick to change the time or add details. A tick for each scheduled date counts towards the target. Additional sessions are always saved.
- Tap **+** on a card to record extra sessions or select everyone who took part. Each person gets a separate record. A guest participant from the household can join without adding the activity to their plan.
- Drag the six dots to reorder within a column. Tap them for move controls. Expand **Paused** and tap a name to resume a plan.
- **Next reset** applies to both boards. Recurring plans start fresh each cycle. Completed and unfinished one-offs stay in history. No exercise rolls over as debt or affects chore deferrals.
- Open **History → Exercise** to filter by person, activity, cycle, month, year or date range. Shared sessions count once per participant. Recorded totals use actual values only. Tap a session to correct or remove it, or use **Record session** to add one in an earlier cycle. **Plans for matching cycles** shows whole-cycle intentions, including plans with no sessions.

## Updating a previous installation

Save a backup first. Open the existing app online, then close every Home Rhythm window and browser tab and reopen it from the same icon. Check **Settings → Using Home Rhythm** for **Version 7**. Keep the same browser profile and site address. Clearing site data can delete your board.

The update keeps the existing IndexedDB name, version and object stores. Older weekly boards keep their original start dates and reset seven days later. Existing households can change the next reset immediately. New households start on their setup date. Version 7 accepts original weekly backups and later cycle backups. Exercise is added only when enabled. Backups include all saved exercise plans, library changes and session history, even while hidden. Restoring a backup replaces all data, so save a current copy before restoring an older file.

## Your data

The app saves your household and history in this browser's local storage database (IndexedDB). Other devices have separate boards. Use **Settings → Save backup** before changing devices or clearing browser data. Keep the JSON file private and out of this public repository. To move to another device, use **Restore backup**. Restoring replaces the board on that device.

## Publishing

This repository contains the static app at the root. No build or dependencies are required. The release branch is `gh-pages`. To publish an update, keep the files together, update the cache version and any changed asset paths in `sw.js`, then advance the release branch to the tested commit. Reopen the app online after closing all its windows to activate an update.

DM Sans and Fraunces are bundled under the SIL Open Font Licence. Both licence files are included.

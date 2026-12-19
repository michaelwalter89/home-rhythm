# Home Rhythm

[Open Home Rhythm](https://michaelwalter89.github.io/home-rhythm/)

A household chore board for one shared device. Try the example board or choose **Set up my home** to start saving your own chores.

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

## Updating a previous installation

Save a backup first. Open the existing app online, then close every Home Rhythm window and browser tab and reopen it from the same icon. Check **Settings → Using Home Rhythm** for **Version 6**. Keep the same browser profile and site address. Clearing site data can delete your board.

The update keeps the existing IndexedDB name, version and object stores. Older weekly boards keep their original start dates and reset seven days later. Existing households can change the next reset immediately. New households start on their setup date. The new app accepts both the original weekly backups and the new cycle backups.

## Your data

The app saves your household and history in this browser's local storage database (IndexedDB). Other devices have separate boards. Use **Settings → Save backup** before changing devices or clearing browser data. Keep the JSON file private and out of this public repository. To move to another device, use **Restore backup**. Restoring replaces the board on that device.

## Publishing

This repository contains the static app at the root. No build or dependencies are required. The release branch is `gh-pages`. To publish an update, keep the files together, update the cache version and any changed asset paths in `sw.js`, then advance the release branch to the tested commit. Reopen the app online after closing all its windows to activate an update.

DM Sans and Fraunces are bundled under the SIL Open Font Licence. Both licence files are included.

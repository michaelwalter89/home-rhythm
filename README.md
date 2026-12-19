# Home Rhythm

[Open Home Rhythm](https://michaelwalter89.github.io/home-rhythm/)

A weekly chore board for one shared device. Try the example board or choose **Set up my home** to start saving your own chores.

## Install on Android

1. Open the app in Chrome while online.
2. Open **Settings** in the app and wait for **Offline files are ready**.
3. In the Chrome menu, select **Add to Home screen** and then **Install**, or choose **Install app** if shown.
4. Open the app from its icon. Test offline access by switching on flight mode and reopening it.

## Your data

The app saves your household and history in this browser's local storage database (IndexedDB). Other devices have separate boards. Use **Settings → Save backup** before changing devices or clearing browser data. Keep the JSON file private and out of this public repository. To move to another device, use **Restore backup**. Restoring replaces the board on that device.

## Publishing

This repository contains the static app at the root. No build or dependencies are required. The release branch is `gh-pages`. To publish an update, keep the files together, update the cache version and any changed asset paths in `sw.js`, then advance the release branch to the tested commit. Reopen the app online after closing all its windows to activate an update.

DM Sans and Fraunces are bundled under the SIL Open Font Licence. Both licence files are included.

# Spec 123 — The Game That the Installed App Opens

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Let an app installed from Pikakenno open Pikakenno, and let the player choose the start game in the settings, as the curator asked.

## 2. Invariants & Non-Goals

- Apps that are already installed open Sanakenno until the player chooses otherwise.
- The choice is not synced. A browser tab always opens the address it was given.
- Sync links, the admin address, reloads and links to `/pikakenno` are never redirected.

## 3. Contract & Architecture

- `public/pikakenno.webmanifest`: `id` `/pikakenno`, `start_url` `/?app=pikakenno`, otherwise as the main manifest.
- `public/install-manifest.js`: a script in the head, before the main manifest link, that adds Pikakenno's manifest at its addresses. Safari reads only the first manifest, once per page load, and the service worker serves the same page at every address.
- `openPath` loads the page in a Safari tab, so that the manifest changes with the game.
- `start-game.ts`: `openStartGame` before the first render, `readStartGame`, `saveStartGame`, `isInstalledApp`, `setInstalledGame`.
- `StartGameChoice` in the settings: `"Aloituspeli"`, Sanakenno or Pikakenno.

## 4. Acceptance Criteria

1. An app opens the game that it was installed from until the player chooses, and then the chosen one.
2. The apps of the two games on one device have choices of their own.
3. Reloads, links and browser tabs keep their address.
4. The setting shows only in an installed app and only while Pikakenno is open.

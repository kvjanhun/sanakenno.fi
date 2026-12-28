# Spec 99: Calmer Color Icons

Status: shipped
Branch: spec/98-101-queue
Execution: sequential
Depends on: Spec 98

## 1. Objective

Recolor the color icons to one calmer family, replace the ones the curator dislikes, and let the player turn color icons on or off with any color.

## 2. Invariants & Non-Goals

- **Preserved Invariants:** icons stay decorative, and every button keeps its accessible name. Line and color icons take up the same space in a row.
- **Explicit Non-Goals:** the medals, achievement tiers and the keys of the game.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):** new files in `assets/flat-color/`, as drawn in the prototype `compact-controls/design-options.html`.

| Place | New icon |
| ----- | -------- |
| Peliohjeet in the header | Open book instead of "i", also as the line icon |
| Tilastot | Three teal bars |
| Pelaa näppäimistöllä | Keyboard instead of the terminal |
| Lisenssit | Document with a seal instead of "C" |
| erez.ac | Web page instead of the globe |
| Versiohistoria | Clock in the blue of the set |
| Arkisto, Asetukset, Pelin säännöt, Pisteytys | Same icon in blue, slate and amber |

  - The switch "Värilliset kuvakkeet" in Asetukset works with every color and is saved only on the device. Until it is touched, color icons are on with "Arvon mukaan" and off with "Oma väri", as today.
  - Achievement icons that still use strong colors are recolored to match.
- **Docs:** `OPEN_SOURCE_LICENSES.md` says which Icons8 files are recolored and which are drawn for this app.
- **Version History:** `Player-facing (Finnish bullets):`
  - Uudistetut kuvakkeet, jotka voi vaihtaa yksivärisiksi

## 4. Acceptance Criteria & Verification

- [x] **UI Interaction:** the switch turns color icons on and off with both kinds of color, survives a reload, and is not in the synced preferences.
- [x] **Visual Inspection:** header, settings, rules, statistics, achievements and sync at 390px & 1280px, both themes.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

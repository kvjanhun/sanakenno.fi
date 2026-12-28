# Spec 95: Archive, Statistics & Peliohjeet

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 94

## 1. Objective

In the `moni` palette the archive shows the level reached on each day by its color, statistics show their numbers in tiles with icons, and Peliohjeet loses its grey line icons.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Color is never the only sign of a level: the day's accessible name and the panel of the selected day name it.
  - The numbers and how they are counted do not change.
  - Icons in the install instructions stay as they are, as in Spec 90.
- **Explicit Non-Goals:** a legend for the archive colors. New statistics.

## 3. Contract & Architecture

Everything here applies only in `moni`.

- **`ArchiveCalendar`:** a played day has a 16 × 4px bar in the color of the rank reached, instead of the grey or orange dot. Today no longer has its own blue frame, since the "Tänään" button finds it. The selected day has the blue ring.
- **`ArchiveDayPanel`:** the rank's name is in primary text with a 10px dot in its color. The dot is hidden below 385px, where the row could wrap (planned as 360px, but "Kenno #123 · Tavallinen" beside "Nyt mennään!" wrapped at 375px), and below 408px when the eye for revealed answers takes room in the same row. The eye for revealed answers is grey.
- **`PuzzleWordsModal`:** check marks use `--color-success`. A found pangram has the gold pill of Spec 94, and a pangram that was not found has a grey one.
- **`StatsModal`:**
  - Each number is in its own tile on `--color-raised`: a 22px Fluent icon, the number and the label below it.

| Number | Icon |
| ------ | ---- |
| Pelejä | `tear-off-calendar` |
| Putki | `fire` |
| Pisin putki | `crown` |
| Sanoja löydetty | `books` |
| Pangrammeja | `sparkles` |
| Paras tulos | `trophy` |
| Ällistyttäviä pelejä | `feather` |

  - "Pelattuja pelejä" is shortened to "Pelejä", because the longer label does not fit in a tile on a phone. The line above already says how many games were played. The other palettes keep the current label.
  - The bar of "Keskimääräinen tulos" has the color of the rank that the average would reach (`rankForScore(average, 100)`).
- **`AchievementsList`:** the total bar uses `--color-tier-gold`, and the master color when everything is done. Progress numbers are in primary text. The line between tiers is 3px on `--color-track`.
- **Added while building:** a new hook, `useMultiColor`, replaces `useColorIcons`, because more than the icons now depends on the palette. The average bar follows the rank in every palette, which looks the same in the other six because their ranks share one color. On phones less than 385px wide the label of a statistic is below its icon, and below 359px its number is 13px, so that four digits fit.
- **`RulesModal`:** the row icons are small hexagons in `--color-mark-open`. The center-letter row keeps its orange hexagon. The points of a pangram have the gold colors of Spec 94, and the other points a neutral badge.
- **Version History:** `Skip (the bullets of Spec 91 cover the whole theme)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`ArchiveCalendar`):** two days with different ranks get different rank tokens in `moni`, an unplayed day gets none, and every played day's accessible name includes its rank.
- [x] **UI Interaction (`StatsModal`):** the average bar uses the right rank at a limit and just below it.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot archive stats rules`):** the views above, also with an empty history and with four-digit numbers in the tiles, in light and dark at 390px & 1280px, and at 320px.
- [x] **Identical pixels in the six other palettes**, as in Spec 92.
- [ ] **Curator on staging:** play a game and check the medals, the archive colors and the tiles on a real phone. Check that Sanavalmis is not too brown in light mode.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

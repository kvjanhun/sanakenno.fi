# Spec 93: Medals for Points "Ilman apuja"

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 92

## 1. Objective

In the `moni` palette the three marks beside the rank bar become bronze, silver and gold medals with a star and no ribbon, for 25%, 50% and 70% of the points without hints.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The limits, the texts and when each mark counts as reached or lost do not change.
  - The marks keep their current accessible names. The images are decorative.
  - The other palettes keep the line icons.
- **Explicit Non-Goals:** using these medals for achievements, which keep their own icons and tier colors.

## 3. Contract & Architecture

- **Assets:** `medal-bronze.svg`, `medal-silver.svg` and `medal-gold.svg` in `packages/web/src/assets/fluent/`, about 0.7 KB each. They are ready in the project's shared files, in `multi-color-polish/`. The Fluent set has medals only with a ribbon and a number, and the numbers 3, 2, 1 would run backwards beside the bar. These are therefore drawn for the app: two circles and the shape of the Fluent star.

| Medal | Rim | Face | Star |
| ----- | --- | ---- | ---- |
| Bronze, 25% | `#d3883e` | `#f3ad61` | `#7d4313` |
| Silver, 50% | `#9aa3b0` | `#ccd3dc` | `#5c6675` |
| Gold, 70% | `#ffb02e` | `#fcd53f` | `#b56a00` |

- **States:**

| State | Look in `moni` |
| ----- | -------------- |
| Reached | The medal |
| Can still be reached | A plain disc of the same size in `--color-mark-open` |
| Can no longer be reached | A 6px dot in `--color-mark-open`, in the same space, so the row does not move |

- **Frontend Slice:**
  - `features/theme/NoHintMark.tsx` takes the milestone's percentage, its state and a size. In `moni` it draws the table above, otherwise the current line icons. The places that use it do not check the palette.
  - Beside the rank bar 22px, in the open rank list 28px, in the announcement 30px.
  - `AnnouncementBanner`: "Omin avuin" shows bronze and "Avuitta taitava" silver. The milestone's percentage travels in the announcement as its own field, so that the banner does not read it from the text. The banner keeps its `IconTile`, because the one-accent palettes show the line star on a tinted tile there.
  - `Celebration` in `moni`: a 64px icon above the heading. The gold medal for Ällistyttävä without hints, `trophy` for Ällistyttävä and `crown` for Täysi kenno. The colored frame goes away and the glow stays.
  - If the `star` icon has no other use after this, delete it.
- **Licenses:** say in the Fluent Emoji entry of `licenses.ts` and `OPEN_SOURCE_LICENSES.md` that the medals are made for the app with its star shape.
- **Version History:** `Skip (the bullets of Spec 91 cover the whole theme)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`RankProgress`):** with 30% of the points and no hints, only the first mark is reached. After hints are opened at that point, the other two are lost. The accessible names say the same in `moni` and in another palette.
- [x] **UI Interaction (`AnnouncementBanner`):** the 25% and 50% announcements show different medals.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot`):** all three states beside the bar and in the open rank list, both announcements and the three celebrations, in light and dark at 390px & 1280px. The rank bar still fits at 320px.
- [x] **Identical pixels in the six other palettes**, as in Spec 92.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

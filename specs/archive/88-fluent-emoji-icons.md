# Spec 88: Fluent Emoji Icons

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 87

**Icon set replaced on 2026-12-28:** the curator found Fluent Emoji too much like emojis. The app now uses Icons8's Flat Color Icons from `packages/web/src/assets/flat-color/`, and `ColorIcon.tsx` shows which icon goes where. The rest of this spec still holds.

## 1. Objective

Show ready-made color icons from Microsoft's Fluent Emoji (flat version) in the `moni` palette. The other palettes keep the current line icons.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Works offline and loads nothing from another host. The current content security policy stays as it is.
  - Icons keep their original colors in light and dark, with no outlines or tints.
  - Every button keeps its accessible name. The icons are decorative.
- **Explicit Non-Goals:** rules, archive, sync and announcements (Spec 90). Using the full icon package as a runtime dependency.

## 3. Contract & Architecture

- **Assets:** copy only the needed SVG files into `packages/web/src/assets/fluent/`. The 20 below are about 23 KB in total before compression, and each is small enough for Vite to inline. They are files and not JSX because components may not contain hex colors.

| Place | Icon today | Fluent Emoji |
| ----- | ---------- | ------------ |
| Header | Calendar, statistics, help, settings | `tear-off-calendar`, `bar-chart`, `red-question-mark`, `gear` |
| Beside the rank bar and in the rank list | Reached marker | `star` |
| Settings, appearance | Automatic, light, dark | `laptop`, `sun`, `crescent-moon` |
| Settings, rows | This device, privacy, licenses, version history, erez.ac | `mobile-phone`, `shield`, `balance-scale`, `alarm-clock`, `technologist` |
| Statistics and achievements | Trophy | `trophy` |
| Achievements | Streak, words, pangrams, long words, full boards, without hints | `fire`, `books`, `sparkles`, `straight-ruler`, `crown`, `feather` |

- **Stay as line icons in every palette:** delete, shuffle, share and OK keys, check marks, arrows, close, back, external link, GitHub, unreached and lost markers, and icons inside text buttons.
- **Frontend Slice:** `features/theme/ColorIcon.tsx` pairs a line icon with a Fluent file and picks one by the current palette, so the places that use an icon do not check the palette themselves. Color icons are drawn larger than line icons: 24px in the header, 23px on settings rows, 18px for "This device", which has a smaller row, 16px in the appearance buttons (18px would push "Tumma" to a second row on a 360px screen), 28px for the trophy, 36px for achievements, 21px for the markers beside the rank bar and 26px in the rank list, like the other markers there. Rows and buttons keep their current height.
- **Achievements in `moni`:** no hexagon frame, also in the achievement announcement, which uses the same component. A category without any tier is shown in grayscale and faded. The tier name stays visible as text.
- **Licenses:** add Fluent Emoji (MIT, Microsoft Corporation) to `licenses.ts` and `OPEN_SOURCE_LICENSES.md`.
- **Version History:** `Skip (bullets are in Spec 91)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction:** changing the palette in settings switches the icons at once, both ways, and the header buttons are found by the same names in both.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot settings stats`):** game, settings, statistics and achievements in `moni`, light and dark, at 390px & 1280px. One other palette is unchanged.
- [x] **Offline:** the production build shows all icons with the network off after one visit.
- [x] **Bundle size:** report the change in compressed size in the PR. The 20 icons add 9.2 KB to the compressed script (164.3 to 173.5 KB).
- [ ] **Curator on staging:** the yellow star on white, which is faint at 21px, and the look of locked achievements, which the mockup did not show.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

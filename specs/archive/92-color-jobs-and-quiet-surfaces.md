# Spec 92: Color Jobs & Quiet Surfaces

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 91

## 1. Objective

In the `moni` palette every color gets one job, and shades of grey separate cards, pills and buttons instead of outlines.

This is the first of four specs (92–95) that polish the multi-color theme after the first look on staging:

| Spec | Adds | Where to look on staging |
| ---- | ---- | ------------------------ |
| 92 | Color roles, no outlines, new rank colors | Every screen |
| 93 | Medals for points "ilman apuja" | Beside the rank bar, rank list, announcements, celebration |
| 94 | Colors in the game view | Messages, found words, hints |
| 95 | Archive, statistics, achievements, Peliohjeet | Those views |

**How the set is built:** on the branch and draft PR of specs 86–91, one commit per spec, back to back. The curator has approved the look from the mockup, so the run stops for a look at staging after 95, not between specs. Nothing reaches players until the PR is merged.

**Reference:** the approved mockup is the page "Round 6" on the design canvas. A working prototype is the file `multi-color-polish/moni-polish.patch` in the project's shared files, made against commit `3b16590`. Use it for sizes and values, but do not apply it as it is: it changes every palette and has no tests. Where it differs from a spec, the spec wins.

## 2. Invariants & Non-Goals

- **One job per color in `moni`:**

| Color | Only for |
| ----- | -------- |
| Blue | What the player can press, and what is selected |
| Orange | The center letter |
| Green | Found and done |
| Gold | Pangrams |
| Violet | Hints |
| Red | Deleting, signing out and errors in forms |
| Rank colors | The player's level |
| Bronze, silver, gold and the other tier colors | Achievements and points "ilman apuja" |

- Fluent icons keep their own colors, whatever the table says.
- The six other palettes look exactly the same as before, in light and dark.
- Text has at least 4.5:1 contrast, and bars and marks at least 3:1. The grey of an unreached or lost mark is exempt, because the same fact is given in text or in an accessible name.
- Focus outlines stay as they are. The selected item keeps a 1.5px blue ring.
- **Explicit Non-Goals:** changing texts, layout or behavior. The letter cells and the four keys under them. The admin views.

## 3. Contract & Architecture

- **`tokens.css`, new roles:** each is defined on `:root` with the value used today, so that the other palettes do not change, and overridden in `moni`.

| Role | Used for | Value on `:root` | Light | Dark |
| ---- | -------- | ---------------- | ----- | ---- |
| `--color-outline` | Borders of cards, pills, buttons, tabs, rows and bars | `--color-border` | `transparent` | `transparent` |
| `--color-raised` | Rows, tiles, buttons and the selected tab on a grey card | `--color-bg-primary` | `#ffffff` | `#37393d` |
| `--color-float` | Announcement and hint bubble | today's background of each | `#ffffff` | `#2e3034` |
| `--color-chip` | Small pills on the page background: "Tänään", countdown, word count, current rank row | today's background of each | `#f3f4f7` | `#37393d` |
| `--color-modal-header` | Header of a modal | `--color-bg-secondary` | `--color-bg-primary` | same |
| `--color-track` | Empty part of bars in statistics and achievements | `--color-bg-primary` | `#e9ebf0` | `#3a3c40` |
| `--color-rank-track` | Empty part of the rank bar | `--color-bg-secondary` | `--color-track` | same |
| `--color-mark-open` | Marks not reached yet, empty dots | `--color-border` | `#c6cbd5` | `#55585f` |
| `--color-action-soft` | "Seuraava pelaamaton" button | `--color-bg-secondary` | `#e6edfd` | `#22324f` |
| `--color-danger-soft` | Rows that delete or sign out | `--color-bg-primary` | `#fdeaea` | `#42262a` |

- **`tokens.css`, new values in `moni`:**

| Token | Light | Dark |
| ----- | ----- | ---- |
| `--color-bg-secondary` | `#f3f4f7` (as now) | `#262729` |
| `--color-rank-button` | `--color-chip` | same |
| `--color-error` | `#c81e1e` | `#f98080` |
| `--color-rank-0` Etsi sanoja! | `#7b8494` | `#8f97a6` |
| `--color-rank-40` Sanavalmis | `#b07200` | `#e0a020` |
| `--color-rank-55` Sanataituri | `#dc4a31` | `#f4694f` |
| `--color-rank-70` Ällistyttävä | `#c9308f` | `#e566b9` |
| `--color-tier-bronze` | `#bd6a2a` | `#e08a3c` |
| `--color-tier-silver` | `#75849b` | `#93a5bf` |
| `--color-tier-gold` | `#b67800` | `#facc15` |

  A few values differ slightly from the mockup, where they missed the contrast limits: light Sanavalmis, silver and gold are darker, and the dark grey card is a touch darker.

- **If one role has two different values today** (for example `--color-chip`), split it into two roles instead of changing how another palette looks. The same goes for any use that no role here fits. Split while building: `--color-modal-header-hover`, `--color-outline-open` (an open row), `--color-button-plain` ("Takaisin" beside "Paljasta vastaukset"), `--color-action-empty` with its text and opacity, `--color-sign-out` with its icon and button colors for signing a device out, and `--color-tier-pill` under a tier's pill, so that its text stays readable on every surface. The current rank row gets its background in Spec 94.
- **Frontend Slice (`@sanakenno/web`):**
  - Use the roles in `ModalShell`, `MenuRow`, `Collapsible`, `SettingsModal`, `ThemeSelector`, `SyncModal`, `ConnectBanner`, `NextPuzzleCountdown`, `PuzzleWordsModal`, `HintPanels` tabs, `StatsModal`, `AchievementsList`, `ArchiveModal`, `ArchiveDayPanel` and `RankProgress`.
  - Borders keep their width and only change color, so nothing moves.
  - Floating things (open rank list, announcement, hint bubble) have a soft shadow and a 0.5px hairline in `--color-border`, because the grey shade alone does not lift them off the page. The colored left edge of announcements goes away in `moni`.
  - Achievement cards lose their colored frames and glow in `moni`. The tier shows in the pill, dots and bar.
  - "Yhdistä" in the sync view is grey with `--color-text-secondary` text while the code field is empty, instead of pale blue. "Lähetä linkki" in the same view does the same while the email field is empty.
- **`PROJECT_MAP.md`:** record the table of color jobs as an invariant.
- **Version History:** `Skip (the bullets of Spec 91 cover the whole theme)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Unit (`tests/unit/multi-color-contrast.test.ts`):** the new text pairs (link on `action-soft`, error on `danger-soft`, primary and link text on `raised` and `chip`) every rank color against `rank-track`, `track`, `chip` and `raised`, and bronze, silver and gold against `track` and `bg-secondary`, in light and dark.

### Visual & Mechanical Gate

- [x] **Identical pixels in the six other palettes:** repeat the throwaway before and after comparison of Spec 86, against the last commit of Spec 91. Any differing pixel is a bug. The same check is repeated after 93, 94 and 95.
- [x] **Visual Inspection (`pnpm run screenshot all`):** `moni` in light and dark at 390px & 1280px, compared with the mockup.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

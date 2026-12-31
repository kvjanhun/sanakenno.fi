# Spec 130: Pangram Ratings per Word and Better Game Suggestions

Status: approved
Branch: spec/130-suggestion-quality
Execution: isolated

## 1. Objective

Replace the unreliable pangram grades of the admin suggestion tool with a rating per word, and fix three scoring rules that make suggestions repetitive.

## 2. Invariants & Non-Goals

- **One wave:** `GET /api/admin/suggestion` still makes a single parallel database wave, with no new query and no schema change.
- **Letters decide:** pangrams are the same for every center of a letter set, so all centers share one grade.
- **Blocked words count at once:** a blocked word never affects a grade, without a redeploy.
- **Rejections stay:** persisted and session rejections work as before, including `*` and the sibling penalty.
- **Independent commits:** the ratings and each of the three fixes are separate commits, so any one can be dropped.
- **Out of scope:** automatic additions to the rotation, rating words in the admin UI, refreshing stale rows of `combinations`, and rating letter sets that the admin had already rejected.

## 3. Contract & Architecture

- **Ratings (`packages/server/assets/pangram-ratings.json`):** `{ version, sensitive: string[], ratings: Record<word, 1..5> }` replaces `pangram-quality.json`. 1 is obscure and 5 is known to everyone.
- **Grades (`pangram-quality.ts`):** the grade of a letter set comes from its rated pangrams that are not blocked.
  - `risky`: a sensitive word, or no pangram rated 3 or more.
  - `good`: a pangram rated 4 or 5, and at most half of the pangrams rated 1 or 2.
  - `ok`: everything else that is rated.
  - `unreviewed`: no rated pangram is left. Accepted custom words have no rating and do not change a grade.
  - The `reject` grade is removed. Only the admin rejects.
- **Best-known first:** a `good` set whose best pangram is rated 5 scores 20 points more than other good sets.
- **"Lisää ja seuraava" (`SuggestionPanel.tsx`):** adding a game no longer also declines it, so the target of words and pangrams moves one step instead of two. The server already leaves out sets in rotation.
- **Neighbor:** a suggestion goes to the end of the rotation, so only the last game is its neighbor. `overlaps.next` is removed from the response.
- **Letter balance:** the share of each letter and center in the rotation is compared with its share among the candidates that can be suggested, not with its frequency in Finnish.
- **Version History:** `Skip (internal / admin)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests

- [ ] **Unit (`tests/unit/pangram-quality.test.ts`):** each grade rule, the 50 % limit, sensitive words, blocked words, unrated sets.
- [ ] **Unit (`tests/unit/suggestion-scorer.test.ts`):** the bonus for best-known pangrams; a rare letter that is as common in the rotation as among the candidates gets no penalty, and an over-represented one does.
- [ ] **Integration (`tests/integration/admin-suggestions*.test.ts`):** blocking a word changes the grade in the next response; the first game in rotation does not affect the score.
- [ ] **Integration (`tests/integration/compiled-server-boot.test.ts`):** the asset resolves from `dist/`.
- [ ] **UI (`tests/unit/admin-suggestions-v2.test.tsx`):** "Lisää ja seuraava" does not send the added game as declined.

### Visual & Mechanical Gate

- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%

# Pet Booklet — Progress Log

## Cycle 0 — Audit complete (2026-12-25)

State at audit: Phase 4 of 5 (adversarial QA and automated tests). The first
review's findings were fixed; a second independent review ran against the
running build (`rev-ui`) and the data/medical logic (`rev-logic`).

### `rev-ui` — final review of the running app

- Counts: **P0 0 · P1 0 · P2 8 · P3 11**.
- P2: failed-save notice covers Save button (P2-1); focus dropped after most
  actions (P2-2); focused fields hidden behind sticky Save bar on phone (P2-3);
  unsaved profile edits vanish (P2-4); page print still prints controls (P2-5);
  note line breaks lost on screen (P2-6); vaccine without due date shown
  UP TO DATE for ever (P2-7); duplicate button names in All Pets (P2-8).
- P3: mascot perch alignment (P3-1); paused/finished card contrast (P3-2);
  weight chart not date-scaled (P3-3); stamp undo lost on section change
  (P3-4); long pet name pushes vet-sheet pet buttons off screen (P3-5); printed
  Dose History loses Status column (P3-6); printed Vaccines leaves Past doses
  closed (P3-7); phone Dose History hides columns (P3-8); 200 weigh-ins make a
  13,872 px page (P3-9); dog placeholder looks like a cat (P3-10); wording
  inconsistencies (P3-11).
- Checked and correct: first use, drawers/focus trap, volume, layout, mascot
  states, reduced motion, vet sheet PDF, offline, update, storage, memory,
  console, earlier regressions.

### `rev-logic` — data and medical logic

- Counts: **P0 0 · P1 1 · P2 5 · P3 5**, plus **9 unit-test gaps**.
- P1-1: a second schedule change on a later day invents missed doses again
  (`previous_schedule` holds only one step).
- P2: pause/resume same day marks paused doses missed (P2-1); pause/resume on
  different days hides a missed dose (P2-2); second change on one day hides a
  dose missed since the first (P2-3); changing start date to today hides
  yesterday's missed dose (P2-4); short custom interval overdue immediately
  (P2-5).
- P3: overdue mark on earliest added time (P3-1); 23:30 dose overdue at 00:01
  (P3-2); start-date correction marks pre-creation days overdue (P3-3); booster
  given 10 days early stays DUE SOON (P3-4); 10.25 lb shown as 10.2 lb (P3-5).
- Unit-test gaps: `changed_at` on later change; paused check in
  `getPreviousDoseDay`; look-back across paused days; given dose counted as
  replaced; yesterday's 60 minutes; `GIVEN_EARLY_DAYS` 9 vs 6; orphan vaccine
  in backup; `downloadBackup` problem reporting; weight delta precision across
  1 kg / 10 lb.
- Checked and correct: 81,453 no-change comparisons and 37,704 one-change
  comparisons against an independent model; finished course; vaccine history;
  60 random backup round trips; 120,000 typed weights; deleted records;
  calendar; form date bounds.

### Audit outcome

- No open P0. One P1 (schedule chain) and five logic P2s need fixing.
- UI has no P0/P1; eight P2s and eleven P3s.
- `SHIP_SWARM_STATE.md` records 30 bugs fixed, 9 unit files / 103 tests passing,
  and a clean production build; the full E2E suite has not yet passed in one
  run on the final build.

## Cycle 1 — Kickoff (2026-12-25)

Scope: `rev-ui` P2-1..P2-8, P3-2, P3-5, P3-6, P3-10, and the `rev-logic`
unit-test gaps. P2-4's unsaved passport draft guard is carried to Cycle 2.
See `.agents/roadmap.md` for the full prioritized backlog and cycle plan.

### Worker A — implementation sub-agent (DeepSeek V4.1 Flash 1214 High)

Owned files: `.agents/roadmap.md`, `.agents/progress.md`,
`src/types/models.ts`, `src/lib/schedule.ts`,
`src/components/vaccines/VaccineBooklet.tsx`,
`src/components/vaccines/VaccineBooklet.css`,
`src/components/print/VetSummaryPrint.tsx`,
`src/components/print/VetSummaryPrint.css`,
`tests/unit/schedule.test.ts`, `tests/unit/backup.test.ts`,
`tests/unit/weight.test.ts`.

Work items:

- **UI P2-7 — `no_due_date` vaccine status.**
  - `src/types/models.ts`: added `'no_due_date'` to `VaccineStatus`.
  - `src/lib/schedule.ts`: `getVaccineStatus` returns `'no_due_date'` when
    `next_due_date` is empty and `date_given` is set.
  - `VaccineBooklet.tsx/.css`: `STATUS_ORDER` puts `no_due_date` at 3 (before
    `unscheduled` at 4); label `NO DUE DATE`; neutral ink/muted card and tag
    styling (`--ink` on `--surface-muted`, border `--ink-muted`, contrast
    above 4.5:1).
  - `VetSummaryPrint.tsx`: `VACCINE_STATUS_TEXT.no_due_date = 'NO DUE DATE'`.
- **UI P2-2 — keyboard focus retention in `VaccineBooklet.tsx`.**
  - `RecordActions` keeps `keptId`; Cancel returns focus to the row's Delete
    button (same pattern as `WeightLogView`).
  - Delete and stamp move focus to the Vaccines section heading
    (`<h2 tabIndex={-1}>Vaccination Booklet</h2>`) after a successful save, so
    focus never drops to `document.body`.
- **UI P2-6 — note line breaks.**
  - `VaccineBooklet.css`: `white-space: pre-line` on `.vaccine-card__notes`.
  - `VetSummaryPrint.css`: `.vet-table__notes { white-space: pre-line; }`,
    applied to medication, vaccine and weight notes; added a Notes column to
    the vet sheet's Vaccination Record so vaccine notes are printed too.
- **UI P3-5 — vet sheet pet buttons on phones.**
  - `VetSummaryPrint.css`: `min-width: 0` on `.vet-print-toolbar__pets`.
- **UI P3-7 — printed Vaccines includes past doses.**
  - `VaccineBooklet.tsx`: `beforeprint`/`afterprint` opens the Past doses
    `<details>` for real printing and restores its previous state.
  - `VaccineBooklet.css`: `@media print` reveals `::details-content` and the
    list even when the details is closed on screen.
- **Unit tests.**
  - `tests/unit/schedule.test.ts`: updated `no_due_date` expectation; added
    neutral-status summary test; added `GIVEN_EARLY_DAYS` boundary test
    (planned dose 7 days after given stays due, 6 days closes it).
  - `tests/unit/backup.test.ts`: added explicit orphan-vaccine stripping test.
  - `tests/unit/weight.test.ts`: added weight-delta precision test across the
    1 kg and 10 lb boundaries in both directions.

### Verification (Worker A)

- `npm run typecheck` — **passed**: `tsc -p tsconfig.app.json` and
  `tsc -p tsconfig.node.json`, no errors (2026-12-25).
- `npx vitest run tests/unit/schedule.test.ts tests/unit/backup.test.ts
  tests/unit/weight.test.ts` — **passed**: 3 files, 76 tests (2026-12-25).
- Standalone Chromium check of the `@media print` rule for closed
  `<details class="vaccine-past">`: hidden on screen, visible under
  `emulateMedia({ media: 'print' })`.

### Worker B — implementation sub-agent (DeepSeek V4.1 Flash 1214 High)

Completed Cycle 1 items:

- UI P2-1 — failed-save notice: `.notice-region` docked to the top so it never
  covers the sticky Save bar; "Dismiss message" is a real 44px button
  (`Notice.tsx`, `Notice.css`).
- UI P2-2 — focus retention: `MedicationsView` (Cancel returns to Delete,
  delete/save focus the Medications heading, `aria-disabled` on Pause),
  `PetPassportView` (Cancel/delete/save focus handling), `VaccineDue` (undo
  button or region heading after stamp/undo). VaccineBooklet part was Worker A.
- UI P2-3 — `scroll-padding-bottom: 6rem` in `QuickAddDrawer.css` and
  `PetPassportView.css`.
- UI P2-5 — print controls hidden in `App.css` for all listed classes.
- UI P2-6 — `white-space: pre-line` in `MedicationsView.css`,
  `PetPassportView.css`, `BlisterDoseCard.css` (plus Worker A's
  `VaccineBooklet.css` and `VetSummaryPrint.css`).
- UI P2-8 — pet names added to All Pets button `aria-label`s in
  `PetSection.tsx` and the passport photo button in `PetPassportView.tsx`.
- UI P3-2 — paused/finished medication cards keep full opacity with warm
  paper + dashed border (`MedicationsView.css`).
- UI P3-6 — `overflow-wrap: anywhere` for long unbroken pet names in printed
  Dose History / vet sheet (`VetSummaryPrint.css`, `VaccineBooklet.css`).
- UI P3-10 — `SpeciesEmblem` dog now has floppy ears (`PetPassportView.tsx`).
- `rev-logic` P1-1 and P2-1..P2-5 — `earlier_schedules` chain in
  `schedule.ts` (`getScheduleAt`/`getScheduleOn`, `replaced`/`standIns`),
  `RARE_DOSE_DAYS = 14`, `isRareDose`, pause/resume handling; `backup.ts`
  validates/reads `earlier_schedules`; `schedule.test.ts` adds chain, pause,
  start-date and rare-dose tests; `db.test.ts` has a two-day change test.

## Cycle 1 — QA Gate (Worker C, 2026-12-25)

Result: **PASS** — all checks below ran against the final working tree.

1. `npm run typecheck` — **exit 0**, 0 errors (`tsc -p tsconfig.app.json` and
   `tsc -p tsconfig.node.json`).
2. `npm test` — **exit 0**: Vitest v5.1.2, **9 test files passed (9)**,
   **116 tests passed (116)**, 0 failed, 7.17s.
3. `npm run build` — **exit 0**: vite v6.4.6, 2020 modules transformed, built
   in 20m 10s (machine load 80-120). `dist/` present: index.html,
   assets/index-oQ1QxV0C.js 534.08 kB (gzip 166.16 kB),
   assets/index-MX_nVBFu.css 78.62 kB (gzip 12.95 kB), sw.js, workbox, icons,
   mascot, manifest. Only a non-failing chunk-size warning (>500 kB).
   Bundle inspection: **no external http/https API calls and no secrets**.
   External URLs are only standard XML namespaces (w3.org) and library
   documentation strings (reactjs.org error decoder, Dexie tinyurl/bitly,
   Workbox bit.ly). `fetch` calls only load local PWA/manifest/mascot assets;
   CSS `url()` refs are local fonts plus one data: SVG; `SECRET`/`password`
   hits are React internals and input-type lists.
4. `rev-logic` P1-1 / P2-1..P2-5 — **verified fixed and tested**:
   - `src/lib/schedule.ts`: `earlier_schedules` chain via `getScheduleAt` /
     `getScheduleOn`, `RARE_DOSE_DAYS = 14` / `isRareDose`,
     `replaced`/`standIns`, pause coverage. `src/types/models.ts` has
     `EarlierSchedule`; `src/lib/backup.ts` validates/reads the chain.
   - `tests/unit/schedule.test.ts`: P1-1 "judges every day by its own schedule
     after changes on several days" (L318); P2-1/P2-2 "ignores the pause, but
     not what was missed before a short one" (L310) and "knows what a pause
     covered and what was missed before it" (L340); P2-3 "keeps a missed dose
     when the schedule changes again that day" (L358); P2-4 "starts the course
     anew from a new start date" (L376); P2-5 "custom interval: a dose from
     before the entry counts only if the next is weeks away" (L428; 13 days
     stays clear, 15/45 days counts).
5. Playwright E2E — `npx playwright test tests/e2e/regressions.spec.ts
   tests/e2e/dialogs.spec.ts --project=desktop` — **exit 0, 12 passed (1.1m)**:
   `dialogs.spec.ts` 2/2 (16, 16b) and `regressions.spec.ts` 10/10 (including
   the print-controls test at regressions.spec.ts:226). No failures to triage.

### QA Gate observations / defects found

- No QA check failed; no failing E2E assertion.
- **P2-1 residual (verified in Chromium, non-blocking)**: while a drawer is
  open, the `useDialog` focus trap keeps Tab inside the dialog, so the top
  error notice's "Dismiss message" button is not keyboard-reachable until the
  drawer closes. Repro: fail a save from an open Edit Medication drawer (record
  deleted in another tab) -> notice shown at top, 60 Tab presses stayed inside
  the drawer; after Escape, 1 Tab reached Dismiss. Pointer click works and the
  notice has `role="alert"`.
- **P2-5 test coverage gap**: `src/App.css` hides all listed controls and the
  existing print E2E test passes, but `regressions.spec.ts:226` still exercises
  only the Vaccines section. The all-five-sections print test remains in the
  Cycle 2 "Full E2E regression tests" item (tests/e2e was not changed in
  Cycle 1).
- **Unit-test gaps**: Worker A closed 3 of 9; the other 6 remain open. The new
  schedule-chain tests cover several pause/change scenarios, but fault
  injection gaps (e.g. `changed_at` on a later change at db.test.ts:188, the
  23:30-at-00:01 / LOGIC P3-2 case) remain listed in the roadmap.

### Remaining after Cycle 1

- UI P2-4 (unsaved passport draft guard) carried to Cycle 2.
- Remaining `rev-logic` unit-test gaps (6 of 9).
- Cycle 2 items: full E2E regression suite (five-section print, focus
  retention, `NO DUE DATE` labels, note line breaks, long pet names, past
  doses in printed Vaccines), mascot alignment, date-scaled weight chart,
  weight pagination, remaining P3 polish/wording.

## Cycle 2 — QA Gate (Worker C, 2026-12-25)

Result: **FAIL (E2E only)** — typecheck, unit tests, build, dist hygiene, and
mascot checksum checks passed; the full Playwright suite has 4 failing tests
(each runs on desktop and mobile, so 8 failed instances).

### 1. `npm run typecheck`

- Command: `npm run typecheck` (`tsc -p tsconfig.app.json && tsc -p
  tsconfig.node.json`).
- Result: **exit 0**, no output/errors.

### 2. `npm test`

- Command: `npm test` (`vitest run`, Vitest v5.1.2).
- Result: **exit 0** — **9 test files passed (9)**, **123 tests passed (123)**,
  0 failed, duration 3.47s.
- Remaining rev-logic unit-test gaps verified present and passing:
  - `tests/unit/db.test.ts:188` — fresh `changed_at` on a later-day change;
    `db.test.ts:206` — paused course does not look back.
  - `tests/unit/schedule.test.ts:340` — given dose not counted as replaced;
    `:355` — look-back stops at a paused day after resuming; `:498` — paused
    medication with earlier schedule; `:558` — yesterday's 23:30 dose overdue
    at 00:01 before 60 minutes.
  - `tests/unit/backup.test.ts:154`, `:161` — `downloadBackup` reports a
    non-null problem for unrestorable stored data.

### 3. `npm run build` and dist hygiene

- Result: **exit 0** — typechecks + vite v6.4.6, 2020 modules transformed,
  built in 9.88s, PWA generateSW, 185 precache entries (3275.57 KiB), files
  include `dist/index.html`, `dist/assets/index-BWI1c3a_.js` 538.78 kB
  (gzip 167.58 kB), `dist/assets/index-Ce0Mr-oW.css` 79.32 kB (gzip 13.04 kB),
  `sw.js`, `workbox-9c191d2f.js`, icons, mascot, manifest. Only warning is the
  non-failing chunk-size warning (>500 kB).
- **No secrets / external API URLs in `dist/`**:
  - External URLs found are only library/XML literals: `http://bit.ly/2kdckMn`,
    `https://bit.ly/wb-precache`, `https://reactjs.org/docs/error-decoder.html?invariant=`,
    `https://tinyurl.com/y2uuvskb`, and `w3.org` XML namespaces.
  - `SECRET`/`password` grep hits are React internals
    (`__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED`) and input-type lists.
  - CSS `url()` refs are local `/assets/*.woff(2)` fonts plus one `data:image/svg+xml`
    paper-grain SVG. No external fetch endpoints found.
- **Mascot checksum check** (run from `public/mascot`):
  `shasum -a 256 -c .../node_modules/.cache/ship/mascot.sha256` — **160 files
  passed**, only `./custom/manifest.json` FAILED. This is the intentional
  `perchOffsetY` manifest update (all four archetypes now have
  `perchOffsetY: 2` for sleeping/sitting/alert/happy; display heights 72/92/92/94).
  All PNG/GIF/README files match; `dist/mascot` contains 160 files.
- **Cycle 2 UI implementation observed in source**:
  - UI P2-1: `src/utils/useDialog.ts` includes `.notice-region button` in the
    drawer Tab cycle.
  - UI P2-4: `src/App.tsx` holds `passportDirty` and `pendingNavigation`;
    `PetPassportView` reports dirty state; guard renders "You have unsaved
    profile changes." with Keep editing / Discard changes.
  - UI P3-1: `CustomPetMascot.tsx` applies `marginBottom: -perchOffsetY`;
    `TortieMascot.tsx` defines separate static PNG heights/offsets per state.
  - UI P3-3: `WeightScrubberChart.tsx` uses `diffDays` from the first log for
    x positions, even-spacing fallback for same-day entries, nearest-point
    pointer snap, and date-based middle tick selection.
  - UI P3-9: `WeightLedger` paginates at `INITIAL_WEIGHT_LIMIT` (40 rows) with
    "Show all N weigh-ins"/"Show recent 40"; chart uses `DENSE_NODE_THRESHOLD =
    40`.

### 4. Full Playwright E2E (`npx playwright test --workers=1`)

- Against production build via `npm run preview -- --host 127.0.0.1 --port 4199
  --strictPort`; desktop + mobile; timezone Asia/Manila.
- Result: **exit 1**, 14.1m — **76 passed, 8 failed, 2 skipped** (86 total).
- Per-spec results (desktop / mobile):
  - `care.spec.ts`: 5/5 passed | 5/5 passed
  - `dialogs.spec.ts`: 2/2 passed | 2/2 passed
  - `errors.spec.ts`: 1/1 passed | 1/1 passed
  - `export.spec.ts`: 4/4 passed | 4/4 passed
  - `layout.spec.ts`: 1/1 passed | 1/1 passed
  - `motion.spec.ts`: 3/3 passed | 3/3 passed
  - `offline.spec.ts`: 2/2 passed | 2/2 passed
  - `pets.spec.ts`: 5/6 passed, 1 failed (test 4) | 5/6 passed, 1 failed (test 4)
  - `regressions.spec.ts`: 11/14 passed, 3 failed | 10/14 passed, 3 failed,
    1 skipped (`:187` is desktop-only)
  - `touch.spec.ts`: 1 skipped (desktop; phone-only) | 1/1 passed
  - `weight.spec.ts`: 4/4 passed | 4/4 passed
- Existing/new passing coverage includes `weight.spec.ts` 8b/8c/8d (date-scaled
  chart, same-day fallback, 40-row pagination + dense dots), five-section print
  controls test (`regressions.spec.ts:402`), focus retention (`:360`),
  `regressions.spec.ts:53`–`:219` old regressions, dialogs 16/16b, offline
  mascot layers, and touch targets on mobile.

### 5. Failing E2E tests — exact capture for Lead triage

Each of the following failed on **both [desktop] and [mobile]** (8 failed test
instances total). All fail with `expect(locator).toBeVisible() failed` after a
15,000 ms timeout.

1. **`pets.spec.ts:86` — "4: All Pets has one section per pet with its own
   quick actions"** (assertion at `tests/e2e/pets.spec.ts:95:60`).
   - Error: `Error: element(s) not found`
   - Locator: `locator('section.pet-section').filter({ has:
     getByRole('heading', { name: 'Miso', exact: true }) }).getByRole('button',
     { name: 'Schedule Med', exact: true })`
   - Code:
     ```ts
     for (const name of ['Miso', 'Biscuit']) {
       for (const action of ['Schedule Med', 'Add Vaccine', 'Log Weight']) {
         await expect(button(petSection(page, name), action)).toBeVisible(); // line 95
       }
     }
     ```
   - Observed snapshot: app renders `region "Miso"` with buttons
     `button "Schedule medication for Miso": Schedule Med`,
     `button "Add vaccine for Miso": Add Vaccine`,
     `button "Log weight for Miso": Log Weight` (same for Biscuit). The button
     is visible and has the intended UI P2-8 accessible name; test still uses
     the old exact label. **Triage: stale E2E selector.**

2. **`regressions.spec.ts:240` — "a given vaccine with no due date reads NO DUE
   DATE in the booklet and vet sheet"** (assertion at
   `tests/e2e/regressions.spec.ts:264:63`).
   - Error: `Error: element(s) not found`
   - Locator: `getByRole('dialog', { name: 'Vet and sitter summary', exact:
     true }).locator('tr').filter({ has: getByRole('dialog', { name: 'Vet and
     sitter summary', exact: true }).getByRole('cell', { name: 'Microchip',
     exact: true }) }).getByText('NO DUE DATE', { exact: true })`
   - Code:
     ```ts
     const row = sheet
       .locator('tr')
       .filter({ has: sheet.getByRole('cell', { name: 'Microchip', exact: true }) });
     await expect(row.getByText('NO DUE DATE', { exact: true })).toBeVisible(); // line 264
     ```
   - Observed snapshot: booklet card shows `NO DUE DATE` + heading
     `Microchip`; dialog table row shows
     `row "Microchip 1 May 2026 None recorded NO DUE DATE None recorded None recorded"`
     with cells including `cell "NO DUE DATE"`. The page renders correctly;
     the nested `sheet.getByRole(...)` inside `filter({ has })` is scoped to
     the outer locator. **Triage: E2E `has` locator scoping bug.**

3. **`regressions.spec.ts:271` — "multi-line notes keep their line breaks
   across the booklet and vet sheet"** (assertion at
   `tests/e2e/regressions.spec.ts:308:25`).
   - Error: `Error: element(s) not found`
   - Locator: `locator('.med-schedule-card__notes')`
   - Code:
     ```ts
     await section(page, 'Meds').click();
     const medNote = page.locator('.med-schedule-card__notes');
     await expect(medNote).toBeVisible(); // line 308
     ```
   - Observed snapshot: Meds article shows `heading "Amox"` and
     `paragraph: Line one Line two` inside the active dose card. In
     `MedicationsView.tsx`, an active med with a today item renders
     `BlisterDoseCard` (`.blister-card__notes`, CSS `white-space: pre-line`),
     not `.med-schedule-card__notes` (only used for cards without a today
     item). **Triage: E2E selector targets the wrong card variant.**

4. **`regressions.spec.ts:329` — "leaving an edited passport with unsaved
   changes asks first"** (assertion at `tests/e2e/regressions.spec.ts:341:69`).
   - Error: `Error: element(s) not found`
   - Locator: `getByText('You have unsaved profile changes.')`
   - Code:
     ```ts
     await form.getByLabel('Breed').fill('Calico');
     await button(page, 'Cancel editing Miso').click();
     await expect(page.getByText('You have unsaved profile changes.')).toBeVisible(); // line 341
     ```
   - Observed snapshot after clicking Cancel: passport card shows
     `paragraph: Breed not specified`, no guard alert. In the app,
     `PetPassportView`'s edit toggle sets `isEditing` false directly, while
     the guard in `App.tsx` intercepts `requestPetChange` /
     `requestSectionChange`. **Triage: needs decision — either the test should
     trigger a pet/section navigation to exercise the guard, or Cancel should
     also route through the guard.** Not counted as passed.

### Cycle 2 QA outcome / remaining

- Do **not** mark SHIP_READY: 8 E2E failures (4 unique tests x 2 projects) are
  open and recorded in `docs/SHIP_SWARM_STATE.md` `OPEN_BUGS`.
- Typecheck, unit tests, build, bundle hygiene, and mascot checks are clean.
- Roadmap items closed: UI P2-1 (notice Tab fix verified), UI P2-4 (guard
  implemented; E2E caveat), UI P3-1, UI P3-3, UI P3-9, and all 9 `rev-logic`
  unit-test gaps. Full E2E regression tests remain unchecked until the four
  failures above are resolved and the suite is rerun clean.

## Cycle 3 — QA Gate (Worker C, 2026-12-25 16:31–16:47 PST) — FAIL (E2E: 2 desktop failures)

Independent QA gate on the tree as handed over by Workers A/B. No files in
`src/`, `tests/`, `public/` or config were changed by this worker. Not
**SHIP_READY**: the full Playwright suite had 2 failures on desktop (88 passed,
2 failed, 2 skipped of 92). Status set to `RUNNING`.

### 1. `npm run typecheck`

- Started 16:31:49 PST. **exit 0**, 0 errors (`tsc -p tsconfig.app.json` and
  `tsc -p tsconfig.node.json`).

### 2. `npm test`

- Started 16:31:57 PST. **exit 0** — **9 test files passed, 124 tests passed,
  0 failed** in 1.67s (vitest 5.1.2). One more test than Cycle 2 (123).
- Environmental note (after the gate commands): two later attempts to rerun
  `npm test` at 16:52–16:53 PST died before collecting tests with
  `TypeError: scan is not a function` (`node_modules/picomatch/lib/picomatch.js:242`,
  called from `tinyglobby`). Cause is iCloud: `find . -type f -flags +dataless`
  returned **9,192** offloaded files at 16:53 PST (`node_modules/picomatch/lib/scan.js`
  resolved to `{}`), the known iCloud hazard in `.agents/handoff.md`. The 16:31
  run above stands as the gate result; no code changed.

### 3. `npm run build` (+ `dist/` hygiene)

- **exit 0** (16:32): typechecks passed; 2020 modules transformed; built in
  4.18s; PWA generateSW **185 precache entries (3277.78 KiB)**.
  `dist/assets/index-CtqI5srA.css` 80.59 kB (gzip 13.21 kB);
  `dist/assets/index-CBt8SL4z.js` 539.76 kB (gzip 167.88 kB); only the
  non-failing >500 kB chunk warning. `dist/` written 16:43.
- `dist/` hygiene: **no external API URLs, no secrets**. External `http(s)` URLs
  in built JS/CSS/HTML: `http://www.w3.org` ×14 (SVG/XML namespaces), plus
  library literals `https://tinyurl.com`, `https://reactjs.org`, `https://bit.ly`,
  `http://bit.ly`; `index.html`, `manifest.webmanifest`, `sw.js`, `registerSW.js`
  contain no external URLs. Secret-pattern scan matched only React internals
  (`__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED`) and the HTML
  `type="password"` input list inside React DOM.

### 4. Mascot assets and checksums

- `cd public/mascot && shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256`:
  **exit 0 — 161 of 161 lines OK, `./custom/manifest.json` included**. D-1 is
  fixed: manifest restored byte-identical.
- `public/mascot`: 161 files (153 PNG, 6 GIF, 1 README, 1 manifest).
- `dist/mascot`: **160 files** — 153 PNG, 6 GIF, 0 README (build deletes `*.md`
  in `dist`), 1 `manifest.json`; file list is identical to `public/mascot`
  except `custom/README.md`. `dist/mascot/custom/manifest.json` and
  `public/mascot/custom/manifest.json` both hash to
  `89b13d11ba98846a1aa4d145c1d54d53f262e7b1d62d9b34862c4136eec1c3a3`.

### 5. Full Playwright suite (`npx playwright test --workers=1`)

- Port 4199 free before start; port 5173 (PID 34554) left untouched. Ran
  against the fresh production preview build; both projects; no retries.
- Result: **exit 1**, 15.1m — **92 tests: 88 passed, 2 failed, 2 skipped**
  (46 tests per project). `.last-run.json`: `"status": "failed"`.
- Per-spec (desktop / mobile):
  - `care.spec.ts`: 5/5 | 5/5
  - `dialogs.spec.ts`: 2/2 | 2/2
  - `errors.spec.ts`: 1/1 | 1/1
  - `export.spec.ts`: 4/4 | 4/4
  - `layout.spec.ts`: 1/1 | 1/1
  - `motion.spec.ts`: 3/3 | 3/3
  - `offline.spec.ts`: 2/2 | 2/2
  - `pets.spec.ts`: 6/6 | 6/6
  - `polish.spec.ts`: 3/3 | 3/3
  - `regressions.spec.ts`: **12 passed / 2 failed / 0 skipped (14)** | 13 passed / 0 failed / 1 skipped (14; `:187` desktop-only)
  - `touch.spec.ts`: 0 passed / 1 skipped | 1/1
  - `weight.spec.ts`: 4/4 | 4/4
- Totals: desktop 43 passed, 2 failed, 1 skipped; mobile 45 passed, 0 failed,
  1 skipped. 4199 free again after the run; 5173 still listening.
- Cycle 2 failures: `pets.spec.ts:86` passes both; `regressions.spec.ts:240`
  passes both; `regressions.spec.ts:328` (was :329, passport guard) passes both;
  the multi-line notes test passes mobile but **fails desktop at a new assertion
  (`regressions.spec.ts:315`)**. So 3 of 4 are closed; the 4th is not.
- New Cycle 3 tests: `polish.spec.ts` P3-4, P3-8, P3-11 pass on desktop and
  mobile.

#### Failures — exact capture

1. **`[desktop] tests/e2e/regressions.spec.ts:150` — "pressing Enter twice
   saves one medication"** (failed at 16:39, 44.8s; passed on mobile).
   ```
   Error: expect(locator).toBeHidden() failed

   Locator:  getByRole('dialog', { name: 'Quick-Add Clipboard', exact: true })
   Expected: hidden
   Received: visible
   Timeout:  15000ms

   Call log:
     - Expect "toBeHidden" getByRole('dialog', { name: 'Quick-Add Clipboard', exact: true }) with timeout 15000ms
     - waiting for getByRole('dialog', { name: 'Quick-Add Clipboard', exact: true })
       31 × locator resolved to <section tabindex="-1" role="dialog" aria-modal="true" class="clipboard-drawer" aria-label="Quick-Add Clipboard">…</section>
          - unexpected value "visible"

     156 |   // The form stays on screen while the drawer slides away.
     157 |   for (let i = 0; i < 5; i += 1) await page.keyboard.press('Enter');
   > 158 |   await expect(drawer).toBeHidden();
         |                        ^
     159 |   await page.reload();
     160 |   await expect(page.getByText('Amox').first()).toBeVisible();
     161 |   expect((await dumpDb(page)).medications).toHaveLength(1);
       at /Users/pjohanzen/Documents/stuff/pet app/tests/e2e/regressions.spec.ts:158:24
   ```
   Failure snapshot shows a fresh Quick-Add Clipboard with **empty `Name *`**
   field, no error. Triage: likely race — after save and focus return to the
   header `Log` button (`useDialog` restores focus), an extra `Enter` activates
   `Log` and reopens a fresh empty drawer. The test intends the extra Enters to
   land while the old form is still sliding away (`DrawerForm` uses
   `useIsPresent()` to ignore them). Product-side, mashing Enter after save can
   reopen the clipboard; no duplicate-save was shown by this snapshot. Needs
   Lead triage (test timing or focus-return guard).

2. **`[desktop] tests/e2e/regressions.spec.ts:269` — "multi-line notes keep
   their line breaks across the booklet and vet sheet"** (failed at 16:40,
   12.8s; passed on mobile).
   ```
   Error: expect(received).toBe(expected) // Object.is equality

   Expected: "pre-line"
   Received: ""

     313 |   await expect(todayNote).toBeVisible();
     314 |   expect(await todayNote.evaluate((el) => el.textContent)).toBe(notes);
   > 315 |   expect(await whiteSpace(todayNote)).toBe('pre-line');
         |                                       ^
     316 |
     317 |   await button(page, 'Vet Sheet').click();
     318 |   const sheet = dialog(page, 'Vet and sitter summary');
       at /Users/pjohanzen/Documents/stuff/pet app/tests/e2e/regressions.spec.ts:315:39
   ```
   `whiteSpace` is `locator.evaluate((el) => getComputedStyle(el).whiteSpace)`.
   Receiving `""` means the evaluated node was detached. The rule exists:
   `.blister-card__notes { white-space: pre-line; }` (`BlisterDoseCard.css:77`),
   and the snapshot shows `paragraph: Line one Line two` inside Today's
   `.blister-card`. Selector `.blister-card__notes` also matches the exiting
   Meds view during the `AnimatePresence` transition (`mode="wait"`, 140 ms),
   so the locator can grab a node that is then unmounted. Triage: test race
   (needs to wait for section transition or use a view-scoped locator); CSS is
   correct. No product defect shown.

### 6. Leftover files

- Project root: no `playwright.c3*.config.ts`; only `playwright.config.ts`.
- `node_modules/.cache/ship`: no `dist-c3*` or `tr-c3*` directories (entries:
  `briefs`, `dist-lead`, `history.git`, `lead`, `mascot.sha256`, `reports`,
  `sg`).
- `test-results/`: present before the run (9 Cycle 2 failure folders +
  `.last-run.json` from 15:58) and, after Playwright cleared it, contains the
  2 desktop failure folders from this run
  (`regressions-pressing-Enter-twice-saves-one-medication-desktop`,
  `regressions-multi-line-not-4841d-s-the-booklet-and-vet-sheet-desktop`) and
  `.last-run.json` (`status: failed`). Left in place, not deleted.
- Note: at 16:53 PST iCloud had offloaded 9,192 files again (incl. 74 in
  `public/mascot`, 258 under `node_modules/.cache`), which is why no further
  builds/tests were run after the gate.

### 7. Adversarial review (read-only)

**A. `src/components/today/VaccineDue.tsx` — module-level Undo store (lines
46–67, 97–135, 137–186).** `recentStamps` is a module global (line 48), capped
at 3 (line 113), never reconciled with the database, never cleared on data
replacement, never expires.

- **P2 — stale Undo after backup restore or "delete all data".**
  `restoreBackup` (`src/lib/backup.ts:93–104`) replaces all tables and
  `clearAllPetData` (`src/db/hooks.ts:412–420`) clears them, but neither clears
  `recentStamps`; `onDataReplaced={showAllPetsToday}` (`src/App.tsx:502`) only
  changes the active view. After restoring a backup, an entry from before the
  restore still shows `GIVEN · date / name / Undo`. Pressing it calls
  `undoVaccineStamp` (`src/db/hooks.ts:254–260`): for a new-record stamp it
  runs `db.vaccines.delete(vaccine.id)` — if the restored backup contains that
  id (backup taken after the stamp), Undo **deletes a record from the restored
  data**; for a planned stamp it writes `{date_given: null, ...planned}` onto
  whichever record now has that id (backup restored after the stamp was given
  → clears the restored `date_given` and restores the old planned
  `next_due_date`). After "delete all data" the entries survive hidden; as soon
  as any pet exists again the old `GIVEN` pills and Undo reappear in
  `TodayStrip` / `PetSection` / `VaccineBooklet` (`TodayStrip.tsx:60`,
  `PetSection.tsx:108`, `VaccineBooklet.tsx:340`). No reload happens on
  restore/wipe.
- **P3 — Undo offered for a vaccine or pet deleted in this session.** Deleting
  a vaccine (`deleteVaccine`, `hooks.ts:176–178`) or a pet (cascade,
  `hooks.ts:132–148`) does not remove matching `recentStamps` entries. Planned
  stamp: pressing Undo makes `updateVaccine` → `changeRecord` throw
  `RecordGoneError` (`hooks.ts:52`); `useSaver` shows "Not saved: this record
  was deleted in another window." (`Notice.tsx:61–63`) — misleading, since it
  was deleted here — and because `updateRecentStamps` (line 129) is skipped on
  throw, the stale pill stays and fails again on every press. New-record stamp:
  `db.vaccines.delete(id)` does not throw on a missing id, so the pill vanishes
  as if Undo succeeded (silent no-op).
- **P3 — duplicated Undo pills in All Pets.** `StampedStrip` is rendered in
  every `PetSection` (`PetSection.tsx:108`) from the same global store, so in
  All Pets each of the (up to 3) entries is drawn under every pet's section,
  with the same `data-undo-vaccine-id` / `aria-label` ("Undo stamp for X")
  repeated; `undoButtonFor` (lines 21–27) always picks the first.
- Also: Undo is bound to a snapshot, so later edits to `date_given` /
  `next_due_date` on a planned-stamped vaccine are silently overwritten by
  Undo (line 258 `updateVaccine(vaccine.id, { date_given: null, ...planned })`).

**B. `src/components/passport/PetPassportView.tsx` `handleEditToggle`
(lines 340–356) vs the App-level guard (`src/App.tsx:152–166, 413–438`).**

- **P2 — two "You have unsaved profile changes." guards can show at once.**
  Steps: edit Breed (dirty) → click "Cancel editing Miso" with no pending
  navigation: the DOM query at line 349 finds nothing, so the card's local
  guard renders (`confirmDiscard`, lines 412–434). Then click another pet tab
  or section tab: `App.requestPetChange`/`requestSectionChange` sees
  `passportDirty` true and sets `pendingNavigation`, so `App.tsx:413` renders
  the second guard inside `.booklet-folder` while the local one is still up.
  Both alerts read the same text and both have "Keep editing" / "Discard
  changes" buttons (duplicate accessible names; no rule keeps them exclusive).
  The DOM check only stops the local guard from appearing while the App guard
  already exists; it does not stop the App guard from appearing while the local
  guard exists.
- **P3 — no reaction on "Cancel editing" while the App guard is up.** In that
  state (dirty + pendingNavigation), clicking "Cancel editing" hits line 349
  and returns without any local change, so the click looks dead; the user must
  use the App guard above. No case was found where neither guard is shown when
  leaving a dirty edit; the selector `.booklet-folder > .passport-unsaved-guard`
  matches App's guard (direct child of `.booklet-folder`, `App.tsx:393,415`)
  and not the card's own guard (inside `article.passport-card`, line 370).
  Using a DOM query to couple the two components is fragile (it would also
  match any other `.booklet-folder` on the page).

**C. `src/lib/weight.ts` — pounds at 2 decimals (lines 18–46).** Executed the
compiled module directly (`/tmp/c3w`, same algorithm):
- `parseWeightInput` → `formatWeight(..., 'lb')`: `10.25` → `"10.25 lb"`
  (stored 4.6493 kg), `10.2` → `"10.2 lb"` (4.6266), `99.99` → `"99.99 lb"`
  (45.3547), `0.5` → `"0.5 lb"` (0.2268), `9.99` → `"9.99 lb"`, `199.99` →
  `"199.99 lb"`, `200` → `"200.0 lb"`. LOGIC P3-5 is fixed. `10.20` shows
  `"10.2 lb"` (trailing zero trimmed; explicitly expected by
  `tests/unit/weight.test.ts:48`), so `format()` uses
  `minimumFractionDigits: 1, maximumFractionDigits: 2` for lb ≥ 1 (3 under
  1 lb) — "up to" 2 decimals, not fixed 2.
- Weight change (`formatWeightDelta`): `10.2 → 10.25 lb` = `"+0.05 lb"`,
  `10.25 → 10.2` = `"-0.05 lb"`, `99.99 → 100` = `"+0.01 lb"`,
  `0.5 → 1.0` = `"+0.5 lb"`, `9.5 → 10.25` = `"+0.75 lb"`, `10 → 10.005` =
  `"+0.01 lb"`; equal `20` vs `20.002 lb` = `"0.0 lb"` (no signed zero).
  Precision is taken from `Math.min(from, to)` (line 43), not the size of the
  change.
- **P3 (note, existing intended design) — delta precision depends on the
  smaller weight, not the change size.** Under 1 lb deltas can print 3
  decimals: `0.1 → 0.104 lb` = `"+0.004 lb"`, `0.1 → 0.105 lb` = `"+0.005 lb"`;
  while `1.0 → 1.004 lb` = `"0.0 lb"` and `4 → 4.005 kg` = `"0.00 kg"`
  (changes below display precision show no sign and read as zero). Same
  min-based rule is asserted in `weight.test.ts:83–88`; not a LOGIC P3-5
  regression.
- Decision 15 wording ("under 1 kg or 1 lb show three decimals, and under
  10 lb two") describes the maximum digits; the actual minimums are 2 decimals
  for kg and 1 decimal for lb (`format()` lines 19–20), as the unit tests
  expect (`0.30 kg`, `9.2 lb`).

**D. Wording item UI P3-11 is only partially done (P3).** `polish.spec.ts`
passes for Body shape / Match photo again / Third coat colour / Every few days
/ Change / Not recorded / Spayed / neutered, but these listed terms remain:
header `Export .ics` (`BookletHeader.tsx:75`) and the vaccine `.ics` button
(`VaccineDue.tsx:248–252` show `.ics` as visible text / aria / title);
`Vet Sheet` button (`BookletHeader.tsx:84`) vs `Vet / Sitter Summary` heading
(`VetSummaryPrint.tsx:88`) vs aria-label `Vet and sitter summary`
(`VetSummaryPrint.tsx:81`); header button `Log` (`BookletHeader.tsx:106`) vs
drawer title `Quick-Add Clipboard` (`QuickAddDrawer.tsx:61`). Roadmap UI P3-11
left unticked for the remainder.

## Cycle 4 — QA Gate (Worker C, 2026-12-25 19:33–19:44 PST) — GREEN

Independent QA on the Cycle 4 tree (Worker A: single unsaved-passport guard + two
E2E tests; Worker B: safe vaccine Undo + calendar wording; third worker:
`MedicationsView` calendar wording). No files in `src/`, `tests/`, `public/` or
config were changed by this gate. No subagents started. Port 5173 never touched.

**iCloud materialisation.** Initial `find . -type f -flags +dataless | wc -l`:
**10,356** (then 11,535 / 15,779 while `xargs -n 50 -P 4 cat` stalled). Switched
to `xargs -n 1 -P 64/128/512 cat` with `perl alarm` retries: 15,237 → 5,533 →
2,860 → 86 stuck files. `brctl download <full path>` on each remaining file
cleared the last 86 → **0**. Count was **0** before typecheck, unit tests,
build, mascot checksums and Playwright, and **0** after.

1. `npm run typecheck` — **exit 0, 0 errors** (19:33:34–19:33:37 PST).
2. `npm test` — **exit 0**: `Test Files 9 passed (9)`, `Tests 125 passed (125)`,
   0 failed, 1.12s (19:33:40 PST).
3. `npm run build` — **exit 0** (19:33:53 PST): 2020 modules, built in 3.32s,
   185 precache entries (3278.82 KiB); `index-CqpYfGMe.js` 540.93 kB
   (gzip 168.28 kB), `index-C9GMMMb5.css` 80.49 kB (gzip 13.20 kB). `dist/`
   hygiene: external URLs are only library literals (`w3.org` namespaces,
   `tinyurl.com/y2uuvskb`, `reactjs.org` error-decoder, `bit.ly/wb-precache`,
   `bit.ly/2kdckMn`); no API keys or secrets (only React internals text
   `SECRET`/`password`).
4. Mascot: `cd public/mascot && shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256`
   — **exit 0, 161/161 OK**, `./custom/manifest.json` included.
   `dist/mascot`: 160 files (153 PNG, 6 GIF, `manifest.json`);
   `public/mascot`: 162 files (153 PNG, 6 GIF, `README.md`, `manifest.json`,
   `.DS_Store`). Manifest sha256 `89b13d11…1c3a3` identical in both.
5. Full Playwright (`npx playwright test --workers=1`, preview on 4199, desktop
   + mobile): **exit 0, 9.5m** (19:34:15–19:43:46 PST) — **96 tests: 94 passed,
   0 failed, 2 skipped**. Desktop 47 passed / 0 failed / 1 skipped; mobile 47
   passed / 0 failed / 1 skipped. Per spec (desktop | mobile): `care` 5/5 |
   5/5; `dialogs` 2/2 | 2/2; `errors` 1/1 | 1/1; `export` 4/4 | 4/4; `layout`
   1/1 | 1/1; `motion` 3/3 | 3/3; `offline` 2/2 | 2/2; `pets` 6/6 | 6/6;
   `polish` 5/5 | 5/5; `regressions` 14/0/0 | 13/0/1 skipped (`:211` skipped on
   mobile by design); `touch` 0/0/1 skipped | 1/0/0; `weight` 4/4 | 4/4.
   No failures. `regressions.spec.ts:157` (Enter twice) and `:293` (multi-line
   notes) passed on both projects; `polish.spec.ts:30` (Q3-1) and `:65` (Q3-3)
   passed on both.
6. Leftovers: project root has only `playwright.config.ts` (no
   `playwright.c3*`/`c4*`); `node_modules/.cache/ship` has no
   `dist-c3*`/`tr-c3*`/`dist-c4*`/`tr-c4*` (only `briefs`, `dist-lead`,
   `history.git`, `lead`, `mascot.sha256`, `reports`, `sg`); `test-results/`
   present with only `.last-run.json` (`status: passed`, `failedTests: []`).
   Port 4199 free before and after; port 5173 (PID 34554) still listening.
7. Adversarial look (read-only):
   - **Verified fixed:** Q3-1 (restore/wipe: `VaccineDue.tsx:89–131` filters
     `recent` through `stampMatchesRecord` and prunes the store after a direct
     `db.vaccines.get`; `hooks.ts:269–271` re-checks inside the `rw`
     transaction); Q3-2 deleted-record part (missing record → predicate false
     → pill hidden and Undo returns without error); Q3-3 in All Pets
     (`PetSection.tsx:50–53,112–116` filters by `pet_id`; `polish.spec.ts:65`
     passes both); Q3-4 (`App.tsx:458–484` is the only guard; no local guard
     JSX and no `document.querySelector` guard check in
     `PetPassportView.tsx` — only `formElement.querySelector` at `:237` for
     name focus; dirty Cancel calls `onRequestCancelEdit`; `regressions.spec.ts:352`
     passes both); Q3-5 `.ics` part (no visible `.ics` text anywhere in `src`;
     only `src/lib/ics.ts:215,222` file name; copy changes limited to calendar
     wording in `BookletHeader.tsx`, `VaccineDue.tsx`, `VaccineBooklet.tsx`,
     `VetSummaryPrint.tsx`, `MedicationsView.tsx`, `export.spec.ts`); Q3-7 and
     D-2 (full suite green in one run).
   - **Q4-1 (P3) — Undo stays offered after post-stamp edits to non-stamp
     fields; for a new-record stamp Undo deletes the record including those
     edits.** `hooks.ts:187–195` `stampMatchesRecord` checks only id,
     `stamped_at`, and (planned only) `date_given`; `hooks.ts:281` deletes the
     whole record. `VaccineForm.tsx:117–119` keeps `editing.stamped_at` when
     editing a given record, so edits to notes, clinic, lot, sticker photo,
     name, `date_given` or `next_due_date` leave `stamped_at` unchanged;
     `VaccineDue.tsx:90–96` keeps the pill visible and Undo deletes the record
     with those edits. For a planned dose, notes/clinic/lot/photo/name edits
     survive Undo (`hooks.ts:273–279` spreads `current`), but a post-stamp
     `next_due_date` edit is reverted to the pre-stamp planned value. Rated
     P3: the record exists only because of the stamp, Undo is an explicit
     action, and there is no silent background loss.
   - **Q4-2 (P2) — Dirty passport form can still be lost without a guard.**
     (a) Tapping the overdue mascot calls `handleOverdueMascotClick`
     (`App.tsx:136–140`, wired at `:248–253`, mascot rendered in Passport at
     `:486–495`) which sets `activeSection('today')` without checking
     `passportDirty`; the Passport view unmounts and unsaved edits are lost
     with no guard. (b) Saving a new pet from Add pet (`App.tsx:532–538`
     `onPetCreated={showAllPetsToday}`, also reachable from the QuickAdd "Pet"
     tab `QuickAddDrawer.tsx:106–112` → `App.tsx:216–219`) calls
     `showAllPetsToday` (`App.tsx:142–145`), which sets `activePetId('all')`
     and `activeSection('today')` without a guard. Settings restore/wipe
     (`App.tsx:548`) also calls `showAllPetsToday`, but replaces/clears the
     data anyway. P2 for (a); (b) is the same class in a deliberate multi-step
     flow.
   - **Q4-3 (P3) — Focus can drop to body after a guard choice.** Open the
     guard via "Cancel editing" (trigger = Cancel button,
     `PetPassportView.tsx:359–371` → `App.tsx:200–202`), click a section/pet
     tab while the guard is up (`App.tsx:165–172` keeps the original Cancel
     trigger and only replaces the pending target), then "Discard changes"
     (`App.tsx:204–214`): the effect at `App.tsx:155–163` focuses the Cancel
     button, which is unmounted (or unmounts when the `AnimatePresence` exit
     finishes, `App.tsx:498–516`), so focus ends on `body`; there is no
     fallback to the new section/pet heading. Also `requestPetChange`
     (`App.tsx:179–186`) passes no trigger and relies on
     `document.activeElement` (`App.tsx:165–170`); if focus is on `body` when
     a pet tab is activated, `guardReturnFocusRef` is null and focus drops to
     `body` after Keep editing/Discard.
   - **Q4-4 (P3) — Single-pet Today and Vaccine Booklet show another pet's
     Undo.** `TodayStrip.tsx:33,60–64` and `VaccineBooklet.tsx:191,340` pass
     the unfiltered `recent` store, while `App.tsx:308–315` renders TodayStrip
     only for the active pet and `App.tsx:117–129,320–330` filters the
     booklet's `vaccines` to the active pet. Stamp pet A, switch to pet B →
     A's Undo pill appears in B's Today strip / booklet (valid Undo for A's
     record; not data corruption). All Pets is correct.
   - Worker reports `c4-a.md` / `c4-b.md` checked against the tree: claims
     match. Worker B's note that `MedicationsView.tsx` still showed `.ics` is
     resolved by the third worker (`Add to calendar` at `:267`, no `.ics`).
   - **Status set: `READY_TO_SHIP`** — every check green, zero failures, no
     P0/P1 finding; Q4-1..Q4-4 are P2/P3 open items for the lead.

## Cycle 5 — QA Gate (Worker C, 2026-12-25 20:13–20:27 PST) — GREEN

Independent QA gate on the Cycle 5 tree (Worker A: Q4-2/Q4-3; Worker B: Q4-1/Q4-4;
Worker A2: `petId` passed to `TodayStrip` in `src/App.tsx:391` and the clicked
tab passed as guard trigger in `src/components/layout/ManilaTabs.tsx:10,42,58`).
No files in `src/`, `tests/`, `public/` or config were changed by this gate. No
subagents started. Port 5173 (PID 34554) never touched.

**iCloud materialisation.** `find . -type f -flags +dataless | wc -l`: **0**
before the first command, **0** before `npm test`, **0** before `npm run build`,
**0** before Playwright, **0** after Playwright and before writing state files.
No rehydration needed.

1. `npm run typecheck` — **exit 0, 0 errors** (2026-12-25 20:14:04 PST;
   `tsc -p tsconfig.app.json` and `tsc -p tsconfig.node.json`).
2. `npm test` — **exit 0** (started 20:14:14 PST, Vitest v5.1.2):
   `Test Files 9 passed (9)`, `Tests 126 passed (126)`, 0 failed, 2.49s (tests).
3. `npm run build` — **exit 0** (20:14:19–20:14:33 PST): typechecks passed;
   vite v6.4.6, 2020 modules transformed, built in 6.24s; PWA `generateSW`
   **185 precache entries (3280.43 KiB)**; `dist/assets/index-DTm92PVd.js`
   542.58 kB (gzip 168.87 kB), `dist/assets/index-C9GMMMb5.css` 80.49 kB
   (gzip 13.20 kB); `dist/sw.js` + `dist/workbox-9c191d2f.js`; only the
   non-failing >500 kB chunk-size warning.
   - `dist/` hygiene — **no external API URLs and no secrets**: external
     `http(s)` URLs found are only XML/SVG namespaces (`http://www.w3.org/1999/xhtml`
     ×5, `http://www.w3.org/2000/svg` ×4 + one quoted form, `http://www.w3.org/1999/xlink`
     ×2, `http://www.w3.org/XML/1998/namespace`, `http://www.w3.org/1998/Math/MathML`)
     and library literals (`https://tinyurl.com/y2uuvskb`,
     `https://reactjs.org/docs/error-decoder.html?invariant=`,
     `https://bit.ly/wb-precache`, `http://bit.ly/2kdckMn`). `index.html`,
     `manifest.webmanifest`, `sw.js`, `registerSW.js` contain no external URLs.
     Secret-pattern grep matched nothing beyond React internals
     (`__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED`) and input-type
     lists (`password`). CSS `url()` refs are local `/assets/*.woff(2)` fonts
     plus one `data:image/svg+xml` paper-grain SVG. `fetch(` hits are only
     Workbox/browser internals.
4. Mascot assets — `cd public/mascot && shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256`:
   **exit 0, 161/161 OK** (0 failures; `./custom/manifest.json: OK` at line
   150). `public/mascot` (excluding `.DS_Store`): 161 files = 153 PNG, 6 GIF,
   1 `manifest.json`, 1 `README.md`. `dist/mascot`: **160 files** = 153 PNG,
   6 GIF, 1 `manifest.json` (build deletes `*.md`); file list identical to
   `public/mascot` except `custom/README.md`. `custom/manifest.json` sha256
   `89b13d11ba98846a1aa4d145c1d54d53f262e7b1d62d9b34862c4136eec1c3a3`
   identical in `public/mascot` and `dist/mascot`.
5. Full browser suite — port 4199 confirmed free before start
   (`lsof -nP -iTCP:4199 -sTCP:LISTEN` empty). Command:
   `npx playwright test --workers=1` (20:14:55–20:26:04 PST, desktop + mobile,
   production preview on 4199 from `playwright.config.ts`).
   **exit 0, 11.1m — 104 tests: 102 passed, 0 failed, 2 skipped.**
   - Desktop: **51 passed / 0 failed / 1 skipped of 52**.
   - Mobile: **51 passed / 0 failed / 1 skipped of 52**.
   - Per spec (passed / failed / skipped; desktop | mobile):
     `care` 5/0/0 | 5/0/0; `dialogs` 2/0/0 | 2/0/0; `errors` 1/0/0 | 1/0/0;
     `export` 4/0/0 | 4/0/0; `layout` 1/0/0 | 1/0/0; `motion` 3/0/0 | 3/0/0;
     `offline` 2/0/0 | 2/0/0; `pets` 6/0/0 | 6/0/0; `polish` 6/0/0 | 6/0/0;
     `regressions` 17/0/0 | 16/0/1; `touch` 0/0/1 | 1/0/0; `weight` 4/0/0 | 4/0/0.
   - Skips (by design): `[desktop] touch.spec.ts:51` "17: on a phone every
     button, link and input is at least 44x44" (phone-only);
     `[mobile] regressions.spec.ts:211` "selecting text past the edge keeps
     the drawer, a click beside it closes it" (desktop-only).
   - Cycle 5 tests passed on both projects: `polish.spec.ts:86` (Q4-4),
     `regressions.spec.ts:352` (original guard), `:395` (overdue mascot guard),
     `:426` (focus after Discard to another section), `:447` (saving a new pet
     from a dirty passport). No failures; no retries (retries: 0).
   - Port 4199 free after the run; port 5173 still listening (PID 34554).
6. Leftover files — project root has only `playwright.config.ts` (no
   `playwright.c3*`, `c4*` or `c5*` config). `node_modules/.cache/ship`
   contains only `briefs`, `dist-lead`, `history.git`, `lead`, `mascot.sha256`,
   `reports`, `sg` (no `dist-c3*`…`dist-c5*`, no `tr-c3*`…`tr-c5*`).
   `test-results/` present with only `.last-run.json`
   (`status: passed`, `failedTests: []`); Playwright cleared it at run start.

### Adversarial look (read-only)

- **Q4-1 — verified fixed (P3 closed).** `hooks.ts:187–196`
  `stampMatchesRecord` now requires `record.updated_at === stamp.vaccine.updated_at`
  (`:194`) in addition to id/`stamped_at` (and `date_given` for planned
  stamps). `stampVaccineGiven` returns the exact stored record in both
  branches: planned `vaccine = { ...source, ...stamped }` is `put` and returned
  (`:233–247`), new record spreads the same `stamped` (`updated_at: now`,
  `:240`) and is `add`ed and returned (`:250–262`); so a fresh stamp always
  matches and its Undo appears. Any edit goes through `updateVaccine` →
  `changeRecord` (`:45–55`), which always writes a fresh `updated_at` (`:53`),
  so `visibleRecent` (`VaccineDue.tsx:90–96`) hides the pill and
  `undoVaccineStamp` refuses inside its `rw` transaction (`hooks.ts:270–272`).
  New unit test `db.test.ts:176` checks returned === stored and refusal after a
  notes edit on both branches (passes, 126 total).
- **Q4-2 — verified fixed (P2 closed).** Every leave path goes through the
  single App guard (`App.tsx:539–565` is the only guard markup; no other
  "unsaved profile changes" text in `src`): section tabs
  (`App.tsx:268–278,529–531`), pet tabs incl. "All Pets"
  (`ManilaTabs.tsx:42,58` passes the clicked tab as trigger → `App.tsx:256–266`),
  overdue mascot tap (`App.tsx:142–148`, `:328–333`; mascot is a `<button>` in
  both `TortieMascot.tsx:199` and `CustomPetMascot.tsx:441`), saving a new pet
  from Add pet / Quick-Add "Pet" tab (`App.tsx:156–162,619`; AddPetMenu
  `:48–50` calls `onPetCreated` then `onClose`; QuickAdd "Pet" tab →
  `openAddPet` → AddPetMenu), and Cancel editing
  (`PetPassportView.tsx:359–371` → `App.tsx:280–282`). The only unguarded jump
  left is `SettingsDrawer onDataReplaced={goAllPetsToday}` (`App.tsx:630`),
  which runs only for restore/delete-all, where the data is replaced/cleared
  anyway (as briefed). `PetSection.tsx:227` `onNavigatePetSection` sets pet and
  section directly but only exists in All Pets Today, where no passport form
  can be dirty. Keyboard activation uses the same buttons/handlers; no other
  route/navigation handler exists (`history.`/`location.` only in
  `ErrorBoundary.tsx:62` reload).
- **Q4-3 — verified fixed (P3 closed).** Guard-open effect focuses "Keep
  editing" (`App.tsx:174–179`). On close (`:180–233`): focus returns to the
  saved trigger only when it is still connected **and** `returnView === viewKey`
  (`:204–207`); otherwise a rAF settle loop (≤1500 ms) waits for the new
  `[data-view]` element and focuses its first `h2`/`h3`, adding
  `tabindex="-1"` if absent (`:192–202`); if a view already focused something
  inside itself (e.g. `#overdue-anchor` via `useOverdueJump`,
  `careSummary.ts:38–45`), it is kept (`:216–220`). Traced every entry ×
  choice: Cancel→Keep (Cancel button), Cancel→section tab→Discard
  (`VaccineBooklet` title, tested `regressions.spec.ts:426`), Cancel→other pet
  tab→Discard (`passport-view__title`, `tabIndex={-1}` at
  `PetPassportView.tsx:655`), mascot→Keep/Discard (`#overdue-anchor` or
  Today/Meds/Weight first heading), new pet→Keep (trigger in closing drawer is
  disconnected → passport view heading, draft kept) / Discard (All Pets Today
  first `.pet-section__name`, tested `:447`), Cancel→Discard
  (`PetPassportView.tsx:308–317,300–306` focuses the card `h3`), pet-tab with
  focus on body (trigger null → heading fallback instead of body). Every path
  ends on a connected element; no path to `body` found. Both mascots' tab
  triggers now supplied (`ManilaTabs.tsx:10,42,58`).
- **Q4-4 — verified fixed (P3 closed).** App now passes
  `petId={activePetId === 'all' ? undefined : activePetId}` to `TodayStrip`
  (`App.tsx:391`; TodayStrip only renders in the non-All-Pets branch, so this
  is always the active pet id). `TodayStrip.tsx:38–57` filters `recent` by that
  id (fallback only when `petId` absent), `PetSection.tsx:50–53` filters by
  `pet.id`, and `VaccineBooklet.tsx:198–205` filters by the pet ids present in
  the `vaccines` prop (single-pet view gets only the active pet's vaccines,
  `App.tsx:123–135,402`). No other view renders `StampedStrip` (grep). Worker
  B's all-clear multi-pet gap is closed by the `petId` wiring.
- **Lead decision recorded (not reopened):** "Log" vs "Quick-Add Clipboard"
  (`BookletHeader.tsx:106` / `QuickAddDrawer.tsx:61`) and "Vet Sheet" vs
  "Vet / Sitter Summary" (`BookletHeader.tsx:84` / `VetSummaryPrint.tsx:88`)
  stay as they are. Re-checked: no visible `.ics` text remains in `src`; the
  only `.ics` is the download file name in `src/lib/ics.ts:215,222`; all
  buttons say "Add to calendar". **Q3-5 / UI P3-11 closed by lead decision.**
- **Worker reports verified against the tree (not trusted blindly):**
  `c5-a.md` (handlers in `App.tsx:142–162,174–233,256–282`, tests at
  `regressions.spec.ts:395,426,447`, `PetPassportView.tsx:655`), `c5-b.md`
  (`hooks.ts:194`, `db.test.ts:176`, `TodayStrip.tsx:38–57`,
  `VaccineBooklet.tsx:198–205`, `polish.spec.ts:86`), `c5-a2.md`
  (`App.tsx:391`, `ManilaTabs.tsx:10,42,58`) all match. Worker A's note that
  ManilaTabs could not pass a trigger is resolved by A2; Worker B's requested
  App.tsx change is in place.

### New findings from this gate (all P3 notes, non-blocking)

- **Q5-1 (P3, note) — guard focus settle loop polls for 1500 ms after every
  guard close and can pull focus from `body` to the view heading in that
  window.** `App.tsx:209–228`: when focus was returned to a connected control
  outside `[data-view]` (section tab, pet tab, mascot), `inView` is never true,
  so the rAF loop keeps running every frame until the 1500 ms deadline; if
  focus falls to `body` in that window (e.g. click on empty paper), `lostFocus`
  fires `focusHeading()` and moves focus to the heading. Benign (connected
  heading, never `body`) and self-limiting; also means the fallback gives up
  if a view transition ever takes >1.5 s.
- **Q5-2 (P3, note) — Settings restore / delete-all still bypass the guard
  with a dirty passport open behind the drawer** (`App.tsx:630`
  `onDataReplaced={goAllPetsToday}`). Data is replaced/cleared anyway and this
  matches the brief; the form closes without a prompt (form-dirty state is
  reset by the unmount cleanup `PetPassportView.tsx:644–649`).
- **Q5-3 (P3, theoretical) — same-millisecond stamp and edit.** Since
  `stampMatchesRecord` compares `updated_at` strings (`hooks.ts:194`), a
  post-stamp edit whose `changeRecord` timestamp (`hooks.ts:53`) equals the
  stamp's `now` (`hooks.ts:232`) to the millisecond would still match. Not
  reachable through the UI (opening the drawer, typing and saving takes far
  more than 1 ms).
- **Q5-4 (P3, test-coverage note) — no E2E covers the all-clear single-pet
  Today case that motivated `App.tsx:391`.** `polish.spec.ts:86` stamps
  Anti-Rabies while Deworming is still overdue, so it does not exercise
  `TodayStrip`'s fallback hiding a fresh Undo in a multi-pet booklet when the
  viewed pet has no items left; the `petId` wiring fixes it (verified by code
  reading only: `App.tsx:391`, `TodayStrip.tsx:38–53`). Worth a test if another
  cycle opens.

**Status set: `READY_TO_SHIP`** — every check passed, zero failures, no
P0/P1 finding; Q4-1..Q4-4 and Q3-5/UI P3-11 closed; Q5-1..Q5-4 are P3 notes for
the lead, Q3-6 note and LOGIC P3-1..P3-4 remain open backlog.

## Cycle 6 — QA Gate (Worker C, 2026-12-25 21:36–21:56 PST) — GREEN

Independent QA gate on the Cycle 6 tree (scope: `LOGIC P3-1..P3-4`). No files
in `src/`, `tests/`, `public/` or config were changed by this gate; no
subagents started. Port 5173 (PID 34554) never touched; the E2E suite served
the fresh build through `npm run preview` on 127.0.0.1:4199 (free before and
after). iCloud dataless count 0 at the check. All 5 gates passed 100% with
zero failures, so cleanup, docs and the Git baseline were done afterwards.

### 1. `npm run typecheck` — exit 0 (0 errors)

```
> pet-booklet@1.0.0 typecheck
> tsc -p tsconfig.app.json && tsc -p tsconfig.node.json

EXIT_CODE=0
```

### 2. `npm test` — exit 0 (9 files, 134 tests, 0 failed)

```
 RUN  v5.1.2 /Users/pjohanzen/Documents/stuff/pet app

 Test Files  9 passed (9)
      Tests  134 passed (134)
   Start at  21:39:46
   Duration  1.13s (tests 75%, import 17%, transform 5%, worker 3%)

EXIT_CODE=0
```

Per file (`npx vitest list`): backup 12, dates 5, db 19, ics 9, image 1,
mascot 7, presets 3, schedule 53, weight 9 = 134 tests. Cycle 6 additions
covering LOGIC P3-1..P3-4: `schedule.test.ts` "lets the nearest new time stand
in for a replaced dose", "keeps a same-day stand-in open through its grace
period until it is popped", "gives each of several replaced doses its own
nearest new time", "keeps a late dose pending through its grace window after
midnight", "knows a late dose by the same 60 minutes", "carries a late-night
dose across midnight until its 60 minutes are up, in every timezone", "shows a
finished course’s late-night dose while it is still in grace", "does not
invent a missed dose when a backdated start date overlaps a logged cycle",
"follows the corrected schedule for days before the medication was entered",
"retires a planned booster when a new given record moves the next due date
past it", "keeps a planned series dose due when the new record leaves the next
due date null or not past it" — all pass.

### 3. Fresh `npm run build` — exit 0 (0 errors)

`rm -rf dist && npm run build` (typechecks passed; vite v6.4.6 building for
production; **2020 modules transformed**; built in **2.77s**; PWA v2.0.0
`generateSW`, **185 precache entries (3280.94 KiB)**, `dist/sw.js` +
`dist/workbox-9c191d2f.js` generated; non-failing chunk-size warning only):

```
dist/assets/index-C9GMMMb5.css                                  80.49 kB │ gzip:  13.20 kB
dist/assets/index-CxNBlcLG.js                                  543.11 kB │ gzip: 169.00 kB
✓ built in 2.77s
EXIT_CODE=0
```

`dist/` exists and was written 21:39:55–21:39:58 PST (`dist/index.html`,
`dist/manifest.webmanifest`, `dist/registerSW.js`, `dist/sw.js`,
`dist/workbox-9c191d2f.js`, `dist/assets/`, `dist/icons/`, `dist/mascot/`).
Hygiene — external URL / secret scan of `dist/`:

- Only external URLs in the bundle are standard XML namespace literals
  (`www.w3.org/1999/xlink`, `www.w3.org/XML/1998/namespace`,
  `www.w3.org/2000/svg`, `www.w3.org/1998/Math/MathML`,
  `www.w3.org/1999/xhtml`) and library doc strings: `bit.ly/2kdckMn` and
  `tinyurl.com/y2uuvskb` (React error-decoder doc comments),
  `reactjs.org/docs/error-decoder.html?invariant=` (React error decoder),
  `bit.ly/wb-precache` (Workbox doc comment). None are API endpoints.
- No secret patterns (`sk-…`, `AIza…`, `AKIA…`, `ghp_…`, `xox…`, PEM private
  keys, `SUPABASE_`, `VITE_*KEY`) — `NO_SECRET_PATTERNS_FOUND`.
- All `fetch(` calls target local relative paths only: service-worker
  registration, `${base}manifest.json` (local PWA manifest), and local mascot
  layer images. No API host, no analytics, no backend.

### 4. Mascot checksum verification — 161/161 OK

`(cd public/mascot && shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256)`
(exact command from gate):

- checksum list: 161 entries; **exit 0**; `: OK` lines **161**; non-OK lines
  **0**.
- `dist/mascot/custom/manifest.json` matches `public/mascot/custom/manifest.json`:
  `cmp` reports `MANIFEST_IDENTICAL`; both sha256
  `89b13d11ba98846a1aa4d145c1d54d53f262e7b1d62d9b34862c4136eec1c3a3`.
- `dist/mascot` 160 files (153 PNG + 6 GIF + `manifest.json`); `public/mascot`
  162 files (the extra two are `.DS_Store` and `custom/README.md`, removed
  from `dist/` by the build's cleanup step).

### 5. Full Playwright E2E — exit 0 (102 passed / 0 failed / 2 skipped of 104)

`npx playwright test --workers=1` against the fresh build (preview on
127.0.0.1:4199, desktop + mobile, 1 worker): started 21:40:18 PST, finished
21:54:27 PST, **duration 14.1m**:

```
Running 104 tests using 1 worker
  -   48 [desktop] › tests/e2e/touch.spec.ts:51:1 › 17: on a phone every button, link and input is at least 44x44
  -   89 [mobile] › tests/e2e/regressions.spec.ts:211:1 › selecting text past the edge keeps the drawer, a click beside it closes it

  2 skipped
  102 passed (14.1m)

EXIT_CODE=0
```

- Desktop: **51 passed / 0 failed / 1 skipped** (skip `touch.spec.ts:51`,
  phone-only test — deliberate).
- Mobile: **51 passed / 0 failed / 1 skipped** (skip
  `regressions.spec.ts:211`, desktop-only test — deliberate).
- Both deliberate viewport skips unchanged (same two as Cycles 3–5).
- Per spec desktop: care 5, dialogs 2, errors 1, export 4, layout 1, motion 3,
  offline 2, pets 6, polish 6, regressions 17, weight 4 (+1 skipped touch).
  Mobile: care 5, dialogs 2, errors 1, export 4, layout 1, motion 3, offline
  2, pets 6, polish 6, regressions 16 (+1 skipped), touch 1, weight 4.
- `test-results/.last-run.json`: `{"status": "passed", "failedTests": []}`
  after the run (removed in cleanup).

### Cleanup, docs & Git baseline (only after all 5 gates passed)

- `rm -rf test-results node_modules/.cache/ship` — both removed; fresh `dist/`
  kept on disk for deployment. Port 4199 free after the run; port 5173
  (PID 34554) untouched.
- Docs updated: `.agents/roadmap.md` (LOGIC P3-1..P3-4 ticked, Cycle 6 marked
  complete), `.agents/progress.md` (this section), `.agents/handoff.md`
  (lead rotation, locked decisions #10/#13/#14, Cycle 6 handoff_log entry),
  `docs/SHIP_SWARM_STATE.md` (Cycle 6 gate + `SHIP_READY (v1.0.1)`).
- Git: `git init -b main`; `git status --short` checked before staging — no
  `node_modules/`, `dist/`, `test-results/`, `custom/`, `tortie-mascot-pack/`,
  `*.zip` or `universal_multi_agent_orchestration_prompt.md` listed (all
  covered by `.gitignore` and left on disk); `git add -A && git commit -m
  "chore: Pet Booklet v1.0.1 release" && git tag v1.0.1`; working tree clean
  after commit (commit hash and tracked-file count recorded in Worker C's
  final report).

**Status set: `READY_TO_SHIP` (v1.0.1)** — all 5 QA gates green, zero
failures; LOGIC P3-1..P3-4 verified and closed; Q5-1..Q5-4 and Q3-6 remain
non-blocking P3 notes for Lead triage.

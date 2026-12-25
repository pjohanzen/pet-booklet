# Pet Booklet — Roadmap & Backlog

Sources: `docs/SHIP_SWARM_STATE.md` and the Cycle 0 review reports
`rev-ui` (P0 0 · P1 0 · P2 8 · P3 11) and `rev-logic`
(P0 0 · P1 1 · P2 5 · P3 5 + 9 unit-test gaps). Updated 2026-12-25
(Cycle 6 QA Gate — GREEN: LOGIC P3-1..P3-4 verified and ticked; typecheck 0
errors, 9 files / 134 unit tests, build exit 0, mascot 161/161 OK, full E2E
102 passed / 0 failed / 2 skipped of 104; workspace released as v1.0.1. The
original report files were removed with the Cycle 6 scratch cleanup.)

Priority key:
- **P0** — data loss, unsafe medical advice, or a broken core flow.
- **P1** — wrong medical logic or a claim the app cannot support.
- **P2** — visible UX/accessibility defect or an important missing test.
- **P3** — polish, wording, and edge cases.

The 30 bugs already fixed in `SHIP_SWARM_STATE.md` are not repeated here.

## P0 — none open

Both reviews report 0 P0. The first review's 2 P0 findings are fixed and
covered by unit/browser tests (see `SHIP_SWARM_STATE.md` BUGS FOUND).

## P1

- [x] **LOGIC P1-1 — A second schedule change on a later day invents missed
  doses again** (`rev-logic` P1-1). `previous_schedule` holds only one step, so
  days before the first change are judged by the schedule in between and the
  first change day loses its "added too late" protection. Keep the full chain
  (`earlier_schedules`), step back in `getScheduleOn`, use the valid day's
  `previous_schedule` in `getTimesAddedTooLate`, and read the chain in
  `backup.ts` `readMedication`. *(Cycle 1 — done: `earlier_schedules` chain in
  `schedule.ts`, validated in `backup.ts`, covered in `schedule.test.ts`.)*

## P2

### Medical / schedule logic (`rev-logic`)

- [x] **LOGIC P2-1 — Pause and resume on the same day marks the paused doses as
  missed.** Remember when the pause began and leave out slots between pause and
  resume. *(Cycle 1 — done, unit tested.)*
- [x] **LOGIC P2-2 — Pause and resume on different days hides a dose missed
  before the pause.** Judge the pause day by the schedule that applied before
  the pause. *(Cycle 1 — done, unit tested.)*
- [x] **LOGIC P2-3 — A second change on one day hides a dose missed since the
  first.** Store the time of each change of the day, not only the last.
  *(Cycle 1 — done, unit tested.)*
- [x] **LOGIC P2-4 — Changing the start date to today hides yesterday's missed
  dose.** Count back from the earliest start in the chain. *(Cycle 1 — done,
  unit tested.)*
- [x] **LOGIC P2-5 — A short custom interval is overdue the moment it is
  entered.** Apply the pre-entry rule only from an interval of about 14 days.
  *(Cycle 1 — done: `RARE_DOSE_DAYS = 14`, unit tested.)*

### UI / accessibility (`rev-ui`)

- [x] **UI P2-1 — A failed save hides the Save button behind its own message.**
  Show the message at the top while a drawer is open, or show save errors in
  the form's own error line; make "Dismiss message" reachable by keyboard.
  *(Cycle 1, Worker B — notice docked to the top, Dismiss is a button. Cycle 2
  — `useDialog.ts` includes `.notice-region button` in the drawer's Tab cycle,
  so Dismiss is keyboard-reachable while a drawer is open; verified in QA Gate
  with `dialogs.spec.ts` 4/4 across desktop and mobile.)*
- [x] **UI P2-2 — Keyboard focus is dropped after most actions.** Return focus
  to Delete on Cancel (same pattern as `WeightLogView` `keptId`), to the
  section heading after delete/stamp/save, and use `aria-disabled` instead of
  `disabled` on Pause. Files: `VaccineBooklet.tsx`, `MedicationsView.tsx`,
  `PetPassportView.tsx`, `VaccineDue.tsx`, `PetSection.tsx`. *(Cycle 1,
  Workers A + B — done.)*
- [x] **UI P2-3 — Focused fields are hidden behind the sticky Save bar on a
  phone.** Add `scroll-padding-bottom` of the bar's height on the scrolling
  element (drawer body; `html` for the passport). *(Cycle 1, Worker B — done.)*
- [x] **UI P2-4 — Unsaved profile edits vanish without a word.** Keep the draft
  in `App`, or ask in place before leaving a changed form. *(Cycle 2 — done:
  `App` holds `passportDirty`/`pendingNavigation`; `PetPassportView` reports
  dirty form state; `App` shows "You have unsaved profile changes." with
  "Keep editing" and "Discard changes" before a pet or section change. QA
  note: the Cycle 2 E2E test fails at `regressions.spec.ts:341` because it
  clicks "Cancel editing" directly, which the card handles locally without
  the guard. See Cycle 2 QA Gate.)*
- [x] **UI P2-5 — Printing a page without the vet sheet still prints controls.**
  Hide `.blister-skip-btn`, `.blister-cell__action-hint`,
  `.pet-section__footer`, `.weight-delete-btn`, `.weight-pet-selector`,
  `.passport-photo-hint`, `.passport-copy-btn`; extend the print test to all
  five sections. *(Cycle 1, Worker B — controls hidden in `App.css`. The
  five-section E2E coverage is tracked in Cycle 2's full E2E regression suite;
  the existing print test still exercises the Vaccines section.)*
- [x] **UI P2-6 — Line breaks in notes are lost on screen.** Add
  `white-space: pre-line` to notes in `PetPassportView.css`,
  `BlisterDoseCard.css`, `MedicationsView.css`, `VaccineBooklet.css`, and to
  medication/vaccine notes on the vet sheet (`VetSummaryPrint.css`). *(Cycle 1,
  Workers A + B — done.)*
- [x] **UI P2-7 — A vaccine without a due date is UP TO DATE for ever.** Give a
  given dose with no `next_due_date` a neutral `NO DUE DATE` status in the
  booklet and on the vet sheet. *(Cycle 1, Worker A — done, unit tested.)*
- [x] **UI P2-8 — Buttons that sound the same in All Pets.** Add the pet's name
  to `aria-label` for "Schedule Med", "Add Vaccine", "Log Weight", and the
  passport "Photo" button. *(Cycle 1, Worker B — done.)*

## P3

### UI / accessibility (`rev-ui`)

- [x] **UI P3-1 — Mascot is not level with the card edge.** Fix offsets and
  heights for all four companion archetypes, the static tortie pictures, and
  the larger nap-mode tortie. *(Cycle 2 — done: custom manifest sets
  `perchOffsetY: 2` for sleeping/sitting/alert/happy on cat, dog-pointy,
  dog-floppy and dog-fluffy; `CustomPetMascot` applies `-perchOffsetY`;
  `TortieMascot.tsx` has separate static PNG height/offset values matching the
  GIF perches, including nap/reduced-motion static images. Only
  `public/mascot/custom/manifest.json` differs from `mascot.sha256`; all 160
  PNG/GIF/README checksums match. `pets.spec.ts` and `motion.spec.ts` pass on
  desktop and mobile.)*
- [x] **UI P3-2 — Text contrast under 4.5:1 on paused and finished medication
  cards** (`opacity: 0.86` in `MedicationsView.css`). *(Cycle 1, Worker B —
  done: full opacity, warm paper + dashed border.)*
- [x] **UI P3-3 — The weight chart spaces weigh-ins evenly, not by date.**
  *(Cycle 2 — done: `WeightScrubberChart.tsx` scales x by `diffDays` elapsed
  from the first weigh-in, falls back to even spacing for same-day entries,
  picks the nearest date-based middle tick, avoids colliding date ticks, and
  snaps pointer picks to the nearest drawn point. `weight.spec.ts` 8b/8c pass
  on desktop and mobile.)*
- [x] **UI P3-4 — Undo for a stamp disappears as soon as the section is
  changed.** *(Cycle 3, Worker B — module-level store in `VaccineDue.tsx` keeps
  up to 3 stamps; `polish.spec.ts:9` passes desktop + mobile. Gate note: the
  same store has new open defects Q3-1..Q3-3 below.)*
- [x] **UI P3-5 — Vet sheet on a phone: a 71-character pet name widens the row
  of pet buttons and pushes another pet's button off screen.** Add
  `min-width: 0` on `.vet-print-toolbar__pets`. *(Cycle 1, Worker A — done.)*
- [x] **UI P3-6 — Printed Dose History loses its whole Status column when a pet
  name contains a very long unbroken word.** `overflow-wrap: anywhere` on the
  pet cell and `overflow: visible` in print. *(Cycle 1, Worker B — done.)*
- [x] **UI P3-7 — Printing Vaccines leaves "Past doses" closed**, so those
  doses are missing and an almost empty last page can follow. *(Cycle 1,
  Worker A — done: `beforeprint`/`afterprint` plus `@media print` CSS.)*
- [x] **UI P3-8 — On a phone the Dose History table shows only half its columns
  with no hint that Status is to the right.** *(Cycle 3, Worker B — table rows
  stack into cards at ≤640 px (`MedicationsView.css:401–476`); `polish.spec.ts:29`
  passes desktop + mobile: all 5 cells and the Status stamp sit inside 390 px,
  no sideways scroll.)*
- [x] **UI P3-9 — 200 weigh-ins make a 13,872 px page on a phone.** The chart's
  200 points merge into a thick band; the weigh-in list has no "Show all" limit.
  *(Cycle 2 — done: `WeightLedger` initially shows 40 rows and offers
  "Show all N weigh-ins" / "Show recent 40"; dense charts
  (`DENSE_NODE_THRESHOLD = 40`) use smaller dots. `weight.spec.ts` 8d passes on
  desktop and mobile.)*
- [x] **UI P3-10 — The passport's placeholder drawing for a dog looks like a
  cat** (`SpeciesEmblem`). *(Cycle 1, Worker B — done: floppy-eared dog SVG.)*
- [x] **UI P3-11 — Wording inconsistencies:** "Add Pet" / "Add pet", "Log" vs
  "Quick-Add Clipboard", "Vet Sheet" vs "Vet / Sitter Summary", "Delta" vs
  "Change", "Not recorded" vs "None recorded", "Spayed/Neutered" vs
  "Neutered/Spayed", and technical owner-facing terms ("Archetype", "Tertiary
  Coat", ".ics", "Every N Days", "Re-sample"). *(CLOSED in Cycle 5 by lead
  decision: "Log" vs "Quick-Add Clipboard" and "Vet Sheet" vs "Vet / Sitter
  Summary" stay as they are — short button label vs descriptive title; QA
  re-verified no visible ".ics" text remains in `src`, only the file name in
  `lib/ics.ts:215,222`.)*
  *(Cycle 3, Worker B — **partially done**: "Body shape", "Match photo again",
  "Third coat colour", "Every few days", Change column, "Not recorded" and
  "Spayed / neutered" are in, and `polish.spec.ts:65` passes desktop + mobile.
  Cycle 4 QA Gate — `.ics` wording is now gone from every visible surface
  (`BookletHeader.tsx`, `VaccineDue.tsx`, `VaccineBooklet.tsx`,
  `VetSummaryPrint.tsx`, `MedicationsView.tsx` all say "Add to calendar"; no
  visible `.ics` text remains in `src`, only the file name in `lib/ics.ts`).
  Still open: "Vet Sheet" (`BookletHeader.tsx:84`) vs "Vet / Sitter Summary"
  (`VetSummaryPrint.tsx:88`), "Log" (`BookletHeader.tsx:106`) vs "Quick-Add
  Clipboard" (`QuickAddDrawer.tsx:61`). See Q3-5.)*

### Medical / schedule logic (`rev-logic`)

- [x] **LOGIC P3-1 — After a change that replaces a missed dose and adds
  others, the overdue mark lands on the earliest added time, not the nearest.**
  *(Cycle 6 — fixed: each replaced dose gets its own nearest new time as a
  stand-in (`schedule.ts:196` `takeNearest`, `:281` `standIns`), and a same-day
  stand-in stays open through its grace period until popped; verified by
  `schedule.test.ts` "lets the nearest new time stand in for a replaced dose",
  "keeps a same-day stand-in open through its grace period until it is popped",
  "gives each of several replaced doses its own nearest new time".)*
- [x] **LOGIC P3-2 — A 23:30 dose is OVERDUE at 00:01**, after 31 minutes
  instead of 60. *(Cycle 6 — fixed: the exact 60-minute grace window carries
  across midnight (`schedule.ts:23,146,363–384`) — a 23:30 dose stays pending
  during 00:00–00:29 and is overdue at 00:30; verified by `schedule.test.ts`
  "keeps a late dose pending through its grace window after midnight", "knows
  a late dose by the same 60 minutes", "carries a late-night dose across
  midnight until its 60 minutes are up, in every timezone", "shows a finished
  course’s late-night dose while it is still in grace".)*
- [x] **LOGIC P3-3 — Moving a start date earlier marks days before `created_at`
  overdue.** *(Cycle 6 — fixed: `getScheduleOn` judges days before the
  medication was entered by its current schedule (`schedule.ts:185–190`), so a
  corrected start date applies without inventing missed doses before entry;
  verified by `schedule.test.ts` "follows the corrected schedule for days
  before the medication was entered", "does not invent a missed dose when a
  backdated start date overlaps a logged cycle", "starts the course anew from
  a new start date".)*
- [x] **LOGIC P3-4 — A booster planned for 22 Jun and given on 12 Jun as a new
  record stays DUE SOON until deleted** (`GIVEN_EARLY_DAYS` is 6; errs on the
  safe side). *(Cycle 6 — fixed: `findPastDoses` (`schedule.ts:34–68`) retires
  an earlier planned reminder when a later given record's `next_due_date` is
  past the planned date, while weekly / puppy series (next due null or not
  past the planned dose) stay due; verified by `schedule.test.ts` "retires a
  planned booster when a new given record moves the next due date past it",
  "keeps a planned series dose due when the new record leaves the next due
  date null or not past it", "closes a planned dose once it was given, but not
  the one after it", "keeps a planned dose 7 days after a given one due, and
  closes it at 6 days".)*
- [x] **LOGIC P3-5 — 10.25 lb is shown as 10.2 lb** (stored value is right;
  pounds from 10 up get one decimal). *(Cycle 3, Worker B — `weight.ts`
  `format()` now allows 1–2 decimals for lb ≥ 1 (1–3 under 1 lb); verified by
  compiled-module run 10.25 → "10.25 lb", 10.2 → "10.2 lb", 99.99 → "99.99 lb",
  0.5 → "0.5 lb", and unit test "shows the pounds that were typed to two
  decimals at every size" (124 tests pass). Gate note Q3-6.)*

## Unit-test gaps (`rev-logic`)

These 9 single faults passed all schedule, db, ics, backup and weight tests:

- [x] `updateMedication` never moves `changed_at` on a later change — two
  changes on different days through the real function. **Most important.**
  *(Cycle 2 — `db.test.ts:188` "records a fresh changed_at for a change on a
  later day".)*
- [x] The paused check in `getPreviousDoseDay` is removed — a paused medication
  that has a `previous_schedule`. *(Cycle 2 — `schedule.test.ts:498` "does not
  dig up missed doses for a paused medication with an earlier schedule"; also
  `db.test.ts:206`.)*
- [x] The look-back skips paused days instead of stopping there — paused, then
  resumed on a later day. *(Cycle 2 — `schedule.test.ts:355` "stops the
  look-back at a paused day after resuming on a later day".)*
- [x] A given dose counts as "replaced" in `getTimesAddedTooLate` — a given
  time removed while an earlier time is added. *(Cycle 2 —
  `schedule.test.ts:340` "does not count a given dose as replaced when its time
  is removed and an earlier one is added".)*
- [x] Yesterday's doses keep the 60 minutes — 23:30 seen at 00:01 (P3-2).
  *(Cycle 2 — `schedule.test.ts:558` "keeps yesterday's 23:30 dose overdue at
  00:01, before its 60 minutes".)*
- [x] `GIVEN_EARLY_DAYS` 9 instead of 6 — a planned dose 7 days after the given
  one. *(Cycle 1, Worker A — done.)*
- [x] Vaccines of deleted pets stay in the backup — an orphan vaccine.
  *(Cycle 1, Worker A — done.)*
- [x] `downloadBackup` reports no problem for a file that can't be restored.
  *(Cycle 2 — `backup.test.ts:154` "says so at once when the file could not be
  restored" and `backup.test.ts:161` "returns a non-null problem when stored
  data cannot be restored".)*
- [x] Weight change uses the larger weight's precision — a change across 1 kg
  or 10 lb. *(Cycle 1, Worker A — done.)*

All 9 unit-test gaps are closed (verified by `npm test`: 9 files / 123 tests).

## Cycle 1 (QA Gate passed 2026-12-25)

Scope: `rev-ui` P2-1..P2-8, P3-2, P3-5, P3-6, P3-10, plus the `rev-logic`
unit-test gaps. (P2-4's draft guard is carried into Cycle 2.)

- [x] UI P2-1 — failed-save notice placement and keyboard reachability.
  *(Worker B — notice docked top, Dismiss is a button. QA note: modal focus
  trap still keeps Dismiss out of Tab order while a drawer is open; see
  `.agents/progress.md` Cycle 1 QA Gate observations.)*
- [x] UI P2-2 — focus retention across VaccineBooklet, MedicationsView,
  PetPassportView, VaccineDue, PetSection. *(Workers A + B — done.)*
- [x] UI P2-3 — `scroll-padding-bottom` for the sticky Save bar. *(Worker B —
  done.)*
- [x] UI P2-4 — unsaved passport draft guard. *(Carried to Cycle 2 —
  completed and QA-verified in Cycles 2–5; the single App-owned guard and its
  E2E coverage pass desktop + mobile. See Q4-2/Q4-3 and Cycle 5.)*
- [x] UI P2-5 — hide remaining controls in page print; extend the print test to
  all five sections. *(Worker B — controls hidden in `App.css`. Five-section
  print E2E remains in Cycle 2's full E2E suite; the existing print test
  covers the Vaccines section.)*
- [x] UI P2-6 — `white-space: pre-line` on notes. *(Workers A + B — done.)*
- [x] UI P2-7 — `no_due_date` status in models, schedule, booklet and vet
  sheet. *(Worker A — done.)*
- [x] UI P2-8 — pet name in All Pets button `aria-label`s. *(Worker B — done.)*
- [x] UI P3-2 — paused/finished medication card contrast. *(Worker B — done.)*
- [x] UI P3-5 — `min-width: 0` on `.vet-print-toolbar__pets`. *(Worker A —
  done.)*
- [x] UI P3-6 — long unbroken pet name in printed Dose History. *(Worker B —
  done.)*
- [x] UI P3-7 — printed Vaccines includes past doses. *(Worker A — done.)*
- [x] UI P3-10 — dog placeholder emblem. *(Worker B — done.)*
- [x] Unit-test gaps from `rev-logic` (9 items above). *(Worker A done:
  `GIVEN_EARLY_DAYS` 7-day boundary, orphan vaccine in backup, weight delta
  across 1 kg / 10 lb. The remaining six were closed in Cycle 2 — all 9 gaps
  done, `npm test` 9 files / 123 tests at Cycle 2 and 126 tests by Cycle 5.)*
- [x] `rev-logic` P1-1 and P2-1..P2-5 — schedule chain fixes. *(Done:
  `earlier_schedules` chain in `schedule.ts` / `backup.ts`, `RARE_DOSE_DAYS`,
  new `schedule.test.ts` cases.)*

QA Gate (Worker C, 2026-12-25): `npm run typecheck` exit 0; `npm test` 9 files
/ 116 tests passed; `npm run build` exit 0 (dist bundle clean); targeted
Playwright desktop E2E 12 passed (dialogs.spec.ts 2/2, regressions.spec.ts
10/10). Details and observations in `.agents/progress.md`.

## Cycle 2

- [x] **UI P2-4 — Unsaved passport draft guard.** Keep the profile draft in
  `App` (or confirm before leaving) so a stray tab/section tap cannot silently
  discard edits. *(Implemented; its new E2E test fails at
  `regressions.spec.ts:341` on desktop and mobile — see QA Gate below.)*
- [x] **UI P3-1 — Mascot perch alignment.** Level all companion archetypes and
  static tortie pictures with the card edge; fix nap-mode tortie size. *(Done;
  manifest/PNG/GIF integrity checked — see QA Gate below.)*
- [x] **UI P3-3 — Date-scaled weight chart.** Space weigh-ins by elapsed days
  instead of `idx / last`. *(`weight.spec.ts` 8b/8c pass on both projects.)*
- [x] **UI P3-9 — Weight list pagination.** Add a "Show all" limit like Dose
  History and keep the chart readable with 200 points. *(`weight.spec.ts` 8d
  passes on both projects.)*
- [x] **Full E2E regression tests.** Cover all five sections in page print,
  focus retention after delete/cancel/stamp, `NO DUE DATE` labels, note line
  breaks, long pet names on the vet sheet, and past doses in printed Vaccines.
  *(Tests are written and present; full suite ran 76 passed / 8 failed / 2
  skipped in Cycle 2. The four failures were fixed in Cycle 3 (desktop green)
  and Cycle 4 (mobile green), and the full suite has passed in one run since:
  Cycle 5 QA Gate 102 passed / 0 failed / 2 skipped of 104. Exact Cycle 2
  errors and triage are in the QA Gate below.)*
- [x] **Remaining `rev-logic` unit tests** (6 of 9 gaps). LOGIC P1-1 and
  P2-1..P2-5 were completed in Cycle 1, and the schedule-chain tests now cover
  several pause/change cases. *(Cycle 2 — all remaining gaps closed; `npm test`
  is 9 files / 123 tests passing.)*
- [x] Remaining P3 polish and wording (P3-4, P3-8, P3-11, LOGIC P3-1..P3-5).
  *(Audit update: UI P3-4, P3-8, P3-11 and LOGIC P3-5 were completed and
  verified in Cycles 3–5; LOGIC P3-1..P3-4 were completed and verified in
  Cycle 6 — this backlog line is now fully closed. Cycle 6 QA Gate: typecheck
  0 errors, 9 files / 134 unit tests, build exit 0, mascot 161/161 OK, full
  E2E 102 passed / 0 failed / 2 skipped of 104.)*

### Cycle 2 QA Gate (Worker C, 2026-12-25) — FAIL (E2E only)

- `npm run typecheck` — **exit 0**, 0 errors.
- `npm test` — **exit 0**: 9 test files passed, 123 tests passed (0 failed).
- `npm run build` — **exit 0**: 2020 modules, built in 9.88s, 185 precache
  entries. `dist/` has no external API URLs or secrets; CSS refs are local fonts
  plus one data: SVG. Mascot checksums: 160 of 161 lines match; only
  `./custom/manifest.json` differs, intentionally updated for `perchOffsetY`.
- `npx playwright test --workers=1` — **exit 1**, 14.1m: **76 passed, 8 failed,
  2 skipped** (43 tests x 2 projects). Per spec (desktop / mobile):
  `care` 5/5 · `dialogs` 2/2 · `errors` 1/1 · `export` 4/4 · `layout` 1/1 ·
  `motion` 3/3 · `offline` 2/2 · `pets` 5/6 | 5/6 · `regressions` 11/14 |
  10/14 · `touch` skipped | 1/1 · `weight` 4/4.
- Failing tests (same four on desktop and mobile):
  1. `pets.spec.ts:86` "4: All Pets has one section per pet with its own quick
     actions" — assertion at line 95 looks for button name `"Schedule Med"`,
     but UI P2-8 names are now "Schedule medication for Miso" etc.
  2. `regressions.spec.ts:240` "a given vaccine with no due date reads NO DUE
     DATE in the booklet and vet sheet" — assertion at line 264 fails because
     `filter({ has: sheet.getByRole(...) })` scopes the inner locator to the
     sheet instead of the row; failure snapshot shows `NO DUE DATE` rendered in
     the row and booklet.
  3. `regressions.spec.ts:271` "multi-line notes keep their line breaks across
     the booklet and vet sheet" — assertion at line 308 looks for
     `.med-schedule-card__notes`, but an active med with today's dose renders
     `BlisterDoseCard` (`.blister-card__notes`); failure snapshot shows the
     note text rendered.
  4. `regressions.spec.ts:329` "leaving an edited passport with unsaved changes
     asks first" — assertion at line 341 fails after clicking "Cancel editing
     Miso"; the edit toggle sets `isEditing` false directly and the guard only
     intercepts pet/section navigation. Needs Lead triage: test action or guard
     scope.
- Not marked `SHIP_READY`; failures are listed in `docs/SHIP_SWARM_STATE.md`
  under `OPEN_BUGS`.

## Cycle 3

Scope (Worker A/B): restore the mascot manifest (D-1), P3 polish P3-4, P3-8,
P3-11, LOGIC P3-5, and fix the 4 Cycle 2 E2E failures. QA Gate (Worker C):
**FAIL — 2 desktop E2E failures (88 passed, 2 failed, 2 skipped of 92); status
`RUNNING`.**

- [x] **D-1 — Mascot manifest restored.** `shasum -a 256 -c mascot.sha256` from
  `public/mascot`: **161/161 OK** including `custom/manifest.json`; `dist/mascot`
  holds the same 153 PNG + 6 GIF + `manifest.json` (160 files; README removed
  by build) and the same manifest hash. (QA-verified 2026-12-25.)
- [x] **UI P3-4 — Undo survives section changes.** `polish.spec.ts:9` passes
  desktop + mobile. *(Open follow-ups Q3-1..Q3-3.)*
- [x] **UI P3-8 — Phone Dose History shows Status.** `polish.spec.ts:29` passes
  desktop + mobile.
- [x] **UI P3-11 — Wording.** Only partly done; `polish.spec.ts:65` passes
  (technical terms, Change, Not recorded, Spayed/neutered) but `.ics`,
  "Vet Sheet" vs "Vet / Sitter Summary" and "Log" vs "Quick-Add Clipboard"
  remain. *(Closed in Cycle 5 — `.ics` wording removed in Cycle 4;
  "Vet Sheet" vs "Vet / Sitter Summary" and "Log" vs "Quick-Add Clipboard"
  kept by lead decision 16. See Q3-5.)*
- [x] **LOGIC P3-5 — 10.25 lb shown as 10.25 lb.** Verified by direct run and
  unit test; unit suite 9 files / 124 tests passing. *(Gate note Q3-6.)*
- [x] **Full E2E regression tests / the 4 Cycle 2 E2E failures.**
  QA-verified closed on desktop + mobile: `pets.spec.ts:86` (passes both;
  selector now uses `${action} for ${name}`), `regressions.spec.ts:240`
  NO DUE DATE (passes both; row locator by `hasText`), `regressions.spec.ts:328`
  unsaved passport guard (passes both; local guard now shown, test passes).
  Cycle 3 failures `regressions.spec.ts:269` multi-line notes and `:150`
  "pressing Enter twice saves one medication" were fixed in Cycle 4 and the
  full suite passed in one run (Cycle 4 QA Gate: 94 passed, 2 skipped, 0
  failed of 96).
- [ ] LOGIC P3-1..P3-4 were not in Cycle 3 scope and remain open.

### Cycle 3 QA findings (status after Cycle 4 QA Gate, 2026-12-25)

- [x] **Q3-1 (P2) — Stale vaccine Undo after backup restore / "delete all data".**
  *(Cycle 4 — fixed and QA-verified: `VaccineDue.tsx:89–131` filters `recent`
  through `stampMatchesRecord` and prunes the store after a direct
  `db.vaccines.get`; `hooks.ts:269–271` re-checks inside the `rw` transaction.
  `polish.spec.ts:30` passes desktop + mobile.)*
- [x] **Q3-2 (P3) — Undo for a vaccine/pet deleted in this session.**
  *(Cycle 4 — fixed and QA-verified for deleted records: missing record →
  predicate false → pill hidden and `undoVaccineStamp` returns without error or
  misleading notice. Residual: post-stamp edits to non-stamp fields still keep
  Undo valid and are deleted/reverted — see Q4-1 below.)*
- [x] **Q3-3 (P3) — Stamped Undo pills repeat in every pet section in All Pets.**
  *(Cycle 4 — fixed and QA-verified: `PetSection.tsx:50–53,112–116` filters by
  `pet_id`; `polish.spec.ts:65` passes desktop + mobile. Residual single-pet
  view leak — see Q4-4.)*
- [x] **Q3-4 (P2) — Two unsaved-passport guards can show at once.**
  *(Cycle 4 — fixed and QA-verified: `App.tsx:458–484` is the only guard; no
  local guard JSX and no `document.querySelector` guard check in
  `PetPassportView.tsx`; dirty Cancel calls `onRequestCancelEdit`;
  `regressions.spec.ts:352` passes desktop + mobile. Residual dirty-loss and
  focus paths — see Q4-2 and Q4-3.)*
- [x] **Q3-5 (P3) — UI P3-11 wording remainder** (see item above):
  `.ics` part **done** in Cycle 4 (QA-verified: no visible `.ics` text in `src`;
  only the file name in `lib/ics.ts`). Still open: "Vet Sheet"
  (`BookletHeader.tsx:84`) vs "Vet / Sitter Summary" (`VetSummaryPrint.tsx:88`);
  `Log` (`BookletHeader.tsx:106`) vs `Quick-Add Clipboard`
  (`QuickAddDrawer.tsx:61`). *(Cycle 5 — CLOSED by lead decision: the two
  label/title pairs stay as they are (short button label vs descriptive
  title); QA re-verified no visible `.ics` text remains in `src`.)*
- [ ] **Q3-6 (P3, note) — Weight delta precision follows the smaller weight, not
  the change size.** `weight.ts:43` uses `Math.min(from,to)`, so under 1 lb
  deltas can show 3 decimals (`0.1 → 0.104 lb` = `+0.004 lb`) while
  `1.0 → 1.004 lb` = `0.0 lb` and `4 → 4.005 kg` = `0.00 kg`. Existing unit
  tests assert this; trailing zeros are trimmed to 1 decimal for lb
  (`10.20 lb` → `10.2 lb`, expected by `weight.test.ts:48`). Not a P3-5
  regression. Still open as a note.
- [x] **Q3-7 (P2, test reliability) — 2 desktop E2E failures in the single full run.**
  *(Cycle 4 — fixed and QA-verified: full suite green in one run, 94 passed /
  2 skipped / 0 failed of 96; `regressions.spec.ts:157` and `:293` pass on
  desktop and mobile.)*

## Cycle 4

Scope (Workers A/B + third worker): single unsaved-passport guard owned by App,
two reliable E2E tests, safe vaccine Undo, calendar wording. QA Gate (Worker C,
2026-12-25 19:33–19:44 PST): **GREEN — 94 passed, 2 skipped, 0 failed of 96;
status `READY_TO_SHIP`.**

- [x] **D-2 — Full E2E desktop + mobile passes in one run.** `npx playwright
  test --workers=1` exit 0, 9.5m: 96 tests, 94 passed, 0 failed, 2 skipped
  (desktop 47/0/1, mobile 47/0/1). Per spec (desktop | mobile): `care` 5/5 |
  5/5; `dialogs` 2/2 | 2/2; `errors` 1/1 | 1/1; `export` 4/4 | 4/4; `layout`
  1/1 | 1/1; `motion` 3/3 | 3/3; `offline` 2/2 | 2/2; `pets` 6/6 | 6/6;
  `polish` 5/5 | 5/5; `regressions` 14/0/0 | 13/0/1 skipped; `touch` 0/0/1
  skipped | 1/0/0; `weight` 4/4 | 4/4. Typecheck exit 0 (0 errors), unit 9
  files / 125 tests passed, build exit 0 (2020 modules, 185 precache entries),
  mascot 161/161 OK, `dist/mascot` 160 files with matching manifest.
- [x] **Q3-1, Q3-2 (deleted-record part), Q3-3 (All Pets), Q3-4, Q3-7** —
  verified fixed (see Cycle 3 findings above).
- [x] **Q4-1 (P3) — Undo stays offered after post-stamp edits to non-stamp
  fields; for a new-record stamp Undo deletes the record including those
  edits.** `hooks.ts:187–195` matches only id, `stamped_at`, and (planned only)
  `date_given`; `hooks.ts:281` deletes the whole record. `VaccineForm.tsx:117–119`
  keeps `editing.stamped_at` when editing a given record, so notes/clinic/lot/
  photo/name/date_given/next_due_date edits leave Undo valid; `VaccineDue.tsx:90–96`
  keeps the pill visible. Planned dose: notes/clinic/lot/photo/name edits
  survive Undo (`hooks.ts:273–279` spreads `current`), but a post-stamp
  `next_due_date` edit is reverted to the pre-stamp planned value. Rated P3
  (explicit Undo of a record the stamp itself created; no silent background
  loss). *(Cycle 5 — fixed and QA-verified: `stampMatchesRecord` now also
  requires `record.updated_at === stamp.vaccine.updated_at` (`hooks.ts:194`);
  returned and stored record are identical on both stamp branches
  (`hooks.ts:233–262`); `undoVaccineStamp` refuses inside the transaction
  (`hooks.ts:270–272`); `db.test.ts:176` passes. Theoretical note Q5-3.)*
- [x] **Q4-2 (P2) — Dirty passport form can still be lost without a guard.**
  (a) Tapping the overdue mascot calls `handleOverdueMascotClick`
  (`App.tsx:136–140`, wired `:248–253`, mascot rendered in Passport `:486–495`)
  → `activeSection('today')` without checking `passportDirty`; unsaved edits
  are lost silently. (b) Saving a new pet from Add pet (`App.tsx:532–538`
  `onPetCreated={showAllPetsToday}`, also from QuickAdd "Pet" tab
  `QuickAddDrawer.tsx:106–112` → `App.tsx:216–219`) calls `showAllPetsToday`
  (`App.tsx:142–145`) → `activePetId('all')` + `activeSection('today')` without
  a guard. Settings restore/wipe (`App.tsx:548`) also calls `showAllPetsToday`
  but replaces/clears the data anyway. *(Cycle 5 — fixed and QA-verified:
  mascot tap, Add pet / Quick-Add new pet save, section tabs, pet tabs and
  Cancel editing all go through the single App guard (`App.tsx:142–162,256–282`,
  `ManilaTabs.tsx:42,58`, `PetPassportView.tsx:359–371`); guards tests at
  `regressions.spec.ts:352,395,426,447` pass desktop + mobile in the full run.)*
- [x] **Q4-3 (P3) — Focus can drop to body after a guard choice.** Open the
  guard via "Cancel editing" (trigger = Cancel button,
  `PetPassportView.tsx:359–371` → `App.tsx:200–202`), click a section/pet tab
  while the guard is up (`App.tsx:165–172` keeps the original Cancel trigger,
  only replaces the pending target), then "Discard changes"
  (`App.tsx:204–214`): `App.tsx:155–163` focuses the Cancel button, which is
  unmounted (or unmounts when the `AnimatePresence` exit finishes,
  `App.tsx:498–516`), so focus ends on `body`; no fallback to the new
  section/pet heading. Also `requestPetChange` (`App.tsx:179–186`) passes no
  trigger and relies on `document.activeElement` (`App.tsx:165–170`); if focus
  is on `body` when a pet tab is activated, `guardReturnFocusRef` is null and
  focus drops to `body` after Keep editing/Discard. *(Cycle 5 — fixed and
  QA-verified: `App.tsx:174–233` returns focus to the trigger only if still
  connected in the same view, otherwise falls back to the new view's first
  heading; `ManilaTabs.tsx:10,42,58` passes the clicked tab; guarded trace and
  `regressions.spec.ts:426,447` pass desktop + mobile. Residual P3 note Q5-1.)*
- [x] **Q4-4 (P3) — Single-pet Today and Vaccine Booklet show another pet's
  Undo.** `TodayStrip.tsx:33,60–64` and `VaccineBooklet.tsx:191,340` pass the
  unfiltered `recent` store, while `App.tsx:308–315` renders TodayStrip only
  for the active pet and `App.tsx:117–129,320–330` filters the booklet's
  `vaccines` to the active pet. Stamp pet A, switch to pet B → A's Undo pill
  appears in B's Today strip / booklet (valid Undo for A's record; not data
  corruption). All Pets is correct. *(Cycle 5 — fixed and QA-verified:
  `App.tsx:391` passes `petId` to `TodayStrip`; `TodayStrip.tsx:38–57`,
  `PetSection.tsx:50–53` and `VaccineBooklet.tsx:198–205` filter `recent` by
  the shown pet(s); `polish.spec.ts:86` passes desktop + mobile. Coverage note
  Q5-4.)*
- [ ] LOGIC P3-1..P3-4 remain open from the audit backlog (not in Cycle 4
  scope).

## Cycle 5

Scope (Workers A, B, A2): Q4-2 and Q4-3 (dirty-passport guard + focus
fallback), Q4-1 and Q4-4 (safe Undo matching and per-pet Undo). QA Gate
(Worker C, 2026-12-25 20:13–20:27 PST): **GREEN — typecheck 0 errors, unit
9 files / 126 tests, build exit 0, mascot 161/161 OK, full E2E 104 tests: 102
passed / 0 failed / 2 skipped in one run; desktop 51/0/1, mobile 51/0/1;
status `READY_TO_SHIP`.**

- [x] **Q4-1 (P3) — Undo matches the stamp exactly.** `stampMatchesRecord`
  now also compares `updated_at` (`hooks.ts:187–196`); any post-stamp edit
  hides Undo and is refused inside the `rw` transaction (`hooks.ts:270–272`);
  `db.test.ts:176` passes (126 tests).
- [x] **Q4-2 (P2)** and **Q4-3 (P3)** — verified fixed (see Cycle 4 entries
  above).
- [x] **Q4-4 (P3)** — verified fixed (see Cycle 4 entry above).
- [x] **Q3-5 / UI P3-11** — closed by lead decision ("Log" vs "Quick-Add
  Clipboard" and "Vet Sheet" vs "Vet / Sitter Summary" stay; no visible `.ics`
  text remains in `src`, only `lib/ics.ts:215,222`).
- [ ] **Q5-1 (P3, note) — guard focus settle loop polls up to 1500 ms after
  each guard close and can pull focus from `body` to the view heading in that
  window** (`App.tsx:209–228`); benign, never ends on `body`, but gives up if
  a view transition ever took >1.5 s. Non-blocking.
- [ ] **Q5-2 (P3, note) — Settings restore / delete-all bypass the guard with
  a dirty passport open** (`App.tsx:630`); data is replaced/cleared anyway, as
  briefed. Non-blocking.
- [ ] **Q5-3 (P3, theoretical) — same-millisecond stamp + edit would still
  match** (`hooks.ts:194` vs `:53,:232`); not reachable through the UI.
  Non-blocking.
- [ ] **Q5-4 (P3, test-coverage note) — no E2E covers the all-clear single-pet
  Today case with a fresh stamp in a multi-pet booklet** (the case
  `App.tsx:391` fixes; `polish.spec.ts:86` still has Deworming overdue when it
  asserts). Verified by code reading only. Non-blocking.
- [ ] Q3-6 note, LOGIC P3-1..P3-4 remain open backlog (not in Cycle 5 scope).

## Cycle 6 (complete — QA Gate GREEN)

Scope: the four remaining `rev-logic` audit items, `LOGIC P3-1..P3-4` (see the
P3 Medical / schedule logic list above). QA Gate (Worker C, 2026-12-25
21:36–21:55 PST): **GREEN — typecheck exit 0 (0 errors), unit 9 files / 134
tests passed (0 failed), fresh build exit 0 (2020 modules, 185 precache
entries, `dist/` clean of external API URLs/secrets), mascot 161/161 OK
(`dist/mascot/custom/manifest.json` byte-identical to the public copy), full
E2E exit 0 in 14.1m: 104 tests — 102 passed / 0 failed /
2 skipped in one run (desktop 51 passed / 0 failed / 1 skipped; mobile 51
passed / 0 failed / 1 skipped; deliberate skips unchanged: desktop
`touch.spec.ts:51`, mobile `regressions.spec.ts:211`). Status
`READY_TO_SHIP`; Git repository initialized and baseline commit tagged
`v1.0.1`.** All four items verified and ticked; the non-blocking P3 notes
Q5-1..Q5-4 and Q3-6 remain notes for Lead triage (not part of the Cycle 6 fix
scope).

- [x] **LOGIC P3-1 — After a change that replaces a missed dose and adds
  others, the overdue mark lands on the earliest added time, not the nearest.**
  Fixed: each replaced dose maps to its own nearest new time as a stand-in
  (`schedule.ts:196` `takeNearest`, `:281` `standIns`), and a same-day
  stand-in stays open through its grace period until popped; covered by
  `schedule.test.ts` "lets the nearest new time stand in for a replaced dose",
  "keeps a same-day stand-in open through its grace period until it is popped",
  "gives each of several replaced doses its own nearest new time".
- [x] **LOGIC P3-2 — A 23:30 dose is OVERDUE at 00:01**, after 31 minutes
  instead of 60. Fixed: the exact 60-minute grace window carries across
  midnight (`schedule.ts:23,146,363–384`) — 23:30 is pending during
  00:00–00:29 and overdue at 00:30; covered by `schedule.test.ts` "keeps a
  late dose pending through its grace window after midnight", "knows a late
  dose by the same 60 minutes", "carries a late-night dose across midnight
  until its 60 minutes are up, in every timezone", "shows a finished course’s
  late-night dose while it is still in grace".
- [x] **LOGIC P3-3 — Moving a start date earlier marks days before `created_at`
  overdue.** Fixed: `getScheduleOn` uses the current schedule for days before
  the medication was entered (`schedule.ts:185–190`), so a corrected start
  date applies without inventing missed doses before entry; covered by
  `schedule.test.ts` "follows the corrected schedule for days before the
  medication was entered", "does not invent a missed dose when a backdated
  start date overlaps a logged cycle", "starts the course anew from a new
  start date".
- [x] **LOGIC P3-4 — A booster planned for 22 Jun and given on 12 Jun as a new
  record stays DUE SOON until deleted** (`GIVEN_EARLY_DAYS` is 6; errs on the
  safe side). Fixed: `findPastDoses` (`schedule.ts:34–68`) retires an earlier
  planned reminder when a later given record's `next_due_date` is past the
  planned date, while weekly / puppy series (next due null or not past the
  planned dose) stay due; covered by `schedule.test.ts` "retires a planned
  booster when a new given record moves the next due date past it", "keeps a
  planned series dose due when the new record leaves the next due date null or
  not past it", "closes a planned dose once it was given, but not the one
  after it", "keeps a planned dose 7 days after a given one due, and closes it
  at 6 days".

Cycle 6 cleanup (Worker C): `test-results/` and `node_modules/.cache/ship/`
removed after the gate (`dist/` kept fresh on disk for deployment); the
workspace was initialized as a Git repository on `main` and the verified
baseline committed and tagged `v1.0.1` (`dist/`, `custom/`,
`tortie-mascot-pack/`, `node_modules/`, `*.zip` and
`universal_multi_agent_orchestration_prompt.md` stay on disk, untracked and
git-ignored).

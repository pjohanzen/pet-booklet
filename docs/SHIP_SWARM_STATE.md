# Pet Booklet: ship state

Only verified results are recorded as done.

## CURRENT_PHASE

Phase 5 of 5 (release baseline), 2026-12-25. **Status: `SHIP_READY (v1.0.1)`.**
Cycle 6 QA Gate ran 21:36–21:56 PST on the Cycle 6 tree: `npm run typecheck`
exit 0 (0 errors); `npm test` **9 files / 134 tests passed** (0 failed);
fresh `npm run build` exit 0 (2020 modules, 185 precache entries, 3280.94 KiB,
`dist/` written 21:39:55–21:39:58, no external API URLs or secrets); mascot
checksums **161/161 OK** including `custom/manifest.json` (`dist/mascot` 160
files: 153 PNG + 6 GIF + manifest; `dist/mascot/custom/manifest.json`
byte-identical to the public copy); full Playwright suite **104 tests: 102
passed, 0 failed, 2 skipped** in 14.1m (desktop 51/0/1, mobile 51/0/1; the 2
deliberate viewport skips unchanged). Git repository initialized on `main`;
verified baseline committed and tagged **`v1.0.1`**; working tree clean; fresh
`dist/` kept on disk. LOGIC P3-1..P3-4 are fixed, verified and closed.
Remaining backlog is non-blocking only: P3 notes Q5-1..Q5-4 and Q3-6 under
`OPEN_BUGS`.

*(Cycle 5 QA Gate, for the record: 20:13–20:27 PST on the Cycle 5 tree —
typecheck 0 errors, 9 files / 126 tests, build exit 0, mascot 161/161 OK,
full E2E 102 passed / 0 failed / 2 skipped of 104; status `READY_TO_SHIP`.)*

## WHO DOES WHAT

| Role | Model | State |
| --- | --- | --- |
| Lead: audit, decisions, core logic, reviews, sign-off | Claude Opus 5.6 | active |
| Two audit agents (functional; visual and accessibility) | Gemini Neon | delivered their data, then stopped on the quota limit |
| Two builders (core logic; files and calendar) | Gemini Hydrogen, Gemini Helium | stopped on the quota limit before doing any work; the lead did both tasks |
| Four builders: pets, records, weight and print, shell | Claude Sonnet 5.6 | done, reviewed by the lead |
| End-to-end test suite | started by Claude Sonnet 5.6 and Opus 5.5, finished by Gemini Helium | done; Cycle 2 regressions added, 8 failures open |
| First code review | Claude Opus 5.6 | done: 2 P0, 8 P1, 12 P2, 4 P3 |
| UI fixes from that review | Claude Opus 5.5 | done, reviewed by the lead |
| Second review: data and medical logic; running app | two Claude Opus 5.6 (high) | done (rev-logic P0 0 / P1 1 / P2 5 / P3 5 + 9 unit-test gaps; rev-ui P0 0 / P1 0 / P2 8 / P3 11) |
| Cycle 1 + Cycle 2 QA Gate | DeepSeek V4.1 Flash 1214 (Worker C) | Cycle 1 pass; Cycle 2 typecheck/unit/build clean, E2E 8 failures open |
| Cycle 3 QA Gate | DeepSeek V4.1 Flash 1214 (Worker C) | typecheck/unit(124)/build/mascot(161/161) clean; E2E 88 passed / 2 failed (desktop only) / 2 skipped; status RUNNING |
| Cycle 4 QA Gate | DeepSeek V4.1 Flash 1214 (Worker C) | typecheck/unit(125)/build/mascot(161/161) clean; E2E 94 passed / 0 failed / 2 skipped of 96 (desktop + mobile in one run); status READY_TO_SHIP |
| Cycle 5 QA Gate | DeepSeek V4.1 Flash 1214 (Worker C) | typecheck/unit(126)/build/mascot(161/161) clean; E2E 102 passed / 0 failed / 2 skipped of 104 (desktop + mobile in one run); status READY_TO_SHIP |
| Cycle 6 QA Gate (release baseline) | DeepSeek V4.1 Flash 1214 (Worker C) | all 5 gates green: typecheck 0 errors, unit 9 files / 134 tests, fresh build OK (`dist/` clean), mascot 161/161 OK + manifest identical, E2E 102 passed / 0 failed / 2 skipped of 104 (14.1m, desktop 51/0/1, mobile 51/0/1); cleanup + docs + Git baseline `v1.0.1`; status `SHIP_READY (v1.0.1)` |

Failover log
- 2026-12-24 15:36: Gemini quota used up for all tiers, resets about 20:14. Work moved to Claude.
- 2026-12-24 15:58: Claude quota available again; builders run on Sonnet 5.6. Gemini is to be used again after its reset.
- 2026-12-24 16:21 to 20:50: Claude limit reached. 20:51: owner asked for Gemini Helium first, Opus 5.5 as fallback. 20:57: Helium quota used up, work moved to Opus 5.5. About 01:15: Helium resumed and finished the test suite.
- 2026-12-25 02:17: owner asked for Claude Opus 5.6 (high) only.

Interruptions
- 2026-12-25 01:50: iCloud had moved 2,786 of the project's files off the disk (mostly `node_modules`, also 36 mascot files). Reading them stalled a preview server and broke the test tools for a while. The app itself was not affected. Since then building and testing happen in a copy outside iCloud, installed fresh from `package-lock.json`; all 161 mascot files in it match their checksums.
- 2026-12-24 16:01: the owner restarted the Mac (it had been short of memory at 15:41 and 15:52). Project files were checked: none empty or damaged. Lost with the temporary folder: the lead's private change history (including the copy of the code from before this work), the audit screenshots and the downloaded test browsers. The four builders resumed by themselves. A second restart followed at 16:08; the system logs give no cause. Files were checked again: intact. Since then: one heavy job at a time, at most two agents, and the lead's history is kept inside `node_modules/.cache/ship` so that it survives a restart.

## DECISION_LOG

1. A dose counts as overdue 60 minutes after its time. Only the most recent earlier scheduled day counts as missed, so one forgotten week does not produce seven alarms.
2. A stamp on a vaccine creates a new record. The earlier dose stays as history and no longer counts as due. Which dose is history is worked out from the dates each time; nothing about it is stored.
3. 5-in-1 and 8-in-1, and FVRCP 3-in-1 and 4-in-1, are separate presets, because the dose on the sticker differs.
4. Weight is always stored in kg. Pounds are converted once, on input, and never written back rounded.
5. An overdue vaccine is exported to the calendar on today's date, since a reminder in the past never fires.
6. Restoring a backup replaces everything in one transaction. Merging was rejected: it can create duplicate pets and doses without the owner noticing.
7. Mascot layers are painted from image data the app has already loaded. CSS masks alone asked the server again and showed a colourless mascot on slow connections. The mascot waits at most 2.5 s for its layers.
8. All drawers share one dialog helper (focus trap, Escape, scroll lock, focus return).
9. Fonts are hosted with the app, not loaded from Google, so the app looks the same offline.
10. Git repository initialized at v1.0.1: `git init -b main` after the Cycle 6 QA Gate; the verified baseline was committed and tagged `v1.0.1`. `dist/`, `node_modules/`, `custom/`, `tortie-mascot-pack/`, `*.zip` and `universal_multi_agent_orchestration_prompt.md` are git-ignored and stay on disk; the lead's earlier scratch history in `node_modules/.cache/ship` was removed at release.
11. A changed medication schedule applies from the day of the change. Earlier days are judged by the schedule from before it. Times added after they had passed are offered but never called missed.
12. The last dose of a finished course can still be missed and logged for one day after the end date.
13. A dose's 60-minute grace window is carried across midnight exactly: a 23:30 dose is pending during 00:00–00:29 and overdue at 00:30 (no early "missed" mark at midnight).
14. A planned vaccine counts as done when the same vaccine is given on or after its due date, or at most 6 days before it. An early booster whose `next_due_date` is past the planned dose's date retires that earlier planned reminder, while weekly / puppy series (next due date null or not past the planned dose) stay due.
15. Weights under 1 kg or 1 lb show three decimals, and under 10 lb two. "1,100" is refused, because it can mean two things.
16. (Lead decision, Cycle 5) "Log" vs "Quick-Add Clipboard" and "Vet Sheet" vs "Vet / Sitter Summary" stay as they are: short button label vs descriptive title; renaming would churn many tests. Q3-5 / UI P3-11 closed; no visible ".ics" text remains in `src`.

## BUGS FOUND

| # | Problem | Cause | State |
| --- | --- | --- | --- |
| 1 | Missed doses showed ALL CLEAR; daily doses were never overdue | Schedule looked at today only | fixed, unit tested |
| 2 | Stamping a vaccine erased its earlier dose | The record was overwritten | fixed, unit tested |
| 3 | Double click logged a dose twice | No check inside a transaction | fixed, unit tested |
| 4 | Weight typed in lb in the quick-add form was saved as kg | No conversion | fixed, conversion unit tested |
| 5 | LB rounding drift and "-0.00" change | Rounding before subtracting | fixed, unit tested |
| 6 | Calendar files broke on long or accented text and on day 29 to 31; an empty schedule still gave a file | Folding by characters, simple monthly rule | fixed, unit tested |
| 7 | Settings panel was see-through | Colour variables that do not exist | fixed in code |
| 8 | Colourless mascot on slow loads; oversized accents; short flash of the tortie | See decision 7; units in the CSS; failed manifest was remembered | fixed, checked in Chromium and WebKit with 0 to 1500 ms delay |
| 9 | A booklet left open past midnight stayed on yesterday | "Today" was read once | fixed in code |
| 10 | Mascot tap did nothing outside the Today tab | Jump handler lived in one tab | fixed in code |
| 11 | Quick-add form emptied itself while typing when a pet changed | Form reset on every data change | fixed in code |
| 12 | Drawers: focus could leave, page behind scrolled, no focus on open, focus lost on close | No shared dialog behaviour | fixed: all drawers share one helper |
| 13 | Failed saves were silent | No error handling on writes | fixed in code |
| 14 | Photos: transparent PNGs turned black, rotated phone photos | No background, orientation ignored | fixed, unit tested |
| 15 | Touch targets under 44 px and weak red-on-pink text | CSS sizes and colours | fixed in code |
| 16 | Opening Add pet from the quick-add drawer could leave the page unable to scroll | Each drawer restored the other's scroll state | fixed in code |
| 17 | On phones a missed dose's date ran into its label | Text could not wrap | fixed, checked in screenshots at 390 px |
| 18 | Calendar export on the vet sheet ignored the pet chosen there | Export used the page's pets | fixed in code |
| 19 | A weight form left open past midnight kept yesterday's date | Date was read once | fixed in code |
| 20 | A mistyped year (0026) made the whole backup impossible to restore | Forms accepted any year; the importer refused it | fixed, unit and browser tested. Export also reads its own file back |
| 21 | Changing a schedule invented missed doses, or hid real ones | The new times were applied to past days | fixed, unit and browser tested |
| 22 | The missed last dose of a course vanished at midnight | Finished courses were skipped | fixed, unit tested |
| 23 | Renaming, deleting or correcting a vaccine left false or missing reminders | Links between doses were stored | fixed: worked out from dates; unit and browser tested |
| 24 | Reminders for vaccines due today or overdue never rang | The alarm time was already past | fixed, unit tested |
| 25 | A changed dose time left the old calendar event active | The time was part of the event's id | fixed, unit tested. Removing a time still leaves its event in the calendar |
| 26 | A sticker photo was lost if Save was pressed too early; Enter twice saved twice | No busy state; form alive while sliding away | fixed, browser tested |
| 27 | Weights of small animals were shown wrongly | Too few decimals | fixed, unit and browser tested |
| 28 | With storage blocked the app stayed on "Loading booklet..." | Dexie does not report a failed open to live queries | fixed, browser tested |
| 29 | A long pet name ran off a phone screen; five touch targets were under 44 px | CSS | fixed, browser tested |
| 30 | Editing a record that another tab had deleted looked saved | A missing record was not noticed | fixed, unit and browser tested |

## OPEN_BUGS

**Cycle 6 QA Gate (2026-12-25 21:36–21:56 PST) — SHIP_READY (v1.0.1). All 5 gates green: typecheck 0 errors; 9 files / 134 unit tests passed; fresh build exit 0 (`dist/` clean of external API URLs/secrets); mascot 161/161 OK + manifest identical; full Playwright suite 104 tests — 102 passed, 0 failed, 2 skipped (exit 0, 14.1m; desktop 51/0/1, mobile 51/0/1; deliberate skips unchanged). No P0/P1 findings.**

Closed since Cycle 5 (QA-verified in Cycle 6): LOGIC P3-1 (each replaced dose
maps to its own nearest new time stand-in, and a same-day stand-in stays open
through its grace period until popped), LOGIC P3-2 (exact 60-minute grace
carried across midnight: a 23:30 dose is pending during 00:00–00:29 and
overdue at 00:30), LOGIC P3-3 (a corrected earlier start date applies to days
before `created_at` without inventing missed doses), LOGIC P3-4 (a later given
record whose `next_due_date` is past a planned dose's date retires that
planned reminder, while weekly / puppy series stay due). Only non-blocking P3
notes remain open (Q5-1..Q5-4, Q3-6 below).

**Cycle 5 QA Gate (2026-12-25 20:13–20:27 PST) — SHIP_READY. Full Playwright suite 102 passed, 0 failed, 2 skipped of 104 (exit 0, 11.1m); desktop 51/0/1, mobile 51/0/1. No P0/P1 findings.** *(For the record.)*

Closed since Cycle 4 (QA-verified in Cycle 5): Q4-1 Undo matches the stamp
exactly, including `updated_at`, and is refused in the transaction otherwise;
Q4-2 dirty passport guard covers overdue mascot tap, new pet save from Add pet
/ Quick-Add, section tabs, pet tabs, Cancel editing; Q4-3 guard focus lands on
the connected trigger or the new view's heading, never `body`; Q4-4 single-pet
Today and Vaccine Booklet show only the viewed pet's Undo. Q3-5 / UI P3-11
closed by lead decision (decision 16): "Log" vs "Quick-Add Clipboard" and
"Vet Sheet" vs "Vet / Sitter Summary" stay; no visible `.ics` text remains in
`src`.

### Open, non-blocking findings (QA-verified in source 2026-12-25)

1. **Q5-1 (P3, note) — guard focus settle loop polls up to 1500 ms after every
   guard close and can pull focus from `body` to the view heading in that
   window.** `App.tsx:209–228`: when focus was returned to a connected control
   outside `[data-view]` (section tab, pet tab, mascot), `inView` is never true
   so the rAF loop keeps running until the 1500 ms deadline; if focus falls to
   `body` in that window, `focusHeading()` moves it to the heading. Benign
   (connected heading, never `body`); also gives up if a view transition ever
   took >1.5 s.

2. **Q5-2 (P3, note) — Settings restore / delete-all bypass the guard with a
   dirty passport open behind the drawer** (`App.tsx:630`
   `onDataReplaced={goAllPetsToday}`). Data is replaced/cleared anyway and this
   matches the brief; the form closes without a prompt.

3. **Q5-3 (P3, theoretical) — same-millisecond stamp and edit.**
   `stampMatchesRecord` compares `updated_at` strings (`hooks.ts:194`); a
   post-stamp edit whose `changeRecord` timestamp (`hooks.ts:53`) equals the
   stamp's `now` (`hooks.ts:232`) to the millisecond would still match. Not
   reachable through the UI.

4. **Q5-4 (P3, test-coverage note) — no E2E covers the all-clear single-pet
   Today case with a fresh stamp in a multi-pet booklet** (the case
   `App.tsx:391` fixes). `polish.spec.ts:86` stamps Anti-Rabies while Deworming
   is still overdue, so `TodayStrip`'s fallback is not exercised for the
   no-items case; verified by code reading only (`App.tsx:391`,
   `TodayStrip.tsx:38–53`).

5. **Q3-6 (P3, note) — Weight delta precision follows the smaller weight**
   (`weight.ts:43`), not the change size: under 1 lb deltas can show 3
   decimals (`0.1 → 0.104 lb` = `+0.004 lb`), while `1.0 → 1.004 lb` = `0.0 lb`
   and `4 → 4.005 kg` = `0.00 kg`. Existing intended design asserted by
   `weight.test.ts:83–88`; not a LOGIC P3-5 regression.

LOGIC P3-1..P3-4 were fixed and QA-verified in Cycle 6 (now closed). The
items above (Q5-1..Q5-4, Q3-6) remain non-blocking P3 notes for Lead triage.
See `.agents/roadmap.md` and `.agents/progress.md` "Cycle 6 — QA Gate" for the
full record.

## COMPLETED_GATES

### Cycle 6 QA Gate — 2026-12-25 21:36–21:56 PST (GREEN — SHIP_READY v1.0.1)

- iCloud: `find . -type f -flags +dataless | wc -l` was **0** at the check
  (after Playwright). No rehydration needed.
- `npm run typecheck`: exit 0, **0 errors** (`tsc -p tsconfig.app.json && tsc
  -p tsconfig.node.json`).
- `npm test`: exit 0 (Vitest v5.1.2) — **9 test files passed, 134 tests
  passed, 0 failed**, started 21:39:46, 1.13s (tests). Per file: backup 12,
  dates 5, db 19, ics 9, image 1, mascot 7, presets 3, schedule 53, weight 9.
- `npm run build` (fresh, `rm -rf dist` first): exit 0 — 2020 modules
  transformed, built in 2.77s, **185 precache entries (3280.94 KiB)**;
  `index-CxNBlcLG.js` 543.11 kB (gzip 169.00 kB), `index-C9GMMMb5.css` 80.49
  kB (gzip 13.20 kB); `dist/` written 21:39:55–21:39:58 PST; only the
  non-failing chunk-size warning. Hygiene: no external API URLs or secrets —
  only standard XML namespace literals (w3.org xlink/XML/1998/SVG/MathML/
  xhtml) and library doc strings (bit.ly, tinyurl.com, reactjs.org React
  error-decoder docs, workbox bit.ly/wb-precache); no secret patterns; every
  `fetch(` targets a local relative path (SW registration, local PWA
  manifest, local mascot layers).
- Mascot: `(cd public/mascot && shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256)`
  exit 0 — **161/161 OK** (161 `: OK` lines, 0 non-OK), manifest included.
  `dist/mascot` 160 files (153 PNG, 6 GIF, `manifest.json`); `public/mascot`
  162 files (extra two: `.DS_Store` and `custom/README.md`, dropped from
  `dist/` by the build cleanup); `cmp dist/mascot/custom/manifest.json
  public/mascot/custom/manifest.json` identical, sha256
  `89b13d11ba98846a1aa4d145c1d54d53f262e7b1d62d9b34862c4136eec1c3a3` in both.
- Full Playwright (`npx playwright test --workers=1`, fresh production build
  served by `npm run preview` on 127.0.0.1:4199, desktop + mobile): **exit 0,
  14.1m (21:40:18–21:54:27 PST) — 104 tests: 102 passed, 0 failed, 2 skipped.**
  Desktop 51 passed / 0 failed / 1 skipped (`touch.spec.ts:51`, phone-only —
  deliberate); mobile 51 passed / 0 failed / 1 skipped (`regressions.spec.ts:211`,
  desktop-only — deliberate); both skips unchanged from Cycles 3–5. Per spec
  desktop: care 5, dialogs 2, errors 1, export 4, layout 1, motion 3, offline
  2, pets 6, polish 6, regressions 17, weight 4 (+1 skipped touch); mobile:
  care 5, dialogs 2, errors 1, export 4, layout 1, motion 3, offline 2, pets
  6, polish 6, regressions 16 (+1 skipped), touch 1, weight 4.
  `test-results/.last-run.json` after the run: `status: passed`,
  `failedTests: []`.
- Failures: none.
- Adversarial look: LOGIC P3-1..P3-4 verified fixed in `src/lib/schedule.ts`
  (`findPastDoses` lines 34–68 retires a planned reminder when a later given
  record's `next_due_date` is past the planned date; `getScheduleOn` lines
  185–190 uses the current schedule for days before `created_at`;
  `takeNearest`/`standIns` lines 196, 281 map each replaced dose to its own
  nearest new time; grace window lines 23, 146, 363–384 carries across
  midnight) and covered by `tests/unit/schedule.test.ts` (134 tests pass).
- Cleanup & release: `test-results/` and `node_modules/.cache/ship/` removed;
  fresh `dist/` kept on disk for deployment; docs updated (roadmap, progress,
  handoff, this file); Git repository initialized (`git init -b main`),
  baseline committed (`chore: Pet Booklet v1.0.1 release`) and tagged
  `v1.0.1`; working tree clean; `node_modules/`, `dist/`, `test-results/`,
  `custom/`, `tortie-mascot-pack/`, `*.zip` and
  `universal_multi_agent_orchestration_prompt.md` absent from `git status`
  (git-ignored) and still on disk. Port 4199 free after the run; port 5173
  (PID 34554) never touched.
- Roadmap closed: LOGIC P3-1, LOGIC P3-2, LOGIC P3-3, LOGIC P3-4 (Cycle 6
  complete). Remaining open: non-blocking P3 notes Q5-1..Q5-4, Q3-6.
- Status set: `SHIP_READY (v1.0.1)`.

### Cycle 5 QA Gate — 2026-12-25 20:13–20:27 PST (GREEN — READY_TO_SHIP)

- iCloud: `find . -type f -flags +dataless | wc -l` was **0** before the first
  command, before `npm test`, before `npm run build`, before Playwright, and
  after Playwright. No rehydration needed.
- `npm run typecheck`: exit 0, 0 errors (20:14:04 PST).
- `npm test`: exit 0 — **9 test files passed, 126 tests passed, 0 failed**,
  2.49s (started 20:14:14 PST).
- `npm run build`: exit 0 — 2020 modules, built in 6.24s, **185 precache
  entries (3280.43 KiB)**; `index-DTm92PVd.js` 542.58 kB (gzip 168.87 kB),
  `index-C9GMMMb5.css` 80.49 kB (gzip 13.20 kB); `dist/` written 20:14:33.
  Hygiene: no external API URLs or secrets (only w3.org namespaces + tinyurl /
  reactjs / bit.ly library literals and React internals text; CSS url() refs are
  local fonts + one data: SVG).
- Mascot: `shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256` from
  `public/mascot` exit 0 — **161/161 OK**, manifest included. `dist/mascot` 160
  files (153 PNG, 6 GIF, `manifest.json`); `public/mascot` 161 files excluding
  `.DS_Store` (153 PNG, 6 GIF, `manifest.json`, `README.md`); lists identical
  except `README.md`; manifest sha256 `89b13d11…1c3a3` identical in both.
- Full Playwright (`npx playwright test --workers=1`, production preview on
  4199, desktop + mobile): **exit 0, 11.1m (20:14:55–20:26:04 PST) — 102
  passed, 0 failed, 2 skipped** (104 tests, 52 per project). Desktop 51 passed
  / 0 failed / 1 skipped; mobile 51 passed / 0 failed / 1 skipped. Per spec
  (desktop | mobile): `care` 5/0/0 | 5/0/0; `dialogs` 2/0/0 | 2/0/0; `errors`
  1/0/0 | 1/0/0; `export` 4/0/0 | 4/0/0; `layout` 1/0/0 | 1/0/0; `motion`
  3/0/0 | 3/0/0; `offline` 2/0/0 | 2/0/0; `pets` 6/0/0 | 6/0/0; `polish`
  6/0/0 | 6/0/0; `regressions` 17/0/0 | 16/0/1 skipped (`:211` mobile-only
  skip); `touch` 0/0/1 skipped | 1/0/0; `weight` 4/0/0 | 4/0/0. Cycle 5 tests
  `polish.spec.ts:86`, `regressions.spec.ts:352,:395,:426,:447` passed on both
  projects.
- Failures: none.
- Leftovers: no `playwright.c3*`/`c4*`/`c5*` config (only
  `playwright.config.ts`); no `dist-c3*`…`dist-c5*` / `tr-c3*`…`tr-c5*` in
  `node_modules/.cache/ship`; `test-results/` present with only
  `.last-run.json` (`status: passed`, `failedTests: []`). Port 4199 free before
  and after; port 5173 (PID 34554) never touched.
- Adversarial look: Q4-1, Q4-2, Q4-3, Q4-4 verified fixed in source and tests;
  worker reports `c5-a.md`, `c5-b.md`, `c5-a2.md` checked against the tree and
  matching. Q3-5 / UI P3-11 closed by lead decision (no visible `.ics` text in
  `src`; only `lib/ics.ts:215,222`). New P3 notes Q5-1..Q5-4 opened.
- Roadmap closed: Q4-1, Q4-2, Q4-3, Q4-4, Q3-5 / UI P3-11 (lead decision); new
  open notes Q5-1..Q5-4, Q3-6, LOGIC P3-1..P3-4.
- Status set: `READY_TO_SHIP` (fully green gate).

### Cycle 4 QA Gate — 2026-12-25 19:33–19:44 PST (GREEN — READY_TO_SHIP)

- iCloud: initial dataless count 10,356 (rose to 15,779 while `xargs -n 50 -P 4
  cat` stalled); `xargs -n 1 -P 64/128/512 cat` with `perl alarm` retries got
  to 86 stuck files; `brctl download <full path>` on each remaining file
  cleared them to 0. Count was 0 before every heavy check and after.
- `npm run typecheck`: exit 0, 0 errors (19:33:34–19:33:37 PST).
- `npm test`: exit 0 — **9 test files passed, 125 tests passed, 0 failed**,
  1.12s (19:33:40 PST).
- `npm run build`: exit 0 — 2020 modules, built in 3.32s, **185 precache
  entries (3278.82 KiB)**; `index-CqpYfGMe.js` 540.93 kB (gzip 168.28 kB),
  `index-C9GMMMb5.css` 80.49 kB (gzip 13.20 kB); `dist/` written 19:33:53.
  Hygiene: no external API URLs or secrets (only w3.org/tinyurl/reactjs/bit.ly
  library literals and React internals text).
- Mascot: `shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256` from
  `public/mascot` exit 0 — **161/161 OK**, manifest included. `dist/mascot` 160
  files (153 PNG, 6 GIF, `manifest.json`); `public/mascot` 162 files (153 PNG,
  6 GIF, `README.md`, `manifest.json`, `.DS_Store`); manifest sha256
  `89b13d11…1c3a3` identical in both.
- Full Playwright (`npx playwright test --workers=1`, production preview on
  4199, desktop + mobile): **exit 0, 9.5m — 94 passed, 0 failed, 2 skipped**
  (96 tests, 48 per project). Desktop 47 passed / 0 failed / 1 skipped; mobile
  47 passed / 0 failed / 1 skipped. Per spec (desktop | mobile): `care` 5/5 |
  5/5; `dialogs` 2/2 | 2/2; `errors` 1/1 | 1/1; `export` 4/4 | 4/4; `layout`
  1/1 | 1/1; `motion` 3/3 | 3/3; `offline` 2/2 | 2/2; `pets` 6/6 | 6/6;
  `polish` 5/5 | 5/5; `regressions` 14/0/0 | 13/0/1 skipped (`:211`
  mobile-only skip); `touch` 0/0/1 skipped | 1/0/0; `weight` 4/4 | 4/4.
- Failures: none.
- Leftovers: no `playwright.c3*`/`c4*` config (only `playwright.config.ts`); no
  `dist-c3*`/`tr-c3*`/`dist-c4*`/`tr-c4*` in `node_modules/.cache/ship`;
  `test-results/` present with only `.last-run.json` (`status: passed`,
  `failedTests: []`). Port 4199 free before and after; port 5173 (PID 34554)
  never touched.
- Roadmap closed: D-2, Q3-1, Q3-2 (deleted-record part), Q3-3 (All Pets), Q3-4,
  Q3-7, Q3-5 `.ics` part. New open findings Q4-1..Q4-4 (P3/P2/P3/P3) and
  Q3-5 remainder (vet sheet / Log naming), Q3-6 note, LOGIC P3-1..P3-4.
- Status set: `READY_TO_SHIP`.

### Cycle 3 QA Gate — 2026-12-25 16:31–16:47 PST (E2E NOT passing: 2 desktop failures)

- `npm run typecheck`: exit 0, 0 errors (16:31:49 PST).
- `npm test`: exit 0 — **9 test files passed, 124 tests passed, 0 failed**,
  1.67s (16:31:57 PST). (Later iCloud eviction blocked reruns at 16:52–16:53:
  `TypeError: scan is not a function`; 9,192 files were dataless at 16:53 PST.)
- `npm run build`: exit 0 — 2020 modules, built in 4.18s, **185 precache
  entries (3277.78 KiB)**; `index-CtqI5srA.css` 80.59 kB (gzip 13.21 kB),
  `index-CBt8SL4z.js` 539.76 kB (gzip 167.88 kB); `dist/` written 16:43.
  Hygiene: no external API URLs or secrets (only w3.org/bit.ly/tinyurl/reactjs
  library literals and React internals text).
- Mascot: `shasum -a 256 -c ../../node_modules/.cache/ship/mascot.sha256` from
  `public/mascot` exit 0 — **161/161 OK**, manifest included. `public/mascot`
  161 files (153 PNG, 6 GIF, 1 README, 1 manifest); `dist/mascot` 160 files
  (153 PNG, 6 GIF, 0 README, 1 manifest), manifest sha256
  `89b13d11…1c3a3` identical in both.
- Full Playwright (`npx playwright test --workers=1`, production preview on
  4199, desktop + mobile): **exit 1, 15.1m — 88 passed, 2 failed, 2 skipped**
  (92 tests, 46 per project). Desktop 43 passed / 2 failed / 1 skipped; mobile
  45 passed / 0 failed / 1 skipped. Per spec (desktop | mobile): `care` 5/5 |
  5/5; `dialogs` 2/2 | 2/2; `errors` 1/1 | 1/1; `export` 4/4 | 4/4; `layout`
  1/1 | 1/1; `motion` 3/3 | 3/3; `offline` 2/2 | 2/2; `pets` 6/6 | 6/6;
  `polish` 3/3 | 3/3; `regressions` 12/2 failed/0 skipped of 14 | 13/0/1
  skipped of 14 (`:187` desktop-only); `touch` 1 skipped | 1/1; `weight` 4/4 |
  4/4.
- Failures: `[desktop] regressions.spec.ts:150` and `[desktop]
  regressions.spec.ts:269` (exact errors in OPEN_BUGS above).
- Leftovers: no `playwright.c3*.config.ts`; no `dist-c3*`/`tr-c3*` in
  `node_modules/.cache/ship`; `test-results/` present (holdover from Cycle 2
  before the run, now the 2 desktop failure artifacts of this run). Port 5173
  never touched; 4199 free before and after.
- Roadmap closed: D-1, UI P3-4, P3-8, LOGIC P3-5, and 3 of the 4 Cycle 2 E2E
  failures. UI P3-11 partly done, left open. New findings Q3-1..Q3-7 open.
- Status set: `RUNNING` (not SHIP_READY).

### Cycle 2 QA Gate — 2026-12-25 (E2E NOT passing)

- `npm run typecheck`: exit 0, 0 errors.
- `npm test`: exit 0 — 9 test files passed, 123 tests passed (0 failed), 3.47s.
  All 9 `rev-logic` unit-test gaps are now closed.
- `npm run build`: exit 0 — vite 6.4.6, 2020 modules, built in 9.88s, 185
  precache entries (3275.57 KiB). Bundle `dist/assets/index-BWI1c3a_.js`
  538.78 kB (gzip 167.58 kB), CSS 79.32 kB (gzip 13.04 kB); only a non-failing
  chunk-size warning.
- `dist/` hygiene: no external API URLs or secrets. External URLs are only
  library/XML literals (bit.ly, reactjs.org docs, tinyurl, w3.org namespaces);
  CSS refs are local fonts plus one data: SVG.
- Mascot checksums: 160 of 161 entries match `mascot.sha256`; only
  `./custom/manifest.json` differs, intentionally updated for `perchOffsetY`
  (all four archetypes at 2 for sleeping/sitting/alert/happy). All PNG/GIF
  files match.
- Full Playwright (`npx playwright test --workers=1`, production preview,
  desktop + mobile): **76 passed, 8 failed, 2 skipped** in 14.1m. Per spec
  desktop / mobile: `care` 5/5 | 5/5; `dialogs` 2/2 | 2/2; `errors` 1/1 | 1/1;
  `export` 4/4 | 4/4; `layout` 1/1 | 1/1; `motion` 3/3 | 3/3; `offline` 2/2 |
  2/2; `pets` 5/6 | 5/6; `regressions` 11/14 | 10/14 (1 skipped desktop-only
  test on mobile); `touch` 1 skipped desktop | 1/1; `weight` 4/4 | 4/4.
- New weight tests 8b/8c/8d (date-scaled chart, same-day fallback, 40-row
  pagination + dense dots) pass on both projects. Five-section print-controls,
  focus-retention, NO DUE DATE booklet card, and earlier regressions pass.
- Failures: the four tests listed in `OPEN_BUGS` above, each failing on both
  projects. Cycle 2 UI items implemented and verified in source: UI P2-1
  notice Tab cycle, UI P2-4 passport guard (E2E caveat above), UI P3-1 mascot
  perch alignment, UI P3-3 date-scaled chart, UI P3-9 weight pagination/dense
  chart. Cycle 2 unit-test gaps are closed.

### Cycle 1 QA Gate — 2026-12-25

Run in the copy outside iCloud:

- `npm ci`: clean install from the lock file.
- `npm run build` (includes both typechecks): succeeds.
- `npm test`: 9 files, 103 tests, all passed.
- `npx playwright test` against that production build: every test has passed on desktop and mobile, but not yet in one run. The full run had 10 failures, all of them tests that expected old labels or number formats; those were corrected and passed when run again.

Run on 2026-12-24 after the four builders finished:

- `npx vitest run`: 9 files, 88 tests, all passed (16:06, before the last small UI fixes).
- `tsc -p tsconfig.app.json` and `tsc -p tsconfig.node.json`: no errors.
- `vite build`: succeeds; 185 files precached for offline use, 3.2 MB, including all 148 custom mascot PNGs.
- All 166 mascot and icon files answer 200 from the production preview.
- Mascot files are byte-identical to the originals in `custom/` and `tortie-mascot-pack/`.
- Screen tour of the production build at 1440 and 390 px: no console errors, no failed requests, no sideways scrolling.
- No request to any outside address in the built files.

## NEXT_ACTION

Cycle 6 QA Gate is fully green (typecheck 0 errors, 9 files / 134 unit tests,
fresh build OK with 185 precache entries, mascot 161/161 OK, full Playwright
102 passed / 0 failed / 2 skipped of 104 in one run, 14.1m), cleanup and docs
are done, and the workspace is committed on `main` as **v1.0.1**: **SHIP_READY
(v1.0.1)** — ship the fresh `dist/`. LOGIC P3-1..P3-4 are closed. Remaining
backlog is non-blocking only: Q5-1..Q5-4 (P3 notes) and Q3-6 note.

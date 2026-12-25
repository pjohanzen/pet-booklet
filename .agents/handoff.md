# Lead handoff

active_lead: Gemini Neon High
standby_lead: Opus 5.5 High
worker_model: opencode-go/deepseek-v4.1-flash (DeepSeek V4.1 Flash 1214), variant high
current_branch: main
last_green_commit: v1.0.1 (tagged on the baseline commit). Cycle 6 QA Gate, 2026-12-25 21:36–21:56 PST: typecheck exit 0 (0 errors), unit 9 files / 134 tests passed (0 failed), fresh build exit 0 (2020 modules, 185 precache entries, dist clean), mascot 161/161 OK, full E2E desktop+mobile 102 passed / 0 failed / 2 skipped of 104 in one run.
current_cycle: 6
status: READY_TO_SHIP
updated: 2026-12-25 22:00 PST

## locked_decisions

1. A dose counts as overdue 60 minutes after its time. Only the most recent earlier scheduled day counts as missed, so one forgotten week does not produce seven alarms.
2. A stamp on a vaccine creates a new record. The earlier dose stays as history and no longer counts as due. Which dose is history is worked out from the dates each time; nothing about it is stored.
3. 5-in-1 and 8-in-1, and FVRCP 3-in-1 and 4-in-1, are separate presets, because the dose on the sticker differs.
4. Weight is always stored in kg. Pounds are converted once, on input, and never written back rounded.
5. An overdue vaccine is exported to the calendar on today's date, since a reminder in the past never fires.
6. Restoring a backup replaces everything in one transaction. Merging was rejected: it can create duplicate pets and doses without the owner noticing.
7. Mascot layers are painted from image data the app has already loaded. CSS masks alone asked the server again and showed a colourless mascot on slow connections. The mascot waits at most 2.5 s for its layers.
8. All drawers share one dialog helper (focus trap, Escape, scroll lock, focus return).
9. Fonts are hosted with the app, not loaded from Google, so the app looks the same offline.
10. Git repository initialized at v1.0.1: `git init -b main` was run after the Cycle 6 QA Gate passed and the verified baseline was committed and tagged `v1.0.1`. `dist/`, `node_modules/`, `custom/`, `tortie-mascot-pack/`, `*.zip` and `universal_multi_agent_orchestration_prompt.md` are git-ignored and stay on disk; the lead's earlier scratch history in `node_modules/.cache/ship` was removed at release.
11. A changed medication schedule applies from the day of the change. Earlier days are judged by the schedule from before it. Times added after they had passed are offered but never called missed.
12. The last dose of a finished course can still be missed and logged for one day after the end date.
13. A dose's 60-minute grace window is carried across midnight exactly: a 23:30 dose is pending during 00:00–00:29 and overdue at 00:30 (no early "missed" mark at midnight).
14. A planned vaccine counts as done when the same vaccine is given on or after its due date, or at most 6 days before it. An early booster whose `next_due_date` is past the planned dose's date retires that earlier planned reminder, while weekly / puppy series (next due date null or not past the planned dose) stay due.
15. Weights under 1 kg or 1 lb show three decimals, and under 10 lb two. "1,100" is refused, because it can mean two things.
16. (Lead decision, Cycle 5) "Log" vs "Quick-Add Clipboard" and "Vet Sheet" vs "Vet / Sitter Summary" stay as they are: short button label vs descriptive title; renaming would churn many tests. Q3-5 / UI P3-11 closed; no visible ".ics" text remains in `src`.

Product rules (verbatim):

- Warm paper/ink "Tactile Vet Booklet" design only: #F6F2E9, #FFFDF9, #1A1918, #2F6B4F, #D58830, #C94A38. No purple/neon gradients, glassmorphism, generic KPI cards, stacked modals, window.alert/confirm.
- No fake data: no mock pets, vaccines, doses or logs in production code; a fresh browser shows the empty carrier-box mascot.
- Strictly local-first: no backend, auth, cloud database, Redux or heavy state libraries, Docker/K8s.
- Asset integrity: never change, overwrite or regenerate anything in `public/mascot/gifs/`, `public/mascot/png/`, `public/mascot/custom/` (manifest.json included). Checksums: `node_modules/.cache/ship/mascot.sha256` (161 files, run from `public/mascot`). Originals: root `custom/` and `tortie-mascot-pack/` (the owner's, leave in place).
- Scope: touch nothing outside this project folder.
- Do not stop the owner's own dev server on port 5173.
- iCloud: this folder is in iCloud Drive and files can be offloaded, which makes node tools hang. If a tool hangs, check `find . -type f -flags +dataless | wc -l`.

## in_flight_or_open_defects

- Cycle 6 QA Gate (Worker C, 2026-12-25 21:36–21:56 PST): typecheck exit 0 (0 errors); unit 9 files / 134 tests passed (0 failed); fresh build exit 0 (2020 modules, 185 precache entries, `dist/` clean of external API URLs/secrets); mascot 161/161 OK including `custom/manifest.json`, `dist/mascot` 160 files, manifest byte-identical; **full E2E 104 tests: 102 passed / 0 failed / 2 skipped (exit 0, 14.1m)** — desktop 51/0/1, mobile 51/0/1; the 2 deliberate skips unchanged (`touch.spec.ts:51` desktop, `regressions.spec.ts:211` mobile). All 5 gates green, no P0/P1 finding → status `READY_TO_SHIP`. LOGIC P3-1..P3-4 verified fixed and ticked; cleanup done (`test-results/`, `node_modules/.cache/ship/` removed; fresh `dist/` kept); Git repository initialized on `main`, baseline committed and tagged `v1.0.1`. Details in `.agents/progress.md` "Cycle 6 — QA Gate".
- Cycle 5 QA Gate (Worker C, 2026-12-25 20:13–20:27 PST; historical): typecheck exit 0 (0 errors); unit 9 files / 126 tests passed; build exit 0 (2020 modules, 185 precache entries, `dist/` clean); mascot 161/161 OK including `custom/manifest.json`, `dist/mascot` 160 files; **full E2E 102 passed / 0 failed / 2 skipped of 104 (exit 0, 11.1m)** — desktop 51/0/1, mobile 51/0/1. All checks green, no P0/P1 finding → status `READY_TO_SHIP`. Details in `.agents/progress.md` "Cycle 5 — QA Gate".
- D-1 — CLOSED (verified Cycle 3, re-verified Cycles 4 and 5): `shasum -a 256 -c node_modules/.cache/ship/mascot.sha256` from `public/mascot` = 161/161 OK including `./custom/manifest.json`; `dist/mascot/custom/manifest.json` matches `public/mascot/custom/manifest.json` (sha256 `89b13d11…1c3a3`).
- D-2 — CLOSED (verified Cycle 4, re-verified Cycle 5): full E2E desktop + mobile passed in one run (Cycle 5: 102 passed, 2 skipped, 0 failed of 104, exit 0); `regressions.spec.ts:157` and `:293` pass on both projects.
- D-3 — CLOSED (verified): `npm run build` exit 0 at 20:14:33 PST replaced `dist/` with a fresh build (2020 modules, 185 precache entries); the Cycle 5 E2E run served that build on 4199.
- D-4: A lead scratch copy at `/private/tmp/claude-501/.../scratchpad/work` is outdated and superseded by the project folder; never copy from it.
- Q3-1 — CLOSED (verified Cycle 4, re-verified Cycle 5): stale Undo after restore/wipe is filtered out (`VaccineDue.tsx:89–131`) and refused inside the `rw` transaction (`hooks.ts:270–272`); `polish.spec.ts:30` passes both projects.
- Q3-2 — CLOSED for deleted records (verified Cycle 4; post-stamp residual Q4-1 now closed in Cycle 5): missing record → predicate false → pill hidden, Undo returns without error/notice.
- Q3-3 — CLOSED for All Pets (verified Cycle 4; single-pet residual Q4-4 now closed in Cycle 5): `PetSection.tsx:50–53,112–116` filters by `pet_id`; `polish.spec.ts:65` passes both projects.
- Q3-4 — CLOSED (verified Cycle 4; dirty-loss/focus residuals Q4-2/Q4-3 now closed in Cycle 5): single guard owned by `App.tsx:539–565`; no local guard JSX in `PetPassportView.tsx`; dirty Cancel opens the App guard; `regressions.spec.ts:352` passes both projects.
- Q3-5 — CLOSED (Cycle 5, lead decision): `.ics` wording is gone from every visible surface (QA-verified: no visible `.ics` text in `src`; only the file name in `lib/ics.ts:215,222`; all buttons say "Add to calendar"). "Vet Sheet" (`BookletHeader.tsx:84`) vs "Vet / Sitter Summary" (`VetSummaryPrint.tsx:88`) and "Log" (`BookletHeader.tsx:106`) vs "Quick-Add Clipboard" (`QuickAddDrawer.tsx:61`) stay as they are per lead decision (decision 16). Roadmap UI P3-11 ticked.
- Q3-6 (P3, note, still open, non-blocking): weight delta precision follows `Math.min(from,to)` (`weight.ts:43`), not the change size — under 1 lb deltas can show 3 decimals; sub-precision changes read `0.0 lb`/`0.00 kg`. Existing intended design asserted by `weight.test.ts:83–88`.
- Q3-7 — CLOSED (verified Cycle 4, re-verified Cycle 5): both desktop E2E failures fixed; full suite green in one run.
- Q4-1 — CLOSED (verified Cycle 5): `stampMatchesRecord` now also requires `record.updated_at === stamp.vaccine.updated_at` (`hooks.ts:187–196`); returned record equals stored record on both stamp branches (`hooks.ts:233–262`), so a fresh stamp's Undo always appears; any post-stamp edit bumps `updated_at` (`hooks.ts:53`), hides the pill (`VaccineDue.tsx:90–96`) and is refused inside the `rw` transaction (`hooks.ts:270–272`). `db.test.ts:176` passes (126 tests). Theoretical note Q5-3.
- Q4-2 — CLOSED (verified Cycle 5): every leave path goes through the single App guard — mascot (`App.tsx:142–148`), new pet save (`App.tsx:156–162,619`), section tabs (`:268–278`), pet tabs with clicked-tab trigger (`ManilaTabs.tsx:10,42,58` → `App.tsx:256–266`), Cancel editing (`PetPassportView.tsx:359–371` → `App.tsx:280–282`). Only Settings restore/delete-all (`App.tsx:630`) jumps without the guard, data replaced/cleared anyway (note Q5-2). `regressions.spec.ts:352,395,447` pass desktop + mobile.
- Q4-3 — CLOSED (verified Cycle 5): `App.tsx:174–233` focuses Keep editing on open; on close returns to the trigger only if still connected and same view, else rAF fallback (≤1500 ms) to the new view's first `h2`/`h3`; keeps view-initiated focus (e.g. `#overdue-anchor`). Traced all entry × choice paths, none ends on `body`. `regressions.spec.ts:426,447` pass desktop + mobile. Residual note Q5-1 (1500 ms loop).
- Q4-4 — CLOSED (verified Cycle 5): `App.tsx:391` passes `petId` to `TodayStrip`; `TodayStrip.tsx:38–57`, `PetSection.tsx:50–53`, `VaccineBooklet.tsx:198–205` filter `recent` by the shown pet(s); no other view renders `StampedStrip`. `polish.spec.ts:86` passes desktop + mobile. Coverage note Q5-4.
- Q5-1 (P3, note, open): guard focus settle loop polls up to 1500 ms after every guard close and can pull focus from `body` to the view heading in that window (`App.tsx:209–228`); benign (connected heading, never body), but gives up if a view transition ever took >1.5 s.
- Q5-2 (P3, note, open): Settings restore / delete-all bypass the guard with a dirty passport open behind the drawer (`App.tsx:630`); data is replaced/cleared anyway, as briefed.
- Q5-3 (P3, theoretical, open): same-millisecond stamp + edit would still match (`hooks.ts:194` vs `:53,:232`); not reachable through the UI.
- Q5-4 (P3, test-coverage note, open): no E2E covers the all-clear single-pet Today case with a fresh stamp in a multi-pet booklet (the case `App.tsx:391` fixes; `polish.spec.ts:86` still has Deworming overdue when it asserts). Verified by code reading only.
- Environment: iCloud dataless count was 0 at every check in Cycle 5 (before typecheck, tests, build, Playwright, after Playwright and before writing state). Cycle 4 history: 10,356 → 15,779 offloaded; `xargs -n 1 -P 64/128/512 cat` with `perl alarm` retries + per-file `brctl download` cleared them to 0. If a tool hangs, check `find . -type f -flags +dataless | wc -l` and use per-file `brctl download`.
- Leftovers (Cycle 6): `test-results/` and `node_modules/.cache/ship/` removed after the gate; fresh `dist/` (built 21:39:55–21:39:58 PST) kept on disk for deployment and git-ignored; root has only `playwright.config.ts`; workspace initialized as Git repo on `main` with baseline commit tagged `v1.0.1` and clean `git status`; `custom/`, `tortie-mascot-pack/`, `universal_multi_agent_orchestration_prompt.md` still on disk, untracked and git-ignored. Port 4199 free after the run; port 5173 (PID 34554) untouched. (Cycle 5 leftovers for the record: `test-results/` held only `.last-run.json` with `status: passed`; no `playwright.c3*`/`c4*`/`c5*` configs; no `dist-c3*`…`dist-c5*` or `tr-c3*`…`tr-c5*` in `node_modules/.cache/ship`.)

## next_exact_action

Cycle 6 QA Gate is fully green (typecheck 0 errors, 9 files / 134 unit tests, fresh build OK with 185 precache entries, mascot 161/161 OK, full Playwright 102 passed / 0 failed / 2 skipped of 104 in one run, 14.1m), cleanup and docs are done, and the workspace is committed on `main` as **v1.0.1**: **SHIP_READY — ship the fresh `dist/` as v1.0.1**. Remaining backlog is non-blocking only: Q5-1..Q5-4 (P3 notes) and Q3-6 note.

## handoff_log

| when | handoff | note |
| --- | --- | --- |
| 2026-12-25 15:53 PST | Gemini Neon High → Opus 5.5 High | owner pasted the bidirectional failover prompt into the Opus 5.5 thread; Gemini cycles 1–2 done, Cycle 2 QA in flight |
| 2026-12-25 16:57 PST | Cycle 3 QA Gate (Worker C) → Lead | typecheck/unit/build/mascot green; full E2E 88 passed / 2 failed / 2 skipped (both desktop: `regressions.spec.ts:150`, `:269`); status RUNNING |
| 2026-12-25 19:45 PST | Cycle 4 QA Gate (Worker C) → Lead | all green: typecheck 0 errors, unit 125, build OK, mascot 161/161, full E2E 94 passed / 2 skipped / 0 failed of 96; status READY_TO_SHIP; open P2/P3 Q4-1..Q4-4 + Q3-5 remainder |
| 2026-12-25 20:29 PST | Cycle 5 QA Gate (Worker C) → Lead | all green: typecheck 0 errors, unit 126, build OK, mascot 161/161, full E2E 102 passed / 2 skipped / 0 failed of 104; status READY_TO_SHIP; Q4-1..Q4-4 and Q3-5/UI P3-11 closed; new P3 notes Q5-1..Q5-4 |
| 2026-12-25 22:00 PST | Cycle 6 QA Gate (Worker C) → Lead | all 5 gates green: typecheck exit 0 (0 errors), unit 9 files / 134 tests passed (0 failed), fresh build exit 0 (2020 modules, 185 precache entries, dist clean), mascot 161/161 OK + manifest identical, full E2E 102 passed / 0 failed / 2 skipped of 104 (14.1m; desktop 51/0/1, mobile 51/0/1; deliberate skips unchanged); LOGIC P3-1..P3-4 verified and closed; cleanup done (`test-results/`, `node_modules/.cache/ship/` removed, fresh `dist/` kept); Git initialized on `main`, baseline committed and tagged `v1.0.1`; status READY_TO_SHIP; lead rotation Opus 5.5 High → Gemini Neon High (standby Opus 5.5 High); remaining notes Q5-1..Q5-4, Q3-6 |

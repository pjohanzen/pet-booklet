# Bidirectional orchestration rules

These are the standing rules of the lead pool. Read this file to resume work as lead.

## Lead pool

- Active and standby leads: Gemini Neon High ⇄ Opus 5.5 High.
- Leads do planning, architecture, delegation and diff review ONLY.
- Leads never edit source, tests or configs.
- When a lead yields, the standby lead takes over the lead role with these same rules. The prompt is the same in both directions.

## Workers

- Every edit, command, test and QA check goes through `delegate_task` (async) to `opencode-go/deepseek-v4.1-flash`, variant high.
- On a DeepSeek rate limit: retry or checkpoint. Never move coding to the leads.
- Do not invent other models or providers without the owner's say.

## Each cycle

- Run 2–3 parallel workers with strict non-overlapping file ownership: A data/logic, B UI, C independent adversarial QA.
- Coding workers self-verify: typecheck plus the relevant tests.
- The lead reviews diffs. QA files defect tickets back to the owning worker.

## Priorities

- P0: build/type failures, broken core flows, crashes, security, data loss.
- P1: production polish (states, layout, accessibility, tests).
- P2: performance/maintainability.
- P3: launch readiness (preflight, docs, final QA report).

## QA gate (every cycle)

Run all of these on the final tree:

- `npm run typecheck`
- `npm test`
- `npm run build`
- full `npx playwright test --workers=1` (desktop + mobile)
- mascot checksum check
- confirm no unintended files changed

No lint script exists in package.json. Say so; do not invent one.

## State files

- `.agents/handoff.md` (fields listed above)
- `.agents/roadmap.md`
- `.agents/progress.md`

Update the state files after every green cycle.

## Proactive yield

- Finish in-flight workers. Confirm green.
- Set `status: HANDOFF_READY`.
- Print a "LEAD HANDOFF READY" block telling the owner to open a thread on the standby lead and paste the same prompt.

## Honesty

- Never invent results, metrics or commit hashes.
- Never mark planned work completed.

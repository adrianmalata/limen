<!-- PL: Recenzja R-181 (`limen spawn <rola> FNNN`: ticket z numeru, start ticketu `planned/` w commicie `ticket
start`, recenzent bierze najnowszego workera ticketu, worker przejmuje gałąź jako naprawa, stare formy odrzucane).
Runda 1 (noc 7/8.12): PASS, AC-1–AC-9 spełnione, sześć uwag bez blokujących; przykład joba dymnego w `docs/seat/` dla
sesji dziennej, martwe `SpawnRequest.role` i dwa szablony dla R-182, reszta przyjęta. Stan: recenzja zamknięta w
rundzie 1. -->

# Review of R-181

## Round 1 (2026-12-08, the night run)

- Before: `rebuild-implementer` made the change (`DONE`, ten deviations, two open points); `compare --git` → "within
  its limits"; the main session's gate → exit 1 (3462 tests, 1 fail: the BAD_NOTE test of
  `test/cli/land-refusals.test.ts` snapshotted the worker's folder while the criteria run, which every plant worker now
  starts, still held its lock); the failure went to `ticket.md` → Decisions and a fresh `rebuild-implementer` made
  every such test wait for the lock (`lockReleased`, `DONE`); `compare --git` → "within its limits"; the gate → exit 0
  (3462/3462, tools 800/800); `fails-before.mjs` → exit 0 (84 tests, 3 fail at HEAD); `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; six notes, none blocking; T-18,
  T-19, T-29, T-30 and T-40 answered (T-19: `--task-file`'s about names a module role's task, and a group member's
  spawn takes it too).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` show the seat's smoke job as `limen spawn --detached "…"`, which now exits 2 | to the day session (`plan.md` → `## State`): the seat's smoke job now needs a ticket or a module role, a step Adrian runs on the seat, so it is the day's to settle with the next deployment; `outcome.md` → Open points 1 |
| 2 | note · proven: `templates/modules/group/manual.md:2` still says "never use `spawn --role coordinator`", and `templates/spec/workspace.md:3` shows `limen spawn --repo <directory>` with no role word | to R-182, which rewrites the task and the spawn's text (D-092); a call of either form gets the new form in its `next`; `outcome.md` → Open points |
| 3 | note · proven: `SpawnRequest.role` is set by no caller now, and `askedSubject` still reads it with no validation | to R-182, which rewrites `src/job/spawning.ts`'s task building (D-092); `outcome.md` → Open points |
| 4 | note · observed: `test/cli/spawn.test.ts` fails at HEAD as a file, at load, so no new spawn test was seen failing on its own mechanism | accepted: `outcome.md` → `## Fails before` says so; each test calls the number form HEAD lacks |
| 5 | note · guessed: `jobTicket` now reads the record, which throws BAD_DATA on a damaged record, so a damaged record breaks every turn cue of its job | accepted: a damaged record already stops the job's wake and every read of it (z. 10, fail loud); `outcome.md` → Open points |
| 6 | note · observed: `reviewOfTip`'s `next` (`limen spawn reviewer FNNN --head <tip>`) reviews the ticket's newest finished worker, so with a newer worker holding unlanded work it ends in REVIEW_HEAD_MOVED | accepted: it refuses, nothing is reviewed wrongly; R-185 makes land's wake state its condition and reads that `next` again; `outcome.md` → Open points |

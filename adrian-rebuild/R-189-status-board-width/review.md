<!-- PL: Recenzja R-189 (jedno zawijanie linii `limen status` i `limen board` do 100 znaków, porzucony job poza
kandydatami z etykietą w „Abandoned work”, korzeń projektu w worktree, ticket joba z rekordu w tablicy i wake'u, część
głowy statusu nieczytelna jako `unknown (…)`). Runda 1 (9.12): PASS, AC-1–AC-9 spełnione, cztery uwagi bez blokujących;
dwie poprawione przez sesję główną w `docs/` (D-053 (2)), dwie przyjęte z powodem. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-189

## Round 1 (2026-12-09, `limen-rebuild-97`)

- Before: `rebuild-implementer` (by its name, D-054 (3)) finished every step and replied `BLOCKED` on 25 tests of
  `test/cli/github.test.ts` that failed in its own run outside the gate's TMPDIR, settled by the main session under
  D-183 as `ticket.md` → Decisions (5) (the gate decides); `compare --git` → "within its limits"; the gate → exit 0
  (3607/3607, tools 800/800, the file among them); `fails-before.mjs` with `test/cli/status.test.ts`,
  `test/cli/board.test.ts` and `test/hook/wake.test.ts` → exit 0 (130 tests, 15 fail at HEAD), put into `outcome.md` →
  Fails before; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; four notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Change 6 is done in part, `jobFeatures` and its test stay; fact 3 was wrong, since `src/job/landing.ts` and `src/runtime/resuming.ts` call it too | accepted: the main session's fact was wrong; only the board stops reading it, as `outcome.md` → Deviations 1 records; removing it would change `limen ticket done` and the quota resume, which the ticket does not name |
| 2 | note · observed: the label of an Abandoned work line reads the job archive, so a damaged archived record whose id an abandon branch names makes `limen status` refuse with BAD_DATA | accepted: `limen status` already refuses with BAD_DATA, naming the file, on a damaged record of a job folder (`readJobFiles` → `readRecord`), and an archived record is the same data; a label left out on BAD_DATA would hide the damage (T-01) |
| 3 | note · proven: `docs/commands.md` says the `--all` rows are "the compact format that tools read", but they now wrap at 100 characters | fixed by the main session in `docs/commands.md` (D-053 (2)): the row is the job's compact line, wrapped as every line of status, text that no tool reads (T-37) |
| 4 | note · observed: `docs/jobs.md` → The footer and question blocks does not describe the `unknown (<CODE>: <message>)` line the footer shows too | fixed by the main session in `docs/jobs.md` (D-053 (2)); `outcome.md` → Open points 1 closed |

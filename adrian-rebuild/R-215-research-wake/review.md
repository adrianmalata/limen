<!-- PL: Recenzja R-215 (wake projektu `research` raz na pytanie, odmowa spawnu i kontynuacji badacza i sędziego).
Runda 1 (12.12, noc): PASS, kryteria AC-1–AC-6 spełnione, osiem uwag bez blokady; cztery (nazwy testów z dwoma
kodami, `-` w `researchNext`, podział testu sędziego i `--task-file`/`-`, słowo w `docs/commands.md`) idą do rundy
poprawek 2 (Decyzja 1), jedna (osierocone wzorce kontekstu) do notatek R-078, trzy bez zmian z powodem. Runda 2:
PASS, dwie uwagi bez zmian (wake po limicie 5 h to sprawa R-216; potwierdzenie Decyzji 1). Stan: zamknięta w rundzie
2. -->

# Review of R-215

## Round 1 (2026-12-12, night)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4142/4142, tools
  869/869); `fails-before.mjs` → exit 0: 21 of 380 tests of the 6 changed files fail at HEAD. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; eight notes, none blocking; T-29, T-30, T-18 and T-19 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the wake's key is the question's folder, a slug of words, shown as `Research <folder>` in the header; the catch-up loop leaves a wake for every record not `queued`, so a job that writes `.limen/` could plant a record whose slug words reach the coordinator (`src/project/project-wake.ts:541`, `src/runtime/research-step.ts:96`) | no change: the header form with the folder is D-261 (1)'s (4(a) 2, "`Research <folder>` …"); the key must match `FOLDER` (lower-case letters, digits and hyphens, no punctuation or line break) and the wake file is read within `WAKE_BYTES`; a job that can write the record can write a wake folder itself (`.limen/project-wakes/`, the module's header comment), so the catch-up adds no path; `limen status` names the same folders |
| 2 | note · proven: four new test names hold a second refusal code ("… before MODULE_OFF", "… not ROUTE_MISSING"), against T-29 (2)'s one identifier a test (`test/cli/spawn.test.ts:260`, `:643`, `test/cli/continue.test.ts:831`, `:848`) | to fix in round 2 (Decision 1 (1)), T-29 (2) |
| 3 | note · proven: `RESEARCH_ROLES` (`src/old-names.ts:372`) repeats the role table's `startedBy: "runner"` flag (T-25) | no change: the old-names list maps the old `spawn --role` words that once existed to their new command, a fact of the past CLI that must not grow when the role table gains a runner role (no old `--role` form of it ever existed); the runtime refusal reads the role table alone |
| 4 | note · observed: `researchNext` turns `spawn --role researcher -` into `limen research submit -`, which is refused, while `runnerSpawn` takes `-` as no words and gives `null` (`src/old-names.ts:413-419`) | to fix in round 2 (Decision 1 (2)), T-37: a `next` is a command that works |
| 5 | note · proven: an older researcher's or judge's job stopped by the 5-hour limit now fails the sweep's resume each run with `ROLE_BY_RUNNER`, not a held-back code (`src/runtime/resuming.ts:137-149`) | no change: `outcome.md` → Open points 4; before R-215 the same record failed each run with `MODULE_OFF` while the module was off, no seat project holds such a record (research off, D-113), and R-216's Out of scope keeps the job's resume (R-034) unchanged |
| 6 | note · proven: `test/runtime/context-message/judge-continuation.md` and `researcher-continuation.md` are read by no test now | to R-078's note in `## Tickets` (D-092): `## Change` names no `git rm` of them, and R-078 rewrites the research roles' texts those goldens render |
| 7 | note · observed: `docs/commands.md:464` reads "no such file" where the wake's `gone` reason says "no regular file" | to fix in round 2 (Decision 1 (4)), D-121 |
| 8 | note · observed: one test covers a judge, a researcher with `--task-file` and one with `-`, and that no task is read (`test/cli/spawn.test.ts:918`) | to fix in round 2 (Decision 1 (3)), T-29 (3) |

## Round 2 (2026-12-12, night)

- Fixes: Decision 1 (1)–(4) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (4145/4145, tools 869/869); `fails-before.mjs` → exit 0 (24 of 383 tests of the 6 changed files fail at HEAD, the
  three split tests and the new old-names test among them); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (AC-1 67/67 and AC-2 316/316 run by the reviewer); two notes, none blocking; T-29, T-30, T-18
  and T-19 answered (Decision 1 met).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: until R-216 a question whose run the 5-hour limit stopped still ends `failed`, kind `quota`, and gets a `research` wake, while B13 wants none for a `quota` wait (`src/runtime/research-step.ts` `ended`) | no change: the wait is R-216's (`ticket.md` → Out of scope), whose Change 1 keeps such a question `queued`, so it reaches no `ended`; R-216's `ticket.md` names R-215's wake in `ended` before its run |
| 2 | note · proven: round 2 met Decision 1 (1)–(4) | no change: a confirmation |

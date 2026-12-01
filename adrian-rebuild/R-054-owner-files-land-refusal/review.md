<!-- PL: Recenzja ticketu R-054 (pliki właściciela jako jedna polityka w `src/project/owner-files.ts`, `land` odmawia
gałęzi joba, która ich dotyka, `OWNER_FILES`). Runda 1 (1.12, dzień, recenzent na effort high): FAIL z jednym
znaleziskiem blokującym (odmowa wypisuje ścieżki wybrane przez joba bez escapowania, więc job może dopisać własne linie
do tego, co czyta koordynator) i trzema uwagami bez zmian. Poprawka F1 w Decision 5 ticketu. Runda 2: PASS, cztery
uwagi bez zmian (wyścig nazwy gałęzi i wiele baz scalenia łapie reguła pokrycia R-055, przypięcie SHA jako notatka do
R-055; `.mcp.json` poza zbiorem D-181 (6)). Stan: recenzja zamknięta po dwóch rundach. -->

# R-054 review

## Round 1 (2026-12-01, by day, `limen-rebuild-63`)

- Before: the implementer replied `DONE`, then, resumed with Decision 4 (`.agents` and `spec` as owner paths), `DONE`
  again; `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0,
  1877/1877 (402.1 s), and `fails-before.mjs` → exit 0 (7 of 105 at `HEAD`), and put that run into `outcome.md` →
  `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 27 tool calls, 246 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **FAIL**. AC-1–AC-9 met; one blocking finding, three notes. Taste questions: T-29 yes (two tests fail at
  `HEAD` for a coarser reason, notes 2 and 3), T-30 yes, T-18 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking, proven: the `OWNER_FILES` refusal joins the paths the job chose without escaping (`src/job/landing.ts:620`), and `mergePaths` reads `-z`, so a path holding a newline adds lines of the job's own to what the coordinator's model reads (z. 16); everywhere else such paths go through `shownField` (`src/boundary.ts:118`) | fix F1 (`ticket.md` → Decision 5): each named path through `shownField`, with a test of a path holding a newline that fails before the fix |
| 2 | note: `test/project/lanes.test.ts` fails at `HEAD` only on the missing `landClosingCommitOf` export | no change: the test checks the mechanism (only the job's own closing commits are tested), and a new export can fail at `HEAD` only by not loading |
| 3 | note: the 25-file bound test fails at `HEAD` because nothing is refused, so the bound itself is not exercised before the change | no change: after the change it checks the bound (the 20th path named, "and 5 more"), and before it there is no message to bound |
| 4 | note, guessed: a nested `.claude/` (e.g. `src/.claude/skills/…`) is not held | no change: D-181 (6) sets the owner files as §2's, the root's `.claude/**` and every `CLAUDE.md` and `CLAUDE.local.md` at any depth; a wider set is Adrian's decision to revisit |

## Round 2 (2026-12-01, by day, `limen-rebuild-63`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1 (`ticket.md` → Decision 5) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 1878/1878
  (400.0 s), and `fails-before.mjs` → exit 0 (8 of 106 at `HEAD`, the newline test among them), and put that run into
  `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 19 tool calls, 230 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-9 met; four notes, no blocking finding. Taste questions: T-29 yes, T-30 yes, T-18 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: the owner-file check and the merge each read the branch by name, so a process still writing in a done job's worktree could move `limen/<id>` between the check under the lock and `git merge`; the ticket check and the test-line cap share the pattern | no change here: R-055's coverage rule reads each published commit against its first parent and leaves any commit that changes an owner file unpublished (`owner-files`), whatever land merged; land merging the SHA its checks read is a note on R-055, which reworks land's marker (`sha`, `from`) (settled by the session under D-183, D-186) |
| 2 | note, guessed: `git diff HEAD...<branch>` takes one merge base, so a criss-cross branch could revert an owner-file change unseen while the real merge takes it | no change: the same per-commit rule of R-055 sees the reverting commit, which changes an owner file against its first parent |
| 3 | note: `src/job/migration.ts:319` still calls `landClosingCommits` the rule land reads; land now reads `landClosingCommitOf` | no change: the identifier resolves and the substance holds (`outcome.md` → Open point 3) |
| 4 | note, guessed: a root `.mcp.json`, which Claude Code loads, is not an owner file, so a branch adding one lands | no change: D-181 (6) sets the owner files; whether jobs' and the coordinator's Claude Code loads a project's `.mcp.json` unapproved is not checked here; `outcome.md` → Open points names it for gate 5.5 |

The review is closed after two rounds.

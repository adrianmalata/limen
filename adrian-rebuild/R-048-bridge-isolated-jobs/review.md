<!-- PL: Recenzja ticketu R-048 (joby uruchamiają bridge izolowany: bez `--approve`, z `--offline`, z prywatnym
`TMPDIR` i folderem agenta należącym do roota). Runda 1 (1.12, noc, recenzent na effort high jako drugi z pięciu
ticketów pomiaru D-169): PASS, kryteria AC-1–AC-10 spełnione, siedem uwag bez blokujących. Trzy uwagi stają się
poprawkami F1–F3 (Decision 4: właściciel i tryb `claude-bridge.json`, test odmowy `group start`, dwie linie komentarza
ponad 120 kolumn) dla świeżego implementera; uwaga o katalogach nadrzędnych idzie do notatek R-049, reszta bez zmian.
Runda 2: PASS, sześć uwag (trzy potwierdzają F1–F3), bez zmian. Stan: recenzja zamknięta po dwóch rundach. -->

# R-048 review

## Round 1 (2026-12-01, night)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-048.gate` → exit 0, 1670/1670 (368.6 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-048.fails` → exit 0 (16 of 112 tests fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` (D-169, the second of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-048.diff` and `taste.md`: 39 tool calls, 229 s, 103,359 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; seven notes, no blocking finding, no `FAIL`. Taste questions: T-29, each new test
  checks one mechanism (the config test of `TMPDIR` and `PI_CODING_AGENT_DIR` together accepted as one, Limen's set
  values); T-30, the comments give reasons and every identifier cited resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the check reads the folder's owner and mode, not those of `claude-bridge.json`; a settings file root made writable by group or others would let the agents' account change the Claude Code path (`outcome.md` → Open point 2) | to fix, F1 (`ticket.md` → Decision 4): AC-10 requires "no writable bridge configuration", and the file, not only its folder, is that configuration; the file must be owned by root (the knob's uid in test mode) and writable by no group or other, with two more refusal cases |
| 2 | note · observed: the folder's parent directories are not checked; a writable `/opt/limen-engine` would let the agents' account swap the folder | no change here: R-049 makes that tree (step 5.3) and its checks; the note joins R-049's notes in `## Tickets` |
| 3 | note · observed: no test shows that `group start` refuses `JOB_AGENT_FOLDER` before its first write, though `docs/jobs.md` says so | to fix, F2 (Decision 4): a test in `test/cli/group.test.ts` beside its other exit-4 snapshot tests, since the docs' claim needs one (T-28) |
| 4 | note · guessed: Pi may keep its extension transpile cache under `<agentDir>/tmp/extensions`, so a read-only folder could break extension loading on the seat | no change: it is D-166's seat check (steps 5.8, 5.9), named by the ticket's `## Risk` and `outcome.md` → Unmeasured |
| 5 | note · observed: a bridged parent continued without `--model` on a host whose `LIMEN_WORKER_MODEL` is no `pi-claude` route runs unisolated and cannot sign in | no change: `ticket.md` → Decision 3 accepts it (the seat has only bridged routes), and `outcome.md` → Open point 1 records it |
| 6 | note · proven: two new comment lines exceed 120 columns (`test/plant.ts:5`, `adrian-rebuild/tools/role-context.mjs:32`) | to fix, F3 (Decision 4): rewrap both to at most 120 columns (AU-215's width, kept by the files around them) |
| 7 | note · observed: the diff also edits `docs/setup.md` and `docs/commands.md`, which Change 6 does not list | no change: both follow from the change, and `outcome.md` → Deviation 5 records them |

F1 and F2 change code and tests, so a fresh `rebuild-implementer` makes F1–F3 (D-026) and the review runs again
(D-053 (2)).

## Round 2 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F1–F3 (`DONE`, no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-048.gate` → exit 0, 1671/1671 (370.5 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-048.fails` → exit 0 (17 of 135 tests in six files fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` with the same three paths: 35 tool calls, 167 s, 111,126 tokens by the
  harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; six notes, no blocking finding, no `FAIL`. Taste questions: T-29, each new or
  changed test fails at `HEAD` for one reason; T-30, the comments give reasons and every identifier cited resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F1 is done (the settings file's owner and mode; three file cases, a foreign owner through a link to `/etc/passwd` off root) | no change: confirms Decision 4 |
| 2 | note · proven: F2 is done (group start exits 4, snapshot identical; at `HEAD` it wrote a group run and a team job folder) | no change: confirms Decision 4 |
| 3 | note · proven: F3 is done (no comment line over 120 columns left in the changed files) | no change: confirms Decision 4 |
| 4 | note · observed: after the rewrap, the Polish summary of `role-context.mjs` has a short ragged line mid-paragraph | no change: only its look; no rule of `taste.md` covers it, and a change of a tool file would cost a round (D-053 (2)) |
| 5 | note · observed: a failing `mkdir` or `chmod` of `tmp` is caught by the launch's catch, which records the job `failed` with its cause | no change: the reviewer's own conclusion is that it leaves a trace and loses nothing |
| 6 | note · observed: the launcher and the wrapper build the route from the same `LIMEN_PROVIDER` and `LIMEN_MODEL`, so isolation and the loaded bridge cannot disagree | no change: an observation of correctness |

No finding to fix, so the review closes after round 2 (one round of fixes). D-169's measurement, ticket 2 of 5
(R-048, M): 2 rounds, 0 `FAIL`, 0 blocking findings, 13 notes (3 led to fixes F1–F3, made by a fresh implementer);
the reviewer 39 and 35 tool calls, 229 s and 167 s, 103k and 111k tokens.
